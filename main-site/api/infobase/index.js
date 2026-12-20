// The info base, read only.
//
//   GET /api/infobase?table=<name>        one curated table
//   GET /api/infobase?bundle=1            all of them, with an ETag, except
//                                         weapons and armor (too big for one reply)
//   GET /api/infobase?table=weapons|armor&page=<n>
//                                         500 rows at a time -> { rows, page, more }
//   GET /api/infobase?table=weapons|armor&version=1
//                                         -> { version }: changes whenever a sync
//                                         writes, so the browser knows to reload
//   GET /api/infobase?table=weapons|armor&names=1
//                                         -> { names }: every name, sorted, for the
//                                         Close Up game's guess suggestions
//   GET /api/infobase?manifest=<definition>&game=d1|d2&q=<name>
//                                         search Bungie's manifest by name
//
// Bungie data, the manifest table read a page at a time (too big to save in
// the browser, so the server does the searching and paging):
//
//   GET /api/infobase?bungie=<kind>|all&game=all|d1|d2&q=<words>&page=<n>&size=10|25|50|100
//       [&category=<type group>, items only]
//                                         -> { rows, total, page, size }
//   GET /api/infobase?bungie=all&counts=1&game=...&q=...
//                                         -> { counts: { <kind>: n }, synced }
//   GET /api/infobase?bungie=items&counts=types&game=...&q=...
//                                         -> { types: { <type group>: n } }
//   GET /api/infobase?bungie=<kind>&game=d1|d2&hash=<n>
//                                         one entry in full -> { entry, refs, curated,
//                                         parents, screens, foundIn, toldBy }
//
// Everything here is public data, so replies are cacheable at the edge.

import { createHash } from "node:crypto";
import { endpoint, HttpError } from "../_lib/http.js";
import { rest, restAll, restCounted, rpc } from "../_lib/supabase.js";

const CORE = ["id", "slug", "name", "games", "summary", "details", "source_urls", "bungie", "sort_order"];
const STAMP = ["updated_at"];

// Each table's own columns, listed out so created_at never leaves the server.
const TABLES = {
  releases: ["kind", "released_on", "ended_on", "year_label"],
  history: ["occurred_on", "kind"],
  lore_timeline: ["era", "when_text"],
  destinations: ["body", "kind", "introduced_in", "vaulted_in"],
  characters: ["aliases", "species", "affiliation", "role", "first_appearance"],
  classes: ["role"],
  elements: ["kind", "introduced_in"],
  subclasses: ["class_slug", "element_slug", "introduced_in", "supers"],
  species: ["kind"],
  factions: ["kind", "species_slug"],
  activities: ["kind", "destination_slug", "introduced_in", "released_on"],
  bosses: ["species_slug", "activity_slug"],
  vendors: ["location", "character_slug"],
  facts: ["category"],
  weapons: ["tier", "weapon_type", "element_slug", "foundry", "lore"],
  armor: ["tier", "armor_type", "class_slug", "lore"],
};

// Thousands of rows with lore each: never in the bundle, always paged.
const PAGED = new Set(["weapons", "armor"]);
const PAGE_SIZE = 500;

const CACHE = "public, s-maxage=300, stale-while-revalidate=86400";

// Columns added by a later migration. Until it has been run, a read that
// asks for one fails, so it is asked again without them.
const LATER = new Set(["foundry"]);

async function readColumns(short, read) {
  const columns = [...CORE, ...TABLES[short], ...STAMP];
  try {
    return await read(columns.join(","));
  } catch (err) {
    const missing = columns.filter((c) => LATER.has(c) && String(err?.message).includes(c));
    if (!missing.length) throw err;
    return read(columns.filter((c) => !missing.includes(c)).join(","));
  }
}

function fetchTable(short) {
  return readColumns(short, (columns) => restAll(`destinycorridors_${short}?select=${columns}&order=sort_order.asc,name.asc,id.asc`));
}

async function fetchPage(short, page) {
  const rows =
    (await readColumns(short, (columns) =>
      rest(
        `destinycorridors_${short}?select=${columns}&order=sort_order.asc,name.asc,id.asc` +
          `&limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`,
      ),
    )) ?? [];
  return { table: short, page, rows, more: rows.length === PAGE_SIZE };
}

// The newest write and the highest id: the sync stamps every row it writes,
// so this moves on each sync, and on any row added.
async function pagedVersion(short) {
  const [newest] = (await rest(`destinycorridors_${short}?select=updated_at&order=updated_at.desc&limit=1`)) ?? [];
  const [last] = (await rest(`destinycorridors_${short}?select=id&order=id.desc&limit=1`)) ?? [];
  return { table: short, version: `${newest?.updated_at ?? "none"}/${last?.id ?? 0}` };
}

// Every name in a paged table, and nothing else: small enough for one reply.
async function tableNames(short) {
  const rows = (await restAll(`destinycorridors_${short}?select=name&order=name.asc,id.asc`)) ?? [];
  return { table: short, names: [...new Set(rows.map((r) => r.name).filter((n) => typeof n === "string" && n))] };
}

async function bundle(req, res) {
  const names = Object.keys(TABLES).filter((name) => !PAGED.has(name));
  const lists = await Promise.all(names.map(fetchTable));
  const tables = Object.fromEntries(names.map((n, i) => [n, lists[i] ?? []]));

  // The version is a hash of the content, so it only changes when the data does.
  const version = createHash("sha1").update(JSON.stringify(tables)).digest("hex").slice(0, 16);
  const etag = `"${version}"`;

  res.setHeader("Cache-Control", CACHE);
  res.setHeader("ETag", etag);

  const sent = String(req.headers["if-none-match"] ?? "");
  if (sent.split(",").map((s) => s.trim().replace(/^W\//, "")).includes(etag)) {
    res.status(304).end();
    return undefined;
  }
  return { version, tables };
}

const DEFINITION = /^Destiny[A-Za-z]{2,60}Definition$/;

async function searchManifest(query) {
  const definition = String(query.manifest);
  if (!DEFINITION.test(definition)) throw new HttpError(400, "bad_definition");
  const game = String(query.game ?? "d2");
  if (game !== "d1" && game !== "d2") throw new HttpError(400, "bad_game");

  // PostgREST treats * , ( ) as syntax inside filter values, so drop them.
  const q = String(query.q ?? "").replace(/[*,()%\\]/g, " ").trim().slice(0, 80);
  let path =
    `destinycorridors_manifest?select=game,definition,hash,name,description,icon` +
    `&game=eq.${game}&definition=eq.${definition}&order=name.asc&limit=50`;
  if (q) path += `&name=ilike.${encodeURIComponent(`*${q}*`)}`;
  else path += "&name=not.is.null";

  const rows = await rest(path);
  return { results: rows ?? [] };
}

// ---------------------------------------------------------------------------
// Bungie data
// ---------------------------------------------------------------------------

const ITEM_DEF = "DestinyInventoryItemDefinition";
const VENDOR_DEF = "DestinyVendorDefinition";
const LORE_DEF = "DestinyLoreDefinition";

// Each kind: the definitions it reads, and for vendor definitions which of
// them (scripts/sync-bungie.mjs sorts vendors into real vendors, bundles
// (packs a vendor sells) and screens (pages inside a vendor's menu, shown
// inside that vendor's entry, never listed). Lore is Destiny 2's lore entries
// and Destiny 1's Grimoire cards.
const BUNGIE_KINDS = {
  lore: { defs: [LORE_DEF, "DestinyGrimoireCardDefinition"] },
  items: { defs: [ITEM_DEF] },
  activities: { defs: ["DestinyActivityDefinition"] },
  destinations: { defs: ["DestinyDestinationDefinition"] },
  places: { defs: ["DestinyPlaceDefinition"] },
  vendors: { defs: [VENDOR_DEF], vendorKind: "vendor" },
  bundles: { defs: [VENDOR_DEF], vendorKind: "bundle" },
  factions: { defs: ["DestinyFactionDefinition"] },
  species: { defs: ["DestinyRaceDefinition"] },
  classes: { defs: ["DestinyClassDefinition"] },
  elements: { defs: ["DestinyDamageTypeDefinition"] },
};
const PLAIN_KIND_OF = Object.fromEntries(
  Object.entries(BUNGIE_KINDS)
    .filter(([, spec]) => !spec.vendorKind)
    .flatMap(([kind, spec]) => spec.defs.map((def) => [def, kind])),
);
const kindOf = (definition, data) =>
  definition === VENDOR_DEF ? (data?.vendorKind === "bundle" ? "bundles" : "vendors") : PLAIN_KIND_OF[definition];
const BUNGIE_SIZES = [10, 25, 50, 100];

// The Items kind's type groups (the sync's ITEM_CATEGORIES).
const ITEM_CATEGORIES = [
  "Weapon", "Armour", "Ornament", "Shader", "Emote", "Ship", "Vehicle", "Ghost", "Emblem", "Transmat",
  "Finisher", "Mod", "Perk", "Engram", "Package", "Quest", "Bounty", "Consumable", "Material", "Other",
];

// Curated tables the sync links to each definition (see fillRefs and the
// weapons and armour in scripts/sync-bungie.mjs), for "In the info base".
const CURATED_FOR = {
  DestinyDestinationDefinition: ["destinations"],
  DestinyPlaceDefinition: ["destinations"],
  DestinyClassDefinition: ["classes"],
  DestinyDamageTypeDefinition: ["elements"],
  DestinyRaceDefinition: ["species"],
  DestinyFactionDefinition: ["factions"],
  DestinyVendorDefinition: ["vendors"],
  DestinyActivityDefinition: ["activities"],
  DestinyInventoryItemDefinition: ["weapons", "armor"],
};

// Hash fields that point at another entry of the same game, shown as links.
const REF_FIELDS = [
  ["destinationHash", "DestinyDestinationDefinition"],
  ["placeHash", "DestinyPlaceDefinition"],
  ["factionHash", "DestinyFactionDefinition"],
  ["loreHash", LORE_DEF],
  ["previewVendorHash", VENDOR_DEF],
];

// A screen's contents in its vendor's entry; open the screen for the rest.
const SCREEN_CONTENTS = 60;

function bungieGame(value, { allowAll }) {
  const game = String(value ?? (allowAll ? "all" : ""));
  if (game === "d1" || game === "d2" || (allowAll && game === "all")) return game;
  throw new HttpError(400, "bad_game");
}

function bungieKind(value, { allowAll }) {
  const kind = String(value ?? "");
  if (Object.hasOwn(BUNGIE_KINDS, kind) || (allowAll && kind === "all")) return kind;
  throw new HttpError(400, "bad_kind");
}

function itemCategory(value) {
  if (value == null || value === "") return null;
  if (ITEM_CATEGORIES.includes(String(value))) return String(value);
  throw new HttpError(400, "bad_category");
}

// Up to five words, each to be found in the name or the text. Characters
// PostgREST or ilike would read as syntax are dropped.
function searchWords(q) {
  return String(q ?? "")
    .replace(/[*%\\"(),]/g, " ")
    .trim()
    .slice(0, 80)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);
}

const enc = encodeURIComponent;

// The PostgREST filters for one kind (or all of them), game, search and type.
function bungieFilter(kind, game, words, category = null) {
  const parts = [];
  if (kind === "all") {
    const plain = Object.values(BUNGIE_KINDS).filter((s) => !s.vendorKind).flatMap((s) => s.defs);
    parts.push(`or=${enc(`(definition.in.(${plain.join(",")}),and(definition.eq.${VENDOR_DEF},data->>vendorKind.in.(vendor,bundle)))`)}`);
  } else {
    const spec = BUNGIE_KINDS[kind];
    parts.push(`definition=in.(${spec.defs.join(",")})`);
    if (spec.vendorKind) parts.push(`${enc("data->>vendorKind")}=eq.${spec.vendorKind}`);
    if (kind === "items" && category) parts.push(`${enc("data->>category")}=eq.${enc(category)}`);
  }
  if (game !== "all") parts.push(`game=eq.${game}`);
  if (words.length) {
    const each = words.map((w) => `or(name.ilike."*${w}*",description.ilike."*${w}*")`);
    parts.push(`and=${enc(`(${each.join(",")})`)}`);
  }
  return parts.join("&");
}

// What the page needs from a row's data. A list row carries a short text and
// no lists; a full entry carries everything.
const INFO_KEYS = ["activityTypeName", "activityLightLevel", "activityLevel", "tier", "isPvP", "points", "category", "tierTypeName"];

function entryOf(row, full) {
  const data = row.data ?? {};
  const info = {};
  for (const key of INFO_KEYS) {
    const value = data[key];
    if (value !== undefined && value !== null && value !== "" && value !== 0 && value !== false) info[key] = value;
  }
  const type = data.itemTypeDisplayName || data.itemTypeName;
  if (type) info.type = type;
  const subtitle = data.subtitle || data.displayProperties?.subtitle;
  if (subtitle) info.subtitle = subtitle;
  if (Array.isArray(data.contents)) info.itemCount = data.contents.length;
  if (data.vendorKind) info.vendorKind = data.vendorKind;
  if (full) {
    if (data.cardIntro) info.cardIntro = data.cardIntro;
    if (Array.isArray(data.contents)) info.contents = data.contents;
  }

  let description = row.description ?? "";
  if (!full && description.length > 280) description = `${description.slice(0, 277).trimEnd()}\u2026`;
  return {
    game: row.game,
    kind: kindOf(row.definition, data),
    definition: row.definition,
    hash: row.hash,
    name: row.name,
    description,
    icon: row.icon || null,
    image: full ? data.image || data.screenshot || null : null,
    info,
  };
}

const ENTRY_COLUMNS = "game,definition,hash,name,description,icon,data";
const link = (row) => ({ kind: kindOf(row.definition, row.data), game: row.game, hash: row.hash, name: row.name });

async function bungieList(query) {
  const kind = bungieKind(query.bungie, { allowAll: true });
  const game = bungieGame(query.game, { allowAll: true });
  const category = itemCategory(query.category);
  const size = Number(query.size ?? 25);
  if (!BUNGIE_SIZES.includes(size)) throw new HttpError(400, "bad_size");
  const page = Number(query.page ?? 0);
  if (!Number.isInteger(page) || page < 0 || page * size > 100000) throw new HttpError(400, "bad_page");

  const { rows, total } = await restCounted(
    `destinycorridors_manifest?select=${ENTRY_COLUMNS}` +
      `&${bungieFilter(kind, game, searchWords(query.q), category)}` +
      `&order=name.asc,game.asc,hash.asc&limit=${size}&offset=${page * size}`,
  );
  return { kind, game, category, page, size, total, rows: rows.map((row) => entryOf(row, false)) };
}

// Every kind's and type group's count in one query, from
// migrations/004_destinycorridors_bungie_counts.sql. null if that migration
// has not been run yet, so the counts are asked one by one instead.
let countsFunction = true;
async function countsAtOnce(game, words) {
  if (!countsFunction) return null;
  try {
    const result = await rpc("destinycorridors_bungie_counts", { p_game: game, p_words: words });
    return {
      counts: Object.fromEntries(Object.keys(BUNGIE_KINDS).map((k) => [k, Number(result?.counts?.[k] ?? 0)])),
      types: Object.fromEntries(ITEM_CATEGORIES.map((c) => [c, Number(result?.types?.[c] ?? 0)])),
    };
  } catch (err) {
    if (/PGRST202|\b404\b|does not exist/.test(String(err?.message))) {
      countsFunction = false; // until this instance restarts
      return null;
    }
    throw err;
  }
}

// counts=1: entries per kind (and, with migration 004, items per type group
// too). counts=types: items per type group.
async function bungieCounts(query) {
  const game = bungieGame(query.game, { allowAll: true });
  const words = searchWords(query.q);
  const count = (filter) => restCounted(`destinycorridors_manifest?select=hash&${filter}`, { head: true }).then((r) => r.total);
  const lastSync = () =>
    // Every sync rewrites the classes, so their stamp is the last sync.
    rest(
      `destinycorridors_manifest?select=synced_at&game=eq.${game === "d1" ? "d1" : "d2"}` +
        `&definition=eq.DestinyClassDefinition&order=synced_at.desc&limit=1`,
    ).then((rows) => rows?.[0]?.synced_at ?? null);

  const [atOnce, synced] = await Promise.all([countsAtOnce(game, words), query.counts === "types" ? null : lastSync()]);
  if (atOnce) return query.counts === "types" ? { game, types: atOnce.types } : { game, ...atOnce, synced };

  if (query.counts === "types") {
    const totals = await Promise.all(ITEM_CATEGORIES.map((c) => count(bungieFilter("items", game, words, c))));
    return { game, types: Object.fromEntries(ITEM_CATEGORIES.map((c, i) => [c, totals[i]])) };
  }
  const kinds = Object.keys(BUNGIE_KINDS);
  const totals = await Promise.all(kinds.map((kind) => count(bungieFilter(kind, game, words))));
  return {
    game,
    counts: Object.fromEntries(kinds.map((kind, i) => [kind, totals[i]])),
    synced,
  };
}

async function bungieEntry(query) {
  const kind = bungieKind(query.bungie, { allowAll: false });
  const game = bungieGame(query.game, { allowAll: false });
  const hash = String(query.hash ?? "");
  if (!/^\d{1,12}$/.test(hash)) throw new HttpError(400, "bad_hash");

  // By definition only: a vendor's screens open under the vendors kind.
  const [row] =
    (await rest(
      `destinycorridors_manifest?select=${ENTRY_COLUMNS}` +
        `&game=eq.${game}&hash=eq.${hash}&definition=in.(${BUNGIE_KINDS[kind].defs.join(",")})&limit=1`,
    )) ?? [];
  if (!row) throw new HttpError(404, "not_found");
  const data = row.data ?? {};
  const manifest = `destinycorridors_manifest?game=eq.${game}`;

  const wanted = REF_FIELDS.filter(
    ([field, def]) => Number(data[field]) > 0 && !(def === row.definition && Number(data[field]) === Number(row.hash)),
  );
  const isVendor = row.definition === VENDOR_DEF;
  const parents = isVendor && Array.isArray(data.parents) ? data.parents.filter((h) => Number.isInteger(h)).slice(0, 30) : [];

  const [found, curated, parentRows, screens, foundIn, toldBy] = await Promise.all([
    Promise.all(
      wanted.map(([field, def]) =>
        rest(`${manifest}&select=definition,game,hash,name,data&definition=eq.${def}&hash=eq.${Number(data[field])}&limit=1`).then(
          (rows) => [field, rows?.[0]],
        ),
      ),
    ),
    Promise.all(
      (CURATED_FOR[row.definition] ?? []).map((table) =>
        rest(
          `destinycorridors_${table}?select=slug,name` +
            `&${enc(`bungie->${game}->>hash`)}=eq.${hash}&${enc(`bungie->${game}->>def`)}=eq.${row.definition}&limit=10`,
        ).then((rows) => (rows ?? []).map((c) => ({ table, slug: c.slug, name: c.name }))),
      ),
    ).then((lists) => lists.flat()),
    // Vendors and screens this one sits inside.
    parents.length
      ? rest(`${manifest}&select=definition,game,hash,name,data->vendorKind&definition=eq.${VENDOR_DEF}&hash=in.(${parents.join(",")})`)
      : null,
    // The screens inside this vendor, with what each offers.
    isVendor
      ? restAll(
          `${manifest}&select=hash,name,description,data&definition=eq.${VENDOR_DEF}` +
            `&${enc("data->>vendorKind")}=eq.screen&${enc("data->parents")}=cs.${enc(`[${Number(hash)}]`)}&order=name.asc,hash.asc`,
        )
      : null,
    // Items: the vendors and bundles that offer this one.
    row.definition === ITEM_DEF
      ? rest(
          `${manifest}&select=definition,game,hash,name,data->vendorKind&definition=eq.${VENDOR_DEF}` +
            `&${enc("data->contents")}=cs.${enc(JSON.stringify([{ hash: Number(hash) }]))}&order=name.asc&limit=40`,
        )
      : null,
    // Lore: the items that carry this entry.
    row.definition === LORE_DEF
      ? rest(`${manifest}&select=definition,game,hash,name,data&definition=eq.${ITEM_DEF}&${enc("data->>loreHash")}=eq.${hash}&order=name.asc&limit=20`)
      : null,
  ]);

  const refs = {};
  for (const [field, ref] of found) if (ref?.name) refs[field] = link(ref);

  // Screens inside the screens, one level down, as links.
  const childScreens = screens ?? [];
  let grand = [];
  if (childScreens.length) {
    const ors = childScreens.slice(0, 40).map((s) => `data->parents.cs.[${s.hash}]`);
    grand = await restAll(
      `${manifest}&select=hash,name,data->parents&definition=eq.${VENDOR_DEF}&${enc("data->>vendorKind")}=eq.screen` +
        `&or=${enc(`(${ors.join(",")})`)}&order=name.asc,hash.asc`,
    );
  }
  // Screens sharing a name (a subclass's page for each class) are told apart
  // by the class in their identifier, else numbered.
  const sameName = new Map();
  for (const s of childScreens) sameName.set(s.name, (sameName.get(s.name) ?? 0) + 1);
  const seenName = new Map();
  const screenLabel = (s) => {
    if (sameName.get(s.name) < 2) return s.name;
    const cls = /_(HUNTER|TITAN|WARLOCK)(_|$)/.exec(String(s.data?.vendorIdentifier ?? ""))?.[1];
    const n = (seenName.get(s.name) ?? 0) + 1;
    seenName.set(s.name, n);
    return cls ? `${s.name} (${cls.charAt(0)}${cls.slice(1).toLowerCase()})` : `${s.name} (${n})`;
  };
  const screenList = childScreens.map((s) => {
    const contents = Array.isArray(s.data?.contents) ? s.data.contents : [];
    return {
      game,
      hash: s.hash,
      name: screenLabel(s),
      description: s.description ?? "",
      itemCount: contents.length,
      contents: contents.slice(0, SCREEN_CONTENTS),
      screens: grand.filter((g) => Array.isArray(g.parents) && g.parents.includes(s.hash)).map((g) => ({ kind: "vendors", game, hash: g.hash, name: g.name })),
    };
  });
  const asVendor = (r) => ({ kind: r.vendorKind === "bundle" ? "bundles" : "vendors", game: r.game, hash: r.hash, name: r.name });

  return {
    entry: entryOf(row, true),
    refs,
    curated,
    parents: (parentRows ?? []).map(asVendor),
    screens: screenList,
    foundIn: (foundIn ?? []).map(asVendor),
    toldBy: (toldBy ?? []).map(link),
  };
}

export default endpoint({
  GET: async ({ req, res, query }) => {
    if (query.bundle) return bundle(req, res);

    if (query.bungie) {
      res.setHeader("Cache-Control", CACHE);
      if (query.counts) return bungieCounts(query);
      if (query.hash) return bungieEntry(query);
      return bungieList(query);
    }

    if (query.manifest) {
      res.setHeader("Cache-Control", CACHE);
      return searchManifest(query);
    }

    const table = String(query.table ?? "");
    if (!Object.hasOwn(TABLES, table)) throw new HttpError(400, "bad_table");
    if (PAGED.has(table)) {
      if (query.version) {
        res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
        return pagedVersion(table);
      }
      if (query.names) {
        res.setHeader("Cache-Control", CACHE);
        return tableNames(table);
      }
      const page = Number(query.page ?? 0);
      if (!Number.isInteger(page) || page < 0 || page > 100) throw new HttpError(400, "bad_page");
      res.setHeader("Cache-Control", CACHE);
      return fetchPage(table, page);
    }
    res.setHeader("Cache-Control", CACHE);
    return { table, rows: (await fetchTable(table)) ?? [] };
  },
});

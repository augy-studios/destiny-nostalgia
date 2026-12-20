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
//   GET /api/infobase?manifest=<definition>&game=d1|d2&q=<name>
//                                         search Bungie's manifest by name
//
// Bungie data, the manifest table read a page at a time (too big to save in
// the browser, so the server does the searching and paging):
//
//   GET /api/infobase?bungie=<kind>|all&game=all|d1|d2&q=<words>&page=<n>&size=10|25|50|100
//                                         -> { rows, total, page, size }
//   GET /api/infobase?bungie=all&counts=1&game=...&q=...
//                                         -> { counts: { <kind>: n }, synced }
//   GET /api/infobase?bungie=<kind>&game=d1|d2&hash=<n>
//                                         one entry in full -> { entry, refs, curated }
//
// Everything here is public data, so replies are cacheable at the edge.

import { createHash } from "node:crypto";
import { endpoint, HttpError } from "../_lib/http.js";
import { rest, restAll, restCounted } from "../_lib/supabase.js";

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
  weapons: ["tier", "weapon_type", "element_slug", "lore"],
  armor: ["tier", "armor_type", "class_slug", "lore"],
};

// Thousands of rows with lore each: never in the bundle, always paged.
const PAGED = new Set(["weapons", "armor"]);
const PAGE_SIZE = 500;

const CACHE = "public, s-maxage=300, stale-while-revalidate=86400";

function fetchTable(short) {
  const columns = [...CORE, ...TABLES[short], ...STAMP].join(",");
  return restAll(`destinycorridors_${short}?select=${columns}&order=sort_order.asc,name.asc,id.asc`);
}

async function fetchPage(short, page) {
  const columns = [...CORE, ...TABLES[short], ...STAMP].join(",");
  const rows =
    (await rest(
      `destinycorridors_${short}?select=${columns}&order=sort_order.asc,name.asc,id.asc` +
        `&limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`,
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

// Each kind and the definitions it reads. Lore is Destiny 2's lore entries
// and Destiny 1's Grimoire cards. Weapons and armour have their own tables.
const BUNGIE_KINDS = {
  lore: ["DestinyLoreDefinition", "DestinyGrimoireCardDefinition"],
  activities: ["DestinyActivityDefinition"],
  destinations: ["DestinyDestinationDefinition"],
  places: ["DestinyPlaceDefinition"],
  vendors: ["DestinyVendorDefinition"],
  factions: ["DestinyFactionDefinition"],
  species: ["DestinyRaceDefinition"],
  classes: ["DestinyClassDefinition"],
  elements: ["DestinyDamageTypeDefinition"],
};
const KIND_OF = Object.fromEntries(
  Object.entries(BUNGIE_KINDS).flatMap(([kind, defs]) => defs.map((def) => [def, kind])),
);
const BUNGIE_SIZES = [10, 25, 50, 100];

// Curated tables the sync links to each definition (see fillRefs in
// scripts/sync-bungie.mjs), for "In the info base" on an entry.
const CURATED_FOR = {
  DestinyDestinationDefinition: "destinations",
  DestinyPlaceDefinition: "destinations",
  DestinyClassDefinition: "classes",
  DestinyDamageTypeDefinition: "elements",
  DestinyRaceDefinition: "species",
  DestinyFactionDefinition: "factions",
  DestinyVendorDefinition: "vendors",
  DestinyActivityDefinition: "activities",
};

// Hash fields that point at another entry of the same game, shown as links.
const REF_FIELDS = [
  ["destinationHash", "DestinyDestinationDefinition"],
  ["placeHash", "DestinyPlaceDefinition"],
  ["factionHash", "DestinyFactionDefinition"],
];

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

function bungieFilter(kind, game, words) {
  const defs = kind === "all" ? Object.values(BUNGIE_KINDS).flat() : BUNGIE_KINDS[kind];
  let filter = `definition=in.(${defs.join(",")})`;
  if (game !== "all") filter += `&game=eq.${game}`;
  if (words.length) {
    const each = words.map((w) => `or(name.ilike."*${w}*",description.ilike."*${w}*")`);
    filter += `&and=${encodeURIComponent(`(${each.join(",")})`)}`;
  }
  return filter;
}

// What the page needs from a row's data. A list row carries a short text and
// no hashes; a full entry carries everything.
const INFO_KEYS = ["activityTypeName", "activityLightLevel", "activityLevel", "tier", "isPvP", "points"];

function entryOf(row, full) {
  const data = row.data ?? {};
  const info = {};
  for (const key of INFO_KEYS) {
    const value = data[key];
    if (value !== undefined && value !== null && value !== "" && value !== 0 && value !== false) info[key] = value;
  }
  const subtitle = data.subtitle || data.displayProperties?.subtitle;
  if (subtitle) info.subtitle = subtitle;
  if (full && data.cardIntro) info.cardIntro = data.cardIntro;

  let description = row.description ?? "";
  if (!full && description.length > 280) description = `${description.slice(0, 277).trimEnd()}\u2026`;
  return {
    game: row.game,
    kind: KIND_OF[row.definition],
    definition: row.definition,
    hash: row.hash,
    name: row.name,
    description,
    info,
  };
}

async function bungieList(query) {
  const kind = bungieKind(query.bungie, { allowAll: true });
  const game = bungieGame(query.game, { allowAll: true });
  const size = Number(query.size ?? 25);
  if (!BUNGIE_SIZES.includes(size)) throw new HttpError(400, "bad_size");
  const page = Number(query.page ?? 0);
  if (!Number.isInteger(page) || page < 0 || page * size > 100000) throw new HttpError(400, "bad_page");

  const { rows, total } = await restCounted(
    `destinycorridors_manifest?select=game,definition,hash,name,description,data` +
      `&${bungieFilter(kind, game, searchWords(query.q))}` +
      `&order=name.asc,game.asc,hash.asc&limit=${size}&offset=${page * size}`,
  );
  return { kind, game, page, size, total, rows: rows.map((row) => entryOf(row, false)) };
}

async function bungieCounts(query) {
  const game = bungieGame(query.game, { allowAll: true });
  const words = searchWords(query.q);
  const kinds = Object.keys(BUNGIE_KINDS);
  const [totals, newest] = await Promise.all([
    Promise.all(
      kinds.map((kind) =>
        restCounted(`destinycorridors_manifest?select=hash&${bungieFilter(kind, game, words)}`, { head: true }),
      ),
    ),
    // Every sync rewrites the classes, so their stamp is the last sync.
    rest(
      `destinycorridors_manifest?select=synced_at&game=eq.${game === "d1" ? "d1" : "d2"}` +
        `&definition=eq.DestinyClassDefinition&order=synced_at.desc&limit=1`,
    ),
  ]);
  return {
    game,
    counts: Object.fromEntries(kinds.map((kind, i) => [kind, totals[i].total])),
    synced: newest?.[0]?.synced_at ?? null,
  };
}

async function bungieEntry(query) {
  const kind = bungieKind(query.bungie, { allowAll: false });
  const game = bungieGame(query.game, { allowAll: false });
  const hash = String(query.hash ?? "");
  if (!/^\d{1,12}$/.test(hash)) throw new HttpError(400, "bad_hash");

  const [row] =
    (await rest(
      `destinycorridors_manifest?select=game,definition,hash,name,description,data` +
        `&game=eq.${game}&hash=eq.${hash}&definition=in.(${BUNGIE_KINDS[kind].join(",")})&limit=1`,
    )) ?? [];
  if (!row) throw new HttpError(404, "not_found");

  const wanted = REF_FIELDS.filter(
    ([field, def]) => Number(row.data?.[field]) > 0 && !(def === row.definition && Number(row.data[field]) === Number(row.hash)),
  );
  const curatedTable = CURATED_FOR[row.definition];
  const [found, curated] = await Promise.all([
    Promise.all(
      wanted.map(([field, def]) =>
        rest(
          `destinycorridors_manifest?select=hash,name&game=eq.${game}&definition=eq.${def}` +
            `&hash=eq.${Number(row.data[field])}&limit=1`,
        ).then((rows) => [field, def, rows?.[0]]),
      ),
    ),
    curatedTable
      ? rest(
          `destinycorridors_${curatedTable}?select=slug,name` +
            `&bungie->${game}->>hash=eq.${hash}&bungie->${game}->>def=eq.${row.definition}&limit=10`,
        )
      : null,
  ]);

  const refs = {};
  for (const [field, def, ref] of found) {
    if (ref?.name) refs[field] = { kind: KIND_OF[def], game, hash: ref.hash, name: ref.name };
  }
  return {
    entry: entryOf(row, true),
    refs,
    curated: (curated ?? []).map((c) => ({ table: curatedTable, slug: c.slug, name: c.name })),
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
      const page = Number(query.page ?? 0);
      if (!Number.isInteger(page) || page < 0 || page > 100) throw new HttpError(400, "bad_page");
      res.setHeader("Cache-Control", CACHE);
      return fetchPage(table, page);
    }
    res.setHeader("Cache-Control", CACHE);
    return { table, rows: (await fetchTable(table)) ?? [] };
  },
});

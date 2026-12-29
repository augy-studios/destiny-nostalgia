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
//   GET /api/infobase?bungie=<kind>|all&game=...&q=<words>&match=name&size=...
//                                         the top bar's suggestions: names only
//                                         (not descriptions), names that start
//                                         with the text first -> { rows, size }
//   GET /api/infobase?bungie=all&counts=1&game=...&q=...
//                                         -> { counts: { <kind>: n }, synced }
//   GET /api/infobase?bungie=items&counts=types&game=...&q=...
//                                         -> { types: { <type group>: n } }
//   GET /api/infobase?bungie=<kind>&game=d1|d2&hash=<n>
//                                         one entry in full -> { entry, refs, curated,
//                                         parents, screens, foundIn, toldBy }
//
// Pictures are never sent as Bungie addresses: every icon and image in a reply
// is a picture token (api/_lib/picture-token.js) that /api/image turns back
// into the picture. Weapons rows also carry `aims` (where Close Up zooms in).
//
// Everything here is public data, so replies are cacheable at the edge. No
// account or game data is ever read here, and every query names the exact
// columns it needs (nothing is selected with *).

import { createHash } from "node:crypto";
import { endpoint, HttpError } from "../_lib/http.js";
import { rest, restAll, restCounted, callRemoteProcedure } from "../_lib/supabase.js";
import { keyFingerprint, pictureToken, tokenizeBungieReference } from "../_lib/picture-token.js";
import { storedAims } from "../../js/games/close-up.js";

// The columns every curated table shares, in the order the page reads them.
// The row id and update stamp stay on the server. The sort order is sent:
// rows already arrive in order, but Timeline's Lore choice orders the lore
// timeline by it when it plays from the browser's saved copy.
const CORE_COLUMNS = ["slug", "name", "games", "summary", "details", "source_urls", "bungie", "sort_order"];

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
const PAGED_TABLES = new Set(["weapons", "armor"]);
const PAGE_SIZE = 500;

const CACHE_HEADER = "public, s-maxage=300, stale-while-revalidate=86400";

// Columns added by a later migration. Until it has been run, a read that
// asks for one fails, so it is asked again without them.
const LATER_COLUMNS = new Set(["foundry"]);

// Reads a curated table with the `read` function, which is given the column
// list as text. If the database does not have a later-migration column yet,
// the read is repeated without that column.
async function readColumns(tableName, read) {
  const columns = [...CORE_COLUMNS, ...TABLES[tableName]];
  try {
    return await read(columns.join(","));
  } catch (error) {
    let errorMessage = "";
    if (error) {
      errorMessage = String(error.message);
    }
    const missingColumns = columns.filter((column) => {
      return LATER_COLUMNS.has(column) && errorMessage.includes(column);
    });
    if (!missingColumns.length) {
      throw error;
    }
    const remainingColumns = columns.filter((column) => {
      return !missingColumns.includes(column);
    });
    return read(remainingColumns.join(","));
  }
}

// A list of exotic perks (rows' details, see scripts/exotic-perks.mjs) with
// each small picture's path made a picture token.
function presentPerks(perks) {
  if (!Array.isArray(perks)) {
    return perks;
  }
  return perks.map((perk) => {
    if (typeof perk.icon !== "string") {
      return perk;
    }
    return { ...perk, icon: pictureToken(perk.icon) };
  });
}

// A row's details with the picture paths in its exotic perks and catalysts
// made picture tokens. Details without either come back as they are.
function presentDetails(details) {
  if (details === null || details === undefined || typeof details !== "object") {
    return details;
  }
  const presented = { ...details };
  if (details.perks) {
    presented.perks = {};
    for (const [game, perks] of Object.entries(details.perks)) {
      presented.perks[game] = presentPerks(perks);
    }
  }
  if (Array.isArray(details.catalysts)) {
    presented.catalysts = details.catalysts.map((catalyst) => {
      if (!catalyst.perks) {
        return catalyst;
      }
      return { ...catalyst, perks: presentPerks(catalyst.perks) };
    });
  }
  return presented;
}

// The rows of a curated table as the page may see them: every picture path in
// the "bungie" column and in weapons' and armour's exotic perks is a picture
// token (the page never learns where a picture lives; /api/image turns a
// token back into the picture). Weapons
// rows also carry `aims`, where Close Up zooms in on that weapon's picture,
// worked out here from the raw path, because the page only has the token.
function presentRows(tableName, rows) {
  if (!Array.isArray(rows)) {
    return rows;
  }
  return rows.map((row) => {
    const presented = { ...row, bungie: tokenizeBungieReference(row.bungie) };
    if (tableName === "weapons" || tableName === "armor") {
      presented.details = presentDetails(row.details);
    }
    if (tableName === "weapons" && row.bungie && row.bungie.d2 && typeof row.bungie.d2.image === "string") {
      const aims = storedAims(row.bungie.d2.image);
      if (aims !== null) {
        presented.aims = aims;
      }
    }
    return presented;
  });
}

// Every row of one curated table, in display order.
async function fetchTable(tableName) {
  const rows = await readColumns(tableName, (columns) => {
    return restAll(`destinycorridors_${tableName}?select=${columns}&order=sort_order.asc,name.asc,id.asc`);
  });
  return presentRows(tableName, rows);
}

// One page (PAGE_SIZE rows) of a paged table. `more` says whether another
// page may follow.
async function fetchPage(tableName, page) {
  let rows = await readColumns(tableName, (columns) => {
    return rest(
      `destinycorridors_${tableName}?select=${columns}&order=sort_order.asc,name.asc,id.asc` +
        `&limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`,
    );
  });
  if (rows === null || rows === undefined) {
    rows = [];
  }
  return { table: tableName, page, rows: presentRows(tableName, rows), more: rows.length === PAGE_SIZE };
}

// The newest write and the highest id: the sync stamps every row it writes,
// so this moves on each sync, and on any row added. The end of the version
// ("t2-" and a stamp of the picture key) changes when the rows' format or
// the key does, so a saved copy holding raw paths or tokens of another key is
// loaded again.
async function pagedVersion(tableName) {
  const newestRows = await rest(`destinycorridors_${tableName}?select=updated_at&order=updated_at.desc&limit=1`);
  const lastRows = await rest(`destinycorridors_${tableName}?select=id&order=id.desc&limit=1`);
  let newestStamp = "none";
  if (newestRows && newestRows[0] && newestRows[0].updated_at !== null && newestRows[0].updated_at !== undefined) {
    newestStamp = newestRows[0].updated_at;
  }
  let lastId = 0;
  if (lastRows && lastRows[0] && lastRows[0].id !== null && lastRows[0].id !== undefined) {
    lastId = lastRows[0].id;
  }
  return { table: tableName, version: `${newestStamp}/${lastId}/t2-${keyFingerprint()}` };
}

// Every name in a paged table, and nothing else: small enough for one reply.
async function tableNames(tableName) {
  let rows = await restAll(`destinycorridors_${tableName}?select=name&order=name.asc,id.asc`);
  if (rows === null || rows === undefined) {
    rows = [];
  }
  const names = rows
    .map((row) => {
      return row.name;
    })
    .filter((name) => {
      return typeof name === "string" && name !== "";
    });
  return { table: tableName, names: [...new Set(names)] };
}

// All the curated tables except the paged ones, in one reply, with an ETag
// so a browser that already has this version gets a 304 and no body.
async function bundle(request, response) {
  const tableNamesInBundle = Object.keys(TABLES).filter((tableName) => {
    return !PAGED_TABLES.has(tableName);
  });
  const lists = await Promise.all(tableNamesInBundle.map(fetchTable));
  const tables = {};
  tableNamesInBundle.forEach((tableName, index) => {
    let rows = lists[index];
    if (rows === null || rows === undefined) {
      rows = [];
    }
    tables[tableName] = rows;
  });

  // The version is a hash of the content, so it only changes when the data does.
  const version = createHash("sha1").update(JSON.stringify(tables)).digest("hex").slice(0, 16);
  const etag = `"${version}"`;

  response.setHeader("Cache-Control", CACHE_HEADER);
  response.setHeader("ETag", etag);

  let sentEtags = request.headers["if-none-match"];
  if (sentEtags === null || sentEtags === undefined) {
    sentEtags = "";
  }
  const sentEtagList = String(sentEtags).split(",").map((sentEtag) => {
    return sentEtag.trim().replace(/^W\//, "");
  });
  if (sentEtagList.includes(etag)) {
    response.status(304).end();
    return undefined;
  }
  return { version, tables };
}

// The token for a Bungie picture path, or null when there is none (or it is
// not a usable path).
function tokenOrNull(path) {
  if (typeof path !== "string" || path === "") {
    return null;
  }
  return pictureToken(path);
}

const DEFINITION_PATTERN = /^Destiny[A-Za-z]{2,60}Definition$/;

// Searches Bungie's manifest by name for one kind of definition. Returns
// { results } with at most 50 entries.
async function searchManifest(query) {
  const definition = String(query.manifest);
  if (!DEFINITION_PATTERN.test(definition)) {
    throw new HttpError(400, "bad_definition");
  }
  let game = "d2";
  if (query.game !== null && query.game !== undefined) {
    game = String(query.game);
  }
  if (game !== "d1" && game !== "d2") {
    throw new HttpError(400, "bad_game");
  }

  // PostgREST treats * , ( ) as syntax inside filter values, so drop them.
  let searchText = "";
  if (query.q !== null && query.q !== undefined) {
    searchText = String(query.q);
  }
  searchText = searchText.replace(/[*,()%\\]/g, " ").trim().slice(0, 80);
  let path =
    `destinycorridors_manifest?select=game,definition,hash,name,description,icon` +
    `&game=eq.${game}&definition=eq.${definition}&order=name.asc&limit=50`;
  if (searchText) {
    path += `&name=ilike.${encodeURIComponent(`*${searchText}*`)}`;
  } else {
    path += "&name=not.is.null";
  }

  const rows = await rest(path);
  let results = [];
  if (rows) {
    results = rows.map((row) => {
      return { ...row, icon: tokenOrNull(row.icon) };
    });
  }
  return { results };
}

// ---------------------------------------------------------------------------
// Bungie data
// ---------------------------------------------------------------------------

const ITEM_DEFINITION = "DestinyInventoryItemDefinition";
const VENDOR_DEFINITION = "DestinyVendorDefinition";
const LORE_DEFINITION = "DestinyLoreDefinition";

// Each kind: the definitions it reads, and for vendor definitions which of
// them (scripts/sync-bungie.mjs sorts vendors into real vendors, bundles
// (packs a vendor sells) and screens (pages inside a vendor's menu, shown
// inside that vendor's entry, never listed). Lore is Destiny 2's lore entries
// and Destiny 1's Grimoire cards.
const BUNGIE_KINDS = {
  lore: { definitions: [LORE_DEFINITION, "DestinyGrimoireCardDefinition"] },
  items: { definitions: [ITEM_DEFINITION] },
  activities: { definitions: ["DestinyActivityDefinition"] },
  destinations: { definitions: ["DestinyDestinationDefinition"] },
  places: { definitions: ["DestinyPlaceDefinition"] },
  vendors: { definitions: [VENDOR_DEFINITION], vendorKind: "vendor" },
  bundles: { definitions: [VENDOR_DEFINITION], vendorKind: "bundle" },
  factions: { definitions: ["DestinyFactionDefinition"] },
  species: { definitions: ["DestinyRaceDefinition"] },
  classes: { definitions: ["DestinyClassDefinition"] },
  elements: { definitions: ["DestinyDamageTypeDefinition"] },
};

// For every definition that belongs to exactly one kind (everything except
// vendor definitions, which are split by vendorKind), which kind that is.
const PLAIN_KIND_OF_DEFINITION = Object.fromEntries(
  Object.entries(BUNGIE_KINDS)
    .filter(([, kindSpec]) => {
      return !kindSpec.vendorKind;
    })
    .flatMap(([kind, kindSpec]) => {
      return kindSpec.definitions.map((definition) => {
        return [definition, kind];
      });
    }),
);

// The kind a manifest row belongs to. Vendor definitions are told apart by
// their vendorKind ("bundle" or anything else).
function kindOf(definition, vendorKind) {
  if (definition === VENDOR_DEFINITION) {
    if (vendorKind === "bundle") {
      return "bundles";
    }
    return "vendors";
  }
  return PLAIN_KIND_OF_DEFINITION[definition];
}

const BUNGIE_SIZES = [10, 25, 50, 100];

// The Items kind's type groups (the sync's ITEM_CATEGORIES).
const ITEM_CATEGORIES = [
  "Weapon", "Armour", "Ornament", "Shader", "Emote", "Ship", "Vehicle", "Ghost", "Emblem", "Transmat",
  "Finisher", "Mod", "Perk", "Engram", "Package", "Quest", "Bounty", "Consumable", "Material", "Other",
];

// Curated tables the sync links to each definition (see fillRefs and the
// weapons and armour in scripts/sync-bungie.mjs), for "In the info base".
const CURATED_TABLES_FOR_DEFINITION = {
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
const REFERENCE_FIELDS = [
  ["destinationHash", "DestinyDestinationDefinition"],
  ["placeHash", "DestinyPlaceDefinition"],
  ["factionHash", "DestinyFactionDefinition"],
  ["loreHash", LORE_DEFINITION],
  ["previewVendorHash", VENDOR_DEFINITION],
];

// A screen's contents in its vendor's entry; open the screen for the rest.
const SCREEN_CONTENTS = 60;

// Reads and checks the game query value: "d1" or "d2", or also "all" when
// allowed (and used when the value is missing).
function bungieGame(value, { allowAll }) {
  let defaultGame = "";
  if (allowAll) {
    defaultGame = "all";
  }
  let game = defaultGame;
  if (value !== null && value !== undefined) {
    game = String(value);
  }
  if (game === "d1" || game === "d2" || (allowAll && game === "all")) {
    return game;
  }
  throw new HttpError(400, "bad_game");
}

// Reads and checks the kind query value, which must be one of BUNGIE_KINDS
// (or "all" when allowed).
function bungieKind(value, { allowAll }) {
  let kind = "";
  if (value !== null && value !== undefined) {
    kind = String(value);
  }
  if (Object.hasOwn(BUNGIE_KINDS, kind) || (allowAll && kind === "all")) {
    return kind;
  }
  throw new HttpError(400, "bad_kind");
}

// The item type group asked for, or null for none. Throws on an unknown one.
function itemCategory(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  if (ITEM_CATEGORIES.includes(String(value))) {
    return String(value);
  }
  throw new HttpError(400, "bad_category");
}

// Up to five words, each to be found in the name or the text. Characters
// PostgREST or ilike would read as syntax are dropped.
function searchWords(searchText) {
  let text = "";
  if (searchText !== null && searchText !== undefined) {
    text = String(searchText);
  }
  return text
    .replace(/[*%\\"(),]/g, " ")
    .trim()
    .slice(0, 80)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);
}

const encodeValue = encodeURIComponent;

// The PostgREST filters for one kind (or all of them), game, search and type.
// Each search word must be in the name or the description, or with
// isNameOnly set, in the name.
function bungieFilter(kind, game, words, category = null, isNameOnly = false) {
  const parts = [];
  if (kind === "all") {
    const plainDefinitions = Object.values(BUNGIE_KINDS)
      .filter((kindSpec) => {
        return !kindSpec.vendorKind;
      })
      .flatMap((kindSpec) => {
        return kindSpec.definitions;
      });
    const allKindsFilter =
      `(definition.in.(${plainDefinitions.join(",")}),` +
      `and(definition.eq.${VENDOR_DEFINITION},data->>vendorKind.in.(vendor,bundle)))`;
    parts.push(`or=${encodeValue(allKindsFilter)}`);
  } else {
    const kindSpec = BUNGIE_KINDS[kind];
    parts.push(`definition=in.(${kindSpec.definitions.join(",")})`);
    if (kindSpec.vendorKind) {
      parts.push(`${encodeValue("data->>vendorKind")}=eq.${kindSpec.vendorKind}`);
    }
    if (kind === "items" && category) {
      parts.push(`${encodeValue("data->>category")}=eq.${encodeValue(category)}`);
    }
  }
  if (game !== "all") {
    parts.push(`game=eq.${game}`);
  }
  if (words.length) {
    const wordFilters = words.map((word) => {
      if (isNameOnly) {
        return `name.ilike."*${word}*"`;
      }
      return `or(name.ilike."*${word}*",description.ilike."*${word}*")`;
    });
    parts.push(`and=${encodeValue(`(${wordFilters.join(",")})`)}`);
  }
  return parts.join("&");
}

// What the page needs from a row's data. A list row carries a short text and
// no lists; a full entry carries everything.
const INFO_KEYS = ["activityTypeName", "activityLightLevel", "activityLevel", "tier", "isPvP", "points", "category", "tierTypeName"];

// The keys of a manifest row's stored data that an entry shows, in a list or
// in full, and the ones only a full entry shows. Each is asked of the
// database one by one (as a top level column of the same name), so the whole
// stored data object, with everything Bungie sends, is never read.
const LIST_DATA_KEYS = [...INFO_KEYS, "itemTypeDisplayName", "itemTypeName", "subtitle", "contents", "vendorKind"];
const FULL_ONLY_DATA_KEYS = ["cardIntro", "image", "screenshot"];

// The manifest columns for a list row and for a full entry, as PostgREST
// select text. "key:data->key" asks for one key of the data object; the
// subtitle may also sit under displayProperties.
const LIST_COLUMNS = [
  "game,definition,hash,name,description,icon",
  ...LIST_DATA_KEYS.map((key) => {
    return `${key}:data->${key}`;
  }),
  "displaySubtitle:data->displayProperties->>subtitle",
].join(",");
const FULL_COLUMNS = [
  LIST_COLUMNS,
  ...FULL_ONLY_DATA_KEYS.map((key) => {
    return `${key}:data->${key}`;
  }),
].join(",");

// Turns a manifest row (read with LIST_COLUMNS or FULL_COLUMNS) into the
// entry the page shows. With isFull the description is complete and the
// picture, card intro and contents are included.
function entryOf(row, isFull) {
  const info = {};
  for (const key of INFO_KEYS) {
    const value = row[key];
    if (value !== undefined && value !== null && value !== "" && value !== 0 && value !== false) {
      info[key] = value;
    }
  }
  let type = row.itemTypeDisplayName;
  if (!type) {
    type = row.itemTypeName;
  }
  if (type) {
    info.type = type;
  }
  let subtitle = row.subtitle;
  if (!subtitle) {
    subtitle = row.displaySubtitle;
  }
  if (subtitle) {
    info.subtitle = subtitle;
  }
  if (Array.isArray(row.contents)) {
    info.itemCount = row.contents.length;
  }
  if (row.vendorKind) {
    info.vendorKind = row.vendorKind;
  }
  if (isFull) {
    if (row.cardIntro) {
      info.cardIntro = row.cardIntro;
    }
    if (Array.isArray(row.contents)) {
      info.contents = row.contents;
    }
  }

  let description = row.description;
  if (description === null || description === undefined) {
    description = "";
  }
  if (!isFull && description.length > 280) {
    description = `${description.slice(0, 277).trimEnd()}\u2026`;
  }

  const icon = tokenOrNull(row.icon);
  let image = null;
  if (isFull) {
    let imagePath = row.image;
    if (!imagePath) {
      imagePath = row.screenshot;
    }
    image = tokenOrNull(imagePath);
  }
  return {
    game: row.game,
    kind: kindOf(row.definition, row.vendorKind),
    definition: row.definition,
    hash: row.hash,
    name: row.name,
    description,
    icon,
    image,
    info,
  };
}

// A short link to another entry: { kind, game, hash, name }. `row.vendorKind`
// is only present on vendor rows.
function linkTo(row) {
  return { kind: kindOf(row.definition, row.vendorKind), game: row.game, hash: row.hash, name: row.name };
}

// The entries whose name holds every search word, for the top bar's
// suggestions. Sorting by name alone would fill the reply with names that
// merely contain the text (hundreds of names contain "osir", and only a few
// start with it), so two lists are asked for at once: names that start with
// the text, then names that hold it anywhere. The first list comes first,
// repeats are dropped and the whole is cut to size. Returns { kind, game,
// category, size, rows }.
async function bungieNameMatches(kind, game, words, category, size) {
  const filter = bungieFilter(kind, game, words, category, true);
  const order = `&order=name.asc,game.asc,hash.asc&limit=${size}`;
  const startPattern = `${words.join(" ")}*`;
  const [startRows, anywhereRows] = await Promise.all([
    rest(`destinycorridors_manifest?select=${LIST_COLUMNS}&${filter}&name=ilike.${encodeValue(startPattern)}${order}`),
    rest(`destinycorridors_manifest?select=${LIST_COLUMNS}&${filter}${order}`),
  ]);
  const foundRows = [];
  for (const replyRows of [startRows, anywhereRows]) {
    if (Array.isArray(replyRows)) {
      foundRows.push(...replyRows);
    }
  }
  const rows = [];
  const keysSeen = new Set();
  for (const row of foundRows) {
    if (rows.length >= size) {
      break;
    }
    const key = `${row.definition}|${row.game}|${row.hash}`;
    if (keysSeen.has(key)) {
      continue;
    }
    keysSeen.add(key);
    rows.push(entryOf(row, false));
  }
  return { kind, game, category, size, rows };
}

// One page of Bungie entries for a kind (or all), game, search words and
// item type group. Returns { kind, game, category, page, size, total, rows }.
// With match=name and search words, returns the best name matches instead
// (see bungieNameMatches).
async function bungieList(query) {
  const kind = bungieKind(query.bungie, { allowAll: true });
  const game = bungieGame(query.game, { allowAll: true });
  const category = itemCategory(query.category);
  let size = 25;
  if (query.size !== null && query.size !== undefined) {
    size = Number(query.size);
  }
  if (!BUNGIE_SIZES.includes(size)) {
    throw new HttpError(400, "bad_size");
  }
  let page = 0;
  if (query.page !== null && query.page !== undefined) {
    page = Number(query.page);
  }
  if (!Number.isInteger(page) || page < 0 || page * size > 100000) {
    throw new HttpError(400, "bad_page");
  }

  const words = searchWords(query.q);
  if (query.match === "name" && words.length > 0) {
    return bungieNameMatches(kind, game, words, category, size);
  }

  const { rows, total } = await restCounted(
    `destinycorridors_manifest?select=${LIST_COLUMNS}` +
      `&${bungieFilter(kind, game, words, category)}` +
      `&order=name.asc,game.asc,hash.asc&limit=${size}&offset=${page * size}`,
  );
  const entries = rows.map((row) => {
    return entryOf(row, false);
  });
  return { kind, game, category, page, size, total, rows: entries };
}

// A count read from a counts object, 0 when it is missing.
function countAt(countsObject, key) {
  if (!countsObject) {
    return 0;
  }
  const value = countsObject[key];
  if (value === null || value === undefined) {
    return 0;
  }
  return Number(value);
}

// Every kind's and type group's count in one query, from
// migrations/004_destinycorridors_bungie_counts.sql. null if that migration
// has not been run yet, so the counts are asked one by one instead.
let isCountsFunctionAvailable = true;
async function countsAtOnce(game, words) {
  if (!isCountsFunctionAvailable) {
    return null;
  }
  try {
    const result = await callRemoteProcedure("destinycorridors_bungie_counts", { p_game: game, p_words: words });
    let kindCounts;
    let typeCounts;
    if (result) {
      kindCounts = result.counts;
      typeCounts = result.types;
    }
    const counts = {};
    for (const kind of Object.keys(BUNGIE_KINDS)) {
      counts[kind] = countAt(kindCounts, kind);
    }
    const types = {};
    for (const category of ITEM_CATEGORIES) {
      types[category] = countAt(typeCounts, category);
    }
    return { counts, types };
  } catch (error) {
    let errorMessage = "";
    if (error) {
      errorMessage = String(error.message);
    }
    if (/PGRST202|\b404\b|does not exist/.test(errorMessage)) {
      isCountsFunctionAvailable = false; // until this instance restarts
      return null;
    }
    throw error;
  }
}

// How many manifest rows match a filter (the count alone, no rows).
async function countMatching(filter) {
  const result = await restCounted(`destinycorridors_manifest?select=hash&${filter}`, { head: true });
  return result.total;
}

// counts=1: entries per kind (and, with migration 004, items per type group
// too). counts=types: items per type group.
async function bungieCounts(query) {
  const game = bungieGame(query.game, { allowAll: true });
  const words = searchWords(query.q);
  const isTypesOnly = query.counts === "types";

  // When the page last synced: every sync rewrites the classes, so their
  // stamp is the last sync.
  async function lastSyncStamp() {
    let syncedGame = "d2";
    if (game === "d1") {
      syncedGame = "d1";
    }
    const rows = await rest(
      `destinycorridors_manifest?select=synced_at&game=eq.${syncedGame}` +
        `&definition=eq.DestinyClassDefinition&order=synced_at.desc&limit=1`,
    );
    if (rows && rows[0] && rows[0].synced_at !== null && rows[0].synced_at !== undefined) {
      return rows[0].synced_at;
    }
    return null;
  }

  const atOncePromise = countsAtOnce(game, words);
  let syncedPromise = null;
  if (!isTypesOnly) {
    syncedPromise = lastSyncStamp();
  }
  const [atOnce, synced] = await Promise.all([atOncePromise, syncedPromise]);
  if (atOnce) {
    if (isTypesOnly) {
      return { game, types: atOnce.types };
    }
    return { game, ...atOnce, synced };
  }

  if (isTypesOnly) {
    const totals = await Promise.all(
      ITEM_CATEGORIES.map((category) => {
        return countMatching(bungieFilter("items", game, words, category));
      }),
    );
    const types = {};
    ITEM_CATEGORIES.forEach((category, index) => {
      types[category] = totals[index];
    });
    return { game, types };
  }
  const kinds = Object.keys(BUNGIE_KINDS);
  const totals = await Promise.all(
    kinds.map((kind) => {
      return countMatching(bungieFilter(kind, game, words));
    }),
  );
  const counts = {};
  kinds.forEach((kind, index) => {
    counts[kind] = totals[index];
  });
  return { game, counts, synced };
}

// The entry's own hash fields that link to other entries, and its parents
// list, read from the stored data one key at a time.
const REFERENCE_COLUMNS = [
  ...REFERENCE_FIELDS.map(([field]) => {
    return `${field}:data->${field}`;
  }),
  "parents:data->parents",
].join(",");

// Looks up the entry another entry points at through one hash field.
// Returns [field, row] (row is undefined when nothing matches).
async function findReferencedEntry(manifestPath, field, definition, hashValue) {
  const rows = await rest(
    `${manifestPath}&select=definition,game,hash,name,data->vendorKind&definition=eq.${definition}&hash=eq.${hashValue}&limit=1`,
  );
  let foundRow;
  if (rows) {
    foundRow = rows[0];
  }
  return [field, foundRow];
}

// The curated (hand written) info base pages the sync linked to one Bungie
// entry, in one curated table.
async function findCuratedLinks(game, hash, definition, table) {
  const rows = await rest(
    `destinycorridors_${table}?select=slug,name` +
      `&${encodeValue(`bungie->${game}->>hash`)}=eq.${hash}&${encodeValue(`bungie->${game}->>def`)}=eq.${definition}&limit=10`,
  );
  let curatedRows = [];
  if (rows) {
    curatedRows = rows;
  }
  return curatedRows.map((curatedRow) => {
    return { table, slug: curatedRow.slug, name: curatedRow.name };
  });
}

// One Bungie entry in full, with the entries it links to, the curated pages
// that cover it, and (for vendors) its parents and screens.
async function bungieEntry(query) {
  const kind = bungieKind(query.bungie, { allowAll: false });
  const game = bungieGame(query.game, { allowAll: false });
  let hash = "";
  if (query.hash !== null && query.hash !== undefined) {
    hash = String(query.hash);
  }
  if (!/^\d{1,12}$/.test(hash)) {
    throw new HttpError(400, "bad_hash");
  }

  // By definition only: a vendor's screens open under the vendors kind.
  const entryRows = await rest(
    `destinycorridors_manifest?select=${FULL_COLUMNS},${REFERENCE_COLUMNS}` +
      `&game=eq.${game}&hash=eq.${hash}&definition=in.(${BUNGIE_KINDS[kind].definitions.join(",")})&limit=1`,
  );
  let row;
  if (entryRows) {
    row = entryRows[0];
  }
  if (!row) {
    throw new HttpError(404, "not_found");
  }
  const manifestPath = `destinycorridors_manifest?game=eq.${game}`;

  const wantedReferences = REFERENCE_FIELDS.filter(([field, definition]) => {
    const isSameEntry = definition === row.definition && Number(row[field]) === Number(row.hash);
    return Number(row[field]) > 0 && !isSameEntry;
  });
  const isVendor = row.definition === VENDOR_DEFINITION;
  let parents = [];
  if (isVendor && Array.isArray(row.parents)) {
    parents = row.parents
      .filter((parentHash) => {
        return Number.isInteger(parentHash);
      })
      .slice(0, 30);
  }

  // The loose ends are looked up all at once.
  async function findCuratedLinksForAllTables() {
    let tables = CURATED_TABLES_FOR_DEFINITION[row.definition];
    if (tables === null || tables === undefined) {
      tables = [];
    }
    const lists = await Promise.all(
      tables.map((table) => {
        return findCuratedLinks(game, hash, row.definition, table);
      }),
    );
    return lists.flat();
  }

  const [foundReferences, curated, parentRows, screens, foundInRows, toldByRows] = await Promise.all([
    Promise.all(
      wantedReferences.map(([field, definition]) => {
        return findReferencedEntry(manifestPath, field, definition, Number(row[field]));
      }),
    ),
    findCuratedLinksForAllTables(),
    // Vendors and screens this one sits inside.
    loadWhen(parents.length > 0, () => {
      return rest(
        `${manifestPath}&select=definition,game,hash,name,data->vendorKind&definition=eq.${VENDOR_DEFINITION}&hash=in.(${parents.join(",")})`,
      );
    }),
    // The screens inside this vendor, with what each offers.
    loadWhen(isVendor, () => {
      return restAll(
        `${manifestPath}&select=hash,name,description,contents:data->contents,vendorIdentifier:data->>vendorIdentifier` +
          `&definition=eq.${VENDOR_DEFINITION}` +
          `&${encodeValue("data->>vendorKind")}=eq.screen&${encodeValue("data->parents")}=cs.${encodeValue(`[${Number(hash)}]`)}&order=name.asc,hash.asc`,
      );
    }),
    // Items: the vendors and bundles that offer this one.
    loadWhen(row.definition === ITEM_DEFINITION, () => {
      return rest(
        `${manifestPath}&select=definition,game,hash,name,data->vendorKind&definition=eq.${VENDOR_DEFINITION}` +
          `&${encodeValue("data->contents")}=cs.${encodeValue(JSON.stringify([{ hash: Number(hash) }]))}&order=name.asc&limit=40`,
      );
    }),
    // Lore: the items that carry this entry.
    loadWhen(row.definition === LORE_DEFINITION, () => {
      return rest(
        `${manifestPath}&select=definition,game,hash,name&definition=eq.${ITEM_DEFINITION}&${encodeValue("data->>loreHash")}=eq.${hash}&order=name.asc&limit=20`,
      );
    }),
  ]);

  const references = {};
  for (const [field, referencedRow] of foundReferences) {
    if (referencedRow && referencedRow.name) {
      references[field] = linkTo(referencedRow);
    }
  }

  // Screens inside the screens, one level down, as links.
  let childScreens = [];
  if (screens) {
    childScreens = screens;
  }
  let grandchildScreens = [];
  if (childScreens.length) {
    const parentConditions = childScreens.slice(0, 40).map((screen) => {
      return `data->parents.cs.[${screen.hash}]`;
    });
    grandchildScreens = await restAll(
      `${manifestPath}&select=hash,name,data->parents&definition=eq.${VENDOR_DEFINITION}&${encodeValue("data->>vendorKind")}=eq.screen` +
        `&or=${encodeValue(`(${parentConditions.join(",")})`)}&order=name.asc,hash.asc`,
    );
  }
  // Screens sharing a name (a subclass's page for each class) are told apart
  // by the class in their identifier, else numbered.
  const nameCounts = new Map();
  for (const screen of childScreens) {
    let previousCount = nameCounts.get(screen.name);
    if (previousCount === null || previousCount === undefined) {
      previousCount = 0;
    }
    nameCounts.set(screen.name, previousCount + 1);
  }
  const numberedSoFar = new Map();

  // The name to show for one screen: its own name when that is unique,
  // otherwise the name followed by its class, or by a number.
  function screenLabel(screen) {
    if (nameCounts.get(screen.name) < 2) {
      return screen.name;
    }
    let identifier = "";
    if (screen.vendorIdentifier !== null && screen.vendorIdentifier !== undefined) {
      identifier = String(screen.vendorIdentifier);
    }
    const classMatch = /_(HUNTER|TITAN|WARLOCK)(_|$)/.exec(identifier);
    let className;
    if (classMatch) {
      className = classMatch[1];
    }
    let previousNumber = numberedSoFar.get(screen.name);
    if (previousNumber === null || previousNumber === undefined) {
      previousNumber = 0;
    }
    const screenNumber = previousNumber + 1;
    numberedSoFar.set(screen.name, screenNumber);
    if (className) {
      return `${screen.name} (${className.charAt(0)}${className.slice(1).toLowerCase()})`;
    }
    return `${screen.name} (${screenNumber})`;
  }

  const screenList = childScreens.map((screen) => {
    let contents = [];
    if (Array.isArray(screen.contents)) {
      contents = screen.contents;
    }
    let description = screen.description;
    if (description === null || description === undefined) {
      description = "";
    }
    const nestedScreens = grandchildScreens
      .filter((grandchild) => {
        return Array.isArray(grandchild.parents) && grandchild.parents.includes(screen.hash);
      })
      .map((grandchild) => {
        return { kind: "vendors", game, hash: grandchild.hash, name: grandchild.name };
      });
    return {
      game,
      hash: screen.hash,
      name: screenLabel(screen),
      description,
      itemCount: contents.length,
      contents: contents.slice(0, SCREEN_CONTENTS),
      screens: nestedScreens,
    };
  });

  // A vendor or bundle as a link; `vendorKind` says which.
  function asVendorLink(vendorRow) {
    let linkKind = "vendors";
    if (vendorRow.vendorKind === "bundle") {
      linkKind = "bundles";
    }
    return { kind: linkKind, game: vendorRow.game, hash: vendorRow.hash, name: vendorRow.name };
  }

  let parentList = [];
  if (parentRows) {
    parentList = parentRows;
  }
  let foundInList = [];
  if (foundInRows) {
    foundInList = foundInRows;
  }
  let toldByList = [];
  if (toldByRows) {
    toldByList = toldByRows;
  }
  return {
    entry: entryOf(row, true),
    refs: references,
    curated,
    parents: parentList.map(asVendorLink),
    screens: screenList,
    foundIn: foundInList.map(asVendorLink),
    toldBy: toldByList.map(linkTo),
  };
}

// Runs `load` and returns its result when `condition` is true; otherwise
// returns null without running it.
function loadWhen(condition, load) {
  if (condition) {
    return load();
  }
  return null;
}

export default endpoint({
  async GET({ request, response, query }) {
    if (query.bundle) {
      return bundle(request, response);
    }

    if (query.bungie) {
      response.setHeader("Cache-Control", CACHE_HEADER);
      if (query.counts) {
        return bungieCounts(query);
      }
      if (query.hash) {
        return bungieEntry(query);
      }
      return bungieList(query);
    }

    if (query.manifest) {
      response.setHeader("Cache-Control", CACHE_HEADER);
      return searchManifest(query);
    }

    let table = "";
    if (query.table !== null && query.table !== undefined) {
      table = String(query.table);
    }
    if (!Object.hasOwn(TABLES, table)) {
      throw new HttpError(400, "bad_table");
    }
    if (PAGED_TABLES.has(table)) {
      if (query.version) {
        response.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
        return pagedVersion(table);
      }
      if (query.names) {
        response.setHeader("Cache-Control", CACHE_HEADER);
        return tableNames(table);
      }
      let page = 0;
      if (query.page !== null && query.page !== undefined) {
        page = Number(query.page);
      }
      if (!Number.isInteger(page) || page < 0 || page > 100) {
        throw new HttpError(400, "bad_page");
      }
      response.setHeader("Cache-Control", CACHE_HEADER);
      return fetchPage(table, page);
    }
    response.setHeader("Cache-Control", CACHE_HEADER);
    let rows = await fetchTable(table);
    if (rows === null || rows === undefined) {
      rows = [];
    }
    return { table, rows };
  },
});

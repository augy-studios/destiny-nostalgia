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
// Everything here is public data, so replies are cacheable at the edge.

import { createHash } from "node:crypto";
import { endpoint, HttpError } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";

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
  return rest(`destinycorridors_${short}?select=${columns}&order=sort_order.asc,name.asc&limit=5000`);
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

export default endpoint({
  GET: async ({ req, res, query }) => {
    if (query.bundle) return bundle(req, res);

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

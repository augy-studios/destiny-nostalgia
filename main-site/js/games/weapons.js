// What the gear games share: the rows of the weapons and armour tables and
// the little rules for telling pieces of gear apart. Flavour Text [Weapons]
// (js/games/flavour-text.js), Flavour Text [Armour]
// (js/games/flavour-text-armour.js) and Close Up (js/games/close-up.js) all
// read their questions from here.
//
// gearRows (and weaponRows) run on the server (they read the database);
// savedGear (and savedWeapons) run in the browser (they read the info
// base's saved copy). Everything else is pure, as a game's rules must be.

// A Destiny 2 screenshot path, as the gear tables store it: a path on
// bungie.net, never a full address.
export const IMAGE_PATH = /^\/[A-Za-z0-9_./-]{1,200}$/;

// A picture token made by the server (api/_lib/picture-token.js): a "~" and
// base64url text. Everything the server sends to the page names pictures
// this way, so the page never learns where a picture is kept.
export const PICTURE_TOKEN = /^~[A-Za-z0-9_-]{40,400}$/;

// Whether a value is a picture reference a game may hold: a stored path (the
// server's own copy) or a token (what the browser is given). Games only ever
// compare references for equality, so both kinds judge the same.
export function isPictureReference(value) {
  if (typeof value !== "string") {
    return false;
  }
  if (IMAGE_PATH.test(value)) {
    return true;
  }
  return PICTURE_TOKEN.test(value);
}

// A list of zoom aims for Close Up, [across1, down1, across2, down2, ...] in
// whole percents from 0 to 100, as the info base's weapons rows carry them
// (api/infobase adds them, because the picture there is a token with no file
// name to look the aims up by). Returns the list, or null when the value is
// not a usable list.
export function readAims(value) {
  if (!Array.isArray(value) || value.length < 2 || value.length % 2 !== 0) {
    return null;
  }
  const isAllPercents = value.every((entry) => {
    return Number.isInteger(entry) && entry >= 0 && entry <= 100;
  });
  if (!isAllPercents) {
    return null;
  }
  return value;
}

// A weapon's damage type, from weapons.element_slug (the slugs
// scripts/sync-bungie.mjs writes, ELEMENT_SLUGS there).
export const ELEMENTS = { kinetic: "Kinetic", arc: "Arc", solar: "Solar", void: "Void", stasis: "Stasis", strand: "Strand" };

// Weapons that are one model under a new code share a family: "Bad News"
// and "Bad News XF4354", "IKELOS_SG_v1.0.1" and "IKELOS_SG_v1.0.2".
export function family(name) {
  return String(name)
    .toLowerCase()
    .replace(/\s+x[a-z]{1,2}\d{3,5}$/, "")
    .replace(/_v\d+(\.\d+)*$/, "")
    .replace(/[^a-z0-9]+/g, "");
}

// Text made comparable: lower case, one space between words, trimmed.
// Null and undefined count as empty text.
export function normalise(text) {
  let safeText = text;
  if (safeText === null || safeText === undefined) {
    safeText = "";
  }
  return String(safeText).toLowerCase().replace(/\s+/g, " ").trim();
}

// The message of an error, or empty text when there is none to read.
function messageOfError(error) {
  if (error === null || error === undefined) {
    return "";
  }
  return String(error.message);
}

// Server only: rows of one gear table from the database, kept warm for
// ten minutes. Each table and filter pair has its own copy.
//
//   table            the table's name, e.g. "destinycorridors_weapons"
//   columns          the PostgREST select list to ask for
//   filter           a PostgREST filter, e.g. "summary=not.is.null"
//   optionalColumns  columns that an older database may not have yet, e.g.
//                    "foundry" (added by migration 006); null for none
//
// When the database complains about an optional column, the rows are asked
// for again without them, so the game still plays.
const serverRows = new Map();
const SERVER_ROWS_LIFETIME_MILLISECONDS = 10 * 60 * 1000;

export async function gearRows(table, columns, filter, optionalColumns) {
  const cacheKey = `${table}|${filter}`;
  const kept = serverRows.get(cacheKey);
  if (kept && Date.now() - kept.keptAt < SERVER_ROWS_LIFETIME_MILLISECONDS) {
    return kept.rows;
  }
  const { restAll } = await import("../../api/_lib/supabase.js");
  function pathFor(selectList) {
    return `${table}?select=${selectList}&${filter}&order=id.asc`;
  }
  let rows;
  if (optionalColumns === null || optionalColumns === undefined) {
    rows = await restAll(pathFor(columns));
  } else {
    try {
      rows = await restAll(pathFor(`${columns},${optionalColumns}`));
    } catch (error) {
      // An older database has no such column; play without it.
      if (!messageOfError(error).includes(optionalColumns)) {
        throw error;
      }
      rows = await restAll(pathFor(columns));
    }
  }
  serverRows.set(cacheKey, { keptAt: Date.now(), rows: rows });
  return rows;
}

// Server only: weapons from the database, kept warm for ten minutes.
// filter is a PostgREST filter: Flavour Text asks only for weapons with
// flavour text ("summary=not.is.null"), Close Up for those with a Destiny 2
// screenshot ("bungie->d2->>image=not.is.null"). Each filter has its own copy.
export async function weaponRows(filter = "summary=not.is.null") {
  const columns = "slug,name,tier,weapon_type,element_slug,summary,games,look:bungie->d2->>image";
  return gearRows("destinycorridors_weapons", columns, filter, "foundry");
}

// Browser only: the info base's saved copy of one gear table (IndexedDB,
// written by js/infobase.js when the table's tab loads). The key is
// "gear:weapons" or "gear:armor". Resolves to the rows, or null when there
// is no saved copy or the browser cannot read it.
export function savedGear(key) {
  return new Promise((resolve) => {
    try {
      const openRequest = globalThis.indexedDB.open("destinycorridors", 1);
      openRequest.onupgradeneeded = () => {
        if (!openRequest.result.objectStoreNames.contains("infobase")) {
          openRequest.result.createObjectStore("infobase");
        }
      };
      openRequest.onerror = () => {
        resolve(null);
      };
      openRequest.onsuccess = () => {
        try {
          const getRequest = openRequest.result.transaction("infobase").objectStore("infobase").get(key);
          getRequest.onsuccess = () => {
            const saved = getRequest.result;
            if (saved === null || saved === undefined || saved.rows === null || saved.rows === undefined) {
              resolve(null);
              return;
            }
            resolve(saved.rows);
          };
          getRequest.onerror = () => {
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

// Browser only: the info base's saved copy of the weapons table.
export function savedWeapons() {
  return savedGear("gear:weapons");
}

// Browser only: the info base's saved copy of the armour table.
export function savedArmour() {
  return savedGear("gear:armor");
}

// Rows of the armour table for Flavour Text [Armour]. Server only.
export async function armourRows(filter = "summary=not.is.null") {
  const columns = "slug,name,tier,armor_type,class_slug,summary,games,look:bungie->d2->>image";
  return gearRows("destinycorridors_armor", columns, filter, null);
}

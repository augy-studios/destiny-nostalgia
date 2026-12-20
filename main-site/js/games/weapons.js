// What the weapon games share: the weapons table's rows and the little rules
// for telling weapons apart. Flavour Text (js/games/flavour-text.js) and
// Close Up (js/games/close-up.js) both read their questions from here.
//
// weaponRows runs on the server (it reads the database); savedWeapons runs
// in the browser (it reads the info base's saved copy). Everything else is
// pure, as a game's rules must be.

// A Destiny 2 screenshot path, as the weapons table stores it: a path on
// bungie.net, never a full address.
export const IMAGE_PATH = /^\/[A-Za-z0-9_./-]{1,200}$/;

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

export const norm = (text) => String(text ?? "").toLowerCase().replace(/\s+/g, " ").trim();

// Server only: weapons from the database, kept warm for ten minutes.
// filter is a PostgREST filter: Flavour Text asks only for weapons with
// flavour text ("summary=not.is.null"), Close Up for those with a Destiny 2
// screenshot ("bungie->d2->>image=not.is.null"). Each filter has its own copy.
const serverRows = new Map();
export async function weaponRows(filter = "summary=not.is.null") {
  const kept = serverRows.get(filter);
  if (kept && Date.now() - kept.at < 10 * 60 * 1000) return kept.rows;
  const { restAll } = await import("../../api/_lib/supabase.js");
  const base = "slug,name,tier,weapon_type,element_slug,summary,games,look:bungie->d2->>image";
  const path = (columns) => `destinycorridors_weapons?select=${columns}&${filter}&order=id.asc`;
  let rows;
  try {
    rows = await restAll(path(`${base},foundry`));
  } catch (err) {
    // Before migration 006 there is no foundry column; play without it.
    if (!String(err?.message).includes("foundry")) throw err;
    rows = await restAll(path(base));
  }
  serverRows.set(filter, { at: Date.now(), rows });
  return rows;
}

// Browser only: the info base's saved copy of the weapons table (IndexedDB,
// written by js/infobase.js when its Weapons tab loads).
export function savedWeapons() {
  return new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB.open("destinycorridors", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("infobase")) req.result.createObjectStore("infobase");
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const get = req.result.transaction("infobase").objectStore("infobase").get("gear:weapons");
          get.onsuccess = () => resolve(get.result?.rows ?? null);
          get.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

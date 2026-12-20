// Refreshes Destinillion's test fixture (live.json, next to this file) from
// the live database, with read-only GET requests: the curated tables and the
// gear tables, only the columns the prompt catalogue reads
// (js/games/destinillion-prompts.js). Never writes to the database.
//
// Run from the repository root, with the two values set for this shell:
//   SUPABASE_URL=https://your-project.supabase.co SUPABASE_SERVICE_KEY=... \
//     node scripts/fixtures/destinillion/refresh.mjs
//
// The file is compact: each table is { columns: [...], rows: [[...], ...] },
// where a row may stop early (the missing columns are null). Weapons keep
// only details.source and details.variants, and armour that is not Exotic
// keeps only its name and tier (only Exotic armour answers a prompt; the
// rest is there for the dropdown's list). Rebuild it when
// the info base changes, then run node scripts/test-destinillion.mjs, which
// fails if a template that played before stops playing.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The columns read from each table.
const TABLE_COLUMNS = {
  weapons: ["name", "games", "tier", "weapon_type", "element_slug", "foundry", "details"],
  armor: ["name", "tier", "games", "armor_type", "class_slug"],
  characters: ["slug", "name", "games", "aliases", "species", "affiliation", "role", "first_appearance"],
  bosses: ["slug", "name", "games", "species_slug", "activity_slug"],
  vendors: ["slug", "name", "games", "location", "character_slug"],
  activities: ["slug", "name", "games", "kind", "destination_slug", "introduced_in", "released_on"],
  destinations: ["slug", "name", "games", "body", "kind", "introduced_in", "vaulted_in"],
  releases: ["slug", "name", "games", "kind", "released_on", "ended_on", "year_label"],
  subclasses: ["slug", "name", "games", "class_slug", "element_slug", "introduced_in", "supers"],
  factions: ["slug", "name", "games", "kind", "species_slug"],
  species: ["slug", "name", "games", "kind"],
};
const PAGE_SIZE = 1000;

// Reads every row of one table, a page at a time.
async function readTable(table, columns) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = `${process.env.SUPABASE_URL}/rest/v1/destinycorridors_${table}?select=${columns.join(",")}&order=id.asc&limit=${PAGE_SIZE}&offset=${offset}`;
    const response = await fetch(url, {
      headers: { apikey: process.env.SUPABASE_SERVICE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}` },
    });
    if (!response.ok) {
      throw new Error(`${table}: ${response.status} ${await response.text()}`);
    }
    const page = await response.json();
    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      return rows;
    }
  }
}

// Keeps only the weapon details the catalogue reads.
function trimmedDetails(details) {
  const trimmed = {};
  if (details !== null && typeof details === "object") {
    if (details.source !== undefined) {
      trimmed.source = details.source;
    }
    if (Array.isArray(details.variants)) {
      trimmed.variants = details.variants;
    }
  }
  return trimmed;
}

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_KEY first.");
  process.exit(1);
}
const tables = {};
for (const [table, columns] of Object.entries(TABLE_COLUMNS)) {
  const rows = await readTable(table, columns);
  tables[table] = {
    columns,
    rows: rows.map((row) => {
      const values = columns.map((column) => {
        if (table === "weapons" && column === "details") {
          return trimmedDetails(row.details);
        }
        let value = row[column];
        if (value === undefined) {
          value = null;
        }
        return value;
      });
      if (table === "armor" && row.tier !== "Exotic") {
        values.length = 2;
      }
      while (values.length > 1 && values[values.length - 1] === null) {
        values.pop();
      }
      return values;
    }),
  };
  console.log(`${table}: ${rows.length} rows`);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = { readOn: new Date().toISOString().slice(0, 10), tables };
fs.writeFileSync(path.join(here, "live.json"), `${JSON.stringify(fixture)}\n`);
console.log("Wrote live.json");

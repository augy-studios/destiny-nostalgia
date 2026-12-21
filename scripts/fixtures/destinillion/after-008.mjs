// Makes Destinillion's second test fixture, after-008.json (next to this
// file): the curated tables as migration 008 leaves them, in the same
// compact form as live.json and with the same columns. It reads the rows
// file written while migration 008 was made ({ tables: { name: [rows] } },
// every table after the migration) and never touches the database. That
// rows file is not in the repository, so after-008.json is kept as a
// snapshot. Since 008 and 009 are applied, live.json (refresh.mjs) holds
// the same curated rows except 009's Valus Ta'aurc fix, and
// test-destinillion.mjs reads only live.json; after-008.json is still read
// by test-destinillion-api.mjs (its migration 009 check starts from the
// rows before 009).
//
// Run from the repository root:
//   node scripts/fixtures/destinillion/after-008.mjs path/to/rows.json

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The curated tables and the columns the prompt catalogue reads from each
// (the same as refresh.mjs; the gear tables are not changed by 008).
const TABLE_COLUMNS = {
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

if (process.argv.length < 3) {
  console.error("Give the path of the rows file made with migration 008.");
  process.exit(1);
}
const source = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const tables = {};
for (const [table, columns] of Object.entries(TABLE_COLUMNS)) {
  const rows = source.tables[table];
  if (!Array.isArray(rows)) {
    throw new Error(`The rows file has no ${table} table.`);
  }
  tables[table] = {
    columns,
    rows: rows.map((row) => {
      const values = columns.map((column) => {
        let value = row[column];
        if (value === undefined) {
          value = null;
        }
        return value;
      });
      while (values.length > 1 && values[values.length - 1] === null) {
        values.pop();
      }
      return values;
    }),
  };
  console.log(`${table}: ${rows.length} rows`);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(here, "after-008.json");
fs.writeFileSync(output, `${JSON.stringify({ madeFrom: "migration 008 rows", tables })}\n`);
console.log(`Wrote ${output} (${fs.statSync(output).size} bytes).`);

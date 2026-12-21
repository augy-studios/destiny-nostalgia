#!/usr/bin/env node
// Checks the duplicate rule for the info base's Bungie data on a throwaway
// Postgres database (never the live one): migration 014 and
// assets-inbox/research/DEDUPE-DRY-RUN.sql against a small hand-made
// manifest table with every edge case, and scripts/manifest-dedupe.mjs (what
// scripts/sync-bungie.mjs uses) against the same rows, so the sync keeps
// exactly the rows the migration keeps.
//
//   node scripts/test-manifest-dedupe.mjs
//
// Needs psql and a local Postgres 16 that the postgres role can reach
// without a password. The defaults are the test server in /home/pgtest (port
// 55432); set DEDUPE_TEST_PGHOST, DEDUPE_TEST_PGPORT and DEDUPE_TEST_PGUSER
// for another one. If that server is down it is started with pg_ctl. The
// test makes its own database and drops it at the end. With
// DEDUPE_TEST_VERBOSE=1 it also prints what the sync script printed.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  CURATED_TABLES,
  dedupeManifestRows,
  duplicateDeletePathsOf,
  duplicateGroupKeyOf,
  jsonbTextLength,
  keeperHashOf,
  manifestKeyOf,
  manifestKindOf,
  referencedKeysOf,
  remapManifestReferences,
} from "./manifest-dedupe.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, "..");
const migrationsFolder = path.join(repositoryRoot, "migrations");
const migrationFile = path.join(migrationsFolder, "014_destinycorridors_manifest_dedupe.sql");
const dryRunFile = path.join(repositoryRoot, "assets-inbox", "research", "DEDUPE-DRY-RUN.sql");

// The Postgres server to use, overridable from the environment.
const DATABASE_SETTINGS = {
  host: settingOr("DEDUPE_TEST_PGHOST", "/home/pgtest"),
  port: settingOr("DEDUPE_TEST_PGPORT", "55432"),
  user: settingOr("DEDUPE_TEST_PGUSER", "postgres"),
};
const START_COMMAND =
  "/usr/lib/postgresql/16/bin/pg_ctl -D /home/pgtest/data -o '-p 55432 -k /home/pgtest' -l /home/pgtest/log.txt start";

// An environment setting, or the given default when it is not set.
function settingOr(name, defaultValue) {
  const value = process.env[name];
  if (value === null || value === undefined || value === "") {
    return defaultValue;
  }
  return value;
}

let passedCount = 0;

// Runs one named check and counts it; a failure stops the test.
function check(label, testFunction) {
  testFunction();
  passedCount += 1;
  console.log(`ok  ${label}`);
}

// ---------------------------------------------------------------------------
// Postgres through psql
// ---------------------------------------------------------------------------

// Runs psql on one database with the given extra arguments and returns its
// output. `readOnly` makes every transaction read only, so a statement that
// writes fails.
function psql(database, extraArguments, readOnly) {
  const environment = { ...process.env };
  if (readOnly) {
    environment.PGOPTIONS = "-c default_transaction_read_only=on";
  }
  return execFileSync(
    "psql",
    ["-h", DATABASE_SETTINGS.host, "-p", DATABASE_SETTINGS.port, "-U", DATABASE_SETTINGS.user, "-d", database,
      "-X", "-q", "-v", "ON_ERROR_STOP=1", "-A", "-t", "-F", "|", ...extraArguments],
    { encoding: "utf8", env: environment, stdio: ["ignore", "pipe", "pipe"] },
  );
}

// Runs SQL text on a database and returns psql's output.
function runSql(database, sqlText, readOnly = false) {
  return psql(database, ["-c", sqlText], readOnly);
}

// Runs a SQL file on a database and returns psql's output.
function runFile(database, filePath, readOnly = false) {
  return psql(database, ["-f", filePath], readOnly);
}

// Runs a SELECT and returns its rows as parsed JSON objects.
function queryRows(database, selectText) {
  const output = runSql(database, `select coalesce(json_agg(result_row), '[]'::json) from (${selectText}) result_row`);
  return JSON.parse(output.trim());
}

// Whether the server answers.
function isServerUp() {
  try {
    runSql("postgres", "select 1");
    return true;
  } catch {
    return false;
  }
}

// Starts the test server when it is down, and waits for it.
function ensureServer() {
  if (isServerUp()) {
    return;
  }
  console.log("Starting the test Postgres server");
  execFileSync("su", ["pgtest", "-c", START_COMMAND], { stdio: "inherit" });
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (isServerUp()) {
      return;
    }
    execFileSync("sleep", ["1"]);
  }
  throw new Error("The test Postgres server did not start.");
}

// A dollar-quoted SQL literal of a JSON value, for jsonb_to_recordset.
function jsonLiteral(value) {
  const text = JSON.stringify(value);
  assert.ok(!text.includes("$fixture$"), "fixture text holds the quote tag");
  return `$fixture$${text}$fixture$::jsonb`;
}

// Makes a fresh database with the tables of migrations 001 and 003 to 005
// (a stand-in for Supabase's storage.buckets table first, which 001 writes
// to). Returns its name.
function createTestDatabase(suffix) {
  const database = `manifest_dedupe_test_${process.pid}_${suffix}`;
  runSql("postgres", `drop database if exists ${database}`);
  runSql("postgres", `create database ${database}`);
  runSql(
    database,
    "create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[])",
  );
  for (const fileName of [
    "001_destinycorridors_schema.sql",
    "003_destinycorridors_gear.sql",
    "004_destinycorridors_bungie_counts.sql",
    "005_destinycorridors_natural_names.sql",
  ]) {
    runFile(database, path.join(migrationsFolder, fileName));
  }
  return database;
}

// Drops a test database.
function dropTestDatabase(database) {
  runSql("postgres", `drop database if exists ${database} with (force)`);
}

// Writes manifest rows the way the sync's upsert does (PostgREST
// merge-duplicates: every column it sends is replaced, synced_at included).
// A row without a synced_at gets the time of the insert.
function upsertManifestRows(database, rows) {
  if (rows.length === 0) {
    return;
  }
  runSql(
    database,
    `insert into destinycorridors_manifest (game, definition, hash, name, description, icon, data, synced_at)
     select game, definition, hash, name, description, icon, data, coalesce(synced_at, now())
     from jsonb_to_recordset(${jsonLiteral(rows)})
       as row_value (game text, definition text, hash bigint, name text, description text, icon text, data jsonb, synced_at timestamptz)
     on conflict (game, definition, hash) do update set
       name = excluded.name, description = excluded.description, icon = excluded.icon, data = excluded.data,
       synced_at = excluded.synced_at`,
  );
}

// The times of the sync runs the tests act out, oldest first.
const FIRST_SYNC = "2026-01-01T10:00:00.000Z";
const SECOND_SYNC = "2026-02-01T10:00:00.000Z";
const THIRD_SYNC = "2026-03-01T10:00:00.000Z";

// The rows as one sync run writes them: each with that run's synced_at.
function atSync(rows, syncedAt) {
  return rows.map((row) => {
    return { ...row, synced_at: syncedAt };
  });
}

// Deletes manifest rows by (game, definition, hash).
function deleteManifestRows(database, rows) {
  if (rows.length === 0) {
    return;
  }
  const keys = rows.map((row) => {
    return { game: row.game, definition: row.definition, hash: row.hash };
  });
  runSql(
    database,
    `delete from destinycorridors_manifest manifest
     using jsonb_to_recordset(${jsonLiteral(keys)}) as key_value (game text, definition text, hash bigint)
     where manifest.game = key_value.game and manifest.definition = key_value.definition and manifest.hash = key_value.hash`,
  );
}

// Every manifest row, ordered, with its data as parsed JSON.
function manifestRowsOf(database) {
  return queryRows(
    database,
    "select game, definition, hash, name, description, icon, data, synced_at from destinycorridors_manifest order by game, definition, hash",
  );
}

// Every curated row's bungie column, the way the sync reads them.
function curatedRowsOf(database) {
  const rows = [];
  for (const table of CURATED_TABLES) {
    for (const row of queryRows(database, `select bungie from destinycorridors_${table} order by slug`)) {
      rows.push(row);
    }
  }
  return rows;
}

// Runs migration 014 and returns what its function reported.
function applyMigration(database) {
  const output = runFile(database, migrationFile);
  const resultLine = output
    .split("\n")
    .map((line) => {
      return line.trim();
    })
    .find((line) => {
      return line.startsWith("{");
    });
  return JSON.parse(resultLine);
}

// Runs migration 014's function on its own (as the sync does at the end).
function runDedupeFunction(database) {
  return JSON.parse(runSql(database, "select destinycorridors_manifest_dedupe()").trim());
}

// ---------------------------------------------------------------------------
// The hand-made manifest
// ---------------------------------------------------------------------------

const DESTINATION = "DestinyDestinationDefinition";
const PLACE = "DestinyPlaceDefinition";
const ACTIVITY = "DestinyActivityDefinition";
const VENDOR = "DestinyVendorDefinition";
const ITEM = "DestinyInventoryItemDefinition";
const LORE = "DestinyLoreDefinition";
const GRIMOIRE = "DestinyGrimoireCardDefinition";
const DAMAGE_TYPE = "DestinyDamageTypeDefinition";
const FACTION = "DestinyFactionDefinition";
const CLASS = "DestinyClassDefinition";
const ACTIVITY_TYPE = "DestinyActivityTypeDefinition";

// One manifest row as the sync builds it.
function manifestRow(game, definition, hash, name, description, icon, data) {
  return { game, definition, hash, name, description, icon, data: { hash, ...data } };
}

// Every edge case, as Bungie would give the rows. Comments say what should
// happen to each group.
const FIXTURE_ROWS = [
  // Earth three times; the shorter 1003 is referenced by a curated row, so
  // it stays and 1001, 1002 go (1002 has the most data).
  manifestRow("d2", DESTINATION, 1001, "Earth", "Home.", "/earth.png", { placeHash: 1101 }),
  manifestRow("d2", DESTINATION, 1002, "Earth", "Home.", "/earth.png", { placeHash: 1101, defaultFreeroamActivityHash: 5003, extra: "more data" }),
  manifestRow("d2", DESTINATION, 1003, "Earth", "Home.", "/earth.png", {}),
  // Echo Mesa twice with the same data length: the lower hash stays.
  manifestRow("d2", DESTINATION, 2002, "Echo Mesa", "Io.", "/io.png", { placeHash: 1201 }),
  manifestRow("d2", DESTINATION, 2001, "Echo Mesa", "Io.", "/io.png", { placeHash: 1201 }),
  // Arcadian Valley: null and empty text and picture are the same, and a
  // name with spaces at its ends is the same name. 2103 has the most data.
  // "Arcadian valley" (a different letter case) is another name and stays.
  manifestRow("d2", DESTINATION, 2101, "Arcadian Valley", null, null, {}),
  manifestRow("d2", DESTINATION, 2102, "Arcadian Valley", "", "", {}),
  manifestRow("d2", DESTINATION, 2103, " Arcadian Valley  ", null, "", { note: "longest" }),
  manifestRow("d2", DESTINATION, 2104, "Arcadian valley", null, null, {}),
  // Nessus with two different pictures: both stay. The same in Destiny 1:
  // another game, so it stays too.
  manifestRow("d2", DESTINATION, 2201, "Nessus", "Centaur.", "/nessus-a.png", {}),
  manifestRow("d2", DESTINATION, 2202, "Nessus", "Centaur.", "/nessus-b.png", {}),
  manifestRow("d1", DESTINATION, 2201, "Nessus", "Centaur.", "/nessus-a.png", {}),

  // Places: Earth as a place is another kind than Earth the destination.
  // 1101 and 1102 are copies: 1102 goes, and pointers to it move to 1101.
  manifestRow("d2", PLACE, 1101, "Earth", null, null, {}),
  manifestRow("d2", PLACE, 1102, "Earth", null, null, {}),
  manifestRow("d2", PLACE, 1201, "Io", null, null, {}),

  // Activities pointing at copies that go.
  manifestRow("d2", ACTIVITY, 5001, "Strike: The Arms Dealer", "Stop him.", "/strike.png", { destinationHash: 1001, placeHash: 1102 }),
  manifestRow("d2", ACTIVITY, 5002, "Strike: The Arms Dealer", "Stop him.", "/strike.png", { destinationHash: 1002, placeHash: 1101 }),
  manifestRow("d2", ACTIVITY, 5003, "Patrol: Io", "Explore.", "/patrol.png", { destinationHash: 2002, placeHash: 1201 }),

  // Factions: Dead Orbit twice; a vendor's factionHash moves.
  manifestRow("d2", FACTION, 4001, "Dead Orbit", "Leave.", "/do.png", {}),
  manifestRow("d2", FACTION, 4002, "Dead Orbit", "Leave.", "/do.png", {}),

  // Damage types: Kinetic twice; an item's defaultDamageTypeHash moves.
  manifestRow("d2", DAMAGE_TYPE, 3001, "Kinetic", "", "/kinetic.png", {}),
  manifestRow("d2", DAMAGE_TYPE, 3002, "Kinetic", null, "/kinetic.png", {}),

  // Lore twice; an item's loreHash moves.
  manifestRow("d2", LORE, 6001, "The Gunslinger", "Words.", null, {}),
  manifestRow("d2", LORE, 6002, "The Gunslinger", "Words.", null, {}),

  // Ace of Spades three times: 9002 and 9003 are both referenced (weapons
  // and facts), so both stay although 9001 has the most data; 9001 goes and
  // moves to 9002 (the lower of the two equal referenced rows).
  manifestRow("d2", ITEM, 9001, "Ace of Spades", "Hand cannon.", "/ace.png", { loreHash: 6001, note: "the longest of the three" }),
  manifestRow("d2", ITEM, 9002, "Ace of Spades", "Hand cannon.", "/ace.png", { loreHash: 6002 }),
  manifestRow("d2", ITEM, 9003, "Ace of Spades", "Hand cannon.", "/ace.png", { loreHash: 6001 }),
  // An item that opens a bundle copy and has a damage type copy.
  manifestRow("d2", ITEM, 9100, "Bright Dust Pack", "Open it.", "/pack.png", { previewVendorHash: 8002, defaultDamageTypeHash: 3002 }),
  // Placeholders: kept, except an exact copy of another.
  manifestRow("d2", ITEM, 9201, "bug sdickins about general destination_crypto_name", null, null, {}),
  manifestRow("d2", ITEM, 9202, "destination_crypto_name", "destination_crypto_description", null, {}),
  manifestRow("d2", ITEM, 9203, "destination_crypto_name", "destination_crypto_description", null, {}),
  manifestRow("d2", ITEM, 9204, "destination_crypto_name", "another_description", null, {}),
  // Lengths as Postgres counts them. "🔥🔥" is 2 characters (4 in
  // JavaScript's .length) and "abc" is 3: 9302 has more data and stays.
  manifestRow("d2", ITEM, 9301, "Emblem: Fire", "Hot.", "/fire.png", { note: "🔥🔥" }),
  manifestRow("d2", ITEM, 9302, "Emblem: Fire", "Hot.", "/fire.png", { note: "abc" }),
  // "a\nb" prints as a\nb (4 characters) and "abc" as 3: 9312 stays.
  manifestRow("d2", ITEM, 9311, "Emblem: Line", "Hot.", "/line.png", { note: "abc" }),
  manifestRow("d2", ITEM, 9312, "Emblem: Line", "Hot.", "/line.png", { note: "a\nb" }),
  // 1e21 prints as 22 digits in Postgres, longer than 123456789012345680.
  manifestRow("d2", ITEM, 9321, "Emblem: Number", "Big.", "/number.png", { value: 123456789012345680 }),
  manifestRow("d2", ITEM, 9322, "Emblem: Number", "Big.", "/number.png", { value: 1e21 }),
  // 1.5e-7 prints as 0.00000015 (10 characters) against 0.25 (4).
  manifestRow("d2", ITEM, 9331, "Emblem: Small", "Tiny.", "/small.png", { value: 0.25 }),
  manifestRow("d2", ITEM, 9332, "Emblem: Small", "Tiny.", "/small.png", { value: 1.5e-7 }),
  // Accents, quotes and a backslash in the text, two copies: lower hash.
  manifestRow("d2", ITEM, 9341, "Hakke \"Café\" \\ Shader", "Ünïcödé — ☆", "/shader.png", { note: "\"q\" \\ \t" }),
  manifestRow("d2", ITEM, 9342, "Hakke \"Café\" \\ Shader", "Ünïcödé — ☆", "/shader.png", { note: "\"q\" \\ \t" }),
  // No name: left alone.
  manifestRow("d2", ITEM, 9401, null, "Nameless.", null, {}),
  manifestRow("d2", ITEM, 9402, null, "Nameless.", null, {}),

  // Vendors. Banshee-44 twice: the curated vendors row refers to 7001
  // without a definition, so 7001 stays although 7002 has more data.
  manifestRow("d2", VENDOR, 7001, "Banshee-44", "Gunsmith.", "/banshee.png", {
    vendorKind: "vendor", factionHash: 4002, parents: [],
    contents: [{ hash: 9001, name: "Ace of Spades" }, { hash: 9002, name: "Ace of Spades" }, { hash: 9100, name: "Bright Dust Pack" }, { name: "no hash" }],
  }),
  manifestRow("d2", VENDOR, 7002, "Banshee-44", "Gunsmith.", "/banshee.png", {
    vendorKind: "vendor", factionHash: 4001, parents: [], contents: [{ hash: 9100, name: "Bright Dust Pack" }],
    note: "more data here, more than 7001's longer contents list. ".repeat(3),
  }),
  // Bundles twice: the lower hash stays; 9100's previewVendorHash moves.
  manifestRow("d2", VENDOR, 8001, "Bright Dust Pack", "A pack.", "/pack.png", { vendorKind: "bundle", contents: [] }),
  manifestRow("d2", VENDOR, 8002, "Bright Dust Pack", "A pack.", "/pack.png", { vendorKind: "bundle", contents: [] }),
  // A vendor copy that migration 010 writes into a curated row (2190858386):
  // here 010 has not run, so it is an unreferenced copy that goes, and the
  // dry run's check (c) names it.
  manifestRow("d2", VENDOR, 2190858385, "Xûr", "Agent.", "/xur.png", { vendorKind: "vendor" }),
  manifestRow("d2", VENDOR, 2190858386, "Xûr", "Agent.", "/xur.png", { vendorKind: "vendor" }),
  // A bundle that only the vendor copy 7002 sells: its parent moves to 7001.
  manifestRow("d2", VENDOR, 8003, "Gunsmith Pack", "Parts.", "/parts.png", { vendorKind: "bundle", parents: [7002], contents: [] }),
  // Screens (no kind): two exact copies both stay; their contents move but
  // their parents do not (Banshee-44's page lists its screens by parents).
  manifestRow("d2", VENDOR, 7101, "Weapons", null, null, { vendorKind: "screen", parents: [7002, 7001, 8002], contents: [{ hash: 9001 }, { hash: 9100 }] }),
  manifestRow("d2", VENDOR, 7102, "Weapons", null, null, { vendorKind: "screen", parents: [7002, 7001, 8002], contents: [{ hash: 9001 }, { hash: 9100 }] }),
  // Screens only under the vendor copy 7002 that goes: they keep naming 7002
  // and drop out of the lists. 7104 looks the same as 7101 once its items
  // move (it would have shown twice under 7001); 7103 is like no other.
  manifestRow("d2", VENDOR, 7103, "Armor", null, null, { vendorKind: "screen", parents: [7002], contents: [{ hash: 9100 }] }),
  manifestRow("d2", VENDOR, 7104, "Weapons", null, null, { vendorKind: "screen", parents: [7002], contents: [{ hash: 9001 }, { hash: 9100 }] }),
  // A vendor with no vendorKind: no kind, left alone.
  manifestRow("d2", VENDOR, 7201, "Mystery", null, null, {}),
  manifestRow("d2", VENDOR, 7202, "Mystery", null, null, {}),
  // A definition the Bungie data tab never lists: no kind, left alone.
  manifestRow("d2", ACTIVITY_TYPE, 5101, "Strike", null, null, {}),
  manifestRow("d2", ACTIVITY_TYPE, 5102, "Strike", null, null, {}),

  // Destiny 1: Grimoire cards (lore) with an empty and a missing picture,
  // and classes with no text or picture at all.
  manifestRow("d1", GRIMOIRE, 101, "Ghost Fragment: Vex", "Text.", "", { cardId: 101 }),
  manifestRow("d1", GRIMOIRE, 102, "Ghost Fragment: Vex", "Text.", null, { cardId: 102 }),
  manifestRow("d1", CLASS, 671679327, "Hunter", null, null, { classType: 1 }),
  manifestRow("d1", CLASS, 671679328, "Hunter", null, null, { classType: 1 }),
];

// The curated rows that refer to manifest rows, per table.
const CURATED_FIXTURES = [
  ["destinations", "earth", { d2: { def: DESTINATION, hash: 1003, icon: "/earth.png" } }],
  ["weapons", "ace-of-spades", { d2: { def: ITEM, hash: 9002 } }],
  ["facts", "ace-fact", { d2: { def: ITEM, hash: "9003" } }],
  ["vendors", "banshee-44", { d2: { hash: 7001 } }],
  ["classes", "hunter", { d1: { def: CLASS, hash: "not a hash" } }],
  ["species", "odd", { d2: "not an object" }],
];

// Adds the curated fixture rows.
function insertCuratedRows(database) {
  for (const [table, slug, bungie] of CURATED_FIXTURES) {
    runSql(database, `insert into destinycorridors_${table} (slug, name, bungie) values ('${slug}', '${slug}', ${jsonLiteral(bungie)})`);
  }
}

// The keys of a list of rows, as a sorted list.
function keysOf(rows) {
  return rows
    .map((row) => {
      return manifestKeyOf(row.game, row.definition, BigInt(row.hash));
    })
    .sort();
}

// The row with this game, definition and hash in a list, or undefined.
function rowAt(rows, game, definition, hash) {
  return rows.find((row) => {
    return row.game === game && row.definition === definition && Number(row.hash) === hash;
  });
}

// Rows as they read back from the database, for comparing with rows built
// in JavaScript (the hash as a number, data as stored).
function comparableRows(rows) {
  return rows
    .map((row) => {
      return {
        game: row.game,
        definition: row.definition,
        hash: Number(row.hash),
        name: row.name,
        description: row.description,
        icon: row.icon,
        data: JSON.parse(JSON.stringify(row.data)),
      };
    })
    .sort((firstRow, secondRow) => {
      const firstKey = `${firstRow.game} ${firstRow.definition} ${String(firstRow.hash).padStart(12, "0")}`;
      const secondKey = `${secondRow.game} ${secondRow.definition} ${String(secondRow.hash).padStart(12, "0")}`;
      if (firstKey < secondKey) {
        return -1;
      }
      if (firstKey > secondKey) {
        return 1;
      }
      return 0;
    });
}

// What the sync would write for the fixture rows: the dedupe and the moved
// references, with the given references.
function syncOutcome(rows, referencedKeys) {
  const outcome = dedupeManifestRows(rows, referencedKeys);
  const remapped = remapManifestReferences(outcome.keptRows, outcome.keeperHashes);
  return { ...outcome, writtenRows: remapped.rows, changedRowCount: remapped.changedRowCount };
}

// The dry run file split into its queries, by their "-- (x)" headings
// ("a" to "g", and "c2").
function dryRunQueries() {
  const text = readFileSync(dryRunFile, "utf8");
  const queries = {};
  const parts = text.split(/\n(?=-- \([a-z][0-9]?\) )/);
  for (const part of parts.slice(1)) {
    const letter = /^-- \(([a-z][0-9]?)\)/.exec(part)[1];
    queries[letter] = part;
  }
  return queries;
}

// Runs one dry run query read only and returns its output lines, each split
// into its columns.
function runDryRunQuery(database, queryText) {
  return psql(database, ["-c", queryText], true)
    .split("\n")
    .filter((line) => {
      return line.trim() !== "";
    })
    .map((line) => {
      return line.split("|");
    });
}

// ---------------------------------------------------------------------------
// Checks that need no database
// ---------------------------------------------------------------------------

// The tables that migrations create with a `bungie jsonb` column.
function tablesWithBungieColumnInMigrations() {
  const tables = new Set();
  for (const fileName of readdirSync(migrationsFolder).sort()) {
    if (!fileName.endsWith(".sql")) {
      continue;
    }
    const text = readFileSync(path.join(migrationsFolder, fileName), "utf8");
    const pattern = /create table if not exists destinycorridors_(\w+) \(([\s\S]*?)\n\);/g;
    for (const match of text.matchAll(pattern)) {
      if (/\n\s*bungie jsonb\b/.test(match[2])) {
        tables.add(match[1]);
      }
    }
    for (const match of text.matchAll(/alter table destinycorridors_(\w+)[^;]*add column (if not exists )?bungie jsonb/g)) {
      tables.add(match[1]);
    }
  }
  return [...tables].sort();
}

check("CURATED_TABLES is every table the migrations give a bungie column", () => {
  assert.deepEqual([...CURATED_TABLES].sort(), tablesWithBungieColumnInMigrations());
});

check("the dry run has every query, and each that applies the rule reads the same tables as the sync", () => {
  assert.deepEqual(Object.keys(dryRunQueries()).sort(), ["a", "b", "c", "c2", "d", "e", "f", "g"]);
  for (const [letter, queryText] of Object.entries(dryRunQueries())) {
    if (letter === "d" || letter === "g") {
      continue;
    }
    const tablesRead = [...queryText.matchAll(/from destinycorridors_(\w+)/g)]
      .map((match) => {
        return match[1];
      })
      .filter((table) => {
        return table !== "manifest";
      });
    assert.deepEqual([...new Set(tablesRead)].sort(), [...CURATED_TABLES].sort(), `query (${letter})`);
  }
});

check("the kinds match migration 004's bd_kind", () => {
  assert.equal(manifestKindOf({ definition: GRIMOIRE, data: {} }), "lore");
  assert.equal(manifestKindOf({ definition: LORE, data: {} }), "lore");
  assert.equal(manifestKindOf({ definition: VENDOR, data: { vendorKind: "bundle" } }), "bundles");
  assert.equal(manifestKindOf({ definition: VENDOR, data: { vendorKind: "vendor" } }), "vendors");
  assert.equal(manifestKindOf({ definition: VENDOR, data: { vendorKind: "screen" } }), null);
  assert.equal(manifestKindOf({ definition: VENDOR, data: {} }), null);
  assert.equal(manifestKindOf({ definition: ACTIVITY_TYPE, data: {} }), null);
  assert.equal(duplicateGroupKeyOf({ game: "d2", definition: ITEM, name: null, data: {} }), null);
  assert.equal(
    duplicateGroupKeyOf({ game: "d2", definition: ITEM, name: "  A ", description: null, icon: "", data: {} }),
    duplicateGroupKeyOf({ game: "d2", definition: ITEM, name: "A", description: "", icon: null, data: {} }),
  );
  assert.notEqual(
    duplicateGroupKeyOf({ game: "d2", definition: ITEM, name: "\tA", data: {} }),
    duplicateGroupKeyOf({ game: "d2", definition: ITEM, name: "A", data: {} }),
  );
});

check("references are read from every shape a bungie column may hold", () => {
  const referencedKeys = referencedKeysOf([
    { bungie: { d2: { def: ITEM, hash: 5 }, d1: { def: ITEM, hash: "0006" } } },
    { bungie: { d2: { hash: 7 } } },
    { bungie: { d2: { def: ITEM, hash: "x7" }, d1: "text", extra: null } },
    { bungie: null },
    { bungie: [1, 2] },
    {},
  ]);
  assert.deepEqual([...referencedKeys].sort(), [`d1:${ITEM}:6`, "d2:*:7", `d2:${ITEM}:5`].sort());
});

check("delete requests leave out referenced rows and come in batches", () => {
  const droppedRows = [
    { game: "d2", definition: ITEM, hash: 1 },
    { game: "d2", definition: ITEM, hash: 2 },
    { game: "d2", definition: ITEM, hash: 3 },
    { game: "d2", definition: ITEM, hash: 4 },
    { game: "d2", definition: PLACE, hash: 5 },
  ];
  const referencedKeys = new Set([manifestKeyOf("d2", ITEM, 2n), "d2:*:3"]);
  assert.deepEqual(duplicateDeletePathsOf("d2", ITEM, droppedRows, referencedKeys, 1), [
    `destinycorridors_manifest?game=eq.d2&definition=eq.${ITEM}&hash=in.(1)`,
    `destinycorridors_manifest?game=eq.d2&definition=eq.${ITEM}&hash=in.(4)`,
  ]);
  assert.deepEqual(duplicateDeletePathsOf("d2", CLASS, droppedRows, referencedKeys, 200), []);
});

check("a copy from the game's latest sync beats more data and a lower hash, but not a reference", () => {
  const rows = [
    { ...manifestRow("d2", PLACE, 11, "Spire", null, null, { note: "the most data of all" }), synced_at: FIRST_SYNC },
    { ...manifestRow("d2", PLACE, 12, "Spire", null, null, {}), synced_at: SECOND_SYNC },
    { ...manifestRow("d2", PLACE, 13, "Spire", null, null, {}), synced_at: SECOND_SYNC },
    { ...manifestRow("d2", PLACE, 21, "Tower", null, null, {}), synced_at: FIRST_SYNC },
    { ...manifestRow("d2", PLACE, 22, "Tower", null, null, {}), synced_at: SECOND_SYNC },
    { ...manifestRow("d2", PLACE, 31, "Moon", null, null, { note: "more" }), synced_at: FIRST_SYNC },
    { ...manifestRow("d2", PLACE, 32, "Moon", null, null, {}), synced_at: FIRST_SYNC },
    // Destiny 1's latest sync is older than Destiny 2's, and still its latest.
    { ...manifestRow("d1", PLACE, 41, "Mars", null, null, {}), synced_at: FIRST_SYNC },
    { ...manifestRow("d1", PLACE, 42, "Mars", null, null, { note: "more" }), synced_at: FIRST_SYNC },
  ];
  const referencedKeys = new Set([manifestKeyOf("d2", PLACE, 21n)]);
  const outcome = dedupeManifestRows(rows, referencedKeys);
  assert.deepEqual(keysOf(outcome.droppedRows), [`d1:${PLACE}:41`, `d2:${PLACE}:11`, `d2:${PLACE}:13`, `d2:${PLACE}:22`, `d2:${PLACE}:32`].sort());
  assert.equal(keeperHashOf(outcome.keeperHashes, "d2", PLACE, 11), 12);
  assert.equal(keeperHashOf(outcome.keeperHashes, "d2", PLACE, 22), 21);
  // Rows without a synced_at all count as the same sync.
  const undated = dedupeManifestRows(
    [manifestRow("d2", PLACE, 51, "Ship", null, null, { note: "more" }), manifestRow("d2", PLACE, 52, "Ship", null, null, {})],
    new Set(),
  );
  assert.deepEqual(keysOf(undated.droppedRows), [`d2:${PLACE}:52`]);
});

check("the parents of a row with no kind (a screen) do not move; a bundle's do", () => {
  const keeperHashes = new Map([[manifestKeyOf("d2", VENDOR, 7002n), 7001]]);
  const screen = manifestRow("d2", VENDOR, 7103, "Armor", null, null, { vendorKind: "screen", parents: [7002] });
  const bundle = manifestRow("d2", VENDOR, 8003, "Pack", null, null, { vendorKind: "bundle", parents: [7002, 7001] });
  const remapped = remapManifestReferences([screen, bundle], keeperHashes);
  assert.equal(remapped.rows[0], screen);
  assert.deepEqual(remapped.rows[1].data.parents, [7001]);
  assert.equal(remapped.changedRowCount, 1);
});

check("the weapons and armour tables refer to the copy that stays", () => {
  const keeperHashes = new Map([[manifestKeyOf("d2", ITEM, 9001n), 9002]]);
  assert.equal(keeperHashOf(keeperHashes, "d2", ITEM, 9001), 9002);
  assert.equal(keeperHashOf(keeperHashes, "d2", ITEM, 9002), 9002);
  assert.equal(keeperHashOf(keeperHashes, "d1", ITEM, 9001), 9001);
});

// ---------------------------------------------------------------------------
// The sync script itself, against a fake Bungie and a fake database
// ---------------------------------------------------------------------------

// The network the sync sees in this test: it is loaded before the script
// (node --import) and replaces fetch. Bungie's manifest comes from the world
// file; the database answers curated reads from it and records every write.
// Every request is saved to the requests file when the script ends.
const FAKE_NETWORK_SOURCE = `
import { readFileSync, writeFileSync } from "node:fs";

const world = JSON.parse(readFileSync(process.env.FAKE_WORLD_FILE, "utf8"));
const requests = [];

// A JSON reply with the given status.
function jsonReply(body, status) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

// Answers one request the way Bungie or Supabase would for this test.
globalThis.fetch = async function fakeFetch(address, options) {
  const url = new URL(String(address));
  let method = "GET";
  let body = null;
  if (options !== null && options !== undefined) {
    if (options.method) {
      method = options.method;
    }
    if (options.body !== null && options.body !== undefined) {
      body = JSON.parse(options.body);
    }
  }
  requests.push({ method, host: url.host, path: url.pathname, query: url.search, body });
  if (url.host === "www.bungie.net") {
    if (url.pathname === "/Platform/Destiny2/Manifest/") {
      const paths = {};
      for (const definition of Object.keys(world.definitions)) {
        paths[definition] = "/fake/" + definition + ".json";
      }
      return jsonReply({ ErrorCode: 1, Response: { version: "test", jsonWorldComponentContentPaths: { en: paths } } }, 200);
    }
    const definition = url.pathname.replace("/fake/", "").replace(".json", "");
    return jsonReply(world.definitions[definition], 200);
  }
  if (url.pathname === "/rest/v1/rpc/destinycorridors_manifest_dedupe") {
    return jsonReply({ deleted: 0, references_moved: 0 }, 200);
  }
  if (method === "GET") {
    const table = url.pathname.replace("/rest/v1/destinycorridors_", "");
    let rows = world.curated[table];
    if (rows === undefined || url.searchParams.get("offset") !== "0") {
      rows = [];
    }
    return jsonReply(rows, 200);
  }
  return new Response(null, { status: 204 });
};

process.on("exit", () => {
  writeFileSync(process.env.FAKE_REQUESTS_FILE, JSON.stringify(requests));
});
`;

// Raw Destiny 2 definitions, keyed by hash, as Bungie's JSON files have them.
function definitionsOf(entries) {
  const definitions = {};
  for (const entry of entries) {
    definitions[String(entry.hash)] = entry;
  }
  return definitions;
}

// A raw definition with display properties.
function rawDefinition(hash, name, description, icon, extra) {
  return { hash, index: hash, displayProperties: { name, description, icon, hasIcon: Boolean(icon) }, ...extra };
}

// A small Destiny 2 world with copies of the same kinds as FIXTURE_ROWS.
const FAKE_WORLD = {
  definitions: {
    DestinyDestinationDefinition: definitionsOf([
      rawDefinition(1001, "Earth", "Home.", "/earth.png", { placeHash: 1101 }),
      rawDefinition(1002, "Earth", "Home.", "/earth.png", { placeHash: 1101, defaultFreeroamActivityHash: 5003 }),
      rawDefinition(1003, "Earth", "Home.", "/earth.png", {}),
      rawDefinition(2001, "Echo Mesa", "Io.", "/io.png", { placeHash: 1201 }),
      rawDefinition(2002, "Echo Mesa", "Io.", "/io.png", { placeHash: 1201 }),
    ]),
    DestinyPlaceDefinition: definitionsOf([
      rawDefinition(1101, "Earth", "", "", {}),
      rawDefinition(1102, "Earth", "", "", {}),
      rawDefinition(1201, "Io", "", "", {}),
    ]),
    DestinyActivityTypeDefinition: definitionsOf([rawDefinition(51, "Strike", "", "", {})]),
    DestinyActivityDefinition: definitionsOf([
      rawDefinition(5001, "Strike: The Arms Dealer", "Stop him.", "/strike.png", { activityTypeHash: 51, destinationHash: 1001, placeHash: 1102 }),
      rawDefinition(5002, "Strike: The Arms Dealer", "Stop him.", "/strike.png", { activityTypeHash: 51, destinationHash: 1002, placeHash: 1101 }),
      rawDefinition(5003, "Patrol: Io", "Explore.", "/patrol.png", { activityTypeHash: 51, destinationHash: 2002, placeHash: 1201 }),
    ]),
    DestinyClassDefinition: definitionsOf([rawDefinition(671679327, "Hunter", "", "", { classType: 1 })]),
    DestinyDamageTypeDefinition: definitionsOf([
      rawDefinition(3001, "Kinetic", "", "/kinetic.png", { enumValue: 1 }),
      rawDefinition(3002, "Kinetic", "", "/kinetic.png", { enumValue: 1 }),
    ]),
    DestinyRaceDefinition: definitionsOf([rawDefinition(898834093, "Exo", "", "", { raceType: 1 })]),
    DestinyFactionDefinition: definitionsOf([
      rawDefinition(4001, "Dead Orbit", "Leave.", "/do.png", {}),
      rawDefinition(4002, "Dead Orbit", "Leave.", "/do.png", {}),
    ]),
    DestinyInventoryItemDefinition: definitionsOf([
      rawDefinition(9001, "Ace of Spades", "Hand cannon.", "/ace.png", { itemType: 3, loreHash: 6001, inventory: { tierTypeName: "Exotic" }, itemTypeDisplayName: "Hand Cannon", flavorText: "the longest of the three versions" }),
      rawDefinition(9002, "Ace of Spades", "Hand cannon.", "/ace.png", { itemType: 3, loreHash: 6002, inventory: { tierTypeName: "Exotic" }, itemTypeDisplayName: "Hand Cannon" }),
      rawDefinition(9003, "Ace of Spades", "Hand cannon.", "/ace.png", { itemType: 3, loreHash: 6001, inventory: { tierTypeName: "Exotic" }, itemTypeDisplayName: "Hand Cannon" }),
      rawDefinition(9100, "Bright Dust Pack", "Open it.", "/pack.png", { itemType: 25, preview: { previewVendorHash: 8002 }, defaultDamageTypeHash: 3002, itemTypeDisplayName: "Package" }),
      rawDefinition(9202, "destination_crypto_name", "destination_crypto_description", "", { itemType: 0 }),
      rawDefinition(9203, "destination_crypto_name", "destination_crypto_description", "", { itemType: 0 }),
    ]),
    DestinyVendorDefinition: definitionsOf([
      rawDefinition(7001, "Banshee-44", "Gunsmith.", "/banshee.png", { factionHash: 4002, itemList: [{ itemHash: 9001 }, { itemHash: 9002 }, { itemHash: 9100 }] }),
      rawDefinition(7002, "Banshee-44", "Gunsmith.", "/banshee.png", { factionHash: 4001, itemList: [{ itemHash: 9100 }] }),
      rawDefinition(8001, "Bright Dust Pack", "A pack.", "/pack.png", {}),
      rawDefinition(8002, "Bright Dust Pack", "A pack.", "/pack.png", {}),
    ]),
    DestinyLoreDefinition: definitionsOf([
      rawDefinition(6001, "The Gunslinger", "Words.", "", {}),
      rawDefinition(6002, "The Gunslinger", "Words.", "", {}),
    ]),
    DestinyCollectibleDefinition: {},
  },
  curated: {
    destinations: [
      { slug: "earth", name: "Earth", games: ["d2"], bungie: { d2: { def: DESTINATION, hash: 1003 } } },
      { slug: "echo-mesa", name: "Echo Mesa", games: ["d2"], bungie: {} },
    ],
    weapons: [{ slug: "ace-of-spades", name: "Ace of Spades", bungie: { d2: { def: ITEM, hash: 9002 } } }],
    facts: [{ slug: "ace-fact", name: "Ace fact", bungie: { d2: { def: ITEM, hash: 9003 } } }],
    vendors: [{ slug: "banshee-44", name: "Banshee-44", games: ["d2"], bungie: { d2: { hash: 7001 } } }],
  },
};
// The vendors need a subtitle to count as vendors (the bundles have none).
FAKE_WORLD.definitions.DestinyVendorDefinition["7001"].displayProperties.subtitle = "Gunsmith";
FAKE_WORLD.definitions.DestinyVendorDefinition["7002"].displayProperties.subtitle = "Gunsmith";

// Runs scripts/sync-bungie.mjs for Destiny 2 against the fake network, with
// the extra arguments given, and returns every request it made.
function runFakeSync(extraArguments) {
  const folder = mkdtempSync(path.join(tmpdir(), "manifest-dedupe-sync-"));
  try {
    const networkFile = path.join(folder, "fake-network.mjs");
    const worldFile = path.join(folder, "world.json");
    const requestsFile = path.join(folder, "requests.json");
    writeFileSync(networkFile, FAKE_NETWORK_SOURCE);
    writeFileSync(worldFile, JSON.stringify(FAKE_WORLD));
    const output = execFileSync(
      process.execPath,
      ["--import", pathToFileURL(networkFile).href, path.join(here, "sync-bungie.mjs"), "--game", "d2", ...extraArguments],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          ...process.env,
          BUNGIE_API_KEY: "test-key",
          SUPABASE_URL: "https://database.test",
          SUPABASE_SERVICE_KEY: "test-service-key",
          FAKE_WORLD_FILE: worldFile,
          FAKE_REQUESTS_FILE: requestsFile,
        },
      },
    );
    if (process.env.DEDUPE_TEST_VERBOSE) {
      console.log(output);
    }
    return JSON.parse(readFileSync(requestsFile, "utf8"));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// The manifest rows a list of requests upserted, the last write of each row
// winning.
function upsertedRowsOf(requests) {
  const rowsByKey = new Map();
  for (const request of requests) {
    if (request.method === "POST" && request.path === "/rest/v1/destinycorridors_manifest") {
      for (const row of request.body) {
        rowsByKey.set(manifestKeyOf(row.game, row.definition, BigInt(row.hash)), row);
      }
    }
  }
  return [...rowsByKey.values()];
}

// ---------------------------------------------------------------------------
// Checks on Postgres
// ---------------------------------------------------------------------------

ensureServer();
const databases = [];

try {
  const database = createTestDatabase("main");
  databases.push(database);
  insertCuratedRows(database);
  upsertManifestRows(database, atSync(FIXTURE_ROWS, FIRST_SYNC));

  check("the scratch database has a bungie column on exactly CURATED_TABLES", () => {
    const tables = queryRows(
      database,
      `select substring(table_class.relname from 18) as table_name
       from pg_class table_class
       join pg_namespace table_schema on table_schema.oid = table_class.relnamespace
       join pg_attribute table_column on table_column.attrelid = table_class.oid
       where table_schema.nspname = 'public' and table_class.relkind = 'r' and table_class.relname like 'destinycorridors\\_%'
         and table_column.attname = 'bungie' and table_column.atttypid = 'jsonb'::regtype and not table_column.attisdropped
       order by 1`,
    ).map((row) => {
      return row.table_name;
    });
    assert.deepEqual(tables, [...CURATED_TABLES].sort());
  });

  check("the sync's data length is Postgres's length(data::text) for every row", () => {
    const lengths = queryRows(database, "select game, definition, hash, length(data::text) as data_length from destinycorridors_manifest");
    assert.equal(lengths.length, FIXTURE_ROWS.length);
    for (const lengthRow of lengths) {
      const fixtureRow = rowAt(FIXTURE_ROWS, lengthRow.game, lengthRow.definition, Number(lengthRow.hash));
      assert.equal(jsonbTextLength(fixtureRow.data), lengthRow.data_length, `${lengthRow.game} ${lengthRow.definition} ${lengthRow.hash}`);
    }
  });

  check("the sync's data length matches Postgres on awkward values", () => {
    const values = [
      null, true, false, 0, -0, -12.5, 0.1, 1e21, 1.5e-7, 2e-7, 123e-20, -4.56e30, 9007199254740991, 1e300,
      "", "plain", "\"\\/\b\f\n\r\t", "\u0001\u001f\u007f", "é ☆ 🔥 𝄞", { b: 1, a: [1, { c: null }], "": "" },
      [], {}, [[], {}, [null]], { "ключ": "значение", "🔥": "🔥" }, { skipped: undefined, kept: 1 }, [undefined, 1],
    ];
    const results = queryRows(
      database,
      `select position, length(value::text) as value_length from jsonb_array_elements(${jsonLiteral(values)}) with ordinality as item (value, position)`,
    );
    for (const result of results) {
      const value = values[result.position - 1];
      assert.equal(jsonbTextLength(value), result.value_length, `value ${JSON.stringify(value)}`);
    }
  });

  const curatedRows = curatedRowsOf(database);
  const referencedKeys = referencedKeysOf(curatedRows);
  const expected = syncOutcome(FIXTURE_ROWS, referencedKeys);

  check("the sync's rule leaves out exactly the expected copies", () => {
    assert.deepEqual(
      keysOf(expected.droppedRows),
      [
        `d1:${CLASS}:671679328`,
        `d1:${GRIMOIRE}:102`,
        `d2:${ACTIVITY}:5002`,
        `d2:${DAMAGE_TYPE}:3002`,
        `d2:${DESTINATION}:1001`,
        `d2:${DESTINATION}:1002`,
        `d2:${DESTINATION}:2002`,
        `d2:${DESTINATION}:2101`,
        `d2:${DESTINATION}:2102`,
        `d2:${FACTION}:4002`,
        `d2:${ITEM}:9001`,
        `d2:${ITEM}:9203`,
        `d2:${ITEM}:9301`,
        `d2:${ITEM}:9311`,
        `d2:${ITEM}:9321`,
        `d2:${ITEM}:9331`,
        `d2:${ITEM}:9342`,
        `d2:${LORE}:6002`,
        `d2:${PLACE}:1102`,
        `d2:${VENDOR}:2190858386`,
        `d2:${VENDOR}:7002`,
        `d2:${VENDOR}:8002`,
      ].sort(),
    );
  });

  check("the sync moves the hashes that named a copy that goes", () => {
    const writtenRows = expected.writtenRows;
    assert.equal(rowAt(writtenRows, "d2", ACTIVITY, 5001).data.destinationHash, 1003);
    assert.equal(rowAt(writtenRows, "d2", ACTIVITY, 5001).data.placeHash, 1101);
    assert.equal(rowAt(writtenRows, "d2", ACTIVITY, 5003).data.destinationHash, 2001);
    assert.equal(rowAt(writtenRows, "d2", ITEM, 9002).data.loreHash, 6001);
    assert.equal(rowAt(writtenRows, "d2", ITEM, 9100).data.previewVendorHash, 8001);
    assert.equal(rowAt(writtenRows, "d2", ITEM, 9100).data.defaultDamageTypeHash, 3001);
    assert.equal(rowAt(writtenRows, "d2", VENDOR, 7001).data.factionHash, 4001);
    assert.deepEqual(rowAt(writtenRows, "d2", VENDOR, 7001).data.contents, [
      { hash: 9002, name: "Ace of Spades" },
      { hash: 9100, name: "Bright Dust Pack" },
      { name: "no hash" },
    ]);
    // A screen's parents stay as they were; its contents move.
    assert.deepEqual(rowAt(writtenRows, "d2", VENDOR, 7101).data.parents, [7002, 7001, 8002]);
    assert.deepEqual(rowAt(writtenRows, "d2", VENDOR, 7102).data.contents, [{ hash: 9002 }, { hash: 9100 }]);
    assert.deepEqual(rowAt(writtenRows, "d2", VENDOR, 7104).data.parents, [7002]);
    assert.deepEqual(rowAt(writtenRows, "d2", VENDOR, 7104).data.contents, [{ hash: 9002 }, { hash: 9100 }]);
    assert.equal(rowAt(writtenRows, "d2", VENDOR, 7103), rowAt(FIXTURE_ROWS, "d2", VENDOR, 7103));
    // A bundle's parents move.
    assert.deepEqual(rowAt(writtenRows, "d2", VENDOR, 8003).data.parents, [7001]);
    // A row with nothing to move is the same object.
    assert.equal(rowAt(writtenRows, "d2", PLACE, 1201), rowAt(FIXTURE_ROWS, "d2", PLACE, 1201));
  });

  check("deduping the sync's own result again changes nothing", () => {
    const again = syncOutcome(expected.writtenRows, referencedKeys);
    assert.equal(again.droppedRows.length, 0);
    assert.equal(again.changedRowCount, 0);
  });

  const dryRun = dryRunQueries();

  check("dry run (a): rows deleted per game and kind match the rule", () => {
    const lines = runDryRunQuery(database, dryRun.a);
    const deletedByKind = new Map();
    for (const [game, kind, , rowsDeleted] of lines) {
      if (game !== "(both games)" && kind !== "(all kinds)") {
        deletedByKind.set(`${game} ${kind}`, Number(rowsDeleted));
      }
    }
    const expectedByKind = new Map();
    for (const row of expected.droppedRows) {
      const key = `${row.game} ${manifestKindOf(row)}`;
      let count = expectedByKind.get(key);
      if (count === undefined) {
        count = 0;
      }
      expectedByKind.set(key, count + 1);
    }
    for (const [key, count] of expectedByKind) {
      assert.equal(deletedByKind.get(key), count, key);
    }
    for (const [key, count] of deletedByKind) {
      if (!expectedByKind.has(key)) {
        assert.equal(count, 0, key);
      }
    }
    const totalLine = lines.find((line) => {
      return line[0] === "(both games)";
    });
    assert.deepEqual(totalLine.slice(2).map(Number), [FIXTURE_ROWS.length, expected.droppedRows.length, expected.keptRows.length]);
  });

  check("dry run (b): sample groups, the owner's examples first", () => {
    const lines = runDryRunQuery(database, dryRun.b);
    assert.ok(lines.length > 0 && lines.length <= 20);
    assert.deepEqual(
      lines.slice(0, 3).map((line) => {
        return [line[2], line[6], line[7]];
      }),
      [
        ["Arcadian Valley", "{2103}", "{2101,2102}"],
        ["Earth", "{1003}", "{1002,1001}"],
        ["Echo Mesa", "{2001}", "{2002}"],
      ],
    );
    const aceLine = lines.find((line) => {
      return line[2] === "Ace of Spades";
    });
    assert.deepEqual([aceLine[6], aceLine[7], aceLine[9]], ["{9002,9003}", "{9001}", "t"]);
  });

  check("dry run (c): no curated reference would be deleted", () => {
    assert.deepEqual(runDryRunQuery(database, dryRun.c), []);
  });

  check("dry run (c2): names the 010 copy that no curated row refers to now", () => {
    const lines = runDryRunQuery(database, dryRun.c2);
    assert.deepEqual(lines, [["migration 010", "vendor", "d2", VENDOR, "2190858386"]]);
  });

  check("dry run (c) reports a curated reference when the rule ignores it", () => {
    // 014 never deletes a referenced row, so (c) is empty above. With the
    // rule told of no references, (c) must name every curated row whose
    // copy would then go, which shows the check can fail.
    const protectedPart = "references_found as materialized (\n  select game, definition, hash from curated_references\n)";
    assert.ok(dryRun.c.includes(protectedPart));
    const unprotected = dryRun.c.replace(
      protectedPart,
      "references_found as materialized (\n  select game, definition, hash from curated_references where false\n)",
    );
    const lines = runDryRunQuery(database, unprotected);
    assert.deepEqual(
      lines.map((line) => {
        return `${line[0]} ${line[1]} ${line[4]}`;
      }),
      ["destinations earth 1003", "facts ace-fact 9003", "vendors banshee-44 7001", "weapons ace-of-spades 9002"],
    );
  });

  check("dry run (d): no table with a bungie column is missing", () => {
    assert.deepEqual(runDryRunQuery(database, dryRun.d), []);
  });

  check("dry run (e): counts the hashes the sync moves", () => {
    const lines = runDryRunQuery(database, dryRun.e);
    const movedByField = new Map();
    for (const [game, field, count] of lines) {
      movedByField.set(`${game} ${field}`, Number(count));
    }
    // Counted by hand from FIXTURE_ROWS: survivors naming a deleted copy
    // (contents: 7001, 7101, 7102, 7104; parents: only the bundle 8003, as
    // the screens' parents do not move).
    assert.deepEqual(Object.fromEntries(movedByField), {
      "d2 contents": 4,
      "d2 defaultDamageTypeHash": 1,
      "d2 destinationHash": 2,
      "d2 factionHash": 1,
      "d2 loreHash": 1,
      "d2 parents": 1,
      "d2 placeHash": 1,
      "d2 previewVendorHash": 1,
    });
  });

  check("dry run (f): a deleted vendor copy's screens, look-alikes and the rest", () => {
    // 7103 and 7104 sit only under 7002, which goes; 7104 looks like 7101,
    // already under 7001, once its items move. 7101 and 7102 keep 7001.
    assert.deepEqual(runDryRunQuery(database, dryRun.f), [["d2", "7001", "Banshee-44", "2", "1", "1"]]);
  });

  check("dry run (g): one sync time per game so far", () => {
    const lines = runDryRunQuery(database, dryRun.g);
    assert.deepEqual(
      lines.map((line) => {
        return [line[0], line[2], line[3]];
      }),
      [
        ["d1", String(FIXTURE_ROWS.filter((row) => { return row.game === "d1"; }).length), "t"],
        ["d2", String(FIXTURE_ROWS.filter((row) => { return row.game === "d2"; }).length), "t"],
      ],
    );
  });

  check("the dry run writes nothing", () => {
    assert.deepEqual(comparableRows(manifestRowsOf(database)), comparableRows(FIXTURE_ROWS));
  });

  const firstResult = applyMigration(database);
  const afterMigration = manifestRowsOf(database);

  check("migration 014 deletes what the sync leaves out and moves the same hashes", () => {
    assert.equal(firstResult.deleted, expected.droppedRows.length);
    assert.ok(firstResult.references_moved > 0);
    assert.deepEqual(comparableRows(afterMigration), comparableRows(expected.writtenRows));
  });

  check("no referenced row was deleted", () => {
    for (const key of referencedKeys) {
      const [game, definition, hash] = key.split(":");
      const found = afterMigration.find((row) => {
        return row.game === game && (definition === "*" || row.definition === definition) && String(row.hash) === hash;
      });
      assert.ok(found, key);
    }
  });

  check("the Bungie data counts (004) count what is left", () => {
    const counts = JSON.parse(runSql(database, "select destinycorridors_bungie_counts('d2', '{}')").trim());
    const destinations = afterMigration.filter((row) => {
      return row.game === "d2" && row.definition === DESTINATION;
    });
    assert.equal(counts.counts.destinations, destinations.length);
    assert.equal(counts.counts.destinations, 6);
  });

  check("running migration 014 again changes nothing", () => {
    const secondResult = applyMigration(database);
    assert.deepEqual(secondResult, { deleted: 0, references_moved: 0 });
    assert.deepEqual(comparableRows(manifestRowsOf(database)), comparableRows(afterMigration));
  });

  check("a later sync keeps the same rows and brings no copy back", () => {
    const resync = syncOutcome(FIXTURE_ROWS, referencedKeysOf(curatedRowsOf(database)));
    assert.deepEqual(keysOf(resync.keptRows), keysOf(afterMigration));
    upsertManifestRows(database, atSync(resync.writtenRows, SECOND_SYNC));
    deleteManifestRows(database, resync.droppedRows);
    assert.deepEqual(runDedupeFunction(database), { deleted: 0, references_moved: 0 });
    assert.deepEqual(comparableRows(manifestRowsOf(database)), comparableRows(afterMigration));
  });

  check("a copy an earlier run left behind (Bungie dropped it) loses to the copy Bungie still has", () => {
    // The table is now all SECOND_SYNC. These rows are from FIRST_SYNC and
    // Bungie no longer has them. Echo Mesa 2000 has a lower hash and the
    // same data length as 2001, and Dead Orbit 4000 more data than 4001:
    // without the latest-sync step both would stay and the copies Bungie
    // still has would go. Earth 1000 loses to the referenced 1003 anyway.
    // The Old Place pair is all stale: the usual order picks 1301. The stale
    // Lost Sector 5900 named 2000, and now names 2001.
    upsertManifestRows(database, atSync([
      manifestRow("d2", DESTINATION, 2000, "Echo Mesa", "Io.", "/io.png", { placeHash: 1201 }),
      manifestRow("d2", DESTINATION, 1000, "Earth", "Home.", "/earth.png", { placeHash: 1101, much: "more data than 1003" }),
      manifestRow("d2", FACTION, 4000, "Dead Orbit", "Leave.", "/do.png", { much: "more data than 4001" }),
      manifestRow("d2", PLACE, 1301, "Old Place", null, null, {}),
      manifestRow("d2", PLACE, 1302, "Old Place", null, null, {}),
      manifestRow("d2", ACTIVITY, 5900, "Lost Sector: Old", "Gone.", "/old.png", { destinationHash: 2000 }),
    ], FIRST_SYNC));
    const tableRows = manifestRowsOf(database);
    // What the sync's rule makes of the same table, stale rows included.
    const javascriptOutcome = syncOutcome(tableRows, referencedKeysOf(curatedRowsOf(database)));
    assert.deepEqual(keysOf(javascriptOutcome.droppedRows), [
      `d2:${DESTINATION}:1000`,
      `d2:${DESTINATION}:2000`,
      `d2:${FACTION}:4000`,
      `d2:${PLACE}:1302`,
    ].sort());
    const result = runDedupeFunction(database);
    assert.equal(result.deleted, 4);
    const rows = manifestRowsOf(database);
    assert.deepEqual(comparableRows(rows), comparableRows(javascriptOutcome.writtenRows));
    assert.ok(rowAt(rows, "d2", DESTINATION, 2001));
    assert.ok(rowAt(rows, "d2", FACTION, 4001));
    assert.ok(rowAt(rows, "d2", DESTINATION, 1003));
    assert.ok(rowAt(rows, "d2", PLACE, 1301));
    assert.equal(rowAt(rows, "d2", ACTIVITY, 5003).data.destinationHash, 2001);
    assert.equal(rowAt(rows, "d2", ACTIVITY, 5900).data.destinationHash, 2001);
    assert.equal(rowAt(rows, "d2", VENDOR, 7001).data.factionHash, 4001);
    // The next sync writes what Bungie has again: nothing comes back and the
    // function has nothing left to delete or move.
    const resync = syncOutcome(FIXTURE_ROWS, referencedKeysOf(curatedRowsOf(database)));
    upsertManifestRows(database, atSync(resync.writtenRows, THIRD_SYNC));
    deleteManifestRows(database, resync.droppedRows);
    assert.deepEqual(runDedupeFunction(database), { deleted: 0, references_moved: 0 });
    assert.deepEqual(comparableRows(manifestRowsOf(database)), comparableRows(rows));
  });

  check("dry run (g): the stale rows show as an older sync time", () => {
    const lines = runDryRunQuery(database, dryRun.g).filter((line) => {
      return line[0] === "d2";
    });
    const destiny2Rows = manifestRowsOf(database).filter((row) => {
      return row.game === "d2";
    });
    // 1301 and 5900 are left from FIRST_SYNC; the rest are THIRD_SYNC's.
    assert.equal(lines.length, 2);
    assert.deepEqual([lines[0][2], lines[0][3]], ["2", "f"]);
    assert.deepEqual([lines[1][2], lines[1][3]], [String(destiny2Rows.length - 2), "t"]);
  });

  const beforeDatabase = createTestDatabase("before");
  databases.push(beforeDatabase);
  insertCuratedRows(beforeDatabase);
  upsertManifestRows(beforeDatabase, atSync(FIXTURE_ROWS, FIRST_SYNC));

  check("a sync run before migration 014 already leaves the table as 014 would", () => {
    const outcome = syncOutcome(FIXTURE_ROWS, referencedKeysOf(curatedRowsOf(beforeDatabase)));
    upsertManifestRows(beforeDatabase, atSync(outcome.writtenRows, SECOND_SYNC));
    deleteManifestRows(beforeDatabase, outcome.droppedRows);
    assert.deepEqual(comparableRows(manifestRowsOf(beforeDatabase)), comparableRows(afterMigration));
    assert.deepEqual(applyMigration(beforeDatabase), { deleted: 0, references_moved: 0 });
    assert.deepEqual(comparableRows(manifestRowsOf(beforeDatabase)), comparableRows(afterMigration));
  });

  check("only the service role may call the function", () => {
    const grants = queryRows(
      beforeDatabase,
      `select role_name from (values ('anon'), ('authenticated'), ('service_role')) as roles (role_name)
       where has_function_privilege(role_name, 'destinycorridors_manifest_dedupe()', 'execute')`,
    );
    assert.deepEqual(grants, [{ role_name: "service_role" }]);
  });
  const syncRequests = runFakeSync([]);
  const syncedRows = upsertedRowsOf(syncRequests);

  check("the sync upserts one row per entry and keeps the referenced copies", () => {
    assert.deepEqual(
      keysOf(syncedRows.filter((row) => {
        return row.definition === DESTINATION || row.definition === ITEM || row.definition === VENDOR;
      })),
      [
        `d2:${DESTINATION}:1003`,
        `d2:${DESTINATION}:2001`,
        `d2:${ITEM}:9002`,
        `d2:${ITEM}:9003`,
        `d2:${ITEM}:9100`,
        `d2:${ITEM}:9202`,
        `d2:${VENDOR}:7001`,
        `d2:${VENDOR}:8002`,
      ].sort(),
    );
    // 8002 has more data than 8001: the pack item that opens it makes
    // Banshee-44 its parent.
    assert.deepEqual(rowAt(syncedRows, "d2", VENDOR, 8002).data.parents, [7001]);
    assert.equal(rowAt(syncedRows, "d2", ACTIVITY, 5001).data.destinationHash, 1003);
    assert.equal(rowAt(syncedRows, "d2", ACTIVITY, 5003).data.destinationHash, 2001);
    assert.equal(rowAt(syncedRows, "d2", ITEM, 9100).data.previewVendorHash, 8002);
    assert.equal(rowAt(syncedRows, "d2", ITEM, 9002).data.loreHash, 6001);
    assert.equal(rowAt(syncedRows, "d2", VENDOR, 7001).data.factionHash, 4001);
    assert.deepEqual(
      rowAt(syncedRows, "d2", VENDOR, 7001).data.contents.map((entry) => {
        return entry.hash;
      }),
      [9002, 9100],
    );
  });

  check("the sync deletes stored copies, never a referenced row, then runs 014's function", () => {
    const deletedHashes = [];
    for (const request of syncRequests) {
      if (request.method === "DELETE") {
        const match = /hash=in\.\(([0-9,]+)\)/.exec(decodeURIComponent(request.query));
        for (const hash of match[1].split(",")) {
          deletedHashes.push(Number(hash));
        }
      }
    }
    assert.deepEqual(deletedHashes.sort((first, second) => {
      return first - second;
    }), [1001, 1002, 1102, 2002, 3002, 4002, 5002, 6002, 7002, 8001, 9001, 9203]);
    const lastRequest = syncRequests[syncRequests.length - 1];
    assert.equal(lastRequest.path, "/rest/v1/rpc/destinycorridors_manifest_dedupe");
  });

  check("a name that matched only copies now links to the one that stays", () => {
    const patches = syncRequests.filter((request) => {
      return request.method === "PATCH";
    });
    const echoMesaPatch = patches.find((request) => {
      return request.query.includes("slug=eq.echo-mesa");
    });
    assert.ok(echoMesaPatch, "echo-mesa was linked");
    assert.equal(echoMesaPatch.body.bungie.d2.hash, 2001);
  });

  check("migration 014 finds nothing more to delete in what the sync wrote", () => {
    const syncDatabase = createTestDatabase("sync");
    databases.push(syncDatabase);
    for (const [table, rows] of Object.entries(FAKE_WORLD.curated)) {
      for (const row of rows) {
        runSql(syncDatabase, `insert into destinycorridors_${table} (slug, name, bungie) values ('${row.slug}', '${row.slug}', ${jsonLiteral(row.bungie)})`);
      }
    }
    upsertManifestRows(syncDatabase, syncedRows);
    assert.deepEqual(applyMigration(syncDatabase), { deleted: 0, references_moved: 0 });
  });

  check("a dry run of the sync writes nothing", () => {
    const dryRunRequests = runFakeSync(["--dry-run"]);
    const writes = dryRunRequests.filter((request) => {
      return request.method !== "GET";
    });
    assert.deepEqual(writes, []);
  });
} finally {
  for (const database of databases) {
    dropTestDatabase(database);
  }
}

console.log(`\n${passedCount} checks passed.`);

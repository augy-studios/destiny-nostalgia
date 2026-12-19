#!/usr/bin/env node
// Pulls selected definitions out of Bungie's manifest into the
// destinycorridors_manifest table, then links curated info base rows to
// them by exact name.
//
//   node scripts/sync-bungie.mjs [--game both|d2|d1] [--dry-run]
//
// Environment (never commit real values):
//   BUNGIE_API_KEY        from https://www.bungie.net/en/Application
//   SUPABASE_URL          e.g. https://abcd1234.supabase.co
//   SUPABASE_SERVICE_KEY  the service role key (server side only)
//
// Needs Node 20 or newer, and 22.5 or newer for Destiny 1 (node:sqlite).
// No dependencies.

const BUNGIE = "https://www.bungie.net";
const BATCH = 500;

// ---------------------------------------------------------------------------
// Arguments and environment
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const gameFlag = args.includes("--game") ? args[args.indexOf("--game") + 1] : "both";
if (!["d1", "d2", "both"].includes(gameFlag)) {
  console.error('--game must be "d1", "d2" or "both".');
  process.exit(1);
}
const games = gameFlag === "both" ? ["d2", "d1"] : [gameFlag];

const env = {
  apiKey: process.env.BUNGIE_API_KEY,
  supabaseUrl: (process.env.SUPABASE_URL ?? "").replace(/\/+$/, ""),
  serviceKey: process.env.SUPABASE_SERVICE_KEY,
};
if (!env.apiKey) {
  console.error("Set BUNGIE_API_KEY first. See scripts/README.md.");
  process.exit(1);
}
const haveDb = Boolean(env.supabaseUrl && env.serviceKey);
if (!haveDb && !dryRun) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_KEY first, or use --dry-run.");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// HTTP with polite retries
// ---------------------------------------------------------------------------

// Retries 429 and 5xx with growing waits, honouring Retry-After.
async function fetchPolite(url, options = {}, label = url) {
  for (let attempt = 1; ; attempt++) {
    let res;
    try {
      res = await fetch(url, options);
    } catch (err) {
      if (attempt >= 5) throw new Error(`${label}: ${err.message}`);
      await sleep(1000 * attempt);
      continue;
    }
    if (res.ok) return res;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= 5) {
      const text = await res.text().catch(() => "");
      throw new Error(`${label}: HTTP ${res.status} ${text.slice(0, 200)}`);
    }
    const wait = Number(res.headers.get("retry-after")) * 1000 || 1500 * attempt;
    console.log(`  ${label}: HTTP ${res.status}, waiting ${Math.round(wait / 1000)}s`);
    await sleep(wait);
  }
}

async function bungieJson(path) {
  const res = await fetchPolite(`${BUNGIE}${path}`, { headers: { "X-API-Key": env.apiKey } }, path);
  const body = await res.json();
  // Bungie answers 200 even for a bad key; ErrorCode 1 means success.
  if (body?.ErrorCode && body.ErrorCode !== 1) {
    throw new Error(`Bungie refused ${path}: ${body.ErrorStatus}. ${body.Message ?? ""}`.trim());
  }
  return body;
}

function dbHeaders(extra) {
  return {
    apikey: env.serviceKey,
    Authorization: `Bearer ${env.serviceKey}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function dbGet(path) {
  const res = await fetchPolite(`${env.supabaseUrl}/rest/v1/${path}`, { headers: dbHeaders() }, `GET ${path.split("?")[0]}`);
  return res.json();
}

// ---------------------------------------------------------------------------
// What to take from Destiny 2
// ---------------------------------------------------------------------------

const D2_DEFINITIONS = [
  "DestinyDestinationDefinition",
  "DestinyPlaceDefinition",
  "DestinyActivityTypeDefinition", // only used to name activity types; not stored
  "DestinyActivityDefinition",
  "DestinyClassDefinition",
  "DestinyDamageTypeDefinition",
  "DestinyRaceDefinition",
  "DestinyFactionDefinition",
  "DestinyVendorDefinition",
  "DestinyInventoryItemDefinition",
  "DestinyLoreDefinition",
];

function display(def) {
  const p = def.displayProperties ?? {};
  return {
    name: typeof p.name === "string" ? p.name.trim() : "",
    description: typeof p.description === "string" ? p.description.trim() : "",
    icon: p.hasIcon === false ? "" : (p.icon ?? ""),
  };
}

// Small copy of displayProperties, without the icon sequences and the like.
function trimDisplay(def) {
  const p = def.displayProperties ?? {};
  return { name: p.name, description: p.description, icon: p.icon, hasIcon: p.hasIcon };
}

function pick(def, keys) {
  const out = {};
  for (const key of keys) if (def[key] !== undefined) out[key] = def[key];
  return out;
}

// Turns one raw definition into [row] or null to skip it.
const SHAPES = {
  DestinyDestinationDefinition: (def) => ({
    ...pick(def, ["hash", "index", "placeHash", "defaultFreeroamActivityHash"]),
    displayProperties: trimDisplay(def),
  }),
  DestinyPlaceDefinition: (def) => ({ ...pick(def, ["hash", "index"]), displayProperties: trimDisplay(def) }),
  DestinyClassDefinition: (def) => ({ ...pick(def, ["hash", "index", "classType"]), displayProperties: trimDisplay(def) }),
  DestinyDamageTypeDefinition: (def) => ({ ...pick(def, ["hash", "index", "enumValue"]), displayProperties: trimDisplay(def) }),
  DestinyRaceDefinition: (def) => ({ ...pick(def, ["hash", "index", "raceType"]), displayProperties: trimDisplay(def) }),
  DestinyFactionDefinition: (def) => ({ ...pick(def, ["hash", "index", "progressionHash"]), displayProperties: trimDisplay(def) }),
  DestinyVendorDefinition: (def) => ({
    ...pick(def, ["hash", "index", "factionHash", "enabled"]),
    displayProperties: { ...trimDisplay(def), subtitle: def.displayProperties?.subtitle },
  }),
  DestinyLoreDefinition: (def) => ({ ...pick(def, ["hash", "index"]), displayProperties: trimDisplay(def), subtitle: def.subtitle }),
};

function guessKind(typeName, name) {
  const text = `${typeName ?? ""} ${name ?? ""}`.toLowerCase();
  if (/\braid\b/.test(text)) return "raid";
  if (/\bdungeon\b/.test(text)) return "dungeon";
  if (/\bstrike\b/.test(text)) return "strike";
  return null;
}

function shapeActivity(def, typeNames) {
  const typeName = typeNames.get(def.activityTypeHash) ?? null;
  return {
    ...pick(def, ["hash", "index", "activityTypeHash", "destinationHash", "placeHash", "activityLightLevel", "isPvP"]),
    displayProperties: trimDisplay(def),
    activityTypeName: typeName,
    kindGuess: guessKind(typeName, def.displayProperties?.name),
  };
}

function shapeItem(def) {
  // Weapons are itemType 3, armor is 2. Anything else is not wanted here.
  if (def.itemType !== 3 && def.itemType !== 2) return null;
  return {
    ...pick(def, ["hash", "index", "itemType", "itemSubType", "classType", "defaultDamageTypeHash"]),
    displayProperties: trimDisplay(def),
    tierTypeName: def.inventory?.tierTypeName,
    itemTypeDisplayName: def.itemTypeDisplayName,
  };
}

// ---------------------------------------------------------------------------
// Upserting
// ---------------------------------------------------------------------------

async function upsertRows(rows) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const slice = rows.slice(i, i + BATCH);
    await fetchPolite(
      `${env.supabaseUrl}/rest/v1/destinycorridors_manifest?on_conflict=game,definition,hash`,
      {
        method: "POST",
        headers: dbHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(slice),
      },
      "upsert",
    );
    await sleep(150);
  }
}

// ---------------------------------------------------------------------------
// One game's manifest
// ---------------------------------------------------------------------------

// definition -> Map(lowercase name -> [hash, ...]), used for the name matching.
async function syncD2(summary) {
  console.log("Destiny 2: reading the manifest index");
  const index = await bungieJson("/Platform/Destiny2/Manifest/");
  const paths = index?.Response?.jsonWorldComponentContentPaths?.en;
  if (!paths) {
    console.log("  No manifest paths in the reply. Skipping Destiny 2.");
    summary.notes.push("D2: manifest index had no jsonWorldComponentContentPaths.en");
    return null;
  }
  console.log(`  Manifest version ${index.Response.version}`);

  const names = {};
  const typeNames = new Map();
  const syncedAt = new Date().toISOString();

  for (const definition of D2_DEFINITIONS) {
    const path = paths[definition];
    if (!path) {
      console.log(`  ${definition}: not in this manifest, skipped`);
      summary.notes.push(`D2: ${definition} missing from manifest`);
      continue;
    }
    console.log(`  ${definition}: downloading`);
    const res = await fetchPolite(`${BUNGIE}${path}`, {}, definition);
    const all = await res.json();

    if (definition === "DestinyActivityTypeDefinition") {
      for (const [hash, def] of Object.entries(all)) typeNames.set(Number(hash), display(def).name);
      continue; // helper only
    }

    const rows = [];
    const byName = new Map();
    for (const [hashKey, def] of Object.entries(all)) {
      const hash = Number(hashKey);
      if (!Number.isFinite(hash) || def.redacted) continue;
      const { name, description, icon } = display(def);
      if (!name) continue;

      let data;
      if (definition === "DestinyActivityDefinition") data = shapeActivity(def, typeNames);
      else if (definition === "DestinyInventoryItemDefinition") data = shapeItem(def);
      else data = SHAPES[definition]?.(def);
      if (!data) continue;

      rows.push({ game: "d2", definition, hash, name, description: description || null, icon: icon || null, data, synced_at: syncedAt });
      const key = name.toLowerCase();
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(hash);
    }

    names[definition] = byName;
    summary.counts[`d2 ${definition}`] = rows.length;
    console.log(`  ${definition}: ${rows.length} rows${dryRun ? " (dry run, not written)" : ""}`);
    if (!dryRun) await upsertRows(rows);
  }
  return names;
}

// ---------------------------------------------------------------------------
// Destiny 1
// ---------------------------------------------------------------------------

// Destiny 1's manifest is only published as a zipped SQLite database
// (mobileWorldContentPaths), with no JSON files. Each table has an id and a
// json column, and the definitions use their own field names
// (activityName, not displayProperties.name), so each one is read here.

const MISSING_ICON = "/img/misc/missing_icon.png";
const icon1 = (path) => (typeof path === "string" && path && path !== MISSING_ICON ? path : "");
const text1 = (value) => (typeof value === "string" ? value.trim() : "");

// Grimoire text is small HTML: keep the words and the line breaks.
function plain(html) {
  return text1(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// definition -> (def, helpers) => { name, description, icon, data } or null.
const D1_SHAPES = {
  DestinyDestinationDefinition: (d) => ({
    name: d.destinationName, description: d.destinationDescription, icon: d.icon,
    data: pick(d, ["hash", "index", "placeHash", "destinationIdentifier", "locationIdentifier"]),
  }),
  DestinyPlaceDefinition: (d) => ({
    name: d.placeName, description: d.placeDescription, icon: d.icon,
    data: pick(d, ["hash", "index"]),
  }),
  DestinyActivityDefinition: (d, { typeNames }) => {
    const activityTypeName = typeNames.get(d.activityTypeHash) ?? null;
    return {
      name: d.activityName, description: d.activityDescription, icon: d.icon,
      data: {
        ...pick(d, ["hash", "index", "activityTypeHash", "destinationHash", "placeHash", "activityLevel", "tier"]),
        activityTypeName,
        kindGuess: guessKind(activityTypeName, d.activityName),
      },
    };
  },
  DestinyClassDefinition: (d) => ({ name: d.className, data: pick(d, ["hash", "index", "classType"]) }),
  DestinyDamageTypeDefinition: (d) => ({
    name: d.damageTypeName, description: d.description, icon: d.iconPath,
    data: pick(d, ["hash", "index", "enumValue"]),
  }),
  DestinyRaceDefinition: (d) => ({ name: d.raceName, description: d.raceDescription, data: pick(d, ["hash", "index", "raceType"]) }),
  DestinyFactionDefinition: (d) => ({
    name: d.factionName, description: d.factionDescription, icon: d.factionIcon,
    data: pick(d, ["hash", "index", "progressionHash"]),
  }),
  DestinyVendorDefinition: (d) => {
    const v = d.summary ?? {};
    return {
      name: v.vendorName, description: v.vendorDescription, icon: v.vendorIcon,
      data: { hash: d.hash ?? v.vendorHash, index: d.index, factionHash: v.factionHash, vendorIdentifier: v.vendorIdentifier },
    };
  },
  DestinyInventoryItemDefinition: (d) => {
    // Weapons are itemType 3, armor is 2. Anything else is not wanted here.
    if (d.itemType !== 3 && d.itemType !== 2) return null;
    return {
      name: d.itemName, description: d.itemDescription, icon: d.hasIcon === false ? "" : d.icon,
      data: pick(d, ["hash", "index", "itemType", "itemSubType", "classType", "tierTypeName", "itemTypeName"]),
    };
  },
  // Destiny 1's lore: the Grimoire cards, read on Bungie.net in their day.
  DestinyGrimoireCardDefinition: (d) => ({
    hash: d.cardId,
    name: d.cardName, description: plain(d.cardDescription), icon: "",
    data: { cardId: d.cardId, cardIntro: plain(d.cardIntro), rarity: d.rarity, points: d.points },
  }),
};

// A .content file is a zip holding one SQLite database. Reads that one file.
async function unzipSingle(buffer) {
  const { inflateRawSync } = await import("node:zlib");
  const buf = Buffer.from(buffer);
  // End of central directory: signature 0x06054b50, within the last 64 KB.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("the D1 manifest is not a zip file");
  const central = buf.readUInt32LE(eocd + 16);
  if (buf.readUInt32LE(central) !== 0x02014b50) throw new Error("the D1 manifest zip has no central directory");
  const method = buf.readUInt16LE(central + 10);
  const compressed = buf.readUInt32LE(central + 20);
  const local = buf.readUInt32LE(central + 42);
  if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error("the D1 manifest zip is damaged");
  const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
  const data = buf.subarray(start, start + compressed);
  if (method === 0) return data;
  if (method === 8) return inflateRawSync(data);
  throw new Error(`the D1 manifest zip uses compression method ${method}`);
}

async function syncD1(summary) {
  console.log("Destiny 1: reading the manifest index");
  let sqlite;
  try {
    sqlite = await import("node:sqlite");
  } catch {
    console.log("  Destiny 1 needs Node 22.5 or newer (for node:sqlite). Skipping.");
    summary.notes.push("D1: skipped, needs Node 22.5 or newer");
    return null;
  }

  const index = await bungieJson("/d1/Platform/Destiny/Manifest/");
  const path = index?.Response?.mobileWorldContentPaths?.en;
  if (!path) {
    console.log("  No mobileWorldContentPaths.en in the reply. Skipping Destiny 1.");
    summary.notes.push("D1: manifest index had no mobileWorldContentPaths.en");
    return null;
  }
  console.log(`  Manifest version ${index.Response.version}`);
  console.log("  Downloading the world database");
  const zipped = await (await fetchPolite(`${BUNGIE}${path}`, {}, "D1 world database")).arrayBuffer();

  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "destinycorridors-d1-"));
  const file = join(dir, "world.sqlite");
  await writeFile(file, await unzipSingle(zipped));
  const db = new sqlite.DatabaseSync(file, { readOnly: true });
  const decoder = new TextDecoder();

  const names = {};
  const syncedAt = new Date().toISOString();
  const typeNames = new Map();
  const tables = new Set(db.prepare("select name from sqlite_master where type = 'table'").all().map((r) => r.name));
  const read = (table) =>
    db.prepare(`select json from "${table}"`).all().map((r) => JSON.parse(typeof r.json === "string" ? r.json : decoder.decode(r.json)));

  try {
    if (tables.has("DestinyActivityTypeDefinition")) {
      for (const d of read("DestinyActivityTypeDefinition")) typeNames.set(d.activityTypeHash ?? d.hash, text1(d.activityTypeName));
    }

    for (const [definition, shape] of Object.entries(D1_SHAPES)) {
      if (!tables.has(definition)) {
        console.log(`  ${definition}: not in this manifest, skipped`);
        summary.notes.push(`D1: ${definition} missing from manifest`);
        continue;
      }
      const rows = [];
      const byName = new Map();
      for (const def of read(definition)) {
        if (def.redacted) continue;
        const out = shape(def, { typeNames });
        if (!out) continue;
        const name = text1(out.name);
        const hash = Number(out.hash ?? def.hash);
        if (!name || !Number.isFinite(hash)) continue;
        const description = text1(out.description);
        const icon = icon1(out.icon);
        rows.push({ game: "d1", definition, hash, name, description: description || null, icon: icon || null, data: out.data, synced_at: syncedAt });
        const key = name.toLowerCase();
        if (!byName.has(key)) byName.set(key, []);
        byName.get(key).push(hash);
      }
      names[definition] = byName;
      summary.counts[`d1 ${definition}`] = rows.length;
      console.log(`  ${definition}: ${rows.length} rows${dryRun ? " (dry run, not written)" : ""}`);
      if (!dryRun) await upsertRows(rows);
    }
  } finally {
    db.close();
    await rm(dir, { recursive: true, force: true });
  }
  return names;
}

// ---------------------------------------------------------------------------
// Linking curated rows to manifest hashes
// ---------------------------------------------------------------------------

const LINKS = [
  ["destinations", ["DestinyDestinationDefinition", "DestinyPlaceDefinition"]],
  ["classes", ["DestinyClassDefinition"]],
  ["elements", ["DestinyDamageTypeDefinition"]],
  ["species", ["DestinyRaceDefinition"]],
  ["factions", ["DestinyFactionDefinition"]],
  ["vendors", ["DestinyVendorDefinition"]],
  ["activities", ["DestinyActivityDefinition"]],
];

async function fillRefs(game, names, summary) {
  console.log(`Linking curated rows to ${game.toUpperCase()} manifest names`);
  for (const [table, defs] of LINKS) {
    const rows = await dbGet(`destinycorridors_${table}?select=slug,name,games,bungie&limit=5000`);
    let linked = 0;
    let ambiguous = 0;
    let missing = 0;

    for (const row of rows) {
      if (row.games?.length && !row.games.includes(game)) continue;
      const key = String(row.name ?? "").trim().toLowerCase();
      if (!key) continue;

      // Every (definition, hash) this name could be, across the table's definitions.
      const candidates = [];
      for (const def of defs) for (const hash of names[def]?.get(key) ?? []) candidates.push({ def, hash });
      if (candidates.length === 0) { missing++; continue; }
      if (candidates.length > 1) { ambiguous++; continue; }

      const [ref] = candidates;
      const current = row.bungie?.[game];
      if (current?.def === ref.def && current?.hash === ref.hash) continue;

      // PostgREST cannot do jsonb ||, so merge here and send the whole object.
      const merged = { ...(row.bungie ?? {}), [game]: { def: ref.def, hash: ref.hash } };
      linked++;
      if (!dryRun) {
        await fetchPolite(
          `${env.supabaseUrl}/rest/v1/destinycorridors_${table}?slug=eq.${encodeURIComponent(row.slug)}`,
          { method: "PATCH", headers: dbHeaders({ Prefer: "return=minimal" }), body: JSON.stringify({ bungie: merged }) },
          `patch ${table}/${row.slug}`,
        );
        await sleep(40);
      }
    }
    summary.refs[`${game} ${table}`] = { linked, ambiguous, noMatch: missing, rows: rows.length };
    console.log(`  ${table}: ${linked} linked, ${ambiguous} ambiguous, ${missing} no match`);
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const summary = { counts: {}, refs: {}, notes: [] };
console.log(`${dryRun ? "DRY RUN. " : ""}Games: ${games.join(", ")}`);

for (const game of games) {
  const names = game === "d2" ? await syncD2(summary) : await syncD1(summary);
  if (names && haveDb) await fillRefs(game, names, summary);
  else if (names) console.log("No database settings, so skipping the name matching.");
}

console.log("\nSummary");
for (const [label, n] of Object.entries(summary.counts)) console.log(`  ${label}: ${n} rows`);
for (const [label, r] of Object.entries(summary.refs)) {
  console.log(`  refs ${label}: ${r.linked} linked, ${r.ambiguous} ambiguous, ${r.noMatch} no match (of ${r.rows})`);
}
for (const note of summary.notes) console.log(`  note: ${note}`);
console.log(dryRun ? "Dry run finished. Nothing was written." : "Done.");

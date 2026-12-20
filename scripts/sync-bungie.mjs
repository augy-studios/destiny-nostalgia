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

// Every matching row, a page at a time: Supabase stops a read at 1,000 rows.
// `path` needs an order with no ties (end it on id or a key).
async function dbGetAll(path) {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await dbGet(`${path}${path.includes("?") ? "&" : "?"}limit=1000&offset=${offset}`);
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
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

    // Kept for the weapons and armour tables, built once both games are read.
    if (definition === "DestinyDamageTypeDefinition") {
      for (const [hash, def] of Object.entries(all)) gearSource.d2Damage.set(Number(hash), display(def).name);
    } else if (definition === "DestinyInventoryItemDefinition") {
      collectGearD2(all);
    } else if (definition === "DestinyLoreDefinition") {
      for (const [hash, def] of Object.entries(all)) {
        const { name, description } = display(def);
        if (description) gearSource.d2Lore.set(Number(hash), { name, text: description });
      }
    }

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
    collectGearD1(read, tables);
  } finally {
    db.close();
    await rm(dir, { recursive: true, force: true });
  }
  return names;
}

// ---------------------------------------------------------------------------
// Weapons and armour (destinycorridors_weapons, destinycorridors_armor)
// ---------------------------------------------------------------------------

// Every exotic and legendary weapon and armour piece, one row per name, with
// the Destiny 1 and Destiny 2 versions of an item merged. No images.

const GEAR_TIERS = new Set(["Exotic", "Legendary"]);
const ELEMENT_SLUGS = new Set(["kinetic", "arc", "solar", "void", "stasis", "strand"]);
const CLASS_SLUGS = { 0: "titan", 1: "hunter", 2: "warlock" };
const ITEM_DEF = "DestinyInventoryItemDefinition";

const gearSource = {
  d1: null, // [{ ...item }] once read
  d2: null,
  d1Damage: new Map(), // enumValue -> name
  d2Damage: new Map(), // hash -> name
  d1Grimoire: new Map(), // lowercase card name -> text
  d2Lore: new Map(), // loreHash -> { name, text }
};

// "Fatebringer (Adept)" -> { base: "Fatebringer", variant: "Adept" }
function splitVariant(name) {
  const m = /^(.*\S)\s*\(([^()]+)\)\s*$/.exec(name);
  return m ? { base: m[1], variant: m[2].trim() } : { base: name, variant: null };
}

function collectGearD2(all) {
  gearSource.d2 = [];
  for (const [hashKey, def] of Object.entries(all)) {
    if (def.redacted || def.equippable === false) continue;
    if (def.itemType !== 3 && def.itemType !== 2) continue;
    const tier = def.inventory?.tierTypeName;
    const name = display(def).name;
    if (!GEAR_TIERS.has(tier) || !name) continue;
    gearSource.d2.push({
      kind: def.itemType === 3 ? "weapon" : "armor",
      hash: Number(hashKey),
      index: def.index ?? 0,
      name,
      tier,
      type: text1(def.itemTypeDisplayName),
      flavour: text1(def.flavorText) || display(def).description,
      loreHash: def.loreHash ?? null,
      damageHash: def.defaultDamageTypeHash ?? null,
      classType: def.classType,
    });
  }
}

function collectGearD1(read, tables) {
  if (tables.has("DestinyDamageTypeDefinition")) {
    for (const d of read("DestinyDamageTypeDefinition")) gearSource.d1Damage.set(d.enumValue, text1(d.damageTypeName));
  }
  if (tables.has("DestinyGrimoireCardDefinition")) {
    for (const d of read("DestinyGrimoireCardDefinition")) {
      const name = text1(d.cardName).toLowerCase();
      const text = plain(d.cardDescription);
      if (name && text && !gearSource.d1Grimoire.has(name)) gearSource.d1Grimoire.set(name, text);
    }
  }
  gearSource.d1 = [];
  for (const d of read(ITEM_DEF)) {
    if (d.redacted || d.equippable === false) continue;
    if (d.itemType !== 3 && d.itemType !== 2) continue;
    // Destiny 1 wrote its class item names in quotes ("Light Beyond").
    const name = text1(d.itemName).replace(/^["\u201c](.+)["\u201d]$/, "$1").trim();
    if (!GEAR_TIERS.has(d.tierTypeName) || !name) continue;
    gearSource.d1.push({
      kind: d.itemType === 3 ? "weapon" : "armor",
      hash: Number(d.hash ?? d.itemHash),
      index: d.index ?? 0,
      name,
      tier: d.tierTypeName,
      type: text1(d.itemTypeName),
      flavour: text1(d.itemDescription),
      damageTypes: Array.isArray(d.damageTypes) ? d.damageTypes.filter((v) => v > 0) : [],
      classType: d.classType,
    });
  }
}

function slugify(name) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// One game's items of one kind, grouped by name without the variant: the
// plain version wins, then one with lore, then flavour text, then the newest.
function bestByName(items, game) {
  const groups = new Map();
  for (const item of items) {
    const { base, variant } = splitVariant(item.name);
    const key = base.toLowerCase();
    if (!groups.has(key)) groups.set(key, { base, items: [], variants: new Set() });
    const g = groups.get(key);
    g.items.push({ ...item, variant });
    if (variant) g.variants.add(variant);
  }
  const score = (i) =>
    (i.variant ? 0 : 8) +
    (game === "d2" && i.loreHash && gearSource.d2Lore.has(i.loreHash) ? 4 : 0) +
    (i.flavour ? 2 : 0) +
    (i.tier === "Exotic" ? 1 : 0);
  for (const g of groups.values()) {
    g.items.sort((a, b) => score(b) - score(a) || b.index - a.index);
    g.best = g.items[0];
  }
  return groups;
}

function elementOfD2(item) {
  const name = gearSource.d2Damage.get(item.damageHash);
  const slug = name ? name.toLowerCase() : null;
  return ELEMENT_SLUGS.has(slug) ? slug : null;
}

function elementsOfD1(item) {
  return item.damageTypes.map((v) => gearSource.d1Damage.get(v)).filter(Boolean);
}

function buildGear(kind, syncedAt) {
  const d1 = bestByName(gearSource.d1.filter((i) => i.kind === kind), "d1");
  const d2 = bestByName(gearSource.d2.filter((i) => i.kind === kind), "d2");
  const keys = new Set([...d1.keys(), ...d2.keys()]);
  const rows = [];
  const usedSlugs = new Set();

  for (const key of [...keys].sort()) {
    const a = d1.get(key)?.best ?? null; // Destiny 1 version
    const b = d2.get(key)?.best ?? null; // Destiny 2 version
    const name = (d2.get(key) ?? d1.get(key)).base;
    const games = [a && "d1", b && "d2"].filter(Boolean);
    const details = {};

    // Lore: Destiny 2's own entry, else a Destiny 1 Grimoire card of that name.
    let lore = null;
    const d2Lore = b?.loreHash ? gearSource.d2Lore.get(b.loreHash) : null;
    if (d2Lore) {
      lore = d2Lore.text;
      details.lore_from = "Destiny 2 lore";
      if (d2Lore.name && d2Lore.name.toLowerCase() !== key) details.lore_title = d2Lore.name;
    } else if (gearSource.d1Grimoire.has(key)) {
      lore = gearSource.d1Grimoire.get(key);
      details.lore_from = "Destiny 1 Grimoire";
    }

    const variants = [...new Set([...(d1.get(key)?.variants ?? []), ...(d2.get(key)?.variants ?? [])])].sort();
    if (variants.length) details.variants = variants;

    const row = {
      name,
      games,
      summary: b?.flavour || a?.flavour || null,
      details,
      source_urls: b ? [`https://www.light.gg/db/items/${b.hash}/`] : [],
      bungie: Object.fromEntries([a && ["d1", { def: ITEM_DEF, hash: a.hash }], b && ["d2", { def: ITEM_DEF, hash: b.hash }]].filter(Boolean)),
      tier: (b ?? a).tier,
      lore,
      updated_at: syncedAt,
    };
    row.sort_order = row.tier === "Exotic" ? 0 : 10;

    if (kind === "weapon") {
      row.weapon_type = b?.type || a?.type || null;
      let element = b ? elementOfD2(b) : null;
      if (!element && a) {
        const names = elementsOfD1(a);
        if (names.length === 1 && ELEMENT_SLUGS.has(names[0].toLowerCase())) element = names[0].toLowerCase();
        else if (names.length > 1) details.elements = names;
      }
      row.element_slug = element;
    } else {
      row.armor_type = b?.type || a?.type || null;
      row.class_slug = CLASS_SLUGS[(b ?? a).classType] ?? null;
    }

    let slug = slugify(name) || `item-${(b ?? a).hash}`;
    for (let n = 2; usedSlugs.has(slug); n++) slug = `${slugify(name) || "item"}-${n}`;
    usedSlugs.add(slug);
    rows.push({ slug, ...row });
  }
  return rows;
}

async function upsertGear(table, rows) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const res = await fetch(`${env.supabaseUrl}/rest/v1/${table}?on_conflict=slug`, {
      method: "POST",
      headers: dbHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify(rows.slice(i, i + BATCH)),
    });
    if (res.status === 404 || (res.status === 400 && /PGRST20[45]|does not exist/.test(await res.clone().text()))) {
      throw new Error(`${table} does not exist yet. Run migrations/003_destinycorridors_gear.sql first.`);
    }
    if (!res.ok) throw new Error(`upsert ${table}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    await sleep(150);
  }
}

async function syncGear(summary) {
  if (!gearSource.d1 || !gearSource.d2) {
    console.log("Weapons and armour: needs both games in one run (--game both), skipped.");
    summary.notes.push("weapons and armour: skipped, run with --game both to rebuild them");
    return;
  }
  console.log("Weapons and armour: merging Destiny 1 and Destiny 2");
  const syncedAt = new Date().toISOString();
  for (const [kind, table] of [["weapon", "destinycorridors_weapons"], ["armor", "destinycorridors_armor"]]) {
    const rows = buildGear(kind, syncedAt);
    const withLore = rows.filter((r) => r.lore).length;
    const both = rows.filter((r) => r.games.length === 2).length;
    const size = Buffer.byteLength(JSON.stringify(rows));
    summary.counts[table] = rows.length;
    console.log(`  ${table}: ${rows.length} rows, ${withLore} with lore, ${both} in both games, ${(size / 1048576).toFixed(1)} MB${dryRun ? " (dry run, not written)" : ""}`);
    if (dryRun) {
      for (const r of rows.filter((x) => x.tier === "Exotic" && x.games.length === 2).slice(0, 2)) {
        console.log(`    e.g. ${r.name}: ${r.weapon_type ?? r.armor_type}, ${r.element_slug ?? r.class_slug ?? "any"}, lore ${r.lore ? r.lore.length + " chars from " + r.details.lore_from : "none"}`);
      }
    } else {
      await upsertGear(table, rows);
    }
  }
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
    const rows = await dbGetAll(`destinycorridors_${table}?select=slug,name,games,bungie&order=id.asc`);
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

await syncGear(summary);

console.log("\nSummary");
for (const [label, n] of Object.entries(summary.counts)) console.log(`  ${label}: ${n} rows`);
for (const [label, r] of Object.entries(summary.refs)) {
  console.log(`  refs ${label}: ${r.linked} linked, ${r.ambiguous} ambiguous, ${r.noMatch} no match (of ${r.rows})`);
}
for (const note of summary.notes) console.log(`  note: ${note}`);
console.log(dryRun ? "Dry run finished. Nothing was written." : "Done.");

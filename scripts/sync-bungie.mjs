#!/usr/bin/env node
// Pulls selected definitions out of Bungie's manifest into the
// destinycorridors_manifest table, then links curated info base rows to
// them by exact name. It also builds the weapons and armour tables by
// merging the Destiny 1 and Destiny 2 versions of each item, with the exotic
// perks and exotic catalysts of every exotic (scripts/exotic-perks.mjs).
//
//   node scripts/sync-bungie.mjs [--game both|d2|d1] [--dry-run]
//        [--exotics-file <path>]
//
// --exotics-file also writes the exotic perks and catalysts to a JSON file,
// { weapons: { <slug>: { perks, catalysts } }, armor: { ... } }: the data that
// migrations/019_destinycorridors_exotic_perks.sql was made from.
//
// Environment (never commit real values):
//   BUNGIE_API_KEY        from https://www.bungie.net/en/Application
//   SUPABASE_URL          e.g. https://abcd1234.supabase.co
//   SUPABASE_SERVICE_KEY  the service role key (server side only)
//
// Needs Node 20 or newer, and 22.5 or newer for Destiny 1 (node:sqlite).
// No dependencies.
//
// Bungie keeps many entries under several hashes (same name, text and
// picture). Only one of each is stored, by the rule in
// scripts/manifest-dedupe.mjs (the same as migration 014): the copies are
// left out of the upsert, deleted if an earlier run stored them, and the
// hashes that named them are moved to the copy that stays (not a vendor
// screen's parents). A row the info base refers to is never deleted.

import {
  CURATED_TABLES,
  dedupeManifestRows,
  duplicateDeletePathsOf,
  keeperHashOf,
  referencedKeysOf,
  remapManifestReferences,
} from "./manifest-dedupe.mjs";
import {
  PERK_DEFINITIONS,
  countOrdinaryPlugNames,
  destiny1ExoticStepNames,
  destiny1PerksOf,
  destiny2ExoticDetails,
  finishedCatalystsOf,
} from "./exotic-perks.mjs";

const BUNGIE_BASE_URL = "https://www.bungie.net";
const BATCH_SIZE = 500;

// ---------------------------------------------------------------------------
// Arguments and environment
// ---------------------------------------------------------------------------

const commandLineArguments = process.argv.slice(2);
const isDryRun = commandLineArguments.includes("--dry-run");

// Which game(s) to read: "--game d1", "--game d2", or both by default.
let gameFlag = "both";
if (commandLineArguments.includes("--game")) {
  gameFlag = commandLineArguments[commandLineArguments.indexOf("--game") + 1];
}
if (!["d1", "d2", "both"].includes(gameFlag)) {
  console.error('--game must be "d1", "d2" or "both".');
  process.exit(1);
}
let games = [gameFlag];
if (gameFlag === "both") {
  games = ["d2", "d1"];
}

// Where to also write the exotic perks and catalysts, or "" for nowhere.
let exoticsFile = "";
if (commandLineArguments.includes("--exotics-file")) {
  exoticsFile = commandLineArguments[commandLineArguments.indexOf("--exotics-file") + 1];
  if (!exoticsFile) {
    console.error("--exotics-file needs a path.");
    process.exit(1);
  }
}

// The text added to progress lines when nothing is being written.
let dryRunNote = "";
if (isDryRun) {
  dryRunNote = " (dry run, not written)";
}

let supabaseUrlSetting = process.env.SUPABASE_URL;
if (supabaseUrlSetting === null || supabaseUrlSetting === undefined) {
  supabaseUrlSetting = "";
}

const environmentSettings = {
  apiKey: process.env.BUNGIE_API_KEY,
  supabaseUrl: supabaseUrlSetting.replace(/\/+$/, ""),
  serviceKey: process.env.SUPABASE_SERVICE_KEY,
};
if (!environmentSettings.apiKey) {
  console.error("Set BUNGIE_API_KEY first. See scripts/README.md.");
  process.exit(1);
}

// Whether there is a database to read from and write to.
let hasDatabase = false;
if (environmentSettings.supabaseUrl && environmentSettings.serviceKey) {
  hasDatabase = true;
}
if (!hasDatabase && !isDryRun) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_KEY first, or use --dry-run.");
  process.exit(1);
}

// Waits for the given number of milliseconds.
function sleep(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// Follows a chain of property names through nested objects and returns the
// value found, or undefined as soon as any step along the way is missing
// (null or undefined). For example valueAtPath(reply, ["Response", "version"]).
function valueAtPath(startValue, propertyNames) {
  let currentValue = startValue;
  for (const propertyName of propertyNames) {
    if (currentValue === null || currentValue === undefined) {
      return undefined;
    }
    currentValue = currentValue[propertyName];
  }
  return currentValue;
}

// A definition's displayProperties object, or an empty object when it has
// none, so the caller can read fields from it without checking first.
function displayPropertiesOf(definitionData) {
  const displayProperties = definitionData.displayProperties;
  if (displayProperties === null || displayProperties === undefined) {
    return {};
  }
  return displayProperties;
}

// ---------------------------------------------------------------------------
// HTTP with polite retries
// ---------------------------------------------------------------------------

// Retries 429 and 5xx with growing waits, honouring Retry-After. Gives up
// after five attempts and throws an error that starts with `label`.
async function fetchPolite(url, options = {}, label = url) {
  for (let attempt = 1; ; attempt += 1) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      if (attempt >= 5) {
        throw new Error(`${label}: ${error.message}`);
      }
      await sleep(1000 * attempt);
      continue;
    }
    if (response.ok) {
      return response;
    }
    const isRetryable = response.status === 429 || response.status >= 500;
    if (!isRetryable || attempt >= 5) {
      const bodyText = await response.text().catch(() => {
        return "";
      });
      throw new Error(`${label}: HTTP ${response.status} ${bodyText.slice(0, 200)}`);
    }
    let waitMilliseconds = Number(response.headers.get("retry-after")) * 1000;
    if (!waitMilliseconds) {
      waitMilliseconds = 1500 * attempt;
    }
    const waitSeconds = Math.round(waitMilliseconds / 1000);
    console.log(`  ${label}: HTTP ${response.status}, waiting ${waitSeconds}s`);
    await sleep(waitMilliseconds);
  }
}

// Asks the Bungie API for one path and returns the parsed JSON reply.
async function bungieJson(path) {
  const response = await fetchPolite(`${BUNGIE_BASE_URL}${path}`, { headers: { "X-API-Key": environmentSettings.apiKey } }, path);
  const body = await response.json();
  // Bungie answers 200 even for a bad key; ErrorCode 1 means success.
  if (body !== null && body !== undefined && body.ErrorCode && body.ErrorCode !== 1) {
    let bungieMessage = body.Message;
    if (bungieMessage === null || bungieMessage === undefined) {
      bungieMessage = "";
    }
    throw new Error(`Bungie refused ${path}: ${body.ErrorStatus}. ${bungieMessage}`.trim());
  }
  return body;
}

// The headers every Supabase request needs, plus any extra ones.
function databaseHeaders(extraHeaders) {
  return {
    apikey: environmentSettings.serviceKey,
    Authorization: `Bearer ${environmentSettings.serviceKey}`,
    "Content-Type": "application/json",
    ...extraHeaders,
  };
}

// Reads one Supabase REST path and returns the parsed JSON rows.
async function databaseGet(path) {
  const response = await fetchPolite(
    `${environmentSettings.supabaseUrl}/rest/v1/${path}`,
    { headers: databaseHeaders() },
    `GET ${path.split("?")[0]}`,
  );
  return response.json();
}

// Every matching row, a page at a time: Supabase stops a read at 1,000 rows.
// `path` needs an order with no ties (end it on id or a key).
async function databaseGetAll(path) {
  const rows = [];
  let joiner = "?";
  if (path.includes("?")) {
    joiner = "&";
  }
  for (let offset = 0; ; offset += 1000) {
    const page = await databaseGet(`${path}${joiner}limit=1000&offset=${offset}`);
    rows.push(...page);
    if (page.length < 1000) {
      return rows;
    }
  }
}

// ---------------------------------------------------------------------------
// What to take from Destiny 2
// ---------------------------------------------------------------------------

const DESTINY_2_DEFINITIONS = [
  "DestinyDestinationDefinition",
  "DestinyPlaceDefinition",
  "DestinyActivityTypeDefinition", // only used to name activity types; not stored
  "DestinyActivityDefinition",
  "DestinyClassDefinition",
  "DestinyDamageTypeDefinition",
  "DestinyRaceDefinition",
  "DestinyFactionDefinition",
  ...PERK_DEFINITIONS, // only used for exotic perks and catalysts, so before the items; not stored
  "DestinyInventoryItemDefinition", // before vendors: they list items by hash
  "DestinyVendorDefinition",
  "DestinyLoreDefinition",
  "DestinyCollectibleDefinition", // only used for where gear comes from; not stored
];

// An image path on www.bungie.net, or undefined when the value is not a
// usable path (or is Bungie's "missing icon" placeholder).
function imagePath(path) {
  if (typeof path !== "string") {
    return undefined;
  }
  if (!/^\/[\w\-./%]+$/.test(path)) {
    return undefined;
  }
  if (path === "/img/misc/missing_icon.png") {
    return undefined;
  }
  return path;
}

// Every item gets one of these groups, for the info base's Items filter.
// The item type's own words decide first, then the game's itemType number.
const ITEM_CATEGORIES = [
  "Weapon", "Armour", "Ornament", "Shader", "Emote", "Ship", "Vehicle", "Ghost", "Emblem", "Transmat",
  "Finisher", "Mod", "Perk", "Engram", "Package", "Quest", "Bounty", "Consumable", "Material", "Other",
];
const CATEGORY_WORDS = [
  ["Ornament", /ornament/i],
  ["Shader", /shader/i],
  ["Emote", /emote/i],
  ["Transmat", /transmat/i],
  ["Ghost", /ghost (shell|projection|module)/i],
  ["Finisher", /finisher/i],
  ["Ship", /^ship|ship schematic/i],
  ["Vehicle", /vehicle|sparrow|horn$/i],
  ["Emblem", /emblem/i],
  ["Engram", /engram/i],
  ["Bounty", /bounty/i],
  ["Quest", /quest/i],
  ["Package", /package|mystery bag|gift|bundle/i],
  ["Mod", /\bmods?\b/i],
  ["Perk", /trait|intrinsic|perk|frame|catalyst/i],
  ["Material", /material|currency/i],
  ["Consumable", /consumable/i],
];
// itemType numbers differ between the games (D1's 4 is a bounty).
// The keys "d1" and "d2" are the game codes stored in the database.
const CATEGORY_TYPES = {
  d2: { 1: "Material", 2: "Armour", 3: "Weapon", 8: "Engram", 9: "Consumable", 10: "Material", 12: "Quest", 13: "Quest", 14: "Emblem", 15: "Quest", 19: "Mod", 21: "Ship", 22: "Vehicle", 23: "Emote", 24: "Ghost", 25: "Package", 26: "Bounty", 29: "Finisher" },
  d1: { 1: "Material", 2: "Armour", 3: "Weapon", 4: "Bounty", 5: "Bounty", 6: "Bounty", 8: "Engram", 9: "Consumable", 10: "Material", 12: "Quest", 13: "Quest", 14: "Emblem", 15: "Quest" },
};

// Picks the info base category for an item. The words of the item's type
// name decide first (except for plain weapons and armour, which skip that
// step unless the name says "ornament"), then the game's itemType number.
function itemCategory(game, itemType, typeName) {
  let typeWords = typeName;
  if (typeName === null || typeName === undefined) {
    typeWords = "";
  }
  typeWords = String(typeWords);

  const isPlainGear = itemType === 3 || itemType === 2;
  if (!isPlainGear || /ornament/i.test(typeWords)) {
    for (const [category, wordPattern] of CATEGORY_WORDS) {
      if (wordPattern.test(typeWords)) {
        return category;
      }
    }
  }

  const categoryFromType = CATEGORY_TYPES[game][itemType];
  if (categoryFromType === null || categoryFromType === undefined) {
    return "Other";
  }
  return categoryFromType;
}

// Bungie keeps vendors, the packs a vendor sells (bundles) and the pages
// inside a vendor's menu (screens) all as vendors. Vendors list what they
// offer by item hash; an item whose preview opens another vendor ties that
// vendor to this one as its parent.
const CONTENTS_MAX = 300;

// Turns a list of item hashes into the short "contents" list stored on a
// vendor row: { hash, name, type } for each distinct, named item, at most
// CONTENTS_MAX of them. `shouldSkip` is an optional function that returns
// true for items to leave out.
function contentsOf(hashes, itemInfo, shouldSkip) {
  const contents = [];
  const seenHashes = new Set();
  for (const hash of hashes) {
    const info = itemInfo.get(hash);
    if (!info) {
      continue;
    }
    if (seenHashes.has(hash)) {
      continue;
    }
    if (shouldSkip !== null && shouldSkip !== undefined && shouldSkip(info)) {
      continue;
    }
    seenHashes.add(hash);
    let itemType = info.type;
    if (!itemType) {
      itemType = undefined;
    }
    contents.push({ hash, name: info.name, type: itemType });
    if (contents.length >= CONTENTS_MAX) {
      break;
    }
  }
  return contents;
}

// Works out, for every Destiny 2 vendor definition, what kind of vendor it
// is ("vendor", "bundle" or "screen"), which vendors are its parents, and
// what it contains. Returns a Map from vendor hash to that information.
function vendorMetadataDestiny2(allVendors, itemInfo) {
  // The kind a vendor has judging only by its own fields.
  function baseKind(vendorDefinition) {
    const displayProperties = displayPropertiesOf(vendorDefinition);
    if (displayProperties.subtitle) {
      return "vendor";
    }
    if (!vendorDefinition.vendorIdentifier && !displayProperties.largeIcon) {
      return "bundle";
    }
    return "screen";
  }

  // Map from a child vendor hash to the set of vendor hashes that open it.
  const parents = new Map();
  for (const parentVendor of Object.values(allVendors)) {
    let itemList = parentVendor.itemList;
    if (itemList === null || itemList === undefined) {
      itemList = [];
    }
    for (const entry of itemList) {
      const itemInformation = itemInfo.get(entry.itemHash);
      let childHash = undefined;
      if (itemInformation !== null && itemInformation !== undefined) {
        childHash = itemInformation.opens;
      }
      if (!childHash || childHash === parentVendor.hash || !allVendors[childHash]) {
        continue;
      }
      if (!parents.has(childHash)) {
        parents.set(childHash, new Set());
      }
      parents.get(childHash).add(parentVendor.hash);
    }
  }

  // A screen with no vendor above it, however far up, is shown as a vendor.
  function isUnderVendor(startHash) {
    const seenHashes = new Set([startHash]);
    let startParents = parents.get(startHash);
    if (startParents === null || startParents === undefined) {
      startParents = [];
    }
    const queue = [...startParents];
    while (queue.length) {
      const currentHash = queue.shift();
      if (seenHashes.has(currentHash)) {
        continue;
      }
      seenHashes.add(currentHash);
      if (allVendors[currentHash] && baseKind(allVendors[currentHash]) === "vendor") {
        return true;
      }
      let currentParents = parents.get(currentHash);
      if (currentParents === null || currentParents === undefined) {
        currentParents = [];
      }
      queue.push(...currentParents);
    }
    return false;
  }

  const metadata = new Map();
  for (const vendorDefinition of Object.values(allVendors)) {
    if (!displayPropertiesOf(vendorDefinition).name || vendorDefinition.redacted) {
      continue;
    }
    let kind = baseKind(vendorDefinition);
    if (kind === "screen" && !isUnderVendor(vendorDefinition.hash)) {
      kind = "vendor";
    }

    let vendorItemList = vendorDefinition.itemList;
    if (vendorItemList === null || vendorItemList === undefined) {
      vendorItemList = [];
    }
    // Items that only open one of this vendor's screens are shown as the screen.
    const contents = contentsOf(
      vendorItemList.map((entry) => {
        return entry.itemHash;
      }),
      itemInfo,
      (info) => {
        return Boolean(info.opens && allVendors[info.opens] && baseKind(allVendors[info.opens]) === "screen");
      },
    );

    let parentHashes = parents.get(vendorDefinition.hash);
    if (parentHashes === null || parentHashes === undefined) {
      parentHashes = [];
    }
    metadata.set(vendorDefinition.hash, { vendorKind: kind, parents: [...parentHashes], contents });
  }
  return metadata;
}

// The name, description and icon of a Destiny 2 definition, trimmed, with
// empty strings when a field is missing.
function display(definitionData) {
  const displayProperties = displayPropertiesOf(definitionData);

  let name = "";
  if (typeof displayProperties.name === "string") {
    name = displayProperties.name.trim();
  }
  let description = "";
  if (typeof displayProperties.description === "string") {
    description = displayProperties.description.trim();
  }
  let icon = "";
  if (displayProperties.hasIcon !== false) {
    icon = displayProperties.icon;
    if (icon === null || icon === undefined) {
      icon = "";
    }
  }
  return { name, description, icon };
}

// Small copy of displayProperties, without the icon sequences and the like.
function trimDisplay(definitionData) {
  const displayProperties = displayPropertiesOf(definitionData);
  return {
    name: displayProperties.name,
    description: displayProperties.description,
    icon: displayProperties.icon,
    hasIcon: displayProperties.hasIcon,
  };
}

// Copies only the listed keys of a definition (those that are present).
function pick(definitionData, keys) {
  const picked = {};
  for (const key of keys) {
    if (definitionData[key] !== undefined) {
      picked[key] = definitionData[key];
    }
  }
  return picked;
}

// Turns one raw definition into the data stored on its row. Returns an
// object for each kind of definition (null or undefined means "skip it").
const SHAPES = {
  DestinyDestinationDefinition: (definitionData) => {
    return {
      ...pick(definitionData, ["hash", "index", "placeHash", "defaultFreeroamActivityHash"]),
      displayProperties: trimDisplay(definitionData),
    };
  },
  DestinyPlaceDefinition: (definitionData) => {
    return { ...pick(definitionData, ["hash", "index"]), displayProperties: trimDisplay(definitionData) };
  },
  DestinyClassDefinition: (definitionData) => {
    return { ...pick(definitionData, ["hash", "index", "classType"]), displayProperties: trimDisplay(definitionData) };
  },
  DestinyDamageTypeDefinition: (definitionData) => {
    return { ...pick(definitionData, ["hash", "index", "enumValue"]), displayProperties: trimDisplay(definitionData) };
  },
  DestinyRaceDefinition: (definitionData) => {
    return { ...pick(definitionData, ["hash", "index", "raceType"]), displayProperties: trimDisplay(definitionData) };
  },
  DestinyFactionDefinition: (definitionData) => {
    return { ...pick(definitionData, ["hash", "index", "progressionHash"]), displayProperties: trimDisplay(definitionData) };
  },
  DestinyVendorDefinition: (definitionData, { vendorMetadata }) => {
    const vendorDisplayProperties = displayPropertiesOf(definitionData);
    // The kind, parents and contents worked out by vendorMetadataDestiny2.
    let vendorExtras = undefined;
    if (vendorMetadata !== null && vendorMetadata !== undefined) {
      vendorExtras = vendorMetadata.get(definitionData.hash);
    }
    return {
      ...pick(definitionData, ["hash", "index", "factionHash", "enabled", "vendorIdentifier"]),
      displayProperties: { ...trimDisplay(definitionData), subtitle: vendorDisplayProperties.subtitle },
      image: imagePath(vendorDisplayProperties.largeIcon),
      ...vendorExtras,
    };
  },
  DestinyLoreDefinition: (definitionData) => {
    return {
      ...pick(definitionData, ["hash", "index"]),
      displayProperties: trimDisplay(definitionData),
      subtitle: definitionData.subtitle,
    };
  },
};

// Guesses whether an activity is a raid, dungeon or strike from the words
// in its type name and its own name. Returns null when none of them fit.
function guessKind(typeName, name) {
  let typeWords = typeName;
  if (typeName === null || typeName === undefined) {
    typeWords = "";
  }
  let nameWords = name;
  if (name === null || name === undefined) {
    nameWords = "";
  }
  const text = `${typeWords} ${nameWords}`.toLowerCase();
  if (/\braid\b/.test(text)) {
    return "raid";
  }
  if (/\bdungeon\b/.test(text)) {
    return "dungeon";
  }
  if (/\bstrike\b/.test(text)) {
    return "strike";
  }
  return null;
}

// Builds the stored data for a Destiny 2 activity, naming its activity type
// from the `typeNames` map (hash -> name).
function shapeActivity(definitionData, typeNames) {
  let typeName = typeNames.get(definitionData.activityTypeHash);
  if (typeName === null || typeName === undefined) {
    typeName = null;
  }
  return {
    ...pick(definitionData, ["hash", "index", "activityTypeHash", "destinationHash", "placeHash", "activityLightLevel", "isPvP"]),
    displayProperties: trimDisplay(definitionData),
    activityTypeName: typeName,
    kindGuess: guessKind(typeName, displayPropertiesOf(definitionData).name),
    image: imagePath(definitionData.pgcrImage),
  };
}

// Every named item, not only weapons and armour. Returns null for items
// Bungie has blacklisted, so they are skipped.
function shapeItem(definitionData) {
  if (definitionData.blacklisted) {
    return null;
  }

  let tierTypeName = undefined;
  if (definitionData.inventory !== null && definitionData.inventory !== undefined) {
    tierTypeName = definitionData.inventory.tierTypeName;
  }

  let previewVendorHash = undefined;
  if (definitionData.preview !== null && definitionData.preview !== undefined) {
    previewVendorHash = definitionData.preview.previewVendorHash;
  }
  if (!previewVendorHash) {
    previewVendorHash = undefined;
  }

  return {
    ...pick(definitionData, ["hash", "itemType", "itemSubType", "classType", "defaultDamageTypeHash", "loreHash"]),
    tierTypeName,
    itemTypeDisplayName: definitionData.itemTypeDisplayName,
    category: itemCategory("d2", definitionData.itemType, definitionData.itemTypeDisplayName),
    screenshot: imagePath(definitionData.screenshot),
    previewVendorHash,
  };
}

// ---------------------------------------------------------------------------
// Upserting
// ---------------------------------------------------------------------------

// Writes manifest rows to the database in batches, inserting new rows and
// replacing existing ones (matched on game, definition and hash).
async function upsertRows(rows) {
  for (let startIndex = 0; startIndex < rows.length; startIndex += BATCH_SIZE) {
    const batch = rows.slice(startIndex, startIndex + BATCH_SIZE);
    await fetchPolite(
      `${environmentSettings.supabaseUrl}/rest/v1/destinycorridors_manifest?on_conflict=game,definition,hash`,
      {
        method: "POST",
        headers: databaseHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(batch),
      },
      "upsert",
    );
    await sleep(150);
  }
}

// ---------------------------------------------------------------------------
// Duplicates (see scripts/manifest-dedupe.mjs)
// ---------------------------------------------------------------------------

// The manifest rows the info base refers to (from every curated table's
// `bungie` column), read once at the start of the run. Empty when there is
// no database (a dry run without one), so every copy then counts as
// unreferenced.
let referencedKeys = new Set();

// For every duplicate left out this run, "game:definition:hash" -> the hash
// of the copy that stays, so the weapons and armour tables refer to that one.
const manifestKeepers = new Map();

// How many hashes to delete in one request (keeps the address short).
const DELETE_BATCH_SIZE = 200;

// Reads every curated table's `bungie` column and returns the Set of
// manifest rows they refer to. Stops the run with an error if a table cannot
// be read, so duplicates are never deleted without knowing what is in use.
async function loadReferencedKeys() {
  const curatedRows = [];
  for (const table of CURATED_TABLES) {
    const rows = await databaseGetAll(`destinycorridors_${table}?select=bungie&order=slug.asc`);
    for (const row of rows) {
      curatedRows.push(row);
    }
  }
  return referencedKeysOf(curatedRows);
}

// Deletes the duplicates of one game and definition that an earlier run (or
// a run before migration 014) stored. `freshReferencedKeys` is read again
// just before, and a row in it is kept. Rows that are not in the table are
// simply not found.
async function deleteDuplicateRows(game, definition, droppedRows, freshReferencedKeys) {
  for (const path of duplicateDeletePathsOf(game, definition, droppedRows, freshReferencedKeys, DELETE_BATCH_SIZE)) {
    await fetchPolite(
      `${environmentSettings.supabaseUrl}/rest/v1/${path}`,
      { method: "DELETE", headers: databaseHeaders({ Prefer: "return=minimal" }) },
      `delete duplicates ${definition}`,
    );
    await sleep(150);
  }
}

// Writes one game's rows: leaves out the duplicates, moves the hashes that
// named them, upserts what stays one definition at a time, and deletes
// stored copies of the duplicates. `definitions` is the order to write and
// report them in. Returns definition -> Map(lowercase name -> [hash, ...])
// of the rows that stay, for the name matching.
async function storeGameRows(game, gameRows, definitions, summary) {
  const { keptRows, droppedRows, keeperHashes } = dedupeManifestRows(gameRows, referencedKeys);
  for (const [key, keeperHash] of keeperHashes) {
    manifestKeepers.set(key, keeperHash);
  }
  const remapped = remapManifestReferences(keptRows, keeperHashes);
  summary.counts[`${game} duplicates left out`] = droppedRows.length;
  console.log(`  ${droppedRows.length} duplicates left out, ${remapped.changedRowCount} rows point at the copy that stays instead`);

  let freshReferencedKeys = referencedKeys;
  if (!isDryRun && droppedRows.length > 0) {
    freshReferencedKeys = await loadReferencedKeys();
  }

  const names = {};
  for (const definition of definitions) {
    const rows = remapped.rows.filter((row) => {
      return row.definition === definition;
    });
    const droppedOfDefinition = droppedRows.filter((row) => {
      return row.definition === definition;
    });

    const hashesByName = new Map();
    for (const row of rows) {
      let referenceImage = undefined;
      if (row.data !== null && row.data !== undefined) {
        referenceImage = row.data.image;
        if (referenceImage === null || referenceImage === undefined) {
          referenceImage = row.data.screenshot;
        }
      }
      referenceImages.set(`${game}:${definition}:${row.hash}`, { icon: imagePath(row.icon), image: referenceImage });

      const lowercaseName = row.name.toLowerCase();
      if (!hashesByName.has(lowercaseName)) {
        hashesByName.set(lowercaseName, []);
      }
      hashesByName.get(lowercaseName).push(row.hash);
    }
    names[definition] = hashesByName;

    summary.counts[`${game} ${definition}`] = rows.length;
    let duplicateNote = "";
    if (droppedOfDefinition.length > 0) {
      duplicateNote = `, ${droppedOfDefinition.length} duplicates left out`;
    }
    console.log(`  ${definition}: ${rows.length} rows${duplicateNote}${dryRunNote}`);
    if (!isDryRun) {
      await upsertRows(rows);
      await deleteDuplicateRows(game, definition, droppedOfDefinition, freshReferencedKeys);
    }
  }
  return names;
}

// After everything is written: migration 014's function deletes any copy
// still in the table by the same rule (one an earlier run stored that Bungie
// has since dropped, so this run never saw it; its older synced_at makes it
// lose to the copy this run wrote) and moves the hashes that named it.
// Without 014, or if the call fails, it notes that and goes on.
async function removeLeftoverDuplicates(summary) {
  console.log("Duplicates: checking the whole table (migration 014)");
  const response = await fetch(`${environmentSettings.supabaseUrl}/rest/v1/rpc/destinycorridors_manifest_dedupe`, {
    method: "POST",
    headers: databaseHeaders(),
    body: "{}",
  });
  if (response.status === 404 || (!response.ok && /PGRST202/.test(await response.clone().text()))) {
    console.log("  Migration 014 has not been run, so only this run's duplicates were removed.");
    summary.notes.push("duplicates: run migrations/014_destinycorridors_manifest_dedupe.sql to check the whole table");
    return;
  }
  // Everything this run wrote is already free of copies, so a failure here
  // (a statement timeout, say) is reported rather than stopping the run.
  if (!response.ok) {
    const errorText = (await response.text()).slice(0, 200);
    console.log(`  Failed: ${response.status} ${errorText}`);
    summary.notes.push("duplicates: the whole-table check failed; run select destinycorridors_manifest_dedupe(); in the SQL editor");
    return;
  }
  const result = await response.json();
  console.log(`  ${result.deleted} more deleted, ${result.references_moved} references moved`);
}

// ---------------------------------------------------------------------------
// One game's manifest
// ---------------------------------------------------------------------------

// Reads Destiny 2's manifest, stores each wanted definition as rows, and
// returns definition -> Map(lowercase name -> [hash, ...]), used for the
// name matching. Returns null when the manifest cannot be read.
async function syncDestiny2(summary) {
  console.log("Destiny 2: reading the manifest index");
  const manifestIndex = await bungieJson("/Platform/Destiny2/Manifest/");
  const contentPaths = valueAtPath(manifestIndex, ["Response", "jsonWorldComponentContentPaths", "en"]);
  if (!contentPaths) {
    console.log("  No manifest paths in the reply. Skipping Destiny 2.");
    summary.notes.push("D2: manifest index had no jsonWorldComponentContentPaths.en");
    return null;
  }
  console.log(`  Manifest version ${manifestIndex.Response.version}`);

  const gameRows = [];
  const storedDefinitions = [];
  const typeNames = new Map();
  const itemInfo = new Map(); // hash -> { name, type, opens }
  let vendorMetadata = null;
  const syncedAt = new Date().toISOString();

  for (const definition of DESTINY_2_DEFINITIONS) {
    const contentPath = contentPaths[definition];
    if (!contentPath) {
      console.log(`  ${definition}: not in this manifest, skipped`);
      summary.notes.push(`D2: ${definition} missing from manifest`);
      continue;
    }
    console.log(`  ${definition}: downloading`);
    const response = await fetchPolite(`${BUNGIE_BASE_URL}${contentPath}`, {}, definition);
    const allDefinitions = await response.json();

    // Only used for the exotic perks and catalysts, so they are not stored.
    if (PERK_DEFINITIONS.includes(definition)) {
      gearSource.destiny2PerkDefinitions[definition] = allDefinitions;
      continue;
    }

    // Kept for the weapons and armour tables, built once both games are read.
    if (definition === "DestinyDamageTypeDefinition") {
      for (const [hash, definitionData] of Object.entries(allDefinitions)) {
        gearSource.destiny2DamageNames.set(Number(hash), display(definitionData).name);
      }
    } else if (definition === "DestinyInventoryItemDefinition") {
      collectGearDestiny2(allDefinitions);
      for (const [hash, definitionData] of Object.entries(allDefinitions)) {
        const { name } = display(definitionData);
        if (name && !definitionData.redacted && !definitionData.blacklisted) {
          let opensVendorHash = null;
          if (definitionData.preview !== null && definitionData.preview !== undefined) {
            opensVendorHash = definitionData.preview.previewVendorHash;
          }
          if (!opensVendorHash) {
            opensVendorHash = null;
          }
          itemInfo.set(Number(hash), { name, type: trimmedText(definitionData.itemTypeDisplayName), opens: opensVendorHash });
        }
      }
    } else if (definition === "DestinyVendorDefinition") {
      vendorMetadata = vendorMetadataDestiny2(allDefinitions, itemInfo);
    } else if (definition === "DestinyLoreDefinition") {
      for (const [hash, definitionData] of Object.entries(allDefinitions)) {
        const { name, description } = display(definitionData);
        if (description) {
          gearSource.destiny2LoreEntries.set(Number(hash), { name, text: description });
        }
      }
    }

    // Collectibles are only used for where each weapon and armour piece
    // comes from (its "Source: ..." line), so they are not stored.
    if (definition === "DestinyCollectibleDefinition") {
      for (const [hash, definitionData] of Object.entries(allDefinitions)) {
        const sourceText = cleanDestiny2Source(definitionData.sourceString);
        if (sourceText) {
          gearSource.destiny2CollectibleSources.set(Number(hash), sourceText);
        }
      }
      continue;
    }

    // Activity types are only used to name activities, so they are not stored.
    if (definition === "DestinyActivityTypeDefinition") {
      for (const [hash, definitionData] of Object.entries(allDefinitions)) {
        typeNames.set(Number(hash), display(definitionData).name);
      }
      continue;
    }

    for (const [hashKey, definitionData] of Object.entries(allDefinitions)) {
      const hash = Number(hashKey);
      if (!Number.isFinite(hash) || definitionData.redacted) {
        continue;
      }
      const { name, description, icon } = display(definitionData);
      if (!name) {
        continue;
      }

      let data;
      if (definition === "DestinyActivityDefinition") {
        data = shapeActivity(definitionData, typeNames);
      } else if (definition === "DestinyInventoryItemDefinition") {
        data = shapeItem(definitionData);
      } else {
        const shapeFunction = SHAPES[definition];
        if (shapeFunction !== null && shapeFunction !== undefined) {
          data = shapeFunction(definitionData, { vendorMetadata });
        }
      }
      if (!data) {
        continue;
      }

      let descriptionOrNull = description;
      if (!descriptionOrNull) {
        descriptionOrNull = null;
      }
      let iconOrNull = icon;
      if (!iconOrNull) {
        iconOrNull = null;
      }
      gameRows.push({ game: "d2", definition, hash, name, description: descriptionOrNull, icon: iconOrNull, data, synced_at: syncedAt });
    }
    storedDefinitions.push(definition);
  }

  console.log("  Writing Destiny 2's rows");
  return storeGameRows("d2", gameRows, storedDefinitions, summary);
}

// ---------------------------------------------------------------------------
// Destiny 1
// ---------------------------------------------------------------------------

// Destiny 1's manifest is only published as a zipped SQLite database
// (mobileWorldContentPaths), with no JSON files. Each table has an id and a
// json column, and the definitions use their own field names
// (activityName, not displayProperties.name), so each one is read here.

const MISSING_ICON = "/img/misc/missing_icon.png";

// A Destiny 1 icon path, or "" when it is missing or Bungie's placeholder.
function cleanIconPath(path) {
  if (typeof path === "string" && path && path !== MISSING_ICON) {
    return path;
  }
  return "";
}

// A string with its surrounding spaces removed, or "" for anything that is
// not a string.
function trimmedText(value) {
  if (typeof value === "string") {
    return value.trim();
  }
  return "";
}

// Destiny 1 wrote its class item names in quotes ("Light Beyond"); this
// removes the quotes.
function destiny1Name(value) {
  return trimmedText(value).replace(/^["\u201c](.+)["\u201d]$/, "$1").trim();
}

// Grimoire text is small HTML: keep the words and the line breaks.
function plain(html) {
  return trimmedText(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (match, codePoint) => {
      return String.fromCodePoint(Number(codePoint));
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// definition -> (definitionData, helpers) => { name, description, icon, data }
// (or null to skip). Destiny 1 definitions use their own field names, so
// each kind is read separately here.
const DESTINY_1_SHAPES = {
  DestinyDestinationDefinition: (definitionData) => {
    return {
      name: definitionData.destinationName, description: definitionData.destinationDescription, icon: definitionData.icon,
      data: pick(definitionData, ["hash", "index", "placeHash", "destinationIdentifier", "locationIdentifier"]),
    };
  },
  DestinyPlaceDefinition: (definitionData) => {
    return {
      name: definitionData.placeName, description: definitionData.placeDescription, icon: definitionData.icon,
      data: pick(definitionData, ["hash", "index"]),
    };
  },
  DestinyActivityDefinition: (definitionData, { typeNames }) => {
    let activityTypeName = typeNames.get(definitionData.activityTypeHash);
    if (activityTypeName === null || activityTypeName === undefined) {
      activityTypeName = null;
    }
    return {
      name: definitionData.activityName, description: definitionData.activityDescription, icon: definitionData.icon,
      data: {
        ...pick(definitionData, ["hash", "index", "activityTypeHash", "destinationHash", "placeHash", "activityLevel", "tier"]),
        activityTypeName,
        kindGuess: guessKind(activityTypeName, definitionData.activityName),
        image: imagePath(definitionData.pgcrImage),
      },
    };
  },
  DestinyClassDefinition: (definitionData) => {
    return { name: definitionData.className, data: pick(definitionData, ["hash", "index", "classType"]) };
  },
  DestinyDamageTypeDefinition: (definitionData) => {
    return {
      name: definitionData.damageTypeName, description: definitionData.description, icon: definitionData.iconPath,
      data: pick(definitionData, ["hash", "index", "enumValue"]),
    };
  },
  DestinyRaceDefinition: (definitionData) => {
    return {
      name: definitionData.raceName, description: definitionData.raceDescription,
      data: pick(definitionData, ["hash", "index", "raceType"]),
    };
  },
  DestinyFactionDefinition: (definitionData) => {
    return {
      name: definitionData.factionName, description: definitionData.factionDescription, icon: definitionData.factionIcon,
      data: pick(definitionData, ["hash", "index", "progressionHash"]),
    };
  },
  // Real vendors and kiosks have a VENDOR_ identifier; the rest are packages
  // and treasures (bundles). Each lists what it offers in sales.
  DestinyVendorDefinition: (definitionData, { itemInfo }) => {
    let vendorSummary = definitionData.summary;
    if (vendorSummary === null || vendorSummary === undefined) {
      vendorSummary = {};
    }
    const vendorIdentifier = trimmedText(vendorSummary.vendorIdentifier);

    let vendorKind = "bundle";
    if (vendorIdentifier.startsWith("VENDOR_")) {
      vendorKind = "vendor";
    }

    let hash = definitionData.hash;
    if (hash === null || hash === undefined) {
      hash = vendorSummary.vendorHash;
    }

    let sales = definitionData.sales;
    if (sales === null || sales === undefined) {
      sales = [];
    }

    return {
      name: vendorSummary.vendorName, description: vendorSummary.vendorDescription, icon: vendorSummary.vendorIcon,
      data: {
        hash, index: definitionData.index, factionHash: vendorSummary.factionHash, vendorIdentifier: vendorSummary.vendorIdentifier,
        vendorKind,
        contents: contentsOf(sales.map((sale) => {
          return sale.itemHash;
        }), itemInfo),
      },
    };
  },
  // Every named item, not only weapons and armour.
  DestinyInventoryItemDefinition: (definitionData) => {
    let icon = definitionData.icon;
    if (definitionData.hasIcon === false) {
      icon = "";
    }
    return {
      name: destiny1Name(definitionData.itemName), description: definitionData.itemDescription, icon,
      data: {
        ...pick(definitionData, ["hash", "itemType", "itemSubType", "classType", "tierTypeName", "itemTypeName"]),
        category: itemCategory("d1", definitionData.itemType, definitionData.itemTypeName),
      },
    };
  },
  // Destiny 1's lore: the Grimoire cards, read on Bungie.net in their day.
  DestinyGrimoireCardDefinition: (definitionData) => {
    return {
      hash: definitionData.cardId,
      name: definitionData.cardName, description: plain(definitionData.cardDescription), icon: "",
      data: {
        cardId: definitionData.cardId, cardIntro: plain(definitionData.cardIntro),
        rarity: definitionData.rarity, points: definitionData.points,
      },
    };
  },
};

// A .content file is a zip holding one SQLite database. Reads that one file
// (stored or deflated) and returns its bytes.
async function unzipSingle(buffer) {
  const { inflateRawSync } = await import("node:zlib");
  const bytes = Buffer.from(buffer);

  // End of central directory: signature 0x06054b50, within the last 64 KB.
  let endOfDirectoryOffset = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset -= 1) {
    if (bytes.readUInt32LE(offset) === 0x06054b50) {
      endOfDirectoryOffset = offset;
      break;
    }
  }
  if (endOfDirectoryOffset < 0) {
    throw new Error("the D1 manifest is not a zip file");
  }
  const centralDirectoryOffset = bytes.readUInt32LE(endOfDirectoryOffset + 16);
  if (bytes.readUInt32LE(centralDirectoryOffset) !== 0x02014b50) {
    throw new Error("the D1 manifest zip has no central directory");
  }
  const compressionMethod = bytes.readUInt16LE(centralDirectoryOffset + 10);
  const compressedSize = bytes.readUInt32LE(centralDirectoryOffset + 20);
  const localHeaderOffset = bytes.readUInt32LE(centralDirectoryOffset + 42);
  if (bytes.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
    throw new Error("the D1 manifest zip is damaged");
  }
  const fileStart = localHeaderOffset + 30 + bytes.readUInt16LE(localHeaderOffset + 26) + bytes.readUInt16LE(localHeaderOffset + 28);
  const fileBytes = bytes.subarray(fileStart, fileStart + compressedSize);
  if (compressionMethod === 0) {
    return fileBytes;
  }
  if (compressionMethod === 8) {
    return inflateRawSync(fileBytes);
  }
  throw new Error(`the D1 manifest zip uses compression method ${compressionMethod}`);
}

// Reads Destiny 1's manifest (a zipped SQLite database), stores each wanted
// definition as rows, and returns definition -> Map(lowercase name -> [hash]).
// Returns null when the manifest cannot be read.
async function syncDestiny1(summary) {
  console.log("Destiny 1: reading the manifest index");
  let sqlite;
  try {
    sqlite = await import("node:sqlite");
  } catch {
    console.log("  Destiny 1 needs Node 22.5 or newer (for node:sqlite). Skipping.");
    summary.notes.push("D1: skipped, needs Node 22.5 or newer");
    return null;
  }

  const manifestIndex = await bungieJson("/d1/Platform/Destiny/Manifest/");
  const databasePath = valueAtPath(manifestIndex, ["Response", "mobileWorldContentPaths", "en"]);
  if (!databasePath) {
    console.log("  No mobileWorldContentPaths.en in the reply. Skipping Destiny 1.");
    summary.notes.push("D1: manifest index had no mobileWorldContentPaths.en");
    return null;
  }
  console.log(`  Manifest version ${manifestIndex.Response.version}`);
  console.log("  Downloading the world database");
  const zippedResponse = await fetchPolite(`${BUNGIE_BASE_URL}${databasePath}`, {}, "D1 world database");
  const zipped = await zippedResponse.arrayBuffer();

  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const temporaryDirectory = await mkdtemp(join(tmpdir(), "destinycorridors-d1-"));
  const databaseFile = join(temporaryDirectory, "world.sqlite");
  await writeFile(databaseFile, await unzipSingle(zipped));
  const worldDatabase = new sqlite.DatabaseSync(databaseFile, { readOnly: true });
  const textDecoder = new TextDecoder();

  const gameRows = [];
  const storedDefinitions = [];
  const syncedAt = new Date().toISOString();
  const typeNames = new Map();
  const tables = new Set(
    worldDatabase
      .prepare("select name from sqlite_master where type = 'table'")
      .all()
      .map((tableRow) => {
        return tableRow.name;
      }),
  );

  // Reads every definition of one table, parsed from its json column.
  function readTable(table) {
    const tableRows = worldDatabase.prepare(`select json from "${table}"`).all();
    return tableRows.map((tableRow) => {
      let jsonText = tableRow.json;
      if (typeof jsonText !== "string") {
        jsonText = textDecoder.decode(tableRow.json);
      }
      return JSON.parse(jsonText);
    });
  }

  const itemInfo = new Map(); // hash -> { name, type }, for what vendors offer
  try {
    if (tables.has("DestinyInventoryItemDefinition")) {
      for (const definitionData of readTable("DestinyInventoryItemDefinition")) {
        const name = destiny1Name(definitionData.itemName);
        if (name && !definitionData.redacted) {
          let itemHash = definitionData.hash;
          if (itemHash === null || itemHash === undefined) {
            itemHash = definitionData.itemHash;
          }
          itemInfo.set(Number(itemHash), { name, type: trimmedText(definitionData.itemTypeName) });
        }
      }
    }
    if (tables.has("DestinyActivityTypeDefinition")) {
      for (const definitionData of readTable("DestinyActivityTypeDefinition")) {
        let typeHash = definitionData.activityTypeHash;
        if (typeHash === null || typeHash === undefined) {
          typeHash = definitionData.hash;
        }
        typeNames.set(typeHash, trimmedText(definitionData.activityTypeName));
      }
    }

    for (const [definition, shape] of Object.entries(DESTINY_1_SHAPES)) {
      if (!tables.has(definition)) {
        console.log(`  ${definition}: not in this manifest, skipped`);
        summary.notes.push(`D1: ${definition} missing from manifest`);
        continue;
      }
      for (const definitionData of readTable(definition)) {
        if (definitionData.redacted) {
          continue;
        }
        const shaped = shape(definitionData, { typeNames, itemInfo });
        if (!shaped) {
          continue;
        }
        const name = trimmedText(shaped.name);
        let rawHash = shaped.hash;
        if (rawHash === null || rawHash === undefined) {
          rawHash = definitionData.hash;
        }
        const hash = Number(rawHash);
        if (!name || !Number.isFinite(hash)) {
          continue;
        }
        const description = trimmedText(shaped.description);
        const icon = cleanIconPath(shaped.icon);

        let descriptionOrNull = description;
        if (!descriptionOrNull) {
          descriptionOrNull = null;
        }
        let iconOrNull = icon;
        if (!iconOrNull) {
          iconOrNull = null;
        }
        gameRows.push({ game: "d1", definition, hash, name, description: descriptionOrNull, icon: iconOrNull, data: shaped.data, synced_at: syncedAt });
      }
      storedDefinitions.push(definition);
    }
    collectGearDestiny1(readTable, tables);
  } finally {
    worldDatabase.close();
    await rm(temporaryDirectory, { recursive: true, force: true });
  }

  console.log("  Writing Destiny 1's rows");
  return storeGameRows("d1", gameRows, storedDefinitions, summary);
}

// ---------------------------------------------------------------------------
// Weapons and armour (destinycorridors_weapons, destinycorridors_armor)
// ---------------------------------------------------------------------------

// Every exotic and legendary weapon and armour piece, one row per name, with
// the Destiny 1 and Destiny 2 versions of an item merged. Images are Bungie's
// paths, kept in each row's bungie reference (icon, and image: the screenshot).

const GEAR_TIERS = new Set(["Exotic", "Legendary"]);
const ELEMENT_SLUGS = new Set(["kinetic", "arc", "solar", "void", "stasis", "strand"]);
const CLASS_SLUGS = { 0: "titan", 1: "hunter", 2: "warlock" };

// A Destiny 2 weapon's foundry is a trait, "foundry.<id>", whose definition
// carries no display name, so the names are kept here. An id missing from
// this list shows with its underscores as spaces and each word capitalised.
const FOUNDRY_NAMES = {
  hakke: "Häkke",
  omolon: "Omolon",
  suros: "SUROS",
  veist: "Veist",
  tex_mechanica: "Tex Mechanica",
  daito: "Daito",
  field_forged: "Field-Forged",
  fotc: "FOTC",
};

// The display name of the foundry an item belongs to, from its trait ids,
// or null when it has no foundry trait.
function foundryOf(traitIds) {
  let traitList = [];
  if (Array.isArray(traitIds)) {
    traitList = traitIds;
  }
  const foundryTrait = traitList.find((traitId) => {
    return typeof traitId === "string" && traitId.startsWith("foundry.");
  });
  if (!foundryTrait) {
    return null;
  }
  const foundryKey = foundryTrait.slice("foundry.".length);
  const knownName = FOUNDRY_NAMES[foundryKey];
  if (knownName !== null && knownName !== undefined) {
    return knownName;
  }
  return foundryKey
    .split("_")
    .map((word) => {
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

const ITEM_DEFINITION_NAME = "DestinyInventoryItemDefinition";

// What was read from each game's manifest, kept until both games are read
// so the weapons and armour tables can be built from the two together.
const gearSource = {
  destiny1Items: null, // [{ ...item }] once read
  destiny2Items: null,
  destiny1DamageNames: new Map(), // enumValue -> name
  destiny2DamageNames: new Map(), // hash -> name
  destiny1GrimoireTexts: new Map(), // lowercase card name -> text
  destiny2LoreEntries: new Map(), // loreHash -> { name, text }
  destiny2CollectibleSources: new Map(), // collectibleHash -> "Vault of Glass raid"
  destiny1RewardSources: new Map(), // sourceHash -> "Vault of Glass"
  destiny2PerkDefinitions: {}, // definition name -> its definitions by hash (PERK_DEFINITIONS)
  destiny2PerkTables: null, // what destiny2ExoticDetails needs, cut to the exotics once the items are read
  destiny1Grids: new Map(), // talentGridHash -> grid
  destiny1ExoticSteps: new Set(), // the names of Destiny 1's exotic perks
};

// Where a Destiny 2 item comes from, cleaned from its collectible's
// sourceString: 'Source: "Vault of Glass" Raid' -> '"Vault of Glass" Raid'.
// Empty text for lines that are not a source, such as "Random Perks: This
// item cannot be reacquired from Collections."
function cleanDestiny2Source(sourceString) {
  let text = trimmedText(sourceString);
  if (!text || /^random perks:/i.test(text)) {
    return "";
  }
  text = text.replace(/^source:\s*/i, "").replace(/\.\s*$/, "").trim();
  return text;
}

// Every distinct source of a group of items, oldest version first (by its
// place in the manifest), each looked up with sourcesOfItem. An empty list
// when none has one.
function sourcesOfGroup(group, sourcesOfItem) {
  if (group === null || group === undefined) {
    return [];
  }
  const versionsOldestFirst = [...group.items].sort((firstItem, secondItem) => {
    return firstItem.index - secondItem.index;
  });
  const sources = [];
  for (const item of versionsOldestFirst) {
    for (const sourceText of sourcesOfItem(item)) {
      if (!sources.includes(sourceText)) {
        sources.push(sourceText);
      }
    }
  }
  return sources;
}

// The source of one Destiny 2 version, as a list of none or one.
function sourcesOfDestiny2Item(item) {
  const sourceText = gearSource.destiny2CollectibleSources.get(item.collectibleHash);
  if (sourceText) {
    return [sourceText];
  }
  return [];
}

// The sources of one Destiny 1 version: the names of its reward sources,
// leaving out "Unknown".
function sourcesOfDestiny1Item(item) {
  const sources = [];
  for (const sourceHash of item.sourceHashes) {
    const sourceName = gearSource.destiny1RewardSources.get(sourceHash);
    if (sourceName && sourceName.toLowerCase() !== "unknown") {
      sources.push(sourceName);
    }
  }
  return sources;
}

// "Fatebringer (Adept)" -> { base: "Fatebringer", variant: "Adept" }
function splitVariant(name) {
  const match = /^(.*\S)\s*\(([^()]+)\)\s*$/.exec(name);
  if (match) {
    return { base: match[1], variant: match[2].trim() };
  }
  return { base: name, variant: null };
}

// Collects the Destiny 2 exotic and legendary weapons and armour from the
// item definitions into gearSource.destiny2Items.
function collectGearDestiny2(allDefinitions) {
  gearSource.destiny2Items = [];
  for (const [hashKey, definitionData] of Object.entries(allDefinitions)) {
    if (definitionData.redacted || definitionData.equippable === false) {
      continue;
    }
    if (definitionData.itemType !== 3 && definitionData.itemType !== 2) {
      continue;
    }
    let tier = undefined;
    if (definitionData.inventory !== null && definitionData.inventory !== undefined) {
      tier = definitionData.inventory.tierTypeName;
    }
    const name = display(definitionData).name;
    if (!GEAR_TIERS.has(tier) || !name) {
      continue;
    }

    let kind = "armor";
    if (definitionData.itemType === 3) {
      kind = "weapon";
    }
    let itemIndex = definitionData.index;
    if (itemIndex === null || itemIndex === undefined) {
      itemIndex = 0;
    }
    let flavour = trimmedText(definitionData.flavorText);
    if (!flavour) {
      flavour = display(definitionData).description;
    }
    let loreHash = definitionData.loreHash;
    if (loreHash === null || loreHash === undefined) {
      loreHash = null;
    }
    let damageHash = definitionData.defaultDamageTypeHash;
    if (damageHash === null || damageHash === undefined) {
      damageHash = null;
    }
    let collectibleHash = definitionData.collectibleHash;
    if (collectibleHash === null || collectibleHash === undefined) {
      collectibleHash = null;
    }
    const itemDisplayProperties = displayPropertiesOf(definitionData);
    let icon = undefined;
    if (itemDisplayProperties.hasIcon !== false) {
      icon = imagePath(itemDisplayProperties.icon);
    }
    // Kept whole for its sockets, which hold the exotic perks and catalysts.
    let exoticDefinition = null;
    if (tier === "Exotic") {
      exoticDefinition = definitionData;
    }

    gearSource.destiny2Items.push({
      exoticDefinition,
      kind,
      hash: Number(hashKey),
      index: itemIndex,
      name,
      tier,
      type: trimmedText(definitionData.itemTypeDisplayName),
      flavour,
      loreHash,
      damageHash,
      collectibleHash,
      classType: definitionData.classType,
      foundry: foundryOf(definitionData.traitIds),
      icon,
      image: imagePath(definitionData.screenshot),
    });
  }
  preparePerkTables(allDefinitions);
}

// One of the definitions kept for the exotic perks, or an empty object when
// this manifest did not have it.
function perkDefinitionsOf(definition) {
  const definitions = gearSource.destiny2PerkDefinitions[definition];
  if (definitions === undefined) {
    return {};
  }
  return definitions;
}

// Gets ready what destiny2ExoticDetails needs. Only exotic gear and the plugs
// (perks, catalysts) are kept from the items: all of them together take a
// lot of memory.
function preparePerkTables(allDefinitions) {
  const plugSets = perkDefinitionsOf("DestinyPlugSetDefinition");
  const items = {};
  for (const [hash, definitionData] of Object.entries(allDefinitions)) {
    const isGear = definitionData.itemType === 2 || definitionData.itemType === 3;
    const isExotic = isGear && Boolean(definitionData.inventory) && definitionData.inventory.tierTypeName === "Exotic";
    if (definitionData.plug || isExotic) {
      items[hash] = definitionData;
    }
  }
  gearSource.destiny2PerkTables = {
    items,
    plugSets,
    objectives: perkDefinitionsOf("DestinyObjectiveDefinition"),
    stats: perkDefinitionsOf("DestinyStatDefinition"),
    statGroups: perkDefinitionsOf("DestinyStatGroupDefinition"),
    sandboxPerks: perkDefinitionsOf("DestinySandboxPerkDefinition"),
    ordinaryNames: countOrdinaryPlugNames(allDefinitions, plugSets),
    finishedCatalysts: finishedCatalystsOf(items),
  };
}

// Collects the Destiny 1 damage type names, Grimoire texts, and exotic and
// legendary weapons and armour. `readTable` reads every definition of one
// table of the Destiny 1 database.
function collectGearDestiny1(readTable, tables) {
  if (tables.has("DestinyDamageTypeDefinition")) {
    for (const definitionData of readTable("DestinyDamageTypeDefinition")) {
      gearSource.destiny1DamageNames.set(definitionData.enumValue, trimmedText(definitionData.damageTypeName));
    }
  }
  if (tables.has("DestinyRewardSourceDefinition")) {
    for (const definitionData of readTable("DestinyRewardSourceDefinition")) {
      const sourceName = trimmedText(definitionData.sourceName);
      if (sourceName) {
        gearSource.destiny1RewardSources.set(Number(definitionData.sourceHash), sourceName);
      }
    }
  }
  if (tables.has("DestinyGrimoireCardDefinition")) {
    for (const definitionData of readTable("DestinyGrimoireCardDefinition")) {
      const name = trimmedText(definitionData.cardName).toLowerCase();
      const text = plain(definitionData.cardDescription);
      if (name && text && !gearSource.destiny1GrimoireTexts.has(name)) {
        gearSource.destiny1GrimoireTexts.set(name, text);
      }
    }
  }
  gearSource.destiny1Items = [];
  const itemDefinitions = readTable(ITEM_DEFINITION_NAME);
  if (tables.has("DestinyTalentGridDefinition")) {
    for (const grid of readTable("DestinyTalentGridDefinition")) {
      gearSource.destiny1Grids.set(grid.gridHash, grid);
    }
    gearSource.destiny1ExoticSteps = destiny1ExoticStepNames(itemDefinitions, gearSource.destiny1Grids);
  }
  for (const definitionData of itemDefinitions) {
    if (definitionData.redacted || definitionData.equippable === false) {
      continue;
    }
    if (definitionData.itemType !== 3 && definitionData.itemType !== 2) {
      continue;
    }
    const name = destiny1Name(definitionData.itemName);
    if (!GEAR_TIERS.has(definitionData.tierTypeName) || !name) {
      continue;
    }

    let kind = "armor";
    if (definitionData.itemType === 3) {
      kind = "weapon";
    }
    let itemHash = definitionData.hash;
    if (itemHash === null || itemHash === undefined) {
      itemHash = definitionData.itemHash;
    }
    let itemIndex = definitionData.index;
    if (itemIndex === null || itemIndex === undefined) {
      itemIndex = 0;
    }
    let damageTypes = [];
    if (Array.isArray(definitionData.damageTypes)) {
      damageTypes = definitionData.damageTypes.filter((damageType) => {
        return damageType > 0;
      });
    }
    let icon = undefined;
    if (definitionData.hasIcon !== false) {
      icon = imagePath(definitionData.icon);
    }
    let sourceHashes = [];
    if (Array.isArray(definitionData.sourceHashes)) {
      sourceHashes = definitionData.sourceHashes.map(Number);
    }

    gearSource.destiny1Items.push({
      kind,
      hash: Number(itemHash),
      index: itemIndex,
      name,
      tier: definitionData.tierTypeName,
      type: trimmedText(definitionData.itemTypeName),
      flavour: trimmedText(definitionData.itemDescription),
      talentGridHash: definitionData.talentGridHash,
      damageTypes,
      sourceHashes,
      classType: definitionData.classType,
      icon,
    });
  }
}

// Turns a name into a url friendly slug: accents and apostrophes removed,
// everything else that is not a letter or digit becomes a single hyphen.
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
// Returns Map(lowercase base name -> { base, items, variants, best }).
function bestByName(items, game) {
  const groups = new Map();
  for (const item of items) {
    const { base, variant } = splitVariant(item.name);
    const groupKey = base.toLowerCase();
    if (!groups.has(groupKey)) {
      groups.set(groupKey, { base, items: [], variants: new Set() });
    }
    const group = groups.get(groupKey);
    group.items.push({ ...item, variant });
    if (variant) {
      group.variants.add(variant);
    }
  }

  // Higher is better: plain version 8, has lore 4, has flavour text 2, exotic 1.
  function score(item) {
    let total = 0;
    if (!item.variant) {
      total += 8;
    }
    if (game === "d2" && item.loreHash && gearSource.destiny2LoreEntries.has(item.loreHash)) {
      total += 4;
    }
    if (item.flavour) {
      total += 2;
    }
    if (item.tier === "Exotic") {
      total += 1;
    }
    return total;
  }

  for (const group of groups.values()) {
    group.items.sort((firstItem, secondItem) => {
      const scoreDifference = score(secondItem) - score(firstItem);
      if (scoreDifference) {
        return scoreDifference;
      }
      return secondItem.index - firstItem.index;
    });
    group.best = group.items[0];
  }
  return groups;
}

// The element slug (such as "solar") of a Destiny 2 item, or null.
function elementOfDestiny2(item) {
  const damageName = gearSource.destiny2DamageNames.get(item.damageHash);
  let slug = null;
  if (damageName) {
    slug = damageName.toLowerCase();
  }
  if (ELEMENT_SLUGS.has(slug)) {
    return slug;
  }
  return null;
}

// The element names of a Destiny 1 item (it can list several).
function elementsOfDestiny1(item) {
  return item.damageTypes
    .map((damageType) => {
      return gearSource.destiny1DamageNames.get(damageType);
    })
    .filter(Boolean);
}

// The exotic versions in a group of items, the one the info base shows first.
// An empty list when the game does not have the item.
function exoticVersionsOf(group) {
  if (group === null || group === undefined) {
    return [];
  }
  return group.items.filter((item) => {
    return item.tier === "Exotic";
  });
}

// An exotic's perks and catalysts for its row's details, as described at the
// top of scripts/exotic-perks.mjs: { perks, catalysts }, each only when there
// is something in it.
function exoticDetailsOf(destiny1Group, destiny2Group) {
  const exoticDetails = {};
  const perksByGame = {};
  let catalysts = [];
  const destiny2Versions = exoticVersionsOf(destiny2Group).map((item) => {
    return item.exoticDefinition;
  });
  if (destiny2Versions.length) {
    const destiny2Details = destiny2ExoticDetails(destiny2Versions, gearSource.destiny2PerkTables);
    catalysts = destiny2Details.catalysts;
    if (destiny2Details.perks.length) {
      perksByGame.d2 = destiny2Details.perks;
    }
  }
  const destiny1Perks = destiny1PerksOf(exoticVersionsOf(destiny1Group), gearSource.destiny1Grids, gearSource.destiny1ExoticSteps);
  if (destiny1Perks.length) {
    perksByGame.d1 = destiny1Perks;
  }
  if (Object.keys(perksByGame).length) {
    exoticDetails.perks = perksByGame;
  }
  if (catalysts.length) {
    exoticDetails.catalysts = catalysts;
  }
  return exoticDetails;
}

// Merges the Destiny 1 and Destiny 2 items of one kind ("weapon" or
// "armor") into one row per name, ready to be written to the weapons or
// armour table. Row shapes and column names must stay as the tables expect.
function buildGear(kind, syncedAt) {
  const destiny1Groups = bestByName(gearSource.destiny1Items.filter((item) => {
    return item.kind === kind;
  }), "d1");
  const destiny2Groups = bestByName(gearSource.destiny2Items.filter((item) => {
    return item.kind === kind;
  }), "d2");
  const groupKeys = new Set([...destiny1Groups.keys(), ...destiny2Groups.keys()]);
  const rows = [];
  const usedSlugs = new Set();

  for (const groupKey of [...groupKeys].sort()) {
    const destiny1Group = destiny1Groups.get(groupKey);
    const destiny2Group = destiny2Groups.get(groupKey);

    let destiny1Item = null; // Destiny 1 version
    if (destiny1Group !== null && destiny1Group !== undefined) {
      destiny1Item = destiny1Group.best;
    }
    let destiny2Item = null; // Destiny 2 version
    if (destiny2Group !== null && destiny2Group !== undefined) {
      destiny2Item = destiny2Group.best;
    }

    let nameGroup = destiny2Group;
    if (nameGroup === null || nameGroup === undefined) {
      nameGroup = destiny1Group;
    }
    const name = nameGroup.base;

    const gamesWithItem = [];
    if (destiny1Item) {
      gamesWithItem.push("d1");
    }
    if (destiny2Item) {
      gamesWithItem.push("d2");
    }
    const details = {};

    // Lore: Destiny 2's own entry, else a Destiny 1 Grimoire card of that name.
    let lore = null;
    let destiny2LoreEntry = null;
    if (destiny2Item && destiny2Item.loreHash) {
      destiny2LoreEntry = gearSource.destiny2LoreEntries.get(destiny2Item.loreHash);
    }
    if (destiny2LoreEntry) {
      lore = destiny2LoreEntry.text;
      details.lore_from = "Destiny 2 lore";
      if (destiny2LoreEntry.name && destiny2LoreEntry.name.toLowerCase() !== groupKey) {
        details.lore_title = destiny2LoreEntry.name;
      }
    } else if (gearSource.destiny1GrimoireTexts.has(groupKey)) {
      lore = gearSource.destiny1GrimoireTexts.get(groupKey);
      details.lore_from = "Destiny 1 Grimoire";
    }

    let destiny1Variants = [];
    if (destiny1Group !== null && destiny1Group !== undefined) {
      destiny1Variants = destiny1Group.variants;
    }
    let destiny2Variants = [];
    if (destiny2Group !== null && destiny2Group !== undefined) {
      destiny2Variants = destiny2Group.variants;
    }
    const variants = [...new Set([...destiny1Variants, ...destiny2Variants])].sort();
    if (variants.length) {
      details.variants = variants;
    }

    // Where it comes from, per game: every version's source, oldest first.
    // Stored as details.source = { d2: [...], d1: [...] }, a game only when
    // it has one.
    const sourceByGame = {};
    const destiny2Sources = sourcesOfGroup(destiny2Group, sourcesOfDestiny2Item);
    if (destiny2Sources.length) {
      sourceByGame.d2 = destiny2Sources;
    }
    const destiny1Sources = sourcesOfGroup(destiny1Group, sourcesOfDestiny1Item);
    if (destiny1Sources.length) {
      sourceByGame.d1 = destiny1Sources;
    }
    if (Object.keys(sourceByGame).length) {
      details.source = sourceByGame;
    }

    // The summary is the Destiny 2 flavour text, else the Destiny 1 one.
    let summaryText = null;
    if (destiny2Item && destiny2Item.flavour) {
      summaryText = destiny2Item.flavour;
    } else if (destiny1Item && destiny1Item.flavour) {
      summaryText = destiny1Item.flavour;
    }

    let sourceUrls = [];
    if (destiny2Item) {
      sourceUrls = [`https://www.light.gg/db/items/${destiny2Item.hash}/`];
    }

    // References to Bungie's definitions, one entry per game that has the
    // item. A version left out as a duplicate is referred to by the copy
    // that stays (same name, text and icon).
    const bungieReferenceEntries = [];
    if (destiny1Item) {
      const destiny1Hash = keeperHashOf(manifestKeepers, "d1", ITEM_DEFINITION_NAME, destiny1Item.hash);
      bungieReferenceEntries.push(["d1", { def: ITEM_DEFINITION_NAME, hash: destiny1Hash, icon: destiny1Item.icon }]);
    }
    if (destiny2Item) {
      const destiny2Hash = keeperHashOf(manifestKeepers, "d2", ITEM_DEFINITION_NAME, destiny2Item.hash);
      bungieReferenceEntries.push(["d2", { def: ITEM_DEFINITION_NAME, hash: destiny2Hash, icon: destiny2Item.icon, image: destiny2Item.image }]);
    }

    // The item used for fields both games share: Destiny 2's, else Destiny 1's.
    let preferredItem = destiny2Item;
    if (preferredItem === null || preferredItem === undefined) {
      preferredItem = destiny1Item;
    }

    if (preferredItem.tier === "Exotic") {
      Object.assign(details, exoticDetailsOf(destiny1Group, destiny2Group));
    }

    const row = {
      name,
      games: gamesWithItem,
      summary: summaryText,
      details,
      source_urls: sourceUrls,
      bungie: Object.fromEntries(bungieReferenceEntries),
      tier: preferredItem.tier,
      lore,
      updated_at: syncedAt,
    };
    if (row.tier === "Exotic") {
      row.sort_order = 0;
    } else {
      row.sort_order = 10;
    }

    // The item's type name: Destiny 2's, else Destiny 1's, else null.
    let typeName = null;
    if (destiny2Item && destiny2Item.type) {
      typeName = destiny2Item.type;
    } else if (destiny1Item && destiny1Item.type) {
      typeName = destiny1Item.type;
    }

    if (kind === "weapon") {
      row.weapon_type = typeName;
      let element = null;
      if (destiny2Item) {
        element = elementOfDestiny2(destiny2Item);
      }
      if (!element && destiny1Item) {
        const elementNames = elementsOfDestiny1(destiny1Item);
        if (elementNames.length === 1 && ELEMENT_SLUGS.has(elementNames[0].toLowerCase())) {
          element = elementNames[0].toLowerCase();
        } else if (elementNames.length > 1) {
          details.elements = elementNames;
        }
      }
      row.element_slug = element;

      // Destiny 2 only. The chosen version's foundry; failing that, the one
      // foundry its other versions agree on, else none.
      let destiny2ItemsOfName = [];
      if (destiny2Group !== null && destiny2Group !== undefined) {
        destiny2ItemsOfName = destiny2Group.items;
      }
      const foundryNames = new Set(
        destiny2ItemsOfName
          .map((item) => {
            return item.foundry;
          })
          .filter(Boolean),
      );
      let chosenFoundry = undefined;
      if (destiny2Item) {
        chosenFoundry = destiny2Item.foundry;
      }
      if (chosenFoundry === null || chosenFoundry === undefined) {
        if (foundryNames.size === 1) {
          chosenFoundry = [...foundryNames][0];
        } else {
          chosenFoundry = null;
        }
      }
      row.foundry = chosenFoundry;
    } else {
      row.armor_type = typeName;
      let classSlug = CLASS_SLUGS[preferredItem.classType];
      if (classSlug === null || classSlug === undefined) {
        classSlug = null;
      }
      row.class_slug = classSlug;
    }

    // A unique slug: the name, or "item-<hash>" if the name has no letters,
    // with -2, -3, ... added when another row already took it.
    let slug = slugify(name);
    if (!slug) {
      slug = `item-${preferredItem.hash}`;
    }
    for (let suffixNumber = 2; usedSlugs.has(slug); suffixNumber += 1) {
      let slugBase = slugify(name);
      if (!slugBase) {
        slugBase = "item";
      }
      slug = `${slugBase}-${suffixNumber}`;
    }
    usedSlugs.add(slug);
    rows.push({ slug, ...row });
  }
  return rows;
}

// Writes weapon or armour rows to their table in batches, matching existing
// rows on slug. Throws a helpful error when the table or its foundry column
// has not been created yet.
async function upsertGear(table, rows) {
  for (let startIndex = 0; startIndex < rows.length; startIndex += BATCH_SIZE) {
    const response = await fetch(`${environmentSettings.supabaseUrl}/rest/v1/${table}?on_conflict=slug`, {
      method: "POST",
      headers: databaseHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify(rows.slice(startIndex, startIndex + BATCH_SIZE)),
    });
    if (response.status === 400 && /PGRST204|'foundry' column/.test(await response.clone().text())) {
      throw new Error(`${table} has no foundry column yet. Run migrations/006_destinycorridors_weapon_foundry.sql first.`);
    }
    let isMissingTable = response.status === 404;
    if (!isMissingTable && response.status === 400) {
      isMissingTable = /PGRST205|does not exist/.test(await response.clone().text());
    }
    if (isMissingTable) {
      throw new Error(`${table} does not exist yet. Run migrations/003_destinycorridors_gear.sql first.`);
    }
    if (!response.ok) {
      const errorText = (await response.text()).slice(0, 200);
      throw new Error(`upsert ${table}: ${response.status} ${errorText}`);
    }
    await sleep(150);
  }
}

// Builds the weapons and armour tables from both games and writes them (or,
// in a dry run, prints what would be written). Needs both games read in the
// same run.
async function syncGear(summary) {
  if (!gearSource.destiny1Items || !gearSource.destiny2Items) {
    console.log("Weapons and armour: needs both games in one run (--game both), skipped.");
    summary.notes.push("weapons and armour: skipped, run with --game both to rebuild them");
    return;
  }
  console.log("Weapons and armour: merging Destiny 1 and Destiny 2");
  const syncedAt = new Date().toISOString();
  const exoticsByTable = {};
  for (const [kind, table] of [["weapon", "destinycorridors_weapons"], ["armor", "destinycorridors_armor"]]) {
    const rows = buildGear(kind, syncedAt);
    const rowsWithLore = rows.filter((row) => {
      return row.lore;
    }).length;
    const rowsInBothGames = rows.filter((row) => {
      return row.games.length === 2;
    }).length;
    const rowsWithFoundry = rows.filter((row) => {
      return row.foundry;
    }).length;
    const rowsWithSource = rows.filter((row) => {
      return row.details.source;
    }).length;
    const exoticRows = rows.filter((row) => {
      return row.tier === "Exotic";
    });
    const exoticsWithPerks = exoticRows.filter((row) => {
      return row.details.perks;
    }).length;
    const exoticsWithCatalysts = exoticRows.filter((row) => {
      return row.details.catalysts;
    }).length;
    exoticsByTable[table.replace("destinycorridors_", "")] = Object.fromEntries(
      exoticRows
        .filter((row) => {
          return row.details.perks || row.details.catalysts;
        })
        .map((row) => {
          return [row.slug, { perks: row.details.perks, catalysts: row.details.catalysts }];
        }),
    );
    const sizeInBytes = Buffer.byteLength(JSON.stringify(rows));
    summary.counts[table] = rows.length;

    let foundryNote = "";
    if (kind === "weapon") {
      foundryNote = `, ${rowsWithFoundry} with a foundry`;
    }
    const sizeInMegabytes = (sizeInBytes / 1048576).toFixed(1);
    console.log(`  ${table}: ${rows.length} rows, ${rowsWithLore} with lore, ${rowsInBothGames} in both games${foundryNote}, ${rowsWithSource} with a source, ${sizeInMegabytes} MB${dryRunNote}`);
    console.log(`    ${exoticRows.length} exotics: ${exoticsWithPerks} with an exotic perk, ${exoticsWithCatalysts} with a catalyst`);

    if (isDryRun) {
      const exoticRowsInBothGames = rows.filter((row) => {
        return row.tier === "Exotic" && row.games.length === 2;
      });
      for (const exampleRow of exoticRowsInBothGames.slice(0, 2)) {
        let exampleType = exampleRow.weapon_type;
        if (exampleType === null || exampleType === undefined) {
          exampleType = exampleRow.armor_type;
        }
        let exampleElementOrClass = exampleRow.element_slug;
        if (exampleElementOrClass === null || exampleElementOrClass === undefined) {
          exampleElementOrClass = exampleRow.class_slug;
        }
        if (exampleElementOrClass === null || exampleElementOrClass === undefined) {
          exampleElementOrClass = "any";
        }
        let exampleFoundryNote = "";
        if (exampleRow.foundry) {
          exampleFoundryNote = `, ${exampleRow.foundry}`;
        }
        let exampleLoreNote = "none";
        if (exampleRow.lore) {
          exampleLoreNote = exampleRow.lore.length + " chars from " + exampleRow.details.lore_from;
        }
        let exampleSourceNote = "none";
        if (exampleRow.details.source) {
          exampleSourceNote = JSON.stringify(exampleRow.details.source);
        }
        console.log(`    e.g. ${exampleRow.name}: ${exampleType}, ${exampleElementOrClass}${exampleFoundryNote}, lore ${exampleLoreNote}, source ${exampleSourceNote}`);
      }
    } else {
      await upsertGear(table, rows);
    }
  }
  if (exoticsFile) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(exoticsFile, JSON.stringify(exoticsByTable, null, 1));
    console.log(`  Exotic perks and catalysts written to ${exoticsFile}`);
  }
}

// ---------------------------------------------------------------------------
// Linking curated rows to manifest hashes
// ---------------------------------------------------------------------------

// "game:definition:hash" -> { icon, image } for every row stored this run,
// so curated rows' references can carry their pictures.
const referenceImages = new Map();

// Which manifest definitions each curated info base table links to.
const LINKS = [
  ["destinations", ["DestinyDestinationDefinition", "DestinyPlaceDefinition"]],
  ["classes", ["DestinyClassDefinition"]],
  ["elements", ["DestinyDamageTypeDefinition"]],
  ["species", ["DestinyRaceDefinition"]],
  ["factions", ["DestinyFactionDefinition"]],
  ["vendors", ["DestinyVendorDefinition"]],
  ["activities", ["DestinyActivityDefinition"]],
];

// For one game, finds the manifest entry whose name exactly matches each
// curated row's name and stores the reference in the row's `bungie` column.
// Names that match more than one entry are left alone (counted as ambiguous).
async function fillReferences(game, names, summary) {
  console.log(`Linking curated rows to ${game.toUpperCase()} manifest names`);
  for (const [table, definitions] of LINKS) {
    const rows = await databaseGetAll(`destinycorridors_${table}?select=slug,name,games,bungie&order=id.asc`);
    let linkedCount = 0;
    let ambiguousCount = 0;
    let missingCount = 0;

    for (const row of rows) {
      if (row.games !== null && row.games !== undefined && row.games.length && !row.games.includes(game)) {
        continue;
      }
      let rowName = row.name;
      if (rowName === null || rowName === undefined) {
        rowName = "";
      }
      const lookupKey = String(rowName).trim().toLowerCase();
      if (!lookupKey) {
        continue;
      }

      // Every (definition, hash) this name could be, across the table's definitions.
      const candidates = [];
      for (const definition of definitions) {
        const hashesByName = names[definition];
        if (hashesByName === null || hashesByName === undefined) {
          continue;
        }
        let matchingHashes = hashesByName.get(lookupKey);
        if (matchingHashes === null || matchingHashes === undefined) {
          matchingHashes = [];
        }
        for (const hash of matchingHashes) {
          candidates.push({ definition, hash });
        }
      }
      if (candidates.length === 0) {
        missingCount += 1;
        continue;
      }
      if (candidates.length > 1) {
        ambiguousCount += 1;
        continue;
      }

      const [reference] = candidates;
      let pictures = referenceImages.get(`${game}:${reference.definition}:${reference.hash}`);
      if (pictures === null || pictures === undefined) {
        pictures = {};
      }
      // The stored key is "def" (a short form), but it is the existing
      // column format that the site reads, so it stays.
      const nextReference = JSON.parse(JSON.stringify({ def: reference.definition, hash: reference.hash, icon: pictures.icon, image: pictures.image }));

      let currentReference = undefined;
      if (row.bungie !== null && row.bungie !== undefined) {
        currentReference = row.bungie[game];
      }
      if (JSON.stringify(currentReference) === JSON.stringify(nextReference)) {
        continue;
      }

      // PostgREST cannot do jsonb ||, so merge here and send the whole object.
      let existingReferences = row.bungie;
      if (existingReferences === null || existingReferences === undefined) {
        existingReferences = {};
      }
      const mergedReferences = { ...existingReferences, [game]: nextReference };
      linkedCount += 1;
      if (!isDryRun) {
        await fetchPolite(
          `${environmentSettings.supabaseUrl}/rest/v1/destinycorridors_${table}?slug=eq.${encodeURIComponent(row.slug)}`,
          { method: "PATCH", headers: databaseHeaders({ Prefer: "return=minimal" }), body: JSON.stringify({ bungie: mergedReferences }) },
          `patch ${table}/${row.slug}`,
        );
        await sleep(40);
      }
    }
    summary.refs[`${game} ${table}`] = { linked: linkedCount, ambiguous: ambiguousCount, noMatch: missingCount, rows: rows.length };
    console.log(`  ${table}: ${linkedCount} linked, ${ambiguousCount} ambiguous, ${missingCount} no match`);
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const summary = { counts: {}, refs: {}, notes: [] };
let dryRunPrefix = "";
if (isDryRun) {
  dryRunPrefix = "DRY RUN. ";
}
console.log(`${dryRunPrefix}Games: ${games.join(", ")}`);

if (hasDatabase) {
  console.log("Reading which Bungie entries the info base refers to");
  referencedKeys = await loadReferencedKeys();
  console.log(`  ${referencedKeys.size} references`);
} else {
  summary.notes.push("no database: duplicates were counted as if the info base referred to none of them");
}

for (const game of games) {
  let names;
  if (game === "d2") {
    names = await syncDestiny2(summary);
  } else {
    names = await syncDestiny1(summary);
  }
  if (names && hasDatabase) {
    await fillReferences(game, names, summary);
  } else if (names) {
    console.log("No database settings, so skipping the name matching.");
  }
}

await syncGear(summary);

if (!isDryRun) {
  await removeLeftoverDuplicates(summary);
}

console.log("\nSummary");
for (const [label, rowCount] of Object.entries(summary.counts)) {
  console.log(`  ${label}: ${rowCount} rows`);
}
for (const [label, referenceSummary] of Object.entries(summary.refs)) {
  console.log(`  refs ${label}: ${referenceSummary.linked} linked, ${referenceSummary.ambiguous} ambiguous, ${referenceSummary.noMatch} no match (of ${referenceSummary.rows})`);
}
for (const note of summary.notes) {
  console.log(`  note: ${note}`);
}
if (isDryRun) {
  console.log("Dry run finished. Nothing was written.");
} else {
  console.log("Done.");
}

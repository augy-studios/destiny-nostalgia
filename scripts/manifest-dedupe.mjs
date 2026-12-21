// The rule for duplicate rows in the Bungie data (the destinycorridors_manifest
// table), shared by scripts/sync-bungie.mjs and scripts/test-manifest-dedupe.mjs.
// It is the same rule as destinycorridors_manifest_dedupe() in
// migrations/014_destinycorridors_manifest_dedupe.sql: change both together.
//
// Bungie often keeps the same entry under several hashes (a reissued weapon,
// an ornament's copies, an activity's difficulty versions). Two rows are
// duplicates when they have the same game, the same Bungie data kind
// (bd_kind, from migration 004), the same name (with the spaces at its ends
// trimmed off), the same text and the same picture (a missing text or picture
// counts the same as an empty one). Rows with no kind (a vendor's screens,
// anything the Bungie data tab never lists) are never touched.
//
// In each group of duplicates one row stays: a row that the info base refers
// to (a curated table's `bungie` column) first, then a row from the game's
// latest sync (the newest synced_at among that game's rows), then the row
// with the most data (the length of its data as Postgres prints jsonb), then
// the lowest hash. A row the info base refers to is never left out, so a
// group with two such rows keeps both. Every row one sync run builds for a
// game has the same synced_at, so the latest-sync step never changes what the
// sync keeps; it is there so that migration 014's function, which also sees
// copies an earlier run stored and Bungie has since dropped, keeps the copy
// Bungie still has, the same one the sync keeps.
//
// The rows that go may still be named inside other rows' data (an activity's
// destinationHash, a vendor's contents list ...). Those numbers are changed
// to the row that stays, which has the same name, text and picture. The
// parents of a row with no kind (a vendor's screens) are not changed: the
// info base lists a vendor's screens by their parents, so a deleted vendor's
// screens moved onto the vendor that stays could show the same screen twice.
//
// No packages, Node 20 or newer.

// Every curated info base table, each of which has a `bungie` column:
// { "d1": { "def": <definition>, "hash": <hash>, ... }, "d2": { ... } }.
// scripts/test-manifest-dedupe.mjs checks this list against the migrations.
export const CURATED_TABLES = [
  "releases", "history", "lore_timeline", "destinations", "characters", "classes", "elements",
  "subclasses", "species", "factions", "activities", "bosses", "vendors", "facts", "weapons", "armor",
];

// Hash fields at the top of a row's data that name another entry of the same
// game, with the definition they point at.
export const SCALAR_REFERENCE_FIELDS = [
  ["placeHash", "DestinyPlaceDefinition"],
  ["destinationHash", "DestinyDestinationDefinition"],
  ["defaultFreeroamActivityHash", "DestinyActivityDefinition"],
  ["factionHash", "DestinyFactionDefinition"],
  ["loreHash", "DestinyLoreDefinition"],
  ["previewVendorHash", "DestinyVendorDefinition"],
  ["defaultDamageTypeHash", "DestinyDamageTypeDefinition"],
];

// A vendor's contents ([{ hash, name, type }]) name items, and its parents
// ([hash, ...]) name vendors.
export const CONTENTS_DEFINITION = "DestinyInventoryItemDefinition";
export const PARENTS_DEFINITION = "DestinyVendorDefinition";

// The Bungie data kind of each definition, as migration 004's bd_kind column
// works it out. Vendors are split by their data.vendorKind.
const KIND_OF_DEFINITION = {
  DestinyLoreDefinition: "lore",
  DestinyGrimoireCardDefinition: "lore",
  DestinyInventoryItemDefinition: "items",
  DestinyActivityDefinition: "activities",
  DestinyDestinationDefinition: "destinations",
  DestinyPlaceDefinition: "places",
  DestinyFactionDefinition: "factions",
  DestinyRaceDefinition: "species",
  DestinyClassDefinition: "classes",
  DestinyDamageTypeDefinition: "elements",
};

// The Bungie data kind of a manifest row ({ definition, data }), exactly as
// the generated bd_kind column of migration 004 has it, or null when the row
// has none (a vendor screen, a definition the Bungie data tab does not list).
export function manifestKindOf(row) {
  if (row.definition === "DestinyVendorDefinition") {
    let vendorKind = undefined;
    if (row.data !== null && row.data !== undefined) {
      vendorKind = row.data.vendorKind;
    }
    if (vendorKind === "vendor") {
      return "vendors";
    }
    if (vendorKind === "bundle") {
      return "bundles";
    }
    return null;
  }
  if (Object.hasOwn(KIND_OF_DEFINITION, row.definition)) {
    return KIND_OF_DEFINITION[row.definition];
  }
  return null;
}

// The key a referenced or replaced row is known by: "d2:DestinyPlaceDefinition:123".
export function manifestKeyOf(game, definition, hash) {
  return `${game}:${definition}:${hash}`;
}

// The key for a reference that does not say which definition it means: it
// keeps every row of that game with that hash.
function anyDefinitionKeyOf(game, hash) {
  return `${game}:*:${hash}`;
}

// Every manifest row the curated rows refer to, read from their `bungie`
// columns, as a Set of keys (see manifestKeyOf). A reference without a
// definition counts for every definition with that hash. A hash is read
// only when it is a whole number (stored as a number or as digits), the
// same as migration 014 reads it.
export function referencedKeysOf(curatedRows) {
  const referencedKeys = new Set();
  for (const curatedRow of curatedRows) {
    const bungie = curatedRow.bungie;
    if (bungie === null || bungie === undefined || typeof bungie !== "object" || Array.isArray(bungie)) {
      continue;
    }
    for (const [game, reference] of Object.entries(bungie)) {
      if (reference === null || reference === undefined || typeof reference !== "object" || Array.isArray(reference)) {
        continue;
      }
      const hashText = textOfJsonValue(reference.hash);
      if (hashText === null || !/^[0-9]{1,18}$/.test(hashText)) {
        continue;
      }
      const definitionText = textOfJsonValue(reference.def);
      if (definitionText === null) {
        referencedKeys.add(anyDefinitionKeyOf(game, BigInt(hashText)));
      } else {
        referencedKeys.add(manifestKeyOf(game, definitionText, BigInt(hashText)));
      }
    }
  }
  return referencedKeys;
}

// A JSON value as Postgres's ->> operator gives it: a string as it is, a
// number or yes-or-no value as text, and null for null or a missing value.
// (An object or array would come out as JSON text; references never hold one
// where a hash or definition goes, so they are read as null here, and the
// migration reads them as text that is not a hash.)
function textOfJsonValue(value) {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return numberOrBooleanText(value);
  }
  return null;
}

// The text of a number or yes-or-no value as Postgres prints it in jsonb.
function numberOrBooleanText(value) {
  if (typeof value === "boolean") {
    return String(value);
  }
  return numericText(JSON.stringify(value));
}

// Whether the curated rows refer to this manifest row.
export function isReferencedRow(row, referencedKeys) {
  const hash = BigInt(row.hash);
  if (referencedKeys.has(manifestKeyOf(row.game, row.definition, hash))) {
    return true;
  }
  return referencedKeys.has(anyDefinitionKeyOf(row.game, hash));
}

// A name with the spaces at each end removed, as Postgres's btrim(name) does
// (only spaces, not tabs or line breaks).
function trimmedName(name) {
  return name.replace(/^ +/, "").replace(/ +$/, "");
}

// A text or picture value, with a missing one as an empty text, as
// coalesce(value, '') does.
function textOrEmpty(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

// The duplicate group a row belongs to (two rows are duplicates when their
// keys are equal), or null when the rule leaves the row alone: no Bungie
// data kind, or no name.
export function duplicateGroupKeyOf(row) {
  const kind = manifestKindOf(row);
  if (kind === null) {
    return null;
  }
  if (row.name === null || row.name === undefined) {
    return null;
  }
  return JSON.stringify([row.game, kind, trimmedName(String(row.name)), textOrEmpty(row.description), textOrEmpty(row.icon)]);
}

// ---------------------------------------------------------------------------
// The length of jsonb text
// ---------------------------------------------------------------------------

// Postgres's text for a JSON number, from JavaScript's: the same digits,
// written out in full when JavaScript uses an exponent ("1e+21" is
// "1000000000000000000000", "1.5e-7" is "0.00000015"), as numeric prints it.
function numericText(javascriptText) {
  const match = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(javascriptText);
  if (!match) {
    return javascriptText;
  }
  const sign = match[1];
  const wholeDigits = match[2];
  let fractionDigits = "";
  if (match[3] !== undefined) {
    fractionDigits = match[3];
  }
  const exponent = Number(match[4]);
  const allDigits = wholeDigits + fractionDigits;
  const pointPosition = wholeDigits.length + exponent;
  if (pointPosition >= allDigits.length) {
    return sign + allDigits + "0".repeat(pointPosition - allDigits.length);
  }
  if (pointPosition <= 0) {
    return `${sign}0.${"0".repeat(-pointPosition)}${allDigits}`;
  }
  return `${sign}${allDigits.slice(0, pointPosition)}.${allDigits.slice(pointPosition)}`;
}

// How many characters a JSON string takes in Postgres's jsonb text: its two
// quotes, each character, and the escapes Postgres writes (\" \\ \b \f \n \r
// \t, and \u00XX for the other control characters).
function jsonbStringLength(text) {
  let length = 2;
  for (const character of text) {
    const codePoint = character.codePointAt(0);
    if (character === '"' || character === "\\" || codePoint === 8 || codePoint === 9 || codePoint === 10 || codePoint === 12 || codePoint === 13) {
      length += 2;
    } else if (codePoint < 32) {
      length += 6;
    } else {
      length += 1;
    }
  }
  return length;
}

// How many characters a parsed JSON value takes in Postgres's jsonb text
// (", " between items, ": " after each key; key order does not change the
// length).
function jsonbValueLength(value) {
  if (value === null) {
    return 4;
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return Array.from(numberOrBooleanText(value)).length;
  }
  if (typeof value === "string") {
    return jsonbStringLength(value);
  }
  if (Array.isArray(value)) {
    let length = 2;
    value.forEach((item, index) => {
      if (index > 0) {
        length += 2;
      }
      length += jsonbValueLength(item);
    });
    return length;
  }
  let length = 2;
  Object.keys(value).forEach((key, index) => {
    if (index > 0) {
      length += 2;
    }
    length += jsonbStringLength(key) + 2 + jsonbValueLength(value[key]);
  });
  return length;
}

// The length of a row's data as it will be stored, length(data::text) in
// Postgres: the value is first read the way it is sent (JSON.stringify, so
// undefined fields are dropped), then measured as jsonb prints it.
export function jsonbTextLength(data) {
  const sentText = JSON.stringify(data);
  if (sentText === undefined) {
    return 4;
  }
  return jsonbValueLength(JSON.parse(sentText));
}

// ---------------------------------------------------------------------------
// The rule
// ---------------------------------------------------------------------------

// Orders the rows of one duplicate group, the row that stays first: a
// referenced row, then a row from the game's latest sync, then the most
// data, then the lowest hash.
function compareForKeeping(firstEntry, secondEntry) {
  if (firstEntry.isReferenced !== secondEntry.isReferenced) {
    if (firstEntry.isReferenced) {
      return -1;
    }
    return 1;
  }
  if (firstEntry.isLatestSync !== secondEntry.isLatestSync) {
    if (firstEntry.isLatestSync) {
      return -1;
    }
    return 1;
  }
  if (firstEntry.dataLength !== secondEntry.dataLength) {
    return secondEntry.dataLength - firstEntry.dataLength;
  }
  if (firstEntry.hash < secondEntry.hash) {
    return -1;
  }
  if (firstEntry.hash > secondEntry.hash) {
    return 1;
  }
  return 0;
}

// A row's synced_at as milliseconds, or null when it has none (rows built
// without one, as some tests do, all count as the same sync).
function syncedAtTimeOf(row) {
  if (row.synced_at === null || row.synced_at === undefined) {
    return null;
  }
  const time = Date.parse(String(row.synced_at));
  if (Number.isNaN(time)) {
    return null;
  }
  return time;
}

// The newest synced_at of each game's rows: Map(game -> milliseconds or
// null), as max(synced_at) over the game's rows in migration 014.
function latestSyncTimesOf(rows) {
  const latestTimes = new Map();
  for (const row of rows) {
    const time = syncedAtTimeOf(row);
    if (!latestTimes.has(row.game)) {
      latestTimes.set(row.game, time);
      continue;
    }
    const latestTime = latestTimes.get(row.game);
    if (time !== null && (latestTime === null || time > latestTime)) {
      latestTimes.set(row.game, time);
    }
  }
  return latestTimes;
}

// Splits manifest rows ({ game, definition, hash, name, description, icon,
// data, synced_at }) into the rows to keep and the duplicates to leave out,
// by the rule at the top of this file. `referencedKeys` comes from
// referencedKeysOf. Returns { keptRows, droppedRows, keeperHashes }: the kept
// and dropped rows in the order they came, and a Map from each dropped row's
// key (see manifestKeyOf) to the hash of the row that stays in its place
// (only when that row has the same definition, so references can be moved
// to it).
export function dedupeManifestRows(rows, referencedKeys) {
  const groups = new Map();
  const latestTimes = latestSyncTimesOf(rows);
  const entries = rows.map((row, position) => {
    const entry = {
      row,
      position,
      hash: BigInt(row.hash),
      isReferenced: isReferencedRow(row, referencedKeys),
      isLatestSync: syncedAtTimeOf(row) === latestTimes.get(row.game),
      dataLength: 0,
      isDropped: false,
    };
    const groupKey = duplicateGroupKeyOf(row);
    if (groupKey !== null) {
      entry.dataLength = jsonbTextLength(row.data);
      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
      }
      groups.get(groupKey).push(entry);
    }
    return entry;
  });

  const keeperHashes = new Map();
  for (const groupEntries of groups.values()) {
    if (groupEntries.length < 2) {
      continue;
    }
    groupEntries.sort(compareForKeeping);
    const keeper = groupEntries[0];
    for (const entry of groupEntries.slice(1)) {
      if (entry.isReferenced) {
        continue;
      }
      entry.isDropped = true;
      if (entry.row.definition === keeper.row.definition) {
        keeperHashes.set(manifestKeyOf(entry.row.game, entry.row.definition, entry.hash), keeper.row.hash);
      }
    }
  }

  const keptRows = [];
  const droppedRows = [];
  for (const entry of entries) {
    if (entry.isDropped) {
      droppedRows.push(entry.row);
    } else {
      keptRows.push(entry.row);
    }
  }
  return { keptRows, droppedRows, keeperHashes };
}

// The hash a reference to (game, definition, hash) should use: the row that
// stays in place of a dropped duplicate, or the same hash.
export function keeperHashOf(keeperHashes, game, definition, hash) {
  const keeperHash = keeperHashes.get(manifestKeyOf(game, definition, BigInt(hash)));
  if (keeperHash === null || keeperHash === undefined) {
    return hash;
  }
  return keeperHash;
}

// The keeper of a JSON number that names an entry of `definition`, or
// undefined when it names no dropped row (or is not a whole number).
function keeperOfNumber(keeperHashes, game, definition, value) {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return undefined;
  }
  return keeperHashes.get(manifestKeyOf(game, definition, BigInt(value)));
}

// A vendor's contents list with each dropped item changed to the item that
// stays, keeping the first entry of each item when two now name the same
// one. Returns null when no entry names a dropped item (nothing to change).
function remappedContents(contents, game, keeperHashes) {
  let isChanged = false;
  for (const entry of contents) {
    if (isPlainObject(entry) && keeperOfNumber(keeperHashes, game, CONTENTS_DEFINITION, entry.hash) !== undefined) {
      isChanged = true;
    }
  }
  if (!isChanged) {
    return null;
  }
  const seenHashes = new Set();
  const newContents = [];
  for (const entry of contents) {
    if (!isPlainObject(entry) || typeof entry.hash !== "number") {
      newContents.push(entry);
      continue;
    }
    let newEntry = entry;
    const keeperHash = keeperOfNumber(keeperHashes, game, CONTENTS_DEFINITION, entry.hash);
    if (keeperHash !== undefined) {
      newEntry = { ...entry, hash: keeperHash };
    }
    const hashText = numberOrBooleanText(newEntry.hash);
    if (seenHashes.has(hashText)) {
      continue;
    }
    seenHashes.add(hashText);
    newContents.push(newEntry);
  }
  return newContents;
}

// A vendor's parents list with each dropped vendor changed to the vendor
// that stays, without repeats. Returns null when nothing changes.
function remappedParents(parents, game, keeperHashes) {
  let isChanged = false;
  for (const parentHash of parents) {
    if (keeperOfNumber(keeperHashes, game, PARENTS_DEFINITION, parentHash) !== undefined) {
      isChanged = true;
    }
  }
  if (!isChanged) {
    return null;
  }
  const seenHashes = new Set();
  const newParents = [];
  for (const parentHash of parents) {
    if (typeof parentHash !== "number") {
      newParents.push(parentHash);
      continue;
    }
    let newHash = parentHash;
    const keeperHash = keeperOfNumber(keeperHashes, game, PARENTS_DEFINITION, parentHash);
    if (keeperHash !== undefined) {
      newHash = keeperHash;
    }
    const hashText = numberOrBooleanText(newHash);
    if (seenHashes.has(hashText)) {
      continue;
    }
    seenHashes.add(hashText);
    newParents.push(newHash);
  }
  return newParents;
}

// Whether a value is a JSON object (not null and not an array).
function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Moves every hash in the rows' data that names a dropped duplicate to the
// row that stays (keeperHashes from dedupeManifestRows), the same way
// migration 014 does: the SCALAR_REFERENCE_FIELDS, the items in a vendor's
// contents and the vendors in its parents (not the parents of a row with no
// kind, a vendor's screens: see the top of this file). Returns { rows,
// changedRowCount }: new row objects where something changed, the same
// objects otherwise.
export function remapManifestReferences(rows, keeperHashes) {
  let changedRowCount = 0;
  const remappedRows = rows.map((row) => {
    if (!isPlainObject(row.data) || keeperHashes.size === 0) {
      return row;
    }
    let newData = null;
    for (const [field, definition] of SCALAR_REFERENCE_FIELDS) {
      const keeperHash = keeperOfNumber(keeperHashes, row.game, definition, row.data[field]);
      if (keeperHash !== undefined) {
        if (newData === null) {
          newData = { ...row.data };
        }
        newData[field] = keeperHash;
      }
    }
    if (Array.isArray(row.data.contents)) {
      const newContents = remappedContents(row.data.contents, row.game, keeperHashes);
      if (newContents !== null) {
        if (newData === null) {
          newData = { ...row.data };
        }
        newData.contents = newContents;
      }
    }
    if (Array.isArray(row.data.parents) && manifestKindOf(row) !== null) {
      const newParents = remappedParents(row.data.parents, row.game, keeperHashes);
      if (newParents !== null) {
        if (newData === null) {
          newData = { ...row.data };
        }
        newData.parents = newParents;
      }
    }
    if (newData === null) {
      return row;
    }
    changedRowCount += 1;
    return { ...row, data: newData };
  });
  return { rows: remappedRows, changedRowCount };
}

// The paths (under /rest/v1/, each for a DELETE request) that remove the
// dropped duplicates of one game and definition from the database, at most
// `batchSize` hashes each. A row in `referencedKeys` (read again just before
// deleting) is never in them, even if it was dropped.
export function duplicateDeletePathsOf(game, definition, droppedRows, referencedKeys, batchSize) {
  const hashes = [];
  for (const row of droppedRows) {
    if (row.game === game && row.definition === definition && !isReferencedRow(row, referencedKeys)) {
      hashes.push(String(row.hash));
    }
  }
  const paths = [];
  for (let startIndex = 0; startIndex < hashes.length; startIndex += batchSize) {
    const batch = hashes.slice(startIndex, startIndex + batchSize);
    paths.push(
      `destinycorridors_manifest?game=eq.${encodeURIComponent(game)}&definition=eq.${encodeURIComponent(definition)}` +
        `&hash=in.(${batch.join(",")})`,
    );
  }
  return paths;
}

// Destinillion's names: how typed text becomes an answer. Pure (no DOM, no
// fetch, no Math.random, no Date), so the rules, the play page, the server
// and the tests all use the same code.
//
// Shapes used here:
//
//   Entry       { name: "Uldren Sov", keys: ["uldrensov", "crow", "princeuldren"],
//                 aliases: ["Crow", "Prince Uldren"], sources: [{ table, row }] }
//               One typeable thing. keys[0] is answerKey(name); the rest are
//               alias keys (stored aliases, "Name, title" short names, the
//               inside of a parenthesis, season short names, SUPER_MERGE and
//               weapon families, the names of rows merged into the entry).
//               aliases[i] is the text shown for keys[i + 1] ("Crow →
//               Uldren Sov"), or null when it is not worth showing (a weapon
//               family). sources are the rows the entry was made from (used
//               by the prompt catalogue; never sent anywhere). An alias that
//               equals another entry's key in the same list, or that two
//               entries share, is dropped, so a key never points at two
//               names. Lists of entries are sorted by keys[0].
//
//   Suggestion  { name: "Uldren Sov", alias: "Crow" | null, level: "exact" | "prefix" | "words" | "fuzzy" }
//               alias is the alias that matched, shown as "Crow → Uldren Sov".
//
//   Data        { weapons, armor, characters, bosses, vendors, activities,
//                 destinations, releases, subclasses, factions, species }
//               Each a row array, the same shape on the server and in the
//               browser (see destinillion-prompts.js for the columns). The
//               gear tables may be [] in the browser when they were never
//               saved, or rows holding only { name } (the names-only list).

import { hashString } from "../engine/seed.js";
import { family } from "./weapons.js";

// Kinds with fewer names than this suggest from the union of every curated
// kind (the "curated" list) instead of their own list, so the dropdown helps
// with spelling without marking out the category: otherwise a short list
// would show which names are right.
export const SMALL_KIND_SIZE = 300;

// At most this many suggestions are shown.
export const MAX_SUGGESTIONS = 8;

// Every kind a prompt can ask for, and where its names come from. "curated"
// is every curated kind together; "any" is curated plus weapons and armour
// (for community bonus questions in the lore and general categories).
export const KINDS = {
  weapon: "weapons rows (browser: /api/infobase?table=weapons&names=1 plus saved gear:weapons)",
  armour: "armor rows (browser: /api/infobase?table=armor&names=1 plus saved gear:armor)",
  character: "characters rows, with their stored aliases",
  "character-or-boss": "characters and bosses, merged by short name",
  boss: "bosses rows",
  activity: "activities rows, campaigns left out",
  destination: "destinations rows",
  release: "releases rows",
  subclass: "subclasses rows",
  super: "every subclasses.supers[] name after SUPER_MERGE",
  faction: "factions rows",
  species: "species rows",
  "enemy-race": "species and factions together",
  curated: "every curated kind above together (no gear)",
  any: "curated plus weapons and armour",
};

// Super names that count as one answer: the Destiny 1 spelling and the
// Prismatic variants map to the base Super's name.
export const SUPER_MERGE = {
  "Fist of Havoc": "Fists of Havoc",
  "Golden Gun: Marksman": "Golden Gun",
  "Shadowshot: Deadfall": "Shadowshot",
  "Nova Bomb: Vortex": "Nova Bomb",
};

// The tables each kind is made from, in priority order: when rows of two
// tables merge into one entry, the earlier table's name is the one shown.
// "supers" is not a table: it stands for the Supers inside subclasses rows.
const KIND_TABLES = {
  weapon: ["weapons"],
  armour: ["armor"],
  character: ["characters"],
  "character-or-boss": ["characters", "bosses"],
  boss: ["bosses"],
  activity: ["activities"],
  destination: ["destinations"],
  release: ["releases"],
  subclass: ["subclasses"],
  super: ["supers"],
  faction: ["factions"],
  species: ["species"],
  "enemy-race": ["species", "factions"],
  curated: ["characters", "bosses", "activities", "destinations", "releases", "subclasses", "supers", "factions", "species"],
  any: ["characters", "bosses", "activities", "destinations", "releases", "subclasses", "supers", "factions", "species", "weapons", "armor"],
};

// Words a character's or boss's name may start with that people leave out:
// "Emperor Calus" is also "Calus", "Captain Avarokk" also "Avarokk".
// scripts/sync-fame.mjs looks wiki titles up with them too.
export const TITLE_WORDS = new Set([
  "archon", "brother", "captain", "commander", "dominus", "dredgen", "emperor", "empress",
  "kell", "lady", "lord", "master", "premier", "prince", "princess", "queen", "sister",
]);

// Extra aliases people commonly type, keyed by the answerKey of the name they
// belong to. Short raid and dungeon names are what most players say.
const EXTRA_ALIASES = {
  vaultofglass: ["VoG"],
  crotasend: ["CE"],
  kingsfall: ["KF"],
  wrathofthemachine: ["WotM"],
  lastwish: ["LW"],
  scourgeofthepast: ["SotP"],
  crownofsorrow: ["CoS"],
  gardenofsalvation: ["GoS"],
  deepstonecrypt: ["DSC"],
  vowofthedisciple: ["VotD", "Vow"],
  rootofnightmares: ["RoN"],
  salvationsedge: ["SE"],
  desertperpetual: ["DP"],
  pitofheresy: ["PoH"],
  shatteredthrone: ["ST"],
  graspofavarice: ["GoA"],
  spireofthewatcher: ["SotW"],
  ghostsofthedeep: ["GotD"],
  grandmasternightfall: ["GM", "Grandmaster"],
  trialsofosiris: ["Trials"],
  europeandeadzone: ["EDZ"],
  paleheartofthetraveler: ["Pale Heart"],
  savathunsthroneworld: ["Throne World"],
  eliksniquarter: ["Eliksni Quarter"],
};

// Rows stored under two names that are one thing, keyed by the answerKey of
// one name, giving the answerKey of the name they merge into (and are shown
// as). Destiny 1's "The 4th Horseman" came back in Destiny 2 as "The Fourth
// Horseman": one Exotic shotgun, so one answer, in both games. Rise of
// Iron's social space is the Iron Temple on Felwinter Peak, and players
// (and the 2016 press) called it "Felwinter Peak": one place, so one
// answer, shown as "The Iron Temple".
const SAME_AS = {
  "4thhorseman": "fourthhorseman",
  felwinterpeak: "irontemple",
};

// The Season and Episode name patterns whose last part is a short name:
// "Season of the Witch" is also "Witch", "Episode: Echoes" also "Echoes".
const SEASON_PATTERNS = [/^Season of the (.+)$/i, /^Season of (.+)$/i, /^Season: (.+)$/i, /^Episode: (.+)$/i];

// Text made safe to work on: null and undefined count as empty text.
export function textOf(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

// The words of a text as answerKey sees them: accents and quotes dropped,
// "&" read as "and", every run of other characters a word break, lower case.
// A leading "the" is dropped.
export function answerWords(text) {
  let cleaned = textOf(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  cleaned = cleaned.replace(/['’‘"“”`]/g, "");
  cleaned = cleaned.replace(/&/g, " and ");
  cleaned = cleaned.replace(/[^a-z0-9]+/g, " ").trim();
  cleaned = cleaned.replace(/^the /, "");
  if (cleaned === "") {
    return [];
  }
  return cleaned.split(" ");
}

// The matching key for any text: accents and quotes dropped, "&" read as
// "and", everything but letters and digits removed, a leading "the" dropped,
// lower case, no spaces. "Cayde-6" and "cayde 6" both give "cayde6";
// "The Drifter" gives "drifter"; "Jötunn" gives "jotunn".
export function answerKey(text) {
  return answerWords(text).join("");
}

// The short id of a key: hashString(key) written in base 36 (at most 7
// characters). Ids are stored (contexts, counts), so this never changes.
export function keyId(key) {
  return hashString(String(key)).toString(36);
}

// The short id of any text: keyId(answerKey(text)).
export function answerId(text) {
  return keyId(answerKey(text));
}

// Every id an entry answers to: [id of keys[0], ...ids of the alias keys].
// The first is the entry's own id, the one counts are recorded under.
export function entryIds(entry) {
  return entry.keys.map((key) => {
    return keyId(key);
  });
}

// A name with a leading title word taken off ("Emperor Calus" gives "Calus"),
// or null when it has no title word or nothing would be left.
function withoutTitle(name) {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) {
    return null;
  }
  if (!TITLE_WORDS.has(words[0].toLowerCase())) {
    return null;
  }
  return words.slice(1).join(" ");
}

// The alias texts of one row, each as { text, isShown }: isShown is false for
// a weapon family (a squashed key nobody would want to read). Duplicates and
// the row's own name are left in; makeEntries sorts them out.
function aliasPairs(row, table) {
  const pairs = [];
  const name = textOf(row.name).trim();
  // Adds one alias text when it is not empty.
  function addAlias(text, isShown) {
    const cleanText = textOf(text).trim();
    if (cleanText !== "") {
      pairs.push({ text: cleanText, isShown });
    }
  }

  // Stored aliases (characters.aliases).
  if (Array.isArray(row.aliases)) {
    for (const storedAlias of row.aliases) {
      addAlias(storedAlias, true);
    }
  }

  // Characters and bosses: the part before a comma, the name without a
  // title word, and the part before " the " ("Variks the Loyal").
  if (table === "characters" || table === "bosses") {
    const shortNames = [name];
    const commaIndex = name.indexOf(",");
    if (commaIndex > 0) {
      const beforeComma = name.slice(0, commaIndex).trim();
      addAlias(beforeComma, true);
      shortNames.push(beforeComma);
    }
    for (const shortName of shortNames) {
      const untitled = withoutTitle(shortName);
      if (untitled !== null) {
        addAlias(untitled, true);
      }
      const theIndex = shortName.toLowerCase().indexOf(" the ");
      if (theIndex > 0) {
        addAlias(shortName.slice(0, theIndex), true);
      }
    }
  }

  // Curated tables: "Eliksni (Fallen)" is also "Eliksni" and "Fallen".
  if (table !== "weapons" && table !== "armor") {
    const parenthesis = /^(.*?)\s*\(([^)]+)\)\s*(.*)$/.exec(name);
    if (parenthesis !== null) {
      addAlias(`${parenthesis[1]} ${parenthesis[3]}`, true);
      addAlias(parenthesis[2], true);
    }
  }

  // Releases: the short name of a season or episode.
  if (table === "releases") {
    for (const pattern of SEASON_PATTERNS) {
      const seasonMatch = pattern.exec(name);
      if (seasonMatch !== null) {
        addAlias(seasonMatch[1], true);
        break;
      }
    }
  }

  // Weapons: the family ("Bad News XF4354" is also "Bad News").
  if (table === "weapons") {
    addAlias(family(name), false);
  }

  // Supers: the name before SUPER_MERGE (the row's own name, kept by
  // superSources as originalName).
  if (table === "supers" && row.originalName !== row.name) {
    addAlias(row.originalName, true);
  }

  // Common short names.
  const extraAliases = EXTRA_ALIASES[answerKey(name)];
  if (Array.isArray(extraAliases)) {
    for (const extraAlias of extraAliases) {
      addAlias(extraAlias, true);
    }
  }
  return pairs;
}

// The alias texts a row brings with it, before the collision rule: its
// stored aliases (characters.aliases), the part before a comma ("Atheon,
// Time's Conflux" gives "Atheon"), the name without a title word ("Emperor
// Calus" gives "Calus"), the inside of a parenthesis and the text without
// it, the short name of "Season of the X" / "Episode: X", the weapon family
// (weapons.js family()), the name before SUPER_MERGE and a few common short
// names (EXTRA_ALIASES). table is the table the row came from
// ("characters", "bosses", ...; "supers" for a Super).
export function aliasesOf(row, table) {
  return aliasPairs(row, table).map((pair) => {
    return pair.text;
  });
}

// The rows of one table in the data, or [] when the data does not have it.
function tableRows(data, table) {
  if (data === null || data === undefined) {
    return [];
  }
  const rows = data[table];
  if (!Array.isArray(rows)) {
    return [];
  }
  return rows.filter((row) => {
    return row !== null && typeof row === "object" && typeof row.name === "string" && row.name.trim() !== "";
  });
}

// The Supers as rows: one { name, originalName, subclass } per Super name in
// each subclass, the name after SUPER_MERGE. A Super in three subclasses
// gives three rows, which makeEntries merges into one entry.
function superRows(data) {
  const rows = [];
  for (const subclass of tableRows(data, "subclasses")) {
    if (!Array.isArray(subclass.supers)) {
      continue;
    }
    for (const superName of subclass.supers) {
      const originalName = textOf(superName).trim();
      if (originalName === "") {
        continue;
      }
      let mergedName = SUPER_MERGE[originalName];
      if (mergedName === undefined) {
        mergedName = originalName;
      }
      rows.push({ name: mergedName, originalName, subclass });
    }
  }
  return rows;
}

// Every { table, row } a kind is made from, in KIND_TABLES order.
function kindSources(kind, data) {
  const tables = KIND_TABLES[kind];
  if (tables === undefined) {
    return [];
  }
  const sources = [];
  for (const table of tables) {
    let rows;
    if (table === "supers") {
      rows = superRows(data);
    } else {
      rows = tableRows(data, table);
    }
    for (const row of rows) {
      // Campaigns are never answers ("Forsaken campaign" is not something
      // people type).
      if (table === "activities" && row.kind === "campaign") {
        continue;
      }
      sources.push({ table, row });
    }
  }
  return sources;
}

// Compares two texts by their characters' code units: the same order in
// every browser and on the server (localeCompare is not).
function compareText(firstText, secondText) {
  if (firstText < secondText) {
    return -1;
  }
  if (firstText > secondText) {
    return 1;
  }
  return 0;
}

// The key rows are merged on. Usually answerKey(name); in the
// character-or-boss kind it is the key of the part before a comma, so the
// character "Oryx" and the boss "Oryx, the Taken King" are one answer.
// SAME_AS names merge into the name they point at.
function mergeKeyOf(kind, source) {
  let name = source.row.name;
  if (kind === "character-or-boss") {
    const commaIndex = name.indexOf(",");
    if (commaIndex > 0) {
      name = name.slice(0, commaIndex);
    }
  }
  const key = answerKey(name);
  if (Object.hasOwn(SAME_AS, key)) {
    return SAME_AS[key];
  }
  return key;
}

// Picks the name shown for merged rows: the earliest table in the kind's
// order, then a name whose own key is the merge key (so a SAME_AS pair shows
// the name it points at), then the shortest name, then code-unit order.
// Never depends on the order the rows arrived in, so the server and the
// browser agree.
function chooseShownSource(kind, sources, mergeKey) {
  const tables = KIND_TABLES[kind];
  const sorted = sources.slice().sort((firstSource, secondSource) => {
    const tableDifference = tables.indexOf(firstSource.table) - tables.indexOf(secondSource.table);
    if (tableDifference !== 0) {
      return tableDifference;
    }
    const isFirstMergeKey = answerKey(firstSource.row.name) === mergeKey;
    const isSecondMergeKey = answerKey(secondSource.row.name) === mergeKey;
    if (isFirstMergeKey !== isSecondMergeKey) {
      if (isFirstMergeKey) {
        return -1;
      }
      return 1;
    }
    const firstName = firstSource.row.name.trim();
    const secondName = secondSource.row.name.trim();
    if (firstName.length !== secondName.length) {
      return firstName.length - secondName.length;
    }
    return compareText(firstName, secondName);
  });
  return sorted[0];
}

// Builds a kind's entries from its sources: rows merged on mergeKeyOf, every
// name and alias key collected, then the collision rule (an alias equal to
// another entry's own key, or held by two entries, is dropped). Sorted by
// keys[0].
function makeEntries(kind, sources) {
  const groups = new Map();
  for (const source of sources) {
    const mergeKey = mergeKeyOf(kind, source);
    if (mergeKey === "") {
      continue;
    }
    if (!groups.has(mergeKey)) {
      groups.set(mergeKey, []);
    }
    groups.get(mergeKey).push(source);
  }

  // Each group becomes a draft entry: its own key and its candidate aliases.
  const drafts = [];
  for (const [mergeKey, groupSources] of groups) {
    const shownSource = chooseShownSource(kind, groupSources, mergeKey);
    const name = shownSource.row.name.trim();
    const ownKey = answerKey(name);
    const candidates = [];
    for (const source of groupSources) {
      const rowName = source.row.name.trim();
      candidates.push({ key: answerKey(rowName), text: rowName, isShown: true });
      for (const pair of aliasPairs(source.row, source.table)) {
        candidates.push({ key: answerKey(pair.text), text: pair.text, isShown: pair.isShown });
      }
    }
    // One candidate per key, the first one seen (a shown text wins over a
    // hidden one for the same key).
    const aliasByKey = new Map();
    for (const candidate of candidates) {
      if (candidate.key === "" || candidate.key === ownKey) {
        continue;
      }
      const known = aliasByKey.get(candidate.key);
      if (known === undefined || (!known.isShown && candidate.isShown)) {
        aliasByKey.set(candidate.key, candidate);
      }
    }
    drafts.push({ name, ownKey, aliasByKey, sources: groupSources });
  }

  // The collision rule.
  const ownKeys = new Set();
  const aliasHolders = new Map();
  for (const draft of drafts) {
    ownKeys.add(draft.ownKey);
  }
  for (const draft of drafts) {
    for (const aliasKey of draft.aliasByKey.keys()) {
      let holderCount = aliasHolders.get(aliasKey);
      if (holderCount === undefined) {
        holderCount = 0;
      }
      aliasHolders.set(aliasKey, holderCount + 1);
    }
  }
  const entries = drafts.map((draft) => {
    const keptAliases = [...draft.aliasByKey.values()]
      .filter((candidate) => {
        return !ownKeys.has(candidate.key) && aliasHolders.get(candidate.key) === 1;
      })
      .sort((firstCandidate, secondCandidate) => {
        return compareText(firstCandidate.key, secondCandidate.key);
      });
    const keys = [draft.ownKey];
    const aliases = [];
    for (const candidate of keptAliases) {
      keys.push(candidate.key);
      if (candidate.isShown) {
        aliases.push(candidate.text);
      } else {
        aliases.push(null);
      }
    }
    return { name: draft.name, keys, aliases, sources: draft.sources };
  });
  entries.sort((firstEntry, secondEntry) => {
    return compareText(firstEntry.keys[0], secondEntry.keys[0]);
  });
  return entries;
}

// Kind lists already built, per data object, so the 130 templates of a set
// share one build of each list. A WeakMap lets the data be garbage
// collected with its lists.
const builtKinds = new WeakMap();

// The entries of one kind (see KINDS), merged by key and sorted by keys[0].
// Returns [] when the data it needs is missing (gear in the browser).
// The same data object always gives the same list object, so do not change it.
export function kindEntries(kind, data) {
  if (data === null || typeof data !== "object") {
    return [];
  }
  let kindsOfData = builtKinds.get(data);
  if (kindsOfData === undefined) {
    kindsOfData = new Map();
    builtKinds.set(data, kindsOfData);
  }
  if (!kindsOfData.has(kind)) {
    kindsOfData.set(kind, makeEntries(kind, kindSources(kind, data)));
  }
  return kindsOfData.get(kind);
}

// The kind whose list the dropdown suggests from for a prompt of this kind:
// the kind itself, or "curated" when the kind has fewer than
// SMALL_KIND_SIZE names ("any" and "curated" are always themselves).
export function suggestionKind(kind, data) {
  if (kind === "curated" || kind === "any") {
    return kind;
  }
  if (kindEntries(kind, data).length < SMALL_KIND_SIZE) {
    return "curated";
  }
  return kind;
}

// The list the dropdown suggests from for a prompt of this kind: the kind's
// own entries, or the "curated" list when the kind has fewer than
// SMALL_KIND_SIZE names. The "50% of the kind" rule counts this list. Its
// order never depends on any prompt's valid answers.
export function suggestionEntries(kind, data) {
  return kindEntries(suggestionKind(kind, data), data);
}

// A Map from every id (own and alias) of the given entries to the entry's
// name, so the reveal can turn answer ids back into names. Ids it does not
// hold are simply not shown. When two entries share an id, the first keeps it.
export function idIndex(entries) {
  const names = new Map();
  for (const entry of entries) {
    for (const id of entryIds(entry)) {
      if (!names.has(id)) {
        names.set(id, entry.name);
      }
    }
  }
  return names;
}

// How many typing mistakes fuzzy matching allows for a typed key of this
// length: none up to 4 characters, 1 for 5-8, 2 for 9-14, 3 for 15 or more.
export function allowedEdits(keyLength) {
  if (keyLength <= 4) {
    return 0;
  }
  if (keyLength <= 8) {
    return 1;
  }
  if (keyLength <= 14) {
    return 2;
  }
  return 3;
}

// The optimal string alignment distance between two texts: the fewest
// insertions, deletions, changes and swaps of two neighbouring characters
// that turn one into the other. Gives up early and returns limit + 1 as soon
// as the distance must be over `limit`.
export function editDistance(firstText, secondText, limit) {
  const firstLength = firstText.length;
  const secondLength = secondText.length;
  if (Math.abs(firstLength - secondLength) > limit) {
    return limit + 1;
  }
  // Three rows of the distance table: two rows back, the previous and this one.
  let rowBeforePrevious = new Array(secondLength + 1).fill(0);
  let previousRow = [];
  for (let column = 0; column <= secondLength; column += 1) {
    previousRow.push(column);
  }
  for (let row = 1; row <= firstLength; row += 1) {
    const currentRow = [row];
    let rowSmallest = row;
    for (let column = 1; column <= secondLength; column += 1) {
      let cost = 1;
      if (firstText[row - 1] === secondText[column - 1]) {
        cost = 0;
      }
      let best = Math.min(previousRow[column] + 1, currentRow[column - 1] + 1, previousRow[column - 1] + cost);
      const isSwap = row > 1 && column > 1 && firstText[row - 1] === secondText[column - 2] && firstText[row - 2] === secondText[column - 1];
      if (isSwap) {
        best = Math.min(best, rowBeforePrevious[column - 2] + 1);
      }
      currentRow.push(best);
      if (best < rowSmallest) {
        rowSmallest = best;
      }
    }
    if (rowSmallest > limit) {
      return limit + 1;
    }
    rowBeforePrevious = previousRow;
    previousRow = currentRow;
  }
  return previousRow[secondLength];
}

// The words of each key of an entry (the name, then each alias), worked out
// once per entry and kept.
const preparedWords = new WeakMap();

// The texts an entry can be typed as, with their words: the name and every
// shown alias, each { keyIndex, text, words }. Hidden aliases (weapon
// families) have no words: they only match by key.
function entryWords(entry) {
  let prepared = preparedWords.get(entry);
  if (prepared === undefined) {
    prepared = [{ keyIndex: 0, words: answerWords(entry.name) }];
    let aliases = entry.aliases;
    if (!Array.isArray(aliases)) {
      aliases = [];
    }
    aliases.forEach((aliasText, aliasIndex) => {
      if (typeof aliasText === "string") {
        prepared.push({ keyIndex: aliasIndex + 1, words: answerWords(aliasText) });
      }
    });
    preparedWords.set(entry, prepared);
  }
  return prepared;
}

// The alias text shown for keys[keyIndex] of an entry, or null for the name
// itself or a hidden alias.
function aliasTextOf(entry, keyIndex) {
  if (keyIndex === 0 || !Array.isArray(entry.aliases)) {
    return null;
  }
  const aliasText = entry.aliases[keyIndex - 1];
  if (typeof aliasText !== "string") {
    return null;
  }
  return aliasText;
}

// Whether every typed word is the start of some word in a list of words.
function wordsMatch(typedWords, words) {
  return typedWords.every((typedWord) => {
    return words.some((word) => {
      return word.startsWith(typedWord);
    });
  });
}

// The level numbers, best first.
const LEVELS = ["exact", "prefix", "words", "fuzzy"];

// How well one entry matches the typed text, or null when it does not:
// { entry, level (0-3, an index into LEVELS), keyIndex (the key that
// matched), distance (fuzzy only, else 0), isWholeKey (fuzzy only: the
// distance was against a whole key, not the start of one) }.
function matchEntry(entry, typedKey, typedWords, editLimit) {
  // 1. Exact: a whole key.
  for (let keyIndex = 0; keyIndex < entry.keys.length; keyIndex += 1) {
    if (entry.keys[keyIndex] === typedKey) {
      return { entry, level: 0, keyIndex, distance: 0, isWholeKey: true };
    }
  }
  // 2. Prefix: a key starts with what was typed.
  for (let keyIndex = 0; keyIndex < entry.keys.length; keyIndex += 1) {
    if (entry.keys[keyIndex].startsWith(typedKey)) {
      return { entry, level: 1, keyIndex, distance: 0, isWholeKey: false };
    }
  }
  // 3. Words: every typed word starts a word of the name or an alias.
  if (typedWords.length > 1) {
    for (const prepared of entryWords(entry)) {
      if (wordsMatch(typedWords, prepared.words)) {
        return { entry, level: 2, keyIndex: prepared.keyIndex, distance: 0, isWholeKey: false };
      }
    }
  }
  // 4. Fuzzy: a few typing mistakes, against a whole key or against the
  // start of one about as long as what was typed.
  if (editLimit < 1) {
    return null;
  }
  let best = null;
  for (let keyIndex = 0; keyIndex < entry.keys.length; keyIndex += 1) {
    const key = entry.keys[keyIndex];
    const wholeDistance = editDistance(typedKey, key, editLimit);
    if (wholeDistance <= editLimit) {
      if (best === null || wholeDistance < best.distance || (wholeDistance === best.distance && !best.isWholeKey)) {
        best = { entry, level: 3, keyIndex, distance: wholeDistance, isWholeKey: true };
      }
    }
    for (let lengthChange = -1; lengthChange <= 1; lengthChange += 1) {
      const startLength = typedKey.length + lengthChange;
      if (startLength < 1 || startLength >= key.length) {
        continue;
      }
      const startDistance = editDistance(typedKey, key.slice(0, startLength), editLimit);
      if (startDistance <= editLimit && (best === null || startDistance < best.distance)) {
        best = { entry, level: 3, keyIndex, distance: startDistance, isWholeKey: false };
      }
    }
  }
  return best;
}

// Orders matches: better level first; at the fuzzy level, fewer mistakes and
// whole-key matches first; then the shorter name, then code-unit order.
function compareMatches(firstMatch, secondMatch) {
  if (firstMatch.level !== secondMatch.level) {
    return firstMatch.level - secondMatch.level;
  }
  if (firstMatch.distance !== secondMatch.distance) {
    return firstMatch.distance - secondMatch.distance;
  }
  if (firstMatch.isWholeKey !== secondMatch.isWholeKey) {
    if (firstMatch.isWholeKey) {
      return -1;
    }
    return 1;
  }
  if (firstMatch.entry.name.length !== secondMatch.entry.name.length) {
    return firstMatch.entry.name.length - secondMatch.entry.name.length;
  }
  return compareText(firstMatch.entry.name, secondMatch.entry.name);
}

// Every entry that matches the typed text, best first (see matchEntry).
function rankedMatches(entries, typed) {
  const typedKey = answerKey(typed);
  if (typedKey === "" || !Array.isArray(entries)) {
    return [];
  }
  const typedWords = answerWords(typed);
  const editLimit = allowedEdits(typedKey.length);
  const matches = [];
  for (const entry of entries) {
    const match = matchEntry(entry, typedKey, typedWords, editLimit);
    if (match !== null) {
      matches.push(match);
    }
  }
  matches.sort(compareMatches);
  return matches;
}

// Up to `limit` suggestions for what was typed, best first:
//   1. exact key match on a name or alias,
//   2. a name's or alias's key starts with the typed key,
//   3. every typed word is the start of a word in the name or an alias,
//   4. fuzzy: optimal string alignment distance on keys (0 edits up to 4
//      characters, 1 for 5-8, 2 for 9-14, 3 for 15 or more), against the
//      whole key and against a key start about the typed length.
// Ties are broken by fewer mistakes, then shorter name, then code-unit order.
// The order depends only on the list and the typed text, never on any
// prompt's answers.
export function suggest(entries, typed, limit = MAX_SUGGESTIONS) {
  return rankedMatches(entries, typed)
    .slice(0, limit)
    .map((match) => {
      return { name: match.entry.name, alias: aliasTextOf(match.entry, match.keyIndex), level: LEVELS[match.level] };
    });
}

// What Enter (and the time-out) sends for the typed text.
// Returns { name, isStrong }:
//   name      the top suggestion's name, or null when there is none, or when
//             the best level is fuzzy and two names tie there (the same
//             number of mistakes, both whole-key or both not: no auto-pick
//             on a fuzzy tie: guessing between two equally close names
//             would be a coin toss). The caller then sends "".
//   isStrong  true when the pick came from an exact or alias match, a
//             whole-key fuzzy match, or a prefix or words match of at least
//             3 typed characters. The word "the" on its own does not count
//             as 3 characters: it is the start of many names ("The Last
//             Word", "The Huckleberry"), not a name. At 0 seconds the play
//             page sends the pick only when isStrong; otherwise it keeps the
//             last answer sent, so a half-typed name never replaces a good
//             answer.
export function resolve(entries, typed) {
  const matches = rankedMatches(entries, typed);
  if (!matches.length) {
    return { name: null, isStrong: false };
  }
  const top = matches[0];
  if (top.level === 3 && matches.length > 1) {
    const runnerUp = matches[1];
    if (runnerUp.distance === top.distance && runnerUp.isWholeKey === top.isWholeKey) {
      return { name: null, isStrong: false };
    }
  }
  // "The" or "The " alone: answerWords keeps the article when nothing
  // follows it, so it would otherwise look like a 3-letter start.
  const typedWords = answerWords(typed);
  const isArticleOnly = typedWords.length === 1 && typedWords[0] === "the";
  let isStrong = false;
  if (top.level === 0) {
    isStrong = true;
  } else if (top.level === 3) {
    isStrong = top.isWholeKey;
  } else {
    isStrong = answerKey(typed).length >= 3 && !isArticleOnly;
  }
  return { name: top.entry.name, isStrong };
}

// The top bar's search suggestions. As a person types in the search box, a
// list drops down under it with the pages, games, info base entries,
// weapons, armour and Bungie data whose names match, in groups, so one click
// or tap (or the arrow keys and Enter) goes straight to that page. The last
// row always runs the full search, as pressing Enter in the box does.
//
// Everything but Bungie data comes from what this device already holds (the
// game registry and the info base's saved copy), so it shows at once and
// works offline. Bungie data is asked of the server after a short pause in
// the typing, and is simply left out when that fails.
//
// The box and its list follow the ARIA 1.2 combobox pattern: the input keeps
// the keyboard focus all the time, and aria-activedescendant names the
// option that is highlighted.

import { call } from "./api.js";
import { escapeHtml, hydrateIcons } from "./ui.js";
import { navigate, onRoute, pathForView } from "./router.js";
import { showPictures } from "./image-blob.js";
import { perkNamesOf, perkReason } from "./infobase-perks.js";

// Fewer characters than this give no suggestions: one letter matches almost
// everything, so the list would be noise.
const MINIMUM_QUERY_LENGTH = 2;
// The most suggestion rows shown, not counting the "Search everything" row.
const MAX_SUGGESTIONS = 10;
// The groups, in the order they are shown, each with its own most rows.
const GROUPS = [
  { id: "pages", title: "Pages & games", cap: 3 },
  { id: "infobase", title: "Info base", cap: 4 },
  { id: "gear", title: "Weapons & armour", cap: 4 },
  { id: "bungie", title: "Bungie data", cap: 4 },
];

// Bungie data is searched by the server, by name only (match=name): wait
// this long after the last key press, ask for this many rows (more than are
// shown, because repeats and items already listed as weapons or armour are
// dropped), and keep this many replies so that deleting a letter does not
// ask again.
const BUNGIE_DELAY_MILLISECONDS = 250;
const BUNGIE_PAGE_SIZE = 25;
const BUNGIE_REPLIES_KEPT = 40;
// Screen readers hear the number of suggestions once the typing pauses.
const ANNOUNCE_DELAY_MILLISECONDS = 700;
// When the device did not have everything saved yet, the list of what can
// be suggested is built again at most this often.
const INDEX_RETRY_MILLISECONDS = 20000;
// Up to this width the list spans the whole screen under the top bar.
const NARROW_SCREEN_QUERY = "(max-width: 600px)";
// On wider screens the list is at least this wide (or the screen, if less).
const WIDE_LIST_MIN_WIDTH = 380;
// The tallest the list grows on a wide screen, in pixels.
const WIDE_LIST_MAX_HEIGHT = 560;

// What one row of a curated info base table is called, by table name.
const TABLE_LABELS = {
  releases: "Release",
  history: "History",
  lore_timeline: "Lore timeline",
  destinations: "Destination",
  characters: "Character",
  classes: "Class",
  elements: "Element",
  subclasses: "Subclass",
  species: "Species",
  factions: "Faction",
  activities: "Activity",
  bosses: "Boss",
  vendors: "Vendor",
  facts: "Fact",
};
// Info base tabs that are not curated tables of their own: the gear lists
// (indexed separately), Bungie data (asked of the server) and the weekly
// reset page.
const NOT_CURATED_TABLES = new Set(["weapons", "armor", "bungie", "weekly-reset"]);

// The site's own pages, with other words people may type for them.
const SITE_PAGES = [
  { view: "home", name: "Home", aliases: ["Start", "Today in the archive"], iconName: "home" },
  { view: "games", name: "Game gallery", aliases: ["Games", "Play"], iconName: "gamepad" },
  { view: "infobase", name: "Info base", aliases: ["Infobase", "Database"], iconName: "book" },
  { view: "boards", name: "Leaderboards", aliases: ["Boards", "Scores", "High scores"], iconName: "trophy" },
  { view: "party", name: "Play together", aliases: ["Party", "Multiplayer", "Join a party"], iconName: "users" },
  { view: "account", name: "Account", aliases: ["Sign in", "Register", "My questions", "Write a question"], iconName: "user" },
  { view: "patch-notes", name: "Patch notes", aliases: ["What's new", "Changelog", "Updates", "Changes", "Version"], iconName: "patchNotes" },
];
// Other words for some info base tabs, by tab id.
const TAB_ALIASES = {
  "weekly-reset": ["Weekly", "Reset", "This week"],
  bungie: ["Manifest"],
  soundtracks: ["Music", "Songs", "OST", "Composers"],
};

// How well a name matches what was typed. Lower is better, so lists sort by
// it directly: the whole name, the start of the name, the start of a word in
// it, anywhere in it, and last every typed word somewhere in it.
const MATCH_EXACT = 0;
const MATCH_START = 1;
const MATCH_WORD_START = 2;
const MATCH_INSIDE = 3;
const MATCH_ALL_WORDS = 4;
const NO_MATCH = -1;
// A weapon or armour piece found by the name of its exotic perk or catalyst:
// the whole name comes right after whole names of entries, anything less
// after every match in an entry's own name.
const PERK_MATCH_EXACT = 0.5;
const PERK_MATCH_OFFSET = 5;

// Characters that only differ in style, and should match their plain
// versions: curly apostrophes and quotes, and long dashes. Accents are
// separated by normalize("NFD") and then dropped. (js/play/close-up.js and
// js/games/close-up.js drop accents the same way for their own guesses;
// this copy also folds apostrophes, quotes and dashes.)
const APOSTROPHE_PATTERN = /[\u2018\u2019\u201a\u201b\u02bc\u0060\u00b4]/g;
const QUOTE_PATTERN = /[\u201c\u201d\u201e\u201f]/g;
const DASH_PATTERN = /[\u2010-\u2015]/g;
const ACCENT_PATTERN = /[\u0300-\u036f]/g;
const WHITESPACE_PATTERN = /\s/g;
// A letter or digit, in any script: what a word is made of.
const WORD_CHARACTER_PATTERN = /[\p{L}\p{N}]/u;

// The page elements, found once by initSearchSuggest.
let searchInput = null;
let suggestionList = null;
let liveRegion = null;
let topBar = null;
// Watches the page's top level for the update bar coming or going while the
// list is open, as that moves the top bar (and the box) down or up.
let pageObserver = null;
// The kind of pointer ("mouse", "touch" or "pen") last pressed on the list,
// so that choosing a row by touch can put the on-screen keyboard away.
let lastPointerType = "";
// What the last "Search everything" row should do with the typed text.
let searchEverythingHandler = null;

// The list of what can be suggested, built from the device's data: null
// until the first build. { entries, builtAt, isComplete }.
let suggestionIndex = null;
// The build that is running, or null.
let indexBuild = null;
// Set when the info base data changed since the last build.
let isIndexStale = false;
// js/infobase.js, once loaded: its helpers label and link Bungie data rows.
let infobaseModule = null;
// Key for the "Search everything" row when keeping the highlight across a
// redraw (the other rows are matched by their page address).
const SEARCH_ROW_KEY = "search-everything";

// The suggestions on show, the folded text they are for, whether the list
// is open, and which row is highlighted (-1 for none).
let shownSuggestions = [];
let shownQuery = "";
let isListOpen = false;
let highlightedIndex = -1;

// Bungie data replies by folded text, the wait before the next request, and
// a count of requests, so that a late reply for older text is not shown.
const bungieReplies = new Map();
let bungieTimer = null;
let bungieRequestNumber = 0;

// The text last read out, and the wait before the next announcement.
let announcedText = "";
let announceTimer = null;

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

// Text made easy to compare: no accents, lower case, curly apostrophes and
// quotes made straight, long dashes made short, and every kind of space
// made a plain space. null and undefined count as empty text.
function foldText(text) {
  let safeText = "";
  if (text !== null && text !== undefined) {
    safeText = String(text);
  }
  return safeText
    .toLowerCase()
    .normalize("NFD")
    .replace(ACCENT_PATTERN, "")
    .replace(APOSTROPHE_PATTERN, "'")
    .replace(QUOTE_PATTERN, '"')
    .replace(DASH_PATTERN, "-")
    .replace(WHITESPACE_PATTERN, " ");
}

// What was typed, folded, with runs of spaces made one and the ends trimmed.
function foldQuery(text) {
  return foldText(text).replace(/ +/g, " ").trim();
}

// Where the typed text starts a word inside a name (after the first letter,
// which MATCH_START covers), or -1 when it never does.
function findWordStart(foldedName, query) {
  let position = foldedName.indexOf(query, 1);
  while (position !== -1) {
    const previousCharacter = foldedName.charAt(position - 1);
    if (!WORD_CHARACTER_PATTERN.test(previousCharacter)) {
      return position;
    }
    position = foldedName.indexOf(query, position + 1);
  }
  return -1;
}

// How well one folded name matches the folded query (see MATCH_EXACT and
// the rest). queryWords is the query split at its spaces.
function matchStrength(foldedName, query, queryWords) {
  if (foldedName === query) {
    return MATCH_EXACT;
  }
  if (foldedName.startsWith(query)) {
    return MATCH_START;
  }
  if (findWordStart(foldedName, query) !== -1) {
    return MATCH_WORD_START;
  }
  if (foldedName.includes(query)) {
    return MATCH_INSIDE;
  }
  if (queryWords.length > 1) {
    const hasEveryWord = queryWords.every((word) => {
      return foldedName.includes(word);
    });
    if (hasEveryWord) {
      return MATCH_ALL_WORDS;
    }
  }
  return NO_MATCH;
}

// How well an index entry matches: the best of its name and its other names.
function entryStrength(entry, query, queryWords) {
  let bestStrength = matchStrength(entry.foldedName, query, queryWords);
  for (const foldedAlias of entry.foldedAliases) {
    const aliasStrength = matchStrength(foldedAlias, query, queryWords);
    if (aliasStrength !== NO_MATCH && (bestStrength === NO_MATCH || aliasStrength < bestStrength)) {
      bestStrength = aliasStrength;
    }
  }
  return bestStrength;
}

// The exotic perk or catalyst of an entry that matches best, as { strength,
// reason }, or null when none does.
function perkMatch(entry, query, queryWords) {
  let bestMatch = null;
  for (const perk of entry.perks) {
    const nameStrength = matchStrength(perk.foldedName, query, queryWords);
    if (nameStrength === NO_MATCH) {
      continue;
    }
    let strength = nameStrength + PERK_MATCH_OFFSET;
    if (nameStrength === MATCH_EXACT) {
      strength = PERK_MATCH_EXACT;
    }
    if (bestMatch === null || strength < bestMatch.strength) {
      bestMatch = { strength, reason: perk.reason };
    }
  }
  return bestMatch;
}

// How an entry matches what was typed: { strength, foldedName, entry }, or
// null when it does not. One found by an exotic perk or catalyst comes back
// as a copy whose `reason` says so ("perk: Memento Mori").
function matchOfEntry(entry, query, queryWords) {
  const strength = entryStrength(entry, query, queryWords);
  const foundByPerk = perkMatch(entry, query, queryWords);
  if (foundByPerk !== null && (strength === NO_MATCH || foundByPerk.strength < strength)) {
    return {
      strength: foundByPerk.strength,
      foldedName: entry.foldedName,
      entry: { ...entry, reason: foundByPerk.reason },
    };
  }
  if (strength === NO_MATCH) {
    return null;
  }
  return { strength, foldedName: entry.foldedName, entry };
}

// Sorts matches best first: the stronger match, then the shorter name, then
// the alphabet.
function compareMatches(first, second) {
  if (first.strength !== second.strength) {
    return first.strength - second.strength;
  }
  if (first.foldedName.length !== second.foldedName.length) {
    return first.foldedName.length - second.foldedName.length;
  }
  return first.foldedName.localeCompare(second.foldedName);
}

// ---------------------------------------------------------------------------
// The matched part of a name, marked
// ---------------------------------------------------------------------------

// A name folded one character at a time, with where each folded character
// came from in the name as written, so that a match found in the folded text
// can be marked in the name itself (folding can change the length).
function foldWithPositions(name) {
  let folded = "";
  const starts = [];
  const ends = [];
  let position = 0;
  for (const character of name) {
    const foldedCharacter = foldText(character);
    for (let index = 0; index < foldedCharacter.length; index += 1) {
      starts.push(position);
      ends.push(position + character.length);
    }
    folded += foldedCharacter;
    position += character.length;
  }
  return { folded, starts, ends };
}

// The parts of the folded name to mark, as [from, to] pairs: the typed text
// where it matches as a whole (preferring the start of a word), or else each
// typed word where it first appears.
function foldedRangesToMark(foldedName, query, queryWords) {
  let wholeStart = -1;
  if (foldedName.startsWith(query)) {
    wholeStart = 0;
  } else {
    wholeStart = findWordStart(foldedName, query);
  }
  if (wholeStart === -1) {
    wholeStart = foldedName.indexOf(query);
  }
  if (wholeStart !== -1) {
    return [[wholeStart, wholeStart + query.length]];
  }
  const ranges = [];
  for (const word of queryWords) {
    const wordStart = foldedName.indexOf(word);
    if (wordStart !== -1) {
      ranges.push([wordStart, wordStart + word.length]);
    }
  }
  return ranges;
}

// The name as safe HTML, with the parts that match the typed text inside
// <mark>. A name matched only through another name has nothing marked.
function markedNameHtml(name, query, queryWords) {
  const { folded, starts, ends } = foldWithPositions(name);
  const foldedRanges = foldedRangesToMark(folded, query, queryWords);
  // Back to positions in the name as written, in order, overlaps merged.
  const nameRanges = foldedRanges
    .filter(([from, to]) => {
      return to > from;
    })
    .map(([from, to]) => {
      return [starts[from], ends[to - 1]];
    })
    .sort((first, second) => {
      return first[0] - second[0];
    });
  const mergedRanges = [];
  for (const range of nameRanges) {
    const lastRange = mergedRanges[mergedRanges.length - 1];
    if (lastRange !== undefined && range[0] <= lastRange[1]) {
      lastRange[1] = Math.max(lastRange[1], range[1]);
    } else {
      mergedRanges.push([range[0], range[1]]);
    }
  }
  let html = "";
  let position = 0;
  for (const [from, to] of mergedRanges) {
    html += escapeHtml(name.slice(position, from));
    html += `<mark>${escapeHtml(name.slice(from, to))}</mark>`;
    position = to;
  }
  html += escapeHtml(name.slice(position));
  return html;
}

// ---------------------------------------------------------------------------
// The index: everything on the device that can be suggested
// ---------------------------------------------------------------------------

// One thing that can be suggested. group is a GROUPS id; label is the small
// line under the name; iconName is a js/icons.js icon, shown when there is
// no picture or it cannot load; picturePath is a picture token or null.
// perkNames are its exotic perks and catalysts, as perkNamesOf gives them.
function makeEntry({ group, name, aliases = [], label, path, iconName, picturePath = null, perkNames = [] }) {
  const foldedAliases = aliases
    .filter((alias) => {
      return typeof alias === "string" && alias !== "";
    })
    .map(foldQuery);
  const perks = perkNames.map((perkName) => {
    return { foldedName: foldQuery(perkName.name), reason: perkReason(perkName) };
  });
  return { group, name, foldedName: foldQuery(name), foldedAliases, label, path, iconName, picturePath, perks, reason: null };
}

// Text with its first letter made a capital: "hunter" gives "Hunter".
function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// The small line under a weapon or armour piece: "Weapon · Exotic Trace
// Rifle", "Armour · Legendary Hunter Helmet". Missing parts are left out.
function gearLabel(table, row) {
  const parts = [];
  if (typeof row.tier === "string" && row.tier) {
    parts.push(row.tier);
  }
  if (table === "weapons") {
    if (typeof row.weapon_type === "string" && row.weapon_type) {
      parts.push(row.weapon_type);
    }
  } else {
    if (typeof row.class_slug === "string" && row.class_slug) {
      parts.push(capitalise(row.class_slug));
    }
    if (typeof row.armor_type === "string" && row.armor_type) {
      parts.push(row.armor_type);
    }
  }
  let kindText = "Armour";
  if (table === "weapons") {
    kindText = "Weapon";
  }
  if (parts.length === 0) {
    return kindText;
  }
  return `${kindText} · ${parts.join(" ")}`;
}

// The other names of a curated row (a character's aliases), as a list.
function rowAliases(row) {
  if (Array.isArray(row.aliases)) {
    return row.aliases;
  }
  if (typeof row.aliases === "string" && row.aliases) {
    return [row.aliases];
  }
  return [];
}

// Adds the site's pages, the info base's tabs and every game.
function addPageEntries(entries, categories, games) {
  for (const sitePage of SITE_PAGES) {
    entries.push(makeEntry({
      group: "pages",
      name: sitePage.name,
      aliases: sitePage.aliases,
      label: "Page",
      path: pathForView(sitePage.view),
      iconName: sitePage.iconName,
    }));
  }
  for (const [tabId, tabLabel] of categories) {
    let iconName = "book";
    if (tabId === "weekly-reset") {
      iconName = "clock";
    } else if (tabId === "bungie") {
      iconName = "bookOpen";
    }
    let aliases = TAB_ALIASES[tabId];
    if (aliases === undefined) {
      aliases = [];
    }
    entries.push(makeEntry({
      group: "pages",
      name: tabLabel,
      aliases,
      label: "Info base tab",
      path: infobaseModule.buildTablePath(tabId),
      iconName,
    }));
  }
  for (const game of games) {
    entries.push(makeEntry({
      group: "pages",
      name: game.title,
      label: "Game",
      path: `/games/${encodeURIComponent(game.id)}`,
      iconName: "gamepad",
    }));
  }
}

// Adds every row of the curated info base tables. Returns false when the
// tables could not be read (nothing saved and no connection).
async function addCuratedEntries(entries, categories) {
  let tables = null;
  try {
    tables = await infobaseModule.infobaseTables();
  } catch {
    return false;
  }
  for (const [table] of categories) {
    if (NOT_CURATED_TABLES.has(table)) {
      continue;
    }
    const rows = tables[table];
    if (!Array.isArray(rows)) {
      continue;
    }
    let label = TABLE_LABELS[table];
    if (label === undefined) {
      label = "Info base";
    }
    for (const row of rows) {
      if (typeof row.name !== "string" || !row.name || !row.slug) {
        continue;
      }
      entries.push(makeEntry({
        group: "infobase",
        name: row.name,
        aliases: rowAliases(row),
        label,
        path: infobaseModule.buildTablePath(table, row.slug),
        iconName: "book",
        picturePath: infobaseModule.referencePictures(row.bungie).icon,
      }));
    }
  }
  return true;
}

// Adds every weapon and armour piece the info base has saved. Returns false
// when either list is not on the device yet.
async function addGearEntries(entries) {
  let hasBothLists = true;
  for (const table of ["weapons", "armor"]) {
    const rows = await infobaseModule.infobaseGearRows(table);
    if (!Array.isArray(rows)) {
      hasBothLists = false;
      continue;
    }
    let iconName = "armour";
    if (table === "weapons") {
      iconName = "crosshair";
    }
    for (const row of rows) {
      if (typeof row.name !== "string" || !row.name || !row.slug) {
        continue;
      }
      entries.push(makeEntry({
        group: "gear",
        name: row.name,
        label: gearLabel(table, row),
        path: infobaseModule.buildTablePath(table, row.slug),
        iconName,
        picturePath: infobaseModule.referencePictures(row.bungie).icon,
        perkNames: perkNamesOf(row),
      }));
    }
  }
  return hasBothLists;
}

// Builds the index from scratch. Names are folded here, once, so each key
// press only compares text.
//
// The pages and games are known at once, but on a first visit the curated
// tables are still downloading (that can take seconds), so when there is no
// index yet the pages and games are put to use straight away and the rest
// follows when the build ends.
async function buildIndex() {
  const [loadedInfobase, gamesModule] = await Promise.all([import("./infobase.js"), import("./games/index.js")]);
  if (infobaseModule === null) {
    infobaseModule = loadedInfobase;
    listenForInfobaseChanges();
  }
  const categories = infobaseModule.infobaseCategories();
  const entries = [];
  addPageEntries(entries, categories, gamesModule.listGames());
  if (suggestionIndex === null) {
    useIndex({ entries: [...entries], builtAt: Date.now(), isComplete: false });
  }
  const hasTables = await addCuratedEntries(entries, categories);
  const hasGear = await addGearEntries(entries);
  return { entries, builtAt: Date.now(), isComplete: hasTables && hasGear };
}

// Puts an index to use, and redraws the list with it when the list is open.
function useIndex(builtIndex) {
  suggestionIndex = builtIndex;
  if (isListOpen) {
    renderSuggestions();
  }
}

// When the info base saves new tables or gear lists, the index is marked
// out of date, and built again at once if the list is open (which redraws
// it). Set up once, when js/infobase.js is first loaded: before that there
// is no index to go out of date.
//
// News that comes while a build runs is ignored: that build is reading the
// same data, and is often the cause (on a first visit it downloads the
// tables, which fires the event). Counting it would build again, and where
// the browser cannot save (so every build downloads), again and again. A
// gear list that arrives too late for a build leaves the index incomplete,
// which is built again later anyway (INDEX_RETRY_MILLISECONDS).
function listenForInfobaseChanges() {
  document.addEventListener(infobaseModule.INFOBASE_DATA_EVENT, () => {
    if (indexBuild !== null) {
      return;
    }
    isIndexStale = true;
    if (isListOpen) {
      ensureIndex();
    }
  });
}

// True when there is no index yet, the data changed since it was built, or
// it was built before everything was saved and a while has passed.
function needsIndexBuild() {
  if (suggestionIndex === null || isIndexStale) {
    return true;
  }
  return !suggestionIndex.isComplete && Date.now() - suggestionIndex.builtAt > INDEX_RETRY_MILLISECONDS;
}

// Builds the index when it needs building, once at a time, and puts it to
// use (redrawing an open list). Resolves to the index (an older one, or
// null, when the build fails).
function ensureIndex() {
  if (!needsIndexBuild()) {
    return Promise.resolve(suggestionIndex);
  }
  if (indexBuild === null) {
    isIndexStale = false;
    indexBuild = buildIndex().then(
      (builtIndex) => {
        indexBuild = null;
        useIndex(builtIndex);
        return builtIndex;
      },
      (error) => {
        console.warn("search suggestions could not be built:", error);
        indexBuild = null;
        return suggestionIndex;
      },
    );
  }
  return indexBuild;
}

// ---------------------------------------------------------------------------
// Bungie data, from the server
// ---------------------------------------------------------------------------

// Keeps one reply, forgetting the oldest once there are too many.
function rememberBungieReply(query, rows) {
  bungieReplies.delete(query);
  bungieReplies.set(query, rows);
  while (bungieReplies.size > BUNGIE_REPLIES_KEPT) {
    const oldestQuery = bungieReplies.keys().next().value;
    bungieReplies.delete(oldestQuery);
  }
}

// Asks the server for Bungie data named like the typed text, once the
// typing has paused. Skipped offline or when the answer is already kept.
function scheduleBungieSearch(query, typedText) {
  clearTimeout(bungieTimer);
  if (bungieReplies.has(query) || navigator.onLine === false) {
    return;
  }
  bungieTimer = setTimeout(() => {
    searchBungie(query, typedText);
  }, BUNGIE_DELAY_MILLISECONDS);
}

// Fetches one page of Bungie data for the typed text and redraws the list
// if it still shows that text. Failures are quiet: the group is left out.
async function searchBungie(query, typedText) {
  bungieRequestNumber += 1;
  const requestNumber = bungieRequestNumber;
  let rows = [];
  try {
    const address = `/api/infobase?bungie=all&game=all&q=${encodeURIComponent(typedText)}&match=name&size=${BUNGIE_PAGE_SIZE}&page=0`;
    const reply = await call("GET", address, undefined, { timeout: 8000 });
    if (reply !== null && reply !== undefined && Array.isArray(reply.rows)) {
      rows = reply.rows;
    }
  } catch {
    return;
  }
  rememberBungieReply(query, rows);
  if (requestNumber !== bungieRequestNumber || !isListOpen || query !== shownQuery) {
    return;
  }
  renderSuggestions();
}

// The Bungie data rows to suggest for the query: only those whose name
// matches here too (the server's word by word match is looser), without
// items already suggested by name in another group (a weapon is listed
// once, as the info base's weapon), and one per name, kind and game.
function bungieSuggestions(query, queryWords, namesShown) {
  const rows = bungieReplies.get(query);
  if (rows === undefined || infobaseModule === null) {
    return [];
  }
  const matches = [];
  const keysSeen = new Set();
  for (const entry of rows) {
    if (typeof entry.name !== "string" || !entry.name) {
      continue;
    }
    const foldedName = foldQuery(entry.name);
    const strength = matchStrength(foldedName, query, queryWords);
    if (strength === NO_MATCH) {
      continue;
    }
    if (entry.kind === "items" && namesShown.has(foldedName)) {
      continue;
    }
    const kindLabel = infobaseModule.bungieKindLabel(entry);
    const gameText = String(entry.game).toUpperCase();
    const key = `${foldedName}|${kindLabel}|${gameText}`;
    if (keysSeen.has(key)) {
      continue;
    }
    keysSeen.add(key);
    matches.push({
      strength,
      foldedName,
      entry: {
        group: "bungie",
        name: entry.name,
        label: `Bungie data · ${kindLabel} · ${gameText}`,
        path: infobaseModule.buildBungieEntryPath(entry.kind, entry.game, entry.hash),
        iconName: "bookOpen",
        picturePath: entry.icon,
      },
    });
  }
  return matches.sort(compareMatches);
}

// ---------------------------------------------------------------------------
// Choosing what to show
// ---------------------------------------------------------------------------

// The suggestions for a folded query, grouped, in GROUPS order.
//
// The rule: every group keeps its best few matches (its cap). If together
// that is more than MAX_SUGGESTIONS, rows are dropped one at a time from the
// group whose last row is the weakest match, so whole names and the starts
// of names win over matches in the middle; on a tie the later group gives
// way first. Bungie data items that repeat a name already listed under the
// info base or weapons and armour are left out.
function chooseSuggestions(query) {
  const queryWords = query.split(" ");
  const matchesByGroup = {};
  for (const group of GROUPS) {
    matchesByGroup[group.id] = [];
  }
  if (suggestionIndex !== null) {
    for (const entry of suggestionIndex.entries) {
      const match = matchOfEntry(entry, query, queryWords);
      if (match !== null) {
        matchesByGroup[entry.group].push(match);
      }
    }
  }
  const keptByGroup = {};
  const namesShown = new Set();
  for (const group of GROUPS) {
    if (group.id === "bungie") {
      continue;
    }
    keptByGroup[group.id] = matchesByGroup[group.id].sort(compareMatches).slice(0, group.cap);
    if (group.id !== "pages") {
      for (const match of keptByGroup[group.id]) {
        namesShown.add(match.foldedName);
      }
    }
  }
  const bungieGroup = GROUPS.find((group) => {
    return group.id === "bungie";
  });
  keptByGroup.bungie = bungieSuggestions(query, queryWords, namesShown).slice(0, bungieGroup.cap);

  let total = 0;
  for (const group of GROUPS) {
    total += keptByGroup[group.id].length;
  }
  while (total > MAX_SUGGESTIONS) {
    let weakestGroupId = null;
    let weakestStrength = -1;
    for (const group of GROUPS) {
      const kept = keptByGroup[group.id];
      if (kept.length === 0) {
        continue;
      }
      const lastStrength = kept[kept.length - 1].strength;
      if (lastStrength >= weakestStrength) {
        weakestStrength = lastStrength;
        weakestGroupId = group.id;
      }
    }
    keptByGroup[weakestGroupId].pop();
    total -= 1;
  }

  const suggestions = [];
  for (const group of GROUPS) {
    for (const match of keptByGroup[group.id]) {
      suggestions.push(match.entry);
    }
  }
  return suggestions;
}

// ---------------------------------------------------------------------------
// Drawing the list
// ---------------------------------------------------------------------------

// The id of the option element at a position in the list.
function optionId(index) {
  return `topSuggestOption-${index}`;
}

// One option row: its icon (with the Bungie picture over it, where there is
// one), its name with the matched part marked, and its small label, after
// the exotic perk it was found by, if any. The hidden comma makes screen
// readers pause between the name and the label.
function optionHtml(suggestion, index, query, queryWords) {
  let pictureHtml = "";
  if (suggestion.picturePath) {
    pictureHtml = infobaseModule.bungieImageHtml(suggestion.picturePath, "topsuggest-picture");
  }
  let reasonHtml = "";
  if (suggestion.reason) {
    reasonHtml = `${markedNameHtml(suggestion.reason, query, queryWords)} · `;
  }
  return `
    <div class="topsuggest-option" role="option" id="${optionId(index)}" aria-selected="false" data-suggestion-index="${index}">
      <span class="topsuggest-icon" aria-hidden="true"><span data-icon="${escapeHtml(suggestion.iconName)}"></span>${pictureHtml}</span>
      <span class="topsuggest-text">
        <span class="topsuggest-name">${markedNameHtml(suggestion.name, query, queryWords)}</span><span class="visually-hidden">, </span>
        <span class="topsuggest-label">${reasonHtml}${escapeHtml(suggestion.label)}</span>
      </span>
    </div>`;
}

// The last row: the full search, as Enter in the box does.
function searchRowHtml(index, typedText) {
  return `
    <div class="topsuggest-option topsuggest-search" role="option" id="${optionId(index)}" aria-selected="false" data-suggestion-index="${index}">
      <span class="topsuggest-icon" aria-hidden="true"><span data-icon="search"></span></span>
      <span class="topsuggest-text">
        <span class="topsuggest-name">Search everything for <strong>\u201c${escapeHtml(typedText)}\u201d</strong></span><span class="visually-hidden">, </span>
        <span class="topsuggest-label">Bungie data, every kind</span>
      </span>
    </div>`;
}

// The key a row is known by when keeping the highlight across a redraw: its
// page address, or SEARCH_ROW_KEY for the last row, which has none.
function highlightKey(suggestion) {
  if (suggestion.path === null) {
    return SEARCH_ROW_KEY;
  }
  return suggestion.path;
}

// Works out and draws the suggestions for the text in the box, keeping the
// highlighted row when it is still in the list (the "Search everything" row
// always is), and opens the list.
function renderSuggestions() {
  const typedText = searchInput.value.trim();
  const query = foldQuery(typedText);
  const queryWords = query.split(" ");
  let previousKey = null;
  if (highlightedIndex >= 0 && highlightedIndex < shownSuggestions.length) {
    previousKey = highlightKey(shownSuggestions[highlightedIndex]);
  }

  const suggestions = chooseSuggestions(query);
  // The search row has no path: choosing it runs the full search.
  suggestions.push({ group: null, name: typedText, label: "", path: null, iconName: "search", picturePath: null });
  shownSuggestions = suggestions;
  shownQuery = query;

  let html = "";
  let index = 0;
  for (const group of GROUPS) {
    let groupOptionsHtml = "";
    while (index < suggestions.length && suggestions[index].group === group.id) {
      groupOptionsHtml += optionHtml(suggestions[index], index, query, queryWords);
      index += 1;
    }
    if (groupOptionsHtml) {
      const headingId = `topSuggestGroup-${group.id}`;
      html += `
        <div class="topsuggest-group" role="group" aria-labelledby="${headingId}">
          <div class="topsuggest-heading" role="presentation" id="${headingId}">${escapeHtml(group.title)}</div>
          ${groupOptionsHtml}
        </div>`;
    }
  }
  html += searchRowHtml(suggestions.length - 1, typedText);
  suggestionList.innerHTML = html;
  hydrateIcons(suggestionList);
  showPictures(suggestionList);

  let newHighlight = -1;
  if (previousKey !== null) {
    newHighlight = suggestions.findIndex((suggestion) => {
      return highlightKey(suggestion) === previousKey;
    });
  }
  openList();
  setHighlight(newHighlight);
  scheduleAnnouncement(suggestions.length - 1);
}

// Marks one row highlighted (or none, for -1), names it to assistive
// technology through aria-activedescendant and scrolls it into view.
function setHighlight(index) {
  highlightedIndex = index;
  const options = suggestionList.querySelectorAll('[role="option"]');
  options.forEach((optionElement, optionIndex) => {
    optionElement.setAttribute("aria-selected", String(optionIndex === index));
  });
  if (index < 0 || index >= options.length) {
    searchInput.removeAttribute("aria-activedescendant");
    return;
  }
  searchInput.setAttribute("aria-activedescendant", optionId(index));
  options[index].scrollIntoView({ block: "nearest" });
}

// Moves the highlight one row down (step 1) or up (step -1), wrapping round
// at either end. With nothing highlighted, down goes to the first row and
// up to the last.
function moveHighlight(step) {
  const count = shownSuggestions.length;
  if (count === 0) {
    return;
  }
  let nextIndex = 0;
  if (highlightedIndex === -1) {
    if (step < 0) {
      nextIndex = count - 1;
    }
  } else {
    nextIndex = (highlightedIndex + step + count) % count;
  }
  setHighlight(nextIndex);
}

// Puts the list under the search box. On a phone it spans the screen under
// the top bar; either way it is no taller than the space left above the
// on-screen keyboard (the visual viewport), and scrolls inside. The list is
// placed in page coordinates, so it scrolls away with the top bar.
function placeList() {
  const inputBox = searchInput.getBoundingClientRect();
  const pageWidth = document.documentElement.clientWidth;
  const isNarrow = window.matchMedia(NARROW_SCREEN_QUERY).matches;
  let top = inputBox.bottom + 6;
  let left = inputBox.left;
  let width = Math.max(inputBox.width, Math.min(WIDE_LIST_MIN_WIDTH, pageWidth - 16));
  if (isNarrow) {
    top = topBar.getBoundingClientRect().bottom;
    left = 0;
    width = pageWidth;
  } else if (left + width > pageWidth - 8) {
    left = Math.max(8, pageWidth - 8 - width);
  }
  let visibleBottom = window.innerHeight;
  if (window.visualViewport) {
    visibleBottom = window.visualViewport.offsetTop + window.visualViewport.height;
  }
  let maxHeight = Math.max(160, visibleBottom - top - 8);
  if (!isNarrow) {
    maxHeight = Math.min(maxHeight, WIDE_LIST_MAX_HEIGHT);
  }
  suggestionList.style.top = `${Math.round(top + window.scrollY)}px`;
  suggestionList.style.left = `${Math.round(left + window.scrollX)}px`;
  suggestionList.style.width = `${Math.round(width)}px`;
  suggestionList.style.maxHeight = `${Math.round(maxHeight)}px`;
}

// Re-places the list while it is open, when the window or the visual
// viewport (an on-screen keyboard) changes size.
function placeListIfOpen() {
  if (isListOpen) {
    placeList();
  }
}

// Shows the list and says so on the search box. While it is open, the
// update bar coming or going (it is added to and removed from the top of
// the page, and moves the top bar) puts the list in its new place.
function openList() {
  if (!isListOpen) {
    isListOpen = true;
    suggestionList.hidden = false;
    searchInput.setAttribute("aria-expanded", "true");
    if (pageObserver !== null) {
      pageObserver.observe(document.body, { childList: true });
    }
  }
  placeList();
}

// Hides the list, forgets the highlight and stops any pending Bungie search.
function closeList() {
  clearTimeout(bungieTimer);
  clearTimeout(announceTimer);
  announcedText = "";
  if (liveRegion !== null) {
    liveRegion.textContent = "";
  }
  if (!isListOpen) {
    return;
  }
  isListOpen = false;
  highlightedIndex = -1;
  if (pageObserver !== null) {
    pageObserver.disconnect();
  }
  suggestionList.hidden = true;
  searchInput.setAttribute("aria-expanded", "false");
  searchInput.removeAttribute("aria-activedescendant");
}

// Tells screen reader users how many suggestions there are, once the typing
// pauses, and only when the number changed.
function scheduleAnnouncement(count) {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    if (!isListOpen) {
      return;
    }
    let text = `${count} suggestions. Use the up and down arrows to choose one.`;
    if (count === 0) {
      text = "No suggestions. Press Enter to search everything.";
    } else if (count === 1) {
      text = "1 suggestion. Use the up and down arrows to choose it.";
    }
    if (text !== announcedText) {
      announcedText = text;
      liveRegion.textContent = text;
    }
  }, ANNOUNCE_DELAY_MILLISECONDS);
}

// Shows suggestions for whatever is in the box now, or closes the list when
// there is too little text. Builds the index first when needed, and draws
// again once it is ready.
function refreshSuggestions() {
  const typedText = searchInput.value.trim();
  const query = foldQuery(typedText);
  // Too little text, or a dialog is open over the page (the box can still
  // be reached with Tab, but a list under the dialog could not be seen).
  if (query.length < MINIMUM_QUERY_LENGTH || document.body.classList.contains("modal-open")) {
    closeList();
    return;
  }
  if (query !== shownQuery) {
    highlightedIndex = -1;
  }
  // The build redraws the open list itself when it is ready.
  if (needsIndexBuild()) {
    ensureIndex();
  }
  renderSuggestions();
  scheduleBungieSearch(query, typedText);
}

// ---------------------------------------------------------------------------
// Choosing a suggestion
// ---------------------------------------------------------------------------

// Goes to a suggestion's page, or runs the full search for the last row,
// and closes the list. When the row was chosen by touch (or a pen), the box
// also loses focus, so a phone's on-screen keyboard goes away. Chosen with
// the keyboard or a mouse, the box keeps the focus, so a dialog the choice
// opens hands the focus back to the box when it closes.
function chooseSuggestion(index, { isTouch = false } = {}) {
  const suggestion = shownSuggestions[index];
  if (suggestion === undefined) {
    return;
  }
  const typedText = searchInput.value.trim();
  closeList();
  if (isTouch) {
    searchInput.blur();
  }
  if (suggestion.path === null) {
    if (typeof searchEverythingHandler === "function") {
      searchEverythingHandler(typedText);
    }
    return;
  }
  navigate(suggestion.path);
}

// The search box's keys: the arrows move the highlight, Enter opens the
// highlighted row (with none highlighted, the form's own search runs),
// Escape closes the list and Tab closes it on the way out.
function handleKeyDown(event) {
  if (event.isComposing) {
    return;
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    if (!isListOpen) {
      refreshSuggestions();
      // Too little text: the keys keep their usual meaning in the box.
      if (!isListOpen) {
        return;
      }
      // Alt + Down only opens the list, as in a select box.
      if (event.altKey) {
        event.preventDefault();
        return;
      }
    }
    event.preventDefault();
    if (event.key === "ArrowDown") {
      moveHighlight(1);
    } else {
      moveHighlight(-1);
    }
    return;
  }
  if (event.key === "Enter") {
    if (isListOpen && highlightedIndex >= 0) {
      event.preventDefault();
      chooseSuggestion(highlightedIndex);
    }
    return;
  }
  if (event.key === "Escape") {
    // The first Escape closes the list; the next one clears the box, as a
    // search box does on its own. While the list is open the key goes no
    // further, so it does not also close a dialog (js/app.js closes the top
    // dialog on any Escape).
    if (isListOpen) {
      event.preventDefault();
      event.stopPropagation();
      closeList();
    }
    return;
  }
  if (event.key === "Tab") {
    closeList();
  }
}

// Sets the suggestions up on the top bar's search box. onSearchEverything
// receives the typed text when the last row ("Search everything") is chosen.
// Call once when the page boots.
export function initSearchSuggest({ onSearchEverything }) {
  searchInput = document.getElementById("topSearchInput");
  topBar = document.querySelector(".topbar");
  if (searchInput === null || topBar === null) {
    return;
  }
  searchEverythingHandler = onSearchEverything;

  suggestionList = document.createElement("div");
  suggestionList.id = "topSuggestList";
  suggestionList.className = "topsuggest";
  suggestionList.setAttribute("role", "listbox");
  suggestionList.setAttribute("aria-label", "Search suggestions");
  suggestionList.hidden = true;
  document.body.appendChild(suggestionList);

  liveRegion = document.createElement("div");
  liveRegion.className = "visually-hidden";
  liveRegion.setAttribute("role", "status");
  liveRegion.setAttribute("aria-live", "polite");
  document.body.appendChild(liveRegion);

  searchInput.setAttribute("role", "combobox");
  searchInput.setAttribute("aria-autocomplete", "list");
  searchInput.setAttribute("aria-expanded", "false");
  searchInput.setAttribute("aria-controls", suggestionList.id);

  // The index is built the first time the box is used, not on page load.
  searchInput.addEventListener("focus", () => {
    ensureIndex();
  });
  searchInput.addEventListener("input", refreshSuggestions);
  // Clicking into a box that already holds text shows its suggestions again
  // (focus alone does not, so focus coming back from a dialog stays quiet).
  searchInput.addEventListener("click", () => {
    if (!isListOpen) {
      refreshSuggestions();
    }
  });
  searchInput.addEventListener("keydown", handleKeyDown);
  // Clicking or tapping anywhere else moves the focus away, which closes it.
  searchInput.addEventListener("blur", closeList);

  // Pressing on the list must not take the focus from the box, or the list
  // would close before the click lands. The kind of pointer is noted for
  // the click that follows.
  suggestionList.addEventListener("pointerdown", (event) => {
    lastPointerType = event.pointerType;
  });
  suggestionList.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });
  suggestionList.addEventListener("click", (event) => {
    const optionElement = event.target.closest('[role="option"]');
    if (optionElement === null) {
      return;
    }
    const isTouch = lastPointerType === "touch" || lastPointerType === "pen";
    lastPointerType = "";
    chooseSuggestion(Number(optionElement.dataset.suggestionIndex), { isTouch });
  });
  // A Bungie picture that cannot load (offline, or gone) is removed, which
  // leaves the site's own icon underneath showing. The picture-error event
  // comes from js/image-blob.js and bubbles up to the list.
  suggestionList.addEventListener(
    "picture-error",
    (event) => {
      const failedElement = event.target;
      if (failedElement instanceof HTMLImageElement) {
        failedElement.remove();
      }
    },
    true,
  );

  // The open list follows the box when the window, the visual viewport (an
  // on-screen keyboard) or the top of the page (the update bar) changes.
  window.addEventListener("resize", placeListIfOpen);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", placeListIfOpen);
  }
  if (typeof MutationObserver === "function") {
    pageObserver = new MutationObserver(placeListIfOpen);
  }
  // Going to another page, by any means, closes the list.
  onRoute(closeList);
}

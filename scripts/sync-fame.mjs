#!/usr/bin/env node
// Works out a "wiki fame" score for every answer Destinillion can use, from
// the two big Destiny wikis (Destinypedia and the Destiny Fandom wiki), so
// the game's starting rarity guess knows that Gjallarhorn, Thorn, Oryx and
// the Vault of Glass are famous and a little-known Legendary is not.
//
//   node scripts/sync-fame.mjs [--dry-run] [--write] [--out file.json]
//                              [--csv file.csv] [--cache folder]
//
//   --dry-run   the default: reads the info base and the wikis, writes the
//               scores to a JSON file (and a CSV file with --csv), and never
//               writes to the database
//   --write     also upserts the scores into destinycorridors_fame, then
//               deletes rows this run did not write (answers renamed or
//               deleted since). Needs
//               migrations/012_destinycorridors_fame.sql to have been run
//   --out       where the JSON file goes (default: fame.json in the system's
//               temporary folder)
//   --csv       also write a CSV file: kind, slug, name, wiki_title,
//               backlinks, page_bytes, fame
//   --cache     keep every wiki reply in this folder and reuse it on the next
//               run, so trying the script again does not ask the wikis again
//
// Environment (never commit real values):
//   SUPABASE_URL          e.g. https://abcd1234.supabase.co
//   SUPABASE_SERVICE_KEY  the service role key (server side only)
//
// Only read-only GET requests go to the info base, except the upsert with
// --write. The wikis are asked politely: one request at a time, at most two a
// second across both wikis, a plain User-Agent, maxlag, and waits that grow
// on HTTP 429 and 5xx.
//
// THE FORMULA
//
// For each wiki, each answer is matched to its article(s) (see "Matching"
// below). Two numbers are read: backlinks, how many other articles (the main
// namespace only) link to the answer's page(s), counting each linking article
// once even when it links to two versions of the page or through a redirect
// ("Zavala" for "Commander Zavala"), and leaving out links that come from
// navigation boxes (a box listing every Exotic weapon gives
// each of them a link from every Exotic weapon page, famous or not; see
// countBacklinks); and page bytes, the length of the longest matched page.
//
// Backlinks are spread very unevenly (a famous Exotic has hundreds, an
// ordinary Legendary a handful), so they are compared on a log scale:
//
//   linkScore = ln(1 + backlinks)
//   sizeScore = ln(1 + page_bytes / 1000)
//
// Within one kind (weapons, armor, characters ...) and one wiki, each score is
// turned into 0..1. Links: the kind's 5th percentile (the links that almost
// every page of the kind gets from navigation boxes and lists) counts as 0 and
// the kind's highest counts as 1, clamped. Size: divided by the kind's
// highest. The wiki's score mixes them, mostly links:
//
//   wikiScore = 0.8 * linkPart + 0.2 * sizePart
//
// Destinypedia is the main source: its articles are long and well linked,
// while the Fandom wiki's pages for gear and newer content are often stubs
// whose few links come from lists. Averaging the two let a weak Fandom page
// pull a famous answer down (Wish-Ender below Wish-Keeper) and let Fandom-only
// Destiny 1 Legendaries rank above Vex Mythoclast. So the Fandom score is
// used only for an answer Destinypedia has no page for, and then at half
// weight. Any page still beats no page:
//
//   fame = 0.1 + 0.9 * destinypediaScore          Destinypedia has a page
//   fame = 0.1 + 0.9 * 0.5 * fandomScore          only the Fandom wiki has one
//   fame = 0.05                                   neither wiki has one
//                                                 (source 'none')
//
// An answer with no page on either wiki is in the JSON and CSV files (to
// look through), but --write never stores it: no page found is more often a
// gap in the wikis or in the matching (a renamed playlist, a disambiguation
// page) than a sign the answer is obscure, so the game treats it as unknown
// and gives it the median fame of its kind (withMedianFame in
// main-site/api/_lib/destinillion.js), as it does an answer added since the
// last run.
//
// source still says which wikis had a page ('both', 'destinypedia',
// 'fandom'), and backlinks adds both wikis' counts, for reading the table.
//
// Fame compares answers of the same kind only: 0.8 for a weapon and 0.8 for
// a character are not the same amount of fame.
//
// MATCHING
//
// Every answer is looked up under a few titles, in order, stopping at the
// first that gives a matching page: the Destinypedia page in the row's
// source_urls (hand-picked, so trusted), the name itself, the name without
// "The", the part before a comma ("Atheon, Time's Conflux"), the parts of a
// parenthesis ("Eliksni (Fallen)"), the name without a title word, the
// stored aliases, and a place's name before "of the" ("The Pale Heart").
// Each of those is also tried as the wiki spells it with accents
// ("Savathun's Throne World" finds "Savathûn's Throne World"). Redirects are
// followed. A page counts only when its categories fit the kind (a weapon
// page is in a weapon category, a raid page in "Raids" and so on) and none
// marks it as something else (a Crucible map for an activity, an emblem or
// shader for gear); disambiguation pages never count. A source_url page
// whose categories do not fit is trusted only when it has no categories at
// all. So an everyday word
// such as "Truth" or "Hush" is matched to the weapon's page only when the
// page really is about the weapon. Versions of the same thing, such as
// "Gjallarhorn (Year 1)" or "Thorn (Destiny 2)", are found by listing every
// article on each wiki and taking those whose title is the matched name plus a
// bracketed note, when their categories fit the kind too; their backlinks are
// counted together, except a version whose note names a kind ("Salvage
// (activity)") when the plain title already fits: that is another thing with
// the same name. A page whose bracketed note names something else ("Titan
// (class)", "Ikora Rey (Fortnite)") never counts (see VERSION_NOTE_KINDS).
//
// Supers are scored too, but Destinypedia's Destiny 2 Super pages are stubs
// (Well of Radiance has 7 links), so their fame leans to Destiny 1: the game
// leaves Supers out when it uses fame (FAME_KINDS in
// main-site/js/games/destinillion-prompts.js).
//
// Needs Node 20 or newer. No dependencies.

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SUPER_MERGE, TITLE_WORDS, answerKey, textOf } from "../main-site/js/games/destinillion-names.js";

// The wikis, in the order their titles are preferred for wiki_title.
const WIKIS = [
  { id: "destinypedia", apiUrl: "https://www.destinypedia.com/api.php", pageHost: "www.destinypedia.com" },
  { id: "fandom", apiUrl: "https://destiny.fandom.com/api.php", pageHost: "destiny.fandom.com" },
];

// Says who is asking, with no personal details, as the wikis ask of scripts.
// The site's public address is the contact (the MediaWiki API etiquette
// asks scripts to give one, so a wiki's admins can reach the operator).
export const USER_AGENT = "DestinyCorridorsTrivia/1.0 (+https://corridors.uwuapps.org; fan trivia site)";

// At least this long between two wiki requests (both wikis together), so at
// most two requests a second.
const MILLISECONDS_BETWEEN_REQUESTS = 550;

// MediaWiki takes at most 50 titles in one request (for normal users).
const TITLES_PER_REQUEST = 50;

// The info base is read this many rows at a time.
const PAGE_SIZE = 1000;

// The database is written this many rows at a time.
const WRITE_BATCH_SIZE = 500;

// A template linking to at least this many matched pages is taken to be a
// navigation box, and links from the articles showing it are not counted
// (see countBacklinks). Two, not more: Destinypedia's box of Legendary armour
// links to only two answers (the Exotics are in other boxes), but it put the
// rocket launcher Haliaetus at the top of every weapon, through a Destiny 1
// armour piece of the same name, when it was let through.
const NAVBOX_MINIMUM_ANSWERS = 2;

// The score parts, as explained at the top of the file. OTHER_WIKI_SHARE is
// the weight of the Fandom score when Destinypedia has no page.
const LINK_SHARE = 0.8;
const SIZE_SHARE = 0.2;
const FOUND_FLOOR = 0.1;
const MISSING_FAME = 0.05;
const LINK_FLOOR_PERCENTILE = 0.05;
const OTHER_WIKI_SHARE = 0.5;

// The columns read from each info base table: only what matching needs.
const TABLE_COLUMNS = {
  weapons: ["slug", "name", "games", "tier"],
  armor: ["slug", "name", "games", "tier"],
  characters: ["slug", "name", "games", "aliases", "source_urls"],
  bosses: ["slug", "name", "games", "source_urls"],
  activities: ["slug", "name", "games", "kind", "source_urls"],
  destinations: ["slug", "name", "games", "source_urls"],
  releases: ["slug", "name", "games", "kind", "source_urls"],
  subclasses: ["slug", "name", "games", "supers", "source_urls"],
  factions: ["slug", "name", "games", "source_urls"],
  species: ["slug", "name", "games", "source_urls"],
};

// The kinds scored, in output order. "supers" is not a table: it is the
// Super names inside subclasses rows. Vendors, classes, elements, the lore
// timeline and history are left out: Destinillion never asks for them as
// answers (see KIND_TABLES in main-site/js/games/destinillion-names.js).
const KINDS = [
  "weapons", "armor", "characters", "bosses", "activities", "destinations",
  "releases", "subclasses", "supers", "factions", "species",
];

// Words that, found in one of a page's category names (lower case), show
// the page is about something of this kind. A page is matched to an answer
// only when at least one of its categories has one of these words.
const KIND_CATEGORY_WORDS = {
  weapons: [
    "weapon", "rifle", "hand cannon", "launcher", "shotgun", "sword", "bows", "sidearm",
    "submachine", "glaive", "machine gun", "exotic", "legendary",
  ],
  armor: [
    "armor", "armour", "helmet", "gauntlet", "chest", "leg ", "legs", "boots", "cloak",
    "bond", "titan mark", "exotic",
  ],
  characters: [
    "character", "people", "human", "awoken", "exo", "guardian", "citizen", "vendor", "npc",
    "deceased", "eliksni", "fallen", "hive", "vex", "cabal", "taken", "scorn", "ahamkara",
    "individual", "member", "vanguard", "hunter", "titan", "warlock", "ghost", "lightbearer",
    "disciple", "god", "witness", "nine", "speaker", "consensus", "faction leader", "mind",
    "worm", "machine", "rasputin", "traveler", "entit",
  ],
  bosses: [
    "boss", "enem", "hive", "vex", "cabal", "fallen", "eliksni", "taken", "scorn", "character",
    "ultra", "deceased", "god", "disciple", "mind", "worm", "ahamkara", "dreg", "knight",
    "wizard", "ogre", "captain", "baron", "kell", "servitor", "walker", "machine", "rasputin",
    "guardian", "lightbearer", "people", "awoken", "human", "exo",
  ],
  activities: [
    "raid", "dungeon", "strike", "crucible", "game mode", "mode", "activit", "playlist",
    "gambit", "event", "nightfall", "pvp", "pve", "trials", "iron banner", "arena",
    "competitive", "patrol", "public", "mission", "quest", "endgame",
  ],
  destinations: [
    "location", "destination", "planet", "moon", "patrol", "social", "world", "region",
    "place", "area", "city", "zone", "planetoid", "dimension", "ship", "station", "asteroid",
  ],
  releases: [
    "expansion", "season", "episode", "game", "release", "dlc", "downloadable", "content",
    "product", "year", "update",
  ],
  subclasses: ["subclass", "abilit", "light", "darkness", "stasis", "strand", "prismatic"],
  supers: ["super", "abilit", "subclass"],
  factions: [
    "faction", "organi", "group", "house", "brood", "legion", "cult", "order", "clan",
    "vanguard", "consensus", "eliksni", "fallen", "hive", "vex", "cabal", "taken", "scorn",
    "military", "government", "religion", "collective",
  ],
  species: [
    "species", "race", "enem", "lifeform", "life form", "creature", "alien", "being",
    "entit", "sentient", "fauna",
  ],
};

// A category that marks a page as a disambiguation page (never matched).
const DISAMBIGUATION_PATTERN = /disambiguation/i;

// Categories that show a page is about something else, even when another of
// its categories fits the kind: a Crucible map is not an activity ("Pantheon"
// the map, not the boss rush), and an emblem, shader, ornament, ship or
// sparrow is not gear ("Emperor's Envy" the emblem, not the weapon).
const COSMETIC_CATEGORY_PATTERN = /\b(emblems?|shaders?|ornaments?|ships?|sparrows?)\b/;
const OTHER_THING_CATEGORY_PATTERNS = {
  activities: /\bmaps?\b/,
  weapons: COSMETIC_CATEGORY_PATTERN,
  armor: COSMETIC_CATEGORY_PATTERN,
};

// Bracketed notes at the end of a wiki title that say what the page is
// about, and the kinds such a page may be matched to. A page whose note is
// listed here is never matched to an answer of another kind, even when its
// categories fit or a row's source_url leads to it: Destinypedia's "Titan"
// leads to "Titan (class)", which must not count for the moon Titan, and
// "Ikora Rey (Fortnite)" or "House of Wolves (Quest)" are other things with
// the same name. An empty list means no kind at all. Notes not listed here
// ("Year 1", "Destiny 2", "Exotic" ...) are left to the category check.
const VERSION_NOTE_KINDS = {
  "fortnite": [],
  "emblem": [],
  "shader": [],
  "map": [],
  "quest": [],
  "class": [],
  "franchise": [],
  "hunter": ["armor"],
  "titan": ["armor"],
  "warlock": ["armor"],
  "moon": ["destinations"],
  "planet": ["destinations"],
  "region": ["destinations"],
  "location": ["destinations"],
  "destination": ["destinations"],
  "ship": ["destinations"],
  "raid": ["activities"],
  "strike": ["activities"],
  "dungeon": ["activities"],
  "mission": ["activities"],
  "activity": ["activities"],
  "expansion": ["releases"],
  "dlc": ["releases"],
  "house": ["factions"],
  "faction": ["factions"],
  "corporation": ["factions"],
  "subclass": ["subclasses"],
  "weapon": ["weapons"],
  "character": ["characters", "bosses"],
};

// ---------------------------------------------------------------------------
// Arguments and environment
// ---------------------------------------------------------------------------

const commandLineArguments = process.argv.slice(2);
const isWriting = commandLineArguments.includes("--write");

// The value that follows an option ("--out file.json"), or the given default
// when the option is not there.
function optionValue(optionName, defaultValue) {
  const optionIndex = commandLineArguments.indexOf(optionName);
  if (optionIndex === -1) {
    return defaultValue;
  }
  const value = commandLineArguments[optionIndex + 1];
  if (value === undefined || value.startsWith("--")) {
    console.error(`${optionName} needs a value.`);
    process.exit(1);
  }
  return value;
}

const outputJsonPath = optionValue("--out", path.join(os.tmpdir(), "fame.json"));
const outputCsvPath = optionValue("--csv", null);
const cacheFolder = optionValue("--cache", null);

let supabaseUrlSetting = process.env.SUPABASE_URL;
if (supabaseUrlSetting === null || supabaseUrlSetting === undefined) {
  supabaseUrlSetting = "";
}
const supabaseUrl = supabaseUrlSetting.replace(/\/+$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_KEY;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// Waits for the given number of milliseconds.
function sleep(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// Splits a list into lists of at most `size` items.
function chunksOf(items, size) {
  const chunks = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

// A wiki title as the wiki stores it: underscores as spaces, no spaces at the
// ends or doubled, the first letter in capitals.
function normalTitle(text) {
  const spaced = textOf(text).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  if (spaced === "") {
    return "";
  }
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

// Whether MediaWiki would accept the text as a page title: not empty, not
// too long, and none of the characters titles may not hold.
function isValidTitle(title) {
  if (title === "" || title.length > 250) {
    return false;
  }
  return !/[#<>[\]{}|]/.test(title);
}

// The title with a trailing bracketed note taken off: "Thorn (Destiny 2)"
// gives "Thorn". Lower case, for comparing.
function baseTitleKey(title) {
  return title.replace(/\s*\([^()]*\)\s*$/, "").trim().toLowerCase();
}

// A slug made from a name, for Supers, which have no slug of their own:
// "Golden Gun" gives "golden-gun".
function slugOf(name) {
  return slugWords(name).join("-");
}

// The words of a name, lower case, letters and digits only, accents dropped.
// Unlike answerWords in destinillion-names.js, a leading "the" is kept: these
// words make stored slugs, which must not change.
function slugWords(text) {
  let cleaned = textOf(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  cleaned = cleaned.replace(/['’‘"“”`]/g, "");
  cleaned = cleaned.replace(/&/g, " and ");
  cleaned = cleaned.replace(/[^a-z0-9]+/g, " ").trim();
  if (cleaned === "") {
    return [];
  }
  return cleaned.split(" ");
}

// The value at a given fraction (0..1) of the way through a sorted list of
// numbers, or 0 for an empty list.
function percentileOf(sortedNumbers, fraction) {
  if (!sortedNumbers.length) {
    return 0;
  }
  const position = Math.floor(fraction * (sortedNumbers.length - 1));
  return sortedNumbers[position];
}

// Keeps a number between 0 and 1.
function clampToUnit(value) {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

// ---------------------------------------------------------------------------
// HTTP with polite retries
// ---------------------------------------------------------------------------

let lastWikiRequestTime = 0;
let wikiRequestCount = 0;

// Fetches one URL, retrying network errors, HTTP 429 and 5xx with growing
// waits (honouring Retry-After). Gives up after six attempts and throws an
// error that starts with `label`. Returns the response.
async function fetchPolite(url, options, label) {
  for (let attempt = 1; ; attempt += 1) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      if (attempt >= 6) {
        throw new Error(`${label}: ${error.message}`);
      }
      await sleep(2000 * attempt);
      continue;
    }
    if (response.ok) {
      return response;
    }
    const isRetryable = response.status === 429 || response.status >= 500;
    if (!isRetryable || attempt >= 6) {
      let bodyText = "";
      try {
        bodyText = await response.text();
      } catch (error) {
        bodyText = "";
      }
      throw new Error(`${label}: HTTP ${response.status} ${bodyText.slice(0, 200)}`);
    }
    let waitMilliseconds = Number(response.headers.get("retry-after")) * 1000;
    if (!waitMilliseconds) {
      waitMilliseconds = 2000 * attempt * attempt;
    }
    console.log(`  ${label}: HTTP ${response.status}, waiting ${Math.round(waitMilliseconds / 1000)}s`);
    await sleep(waitMilliseconds);
  }
}

// The file a wiki reply is kept in when --cache is on: a hash of the URL.
function cacheFileOf(url) {
  const hash = crypto.createHash("sha256").update(url).digest("hex").slice(0, 32);
  return path.join(cacheFolder, `${hash}.json`);
}

// Asks a wiki's API once and returns the parsed JSON reply. Waits so that
// requests are at least MILLISECONDS_BETWEEN_REQUESTS apart. A "maxlag" reply
// (the wiki is busy) is waited out and asked again. With --cache, a reply
// already kept is used instead of asking.
async function wikiRequest(wiki, parameters) {
  const searchParameters = new URLSearchParams({
    format: "json",
    formatversion: "2",
    maxlag: "5",
    ...parameters,
  });
  const url = `${wiki.apiUrl}?${searchParameters.toString()}`;
  if (cacheFolder !== null && fs.existsSync(cacheFileOf(url))) {
    return JSON.parse(fs.readFileSync(cacheFileOf(url), "utf8"));
  }
  for (let attempt = 1; ; attempt += 1) {
    const waitMilliseconds = lastWikiRequestTime + MILLISECONDS_BETWEEN_REQUESTS - Date.now();
    if (waitMilliseconds > 0) {
      await sleep(waitMilliseconds);
    }
    lastWikiRequestTime = Date.now();
    wikiRequestCount += 1;
    const response = await fetchPolite(url, {
      headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT, Accept: "application/json" },
    }, wiki.id);
    const reply = await response.json();
    if (reply.error !== undefined) {
      if (reply.error.code === "maxlag" && attempt < 6) {
        console.log(`  ${wiki.id}: the wiki is busy, waiting ${5 * attempt}s`);
        await sleep(5000 * attempt);
        continue;
      }
      throw new Error(`${wiki.id}: ${reply.error.code} ${reply.error.info}`);
    }
    if (cacheFolder !== null) {
      fs.mkdirSync(cacheFolder, { recursive: true });
      fs.writeFileSync(cacheFileOf(url), JSON.stringify(reply));
    }
    return reply;
  }
}

// Asks a query that may come back in several parts (MediaWiki's
// "continue"), calling handleReply with each part's reply in turn.
async function wikiQueryAll(wiki, parameters, handleReply) {
  let continueParameters = {};
  for (;;) {
    const reply = await wikiRequest(wiki, { action: "query", ...parameters, ...continueParameters });
    handleReply(reply);
    if (reply.continue === undefined) {
      return;
    }
    continueParameters = reply.continue;
  }
}

// ---------------------------------------------------------------------------
// The info base (read-only)
// ---------------------------------------------------------------------------

// Reads every row of one info base table, a page at a time, with a GET.
async function readTable(table, columns) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = `${supabaseUrl}/rest/v1/destinycorridors_${table}?select=${columns.join(",")}&order=id.asc&limit=${PAGE_SIZE}&offset=${offset}`;
    const response = await fetchPolite(url, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    }, table);
    const page = await response.json();
    for (const row of page) {
      rows.push(row);
    }
    if (page.length < PAGE_SIZE) {
      return rows;
    }
  }
}

// The Destinypedia and Fandom page titles named in a row's source_urls, as
// { destinypedia: [...], fandom: [...] }. Exported for the tests.
export function hintTitlesOf(row) {
  const hints = { destinypedia: [], fandom: [] };
  if (!Array.isArray(row.source_urls)) {
    return hints;
  }
  for (const sourceUrl of row.source_urls) {
    let parsed;
    try {
      parsed = new URL(sourceUrl);
    } catch (error) {
      continue;
    }
    for (const wiki of WIKIS) {
      if (parsed.hostname !== wiki.pageHost) {
        continue;
      }
      let pagePath;
      try {
        pagePath = decodeURIComponent(parsed.pathname).replace(/^\/(wiki\/)?/, "");
      } catch (error) {
        // A source_url with a stray "%" ("100%_Club") is skipped, never fatal.
        continue;
      }
      const title = normalTitle(pagePath);
      if (isValidTitle(title) && !hints[wiki.id].includes(title)) {
        hints[wiki.id].push(title);
      }
    }
  }
  return hints;
}

// The other titles an answer may be under on a wiki, best first, after its
// own name: without a leading "The", the part before a comma, the parts of a
// parenthesis, without a title word, and its stored aliases. `answer` is
// { kind, name, aliases }. Exported for the tests.
export function otherTitlesOf(answer) {
  const titles = [];
  // Adds one title when it is valid and new.
  function addTitle(text) {
    const title = normalTitle(text);
    if (isValidTitle(title) && !titles.includes(title)) {
      titles.push(title);
    }
  }
  const name = answer.name;
  if (/^the /i.test(name)) {
    addTitle(name.slice(4));
  }
  const commaIndex = name.indexOf(",");
  if (commaIndex > 0) {
    addTitle(name.slice(0, commaIndex));
  }
  const parenthesis = /^(.*?)\s*\(([^)]+)\)\s*(.*)$/.exec(name);
  if (parenthesis !== null) {
    addTitle(`${parenthesis[1]} ${parenthesis[3]}`);
    addTitle(parenthesis[2]);
  }
  for (const shortName of titles.concat([name])) {
    const words = shortName.split(/\s+/);
    if (words.length >= 2 && TITLE_WORDS.has(words[0].toLowerCase())) {
      addTitle(words.slice(1).join(" "));
    }
  }
  for (const alias of answer.aliases) {
    addTitle(alias);
  }
  // Releases: the short name of a season or episode ("Season: Reclamation"
  // is also "Reclamation").
  if (answer.kind === "releases") {
    const seasonMatch = /^(?:Season of the|Season of|Season:|Episode:)\s+(.+)$/i.exec(name);
    if (seasonMatch !== null) {
      addTitle(seasonMatch[1]);
    }
  }
  // Places named for what they are part of: "The Pale Heart of the
  // Traveler" is "The Pale Heart" on the wikis.
  if (answer.kind === "destinations") {
    const placeMatch = /^(.+?) of the .+$/i.exec(name);
    if (placeMatch !== null) {
      addTitle(placeMatch[1]);
    }
  }
  // Weapons reissued under a new version number ("IKELOS_HC_v1.0.2"): the
  // wikis keep the first version's page ("IKELOS HC v1.0.1").
  if (answer.kind === "weapons" && /v\d+\.\d+\.\d+$/i.test(name)) {
    addTitle(name.replace(/v\d+\.\d+\.\d+$/i, "v1.0.1"));
  }
  return titles.filter((title) => {
    return title !== normalTitle(name);
  });
}

// Every answer Destinillion can use, as
// { kind, slug, name, aliases, hints, originalNames }: every Exotic and
// Legendary weapon, every Exotic armour piece, every row of the curated
// answer tables (campaigns left out, as Destinillion does), and every Super
// name (after SUPER_MERGE).
async function readAnswers() {
  const answers = [];
  const superAnswers = new Map();
  for (const [table, columns] of Object.entries(TABLE_COLUMNS)) {
    const rows = await readTable(table, columns);
    let kept = 0;
    for (const row of rows) {
      const name = textOf(row.name).trim();
      if (name === "") {
        continue;
      }
      if (table === "weapons" && row.tier !== "Exotic" && row.tier !== "Legendary") {
        continue;
      }
      if (table === "armor" && row.tier !== "Exotic") {
        continue;
      }
      if (table === "activities" && row.kind === "campaign") {
        continue;
      }
      let aliases = [];
      if (Array.isArray(row.aliases)) {
        aliases = row.aliases;
      }
      answers.push({ kind: table, slug: row.slug, name, aliases, hints: hintTitlesOf(row) });
      kept += 1;
      if (table === "subclasses" && Array.isArray(row.supers)) {
        for (const superName of row.supers) {
          const originalName = textOf(superName).trim();
          if (originalName === "") {
            continue;
          }
          let mergedName = SUPER_MERGE[originalName];
          if (mergedName === undefined) {
            mergedName = originalName;
          }
          const superKey = answerKey(mergedName);
          if (!superAnswers.has(superKey)) {
            superAnswers.set(superKey, { kind: "supers", slug: slugOf(mergedName), name: mergedName, aliases: [], hints: { destinypedia: [], fandom: [] } });
          }
          const superAnswer = superAnswers.get(superKey);
          if (originalName !== mergedName && !superAnswer.aliases.includes(originalName)) {
            superAnswer.aliases.push(originalName);
          }
        }
      }
    }
    console.log(`${table}: ${rows.length} rows, ${kept} answers`);
  }
  for (const superAnswer of superAnswers.values()) {
    answers.push(superAnswer);
  }
  console.log(`supers: ${superAnswers.size} answers`);
  return answers;
}

// ---------------------------------------------------------------------------
// Reading the wikis
// ---------------------------------------------------------------------------

// Every title on a wiki (main namespace), as
//   titlesByBase: Map from baseTitleKey to the article titles (no
//                 redirects) that have it, for finding versions
//   titleByKey:   Map from answerKey (accents, case and punctuation folded)
//                 to a title, redirects included, so "Savathun's Throne
//                 World" can find "Savathûn's Throne World"
async function readArticleIndex(wiki) {
  const titlesByBase = new Map();
  const titleByKey = new Map();
  let count = 0;
  await wikiQueryAll(wiki, {
    list: "allpages",
    apnamespace: "0",
    apfilterredir: "nonredirects",
    aplimit: "max",
  }, (reply) => {
    for (const page of reply.query.allpages) {
      const baseKey = baseTitleKey(page.title);
      if (!titlesByBase.has(baseKey)) {
        titlesByBase.set(baseKey, []);
      }
      titlesByBase.get(baseKey).push(page.title);
      if (!titleByKey.has(answerKey(page.title))) {
        titleByKey.set(answerKey(page.title), page.title);
      }
      count += 1;
    }
  });
  let redirectCount = 0;
  await wikiQueryAll(wiki, {
    list: "allpages",
    apnamespace: "0",
    apfilterredir: "redirects",
    aplimit: "max",
  }, (reply) => {
    for (const page of reply.query.allpages) {
      if (!titleByKey.has(answerKey(page.title))) {
        titleByKey.set(answerKey(page.title), page.title);
      }
      redirectCount += 1;
    }
  });
  console.log(`${wiki.id}: ${count} articles and ${redirectCount} redirects listed`);
  return { titlesByBase, titleByKey };
}

// The tried titles with, after each, the title the wiki has for the same
// folded key when it is spelt differently (accents, apostrophes, case), so
// an unaccented name finds the accented page. Exported for the tests.
export function withWikiSpellings(titles, titleByKey) {
  const spelled = [];
  for (const title of titles) {
    if (!spelled.includes(title)) {
      spelled.push(title);
    }
    const wikiTitle = titleByKey.get(answerKey(title));
    if (wikiTitle !== undefined && isValidTitle(wikiTitle) && !spelled.includes(wikiTitle)) {
      spelled.push(wikiTitle);
    }
  }
  return spelled;
}

// Looks up titles on a wiki, following redirects, and returns
//   resolved: Map from each asked title to the article title it leads to
//             (missing and invalid titles are left out)
//   pages:    Map from article title to { title, length, categories,
//             isDisambiguation }
// Only main-namespace articles count. Categories are read without hidden
// ones, and lower case without the "Category:" prefix.
async function readPages(wiki, titles, pages, resolved) {
  const askedTitles = [...new Set(titles)].filter((title) => {
    return isValidTitle(title) && !resolved.has(title) && !pages.has(title);
  });
  for (const chunk of chunksOf(askedTitles, TITLES_PER_REQUEST)) {
    const renames = new Map();
    await wikiQueryAll(wiki, {
      titles: chunk.join("|"),
      redirects: "1",
      prop: "info|categories|pageprops",
      ppprop: "disambiguation",
      clshow: "!hidden",
      cllimit: "max",
    }, (reply) => {
      const query = reply.query;
      if (query === undefined) {
        return;
      }
      for (const listName of ["normalized", "redirects"]) {
        if (Array.isArray(query[listName])) {
          for (const rename of query[listName]) {
            renames.set(rename.from, rename.to);
          }
        }
      }
      if (!Array.isArray(query.pages)) {
        return;
      }
      for (const page of query.pages) {
        if (page.missing === true || page.invalid === true || page.ns !== 0) {
          continue;
        }
        if (!pages.has(page.title)) {
          let isDisambiguation = false;
          if (page.pageprops !== undefined && page.pageprops.disambiguation !== undefined) {
            isDisambiguation = true;
          }
          pages.set(page.title, { title: page.title, length: 0, categories: [], isDisambiguation });
        }
        const stored = pages.get(page.title);
        if (typeof page.length === "number") {
          stored.length = page.length;
        }
        if (Array.isArray(page.categories)) {
          for (const category of page.categories) {
            const categoryName = category.title.replace(/^Category:/, "").toLowerCase();
            if (!stored.categories.includes(categoryName)) {
              stored.categories.push(categoryName);
            }
            if (DISAMBIGUATION_PATTERN.test(categoryName)) {
              stored.isDisambiguation = true;
            }
          }
        }
      }
    });
    // Follow each asked title through normalising and redirects (at most a
    // few steps, in case of a loop) to the article it ends at.
    for (const askedTitle of chunk) {
      let title = askedTitle;
      for (let step = 0; step < 5 && renames.has(title); step += 1) {
        title = renames.get(title);
      }
      if (pages.has(title)) {
        resolved.set(askedTitle, title);
      }
    }
  }
}

// Whether an article fits a kind: not a disambiguation page, no category
// marking it as something else (OTHER_THING_CATEGORY_PATTERNS), and at least
// one of its categories has one of the kind's words. Exported for the tests.
export function fitsKind(page, kind) {
  if (page.isDisambiguation) {
    return false;
  }
  const otherThingPattern = OTHER_THING_CATEGORY_PATTERNS[kind];
  if (otherThingPattern !== undefined) {
    const isOtherThing = page.categories.some((categoryName) => {
      return otherThingPattern.test(categoryName);
    });
    if (isOtherThing) {
      return false;
    }
  }
  const words = KIND_CATEGORY_WORDS[kind];
  return page.categories.some((categoryName) => {
    return words.some((word) => {
      return categoryName.includes(word);
    });
  });
}

// Whether a title's bracketed note (if any) allows the kind: false only when
// the note is one of VERSION_NOTE_KINDS and does not list the kind.
// "Titan (class)" does not allow destinations; "Thorn (Year 1)" allows any
// kind. Exported for the tests.
export function noteAllowsKind(title, kind) {
  const noteMatch = /\(([^()]*)\)\s*$/.exec(title);
  if (noteMatch === null) {
    return true;
  }
  const note = noteMatch[1].trim().toLowerCase();
  if (!Object.hasOwn(VERSION_NOTE_KINDS, note)) {
    return true;
  }
  return VERSION_NOTE_KINDS[note].includes(kind);
}

// Whether a title ends in a bracketed note that names a kind of thing (one
// of VERSION_NOTE_KINDS: "Salvage (activity)", "Titan (moon)"), rather than
// a version ("Thorn (Year 1)").
function hasKindNote(title) {
  const noteMatch = /\(([^()]*)\)\s*$/.exec(title);
  if (noteMatch === null) {
    return false;
  }
  return Object.hasOwn(VERSION_NOTE_KINDS, noteMatch[1].trim().toLowerCase());
}

// The titles an answer keeps from one tried title's fitting candidates:
// all of them, except that when the plain article (articleTitle) fits, a
// version whose note names a kind is another thing with the same name and
// is left out ("Salvage (activity)", a Destiny 2 activity, is not the
// Destiny 1 mode "Salvage"). Exported for the tests.
export function keptVersionTitles(fittingTitles, articleTitle) {
  if (articleTitle === undefined || !fittingTitles.includes(articleTitle)) {
    return fittingTitles;
  }
  return fittingTitles.filter((title) => {
    return title === articleTitle || !hasKindNote(title);
  });
}

// Whether a source_url page may count although its categories do not fit:
// only when it has no categories at all (Destinypedia's "Pantheon
// (activity)" has none). A page that does have categories, none of them
// fitting, is about something else (The Plaguelands' source_url leads to a
// story mission). Never a disambiguation page.
function isTrustedHintPage(page) {
  return !page.isDisambiguation && page.categories.length === 0;
}

// The titles an answer is tried under on one wiki, in order: the row's own
// hint for this wiki, the name, the title the answer got on the other wiki
// (if any), then the other titles (otherTitlesOf). Exported for the tests.
export function triedTitlesOf(answer, wiki, otherWikiTitle) {
  const titles = [];
  // Adds one title when it is valid and new.
  function addTitle(title) {
    if (isValidTitle(title) && !titles.includes(title)) {
      titles.push(title);
    }
  }
  // A row's source_url often names a wider page (the raid a boss is in, the
  // "Strike" page for a strike), so a hint is used only when it is the
  // answer's own name, perhaps with a bracketed note ("Vault of Glass
  // (raid)").
  const nameKeys = new Set([answerKey(answer.name)]);
  for (const title of otherTitlesOf(answer)) {
    nameKeys.add(answerKey(title));
  }
  for (const hint of answer.hints[wiki.id]) {
    if (nameKeys.has(answerKey(baseTitleKey(hint)))) {
      addTitle(hint);
    }
  }
  addTitle(normalTitle(answer.name));
  if (otherWikiTitle !== null) {
    addTitle(otherWikiTitle);
  }
  for (const title of otherTitlesOf(answer)) {
    addTitle(title);
  }
  return titles;
}

// The versions of an article listed on the wiki: titles with the same base
// and a bracketed note ("Thorn (Year 1)" for "Thorn"), and the base title
// itself when the article is a version. Never includes the article itself.
function versionTitlesOf(articleIndex, title) {
  const sameBase = articleIndex.get(baseTitleKey(title));
  if (sameBase === undefined) {
    return [];
  }
  return sameBase.filter((otherTitle) => {
    return otherTitle !== title;
  });
}

// Matches every answer to its articles on one wiki. Sets
// answer.wikis[wiki.id] = { titles: [...], primaryTitle, triedTitle,
// rejected: [...] } (titles empty when nothing fitting was found).
// A hint title from a hand-picked source_url that is the answer's own name
// (see triedTitlesOf) is trusted even when its categories do not fit, but
// only when it has no categories at all (isTrustedHintPage).
async function matchAnswers(wiki, answers) {
  const { titlesByBase: articleIndex, titleByKey } = await readArticleIndex(wiki);
  const pages = new Map();
  const resolved = new Map();

  // Every title any answer may be tried under, and every version of those.
  const allTitles = [];
  for (const answer of answers) {
    let otherWikiTitle = null;
    const destinypediaMatch = answer.wikis.destinypedia;
    if (wiki.id !== "destinypedia" && destinypediaMatch !== undefined && destinypediaMatch.primaryTitle !== null) {
      otherWikiTitle = destinypediaMatch.primaryTitle;
    }
    answer.triedTitles = withWikiSpellings(triedTitlesOf(answer, wiki, otherWikiTitle), titleByKey);
    for (const title of answer.triedTitles) {
      allTitles.push(title);
    }
  }
  await readPages(wiki, allTitles, pages, resolved);
  const versionTitles = [];
  for (const title of new Set(resolved.values())) {
    for (const versionTitle of versionTitlesOf(articleIndex, title)) {
      versionTitles.push(versionTitle);
    }
  }
  for (const answer of answers) {
    for (const title of answer.triedTitles) {
      for (const versionTitle of versionTitlesOf(articleIndex, title)) {
        versionTitles.push(versionTitle);
      }
    }
  }
  await readPages(wiki, versionTitles, pages, resolved);
  console.log(`${wiki.id}: ${pages.size} articles read`);

  for (const answer of answers) {
    const match = { titles: [], primaryTitle: null, triedTitle: null, rejected: [] };
    for (const triedTitle of answer.triedTitles) {
      const articleTitle = resolved.get(triedTitle);
      const isHint = answer.hints[wiki.id].includes(triedTitle);
      const candidates = [];
      if (articleTitle !== undefined) {
        candidates.push(articleTitle);
      }
      for (const versionTitle of versionTitlesOf(articleIndex, triedTitle)) {
        if (!candidates.includes(versionTitle)) {
          candidates.push(versionTitle);
        }
      }
      if (articleTitle !== undefined) {
        for (const versionTitle of versionTitlesOf(articleIndex, articleTitle)) {
          if (!candidates.includes(versionTitle)) {
            candidates.push(versionTitle);
          }
        }
      }
      for (const candidate of candidates) {
        const page = pages.get(candidate);
        if (page === undefined) {
          continue;
        }
        let isTrustedHint = false;
        if (isHint && candidate === articleTitle && isTrustedHintPage(page)) {
          isTrustedHint = true;
        }
        const isAllowedByNote = noteAllowsKind(candidate, answer.kind);
        if (isAllowedByNote && (fitsKind(page, answer.kind) || isTrustedHint)) {
          match.titles.push(candidate);
        } else if (!match.rejected.includes(candidate)) {
          match.rejected.push(candidate);
        }
      }
      match.titles = keptVersionTitles(match.titles, articleTitle);
      if (match.titles.length) {
        match.triedTitle = triedTitle;
        if (articleTitle !== undefined && match.titles.includes(articleTitle)) {
          match.primaryTitle = articleTitle;
        } else {
          match.primaryTitle = match.titles[0];
        }
        break;
      }
    }
    match.pageBytes = 0;
    for (const title of match.titles) {
      const length = pages.get(title).length;
      if (length > match.pageBytes) {
        match.pageBytes = length;
      }
    }
    answer.wikis[wiki.id] = match;
  }
}

// Reads the redirects (main namespace) that lead to each given article: a
// Map from article title to a list of { pageid, title }. Links made through
// a redirect ("Zavala" for "Commander Zavala") are counted through these.
async function readRedirectsTo(wiki, titles) {
  const redirectsByTitle = new Map();
  for (const chunk of chunksOf(titles, TITLES_PER_REQUEST)) {
    await wikiQueryAll(wiki, {
      titles: chunk.join("|"),
      prop: "redirects",
      rdnamespace: "0",
      rdprop: "pageid|title",
      rdlimit: "max",
    }, (reply) => {
      if (reply.query === undefined || !Array.isArray(reply.query.pages)) {
        return;
      }
      for (const page of reply.query.pages) {
        if (!redirectsByTitle.has(page.title)) {
          redirectsByTitle.set(page.title, []);
        }
        if (!Array.isArray(page.redirects)) {
          continue;
        }
        for (const redirect of page.redirects) {
          redirectsByTitle.get(page.title).push({ pageid: redirect.pageid, title: redirect.title });
        }
      }
    });
  }
  return redirectsByTitle;
}

// Reads, for every given page title, the ids of the pages in one namespace
// that link to it: a Map from title to a Set of page ids. Redirect pages
// are never listed as linking pages (lhshow=!redirect): links through a
// redirect are read by asking for the redirect's own title. Also fills
// pageIdsByTitle (the pages' own ids) and, for the template namespace,
// templateTitlesByTitle (the titles of the linking templates).
async function readLinksHere(wiki, titles, namespace, pageIdsByTitle, templateTitlesByTitle) {
  const linkingIdsByTitle = new Map();
  // Templates are needed by title; articles only by id (smaller replies).
  let linkProperties = "pageid";
  if (namespace === "10") {
    linkProperties = "pageid|title";
  }
  for (const chunk of chunksOf(titles, TITLES_PER_REQUEST)) {
    await wikiQueryAll(wiki, {
      titles: chunk.join("|"),
      prop: "linkshere",
      lhnamespace: namespace,
      lhprop: linkProperties,
      lhshow: "!redirect",
      lhlimit: "max",
    }, (reply) => {
      if (reply.query === undefined || !Array.isArray(reply.query.pages)) {
        return;
      }
      for (const page of reply.query.pages) {
        pageIdsByTitle.set(page.title, page.pageid);
        if (!linkingIdsByTitle.has(page.title)) {
          linkingIdsByTitle.set(page.title, new Set());
          templateTitlesByTitle.set(page.title, []);
        }
        if (!Array.isArray(page.linkshere)) {
          continue;
        }
        for (const link of page.linkshere) {
          linkingIdsByTitle.get(page.title).add(link.pageid);
          if (namespace === "10") {
            templateTitlesByTitle.get(page.title).push(link.title);
          }
        }
      }
    });
  }
  return linkingIdsByTitle;
}

// Reads, for every given template, the ids of the articles that use it
// (directly or through another template): a Map from template title to a
// Set of page ids.
async function readTranscludedIn(wiki, templateTitles) {
  const userIdsByTemplate = new Map();
  for (const chunk of chunksOf(templateTitles, TITLES_PER_REQUEST)) {
    await wikiQueryAll(wiki, {
      titles: chunk.join("|"),
      prop: "transcludedin",
      tinamespace: "0",
      tiprop: "pageid",
      tilimit: "max",
    }, (reply) => {
      if (reply.query === undefined || !Array.isArray(reply.query.pages)) {
        return;
      }
      for (const page of reply.query.pages) {
        if (!userIdsByTemplate.has(page.title)) {
          userIdsByTemplate.set(page.title, new Set());
        }
        if (Array.isArray(page.transcludedin)) {
          for (const user of page.transcludedin) {
            userIdsByTemplate.get(page.title).add(user.pageid);
          }
        }
      }
    });
  }
  return userIdsByTemplate;
}

// Counts the articles (main namespace) linking to each answer's matched
// pages on one wiki. Sets answer.wikis[wiki.id].backlinks, the count the
// formula uses, and .allBacklinks, the plain count.
//
// The plain count is swamped by navigation boxes: a box listing every Exotic
// weapon, shown at the foot of every Exotic weapon page, gives each of them
// some 200 links whether famous or not. So a link counts only when the
// linking article does not show a navigation box that itself links to the
// answer. A navigation box here is a template that links to at least
// NAVBOX_MINIMUM_ANSWERS of the matched pages (a template linking to only
// one, such as a game icon, is left alone). Each linking article
// counts once per answer (one linking both "Thorn" and "Thorn (Year 1)"
// counts once), and the answer's own pages never count. Links through a
// redirect to a matched page count as links to it: each matched page is
// asked about together with every redirect that leads to it (a page linked
// mostly as "Zavala" would otherwise get a third of its links), and the
// same goes for navigation boxes that link through a redirect.
async function countBacklinks(wiki, answers) {
  const titleSet = new Set();
  for (const answer of answers) {
    for (const title of answer.wikis[wiki.id].titles) {
      titleSet.add(title);
    }
  }
  const titles = [...titleSet];
  const redirectsByTitle = await readRedirectsTo(wiki, titles);
  // Each matched page's title with the titles of its redirects.
  function linkedTitlesOf(title) {
    const linkedTitles = [title];
    const redirects = redirectsByTitle.get(title);
    if (redirects !== undefined) {
      for (const redirect of redirects) {
        linkedTitles.push(redirect.title);
      }
    }
    return linkedTitles;
  }
  const askedTitleSet = new Set();
  for (const title of titles) {
    for (const linkedTitle of linkedTitlesOf(title)) {
      askedTitleSet.add(linkedTitle);
    }
  }
  const askedTitles = [...askedTitleSet];
  const pageIdsByTitle = new Map();
  const templateTitlesByTitle = new Map();
  const unusedTemplates = new Map();
  const linkingIdsByTitle = await readLinksHere(wiki, askedTitles, "0", pageIdsByTitle, unusedTemplates);
  await readLinksHere(wiki, askedTitles, "10", pageIdsByTitle, templateTitlesByTitle);
  console.log(`${wiki.id}: ${askedTitles.length - titles.length} redirects to matched pages asked about too`);

  // How many matched pages each template links to (directly or through a
  // redirect); navigation boxes link to many.
  const answerCountByTemplate = new Map();
  for (const title of titles) {
    const templateTitles = [];
    for (const linkedTitle of linkedTitlesOf(title)) {
      const linkingTemplates = templateTitlesByTitle.get(linkedTitle);
      if (linkingTemplates !== undefined) {
        for (const templateTitle of linkingTemplates) {
          templateTitles.push(templateTitle);
        }
      }
    }
    for (const templateTitle of new Set(templateTitles)) {
      let count = answerCountByTemplate.get(templateTitle);
      if (count === undefined) {
        count = 0;
      }
      answerCountByTemplate.set(templateTitle, count + 1);
    }
  }
  const navboxTitles = [];
  for (const [templateTitle, count] of answerCountByTemplate) {
    if (count >= NAVBOX_MINIMUM_ANSWERS) {
      navboxTitles.push(templateTitle);
    }
  }
  const userIdsByNavbox = await readTranscludedIn(wiki, navboxTitles);
  console.log(`${wiki.id}: ${navboxTitles.length} navigation boxes left out of the counts`);

  for (const answer of answers) {
    const match = answer.wikis[wiki.id];
    const ownIds = new Set();
    const navboxUserIds = new Set();
    const linkedTitles = [];
    for (const title of match.titles) {
      for (const linkedTitle of linkedTitlesOf(title)) {
        linkedTitles.push(linkedTitle);
      }
    }
    for (const linkedTitle of linkedTitles) {
      ownIds.add(pageIdsByTitle.get(linkedTitle));
      let templateTitles = templateTitlesByTitle.get(linkedTitle);
      if (templateTitles === undefined) {
        templateTitles = [];
      }
      for (const templateTitle of templateTitles) {
        const userIds = userIdsByNavbox.get(templateTitle);
        if (userIds === undefined) {
          continue;
        }
        for (const userId of userIds) {
          navboxUserIds.add(userId);
        }
      }
    }
    const allLinkingIds = new Set();
    const countedIds = new Set();
    for (const linkedTitle of linkedTitles) {
      const pageLinks = linkingIdsByTitle.get(linkedTitle);
      if (pageLinks === undefined) {
        continue;
      }
      for (const linkingId of pageLinks) {
        if (ownIds.has(linkingId)) {
          continue;
        }
        allLinkingIds.add(linkingId);
        if (!navboxUserIds.has(linkingId)) {
          countedIds.add(linkingId);
        }
      }
    }
    match.allBacklinks = allLinkingIds.size;
    match.backlinks = countedIds.size;
  }
}

// ---------------------------------------------------------------------------
// The score
// ---------------------------------------------------------------------------

// Works out fame for every answer, as explained at the top of the file.
// `answers` is a list of { kind, wikis: { [wikiId]: { titles, backlinks,
// pageBytes } } }; wikiIds lists the wikis to use, the main one
// (Destinypedia) first. Sets answer.fame (0..1, rounded to 4 places) and
// answer.source. Exported for the tests.
export function scoreAnswers(answers, wikiIds) {
  const answersByKind = new Map();
  for (const answer of answers) {
    if (!answersByKind.has(answer.kind)) {
      answersByKind.set(answer.kind, []);
    }
    answersByKind.get(answer.kind).push(answer);
  }
  for (const kindAnswers of answersByKind.values()) {
    // Each wiki's 0..1 parts for every answer that has a page there.
    const wikiScores = new Map();
    for (const wikiId of wikiIds) {
      const found = kindAnswers.filter((answer) => {
        return answer.wikis[wikiId] !== undefined && answer.wikis[wikiId].titles.length > 0;
      });
      const linkScores = found.map((answer) => {
        return Math.log(1 + answer.wikis[wikiId].backlinks);
      });
      const sizeScores = found.map((answer) => {
        return Math.log(1 + answer.wikis[wikiId].pageBytes / 1000);
      });
      const sortedLinks = linkScores.slice().sort((first, second) => {
        return first - second;
      });
      const linkFloor = percentileOf(sortedLinks, LINK_FLOOR_PERCENTILE);
      const linkTop = percentileOf(sortedLinks, 1);
      const sizeTop = Math.max(0, ...sizeScores);
      found.forEach((answer, index) => {
        let linkPart = 0;
        if (linkTop > linkFloor) {
          linkPart = clampToUnit((linkScores[index] - linkFloor) / (linkTop - linkFloor));
        }
        let sizePart = 0;
        if (sizeTop > 0) {
          sizePart = clampToUnit(sizeScores[index] / sizeTop);
        }
        if (!wikiScores.has(answer)) {
          wikiScores.set(answer, []);
        }
        wikiScores.get(answer).push({ wikiId, score: LINK_SHARE * linkPart + SIZE_SHARE * sizePart });
      });
    }
    for (const answer of kindAnswers) {
      const scores = wikiScores.get(answer);
      if (scores === undefined) {
        answer.fame = MISSING_FAME;
        answer.source = "none";
        continue;
      }
      // The main wiki's score when it has a page; otherwise the best other
      // wiki's, at OTHER_WIKI_SHARE.
      const mainScore = scores.find((wikiScore) => {
        return wikiScore.wikiId === wikiIds[0];
      });
      let usedScore = 0;
      if (mainScore !== undefined) {
        usedScore = mainScore.score;
      } else {
        for (const wikiScore of scores) {
          usedScore = Math.max(usedScore, OTHER_WIKI_SHARE * wikiScore.score);
        }
      }
      const fame = FOUND_FLOOR + (1 - FOUND_FLOOR) * usedScore;
      answer.fame = Math.round(fame * 10000) / 10000;
      if (scores.length === wikiIds.length && wikiIds.length > 1) {
        answer.source = "both";
      } else {
        answer.source = scores[0].wikiId;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

// One answer as the row stored in destinycorridors_fame (and the JSON file).
function fameRowOf(answer) {
  let backlinks = 0;
  let pageBytes = 0;
  let wikiTitle = null;
  for (const wiki of WIKIS) {
    const match = answer.wikis[wiki.id];
    backlinks += match.backlinks;
    if (match.pageBytes > pageBytes) {
      pageBytes = match.pageBytes;
    }
    if (wikiTitle === null && match.primaryTitle !== null) {
      wikiTitle = match.primaryTitle;
    }
  }
  return {
    kind: answer.kind,
    slug: answer.slug,
    fame: answer.fame,
    backlinks,
    page_bytes: pageBytes,
    wiki_title: wikiTitle,
    source: answer.source,
  };
}

// One CSV field, quoted when it holds a comma, a quote or a line break.
function csvField(value) {
  const text = textOf(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

// Writes the JSON file (and the CSV file with --csv).
function writeFiles(answers) {
  const entries = answers.map((answer) => {
    const wikiDetails = {};
    for (const wiki of WIKIS) {
      const match = answer.wikis[wiki.id];
      wikiDetails[wiki.id] = {
        titles: match.titles,
        triedTitle: match.triedTitle,
        backlinks: match.backlinks,
        allBacklinks: match.allBacklinks,
        pageBytes: match.pageBytes,
        rejected: match.rejected,
      };
    }
    return { ...fameRowOf(answer), name: answer.name, wikis: wikiDetails };
  });
  fs.mkdirSync(path.dirname(path.resolve(outputJsonPath)), { recursive: true });
  fs.writeFileSync(outputJsonPath, JSON.stringify({
    madeAt: new Date().toISOString(),
    formula: "wikiScore = 0.8 * linkPart + 0.2 * sizePart; fame = 0.1 + 0.9 * Destinypedia's wikiScore, or 0.1 + 0.9 * 0.5 * Fandom's when only Fandom has a page; 0.05 with no page (never stored: the game uses its kind's median). See scripts/sync-fame.mjs",
    answers: entries,
  }, null, 1));
  console.log(`Wrote ${entries.length} answers to ${outputJsonPath}`);
  if (outputCsvPath === null) {
    return;
  }
  const lines = ["kind,slug,name,wiki_title,backlinks,page_bytes,fame"];
  for (const entry of entries) {
    lines.push([entry.kind, entry.slug, entry.name, entry.wiki_title, entry.backlinks, entry.page_bytes, entry.fame].map(csvField).join(","));
  }
  fs.mkdirSync(path.dirname(path.resolve(outputCsvPath)), { recursive: true });
  fs.writeFileSync(outputCsvPath, `${lines.join("\n")}\n`);
  console.log(`Wrote ${outputCsvPath}`);
}

// The columns of destinycorridors_fame the script writes, and nothing else.
const FAME_COLUMNS = ["kind", "slug", "fame", "backlinks", "page_bytes", "wiki_title", "source", "updated_at"];

// The PostgREST requests that upsert the given fame rows: a list of
// { url, options } for fetch, one per batch of WRITE_BATCH_SIZE rows. Each is
// a POST with on_conflict=kind,slug and "resolution=merge-duplicates", so a
// row already there (same kind and slug) is updated in place and running
// the script again never adds a second row. Only FAME_COLUMNS are sent.
// Exported for the tests.
export function fameUpsertRequestsOf(rows, baseUrl, key) {
  const keptRows = rows.map((row) => {
    const keptRow = {};
    for (const column of FAME_COLUMNS) {
      keptRow[column] = row[column];
    }
    return keptRow;
  });
  return chunksOf(keptRows, WRITE_BATCH_SIZE).map((chunk) => {
    return {
      url: `${baseUrl}/rest/v1/destinycorridors_fame?on_conflict=kind,slug`,
      options: {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(chunk),
      },
    };
  });
}

// Sends the upsert requests for the given fame rows (see
// fameUpsertRequestsOf) one after another. Throws a plain message when the
// table is missing (migration 012 not run) or a batch is refused. Exported so
// a test can run it against a local stand-in for PostgREST.
export async function writeFameRows(rows, baseUrl, key) {
  for (const request of fameUpsertRequestsOf(rows, baseUrl, key)) {
    const response = await fetch(request.url, request.options);
    if (!response.ok) {
      const bodyText = await response.text();
      if (bodyText.includes("PGRST205")) {
        throw new Error("destinycorridors_fame does not exist yet: run migrations/012_destinycorridors_fame.sql first.");
      }
      throw new Error(`destinycorridors_fame: HTTP ${response.status} ${bodyText.slice(0, 200)}`);
    }
  }
}

// The PostgREST request that deletes the fame rows a run did not write
// (updated_at before the run's own time): rows for answers that were
// renamed, merged or deleted since an earlier run. Sent only after every
// upsert batch of the run succeeded. Exported for the tests.
export function staleFameDeleteRequestOf(baseUrl, key, updatedAt) {
  return {
    url: `${baseUrl}/rest/v1/destinycorridors_fame?updated_at=lt.${encodeURIComponent(updatedAt)}`,
    options: {
      method: "DELETE",
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "return=minimal" },
    },
  };
}

// The rows --write stores for these scored answers, each stamped with the
// run's time: every answer a wiki page was found for. An answer with no
// page (source 'none') is left out, so the game treats its fame as unknown
// (see the top of the file), and an earlier run's row for it is deleted as
// stale. Exported for the tests.
export function storedFameRowsOf(answers, updatedAt) {
  const foundAnswers = answers.filter((answer) => {
    return answer.source !== "none";
  });
  return foundAnswers.map((answer) => {
    return { ...fameRowOf(answer), updated_at: updatedAt };
  });
}

// Upserts the row of every answer a page was found for into
// destinycorridors_fame, a batch at a time, then deletes the rows this run
// did not write (staleFameDeleteRequestOf).
async function writeDatabase(answers) {
  const updatedAt = new Date().toISOString();
  const rows = storedFameRowsOf(answers, updatedAt);
  await writeFameRows(rows, supabaseUrl, serviceKey);
  console.log(`Upserted ${rows.length} rows into destinycorridors_fame`);
  const staleRequest = staleFameDeleteRequestOf(supabaseUrl, serviceKey, updatedAt);
  const response = await fetch(staleRequest.url, staleRequest.options);
  if (!response.ok) {
    throw new Error(`destinycorridors_fame: deleting old rows failed, HTTP ${response.status}`);
  }
  console.log("Deleted rows for answers that are no longer in the info base or have no wiki page now");
}

// Prints how many answers of each kind were matched on each wiki.
function printCoverage(answers) {
  for (const kind of KINDS) {
    const kindAnswers = answers.filter((answer) => {
      return answer.kind === kind;
    });
    const parts = [];
    for (const wiki of WIKIS) {
      const found = kindAnswers.filter((answer) => {
        return answer.wikis[wiki.id].titles.length > 0;
      }).length;
      parts.push(`${wiki.id} ${found}`);
    }
    const either = kindAnswers.filter((answer) => {
      return answer.source !== "none";
    }).length;
    console.log(`  ${kind}: ${kindAnswers.length} answers, ${parts.join(", ")}, either ${either}`);
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

// Reads the answers, matches them on both wikis, scores them and writes the
// files (and the database with --write).
async function main() {
  let modeNote = "dry run: no database writes";
  if (isWriting) {
    modeNote = "writing to destinycorridors_fame";
  }
  console.log(`Wiki fame (${modeNote})`);
  if (!supabaseUrl || !serviceKey) {
    console.error("Set SUPABASE_URL and SUPABASE_SERVICE_KEY first. See scripts/README.md.");
    process.exit(1);
  }
  const answers = await readAnswers();
  for (const answer of answers) {
    answer.wikis = {};
  }
  for (const wiki of WIKIS) {
    console.log(`Matching on ${wiki.id} ...`);
    await matchAnswers(wiki, answers);
    console.log(`Counting backlinks on ${wiki.id} ...`);
    await countBacklinks(wiki, answers);
  }
  for (const answer of answers) {
    delete answer.triedTitles;
  }
  scoreAnswers(answers, WIKIS.map((wiki) => {
    return wiki.id;
  }));
  console.log(`Coverage (${wikiRequestCount} wiki requests):`);
  printCoverage(answers);
  writeFiles(answers);
  if (isWriting) {
    await writeDatabase(answers);
  }
}

// Runs main only when this file is the script being run (not when the tests
// import scoreAnswers).
if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

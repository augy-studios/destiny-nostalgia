// Destinillion's server side: the rows its prompts are built from, the
// daily set (frozen once a day), answer counts for rarity, and community
// bonus questions. js/games/destinillion.js reaches this file only through a
// dynamic import, from its server-only hooks; the turn and stats endpoints
// import it directly.
//
// Migration 007 adds the days and counts tables and their functions. Without
// it the game still plays: every call here that needs 007 is wrapped, and
// the first "no such table / function" reply switches those calls off until
// the instance restarts (isDestinillionDatabaseReady). Then the daily set is
// built from a seed made from an HMAC of the day (dailyFallbackSeed), rarity
// is the data guess only, and nothing is counted. Migration 008 (more rows,
// fixed rows) is optional too: templates switch on by themselves when their
// answers qualify, because a set is always built from the rows as they are.
// Migration 011 (counting online Unlimited runs) is optional as well: without
// it those runs play the same and are simply not counted; a missing 011
// never switches off the 007 calls.
//
// Migration 012 (wiki fame, filled by scripts/sync-fame.mjs) is optional too.
// When its table has rows, they are read with the info base rows (data.fame,
// see readFame) and blended into the data guess of how common each answer
// is (popularity in js/games/destinillion-prompts.js): a famous answer leans
// Common, an obscure one rarer. Counted players still take over as they
// answer (blend). Fame never reaches a browser as it is: it only moves the
// shares inside a set. A day's set is frozen with its shares when it is
// first built (007), so a fame sync in the middle of a day never changes
// that day's scores; without 007 each instance keeps its day's set for the
// whole day. Without 012, or with the table empty, everything plays exactly
// as before; a missing 012 switches off only the fame read.
//
// The HMAC key is derived here from SUPABASE_SERVICE_KEY (HMAC-SHA256 of a
// fixed label), so no new environment variable is needed. Neither the key
// nor any HMAC made with it is ever sent to a browser.
//
// Three things come from it for each day:
//   - the daily seed (dailyFallbackSeed): the day's public name. start.js
//     sends it with the day's set, and it is stored with the day under 007.
//     Nobody without the service key can work out a future day's seed.
//   - the set seed (dailySetSeed): an HMAC of the daily seed, passed to
//     buildDaily as its seed. It is never sent.
//   - the day's random stream (dailyRandomSources): every random choice of
//     the day's set (which templates, their order, the featured enemy race,
//     the bonus) is drawn from HMAC-SHA256 blocks under the key, never from
//     a 32 bit generator state. A seed of 32 bits alone (the daily seed, or
//     the set seed) could be found by trying all 2^32 of them against the
//     day's first prompt, which would then give away the other six; the
//     stream has the key's 256 bits behind it, so seeing prompts tells
//     nothing about the ones still to come. So the public daily seed and the
//     public info base cannot rebuild the day's set before the day is over.
// With 007 the day's set is frozen when it is first built, so instances
// agree even while 007 is being applied; without it every instance builds
// the same set from the same set seed.

import { createHmac } from "node:crypto";
import { addressHash, HttpError } from "./http.js";
import { callRemoteProcedure, publicUrl, rest, restAll } from "./supabase.js";
import { BOARD_DAYS_BACK, dayOf, shiftDay } from "./daily.js";
import { parseSeed, seedFromNumber } from "../../js/engine/seed.js";
import { FAME_KINDS, isBonusEligible } from "../../js/games/destinillion-prompts.js";

// Rows and questions are kept this long before they are read again.
const KEEP_MILLISECONDS = 10 * 60 * 1000;

// The fixed label the daily seed key is made from. Changing it changes every
// daily seed that is not yet stored, so it is never changed.
const DAILY_KEY_LABEL = "destinycorridors destinillion daily seed v1";

// What the set seed's HMAC message starts with (then the daily seed's
// text). Never changed, for the same reason.
const SET_SEED_PREFIX = "set|";

// What each block of a day's random stream is the HMAC of starts with (then
// the game id, the daily seed's text, the try and the block number). Never
// changed, so a day built again (without 007) comes out the same.
const SET_STREAM_PREFIX = "set stream|";

// Bytes in one number drawn from a stream block (an HMAC-SHA256 block of 32
// bytes gives eight).
const STREAM_NUMBER_BYTES = 4;

// How many earlier days of daily sets are read for recency (the prompts
// file avoids a template used within the last min(21, group size - 1) days).
const RECENT_DAYS = 21;

// The counts of at most this many templates are read at once (007's read
// function takes 12).
const MAX_COUNTED_TEMPLATES = 12;

// The most prompts one recorded game may have (007's record function takes 10).
const MAX_RECORDED_PROMPTS = 10;

// Template ids and answer ids as the 007 tables accept them.
const TEMPLATE_ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const ANSWER_ID_PATTERN = /^[a-z0-9]{1,16}$/;

// The replies that mean "migration 007 is not applied": PostgREST's "no such
// function" (PGRST202) and "no such table" (PGRST205), Postgres's own codes
// for a missing table (42P01) and function (42883), or a plain 404.
const MISSING_OBJECT_PATTERN = /PGRST202|PGRST205|42P01|42883|\b404\b|does not exist|Could not find/;

// Where every curated and gear table is read from, with explicit column
// lists (never lore or summary). Weapons' details are cut down to the two
// keys the prompts read (source and variants) and rebuilt into `details`.
// optionalColumns are columns a later migration added (006's foundry): the
// read is tried again without them on an older database.
const ROW_SOURCES = {
  weapons: {
    table: "destinycorridors_weapons",
    columns: "slug,name,games,tier,weapon_type,element_slug,details_source:details->source,details_variants:details->variants",
    optionalColumns: "foundry",
  },
  armor: { table: "destinycorridors_armor", columns: "slug,name,games,tier,armor_type,class_slug" },
  characters: {
    table: "destinycorridors_characters",
    columns: "slug,name,games,aliases,species,affiliation,role,first_appearance",
  },
  bosses: { table: "destinycorridors_bosses", columns: "slug,name,games,species_slug,activity_slug" },
  vendors: { table: "destinycorridors_vendors", columns: "slug,name,games,location,character_slug" },
  activities: {
    table: "destinycorridors_activities",
    columns: "slug,name,games,kind,destination_slug,introduced_in,released_on",
  },
  destinations: {
    table: "destinycorridors_destinations",
    columns: "slug,name,games,body,kind,introduced_in,vaulted_in",
  },
  releases: { table: "destinycorridors_releases", columns: "slug,name,games,kind,released_on,ended_on,year_label" },
  subclasses: {
    table: "destinycorridors_subclasses",
    columns: "slug,name,games,class_slug,element_slug,introduced_in,supers",
  },
  factions: { table: "destinycorridors_factions", columns: "slug,name,games,kind,species_slug" },
  species: { table: "destinycorridors_species", columns: "slug,name,games,kind" },
};

// The columns a community question is read with (never its author, review
// or status details).
const QUESTION_COLUMNS = "id,category,prompt,choices,answer,explanation,image_path,image_credit";

// Whether the 007 tables and functions answered last time. True until a call
// finds them missing; then false until the instance restarts.
let isDatabaseReady = true;

// Whether migration 011's practice counting function answered last time.
// True until a call finds it missing; then false until the instance
// restarts (online Unlimited runs are then simply not counted).
let isPracticeCountingReady = true;

// Whether migration 012's fame table answered last time. True until a read
// finds it missing; then false until the instance restarts (the data guess
// is then made without fame).
let isFameReady = true;

// { keptAt, promise } for destinillionRows, or null before the first read.
let keptRows = null;

// { keptAt, promise } for the approved community questions, or null.
let keptQuestions = null;

// The day's set per "gameId|day": a promise of { seed, context }. Kept for
// the day, because a stored day never changes (and without 007 a rebuilt one
// should not change under a player either).
const dailyRuns = new Map();

// { serviceKey, key } for the derived daily seed key, so it is made once.
let keptDailyKey = null;

// Whether the 007 tables and functions answered last time (true until a call
// finds them missing).
export function isDestinillionDatabaseReady() {
  return isDatabaseReady;
}

// The text of any thrown value.
function messageOf(error) {
  if (error === null || error === undefined) {
    return "";
  }
  if (typeof error.message === "string") {
    return error.message;
  }
  return String(error);
}

// Runs one call that needs migration 007. Returns { isAvailable: true, value }
// with the call's result, or { isAvailable: false } when 007 is known to be
// missing or this call finds it missing (which also switches 007 calls off).
// Any other failure is thrown, so the caller decides whether it matters.
async function withDatabase(task) {
  if (!isDatabaseReady) {
    return { isAvailable: false };
  }
  try {
    const value = await task();
    return { isAvailable: true, value };
  } catch (error) {
    if (MISSING_OBJECT_PATTERN.test(messageOf(error))) {
      isDatabaseReady = false;
      console.warn("Destinillion: migration 007 is not applied; playing without it.");
      return { isAvailable: false };
    }
    throw error;
  }
}

// Whether a kept value is still fresh.
function isFresh(kept) {
  return kept !== null && Date.now() - kept.keptAt < KEEP_MILLISECONDS;
}

// Every row of one table with the given columns, in id order (so reads are
// always in the same order). With optionalColumns, tries them first and
// reads without them when the database does not have them yet.
async function readTable(source) {
  function pathFor(columnList) {
    return `${source.table}?select=${columnList}&order=id.asc`;
  }
  if (!source.optionalColumns) {
    return restAll(pathFor(source.columns));
  }
  try {
    return await restAll(pathFor(`${source.columns},${source.optionalColumns}`));
  } catch (error) {
    if (!messageOf(error).includes(source.optionalColumns)) {
      throw error;
    }
    return restAll(pathFor(source.columns));
  }
}

// A weapon row as the prompts read it: the two details keys put back under
// `details`, and foundry null when the database has no such column.
function weaponRow(row) {
  const details = {};
  if (row.details_source !== null && row.details_source !== undefined) {
    details.source = row.details_source;
  }
  if (row.details_variants !== null && row.details_variants !== undefined) {
    details.variants = row.details_variants;
  }
  let foundry = null;
  if (row.foundry !== null && row.foundry !== undefined) {
    foundry = row.foundry;
  }
  return {
    slug: row.slug,
    name: row.name,
    games: row.games,
    tier: row.tier,
    weapon_type: row.weapon_type,
    element_slug: row.element_slug,
    foundry,
    details,
  };
}

// Wiki fame rows as the prompts read them (data.fame): { [table]: { [slug]:
// fame in thousandths, 0 to 1000 } }, only for FAME_KINDS, only well-formed
// rows. null when no row is usable (an empty table), so the data guess is
// made exactly as without fame. rows: [{ kind, slug, fame }]. Exported for
// the tests.
export function fameOfRows(rows) {
  if (!Array.isArray(rows)) {
    return null;
  }
  const fame = {};
  let usableCount = 0;
  for (const row of rows) {
    if (row === null || typeof row !== "object" || !FAME_KINDS.includes(row.kind) || typeof row.slug !== "string") {
      continue;
    }
    const value = Number(row.fame);
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      continue;
    }
    if (!Object.hasOwn(fame, row.kind)) {
      fame[row.kind] = {};
    }
    fame[row.kind][row.slug] = Math.round(value * 1000);
    usableCount += 1;
  }
  if (usableCount === 0) {
    return null;
  }
  return fame;
}

// Gives every info base row the fame table has no score for (an answer
// added since the last sync-fame run, or one no wiki page was found for)
// the middle (median) score of its own table, so it keeps a middling place
// in the rank-based guess instead of leaning rare: a fixed neutral value
// sits below the median of nearly every table, and new content is often
// what players name most. Only tables the fame data has scores for are
// filled; others keep the prompts' neutral value (famePermilleOf). data:
// { fame, weapons: [{ slug, ... }], ... }, changed in place (data.fame
// only) and returned. Exported for the tests.
export function withMedianFame(data) {
  if (data === null || typeof data !== "object" || data.fame === null || typeof data.fame !== "object") {
    return data;
  }
  for (const table of Object.keys(data.fame)) {
    const fameOfTable = data.fame[table];
    const rows = data[table];
    if (fameOfTable === null || typeof fameOfTable !== "object" || !Array.isArray(rows)) {
      continue;
    }
    const values = Object.values(fameOfTable).sort((first, second) => {
      return first - second;
    });
    if (values.length === 0) {
      continue;
    }
    const middleIndex = Math.floor(values.length / 2);
    let median = values[middleIndex];
    if (values.length % 2 === 0) {
      median = Math.round((values[middleIndex - 1] + values[middleIndex]) / 2);
    }
    for (const row of rows) {
      if (row !== null && typeof row === "object" && typeof row.slug === "string" && !Object.hasOwn(fameOfTable, row.slug)) {
        fameOfTable[row.slug] = median;
      }
    }
  }
  return data;
}

// Reads the wiki fame table (migration 012) for the data guess: fameOfRows
// of its kind, slug and fame columns, or null without 012, with an empty
// table, or when the read fails (logged; the set is built without fame
// rather than not at all).
async function readFame() {
  if (!isFameReady) {
    return null;
  }
  try {
    const rows = await restAll("destinycorridors_fame?select=kind,slug,fame&order=kind.asc,slug.asc");
    return fameOfRows(rows);
  } catch (error) {
    if (MISSING_OBJECT_PATTERN.test(messageOf(error))) {
      isFameReady = false;
      console.warn("Destinillion: migration 012 is not applied; the data guess is made without wiki fame.");
      return null;
    }
    console.error("Destinillion: wiki fame could not be read; the data guess is made without it.", messageOf(error));
    return null;
  }
}

// Reads every table at once and puts them together, with the wiki fame
// (data.fame, null without it; rows it has no score for get their table's
// median, see withMedianFame).
async function readAllRows() {
  const tableNames = Object.keys(ROW_SOURCES);
  const [tables, fame] = await Promise.all([
    Promise.all(
      tableNames.map((tableName) => {
        return readTable(ROW_SOURCES[tableName]);
      }),
    ),
    readFame(),
  ]);
  const data = { fame };
  tableNames.forEach((tableName, index) => {
    let rows = tables[index];
    if (!Array.isArray(rows)) {
      rows = [];
    }
    if (tableName === "weapons") {
      rows = rows.map(weaponRow);
    }
    data[tableName] = rows;
  });
  return withMedianFame(data);
}

// Every row the prompts read, kept warm for ten minutes, with explicit column
// lists (see destinillion-prompts.js; never lore or summary):
// { weapons, armor, characters, bosses, vendors, activities, destinations,
//   releases, subclasses, factions, species, fame }, fame being the wiki
// fame (fameOfRows) or null. Throws when the database
// cannot be read (the caller's endpoint answers 502).
export async function destinillionRows() {
  if (!isFresh(keptRows)) {
    const promise = readAllRows();
    keptRows = { keptAt: Date.now(), promise };
    // A failed read is not kept: the next call tries again.
    promise.catch(() => {
      if (keptRows !== null && keptRows.promise === promise) {
        keptRows = null;
      }
    });
  }
  return keptRows.promise;
}

// A list of template ids that 007's functions accept: strings of the right
// shape, each once, at most `maximum`. null when the list is not that.
function cleanTemplateIds(templateIds, maximum) {
  if (!Array.isArray(templateIds) || templateIds.length > maximum) {
    return null;
  }
  const seen = new Set();
  for (const templateId of templateIds) {
    if (typeof templateId !== "string" || !TEMPLATE_ID_PATTERN.test(templateId) || seen.has(templateId)) {
      return null;
    }
    seen.add(templateId);
  }
  return templateIds.slice();
}

// The counts as read from 007, checked and copied: only objects of whole,
// non-negative numbers come through.
function cleanCounts(rawCounts) {
  const counts = {};
  if (rawCounts === null || typeof rawCounts !== "object" || Array.isArray(rawCounts)) {
    return counts;
  }
  for (const [templateId, answerCounts] of Object.entries(rawCounts)) {
    if (answerCounts === null || typeof answerCounts !== "object" || Array.isArray(answerCounts)) {
      continue;
    }
    const cleanAnswerCounts = {};
    for (const [answerId, playerCount] of Object.entries(answerCounts)) {
      if (Number.isSafeInteger(playerCount) && playerCount >= 0) {
        cleanAnswerCounts[answerId] = playerCount;
      }
    }
    counts[templateId] = cleanAnswerCounts;
  }
  return counts;
}

// The counts for up to 12 template ids, from destinycorridors_destinillion_read:
// { "wx-hand-cannon": { "1k9xq2a": 128, "*": 412, "?": 430 } } (a template
// nobody has answered yet is left out), or null without 007 or when the read
// fails (the shares are then the data guess alone). Never throws.
export async function readCounts(templateIds) {
  const cleanIds = cleanTemplateIds(templateIds, MAX_COUNTED_TEMPLATES);
  if (cleanIds === null) {
    return null;
  }
  if (cleanIds.length === 0) {
    return {};
  }
  try {
    const reply = await withDatabase(() => {
      return callRemoteProcedure("destinycorridors_destinillion_read", { p_prompts: cleanIds });
    });
    if (!reply.isAvailable) {
      return null;
    }
    return cleanCounts(reply.value);
  } catch (error) {
    console.error("Destinillion: counts could not be read.", messageOf(error));
    return null;
  }
}

// Counts one finished daily run's answers, through 007's record function,
// which allows it once per game, once per browser per day and twice per
// address per day (the address is sent hashed, as every rate limit is).
// Never throws: failures are logged. Returns the function's status ("ok",
// "already_counted", "counted_today", "limited", "custom_seed", ...),
// "bad_input" when the lists are not usable, or null without 007 (or when
// the call fails).
// { gameId: uuid, prompts: ["wx-hand-cannon", ...], answers: ["1k9xq2a" | "", ...], request }
export async function recordGame({ gameId, prompts, answers, request }) {
  try {
    const cleanPrompts = recordablePrompts(prompts, answers);
    if (cleanPrompts === null || typeof gameId !== "string" || !request || !request.headers) {
      return "bad_input";
    }
    const reply = await withDatabase(() => {
      return callRemoteProcedure("destinycorridors_destinillion_record", {
        p_game_id: gameId,
        p_prompts: cleanPrompts,
        p_answers: answers.slice(),
        p_address: addressHash(request),
      });
    });
    if (!reply.isAvailable) {
      return null;
    }
    if (typeof reply.value !== "string") {
      return null;
    }
    return reply.value;
  } catch (error) {
    console.error("Destinillion: a finished game could not be counted.", messageOf(error));
    return null;
  }
}

// Whether a prompts list and an answers list can be sent to a record
// function: 1 to MAX_RECORDED_PROMPTS template ids, each once, and one
// answer id or "" per prompt. Returns the cleaned prompts, or null.
function recordablePrompts(prompts, answers) {
  const cleanPrompts = cleanTemplateIds(prompts, MAX_RECORDED_PROMPTS);
  if (cleanPrompts === null || cleanPrompts.length === 0 || !Array.isArray(answers) || answers.length !== cleanPrompts.length) {
    return null;
  }
  const isEveryAnswerUsable = answers.every((answerId) => {
    return answerId === "" || (typeof answerId === "string" && ANSWER_ID_PATTERN.test(answerId));
  });
  if (!isEveryAnswerUsable) {
    return null;
  }
  return cleanPrompts;
}

// Counts one finished online Unlimited run's answers, through migration
// 011's destinycorridors_destinillion_record_practice, into the same counts
// as the Daily set's, with the same weight. The function counts a game at
// most once and only an Unlimited game whose set the server picked for it (its
// stored context's s); there is no daily cap per address (by choice).
// finish.js has already checked the run's timing.
// Never throws: failures are logged. Returns the function's status ("ok",
// "already_counted", "not_issued", ...), "bad_input" when the
// lists are not usable, or null without 007 or 011 (or when the call fails).
// { gameId: uuid, prompts: ["wx-hand-cannon", ...], answers: ["1k9xq2a" | "", ...], request }
export async function recordPracticeGame({ gameId, prompts, answers, request }) {
  const cleanPrompts = recordablePrompts(prompts, answers);
  if (cleanPrompts === null || typeof gameId !== "string" || !request || !request.headers) {
    return "bad_input";
  }
  if (!isDatabaseReady || !isPracticeCountingReady) {
    return null;
  }
  try {
    const status = await callRemoteProcedure("destinycorridors_destinillion_record_practice", {
      p_game_id: gameId,
      p_prompts: cleanPrompts,
      p_answers: answers.slice(),
    });
    if (typeof status !== "string") {
      return null;
    }
    return status;
  } catch (error) {
    // A missing 011 switches off practice counting only, never the 007
    // calls the Daily set needs.
    if (MISSING_OBJECT_PATTERN.test(messageOf(error))) {
      isPracticeCountingReady = false;
      console.warn("Destinillion: migration 011 is not applied; online Unlimited runs are not counted.");
      return null;
    }
    console.error("Destinillion: a finished practice run could not be counted.", messageOf(error));
    return null;
  }
}

// Every approved community question, kept warm for ten minutes. Rows as
// stored, with only QUESTION_COLUMNS.
async function approvedQuestions() {
  if (!isFresh(keptQuestions)) {
    const promise = restAll(`destinycorridors_questions?status=eq.approved&select=${QUESTION_COLUMNS}&order=created_at.asc,id.asc`);
    keptQuestions = { keptAt: Date.now(), promise };
    promise.catch(() => {
      if (keptQuestions !== null && keptQuestions.promise === promise) {
        keptQuestions = null;
      }
    });
  }
  return keptQuestions.promise;
}

// The text, or null when it is missing or empty.
function textOrNull(value) {
  if (typeof value !== "string" || value === "") {
    return null;
  }
  return value;
}

// Approved community questions that can be bonus prompts (isBonusEligible),
// in a fixed order:
// [{ id: "<question uuid>", category: "character", prompt: "Who ...?", answer: "Cayde-6",
//    explanation: "..." | null, imageUrl: "https://..." | null, imageCredit: "..." | null }]
// answer is the right choice's text. [] when there are none (there are none
// yet) or when they cannot be read. Never throws.
export async function eligibleQuestions(data) {
  try {
    const rows = await approvedQuestions();
    const questions = [];
    for (const row of rows) {
      if (!Array.isArray(row.choices) || !Number.isInteger(row.answer)) {
        continue;
      }
      const rightChoice = row.choices[row.answer];
      if (typeof rightChoice !== "string") {
        continue;
      }
      let isEligible = false;
      try {
        isEligible = isBonusEligible(
          { id: row.id, category: row.category, prompt: row.prompt, choices: row.choices, answer: row.answer },
          data,
        );
      } catch (error) {
        isEligible = false;
      }
      if (!isEligible) {
        continue;
      }
      questions.push({
        id: row.id,
        category: row.category,
        prompt: row.prompt,
        answer: rightChoice,
        explanation: textOrNull(row.explanation),
        imageUrl: publicUrl(row.image_path),
        imageCredit: textOrNull(row.image_credit),
      });
    }
    return questions;
  } catch (error) {
    console.error("Destinillion: community questions could not be read.", messageOf(error));
    return [];
  }
}

// The key the daily seeds are made with: HMAC-SHA256 of DAILY_KEY_LABEL under
// the service key. Made once per service key value.
function dailyKey() {
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  if (!serviceKey) {
    throw new Error("Destinillion: SUPABASE_SERVICE_KEY is needed for the daily seed.");
  }
  if (keptDailyKey === null || keptDailyKey.serviceKey !== serviceKey) {
    const key = createHmac("sha256", serviceKey).update(DAILY_KEY_LABEL).digest();
    keptDailyKey = { serviceKey, key };
  }
  return keptDailyKey.key;
}

// The daily seed of a day: seedFromNumber(definition.code, the first 32 bits
// of HMAC-SHA256(key, `${definition.id}|${day}`)), where key is
// HMAC-SHA256(SUPABASE_SERVICE_KEY, "destinycorridors destinillion daily seed v1").
// Every instance agrees, and nobody without the service key can predict it.
// Used without 007, and with 007 as the seed a new day is claimed with.
export function dailyFallbackSeed(definition, day) {
  const digest = createHmac("sha256", dailyKey()).update(`${definition.id}|${day}`).digest();
  return seedFromNumber(definition.code, digest.readUInt32BE(0));
}

// The seed a daily set is built from (definition.buildDaily's options.seed),
// for the day whose daily seed is `seed` (parsed): seedFromNumber(code, the
// first 32 bits of HMAC-SHA256(key, "set|" + seed.text)), with the same key
// as dailyFallbackSeed. Server only and never sent, so a browser holding the
// daily seed cannot rebuild the set from it.
export function dailySetSeed(definition, seed) {
  const digest = createHmac("sha256", dailyKey()).update(`${SET_SEED_PREFIX}${seed.text}`).digest();
  return seedFromNumber(definition.code, digest.readUInt32BE(0));
}

// The random sources a daily set is built with (buildContext's
// randomSourceFor option), for the day whose daily seed is `seed` (parsed).
// Returns function(attempt) -> nextRandomNumber, where each call of
// nextRandomNumber gives the next unsigned 32 bit integer of the stream
// HMAC-SHA256(key, "set stream|<game id>|<daily seed>|<attempt>|<block>"),
// block 0, 1, 2 ... in turn, eight numbers per block (big-endian), with the
// same key as dailyFallbackSeed. The same day and try always give the same
// numbers, so every instance (and a rebuild without 007) builds the same
// set; without the key nothing about them can be worked out. Server only:
// neither the key nor any block is ever sent.
export function dailyRandomSources(definition, seed) {
  const key = dailyKey();
  const streamName = `${SET_STREAM_PREFIX}${definition.id}|${seed.text}`;
  return function randomSourceFor(attempt) {
    let blockNumber = 0;
    let block = Buffer.alloc(0);
    let offset = 0;
    return function nextRandomNumber() {
      if (offset >= block.length) {
        block = createHmac("sha256", key).update(`${streamName}|${attempt}|${blockNumber}`).digest();
        blockNumber += 1;
        offset = 0;
      }
      const number = block.readUInt32BE(offset);
      offset += STREAM_NUMBER_BYTES;
      return number;
    };
  };
}

// The options buildDaily is given for the day whose daily seed is `seed`:
// the set seed, the day's secret random stream and the recent sets.
function dailyBuildOptions(definition, seed, recentSets) {
  return {
    seed: dailySetSeed(definition, seed),
    randomSourceFor: dailyRandomSources(definition, seed),
    recentSets,
  };
}

// The template ids of the daily sets of the RECENT_DAYS days before `day`,
// newest first: entry 0 is the day before, entry 1 two days before, and so
// on, with [] for a day nobody played (so a position is always a distance in
// days). All [] without 007.
async function recentDailySets(definition, day) {
  const oldestDay = shiftDay(day, -RECENT_DAYS);
  const reply = await withDatabase(() => {
    return rest(
      `destinycorridors_destinillion_days?game=eq.${definition.id}&day=lt.${day}&day=gte.${oldestDay}` +
        "&select=day,templates&order=day.desc",
    );
  });
  const templatesByDay = new Map();
  if (reply.isAvailable && Array.isArray(reply.value)) {
    for (const row of reply.value) {
      if (Array.isArray(row.templates)) {
        templatesByDay.set(row.day, row.templates.slice());
      }
    }
  }
  const recentSets = [];
  for (let daysBack = 1; daysBack <= RECENT_DAYS; daysBack += 1) {
    const earlierDay = shiftDay(day, -daysBack);
    if (templatesByDay.has(earlierDay)) {
      recentSets.push(templatesByDay.get(earlierDay));
    } else {
      recentSets.push([]);
    }
  }
  return recentSets;
}

// The 503 for a day whose set cannot be built or stored.
function noSetError() {
  return new HttpError(503, "no_set", "Today's set is not ready. Try again in a minute.");
}

// A stored day row as { seed, context }, or null when its seed cannot be
// read for this game.
function storedRun(definition, row) {
  if (!row || typeof row.seed !== "string" || !row.context || typeof row.context !== "object") {
    return null;
  }
  const seed = parseSeed(row.seed);
  if (!seed || seed.code !== definition.code) {
    return null;
  }
  return { seed, context: row.context };
}

// Builds the day's set, or throws no_set. Returns the daily seed (the day's
// public name) with the set, which is built from the day's secret random
// stream (dailyBuildOptions).
async function buildDailyRun(definition, day, recentSets) {
  const seed = dailyFallbackSeed(definition, day);
  const context = await definition.buildDaily(day, dailyBuildOptions(definition, seed, recentSets));
  if (!context || typeof context !== "object") {
    throw noSetError();
  }
  return { seed, context };
}

// Finds or makes the day's set (see dailyRun).
async function findOrMakeDailyRun(definition, day) {
  const storedReply = await withDatabase(() => {
    return rest(`destinycorridors_destinillion_days?game=eq.${definition.id}&day=eq.${day}&select=seed,context`);
  });
  if (!storedReply.isAvailable) {
    return buildDailyRun(definition, day, []);
  }
  if (Array.isArray(storedReply.value) && storedReply.value.length > 0) {
    const stored = storedRun(definition, storedReply.value[0]);
    if (stored === null) {
      throw noSetError();
    }
    return stored;
  }

  // Nobody has played this day yet: build it and claim it. Another instance
  // may claim it first; then its set is the one that stands.
  const recentSets = await recentDailySets(definition, day);
  const built = await buildDailyRun(definition, day, recentSets);
  const claimReply = await withDatabase(() => {
    return callRemoteProcedure("destinycorridors_destinillion_day", {
      p_game: definition.id,
      p_day: day,
      p_seed: built.seed.text,
      p_context: built.context,
    });
  });
  if (!claimReply.isAvailable) {
    return built;
  }
  if (!Array.isArray(claimReply.value) || claimReply.value.length === 0) {
    throw noSetError();
  }
  const claimed = storedRun(definition, claimReply.value[0]);
  if (claimed === null) {
    throw noSetError();
  }
  return claimed;
}

// Forgets kept daily sets of days before yesterday.
function forgetOldDailyRuns(day) {
  const yesterday = shiftDay(day, -1);
  for (const runKey of dailyRuns.keys()) {
    const keptDay = runKey.slice(runKey.lastIndexOf("|") + 1);
    if (keptDay < yesterday) {
      dailyRuns.delete(runKey);
    }
  }
}

// The day's set for a daily game: { seed, context } with seed a parsed seed
// ({ text, code, number }) and context the full stored context.
// With 007: the stored row for (game, day); or, for the day's first player,
// definition.buildDaily(day, { seed, randomSourceFor, recentSets }) with the
// day's set seed and secret random stream (dailyBuildOptions), claimed with
// the daily seed through
// destinycorridors_destinillion_day (a concurrent first start
// may win, and then its set is returned). Without 007: the same build with
// no recent sets, kept per instance for the day. Throws HttpError 503 no_set
// when no set can be built, and an upstream error when the database fails.
export async function dailyRun(definition, day) {
  const runKey = `${definition.id}|${day}`;
  if (!dailyRuns.has(runKey)) {
    forgetOldDailyRuns(day);
    const promise = findOrMakeDailyRun(definition, day);
    dailyRuns.set(runKey, promise);
    // A failure is not kept: the next start tries again.
    promise.catch(() => {
      if (dailyRuns.get(runKey) === promise) {
        dailyRuns.delete(runKey);
      }
    });
  }
  return dailyRuns.get(runKey);
}

// The 403 for a daily seed whose day has not ended.
function dailyLockedError() {
  return new HttpError(
    403,
    "daily_locked",
    "That is a daily set that has not ended yet. It can be played as practice after the 17:00 UTC reset.",
  );
}

// For a pasted DN seed. Throws HttpError(403, "daily_locked") when it is the
// daily seed of today or a later day; returns that day's stored context when
// it is an earlier day's daily seed (without 007, or with no stored row, the
// day's set is built again from the rows as they are now); returns null when
// it is not a daily seed (the caller then builds a practice set).
export async function pastDailyContext(definition, seed) {
  if (!seed || typeof seed.text !== "string" || seed.code !== definition.code) {
    return null;
  }
  const today = dayOf();

  const storedReply = await withDatabase(() => {
    return rest(
      `destinycorridors_destinillion_days?game=eq.${definition.id}&seed=eq.${encodeURIComponent(seed.text)}&select=day,context`,
    );
  });
  if (storedReply.isAvailable && Array.isArray(storedReply.value) && storedReply.value.length > 0) {
    const row = storedReply.value[0];
    if (row.day >= today) {
      throw dailyLockedError();
    }
    return row.context;
  }

  // Not stored: it may still be a day's seed (a day played before 007, or
  // today's set while 007 is missing). Tomorrow is checked too, for a clock
  // that is a little ahead.
  for (let daysBack = -1; daysBack <= BOARD_DAYS_BACK; daysBack += 1) {
    const day = shiftDay(today, -daysBack);
    if (dailyFallbackSeed(definition, day).text !== seed.text) {
      continue;
    }
    if (day >= today) {
      throw dailyLockedError();
    }
    const context = await definition.buildDaily(day, dailyBuildOptions(definition, seed, []));
    if (!context || typeof context !== "object") {
      return null;
    }
    return context;
  }
  return null;
}

// For tests only: forgets every kept value and assumes 007 again, as a fresh
// instance would.
export function forgetEverythingForTests() {
  isDatabaseReady = true;
  isPracticeCountingReady = true;
  isFameReady = true;
  keptRows = null;
  keptQuestions = null;
  keptDailyKey = null;
  dailyRuns.clear();
}

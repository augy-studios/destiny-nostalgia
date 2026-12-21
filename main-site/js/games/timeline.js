// Timeline: place Destiny's story on a line. Each question names something and
// the player taps or drags a marker to where it belongs, nudges it, and locks
// it in. The answer is then revealed, with how far off the placement was, and
// the thing stays on the line as a labelled landmark for the rest of the game.
//
// There are two kinds of line:
//
//   The dated line, from the info base's releases table (Destiny's games,
//   expansions, seasons and episodes). A question asks when a release
//   launched (most of them) or when it ended (about a quarter, for releases
//   that have an end date). The line is a calendar with year ticks, and the
//   marker sits on a day.
//
//   The lore line, from the lore timeline table. Its events have no dates,
//   only a story order and an era, so a question asks where an event falls.
//   The line has evenly spaced slots, one per event in sort_order, drawn as
//   labelled era bands. The marker snaps to a slot. An era is only a label:
//   the data's eras are not strictly in order, so a band is a run of events
//   next to each other in sort_order that share an era (the same era can have
//   more than one band).
//
// Scoring, before the engine's speed, progress, length and pace factors:
//
//   Dated (pointsForDaysOff): 1000 when within 14 days of the real date, then
//   falling smoothly to 0 at 365 days off along
//       base = 1000 * ((365 - off) / 351) ^ 2        (351 is 365 - 14)
//   so a month off is about 880, three months about 520, six months about 190.
//
//   Lore (pointsForSlotsOff): 1000 for the right slot, then falling smoothly
//   to 0 at 6 slots off along
//       base = 1000 * ((6 - off) / 6) ^ 2
//   which is 694, 444, 250, 111 and 28 for 1 to 5 slots off.
//
// The engine's speed factor is x1.5 at once, x1.0 at turnTargetMilliseconds, down to
// x0.5, and later questions are worth more (js/engine/rules.js). Each
// question's clock runs only while it is open (isTurnOpen): reading the answer
// costs nothing. There is no time limit, and undo is off, because the answer
// shows as soon as a placement is locked in.
//
// The rules (setup to turnOutcome) are pure, as every game's must be. The
// questions come in the context, built by buildContext: on the server by
// serverContext, in the browser by localContext from the info base's saved
// copy. boardHtml draws the line as HTML text for the play page
// (js/play/timeline.js) and for replays.
//
// One implementation makes five games (makeTimelineGame), each with its own
// code, seeds and leaderboard, the same way Close Up's choices are:
//   "Timeline"           TL    (choice "Both")    every dated release
//   "Timeline: Destiny 1" TL1  (choice "Destiny 1") releases that include Destiny 1
//   "Timeline: Destiny 2" TL2  (choice "Destiny 2") releases that include Destiny 2
//   "Timeline: Lore"     TLL   (choice "Lore")    the lore line
//   "Timeline: Mixed"    TLM   (choice "Mixed")   five release and five lore
//                                                 questions, in a shuffled order
// The base game lists the five in its `variants`; each choice says `variantOf`.
//
// Dates are whole day numbers (days since 1970-01-01, UTC), so the context is
// small and no clock, time zone or Date object is involved. A release counts
// only when it has a valid launch date. Its end date counts only when it is
// after the launch and no later than the newest launch date in the table: a
// date after that has not happened yet as far as the table knows. The game
// never uses today's date, so it is the same game on every machine and day.
//
// The stored context is { v, r, o, q }, and a game keeps only the parts its
// questions need. The short keys are:
//   v  the context version (CONTEXT_VERSION)
//   r  the dated line's range, [first day, last day], as day numbers; it
//      starts on the first of a month and runs a few months either side of the
//      earliest and latest dates
//   o  the lore line: { n, b, f, l }
//        n  the number of slots (events)
//        b  the era bands, in order: [[era, first slot, last slot], ...],
//           which together cover slots 0 to n - 1 exactly
//        f  the name of the first event    l  the name of the last event
//   q  the questions of the game, in order, and every question is
//      { n, s, t, d, w }:
//        n  the name of the release or event      s  its slug
//        t  "l" (when did it launch), "e" (when did it end) or "o" (where
//           does the lore event fall)
//        d  the answer: a day number for "l" and "e", a slot from 0 for "o"
//        w  "o" questions only: the event's when_text, as written

import { hashString, randomSource, shuffle } from "../engine/seed.js";

export const QUESTIONS = 10;
// A game with fewer different questions than this cannot be made.
export const MIN_QUESTIONS = 3;
// A placement this close to the real date (in days) earns the full points.
export const FULL_POINTS_DAYS = 14;
// A placement this far off (in days) or further earns nothing.
export const ZERO_POINTS_DAYS = 365;
export const FULL_POINTS = 1000;
// A lore placement this many slots off or further earns nothing.
export const ZERO_POINTS_SLOTS = 6;
// One nudge on the dated line, in days; and on the lore line, in slots, with
// Shift held (the dated line moves a calendar month with Shift instead).
export const NUDGE_DAYS = 7;
export const BIG_NUDGE_SLOTS = 5;
// How many months the dated line runs beyond its first and last dates.
const MARGIN_MONTHS = 3;
const CONTEXT_VERSION = 1;
const MAX_STORED_QUESTIONS = 30;
// A dated line longer than this (in days, about 82 years) is not believed.
const MAX_RANGE_DAYS = 30000;
// The most slots and bands a lore line may have.
const MAX_SLOTS = 200;
const MAX_BANDS = 100;
// How many of a mixed game's questions come from the lore line, at most.
const MIXED_LORE_QUESTIONS = 5;

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ---------------------------------------------------------------------------
// Dates as day numbers
// ---------------------------------------------------------------------------

// The day number (days since 1970-01-01) of a calendar date. month is 1 to 12.
// Whole-number maths only (the "days from civil" method), so it is the same
// everywhere. Years before 1 are not supported.
export function daysFromCivil(year, month, dayOfMonth) {
  let shiftedYear = year;
  let shiftedMonth = month - 3;
  if (month <= 2) {
    shiftedYear = year - 1;
    shiftedMonth = month + 9;
  }
  const era = Math.floor(shiftedYear / 400);
  const yearOfEra = shiftedYear - era * 400;
  const dayOfYear = Math.floor((153 * shiftedMonth + 2) / 5) + dayOfMonth - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

// The calendar date of a day number, as { year, month, day } with month 1 to 12.
export function civilFromDays(dayNumber) {
  const shiftedDay = dayNumber + 719468;
  const era = Math.floor(shiftedDay / 146097);
  const dayOfEra = shiftedDay - era * 146097;
  const yearOfEra = Math.floor((dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365);
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthFromMarch = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthFromMarch + 2) / 5) + 1;
  let month = monthFromMarch - 9;
  let year = yearOfEra + era * 400;
  if (monthFromMarch < 10) {
    month = monthFromMarch + 3;
  }
  if (month <= 2) {
    year = year + 1;
  }
  return { year, month, day };
}

// The day number of the first of a month, where monthNumber may run past 12 or
// below 1 (13 is January of the next year, 0 is December of the year before).
export function monthStartDay(year, monthNumber) {
  const monthsFromJanuary = year * 12 + (monthNumber - 1);
  const wholeYear = Math.floor(monthsFromJanuary / 12);
  const monthInYear = monthsFromJanuary - wholeYear * 12 + 1;
  return daysFromCivil(wholeYear, monthInYear, 1);
}

// The day number for "2018-09-04" (a date column as the database sends it),
// or null when the text is not a real calendar date.
export function dayFromIso(text) {
  if (typeof text !== "string") {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const dayOfMonth = Number(match[3]);
  if (year < 1900 || month < 1 || month > 12 || dayOfMonth < 1) {
    return null;
  }
  const dayNumber = daysFromCivil(year, month, dayOfMonth);
  const check = civilFromDays(dayNumber);
  if (check.year !== year || check.month !== month || check.day !== dayOfMonth) {
    return null;
  }
  return dayNumber;
}

// A day number as "14 Sep 2018".
export function formatDay(dayNumber) {
  const date = civilFromDays(dayNumber);
  return `${date.day} ${MONTH_NAMES[date.month - 1]} ${date.year}`;
}

// A day number moved by a number of calendar months (negative goes back),
// keeping the day of the month, or the last day of a shorter month.
export function addMonths(dayNumber, monthCount) {
  const date = civilFromDays(dayNumber);
  const firstOfMonth = monthStartDay(date.year, date.month + monthCount);
  const firstOfNext = monthStartDay(date.year, date.month + monthCount + 1);
  return Math.min(firstOfMonth + date.day - 1, firstOfNext - 1);
}

// Keeps a day inside the dated line's range. range is { start, end }.
export function clampDay(range, dayNumber) {
  return Math.max(range.start, Math.min(range.end, dayNumber));
}

// How far a dated placement was from the real date, in words: "3 weeks
// early", "2 days late", "exactly right". difference is placed day minus real
// day.
export function offByText(difference) {
  const distance = Math.abs(difference);
  if (distance === 0) {
    return "exactly right";
  }
  let amount;
  if (distance < FULL_POINTS_DAYS) {
    amount = `${distance} day`;
    if (distance !== 1) {
      amount = `${distance} days`;
    }
  } else if (distance < 60) {
    amount = `${Math.round(distance / 7)} weeks`;
  } else if (distance < 730) {
    amount = `${Math.round(distance / 30.4375)} months`;
  } else {
    let years = Math.floor(distance / 365.25);
    let months = Math.round((distance - years * 365.25) / 30.4375);
    if (months === 12) {
      years = years + 1;
      months = 0;
    }
    amount = `${years} years`;
    if (months === 1) {
      amount = `${years} years and 1 month`;
    } else if (months > 1) {
      amount = `${years} years and ${months} months`;
    }
  }
  if (difference < 0) {
    return `${amount} early`;
  }
  return `${amount} late`;
}

// How far a lore placement was from the right slot, in words: "2 events too
// early", "1 event too late", "exactly right". difference is placed slot
// minus the right slot.
export function slotsOffText(difference) {
  const distance = Math.abs(difference);
  if (distance === 0) {
    return "exactly right";
  }
  let amount = `${distance} events`;
  if (distance === 1) {
    amount = "1 event";
  }
  if (difference < 0) {
    return `${amount} too early`;
  }
  return `${amount} too late`;
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

// The base points (0 to 1000) for a dated placement that many days from the
// real date, before speed and progress. See the top of this file for the
// curve. Whole numbers only, rounded to the nearest point.
export function pointsForDaysOff(daysOff) {
  const distance = Math.abs(daysOff);
  if (distance <= FULL_POINTS_DAYS) {
    return FULL_POINTS;
  }
  if (distance >= ZERO_POINTS_DAYS) {
    return 0;
  }
  const span = ZERO_POINTS_DAYS - FULL_POINTS_DAYS;
  const remaining = ZERO_POINTS_DAYS - distance;
  const square = span * span;
  return Math.floor((2 * FULL_POINTS * remaining * remaining + square) / (2 * square));
}

// The base points (0 to 1000) for a lore placement that many slots from the
// right one. See the top of this file for the curve.
export function pointsForSlotsOff(slotsOff) {
  const distance = Math.abs(slotsOff);
  if (distance >= ZERO_POINTS_SLOTS) {
    return 0;
  }
  const remaining = ZERO_POINTS_SLOTS - distance;
  const square = ZERO_POINTS_SLOTS * ZERO_POINTS_SLOTS;
  return Math.floor((2 * FULL_POINTS * remaining * remaining + square) / (2 * square));
}

// ---------------------------------------------------------------------------
// Building the questions (the context)
// ---------------------------------------------------------------------------

// Reads one releases table row into { slug, name, games, launch, end }, or
// null when the row has no usable name or launch date. end is a day number
// or null (not yet checked against the newest launch date).
function releaseFromRow(row) {
  if (row === null || row === undefined || typeof row !== "object") {
    return null;
  }
  if (typeof row.name !== "string" || row.name.trim() === "" || row.name.length >= 200) {
    return null;
  }
  const launch = dayFromIso(row.released_on);
  if (launch === null) {
    return null;
  }
  let slug = row.name.trim();
  if (typeof row.slug === "string" && row.slug !== "") {
    slug = row.slug;
  }
  let games = [];
  if (Array.isArray(row.games)) {
    games = row.games.filter((gameCode) => {
      return gameCode === "d1" || gameCode === "d2";
    });
  }
  return { slug, name: row.name.trim(), games, launch, end: dayFromIso(row.ended_on) };
}

// Puts two things with a slug and a name in a fixed order (by slug, then
// name): the order the shuffle starts from, so it must never change, or the
// same seed would pick different questions on the browser and the server.
function compareBySlug(firstItem, secondItem) {
  if (firstItem.slug < secondItem.slug) {
    return -1;
  }
  if (firstItem.slug > secondItem.slug) {
    return 1;
  }
  if (firstItem.name < secondItem.name) {
    return -1;
  }
  if (firstItem.name > secondItem.name) {
    return 1;
  }
  return 0;
}

// The dated releases of a table, each once, with end dates that have not
// happened yet (after the newest launch date in the whole table), or that are
// not after the launch, removed.
export function datedReleases(rows) {
  const releases = [];
  const seenSlugs = new Set();
  for (const row of rows) {
    const release = releaseFromRow(row);
    if (release === null || seenSlugs.has(release.slug)) {
      continue;
    }
    seenSlugs.add(release.slug);
    releases.push(release);
  }
  let newestLaunch = null;
  for (const release of releases) {
    if (newestLaunch === null || release.launch > newestLaunch) {
      newestLaunch = release.launch;
    }
  }
  for (const release of releases) {
    if (release.end !== null && (release.end <= release.launch || release.end > newestLaunch)) {
      release.end = null;
    }
  }
  return releases.sort(compareBySlug);
}

// The dated line's range for a list of releases: from the first of the month
// a few months before the earliest date to the first of the month a few
// months after the latest one. Returns { start, end } as day numbers, or null
// for no releases.
export function rangeFor(releases) {
  if (releases.length === 0) {
    return null;
  }
  let earliest = releases[0].launch;
  let latest = releases[0].launch;
  for (const release of releases) {
    earliest = Math.min(earliest, release.launch);
    latest = Math.max(latest, release.launch);
    if (release.end !== null) {
      latest = Math.max(latest, release.end);
    }
  }
  const firstDate = civilFromDays(earliest);
  const lastDate = civilFromDays(latest);
  return {
    start: monthStartDay(firstDate.year, firstDate.month - MARGIN_MONTHS),
    end: monthStartDay(lastDate.year, lastDate.month + MARGIN_MONTHS + 1),
  };
}

// The lore events of a lore_timeline table, each once, in story order
// (sort_order, then slug, and only that: the era never decides the order).
// Each is { slug, name, order, era, whenText }; rows with no name or number
// for sort_order are left out.
export function loreEvents(rows) {
  const events = [];
  const seenSlugs = new Set();
  for (const row of rows) {
    if (row === null || row === undefined || typeof row !== "object") {
      continue;
    }
    if (typeof row.name !== "string" || row.name.trim() === "" || row.name.length >= 200) {
      continue;
    }
    const order = Number(row.sort_order);
    if (row.sort_order === null || row.sort_order === undefined || !Number.isFinite(order)) {
      continue;
    }
    let slug = row.name.trim();
    if (typeof row.slug === "string" && row.slug !== "") {
      slug = row.slug;
    }
    if (seenSlugs.has(slug)) {
      continue;
    }
    seenSlugs.add(slug);
    let era = "";
    if (typeof row.era === "string") {
      era = row.era.trim().slice(0, 60);
    }
    let whenText = "";
    if (typeof row.when_text === "string") {
      whenText = row.when_text.trim().slice(0, 120);
    }
    events.push({ slug, name: row.name.trim(), order, era, whenText });
  }
  return events.sort((firstEvent, secondEvent) => {
    if (firstEvent.order !== secondEvent.order) {
      return firstEvent.order - secondEvent.order;
    }
    return compareBySlug(firstEvent, secondEvent);
  });
}

// The era bands of a list of lore events in story order: [[era, first slot,
// last slot], ...]. A band is a run of events next to each other that share
// an era, so the same era can come back as a second band later on.
export function loreBands(events) {
  const bands = [];
  events.forEach((event, slot) => {
    const lastBand = bands[bands.length - 1];
    if (lastBand !== undefined && lastBand[0] === event.era) {
      lastBand[2] = slot;
    } else {
      bands.push([event.era, slot, slot]);
    }
  });
  return bands;
}

// The era of a slot, from the bands ("" when none covers it).
export function eraOfSlot(lore, slot) {
  for (const band of lore.bands) {
    if (slot >= band[1] && slot <= band[2]) {
      return band[0];
    }
  }
  return "";
}

// Picks the dated questions for a game: up to `count` of them, from the
// releases in `pool`. Most ask for a launch, and about a quarter (a quarter
// of count, rounded down, plus a random 0 or 1) ask for an end. A release is
// asked about twice (launch and end) only when there are not enough others.
// Each (release, launch or end) pair is used at most once. Returns questions
// in the stored form { n, s, t, d }.
function pickDatedQuestions(pool, generator, count) {
  const wantedEnds = Math.floor(count / 4) + (generator() % 2);
  const shuffledLaunches = shuffle(pool, generator);
  const shuffledEnds = shuffle(
    pool.filter((release) => {
      return release.end !== null;
    }),
    generator,
  );
  // The wanted ends first, then launches of releases not yet asked about,
  // then launches of the ones that were, then any ends left over.
  const picks = [];
  const askedSlugs = new Set();
  for (const release of shuffledEnds.slice(0, wantedEnds)) {
    picks.push({ release, isEnd: true });
    askedSlugs.add(release.slug);
  }
  for (const release of shuffledLaunches) {
    if (!askedSlugs.has(release.slug)) {
      picks.push({ release, isEnd: false });
    }
  }
  for (const release of shuffledLaunches) {
    if (askedSlugs.has(release.slug)) {
      picks.push({ release, isEnd: false });
    }
  }
  for (const release of shuffledEnds.slice(wantedEnds)) {
    picks.push({ release, isEnd: true });
  }
  return picks.slice(0, count).map((pick) => {
    if (pick.isEnd) {
      return { n: pick.release.name, s: pick.release.slug, t: "e", d: pick.release.end };
    }
    return { n: pick.release.name, s: pick.release.slug, t: "l", d: pick.release.launch };
  });
}

// The questions for one game. sources is { releases, lore }, each the rows of
// that table (or missing). options says what the game uses: { useReleases,
// useLore, filter } where filter is "d1", "d2" or null to keep only releases
// that include that game. `gameId` is mixed into the seed so each choice plays
// a different game from the same seed text. Deterministic for a seed and a set
// of rows. Never asks the same thing twice. When fewer than QUESTIONS
// different questions exist the game is shorter, and below MIN_QUESTIONS
// there is no game (null).
export function buildContext(sources, seed, gameId = "timeline", options = { useReleases: true, useLore: false, filter: null }) {
  let pool = [];
  if (options.useReleases && Array.isArray(sources.releases)) {
    pool = datedReleases(sources.releases).filter((release) => {
      if (options.filter === null || options.filter === undefined) {
        return true;
      }
      return release.games.includes(options.filter);
    });
  }
  let events = [];
  if (options.useLore && Array.isArray(sources.lore)) {
    events = loreEvents(sources.lore);
  }
  const generator = randomSource(hashString(`${seed.text}|${gameId}|${CONTEXT_VERSION}`));

  // How many questions come from each line. A mixed game takes up to five
  // from the lore line and the rest from the releases, and whichever line
  // runs short hands its places to the other.
  let loreCount = 0;
  let datedCount = 0;
  if (options.useReleases && options.useLore) {
    loreCount = Math.min(events.length, MIXED_LORE_QUESTIONS);
    datedCount = QUESTIONS - loreCount;
  } else if (options.useLore) {
    loreCount = QUESTIONS;
  } else {
    datedCount = QUESTIONS;
  }
  let datedQuestions = [];
  if (pool.length > 0) {
    datedQuestions = pickDatedQuestions(pool, generator, datedCount);
  }
  if (options.useReleases && options.useLore) {
    loreCount = Math.min(events.length, QUESTIONS - datedQuestions.length);
  }
  // The keys of each question are the stored short keys described at the top
  // of this file.
  const loreQuestions = shuffle(events, generator)
    .slice(0, loreCount)
    .map((event) => {
      return { n: event.name, s: event.slug, t: "o", d: events.indexOf(event), w: event.whenText };
    });
  const questions = shuffle([...datedQuestions, ...loreQuestions], generator);
  if (questions.length < MIN_QUESTIONS) {
    return null;
  }
  const context = { v: CONTEXT_VERSION };
  if (datedQuestions.length > 0) {
    const range = rangeFor(pool);
    context.r = [range.start, range.end];
  }
  if (loreQuestions.length > 0) {
    context.o = { n: events.length, b: loreBands(events), f: events[0].name, l: events[events.length - 1].name };
  }
  context.q = questions;
  return context;
}

// The message for when a game cannot be filled. choiceLabel is the choice's
// short name ("Both", "Destiny 1", "Destiny 2", "Lore" or "Mixed").
function notEnoughMessage(choiceLabel) {
  if (choiceLabel === "Lore") {
    return "There aren't enough lore timeline events to make a Timeline game yet.";
  }
  if (choiceLabel === "Mixed") {
    return "There aren't enough dated releases and lore events to make a Timeline game yet.";
  }
  if (choiceLabel === "Both") {
    return "There aren't enough dated releases to make a Timeline game yet.";
  }
  return `There aren't enough dated ${choiceLabel} releases to make a Timeline game yet.`;
}

// ---------------------------------------------------------------------------
// Reading the tables (server and browser)
// ---------------------------------------------------------------------------

// Server only: rows of the releases and lore tables, kept warm for ten
// minutes, with only the columns the game needs.
const keptRows = new Map();
const KEPT_LIFETIME_MILLISECONDS = 10 * 60 * 1000;

// Server only: every row of a table for one query (a PostgREST path), kept for
// ten minutes.
async function tableRows(path) {
  const kept = keptRows.get(path);
  if (kept !== undefined && Date.now() - kept.keptAt < KEPT_LIFETIME_MILLISECONDS) {
    return kept.rows;
  }
  const { restAll } = await import("../../api/_lib/supabase.js");
  const rows = await restAll(path);
  keptRows.set(path, { keptAt: Date.now(), rows });
  return rows;
}

// Browser only: the info base's saved copy of its curated tables. js/infobase.js
// saves the whole bundle as one value, { version, tables, savedAt }, under the
// key "bundle" in the "infobase" store of the "destinycorridors" database; the
// releases are tables.releases and the lore events tables.lore_timeline.
// Resolves to the tables object, or null when there is no saved copy or the
// browser cannot read it.
function savedTables() {
  return new Promise((resolve) => {
    try {
      const openRequest = globalThis.indexedDB.open("destinycorridors", 1);
      openRequest.onupgradeneeded = () => {
        if (!openRequest.result.objectStoreNames.contains("infobase")) {
          openRequest.result.createObjectStore("infobase");
        }
      };
      openRequest.onerror = () => {
        resolve(null);
      };
      openRequest.onsuccess = () => {
        try {
          const getRequest = openRequest.result.transaction("infobase").objectStore("infobase").get("bundle");
          getRequest.onsuccess = () => {
            const saved = getRequest.result;
            if (saved === null || saved === undefined || saved.tables === null || saved.tables === undefined) {
              resolve(null);
              return;
            }
            resolve(saved.tables);
          };
          getRequest.onerror = () => {
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

// The error for a stored context that cannot be read.
function damagedError() {
  return new Error("Something's wrong with this game's timeline. Try starting a new game.");
}

// Checks the stored lore line ({ n, b, f, l }, see the top of this file) and
// returns it with readable names, or throws when it is damaged.
function loreFromStored(rawLore) {
  if (rawLore === null || typeof rawLore !== "object" || Array.isArray(rawLore)) {
    throw damagedError();
  }
  if (!Number.isInteger(rawLore.n) || rawLore.n < 2 || rawLore.n > MAX_SLOTS) {
    throw damagedError();
  }
  if (typeof rawLore.f !== "string" || rawLore.f === "" || rawLore.f.length >= 200) {
    throw damagedError();
  }
  if (typeof rawLore.l !== "string" || rawLore.l === "" || rawLore.l.length >= 200) {
    throw damagedError();
  }
  if (!Array.isArray(rawLore.b) || rawLore.b.length < 1 || rawLore.b.length > MAX_BANDS) {
    throw damagedError();
  }
  // The bands must run on from one another and cover every slot.
  let nextSlot = 0;
  const bands = rawLore.b.map((rawBand) => {
    if (!Array.isArray(rawBand) || rawBand.length !== 3) {
      throw damagedError();
    }
    const [era, firstSlot, lastSlot] = rawBand;
    if (typeof era !== "string" || era.length > 60 || firstSlot !== nextSlot || !Number.isInteger(lastSlot) || lastSlot < firstSlot || lastSlot >= rawLore.n) {
      throw damagedError();
    }
    nextSlot = lastSlot + 1;
    return [era, firstSlot, lastSlot];
  });
  if (nextSlot !== rawLore.n) {
    throw damagedError();
  }
  return { slots: rawLore.n, bands, firstName: rawLore.f, lastName: rawLore.l };
}

// Checks one stored question (keys described at the top of this file) against
// the lines and returns it with readable names; throws when it is damaged.
// line is "dated" or "lore"; answer is a day number or a slot.
function questionFromStored(rawQuestion, range, lore) {
  if (rawQuestion === null || typeof rawQuestion !== "object" || Array.isArray(rawQuestion)) {
    throw damagedError();
  }
  if (typeof rawQuestion.n !== "string" || rawQuestion.n.trim() === "" || rawQuestion.n.length >= 200) {
    throw damagedError();
  }
  if (typeof rawQuestion.s !== "string" || rawQuestion.s === "" || rawQuestion.s.length >= 200) {
    throw damagedError();
  }
  if (!Number.isInteger(rawQuestion.d)) {
    throw damagedError();
  }
  if (rawQuestion.t === "l" || rawQuestion.t === "e") {
    if (range === null || rawQuestion.d < range.start || rawQuestion.d > range.end) {
      throw damagedError();
    }
    return { name: rawQuestion.n.trim(), slug: rawQuestion.s, line: "dated", isEnd: rawQuestion.t === "e", answer: rawQuestion.d, whenText: "", era: "" };
  }
  if (rawQuestion.t === "o") {
    if (lore === null || rawQuestion.d < 0 || rawQuestion.d >= lore.slots) {
      throw damagedError();
    }
    let whenText = "";
    if (rawQuestion.w !== undefined) {
      if (typeof rawQuestion.w !== "string" || rawQuestion.w.length > 120) {
        throw damagedError();
      }
      whenText = rawQuestion.w;
    }
    return { name: rawQuestion.n.trim(), slug: rawQuestion.s, line: "lore", isEnd: false, answer: rawQuestion.d, whenText, era: eraOfSlot(lore, rawQuestion.d) };
  }
  throw damagedError();
}

// The ids of the Timeline games, the base game first.
export const TIMELINE_IDS = ["timeline", "timeline-d1", "timeline-d2", "timeline-lore", "timeline-mixed"];

// The placement stored in a result: a day on the dated line, a slot on the
// lore line.
export function placedValue(question, result) {
  if (question.line === "lore") {
    return result.slot;
  }
  return result.day;
}

// The lowest and highest value the marker may take on a question's line: day
// numbers on the dated line, slots (from 0) on the lore line.
export function pickBounds(state, question) {
  if (question.line === "lore") {
    return { min: 0, max: state.lore.slots - 1 };
  }
  return { min: state.range.start, max: state.range.end };
}

// The value a tap at a fraction (0 to 1) along a question's line stands for:
// the nearest day on the dated line, the slot under it on the lore line.
export function valueFromFraction(state, question, fraction) {
  const bounds = pickBounds(state, question);
  const clamped = Math.max(0, Math.min(1, fraction));
  if (question.line === "lore") {
    return Math.max(bounds.min, Math.min(bounds.max, Math.floor(clamped * state.lore.slots)));
  }
  return Math.round(bounds.min + clamped * (bounds.max - bounds.min));
}

// A value moved by a number of nudges (negative goes back), kept inside the
// line. A nudge is a week on the dated line, or a calendar month with
// isBig; a slot on the lore line, or BIG_NUDGE_SLOTS with isBig.
export function nudgedValue(state, question, value, nudgeCount, isBig) {
  const bounds = pickBounds(state, question);
  let moved;
  if (question.line === "lore") {
    let step = 1;
    if (isBig) {
      step = BIG_NUDGE_SLOTS;
    }
    moved = value + nudgeCount * step;
  } else if (isBig) {
    moved = addMonths(value, nudgeCount);
  } else {
    moved = value + nudgeCount * NUDGE_DAYS;
  }
  return Math.max(bounds.min, Math.min(bounds.max, moved));
}

// The value in the middle of a question's line: where the marker starts when
// a key is pressed before anything was placed.
export function middleValue(state, question) {
  const bounds = pickBounds(state, question);
  return Math.round((bounds.min + bounds.max) / 2);
}

// A placement in words: "14 Sep 2018" on the dated line, "Position 12 of 30,
// Dark Age" on the lore line.
export function describeValue(state, question, value) {
  if (question.line === "lore") {
    const era = eraOfSlot(state.lore, value);
    if (era === "") {
      return `Position ${value + 1} of ${state.lore.slots}`;
    }
    return `Position ${value + 1} of ${state.lore.slots}, ${era}`;
  }
  return formatDay(value);
}

// The numbers the slider reports to assistive technology for a value: the
// dated line uses day numbers, the lore line positions from 1.
export function sliderNumbers(state, question, value) {
  const bounds = pickBounds(state, question);
  if (question.line === "lore") {
    return { min: 1, max: state.lore.slots, now: value + 1 };
  }
  return { min: bounds.min, max: bounds.max, now: value };
}

// How far off a placement was, in words, and the base points it earns.
export function judgement(question, value) {
  const difference = value - question.answer;
  if (question.line === "lore") {
    return { text: slotsOffText(difference), points: pointsForSlotsOff(difference) };
  }
  return { text: offByText(difference), points: pointsForDaysOff(difference) };
}

// Builds one Timeline game definition. id and code are the game's own; title
// is its name; variantLabel is the choice's short name; options says what it
// uses: { useReleases, useLore, filter } (see buildContext). The base game (id
// "timeline") lists every choice in `variants`; any other id is a variant.
export function makeTimelineGame({ id, code, title, variantLabel, options }) {
  const isBaseGame = id === "timeline";
  const notEnough = notEnoughMessage(variantLabel);
  const game = {
    id,
    code,
    title,
    blurb: "Place Destiny's story on a timeline. The closer you are, the more you score.",
    art: "/images/games/timeline.webp",
    rulesVersion: 1,
    turnName: "question",
    turnTargetMilliseconds: 20000,
    minTurnMilliseconds: 1000,
    variantLabel,

    // Turns the stored context into the starting state: the lines the
    // questions need, the questions (with readable names), no placements yet
    // and the first question open. Throws a message for the player when the
    // context is missing or damaged.
    setup(seed, context) {
      if (context === null || context === undefined || context.v !== CONTEXT_VERSION) {
        throw new Error("This game's timeline didn't load. Reload the page and try again.");
      }
      let range = null;
      if (context.r !== undefined) {
        if (!Array.isArray(context.r) || context.r.length !== 2 || !Number.isInteger(context.r[0]) || !Number.isInteger(context.r[1])) {
          throw damagedError();
        }
        range = { start: context.r[0], end: context.r[1] };
        if (range.end <= range.start || range.end - range.start > MAX_RANGE_DAYS) {
          throw damagedError();
        }
      }
      let lore = null;
      if (context.o !== undefined) {
        lore = loreFromStored(context.o);
      }
      if (!Array.isArray(context.q) || context.q.length < 1 || context.q.length > MAX_STORED_QUESTIONS) {
        throw damagedError();
      }
      const questions = context.q.map((rawQuestion) => {
        return questionFromStored(rawQuestion, range, lore);
      });
      // The same thing asked the same way twice is not a game.
      const promptKeys = new Set(
        questions.map((question) => {
          return `${question.slug}|${question.line}|${question.isEnd}`;
        }),
      );
      if (promptKeys.size !== questions.length) {
        throw damagedError();
      }
      return { questions, range, lore, results: [], open: true };
    },

    turnCount(state) {
      return state.questions.length;
    },
    currentTurn(state) {
      return state.results.length;
    },
    isOver(state) {
      return state.results.length >= state.questions.length;
    },
    isTurnOpen(state) {
      return state.open;
    },
    // The answer is shown as soon as a placement is locked in, so taking it
    // back would be a cheat.
    canUndo() {
      return false;
    },

    // Whether an action is allowed now: "next" only once a question is closed;
    // a placement only while one is open: { day } (a whole day number inside
    // the dated line's range) for a dated question, { slot } (a whole slot
    // of the lore line) for a lore question.
    validAction(state, action) {
      if (!action || typeof action !== "object" || Array.isArray(action) || state.results.length >= state.questions.length) {
        return false;
      }
      const keys = Object.keys(action);
      if (action.next === true) {
        return keys.length === 1 && !state.open;
      }
      if (!state.open || keys.length !== 1) {
        return false;
      }
      const question = state.questions[state.results.length];
      if (question.line === "lore") {
        return Number.isInteger(action.slot) && action.slot >= 0 && action.slot < state.lore.slots;
      }
      return Number.isInteger(action.day) && action.day >= state.range.start && action.day <= state.range.end;
    },

    // Returns the state after an action, never changing the old one: "next"
    // opens the next question, and a placement locks in and closes the
    // question.
    apply(state, action) {
      if (action.next) {
        return { ...state, open: true };
      }
      return { ...state, results: [...state.results, { ...action }], open: false };
    },

    // The points for a finished question, before speed and progress: set by
    // how far from the answer the placement was.
    turnOutcome(state, turnIndex) {
      const result = state.results[turnIndex];
      if (result === null || result === undefined) {
        return { base: 0 };
      }
      const question = state.questions[turnIndex];
      return { base: judgement(question, placedValue(question, result)).points };
    },

    // A replay step in words. The state is the one before the action.
    describeAction(action, state) {
      if (action.next) {
        return "went to the next question";
      }
      if (state === null || state === undefined || state.questions === undefined) {
        return "placed a marker";
      }
      const question = state.questions[state.results.length];
      const value = placedValue(question, action);
      const verdict = judgement(question, value).text;
      if (question.line === "lore") {
        return `placed ${describeValue(state, question, value).toLowerCase()} (${verdict})`;
      }
      return `placed ${describeValue(state, question, value)} (${verdict})`;
    },

    // Draws a replay frame into an element.
    render(element, state, info) {
      let isReplay = false;
      if (info) {
        isReplay = Boolean(info.replay);
      }
      element.innerHTML = boardHtml(state, { replay: isReplay });
    },

    // Builds this game's questions from the tables' rows (sources is
    // { releases, lore }): this game's lines only, hashed with this game's id
    // so each choice plays differently.
    contextFor(sources, seed) {
      return buildContext(sources, seed, id, options);
    },

    // On the server: builds the game's questions from the tables it uses,
    // reading only the columns the game needs.
    async serverContext(seed) {
      const sources = { releases: [], lore: [] };
      if (options.useReleases) {
        sources.releases = await tableRows("destinycorridors_releases?select=slug,name,games,kind,released_on,ended_on&released_on=not.is.null&order=id.asc");
      }
      if (options.useLore) {
        sources.lore = await tableRows("destinycorridors_lore_timeline?select=slug,name,sort_order,era,when_text&order=sort_order.asc,id.asc");
      }
      const context = game.contextFor(sources, seed);
      if (!context) {
        const { HttpError } = await import("../../api/_lib/http.js");
        throw new HttpError(503, "no_timeline", notEnough);
      }
      return context;
    },

    // In the browser: builds the game's questions from the info base's saved
    // copy of the tables, when the server cannot be reached.
    async localContext(seed) {
      const tables = await savedTables();
      if (tables === null) {
        throw new Error("This game needs the info base's lists. Open the info base once while you're online and it'll work offline too.");
      }
      const sources = { releases: tables.releases, lore: tables.lore_timeline };
      const hasReleases = !options.useReleases || (Array.isArray(sources.releases) && sources.releases.length > 0);
      const hasLore = !options.useLore || (Array.isArray(sources.lore) && sources.lore.length > 0);
      if (!hasReleases || !hasLore) {
        throw new Error("This game needs the releases and lore lists. Open the info base once while you're online and it'll work offline too.");
      }
      const context = game.contextFor(sources, seed);
      if (!context) {
        throw new Error(notEnough);
      }
      return context;
    },
  };

  // The base game lists every choice; a variant points back at the base game.
  if (isBaseGame) {
    game.variants = TIMELINE_IDS.slice();
    game.variantLegend = "Questions";
  } else {
    game.variantOf = "timeline";
  }
  return game;
}

// Timeline with every dated release.
const timeline = makeTimelineGame({ id: "timeline", code: "TL", title: "Timeline", variantLabel: "Both", options: { useReleases: true, useLore: false, filter: null } });
// Timeline with Destiny 1's releases only.
export const timelineDestiny1 = makeTimelineGame({ id: "timeline-d1", code: "TL1", title: "Timeline: Destiny 1", variantLabel: "Destiny 1", options: { useReleases: true, useLore: false, filter: "d1" } });
// Timeline with Destiny 2's releases only.
export const timelineDestiny2 = makeTimelineGame({ id: "timeline-d2", code: "TL2", title: "Timeline: Destiny 2", variantLabel: "Destiny 2", options: { useReleases: true, useLore: false, filter: "d2" } });
// Timeline with the lore line only.
export const timelineLore = makeTimelineGame({ id: "timeline-lore", code: "TLL", title: "Timeline: Lore", variantLabel: "Lore", options: { useReleases: false, useLore: true, filter: null } });
// Timeline with both lines, shuffled together.
export const timelineMixed = makeTimelineGame({ id: "timeline-mixed", code: "TLM", title: "Timeline: Mixed", variantLabel: "Mixed", options: { useReleases: true, useLore: true, filter: null } });

export default timeline;

// ---------------------------------------------------------------------------
// Drawing (HTML text only: the play page wires it up, replays show it)
// ---------------------------------------------------------------------------

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Makes text safe to put inside HTML (this file must not touch the DOM).
function escapeHtml(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value).replace(/[&<>"']/g, (character) => {
    return HTML_ESCAPES[character];
  });
}

// Where a value sits along its line, as a percentage with three decimals: a
// day along the dated line, the middle of a slot along the lore line.
export function percentAlong(state, question, value) {
  let fraction;
  if (question.line === "lore") {
    fraction = (value + 0.5) / state.lore.slots;
  } else {
    fraction = (value - state.range.start) / (state.range.end - state.range.start);
  }
  return (Math.max(0, Math.min(1, fraction)) * 100).toFixed(3);
}

// The question on show: the current one, or the last one once it is over.
export function shownIndex(state) {
  if (state.open) {
    return state.results.length;
  }
  return Math.max(0, state.results.length - 1);
}

// The words of a question: 'When did <strong>Forsaken</strong> launch?'
function promptHtml(question) {
  if (question.line === "lore") {
    return `Where does <strong class="tl-name">${escapeHtml(question.name)}</strong> fall in the story?`;
  }
  let verb = "launch";
  if (question.isEnd) {
    verb = "end";
  }
  return `When did <strong class="tl-name">${escapeHtml(question.name)}</strong> ${verb}?`;
}

// The year ticks (and, for a short timeline, month ticks) along the dated
// line. Years get a label; on a long timeline only every second or fifth year
// is labelled on a phone, and the rest show on a wide screen (tl-tick-minor).
function ticksHtml(range) {
  const firstYear = civilFromDays(range.start).year;
  const lastYear = civilFromDays(range.end).year;
  const spanYears = (range.end - range.start) / 365.25;
  let labelStep = 5;
  if (spanYears <= 6) {
    labelStep = 1;
  } else if (spanYears <= 14) {
    labelStep = 2;
  }
  const fractionOf = (dayNumber) => {
    return (((dayNumber - range.start) / (range.end - range.start)) * 100).toFixed(3);
  };
  const parts = [];
  if (spanYears <= 4) {
    for (let year = firstYear; year <= lastYear; year += 1) {
      for (let month = 2; month <= 12; month += 1) {
        const monthDay = daysFromCivil(year, month, 1);
        if (monthDay > range.start && monthDay < range.end) {
          parts.push(`<span class="tl-tick tl-tick-month" style="left: ${fractionOf(monthDay)}%" aria-hidden="true"></span>`);
        }
      }
    }
  }
  for (let year = firstYear; year <= lastYear + 1; year += 1) {
    const yearDay = daysFromCivil(year, 1, 1);
    if (yearDay < range.start || yearDay > range.end) {
      continue;
    }
    let tickClass = "tl-tick tl-tick-year";
    if (year % labelStep !== 0) {
      tickClass = "tl-tick tl-tick-year tl-tick-minor";
    }
    parts.push(`<span class="${tickClass}" style="left: ${fractionOf(yearDay)}%" aria-hidden="true"><span class="tl-tick-label">${year}</span></span>`);
  }
  return parts.join("");
}

// How wide a line is assumed to be, in pixels, when labels are packed into
// rows. It is a phone's width, the tightest case: on a wider screen there is
// only more room.
const ASSUMED_LINE_WIDTH = 290;

// Gives each label a row so labels next to each other do not sit on top of
// one another. items is in order along the line, each { percent, width,
// align } (width is the label's estimated width in pixels, align is "left",
// "right" or "centre": which side of its place the label grows to). Every
// label takes the first row whose last label ends before it starts, or, when
// none does, the row that is free earliest. Returns a row number for each.
function packRows(items, rowCount) {
  const rowEnds = new Array(rowCount).fill(-1000);
  return items.map((item) => {
    const centre = (item.percent * ASSUMED_LINE_WIDTH) / 100;
    let labelStart = centre - item.width / 2;
    if (item.align === "left") {
      labelStart = centre;
    } else if (item.align === "right") {
      labelStart = centre - item.width;
    }
    let chosenRow = 0;
    let isFound = false;
    for (let row = 0; row < rowCount; row += 1) {
      if (!isFound && rowEnds[row] + 4 <= labelStart) {
        chosenRow = row;
        isFound = true;
      }
    }
    if (!isFound) {
      for (let row = 1; row < rowCount; row += 1) {
        if (rowEnds[row] < rowEnds[chosenRow]) {
          chosenRow = row;
        }
      }
    }
    rowEnds[chosenRow] = labelStart + item.width;
    return chosenRow;
  });
}

// Which side of its place a label grows to: near the left edge of the line it
// starts at its place, near the right edge it ends there.
function alignFor(percent) {
  if (Number(percent) < 18) {
    return "left";
  }
  if (Number(percent) > 82) {
    return "right";
  }
  return "centre";
}

// How wide the lore line is assumed to be, in pixels, when deciding which era
// labels fit inside their band. A label is shown from the first size where it
// fits; play.css switches the sizes with container queries on the board's
// width (the class names say from which board width a label shows).
//   lineWidth    the narrowest line at that size
//   labelClass   the label's class at that size ("" for every size)
//   keyClass     the key item's class: shown only below that size
const LINE_SIZES = [
  { lineWidth: 250, labelClass: "", keyClass: "" },
  { lineWidth: 590, labelClass: " is-from-640", keyClass: " is-below-640" },
  { lineWidth: 850, labelClass: " is-from-900", keyClass: " is-below-900" },
];

// A rough width, in pixels, of an era label in the line's small bold type.
function eraLabelWidth(era) {
  return era.length * 6.8 + 10;
}

// Each era band of the lore line, placed along it: { left, width, centre,
// era, firstSlot, lastSlot, size }. size is the first of LINE_SIZES where its
// label fits inside the band, or null when it never does.
function bandPlacesOf(lore) {
  return lore.bands.map((band) => {
    const left = (band[1] / lore.slots) * 100;
    const width = ((band[2] - band[1] + 1) / lore.slots) * 100;
    let era = band[0];
    if (era === "") {
      era = "Unknown era";
    }
    const labelWidth = eraLabelWidth(era);
    const size = LINE_SIZES.find((lineSize) => {
      return labelWidth <= (width / 100) * lineSize.lineWidth - 4;
    });
    let fittingSize = null;
    if (size !== undefined) {
      fittingSize = size;
    }
    return { left, width, centre: left + width / 2, era, firstSlot: band[1], lastSlot: band[2], size: fittingSize };
  });
}

// The era bands and slot ticks of the lore line: a coloured stretch for each
// band and a small tick for each slot. A band's name is written inside it,
// under the line, only where it fits, so names never sit on top of each
// other; eraKeyHtml lists the rest.
function bandsHtml(lore) {
  const parts = [];
  bandPlacesOf(lore).forEach((place, bandIndex) => {
    parts.push(`<span class="tl-band tl-band-${bandIndex % 2}" style="left: ${place.left.toFixed(3)}%; width: ${place.width.toFixed(3)}%" aria-hidden="true"></span>`);
    if (place.size !== null) {
      parts.push(`<span class="tl-band-label${place.size.labelClass}" style="left: ${place.centre.toFixed(3)}%" aria-hidden="true">${escapeHtml(place.era)}</span>`);
    }
  });
  for (let slot = 0; slot < lore.slots; slot += 1) {
    const slotPercent = (((slot + 0.5) / lore.slots) * 100).toFixed(3);
    parts.push(`<span class="tl-slot" style="left: ${slotPercent}%" aria-hidden="true"></span>`);
  }
  return parts.join("");
}

// The key under the lore line: the eras whose names do not fit in their band,
// each with the positions it covers ("4 Collapse", "5–7 Dark Age"). An era
// whose name fits from some board width on is listed only below that width.
// Empty text when every name fits on every board.
function eraKeyHtml(lore) {
  const items = [];
  for (const place of bandPlacesOf(lore)) {
    if (place.size !== null && place.size.keyClass === "") {
      continue;
    }
    let itemClass = "tl-era";
    if (place.size !== null) {
      itemClass = `tl-era${place.size.keyClass}`;
    }
    let positions = `${place.firstSlot + 1}`;
    if (place.lastSlot > place.firstSlot) {
      positions = `${place.firstSlot + 1}\u2013${place.lastSlot + 1}`;
    }
    items.push(`<li class="${itemClass}"><span class="tl-era-positions">${positions}</span> ${escapeHtml(place.era)}</li>`);
  }
  if (items.length === 0) {
    return "";
  }
  return `<ol class="tl-era-key" aria-label="Eras by position">${items.join("")}</ol>`;
}

// A class that keeps a label inside the line's edges: near the left edge it
// starts at its marker, near the right edge it ends at it.
function edgeClass(percent) {
  if (Number(percent) < 18) {
    return " is-left";
  }
  if (Number(percent) > 82) {
    return " is-right";
  }
  return "";
}

// The things already answered on this line, as labelled landmarks above it.
// They are put in up to four rows (packRows), so neighbours do not sit on top
// of each other. Landmarks of the other line (in a mixed game) are not shown.
function landmarksHtml(state, shownQuestion, answeredCount) {
  const landmarks = [];
  for (let index = 0; index < answeredCount; index += 1) {
    if (state.questions[index].line === shownQuestion.line) {
      landmarks.push(state.questions[index]);
    }
  }
  landmarks.sort((firstQuestion, secondQuestion) => {
    return firstQuestion.answer - secondQuestion.answer;
  });
  const places = landmarks.map((question) => {
    let label = question.name;
    if (question.isEnd) {
      label = `${question.name} ends`;
    }
    const percent = percentAlong(state, question, question.answer);
    return { question, label, percent, width: Math.min(130, label.length * 6.2 + 18), align: alignFor(percent) };
  });
  const rows = packRows(places, 4);
  return places
    .map((place, landmarkIndex) => {
      const description = describeValue(state, place.question, place.question.answer);
      return `<span class="tl-landmark tl-row-${rows[landmarkIndex]}${edgeClass(place.percent)}" style="left: ${place.percent}%"><span class="tl-landmark-label" title="${escapeHtml(place.label)}, ${escapeHtml(description)}">${escapeHtml(place.label)}</span><span class="tl-landmark-stem" aria-hidden="true"></span></span>`;
    })
    .join("");
}

// Plain-text words for where a value sits on a question's line, ready to
// follow a verb: "at position 5 of 12, in the Golden Age" on the lore line,
// "on 4 Sep 2018" on the dated line.
function valuePhrase(state, question, value) {
  if (question.line === "lore") {
    const era = eraOfSlot(state.lore, value);
    if (era === "") {
      return `at position ${value + 1} of ${state.lore.slots}`;
    }
    return `at position ${value + 1} of ${state.lore.slots}, in the ${era}`;
  }
  return `on ${formatDay(value)}`;
}

// Plain-text sentences for a locked question, read by screen readers and
// shown on hover in the final timeline: "Forsaken launched on 4 Sep 2018.
// You placed it on 1 Aug 2018, 1 month early." For lore: "The Collapse is at
// position 4 of 30, in the Collapse. You placed it at position 6 of 30, in
// the Dark Age, 2 events too late." placed is the player's value.
export function revealSentences(state, question, placed) {
  const verdict = judgement(question, placed);
  let answerText = `${question.name} is ${valuePhrase(state, question, question.answer)}`;
  if (question.line !== "lore") {
    let verbed = "launched";
    if (question.isEnd) {
      verbed = "ended";
    }
    answerText = `${question.name} ${verbed} ${valuePhrase(state, question, question.answer)}`;
  }
  return `${answerText}. You placed it ${valuePhrase(state, question, placed)}, ${verdict.text}.`;
}

// The sentence that says when (or where) the answer was.
function answerSentence(question) {
  if (question.line === "lore") {
    let eraText = "";
    if (question.era !== "") {
      eraText = ` (${escapeHtml(question.era)})`;
    }
    let whenText = "";
    if (question.whenText !== "") {
      whenText = `: ${escapeHtml(question.whenText)}`;
    }
    return `${escapeHtml(question.name)}${whenText}${eraText}`;
  }
  let verbed = "launched";
  if (question.isEnd) {
    verbed = "ended";
  }
  return `${escapeHtml(question.name)} ${verbed} on ${formatDay(question.answer)}`;
}

// The whole board for a state. In a replay nothing can be pressed. For the
// play page, interactive is true: the line then becomes the slider, and a
// marker (hidden until pick is a value) shows the placement being made.
export function boardHtml(state, { replay = false, interactive = false, pick = null } = {}) {
  const turnIndex = shownIndex(state);
  const question = state.questions[turnIndex];
  const isLocked = !state.open;
  const isLore = question.line === "lore";
  let result = null;
  if (isLocked) {
    result = state.results[turnIndex];
  }

  // Landmarks: everything answered before the question on show.
  let answeredBefore = state.results.length;
  if (isLocked) {
    answeredBefore = turnIndex;
  }
  let markersHtml = "";
  let revealHtml = "";
  if (isLocked) {
    const placed = placedValue(question, result);
    const verdict = judgement(question, placed);
    const answerPercent = percentAlong(state, question, question.answer);
    const guessPercent = percentAlong(state, question, placed);
    const barLeft = Math.min(Number(answerPercent), Number(guessPercent));
    const barWidth = Math.abs(Number(answerPercent) - Number(guessPercent));
    let guessRow = "";
    if (barWidth < 40) {
      guessRow = " is-low";
    }
    let answerText = formatDay(question.answer);
    let guessText = formatDay(placed);
    if (isLore) {
      answerText = `Position ${question.answer + 1}`;
      guessText = `Position ${placed + 1}`;
    }
    markersHtml = `
        <span class="tl-gap" style="left: ${barLeft.toFixed(3)}%; width: ${barWidth.toFixed(3)}%" aria-hidden="true"></span>
        <span class="tl-dot tl-dot-guess" style="left: ${guessPercent}%" aria-hidden="true"></span>
        <span class="tl-bubble tl-bubble-guess${guessRow}${edgeClass(guessPercent)}" style="left: ${guessPercent}%">You: ${escapeHtml(guessText)}</span>
        <span class="tl-dot tl-dot-answer" style="left: ${answerPercent}%" aria-hidden="true"></span>
        <span class="tl-bubble tl-bubble-answer${edgeClass(answerPercent)}" style="left: ${answerPercent}%">${escapeHtml(answerText)}</span>`;
    const placedText = `You placed it ${escapeHtml(valuePhrase(state, question, placed))}`;
    revealHtml = `
      <section class="tl-reveal panel" aria-live="polite">
        <p class="section-label">It was</p>
        <h3 class="tl-reveal-name">${answerSentence(question)}</h3>
        <p class="tl-reveal-meta">${placedText}, ${verdict.text}.</p>
        <p class="tl-reveal-score">${verdict.points} out of ${FULL_POINTS.toLocaleString("en-GB")}, before the speed bonus.</p>
      </section>`;
  } else if (interactive) {
    let pickHidden = " hidden";
    let pickPercent = "0";
    let pickText = "";
    if (pick !== null) {
      pickHidden = "";
      pickPercent = percentAlong(state, question, pick);
      pickText = describeValue(state, question, pick);
    }
    markersHtml = `
        <span class="tl-pick"${pickHidden} style="left: ${pickPercent}%"><span class="tl-pick-bar" aria-hidden="true"></span><span class="tl-pick-handle" aria-hidden="true"></span><span class="tl-bubble tl-bubble-pick${edgeClass(pickPercent)}">${escapeHtml(pickText)}</span></span>`;
  }

  // The line is the slider when the board is for playing.
  let trackAttributes = "";
  if (interactive && !isLocked) {
    let valueNow = middleValue(state, question);
    let valueText = "Nothing placed yet. Tap the line or press an arrow key.";
    if (pick !== null) {
      valueNow = pick;
      valueText = describeValue(state, question, pick);
    }
    const numbers = sliderNumbers(state, question, valueNow);
    trackAttributes = ` role="slider" tabindex="0" aria-label="${escapeHtml(`Place for ${question.name}`)}" aria-orientation="horizontal" aria-valuemin="${numbers.min}" aria-valuemax="${numbers.max}" aria-valuenow="${numbers.now}" aria-valuetext="${escapeHtml(valueText)}"`;
  }
  let boardClass = "tl-board";
  if (isLocked) {
    boardClass = "tl-board is-locked";
  }
  let worthHtml = `<span class="tl-worth">worth up to +${FULL_POINTS}</span>`;
  if (isLocked) {
    worthHtml = "";
  }
  let frameClass = "tl-frame";
  if (replay) {
    frameClass = "tl-frame is-replay";
  }
  let trackClass = "tl-track";
  let lineHtml = "";
  let endsHtml = "";
  if (isLore) {
    trackClass = "tl-track is-lore";
    lineHtml = bandsHtml(state.lore);
    endsHtml = `<p class="tl-ends"><span>${escapeHtml(state.lore.firstName)}</span><span>${escapeHtml(state.lore.lastName)}</span></p>`;
    endsHtml += eraKeyHtml(state.lore);
  } else {
    lineHtml = ticksHtml(state.range);
  }
  const questionNumber = turnIndex + 1;

  return `
    <div class="${boardClass}">
      <p class="tl-count"><span>Question ${questionNumber} of ${state.questions.length}</span>${worthHtml}</p>
      <h3 class="tl-prompt">${promptHtml(question)}</h3>
      <div class="${frameClass}">
        <div class="${trackClass}"${trackAttributes}>
          <span class="tl-line" aria-hidden="true"></span>
          ${lineHtml}
          ${landmarksHtml(state, question, answeredBefore)}
          ${markersHtml}
        </div>
      </div>
      ${endsHtml}
      ${revealHtml}
    </div>`;
}

// ---------------------------------------------------------------------------
// The final timeline (score page)
// ---------------------------------------------------------------------------

// The words for one question in the final timeline: "Forsaken launch".
function finalLabelOf(question) {
  if (question.line === "lore") {
    return question.name;
  }
  if (question.isEnd) {
    return `${question.name} ends`;
  }
  return `${question.name} launch`;
}

// One row of the final timeline: the question's number and name above, then
// the real place (a filled dot) and the player's place (a hollow dot) joined
// by a bar. The name starts at the real place (on the left half of the line)
// or ends there (on the right half). A spacer that can shrink stands between
// the name and the edge, so a name with no room there slides along the line,
// and one wider than the whole line wraps onto a second line. A sentence for
// screen readers says the same as the dots; hovering the row shows it too.
function finalRowHtml(state, question, questionIndex) {
  const result = state.results[questionIndex];
  const placed = placedValue(question, result);
  const answerPercent = Number(percentAlong(state, question, question.answer));
  const guessPercent = Number(percentAlong(state, question, placed));
  const barLeft = Math.min(answerPercent, guessPercent);
  const barWidth = Math.abs(answerPercent - guessPercent);
  const label = finalLabelOf(question);
  const labelTextHtml = `<span class="tl-final-text"><span class="tl-final-number">${questionIndex + 1}</span>${escapeHtml(label)}</span>`;
  let labelHtml = `<span class="tl-final-label" aria-hidden="true"><span class="tl-final-spacer" style="flex-basis: ${answerPercent.toFixed(3)}%"></span>${labelTextHtml}</span>`;
  if (answerPercent > 50) {
    labelHtml = `<span class="tl-final-label is-right" aria-hidden="true">${labelTextHtml}<span class="tl-final-spacer" style="flex-basis: ${(100 - answerPercent).toFixed(3)}%"></span></span>`;
  }
  const sentence = `${questionIndex + 1}. ${revealSentences(state, question, placed)}`;
  return `
          <li class="tl-final-row">
            <span class="visually-hidden">${escapeHtml(sentence)}</span>
            <span class="tl-final-hover" title="${escapeHtml(sentence)}" aria-hidden="true"></span>
            ${labelHtml}
            <span class="tl-final-track" aria-hidden="true">
              <span class="tl-final-gap" style="left: ${barLeft.toFixed(3)}%; width: ${barWidth.toFixed(3)}%"></span>
              <span class="tl-final-dot is-guess" style="left: ${guessPercent.toFixed(3)}%"></span>
              <span class="tl-final-dot is-answer" style="left: ${answerPercent.toFixed(3)}%"></span>
            </span>
          </li>`;
}

// One line of the final timeline (the dated line or the lore line): the year
// ticks or era bands across the top and down behind the rows, then a row per
// question on that line, in order along it. Empty text when no answered
// question is on that line.
function finalLineHtml(state, lineName, heading) {
  const entries = [];
  state.questions.forEach((question, questionIndex) => {
    if (question.line === lineName && state.results[questionIndex]) {
      entries.push({ question, questionIndex });
    }
  });
  if (entries.length === 0) {
    return "";
  }
  entries.sort((firstEntry, secondEntry) => {
    return firstEntry.question.answer - secondEntry.question.answer;
  });
  const rowsHtml = entries
    .map((entry) => {
      return finalRowHtml(state, entry.question, entry.questionIndex);
    })
    .join("");
  let gridHtml = "";
  let keyHtml = "";
  let gridClass = "tl-final-grid";
  if (lineName === "lore") {
    gridHtml = bandsHtml(state.lore);
    keyHtml = eraKeyHtml(state.lore);
    gridClass = "tl-final-grid is-lore";
  } else {
    gridHtml = ticksHtml(state.range);
  }
  let headingHtml = "";
  if (heading !== "") {
    headingHtml = `<h3 class="tl-final-heading">${escapeHtml(heading)}</h3>`;
  }
  return `
      <div class="tl-final-line">
        ${headingHtml}
        <div class="tl-final-plot">
          <div class="${gridClass}" aria-hidden="true">${gridHtml}</div>
          <ol class="tl-final-rows">${rowsHtml}
          </ol>
        </div>
        ${keyHtml}
      </div>`;
}

// The whole game on one timeline, for the score page: every question, where
// it really was and where the player put it. A mixed game draws the dated
// line and the lore line one under the other. The table under it has the
// same numbers and says everything in words.
export function finalTimelineHtml(state) {
  const hasDated = state.questions.some((question) => {
    return question.line !== "lore";
  });
  const hasLore = state.questions.some((question) => {
    return question.line === "lore";
  });
  let datedHeading = "";
  let loreHeading = "";
  if (hasDated && hasLore) {
    datedHeading = "Releases";
    loreHeading = "Lore";
  }
  let linesHtml = "";
  if (hasDated) {
    linesHtml += finalLineHtml(state, "dated", datedHeading);
  }
  if (hasLore) {
    linesHtml += finalLineHtml(state, "lore", loreHeading);
  }
  return `
    <section class="panel tl-final">
      <h2 class="panel-head">The final timeline</h2>
      <div class="panel-body">
        <p class="tl-final-legend"><span class="tl-final-key"><span class="tl-final-dot is-answer" aria-hidden="true"></span>When it was</span><span class="tl-final-key"><span class="tl-final-dot is-guess" aria-hidden="true"></span>Where you placed it</span></p>
        ${linesHtml}
      </div>
    </section>`;
}

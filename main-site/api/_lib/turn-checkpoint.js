// Server-timed turns, for games whose definition says serverTurns: true.
// The browser never holds the whole set: each prompt is handed out, and each
// locked turn is checked, by a turn endpoint (api/destinillion/turn.js).
// The server's own clock times every turn, and the log so far is kept as a
// checkpoint, so the finished log must carry on from it.
//
// The checkpoint lives in the games row's existing `log` column while the row
// is unfinished (finish.js overwrites it with the final packed log), so it
// needs no migration. A packed log always starts with "z" or "j"
// (js/engine/record.js), and a checkpoint always starts with "{", so the two
// can never be mistaken for each other. Stored as JSON text with short keys,
// never renamed:
//
//   { "k": 1,              // checkpoint format version (tells it apart from a packed log)
//     "p": "<packed log>", // the log as of the last accepted turn call (record.js packLog), "" at first
//     "o": [1200, 31800],  // per turn: milliseconds after started_at when the server handed it out
//     "c": [19400] }       // per turn: milliseconds after started_at when the server accepted its lock
//
// C's turn endpoint writes checkpoints with these helpers; finish.js and
// start.js read them.

import { MAX_PACKED } from "../../js/engine/record.js";

// A locked turn is accepted up to this long after the turn's own limit
// (maxTurnMilliseconds) on the server's clock: the round trips and a little
// drift.
export const TURN_SLACK_MILLISECONDS = 5000;

// The definition to time one stored run by: the game's own when it has a
// fixed turn limit (maxTurnMilliseconds, the Daily's 25 seconds) or no
// turnMillisecondsOf hook; otherwise a copy whose maxTurnMilliseconds is
// the limit that hook reads from the run's stored context (Destinillion's
// online Unlimited: the 25 or 60 seconds, or no limit, chosen at the start). A run
// the hook gives no limit for keeps the game's own definition (untimed).
// Every check that reads maxTurnMilliseconds (isLateTurn, the turn
// endpoint's time left, verify.js judge) then holds the run to its limit.
export function timedDefinition(gameDefinition, context) {
  const fixedMilliseconds = gameDefinition.maxTurnMilliseconds;
  if (Number.isFinite(fixedMilliseconds) && fixedMilliseconds > 0) {
    return gameDefinition;
  }
  if (typeof gameDefinition.turnMillisecondsOf !== "function") {
    return gameDefinition;
  }
  const chosenMilliseconds = gameDefinition.turnMillisecondsOf(context);
  if (!Number.isFinite(chosenMilliseconds) || chosenMilliseconds <= 0) {
    return gameDefinition;
  }
  return { ...gameDefinition, maxTurnMilliseconds: chosenMilliseconds };
}

// Whether a turn handed out at openedOffset is late at laterOffset (both in
// milliseconds after started_at, on the server's clock): the game's turn
// limit (maxTurnMilliseconds) and TURN_SLACK_MILLISECONDS have both passed.
// A late turn may only be locked with no answer, and scores 0 (the turn
// endpoint takes nothing else, and finish.js checks it again). Never true
// for a game with no turn limit.
export function isLateTurn(gameDefinition, openedOffset, laterOffset) {
  const maximumMilliseconds = gameDefinition.maxTurnMilliseconds;
  if (!Number.isFinite(maximumMilliseconds) || maximumMilliseconds <= 0) {
    return false;
  }
  return laterOffset - openedOffset > maximumMilliseconds + TURN_SLACK_MILLISECONDS;
}

// The checkpoint format version this file reads and writes (the "k" key).
const CHECKPOINT_VERSION = 1;

// The most turns a checkpoint may list: far more than any game has, and small
// enough that a damaged row cannot cost anything to read.
const MAX_CHECKPOINT_TURNS = 100;

// The longest checkpoint text that is read at all: the packed log plus the
// two lists of times.
const MAX_CHECKPOINT_TEXT = MAX_PACKED + 4000;

// Whether a value is a list of at most MAX_CHECKPOINT_TURNS whole numbers of
// milliseconds, none of them negative.
function isOffsetList(value) {
  if (!Array.isArray(value) || value.length > MAX_CHECKPOINT_TURNS) {
    return false;
  }
  return value.every((offset) => {
    return Number.isSafeInteger(offset) && offset >= 0;
  });
}

// Reads a games row's `log` column. Returns
// { packedPrefix: "<packed>", openedOffsets: [ms...], closedOffsets: [ms...] }
// or null when the text is null, empty or not a checkpoint (an older row, or
// a finished game's packed log). A turn can only be closed after it was
// handed out, so there are never more closed turns than opened ones.
export function readCheckpoint(text) {
  if (typeof text !== "string" || !text.startsWith("{") || text.length > MAX_CHECKPOINT_TEXT) {
    return null;
  }
  let stored;
  try {
    stored = JSON.parse(text);
  } catch (error) {
    return null;
  }
  if (stored === null || typeof stored !== "object" || Array.isArray(stored)) {
    return null;
  }
  // Stored keys: k version, p packed log so far, o opened offsets, c closed offsets.
  const version = stored.k;
  const packedPrefix = stored.p;
  const openedOffsets = stored.o;
  const closedOffsets = stored.c;
  if (version !== CHECKPOINT_VERSION || typeof packedPrefix !== "string" || packedPrefix.length > MAX_PACKED) {
    return null;
  }
  if (!isOffsetList(openedOffsets) || !isOffsetList(closedOffsets) || closedOffsets.length > openedOffsets.length) {
    return null;
  }
  return { packedPrefix, openedOffsets: openedOffsets.slice(), closedOffsets: closedOffsets.slice() };
}

// The text to store for a checkpoint (the inverse of readCheckpoint).
// checkpoint: { packedPrefix, openedOffsets, closedOffsets }. Throws a
// TypeError when the checkpoint would not read back, so a bad one is never
// stored.
export function checkpointText(checkpoint) {
  const text = JSON.stringify({
    k: CHECKPOINT_VERSION,
    p: checkpoint.packedPrefix,
    o: checkpoint.openedOffsets,
    c: checkpoint.closedOffsets,
  });
  if (readCheckpoint(text) === null) {
    throw new TypeError("That checkpoint cannot be stored.");
  }
  return text;
}

// The PostgREST filter value that matches a row's `log` column only while it
// still holds `storedText` (the text read just before), for a write that
// must not land on top of another request's write (compare and swap):
//   - nothing stored yet (null or ""): "is.null"
//   - a checkpoint: "like.*" and its tail from the "o" key on, URL-encoded.
//     Every accepted turn call adds a server time to "o" or "c", so the tail
//     is different after every write. The packed log in "p" is a JSON string,
//     so the text `"o":[` cannot appear inside it, and the tail holds no LIKE
//     wildcards (% or _), no PostgREST * and no backslash.
// Returns null for text that is neither (the caller refuses the call).
export function checkpointMatchFilter(storedText) {
  if (storedText === null || storedText === undefined || storedText === "") {
    return "is.null";
  }
  if (readCheckpoint(storedText) === null) {
    return null;
  }
  const tailStart = storedText.lastIndexOf('"o":[');
  if (tailStart < 0) {
    return null;
  }
  const tail = storedText.slice(tailStart);
  if (/[%_*\\]/.test(tail)) {
    return null;
  }
  return `like.*${encodeURIComponent(tail)}`;
}

// Whether two plain JSON values are the same: equal numbers, strings,
// booleans and nulls, lists with the same items in the same order, and
// objects with the same keys and values (in any key order).
function isSameJson(first, second) {
  if (first === second) {
    return true;
  }
  if (first === null || second === null || typeof first !== "object" || typeof second !== "object") {
    return false;
  }
  if (Array.isArray(first) !== Array.isArray(second)) {
    return false;
  }
  if (Array.isArray(first)) {
    if (first.length !== second.length) {
      return false;
    }
    return first.every((item, index) => {
      return isSameJson(item, second[index]);
    });
  }
  const firstKeys = Object.keys(first);
  const secondKeys = Object.keys(second);
  if (firstKeys.length !== secondKeys.length) {
    return false;
  }
  return firstKeys.every((key) => {
    return Object.prototype.hasOwnProperty.call(second, key) && isSameJson(first[key], second[key]);
  });
}

// Whether `log` begins with every entry of `prefixLog`, entry for entry
// (time, kind and action all equal). Both are unpacked log arrays. An empty
// prefix is the start of every log.
export function logStartsWith(log, prefixLog) {
  if (!Array.isArray(log) || !Array.isArray(prefixLog) || prefixLog.length > log.length) {
    return false;
  }
  return prefixLog.every((entry, index) => {
    return isSameJson(entry, log[index]);
  });
}

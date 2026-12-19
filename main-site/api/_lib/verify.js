// Rebuilds a submitted game from its seed with the same modules the browser
// plays with, and works out what it is worth. Nothing a browser says about a
// game is taken on trust: the moves are replayed and checked against the
// rules, the log's clock is held against the server's own, and the score is
// computed here.
//
// What this cannot do is prove a person did the thinking: a trivia answer can
// be looked up. It stops forged scores, scripted reflexes and impossible
// clocks, not a patient cheat.

import { getGame } from "../../js/games/index.js";
import { evaluate, RULES, RulesError } from "../../js/engine/rules.js";
import { cleanLog, MAX_PACKED, packLog, unpackLog } from "../../js/engine/record.js";
import { parseSeed } from "../../js/engine/seed.js";
import { HttpError } from "./http.js";

// The log may claim this much more time than the server saw pass: the start
// ticket's round trip and a little drift.
const EARLY_SLACK_MS = 3000;
// The finish request is sent the moment a game ends, so the server's elapsed
// time may exceed the log's end by only this much.
const FINISH_SLACK_MS = 30000;

export function gameOf(id) {
  const def = typeof id === "string" ? getGame(id) : null;
  if (!def) throw new HttpError(400, "unknown_game", "That game does not exist.");
  return def;
}

export function seedFor(def, text) {
  const seed = parseSeed(text);
  if (!seed) throw new HttpError(400, "bad_seed", "That seed could not be read.");
  if (seed.code !== def.code) throw new HttpError(400, "bad_seed", "That seed is for another game.");
  return seed;
}

// A plain object that is small enough to keep, or {}.
export function cleanContext(value, max = 20000) {
  if (value == null) return {};
  if (typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "bad_context");
  const json = JSON.stringify(value);
  if (json.length > max) throw new HttpError(400, "bad_context", "That game's data is too big.");
  return JSON.parse(json);
}

// A log from a request, as text or as an array. Returns { log, packed }.
export async function readLog(value) {
  let log;
  let packed;
  if (typeof value === "string") {
    if (value.length > MAX_PACKED) throw new HttpError(413, "log_too_big");
    log = await unpackLog(value);
    packed = value;
  } else {
    log = cleanLog(value);
    packed = log ? await packLog(log) : null;
  }
  if (!log) throw new HttpError(400, "bad_log", "That game's log could not be read.");
  if (packed.length > MAX_PACKED) throw new HttpError(413, "log_too_big");
  return { log, packed };
}

// Plays the log through the rules. Returns { summary, result } where result is
// null if the game was not finished.
export function replayLog(def, seed, context, log) {
  try {
    const { summary, result } = evaluate(def, seed, context, log);
    return { summary, result };
  } catch (err) {
    if (err instanceof RulesError) throw new HttpError(400, err.code, err.message);
    throw err;
  }
}

// Holds a finished game's timing against the server's clock, then scores it.
// elapsedMs: from the ticket's start to the moment the finish request arrived.
export function judge(def, seed, context, log, elapsedMs) {
  const { summary, result } = replayLog(def, seed, context, log);
  if (!result) throw new HttpError(400, "unfinished", "That game was not played to the end.");

  if (summary.endT > RULES.MAX_GAME_MS) throw new HttpError(409, "over_time", "That game ran longer than a game can.");
  if (summary.endT > elapsedMs + EARLY_SLACK_MS) {
    throw new HttpError(409, "clock", "That game claims more time than had passed.");
  }
  if (elapsedMs > summary.endT + FINISH_SLACK_MS) {
    throw new HttpError(409, "over_time", "That game took far longer than its log says.");
  }

  const quickest = Number.isFinite(def.minTurnMs) ? def.minTurnMs : RULES.MIN_TURN_MS;
  if (summary.turns.some((t) => t.ms < quickest)) {
    throw new HttpError(409, "too_fast", "A turn came quicker than anyone can play it.");
  }
  return { summary, result };
}

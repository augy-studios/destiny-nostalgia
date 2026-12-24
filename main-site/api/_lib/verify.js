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
import { checkOraclesRun } from "./verify-oracles.js";
import { checkMacrocosmRun } from "./verify-macrocosm.js";
import { checkCryptSecurityRun } from "./verify-crypt-security.js";
import { checkSolveTheRiddleRun } from "./verify-solve-the-riddle.js";
import { checkHexahedronRun } from "./verify-hexahedron.js";
import { checkIatrosRun } from "./verify-iatros.js";
import { checkReestablishPowerRun } from "./verify-reestablish-power.js";
import { checkVerityRun } from "./verify-verity.js";
import { checkTheVaultRun } from "./verify-the-vault.js";
import { checkShuroChiRun } from "./verify-shuro-chi.js";
import { checkWarpriestRun } from "./verify-warpriest.js";

// The log may claim this much more time than the server saw pass: the start
// ticket's round trip and a little drift.
const EARLY_SLACK_MILLISECONDS = 3000;
// The finish request is sent the moment a game ends, so the server's elapsed
// time may exceed the log's end by only this much.
const FINISH_SLACK_MILLISECONDS = 30000;
// A move in a game with a turn time limit (maxTurnMilliseconds) may come
// this much after the limit by the log's clock: a send pressed on the last
// tick, and the time it takes to reach the log.
const LATE_SLACK_MILLISECONDS = 2500;

// The game definition for a game id, or a 400 when there is no such game.
export function gameOf(id) {
  let gameDefinition = null;
  if (typeof id === "string") {
    gameDefinition = getGame(id);
  }
  if (!gameDefinition) {
    throw new HttpError(400, "unknown_game", "We don't recognise that game.");
  }
  return gameDefinition;
}

// Reads seed text and checks it belongs to the given game. Returns the parsed
// seed or throws a 400.
export function seedFor(gameDefinition, text) {
  const seed = parseSeed(text);
  if (!seed) {
    throw new HttpError(400, "bad_seed", "Couldn't read that seed.");
  }
  if (seed.code !== gameDefinition.code) {
    throw new HttpError(400, "bad_seed", "That seed is for a different game.");
  }
  return seed;
}

// A plain object that is small enough to keep, or {}.
export function cleanContext(value, maxLength = 20000) {
  if (value === null || value === undefined) {
    return {};
  }
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "bad_context");
  }
  const json = JSON.stringify(value);
  if (json.length > maxLength) {
    throw new HttpError(400, "bad_context", "That game's data is too big.");
  }
  return JSON.parse(json);
}

// A log from a request, as text or as an array. Returns { log, packed }.
export async function readLog(value) {
  let log;
  let packed;
  if (typeof value === "string") {
    if (value.length > MAX_PACKED) {
      throw new HttpError(413, "log_too_big");
    }
    log = await unpackLog(value);
    packed = value;
  } else {
    log = cleanLog(value);
    if (log) {
      packed = await packLog(log);
    } else {
      packed = null;
    }
  }
  if (!log) {
    throw new HttpError(400, "bad_log", "Couldn't read that game's record.");
  }
  if (packed.length > MAX_PACKED) {
    throw new HttpError(413, "log_too_big");
  }
  return { log, packed };
}

// Plays the log through the rules. Returns { summary, result, state,
// traceResult }: result is null if the game was not finished, state is the
// state the log ends in, and traceResult is the rules' full trace (every
// frame, for checks that look at single moves). options: { isStrict }: hold
// every move to the game's current validAction alone (the turn endpoint and
// judge do); without it a move the game's older rules allowed is taken too
// (legacyValidAction in js/engine/rules.js), so a replay saved under them
// still reads.
export function replayLog(gameDefinition, seed, context, log, options) {
  try {
    const { traceResult, summary, result } = evaluate(gameDefinition, seed, context, log, options);
    const state = traceResult.path[traceResult.path.length - 1].state;
    return { summary, result, state, traceResult };
  } catch (error) {
    if (error instanceof RulesError) {
      throw new HttpError(400, error.code, error.message);
    }
    throw error;
  }
}

// Whether the turn a state is in is open (its clock running). A game without
// isTurnOpen is always open, as in the rules' summarise.
function isStateOpen(gameDefinition, state) {
  if (typeof gameDefinition.isTurnOpen !== "function") {
    return true;
  }
  return Boolean(gameDefinition.isTurnOpen(state));
}

// For a game with maxTurnMilliseconds: throws 409 too_slow when a move was
// made more than that long (plus LATE_SLACK_MILLISECONDS) after the turn it
// was made in opened, by the log's own clock. Moves the game allows late
// (lateActionAllowed, say "lock in what I already sent") are not held to it,
// and nor are moves made while no turn is open (between turns). A turn
// "opens" each time the game moves into an open state for a new turn, or
// back into one after it was closed, which is the frame by frame version of
// the rules' summarise. Games without maxTurnMilliseconds are never checked.
// finish.js also calls it with another limit, to see whether an unranked
// practice run kept to the Daily set's time.
export function checkTurnDeadlines(gameDefinition, traceResult) {
  const maximumMilliseconds = gameDefinition.maxTurnMilliseconds;
  if (!Number.isFinite(maximumMilliseconds) || maximumMilliseconds <= 0) {
    return;
  }
  const isLateActionAllowed = (action) => {
    if (typeof gameDefinition.lateActionAllowed !== "function") {
      return false;
    }
    return Boolean(gameDefinition.lateActionAllowed(action));
  };
  const frames = traceResult.frames;
  // When the turn of the frame before the current one opened, or null while
  // no turn is open.
  let openedTime = null;
  if (isStateOpen(gameDefinition, frames[0].state)) {
    openedTime = 0;
  }
  for (let frameIndex = 1; frameIndex < frames.length; frameIndex += 1) {
    const previousFrame = frames[frameIndex - 1];
    const frame = frames[frameIndex];
    const isMove = frame.kind === "a";
    if (isMove && openedTime !== null) {
      const action = frame.entry[2];
      const isTooLate = frame.time > openedTime + maximumMilliseconds + LATE_SLACK_MILLISECONDS;
      if (isTooLate && !isLateActionAllowed(action)) {
        throw new HttpError(409, "too_slow", "An answer came in after time ran out.");
      }
    }
    const isOpenNow = isStateOpen(gameDefinition, frame.state);
    if (!isOpenNow) {
      openedTime = null;
    } else if (openedTime === null || frame.turn !== previousFrame.turn) {
      openedTime = frame.time;
    }
  }
}

// Holds a finished game's timing against the server's clock, then scores it.
// elapsedMilliseconds: from the ticket's start to the moment the finish request arrived.
// Every move is held to the game's current rules (isStrict). For a game whose
// turn limit depends on the run (Destinillion's online Unlimited), pass the
// definition from timedDefinition in api/_lib/turn-checkpoint.js.
// Returns { summary, result, state, traceResult } (see replayLog).
export function judge(gameDefinition, seed, context, log, elapsedMilliseconds) {
  const { summary, result, state, traceResult } = replayLog(gameDefinition, seed, context, log, { isStrict: true });
  if (!result) {
    throw new HttpError(400, "unfinished", "That game wasn't played to the end.");
  }

  if (summary.endTime > RULES.MAX_GAME_MILLISECONDS) {
    throw new HttpError(409, "over_time", "That game ran longer than a game is allowed to.");
  }
  if (summary.endTime > elapsedMilliseconds + EARLY_SLACK_MILLISECONDS) {
    throw new HttpError(409, "clock", "That game claims more time than actually passed.");
  }
  if (elapsedMilliseconds > summary.endTime + FINISH_SLACK_MILLISECONDS) {
    throw new HttpError(409, "over_time", "That game took far longer than its record says.");
  }

  let quickestTurnMilliseconds = RULES.MIN_TURN_MILLISECONDS;
  if (Number.isFinite(gameDefinition.minTurnMilliseconds)) {
    quickestTurnMilliseconds = gameDefinition.minTurnMilliseconds;
  }
  if (summary.turns.some((turn) => { return turn.milliseconds < quickestTurnMilliseconds; })) {
    throw new HttpError(409, "too_fast", "An answer came in faster than anyone could play it.");
  }
  checkTurnDeadlines(gameDefinition, traceResult);
  checkOraclesRun(gameDefinition, traceResult);
  checkVerityRun(gameDefinition, traceResult);
  checkMacrocosmRun(gameDefinition, traceResult);
  checkTheVaultRun(gameDefinition, traceResult);
  checkCryptSecurityRun(gameDefinition, traceResult);
  checkSolveTheRiddleRun(gameDefinition, traceResult);
  checkHexahedronRun(gameDefinition, traceResult);
  checkShuroChiRun(gameDefinition, traceResult);
  checkWarpriestRun(gameDefinition, traceResult);
  checkIatrosRun(gameDefinition, traceResult);
  checkReestablishPowerRun(gameDefinition, traceResult);
  return { summary, result, state, traceResult };
}

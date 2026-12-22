// Rebuilding a game from its log, and scoring it. The browser and the server
// both import this file, so a score shown at the end of a game is the score
// the server computes. Every sum is whole numbers (factors are in thousandths,
// "permille"), so there is no float drift between engines.
//
// A log is [timeInMilliseconds, "a", action] for a move and
// [timeInMilliseconds, "u"] for an undo (the stored log format, kept as it is). Undo is
// unlimited and every undo stays in the log; undoing walks the game back one
// move, and the moves that survive to the end are the game's "path".
//
// Score, per turn i of n (turns count from 0; in the code, turnIndex and turnCount):
//   points = round(base * progress * speed * undo)
//     base      0..1000 from the game itself (turnOutcome)
//     progress  1000 for the first turn rising evenly to 2000 for the last,
//               so later turns are worth more
//     speed     how fast the turn was: 1500 at 0 milliseconds, 1000 at the game's target
//               time, falling evenly to 500 at three times the target, and
//               never lower than that
//     undo      1000 with no undo, less 80 for each undo that went back into
//               this turn, never lower than 600
// Then for the game:
//   total = round(sum of points * length * pace)
//     length    1000 for one turn, plus 10 per extra turn, at most 1250
//     pace      like speed but gentler, on the sum of the turn times:
//               1200 at 0 milliseconds, 1000 at n * target, 800 at three times that,
//               never lower than 800
// A game whose definition says flatScoring: true (Destinillion, whose base
// is a distance) keeps every turn's progress factor and the length
// multiplier at 1000, so with no speed or undo factors its score is the
// plain sum of its bases. The breakdown keeps its shape.
// A turn's time runs from the moment the previous turn was finished on the
// game's path (0 for the first) to the moment it was finished. A game that
// shows something between turns (an answer, say) can define
// isTurnOpen(state): then a turn's clock starts only once the turn opens,
// and the time between turns counts for nothing.

import { parseSeed, randomSource } from "./seed.js";

// Every number the scoring uses, in one place. Factors are in thousandths.
export const RULES = {
  PROGRESS_START: 1000,
  PROGRESS_END: 2000,
  TURN_SPEED_MAX: 1500,
  TURN_SPEED_MIN: 500,
  UNDO_STEP: 80,
  UNDO_FLOOR: 600,
  LENGTH_STEP: 10,
  LENGTH_MAX: 1250,
  PACE_MAX: 1200,
  PACE_MIN: 800,
  // Anti-cheat limits, used by the server.
  MIN_TURN_MILLISECONDS: 400,
  MAX_GAME_MILLISECONDS: 6 * 60 * 60 * 1000,
};

// The error thrown for a seed or log the rules cannot accept. `code` is a
// short machine-readable reason ("bad_seed", "bad_action", "bad_undo",
// "bad_log"); the message is fit to show to a person.
export class RulesError extends Error {
  constructor(code, message) {
    let errorMessage = message;
    if (message === null || message === undefined) {
      errorMessage = code;
    }
    super(errorMessage);
    this.code = code;
  }
}

// Whole number division, rounded to nearest, exact for integers below 2^53.
function divRound(dividend, divisor) {
  const shiftedDividend = dividend + Math.floor(divisor / 2);
  return (shiftedDividend - (shiftedDividend % divisor)) / divisor;
}

// Keeps a number between a lowest and a highest value.
function clamp(value, lowest, highest) {
  return Math.max(lowest, Math.min(highest, value));
}

// How much a turn is worth by its place in the game, in thousandths: 1000 for
// the first turn rising evenly to 2000 for the last.
export function progressFactor(turnIndex, turnCount) {
  if (turnCount <= 1) {
    return RULES.PROGRESS_START;
  }
  const span = RULES.PROGRESS_END - RULES.PROGRESS_START;
  return RULES.PROGRESS_START + Math.floor((span * clamp(turnIndex, 0, turnCount - 1)) / (turnCount - 1));
}

// Faster than the target earns up to `maximum`; slower than it falls to
// `minimum` at three times the target. target 0 or less counts as no speed
// scoring.
function speedCurve(milliseconds, targetMilliseconds, maximum, minimum) {
  if (!(targetMilliseconds > 0)) {
    return 1000;
  }
  const elapsed = Math.max(0, Math.floor(milliseconds));
  if (elapsed <= targetMilliseconds) {
    return 1000 + Math.floor(((maximum - 1000) * (targetMilliseconds - elapsed)) / targetMilliseconds);
  }
  return Math.max(minimum, 1000 - Math.floor(((1000 - minimum) * (elapsed - targetMilliseconds)) / (2 * targetMilliseconds)));
}

// The speed factor for one turn, in thousandths.
export function turnSpeed(milliseconds, targetMilliseconds) {
  return speedCurve(milliseconds, targetMilliseconds, RULES.TURN_SPEED_MAX, RULES.TURN_SPEED_MIN);
}

// The speed factor for the whole game ("pace"), in thousandths.
export function gameSpeed(milliseconds, targetMilliseconds) {
  return speedCurve(milliseconds, targetMilliseconds, RULES.PACE_MAX, RULES.PACE_MIN);
}

// The factor taken off a turn for undos that went back into it, in thousandths.
export function undoFactor(undoCount) {
  return Math.max(RULES.UNDO_FLOOR, 1000 - RULES.UNDO_STEP * Math.max(0, undoCount));
}

// The factor that rewards longer games, in thousandths.
export function lengthMultiplier(turnCount) {
  return Math.min(RULES.LENGTH_MAX, 1000 + RULES.LENGTH_STEP * Math.max(0, turnCount - 1));
}

// The points for one turn: the game's own base score for it, multiplied by the
// progress, speed and undo factors (each in thousandths).
export function turnPoints(base, turnIndex, turnCount, milliseconds, targetMilliseconds, undoCount) {
  return pointsWithProgress(base, progressFactor(turnIndex, turnCount), milliseconds, targetMilliseconds, undoCount);
}

// The points for one turn with a given progress factor (1000 for a game
// with flatScoring), times the speed and undo factors.
function pointsWithProgress(base, progress, milliseconds, targetMilliseconds, undoCount) {
  const product = base * progress * turnSpeed(milliseconds, targetMilliseconds) * undoFactor(undoCount);
  return divRound(product, 1000000000);
}

// The state a game starts in. Browser and server both come through here.
export function setupState(definition, seed, context) {
  let parsedSeed = seed;
  if (typeof seed === "string") {
    parsedSeed = parseSeed(seed);
  }
  if (!parsedSeed) {
    throw new RulesError("bad_seed", "We couldn't read that seed.");
  }
  if (parsedSeed.code !== definition.code) {
    throw new RulesError("bad_seed", "That seed is for a different game.");
  }
  let gameContext = context;
  if (context === null || context === undefined) {
    gameContext = {};
  }
  return definition.setup(parsedSeed, gameContext, randomSource(parsedSeed.number));
}

// How many turns are finished in a state.
export function turnsDone(definition, state) {
  const turnCount = definition.turnCount(state);
  if (definition.isOver(state)) {
    return turnCount;
  }
  return clamp(definition.currentTurn(state), 0, turnCount);
}

// Whether the game allows an undo in this state (true unless the game says no).
export function canUndoNow(definition, state) {
  if (typeof definition.canUndo === "function") {
    return Boolean(definition.canUndo(state));
  }
  return true;
}

// The turn number to show for a state: the turn being played, or the last turn
// once the game is over, kept inside the game's turns.
function turnForState(definition, state, turnCount, lastTurnIndex) {
  let turn;
  if (definition.isOver(state)) {
    turn = turnCount - 1;
  } else {
    turn = definition.currentTurn(state);
  }
  return clamp(turn, 0, lastTurnIndex);
}

// Whether a move is legal in a state. options.isStrict (the server's
// checks) holds it to the game's validAction alone. Otherwise (a replay, a
// game played in the browser) a move the game's legacyValidAction allows is
// legal too: a game whose rules got stricter keeps replays saved under its
// older rules playable.
function isLegalMove(definition, state, action, options) {
  if (definition.validAction(state, action)) {
    return true;
  }
  const isStrict = options !== null && options !== undefined && options.isStrict === true;
  if (isStrict || typeof definition.legacyValidAction !== "function") {
    return false;
  }
  return Boolean(definition.legacyValidAction(state, action));
}

// Plays a log from the start. Throws RulesError on an illegal move or undo.
// Returns the state after every log entry (`frames`, with the start at 0), the
// path of surviving moves (`path`, each { state, t }) and the undos per turn.
// In a frame or path step, `t` is the time of the log entry in milliseconds,
// `entry` is the log entry itself, `kind` is "start", "a" or "u" and `turn`
// is the turn the state is in. options: { isStrict } (see isLegalMove);
// may be left out.
export function trace(definition, seed, context, log, options) {
  const firstState = setupState(definition, seed, context);
  const turnCount = definition.turnCount(firstState);
  const path = [{ state: firstState, time: 0 }];
  const frames = [{ state: firstState, entry: null, time: 0, kind: "start", turn: 0 }];
  const undosByTurn = new Array(turnCount).fill(0);

  log.forEach((entry, entryIndex) => {
    const [time, kind, action] = entry;
    const stepNumber = entryIndex + 1;
    const topState = path[path.length - 1].state;
    if (kind === "a") {
      if (definition.isOver(topState) || !isLegalMove(definition, topState, action, options)) {
        throw new RulesError("bad_action", `Step ${stepNumber} isn't a legal move.`);
      }
      path.push({ state: definition.apply(topState, action), time });
    } else if (kind === "u") {
      if (path.length < 2 || !canUndoNow(definition, topState)) {
        throw new RulesError("bad_undo", `Step ${stepNumber} is an undo that isn't allowed.`);
      }
      path.pop();
      const stateAfterUndo = path[path.length - 1].state;
      // The undo counts against the turn it sends the player back into.
      const undoneTurn = turnForState(definition, stateAfterUndo, turnCount, turnCount - 1);
      undosByTurn[undoneTurn] += 1;
    } else {
      throw new RulesError("bad_log", `Step ${stepNumber} isn't a move or an undo.`);
    }
    const state = path[path.length - 1].state;
    const turn = turnForState(definition, state, turnCount, Math.max(0, turnCount - 1));
    frames.push({ state, entry, time, kind, turn });
  });

  let endTime = 0;
  if (log.length) {
    endTime = log[log.length - 1][0];
  }
  return { frames, path, undosByTurn, turnCount, endTime };
}

// Per-turn times and undos along the path. `over` is false for a game that
// was not played to its end. With definition.isTurnOpen, a turn starts when it
// first opens; otherwise when the turn before it was finished.
export function summarise(definition, traceResult) {
  const turnCount = traceResult.turnCount;
  const gameHasOpenTurns = typeof definition.isTurnOpen === "function";
  const isOpen = (state) => {
    if (!gameHasOpenTurns) {
      return true;
    }
    return Boolean(definition.isTurnOpen(state));
  };
  const finishedAt = new Array(turnCount).fill(null);
  const openedAt = new Array(turnCount).fill(null);
  if (turnCount > 0 && isOpen(traceResult.path[0].state)) {
    openedAt[0] = 0;
  }
  let finishedTurns = 0;
  for (const step of traceResult.path.slice(1)) {
    const turnsFinishedNow = turnsDone(definition, step.state);
    while (finishedTurns < turnsFinishedNow) {
      finishedAt[finishedTurns] = step.time;
      finishedTurns += 1;
    }
    const isOpenedTimeMissing = openedAt[finishedTurns] === null || openedAt[finishedTurns] === undefined;
    if (finishedTurns < turnCount && isOpenedTimeMissing && isOpen(step.state)) {
      openedAt[finishedTurns] = step.time;
    }
  }
  const over = finishedTurns >= turnCount && turnCount > 0;
  const turns = [];
  for (let turnIndex = 0; turnIndex < turnCount; turnIndex += 1) {
    const endTime = finishedAt[turnIndex];
    let startTime = openedAt[turnIndex];
    if (startTime === null || startTime === undefined) {
      if (turnIndex === 0) {
        startTime = 0;
      } else {
        startTime = finishedAt[turnIndex - 1];
      }
    }
    const isTimeMissing = endTime === null || endTime === undefined || startTime === null || startTime === undefined;
    let turnMilliseconds = null;
    if (!isTimeMissing) {
      turnMilliseconds = Math.max(0, endTime - startTime);
    }
    turns.push({ milliseconds: turnMilliseconds, undos: traceResult.undosByTurn[turnIndex] });
  }
  const undos = traceResult.undosByTurn.reduce((total, undosInTurn) => {
    return total + undosInTurn;
  }, 0);
  let playMilliseconds = null;
  let durationMilliseconds = null;
  if (over) {
    playMilliseconds = turns.reduce((total, turn) => {
      return total + turn.milliseconds;
    }, 0);
    durationMilliseconds = finishedAt[turnCount - 1];
  }
  return { over, turns, undos, durationMilliseconds, playMilliseconds, endTime: traceResult.endTime };
}

// The score of a finished game, with its working. This result is the
// "breakdown" that the finish endpoint sends to the browser, so two of its
// field names are a wire format that older cached pages also read and keep
// their short spelling on purpose: each turn's `ms` (its time in
// milliseconds) and the game's `durationMs`.
export function scoreGame(definition, traceResult, summary) {
  const turnCount = traceResult.turnCount;
  const state = traceResult.path[traceResult.path.length - 1].state;
  const targetMilliseconds = definition.turnTargetMilliseconds;
  const isFlat = definition.flatScoring === true;
  let sum = 0;
  const turns = summary.turns.map((turn, turnIndex) => {
    const outcome = definition.turnOutcome(state, turnIndex);
    let rawBase;
    if (outcome !== null && outcome !== undefined) {
      rawBase = outcome.base;
    }
    let numericBase = Number(rawBase);
    if (!numericBase) {
      numericBase = 0;
    }
    const base = clamp(Math.round(numericBase), 0, 1000);
    let progress = progressFactor(turnIndex, turnCount);
    if (isFlat) {
      progress = 1000;
    }
    const points = pointsWithProgress(base, progress, turn.milliseconds, targetMilliseconds, turn.undos);
    sum += points;
    return {
      turn: turnIndex + 1,
      base,
      ms: turn.milliseconds,
      undos: turn.undos,
      progress,
      speed: turnSpeed(turn.milliseconds, targetMilliseconds),
      undoFactor: undoFactor(turn.undos),
      points,
    };
  });
  let length = lengthMultiplier(turnCount);
  if (isFlat) {
    length = 1000;
  }
  let paceMilliseconds = summary.playMilliseconds;
  if (paceMilliseconds === null || paceMilliseconds === undefined) {
    paceMilliseconds = summary.durationMilliseconds;
  }
  const pace = gameSpeed(paceMilliseconds, turnCount * targetMilliseconds);
  const score = divRound(sum * length * pace, 1000000);
  return { score, sum, length, pace, turns, durationMs: summary.durationMilliseconds, undos: summary.undos, turnCount };
}

// Everything at once: the trace, its summary and, if the game was finished,
// its score (otherwise null). Throws RulesError for an illegal log.
// options: { isStrict } for trace; may be left out.
export function evaluate(definition, seed, context, log, options) {
  const traceResult = trace(definition, seed, context, log, options);
  const summary = summarise(definition, traceResult);
  let result = null;
  if (summary.over) {
    result = scoreGame(definition, traceResult, summary);
  }
  return { traceResult, summary, result };
}

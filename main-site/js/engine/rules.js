// Rebuilding a game from its log, and scoring it. The browser and the server
// both import this file, so a score shown at the end of a game is the score
// the server computes. Every sum is whole numbers (factors are in thousandths,
// "permille"), so there is no float drift between engines.
//
// A log is [t_ms, "a", action] for a move and [t_ms, "u"] for an undo. Undo is
// unlimited and every undo stays in the log; undoing walks the game back one
// move, and the moves that survive to the end are the game's "path".
//
// Score, per turn i of n (turns count from 0):
//   points = round(base * progress * speed * undo)
//     base      0..1000 from the game itself (turnOutcome)
//     progress  1000 for the first turn rising evenly to 2000 for the last,
//               so later turns are worth more
//     speed     how fast the turn was: 1500 at 0 ms, 1000 at the game's target
//               time, falling evenly to 500 at three times the target, and
//               never lower than that
//     undo      1000 with no undo, less 80 for each undo that went back into
//               this turn, never lower than 600
// Then for the game:
//   total = round(sum of points * length * pace)
//     length    1000 for one turn, plus 10 per extra turn, at most 1250
//     pace      like speed but gentler, on the sum of the turn times:
//               1200 at 0 ms, 1000 at n * target, 800 at three times that,
//               never lower than 800
// A turn's time runs from the moment the previous turn was finished on the
// game's path (0 for the first) to the moment it was finished. A game that
// shows something between turns (an answer, say) can define
// isTurnOpen(state): then a turn's clock starts only once the turn opens,
// and the time between turns counts for nothing.

import { parseSeed, randomSource } from "./seed.js";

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
  MIN_TURN_MS: 400,
  MAX_GAME_MS: 2 * 60 * 60 * 1000,
};

export class RulesError extends Error {
  constructor(code, message) {
    super(message ?? code);
    this.code = code;
  }
}

// Whole number division, rounded to nearest, exact for integers below 2^53.
function divRound(x, d) {
  const x2 = x + Math.floor(d / 2);
  return (x2 - (x2 % d)) / d;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function progressFactor(i, n) {
  if (n <= 1) return RULES.PROGRESS_START;
  const span = RULES.PROGRESS_END - RULES.PROGRESS_START;
  return RULES.PROGRESS_START + Math.floor((span * clamp(i, 0, n - 1)) / (n - 1));
}

// Faster than the target earns up to `max`; slower than it falls to `min` at
// three times the target. target 0 or less counts as no speed scoring.
function speedCurve(ms, target, max, min) {
  if (!(target > 0)) return 1000;
  const t = Math.max(0, Math.floor(ms));
  if (t <= target) return 1000 + Math.floor(((max - 1000) * (target - t)) / target);
  return Math.max(min, 1000 - Math.floor(((1000 - min) * (t - target)) / (2 * target)));
}

export const turnSpeed = (ms, target) => speedCurve(ms, target, RULES.TURN_SPEED_MAX, RULES.TURN_SPEED_MIN);
export const gameSpeed = (ms, target) => speedCurve(ms, target, RULES.PACE_MAX, RULES.PACE_MIN);

export function undoFactor(undos) {
  return Math.max(RULES.UNDO_FLOOR, 1000 - RULES.UNDO_STEP * Math.max(0, undos));
}

export function lengthMultiplier(n) {
  return Math.min(RULES.LENGTH_MAX, 1000 + RULES.LENGTH_STEP * Math.max(0, n - 1));
}

export function turnPoints(base, i, n, ms, target, undos) {
  const product = base * progressFactor(i, n) * turnSpeed(ms, target) * undoFactor(undos);
  return divRound(product, 1000000000);
}

// The state a game starts in. Browser and server both come through here.
export function setupState(def, seed, context) {
  const parsed = typeof seed === "string" ? parseSeed(seed) : seed;
  if (!parsed) throw new RulesError("bad_seed", "That seed could not be read.");
  if (parsed.code !== def.code) throw new RulesError("bad_seed", "That seed is for another game.");
  return def.setup(parsed, context ?? {}, randomSource(parsed.number));
}

// How many turns are finished in a state.
export function turnsDone(def, state) {
  const n = def.turnCount(state);
  return def.isOver(state) ? n : clamp(def.currentTurn(state), 0, n);
}

export function canUndoNow(def, state) {
  return typeof def.canUndo === "function" ? Boolean(def.canUndo(state)) : true;
}

// Plays a log from the start. Throws RulesError on an illegal move or undo.
// Returns the state after every log entry (`frames`, with the start at 0), the
// path of surviving moves (`path`, each { state, t }) and the undos per turn.
export function trace(def, seed, context, log) {
  const first = setupState(def, seed, context);
  const n = def.turnCount(first);
  const path = [{ state: first, t: 0 }];
  const frames = [{ state: first, entry: null, t: 0, kind: "start", turn: 0 }];
  const undosByTurn = new Array(n).fill(0);

  log.forEach((entry, i) => {
    const [t, kind, action] = entry;
    const top = path[path.length - 1].state;
    if (kind === "a") {
      if (def.isOver(top) || !def.validAction(top, action)) {
        throw new RulesError("bad_action", `Step ${i + 1} is not a legal move.`);
      }
      path.push({ state: def.apply(top, action), t });
    } else if (kind === "u") {
      if (path.length < 2 || !canUndoNow(def, top)) throw new RulesError("bad_undo", `Step ${i + 1} is an undo that is not allowed.`);
      path.pop();
      const now = path[path.length - 1].state;
      // The undo counts against the turn it sends the player back into.
      const turn = clamp(def.isOver(now) ? n - 1 : def.currentTurn(now), 0, n - 1);
      undosByTurn[turn]++;
    } else {
      throw new RulesError("bad_log", `Step ${i + 1} is not a move or an undo.`);
    }
    const state = path[path.length - 1].state;
    const turn = clamp(def.isOver(state) ? n - 1 : def.currentTurn(state), 0, Math.max(0, n - 1));
    frames.push({ state, entry, t, kind, turn });
  });

  return { frames, path, undosByTurn, turnCount: n, endT: log.length ? log[log.length - 1][0] : 0 };
}

// Per-turn times and undos along the path. `over` is false for a game that
// was not played to its end. With def.isTurnOpen, a turn starts when it first
// opens; otherwise when the turn before it was finished.
export function summarise(def, tr) {
  const n = tr.turnCount;
  const opens = typeof def.isTurnOpen === "function";
  const isOpen = (state) => !opens || Boolean(def.isTurnOpen(state));
  const finishedAt = new Array(n).fill(null);
  const openedAt = new Array(n).fill(null);
  if (n > 0 && isOpen(tr.path[0].state)) openedAt[0] = 0;
  let done = 0;
  for (const step of tr.path.slice(1)) {
    const d = turnsDone(def, step.state);
    while (done < d) finishedAt[done++] = step.t;
    if (done < n && openedAt[done] == null && isOpen(step.state)) openedAt[done] = step.t;
  }
  const over = done >= n && n > 0;
  const turns = [];
  for (let i = 0; i < n; i++) {
    const end = finishedAt[i];
    const start = openedAt[i] ?? (i === 0 ? 0 : finishedAt[i - 1]);
    turns.push({ ms: end == null || start == null ? null : Math.max(0, end - start), undos: tr.undosByTurn[i] });
  }
  const undos = tr.undosByTurn.reduce((a, b) => a + b, 0);
  const playMs = over ? turns.reduce((a, t) => a + t.ms, 0) : null;
  return { over, turns, undos, durationMs: over ? finishedAt[n - 1] : null, playMs, endT: tr.endT };
}

// The score of a finished game, with its working.
export function scoreGame(def, tr, summary) {
  const n = tr.turnCount;
  const state = tr.path[tr.path.length - 1].state;
  const target = def.turnTargetMs;
  let sum = 0;
  const turns = summary.turns.map((t, i) => {
    const base = clamp(Math.round(Number(def.turnOutcome(state, i)?.base) || 0), 0, 1000);
    const points = turnPoints(base, i, n, t.ms, target, t.undos);
    sum += points;
    return {
      turn: i + 1,
      base,
      ms: t.ms,
      undos: t.undos,
      progress: progressFactor(i, n),
      speed: turnSpeed(t.ms, target),
      undoFactor: undoFactor(t.undos),
      points,
    };
  });
  const length = lengthMultiplier(n);
  const pace = gameSpeed(summary.playMs ?? summary.durationMs, n * target);
  const score = divRound(sum * length * pace, 1000000);
  return { score, sum, length, pace, turns, durationMs: summary.durationMs, undos: summary.undos, turnCount: n };
}

// Everything at once: the trace, its summary and, if the game was finished,
// its score (otherwise null). Throws RulesError for an illegal log.
export function evaluate(def, seed, context, log) {
  const tr = trace(def, seed, context, log);
  const summary = summarise(def, tr);
  return { tr, summary, result: summary.over ? scoreGame(def, tr, summary) : null };
}

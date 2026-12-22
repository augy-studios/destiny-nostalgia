// Oracles: the Vault of Glass oracle ring as a game. Seven oracles stand in a
// ring (three on the left, one in the middle, three on the right). Each wave
// shows a few of them singing in a certain order, twice. Then they all
// appear, and the player shoots them in that same order inside a time window.
//
// There are five waves of 3, 4, 5, 6 and 7 oracles. Two choices share these
// rules and each is its own game with its own seeds:
//   "Oracles" (Ranked, code OR)       one mistake or timeout ends the run;
//                                     the score is waves cleared and speed.
//   "Oracles: Practice" (code ORP)    a mistake means Marked for Negation: the
//                                     same wave plays again with the same
//                                     order. Unranked, with no board.
// The base game lists both in its `variants`; the practice game says `variantOf`.
//
// The rules are pure (no DOM, no clock, no Math.random). Time comes in with
// each action, as `t`: whole milliseconds since the game started. The play
// page reads it from session.elapsed() just before it acts, and also calls
// autoAction(state, time) about every 200 ms, which says whether something is
// due (the oracles appearing, the window closing, the next wave starting). The
// action it returns is acted and logged like a player's, so the server's judge
// replays exactly the same timeline.
//
// The stored action format (logs keep it forever) has these short keys:
//   k  the kind of action:
//        "go"  start the wave (the very first is the Start button)
//        "r"   the oracles appear (autoAction)
//        "s"   shoot one oracle (needs n)
//        "x"   the window closed with the wave unfinished (autoAction)
//        "q"   give up (practice only)
//   t  the game time of the action in whole milliseconds
//   n  the spot shot, an index into SPOTS (0 to 6), only for "s"
//
// A shot at a spot that is not up is not a move at all: it is refused and
// costs nothing. A shot less than MIN_SHOT_GAP_MILLISECONDS after the one
// before is refused too, so two keys pressed together never cost a run.

import { shuffle } from "../engine/seed.js";

// The seven spots, in index order. Saved logs hold these indexes, so the order
// here never changes.
export const SPOTS = ["L1", "L2", "L3", "M", "R1", "R2", "R3"];
export const SPOT_NAMES = ["Left 1", "Left 2", "Left 3", "Middle", "Right 1", "Right 2", "Right 3"];
// The number of each spot, in index order: the key that shoots it and the
// number on its button. They count from the front of the room to the back, left
// before right, which is also the oracles' tones from lowest to highest:
//   6   7
//   4   5
//   2 1 3
export const SPOT_NUMBERS = [2, 4, 6, 1, 3, 5, 7];
// How many oracles each of the five waves has.
export const WAVE_SIZES = [3, 4, 5, 6, 7];

// Timing, in milliseconds. The preview plays the order twice, one flash per step.
export const STEP_MILLISECONDS = 1000;
export const FLASH_MILLISECONDS = 600;
export const LEAD_IN_MILLISECONDS = 800;
export const PASS_GAP_MILLISECONDS = 1200;
export const APPEAR_GAP_MILLISECONDS = 1000;
export const WINDOW_MILLISECONDS = 12000;
export const BREAK_MILLISECONDS = 2500;
export const CLEANSE_MILLISECONDS = 3500;
export const MIN_SHOT_GAP_MILLISECONDS = 80;

// The server's floors on a log's clock: the first shot of a wave comes at
// least this long after the oracles appear, and each later shot at least the
// gap below after the one before it (counted from the oracles appearing).
// So a wave of 7 can't be finished in under 1.38 s: about as fast as a very
// quick player can tap a sequence they know on the 1 to 7 keys, and well
// under anyone aiming at the ring with a mouse or a finger.
const MIN_REACTION_MILLISECONDS = 300;
const MIN_WAVE_SHOT_GAP_MILLISECONDS = 180;
// No action may be stamped later than this (two hours, the engine's limit).
const MAX_ACTION_TIME_MILLISECONDS = 7200000;

// The two game ids, so other files need not repeat the strings.
export const ORACLES_ID = "oracles";
export const ORACLES_PRACTICE_ID = "oracles-practice";

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// How long after a wave starts its oracles appear: the lead-in, the order
// played twice with a gap between, and one more gap.
function appearOffset(size) {
  return LEAD_IN_MILLISECONDS + 2 * size * STEP_MILLISECONDS + PASS_GAP_MILLISECONDS + APPEAR_GAP_MILLISECONDS;
}

// The wave number to read oracles from: the wave in play, or the last wave
// once the run is won.
function waveInPlay(state) {
  if (state.wave > WAVE_SIZES.length - 1) {
    return WAVE_SIZES.length - 1;
  }
  return state.wave;
}

// The order of the oracles in the wave in play.
function currentOrder(state) {
  return state.waves[waveInPlay(state)];
}

// The oracle that must be shot next in the wave in play, or -1 when none.
function nextSpot(state) {
  const order = currentOrder(state);
  if (state.hits >= order.length) {
    return -1;
  }
  return order[state.hits];
}

// When the shooting window of the wave in play closes, by game time.
function windowEnd(state) {
  return state.activeAt + WINDOW_MILLISECONDS;
}

// A copy of the state with some fields changed. Arrays are copied too, so
// nothing a caller holds is ever changed behind its back.
function withChanges(state, changes) {
  const copy = { ...state, cleared: state.cleared.slice(), fails: state.fails.slice() };
  return Object.assign(copy, changes);
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

// Builds the game from the seed: a fresh random order of distinct spots for
// each wave. `mode` is "ranked" or "practice".
function makeSetup(mode) {
  return function setup(seed, context, random) {
    const allSpots = [0, 1, 2, 3, 4, 5, 6];
    const waves = WAVE_SIZES.map((size) => {
      return shuffle(allSpots, random).slice(0, size);
    });
    return {
      mode,
      waves,
      wave: 0,
      phase: "intro",
      phaseAt: 0,
      activeAt: 0,
      hits: 0,
      lastShotAt: 0,
      cleared: WAVE_SIZES.map(() => {
        return false;
      }),
      fails: WAVE_SIZES.map(() => {
        return 0;
      }),
      marks: 0,
      endReason: null,
      // How long the intro waits before "go" is allowed, and whether the play
      // page starts it by itself (false until the player pressed Start).
      waitMilliseconds: 0,
      isAutoStart: false,
      t: 0,
    };
  };
}

// Whether a value is a whole number of milliseconds inside the allowed span.
function isGoodTime(value) {
  return Number.isInteger(value) && value >= 0 && value <= MAX_ACTION_TIME_MILLISECONDS;
}

// Whether the action has exactly the keys its kind needs, and nothing else.
function hasExactKeys(action, keys) {
  const actual = Object.keys(action);
  if (actual.length !== keys.length) {
    return false;
  }
  return keys.every((key) => {
    return Object.prototype.hasOwnProperty.call(action, key);
  });
}

// Whether a shot at this spot is possible now: the spot is in the wave and
// has not been shot yet.
function isLiveSpot(state, spot) {
  const order = currentOrder(state);
  const position = order.indexOf(spot);
  if (position === -1) {
    return false;
  }
  return position >= state.hits;
}

// Whether the move is legal in this state (see the table in the header).
function validAction(state, action) {
  if (action === null || typeof action !== "object" || Array.isArray(action)) {
    return false;
  }
  if (state.phase === "done") {
    return false;
  }
  if (!isGoodTime(action.t) || action.t < state.t) {
    return false;
  }
  const time = action.t;
  if (action.k === "go") {
    if (!hasExactKeys(action, ["k", "t"])) {
      return false;
    }
    return state.phase === "intro" && time >= state.phaseAt + state.waitMilliseconds;
  }
  if (action.k === "r") {
    if (!hasExactKeys(action, ["k", "t"])) {
      return false;
    }
    return state.phase === "preview" && time >= state.phaseAt + appearOffset(currentOrder(state).length);
  }
  if (action.k === "s") {
    if (!hasExactKeys(action, ["k", "t", "n"])) {
      return false;
    }
    if (state.phase !== "active" || time > windowEnd(state)) {
      return false;
    }
    if (!Number.isInteger(action.n) || action.n < 0 || action.n > SPOTS.length - 1) {
      return false;
    }
    if (state.hits > 0 && time < state.lastShotAt + MIN_SHOT_GAP_MILLISECONDS) {
      return false;
    }
    return isLiveSpot(state, action.n);
  }
  if (action.k === "x") {
    if (!hasExactKeys(action, ["k", "t"])) {
      return false;
    }
    return state.phase === "active" && time > windowEnd(state);
  }
  if (action.k === "q") {
    if (!hasExactKeys(action, ["k", "t"])) {
      return false;
    }
    return state.mode === "practice";
  }
  return false;
}

// The state after a wave is lost. Ranked ends the run; practice marks the
// player and replays the same wave (same order) after a short cleanse.
function failWave(state, time, reason) {
  if (state.mode === "ranked") {
    return withChanges(state, { phase: "done", endReason: reason, t: time });
  }
  const fails = state.fails.slice();
  fails[state.wave] = fails[state.wave] + 1;
  return withChanges(state, {
    phase: "intro",
    phaseAt: time,
    hits: 0,
    fails,
    marks: state.marks + 1,
    waitMilliseconds: CLEANSE_MILLISECONDS,
    isAutoStart: true,
    t: time,
  });
}

// The state after the wave in play is cleared: the run is won after the last
// wave, otherwise the next wave waits in its intro for a short break.
function clearWave(state, time) {
  const cleared = state.cleared.slice();
  cleared[state.wave] = true;
  if (state.wave === WAVE_SIZES.length - 1) {
    return withChanges(state, { cleared, wave: state.wave + 1, phase: "done", endReason: "won", hits: 0, t: time });
  }
  return withChanges(state, {
    cleared,
    wave: state.wave + 1,
    phase: "intro",
    phaseAt: time,
    hits: 0,
    waitMilliseconds: BREAK_MILLISECONDS,
    isAutoStart: true,
    t: time,
  });
}

// The state after a legal move. Never changes the state it is given.
function apply(state, action) {
  const time = action.t;
  if (action.k === "go") {
    return withChanges(state, { phase: "preview", phaseAt: time, hits: 0, t: time });
  }
  if (action.k === "r") {
    return withChanges(state, { phase: "active", activeAt: time, hits: 0, t: time });
  }
  if (action.k === "s") {
    if (action.n === nextSpot(state)) {
      const afterHit = withChanges(state, { hits: state.hits + 1, lastShotAt: time, t: time });
      if (afterHit.hits >= currentOrder(afterHit).length) {
        return clearWave(afterHit, time);
      }
      return afterHit;
    }
    return failWave(state, time, "wrong");
  }
  if (action.k === "x") {
    return failWave(state, time, "slow");
  }
  return withChanges(state, { phase: "done", endReason: "quit", t: time });
}

// What the play page should do at this game time, if anything: the oracles
// appear, the window closes, or the next wave starts by itself. Returns a
// complete action stamped with `time`, or null. The first wave's "go" is
// never automatic: it is the player's Start button.
export function autoAction(state, time) {
  if (state.phase === "preview") {
    if (time >= state.phaseAt + appearOffset(currentOrder(state).length)) {
      return { k: "r", t: time };
    }
    return null;
  }
  if (state.phase === "active") {
    if (time > windowEnd(state)) {
      return { k: "x", t: time };
    }
    return null;
  }
  if (state.phase === "intro" && state.isAutoStart) {
    if (time >= state.phaseAt + state.waitMilliseconds) {
      return { k: "go", t: time };
    }
  }
  return null;
}

// How well one wave went, 0 to 1000, before the engine's speed and progress
// factors. Ranked: all or nothing. Practice: each mark costs 250, never
// below 250 for a wave that was cleared.
function turnOutcome(state, wave) {
  if (!state.cleared[wave]) {
    return { base: 0 };
  }
  if (state.mode === "ranked") {
    return { base: 1000 };
  }
  return { base: Math.max(250, 1000 - 250 * state.fails[wave]) };
}

// ---------------------------------------------------------------------------
// Helpers for the play page
// ---------------------------------------------------------------------------

// When each flash of the wave in play happens, and when the oracles appear,
// in absolute game milliseconds. Each flash is { spot, pass (1 or 2), at }.
export function previewSchedule(state) {
  const order = currentOrder(state);
  const size = order.length;
  const flashes = [];
  for (let pass = 1; pass <= 2; pass += 1) {
    for (let index = 0; index < size; index += 1) {
      let at = state.phaseAt + LEAD_IN_MILLISECONDS + index * STEP_MILLISECONDS;
      if (pass === 2) {
        at = state.phaseAt + LEAD_IN_MILLISECONDS + size * STEP_MILLISECONDS + PASS_GAP_MILLISECONDS + index * STEP_MILLISECONDS;
      }
      flashes.push({ spot: order[index], pass, at });
    }
  }
  return { flashes, appearAt: state.phaseAt + appearOffset(size) };
}

// The spots still up to be shot in the wave in play (empty outside the
// shooting phase).
export function liveSpots(state) {
  if (state.phase !== "active") {
    return [];
  }
  return currentOrder(state).slice(state.hits);
}

// What the screen needs to know at a game time: the phase, the wave number
// (from 0), how many oracles the wave has and how many are shot, when the
// window closes (while shooting), the marks and fails, why a run ended, and
// when the wait before the next wave ends (in the intro, when there is one).
export function oracleStatus(state, time) {
  let windowEndsAt = null;
  if (state.phase === "active") {
    windowEndsAt = windowEnd(state);
  }
  let waitEndsAt = null;
  if (state.phase === "intro" && state.waitMilliseconds > 0) {
    waitEndsAt = state.phaseAt + state.waitMilliseconds;
  }
  return {
    phase: state.phase,
    wave: state.wave,
    size: currentOrder(state).length,
    hits: state.hits,
    windowEndsAt,
    marks: state.marks,
    fails: state.fails.slice(),
    endReason: state.endReason,
    waitEndsAt,
    time,
  };
}

// A short caption for a replay step, such as "Shot L2" or "Out of time".
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  if (action.k === "s") {
    if (Number.isInteger(action.n) && action.n >= 0 && action.n < SPOTS.length) {
      return `Shot ${SPOTS[action.n]}`;
    }
    return "Shot";
  }
  if (action.k === "go") {
    return "Wave starts";
  }
  if (action.k === "r") {
    return "Oracles appear";
  }
  if (action.k === "x") {
    return "Out of time";
  }
  if (action.k === "q") {
    return "Gave up";
  }
  return "A move";
}

// ---------------------------------------------------------------------------
// Works through the log of a finished game and gives, for each correct shot,
// how long it took: from the oracles appearing (or the shot before it) to
// the shot. log is the finished game's and path its states (path[0] is the
// start and path[n] is after the nth entry). Returns the times in milliseconds.
export function correctShotTimes(log, path) {
  const times = [];
  let lastMark = 0;
  for (let index = 0; index < log.length; index += 1) {
    const entry = log[index];
    if (entry[1] !== "a") {
      continue;
    }
    const action = entry[2];
    if (action.k === "r") {
      lastMark = action.t;
      continue;
    }
    if (action.k !== "s") {
      continue;
    }
    const before = path[index].state;
    const after = path[index + 1].state;
    const statusBefore = oracleStatus(before, action.t);
    const statusAfter = oracleStatus(after, action.t);
    let isCorrect = false;
    if (statusBefore.phase === "active") {
      if (statusAfter.hits > statusBefore.hits || statusAfter.wave > statusBefore.wave || statusAfter.endReason === "won") {
        isCorrect = true;
      }
    }
    if (isCorrect) {
      times.push(action.t - lastMark);
      lastMark = action.t;
    }
  }
  return times;
}

// The server's extra check on a log's clock
// ---------------------------------------------------------------------------

// Looks at every move in a replayed log and returns null when the clocks add
// up, or { code, message } when they do not. `traceResult` is the engine's
// trace (frames with entry [time, "a", action]). The strict replay already
// holds each stamp to the rules; this holds the stamps to the log's own times:
//   stamp     an action's t is never later than the time the log recorded it,
//             and never more than a second earlier (it is read just before)
//   too_fast  a wave's shots fired faster than a person could react and aim,
//             or two shots recorded less than half the shot gap apart, so the
//             stamps cannot have been spread out while the shots came together
export function checkStampedLog(traceResult) {
  let previousShotTime = null;
  let appearedTime = null;
  let waveShots = 0;
  for (const frame of traceResult.frames) {
    if (frame.kind !== "a") {
      continue;
    }
    const logTime = frame.entry[0];
    const action = frame.entry[2];
    if (!Number.isInteger(action.t) || action.t > logTime || action.t < logTime - 1000) {
      return { code: "stamp", message: "That game's clock doesn't add up." };
    }
    if (action.k === "r") {
      appearedTime = logTime;
      waveShots = 0;
    }
    if (action.k === "s") {
      if (previousShotTime !== null && logTime - previousShotTime < MIN_SHOT_GAP_MILLISECONDS / 2) {
        return { code: "too_fast", message: "Those shots came in faster than anyone could fire them." };
      }
      if (appearedTime !== null) {
        const floor = MIN_REACTION_MILLISECONDS + MIN_WAVE_SHOT_GAP_MILLISECONDS * waveShots;
        if (logTime - appearedTime < floor) {
          return { code: "too_fast", message: "Those shots came in faster than anyone could fire them." };
        }
      }
      waveShots += 1;
      previousShotTime = logTime;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// The two definitions
// ---------------------------------------------------------------------------

// Builds one of the two games. They share every rule; only the mode, ids and
// labels differ.
function makeOraclesGame({ id, code, title, variantLabel, mode, isUnranked }) {
  const game = {
    id,
    code,
    title,
    variantLabel,
    rulesVersion: 1,
    turnTargetMilliseconds: 6000,
    minTurnMilliseconds: 0,
    turnName: "wave",
    setup: makeSetup(mode),
    turnCount() {
      return WAVE_SIZES.length;
    },
    currentTurn(state) {
      return state.wave;
    },
    validAction,
    apply,
    turnOutcome,
    isOver(state) {
      return state.phase === "done";
    },
    isTurnOpen(state) {
      return state.phase === "active";
    },
    canUndo() {
      return false;
    },
    describeAction,
  };
  if (isUnranked) {
    game.unranked = true;
  }
  if (id === ORACLES_ID) {
    game.variants = [ORACLES_ID, ORACLES_PRACTICE_ID];
    game.variantLegend = "Mode";
    game.blurb = "Watch the oracles sing, then shoot them in the same order.";
    game.art = "/images/games/oracles.webp";
  } else {
    game.variantOf = ORACLES_ID;
  }
  return game;
}

const oracles = makeOraclesGame({ id: ORACLES_ID, code: "OR", title: "Oracles", variantLabel: "Ranked", mode: "ranked", isUnranked: false });

export const oraclesPractice = makeOraclesGame({ id: ORACLES_PRACTICE_ID, code: "ORP", title: "Oracles: Practice", variantLabel: "Practice", mode: "practice", isUnranked: true });

export default oracles;

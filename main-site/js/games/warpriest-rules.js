// Warpriest's rules over time: bringing a state up to a moment (bots step,
// people arrive, timers run out), deciding whether a move is legal, and
// applying it. The engine calls validAction and apply for every move in the
// log, in the browser and on the server, so everything here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:
//        "go"    start the run (the Start button); needs n, the version of the rules it is played by
//        "w"     just move time on (written by autoAction when time alone changed the phase)
//        "bot"   (co-op host) a person left and a bot plays them; needs h
//        "foe"   shoot a Wizard or a Knight; needs n, side * 3 + place (0 to 8)
//        "on"    step on your side's plate          "off"  step off after reading
//        "call"  call something out; needs n: 0 left, 1 middle, 2 right, 3 nothing lit,
//                4 ten seconds, 5 five seconds
//        "run"   run to another side; needs n (0 to 2)
//        "boss"  shoot the Warpriest                "guard" shoot the Blightguard
//        "grab"  pick up the Brand Claimer          "take"  take the Brand with it
//        "pass"  (only in runs saved under rules version 1) the bot next to you takes the Brand from you
//        "hide"  hide behind a monolith; needs n (0 to 2)
//   t  the game time of the move in whole milliseconds (read just before it is acted)
//   g  the guardian (0 to 2) who made the move; always a person, never a bot
//   n  what the kind needs it for (above)
//   h  the guardian who left (bot)
// A move less than MIN_ACTION_GAP_MILLISECONDS after the same guardian's last one is
// refused, and so is a shot or a call that comes too soon after the last. None of that costs
// anything: a refused move never gets into the log. The host's "w" and "bot" have no such gap.
//
// Runs saved under rules version 1 have a "go" without n. That is how a log tells its own version,
// so an old replay or score link plays back move for move. legacyValidAction allows those moves;
// validAction, which is all a new run and the server's check of one ever use, refuses them.

import { runBotStep } from "./warpriest-bots.js";
import {
  arrive, awayAt, BOSS_SHOT_MILLISECONDS, CALL_GAP_MILLISECONDS, callOut, cloneState, comeBack, dropClaimer, endBrand,
  endPhase, FOE_SHOT_MILLISECONDS, grabClaimer, GUARDIAN_COUNT, handToBot, hide, isLive, isPresent, letBotTakeBrand, markAway, MAX_ACTION_TIME_MILLISECONDS,
  MIN_ACTION_GAP_MILLISECONDS, PLAYER_BOSS_HIT, RULES_VERSION, runTo, shootBoss, shootFoe, shootGuard, spawnGuard, startRound, stepOff, stepOn, takeBrand,
} from "./warpriest-ops.js";

// Which keys each kind has besides k, t and g.
const EXTRA_KEYS = {
  go: ["n"], w: [], bot: ["h"], foe: ["n"], on: [], off: [], call: ["n"], run: ["n"], boss: [], guard: [], grab: [], take: [],
  pass: [], hide: ["n"],
};

// The next thing due in a live round: { time, rank, guardian, kind } or null. At the same
// moment people arrive first (so running in at the last instant counts), then the timers, then bots.
// "away" is when a bot starts to stand in for somebody in a party who hasn't done anything for a while.
function nextDue(state) {
  let best = null;
  const consider = (time, rank, guardian, kind) => {
    if (time === null) {
      return;
    }
    const isEarlier = best === null || time < best.time || (time === best.time && rank < best.rank);
    if (isEarlier) {
      best = { time, rank, guardian, kind };
    }
  };
  for (let guardian = 0; guardian < GUARDIAN_COUNT; guardian += 1) {
    consider(state.guardians[guardian].arriveAt, 0, guardian, "arrive");
  }
  consider(state.endsAt, 1, 0, "phase");
  if (state.brand !== null) {
    consider(state.brand.endsAt, 1, 0, "brand");
  }
  consider(state.guardAt, 2, 0, "guard");
  consider(state.dropAt, 2, 0, "drop");
  for (let guardian = 0; guardian < GUARDIAN_COUNT; guardian += 1) {
    consider(awayAt(state, guardian), 2, guardian, "away");
    if (!isPresent(state, guardian)) {
      consider(state.botAt[guardian], 3, guardian, "bot");
    }
  }
  return best;
}

// Does the next thing that is due.
function handleDue(state, due) {
  if (due.kind === "arrive") {
    arrive(state, due.guardian);
  } else if (due.kind === "phase") {
    endPhase(state, due.time);
  } else if (due.kind === "brand") {
    endBrand(state, due.time);
  } else if (due.kind === "guard") {
    spawnGuard(state, due.time);
  } else if (due.kind === "drop") {
    dropClaimer(state, due.time);
  } else if (due.kind === "away") {
    markAway(state, due.guardian, due.time);
  } else {
    runBotStep(state, due.guardian, due.time);
  }
}

let lastAdvance = { state: null, time: -1, result: null };

// The state as it is at `time` (never earlier than the state's own time): every bot step and
// timer due by then has happened, in time order. Returns a new state; the one given is not
// changed. The last answer is remembered, because validAction and apply both ask.
export function advanceTo(state, time) {
  const target = Math.max(time, state.t);
  if (lastAdvance.state === state && lastAdvance.time === target) {
    return lastAdvance.result;
  }
  const copy = cloneState(state);
  while (isLive(copy)) {
    const due = nextDue(copy);
    if (due === null || due.time > target) {
      break;
    }
    copy.t = Math.max(copy.t, due.time);
    handleDue(copy, due);
  }
  copy.t = target;
  lastAdvance = { state, time: target, result: copy };
  return copy;
}

// Whether the last time in a list is far enough back for the guardian to do that again.
function hasGap(times, guardian, time, gap) {
  return times[guardian] === null || time - times[guardian] >= gap;
}

// Whether a move is the start of a run saved under rules version 1: a "go" that doesn't name a version.
function isOldStart(action) {
  return action.k === "go" && !Object.hasOwn(action, "n");
}

// Does one move on a state that is already at the move's time. Returns whether it was allowed.
function performAction(state, action) {
  const guardian = action.g;
  const time = action.t;
  const kind = action.k;
  if (kind === "w") {
    return true;
  }
  if (kind === "go") {
    if (state.phase !== "intro") {
      return false;
    }
    state.rules = RULES_VERSION;
    if (isOldStart(action)) {
      state.rules = 1;
    }
    state.startedAt = time;
    startRound(state, time);
    return true;
  }
  if (kind === "bot") {
    return handToBot(state, action.h, time);
  }
  if (kind === "foe" || kind === "guard") {
    if (!hasGap(state.lastShotAt, guardian, time, FOE_SHOT_MILLISECONDS)) {
      return false;
    }
    if (kind === "foe") {
      return shootFoe(state, guardian, action.n, time);
    }
    return shootGuard(state, guardian, time);
  }
  if (kind === "boss") {
    if (!hasGap(state.lastShotAt, guardian, time, BOSS_SHOT_MILLISECONDS)) {
      return false;
    }
    return shootBoss(state, guardian, PLAYER_BOSS_HIT, time);
  }
  if (kind === "on") {
    return stepOn(state, guardian, time);
  }
  if (kind === "off") {
    return stepOff(state, guardian);
  }
  if (kind === "call") {
    if (!hasGap(state.lastCallAt, guardian, time, CALL_GAP_MILLISECONDS)) {
      return false;
    }
    return callOut(state, guardian, action.n, time);
  }
  if (kind === "run") {
    return runTo(state, guardian, action.n, time);
  }
  if (kind === "grab") {
    return grabClaimer(state, guardian, time);
  }
  if (kind === "take") {
    return takeBrand(state, guardian, time);
  }
  if (kind === "pass") {
    return letBotTakeBrand(state, guardian, time);
  }
  return hide(state, guardian, action.n, time);
}

let lastTry = { state: null, text: "", result: null };

// The state after a move, or null when the move is not legal. The last answer is
// remembered, because validAction and apply both ask.
function tryAction(state, action) {
  const text = JSON.stringify(action);
  if (lastTry.state === state && lastTry.text === text) {
    return lastTry.result;
  }
  const copy = cloneState(advanceTo(state, action.t));
  let result = null;
  if (action.k !== "w" && action.k !== "bot") {
    comeBack(copy, action.g, action.t);
  }
  if (performAction(copy, action)) {
    if (action.k !== "w" && action.k !== "bot") {
      copy.lastMoveAt[action.g] = action.t;
    }
    result = copy;
  }
  lastTry = { state, text, result };
  return result;
}

// Whether the action has exactly the keys its kind needs, and nothing else.
function hasExactKeys(action) {
  let keys = ["k", "t", "g", ...EXTRA_KEYS[action.k]];
  if (isOldStart(action)) {
    keys = ["k", "t", "g"];
  }
  if (Object.keys(action).length !== keys.length) {
    return false;
  }
  return keys.every((key) => {
    return Object.hasOwn(action, key);
  });
}

// Whether a move is legal now in either version of the rules: whole, stamped, from a person, not
// too soon after their last move, and allowed by the rules at that moment.
export function legacyValidAction(state, action) {
  if (action === null || typeof action !== "object" || Array.isArray(action) || state.phase === "done") {
    return false;
  }
  if (typeof action.k !== "string" || !Object.hasOwn(EXTRA_KEYS, action.k) || !hasExactKeys(action)) {
    return false;
  }
  if (!Number.isInteger(action.t) || action.t < state.t || action.t > MAX_ACTION_TIME_MILLISECONDS) {
    return false;
  }
  if (!Number.isInteger(action.g) || !state.humans.includes(action.g)) {
    return false;
  }
  // The host's own quick move must never keep somebody who left in their place.
  const isTimed = action.k !== "w" && action.k !== "bot";
  if (isTimed && !hasGap(state.lastMoveAt, action.g, action.t, MIN_ACTION_GAP_MILLISECONDS)) {
    return false;
  }
  if (action.k === "go" && !isOldStart(action) && action.n !== RULES_VERSION) {
    return false;
  }
  return tryAction(state, action) !== null;
}

// Whether a move is legal now in a run played by today's rules.
export function validAction(state, action) {
  if (!legacyValidAction(state, action)) {
    return false;
  }
  return action.k !== "pass" && !isOldStart(action);
}

// The state after a legal move. (A move that is not legal just brings time forward.)
export function apply(state, action) {
  const result = tryAction(state, action);
  if (result === null) {
    return advanceTo(state, action.t);
  }
  return result;
}

// The move the play page should make on its own at `time` (it checks about every 200 ms), or
// null. It is a "w" move, written when time passing has moved the run on to another phase
// or round. It never makes a move for a person.
export function autoAction(state, time) {
  if (time < state.t || !isLive(state)) {
    return null;
  }
  const advanced = advanceTo(state, time);
  if (advanced.phase === state.phase && advanced.round === state.round) {
    return null;
  }
  return { k: "w", t: time, g: state.humans[0] };
}

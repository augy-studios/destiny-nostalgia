// Verity's rules over time: bringing a state up to a moment (bots step, timers
// run out), deciding whether a move is legal, and applying it. The engine calls
// validAction and apply for every move in the log, on the browser and on the
// server, so everything here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:  "go" start the round, "w" just move time on (written by autoAction when
//      a timer or a bot changes the round), "bot" (co-op host) a person left and a bot
//      plays them, "take" "kill" "ogre" "send" "exit" "key" inside the rooms ("drop" only in an older log), "kill" "ogre"
//      "pick" "dis" "dump" outside, "carry" "dep" "call" in a Ghost event
//   t  the game time of the move in whole milliseconds (read just before it is acted)
//   g  the guardian (0 to 5) who made the move; always a person, never a bot
// and, depending on the kind:
//   n  an index: the inside knight (0 left, 1 right; in an older log the holding) taken from, the knight or ogre killed, the floor item picked
//      (an "ogre" with no n is from an older log: see OLD_OGRE_HITS in verity-ops.js)
//   v  the rules a "go" starts the round by (none in an older log: see CURRENT_RULES in
//      verity-ops.js)
//   s  a room (send) or statue (dis)
//   h  a guardian: the Ghost carried or called out; the person who left (bot)
//   p  a pedestal, 0 to 5 (shown to players as 1 to 6)
//   c  callout text: the key as "CST"
// A move less than MIN_ACTION_GAP_MILLISECONDS after the same guardian's last move
// (other than "w") is refused, so two keys rolled together never cost a run.

import { runBotStep } from "./verity-bots.js";
import {
  callKey, cloneState, isHuman, isLive, MAX_ACTION_TIME_MILLISECONDS, MIN_ACTION_GAP_MILLISECONDS,
  performAction, wipeRound,
} from "./verity-ops.js";

const ACTION_KINDS = [
  "go", "w", "bot", "take", "send", "drop", "exit", "key", "kill", "ogre", "pick", "dis", "dump", "carry", "dep", "call",
];

// The next thing due in a live round: { time, rank, guardian, kind } or null.
// At the same moment timers come first, then the key callout, then bots by number.
function nextDue(state) {
  let best = null;
  // Keeps the earliest due item; ties go to the lower rank, then the lower guardian number.
  const consider = (time, rank, guardian, kind) => {
    if (time === null) {
      return;
    }
    const isEarlier = best === null || time < best.time || (time === best.time && (rank < best.rank || (rank === best.rank && guardian < best.guardian)));
    if (isEarlier) {
      best = { time, rank, guardian, kind };
    }
  };
  consider(state.endsAt, 0, 0, "round");
  if (state.ghost !== null) {
    consider(state.ghost.endsAt, 0, 1, "event");
  }
  consider(state.keyAt, 1, 0, "key");
  for (let guardian = 0; guardian < 6; guardian += 1) {
    if (!isHuman(state, guardian)) {
      consider(state.botAt[guardian], 2, guardian, "bot");
    }
  }
  return best;
}

// Does the next thing that is due: a timer, the key callout or a bot's step.
function handleDue(state, due) {
  if (due.kind === "round") {
    wipeRound(state, "timer");
  } else if (due.kind === "event") {
    wipeRound(state, "reviveTimer");
  } else if (due.kind === "key") {
    callKey(state, due.time);
  } else {
    runBotStep(state, due.guardian, due.time);
  }
}

// Brings a state forward to `time`, doing everything that falls due on the way.
// Changes the state it is given.
function runUntil(state, time) {
  while (isLive(state)) {
    const due = nextDue(state);
    if (due === null || due.time > time) {
      break;
    }
    handleDue(state, due);
  }
  if (time > state.t) {
    state.t = time;
  }
}

let lastAdvance = { state: null, time: -1, result: null };

// The state as it is at `time` (never earlier than the state's own time): every bot step
// and timer due by then has happened, in time order. Returns a new state; the one given
// is not changed. The last answer is remembered, because validAction and apply both ask.
export function advanceTo(state, time) {
  const target = Math.max(time, state.t);
  if (lastAdvance.state === state && lastAdvance.time === target) {
    return lastAdvance.result;
  }
  const copy = cloneState(state);
  runUntil(copy, target);
  lastAdvance = { state, time: target, result: copy };
  return copy;
}

let lastTry = { state: null, text: "", result: null };

// The state after a move, or null when the move is not legal. The last answer is
// remembered, because validAction and apply both ask.
function tryAction(state, action) {
  const text = JSON.stringify(action);
  if (lastTry.state === state && lastTry.text === text) {
    return lastTry.result;
  }
  const advanced = advanceTo(state, action.t);
  const copy = cloneState(advanced);
  let result = null;
  if (performAction(copy, action, action.t)) {
    copy.t = Math.max(copy.t, action.t);
    if (action.k !== "w") {
      copy.lastMoveAt[action.g] = action.t;
    }
    result = copy;
  }
  lastTry = { state, text, result };
  return result;
}

// Whether a move is legal now: stamped, from a person, not too soon after their last move,
// and allowed by the rules at that moment.
export function validAction(state, action) {
  if (action === null || typeof action !== "object" || Array.isArray(action)) {
    return false;
  }
  if (!ACTION_KINDS.includes(action.k)) {
    return false;
  }
  if (!Number.isInteger(action.t) || action.t < state.t || action.t > MAX_ACTION_TIME_MILLISECONDS) {
    return false;
  }
  if (!Number.isInteger(action.g) || !state.humans.includes(action.g)) {
    return false;
  }
  // The host's own quick move must never keep somebody who left in their place.
  if (action.k !== "w" && action.k !== "bot") {
    const lastTime = state.lastMoveAt[action.g];
    if (lastTime !== null && action.t - lastTime < MIN_ACTION_GAP_MILLISECONDS) {
      return false;
    }
  }
  return tryAction(state, action) !== null;
}

// The state after a legal move. (A move that is not legal just brings time forward.)
export function apply(state, action) {
  const result = tryAction(state, action);
  if (result === null) {
    return advanceTo(state, action.t);
  }
  return result;
}

// The move the play page should make on its own at `time` (it checks about every 200 ms),
// or null. It is a "w" move, written when time passing has changed the round: a timer ran out,
// a bot finished the job, a phase ended. It never makes a move for a person.
export function autoAction(state, time) {
  if (time < state.t || !isLive(state)) {
    return null;
  }
  const advanced = advanceTo(state, time);
  const hasChanged = advanced.phase !== state.phase || advanced.round !== state.round;
  if (!hasChanged) {
    return null;
  }
  return { k: "w", t: time, g: state.humans[0] };
}

// Crypt Security over time: bringing a state up to a moment (timers, servitors,
// bots), deciding whether a move is legal, and applying it. The engine calls
// validAction and apply for every move in the log, in the browser and on the
// server, so everything here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:
//        "go"      start the run
//        "w"       time moved the game on (written by autoAction)
//        "bot"     (co-op host) a person left, h, and a bot plays them
//        "move"    alone: go to place p (0 basement, 1 dark room, 2 light room)
//        "vandal"  shoot the Hacker Vandal        "serv"  shoot the Sentinel Servitor
//        "look"    look through floor window n (0 to 3) of your room
//        "put"     leave your augment in the terminal
//        "get"     take augment a ("o" Operator, "s" Scanner) from the terminal
//        "enter"   shoot the red door panel and go down
//        "shoot"   shoot keypad n (0 to 9)        "fire"  shoot fuse n (0 to 5)
//        "free"    let the runner out of the basement
//        "call"    (co-op) call keypad n          "lamp"  (co-op) call fuse n
//   t  the game time of the move in whole milliseconds (read just before it is acted)
//   g  the guardian (0 to 2) who made it; always a person, never a bot

import { noteJobs, runBotStep } from "./crypt-security-bots.js";
import {
  cloneState, endPhase, finishLook, isIndex, isLive, isPlayedByBot, isSolo, markAway, MAX_ACTION_TIME_MILLISECONDS, MIN_ACTION_GAP_MILLISECONDS,
  performAction, PLACE_COUNT, startCycle, wipe,
} from "./crypt-security-ops.js";

// The keys each kind needs besides k, t and g. Anything else in a move is refused.
const EXTRA_KEYS = {
  go: [], w: [], bot: ["h"], move: ["p"], vandal: [], serv: [], look: ["n"], put: [], get: ["a"], enter: [],
  shoot: ["n"], fire: ["n"], free: [], call: ["n"], lamp: ["n"],
};

// The next thing due: { time, rank, number, kind } or null. At the same moment the
// deadlines come first, then servitors, then sights, then bots by number, then people
// who have left something undone for too long.
function nextDue(state) {
  if (state.phase === "break") {
    return { time: state.breakEndsAt, rank: 0, number: 0, kind: "cycle" };
  }
  if (!isLive(state)) {
    return null;
  }
  const cycle = state.cycle;
  const items = [{ time: cycle.phaseEndsAt, rank: 0, number: 0, kind: "phase" }];
  if (cycle.basementEndsAt !== null) {
    items.push({ time: cycle.basementEndsAt, rank: 0, number: 1, kind: "burn" });
  }
  cycle.servitors.forEach((servitor, index) => {
    if (servitor.arrivesAt !== null) {
      items.push({ time: servitor.arrivesAt, rank: 1, number: index, kind: "servitor" });
    }
  });
  cycle.looks.forEach((look, place) => {
    if (look !== null && !look.isSeen) {
      items.push({ time: look.readyAt, rank: 2, number: place, kind: "sight" });
    }
  });
  for (let guardian = 0; guardian < PLACE_COUNT; guardian += 1) {
    if (isPlayedByBot(state, guardian) && state.botAt[guardian] !== null) {
      items.push({ time: state.botAt[guardian], rank: 3, number: guardian, kind: "bot" });
    }
    if (cycle.awayAt[guardian] !== null) {
      items.push({ time: cycle.awayAt[guardian], rank: 4, number: guardian, kind: "away" });
    }
  }
  items.sort((first, second) => {
    if (first.time !== second.time) {
      return first.time - second.time;
    }
    if (first.rank !== second.rank) {
      return first.rank - second.rank;
    }
    return first.number - second.number;
  });
  return items[0];
}

// Does the next thing that is due.
function handleDue(state, due) {
  if (due.kind === "cycle") {
    startCycle(state, due.time);
  } else if (due.kind === "phase") {
    endPhase(state, due.time);
  } else if (due.kind === "burn") {
    wipe(state, "burnt");
  } else if (due.kind === "servitor") {
    state.cycle.servitors[due.number].arrivesAt = null;
    state.cycle.servitors[due.number].isUp = true;
  } else if (due.kind === "sight") {
    finishLook(state, due.number);
  } else if (due.kind === "away") {
    markAway(state, due.number, due.time);
  } else {
    runBotStep(state, due.number, due.time);
  }
  noteJobs(state, due.time);
}

let lastAdvance = { state: null, time: -1, result: null };

// The state as it is at `time` (never earlier than its own time), with everything
// due by then done in order. Returns a new state; the one given is not changed. The
// last answer is remembered, because validAction, apply and the view all ask.
export function advanceTo(state, time) {
  const target = Math.max(time, state.t);
  if (lastAdvance.state === state && lastAdvance.time === target) {
    return lastAdvance.result;
  }
  const copy = cloneState(state);
  let due = nextDue(copy);
  while (due !== null && due.time <= target) {
    handleDue(copy, due);
    due = nextDue(copy);
  }
  copy.t = target;
  lastAdvance = { state, time: target, result: copy };
  return copy;
}

// Whether time passing changed what is going on.
function hasTurned(before, after) {
  return before.phase !== after.phase || before.round !== after.round;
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
  if (action.k === "w") {
    if (hasTurned(state, copy)) {
      result = copy;
    }
  } else if (performAction(copy, action, action.t)) {
    copy.lastMoveAt[action.g] = action.t;
    noteJobs(copy, action.t);
    result = copy;
  }
  lastTry = { state, text, result };
  return result;
}

// Whether the action has exactly the keys its kind needs.
function hasExactKeys(action) {
  const wanted = ["k", "t", "g", ...EXTRA_KEYS[action.k]];
  return Object.keys(action).length === wanted.length && wanted.every((key) => {
    return Object.prototype.hasOwnProperty.call(action, key);
  });
}

// Whether a move is legal now: well formed, stamped, from a person, and possible by the
// rules at that moment. Alone it can't come too soon after the last one either. (A team
// isn't ranked, and two quick moves of a guest can reach a busy host at the same moment.)
export function validAction(state, action) {
  if (action === null || typeof action !== "object" || Array.isArray(action)) {
    return false;
  }
  if (typeof action.k !== "string" || !Object.prototype.hasOwnProperty.call(EXTRA_KEYS, action.k) || !hasExactKeys(action)) {
    return false;
  }
  if (!Number.isInteger(action.t) || action.t < state.t || action.t > MAX_ACTION_TIME_MILLISECONDS) {
    return false;
  }
  if (!isIndex(action.g, PLACE_COUNT) || !state.humans.includes(action.g)) {
    return false;
  }
  if (isSolo(state) && action.k !== "w") {
    const lastTime = state.lastMoveAt[action.g];
    if (lastTime !== null && action.t - lastTime < MIN_ACTION_GAP_MILLISECONDS) {
      return false;
    }
  }
  return tryAction(state, action) !== null;
}

// The state after a legal move. (One that is not legal just brings time forward.)
export function apply(state, action) {
  const result = tryAction(state, action);
  if (result === null) {
    return advanceTo(state, action.t);
  }
  return result;
}

// The move the play page should make on its own at `time` (it asks about every
// 200 ms), or null: a "w" when a timer or a bot changed the phase or the cycle.
export function autoAction(state, time) {
  if (time < state.t || state.phase === "intro" || state.phase === "done") {
    return null;
  }
  if (!hasTurned(state, advanceTo(state, time))) {
    return null;
  }
  return { k: "w", t: time, g: state.humans[0] };
}

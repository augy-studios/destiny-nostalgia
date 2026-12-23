// Macrocosm's rules over time: bringing a state up to a moment (bots step, timers
// run out), deciding whether a move is legal, and applying it. The engine calls
// validAction and apply for every move in the log, in the browser and on the
// server, so everything here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:
//        "go"          start a round
//        "w"           time moved on (written by autoAction)
//        "bot"         a person, h, left and a bot has their seat (a party's host)
//        "centurion"   shoot a Centurion
//        "lieutenant"  shoot the Lieutenant on triangle n
//        "take"        take the planet over place p
//        "send"        send the planet you hold to place p
//        "drop"        let go of the planet you hold
//        "shard"       shoot the shard that ends Planetary Shift early
//        "call"        (party) call out place p, with v "L" or "D" for a centre planet
//   t  the game time of the move in whole milliseconds
//   g  the seat that made it (0 to 3); always 0 for "w"
// Places and triangles are numbered in macrocosm-ops.js.

import { runBotStep } from "./macrocosm-bots.js";
import {
  cloneState, endPhase, endShift, isLive, letGo, MAX_ACTION_TIME_MILLISECONDS, performAction, startNextWave,
} from "./macrocosm-ops.js";

// The keys each kind of move has besides k, t and g.
const ACTION_KEYS = {
  go: [], w: [], bot: ["h"], centurion: [], lieutenant: ["n"], take: ["p"], send: ["p"], drop: [], shard: [], call: ["p"],
};

// The next thing due in a live round, { time, kind, seat }, or null. At the same
// moment the order is: the shift, the phase's time, the wave, somebody letting go of a
// planet they held for too long, then the bots, both by seat.
function nextDue(state) {
  const items = [];
  if (state.shift !== null) {
    items.push({ time: state.shift.endsAt, kind: "shift", seat: 0 });
  }
  if (state.endsAt !== null) {
    items.push({ time: state.endsAt, kind: "phase", seat: 0 });
  }
  if (state.wave.nextAt !== null) {
    items.push({ time: state.wave.nextAt, kind: "wave", seat: 0 });
  }
  state.hands.forEach((hand, seat) => {
    if (hand !== null && hand.until !== null) {
      items.push({ time: hand.until, kind: "hold", seat });
    }
  });
  state.botAt.forEach((time, seat) => {
    if (time !== null) {
      items.push({ time, kind: "bot", seat });
    }
  });
  let best = null;
  for (const item of items) {
    if (best === null || item.time < best.time) {
      best = item;
    }
  }
  return best;
}

// Does one thing that has come due.
function doDue(state, due) {
  if (due.kind === "shift") {
    endShift(state, due.time);
  } else if (due.kind === "phase") {
    endPhase(state, due.time);
  } else if (due.kind === "wave") {
    startNextWave(state);
  } else if (due.kind === "hold") {
    letGo(state, due.seat);
  } else {
    runBotStep(state, due.seat, due.time);
  }
}

let lastAdvance = { state: null, time: -1, result: null };

// The state as it is at `time`, with everything due by then done in order.
// Returns a new state. The last answer is remembered, because validAction,
// apply and the views all ask.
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
    doDue(copy, due);
  }
  copy.t = target;
  lastAdvance = { state, time: target, result: copy };
  return copy;
}

// The state after a move, or null when the move is not legal at its time.
function tryAction(state, action) {
  const copy = cloneState(advanceTo(state, action.t));
  if (!performAction(copy, action, action.t)) {
    return null;
  }
  return copy;
}

// Whether the action has exactly the keys its kind needs.
function hasRightKeys(action) {
  const wanted = ["k", "t", "g", ...ACTION_KEYS[action.k]];
  if (action.k === "call" && action.v !== undefined) {
    wanted.push("v");
  }
  const actual = Object.keys(action);
  return actual.length === wanted.length && wanted.every((key) => {
    return Object.hasOwn(action, key);
  });
}

// Whether a move is legal now.
export function validAction(state, action) {
  if (action === null || typeof action !== "object" || Array.isArray(action)) {
    return false;
  }
  if (typeof action.k !== "string" || !Object.hasOwn(ACTION_KEYS, action.k) || !hasRightKeys(action)) {
    return false;
  }
  if (!Number.isInteger(action.t) || action.t < state.t || action.t > MAX_ACTION_TIME_MILLISECONDS) {
    return false;
  }
  // Time, the next round and a leaver are the host's to write, whoever is still there.
  const isHostMove = action.g === 0 && ["w", "go", "bot"].includes(action.k);
  if (!isHostMove && !state.humans.includes(action.g)) {
    return false;
  }
  return state.phase !== "done" && tryAction(state, action) !== null;
}

// The state after a legal move. Never changes the state it is given.
export function apply(state, action) {
  const result = tryAction(state, action);
  if (result === null) {
    return advanceTo(state, action.t);
  }
  return result;
}

// The move the play page should make by itself at `time` (it asks about every
// 200 ms), or null: "w" when time alone has ended a part of the round, and "go"
// when the break is over. It never starts the first round.
export function autoAction(state, time) {
  if (time < state.t) {
    return null;
  }
  if (state.phase === "break" && time >= state.breakEndsAt) {
    return { k: "go", t: time, g: 0 };
  }
  if (!isLive(state)) {
    return null;
  }
  const advanced = advanceTo(state, time);
  if (advanced.phase !== state.phase || advanced.round !== state.round) {
    return { k: "w", t: time, g: 0 };
  }
  return null;
}

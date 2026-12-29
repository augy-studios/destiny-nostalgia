// Reestablish Power's rules over time: bringing a state up to a moment (bots step, people
// walk, Supplicants fly, Arctrician runs out), deciding whether a move is legal, and
// applying it. The engine calls validAction and apply for every move in the log, in the
// browser and on the server, so everything here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:
//        "go"     start the game at pace v (always 3 now; runs from before rules version 3 have none, and
//                 go at the old pace: see PACES in reestablish-power-ops.js)
//        "w"      time moved on (written by autoAction)
//        "bot"    a person, h, left and a bot has their seat (a party's host)
//        "walk"   walk to place a (0 to 16), as far as it is. On a walk it changes where you're
//                 going, once you've got to the next place
//        "shoot"  shoot n: 0 the Minotaur here, 1 a Supplicant here
//        "pool"   step into the pool of light here
//        "node"   shoot node n (0 to 19), which you can see from here
//   t  the game time of the move in whole milliseconds
//   g  the seat that made it (0 to 3); always 0 for "w"
// Places and node numbers are explained in reestablish-power-map.js.

import { runBotStep, settleOnCircuit } from "./reestablish-power-bots.js";
import {
  arrive, blowUp, bringMinotaur, cloneState, dryPool, isLive, MAX_ACTION_TIME_MILLISECONDS, moveSwarm, PACE, performAction, runOut,
  shutNode,
} from "./reestablish-power-ops.js";

// The keys each kind of move has besides k, t and g.
const ACTION_KEYS = { go: ["v"], w: [], bot: ["h"], walk: ["a"], shoot: ["n"], pool: [], node: ["n"] };

// Everything that is still to come in a live game, as { time, kind, index }. At the same
// moment the first in the list goes first.
function dueItems(state) {
  const items = [];
  state.walks.forEach((walk, index) => {
    if (walk !== null) {
      items.push({ time: walk.at, kind: "arrive", index });
    }
  });
  state.chargedUntil.forEach((time, index) => {
    if (time !== null) {
      items.push({ time, kind: "expired", index });
    }
  });
  state.open.forEach((entry, index) => {
    items.push({ time: entry.until, kind: "shut", index });
  });
  state.pools.forEach((pool, index) => {
    items.push({ time: pool.until, kind: "dry", index });
  });
  state.minotaurs.forEach((minotaur, index) => {
    if (minotaur.hits === 0) {
      items.push({ time: minotaur.at, kind: "minotaur", index });
    }
  });
  state.swarms.forEach((swarm, index) => {
    if (swarm.blowAt !== null) {
      items.push({ time: swarm.blowAt, kind: "blast", index });
    } else {
      items.push({ time: swarm.moveAt, kind: "swarm", index });
    }
  });
  state.botAt.forEach((time, index) => {
    if (time !== null) {
      items.push({ time, kind: "bot", index });
    }
  });
  return items;
}

// The next thing due in a live game, or null: nothing has to happen while somebody alone stands still.
function nextDue(state) {
  return dueItems(state).reduce((best, item) => {
    if (best === null || item.time < best.time) {
      return item;
    }
    return best;
  }, null);
}

// What to do with each kind of due thing: a function of (state, index, time).
const DUE_WORK = {
  arrive,
  expired: runOut,
  shut: shutNode,
  dry: dryPool,
  minotaur: bringMinotaur,
  blast: blowUp,
  swarm: moveSwarm,
  bot: runBotStep,
};

let lastAdvance = { state: null, time: -1, result: null };

// The state as it is at `time`, with everything due by then done in order. Returns a
// new state. The last answer is remembered, because validAction, apply and the views
// all ask.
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
    DUE_WORK[due.kind](copy, due.index, due.time);
  }
  copy.t = target;
  lastAdvance = { state, time: target, result: copy };
  return copy;
}

// The state after a move, or null when the move is not legal at its time.
function tryAction(state, action) {
  const copy = cloneState(advanceTo(state, action.t));
  if (!["go", "w", "bot"].includes(action.k)) {
    settleOnCircuit(copy, action.g, action.t);
  }
  if (!performAction(copy, action, action.t)) {
    return null;
  }
  return copy;
}

// Whether the action has exactly the keys its kind needs.
function hasRightKeys(action) {
  const wanted = ["k", "t", "g", ...ACTION_KEYS[action.k]];
  return Object.keys(action).length === wanted.length && wanted.every((key) => {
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
  if (action.k === "go" && action.v !== PACE) {
    return false;
  }
  if (!Number.isInteger(action.t) || action.t < state.t || action.t > MAX_ACTION_TIME_MILLISECONDS) {
    return false;
  }
  // Time and a leaver are the host's to write, whoever is still there.
  if (action.g !== 0 && (action.k === "w" || action.k === "bot")) {
    return false;
  }
  const isHostMove = action.g === 0 && ["w", "go", "bot"].includes(action.k);
  if (!isHostMove && !state.humans.includes(action.g)) {
    return false;
  }
  return state.phase !== "done" && tryAction(state, action) !== null;
}

// Whether a move that isn't legal now was legal before: the start of a run without a pace. Only for
// playing back old runs; the server never takes it for a new one.
export function legacyValidAction(state, action) {
  if (action === null || typeof action !== "object" || action.k !== "go" || Object.hasOwn(action, "v")) {
    return false;
  }
  return validAction(state, { ...action, v: PACE });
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
// 200 ms), or null: "w" when a bot has finished a circuit. It never starts the game.
export function autoAction(state, time) {
  if (time < state.t || !isLive(state)) {
    return null;
  }
  if (advanceTo(state, time).round !== state.round) {
    return { k: "w", t: time, g: 0 };
  }
  return null;
}

// Solve the Riddle's rules over time: bringing a state up to a moment (bots step, people and the
// Tormentor walk, timers run out), deciding whether a move is legal, and applying it.
// The engine calls validAction and apply for every move in the log, in the browser and on
// the server, so everything here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:
//        "go"     start the game
//        "w"      time moved on (written by autoAction)
//        "bot"    a person, h, left and a bot has their seat (a party's host)
//        "walk"   walk to area a (0 to 7), as far as it is, through the areas between
//        "shoot"  shoot n: 0 the Truthspeaker, 1 the Lens Bearer, 2 the Tormentor
//        "take"   pick up the lens that lies here
//        "light"  shoot the node above main lens n (0 to 2): its light goes on or off
//        "turn"   turn lens or holder n to its next side
//        "place"  put the lens you carry into socket n
//   t  the game time of the move in whole milliseconds
//   g  the seat that made it (0 to 2); always 0 for "w"
// Areas and lens numbers are explained in solve-the-riddle-map.js.

import { runBotStep } from "./solve-the-riddle-bots.js";
import {
  arrive, cloneState, endTime, isLive, MAX_ACTION_TIME_MILLISECONDS, moveTormentor, performAction, returnBearer, strike,
} from "./solve-the-riddle-ops.js";

// The keys each kind of move has besides k, t and g.
const ACTION_KEYS = { go: [], w: [], bot: ["h"], walk: ["a"], shoot: ["n"], take: [], light: ["n"], turn: ["n"], place: ["n"] };

// Everything that is still to come in a live game, as { time, kind, index }. At the same
// moment the first in the list goes first.
function dueItems(state) {
  const items = [{ time: state.endsAt, kind: "end", index: 0 }];
  state.walks.forEach((walk, index) => {
    if (walk !== null) {
      items.push({ time: walk.at, kind: "arrive", index });
    }
  });
  if (state.tormentor !== null && state.tormentor.strikeAt !== null) {
    items.push({ time: state.tormentor.strikeAt, kind: "strike", index: 0 });
  }
  if (state.tormentor !== null && state.tormentor.moveAt !== null) {
    items.push({ time: state.tormentor.moveAt, kind: "stalk", index: 0 });
  }
  state.bearers.forEach((bearer, index) => {
    if (bearer.backAt !== null) {
      items.push({ time: bearer.backAt, kind: "bearer", index });
    }
  });
  state.botAt.forEach((time, index) => {
    if (time !== null) {
      items.push({ time, kind: "bot", index });
    }
  });
  return items;
}

// The next thing due in a live game.
function nextDue(state) {
  return dueItems(state).reduce((best, item) => {
    if (item.time < best.time) {
      return item;
    }
    return best;
  });
}

// Does one thing that has come due.
function doDue(state, due) {
  if (due.kind === "end") {
    endTime(state, due.time);
  } else if (due.kind === "arrive") {
    arrive(state, due.index);
  } else if (due.kind === "strike") {
    strike(state, due.time);
  } else if (due.kind === "stalk") {
    moveTormentor(state, due.time);
  } else if (due.kind === "bearer") {
    returnBearer(state, due.index);
  } else {
    runBotStep(state, due.index, due.time);
  }
}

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
    if (due.time > target) {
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
  if (!Number.isInteger(action.t) || action.t < state.t || action.t > MAX_ACTION_TIME_MILLISECONDS) {
    return false;
  }
  // Starting, time and a leaver are the host's to write, whoever is still there.
  if (action.g !== 0 && (action.k === "w" || action.k === "bot")) {
    return false;
  }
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
// 200 ms), or null: "w" when time or a bot has ended a beam. It never starts the game.
export function autoAction(state, time) {
  if (time < state.t || !isLive(state)) {
    return null;
  }
  const advanced = advanceTo(state, time);
  if (advanced.round !== state.round) {
    return { k: "w", t: time, g: 0 };
  }
  return null;
}

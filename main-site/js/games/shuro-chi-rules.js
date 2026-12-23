// Shuro Chi's rules over time: bringing a state up to a moment (bots step, timers run
// out), deciding whether a move is legal, and applying it. The engine calls validAction
// and apply for every move in the log, in the browser and on the server, so everything
// here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:
//        "go"       start a floor
//        "w"        time moved on (written by autoAction)
//        "bot"      a person, h, left and a bot has their seat (a party's host)
//        "shoot"    shoot the Taken with number n
//        "prism"    take the crystal and stand on crystal plate p
//        "beam"     shoot from crystal plate p at the Guardian on plate q
//        "fire"     shoot Shuro Chi
//        "super"    use the Taken Essence to interrupt her attack
//        "step"     send Guardian h to plate p of the puzzle room
//        "off"      Guardian h steps off their plate
//        "phalanx"  shoot the Phalanx in the puzzle room
//   t  the game time of the move in whole milliseconds
//   g  the seat that made it (0 to 3); always 0 for "w"
// Plates, crystal plates and Taken are numbered in shuro-chi-ops.js.

import { runBotStep } from "./shuro-chi-bots.js";
import {
  awayAt, burnPlate, burnPrism, callPhalanx, cloneState, endAttack, endSong, isLive, levelOf, markAway, MAX_ACTION_TIME_MILLISECONDS,
  noteMove, performAction, slamPhalanx, songEndsAt,
} from "./shuro-chi-ops.js";

// The keys each kind of move has besides k, t and g.
const ACTION_KEYS = {
  go: [], w: [], bot: ["h"], shoot: ["n"], prism: ["p"], beam: ["p", "q"], fire: [], super: [], step: ["h", "p"], off: ["h"], phalanx: [],
};

// Everything that is still to come on a live floor, as { time, kind, index }. At the same
// moment the first in the list goes first.
function dueItems(state) {
  const items = [{ time: songEndsAt(state), kind: "song", index: 0 }];
  if (state.damage !== null) {
    items.push({ time: state.damage.endsAt, kind: "attack", index: 0 });
  }
  state.prisms.forEach((holder, index) => {
    if (holder !== null) {
      items.push({ time: holder.since + levelOf(state).prismBurnMilliseconds, kind: "prism", index });
    }
  });
  state.stands.forEach((stand, index) => {
    if (stand !== null) {
      items.push({ time: stand.since + levelOf(state).plateBurnMilliseconds, kind: "plate", index });
    }
  });
  if (state.phalanx !== null) {
    items.push({ time: state.phalanx.slamsAt, kind: "slam", index: 0 });
  }
  if (state.phalanxAt !== null) {
    items.push({ time: state.phalanxAt, kind: "phalanx", index: 0 });
  }
  state.botAt.forEach((time, index) => {
    if (time !== null) {
      items.push({ time, kind: "bot", index });
    }
    const goneAt = awayAt(state, index);
    if (goneAt !== null) {
      items.push({ time: goneAt, kind: "away", index });
    }
  });
  return items;
}

// The next thing due on a live floor.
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
  if (due.kind === "song") {
    endSong(state, due.time);
  } else if (due.kind === "attack") {
    endAttack(state, due.time);
  } else if (due.kind === "prism") {
    burnPrism(state, due.index, due.time);
  } else if (due.kind === "plate") {
    burnPlate(state, due.index, due.time);
  } else if (due.kind === "slam") {
    slamPhalanx(state, due.time);
  } else if (due.kind === "phalanx") {
    callPhalanx(state, due.time);
  } else if (due.kind === "away") {
    markAway(state, due.index, due.time);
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
  // Time, a leaver and the next floor come by themselves, so they don't show that somebody's there.
  if (!["w", "go", "bot"].includes(action.k)) {
    noteMove(copy, action.g, action.t);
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
  // Time and a leaver are the host's to write, whoever is still there, and so is the next floor.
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
// 200 ms), or null: "w" when time alone has ended a part of the floor, and "go"
// when the break is over. It never starts the first floor.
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
  const isSamePart = advanced.phase === state.phase && advanced.round === state.round && advanced.fight === state.fight;
  if (!isSamePart || advanced.pictures !== state.pictures) {
    return { k: "w", t: time, g: 0 };
  }
  return null;
}

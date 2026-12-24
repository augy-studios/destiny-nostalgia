// Iatros's rules over time: bringing a state up to a moment (sand runs out, swarms strike,
// Minotaurs come up, bots step), deciding whether a move is legal, and applying it. The
// engine calls validAction and apply for every move in the log, in the browser and on the
// server, so everything here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:
//        "go"        start the game; o is the player's device lag in milliseconds
//        "w"         time moved on (written by autoAction)
//        "bot"       a person, h, left and a bot has their seat (a party's host)
//        "walk"      run to area a (0 upper, 1 middle, 2 lower)
//        "minotaur"  shoot Minotaur n of the list
//        "take"      pick up the Chronons that lie here
//        "ring"      jump through the ring with what you carry
//        "crystal"   shoot the crystal under the full hourglass: the count begins
//        "plate"     take Absolute Temporality from the lit plate
//        "cube"      ON THE BEAT: shoot this climb's cube on your pillar
//        "jump"      ON THE BEAT: jump for the next platform, to side l (0 left, 1 on, 2 right)
//        "imps"      shoot into the swarm at the top platform
//        "grab"      begin to hold the white cube; it is done by itself after 1.5 s
//        "drop"      let go of it too soon
//        "dodge"     step back from the slam Iatros is about to make
//        "fire"      shoot at Iatros
//        "back"      somebody a bot has stood in for is there again (a party)
//   t  the game time of the move in whole milliseconds
//   g  the seat that made it (0 to 5); always 0 for "w"
//   b  only in a party, only for "cube" and "jump": when the player pressed, in milliseconds
//      since the first beat (view.beatAt), by their own clock and with their own lag taken off.
//      Alone there is no such key: a press is judged by its t, and nothing else in the log
//      says how good it was.

import { cleanLag } from "./iatros-beat.js";
import { runBotStep } from "./iatros-bots.js";
import {
  awayAt, cloneState, closeVolley, finishGrab, finishRound, impsStrike, isLive, markAway, MAX_ACTION_TIME_MILLISECONDS, moveBoss, performAction,
  returnMinotaur, slam, startNeomutation, volleyEnd, welcomeBack,
} from "./iatros-ops.js";

// The keys each kind of move has besides k, t and g.
const ACTION_KEYS = {
  go: ["o"], w: [], bot: ["h"], walk: ["a"], minotaur: ["n"], take: [], ring: [], crystal: [], plate: [], cube: [], jump: ["l"], imps: [], grab: [],
  drop: [], dodge: [], fire: [], back: [],
};
const ON_BEAT = ["cube", "jump"];

// What happens when its time comes, by kind. `index` says which one, where there are several.
const DUE = {
  gatherEnd: (state, index, time) => { finishRound(state, "gather", time); },
  limit: (state, index, time) => { finishRound(state, "late", time); },
  wipe: (state, index, time) => { finishRound(state, "sand", time); },
  close: (state, index, time) => { finishRound(state, null, time); },
  empty: (state, index, time) => { startNeomutation(state, time); },
  volley: (state, index, time) => { closeVolley(state, time); },
  grab: (state, index, time) => { finishGrab(state, time); },
  strike: (state, index, time) => { impsStrike(state, time); },
  slam: (state, index, time) => { slam(state, time); },
  walkOn: (state, index, time) => { moveBoss(state, time); },
  minotaur: (state, index) => { returnMinotaur(state, index); },
  away: (state, index, time) => { markAway(state, index, time); },
  bot: (state, index, time) => { runBotStep(state, index, time); },
};

// Everything that is still to come in a live game, as { time, kind, index }. At the same
// moment the first in the list goes first, so a cube held in the very last moment counts.
function dueItems(state) {
  const items = [];
  const add = (time, kind, index = 0) => {
    if (time !== null) {
      items.push({ time, kind, index });
    }
  };
  add(state.grabUntil, "grab");
  if (state.boss !== null) {
    add(state.boss.endsAt, "close");
    add(state.boss.slamAt, "slam");
    add(state.boss.moveAt, "walkOn");
  }
  add(state.gatherEndsAt, "gatherEnd");
  add(state.limitAt, "limit");
  add(state.wipeAt, "wipe");
  if (state.wipeAt === null) {
    add(state.sandEndsAt, "empty");
  }
  add(volleyEnd(state), "volley");
  if (state.imps !== null) {
    add(state.imps.strikeAt, "strike");
  }
  state.minotaurs.forEach((minotaur, index) => {
    add(minotaur.backAt, "minotaur", index);
  });
  state.botAt.forEach((time, index) => {
    add(time, "bot", index);
  });
  state.humans.forEach((seat) => {
    add(awayAt(state, seat), "away", seat);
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
    DUE[due.kind](copy, due.index, due.time);
  }
  copy.t = target;
  lastAdvance = { state, time: target, result: copy };
  return copy;
}

// The moves that are not a player's own doing.
const HOST_KINDS = ["w", "go", "bot"];

// The state after a move, or null when the move is not legal at its time.
function tryAction(state, action) {
  const copy = cloneState(advanceTo(state, action.t));
  if (!performAction(copy, action, action.t)) {
    return null;
  }
  if (!HOST_KINDS.includes(action.k) && copy.isAway[action.g]) {
    welcomeBack(copy, action.g);
  }
  return copy;
}

// Whether the action has exactly the keys its kind needs. Alone nobody may say when they
// pressed; in a party the two moves on the beat have to.
function hasRightKeys(state, action) {
  const wanted = ["k", "t", "g", ...ACTION_KEYS[action.k]];
  if (state.fixed.isParty && ON_BEAT.includes(action.k)) {
    wanted.push("b");
  }
  return Object.keys(action).length === wanted.length && wanted.every((key) => {
    return Object.hasOwn(action, key);
  });
}

// Whether a move is legal now.
export function validAction(state, action) {
  if (action === null || typeof action !== "object" || Array.isArray(action)) {
    return false;
  }
  if (typeof action.k !== "string" || !Object.hasOwn(ACTION_KEYS, action.k) || !hasRightKeys(state, action)) {
    return false;
  }
  if (!Number.isInteger(action.t) || action.t < state.t || action.t > MAX_ACTION_TIME_MILLISECONDS) {
    return false;
  }
  if (action.k === "go" && action.o !== cleanLag(action.o)) {
    return false;
  }
  // Time and a leaver are the host's to write, whoever is still there.
  if (action.g !== 0 && (action.k === "w" || action.k === "bot")) {
    return false;
  }
  const isHostMove = action.g === 0 && HOST_KINDS.includes(action.k);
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
// 200 ms), or null: "w" when time or a bot has ended a round. It never starts the game.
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

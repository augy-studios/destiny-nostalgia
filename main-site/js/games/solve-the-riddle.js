// Solve the Riddle: the first encounter of the Sundered Doctrine dungeon. The great wheel
// shows a truth with symbols missing. Find the side room whose wheel has the right one,
// set lenses in the sockets, turn them, and let the light from a main lens reach it. That light
// stays on and locked, and the wheels stay as they are, until the truth is whole. Six right beams
// finish it. What is from the dungeon and what is our own choice is listed
// at the top of solve-the-riddle-ops.js.
//
// The rules live in solve-the-riddle-map.js (the floor and its beams), -ops.js (what can
// happen), -rules.js (time and legal moves), -bots.js (bots for a party's empty seats) and
// -view.js (what a player sees). There are six rounds without a break, one per beam. A
// beam that takes too long is lost, and the next still comes.
//
// Every move carries its own game time `t` and the seat `g` that made it. The play
// page asks autoAction(state, time) about every 200 ms and acts what it returns.
// A run alone has one seat and no bots, and its context is {}. A party has three
// seats: coop.contextFor(names) gives its context, and bots take the empty ones.

import { AREA_NAMES, NODES, ROOMS, stepsBetween } from "./solve-the-riddle-map.js";
import {
  isLive, ROUND_COUNT, SEAT_COUNT, SETTLE_MILLISECONDS, setup, SHOT_MILLISECONDS, SYMBOL_NAMES,
} from "./solve-the-riddle-ops.js";
import { advanceTo, apply, autoAction, validAction } from "./solve-the-riddle-rules.js";
import { HINT_CODES, viewFor } from "./solve-the-riddle-view.js";

export { advanceTo, AREA_NAMES, autoAction, HINT_CODES, NODES, ROOMS, stepsBetween, SYMBOL_NAMES, viewFor };

export const SOLVE_THE_RIDDLE_ID = "solve-the-riddle";

// How much later than its own stamp a move may be logged. The play page stamps a move with the
// session's clock and logs it in the same call, so honest runs need next to nothing. Any more
// would let somebody win a beam after its time was up.
const STAMP_SKEW_MILLISECONDS = 250;

const TARGET_NAMES = ["the Truthspeaker", "a Lens Bearer", "the Tormentor"];
const MAIN_NAMES = ["front", "left", "right"];

// A short caption for a move, for the replay.
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  const plain = {
    go: "The game starts",
    w: "Time moved on",
    bot: "A bot took over a player",
    take: "Picked up a lens",
    turn: "Turned a lens",
    place: "Placed a lens",
  };
  if (Object.hasOwn(plain, action.k)) {
    return plain[action.k];
  }
  if (action.k === "walk" && Object.hasOwn(AREA_NAMES, action.a)) {
    if (AREA_NAMES[action.a].startsWith("behind")) {
      return `Went ${AREA_NAMES[action.a]}`;
    }
    return `Went to ${AREA_NAMES[action.a]}`;
  }
  if (action.k === "shoot" && Object.hasOwn(TARGET_NAMES, action.n)) {
    return `Shot ${TARGET_NAMES[action.n]}`;
  }
  if (action.k === "light" && Object.hasOwn(MAIN_NAMES, action.n)) {
    return `Switched the ${MAIN_NAMES[action.n]} light`;
  }
  return "A move";
}

// The server's extra check on a log. The strict replay already holds each stamp
// to the rules; this holds the stamps to the log's own times. Returns null or
// { code, message }:
//   stamp     a move's `t` is later than its log time, or more than a quarter of a
//             second earlier
//   too_fast  two moves by one seat logged closer together than half the shortest
//             gap the rules allow, so the stamps were spread out afterwards
//   coop      a party's log or a "bot" move: a ranked run is played alone
export function checkStampedLog(traceResult) {
  if (traceResult.frames[0].state.fixed.isParty) {
    return { code: "coop", message: "Ranked runs are played alone." };
  }
  let previousTime = null;
  for (const frame of traceResult.frames) {
    if (frame.kind !== "a") {
      continue;
    }
    const logTime = frame.entry[0];
    const action = frame.entry[2];
    const isStampWrong = !Number.isInteger(action.t) || action.t > logTime || logTime - action.t > STAMP_SKEW_MILLISECONDS;
    if (isStampWrong) {
      return { code: "stamp", message: "That game's clock doesn't add up." };
    }
    if (action.k === "bot") {
      return { code: "coop", message: "Ranked runs are played alone." };
    }
    if (action.k === "w" || action.k === "go") {
      continue;
    }
    if (previousTime !== null && logTime - previousTime < SHOT_MILLISECONDS / 2) {
      return { code: "too_fast", message: "Those moves came in faster than anyone could make them." };
    }
    previousTime = logTime;
  }
  return null;
}

// The points for one round, 0 to 1000, before the engine's speed and progress factors.
function turnOutcome(state, round) {
  const result = state.results[round];
  if (result === null || result === undefined) {
    return { base: 0 };
  }
  return { base: result.base };
}

const solveTheRiddle = {
  id: SOLVE_THE_RIDDLE_ID,
  code: "SR",
  title: "Solve the Riddle",
  blurb: "Read the truth, set your lenses and send the light to the right wheel.",
  art: "/images/games/solve-the-riddle.webp",
  rulesVersion: 2,
  // 45 seconds of play. The short wait before every beam, the first one too, is on the clock.
  turnTargetMilliseconds: 45000 + SETTLE_MILLISECONDS,
  minTurnMilliseconds: 0,
  turnName: "beam",
  setup,
  turnCount() {
    return ROUND_COUNT;
  },
  currentTurn(state) {
    return state.round;
  },
  validAction,
  apply,
  autoAction,
  turnOutcome,
  isOver(state) {
    return state.phase === "done";
  },
  isTurnOpen(state) {
    return isLive(state);
  },
  canUndo() {
    return false;
  },
  describeAction,
  coop: {
    maxPlayers: SEAT_COUNT,
    guardianCount: SEAT_COUNT,
    // The moves a player may send. Time ("w") and a leaver ("bot") are the host's to write.
    allowedKinds: ["go", "walk", "shoot", "take", "light", "turn", "place"],
    // The context for a party: how many people play and their names, in seat order.
    contextFor(names) {
      return { h: names.length, n: names };
    },
    // The context as it may leave this device in a shared link: without the names.
    sharedContext(context) {
      if (context === null || typeof context !== "object" || Array.isArray(context)) {
        return context;
      }
      const shared = { ...context };
      delete shared.n;
      return shared;
    },
    viewFor,
    // The move that hands the seat of somebody who left to a bot.
    leaveAction(seat) {
      return { k: "bot", h: seat };
    },
  },
};

export default solveTheRiddle;

// Hexahedron: the tumbling cube room of the Prophecy dungeon. Find the orb, stand in the
// light or the shadow to get the motes its wall needs, cleanse the plate, and let the
// middle lift you while the whole room turns. Light all six faces of the cube, then
// bring down two Centurion Echoes. What is from the dungeon and what is our own choice
// is listed at the top of hexahedron-ops.js.
//
// The rules live in hexahedron-ops.js (what can happen), hexahedron-rules.js (time and
// legal moves), hexahedron-bots.js (bots for a party's empty seats) and
// hexahedron-view.js (what a player sees). There are seven rounds without a break: the
// six sides and the Centurions. A side that takes too long is lost, and the next still comes.
//
// Every move carries its own game time `t` and the seat `g` that made it. The play
// page asks autoAction(state, time) about every 200 ms and acts what it returns.
// A run alone has one seat and no bots, and its context is {}. A party has three
// seats: coop.contextFor(names) gives its context, and bots take the empty ones.

import { isLive, orbPlace, ROUND_COUNT, SEAT_COUNT, setup, SHOT_MILLISECONDS, sidesOf, SPOT_COUNT, turnFrame, WALLS } from "./hexahedron-ops.js";
import { advanceTo, apply, autoAction, validAction } from "./hexahedron-rules.js";
import { HINT_CODES, viewFor } from "./hexahedron-view.js";

export { advanceTo, autoAction, HINT_CODES, orbPlace, sidesOf, SPOT_COUNT, turnFrame, viewFor, WALLS };

export const HEXAHEDRON_ID = "hexahedron";

// How much later than its own stamp the "go" may be logged.
const GO_STAMP_SKEW_MILLISECONDS = 250;

export const SPOT_NAMES = ["front left", "front right", "right", "back right", "back left", "left"];

// A short caption for a move, for the replay.
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  const plain = {
    go: "The game starts",
    w: "Time moved on",
    bot: "A bot took over a player",
    shoot: "Took a shot",
    middle: "Stepped on the middle plate",
  };
  if (Object.hasOwn(plain, action.k)) {
    return plain[action.k];
  }
  if (action.k === "walk" && Object.hasOwn(SPOT_NAMES, action.p)) {
    return `Walked to the ${SPOT_NAMES[action.p]}`;
  }
  if (action.k === "cleanse" && Object.hasOwn(WALLS, action.w)) {
    return `Cleansed the ${WALLS[action.w]} wall`;
  }
  return "A move";
}

// The server's extra check on a log. The strict replay already holds each stamp
// to the rules; this holds the stamps to the log's own times. Returns null or
// { code, message }:
//   stamp     a move's `t` is later than its log time, or more than a second
//             earlier, or a "go" was logged well after its stamp (which would
//             take time off the first side)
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
    const isStampWrong = !Number.isInteger(action.t) || action.t > logTime || action.t < logTime - 1000;
    if (isStampWrong || (action.k === "go" && logTime - action.t > GO_STAMP_SKEW_MILLISECONDS)) {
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

const hexahedron = {
  id: HEXAHEDRON_ID,
  code: "HX",
  title: "Hexahedron",
  blurb: "Gather the right motes, cleanse the wall and turn the whole room.",
  art: "/images/games/hexahedron.webp",
  rulesVersion: 1,
  turnTargetMilliseconds: 25000,
  minTurnMilliseconds: 0,
  turnName: "side",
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
    allowedKinds: ["go", "shoot", "walk", "cleanse", "middle"],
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

export default hexahedron;

// Shuro Chi: Last Wish's second encounter, against Shuro Chi, the Corrupted. Clear the
// Taken, close a triangle of crystal beams to break her shield, take off a health bar
// before her attack lands, then fill three broken wall pictures by standing on the right
// plates. All of it races her song. What is from the raid and what is our own choice is
// listed at the top of shuro-chi-ops.js.
//
// The rules live in shuro-chi-ops.js (what can happen), shuro-chi-rules.js (time and
// legal moves), shuro-chi-bots.js (bots for a party's empty seats) and shuro-chi-view.js
// (what a player sees). Three floors, each harder; the engine calls them rounds. A wipe
// ends only its floor: it keeps the points for what was done, and the next one still comes.
//
// Every move carries its own game time `t` and the seat `g` that made it. The play
// page asks autoAction(state, time) about every 200 ms and acts what it returns.
// A run alone has one seat, which moves all four Guardians, and its context is {}. A
// party has four seats, one Guardian each: coop.contextFor(names) gives its context,
// and bots take the empty ones.

import {
  GUARDIAN_COUNT, isLive, LEVELS, MOVE_GAP_MILLISECONDS, PLATE_COUNT, plateForPiece, prismOnTheRight, ROUND_COUNT, setup,
} from "./shuro-chi-ops.js";
import { advanceTo, apply, autoAction, validAction } from "./shuro-chi-rules.js";
import { HINT_CODES, viewFor } from "./shuro-chi-view.js";

export { advanceTo, autoAction, HINT_CODES, LEVELS, plateForPiece, prismOnTheRight, viewFor };

export const SHURO_CHI_ID = "shuro-chi";

// How much later than its own stamp a floor's "go" may be logged.
const GO_STAMP_SKEW_MILLISECONDS = 250;
const CENTRE_PLATE = 4;

export const PRISM_NAMES = ["left crystal", "back crystal", "right crystal"];

const ROW_NAMES = ["back", "middle", "front"];
const COLUMN_NAMES = ["left", "middle", "right"];

// Names a plate as you see it facing the middle picture, like "back left" or "centre".
export function plateName(plate) {
  if (plate === CENTRE_PLATE) {
    return "centre";
  }
  return `${ROW_NAMES[Math.floor(plate / 3)]} ${COLUMN_NAMES[plate % 3]}`;
}

// A short caption for a move, for the replay.
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  const plain = {
    go: "Floor starts",
    w: "Time moved on",
    bot: "A bot took over a player",
    shoot: "Shot one of the Taken",
    beam: "Shot a crystal beam",
    fire: "Hit Shuro Chi",
    super: "Used the Taken Essence",
    phalanx: "Shot the Phalanx",
  };
  if (Object.hasOwn(plain, action.k)) {
    return plain[action.k];
  }
  if (action.k === "prism" && Object.hasOwn(PRISM_NAMES, action.p)) {
    return `Took the ${PRISM_NAMES[action.p]}`;
  }
  const isGuardian = Number.isInteger(action.h) && action.h >= 0 && action.h < GUARDIAN_COUNT;
  if (action.k === "off" && isGuardian) {
    return `Guardian ${action.h + 1} stepped off`;
  }
  const isPlate = Number.isInteger(action.p) && action.p >= 0 && action.p < PLATE_COUNT;
  if (action.k === "step" && isGuardian && isPlate) {
    return `Guardian ${action.h + 1} went to the ${plateName(action.p)} plate`;
  }
  return "A move";
}

// The server's extra check on a log. The strict replay already holds each stamp
// to the rules; this holds the stamps to the log's own times. Returns null or
// { code, message }:
//   stamp     a move's `t` is later than its log time, or more than a second
//             earlier, or a "go" was logged well after its stamp (which would
//             take time off the floor)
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
    if (previousTime !== null && logTime - previousTime < MOVE_GAP_MILLISECONDS / 2) {
      return { code: "too_fast", message: "Those moves came in faster than anyone could make them." };
    }
    previousTime = logTime;
  }
  return null;
}

// The points for one floor, 0 to 1000, before the engine's speed and progress factors.
function turnOutcome(state, round) {
  const result = state.results[round];
  if (result === null || result === undefined) {
    return { base: 0 };
  }
  return { base: result.base };
}

const shuroChi = {
  id: SHURO_CHI_ID,
  code: "SC",
  title: "Shuro Chi",
  blurb: "Fill the broken pictures and break her shield before Shuro Chi's song ends.",
  art: "/images/games/shuro-chi.webp",
  rulesVersion: 1,
  turnTargetMilliseconds: 90000,
  minTurnMilliseconds: 0,
  turnName: "floor",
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
    maxPlayers: GUARDIAN_COUNT,
    guardianCount: GUARDIAN_COUNT,
    // The moves a player may send. Time ("w") and a leaver ("bot") are the host's to write.
    allowedKinds: ["go", "shoot", "prism", "beam", "fire", "super", "step", "off", "phalanx"],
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

export default shuroChi;

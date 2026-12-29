// Reestablish Power: the first encounter of the Spire of the Watcher dungeon. Four cables run
// from the hatch in the middle of a Mars town to their start nodes. Beat a Conduit Minotaur,
// stand in its light to become an Arctrician, and shoot every node along a cable in order. Four
// finished circuits open the hatch. What is from the dungeon and what is our own choice is
// listed at the top of reestablish-power-ops.js.
//
// The rules live in reestablish-power-map.js (the town and its cables), -ops.js (what can
// happen), -rules.js (time and legal moves), -bots.js (advice, and bots for a party's empty
// seats) and -view.js (what a player sees). A turn of the engine is one circuit, in whatever
// order they're finished.
//
// Every move carries its own game time `t` and the seat `g` that made it. The play
// page asks autoAction(state, time) about every 200 ms and acts what it returns.
// A run alone has one seat and no bots, and its context is {}. A party has four seats:
// coop.contextFor(names) gives its context, and bots take the empty ones. A context with q: 1 is a
// short game, for practice only: two of the four circuits have power from the start.

import { CIRCUITS, neighboursOf, NODES, SPOTS, travelTime } from "./reestablish-power-map.js";
import { isLive, PACE, SEAT_COUNT, setup } from "./reestablish-power-ops.js";
import { advanceTo, apply, autoAction, legacyValidAction, validAction } from "./reestablish-power-rules.js";
import { HINT_CODES, viewFor } from "./reestablish-power-view.js";

export { advanceTo, autoAction, CIRCUITS, HINT_CODES, neighboursOf, NODES, PACE, SPOTS, travelTime, viewFor };

export const REESTABLISH_POWER_ID = "reestablish-power";

// How much later than its own stamp a move may be logged. The play page stamps a move with the
// session's clock and logs it in the same call, but a slow phone can hang for a moment in
// between. A node gets less, or somebody could shoot it after their Arctrician was gone, and so
// does the start, since the run's time counts from its stamp.
const STAMP_SKEW_MILLISECONDS = 1000;
const TIGHT_STAMP_SKEW_MILLISECONDS = 250;

const TARGET_NAMES = ["the Minotaur", "a Supplicant"];

// A short caption for a move, for the replay.
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  const plain = {
    go: "The game starts",
    w: "Time moved on",
    bot: "A bot took over a player",
    pool: "Stepped into the light",
  };
  if (Object.hasOwn(plain, action.k)) {
    return plain[action.k];
  }
  if (action.k === "walk" && Object.hasOwn(SPOTS, action.a)) {
    return `Set off for ${SPOTS[action.a].name}`;
  }
  if (action.k === "shoot" && Object.hasOwn(TARGET_NAMES, action.n)) {
    return `Shot ${TARGET_NAMES[action.n]}`;
  }
  if (action.k === "node" && Object.hasOwn(NODES, action.n)) {
    const { circuit, order } = NODES[action.n];
    return `Shot node ${order + 1} of the ${CIRCUITS[circuit].name.toLowerCase()} circuit`;
  }
  return "A move";
}

// The server's extra check on a log. The strict replay already holds each stamp
// to the rules; this holds the stamps to the log's own times. Returns null or
// { code, message }:
//   stamp     a move's `t` is later than its log time, or more than a second earlier (a
//             quarter of a second for a node and the start)
//   coop      a party's log or a "bot" move: a ranked run is played alone
//   short     a short game, which is for practice only
// There is no check for shots logged too close together: the strict replay holds the stamps to the
// gaps between shots, and a stamp can't be far from its log time. One late shot is just a slow phone.
export function checkStampedLog(traceResult) {
  const { fixed } = traceResult.frames[0].state;
  if (fixed.isParty) {
    return { code: "coop", message: "Ranked runs are played alone." };
  }
  if (fixed.isShort) {
    return { code: "short", message: "Short games are just for practice." };
  }
  for (const frame of traceResult.frames) {
    if (frame.kind !== "a") {
      continue;
    }
    const logTime = frame.entry[0];
    const action = frame.entry[2];
    let allowedSkew = STAMP_SKEW_MILLISECONDS;
    if (action.k === "node" || action.k === "go") {
      allowedSkew = TIGHT_STAMP_SKEW_MILLISECONDS;
    }
    const isStampWrong = !Number.isInteger(action.t) || action.t > logTime || logTime - action.t > allowedSkew;
    if (isStampWrong) {
      return { code: "stamp", message: "That game's clock doesn't add up." };
    }
    if (action.k === "bot") {
      return { code: "coop", message: "Ranked runs are played alone." };
    }
  }
  return null;
}

// The points for one circuit, 0 to 1000. The time of the whole run is already in them (see
// addTimePoints in reestablish-power-ops.js), so the engine adds no factors for speed or progress.
// With those, somebody could leave the last node of each circuit and shoot all four in a row.
function turnOutcome(state, round) {
  const result = state.results[round];
  if (result === null || result === undefined) {
    return { base: 0 };
  }
  return { base: result.base };
}

const reestablishPower = {
  id: REESTABLISH_POWER_ID,
  code: "RP",
  title: "Reestablish Power",
  blurb: "Follow the cables through a Mars town and shoot the nodes before your charge runs out.",
  art: "/images/games/reestablish-power.webp",
  rulesVersion: 3,
  turnTargetMilliseconds: 0,
  flatScoring: true,
  minTurnMilliseconds: 0,
  turnName: "circuit",
  setup,
  turnCount(state) {
    return state.results.length;
  },
  currentTurn(state) {
    return state.round;
  },
  validAction,
  legacyValidAction,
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
    allowedKinds: ["go", "walk", "shoot", "pool", "node"],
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

export default reestablishPower;

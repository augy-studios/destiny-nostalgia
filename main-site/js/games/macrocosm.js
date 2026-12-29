// Macrocosm: Root of Nightmares' third encounter. Read which planets are Light and Dark
// in a flash, swap the odd ones across, then bring the right kinds to the three centre
// plates so that the planets align. What is from the raid and what is our own choice is
// listed at the top of macrocosm-ops.js.
//
// The rules live in macrocosm-ops.js (what can happen), macrocosm-rules.js (time
// and legal moves), macrocosm-bots.js (bots for a party's empty seats) and
// macrocosm-view.js (what a player sees). Three rounds, each harder. A wipe ends
// only its round: it keeps the points for what was done, and the next one still comes.
//
// Every move carries its own game time `t` and the seat `g` that made it. The play
// page asks autoAction(state, time) about every 200 ms and acts what it returns.
// A run alone has one seat and no bots, and its context is {}. A party has four
// seats: coop.contextFor(names) gives its context, and bots take the empty ones.

import { CENTRE_PLACE, isLive, isPlatePlace, LEVELS, ROUND_COUNT, SAME_STATION_MILLISECONDS, SEAT_COUNT, setup, triangleOf } from "./macrocosm-ops.js";
import { advanceTo, apply, autoAction, validAction } from "./macrocosm-rules.js";
import { HINT_CODES, viewFor } from "./macrocosm-view.js";

export { advanceTo, autoAction, CENTRE_PLACE, HINT_CODES, LEVELS, viewFor };

export const MACROCOSM_ID = "macrocosm";

// How much later than its own stamp a round's "go" may be logged.
const GO_STAMP_SKEW_MILLISECONDS = 250;

export const TRIANGLE_NAMES = ["left near", "right near", "left far", "right far"];
const PLATE_NAMES = ["left plate", "front plate", "right plate"];

// Names a place the way teams call it: "L1" to "L6", "R1" to "R6" (1 to 3 on the
// near triangle, 4 to 6 on the far one), or a centre plate.
export function placeName(place) {
  if (isPlatePlace(place)) {
    return PLATE_NAMES[place - CENTRE_PLACE];
  }
  const triangle = triangleOf(place);
  let side = "L";
  if (triangle % 2 === 1) {
    side = "R";
  }
  let first = 1;
  if (triangle >= 2) {
    first = 4;
  }
  return `${side}${first + (place % 3)}`;
}

// A short caption for a move, for the replay.
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  const plain = {
    go: "Round starts",
    w: "Time moved on",
    bot: "A bot took over a player",
    centurion: "Shot a Centurion",
    shard: "Shot the Planetary Shard",
    drop: "Put a planet back",
  };
  if (Object.hasOwn(plain, action.k)) {
    return plain[action.k];
  }
  if (action.k === "lieutenant" && Object.hasOwn(TRIANGLE_NAMES, action.n)) {
    return `Shot the ${TRIANGLE_NAMES[action.n]} Lieutenant`;
  }
  const isKnownPlace = Number.isInteger(action.p) && action.p >= 0 && action.p < CENTRE_PLACE + PLATE_NAMES.length;
  const words = { take: "Took the planet at", send: "Sent a planet to", call: "Called out" };
  if (!isKnownPlace || !Object.hasOwn(words, action.k)) {
    return "A move";
  }
  let where = placeName(action.p);
  if (isPlatePlace(action.p)) {
    where = `the ${where}`;
  }
  return `${words[action.k]} ${where}`;
}

// The server's extra check on a log. The strict replay already holds each stamp
// to the rules; this holds the stamps to the log's own times. Returns null or
// { code, message }:
//   stamp     a move's `t` is later than its log time, or more than a second
//             earlier, or a "go" was logged well after its stamp (which would
//             take time off the round)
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
    if (previousTime !== null && logTime - previousTime < SAME_STATION_MILLISECONDS / 2) {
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

const macrocosm = {
  id: MACROCOSM_ID,
  code: "MC",
  title: "Macrocosm",
  blurb: "Four triangles, one odd planet each. Put them right before they collide.",
  art: "/images/games/macrocosm.webp",
  // 2: a kill shows both triangles of its side, for a second longer.
  rulesVersion: 2,
  // What somebody who knows the game and thinks for about a second a move needs for a round.
  turnTargetMilliseconds: 60000,
  minTurnMilliseconds: 0,
  turnName: "round",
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
  isTurnOpen: isLive,
  canUndo() {
    return false;
  },
  describeAction,
  coop: {
    maxPlayers: SEAT_COUNT,
    guardianCount: SEAT_COUNT,
    // The moves a player may send. Time ("w") and a leaver ("bot") are the host's to write.
    allowedKinds: ["go", "centurion", "lieutenant", "take", "send", "drop", "shard", "call"],
    // The context for a party: how many people play and their names, in seat order, and that
    // a kill shows both triangles of its side (parties saved before rules version 2 have no `s`).
    contextFor(names) {
      return { h: names.length, n: names, s: 1 };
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

export default macrocosm;

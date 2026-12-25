// Iatros, Inward-Turned (The Living Rhythm): an encounter of The Desert Perpetual raid. Fill
// the hourglass, start the count of four, break the cubes on the "four", climb to the white
// cube on the beat, three times over, and then it's Iatros's turn. What is from the raid and
// what is our own choice stands in a table at the top of iatros-ops.js.
//
// The rules live in iatros-beat.js (the count and how well a press was timed), -state.js (what a
// game is made of), -ops.js (what can happen), -rules.js (time and legal moves), -bots.js (bots
// for a party's empty seats), -score.js (a round's points) and -view.js (what a player sees). There are three rounds. One that
// is lost keeps the points it had earned, and the next still comes.
//
// Every move carries its own game time `t` and the seat `g` that made it. The play page asks
// autoAction(state, time) about every 200 ms and acts what it returns. A run alone has one
// seat and no bots, and its context is {}. A party has six seats, for up to four people:
// coop.contextFor(names) gives its context, and bots take the other seats.

import {
  BEAT_MILLISECONDS, BEATS_IN_COUNT, beatTime, cleanLag, COUNT_MILLISECONDS, gradeOf, GOOD_MILLISECONDS, isFour, JUMP_WINDOW_MILLISECONDS,
  lagFromTaps, LEAST_LAG_MILLISECONDS, MOST_LAG_MILLISECONDS, nearestBeat, nearestFour, PERFECT_MILLISECONDS, SHOT_WINDOW_MILLISECONDS,
  THROWN_MILLISECONDS,
} from "./iatros-beat.js";
import { AREA_NAMES, COLOURS, isLive, MOST_PEOPLE, ROUND_COUNT, SEAT_COUNT, setup } from "./iatros-ops.js";
import { advanceTo, apply, autoAction, validAction } from "./iatros-rules.js";
import { HINT_CODES, viewFor } from "./iatros-view.js";

export {
  advanceTo, AREA_NAMES, autoAction, BEAT_MILLISECONDS, BEATS_IN_COUNT, beatTime, cleanLag, COLOURS, COUNT_MILLISECONDS, GOOD_MILLISECONDS, gradeOf,
  HINT_CODES, isFour, JUMP_WINDOW_MILLISECONDS, lagFromTaps, LEAST_LAG_MILLISECONDS, MOST_LAG_MILLISECONDS, nearestBeat, nearestFour,
  PERFECT_MILLISECONDS, SHOT_WINDOW_MILLISECONDS, THROWN_MILLISECONDS, viewFor,
};

export const IATROS_ID = "iatros";

// How much later than its own stamp a move may be logged. A page may stamp a press with the
// moment the finger came down, which on a busy phone is a little before the page hears of it.
const STAMP_SKEW_MILLISECONDS = 250;
// On the beat that moment is what counts, so there is only the room a healthy page needs (a
// picture or two of its screen). A page that was busy for longer stamps the press this much
// before the log time, and no earlier.
export const BEAT_SKEW_MILLISECONDS = 50;
// Drummers tapping along with a click still wander by about 10 ms from beat to beat, and most
// people by 20 to 50. That is the usual distance from the middle; the middle half of a steady
// drummer's presses still covers 11 ms or so. A run whose middle half covers less than this was
// not tapped. A few odd presses change nothing about it.
const STEADY_PRESSES = 20;
const STEADY_MIDDLE_MILLISECONDS = 3;

const PLAIN_CAPTIONS = {
  go: "The game starts",
  w: "Time moved on",
  bot: "A bot took over a player",
  minotaur: "Shot a Minotaur",
  take: "Picked up Chronons",
  ring: "Jumped through the ring",
  crystal: "Shot the crystal",
  plate: "Took Absolute Temporality",
  cube: "Shot a cube on the four",
  imps: "Shot the Imps",
  grab: "Reached for the white cube",
  drop: "Let go of the white cube",
  dodge: "Stepped back from the slam",
  fire: "Shot Iatros",
  back: "Came back",
};
const LANE_WORDS = ["to the left", "straight on", "to the right"];

// A short caption for a move, for the replay.
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  if (Object.hasOwn(PLAIN_CAPTIONS, action.k)) {
    return PLAIN_CAPTIONS[action.k];
  }
  if (action.k === "walk" && Object.hasOwn(AREA_NAMES, action.a)) {
    return `Ran to ${AREA_NAMES[action.a]}`;
  }
  if (action.k === "jump" && Object.hasOwn(LANE_WORDS, action.l)) {
    return `Jumped ${LANE_WORDS[action.l]}`;
  }
  return "A move";
}

// How far each press on the beat was from the nearest one it could be meant for, in
// milliseconds: jumps from any beat, shots at a cube from a "four". Presses that were off the beat
// altogether are left out.
function pressErrors(traceResult) {
  const errors = [];
  traceResult.frames.forEach((frame, index) => {
    if (frame.kind !== "a" || (frame.entry[2].k !== "cube" && frame.entry[2].k !== "jump")) {
      return;
    }
    const before = traceResult.frames[index - 1].state;
    const when = frame.entry[2].t - before.lag;
    let beat = nearestBeat(before.beatAt, when);
    if (frame.entry[2].k === "cube") {
      beat = nearestFour(before.beatAt, when);
    }
    const error = when - beatTime(before.beatAt, beat);
    if (gradeOf(error, JUMP_WINDOW_MILLISECONDS) !== "off") {
      errors.push(error);
    }
  });
  return errors;
}

// Whether the presses keep the same distance to the beat far better than a hand can. It looks
// at the middle half of them only, so a stumble or two hides nothing.
function isTooSteady(errors) {
  if (errors.length < STEADY_PRESSES) {
    return false;
  }
  const sorted = [...errors].sort((first, second) => {
    return first - second;
  });
  const quarter = Math.floor(sorted.length / 4);
  return sorted[sorted.length - 1 - quarter] - sorted[quarter] < STEADY_MIDDLE_MILLISECONDS;
}

// The server's extra check on a log. The strict replay already judges every press by its
// stamp; this holds the stamps to the log's own times. Returns null or { code, message }:
//   stamp      a move's `t` is later than its log time, or too long before it
//   too_even   every press sits at the same spot of its beat, to a few milliseconds
//   coop       a party's log or a "bot" move: a ranked run is played alone
// Moves may well be logged in a burst: a phone that was stuck for a moment hears of several
// presses at once. How close together they can be made is judged by their stamps, in the rules, and
// as no stamp is far from its log time, a log can't be much quicker than that either.
//
// What it can't find: a log made up from the start with believable wandering in it, and stamps
// that were moved by no more than BEAT_SKEW_MILLISECONDS afterwards. The second looks just like a
// steady drummer on a slow phone, so it isn't guessed at. Moving all of them by as much gives
// nothing that the lag setting doesn't give everybody.
export function checkStampedLog(traceResult) {
  const message = "That game's clock doesn't add up.";
  if (traceResult.frames[0].state.fixed.isParty) {
    return { code: "coop", message: "Ranked runs are played alone." };
  }
  for (const frame of traceResult.frames) {
    if (frame.kind !== "a") {
      continue;
    }
    const logTime = frame.entry[0];
    const action = frame.entry[2];
    let mostSkew = STAMP_SKEW_MILLISECONDS;
    if (action.k === "cube" || action.k === "jump") {
      mostSkew = BEAT_SKEW_MILLISECONDS;
    }
    if (!Number.isInteger(action.t) || action.t > logTime || logTime - action.t > mostSkew) {
      return { code: "stamp", message };
    }
    if (action.k === "bot") {
      return { code: "coop", message: "Ranked runs are played alone." };
    }
  }
  if (isTooSteady(pressErrors(traceResult))) {
    return { code: "too_even", message: "Nobody keeps a beat quite that evenly." };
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

const iatros = {
  id: IATROS_ID,
  code: "IT",
  title: "Iatros [Epic]",
  blurb: "Count to four, shoot on the beat and climb to the cube before the hourglass runs dry.",
  art: "/images/games/iatros.webp",
  rulesVersion: 2,
  turnTargetMilliseconds: 75000,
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
  isTurnOpen(state) {
    return isLive(state);
  },
  canUndo() {
    return false;
  },
  describeAction,
  coop: {
    maxPlayers: MOST_PEOPLE,
    guardianCount: SEAT_COUNT,
    // The moves a player may send. Time ("w") and a leaver ("bot") are the host's to write.
    allowedKinds: ["go", "walk", "minotaur", "take", "ring", "crystal", "plate", "cube", "jump", "imps", "grab", "drop", "dodge", "fire", "back"],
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

export default iatros;

// Warpriest, after the encounter in the raid King's Fall.
// Clear the Knights, work out the order of the three plates from the glowing backs
// of the monoliths, keep the Brand going while you shoot, then hide from the Oculus.
// Three hides, then a last stand with nothing left to hide behind.
//
// The rules are in warpriest-ops.js (the state and everything that can happen),
// warpriest-rules.js (time, moves and the stored action format), warpriest-bots.js
// (the bots in empty places) and warpriest-view.js (what one guardian sees).
//
// Every move is stamped with its own game time `t` and the guardian `g` who made it. The
// play page calls autoAction(state, time) about every 200 ms and acts what it returns,
// which is how timers and bots get into the log. A ranked run is always solo, with
// two bots: its stored context is {}. A co-op party plays on the host's device, with the
// context from coop.contextFor(names).

import { BOT_READ_MILLISECONDS, BOT_SHOT_MILLISECONDS, BOT_THINK_MILLISECONDS } from "./warpriest-bots.js";
import {
  BOSS_SHOT_MILLISECONDS, GUARDIAN_COUNT, MIN_ACTION_GAP_MILLISECONDS, ROUND_COUNT, RULES_VERSION, setup, SIDE_NAMES,
} from "./warpriest-ops.js";
import { advanceTo, apply, autoAction, legacyValidAction, validAction } from "./warpriest-rules.js";
import { HINT_CODES, NEWS_CODES, PLATE_BLOCK_CODES, viewFor } from "./warpriest-view.js";

export {
  advanceTo, autoAction, BOT_READ_MILLISECONDS, BOT_SHOT_MILLISECONDS, BOT_THINK_MILLISECONDS, HINT_CODES, NEWS_CODES,
  PLATE_BLOCK_CODES, RULES_VERSION, viewFor,
};

export const WARPRIEST_ID = "warpriest";

// How much later than its own stamp the "go" may be logged (it is read just before it is acted).
const GO_STAMP_SKEW_MILLISECONDS = 250;

// The captions of the moves that always read the same in a replay.
const CAPTIONS = {
  go: "Started the fight",
  w: "Time moved on",
  bot: "A bot took over a player",
  on: "Stepped on the plate",
  off: "Stepped off the plate",
  boss: "Shot the Warpriest",
  guard: "Shot the Blightguard",
  grab: "Picked up a Brand Claimer",
  take: "Took the Brand with the Claimer",
  // Only in replays from before the Claimer always did the claiming.
  pass: "A bot took the Brand",
};

// What each callout says.
const CALL_CAPTIONS = [
  "Called left", "Called middle", "Called right", "Called that nothing's lit", "Called ten seconds", "Called five seconds",
];

// A short caption for a move, for the replay ("Hid behind the left monolith").
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  if (Object.hasOwn(CAPTIONS, action.k)) {
    return CAPTIONS[action.k];
  }
  if (action.k === "call" && CALL_CAPTIONS[action.n] !== undefined) {
    return CALL_CAPTIONS[action.n];
  }
  if (action.k === "foe" && Number.isInteger(action.n)) {
    if (action.n % 3 === 2) {
      return "Shot a Knight";
    }
    return "Shot a Wizard";
  }
  const sideName = SIDE_NAMES[action.n];
  if (action.k === "run" && sideName !== undefined) {
    if (sideName === "middle") {
      return "Ran to the middle";
    }
    return `Ran to the ${sideName} side`;
  }
  if (action.k === "hide" && sideName !== undefined) {
    return `Hid behind the ${sideName} monolith`;
  }
  return "A move";
}

// The score of a round: its base from the rules, 0 for a wipe or a round not reached.
function turnOutcome(state, round) {
  const result = state.results[round];
  if (result === null || result === undefined) {
    return { base: 0 };
  }
  return { base: result.b };
}

// The server's extra check on a Warpriest log. It holds each move's own clock stamp against
// the time the log recorded it, and refuses co-op help in a ranked run. Returns null or { code, message }:
//   stamp     a move's `t` is later than its log time or more than a second earlier, or the
//             "go" was logged more than GO_STAMP_SKEW_MILLISECONDS after its `t` (that would
//             take time off the first round while the bots and timers played on)
//   too_fast  two moves (other than "w") recorded less than half the shortest gap apart, or two
//             shots at the Warpriest less than half their gap, so the stamps can't have been
//             spread out while the moves came together
//   coop      more than one person in the first state, or a "bot" move: a ranked run is solo
export function checkStampedLog(traceResult) {
  const coopProblem = { code: "coop", message: "Ranked runs are played alone." };
  const stampProblem = { code: "stamp", message: "That game's clock doesn't add up." };
  const fastProblem = { code: "too_fast", message: "Those moves came in faster than anyone could make them." };
  if (traceResult.frames[0].state.humans.length !== 1) {
    return coopProblem;
  }
  let lastMoveTime = null;
  let lastBossTime = null;
  for (const frame of traceResult.frames) {
    if (frame.kind !== "a") {
      continue;
    }
    const logTime = frame.entry[0];
    const action = frame.entry[2];
    if (action.k === "bot") {
      return coopProblem;
    }
    if (!Number.isInteger(action.t) || action.t > logTime || action.t < logTime - 1000) {
      return stampProblem;
    }
    if (action.k === "go" && logTime - action.t > GO_STAMP_SKEW_MILLISECONDS) {
      return stampProblem;
    }
    if (action.k === "w") {
      continue;
    }
    if (lastMoveTime !== null && logTime - lastMoveTime < MIN_ACTION_GAP_MILLISECONDS / 2) {
      return fastProblem;
    }
    lastMoveTime = logTime;
    if (action.k === "boss") {
      if (lastBossTime !== null && logTime - lastBossTime < BOSS_SHOT_MILLISECONDS / 2) {
        return fastProblem;
      }
      lastBossTime = logTime;
    }
  }
  return null;
}

// The co-op side: one guardian a plate, up to three people, bots in the empty places.
const coop = {
  maxPlayers: GUARDIAN_COUNT,
  guardianCount: GUARDIAN_COUNT,
  // The moves a player may send. "w" (time) and "bot" (a leaver) are written by the host only.
  allowedKinds: ["go", "foe", "on", "off", "call", "run", "boss", "guard", "grab", "take", "hide"],
  // The context for a party: how many people play and their names, in guardian order.
  contextFor(names) {
    return { h: names.length, n: names };
  },
  // The context as it leaves this device in a shared replay or score link: without the names.
  sharedContext(context) {
    if (context === null || typeof context !== "object" || Array.isArray(context)) {
      return context;
    }
    const shared = { ...context };
    delete shared.n;
    return shared;
  },
  viewFor,
  // The move that hands a guardian who left over to a bot.
  leaveAction(guardian) {
    return { k: "bot", h: guardian };
  },
};

const warpriest = {
  id: WARPRIEST_ID,
  code: "WP",
  title: "Warpriest",
  blurb: "Read the plates, keep the Brand going and hide when the Warpriest calls the Oculus.",
  art: "/images/games/warpriest.webp",
  rulesVersion: RULES_VERSION,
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
  legacyValidAction,
  apply,
  turnOutcome,
  isOver(state) {
    return state.phase === "done";
  },
  // The clock runs from the Start button to the end, breaks and all (they are always the
  // same length). So nobody gains by logging the start of a round late.
  isTurnOpen(state) {
    return state.phase !== "intro" && state.phase !== "done";
  },
  canUndo() {
    return false;
  },
  describeAction,
  coop,
};

export { warpriest };
export default warpriest;

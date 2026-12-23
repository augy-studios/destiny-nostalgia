// Crypt Security: Deep Stone Crypt's first encounter as a game. The Scanner finds
// the glowing keypads through the floor, the Operator shoots them from the
// basement, then the team shuts the fuses. The rules are in
// crypt-security-ops.js (which also says what is from the raid and what is our
// own choice), crypt-security-rules.js (time, moves and the stored action
// format), crypt-security-bots.js and crypt-security-view.js.
//
// A run is three cycles that shut one, two and three of the six fuses. A wipe
// ends the run. Alone (a ranked run, whose context is {}) one person moves
// between the three places and has to remember what they saw. As a party, up to
// three people hold one place each, bots fill the rest, and everybody moves on
// to the next job each cycle. The host's device runs the game.
//
// Every move is stamped with its own game time `t` and the guardian `g` who made
// it. The play page calls autoAction(state, time) about every 200 ms and acts
// what it returns.

import { advanceTo, apply, autoAction, validAction } from "./crypt-security-rules.js";
import {
  FUSE_NAMES, MIN_ACTION_GAP_MILLISECONDS, PANEL_NAMES, PLACE_COUNT, PLACE_NAMES, ROUND_COUNT, setup,
} from "./crypt-security-ops.js";
import { HINT_CODES, viewFor } from "./crypt-security-view.js";

export { advanceTo, autoAction, HINT_CODES, viewFor };
export {
  BASEMENT, BASEMENT_MILLISECONDS, BREAK_MILLISECONDS, DARK, ESCAPE_MILLISECONDS, FIRE_MILLISECONDS, FIRE_STEP_MILLISECONDS, FUSE_GOALS,
  FUSE_HITS, FUSE_NAMES, LIGHT, LOOK_MILLISECONDS, MIN_ACTION_GAP_MILLISECONDS, MOVE_MILLISECONDS, PANEL_NAMES, PLACE_NAMES,
  SERVITOR_HITS, SHIELD_MILLISECONDS, SHOT_GAP_MILLISECONDS, VANDAL_HITS, WINDOW_MILLISECONDS, WINDOW_PANELS, WRONG_FUSE_LIMIT, WRONG_FUSE_PAUSE_MILLISECONDS,
} from "./crypt-security-ops.js";

export const CRYPT_SECURITY_ID = "crypt-security";

// How much later than its own stamp the first "go" may be logged.
const GO_STAMP_SKEW_MILLISECONDS = 250;

// Captions for the kinds that need no number.
const PLAIN_CAPTIONS = {
  go: "Started the run",
  w: "Time moved on",
  bot: "A bot took over a player",
  vandal: "Shot the Hacker Vandal",
  serv: "Shot the Sentinel Servitor",
  put: "Left an augment in the terminal",
  enter: "Went into the basement",
  free: "Opened the basement door",
};

// A short caption for a move, for the replay ("Shot keypad D4").
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
  if (Object.prototype.hasOwnProperty.call(PLAIN_CAPTIONS, action.k)) {
    return PLAIN_CAPTIONS[action.k];
  }
  if (action.k === "move") {
    return `Moved to the ${String(PLACE_NAMES[action.p]).toLowerCase()}`;
  }
  if (action.k === "look") {
    return `Looked through window ${action.n + 1}`;
  }
  if (action.k === "get") {
    if (action.a === "o") {
      return "Took Operator";
    }
    return "Took Scanner";
  }
  if (action.k === "shoot") {
    return `Shot keypad ${PANEL_NAMES[action.n]}`;
  }
  if (action.k === "fire") {
    return `Shot the ${String(FUSE_NAMES[action.n]).toLowerCase()} fuse`;
  }
  if (action.k === "call") {
    return `Called keypad ${PANEL_NAMES[action.n]}`;
  }
  if (action.k === "lamp") {
    return `Called the ${String(FUSE_NAMES[action.n]).toLowerCase()} fuse`;
  }
  return "A move";
}

// The base of a cycle (0 to 1000): 0 for a wipe or a cycle never reached.
function turnOutcome(state, round) {
  const result = state.results[round];
  if (result === null || result === undefined) {
    return { base: 0 };
  }
  return { base: result.b };
}

// The server's extra check on a log. It holds each move's own clock stamp against
// the time the log recorded it. Returns null or { code, message }:
//   coop      more than one person, or a "bot" move: a ranked run is played alone
//   stamp     a move's `t` is later than its log time, or over a second earlier (for
//             "go", over GO_STAMP_SKEW_MILLISECONDS, since the timers run from `t`)
//   too_fast  two moves logged less than half the minimum gap apart, so stamps
//             cannot have been spread out while the moves came together
//   unseen    all twelve keypads right first time in a run where the Scanner never
//             looked through a window: a one in a million guess
export function checkStampedLog(traceResult) {
  const frames = traceResult.frames;
  if (frames[0].state.fixed.humanCount > 1) {
    return { code: "coop", message: "Ranked runs are played alone." };
  }
  let lastMoveTime = null;
  for (const frame of frames) {
    if (frame.kind !== "a") {
      continue;
    }
    const logTime = frame.entry[0];
    const action = frame.entry[2];
    let allowedSkew = 1000;
    if (action.k === "go") {
      allowedSkew = GO_STAMP_SKEW_MILLISECONDS;
    }
    if (!Number.isInteger(action.t) || action.t > logTime || action.t < logTime - allowedSkew) {
      return { code: "stamp", message: "That game's clock doesn't add up." };
    }
    if (action.k === "bot") {
      return { code: "coop", message: "Ranked runs are played alone." };
    }
    if (action.k !== "w") {
      if (lastMoveTime !== null && logTime - lastMoveTime < MIN_ACTION_GAP_MILLISECONDS / 2) {
        return { code: "too_fast", message: "Those moves came in faster than anyone could make them." };
      }
      lastMoveTime = logTime;
    }
  }
  const results = frames[frames.length - 1].state.results;
  const isAllGuessed = results.every((result) => {
    return result !== null && result.o !== "wipe" && result.l === 0 && result.w === 0;
  });
  if (isAllGuessed) {
    return { code: "unseen", message: "Nobody looked for the keypads in that run." };
  }
  return null;
}

const cryptSecurity = {
  id: CRYPT_SECURITY_ID,
  code: "CS",
  title: "Crypt Security",
  blurb: "Spot the glowing keypads, shoot them from below and shut all six fuses.",
  art: "/images/games/crypt-security.webp",
  rulesVersion: 1,
  turnTargetMilliseconds: 75000,
  minTurnMilliseconds: 0,
  turnName: "cycle",
  setup,
  turnCount() {
    return ROUND_COUNT;
  },
  currentTurn(state) {
    return state.round;
  },
  validAction,
  apply,
  turnOutcome,
  isOver(state) {
    return state.phase === "done";
  },
  // The clock stops in the intro and in the breaks between cycles.
  isTurnOpen(state) {
    return state.phase === "scan" || state.phase === "fuses" || state.phase === "escape";
  },
  canUndo() {
    return false;
  },
  describeAction,
  coop: {
    maxPlayers: PLACE_COUNT,
    guardianCount: PLACE_COUNT,
    // The moves a player may send. "w" (time) and "bot" (somebody left) are the host's.
    allowedKinds: ["go", "vandal", "serv", "look", "put", "get", "enter", "shoot", "fire", "free", "call", "lamp"],
    // The context for a party: how many people play and their names, in guardian order.
    contextFor(names) {
      return { h: names.length, n: names };
    },
    // The context as it leaves this device in a shared replay or link: without the names.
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
  },
};

export default cryptSecurity;

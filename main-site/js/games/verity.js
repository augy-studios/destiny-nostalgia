// Verity: the Salvation's Edge statue puzzle as four games that share one set
// of rules (see verity-ops.js for the rules, verity-rules.js for time and moves,
// verity-bots.js for the bots and verity-view.js for what a player sees).
//
//   "Verity: Dissect" (code VD)             outside: dissect statues until each holds the
//                                           right 3D shape for the callout
//   "Verity: Inside" (code VI)              one room: send shapes through the walls, collect
//                                           the two you need, leave
//   "Verity: Ghosts" (code VG)              the 5-of-6 fake death: carry Ghosts to pedestals
//   "Verity: Full encounter" (code VF)      3 cycles: inside, the 3-dead Ghost event, dissect,
//                                           then the 5-of-6 Ghost event
// Each has its own seeds and its own board. The base game lists the others in `variants`.
//
// EXIT RULE (the owner's): a person may leave their room only once they have
// RECEIVED both of the shapes that are not their own AND COLLECTED both in their
// hand (the 3D shape made from them). Nothing else may be left on their wall,
// and in the full encounter the first Ghost event must have happened and their
// outside statue must hold that same 3D shape.
//
// Every move is stamped with its own game time `t` and the guardian `g` who made it
// (see verity-rules.js for the stored keys). The play page calls autoAction(state, time)
// about every 200 ms and acts what it returns, which is how timers and bots get into
// the log at the right moment. A ranked run is always solo: its stored context is {}.
// A co-op party plays on the host's device: coop.contextFor(names) gives the context.

import { advanceTo, apply, autoAction, validAction } from "./verity-rules.js";
import { viewFor } from "./verity-view.js";
import {
  BOT_CALL_DELAY, BOT_CARRY_STEP, BOT_DISSECT_STEP, BOT_INSIDE_STEP, BOT_KEY_DELAY, EVENT_A_SENDS, EXIT_BLOCK_CODES,
  CURRENT_RULES, HINT_CODES, KNIGHT_SHAPES, KNIGHTS_PER_WAVE, makeSetup, MAX_PLAYERS, MIN_ACTION_GAP_MILLISECONDS, MODE_DISSECT, MODE_FULL,
  MODE_GHOSTS, MODE_INSIDE, OGRES_PER_WAVE, REVIVE_MILLISECONDS, ROUND_COUNT, ROUND_MILLISECONDS,
} from "./verity-ops.js";
import { SHAPES, SHAPE_NAMES, SOLID_NAMES } from "./verity-shapes.js";

export {
  advanceTo, autoAction, viewFor, BOT_CALL_DELAY, BOT_CARRY_STEP, BOT_DISSECT_STEP, BOT_INSIDE_STEP, BOT_KEY_DELAY,
  EVENT_A_SENDS, EXIT_BLOCK_CODES, CURRENT_RULES, HINT_CODES, KNIGHT_SHAPES, KNIGHTS_PER_WAVE, MIN_ACTION_GAP_MILLISECONDS, OGRES_PER_WAVE,
  REVIVE_MILLISECONDS, ROUND_MILLISECONDS, SHAPES, SHAPE_NAMES, SOLID_NAMES,
};

// How much later than its own stamp a round's "go" may be logged (it is read just before it is acted).
const GO_STAMP_SKEW_MILLISECONDS = 250;

export const VERITY_IDS = ["verity", "verity-inside", "verity-ghosts", "verity-full"];

// The statue of a shape, spelled out for a replay caption.
function shapeName(letter) {
  return SHAPE_NAMES[letter];
}

// A short caption for a move, for the replay ("Dissect at statue 2").
export function describeAction(action) {
  const kind = action.k;
  if (kind === "go") {
    return "Started the round";
  }
  if (kind === "w") {
    return "Time moved on";
  }
  if (kind === "bot") {
    return "A bot took over a player";
  }
  if (kind === "take") {
    return "Picked up a shape";
  }
  if (kind === "send") {
    return `Sent a shape to room ${action.s + 1}`;
  }
  if (kind === "drop") {
    return "Put the shapes back";
  }
  if (kind === "exit") {
    return "Tried to leave";
  }
  if (kind === "key") {
    return `Called the statues: ${action.c.split("").map(shapeName).join(", ")}`;
  }
  if (kind === "kill") {
    return `Defeated knight ${action.n + 1}`;
  }
  if (kind === "ogre") {
    if (action.n === undefined) {
      return "Hit the ogre";
    }
    return `Defeated ogre ${action.n + 1}`;
  }
  if (kind === "pick") {
    return "Picked up a shape from the floor";
  }
  if (kind === "dis") {
    return `Dissected at statue ${action.s + 1}`;
  }
  if (kind === "dump") {
    return "Dumped a mixed shape";
  }
  if (kind === "carry") {
    return "Picked up a Ghost";
  }
  if (kind === "dep") {
    return `Put a Ghost on pedestal ${action.p + 1}`;
  }
  if (kind === "call") {
    return `Called out pedestal ${action.p + 1}`;
  }
  return JSON.stringify(action);
}

// The score of a round: its base from the rules (0 to 1000), 0 for a wipe or a round not played.
function turnOutcome(state, round) {
  const result = state.results[round];
  if (result === null || result === undefined) {
    return { base: 0 };
  }
  return { base: result.b };
}

// The role the first person starts a round in: "inside", "outside", "survivor" or "dead".
// Handy for tests and for picking a seed that gives a wanted role.
export function soloRoleOf(state, round) {
  return state.fixed.rounds[round].soloRole;
}

// The server's extra check on a Verity log. It holds each move's own clock stamp against the
// time the log recorded it, and refuses co-op help in a ranked run. Returns null or { code, message }:
//   stamp     a move's `t` is later than its log time, or more than a second earlier, or a
//             round's "go" logged more than GO_STAMP_SKEW_MILLISECONDS after its `t` (a round's
//             time is counted from the log, but its bots and timers run from `t`, so a late
//             "go" would take time off the round while the game played out the same)
//   too_fast  two moves by the same guardian (other than "w") recorded less than half the
//             minimum gap apart, so stamps cannot have been spread out while the moves came together
//   coop      more than one person in the first state, or a "bot" move: a ranked run is solo
export function checkStampedLog(traceResult) {
  const firstState = traceResult.frames[0].state;
  if (firstState.humans.length > 1) {
    return { code: "coop", message: "Ranked runs are played alone." };
  }
  const lastMoveTime = {};
  for (const frame of traceResult.frames) {
    if (frame.kind !== "a") {
      continue;
    }
    const logTime = frame.entry[0];
    const action = frame.entry[2];
    if (!Number.isInteger(action.t) || action.t > logTime || action.t < logTime - 1000) {
      return { code: "stamp", message: "That game's clock doesn't add up." };
    }
    if (action.k === "go" && logTime - action.t > GO_STAMP_SKEW_MILLISECONDS) {
      return { code: "stamp", message: "That game's clock doesn't add up." };
    }
    if (action.k === "bot") {
      return { code: "coop", message: "Ranked runs are played alone." };
    }
    if (action.k !== "w") {
      const previous = lastMoveTime[action.g];
      if (previous !== undefined && logTime - previous < MIN_ACTION_GAP_MILLISECONDS / 2) {
        return { code: "too_fast", message: "Those moves came in faster than anyone could make them." };
      }
      lastMoveTime[action.g] = logTime;
    }
  }
  return null;
}

// The co-op description of a mode: how many people, and the functions a party needs.
function makeCoop(mode) {
  return {
    maxPlayers: MAX_PLAYERS[mode],
    guardianCount: 6,
    // The moves a player may send. "w" (time) and "bot" (a leaver) are written by the host only.
    // "go" stays: the intro panel says anyone on the team can start the round.
    allowedKinds: [
      "go", "take", "send", "drop", "exit", "key", "kill", "ogre", "pick", "dis", "dump", "carry", "dep", "call",
    ],
    // The context for a party: how many people play and their names, in guardian order.
    contextFor(names) {
      return { h: names.length, n: names };
    },
    // The context as it leaves this device in a shared replay or score link:
    // everything but the names, so a link never says who was in the party.
    // Set up from it, the players are "Guardian 1", "Guardian 2" and so on.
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
}

// Builds one of the four games. They share every rule; the mode, ids and labels differ.
function makeVerity({ id, code, title, variantLabel, mode, turnName, turnTargetMilliseconds }) {
  const game = {
    id,
    code,
    title,
    variantLabel,
    rulesVersion: 1,
    turnTargetMilliseconds,
    minTurnMilliseconds: 0,
    turnName,
    setup: makeSetup(mode),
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
    isTurnOpen(state) {
      return state.phase !== "intro" && state.phase !== "done";
    },
    canUndo() {
      return false;
    },
    describeAction,
    coop: makeCoop(mode),
  };
  return game;
}

const verityDissect = makeVerity({
  id: "verity", code: "VD", title: "Verity: Dissect", variantLabel: "Dissect", mode: MODE_DISSECT,
  turnName: "round", turnTargetMilliseconds: 60000,
});
verityDissect.pageTitle = "Verity";
verityDissect.blurb = "Dissect statues, swap shapes between rooms and bring your team back.";
verityDissect.art = "/images/games/verity.webp";
verityDissect.variants = ["verity", "verity-inside", "verity-ghosts", "verity-full"];
verityDissect.variantLegend = "Mode";

export const verityInside = makeVerity({
  id: "verity-inside", code: "VI", title: "Verity: Inside", variantLabel: "Inside", mode: MODE_INSIDE,
  turnName: "round", turnTargetMilliseconds: 90000,
});
verityInside.variantOf = "verity";

export const verityGhosts = makeVerity({
  id: "verity-ghosts", code: "VG", title: "Verity: Ghosts", variantLabel: "Ghosts", mode: MODE_GHOSTS,
  turnName: "round", turnTargetMilliseconds: 30000,
});
verityGhosts.variantOf = "verity";

export const verityFull = makeVerity({
  id: "verity-full", code: "VF", title: "Verity: Full encounter", variantLabel: "Full encounter", mode: MODE_FULL,
  turnName: "cycle", turnTargetMilliseconds: 200000,
});
verityFull.variantOf = "verity";

export { verityDissect };
export default verityDissect;

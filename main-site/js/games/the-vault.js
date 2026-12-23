// The Vault: Last Wish's fourth encounter as a game. A lock machine shows three
// symbols to each of three plates. Find which of a plate's two side symbols another
// plate has in its middle (left means Penumbra, right means Antumbra), take the
// essence an Eye of Riven drops to a plate that needs it, and stop the Mights of
// Riven before one holds its sword in a plate. Three plates win a round, three rounds
// open the vault, and a wipe ends the run.
//
// Alone you read all three plates and do all three runs. In a co-op party (1 to 3
// people, bots in the empty seats) each guardian starts on their own plate, and one
// who has cleansed sits out until the next round, as in the raid (unless an essence lies
// there so long that anybody may take it). One who holds an essence and stands still for
// IDLE_DROP_MILLISECONDS drops it for the others.
//
// The parts:
//   the-vault-symbols.js  the sixteen symbols, drawing a lock, working out the answer
//   the-vault-ops.js      setup, the state, every number and every move
//   the-vault-rules.js    time, move checks and the stored keys of a move
//   the-vault-bots.js     the bots
//   the-vault-view.js     what one guardian may see: the only thing a screen draws
//
// Every move is stamped with its own game time `t` and the seat `g` that made it. The
// play page calls autoAction(state, time) about every 200 ms and acts what it returns.
// A ranked run is always solo: its stored context is {}.

import { advanceTo, apply, autoAction, validAction } from "./the-vault-rules.js";
import {
  AUTO_START_MILLISECONDS, BREAK_MILLISECONDS, DOWN_MILLISECONDS, ESSENCE_GROUND_MILLISECONDS, ESSENCE_STACKS, EYE_HITS,
  FIRST_EYE_SOLO_MILLISECONDS, FIRST_EYE_TEAM_MILLISECONDS, IDLE_DROP_MILLISECONDS, KNIGHT_GAP_MILLISECONDS, KNIGHT_HITS, KNIGHT_WALK_MILLISECONDS,
  MAX_PLAYERS, MIN_ACTION_GAP_MILLISECONDS, MIN_SHOT_GAP_MILLISECONDS, NEXT_EYE_MILLISECONDS, PLACE_NAMES, ROUND_COUNT,
  ROUND_MILLISECONDS, setup, SIT_OUT_MILLISECONDS, STAB_MILLISECONDS, STACK_MILLISECONDS, WALK_MILLISECONDS,
} from "./the-vault-ops.js";
import { ANTUMBRA, PENUMBRA, SYMBOL_IDS, SYMBOL_NAMES } from "./the-vault-symbols.js";
import { HINT_CODES, viewFor } from "./the-vault-view.js";

export {
  advanceTo, ANTUMBRA, AUTO_START_MILLISECONDS, autoAction, BREAK_MILLISECONDS, DOWN_MILLISECONDS, ESSENCE_GROUND_MILLISECONDS,
  ESSENCE_STACKS, EYE_HITS, FIRST_EYE_SOLO_MILLISECONDS, FIRST_EYE_TEAM_MILLISECONDS, HINT_CODES, IDLE_DROP_MILLISECONDS, KNIGHT_GAP_MILLISECONDS,
  KNIGHT_HITS, KNIGHT_WALK_MILLISECONDS, MIN_ACTION_GAP_MILLISECONDS, MIN_SHOT_GAP_MILLISECONDS, NEXT_EYE_MILLISECONDS,
  PENUMBRA, PLACE_NAMES, ROUND_COUNT, ROUND_MILLISECONDS, SIT_OUT_MILLISECONDS, STAB_MILLISECONDS, STACK_MILLISECONDS, SYMBOL_IDS,
  SYMBOL_NAMES, viewFor, WALK_MILLISECONDS,
};

export const THE_VAULT_ID = "the-vault";

// How much later than its own stamp a round's "go" may be logged (it is read just before it is acted).
const GO_STAMP_SKEW_MILLISECONDS = 250;
// How much later than its own stamp any move may be logged.
const STAMP_SKEW_MILLISECONDS = 1000;

// A place's name for a replay caption.
function placeName(place) {
  return PLACE_NAMES[place];
}

// A short caption for a move, for the replay ("Ran to Trees").
export function describeAction(action) {
  if (action === null || typeof action !== "object") {
    return "A move";
  }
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
  if (kind === "move") {
    return `Ran to ${placeName(action.p)}`;
  }
  if (kind === "hit") {
    if (action.n === 0) {
      return "Shot the Eye of Riven";
    }
    return "Shot a Might of Riven";
  }
  if (kind === "take") {
    return "Picked up the Taken Essence";
  }
  if (kind === "use") {
    return "Used the essence on the plate";
  }
  if (kind === "mark") {
    if (action.s === PENUMBRA) {
      return `Marked ${placeName(action.p)} as Penumbra`;
    }
    if (action.s === ANTUMBRA) {
      return `Marked ${placeName(action.p)} as Antumbra`;
    }
    return `Cleared the mark on ${placeName(action.p)}`;
  }
  if (kind === "call") {
    return `Called out ${SYMBOL_NAMES[action.n]}`;
  }
  return "A move";
}

// The score of a round: its base from the rules (0 to 1000), 0 for a round not played.
function turnOutcome(state, round) {
  const result = state.results[round];
  if (result === null || result === undefined) {
    return { base: 0 };
  }
  return { base: result.b };
}

// The server's extra check on a log. It holds each move's own clock stamp against the
// time the log recorded it, and refuses co-op help in a ranked run. Returns null or
// { code, message }:
//   coop      a team's context, or a "bot" move: a ranked run is solo
//   stamp     a move's `t` is later than its log time, or more than a second earlier, or a
//             "go" logged more than GO_STAMP_SKEW_MILLISECONDS after its `t` (a round's score
//             is timed from the log, but its walks and knights run from `t`, so a late "go"
//             would take time off the round while the game played out the same)
//   too_fast  two moves, or two shots, recorded less than half their smallest gap apart, so
//             the stamps cannot have been spread out while the moves came in together
export function checkStampedLog(traceResult) {
  const firstState = traceResult.frames[0].state;
  if (firstState.fixed.isTeam) {
    return { code: "coop", message: "Ranked runs are played alone." };
  }
  const clockProblem = { code: "stamp", message: "That game's clock doesn't add up." };
  const speedProblem = { code: "too_fast", message: "Those moves came in faster than anyone could make them." };
  let lastMoveTime = null;
  let lastShotTime = null;
  for (const frame of traceResult.frames) {
    if (frame.kind !== "a") {
      continue;
    }
    const logTime = frame.entry[0];
    const action = frame.entry[2];
    if (action.k === "bot") {
      return { code: "coop", message: "Ranked runs are played alone." };
    }
    if (!Number.isInteger(action.t) || action.t > logTime || action.t < logTime - STAMP_SKEW_MILLISECONDS) {
      return clockProblem;
    }
    if (action.k === "go" && logTime - action.t > GO_STAMP_SKEW_MILLISECONDS) {
      return clockProblem;
    }
    if (action.k === "w") {
      continue;
    }
    if (lastMoveTime !== null && logTime - lastMoveTime < MIN_ACTION_GAP_MILLISECONDS / 2) {
      return speedProblem;
    }
    lastMoveTime = logTime;
    if (action.k === "hit") {
      if (lastShotTime !== null && logTime - lastShotTime < MIN_SHOT_GAP_MILLISECONDS / 2) {
        return speedProblem;
      }
      lastShotTime = logTime;
    }
  }
  return null;
}

const theVault = {
  id: THE_VAULT_ID,
  code: "TV",
  title: "The Vault",
  blurb: "Match the symbols, run the right essence home and open Last Wish's vault.",
  art: "/images/games/the-vault.webp",
  rulesVersion: 1,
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
  turnOutcome,
  isOver(state) {
    return state.phase === "done";
  },
  isTurnOpen(state) {
    return state.phase === "play";
  },
  canUndo() {
    return false;
  },
  describeAction,
  coop: {
    maxPlayers: MAX_PLAYERS,
    guardianCount: MAX_PLAYERS,
    // The moves a player may send. "w" (time) and "bot" (a leaver) are written by the host only.
    allowedKinds: ["go", "move", "hit", "take", "use", "mark", "call"],
    // The context for a party: how many people play and their names, in seat order.
    contextFor(names) {
      return { h: names.length, n: names };
    },
    // The context as it leaves this device in a shared replay or score link: without
    // the names, so the players become "Guardian 1", "Guardian 2" and so on.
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

export { theVault };
export default theVault;

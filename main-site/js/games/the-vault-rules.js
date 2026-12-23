// The Vault's rules over time: bringing a state up to a moment (walks end, Eyes come,
// knights stab, bots step), deciding whether a move is legal, and applying it. The
// engine calls validAction and apply for every move in the log, on the browser and
// on the server, so everything here is pure.
//
// The stored action format (logs keep it forever). Every action holds:
//   k  the kind:  "go" start the round, "w" time moved the game on (written by autoAction),
//      "bot" (co-op host) a person left and a bot plays them, "move" walk to a place,
//      "hit" shoot, "take" pick up the essence, "use" use it on the plate you stand on,
//      "mark" note what a plate needs, "call" call out your middle symbol (teams)
//   t  the game time of the move in whole milliseconds (read just before it is acted)
//   g  the seat (0 to 2) that made it
// and, depending on the kind:
//   p  a place, 0 Stairs, 1 Trees, 2 Rocks (move, mark)
//   s  "P" Penumbra, "A" Antumbra or "N" to clear the note (mark)
//   n  hit: 0 for the Eye, otherwise the knight's id; call: a symbol, 0 to 15
//   h  the seat that a bot takes over (bot)

import { runBotStep } from "./the-vault-bots.js";
import {
  arrive, AUTO_START_MILLISECONDS, cloneState, comeBack, dropIdle, essenceDeathAt, idleDropAt, isHuman, isIndex, loseCarried, loseOnGround,
  MAX_ACTION_TIME_MILLISECONDS, MIN_ACTION_GAP_MILLISECONDS, performAction, raiseEye, wipeRound,
} from "./the-vault-ops.js";

// The keys each kind holds besides k, t and g.
const ACTION_KEYS = {
  go: [], w: [], bot: ["h"], move: ["p"], hit: ["n"], take: [], use: [], mark: ["p", "s"], call: ["n"],
};

// Everything that is due some time in a live round, as { time, rank, run }. Where two
// are due at the same moment the lower rank goes first: wipes, then what the room does,
// then the bots, each by its number.
function dueItems(state) {
  const items = [];
  const add = (time, rank, run) => {
    if (time !== null) {
      items.push({ time, rank, run });
    }
  };
  add(state.endsAt, 0, (time) => {
    wipeRound(state, "timer", time);
  });
  for (const knight of state.knights) {
    if (knight.hasStabbed) {
      add(knight.wipeAt, 1, (time) => {
        wipeRound(state, "stab", time);
      });
    } else {
      add(knight.arriveAt, 2, () => {
        knight.hasStabbed = true;
        state.stabCount += 1;
      });
    }
  }
  state.guardians.forEach((guardian, seat) => {
    add(essenceDeathAt(state, seat), 3, (time) => {
      loseCarried(state, seat, time);
    });
    add(idleDropAt(state, seat), 4, (time) => {
      dropIdle(state, seat, time);
    });
    add(guardian.arriveAt, 5, (time) => {
      arrive(state, seat, time);
    });
    add(guardian.backAt, 6, () => {
      comeBack(state, seat);
    });
  });
  if (state.essence !== null) {
    add(state.essence.goneAt, 7, (time) => {
      loseOnGround(state, time);
    });
  }
  add(state.eyeDueAt, 8, (time) => {
    raiseEye(state, time);
  });
  state.botAt.forEach((time, seat) => {
    if (!isHuman(state, seat)) {
      add(time, 9 + seat, (stepTime) => {
        runBotStep(state, seat, stepTime);
      });
    }
  });
  return items;
}

// Brings a state forward to `time`, doing everything that falls due on the way, in
// order. Changes the state it is given.
function runUntil(state, time) {
  while (state.phase === "play") {
    let next = null;
    for (const item of dueItems(state)) {
      if (next === null || item.time < next.time || (item.time === next.time && item.rank < next.rank)) {
        next = item;
      }
    }
    if (next === null || next.time > time) {
      break;
    }
    // Knights that set off by now must count as out for whatever happens next.
    state.t = Math.max(state.t, next.time);
    next.run(next.time);
  }
  state.t = Math.max(state.t, time);
}

let lastAdvance = { state: null, time: -1, result: null };

// The state as it is at `time` (never earlier than the state's own time). Returns a new
// state; the one given is not changed. The last answer is remembered, because the
// view, validAction and apply often ask for the same one.
export function advanceTo(state, time) {
  const target = Math.max(time, state.t);
  if (lastAdvance.state === state && lastAdvance.time === target) {
    return lastAdvance.result;
  }
  const copy = cloneState(state);
  runUntil(copy, target);
  lastAdvance = { state, time: target, result: copy };
  return copy;
}

let lastTry = { state: null, text: "", result: null };

// The state after a move, or null when the move is not legal. The last answer is
// remembered, because validAction and apply both ask.
function tryAction(state, action) {
  const text = JSON.stringify(action);
  if (lastTry.state === state && lastTry.text === text) {
    return lastTry.result;
  }
  const advanced = advanceTo(state, action.t);
  let result = null;
  if (action.k === "w") {
    // Only time that ended the round may be written down.
    if (state.phase === "play" && advanced.phase !== "play") {
      result = advanced;
    }
  } else {
    const copy = cloneState(advanced);
    if (performAction(copy, action.g, action, action.t)) {
      copy.lastMoveAt[action.g] = action.t;
      result = copy;
    }
  }
  lastTry = { state, text, result };
  return result;
}

// Whether the action has exactly the keys its kind needs, and nothing else, each holding
// a number or a text (never a list or an object, however deep).
function hasExactKeys(action) {
  if (!Object.hasOwn(ACTION_KEYS, action.k)) {
    return false;
  }
  const wanted = ["k", "t", "g", ...ACTION_KEYS[action.k]];
  return Object.keys(action).length === wanted.length && wanted.every((key) => {
    return Object.hasOwn(action, key) && (typeof action[key] === "number" || typeof action[key] === "string");
  });
}

// Whether a seat may be stamped on this kind of action: a person's, or any seat for the
// two the host writes by itself ("w" and "go") once nobody is left.
function isSeatAllowed(state, action) {
  if (!isIndex(action.g, state.fixed.seatCount)) {
    return false;
  }
  if (isHuman(state, action.g)) {
    return true;
  }
  return state.humans.length === 0 && (action.k === "w" || action.k === "go");
}

// Whether a move is legal now: well formed, stamped, from a person, not too soon after
// their last move, and allowed by the rules at that moment.
export function validAction(state, action) {
  if (action === null || typeof action !== "object" || Array.isArray(action) || typeof action.k !== "string") {
    return false;
  }
  if (state.phase === "done" || !hasExactKeys(action) || !isSeatAllowed(state, action)) {
    return false;
  }
  if (!Number.isInteger(action.t) || action.t < state.t || action.t > MAX_ACTION_TIME_MILLISECONDS) {
    return false;
  }
  const lastTime = state.lastMoveAt[action.g];
  if (action.k !== "w" && action.k !== "bot" && lastTime !== null && action.t - lastTime < MIN_ACTION_GAP_MILLISECONDS) {
    return false;
  }
  return tryAction(state, action) !== null;
}

// The state after a legal move. A move that is not legal changes nothing.
export function apply(state, action) {
  if (!validAction(state, action)) {
    return state;
  }
  return tryAction(state, action);
}

// The move the play page should make on its own at `time` (it checks about every 200 ms),
// or null. "w" when time ended the round (a wipe, or a bot's last cleanse), and "go"
// when the wait after a won round is over. The very first "go" is the Start button.
export function autoAction(state, time) {
  if (time < state.t) {
    return null;
  }
  let seat = 0;
  if (state.humans.length > 0) {
    seat = state.humans[0];
  }
  if (state.phase === "intro" && state.round > 0 && time >= state.phaseAt + AUTO_START_MILLISECONDS) {
    return { k: "go", t: time, g: seat };
  }
  if (state.phase === "play" && advanceTo(state, time).phase !== "play") {
    return { k: "w", t: time, g: seat };
  }
  return null;
}

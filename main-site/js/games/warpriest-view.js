// What one guardian may see of a Warpriest game: the only thing a screen draws.
// viewFor(state, guardian, time) brings the game up to `time` and returns plain
// JSON holding ONLY what that guardian could see in the raid. In a co-op party
// the host sends each player only their own view. It never holds:
//   - the plate order, or which monolith glows, except what shows from the plate
//     this guardian stands on (read.sees)
//   - the Brand's time left, unless this guardian has the Brand. The holder has
//     to call it out, as in the raid
//   - where the next Blightguard will come, the sides of later rounds, or the seed
//
// Shape of a view (v is 1; a screen should ignore fields it does not know):
//   v, you, t, round (0..3), rounds (4), phase (see warpriest-ops.js),
//   timer      null | { endsAt, kind: "clear"|"read"|"oculus"|"break"|"brand" }
//   boss       { health, fullHealth, gate }     gate: where this round's damage stops (0 in the last stand)
//   monoliths  [{ isSpent }] left, middle, right
//   guardians  [{ name, colour, isHuman, isAway (a person who stands still, so a bot stands in), isYou, isAlive, side, to,
//              arriveAt, isOnPlate, hiddenAt, hasBrand, hasClaimer }]
//   foes       null | [{ index, side, kind: "wizard"|"knight", hits }]
//   read       null | { heldSides, isStarted, fails, failsLeft, opensAt, sees: null | [{ side, isLit }], plateBlock }
//   damage     null | { holder, endsAt (null unless you hold it), claims, claimsLeft, guard: null | { side, hits },
//              claimerAt: null | side, isInAura, canTake, isClaimCalled: a bot said it's about to take the Brand }
//   calls      [{ from, words (0..5, see warpriest-rules.js), at }]
//   news       [{ code (one of NEWS_CODES), guardian, side, from: who the Brand is taken from or null, at }]
//   hint       null or one of HINT_CODES
//   result     null until the run is over: { isWon, rounds: [{ outcome, base, reason }] }

import { GUARDIAN_COLOURS } from "./verity-looks.js";
import {
  canTakeBrand, CLAIMS_PER_ROUND, damageGate, FULL_HEALTH, isDefeated, isHuman, isInAura, isKnight, MAX_READING_FAILS, MIDDLE,
  monolithsLeft, plateBlockOf, ROUND_COUNT, SIDE_COUNT, visibleGlows,
} from "./warpriest-ops.js";
import { advanceTo } from "./warpriest-rules.js";

// Every code the news can hold (the screen writes a line and picks a sound for each).
export const NEWS_CODES = [
  "roundStarted", "readingOpen", "sequenceStarted", "plateHeld", "readingFailed", "worthy", "guard", "claimerDropped",
  "claimerTaken", "claimSoon", "brandTaken", "brandBurnt", "oculus", "survived", "defeated", "wiped",
];

// Every reason a plate can't be stepped on.
export const PLATE_BLOCK_CODES = ["notNow", "wait", "alreadyOn", "middleFirst", "readerOn"];

// Every hint (the screen writes one friendly line for each).
export const HINT_CODES = [
  "start", "shootFoes", "readMiddle", "waitForReader", "callIt", "stepOff", "holdPlate", "workItOut", "lastPlate", "waitForPlates",
  "shootBoss", "holdBrand", "claimerComing", "holdStill", "lastBrand", "goToGuard", "shootGuard", "grabClaimer", "bringClaimer", "takeBrand", "backToAura",
  "running", "hide", "stayHidden", "noCover", "down", "nextRound",
];

// Everybody in the room: where they are and what they carry, which anyone can see.
function guardiansView(state, you) {
  return state.guardians.map((member, guardian) => {
    let hiddenAt = null;
    if (member.hidden >= 0) {
      hiddenAt = member.hidden;
    }
    return {
      name: state.fixed.names[guardian],
      colour: GUARDIAN_COLOURS[guardian],
      isHuman: isHuman(state, guardian),
      isAway: state.isAway[guardian],
      isYou: guardian === you,
      isAlive: member.isAlive,
      side: member.side,
      to: member.to,
      arriveAt: member.arriveAt,
      isOnPlate: member.plate !== null,
      hiddenAt,
      hasBrand: state.brand !== null && state.brand.holder === guardian,
      hasClaimer: member.hasClaimer,
    };
  });
}

// The enemies of the clear phase.
function foesView(state) {
  if (state.foes === null) {
    return null;
  }
  return state.foes.map((hits, index) => {
    let kind = "wizard";
    if (isKnight(index)) {
      kind = "knight";
    }
    return { index, side: Math.floor(index / SIDE_COUNT), kind, hits };
  });
}

// The reading, with only the glows this guardian can see from their plate.
function readView(state, guardian) {
  const read = state.read;
  if (read === null) {
    return null;
  }
  return {
    heldSides: read.held.slice(),
    isStarted: read.isStarted,
    fails: read.fails,
    failsLeft: MAX_READING_FAILS - read.fails,
    opensAt: read.openAt,
    sees: visibleGlows(state, guardian),
    plateBlock: plateBlockOf(state, guardian),
  };
}

// The Brand, the Blightguard and the Brand Claimer.
function damageView(state, guardian) {
  if (state.phase !== "damage") {
    return null;
  }
  const isHolder = state.brand.holder === guardian;
  let endsAt = null;
  if (isHolder) {
    endsAt = state.brand.endsAt;
  }
  let guard = null;
  if (state.guard !== null) {
    guard = { side: state.guard.side, hits: state.guard.hits };
  }
  return {
    holder: state.brand.holder,
    endsAt,
    claims: state.brand.claims,
    claimsLeft: CLAIMS_PER_ROUND - state.brand.claims,
    guard,
    claimerAt: state.floor,
    isInAura: isInAura(state, guardian),
    canTake: canTakeBrand(state, guardian),
    isClaimCalled: state.brand.isClaimCalled,
  };
}

// The timer to draw: the phase's own, or the Brand's for its holder.
function timerView(state, guardian) {
  if (state.phase === "damage") {
    if (state.brand.holder === guardian) {
      return { endsAt: state.brand.endsAt, kind: "brand" };
    }
    return null;
  }
  if (state.endsAt === null) {
    return null;
  }
  return { endsAt: state.endsAt, kind: state.phase };
}

// The hint while the plates are read. It never says which plate is next, only what to do.
function readHint(state, guardian) {
  const member = state.guardians[guardian];
  const block = plateBlockOf(state, guardian);
  const hasCalled = state.calls.some((call) => {
    return call.f === guardian && call.s === state.read.held.length;
  });
  if (member.plate === "read") {
    if (hasCalled) {
      return "stepOff";
    }
    return "callIt";
  }
  if (state.read.held.length === SIDE_COUNT - 1 && member.plate === null) {
    return "lastPlate";
  }
  if (member.plate === "held") {
    if (hasCalled || state.read.held.length === SIDE_COUNT - 1) {
      return "holdPlate";
    }
    return "callIt";
  }
  if (!state.read.isStarted) {
    if (block === "middleFirst") {
      return "waitForReader";
    }
    return "readMiddle";
  }
  if (block !== null) {
    return "waitForPlates";
  }
  // They read, stepped off and told nobody: the bots can't start until it's called.
  if (state.read.held.length === 0 && member.side === MIDDLE && state.calls.length === 0) {
    return "callIt";
  }
  return "workItOut";
}

// The hint while the Warpriest can be hurt.
function damageHint(state, guardian) {
  const member = state.guardians[guardian];
  if (state.brand.holder === guardian) {
    if (state.brand.claims === CLAIMS_PER_ROUND) {
      return "lastBrand";
    }
    const isClaimerHere = state.guardians.some((other, index) => {
      return canTakeBrand(state, index);
    });
    if (isClaimerHere) {
      return "holdStill";
    }
    const isClaimerComing = state.guardians.some((other) => {
      return other.hasClaimer;
    });
    if (isClaimerComing) {
      return "claimerComing";
    }
    return "holdBrand";
  }
  if (canTakeBrand(state, guardian)) {
    return "takeBrand";
  }
  if (member.hasClaimer) {
    return "bringClaimer";
  }
  if (state.floor === member.side) {
    return "grabClaimer";
  }
  if (state.guard !== null && state.guard.side === member.side) {
    return "shootGuard";
  }
  const isClaimerCarried = state.guardians.some((other) => {
    return other.hasClaimer;
  });
  if (!isClaimerCarried && (state.guard !== null || state.floor !== null)) {
    return "goToGuard";
  }
  if (isInAura(state, guardian)) {
    return "shootBoss";
  }
  return "backToAura";
}

// The one hint for this guardian now, or null.
function hintFor(state, guardian) {
  const member = state.guardians[guardian];
  if (state.phase === "done") {
    return null;
  }
  if (state.phase === "intro") {
    return "start";
  }
  if (state.phase === "break") {
    return "nextRound";
  }
  if (!member.isAlive) {
    return "down";
  }
  if (state.phase === "clear") {
    return "shootFoes";
  }
  if (state.phase === "read") {
    return readHint(state, guardian);
  }
  if (state.phase === "oculus") {
    if (member.hidden >= 0 || member.hideAt !== null) {
      return "stayHidden";
    }
    if (monolithsLeft(state).length === 0) {
      return "noCover";
    }
    return "hide";
  }
  if (member.arriveAt !== null) {
    return "running";
  }
  return damageHint(state, guardian);
}

// How the run went, once it is over.
function resultView(state) {
  if (state.phase !== "done") {
    return null;
  }
  const rounds = state.results.map((entry) => {
    if (entry === null) {
      return { outcome: null, base: 0, reason: null };
    }
    return { outcome: entry.o, base: entry.b, reason: entry.r };
  });
  return { isWon: isDefeated(state), rounds };
}

// The whole view for one guardian at `time`.
export function viewFor(state, guardian, time) {
  const current = advanceTo(state, time);
  const shownRound = Math.min(current.round, ROUND_COUNT - 1);
  return {
    v: 1,
    you: guardian,
    t: current.t,
    round: shownRound,
    rounds: ROUND_COUNT,
    phase: current.phase,
    timer: timerView(current, guardian),
    boss: { health: current.health, fullHealth: FULL_HEALTH, gate: damageGate(current) },
    monoliths: current.spent.map((isSpent) => {
      return { isSpent };
    }),
    guardians: guardiansView(current, guardian),
    foes: foesView(current),
    read: readView(current, guardian),
    damage: damageView(current, guardian),
    calls: current.calls.map((call) => {
      return { from: call.f, words: call.n, at: call.a };
    }),
    news: current.news.map((entry) => {
      let from = null;
      if (entry.f !== undefined) {
        from = entry.f;
      }
      return { code: entry.c, guardian: entry.g, side: entry.s, from, at: entry.a };
    }),
    hint: hintFor(current, guardian),
    result: resultView(current),
  };
}

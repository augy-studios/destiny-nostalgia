// What one guardian may see of The Vault: the only thing a screen draws.
// viewFor(state, seat, time) brings the game up to `time` and returns plain JSON (a
// few KB) holding ONLY what that guardian could see in the raid. It never holds the
// seed, the symbols of a plate they are not standing on, which essence a plate needs,
// what essence is lying on the ground or in a teammate's hands, or where the next
// Eye and knights will come from. In a co-op party the host sends each player only
// their own view.
//
// Shape of a view (v is 1; a screen should ignore fields it does not know). Every time
// is game milliseconds; the only field that changes with the clock alone is t:
//   v, you, t, isTeam, round (0..2), rounds (3), phase ("intro"|"play"|"done"),
//   outcome (null|"won"|"wipe"), wipeReason (null|"timer"|"stab"), endsAt, beams (0..3),
//   canStartAt, autoStartAt   between rounds: when "go" is allowed, when it comes by itself
//   place   { at, to, arriveAt, walkMilliseconds, backAt }  backAt is set while you are down
//   carrying  null | { kind: "P"|"A", pickedAt, stackMilliseconds, diesAt, dropsAt }: dropsAt is when you
//             drop it if you make no move (teams only, else null)
//   canCarry  whether you may pick an essence up at all
//   lock    null | { left, middle, right }: symbol numbers, only on your feet at a plate
//   places  per place null (out of sight) or { isOpen, eye, hasEssence, essenceGoneAt, knights }:
//           eye null | { hits, mostHits, upAt }, knights [{ id, hits, mostHits, spawnAt, arriveAt, wipeAt, hasStabbed }]
//   essenceAt null | the place where essence lies: whoever beat the Eye tells the team
//   isEssenceDropped  whether that one has been held before and was dropped
//   radar   per place, whether an enemy is there; stabs: per plate, when its stab wipes, or null
//   cleansed, marks ("P"|"A"|null), blown ("P"|"A"|null): per plate, what the team knows
//   calls   [{ from, plate, symbol, at }]
//   guardians [{ name, isHuman, isYou, at, to, arriveAt, isDown, isCarrying, hasCleansed }]
//   wrongCount, lostCount, stabCount
//   hint    null or one of HINT_CODES
//   results per round null | { outcome, base, reason, wrong, lost, stabs, cleansed }
//   answers null until the run is over, then the last round's plates as { left, middle, right, need }

import {
  AUTO_START_MILLISECONDS, BREAK_MILLISECONDS, canCarry, ESSENCE_STACKS, EYE_HITS, idleDropAt, isStanding, KNIGHT_HITS, knightsOut, openRoom,
  PLACE_COUNT, ROUND_COUNT, roundData, roundIndex, STACK_MILLISECONDS, WALK_MILLISECONDS,
} from "./the-vault-ops.js";
import { advanceTo } from "./the-vault-rules.js";

// Every code the view's hint can hold (the screen writes one friendly line each).
export const HINT_CODES = [
  "start", "getUp", "stopStab", "shootKnight", "chooseEssence", "cleanse", "shootEye", "takeEssence", "readPlates",
  "callMiddle", "fetchEssence", "yourRun", "goToRed", "satOut", "markPlates", "watchRadar",
];

// The hits an enemy starts with, for its health bar.
function mostHits(state, hits) {
  if (state.fixed.isTeam) {
    return hits.team;
  }
  return hits.solo;
}

// The places a guardian can see: the one they stand at, or both ends of a walk. None while down.
function visiblePlaces(guardian) {
  if (guardian.backAt !== null) {
    return [];
  }
  if (guardian.to !== null) {
    return [guardian.at, guardian.to];
  }
  return [guardian.at];
}

// What there is to see at one place.
function placeView(state, place) {
  let eye = null;
  if (state.eye !== null && state.eye.room === place) {
    eye = { hits: state.eye.hits, mostHits: mostHits(state, EYE_HITS), upAt: state.eye.upAt };
  }
  const hasEssence = state.essence !== null && state.essence.room === place;
  let essenceGoneAt = null;
  if (hasEssence) {
    essenceGoneAt = state.essence.goneAt;
  }
  const knights = knightsOut(state).filter((knight) => {
    return knight.room === place;
  }).map((knight) => {
    return {
      id: knight.id, hits: knight.hits, mostHits: mostHits(state, KNIGHT_HITS), spawnAt: knight.spawnAt,
      arriveAt: knight.arriveAt, wipeAt: knight.wipeAt, hasStabbed: knight.hasStabbed,
    };
  });
  return { isOpen: openRoom(state) === place, eye, hasEssence, essenceGoneAt, knights };
}

// Whether anything on the radar is at a place.
function hasEnemy(state, place) {
  const hasEye = state.eye !== null && state.eye.room === place;
  return hasEye || knightsOut(state).some((knight) => {
    return knight.room === place;
  });
}

// When the first stab at a plate wipes the team, or null. Everybody is told where a sword is in.
function stabAt(state, place) {
  const times = state.knights.filter((knight) => {
    return knight.hasStabbed && knight.room === place;
  }).map((knight) => {
    return knight.wipeAt;
  });
  if (times.length === 0) {
    return null;
  }
  return Math.min(...times);
}

// Whether every other guardian has done their run, so the next essence is this one's to take.
function isLastRunner(view) {
  return view.isTeam && view.canCarry && view.guardians.every((guardian) => {
    return guardian.isYou || guardian.hasCleansed;
  });
}

// Whether an enemy shows on the radar at a place where no guardian stands or is heading.
function hasUnwatchedEnemy(view) {
  return view.radar.some((isEnemyThere, place) => {
    return isEnemyThere && !view.guardians.some((guardian) => {
      if (guardian.isDown) {
        return false;
      }
      if (guardian.to !== null) {
        return guardian.to === place;
      }
      return guardian.at === place;
    });
  });
}

// What the guardian could usefully do next. It is worked out from things in their own
// view, so it never gives anything away.
function hintFor(state, seat, view) {
  if (view.phase === "intro") {
    return "start";
  }
  if (view.phase === "done") {
    return null;
  }
  const guardian = state.guardians[seat];
  if (guardian.backAt !== null) {
    return "getUp";
  }
  if (view.stabs.some((time) => {
    return time !== null;
  })) {
    return "stopStab";
  }
  let here = null;
  if (isStanding(guardian)) {
    here = view.places[guardian.at];
  }
  if (here !== null && here.knights.length > 0) {
    return "shootKnight";
  }
  if (view.carrying !== null) {
    if (here !== null && !view.cleansed[guardian.at] && view.marks[guardian.at] === view.carrying.kind) {
      return "cleanse";
    }
    return "chooseEssence";
  }
  if (here !== null && here.eye !== null) {
    return "shootEye";
  }
  if (here !== null && here.hasEssence && view.canCarry) {
    return "takeEssence";
  }
  if (!view.isTeam && guardian.seen.includes(false)) {
    return "readPlates";
  }
  const hasCalled = view.calls.some((call) => {
    return call.from === seat;
  });
  if (view.isTeam && !hasCalled) {
    return "callMiddle";
  }
  if (view.essenceAt !== null && view.canCarry) {
    return "fetchEssence";
  }
  if (view.radar.includes(true) && isLastRunner(view)) {
    return "yourRun";
  }
  if (hasUnwatchedEnemy(view)) {
    return "goToRed";
  }
  if (view.marks.some((mark, plate) => {
    return mark === null && !view.cleansed[plate];
  })) {
    return "markPlates";
  }
  if (!view.canCarry) {
    return "satOut";
  }
  return "watchRadar";
}

// The rounds so far, in the form a screen reads.
function resultsView(state) {
  return state.results.map((result) => {
    if (result === null) {
      return null;
    }
    return {
      outcome: result.o, base: result.b, reason: result.r, wrong: result.x, lost: result.l, stabs: result.s, cleansed: result.c,
    };
  });
}

// The view for one seat at a game time.
export function viewFor(givenState, seat, time) {
  const state = advanceTo(givenState, time);
  const data = roundData(state);
  const guardian = state.guardians[seat];
  const isPlaying = state.phase === "play";
  let outcome = null;
  let wipeReason = null;
  let answers = null;
  if (state.phase === "done") {
    const last = state.results[roundIndex(state)];
    outcome = last.o;
    wipeReason = last.r;
    answers = data.locks.map((lock, plate) => {
      return { left: lock.l, middle: lock.m, right: lock.r, need: data.needs[plate] };
    });
  }
  let canStartAt = null;
  let autoStartAt = null;
  if (state.phase === "intro") {
    canStartAt = state.phaseAt;
    if (state.round > 0) {
      canStartAt = state.phaseAt + BREAK_MILLISECONDS;
      autoStartAt = state.phaseAt + AUTO_START_MILLISECONDS;
    }
  }
  let carrying = null;
  if (guardian.kind !== null) {
    const stackMilliseconds = STACK_MILLISECONDS[roundIndex(state)];
    carrying = {
      kind: guardian.kind, pickedAt: guardian.pickedAt, stackMilliseconds, diesAt: guardian.pickedAt + ESSENCE_STACKS * stackMilliseconds,
      dropsAt: idleDropAt(state, seat),
    };
  }
  let lock = null;
  if (isPlaying && isStanding(guardian)) {
    const own = data.locks[guardian.at];
    lock = { left: own.l, middle: own.m, right: own.r };
  }
  let essenceAt = null;
  if (state.essence !== null) {
    essenceAt = state.essence.room;
  }
  const seenNow = visiblePlaces(guardian);
  const places = [];
  const radar = [];
  const stabs = [];
  for (let place = 0; place < PLACE_COUNT; place += 1) {
    let shown = null;
    if (isPlaying && seenNow.includes(place)) {
      shown = placeView(state, place);
    }
    places.push(shown);
    radar.push(hasEnemy(state, place));
    stabs.push(stabAt(state, place));
  }
  const view = {
    v: 1,
    you: seat,
    t: state.t,
    isTeam: state.fixed.isTeam,
    round: roundIndex(state),
    rounds: ROUND_COUNT,
    phase: state.phase,
    outcome,
    wipeReason,
    endsAt: state.endsAt,
    beams: state.round,
    canStartAt,
    autoStartAt,
    place: { at: guardian.at, to: guardian.to, arriveAt: guardian.arriveAt, walkMilliseconds: WALK_MILLISECONDS, backAt: guardian.backAt },
    carrying,
    canCarry: canCarry(state, seat),
    lock,
    places,
    essenceAt,
    isEssenceDropped: state.essence !== null && state.essence.kind !== null,
    radar,
    stabs,
    cleansed: state.cleansed.slice(),
    marks: state.marks.slice(),
    blown: state.blown.slice(),
    calls: state.calls.map((call) => {
      return { from: call.f, plate: call.p, symbol: call.n, at: call.a };
    }),
    guardians: state.guardians.map((other, index) => {
      return {
        name: state.fixed.names[index],
        isHuman: state.humans.includes(index),
        isYou: index === seat,
        at: other.at,
        to: other.to,
        arriveAt: other.arriveAt,
        isDown: other.backAt !== null,
        isCarrying: other.kind !== null,
        hasCleansed: other.hasCleansed,
      };
    }),
    wrongCount: state.wrongCount,
    lostCount: state.lostCount,
    stabCount: state.stabCount,
    results: resultsView(state),
    answers,
  };
  view.hint = hintFor(state, seat, view);
  return view;
}

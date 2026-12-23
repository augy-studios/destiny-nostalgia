// What one player may see of Shuro Chi: the only thing a screen draws.
// viewFor(state, seat, time) returns plain JSON. It never holds the seed, a picture that
// isn't lit yet, or (on the second puzzle floor) which plates are used up.
//
// Shape of a view (a screen should ignore fields it does not know):
//   v, you, t, isParty, floor (0 to 2), floors, foeName, phase, startsAt (in the break),
//   song null | { left, endsAt, full, isQuick }   (left at the moment t; quick runs at twice the pace)
//   seats [{ name, isHuman, isYou, isAway }],   (isAway: a person who stands still, so a bot stands in)
//   guardians [{ guardian, name, isYours, plate null|0 to 8, burnsAt, isRight, dazedUntil, used null|[plates] }],
//   fight (0 or 1), foes [{ foe, name, hitsLeft }], isEssenceReady, essenceAt (yours),
//   prisms [{ prism, guardian null|number, isYours, burnsAt, target }],
//   damage null | { hits, mostHits, endsAt, isInterrupted, canUseEssence },
//   puzzle null | { picture (0 to 2: left, middle, right), pictures, symbol, missing [pieces],
//                   filled [pieces that somebody stands for], openAt, phalanx null|{ slamsAt } }
//   bars { left, full }, slips, lastEvent null | { kind, guardian, plate, at },
//   readyAt, hint, results (per finished floor), isFreed (at the end)
// Pieces are numbered facing the picture, plates facing the middle one: see plateForPiece.

import {
  BAR_COUNT, canUseEssence, currentPicture, EYE_OF_RIVEN, hitsNeeded, isLive, isPresent, levelOf, PICTURE_COUNT, plateForPiece, planPlates, ROUND_COUNT,
  SMALL_FOE_COUNT, songEndsAt, songLeft, wantedPlates,
} from "./shuro-chi-ops.js";
import { advanceTo } from "./shuro-chi-rules.js";

export const HINT_CODES = ["start", "taken", "crystal", "beam", "wait", "fire", "essence", "read", "stand", "hold", "move", "swap", "phalanx", "rest"];

// When less than this is left of her attack, the hint is to interrupt it.
const ESSENCE_HINT_MILLISECONDS = 3500;

// The name of one of the Taken in the fight in play.
function foeName(state, foe) {
  if (foe < SMALL_FOE_COUNT) {
    return levelOf(state).foe;
  }
  if (foe === EYE_OF_RIVEN) {
    return "Eye of Riven";
  }
  if (state.fight === 0) {
    return "Knight";
  }
  return "Ogre";
}

function foesView(state) {
  return state.foes.map((hitsLeft, foe) => {
    return { foe, name: foeName(state, foe), hitsLeft };
  });
}

// Whether a seat plays the Guardian with this number.
function isYours(state, seat, guardian) {
  return !state.fixed.isParty || seat === guardian;
}

// The four Guardians. On the first puzzle floor everybody sees which plates are used up.
function guardiansView(state, seat) {
  const wanted = wantedPlates(state);
  const level = levelOf(state);
  return state.stands.map((stand, guardian) => {
    let name = `Guardian ${guardian + 1}`;
    if (state.fixed.isParty) {
      name = state.fixed.names[guardian];
    }
    const view = {
      guardian, name, isYours: isYours(state, seat, guardian), plate: null, burnsAt: null, isRight: false,
      dazedUntil: state.dazedUntil[guardian], used: null,
    };
    if (stand !== null) {
      view.plate = stand.plate;
      view.burnsAt = stand.since + level.plateBurnMilliseconds;
      view.isRight = wanted.includes(stand.plate);
    }
    if (level.isUsedShown) {
      view.used = [...state.used[guardian]];
    }
    return view;
  });
}

function prismsView(state, seat) {
  return state.prisms.map((holder, prism) => {
    if (holder === null) {
      return { prism, guardian: null, isYours: false, burnsAt: null, target: null };
    }
    return {
      prism,
      guardian: holder.guardian,
      isYours: isYours(state, seat, holder.guardian),
      burnsAt: holder.since + levelOf(state).prismBurnMilliseconds,
      target: holder.target,
    };
  });
}

function damageView(state, seat, time) {
  if (state.damage === null) {
    return null;
  }
  return {
    hits: state.damage.hits,
    mostHits: hitsNeeded(state),
    endsAt: state.damage.endsAt,
    isInterrupted: state.damage.isInterrupted,
    canUseEssence: canUseEssence(state, seat, time),
  };
}

function puzzleView(state) {
  const picture = currentPicture(state);
  if (picture === null) {
    return null;
  }
  const filled = picture.missing.filter((piece) => {
    const plate = plateForPiece(state.pictures, piece);
    return state.stands.some((stand) => {
      return stand !== null && stand.plate === plate;
    });
  });
  return {
    picture: state.pictures,
    pictures: PICTURE_COUNT,
    symbol: picture.symbol,
    missing: picture.missing,
    filled,
    openAt: state.openAt,
    phalanx: state.phalanx,
  };
}

// The advice among the crystals.
function crystalHint(state, seat) {
  const isEveryPlateHeld = state.prisms.every((holder) => {
    return holder !== null;
  });
  const mine = state.prisms.filter((holder) => {
    return holder !== null && isYours(state, seat, holder.guardian);
  });
  const hasBeamToShoot = mine.some((holder) => {
    return holder.target === null;
  });
  if (isEveryPlateHeld && hasBeamToShoot) {
    return "beam";
  }
  if (!isEveryPlateHeld && (mine.length === 0 || !state.fixed.isParty)) {
    return "crystal";
  }
  return "wait";
}

// When the people stand on right plates, but nobody who is left can use the rest: the
// Guardian who should go somewhere else, or null when no one move is enough. Only one is
// asked, so that they don't all move at once.
function whoShouldMove(state) {
  const mover = state.stands.findIndex((stand, guardian) => {
    const isPersons = !state.fixed.isParty || isPresent(state, guardian);
    return stand !== null && isPersons && planPlates(state, guardian) !== null;
  });
  if (mover === -1) {
    return null;
  }
  return mover;
}

// The advice in the puzzle room. "hold" is only for Guardians who all stand right in a
// picture that can still be finished.
function puzzleHint(state, seat, time) {
  if (state.phalanx !== null) {
    return "phalanx";
  }
  const mine = state.stands.filter((stand, guardian) => {
    return isYours(state, seat, guardian);
  });
  const standing = mine.filter((stand) => {
    return stand !== null;
  });
  if (time < state.openAt || (standing.length === 0 && !state.fixed.isParty)) {
    return "read";
  }
  const wanted = wantedPlates(state);
  const isEveryoneRight = standing.every((stand) => {
    return wanted.includes(stand.plate);
  });
  if (!isEveryoneRight) {
    return "move";
  }
  if (planPlates(state) === null) {
    const mover = whoShouldMove(state);
    if (mover === null || isYours(state, seat, mover)) {
      return "swap";
    }
    if (standing.length === 0) {
      return "wait";
    }
  }
  if (standing.length === mine.length) {
    return "hold";
  }
  if (standing.length === 0) {
    return "read";
  }
  return "stand";
}

// The line of advice for this moment, as a code from HINT_CODES, or null.
function hintFor(state, seat, time) {
  if (state.phase === "intro") {
    return "start";
  }
  if (state.phase === "break") {
    return "rest";
  }
  if (state.phase === "adds") {
    return "taken";
  }
  if (state.phase === "prisms") {
    return crystalHint(state, seat);
  }
  if (state.phase === "damage") {
    if (state.damage.endsAt - time < ESSENCE_HINT_MILLISECONDS && canUseEssence(state, seat, time)) {
      return "essence";
    }
    return "fire";
  }
  if (state.phase === "puzzle") {
    return puzzleHint(state, seat, time);
  }
  return null;
}

// The song as a screen counts it down.
function songView(state, time) {
  if (!isLive(state)) {
    return null;
  }
  return {
    left: songLeft(state, time),
    endsAt: songEndsAt(state),
    full: levelOf(state).songMilliseconds,
    isQuick: state.song.isQuick,
  };
}

// The whole view for one seat at `time`.
export function viewFor(state, seat, time) {
  const current = advanceTo(state, time);
  const now = current.t;
  return {
    v: 1,
    you: seat,
    t: now,
    isParty: current.fixed.isParty,
    floor: Math.min(current.round, ROUND_COUNT - 1),
    floors: ROUND_COUNT,
    foeName: levelOf(current).foe,
    phase: current.phase,
    startsAt: current.breakEndsAt,
    song: songView(current, now),
    seats: current.fixed.names.map((name, index) => {
      return { name, isHuman: current.humans.includes(index), isYou: index === seat, isAway: current.isAway[index] };
    }),
    guardians: guardiansView(current, seat),
    fight: current.fight,
    foes: foesView(current),
    isEssenceReady: current.essence,
    essenceAt: current.essenceAt[seat],
    prisms: prismsView(current, seat),
    damage: damageView(current, seat, now),
    puzzle: puzzleView(current),
    bars: { left: BAR_COUNT - current.totalBars - current.bars, full: BAR_COUNT },
    slips: current.slips,
    lastEvent: current.lastEvent,
    readyAt: current.freeAt[seat],
    hint: hintFor(current, seat, now),
    results: current.results,
    isFreed: current.isFreed,
  };
}

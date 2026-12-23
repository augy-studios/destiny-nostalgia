// What one player may see of Hexahedron: the only thing a screen draws.
// viewFor(state, seat, time) returns plain JSON. It never holds the seed or where the
// orb goes next.
//
// Shape of a view (a screen should ignore fields it does not know):
//   v, you, t, isParty, round (0 to 6), rounds, phase,
//   openAt (the room is still turning before it), endsAt (when this side is lost),
//   sides { floor, ceiling, front, back, right, left }: which side is where,
//   walls [{ wall, index, side, pillar "L"|"D"|null, isLit (its cube face), hasOrb, isPrimed, canCleanse }],
//   litFaces [sides whose face of the cube is lit], orb null|"front"|"right"|"back"|"left"|"ceiling",
//   spots [{ spot, isLit, foe null | { index, kind "sniper"|"knight", hits }, motes [kinds],
//            isAimedAt, blastAt }],
//   (before "go" the orb, the smoke and the lit spots are kept back: nobody can study the first side)
//   middleBlastAt null|time, nextLightAt null|time,
//   seats [{ name, isHuman, isYou, spot, carried null | { kind, count, until }, dazedUntil }],
//   motesNeeded, primed null | { wall, seat },
//   echoes null | [{ index, hits (left), mostHits, spot }],
//   flips, slips, lastEvent null | { kind, seat, at }, readyAt, hint, results, isWon (at the end)

import {
  canCleanse, echoHits, LIGHT_STEP_MILLISECONDS, litSpots, MOTES_NEEDED, MOVING_LIGHT_ROUND, orbPlace, pillarOn, ROUND_COUNT, SIDE_COUNT,
  sidesOf, SPOT_COUNT, WALLS,
} from "./hexahedron-ops.js";
import { advanceTo } from "./hexahedron-rules.js";

export const HINT_CODES = ["start", "turning", "sniper", "light", "shadow", "knight", "motes", "cleanse", "ceiling", "middle", "dodge", "echoes"];

// Where the orb is, or null while the game hasn't started.
function shownOrb(state) {
  if (state.phase === "intro") {
    return null;
  }
  return orbPlace(state);
}

// The sides whose face of the cube is lit: the ones the orb has been to.
function litFaces(state) {
  return state.fixed.order.slice(0, Math.min(state.round, SIDE_COUNT));
}

// The four walls: their side, smoke, orb and face of the cube, and whether this seat can
// cleanse them now.
function wallsView(state, seat) {
  const sides = sidesOf(state.frame);
  const faces = litFaces(state);
  const orb = shownOrb(state);
  return WALLS.map((wall, index) => {
    let pillar = null;
    if (state.phase === "side") {
      pillar = pillarOn(state, wall);
    }
    return {
      wall,
      index,
      side: sides[wall],
      pillar,
      isLit: faces.includes(sides[wall]),
      hasOrb: orb === wall,
      isPrimed: state.primed !== null && state.primed.wall === wall,
      canCleanse: canCleanse(state, seat, wall),
    };
  });
}

// The six spots: their light, who of the Taken stands there, the motes on the floor and
// whether a blast is coming.
function spotsView(state, time) {
  let lit = [];
  if (state.phase !== "intro") {
    lit = litSpots(state, time);
  }
  return [...Array(SPOT_COUNT).keys()].map((spot) => {
    const index = state.foes.findIndex((foe) => {
      return foe !== null && foe.spot === spot;
    });
    let foe = null;
    if (index !== -1) {
      foe = { index, kind: state.foes[index].kind, hits: state.foes[index].hits };
    }
    const blast = state.blasts.find((candidate) => {
      return candidate.spot === spot;
    });
    let blastAt = null;
    if (blast !== undefined) {
      blastAt = blast.at;
    }
    return {
      spot,
      isLit: lit.includes(spot),
      foe,
      motes: state.drops.filter((drop) => { return drop.spot === spot; }).map((drop) => { return drop.kind; }),
      isAimedAt: blast !== undefined,
      blastAt,
    };
  });
}

// When a blast lands on the plate in the middle, or null.
function middleBlastAt(state) {
  const blast = state.blasts.find((candidate) => {
    return candidate.spot === null;
  });
  if (blast === undefined) {
    return null;
  }
  return blast.at;
}

// When the light moves on, or null when it stays where it is.
function nextLightAt(state, time) {
  if (state.phase !== "side" || state.round < MOVING_LIGHT_ROUND) {
    return null;
  }
  const steps = Math.max(0, Math.floor((time - state.openAt) / LIGHT_STEP_MILLISECONDS));
  return state.openAt + (steps + 1) * LIGHT_STEP_MILLISECONDS;
}

// The two Centurion Echoes and the hits they have left, or null before they come.
function echoesView(state) {
  if (state.echoes === null) {
    return null;
  }
  return state.echoes.map((echo, index) => {
    return { index, hits: echo.hits, mostHits: echoHits(state), spot: echo.spot };
  });
}

// The kind of mote a seat should gather. With the orb overhead any wall will do: the kind
// they carry already if a wall needs it, and otherwise the front wall's, as the bots do.
function wantedKind(state, seat) {
  const orb = orbPlace(state);
  if (orb !== "ceiling") {
    return pillarOn(state, orb);
  }
  const carried = state.carried[seat];
  if (carried !== null) {
    const isNeeded = WALLS.some((wall) => {
      return pillarOn(state, wall) === carried.kind;
    });
    if (isNeeded) {
      return carried.kind;
    }
  }
  return pillarOn(state, "front");
}

// The advice while a side is being cleansed.
function sideHint(state, seat, time) {
  if (state.primed !== null) {
    return "middle";
  }
  const orb = orbPlace(state);
  if (orb === "ceiling") {
    const canCleanseAny = WALLS.some((wall) => {
      return canCleanse(state, seat, wall);
    });
    if (canCleanseAny) {
      return "ceiling";
    }
  } else if (canCleanse(state, seat, orb)) {
    return "cleanse";
  }
  const wanted = wantedKind(state, seat);
  const hasMotesToTake = state.drops.some((drop) => {
    return drop.kind === wanted;
  });
  if (hasMotesToTake) {
    return "motes";
  }
  const isKnightUp = state.foes.some((foe) => {
    return foe !== null && foe.kind === "knight";
  });
  if (!isKnightUp) {
    return "sniper";
  }
  const spot = state.spots[seat];
  const isInLight = spot !== null && litSpots(state, time).includes(spot);
  if (wanted === "L" && !isInLight) {
    return "light";
  }
  if (wanted === "D" && (spot === null || isInLight)) {
    return "shadow";
  }
  return "knight";
}

// The line of advice for this moment, as a code from HINT_CODES, or null.
function hintFor(state, seat, time) {
  if (state.phase === "intro") {
    return "start";
  }
  if (state.phase === "done") {
    return null;
  }
  if (time < state.openAt) {
    return "turning";
  }
  if (state.phase === "side") {
    return sideHint(state, seat, time);
  }
  const isAimedAt = state.blasts.some((blast) => {
    return blast.spot === state.spots[seat];
  });
  if (isAimedAt) {
    return "dodge";
  }
  return "echoes";
}

// The whole view for one seat at `time`.
export function viewFor(state, seat, time) {
  const current = advanceTo(state, time);
  const now = current.t;
  const last = current.results[ROUND_COUNT - 1];
  return {
    v: 1,
    you: seat,
    t: now,
    isParty: current.fixed.isParty,
    round: Math.min(current.round, ROUND_COUNT - 1),
    rounds: ROUND_COUNT,
    phase: current.phase,
    openAt: current.openAt,
    endsAt: current.endsAt,
    sides: sidesOf(current.frame),
    walls: wallsView(current, seat),
    litFaces: litFaces(current),
    orb: shownOrb(current),
    spots: spotsView(current, now),
    middleBlastAt: middleBlastAt(current),
    nextLightAt: nextLightAt(current, now),
    seats: current.fixed.names.map((name, index) => {
      return {
        name,
        isHuman: current.humans.includes(index),
        isYou: index === seat,
        spot: current.spots[index],
        carried: current.carried[index],
        dazedUntil: current.dazedUntil[index],
      };
    }),
    motesNeeded: MOTES_NEEDED,
    primed: current.primed,
    echoes: echoesView(current),
    flips: current.flips,
    slips: current.slips,
    lastEvent: current.lastEvent,
    readyAt: Math.max(current.openAt, current.freeAt[seat], current.dazedUntil[seat]),
    hint: hintFor(current, seat, now),
    results: current.results,
    isWon: last !== null && last.outcome === "won",
  };
}

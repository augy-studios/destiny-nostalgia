// What one player may see of Macrocosm: the only thing a screen draws.
// viewFor(state, seat, time) returns plain JSON. It never holds the seed, the kind
// of a planet that isn't lit up for this player, what somebody else's Insight showed,
// or what this player saw earlier (remembering is the game).
//
// Shape of a view (a screen should ignore fields it does not know):
//   v, you, t, isParty, round (0 to 2), rounds, phase, startsAt (in the break),
//   timer null | { endsAt }   (when the planets come together),
//   seats [{ name, isHuman, isYou, holding (planet or null), station }],
//   triangles [{ triangle, side "L"|"D", lieutenant (hits left), places: [{ place, planet }] }],
//   centurions (how many are up), nextWaveAt null | time,
//   plates [{ place, planet }],
//   insight null | { place, lights: [{ place, kind }], endsAt }   (your own only: the six
//     planets on the side of your last kill, or the three over the plates)
//   shift null | { endsAt, moves: [{ planet, from, to, seat }], isShardUp }
//   lastShift null | { at, moved: [places], returned: [places] }
//   aligned null | { at, planets: "L"|"D" per planet, plates: "L"|"D" per plate }   (after a
//     round that was won, until the next one starts: what every planet really was)
//   callouts [{ from, place, kind, at }], readyAt (your next move at the same spot),
//   readyAwayAt (your next move somewhere else), hint, results (per finished round)

import {
  CENTRE_PLACE, isLive, isShardUp, placesOfTriangle, ROUND_COUNT, SAME_STATION_MILLISECONDS, sideKind,
  TRAVEL_MILLISECONDS, trianglesBeside, workingMoves,
} from "./macrocosm-ops.js";
import { advanceTo } from "./macrocosm-rules.js";

export const HINT_CODES = [
  "start", "centurions", "lieutenants", "swap", "send", "shard", "readCentre", "bring", "plate", "rest",
];

// The planet a seat is holding, or null.
function holding(state, seat) {
  if (state.hands[seat] === null) {
    return null;
  }
  return state.hands[seat].planet;
}

// Whether a Lieutenant has fallen on both sides of the room in this wave: then the team has
// had a look at all four triangles.
function hasReadBothSides(state) {
  return [0, 1].every((side) => {
    return trianglesBeside(side).some((triangle) => {
      return state.wave.lieutenants[triangle] === 0;
    });
  });
}

// The advice while planets are being moved. It counts only what everyone sees.
function movingHint(state, seat) {
  const isCentre = state.phase === "centre";
  if (state.hands[seat] !== null) {
    if (isCentre) {
      return "plate";
    }
    return "send";
  }
  if (state.shift !== null) {
    const isEverySwapWhole = isCentre || workingMoves(state.shift.moves).length === state.shift.moves.length;
    if (isShardUp(state) && isEverySwapWhole) {
      return "shard";
    }
    if (isCentre) {
      return "bring";
    }
    return "swap";
  }
  if (state.wave.centurions > 0) {
    return "centurions";
  }
  const isWaveUp = state.wave.lieutenants.some((hitsLeft) => {
    return hitsLeft > 0;
  });
  const hasSeenCentre = state.wave.lieutenants.some((hitsLeft) => {
    return hitsLeft === 0;
  });
  if (isCentre) {
    if (isWaveUp && !hasSeenCentre) {
      return "readCentre";
    }
    return "bring";
  }
  if (isWaveUp && !hasReadBothSides(state)) {
    return "lieutenants";
  }
  return "swap";
}

// The line of advice for this moment, as a code from HINT_CODES, or null.
function hintFor(state, seat) {
  if (state.phase === "intro") {
    return "start";
  }
  if (state.phase === "break") {
    return "rest";
  }
  if (isLive(state)) {
    return movingHint(state, seat);
  }
  return null;
}

// What every planet of the last round was, while its three middle ones hang in line, or
// null. The next round draws all of them afresh, so this gives nothing away.
function alignedView(state) {
  if (isLive(state) || state.plates.includes(null)) {
    return null;
  }
  const { kinds, centreKinds } = state.fixed.rounds[state.round - 1];
  return { at: state.lastShift.at, planets: kinds, plates: centreKinds };
}

// What a seat's own Insight shows right now, or null.
function insightView(state, seat, time) {
  const insight = state.insight[seat];
  if (insight === null || time >= insight.until) {
    return null;
  }
  return { place: insight.place, lights: insight.lights, endsAt: insight.until };
}

// The whole view for one seat at `time`.
export function viewFor(state, seat, time) {
  const current = advanceTo(state, time);
  const now = current.t;
  let timer = null;
  if (current.endsAt !== null) {
    timer = { endsAt: current.endsAt };
  }
  let shift = null;
  if (current.shift !== null) {
    shift = { endsAt: current.shift.endsAt, moves: current.shift.moves, isShardUp: isShardUp(current) };
  }
  return {
    v: 1,
    you: seat,
    t: now,
    isParty: current.fixed.isParty,
    round: Math.min(current.round, ROUND_COUNT - 1),
    rounds: ROUND_COUNT,
    phase: current.phase,
    startsAt: current.breakEndsAt,
    timer,
    seats: current.fixed.names.map((name, index) => {
      return {
        name,
        isHuman: current.humans.includes(index),
        isYou: index === seat,
        holding: holding(current, index),
        station: current.stations[index],
      };
    }),
    triangles: [0, 1, 2, 3].map((triangle) => {
      return {
        triangle,
        side: sideKind(triangle),
        lieutenant: current.wave.lieutenants[triangle],
        places: placesOfTriangle(triangle).map((place) => {
          return { place, planet: current.planets[place] };
        }),
      };
    }),
    centurions: current.wave.centurions,
    nextWaveAt: current.wave.nextAt,
    plates: current.plates.map((planet, plate) => {
      return { place: CENTRE_PLACE + plate, planet };
    }),
    insight: insightView(current, seat, now),
    shift,
    lastShift: current.lastShift,
    aligned: alignedView(current),
    callouts: current.callouts,
    readyAt: current.freeAt[seat],
    readyAwayAt: current.freeAt[seat] + TRAVEL_MILLISECONDS - SAME_STATION_MILLISECONDS,
    hint: hintFor(current, seat),
    results: current.results,
  };
}

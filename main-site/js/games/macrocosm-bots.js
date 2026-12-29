// The bots of Macrocosm, who fill the empty seats of a party. A bot takes one
// step each time it is due, and the step is a pure function of the state, so the
// browser and the server always see the same bots. Nothing a bot does is written
// in the log. A bot plays only from what it saw itself (state.notes) or heard
// called out (state.called), never from the hidden kinds of the planets.
//
// Each bot looks after the triangle with its own seat's number. After a while it
// also helps with the others, so a person who stands still doesn't stop the team. A planet
// that person holds is let go by the rules after a while (HOLD_MILLISECONDS).

import {
  CENTRE_PLACE, facingTriangle, isLive, isShardUp, performAction, PLATE_COUNT, placesOfTriangle, scheduleBot, sideKind,
  TRIANGLE_COUNT, triangleOf, trianglesBeside,
} from "./macrocosm-ops.js";

// How long a bot leaves other people's triangles, and a second delivery, alone.
const COVER_MILLISECONDS = 22000;

// The odd planets a seat knows of on a triangle that still hang there, or null
// when it doesn't know. What it saw itself counts before what was called.
function oddFor(state, seat, triangle) {
  let odd = state.notes[seat].odd[triangle];
  if (odd === null) {
    odd = state.called.odd[triangle];
  }
  if (odd === null) {
    return null;
  }
  return odd.filter((planet) => {
    return placeOfPlanet(state, planet, triangle) !== null;
  });
}

// The place on a triangle where this planet hangs, or null.
function placeOfPlanet(state, planet, triangle) {
  const place = placesOfTriangle(triangle).find((corner) => {
    return state.planets[corner] === planet;
  });
  if (place === undefined) {
    return null;
  }
  return place;
}

// What a seat knows of the kind a plate needs, or null.
function centreKindFor(state, seat, plate) {
  if (state.notes[seat].centre[plate] !== null) {
    return state.notes[seat].centre[plate];
  }
  return state.called.centre[plate];
}

// The moves waiting for Planetary Shift to run out.
function waitingMoves(state) {
  if (state.shift === null) {
    return [];
  }
  return state.shift.moves;
}

function isSentOff(state, planet) {
  return waitingMoves(state).some((move) => {
    return move.planet === planet;
  });
}

function isSpotTaken(state, place) {
  return waitingMoves(state).some((move) => {
    return move.to === place;
  });
}

function isHeld(state, planet) {
  return state.hands.some((hand) => {
    return hand !== null && hand.planet === planet;
  });
}

// The triangles in the order a seat looks after them: its own, then (once it is
// allowed to help) the others.
function trianglesFor(state, seat, time) {
  if (time < state.phaseAt + COVER_MILLISECONDS) {
    return [seat];
  }
  return [0, 1, 2, 3].map((offset) => {
    return (seat + offset) % TRIANGLE_COUNT;
  });
}

// Shoots what walks in, when this bot still has something to find out.
function shootWave(state, triangles) {
  if (state.wave.centurions > 0) {
    return { k: "centurion" };
  }
  const triangle = triangles.find((candidate) => {
    return state.wave.lieutenants[candidate] > 0;
  });
  if (triangle === undefined) {
    return null;
  }
  return { k: "lieutenant", n: triangle };
}

// Where a held planet should go: a spot opposite whose odd planet is known, or null.
function spotOpposite(state, seat) {
  const triangle = facingTriangle(triangleOf(state.hands[seat].from));
  const odd = oddFor(state, seat, triangle);
  if (odd === null) {
    return null;
  }
  const spot = odd.map((planet) => {
    return placeOfPlanet(state, planet, triangle);
  }).find((place) => {
    return !isSpotTaken(state, place);
  });
  if (spot === undefined) {
    return null;
  }
  return spot;
}

// A bot's step while the sides are being sorted.
function helpAlign(state, seat, time) {
  const triangles = trianglesFor(state, seat, time);
  if (state.hands[seat] !== null) {
    const spot = spotOpposite(state, seat);
    if (spot !== null) {
      return { k: "send", p: spot };
    }
  } else {
    for (const triangle of triangles) {
      const odd = oddFor(state, seat, triangle);
      if (odd === null) {
        continue;
      }
      const planet = odd.find((candidate) => {
        return !isSentOff(state, candidate) && !isHeld(state, candidate);
      });
      if (planet !== undefined) {
        return { k: "take", p: placeOfPlanet(state, planet, triangle) };
      }
    }
  }
  const unknown = [0, 1, 2, 3].filter((triangle) => {
    return oddFor(state, seat, triangle) === null;
  });
  const isEveryOddSent = unknown.length === 0 && [0, 1, 2, 3].every((triangle) => {
    return oddFor(state, seat, triangle).every((planet) => {
      return isSentOff(state, planet);
    });
  });
  if (isEveryOddSent && isShardUp(state)) {
    return { k: "shard" };
  }
  if (unknown.length === 0) {
    return null;
  }
  return shootWave(state, triangles.filter((triangle) => {
    return unknown.includes(triangle);
  }));
}

// A bot's step while the centre is being filled. Every side planet is of its
// side's kind by now, which everybody knows.
function helpCentre(state, seat, time) {
  const openPlates = [];
  let hasUnknown = false;
  for (let plate = 0; plate < PLATE_COUNT; plate += 1) {
    if (centreKindFor(state, seat, plate) === null) {
      hasUnknown = true;
    } else if (!isSpotTaken(state, CENTRE_PLACE + plate)) {
      openPlates.push(plate);
    }
  }
  if (hasUnknown) {
    return shootWave(state, [seat, ...trianglesFor(state, seat, time)]);
  }
  const hand = state.hands[seat];
  if (hand !== null) {
    const plate = openPlates.find((candidate) => {
      return centreKindFor(state, seat, candidate) === sideKind(triangleOf(hand.from));
    });
    if (plate !== undefined) {
      return { k: "send", p: CENTRE_PLACE + plate };
    }
  }
  if (openPlates.length === 0) {
    if (isShardUp(state) && isCentreRightFor(state, seat)) {
      return { k: "shard" };
    }
    return null;
  }
  const hasSentOne = waitingMoves(state).some((move) => {
    return move.seat === seat;
  });
  if (hasSentOne && time < state.phaseAt + COVER_MILLISECONDS) {
    return null;
  }
  return fetchFor(state, seat, openPlates);
}

// Whether every planet on its way to the centre fits what this bot knows.
function isCentreRightFor(state, seat) {
  return waitingMoves(state).every((move) => {
    return centreKindFor(state, seat, move.to - CENTRE_PLACE) === sideKind(triangleOf(move.from));
  });
}

// Takes a planet of a kind that more plates need than people are already bringing.
function fetchFor(state, seat, openPlates) {
  for (const side of [seat % 2, 1 - (seat % 2)]) {
    const wanted = openPlates.filter((plate) => {
      return centreKindFor(state, seat, plate) === sideKind(side);
    }).length;
    const carried = state.hands.filter((hand) => {
      return hand !== null && triangleOf(hand.from) % 2 === side;
    }).length;
    if (wanted <= carried) {
      continue;
    }
    const place = state.planets.findIndex((planet, candidate) => {
      return triangleOf(candidate) % 2 === side && !isSentOff(state, planet) && !isHeld(state, planet);
    });
    if (place >= 0) {
      return { k: "take", p: place };
    }
  }
  return null;
}

// After a kill a bot tells everyone what it saw: the odd one on each triangle that lit up, or
// what the plates want. It doesn't repeat what everybody has heard already.
function callOut(state, seat, triangle, time) {
  if (state.phase === "centre") {
    state.notes[seat].centre.forEach((kind, plate) => {
      performAction(state, { k: "call", g: seat, p: CENTRE_PLACE + plate, v: kind }, time);
    });
    return;
  }
  let shownTriangles = [triangle];
  if (state.fixed.isSideInsight) {
    shownTriangles = trianglesBeside(triangle);
  }
  for (const shownTriangle of shownTriangles) {
    const odd = state.notes[seat].odd[shownTriangle];
    const called = state.called.odd[shownTriangle];
    const isKnown = state.fixed.isSideInsight && called !== null && odd.includes(called[0]);
    if (odd.length > 0 && !isKnown) {
      performAction(state, { k: "call", g: seat, p: placeOfPlanet(state, odd[0], shownTriangle) }, time);
    }
  }
}

// Runs a bot's due step at `time`, then books the next one.
export function runBotStep(state, seat, time) {
  state.botAt[seat] = null;
  let move = null;
  if (state.phase === "centre") {
    move = helpCentre(state, seat, time);
  } else {
    move = helpAlign(state, seat, time);
  }
  if (move !== null) {
    const isTaken = performAction(state, { ...move, g: seat }, time);
    if (isTaken && move.k === "lieutenant" && state.wave.lieutenants[move.n] === 0) {
      callOut(state, seat, move.n, time);
    }
  }
  if (isLive(state)) {
    scheduleBot(state, seat, time);
  }
}

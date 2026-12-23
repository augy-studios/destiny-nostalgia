// The bots of Hexahedron, who fill the empty seats of a party. A bot takes one step
// each time it is due, and the step is a pure function of the state, so the browser and
// the server always see the same bots. Nothing a bot does is written in the log.
//
// A bot gathers motes for the wall the orb is on, cleanses it when it has five, and
// steps on the middle plate a second or more later (cleanse() in hexahedron-ops.js makes
// every bot wait), so that people get the chance first.

import {
  canCleanse, isHuman, isLive, kindAt, LIGHT, litSpots, MOTES_NEEDED, orbPlace, performAction, pillarOn, scheduleBot, SPOT_COUNT, WALLS,
} from "./hexahedron-ops.js";

// The wall the bots work for: the orb's, or the front wall when the orb is overhead.
function wantedWall(state) {
  const place = orbPlace(state);
  if (place === "ceiling") {
    return "front";
  }
  return place;
}

// The spots of a kind, in an order that differs per seat so that bots spread out.
function spotsOfKind(state, seat, kind, time) {
  const lit = litSpots(state, time);
  const spots = [];
  for (let offset = 0; offset < SPOT_COUNT; offset += 1) {
    const spot = (seat * 2 + offset) % SPOT_COUNT;
    if (lit.includes(spot) === (kind === LIGHT)) {
      spots.push(spot);
    }
  }
  return spots;
}

// The place of one of the Taken to shoot, a Knight first, or null.
function placeToShoot(state) {
  const knight = state.foes.findIndex((foe) => {
    return foe !== null && foe.kind === "knight";
  });
  if (knight !== -1) {
    return knight;
  }
  const sniper = state.foes.findIndex((foe) => {
    return foe !== null;
  });
  if (sniper !== -1) {
    return sniper;
  }
  return null;
}

// A heap of the wanted kind that no other bot is standing on, or null.
function heapToFetch(state, seat, kind) {
  const carried = state.carried[seat];
  if (carried !== null && carried.kind === kind && carried.count >= MOTES_NEEDED) {
    return null;
  }
  const heap = state.drops.find((drop) => {
    const isWatched = state.spots.some((spot, other) => {
      return other !== seat && !isHuman(state, other) && spot === drop.spot;
    });
    const isMixed = state.drops.some((other) => {
      return other.spot === drop.spot && other.kind !== kind;
    });
    return !isWatched && !isMixed;
  });
  if (heap === undefined) {
    return null;
  }
  return heap.spot;
}

// The step of a bot while a side is being cleansed: the middle plate, then cleansing, then
// motes on the floor (also at its own feet), then shooting from the right kind of spot.
// Returns a move without t and g, or null when there is nothing to do.
function chooseOnSide(state, seat, time) {
  if (state.primed !== null) {
    return { k: "middle" };
  }
  const wall = wantedWall(state);
  if (canCleanse(state, seat, wall)) {
    return { k: "cleanse", w: WALLS.indexOf(wall) };
  }
  const kind = pillarOn(state, wall);
  const heap = heapToFetch(state, seat, kind);
  if (heap !== null) {
    return { k: "walk", p: heap };
  }
  const spot = state.spots[seat];
  if (spot === null || kindAt(state, spot, time) !== kind) {
    return { k: "walk", p: spotsOfKind(state, seat, kind, time)[0] };
  }
  const place = placeToShoot(state);
  if (place === null) {
    return null;
  }
  return { k: "shoot", n: place };
}

// Gets out of the way of a blast, and shoots.
function chooseAtEchoes(state, seat) {
  const spot = state.spots[seat];
  const isAimedAt = (candidate) => {
    return state.blasts.some((blast) => {
      return blast.spot === candidate;
    });
  };
  if (isAimedAt(spot)) {
    for (let offset = 1; offset <= SPOT_COUNT; offset += 1) {
      const next = (seat * 2 + offset) % SPOT_COUNT;
      if (next !== spot && !isAimedAt(next)) {
        return { k: "walk", p: next };
      }
    }
  }
  let target = seat % state.echoes.length;
  if (state.echoes[target].hits === 0) {
    target = 1 - target;
  }
  return { k: "shoot", n: target };
}

// Lets a bot take the step that is due, and sets when its next one comes.
export function runBotStep(state, seat, time) {
  const openAt = state.openAt;
  let move = null;
  if (state.phase === "side") {
    move = chooseOnSide(state, seat, time);
  } else {
    move = chooseAtEchoes(state, seat);
  }
  if (move !== null) {
    performAction(state, { ...move, t: time, g: seat }, time);
  }
  // When the step turned the room, every bot has a new time already.
  if (isLive(state) && state.openAt === openAt) {
    scheduleBot(state, seat, time);
  }
}

// Explore: where everything of the Basilica stands, as plain sums without any
// 3D: the Warpriest's hall, the green hall behind its entrance, the rooms with
// the two swords and the crag they all stand on. The scenery is built on the
// same numbers, so an orb never sinks into it.
//
// Metres, as in js/play/warpriest-scene-hall.js: x right, y up, z towards the
// way in. The middle plate of the Warpriest is at 0, 0, 0.
import { makeNoise } from "../../play/warpriest-scene-paint.js";

const noise = makeNoise(77);

// The Warpriest's hall.
export const CHAMBER = { half: 39, near: 40, far: -47, tall: 56 };
// The floor of the green hall and of the rooms beside it.
export const FLOOR = -3;
// The slit between the two halls, and the steps in it.
export const SLIT = { x: 1.5, half: 3, top: 18.4, near: 52, far: 40 };
const STEPS = { top: 42, bottom: 51 };
// The green hall: from its door to its way in.
export const GREEN = { x: 1.5, half: 24, near: 104, far: 52, tall: 30 };
// The round plate in it, and the balconies on both sides of the door.
export const DISC = { x: 1.5, z: 70, radius: 6, top: FLOOR + 0.28, skirt: 9 };
export const BALCONY = { top: 2.6, near: 58.5, inner: 7.6 };
// The way in: a tall narrow passage.
export const WAY_IN = { half: 3, tall: 13, near: 122 };
// The rooms with the swords. `turn` is how each is turned: in its own space the
// way in is at +z, the far wall at -z and the sword over 0, 0, 0.
export const SWORD_ROOMS = {
  yellow: { x: -54.5, z: 78, turn: Math.PI / 2 },
  blue: { x: 57.5, z: 78, turn: -Math.PI / 2 },
};
export const ROOM = { half: 17, near: 24, far: -17, tall: 31 };
// The passages that lead to them from the green hall.
export const PASSAGE = { half: 2.6, tall: 6.4, length: 8 };
// What a sword hangs over.
export const LATTICE = { radius: 4, rim: 6.6, top: FLOOR + 0.24 };
// The crag under it all.
export const CRAG = { x: 1.5, z: 28, flat: 88, end: 150, rim: 146, top: -5.5 };

// Where the ground of each hall is quite even: [x, z, radius].
const EVEN = [[DISC.x, DISC.z, DISC.skirt + 1], [SWORD_ROOMS.yellow.x, SWORD_ROOMS.yellow.z, LATTICE.rim + 1], [SWORD_ROOMS.blue.x, SWORD_ROOMS.blue.z, LATTICE.rim + 1]];

// Goes from 0 to 1 between two values, slowly at both ends.
export function smooth(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}

// How high the sand lies over the floor of the green hall and the sword rooms.
export function sandAt(x, z) {
  let share = 1;
  for (const [middleX, middleZ, radius] of EVEN) {
    share = Math.min(share, smooth(radius, radius + 5, Math.hypot(x - middleX, z - middleZ)));
  }
  // The passages are swept clean.
  if (Math.abs(z - 78) < PASSAGE.half + 2) {
    share *= 0.25;
  }
  return FLOOR + ((noise.cloud(x * 0.13 + 90, z * 0.13 + 20) - 0.42) * 1.5 + (noise.at(x * 0.7 + 9, z * 0.7 + 9) - 0.5) * 0.14) * share;
}

// How high the crag is at a place. It falls away on all sides, jagged.
export function cragAt(x, z) {
  const away = Math.hypot((x - CRAG.x) * 1.06, z - CRAG.z);
  const edge = (noise.cloud(x * 0.03 + 60, z * 0.03 + 60) - 0.5) * 46;
  const fall = smooth(CRAG.flat, CRAG.end, away + edge);
  const rough = (noise.cloud(x * 0.07 + 10, z * 0.07 + 30) - 0.5) * 7 + Math.abs(noise.at(x * 0.21 + 3, z * 0.21 + 8) - 0.5) * 3;
  // Under the halls it stays well below their floors.
  const isBeside = smooth(66, 82, away);
  return CRAG.top + rough * (0.2 + isBeside) + isBeside * 1.2 - fall * 74;
}

// How far a place is from the middle of the crag, and how high its underside is
// there. The two sides meet at its rim.
export function cragAway(x, z) {
  return Math.hypot(x - CRAG.x, z - CRAG.z);
}
export function cragUnderside(x, z) {
  const share = Math.min(1, cragAway(x, z) / (CRAG.rim - 18));
  const jagged = 0.6 + 0.8 * noise.cloud(x * 0.045 + 14, z * 0.045 + 70);
  return cragAt(x, z) - 14 * (1 - share) - 92 * (1 - share * share) * jagged;
}

// A place in the room, in the own space of one of the sword rooms: { across, along }.
function placeIn(room, x, z) {
  const [cosine, sine] = [Math.cos(room.turn), Math.sin(room.turn)];
  return { across: (x - room.x) * cosine - (z - room.z) * sine, along: (x - room.x) * sine + (z - room.z) * cosine };
}

// The other way round: a place of a sword room's own space, as [x, y, z].
export function placeOut(room, [across, y, along]) {
  const [cosine, sine] = [Math.cos(room.turn), Math.sin(room.turn)];
  return [room.x + across * cosine + along * sine, y, room.z - across * sine + along * cosine];
}

function isInChamber(x, z) {
  return Math.abs(x) < CHAMBER.half && z > CHAMBER.far && z < CHAMBER.near;
}

function isInGreen(x, z) {
  if (Math.abs(x - GREEN.x) < GREEN.half && z >= GREEN.far && z < GREEN.near) {
    return true;
  }
  if (Math.abs(x - SLIT.x) < SLIT.half && z >= SLIT.far && z < SLIT.near) {
    return true;
  }
  return Math.abs(x - GREEN.x) < WAY_IN.half && z >= GREEN.near && z < WAY_IN.near;
}

// Which sword room a place is in, or the passage to it: "yellow", "blue" or null.
function swordRoomAt(x, z) {
  for (const [name, room] of Object.entries(SWORD_ROOMS)) {
    const { across, along } = placeIn(room, x, z);
    if (Math.abs(across) < ROOM.half && along > ROOM.far && along < ROOM.near) {
      return name;
    }
    if (Math.abs(across) < PASSAGE.half && along >= ROOM.near && along < ROOM.near + PASSAGE.length) {
      return name;
    }
  }
  return null;
}

// Which hall a place is in: "chamber", "green", "yellow", "blue" or "outside".
export function zoneAt(x, y, z) {
  if (isInChamber(x, z) && y > -2 && y < CHAMBER.tall) {
    return "chamber";
  }
  if (y > FLOOR - 1.5 && y < GREEN.tall + 1) {
    if (isInGreen(x, z)) {
      return "green";
    }
    const room = swordRoomAt(x, z);
    if (room !== null) {
      return room;
    }
  }
  return "outside";
}

// How far a place is outside of all halls, in metres: 0 inside.
export function outsideBy(x, y, z) {
  function gap(value, low, high) {
    return Math.max(low - value, 0, value - high);
  }
  function box(left, right, far, near, top) {
    return Math.hypot(gap(x, left, right), gap(y, FLOOR - 1.5, top), gap(z, far, near));
  }
  return Math.min(
    box(-CHAMBER.half, CHAMBER.half, CHAMBER.far, CHAMBER.near, 34),
    box(GREEN.x - GREEN.half, GREEN.x + GREEN.half, SLIT.far, WAY_IN.near, 26),
    box(SWORD_ROOMS.yellow.x + ROOM.far, GREEN.x - GREEN.half, 61, 95, 27),
    box(GREEN.x + GREEN.half, SWORD_ROOMS.blue.x - ROOM.far, 61, 95, 27),
  );
}

// The floor of the Warpriest's hall: its balconies, his ledge and its bumps.
function chamberFloor(x, z, reach) {
  let height = -0.05;
  const away = Math.hypot(x, z);
  if (away > 8.5) {
    height = (noise.cloud(x * 0.14 + 40, (-7 - z) * 0.14 + 40) - 0.42) * 2.1 * Math.min(1, (away - 8.5) / 8.5) - 0.16;
  }
  // Raised floors: how high, and whether they are here.
  const raised = [
    [13, Math.hypot(x + 17, z - 5) < 6.4],
    [5, Math.hypot(x - 19.6, z - 7) < 6.3],
    [7.5, (x > -13 && x < 19 && z < -12.5) || Math.hypot(x + 15.4, z + 16.5) < 5.2 || Math.hypot(x - 22.6, z + 17.1) < 6.4],
    [8.75, x > -4 && x < 12 && z < -21.4], [9.2, x > -3.2 && x < 11.2 && z < -22.8],
    [0.3, away < 3.2],
  ];
  for (const [top, isHere] of raised) {
    if (isHere && top <= reach) {
      height = Math.max(height, top);
    }
  }
  return height;
}

// The floor of the green hall, the steps in the slit and the way in.
function greenFloor(x, z, reach) {
  if (z < SLIT.near) {
    return FLOOR * Math.min(1, Math.max(0, (z - STEPS.top) / (STEPS.bottom - STEPS.top)));
  }
  if (z >= GREEN.near) {
    return FLOOR;
  }
  if (Math.hypot(x - DISC.x, z - DISC.z) < DISC.radius) {
    return DISC.top;
  }
  if (z < BALCONY.near && Math.abs(x - GREEN.x) > BALCONY.inner && BALCONY.top <= reach) {
    return BALCONY.top;
  }
  return sandAt(x, z);
}

// The ground under a place: the highest that isn't far over it. Writes into
// `ground`, { height, kind }.
export function readGround(ground, x, z, nearY) {
  ground.kind = "land";
  const reach = nearY + 2;
  if (reach > FLOOR - 1) {
    if (isInChamber(x, z)) {
      ground.height = chamberFloor(x, z, reach);
      return ground;
    }
    if (isInGreen(x, z)) {
      ground.height = greenFloor(x, z, reach);
      return ground;
    }
    for (const room of Object.values(SWORD_ROOMS)) {
      if (Math.hypot(x - room.x, z - room.z) < LATTICE.rim) {
        ground.height = LATTICE.top;
        return ground;
      }
    }
    if (swordRoomAt(x, z) !== null) {
      ground.height = sandAt(x, z);
      return ground;
    }
  }
  ground.height = cragAt(x, z);
  if (cragAway(x, z) > CRAG.rim - 3) {
    ground.kind = "none";
  }
  return ground;
}

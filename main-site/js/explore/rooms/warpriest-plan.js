// Explore: where everything of the Basilica stands, as plain sums without any
// 3D: the Warpriest's hall, the green hall behind its entrance, the rooms with
// the two swords and the crag they all stand on. The scenery is built on the
// same numbers, so an orb never sinks into it.
//
// Metres, as in js/play/warpriest-scene-hall.js: x right, y up, z towards the
// way in. The middle plate of the Warpriest is at 0, 0, 0.
import { makeNoise } from "../../play/warpriest-scene-paint.js";

const noise = makeNoise(77);

// The Warpriest's hall. Its door is close to the middle plate, as in the real
// place; the game's own hall goes on further there, which openDoor() in
// warpriest-back.js folds away.
export const CHAMBER = { half: 39, near: 18, far: -47, tall: 56 };
// The green hall, the sword rooms and the caves between them are built in a space
// of their own, in which the green side of the door is at z 52 and the floor at
// -3. It is moved by this much, so that one level floor runs through the door.
export const SHIFT = { y: 3, z: -29 };

// From here to swordRoomAt() every number is one of the green hall's space.

// The floor of the green hall.
export const FLOOR = -3;
// The slit between the two halls.
export const SLIT = { x: 1.5, half: 3, top: 18.4, near: 52, far: CHAMBER.near - SHIFT.z };
// The green hall: from its door to the wall behind the stairs.
export const GREEN = { x: 1.5, half: 24, near: 104, far: 52, tall: 30 };
// The round plate in it, and the balconies on both sides of the door.
export const DISC = { x: 1.5, z: 70, radius: 6, top: FLOOR + 0.28, skirt: 9 };
export const BALCONY = { top: 2.6, near: 58.5, inner: 7.6 };
// The dark sunken patch before the door, and how high the water stands in it.
export const DOOR_POOL = { z: 55.9, wide: 4.1, deep: 3.2, water: FLOOR - 0.17 };
// The stairs opposite the door, the landing over them and the low balconies beside them.
export const STAIRS = { half: 6.5, from: 86, to: 97, rise: 5.5, steps: 16 };
export const SIDE_BALCONY = { top: 0.6, inner: 8.6, near: 94.5 };
// The two wide low caves that lead to the sword rooms. Measured by how far a place
// is from the middle of the hall: the pitted ground under the overhang, the slats,
// the place where the rock of the hall meets that of the cave, the round lattice in the slats, and the arch at the end. The floor drops on the way.
export const CAVE = { z: 78, half: 8, tall: 6.4, lip: 17.8, slats: 26.5, seam: 27.3, end: 38.5, disc: 31.6, discRadius: 3, drop: 0.7 };
// The arch at the end of each cave: half its width, and its height over the low floor.
export const ARCH = { half: 6.5, tall: 6.5 };
// The rooms with the swords. `turn` is how each is turned: in its own space the
// way in is at +z, the far wall at -z and the sword over 0, 0, 0. `near` is how far
// the arch is from the sword, and `lattice` how high the lattice lies.
export const SWORD_ROOMS = {
  yellow: { x: 73, z: 78, turn: -Math.PI / 2, near: 33, lattice: FLOOR - 0.2 },
  blue: { x: -61, z: 78, turn: Math.PI / 2, near: 24, lattice: FLOOR + 0.24 },
};
export const ROOM = { half: 17, far: -17, tall: 31 };
// The round floor a sword hangs over: its lattice, and the rim round that.
export const LATTICE = { radius: 4, rim: 6.6 };
// How high the water stands in the hollow of the yellow room.
export const YELLOW_WATER = FLOOR - 0.92;
// The crag under it all, in metres of the whole place.
export const CRAG = { x: 6, z: 10, flat: 96, end: 158, rim: 154, top: -5.5 };

// Goes from 0 to 1 between two values, slowly at both ends.
export function smooth(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}

// How uneven the ground is at a place of the green hall's space.
function bumpsAt(x, z) {
  return (noise.cloud(x * 0.13 + 90, z * 0.13 + 20) - 0.42) * 1.5 + (noise.at(x * 0.7 + 9, z * 0.7 + 9) - 0.5) * 0.14;
}

// How much of the dark sunken patch before the door is at a place, 0 to 1. Its
// edge is ragged.
export function doorPoolAt(x, z) {
  return (1 - smooth(0.62, 1.18, poolAway(x, z))) * smooth(52.1, 53.6, z);
}
// How far a place is from the middle of that patch, 1 at its edge, which is ragged.
function poolAway(x, z) {
  return Math.hypot((x - SLIT.x) / DOOR_POOL.wide, (z - DOOR_POOL.z) / DOOR_POOL.deep) + (noise.cloud(x * 0.5 + 12, z * 0.5 + 41) - 0.5) * 0.9;
}
// How damp and dark the ground is round it, 0 to 1. It ends before the slit, whose floor is level.
export function doorDampAt(x, z) {
  return 1 - smooth(1.05, 2.1, poolAway(x, z));
}

// How high the sand lies in the green hall.
export function sandAt(x, z) {
  const aside = Math.abs(x - GREEN.x);
  let share = smooth(DISC.skirt + 1, DISC.skirt + 6, Math.hypot(x - DISC.x, z - DISC.z));
  // It is even under the overhangs of the caves, before the door and by the stairs.
  share *= 1 - 0.85 * smooth(12, 17, aside) * (1 - smooth(12, 16, Math.abs(z - CAVE.z)));
  share *= smooth(4, 9, Math.hypot(aside, z - GREEN.far));
  share *= 1 - 0.8 * smooth(82, 86, z);
  return FLOOR + bumpsAt(x, z) * share - 0.42 * doorPoolAt(x, z);
}

// The floor of a cave, `aside` metres from the middle of the green hall.
export function caveFloor(aside) {
  return FLOOR - CAVE.drop * smooth(28, 32, aside);
}

// How much of the black wet strip is at a place of the yellow room, 0 to 1.
export function wetStripAt(across, along) {
  const bend = (noise.cloud(along * 0.16 + 5, 31) - 0.5) * 5;
  const half = 3 + noise.cloud(along * 0.22 + 60, across * 0.12 + 11) * 3;
  return (1 - smooth(half * 0.55, half * 1.35, Math.abs(across - bend))) * smooth(13.6, 17, along) * (1 - smooth(25.5, 30, along));
}

// How high the ground of a sword room is, at a place of its own space.
export function roomGround(name, across, along) {
  const away = Math.hypot(across, along);
  if (name === "blue") {
    const rough = bumpsAt(SWORD_ROOMS.blue.x + along, SWORD_ROOMS.blue.z - across);
    const level = FLOOR + rough * smooth(LATTICE.rim + 1, LATTICE.rim + 6, away);
    return level + (FLOOR - CAVE.drop - level) * smooth(15, 23, along);
  }
  // The yellow one: a hollow with a wet strip behind the arch, then a bank of sand.
  const rough = bumpsAt(across + 200, along);
  const edge = 13.7 + (noise.cloud(across * 0.24 + 7, 3) - 0.5) * 3 - Math.abs(across) * 0.05;
  const bank = 1 - smooth(edge - 0.9, edge + 0.9, along);
  const beside = smooth(5, 11, Math.abs(across)) * smooth(15, 18, along) * (1 - smooth(25, 30, along));
  const hollow = -0.62 + rough * 0.14 + 0.3 * beside - 0.42 * wetStripAt(across, along);
  const sand = 0.06 + rough * 0.45 * smooth(LATTICE.rim + 1.5, LATTICE.rim + 6, away) - 0.62 * (1 - smooth(5, 7.4, away));
  const level = hollow + (sand - hollow) * bank;
  return FLOOR + level + (-CAVE.drop - level) * smooth(28, 32, along);
}

// How high the crag is at a place. It falls away on all sides, jagged.
export function cragAt(x, z) {
  const away = Math.hypot((x - CRAG.x) * 1.06, z - CRAG.z);
  const edge = (noise.cloud(x * 0.03 + 60, z * 0.03 + 60) - 0.5) * 46;
  const fall = smooth(CRAG.flat, CRAG.end, away + edge);
  const rough = (noise.cloud(x * 0.07 + 10, z * 0.07 + 30) - 0.5) * 7 + Math.abs(noise.at(x * 0.21 + 3, z * 0.21 + 8) - 0.5) * 3;
  // Under the halls it stays well below their floors.
  const isBeside = smooth(80, 98, away);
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

// A place of the green hall's space, in the own space of one of the sword rooms:
// { across, along }.
function placeIn(room, x, z) {
  const [cosine, sine] = [Math.cos(room.turn), Math.sin(room.turn)];
  return { across: (x - room.x) * cosine - (z - room.z) * sine, along: (x - room.x) * sine + (z - room.z) * cosine };
}

// The other way round, but in metres of the whole place: [x, y, z].
export function placeOut(room, [across, y, along]) {
  const [cosine, sine] = [Math.cos(room.turn), Math.sin(room.turn)];
  return moveOut([room.x + across * cosine + along * sine, y, room.z - across * sine + along * cosine]);
}

// A place of the green hall's space in metres of the whole place.
export function moveOut([x, y, z]) {
  return [x, y + SHIFT.y, z + SHIFT.z];
}

// Whether a place of the whole is in the Warpriest's hall.
function isInChamber(x, z) {
  return Math.abs(x) < CHAMBER.half && z > CHAMBER.far && z < CHAMBER.near;
}

function isInGreen(x, z) {
  if (Math.abs(x - GREEN.x) < GREEN.half && z >= GREEN.far && z < GREEN.near) {
    return true;
  }
  return Math.abs(x - SLIT.x) < SLIT.half && z >= SLIT.far && z < SLIT.near;
}

function isInCave(x, z) {
  const aside = Math.abs(x - GREEN.x);
  return aside >= GREEN.half && aside < CAVE.end && Math.abs(z - CAVE.z) < CAVE.half + 1;
}

// Which sword room a place is in, or the cave before it: "yellow", "blue" or null.
function swordRoomAt(x, z) {
  for (const [name, room] of Object.entries(SWORD_ROOMS)) {
    const { across, along } = placeIn(room, x, z);
    if (Math.abs(across) < ROOM.half && along > ROOM.far && along < room.near) {
      return name;
    }
    if (isInCave(x, z) && Math.sign(x - GREEN.x) === Math.sign(room.x)) {
      return name;
    }
  }
  return null;
}

// Which hall a place of the whole is in: "chamber", "green", "yellow", "blue" or
// "outside". The caves count as part of their sword rooms.
export function zoneAt(x, y, z) {
  if (isInChamber(x, z) && y > -2 && y < CHAMBER.tall) {
    return "chamber";
  }
  const [greenY, greenZ] = [y - SHIFT.y, z - SHIFT.z];
  if (greenY > FLOOR - 1.5 && greenY < GREEN.tall + 1) {
    if (isInGreen(x, greenZ)) {
      return "green";
    }
    const room = swordRoomAt(x, greenZ);
    if (room !== null) {
      return room;
    }
  }
  return "outside";
}

// How far a place of the whole is outside of all halls, in metres: 0 inside.
export function outsideBy(x, y, z) {
  function gap(value, low, high) {
    return Math.max(low - value, 0, value - high);
  }
  function box(left, right, far, near, top) {
    return Math.hypot(gap(x, left, right), gap(y, FLOOR - 1.5 + SHIFT.y, top), gap(z, far, near));
  }
  const [far, near] = [SWORD_ROOMS.yellow.z - ROOM.half + SHIFT.z, SWORD_ROOMS.yellow.z + ROOM.half + SHIFT.z];
  return Math.min(
    Math.hypot(gap(x, -CHAMBER.half, CHAMBER.half), gap(y, FLOOR - 1.5, 34), gap(z, CHAMBER.far, CHAMBER.near)),
    box(GREEN.x - GREEN.half, GREEN.x + GREEN.half, SLIT.far + SHIFT.z, GREEN.near + SHIFT.z, 29),
    box(GREEN.x + GREEN.half, SWORD_ROOMS.yellow.x - ROOM.far, far, near, 30),
    box(SWORD_ROOMS.blue.x + ROOM.far, GREEN.x - GREEN.half, far, near, 30),
  );
}

// How much of the Warpriest's ground is quite level at a place: 1 on the way
// through his door, and 0 a few metres beside it.
export function levelAt(x, z) {
  return (1 - smooth(5, 11, Math.abs(x - SLIT.x))) * smooth(7, 11, z);
}

// How high the Warpriest's own uneven ground lies, before the way to his door is made level.
export function chamberGround(x, z) {
  const share = Math.min(1, Math.max(0, (Math.hypot(x, z) - 8.5) / 8.5));
  return (noise.cloud(x * 0.14 + 40, (-7 - z) * 0.14 + 40) - 0.42) * 2.1 * share - 0.16;
}

// The floor of the Warpriest's hall: its balconies, his ledge and its bumps.
function chamberFloor(x, z, reach) {
  let height = -0.05;
  const away = Math.hypot(x, z);
  if (away > 8.5) {
    height = chamberGround(x, z);
    height += (-0.05 - height) * levelAt(x, z);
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

// The floor of the green hall, of the stairs in it and of its balconies.
function greenFloor(x, z, reach) {
  if (z < SLIT.near) {
    return FLOOR;
  }
  if (Math.hypot(x - DISC.x, z - DISC.z) < DISC.radius) {
    return DISC.top;
  }
  const aside = Math.abs(x - GREEN.x);
  if (z < BALCONY.near && aside > BALCONY.inner && BALCONY.top <= reach) {
    return BALCONY.top;
  }
  if (z > STAIRS.from && aside < STAIRS.half) {
    const step = Math.min(STAIRS.steps, Math.ceil(((z - STAIRS.from) / (STAIRS.to - STAIRS.from)) * STAIRS.steps));
    return FLOOR + (step / STAIRS.steps) * STAIRS.rise;
  }
  if (z > SIDE_BALCONY.near && aside > SIDE_BALCONY.inner && SIDE_BALCONY.top <= reach) {
    return SIDE_BALCONY.top;
  }
  if (doorPoolAt(x, z) > 0.4) {
    return Math.max(sandAt(x, z), DOOR_POOL.water);
  }
  return sandAt(x, z);
}

// The floor of a cave, with the round lattice in it.
function caveAt(x, z) {
  const aside = Math.abs(x - GREEN.x);
  if (Math.hypot(aside - CAVE.disc, z - CAVE.z) < CAVE.discRadius) {
    return FLOOR + 0.05;
  }
  return caveFloor(aside);
}

// The floor of a sword room, at a place of the green hall's space.
function swordFloor(name, x, z) {
  const room = SWORD_ROOMS[name];
  const { across, along } = placeIn(room, x, z);
  if (Math.hypot(across, along) < LATTICE.rim) {
    return room.lattice;
  }
  let height = roomGround(name, across, along);
  if (name === "yellow" && along > 13 && along < 31) {
    height = Math.max(height, YELLOW_WATER);
  }
  return height;
}

// The ground under a place of the whole: the highest that isn't far over it.
// Writes into `ground`, { height, kind }.
export function readGround(ground, x, z, nearY) {
  ground.kind = "land";
  const reach = nearY + 2;
  if (reach > FLOOR - 1 && isInChamber(x, z)) {
    ground.height = chamberFloor(x, z, reach);
    return ground;
  }
  const greenZ = z - SHIFT.z;
  if (reach - SHIFT.y > FLOOR - 1.6) {
    if (isInGreen(x, greenZ)) {
      ground.height = greenFloor(x, greenZ, reach - SHIFT.y) + SHIFT.y;
      return ground;
    }
    if (isInCave(x, greenZ)) {
      ground.height = caveAt(x, greenZ) + SHIFT.y;
      return ground;
    }
    const name = swordRoomAt(x, greenZ);
    if (name !== null) {
      ground.height = swordFloor(name, x, greenZ) + SHIFT.y;
      return ground;
    }
  }
  ground.height = cragAt(x, z);
  if (cragAway(x, z) > CRAG.rim - 3) {
    ground.kind = "none";
  }
  return ground;
}

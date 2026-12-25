// Explore: the lie of the land round the Hexahedron. The great cube stands at
// the edge of a desert of pale dunes, and a second one stands across it. The
// plan was measured from a picture taken high above the real place. Pure sums:
// the scenery and the ground under the orbs both use them.
//
// Lengths are in metres. The room is the middle of everything, its floor is at
// FLOOR, and its door looks along +z, out over the desert.
import { seededRandom } from "../../play/hexahedron-scene-paint.js";

export const HALF_ROOM = 22;
export const FLOOR = -HALF_ROOM;
// The outside of a cube: half its width, its foot in the sand and its top.
export const HALF_CUBE = 31;
export const CUBE_FOOT = -29;
export const CUBE_TOP = 35;
// The doorway: half its width, and how high its lintel is.
export const DOOR = { half: 1.9, top: FLOOR + 6.4 };
// The road from the door down into the sand.
export const ROAD = { half: 2.6, length: 38 };
// The sand lies about here.
export const SAND = -25.5;

// The two cubes: the middle, and the way the door looks.
export const CUBES = [
  { at: [0, 0], ahead: [0, 1] },
  { at: [139, 200], ahead: [-1, 0] },
];

// The lit places of the desert, each a piece of a world: the middle, how far
// its light reaches, and the light's colour. `edge` is how bright the light still is
// at its rim, and `core` how fast it falls off from the middle.
export const LIT_PLACES = [
  { id: "clovis", at: [-63, 119], reach: 23, colour: [0.34, 0.62, 0.95] },
  { id: "lighthouse", at: [25, 125], reach: 24, colour: [1.42, 0.17, 0.25], edge: 0.2, core: 4.2 },
  { id: "bones", at: [-24, 177], reach: 17, colour: [0.3, 0.52, 0.66] },
  { id: "arena", at: [-100, 188], reach: 21, colour: [1.25, 1.5, 1.45], edge: 0.05, core: 8 },
  { id: "titan", at: [-66, 234], reach: 27, colour: [1.4, 0.12, 0.21], edge: 0.2, core: 4.2 },
  { id: "gate", at: [46, 252], reach: 23, colour: [1.1, 0.13, 0.36] },
];
// The deep hollow in front of the gate.
const HOLLOW = { at: [56, 246], radius: 15, depth: 5 };

// The crests of the dunes lie along this way, and the light comes from across them.
export const ALONG_CRESTS = [0.51, 0.86];
export const ACROSS_CRESTS = [0.86, -0.51];
// The way to the light in the sky.
export const LIGHT_WAY = [0.744, 0.5, -0.443];

// The desert is round. Past its rim the ground falls away into the dark.
export const FIELD = { at: [10, 160], radius: 178, end: 330 };

/* ------------------------------------------------------------------ */
/* Dunes                                                                */
/* ------------------------------------------------------------------ */

const LATTICE_SIZE = 64;
const lattice = (() => {
  const random = seededRandom(4211);
  return Float32Array.from({ length: LATTICE_SIZE * LATTICE_SIZE }, () => { return random(); });
})();

function latticeAt(column, row) {
  return lattice[(row & (LATTICE_SIZE - 1)) * LATTICE_SIZE + (column & (LATTICE_SIZE - 1))];
}

// Smooth noise from 0 to 1. One step is one hill.
export function noiseAt(x, y) {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const across = x - column;
  const down = y - row;
  const easeAcross = across * across * (3 - 2 * across);
  const easeDown = down * down * (3 - 2 * down);
  const upper = latticeAt(column, row) * (1 - easeAcross) + latticeAt(column + 1, row) * easeAcross;
  const lower = latticeAt(column, row + 1) * (1 - easeAcross) + latticeAt(column + 1, row + 1) * easeAcross;
  return upper * (1 - easeDown) + lower * easeDown;
}

export function smoothStep(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}

// The side of a dune: a long slope up to a sharp crest, then a steep fall.
function duneAt(share) {
  const crest = 0.7;
  if (share < crest) {
    const up = share / crest;
    return up * up * (1.7 - 0.7 * up);
  }
  const down = (1 - share) / (1 - crest);
  return down * down * (3 - 2 * down);
}

// One set of dunes, `wide` metres from crest to crest. Their lines wander, end and fork.
function dunesAt(across, along, wide, shift) {
  const wander = (noiseAt(along / (wide * 2.1) + shift, across / (wide * 3) + shift) - 0.5) * 1.9;
  const place = across / wide + wander;
  const share = 1 - (place - Math.floor(place));
  const tall = smoothStep(0.12, 0.62, noiseAt(along / (wide * 1.7) + shift * 3, across / (wide * 1.5) + 9.5));
  return duneAt(share) * tall;
}

// How flat the sand lies at a place, from 0 to 1, and how high it is where it's flat.
function calmAt(x, z) {
  let calm = 0;
  for (const { at, reach } of LIT_PLACES) {
    calm = Math.max(calm, 1 - smoothStep(reach * 0.75, reach * 1.6,
 Math.hypot(x - at[0], z - at[1])));
  }
  for (const { at, ahead } of CUBES) {
    const forward = (x - at[0]) * ahead[0] + (z - at[1]) * ahead[1];
    const aside = Math.abs((x - at[0]) * ahead[1] - (z - at[1]) * ahead[0]);
    const awayFrom = Math.hypot(Math.max(0, Math.abs(forward) - HALF_CUBE), Math.max(0, aside - HALF_CUBE));
    calm = Math.max(calm, 1 - smoothStep(0, 16, awayFrom));
    if (forward > 0) {
      const past = Math.max(0, forward - HALF_CUBE - ROAD.length);
      calm = Math.max(calm, 1 - smoothStep(ROAD.half, ROAD.half + 11, Math.hypot(Math.max(0, aside), past)));
    }
  }
  return calm;
}

// The height of the sand. Smooth everywhere, so slopes can be measured from it.
export function sandAt(x, z) {
  const across = x * ACROSS_CRESTS[0] + z * ACROSS_CRESTS[1];
  const along = x * ALONG_CRESTS[0] + z * ALONG_CRESTS[1];
  const away = Math.hypot(x - FIELD.at[0], z - FIELD.at[1]);
  const wild = 1 - calmAt(x, z) * 0.94;
  let height = SAND + (noiseAt(x / 52 + 3.1, z / 52 + 7.7) - 0.5) * 5 * wild;
  height += dunesAt(across, along, 27, 1.3) * 6.9 * wild;
  height += dunesAt(across + 9, along, 13, 5.1) * 1.9 * wild;
  // Higher dunes all round, which are the horizon for somebody down here.
  const rim = smoothStep(FIELD.radius - 50, FIELD.radius - 12, away) * wild;
  height += rim * (5 + noiseAt(x / 34 + 20, z / 34) * 9);
  // Sand has blown up against the foot of the cubes.
  height += noiseAt(x / 9 + 1.7, z / 9 + 4.2) * 0.8 * wild;
  const inHollow = Math.hypot(x - HOLLOW.at[0], z - HOLLOW.at[1]) / HOLLOW.radius;
  height -= HOLLOW.depth * (1 - smoothStep(0.1, 1, inHollow));
  // Past the rim it all slides into the dark.
  const fall = Math.max(0, away - FIELD.radius);
  return height - fall * fall * 0.0065 - fall * 0.24 * smoothStep(0, 40, fall) * (0.5 + noiseAt(x / 17, z / 17 + 40));
}

// The height of the road at `forward` metres from the door's face.
export function roadAt(forward) {
  return FLOOR - 0.02 - (Math.min(forward, ROAD.length) / ROAD.length) * 3.9;
}

/* ------------------------------------------------------------------ */
/* In the room                                                          */
/* ------------------------------------------------------------------ */

// The dark hollow round the target in the floor, and the target's own radius.
export const TROUGH = { x: [-9, 9], z: [-9, 7.4], deep: 1.1, target: 4.9 };
// The terrace beside the door, and the steps from it down to the floor at x = foot.
export const TERRACE = { x: [-22, -6.4], z: [14.8, 22], tall: 1.5, foot: -2.5, steps: 8 };

// Heaps of sand on the floor of the room: the middle, half their size and how high they are.
export const HEAPS = [
  { at: [8.6, 19.4], half: [5.6, 3.4], tall: 1.05 },
  { at: [18.6, -5.4], half: [5, 6.4], tall: 2.5 },
  { at: [18.4, 1.6], half: [4.4, 4], tall: 1.3 },
  { at: [-17.6, -2.2], half: [6.2, 5.4], tall: 1.7 },
  { at: [-2.4, 11.6], half: [3.6, 2.6], tall: 0.7 },
  { at: [2.6, -19.6], half: [5.4, 3.8], tall: 1.2 },
  { at: [-15.4, 18.2], half: [5, 3.6], tall: 1, base: 1.5 },
];

// How high the sand lies on the floor of the room, 0 where there is none.
export function heapAt(x, z) {
  let height = 0;
  for (const { at, half, tall, base = 0 } of HEAPS) {
    const gap = Math.hypot((x - at[0]) / half[0], (z - at[1]) / half[1]) + (noiseAt(x / 2.4 + 5, z / 2.4) - 0.5) * 0.3;
    if (gap < 1) {
      const share = 1 - gap * gap;
      height = Math.max(height, base + share * share * tall);
    }
  }
  return height;
}

// How high the bare floor of the room is here, from FLOOR.
function roomFloorAt(x, z) {
  if (z > TERRACE.z[0] && x < TERRACE.foot) {
    const share = Math.min(1, (TERRACE.foot - x) / (TERRACE.foot - TERRACE.x[1]));
    return Math.ceil(share * TERRACE.steps) * (TERRACE.tall / TERRACE.steps);
  }
  const isInTrough = x > TROUGH.x[0] && x < TROUGH.x[1] && z > TROUGH.z[0] && z < TROUGH.z[1];
  if (isInTrough && Math.hypot(x, z) > TROUGH.target) {
    return -TROUGH.deep;
  }
  return 0;
}

// Where an orb can rest: the floor of the room, the way through the door, the
// road, and the sand. Puts it into `result`: { height, kind }.
export function restAt(x, z, nearY, result) {
  result.kind = "none";
  const isInRoom = Math.abs(x) < HALF_ROOM && Math.abs(z) < HALF_ROOM;
  if (isInRoom) {
    if (nearY > FLOOR - 2) {
      result.kind = "land";
      result.height = FLOOR + Math.max(heapAt(x, z), roomFloorAt(x, z));
    }
    return result;
  }
  for (const { at, ahead } of CUBES) {
    const forward = (x - at[0]) * ahead[0] + (z - at[1]) * ahead[1];
    const aside = Math.abs((x - at[0]) * ahead[1] - (z - at[1]) * ahead[0]);
    if (Math.abs(forward) < HALF_CUBE && aside < HALF_CUBE) {
      if (forward > 0 && aside < DOOR.half && at[0] === 0) {
        result.kind = "land";
        result.height = FLOOR;
      } else if (nearY > CUBE_TOP - 1) {
        result.kind = "land";
        result.height = CUBE_TOP;
      }
      return result;
    }
    if (forward > 0 && forward < HALF_CUBE + ROAD.length && aside < ROAD.half) {
      result.kind = "land";
      result.height = Math.max(sandAt(x, z), roadAt(forward - HALF_CUBE));
      return result;
    }
  }
  if (Math.hypot(x - FIELD.at[0], z - FIELD.at[1]) < FIELD.radius + 40) {
    const height = sandAt(x, z);
    if (nearY > height - 6) {
      result.kind = "land";
      result.height = height;
    }
  }
  return result;
}

// Explore: where everything stands in the flooded rooms of Flooded Inspection
// and in the swamp outside. Only numbers and sums, no 3D.
//
// The game's scene begins at the great hall. These rooms lie in front of it,
// in one line, all in one area. From south (+z) to north (-z):
//   the court   reeds, four steps, gold panels and a sloping gate
//   the hall    two rows of heavy pillars under a long slit of light
//   the grove   moss, reeds and a crooked tree, a little higher up
// and from there a gate leads into the great hall. Which way the rooms join
// is a guess; what stands in them follows screenshots.

// The space inside the walls.
export const SIDE = 19;
export const COURT = { from: 136, to: 170, platformFrom: 137, platformTo: 157, floor: 1.3, ceiling: 15 };
export const HALL = { from: 84, to: 134, slabFoot: 10.3, top: 20, slit: 2 };
export const GROVE = { from: 46, to: 82, ceiling: 19 };
export const STEP_HEIGHT = 0.325;
export const STEP_DEPTH = 0.62;
// How high the water stands. The grove lies four steps higher.
export const LOW_WATER = 0;
export const HIGH_WATER = 1;
export const GROVE_FLOOR = 1.3;
export const BED = -1;
// The pillars of the hall: the middle of each pair, and how far off the aisle.
// Three pairs stand before the steps, as in the picture; behind an open bay the
// row goes on, which is a guess.
export const PILLAR_ROWS = [129.2, 123.4, 117.6, 111.8, 100.2, 94.4, 88.6];
export const PILLAR_GAP = 5.8;
export const PILLAR_SIDE = 4.45;
export const PILLAR_HALF = 1.24;
// The gate into the passage to the great hall.
export const GATE = { x: 4.2, z: 47.4 };
// The stone landing on the grove's right: its edge runs slantwise from the
// steps to the wall, then on along it. [x, z] of a place on the edge, and the
// way it goes.
export const LANDING = { x: 5.6, z: 77.6, wayX: 0.67, wayZ: -0.742, long: 11.6 };
export const PATH = { from: 13.4, to: 16.4, start: 69.4 };
// Mounds of moss in the grove: [x, z, radius across, radius along, height].
export const MOUNDS = [
  [0.9, 69.4, 3.4, 2.3, 1], [4.3, 73.4, 2.5, 1.6, 0.62], [6.9, 72.4, 2, 1.7, 0.72], [-2.7, 72.3, 2.7, 1.5, 0.56], [-0.2, 71, 2.2, 1.4, 0.5], [6, 67.6, 1.9, 1.5, 0.5],
  [-12.2, 66, 4, 3.4, 0.7], [11.2, 58.8, 3.4, 2.6, 0.55], [-9, 54, 3.6, 2.8, 0.5], [-14.4, 77.4, 3, 2.4, 0.6], [-8.6, 74.4, 2.4, 1.4, 0.34],
];

// The pyramid, of which the rooms are a small part, and the swamp round it.
export const SWAMP_WATER = -8;
export const PYRAMID = { x: 0, z: 72, half: 167, foot: -14, height: 410, leanX: -139, leanZ: 0 };
export const VIEWPOINT = { x: 120, z: 560, height: 3.2 };
// The smaller one that leans against it.
export const SMALL_PYRAMID = { x: 104, z: 236, half: 100, foot: -14, height: 134, leanX: -4, leanZ: 0 };

function smooth(from, to, value) {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

// Smooth noise from 0 to 1 at a place, the same for everybody.
export function noiseAt(x, z) {
  const left = Math.floor(x);
  const near = Math.floor(z);
  const across = smooth(0, 1, x - left);
  const along = smooth(0, 1, z - near);
  function corner(stepX, stepZ) {
    const wave = Math.sin((left + stepX) * 127.1 + (near + stepZ) * 311.7) * 43758.5453;
    return wave - Math.floor(wave);
  }
  const first = corner(0, 0) * (1 - across) + corner(1, 0) * across;
  const second = corner(0, 1) * (1 - across) + corner(1, 1) * across;
  return first * (1 - along) + second * along;
}

// The height of a mound of moss over the grove's water, or below it.
export function mossAt(x, z) {
  let height = -0.7;
  for (const [middleX, middleZ, wide, long, high] of MOUNDS) {
    const away = Math.hypot((x - middleX) / wide, (z - middleZ) / long) + (noiseAt(x * 0.9, z * 0.9) - 0.5) * 0.34;
    if (away < 1.5) {
      height = Math.max(height, high * (1 - away * away) * 1.05 + (noiseAt(x * 1.9 + 7, z * 1.9) - 0.5) * 0.24 + (noiseAt(x * 5.3 + 2, z * 5.3) - 0.5) * 0.13);
    }
  }
  return HIGH_WATER + height;
}

// Whether a place in the grove is on the dry stone of the landing or its path.
export function isOnLanding(x, z) {
  const along = (x - LANDING.x) * LANDING.wayX + (z - LANDING.z) * LANDING.wayZ;
  const across = -(x - LANDING.x) * LANDING.wayZ + (z - LANDING.z) * LANDING.wayX;
  if (z < PATH.start) {
    return x > PATH.from && x < PATH.to;
  }
  return across > 0 && along < LANDING.long;
}

// Steps going up towards the north from `start`: how high they are at z.
export function stepAt(z, start, foot, count) {
  const passed = Math.floor((start - z) / STEP_DEPTH) + 1;
  return foot + Math.max(0, Math.min(count, passed)) * STEP_HEIGHT;
}

// How far a place is out over the pyramid's side at this height: below 0 it is
// inside.
export function outsidePyramid(x, y, z, pyramid = PYRAMID) {
  const up = (y - pyramid.foot) / pyramid.height;
  const half = pyramid.half * (1 - up);
  const aside = Math.max(Math.abs(x - pyramid.x - pyramid.leanX * up), Math.abs(z - pyramid.z - pyramid.leanZ * up)) - half;
  // Below its foot it goes no further.
  return Math.max(aside, pyramid.foot - y);
}

// The swamp's land: shelves of rock with moss on top, some low and some high,
// and deep green water between them.
export function swampAt(x, z) {
  const toPyramid = Math.max(Math.abs(x - PYRAMID.x), Math.abs(z - PYRAMID.z)) - PYRAMID.half;
  const bend = noiseAt(x * 0.017 + 3, z * 0.017 + 9);
  const shelf = noiseAt(x * 0.0085 + 40, z * 0.0105 + 12) * 0.62 + bend * 0.38;
  const ragged = (noiseAt(x * 0.075, z * 0.075) - 0.5) * 0.09 + (noiseAt(x * 0.21, z * 0.21) - 0.5) * 0.035;
  const place = shelf + ragged;
  let height = SWAMP_WATER - 4;
  // Far off, where the land is made of large pieces, its cliffs are slopes, so
  // that the shores keep smooth outlines.
  const soft = smooth(90, 330, Math.hypot(x - VIEWPOINT.x, z - VIEWPOINT.z)) * 0.07;
  height += smooth(0.5 - soft, 0.535 + soft, place) * 6.4;
  height += smooth(0.6 - soft, 0.625 + soft, place) * 5;
  height += smooth(0.7 - soft, 0.72 + soft, place) * 5.5;
  height += (noiseAt(x * 0.05 + 5, z * 0.05) - 0.5) * 1.6 + (noiseAt(x * 0.16, z * 0.16) - 0.5) * 0.7;
  // Land to stand on at the place the swamp is looked at from.
  const aside = x - VIEWPOINT.x;
  const ahead = VIEWPOINT.z - z;
  const toView = Math.hypot(aside * 0.36, ahead + 2);
  const stand = 1 - smooth(15, 23, toView + (noiseAt(x * 0.12, z * 0.12) - 0.5) * 4);
  height += (VIEWPOINT.height + (noiseAt(x * 0.16, z * 0.16) - 0.5) * 1.5 + (noiseAt(x * 0.7, z * 0.7) - 0.5) * 0.25 - height) * stand;
  // Open water in front of it, and round the pyramid's foot.
  const lane = 1 - smooth(18, 46, Math.abs(x - VIEWPOINT.x + 24 + (VIEWPOINT.z - z) * 0.12));
  if (z < VIEWPOINT.z - 30 && z > VIEWPOINT.z - 230) {
    height -= lane * 12 * smooth(30, 70, VIEWPOINT.z - z);
  }
  const toSmall = Math.max(Math.abs(x - SMALL_PYRAMID.x), Math.abs(z - SMALL_PYRAMID.z)) - SMALL_PYRAMID.half;
  height -= (1 - smooth(26, 62, Math.min(toPyramid, toSmall) + (bend - 0.5) * 30)) * 16;
  // The shelves of the picture: a broad low one in the middle, and a high one
  // on the right, overgrown, close by.
  const wander = (noiseAt(x * 0.055, z * 0.055) - 0.5) * 26 + (noiseAt(x * 0.19, z * 0.19) - 0.5) * 8;
  const middle = smooth(0, 3.5, Math.min(aside + 72, 18 - aside, ahead - 74, 150 - ahead) + wander);
  height = Math.max(height, SWAMP_WATER + middle * (8.4 + bend * 3.4 + (noiseAt(x * 0.1, z * 0.1) - 0.5) * 1.4) - 3 * (1 - middle));
  const right = smooth(0, 4, Math.min(aside - 2, 120 - aside, ahead - 32 + aside * 0.12, 92 - ahead) + wander * 0.4);
  return Math.max(height, SWAMP_WATER + right * (12.4 + bend * 2 + (noiseAt(x * 0.13, z * 0.13) - 0.5) * 1.6) - 3 * (1 - right));
}

// The passage from the grove down to the great hall: half its width, its height
// and its ends. It comes out between two of the great hall's leaning slabs. No
// picture shows it.
export const PASSAGE = { x: 4.2, half: 1.9, high: 6.2, from: 33.1, to: 46.6 };

// How high its floor lies at `z`.
export function passageAt(z) {
  return GROVE_FLOOR * smooth(PASSAGE.from + 1, PASSAGE.to - 1, z);
}

// Whether a place is in the flooded rooms or in the passage to them.
export function isInFlooded(x, y, z) {
  if (z > GROVE.from - 1 && z < COURT.to) {
    return Math.abs(x) < SIDE && y > -2 && y < 24.4;
  }
  return isInPassage(x, y, z);
}

export function isInPassage(x, y, z) {
  return z >= PASSAGE.from && z <= PASSAGE.to && Math.abs(x - PASSAGE.x) < PASSAGE.half && y > -0.5 && y < PASSAGE.high + 1;
}

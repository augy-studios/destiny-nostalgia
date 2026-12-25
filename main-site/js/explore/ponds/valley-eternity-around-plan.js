// Explore: where everything stands in the Valley, in Eternity. Only numbers and
// sums, so that the lake, the land, the cliffs and the wreck all agree.
//
// x grows to the right and z towards you. You start on the white slab and look
// along -z, over the lake, at the wreck, the planet and the star. The numbers
// were worked out from pictures of the real place taken from the slab and from
// the beam: the ways to the same things from both give how far off they are.
// Colours are written as they look on the screen, [red, green, blue] to 255.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const LAKE_LEVEL = -0.2;
// The slab's top, which orbs start over.
export const SLAB_TOP = 0.7;
// The middle the cliffs are measured round: every line out from it crosses
// them once.
export const MIDDLE = [-5, -35];
// The picture of the dyes on the walls reaches up to here.
export const DYE_HEIGHT = 84;
// The way to the light, high over the star.
export const LIGHT_WAY = [-0.36, 0.62, -0.7];

/* ------------------------------------------------------------------ */
/* Outlines                                                             */
/* ------------------------------------------------------------------ */

// The white slab, straight-edged, with the corner that stands out into the water.
export const SLAB = [[-14, 3], [-11.5, -8.6], [-1.6, -10.8], [0.8, -6.6], [16, -9.2], [27, -6], [31, 7], [19, 17], [2, 19], [-12, 13]];

// The water's edge.
const LAKE = [
  [17, -10], [23, -16], [19, -25], [13, -36], [8, -47], [4, -56], [0, -64], [-1, -67], [-5, -69], [-13, -70.5], [-21, -73.5], [-26, -79], [-28, -87], [-30, -93], [-35, -101],
  [-42, -102], [-50, -98], [-56, -89], [-58, -77], [-57, -64], [-53, -52], [-48, -40], [-43, -30], [-33, -21], [-28.5, -11], [-28, -2], [-31, 8],
  [-34, 19], [-35, 31], [-36, 44], [-40, 58], [-43, 72], [-44, 88], [-38, 92], [-33, 74], [-28, 58], [-23, 42], [-19, 28], [-15, 15], [-13, 4], [-10, -8], [-2, -10.4], [1, -6.2],
];

// The foot of the cliffs, all the way round, clockwise from the front left:
// [x, z, how high the cliff stands there].
export const CLIFF_FOOT = [
  [-76, -104, 27], [-62, -116, 25], [-46, -124, 23], [-28, -129, 23], [-10, -137, 25], [6, -140, 29], [22, -138, 36], [36, -131, 46], [48, -119, 57],
  [56, -104, 68], [62, -88, 80], [67, -70, 88], [70, -50, 84], [69, -30, 78], [65, -10, 72], [60, 8, 66], [52, 24, 60], [38, 35, 56], [20, 41, 52],
  [4, 43, 54], [-8, 46, 52], [-17, 53, 50], [-22, 65, 46], [-26, 80, 44], [-32, 96, 38], [-50, 104, 34], [-54, 91, 38], [-49, 77, 44], [-48, 65, 46],
  [-52, 53, 42], [-66, 40, 44], [-76, 22, 48], [-81, 0, 50], [-83, -24, 46], [-84, -48, 38], [-84, -74, 31], [-82, -92, 28],
];

// How far (metres) a place is inside an outline; below 0 outside it.
export function insideOutline(outline, pointX, pointZ) {
  let isInside = false;
  let nearest = Infinity;
  for (let index = 0; index < outline.length; index += 1) {
    const from = outline[index];
    const to = outline[(index + 1) % outline.length];
    const wayX = to[0] - from[0];
    const wayZ = to[1] - from[1];
    const share = Math.min(1, Math.max(0, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    const offX = pointX - from[0] - wayX * share;
    const offZ = pointZ - from[1] - wayZ * share;
    nearest = Math.min(nearest, offX * offX + offZ * offZ);
    if (from[1] > pointZ !== to[1] > pointZ && pointX < from[0] + (wayX * (pointZ - from[1])) / wayZ) {
      isInside = !isInside;
    }
  }
  if (isInside) {
    return Math.sqrt(nearest);
  }
  return -Math.sqrt(nearest);
}

/* ------------------------------------------------------------------ */
/* The wreck's own places                                               */
/* ------------------------------------------------------------------ */

// The middle of its round floor, and the way the beam points: from the lake
// straight in over the floor.
export const FLOOR = { x: -10.9, z: -89.2, top: 2.5, radius: 14 };
const AHEAD = [0.358, -0.934];

// A place at the wreck in the world: `right` and `ahead` in metres from the
// middle of the floor, for somebody who comes along the beam.
export function wreckPlace(right, height, ahead) {
  return [FLOOR.x - AHEAD[1] * right + AHEAD[0] * ahead, height, FLOOR.z + AHEAD[0] * right + AHEAD[1] * ahead];
}

// The same the other way round: [right, ahead] of a place in the world.
function atWreck(pointX, pointZ) {
  const offX = pointX - FLOOR.x;
  const offZ = pointZ - FLOOR.z;
  return [-offX * AHEAD[1] + offZ * AHEAD[0], offX * AHEAD[0] + offZ * AHEAD[1]];
}

// The beam: how wide and deep it is, and from where to where it runs.
// Its end lies on the round floor: a hand higher, or the two would flicker through
// each other.
export const BEAM = { halfWide: 1.8, bottom: 0.2, top: 2.6, from: -57, to: -9 };
// The low round disc in the water with the gold ball over it.
export const DISC = { x: -24, z: -71, radius: 1.9, top: 0.12 };

/* ------------------------------------------------------------------ */
/* The land                                                             */
/* ------------------------------------------------------------------ */

// White shoals that nearly reach the surface, and a few that break it:
// [x, z, half its length, half its width, turn, height of its top].
const SHOALS = [
  [-33, -76, 6.5, 2.2, 0.5, -0.05], [-40, -84, 5, 1.6, 0.9, -0.12], [-45, -74, 7, 1.7, 0.2, -0.02], [-38, -66, 5.5, 2.4, 0.3, -0.42], [-47, -90, 5, 2, 1.1, -0.04], [-36, -93, 4, 1.4, 0.7, -0.08],
  [-24, -71, 4.5, 3, 0.2, -0.36], [-44, -58, 6, 2.6, 1.2, -0.5], [-30, -57, 8, 3, 0.8, -0.7], [-37, -46, 5, 2, 1.4, -0.65], [-8, -52, 7, 2.6, 0.7, -0.35], [5, -40, 6, 2.6, 1.1, -0.4], [-49, -81, 3.4, 1.3, 0.1, 0],
  [14, -19, 5, 2.4, 1.2, -0.5], [-31, 40, 4, 2, 1.4, -0.5],
];

// The low ledges of cracked rock on the right bank: lines [x, z] that a step of
// `rise` metres runs along, on the side away from the water.
const LEDGES = [
  { rise: 1.7, line: [[4, -70], [8, -62], [13, -53], [16, -44], [24, -32], [31, -22]] },
  { rise: 2.1, line: [[7, -76], [13, -66], [20, -55], [29, -42], [38, -28], [44, -14]] },
  { rise: 1.4, line: [[22, -66], [33, -52], [42, -38], [49, -22]] },
];

// What beyondLine() found last: how far beyond, and how much it counts.
const beyond = { away: 0, share: 0 };

// How far a place lies beyond a line, away from the lake (above 0), or on its
// near side; the ends fade it out through `share`.
function beyondLine(line, pointX, pointZ) {
  let nearest = Infinity;
  beyond.away = 0;
  beyond.share = 0;
  for (let index = 0; index + 1 < line.length; index += 1) {
    const from = line[index];
    const wayX = line[index + 1][0] - from[0];
    const wayZ = line[index + 1][1] - from[1];
    const long = Math.hypot(wayX, wayZ);
    const along = ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / long;
    const held = Math.min(long, Math.max(0, along));
    const offX = pointX - from[0] - (wayX * held) / long;
    const offZ = pointZ - from[1] - (wayZ * held) / long;
    const away = Math.hypot(offX, offZ);
    if (away < nearest) {
      nearest = away;
      let side = -1;
      if (offX * -wayZ + offZ * wayX < 0) {
        side = 1;
      }
      beyond.away = side * away;
      beyond.share = 1;
      if (index === 0 && along < 0) {
        beyond.share = smoothStep(9, 0, -along);
      }
      if (index + 2 === line.length && along > long) {
        beyond.share = smoothStep(9, 0, along - long);
      }
    }
  }
}

// How high the land lies `away` metres from the water, by which side it is on.
function bankHeight(pointX, pointZ, away, toCliff) {
  // A soft white beach first.
  let height = 0.1 + 0.85 * smoothStep(0, 7, away) + 0.035 * Math.max(0, away - 4);
  // The right bank climbs in a long slope to the foot of the stained wall.
  const right = smoothStep(4, 40, pointX) * smoothStep(-118, -84, pointZ) * smoothStep(12, -14, pointZ);
  height += right * 9.5 * smoothStep(36, 3, toCliff);
  // Rubble has gathered against every cliff.
  height += (2.2 + 3 * smoothStep(20, 40, pointZ) * smoothStep(-15, 0, pointX)) * smoothStep(15, 0, toCliff);
  // The dune beside the great boulder on the left.
  height += 3.6 * Math.exp(-((pointX + 62) * (pointX + 62)) / 190 - ((pointZ + 44) * (pointZ + 44)) / 480);
  return height;
}

// The land without the grain of its surface.
function plainHeight(pointX, pointZ, toLake, toCliff) {
  let height = 0;
  if (toLake > 0) {
    height = LAKE_LEVEL - 0.02 - 3.6 * smoothStep(0, 12, toLake) - 0.05 * Math.min(toLake, 3);
    for (const shoal of SHOALS) {
      const offX = pointX - shoal[0];
      const offZ = pointZ - shoal[1];
      const reach = shoal[2] + shoal[3];
      if (Math.abs(offX) > reach * 1.6 || Math.abs(offZ) > reach * 1.6) {
        continue;
      }
      const long = (offX * Math.cos(shoal[4]) + offZ * Math.sin(shoal[4])) / shoal[2];
      const wide = (offZ * Math.cos(shoal[4]) - offX * Math.sin(shoal[4])) / shoal[3];
      const wander = 0.7 * (fractalNoise(pointX * 0.5, pointZ * 0.5, 77, 2) - 0.5);
      const cover = smoothStep(1.35, 0.35, Math.sqrt(long * long + wide * wide) + wander);
      height += (shoal[5] - height) * cover;
    }
    return height;
  }
  height = LAKE_LEVEL + bankHeight(pointX, pointZ, -toLake, toCliff);
  for (const ledge of LEDGES) {
    beyondLine(ledge.line, pointX, pointZ);
    const broken = 3.4 * (fractalNoise(pointX * 0.16 + 9, pointZ * 0.16, 41, 3) - 0.5);
    const away = beyond.away + broken;
    // A steep face, then a top that falls back to the slope.
    height += ledge.rise * beyond.share * smoothStep(-0.5, 0.7, away) * (1 - 0.55 * smoothStep(3, 13, away));
  }
  return height;
}

// The height of the land, and of the lake's bed, at a place.
export function landHeightAt(pointX, pointZ) {
  const wander = 2.4 * (fractalNoise(pointX * 0.1 + 3, pointZ * 0.1 + 8, 12, 3) - 0.5);
  let toLake = insideOutline(LAKE, pointX, pointZ);
  toLake += wander * smoothStep(0, 5, Math.abs(insideOutline(SLAB, pointX, pointZ)));
  const toCliff = insideOutline(CLIFF_FOOT, pointX, pointZ);
  let height = plainHeight(pointX, pointZ, toLake, toCliff);
  if (toLake < 0) {
    const grain = fractalNoise(pointX * 0.22, pointZ * 0.22, 5, 3) - 0.5;
    const fine = fractalNoise(pointX * 0.7 + 4, pointZ * 0.7, 19, 2) - 0.5;
    height += (1.3 * grain + 0.34 * fine) * smoothStep(1, 9, -toLake);
  }
  // Level under the wreck's floor and under the slab.
  const [right, ahead] = atWreck(pointX, pointZ);
  const underWreck = smoothStep(1.35, 0.85, Math.hypot(right / 20, (ahead - 6) / 21));
  if (underWreck > 0 && toLake < 0) {
    height += (2.3 + 0.4 * (fractalNoise(pointX * 0.3, pointZ * 0.3, 8, 2) - 0.5) - height) * underWreck * smoothStep(0, 3.5, -toLake);
  }
  const onSlab = insideOutline(SLAB, pointX, pointZ);
  if (onSlab > -9) {
    // White sand and dust lies up to the slab's edge behind.
    const sand = SLAB_TOP - 0.16 + 0.12 * (fractalNoise(pointX * 0.4, pointZ * 0.4, 23, 2) - 0.5);
    let level = sand;
    if (onSlab > 0) {
      level = SLAB_TOP - 0.16 - 0.5 * smoothStep(0, 1, onSlab);
      height = Math.min(height, level);
    } else if (toLake < 0) {
      height += (level - height) * smoothStep(-9, -0.4, onSlab) * smoothStep(0, 3, -toLake);
    }
  }
  return height;
}

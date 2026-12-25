// Explore: where everything stands at the Landing, and the shape of its land
// (see the-landing-around.js). Metres, as everywhere: the player of Fishing
// stands at 0, 0 and looks along -z at the copper woman; right is +x.
//
// The places come from two pictures that look at each other. One is the view of
// the pond, whose drawing js/fishing/ponds/the-landing-brush.js still measures
// in; the other shows the garden from the great wall. Where the lines of sight
// of both cross, there a thing stands.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const WATER = -0.2;
// The wide turquoise lagoon far under the cliffs.
export const LAGOON = -42;
// The way to the sun, as in Fishing.
export const SUN_WAY = [-0.5003, 0.7205, 0.4803];
// The way to the middle of the storm: over the cliff at the player's back.
export const STORM_WAY = [0.66, 0.75];

// The great wall. Its own axes: x runs along it to the fall, z out of it into
// the garden. The red door is its middle, `floor` the terrace before the door.
export const WALL = { x: -36, z: -75, turn: 0.857, floor: 6.2, top: 17.4, left: -21, right: 23 };
// Where the great fall comes over the wall, along it, and how wide it is.
export const WALL_FALL = { along: 18.4, halfWide: 1.7 };
export const HOUSE = { x: -37, z: -51, turn: 0.95 };
export const PILLARS = [
  { x: 4, z: -23.8, wide: 3, top: 11.3, turn: -0.78 },
  { x: 10.4, z: -33.6, wide: 3.4, top: 12.4, turn: -0.7 },
];
export const BRIDGE = { x: 20, z: -27, turn: 0.12, radius: 2.9 };
export const DRUM = { x: 7, z: -13.4 };
export const PERGOLA = { x: 3.4, z: -57, turn: 2.27, long: 23, wide: 11, tall: 5.1 };
export const FOUNTAIN = { x: -12, z: -65 };
export const MOUND = { x: -14, z: -40, radius: 7.4 };
// The round platform with the pink tree, over the gorge.
export const TREE_DECK = { x: 56, z: -20, y: 5.2, radius: 7 };
// The low cave behind the end of the pond.
export const CAVE = { x: 7, z: 24.5, halfWide: 5.2, tall: 3.6 };
export const TOWER = { x: -142, z: -262, rim: 128, radius: 62 };

// The outline of the water in the garden.
const POND_LINE = [
  [-20, -5.2], [-17, -7.7], [-13.5, -9.9], [-8, -12.4], [-3, -13.8], [2, -15.4], [3.7, -14.6], [5.6, -15.3], [7, -16.6], [9, -18], [12.4, -18.8], [15.3, -21],
  [16.6, -25], [17, -30], [16.4, -38], [16.6, -47], [16, -60], [26, -60], [25.4, -46], [24.4, -36], [23.4, -30], [23, -24], [23.4, -17], [22.4, -10], [21.4, -2], [21.6, 7], [19, 14.5], [13, 18.5], [12, 40], [3, 40], [2, 18.5], [-3, 17],
  [-7, 13], [-5.6, 9.4], [1, 8.6], [7, 6.6], [10, 2], [9.4, -2], [5.4, -3.9], [0, -4.1], [-5, -4], [-12, -3.7], [-17, -3.1],
];
// The rim of the garden's own island, and of the one across the gorge.
export const HOME_RIM = [
  [-74, 4], [-80, -26], [-79, -58], [-84, -84], [-72, -114], [-48, -130], [-18, -130], [6, -118], [14, -100], [15, -82], [20, -68], [21, -55], [28, -48], [34, -36], [37, -18], [38, 2], [40, 22], [38, 46], [18, 62], [-12, 62], [-42, 54], [-64, 32],
];
export const EAST_RIM = [
  [76, -52], [92, -66], [116, -60], [132, -30], [130, 8], [112, 34], [90, 40], [76, 26], [80, 4], [74, -14], [72, -34],
];

// How far a place is inside (+) or outside (-) a closed outline, in metres.
export function insideBy(line, pointX, pointZ) {
  let nearest = Infinity;
  let isInside = false;
  for (let index = 0, before = line.length - 1; index < line.length; before = index, index += 1) {
    const [fromX, fromZ] = line[before];
    const [toX, toZ] = line[index];
    const wayX = toX - fromX;
    const wayZ = toZ - fromZ;
    const share = Math.max(0, Math.min(1, ((pointX - fromX) * wayX + (pointZ - fromZ) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    nearest = Math.min(nearest, Math.hypot(pointX - fromX - wayX * share, pointZ - fromZ - wayZ * share));
    if ((fromZ > pointZ) !== (toZ > pointZ) && pointX < fromX + ((pointZ - fromZ) / (toZ - fromZ)) * wayX) {
      isInside = !isInside;
    }
  }
  if (isInside) {
    return nearest;
  }
  return -nearest;
}

// How far a place is from a line of points.
export function lineDistance(line, pointX, pointZ) {
  let nearest = Infinity;
  for (let index = 1; index < line.length; index += 1) {
    const [fromX, fromZ] = line[index - 1];
    const wayX = line[index][0] - fromX;
    const wayZ = line[index][1] - fromZ;
    const share = Math.max(0, Math.min(1, ((pointX - fromX) * wayX + (pointZ - fromZ) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    nearest = Math.min(nearest, Math.hypot(pointX - fromX - wayX * share, pointZ - fromZ - wayZ * share));
  }
  return nearest;
}

// A soft number between 0 and 1 for a place in space, for bumps on rock.
export function lumpAt(pointX, pointY, pointZ, seed, octaves = 2) {
  return fractalNoise(pointX * 0.8 + pointZ * 0.64 + 90, pointY * 0.9 - pointZ * 0.5 + pointX * 0.32 + 90, seed, octaves);
}

// A place in the axes of the great wall: [along it, out of it].
export function onWall(pointX, pointZ) {
  const offX = pointX - WALL.x;
  const offZ = pointZ - WALL.z;
  return [offX * Math.cos(WALL.turn) - offZ * Math.sin(WALL.turn), offX * Math.sin(WALL.turn) + offZ * Math.cos(WALL.turn)];
}

// The cliff round the back of the pond: [x, z, height of its top].
export const BACK_CLIFF = [
  [35.5, -26.6, 0.6], [34.6, -23.4, 4], [32, -18.6, 9], [30, -9, 14], [30, 4, 20], [27, 14, 24], [20, 21, 25.5], [7, 23.6, 27], [-6, 21.4, 26], [-16, 17, 24], [-24, 9, 19], [-33, 0, 15], [-45, -10, 17], [-49, -24, 22], [-49, -37, 27], [-54, -52, 27], [-64, -62, 22],
];

// The height of a row of [x, z, height] at the point of it nearest to a place,
// and how far off that is.
function nearestOn(rows, pointX, pointZ, answer) {
  answer.away = Infinity;
  for (let index = 1; index < rows.length; index += 1) {
    const from = rows[index - 1];
    const to = rows[index];
    const wayX = to[0] - from[0];
    const wayZ = to[1] - from[1];
    const share = Math.max(0, Math.min(1, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    const offX = pointX - from[0] - wayX * share;
    const offZ = pointZ - from[1] - wayZ * share;
    const away = Math.hypot(offX, offZ);
    if (away < answer.away) {
      answer.away = away;
      answer.height = from[2] + (to[2] - from[2]) * share;
      // The row runs with the garden on its left.
      answer.isBehind = wayX * offZ - wayZ * offX < 0;
    }
  }
  return answer;
}

const nearest = { away: 0, height: 0, isBehind: false };

// The slope of the pond's own two banks (js/fishing/ponds/the-landing-bank.js),
// which stay as they are: this land lies a little under them and goes on behind.
const LEFT_BACK = [[-21, -11.6], [-13, -15.2], [-9, -17], [-6, -16.4], [-3.1, -13.8]];
const LEFT_TOP = [[-21, 3.5], [-15, 3.3], [-12, 3.0], [-10, 2.7], [-8.6, 1.95], [-7, 1.6], [-5.6, 1.4], [-3, 1.6]];
const RIGHT_BACK = [[1.7, -16.1], [4.4, -17.2], [7, -19.2], [12.4, -22.4], [15, -23]];
const RIGHT_TOP = [[1.7, 1.2], [3.8, 1.1], [6, 1.25], [8, 1.15], [10.5, 0.85], [12.4, 0.5], [15, 0.4]];

// The value of [place, value] rows at a place.
export function valueAt(rows, place) {
  if (place <= rows[0][0]) {
    return rows[0][1];
  }
  for (let index = 1; index < rows.length; index += 1) {
    if (place <= rows[index][0]) {
      const share = (place - rows[index - 1][0]) / (rows[index][0] - rows[index - 1][0]);
      return rows[index - 1][1] + (rows[index][1] - rows[index - 1][1]) * share;
    }
  }
  return rows[rows.length - 1][1];
}

// How far a place is out of the water: below 0 in it.
export function shoreAt(pointX, pointZ) {
  const wander = (fractalNoise(pointX * 0.42 + 20, pointZ * 0.42 + 20, 31, 2) - 0.5) * 1.5;
  return -insideBy(POND_LINE, pointX, pointZ) + wander;
}

// The lie of the garden, dry, before the water and the cliffs are cut.
function gardenAt(pointX, pointZ) {
  let height = 1.5 + 0.5 * smoothStep(-28, -60, pointZ) + 0.7 * (fractalNoise(pointX * 0.09 + 40, pointZ * 0.09 + 40, 5, 2) - 0.5);
  // The bank before the house climbs to its foot.
  const [along, out] = onWall(pointX, pointZ);
  height += 3.4 * smoothStep(16, 2, Math.hypot(pointX - HOUSE.x, pointZ - HOUSE.z) - 6);
  height += 1.9 * smoothStep(-10, -20, pointX) * smoothStep(-38, -10, pointZ);
  // The foot of the great wall lies a little higher.
  height += 1.1 * smoothStep(16, 4, out) * smoothStep(WALL.right + 4, WALL.right - 10, along);
  // The mound with the ring of steps.
  const ring = Math.hypot(pointX - MOUND.x, pointZ - MOUND.z);
  height += 1.35 * smoothStep(MOUND.radius, MOUND.radius - 2.2, ring);
  // Earth heaped up round the pillars, over their moss rocks.
  for (const pillar of PILLARS) {
    height += 1.2 * smoothStep(7, 2, Math.hypot(pointX - pillar.x, pointZ - pillar.z));
  }
  return height;
}

// The land of the garden's island. The cliffs' faces are bodies of their own and
// cover the steep steps in it.
function homeAt(pointX, pointZ, isRoof) {
  let height = gardenAt(pointX, pointZ);
  if (pointX > -21.5 && pointX < -3 && pointZ < -4) {
    const back = valueAt(LEFT_BACK, pointX);
    height = height + (valueAt(LEFT_TOP, pointX) - height) * smoothStep(back - 7, back, pointZ);
  } else if (pointX > 1.6 && pointX < 15 && pointZ < -12) {
    const back = valueAt(RIGHT_BACK, pointX);
    height = height + (valueAt(RIGHT_TOP, pointX) - height) * smoothStep(back - 6, back, pointZ);
  }
  // The bank the player stands on is low.
  height += (0.35 - height) * smoothStep(-8, -4.5, pointZ) * smoothStep(-26, -14, pointX) * smoothStep(16, 9, pointX);
  // Behind the great wall is the upper town, on its left a rocky hill.
  const [along, out] = onWall(pointX, pointZ);
  const town = smoothStep(-1.2, -3.4, out) * smoothStep(WALL.right + 9, WALL.right + 3, along);
  height += (WALL.top - 0.1 - height) * town;
  // The rock on the right of the fall, where the pink house stands.
  const rock = smoothStep(9.5, 5.5, Math.hypot((along - WALL.right - 7) * 0.8, out + 9));
  height += (13.6 - height) * rock * (1 - town);
  // The high cliff round the back.
  nearestOn(BACK_CLIFF, pointX, pointZ, nearest);
  let behind = -nearest.away;
  if (nearest.isBehind) {
    behind = nearest.away;
  }
  const crest = nearest.height + 2.6 * smoothStep(2, 18, behind) + 3 * (fractalNoise(pointX * 0.1 + 60, pointZ * 0.1 + 60, 9, 2) - 0.5) * smoothStep(1, 9, behind);
  height += (Math.max(height, crest) - height) * smoothStep(0.4, 2.6, behind) * smoothStep(-74.4, -40, -Math.max(0, -out - 1) * 9);
  // The pond, and its banks that slope into it.
  const shore = shoreAt(pointX, pointZ);
  if (shore < 9 && pointZ < 22) {
    const bank = WATER + 0.02 + 0.32 * shore - 0.5 * smoothStep(0, -5, shore);
    height = Math.min(height, Math.max(bank, -1.35) + Math.max(0, shore - 1.2) * 0.9);
  }
  if (!isRoof && pointZ > 17 && pointZ < 42 && Math.abs(pointX - CAVE.x) < CAVE.halfWide + 1.5) {
    // The water goes on into the low cave.
    height = Math.min(height, -0.7 + 2.2 * smoothStep(CAVE.halfWide - 1.2, CAVE.halfWide + 1.4, Math.abs(pointX - CAVE.x)) + 1.9 * smoothStep(36, 41, pointZ));
  }
  // Under the pond's own banks.
  if (pointX > -21 && pointX < -3.1 && pointZ > valueAt(LEFT_BACK, pointX) + 0.3 && pointZ < -4) {
    height -= 0.75 * smoothStep(0.3, 1.2, pointZ - valueAt(LEFT_BACK, pointX));
  }
  if (pointX > 1.7 && pointX < 12.4 && pointZ > valueAt(RIGHT_BACK, pointX) + 0.3 && pointZ < -13) {
    height -= 0.6 * smoothStep(0.3, 1.2, pointZ - valueAt(RIGHT_BACK, pointX));
  }
  return height;
}

// How far inside its ragged rim a place on an island is, in metres.
export function rimAt(line, pointX, pointZ) {
  return insideBy(line, pointX, pointZ) + (fractalNoise(pointX * 0.12 + 70, pointZ * 0.12 + 70, 17, 2) - 0.5) * 5;
}

// The height of the land, and far down where there is none. With `isRoof` it is
// that of the ground over the low cave instead of the cave's own.
export function heightAt(pointX, pointZ, isRoof = false) {
  const home = rimAt(HOME_RIM, pointX, pointZ);
  if (home > 0) {
    // The channel runs out over the rim.
    const isChannel = shoreAt(pointX, pointZ) < 0.5 && pointZ < -40;
    if (isChannel) {
      return -1.1;
    }
    return homeAt(pointX, pointZ, isRoof) - 1.2 * smoothStep(3, 0, home);
  }
  const east = rimAt(EAST_RIM, pointX, pointZ);
  if (east > 0) {
    return eastAt(pointX, pointZ) - 1.2 * smoothStep(3, 0, east);
  }
  return LAGOON - 6;
}

// Where the cliff across the gorge stands (x), all along it.
export function eastCliffAt(pointZ) {
  return 98 + 0.12 * pointZ + 5 * (fractalNoise(pointZ * 0.12 + 40, 3, 29, 2) - 0.5);
}

// The land across the gorge: a green shelf before a high cliff.
function eastAt(pointX, pointZ) {
  const shelf = 4.6 + 2 * (fractalNoise(pointX * 0.1 + 10, pointZ * 0.1 + 10, 23, 2) - 0.5);
  const back = pointX - eastCliffAt(pointZ);
  return shelf + (29 + 5 * fractalNoise(pointX * 0.08 + 30, pointZ * 0.08 + 30, 41, 2)) * smoothStep(0, 2.4, back);
}

// The paths, laid with blue and white mosaic: [x, z] rows and how wide.
export const PATHS = [
  { wide: 5, line: [[17, -31.5], [13, -36], [8, -40], [1, -43], [-5, -48], [-9, -55], [-13, -61], [-18, -66], [-25, -69]] },
  { wide: 4, line: [[-5, -48], [-9, -46], [-15, -49], [-20, -55], [-22, -62], [-18, -66]] },
  { wide: 3.4, line: [[-1, -43], [-5, -37], [-10, -33], [-17, -31], [-23, -36], [-22, -46], [-15, -49]] },
  { wide: 3.4, line: [[23, -32], [28, -30], [36, -24]] },
];

// Explore: the lie of the land in the Dark Forest (see dark-forest-around.js).
//
// The front half follows the pictures of the real place: the marsh with the white
// fragment on its islet, a tongue of dead wood behind it, a misty valley to the left
// of that, and a steep black slope on the right. Nobody ever took a picture the other
// way, so the rest is the same forest going on, with a stream, a clearing and an old
// path in it, which are real looks at places of our own.
//
// In metres. Ahead is -z, left is -x.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const WATER = -0.2;
// The field of ground, and the sunk edge it ends with.
export const FIELD = { left: -138, right: 138, far: -206, near: 128 };
const EDGE = { halfWide: 118, halfDeep: 151, middleZ: -39, wide: 26 };
// Where the white fragment stands, and how tall it is.
export const FRAGMENT = { x: 3.4, z: -30, tall: 8.8 };
// The way to the Shard: the light comes from there.
export const SHARD_WAY = [0.16, 0.42, -0.893];

// The water: ellipses [x, z, half width, half depth, turn].
const POOLS = [
  [-2, -23, 27, 19, 0], [-40, -30, 26, 21, 0.2], [-15, -62, 11, 28, 0.16], [-24, -104, 13, 30, 0.22], [22, -20, 12, 10, 0],
];
// Low ground that stands out of it: [x, z, half width, half depth, height, turn].
const ISLETS = [
  [3.6, -29.6, 6.6, 3.9, 0.42, 0.05], [-7.5, -25, 3.6, 1.8, 0.12, 0.2], [12.5, -26, 3.4, 1.5, 0.1, -0.2], [-1, -21.5, 4.2, 1.1, 0.06, 0.05],
  [-20.5, -30, 6, 4.6, 0.55, 0.1], [-38, -22, 5, 3, 0.35, 0.3], [-46, -39, 6.4, 3.4, 0.4, -0.2], [-17, -58, 4, 3, 0.3, 0],
];
// The stream behind on the left, from its step down into the marsh.
export const STREAM = [[-30, 82], [-27, 70], [-31, 58], [-27, 46], [-31, 33], [-28, 20], [-33, 7], [-36, -6], [-37, -16]];
// Where its two steps are, and how high the water stands above each.
export const STEPS = [{ x: -27.4, z: 60, top: 1.15, foot: WATER }, { x: -29, z: 71.5, top: 2.5, foot: 1.15 }];
// The old path, from the bank back to the clearing and on.
export const PATH = [[1, 6], [4, 18], [12, 30], [19, 42], [21, 58], [14, 74], [18, 92]];
export const CLEARING = { x: 20, z: 47, wide: 15, deep: 12 };
// The pylon on the ridge, and the wagon on the bank under it.
export const PYLON = { x: 66, z: -64 };
export const WAGON = { x: 38, z: -30 };

// How far a place is from a line of points.
export function awayFrom(line, pointX, pointZ) {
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

// How far (about) a place lies outside a turned ellipse, below 0 inside it.
function outsideOf(ellipse, wide, deep, turn, pointX, pointZ) {
  const offX = pointX - ellipse[0];
  const offZ = pointZ - ellipse[1];
  const along = offX * Math.cos(turn) + offZ * Math.sin(turn);
  const across = -offX * Math.sin(turn) + offZ * Math.cos(turn);
  return (Math.hypot(along / wide, across / deep) - 1) * Math.min(wide, deep);
}

// How far a place is from the marsh's edge: below 0 in the water.
export function marshAway(pointX, pointZ) {
  let nearest = Infinity;
  for (const pool of POOLS) {
    const away = outsideOf(pool, pool[2], pool[3], pool[4], pointX, pointZ);
    // Pools that meet run into each other softly.
    const join = Math.max(0, 6 - Math.abs(nearest - away)) / 6;
    nearest = Math.min(nearest, away);
    if (Number.isFinite(join)) {
      nearest -= join * join * 1.5;
    }
  }
  const ragged = (fractalNoise(pointX * 0.11 + 40, pointZ * 0.11 + 40, 611, 3) - 0.5) * 9;
  // It stays away from where one starts, and from the islet's front.
  return Math.max(nearest + ragged * smoothStep(1, 12, Math.hypot(pointX, pointZ + 9)), startBank(pointX, pointZ));
}

// The bank one starts on: it reaches out into the marsh, and water begins at its end.
function startBank(pointX, pointZ) {
  if (Math.abs(pointX) > 24) {
    return -99;
  }
  return pointZ + 15.2 + 1.6 * smoothStep(2, -6, pointX) - 0.026 * pointX * pointX + (fractalNoise(pointX * 0.3 + 9, pointZ * 0.3, 613, 2) - 0.5) * 1.6;
}

// 1 where the stream's bed is, 0 from its banks on.
function streamShare(away) {
  return 1 - smoothStep(1.6, 4.4, away);
}

// How high the water in the stream stands at a place.
export function streamLevel(pointZ) {
  if (pointZ > STEPS[1].z) {
    return STEPS[1].top;
  }
  if (pointZ > STEPS[0].z) {
    return STEPS[0].top;
  }
  return WATER;
}

// The height of the wooded ground without any water in it.
function woodHeight(pointX, pointZ) {
  const broad = fractalNoise(pointX * 0.018 + 70, pointZ * 0.018 + 70, 617, 3) - 0.5;
  const small = fractalNoise(pointX * 0.09 + 10, pointZ * 0.09 + 10, 619, 3) - 0.5;
  let height = 1.3 + broad * 7 + small * 1.7;
  // The slope on the right climbs to a ridge.
  const right = smoothStep(24, 82, pointX - 0.1 * Math.max(0, -40 - pointZ) + broad * 16);
  height += right * (27 + broad * 12) * (0.45 + 0.55 * smoothStep(70, 5, pointZ));
  // On the left it goes up more gently, and behind as well.
  height += smoothStep(-66, -122, pointX) * (13 + broad * 10);
  height += smoothStep(66, 118, pointZ) * (11 + broad * 9);
  // The tongue behind the islet and the far wood, on both sides of the valley.
  const valley = Math.abs(pointX + 20 + 0.16 * (pointZ + 60)) / 34;
  height += smoothStep(-66, -160, pointZ) * smoothStep(0.35, 1.3, valley) * (15 + broad * 12);
  return height;
}

// The height of the ground at a place.
export function groundHeight(pointX, pointZ) {
  let height = woodHeight(pointX, pointZ);
  // The bank one starts on, and the path and the clearing behind it, are flat.
  const start = 1 - smoothStep(9, 19, Math.hypot(pointX * 0.8, pointZ + 4));
  height += (0.42 + (fractalNoise(pointX * 0.3, pointZ * 0.3, 621, 2) - 0.5) * 0.5 - height) * start;
  const path = awayFrom(PATH, pointX, pointZ);
  const level = 0.7 + 0.035 * Math.max(0, pointZ) + (fractalNoise(pointX * 0.07, pointZ * 0.07, 623, 2) - 0.5) * 1.1;
  height += (level - height) * (1 - smoothStep(1.6, 8, path)) * 0.9;
  const clearing = Math.hypot((pointX - CLEARING.x) / CLEARING.wide, (pointZ - CLEARING.z) / CLEARING.deep);
  height += (level - 0.35 - height) * (1 - smoothStep(0.6, 1.15, clearing)) * 0.85;
  // A shelf on the slope for the wagon, and the pylon's feet.
  height += (3.4 + (pointX - WAGON.x) * 0.2 - height) * (1 - smoothStep(4, 11, Math.hypot(pointX - WAGON.x, pointZ - WAGON.z))) * 0.8;
  // The stream runs between walls of rock, which are highest in the middle.
  const stream = awayFrom(STREAM, pointX, pointZ);
  const walls = smoothStep(12, 30, pointZ) * smoothStep(92, 74, pointZ);
  const rough = (fractalNoise(pointX * 0.16 + 5, pointZ * 0.16 + 5, 629, 3) - 0.5) * 3.4;
  height += walls * smoothStep(3.2, 7.4, stream + rough) * smoothStep(26, 10, stream) * (5.6 + rough);
  const bed = streamLevel(pointZ) - 0.62 + (fractalNoise(pointX * 0.4, pointZ * 0.4, 631, 2) - 0.5) * 0.7;
  height += (Math.min(bed, height) - height) * streamShare(stream) * smoothStep(-22, -10, pointZ) * smoothStep(92, 84, pointZ);
  // The marsh: a flat wet shore, then slowly down to about a metre deep.
  const away = marshAway(pointX, pointZ);
  const shore = WATER + 0.16 * Math.min(0, away) + 0.13 * Math.max(0, away);
  height += (Math.max(-1.25, shore) - height) * (1 - smoothStep(0.5, 11, away));
  // The small plants' own hummocks, on the shore and in the shallows.
  height += (fractalNoise(pointX * 0.42 + 30, pointZ * 0.42 + 30, 637, 2) - 0.46) * 0.62 * smoothStep(-3.4, 1.5, away) * smoothStep(12, 3, away);
  for (const islet of ISLETS) {
    const inside = outsideOf(islet, islet[2], islet[3], islet[5], pointX, pointZ) + (fractalNoise(pointX * 0.5, pointZ * 0.5, 641, 2) - 0.5) * 1.9;
    const top = islet[4] + (fractalNoise(pointX * 0.6 + 9, pointZ * 0.6 + 9, 643, 2) - 0.5) * 0.36;
    height = Math.max(height, WATER - 0.95 + (top - WATER + 0.95) * smoothStep(1.9, -1.4, inside));
  }
  return height + (sunkEdge(pointX, pointZ) - 1) * (height + 3);
}

// 1 on the map, going down to 0 at its rounded edge.
function sunkEdge(pointX, pointZ) {
  const wide = Math.abs(pointX) / EDGE.halfWide;
  const deep = Math.abs(pointZ - EDGE.middleZ) / EDGE.halfDeep;
  const reach = Math.pow(Math.pow(wide, 5) + Math.pow(deep, 5), 0.2);
  const ragged = (fractalNoise(pointX * 0.03 + 3, pointZ * 0.03 + 3, 647, 2) - 0.5) * 0.12;
  return smoothStep(1.12, 0.92, reach + ragged);
}

// How thick the wood stands at a place, 0 to 1: nothing in the water, on the path, in
// the clearing and before the places one is brought to.
export function woodShare(pointX, pointZ) {
  let share = smoothStep(0.2, 3.2, marshAway(pointX, pointZ));
  share *= smoothStep(2.2, 4.6, awayFrom(PATH, pointX, pointZ));
  share *= smoothStep(3, 5.4, awayFrom(STREAM, pointX, pointZ) + 9 * smoothStep(10, -10, pointZ) * smoothStep(-20, -30, pointX));
  share *= smoothStep(0.72, 1.02, Math.hypot((pointX - CLEARING.x) / CLEARING.wide, (pointZ - CLEARING.z) / CLEARING.deep));
  share *= smoothStep(8, 11.5, Math.hypot(pointX * 0.62, pointZ + 6));
  share *= smoothStep(5, 8, Math.hypot(pointX - WAGON.x, pointZ - WAGON.z));
  share *= smoothStep(3, 6, Math.hypot(pointX - PYLON.x, pointZ - PYLON.z));
  share *= sunkEdge(pointX, pointZ);
  // The valley ahead on the left stays open, with thin rows of trees in it.
  const valley = Math.abs(pointX + 20 + 0.16 * (pointZ + 60)) / 17;
  share *= 1 - 0.86 * smoothStep(-44, -58, pointZ) * smoothStep(1.25, 0.8, valley);
  return share;
}

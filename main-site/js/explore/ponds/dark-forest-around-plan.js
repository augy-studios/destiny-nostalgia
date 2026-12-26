// Explore: the lie of the land in the Dark Forest (see dark-forest-around.js).
//
// It follows a walk through the real place: the wide blue marsh with the white shard at
// the end of a muddy bar, a tongue of dead wood behind it, a misty valley to the left of
// that, a black slope on the right, and behind one a backwater, a bank, two great trees
// with a log between them, a railway tank wagon and a green glade. The stream, the
// clearing and the old path were never on that walk: they are quiet places of our own.
//
// In metres. Ahead is -z, left is -x.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const WATER = -0.2;
// The field of ground, and the sunk edge it ends with.
export const FIELD = { left: -138, right: 138, far: -206, near: 128 };
const EDGE = { halfWide: 118, halfDeep: 151, middleZ: -39, wide: 26 };
// Where the white fragment stands, and how tall it is.
export const FRAGMENT = { x: 3.4, z: -30, tall: 13 };
// The way its broad smooth face looks, over the bar: x and z.
export const FRAGMENT_FACE = [0.399, 0.917];
// The dry muddy bar that runs from the shard's foot out into the marsh, and half its width.
export const BAR = { line: [[4.4, -28], [9, -18.5], [13.6, -10], [16.6, -3.6]], half: 6.2 };
// The railway tank wagon: where its axis starts and ends, how thick it is, and the ground.
export const TANK = { from: [32.1, 65.6], to: [18.8, 72.6], radius: 1.55, ground: 2.9 };
// The green glade east of the way to the tank wagon, and how high it lies.
export const GLADE = { x: 52, z: 50, ground: 3.9 };
// The open way from the tank wagon down to the water, between the two great trees.
const OUTLOOK = [[31.5, 77], [30.4, 56], [27.5, 40], [25, 30]];
// The two great trees at the top of the bank, with a log between them.
export const FORKED = { x: 21.8, z: 48.3 };
export const SWEPT = { x: 38.5, z: 47.3 };
// The low ridge with bare leaning poles behind the tank wagon.
export const POLES = { x: 19, z: 97 };
// The way to the Shard: the light comes from there.
export const SHARD_WAY = [0.16, 0.42, -0.893];

// The water: ellipses [x, z, half width, half depth, turn].
const POOLS = [
  [-2, -14, 30, 27, 0], [-40, -30, 26, 21, 0.2], [-15, -62, 11, 28, 0.16], [-24, -104, 13, 30, 0.22], [22, -20, 12, 12, 0],
  // The wide water right of the bar, and the backwater one's way leads along.
  [22.6, 16, 10.6, 19.5, 0.04], [6.4, 17, 4.6, 9, -0.3], [11.4, 26, 5, 7.6, -0.25],
];
// Low ground that stands out of it: [x, z, half width, half depth, height, turn].
const ISLETS = [
  // Under the shard, the horned stump, the fallen tree and the bare shrub.
  [3.2, -29.4, 7.6, 5.4, 0.42, -0.3], [-5.6, -19.4, 5.4, 2, 0.12, 0.5], [-9.4, -15, 5, 1.7, 0.08, -0.05], [-0.6, -22, 3.4, 1.5, 0.12, 0.1],
  // Under the bent dead tree, and grass from there to the bar.
  [5.4, -2.6, 2.6, 1.2, 0.06, 0.1], [9.4, -4.4, 4.4, 1.3, 0.1, 0.1],
  // The heap of roots right of the bar, and the mossy old foot on the shore.
  [21, -24, 3, 2.2, 0.16, 0], [35.5, -25.6, 5, 4.4, 0.6, 0.3],
  // Low shoals between the backwater and the wide water.
  [14.4, 15.4, 1.5, 6.4, 0.1, -0.1], [15.4, 27, 1.7, 4.6, 0.14, -0.2], [20.4, 22.6, 3.6, 1.1, -0.02, 0.3], [27, 9.6, 3.2, 1, -0.04, -0.3],
  // Under the giant, and in the valley.
  [-40, -32, 6, 5, 0.45, 0.2], [-24, -33.6, 4.4, 2.4, 0.2, 0.1], [-49, -41, 6.4, 3.4, 0.4, -0.2], [-17, -58, 4, 3, 0.3, 0],
];
// The stream behind on the left, from its step down into the marsh.
export const STREAM = [[-30, 82], [-27, 70], [-31, 58], [-27, 46], [-31, 33], [-28, 20], [-33, 7], [-36, -6], [-37, -16]];
// Where its two steps are, and how high the water stands above each.
export const STEPS = [{ x: -27.4, z: 60, top: 1.15, foot: WATER }, { x: -29, z: 71.5, top: 2.5, foot: 1.15 }];
// The old path, from the backwater past the clearing and on.
export const PATH = [[13, 35], [17, 43.5], [20.6, 55], [13.6, 67], [11.4, 77], [15, 92]];
export const CLEARING = { x: 7.6, z: 49, wide: 10.4, deep: 9.4 };
// The pylon on the ridge, and the box wagon in the wood under it.
export const PYLON = { x: 66, z: -64 };
export const WAGON = { x: 59, z: -46 };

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
  return nearest + ragged * smoothStep(-3, 10, Math.hypot(pointX + 2, pointZ - 4));
}

// How far a place lies outside the muddy bar, below 0 on it. Its edge is ragged.
export function barAway(pointX, pointZ) {
  return awayFrom(BAR.line, pointX, pointZ) - BAR.half + (fractalNoise(pointX * 0.23 + 60, pointZ * 0.23, 645, 3) - 0.5) * 4.6;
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

// Pulls a height toward `level` where `away` is below `near`, and not at all from `far` on.
function levelled(height, level, away, near, far) {
  return height + (level - height) * (1 - smoothStep(near, far, away));
}

// The height of the ground at a place.
export function groundHeight(pointX, pointZ) {
  let height = woodHeight(pointX, pointZ);
  // The path and the clearing are flat.
  const path = awayFrom(PATH, pointX, pointZ);
  const level = 0.7 + 0.035 * Math.max(0, pointZ) + (fractalNoise(pointX * 0.07, pointZ * 0.07, 623, 2) - 0.5) * 1.1;
  height += (level - height) * (1 - smoothStep(1.6, 8, path)) * 0.9;
  const clearing = Math.hypot((pointX - CLEARING.x) / CLEARING.wide, (pointZ - CLEARING.z) / CLEARING.deep);
  height += (level - 0.35 - height) * (1 - smoothStep(0.6, 1.15, clearing)) * 0.85;
  // A shelf on the slope for the box wagon.
  const wagon = Math.hypot(pointX - WAGON.x, pointZ - WAGON.z);
  if (wagon < 11) {
    height += (woodHeight(WAGON.x, WAGON.z) + (pointX - WAGON.x) * 0.2 - height) * (1 - smoothStep(4, 11, wagon)) * 0.8;
  }
  // The way down between the great trees, the tank wagon's bed and the green glade.
  const small = (fractalNoise(pointX * 0.21 + 14, pointZ * 0.21, 625, 3) - 0.5) * 0.9;
  height = levelled(height, 0.5 + 0.055 * Math.max(0, pointZ - 24) + small, awayFrom(OUTLOOK, pointX, pointZ), 4, 13);
  height = levelled(height, TANK.ground + small * 0.4, awayFrom([TANK.from, TANK.to], pointX, pointZ), 3.4, 9);
  height = levelled(height, GLADE.ground + small + 0.03 * (pointX - GLADE.x), Math.hypot((pointX - GLADE.x) * 0.55, pointZ - GLADE.z), 7, 13);
  // A low ridge behind it all, on which the bare poles lean.
  height += 1.7 * smoothStep(8, 1, Math.abs(pointZ - POLES.z - 0.1 * (pointX - POLES.x))) * smoothStep(26, 12, Math.abs(pointX - POLES.x));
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
  // The bar: wet mud with ripples in it, and one smooth hump at its near end.
  const bar = barAway(pointX, pointZ);
  if (bar < 4) {
    const mud = 0.36 + (fractalNoise(pointX * 0.5 + 9, pointZ * 0.5 + 9, 649, 3) - 0.5) * 0.44;
    height = Math.max(height, WATER - 0.95 + (mud + 0.95) * smoothStep(3.2, -1.6, bar));
    height += 0.62 * smoothStep(2.7, 0.3, Math.hypot(pointX - 15, (pointZ + 4) * 1.5));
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
// the clearing, round the tank wagon and before the places one is brought to.
export function woodShare(pointX, pointZ) {
  let share = smoothStep(0.2, 3.2, marshAway(pointX, pointZ));
  share *= smoothStep(2.2, 4.6, awayFrom(PATH, pointX, pointZ));
  share *= smoothStep(3, 5.4, awayFrom(STREAM, pointX, pointZ) + 9 * smoothStep(10, -10, pointZ) * smoothStep(-20, -30, pointX));
  share *= smoothStep(0.72, 1.02, Math.hypot((pointX - CLEARING.x) / CLEARING.wide, (pointZ - CLEARING.z) / CLEARING.deep));
  share *= smoothStep(6, 10, awayFrom(OUTLOOK, pointX, pointZ));
  share *= smoothStep(4.6, 6.8, awayFrom([TANK.from, TANK.to], pointX, pointZ));
  share *= smoothStep(8, 12, Math.hypot((pointX - GLADE.x) * 0.62, pointZ - GLADE.z));
  share *= smoothStep(9, 13, Math.hypot((pointX - POLES.x) * 0.7, pointZ - POLES.z + 5));
  share *= smoothStep(1.6, 4, Math.min(Math.hypot(pointX - FORKED.x, pointZ - FORKED.z), Math.hypot(pointX - SWEPT.x, pointZ - SWEPT.z) - 2));
  share *= smoothStep(5, 8, Math.hypot(pointX - WAGON.x, pointZ - WAGON.z));
  share *= smoothStep(3, 6, Math.hypot(pointX - PYLON.x, pointZ - PYLON.z));
  share *= sunkEdge(pointX, pointZ);
  // The valley ahead on the left stays open, with thin rows of trees in it.
  const valley = Math.abs(pointX + 20 + 0.16 * (pointZ + 60)) / 17;
  share *= 1 - 0.86 * smoothStep(-44, -58, pointZ) * smoothStep(1.25, 0.8, valley);
  return share;
}

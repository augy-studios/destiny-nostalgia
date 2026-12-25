// Explore: where everything lies on the Forgotten Shore (see
// forgotten-shore-around.js), and the height of its land.
//
// x grows to the right and z towards the viewer's back, in metres. The places
// were measured from pictures of the real shore: the usual view gives the front,
// the view back from the top of the ruin gives the rest.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const WATER = -0.2;
// The way to the sun, as the pond has it: low on the left, behind the player.
const SUN_LONG = Math.hypot(0.75, 0.3, 0.45);
export const SUN_WAY = [-0.75 / SUN_LONG, 0.3 / SUN_LONG, 0.45 / SUN_LONG];
// How far out the land goes.
export const LAND_REACH = 2300;
const SEED = 7403;

// The outline of the land against the water, as [x, z] corners. It starts far
// out on the left, comes along the road by the sea, goes round the creek and on
// past the ships to the ruin's head, and away to the right.
export const SHORE = [
  [-2500, -760], [-1500, -560], [-1050, -390], [-760, -270], [-560, -180], [-430, -110], [-330, -56], [-250, -20], [-200, -24], [-150, -35], [-112, -39], [-82, -42], [-60, -46],
  [-44, -50], [-34, -54], [-26, -57], [-21, -55], [-18.6, -48], [-17, -40], [-14.6, -32], [-12.2, -24], [-10.6, -16], [-9.4, -8], [-8.8, 2], [-9.4, 10], [-10.4, 17], [-9, 19.5], [-6.4, 17], [-4.6, 10], [-3.8, 0],
  [-3.4, -9], [-3, -17], [-3.4, -25], [-6, -34], [-9.4, -43], [-13.4, -51], [-18.6, -58], [-23, -64], [-26, -70], [-25, -79], [-24, -88], [-27, -97], [-25, -108], [-14, -115], [-6, -120], [4, -122], [14, -127],
  [22, -138], [27, -152], [28, -168], [32, -186], [40, -202], [54, -216], [74, -222], [94, -219], [110, -208], [117, -192], [124, -178], [140, -171], [170, -176],
  [230, -200], [330, -250], [520, -330], [900, -470], [2500, -760], [2500, 2500], [-2500, 2500],
];

// The high land behind the cliffs, as the line of the cliffs' feet: from far
// right round the player's back to the slab wall by the creek and along the road.
export const HIGH = [
  [2500, -640], [900, -380], [520, -262], [330, -196], [236, -166], [180, -154], [152, -146], [136, -134], [125, -116], [117, -98], [108, -82], [107, -62], [114, -44],
  [110, -26], [98, -10], [90, 4], [79, 14], [70, 27], [58, 34], [51, 33], [50, 44], [43, 45], [41, 33], [30, 28], [18, 25], [8, 30], [-2, 29], [-10, 33], [-17, 27],
  [-19, 14], [-18.6, 5], [-19, -4], [-19.2, -11.6], [-19.8, -19], [-21.4, -27.4], [-26, -32], [-34, -31.6], [-43, -27.6], [-53, -22.6], [-66, -20.6], [-92, -18.6], [-126, -12.6], [-160, -2], [-194, 12], [-228, 20],
  [-262, 14], [-310, -8], [-400, -50], [-540, -110], [-760, -200], [-1050, -310], [-1500, -480], [-2500, -680], [-2500, 2500], [2500, 2500],
];

// Heights of the low land at chosen places: [x, z, height, how many metres its
// edge takes to come up out of the water, grass (0 to 1), bare rock (0 to 1)].
const LOW_PLACES = [
  // Round the start: a sandy slope down to the creek, rocks on the right.
  [2, 4, 4.4, 13, 0.3, 0.2], [2, 14, 4.8, 14, 0.3, 0.2], [9, -4, 3.7, 12, 0.35, 0.35], [4, -14, 2, 12, 0.15, 0.1], [14, -12, 3.1, 12, 0.5, 0.35], [24, 2, 4.8, 12, 0.5, 0.35], [36, 18, 5.4, 12, 0.35, 0.2],
  [10, -26, 1.7, 14, 0.25, 0.1], [22, -24, 2.5, 14, 0.55, 0.15], [3, -40, 2, 14, 0.35, 0.05], [10, -44, 3.6, 14, 0.12, 0], [15, -40.5, 2.7, 14, 0.12, 0], [18, -35, 2, 14, 0.12, 0], [28, -30, 2.3, 14, 0.3, 0.1], [13.4, -53, 5, 14, 0.04, 0], [23.6, -48.4, 3, 14, 0.1, 0], [34, -46, 3, 14, 0.3, 0], [6, -56, 3.4, 14, 0.3, 0.1],
  [40, -30, 2.7, 14, 0.4, 0.1], [54, -16, 3, 14, 0.4, 0.1], [56, 8, 4.2, 14, 0.35, 0.15], [50, 38, 4.6, 14, 0.1, 0.1],
  // Between the ships.
  [-4, -48, 2.4, 8, 0.25, 0.3], [-12, -58, 2.1, 5, 0.35, 0.5], [-8, -72, 1.6, 9, 0.3, 0.3], [-16, -98, 2.1, 5, 0.45, 0.65], [-4, -96, 2.2, 9, 0.6, 0.2], [8, -84, 2.3, 14, 0.6, 0.1], [6, -100, 2.2, 14, 0.5, 0], [18, -112, 2.4, 9, 0.6, 0.15], [30, -90, 2.2, 14, 0.4, 0.05],
  [36, -102, 1.6, 14, 0.25, 0], [44, -72, 2.6, 14, 0.4, 0.05], [48, -118, 2.8, 14, 0.5, 0.15], [60, -92, 2.4, 14, 0.4, 0.05], [84, -92, 4, 14, 0.5, 0.15], [66, -122, 3.4, 14, 0.45, 0.1], [84, -124, 3.6, 14, 0.4, 0.05], [100, -118, 5, 14, 0.5, 0.2],
  // Up to the ruin.
  [40, -146, 4.4, 5, 0.5, 0.5], [54, -150, 5.2, 8, 0.6, 0.35], [80, -152, 5.4, 9, 0.6, 0.35], [46, -176, 7.6, 4, 0.45, 0.65], [70, -178, 8.6, 5, 0.5, 0.45], [70, -196, 9.4, 4, 0.35, 0.5], [92, -196, 9.2, 4, 0.4, 0.55], [104, -180, 7.4, 4, 0.5, 0.5],
  [120, -160, 5.6, 6, 0.5, 0.3], [150, -160, 5, 8, 0.5, 0.3],
  // Along the foot of the cliffs.
  [72, -56, 2.6, 14, 0.5, 0.05], [92, -60, 4.4, 14, 0.75, 0.1], [96, -36, 4.6, 14, 0.7, 0.1], [76, -34, 2.4, 14, 0.35, 0.05], [82, -10, 4.6, 14, 0.6, 0.15], [100, -90, 4.8, 14, 0.7, 0.15],
  // The left bank of the creek and the road by the sea.
  [-13, -4, 1.4, 6, 0.1, 0.05], [-14.5, 12, 1.6, 5, 0.2, 0.1], [-13.6, -13, 1.4, 6, 0.06, 0], [-16.4, -24, 1.9, 6, 0.06, 0], [-19.6, -36, 2.8, 6, 0.1, 0.05], [-24, -46, 2.6, 6, 0.25, 0.2], [-36, -42, 4.4, 6, 0.45, 0.4], [-54, -36, 5.4, 6, 0.6, 0.3], [-80, -32, 5.8, 7, 0.75, 0.2],
  [-120, -26, 6, 7, 0.75, 0.2], [-165, -14, 7, 8, 0.75, 0.2], [-215, 0, 9, 9, 0.7, 0.2], [-300, -30, 7, 12, 0.6, 0.2], [-430, -80, 5, 24, 0.4, 0], [-760, -230, 5, 60, 0.3, 0], [-1500, -520, 6, 90, 0.3, 0],
  [230, -186, 9, 10, 0.5, 0.3], [520, -300, 12, 20, 0.5, 0.2], [1500, -540, 16, 60, 0.4, 0.1],
];

// The same for the high land; its edge is as steep as the cliffs' faces.
const HIGH_PLACES = [
  // The first shelf behind the player, then the next one up.
  [4, 44, 11.4, 3.4, 0.5, 0.55], [-14, 46, 11, 3.4, 0.5, 0.5], [30, 42, 13, 3.4, 0.45, 0.55], [62, 50, 17, 3.6, 0.45, 0.55], [84, 32, 19, 3.8, 0.45, 0.55], [104, 14, 22, 4, 0.4, 0.55], [128, -10, 25, 4, 0.4, 0.55],
  [134, -46, 26, 4, 0.4, 0.55], [132, -78, 25, 4, 0.4, 0.55], [144, -108, 24, 4, 0.4, 0.55], [168, -132, 21, 5, 0.45, 0.55], [240, -146, 22, 6, 0.4, 0.4],
  // The slab wall's terrace with the road and the hut.
  [-26, 10, 9.6, 2.6, 0.45, 0.3], [-26, -5, 9.3, 2.6, 0.4, 0.2], [-28, -17, 9, 2.6, 0.35, 0.2], [-29, -26, 8.6, 2.6, 0.35, 0.2], [-50, -10, 10.4, 2.8, 0.5, 0.2], [-46, 6, 10.8, 3, 0.5, 0.3], [-40, 28, 11.6, 3, 0.45, 0.4],
  // The hill over the road, then the valley and the feet of the dish hill.
  [-74, -4, 18, 4, 0.7, 0.3], [-104, -1, 23, 4, 0.7, 0.35], [-140, 6, 22, 4, 0.6, 0.4], [-76, 24, 17, 4, 0.5, 0.4], [-110, 40, 17, 4, 0.5, 0.35], [-150, 60, 18, 4, 0.5, 0.3], [-190, 50, 22, 4, 0.5, 0.3], [-240, 40, 25, 5, 0.5, 0.35],
  [-70, 76, 15, 4, 0.55, 0.3], [-20, 90, 16, 4, 0.5, 0.35], [40, 92, 22, 4, 0.45, 0.4], [90, 80, 28, 4, 0.4, 0.45], [-120, 140, 20, 4, 0.55, 0.25], [-60, 190, 24, 4, 0.5, 0.3], [40, 180, 34, 4, 0.45, 0.4],
  // The bare mountain on the right, and hills all round.
  [180, 0, 48, 6, 0.3, 0.6], [186, -70, 52, 6, 0.3, 0.6], [260, -50, 104, 8, 0.15, 0.7], [250, 60, 88, 8, 0.2, 0.65], [340, -20, 128, 10, 0.1, 0.7], [170, 110, 54, 6, 0.3, 0.5], [330, 160, 84, 8, 0.2, 0.5],
  [420, -150, 62, 10, 0.3, 0.4], [600, -60, 92, 16, 0.2, 0.4], [150, 260, 52, 6, 0.4, 0.3], [-240, 260, 34, 6, 0.5, 0.3], [-360, 60, 22, 8, 0.6, 0.2], [-360, 220, 34, 8, 0.5, 0.25], [-520, 0, 22, 14, 0.5, 0.2],
  [-500, 200, 36, 14, 0.4, 0.2], [-700, 60, 40, 24, 0.3, 0.2], [0, 420, 58, 12, 0.4, 0.2], [-300, 520, 60, 12, 0.4, 0.2], [500, 400, 90, 20, 0.2, 0.3], [-1000, 0, 60, 40, 0.3, 0.2], [-900, 600, 80, 40, 0.3, 0.2],
  [900, 100, 100, 40, 0.2, 0.2], [0, 1100, 90, 40, 0.3, 0.2], [1300, 900, 100, 40, 0.2, 0.2], [-1700, -100, 90, 60, 0.2, 0.2], [1600, -300, 80, 60, 0.2, 0.2],
];

// The dish hill's steps: [x, z, radius, height each adds]. The last one carries
// the long house on the side of the sea.
// The creek's middle, from its spring behind the start out to the sea.
const CREEK = [[-10, 18], [-6.6, 8], [-6.2, -6], [-6.8, -18], [-8.6, -29], [-12.6, -41], [-17, -53]];

export const DISH = [-236, 196];
export const HALL = [-306, 78];
const STEPS = [[-232, 200, 150, 20], [-238, 196, 118, 21], [-240, 192, 88, 19], [-300, 88, 54, 17]];

// Pools on the low land: [x, z, half length, half width, turn].
export const POOLS = [[67, -37, 15, 6.5, 0.5], [106, -166, 7, 4.4, 0.3]];

// The road: from the terrace over the slab wall down to the sea and along it.
export const ROAD = [[-23.6, 40], [-25, 20], [-28.6, 3], [-32, -8], [-35.4, -18], [-41, -26.6], [-49, -33], [-62, -34], [-84, -31.6], [-112, -27.4], [-140, -21.4], [-170, -10], [-196, 0], [-222, 8]];

// How far (metres) a place is from a line of [x, z] corners.
export function lineDistance(line, pointX, pointZ) {
  let nearest = Infinity;
  for (let index = 0; index < line.length - 1; index += 1) {
    const from = line[index];
    const wayX = line[index + 1][0] - from[0];
    const wayZ = line[index + 1][1] - from[1];
    const share = Math.min(1, Math.max(0, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    nearest = Math.min(nearest, Math.hypot(pointX - from[0] - wayX * share, pointZ - from[1] - wayZ * share));
  }
  return nearest;
}

// How far a place is from the edge of an area, above 0 inside it.
export function insideOf(area, pointX, pointZ) {
  let nearest = Infinity;
  let isInside = false;
  for (let index = 0; index < area.length; index += 1) {
    const from = area[index];
    const to = area[(index + 1) % area.length];
    const wayX = to[0] - from[0];
    const wayZ = to[1] - from[1];
    const share = Math.min(1, Math.max(0, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    const offX = pointX - from[0] - wayX * share;
    const offZ = pointZ - from[1] - wayZ * share;
    nearest = Math.min(nearest, offX * offX + offZ * offZ);
    if ((from[1] > pointZ) !== (to[1] > pointZ) && pointX < (to[0] - from[0]) * (pointZ - from[1]) / (to[1] - from[1]) + from[0]) {
      isInside = !isInside;
    }
  }
  if (isInside) {
    return Math.sqrt(nearest);
  }
  return -Math.sqrt(nearest);
}

// Mixes the numbers of the chosen places round a place, the nearest most.
function mixed(places, pointX, pointZ) {
  const sums = [0, 0, 0, 0];
  let weight = 0;
  for (const place of places) {
    const offX = place[0] - pointX;
    const offZ = place[1] - pointZ;
    const square = offX * offX + offZ * offZ + 16;
    const own = 1 / (square * square);
    weight += own;
    for (let index = 0; index < 4; index += 1) {
      sums[index] += place[index + 2] * own;
    }
  }
  return { height: sums[0] / weight, edge: sums[1] / weight, grass: sums[2] / weight, bare: sums[3] / weight };
}

// Everything about a place on the land: { height, grass, bare, wet, road } with
// shares from 0 to 1.
export function landAt(pointX, pointZ) {
  const near = Math.hypot(pointX, pointZ + 40);
  const calm = smoothStep(40, 300, near);
  const wander = (fractalNoise(pointX * 0.07 + 15, pointZ * 0.07 + 15, SEED + 5, 3) - 0.5) * (3.6 + 9 * calm) + (fractalNoise(pointX * 0.34 + 8, pointZ * 0.34 + 3, SEED + 8, 2) - 0.5) * 2.2;
  const swell = fractalNoise(pointX * 0.045 + 40, pointZ * 0.045 + 40, SEED, 3) - 0.5;
  const small = fractalNoise(pointX * 0.21 + 80, pointZ * 0.21 + 80, SEED + 1, 2) - 0.5;
  const broad = fractalNoise(pointX * 0.012 + 20, pointZ * 0.012 + 60, SEED + 2, 4) - 0.5;
  const roadAway = lineDistance(ROAD, pointX, pointZ);
  const road = smoothStep(4.4, 2.9, roadAway);
  const low = mixed(LOW_PLACES, pointX, pointZ);
  // Sand lies in long soft backs across the wind where little grows.
  const crest = 1 - Math.abs(2 * fractalNoise(pointX * 0.062 + pointZ * 0.03 + 12, pointZ * 0.075 - pointX * 0.02 + 33, SEED + 12, 2) - 1);
  const dune = (crest * crest - 0.45) * 1.5 * (1 - Math.min(1, low.grass * 1.7)) * (1 - calm);
  let height = low.height + swell * (2.4 + 3 * calm) + small * 0.34 + dune;
  let grass = low.grass;
  let bare = low.bare;
  const high = insideOf(HIGH, pointX, pointZ) + wander * 0.5 * smoothStep(0.1, 0.6, calm);
  if (high > -1) {
    const top = mixed(HIGH_PLACES, pointX, pointZ);
    let own = top.height + swell * (2.2 + 5 * calm) + broad * (6 + Math.min(70, near * 0.09)) * smoothStep(60, 240, near) + small * 0.6;
    for (const step of STEPS) {
      const wobble = 1 + 0.5 * (fractalNoise(pointX * 0.022 + 9, pointZ * 0.022 + 9, SEED + step[2], 3) - 0.5);
      own += step[3] * smoothStep(step[2] + 11, step[2] - 11, Math.hypot(pointX - step[0], (pointZ - step[1]) * 1.12) / wobble);
    }
    // Steps, as sandstone breaks: the ground goes up in low treads.
    const tread = 3.4;
    const part = own / tread - Math.floor(own / tread);
    const stepped = (Math.floor(own / tread) + smoothStep(0.6, 0.98, part)) * tread;
    own += (stepped - own) * 0.6 * smoothStep(0, 0.4, top.bare) * (1 - road);
    const share = smoothStep(-0.6, 1, high / top.edge);
    height += (own - height) * share;
    grass += (top.grass - grass) * share;
    bare += (top.bare - bare) * share;
  }
  // The water's edge.
  const inside = insideOf(SHORE, pointX, pointZ) + wander;
  if (inside < 0) {
    height = WATER - 0.12 + Math.max(-9, inside * 0.16 + Math.min(0, inside + 9) * 0.3);
    // The creek is a thin run over sand, with bars that stand dry in it.
    const creek = smoothStep(11, 6.5, lineDistance(CREEK, pointX, pointZ)) * smoothStep(-60, -47, pointZ);
    const bed = WATER + 0.07 - 0.34 * smoothStep(0.3, 0.62, fractalNoise(pointX * 0.16 + 4, pointZ * 0.09 + 11, SEED + 9, 2)) - 0.1 * Math.min(1, -inside / 3);
    height += (Math.max(height, bed) - height) * creek;
  } else {
    const share = Math.min(1, inside / low.edge);
    height = WATER - 0.12 + (height - WATER + 0.12) * (0.3 * share + 0.7 * smoothStep(0, 1, share));
  }
  for (const pool of POOLS) {
    const offX = pointX - pool[0];
    const offZ = pointZ - pool[1];
    const along = (offX * Math.cos(pool[4]) - offZ * Math.sin(pool[4])) / pool[2];
    const across = (offX * Math.sin(pool[4]) + offZ * Math.cos(pool[4])) / pool[3];
    const out = Math.hypot(along, across) + swell * 0.5;
    if (out < 2) {
      height += (WATER - 0.75 + 0.7 * out * out - height) * smoothStep(2, 0.9, out);
    }
  }
  const wet = smoothStep(0.95, 0.1, height - WATER);
  grass *= smoothStep(0.5, 1.3, height);
  return { height, grass: grass * (1 - road), bare: bare * (1 - road), wet, road };
}

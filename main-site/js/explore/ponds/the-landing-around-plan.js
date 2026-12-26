// Explore: where everything stands at the Landing, and the shape of its land
// (see the-landing-around.js). Metres, as everywhere: the player of Fishing
// stands at 0, 0 and looks along -z at the copper woman; right is +x.
//
// Everything that Fishing owns stays where js/fishing/ponds/the-landing-brush.js
// puts it. The rest follows the lines of sight of the real place, which is one
// ring: the garden before the great wall, the stone lawn over the channel, the
// arches, the pond, the little cave, the meadow, the round platform over the
// gorge, the hollow, the sandy canyon, the pool cave, the grass under the rock
// arch, the round pool with the great fall, the road bridge, the house on stilts
// and the court beside it.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const WATER = -0.2;
// The wide turquoise lagoon far under the cliffs.
export const LAGOON = -42;
// The way to the sun, as in Fishing.
export const SUN_WAY = [-0.5003, 0.7205, 0.4803];
// The way to where clouds gather: over the cliff at the player's back.
export const STORM_WAY = [0.66, 0.75];

// The great wall. Its own axes: x runs along it to the fall, z out of it into
// the garden. The red door is its middle, in a porch one can walk into; `floor` is the terrace before it.
export const WALL = { x: -36, z: -75, turn: 0.38, floor: 7.4, top: 20, left: -40, right: 23 };
// Where the great fall comes over the wall, along it, and how wide it is.
export const WALL_FALL = { along: 18.4, halfWide: 1.7 };
// The house on its stilts; z comes out of it toward the garden. `floor` is the
// height of its boards, `deck` how far they reach out of it.
export const HOUSE = { x: -39, z: -49, turn: 1.25, floor: 9.1, half: 6, back: -4.5, front: 4.2, deck: 9 };
// The court between the great wall and the house, in the axes of the wall.
export const COURT = { from: -29, to: -8, out: 16.5, height: 5.1 };
export const PILLARS = [
  { x: 4, z: -23.8, wide: 3.7, top: 13.4, turn: -0.78 },
  { x: 10.4, z: -33.6, wide: 4, top: 14.6, turn: -0.7 },
];
export const BRIDGE = { x: 20, z: -27, turn: 0.12, radius: 4.1, spring: 1.6, deck: 6.5, apart: 7 };
export const DRUM = { x: 7, z: -13.4 };
export const PERGOLA = { x: 4.4, z: -51.4, turn: 2.27, long: 24, wide: 12.6, tall: 5.4 };
export const FOUNTAIN = { x: -16, z: -66, turn: 0.38, half: 6.4 };
export const MOUND = { x: -22, z: -26, radius: 7.4 };
export const MAPLE = { x: -15, z: -38 };
// The lawn between low kerbs over the channel: its middle, turn and half its size.
export const LAWN = { x: 25.4, z: -53.4, turn: 0.16, halfWide: 7.6, halfDeep: 6.2, height: 5.2 };
// The round platform with the tall tree, over the gorge.
export const TREE_DECK = { x: 22, z: 108, y: 2, radius: 8 };
// The low cave behind the end of the pond.
export const CAVE = { x: 7, z: 24.5, halfWide: 4.4, tall: 4.2 };
// Where the channel runs out over the rim: the middle of its edge and the way out.
export const OUTLET = { x: 41, z: -45.8, wayX: 0.9903, wayZ: -0.1392 };
// The great fall of the round pool: the middle of the lip it comes over, the way
// out of the rock, how wide it is, and the heights of its lip and its foot.
export const GREAT_FALL = { x: -89.7, z: -33.9, wayX: 0.86, wayZ: 0.51, wide: 8.4, lip: 21.4, foot: 2.1 };
export const TOWER = { x: -142, z: -262, rim: 128, radius: 87 };

// The outline of the water in the garden.
const POND_LINE = [
  [-20, -5.2], [-17, -7.7], [-13.5, -9.9], [-8, -12.4], [-3, -13.8], [2, -15.4], [3.7, -14.6], [5.6, -15.3], [7, -16.6], [9, -18], [12.4, -18.8], [15, -21],
  [15.6, -25], [15.8, -36.4], [18.6, -41.4], [25, -46.4], [33, -48.8], [46, -50], [46, -41], [35, -40.6], [28.6, -38], [24.6, -34], [24.3, -24], [24, -17], [23, -10], [22.6, -2], [22.4, 7], [19.6, 14.5], [13, 18.5], [11.6, 23], [2.8, 23], [2, 18.5], [-3, 17],
  [-7, 13], [-5.6, 9.4], [1, 8.6], [7, 6.6], [10, 2], [9.4, -2], [5.4, -3.9], [0, -4.1], [-5, -4], [-12, -3.7], [-17, -3.1],
];
// The rim of the island. In the east the gorge cuts deep into it.
export const HOME_RIM = [
  [-100, 12], [-109, -12], [-109, -44], [-101, -70], [-92, -92], [-72, -114], [-48, -130], [-20, -128], [-2, -116], [9, -102], [9, -88], [1, -77], [5, -68.6], [12, -63.6], [18, -65], [34, -64], [40, -58], [41, -50], [41, -41], [48, -39], [51, -30], [44, -19], [36, -13], [33.6, -3], [34, 7], [40, 17], [43, 34], [37, 48],
  [33, 58], [31, 66], [31.4, 78], [30, 88.6], [12, 88.6], [4, 93], [0.6, 108], [3, 122], [12, 126.6], [34, 126.6], [47, 134], [47, 150], [30, 162], [-4, 164], [-32, 156], [-50, 140], [-64, 112], [-74, 86], [-84, 60], [-93, 36],
];

/* ------------------------------------------------------------------ */
/* The valleys                                                          */
/* ------------------------------------------------------------------ */

// The way round behind the pond, cut into high rock, in two runs with the gorge
// between them: [x, z, half its width, height of its floor, height of its roof
// over that floor, or 0 where it is open to the sky].
const SOUTH_RUN = [
  [7, 22.6, 4.4, -0.5, 4.2], [6.6, 27, 3.6, 0.1, 3.9], [7.4, 34, 3, 0.7, 3.8], [10, 43, 3, 1.3, 4.1], [12.6, 52, 3.2, 1.9, 4.2], [13.4, 58.4, 3.6, 2.4, 4.4],
  [14.4, 63, 8.4, 2.8, 0], [17, 70, 15, 3, 0], [19, 78, 14, 3, 0], [21, 86, 10, 2.9, 0], [22, 94, 8, 2.8, 0],
];
const WEST_RUN = [
  [22, 122, 8, 3.6, 0], [23, 130, 11, 3.7, 0], [22, 138, 13, 3.5, 0], [16, 145, 11, 3.6, 0], [7, 147, 7, 4, 0], [-4, 145, 9, 4.6, 0], [-14, 138, 11, 5, 0], [-21, 127, 9.6, 5.4, 0], [-26, 115, 6.4, 5.6, 0],
  [-30, 105.6, 5.4, 5.2, 7], [-35, 96, 10, 3.8, 10.5], [-39, 85, 14, 3, 12.5], [-43, 74, 12, 3.2, 11], [-47, 65, 6.6, 4.4, 7],
  [-50, 58, 6.6, 5, 0], [-54, 48, 9, 5.4, 0], [-58, 36, 12, 5.5, 0], [-62, 22, 12.4, 5.3, 0], [-66, 9, 11, 4.6, 0], [-70, -3, 9.6, 3.8, 0],
  [-75, -15, 12, 2.4, 0], [-78, -27, 14.4, 0.9, 0], [-75, -37, 11.4, 1.2, 0], [-66, -42.6, 7.6, 2.2, 0], [-57, -45, 6, 2.4, 0], [-51, -45, 5, 3, 0],
];

// Rows with three more between each two, on a soft curve. The roof isn't bent:
// it begins and ends where the rows say.
function soften(rows) {
  const result = [];
  for (let index = 0; index < rows.length - 1; index += 1) {
    const before = rows[Math.max(0, index - 1)];
    const from = rows[index];
    const to = rows[index + 1];
    const after = rows[Math.min(rows.length - 1, index + 2)];
    for (let step = 0; step < 4; step += 1) {
      const share = step / 4;
      const row = [0, 1, 2, 3].map((part) => {
        return 0.5 * (2 * from[part] + (to[part] - before[part]) * share + (2 * before[part] - 5 * from[part] + 4 * to[part] - after[part]) * share * share + (3 * from[part] - before[part] - 3 * to[part] + after[part]) * share * share * share);
      });
      let roof = 0;
      if (from[4] > 0 && to[4] > 0) {
        roof = from[4] + (to[4] - from[4]) * share;
      } else if (from[4] > 0 && step === 0) {
        roof = from[4];
      }
      row.push(roof);
      result.push(row);
    }
  }
  result.push(rows[rows.length - 1].slice());
  return result;
}

export const RUNS = [soften(SOUTH_RUN), soften(WEST_RUN)];

// Where a place lies in the valleys: `out` is how far beyond the nearest valley's
// wall it is (below 0 inside), `floor`, `roof` and `half` are what the row there
// says, `run` which of RUNS it is and `along` the number of the row.
const inValley = { out: Infinity, floor: 0, roof: 0, half: 1, run: 0, along: 0 };
export function valleyAt(pointX, pointZ) {
  inValley.out = Infinity;
  if (pointZ < 12 && pointX > -44) {
    return inValley;
  }
  RUNS.forEach((rows, run) => {
    for (let index = 1; index < rows.length; index += 1) {
      const from = rows[index - 1];
      const to = rows[index];
      if (Math.abs(pointX - from[0]) > 24 || Math.abs(pointZ - from[1]) > 24) {
        continue;
      }
      const wayX = to[0] - from[0];
      const wayZ = to[1] - from[1];
      const share = Math.max(0, Math.min(1, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
      const half = from[2] + (to[2] - from[2]) * share;
      const out = Math.hypot(pointX - from[0] - wayX * share, pointZ - from[1] - wayZ * share) - half;
      if (out < inValley.out) {
        inValley.out = out;
        inValley.half = half;
        inValley.floor = from[3] + (to[3] - from[3]) * share;
        inValley.roof = 0;
        if (from[4] > 0 && to[4] > 0) {
          inValley.roof = from[4] + (to[4] - from[4]) * share;
        }
        inValley.run = run;
        inValley.along = index - 1 + share;
      }
    }
  });
  if (inValley.out < 6) {
    inValley.out += (fractalNoise(pointX * 0.17 + 80, pointZ * 0.17 + 80, 27, 2) - 0.5) * 2.4;
  }
  return inValley;
}

// How high the roof of a cave is over its floor, for a share of the way from its
// middle (0) to its wall (1).
export function archAt(roof, aside) {
  return roof * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(aside)), 2.6)), 0.5);
}

// Still waters along the ring: { x, z, wide, deep (half its size), height }.
export const POOLS = {
  fall: { x: -78, z: -27, wide: 19, deep: 17, height: 2.1 },
  creek: { x: -58.6, z: -44.8, wide: 5.4, deep: 2.6, height: 2.5 },
  cave: { x: -42.6, z: 84, wide: 13, deep: 11.4, height: 3.1 },
  meadow: { x: 26, z: 75, wide: 5, deep: 6.4, height: 2.9 },
  hollow: { x: 25.6, z: 137.6, wide: 5, deep: 4.4, height: 3.32 },
};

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

// The cliff round the back of the pond, and on round the hollow of the creek to
// the left end of the great wall: [x, z, height of its top].
const POND_CLIFF = [
  [52, -37.6, 12], [41, -36.8, 13.4], [37.4, -30.6, 14], [34.6, -23.4, 11.6], [32, -17.6, 6], [30, -11.4, 2.3], [29, -4, 1.9], [29, 5, 2.4], [26.6, 11.6, 5], [21.4, 18.4, 9], [15, 22, 21.6], [7, 23.6, 23.6], [-6, 21.4, 25.6], [-16, 17, 26], [-24, 9, 25], [-33, 0, 21], [-42, -8, 17], [-49, -15, 14], [-54, -23, 11], [-57.4, -29, 9.6],
];
const CREEK_CLIFF = [[-66.4, -48.6, 11], [-66, -55, 13], [-68.6, -61, 16.4], [-74, -66, 20]];
export const BACK_CLIFF = POND_CLIFF.concat(CREEK_CLIFF);
// The two that a face of rock stands on. Where they meet the way round the pool
// they go on round the corner and into the hill, so that no end is open.
export const CLIFF_FACES = [
  POND_CLIFF.concat([[-59.6, -34, 10], [-61.4, -36, 10], [-62.4, -33.6, 10.4], [-61, -28, 11]]),
  [[-80, -53, 14], [-75, -49.6, 13], [-70, -47.6, 12]].concat(CREEK_CLIFF),
];

// How far off the nearest point of a row of [x, z, height] is, and the height it
// has there. Where two ends of the row are about as near as each other their
// heights are mixed, or the hill behind them would break off in a step.
function nearestOn(rows, pointX, pointZ, answer) {
  answer.away = Infinity;
  let sum = 0;
  let weights = 0;
  for (let index = 1; index < rows.length; index += 1) {
    const from = rows[index - 1];
    const to = rows[index];
    const wayX = to[0] - from[0];
    const wayZ = to[1] - from[1];
    const share = Math.max(0, Math.min(1, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    const offX = pointX - from[0] - wayX * share;
    const offZ = pointZ - from[1] - wayZ * share;
    const away = Math.hypot(offX, offZ);
    const weight = 1 / (0.01 + away * away * away * away);
    sum += weight * (from[2] + (to[2] - from[2]) * share);
    weights += weight;
    if (away < answer.away) {
      answer.away = away;
      // The row runs with the garden on its left.
      answer.isBehind = wayX * offZ - wayZ * offX < 0;
    }
  }
  answer.height = sum / weights;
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

// The place in the axes of the house on stilts: [along it, out of it].
export function onHouse(pointX, pointZ) {
  const offX = pointX - HOUSE.x;
  const offZ = pointZ - HOUSE.z;
  return [offX * Math.cos(HOUSE.turn) - offZ * Math.sin(HOUSE.turn), offX * Math.sin(HOUSE.turn) + offZ * Math.cos(HOUSE.turn)];
}

// How much a place belongs to the raised lawn over the channel, 0 to 1.
function lawnShare(pointX, pointZ) {
  return smoothStep(14.6, 18.2, pointX + 0.12 * (pointZ + 44)) * smoothStep(-28, -32, pointZ);
}

// The lie of the garden, dry, before the water and the cliffs are cut.
function gardenAt(pointX, pointZ) {
  let height = 1.4 + 0.3 * smoothStep(-28, -60, pointZ) + 0.6 * (fractalNoise(pointX * 0.09 + 40, pointZ * 0.09 + 40, 5, 2) - 0.5);
  const [along, out] = onWall(pointX, pointZ);
  height += 1.9 * smoothStep(-10, -20, pointX) * smoothStep(-38, -10, pointZ);
  // Grass climbs to the south end of the house and over to the creek.
  height += 1.6 * smoothStep(-24, -38, pointX) * smoothStep(-46, -32, pointZ);
  // The court, and the ground the house stands on.
  const [house, front] = onHouse(pointX, pointZ);
  const court = smoothStep(COURT.to + 0.4, COURT.to - 0.8, along) * smoothStep(COURT.out + 3, COURT.out, out) * smoothStep(-0.6, 0.4, out);
  const foot = smoothStep(8.4, 6.6, Math.abs(house)) * smoothStep(5.4, 3.2, front) * smoothStep(-8, -4.6, front);
  const raised = Math.max(court, foot);
  height += (COURT.height + 0.16 * (fractalNoise(pointX * 0.4 + 9, pointZ * 0.4 + 9, 33, 2) - 0.5) - height) * raised;
  // The mound with the ring of steps.
  const ring = Math.hypot(pointX - MOUND.x, pointZ - MOUND.z);
  height += 1.35 * smoothStep(MOUND.radius, MOUND.radius - 2.2, ring);
  // Earth heaped up round the pillars, over their moss rocks.
  for (const pillar of PILLARS) {
    height += 1.2 * smoothStep(7, 2, Math.hypot(pointX - pillar.x, pointZ - pillar.z));
  }
  height += (LAWN.height - height) * lawnShare(pointX, pointZ);
  return height;
}

// The place in the axes of the great fall: [how far inland from its lip, how far
// to its side].
export function onFall(pointX, pointZ) {
  const offX = pointX - GREAT_FALL.x;
  const offZ = pointZ - GREAT_FALL.z;
  return [-offX * GREAT_FALL.wayX - offZ * GREAT_FALL.wayZ, offZ * GREAT_FALL.wayX - offX * GREAT_FALL.wayZ];
}

// The bed of the stream that feeds the great fall, sunk into the hill: `height` is
// the hill without it.
function streamAt(pointX, pointZ, height) {
  const [inland, aside] = onFall(pointX, pointZ);
  if (inland < 0 || inland > 22 || Math.abs(aside) > 12) {
    return height;
  }
  const side = Math.abs(aside + 1.6 * Math.sin(inland * 0.3) * smoothStep(4, 12, inland));
  const bed = GREAT_FALL.lip - 1.7 + 0.05 * inland + 4.6 * smoothStep(3.6, 7.4, side) + 4 * smoothStep(12, 21, inland);
  return Math.min(height, bed + 40 * smoothStep(7.4, 12, side));
}

// How much a place lies in the way through the porch, 0 to 1.
function inPorch(along, out) {
  return smoothStep(3.5, 2.9, Math.abs(along)) * smoothStep(-9.4, -8.6, out);
}

// The land of the island. The cliffs' faces are bodies of their own and cover the
// steep steps in it; `setback` moves those steps that far back into the hill.
function homeAt(pointX, pointZ, isRoof, setback) {
  let height = gardenAt(pointX, pointZ);
  if (pointX > -21.5 && pointX < -3 && pointZ < -4 && pointZ > -28) {
    const back = valueAt(LEFT_BACK, pointX);
    height = height + (valueAt(LEFT_TOP, pointX) - height) * smoothStep(back - 7, back, pointZ);
  } else if (pointX > 1.6 && pointX < 15 && pointZ < -12 && pointZ > -30) {
    const back = valueAt(RIGHT_BACK, pointX);
    height = height + (valueAt(RIGHT_TOP, pointX) - height) * smoothStep(back - 6, back, pointZ);
  }
  // The bank the player stands on is low.
  height += (0.35 - height) * smoothStep(-8, -4.5, pointZ) * smoothStep(-26, -14, pointX) * smoothStep(16, 9, pointX);
  // Behind the great wall is the upper town, on its left a rocky hill.
  const [along, out] = onWall(pointX, pointZ);
  const town = smoothStep(-1.2, -3.4, out) * smoothStep(WALL.right + 9, WALL.right + 3, along);
  height += (WALL.top - 0.1 - height) * town;
  if (!isRoof && out < 0.4 && out > -9.4 && Math.abs(along) < 3.6) {
    // The ground in the porch.
    height += (WALL.floor - 0.04 - height) * inPorch(along, out);
  }
  // The rock on the right of the fall, where the pink house stands.
  const rock = smoothStep(9.5, 5.5, Math.hypot((along - WALL.right - 7) * 0.8, out + 9));
  height += (WALL.top - 3.8 - height) * rock * (1 - town);
  // The high cliff round the back.
  if (out < 26 || pointZ > -48 || pointX < -50) {
    nearestOn(BACK_CLIFF, pointX, pointZ, nearest);
    let behind = -nearest.away;
    if (nearest.isBehind) {
      behind = nearest.away;
    }
    // It is higher round the pool with the great fall.
    const lift = 8 * smoothStep(34, 20, Math.hypot(pointX + 88, pointZ + 36));
    const crest = nearest.height - Math.max(0, nearest.height - 21) * smoothStep(8, 34, behind) + lift + 2.6 * smoothStep(2, 18, behind) + 3 * (fractalNoise(pointX * 0.1 + 60, pointZ * 0.1 + 60, 9, 2) - 0.5) * smoothStep(1, 9, behind);
    height += (Math.max(height, crest) - height) * smoothStep(0.4 + setback, 2.6 + setback, behind) * smoothStep(-3, 0, out);
    // East of the low cave the rock stays low, so that the nose over the pond hangs
    // free before the sky.
    const east = smoothStep(0, 7, pointX - 17 - 0.66 * (pointZ - 20)) * smoothStep(8, 14, pointZ);
    height = Math.min(height, height + (Math.min(height, 7.6 + 3 * fractalNoise(pointX * 0.13 + 7, pointZ * 0.13 + 7, 71, 2)) - height) * east);
    height = streamAt(pointX, pointZ, height);
  }
  // The valleys behind it.
  const valley = valleyAt(pointX, pointZ);
  if (valley.out < 6.2 && (valley.roof === 0 || !isRoof)) {
    const bumps = 0.5 * (fractalNoise(pointX * 0.21 + 30, pointZ * 0.21 + 30, 13, 2) - 0.5) + 0.2 * (fractalNoise(pointX * 0.8 + 30, pointZ * 0.8 + 30, 15, 2) - 0.5);
    let floor = valley.floor + bumps + 1.7 * smoothStep(-3.4, 0.4, valley.out) * smoothStep(4, 9, valley.half);
    for (const pool of [POOLS.creek, POOLS.cave, POOLS.meadow, POOLS.hollow]) {
      // A shallow bowl under each water.
      const away = Math.hypot((pointX - pool.x) / pool.wide, (pointZ - pool.z) / pool.deep) + 0.5 * (fractalNoise(pointX * 0.3 + 60, pointZ * 0.3 + 60, 35, 2) - 0.5);
      floor += (Math.min(floor, pool.height - 0.7) - floor) * smoothStep(1.02, 0.7, away);
    }
    let from = setback;
    if (valley.roof > 0) {
      // The round wall of a cave stands a little outside its floor.
      from = 1.4 + valley.half * 0.14;
    }
    height = Math.min(height, floor + Math.max(0, height - floor) * smoothStep(from, from + 2.4, valley.out));
  }
  // The pond, and its banks that slope into it.
  const shore = shoreAt(pointX, pointZ);
  if (shore < 9 && pointZ < 22) {
    const bank = WATER + 0.02 + 0.32 * shore - 0.5 * smoothStep(0, -5, shore);
    // Over the channel the lawn ends in a drop.
    const steep = 0.9 + 3.4 * smoothStep(-30, -36, pointZ);
    height = Math.min(height, Math.max(bank, -1.35) + Math.max(0, shore - 1.2) * steep);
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
// that of the ground over the caves and the porch instead of their own. With a
// `setback` it climbs its cliffs that many metres farther in: the ground is drawn
// that way, or it would poke through the faces of rock that cover its steps.
export function heightAt(pointX, pointZ, isRoof = false, setback = 0) {
  const home = rimAt(HOME_RIM, pointX, pointZ);
  if (home > 0) {
    // The channel runs out over the rim.
    if (pointX > 32 && pointZ < -36 && shoreAt(pointX, pointZ) < 0.5) {
      return -1.1;
    }
    return homeAt(pointX, pointZ, isRoof, setback) - 1.2 * smoothStep(3, 0, home);
  }
  return LAGOON - 6;
}

// The paths, laid with blue and white mosaic: [x, z] rows and how wide.
export const PATHS = [
  { wide: 7, line: [[13.4, -27.6], [7.4, -29], [2.8, -36.4], [-3.8, -44.6], [-10.2, -52.4], [-17, -53.6], [-24.4, -55], [-30, -60]] },
  { wide: 3.6, line: [[-8, -50], [-13, -46.6], [-20, -43.4], [-20.8, -37], [-17, -32.8], [-9, -32.6], [0, -38]] },
  { wide: 3, line: [[-24, -54.6], [-28.6, -47], [-26, -36], [-22, -33]] },
];

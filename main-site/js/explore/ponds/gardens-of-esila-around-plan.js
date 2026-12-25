// Explore: where everything stands in the Gardens of Esila (see
// gardens-of-esila-around.js). Metres; the kerb where Fishing's angler stands is
// at 0, 0, the pond lies toward -z, the open sea of cloud toward -x. Only
// numbers and plain sums here.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

// The pond's surface.
export const WATER = -0.2;
// The way to the ring in the sky, which is the sun here.
export const SUN_WAY = [0.2435, 0.6157, -0.7494];
// The part of the world that the plan picture and the shade cover.
export const FIELD = { left: -100, right: 92, far: -112, near: 108 };

// The terrace is a loop of rock: at each place its inner foot, its outer edge
// over the cloud, and how high it stands between the two. Clockwise from the
// kerb's left end, seen from above.
export const RIDGE = [
  { inner: [-23.6, -12], outer: [-26, -12], height: 0.1 },
  { inner: [-24, -20], outer: [-26.6, -20], height: -0.4 },
  { inner: [-24.4, -29], outer: [-27.4, -29], height: -0.4 },
  { inner: [-25, -36], outer: [-30, -37], height: 0.6 },
  { inner: [-23, -48], outer: [-30, -49], height: 2 },
  { inner: [-15, -53], outer: [-22, -61], height: 3 },
  { inner: [-5, -57], outer: [-11, -70], height: 4.4 },
  { inner: [3, -61], outer: [-3, -80], height: 8 },
  { inner: [12, -68], outer: [4, -92], height: 11 },
  { inner: [24, -74], outer: [18, -99], height: 11.4 },
  { inner: [36, -72], outer: [36, -98], height: 13 },
  { inner: [42, -64], outer: [54, -88], height: 22 },
  { inner: [41, -54], outer: [66, -68], height: 34 },
  { inner: [42, -42], outer: [74, -46], height: 38 },
  { inner: [44, -28], outer: [79, -26], height: 34 },
  { inner: [45.5, -12], outer: [82, -6], height: 36 },
  { inner: [45, 4], outer: [82, 14], height: 32 },
  { inner: [42, 20], outer: [79, 34], height: 35 },
  { inner: [36, 35], outer: [74, 52], height: 30 },
  { inner: [28, 48], outer: [66, 70], height: 27 },
  { inner: [18, 58], outer: [54, 86], height: 22 },
  { inner: [12.5, 66], outer: [42, 97], height: 19 },
  { inner: [12, 77], outer: [28, 104], height: 18 },
  { inner: [9, 87], outer: [14, 106], height: 17 },
  { inner: [2, 90.5], outer: [0, 106], height: 17 },
  { inner: [-6, 86], outer: [-14, 100], height: 17 },
  { inner: [-9.5, 77], outer: [-26, 90], height: 18 },
  { inner: [-12.5, 66], outer: [-34, 76], height: 19 },
  { inner: [-19, 58], outer: [-40, 65], height: 13 },
  { inner: [-29, 51], outer: [-46, 55], height: 5 },
  { inner: [-40, 43], outer: [-47, 45], height: 1.4 },
  { inner: [-44, 31], outer: [-47.4, 31.4], height: 0.7 },
  { inner: [-41, 18], outer: [-44, 16], height: 0.6 },
  { inner: [-33, 8], outer: [-36, 5], height: 0.5 },
  { inner: [-26, -2], outer: [-28.6, -4], height: 0.4 },
];

// The shore of the pond, all the way round.
export const POND = [
  [0, -4.4], [6, -4.1], [11, -4.9], [16, -7], [20, -11], [22.5, -17], [22, -24], [24.5, -31], [26, -39], [22, -46], [15, -51], [7, -52.5], [0, -51], [-7, -48], [-13, -46], [-17, -40],
  [-19.5, -35], [-27.6, -32], [-27.4, -20], [-26.6, -13.4], [-20, -9.6], [-13, -6], [-6, -4.8],
];

export const SAUCER = { x: -9.5, z: -26, radius: 6, top: 8.9 };
export const DOME = { x: 24, z: -68, radius: 22, floor: 12, top: 46.5, door: 3.811 };
// The middle of the carved deck, from the saucer to the dome's door.
export const DECK = [[-4.6, 8.75, -28.6], [-1, 9.1, -32], [3.4, 9.8, -38.6], [6.4, 10.7, -45.6], [8.8, 11.6, -52], [10.6, 12.05, -57.4]];
// The stair from the dome round to the reflecting pool.
export const STAIR = [[9.5, 12, -79.5], [2, 11.6, -84], [-8, 10, -84], [-20, 7.6, -78], [-31, 5.4, -69], [-42, 3.2, -59], [-52, 1.45, -49.5]];
export const ISLET = { x: -22, z: -76.5, radius: 4.4, top: 6.9 };
export const GLASS_POOL = { x: -68, z: -40, radius: 12.5, top: 1.2, land: 20 };
export const ONYX = { x: -28, z: 29, radius: 11.4 };
export const RING_PLANTER = { x: 6, z: 21, radius: 4.25 };
export const TREE_PLANTER = { x: 17, z: 31, radius: 3 };
export const HARP = { x: 0, z: 66, height: 14 };
export const DOOR = { x: 2.6, z: 90, turn: 0.1 };
export const UPPER_POOL = { x: 34.6, z: -7, radiusX: 5.4, radiusZ: 9, height: 1 };
export const BASIN = { x: 34, z: -33, radius: 6.2, height: 1.7 };
export const CLIFF_FALL = { x: 41.6, z: -35, top: 31 };
// Where the pond spills over the white rim: z of each opening's middle.
export const SPILLS = [-15.5, -20, -24.5, -29];
export const STATUES = [[41.8, -21.5], [43, -13.6], [42.8, -5]];

// The white walk, and the smaller paths: [half width, corners].
export const PATHS = [
  [3.1, [[-13, 3], [-4, 3.2], [3, 6], [4, 12], [-1.5, 19], [-3, 27], [3, 34], [9, 41], [7.5, 49], [1.5, 56], [0, 64], [0, 74], [2.4, 89]]],
  [2.4, [[3, 6], [12, 2.6], [19.5, -1.5], [24, -8.5], [26, -17], [30, -24.5]]],
  [2.1, [[-1.5, 19], [-9, 22], [-17.5, 26]]],
  [2, [[-13, 3], [-21, 6], [-26, 14], [-27, 19]]],
  [1.6, [[9, 41], [17, 38], [24, 31]]],
];

/* ------------------------------------------------------------------ */
/* Sums                                                                 */
/* ------------------------------------------------------------------ */

// How far a place is from a closed or open row of corners [x, z], and whether it
// lies inside the closed one: negative is inside.
export function distanceToLoop(loop, pointX, pointZ) {
  let nearest = Infinity;
  let isInside = false;
  for (let index = 0, before = loop.length - 1; index < loop.length; before = index, index += 1) {
    const [fromX, fromZ] = loop[before];
    const [toX, toZ] = loop[index];
    const wayX = toX - fromX;
    const wayZ = toZ - fromZ;
    const share = Math.max(0, Math.min(1, ((pointX - fromX) * wayX + (pointZ - fromZ) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    nearest = Math.min(nearest, Math.hypot(pointX - fromX - wayX * share, pointZ - fromZ - wayZ * share));
    if ((fromZ > pointZ) !== (toZ > pointZ) && pointX < ((toX - fromX) * (pointZ - fromZ)) / (toZ - fromZ) + fromX) {
      isInside = !isInside;
    }
  }
  if (isInside) {
    return -nearest;
  }
  return nearest;
}

// A closed row of corners drawn round, `parts` new ones for each old one.
export function smoothLoop(corners, parts) {
  const count = corners.length;
  const round = [];
  for (let index = 0; index < count; index += 1) {
    const around = [-1, 0, 1, 2].map((step) => {
      return corners[(index + step + count) % count];
    });
    for (let part = 0; part < parts; part += 1) {
      round.push(bendBetween(around, part / parts));
    }
  }
  return round;
}

// An open row of corners drawn round, first and last corner included.
export function smoothPath(corners, parts) {
  const last = corners.length - 1;
  const round = [];
  for (let index = 0; index < last; index += 1) {
    const around = [-1, 0, 1, 2].map((step) => {
      return corners[Math.max(0, Math.min(last, index + step))];
    });
    for (let part = 0; part < parts; part += 1) {
      round.push(bendBetween(around, part / parts));
    }
  }
  round.push(corners[last].slice());
  return round;
}

// A place on the smooth line through four corners, between the second and third.
function bendBetween(around, share) {
  const [before, from, to, after] = around;
  return from.map((value, part) => {
    const first = 2 * value;
    const second = to[part] - before[part];
    const third = 2 * before[part] - 5 * value + 4 * to[part] - after[part];
    const fourth = 3 * value - before[part] - 3 * to[part] + after[part];
    return 0.5 * (first + second * share + third * share * share + fourth * share * share * share);
  });
}

export const SHORE = smoothLoop(POND, 4);
export const INNER_EDGE = smoothLoop(RIDGE.map((place) => { return place.inner; }), 3);
const OUTER_EDGE = smoothLoop(RIDGE.map((place) => { return place.outer; }), 3);

// How far inside the terrace's rock a place is, metres; negative past its edge.
export function insideTerrace(pointX, pointZ) {
  return -distanceToLoop(OUTER_EDGE, pointX, pointZ);
}

// How far from a round thing's rim a place is, negative inside.
function fromRound(thing, pointX, pointZ) {
  return Math.hypot(pointX - thing.x, pointZ - thing.z) - thing.radius;
}

// The height of the ground inside the ring of rock.
export function groundHeight(pointX, pointZ) {
  const shore = distanceToLoop(SHORE, pointX, pointZ);
  if (shore < 0) {
    // The bed: shallow at the edge, with humps, deep in the middle.
    const humps = fractalNoise(pointX * 0.16 + 40, pointZ * 0.16 + 40, 31, 3) - 0.5;
    return -0.28 - 1.7 * smoothStep(0, 9, -shore) + humps * 1.2 * smoothStep(1, 6, -shore);
  }
  const lawn = (fractalNoise(pointX * 0.07 + 40, pointZ * 0.07 + 40, 33, 3) - 0.42) * 1.6;
  const small = (fractalNoise(pointX * 0.5 + 40, pointZ * 0.5 + 40, 35, 2) - 0.5) * 0.16;
  let walked = 9;
  for (const path of PATH_LINES) {
    walked = Math.min(walked, distanceToLine(path.line, pointX, pointZ) - path.half);
  }
  walked = Math.min(walked, fromRound(ONYX, pointX, pointZ) - 1.6, fromRound(RING_PLANTER, pointX, pointZ), fromRound(TREE_PLANTER, pointX, pointZ), Math.hypot((pointX - UPPER_POOL.x) / UPPER_POOL.radiusX, (pointZ - UPPER_POOL.z) / UPPER_POOL.radiusZ) * 8 - 9.4);
  const wild = smoothStep(0.2, 5, walked) * smoothStep(0.8, 5, shore);
  // It rises gently toward the cliffs.
  const rise = 1.9 * smoothStep(12, 0, Math.abs(distanceToLoop(INNER_EDGE, pointX, pointZ))) * smoothStep(-20, 6, pointX);
  const height = 0.02 + (lawn + 0.25) * wild + small * wild + rise * smoothStep(0.5, 7, walked);
  // The raised basin keeps the ground out of its water.
  return Math.min(height, BASIN.height - 0.7 + 6 * smoothStep(0.9, 5, fromRound(BASIN, pointX, pointZ)));
}

// How far a place is from an open line of corners.
export function distanceToLine(line, pointX, pointZ) {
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

export const PATH_LINES = PATHS.map((row) => {
  return { half: row[0], line: smoothPath(row[1], 5) };
});

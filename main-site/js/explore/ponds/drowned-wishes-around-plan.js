// Explore: where everything stands in the Bay of Drowned Wishes. Plain numbers
// and the shape of the ground; no drawing.
//
// The player looks along -z over the dark pool. The cliff runs along the whole
// right side and closes the back, the open side is on the left, and the way in
// the game goes from the cave mouth behind, along the cliff, to the door with
// the blue light. In metres; the water stands at -0.2.
//
// The pond of Fishing draws the three great boulders small and near, for one who
// stands still. Here they have their true size, and stand 1.8 times as far off,
// so that from the shore the view is the same.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const WATER = -0.2;
// The way to the sun: over the cliff on the right and a little beyond, as in the
// picture with the sun beside the pinnacle.
export const SUN_WAY = [0.668, 0.5, -0.551];
// The block of ground and light that is worked out: least and most x and z.
export const FIELD = { left: -150, right: 96, near: 96, far: -196 };

// The chamber inside the cliff, its tunnel's door, and the hole in its roof.
export const LAIR = { x: 126, z: -118, radius: 19, floor: 5, top: 21, holeX: 129, holeZ: -122, holeRadius: 6.5 };
export const DOOR = { x: 82, z: -117.5, floor: 3.7, halfWide: 3.7, tall: 5 };
// The cave one comes in by, at the back.
export const MOUTH = { x: 11, z: 66, halfWide: 8, tall: 9.5, floor: 0.1 };
// The free pinnacle in front of the cliff, and the spire far out.
export const PINNACLE = { x: 67, z: -57 };
export const SPIRE = { x: 122, z: -272 };

// The cliff: its foot toward the bay and its foot on the far side, how high it
// is there, and how much it leans out over the bay (metres at the top).
export const CLIFF = [
  { inner: [-50, 94], outer: [-52, 104], height: 3, lean: 0 },
  { inner: [-38, 83], outer: [-44, 114], height: 13, lean: 0 },
  { inner: [-21, 73], outer: [-26, 122], height: 25, lean: 0 },
  { inner: [-6, 67], outer: [-6, 127], height: 32, lean: 1 },
  { inner: [11, 66], outer: [16, 128], height: 36, lean: 2 },
  { inner: [24, 57], outer: [44, 128], height: 44, lean: 6 },
  { inner: [38, 42], outer: [84, 116], height: 48, lean: 3 },
  { inner: [51, 24], outer: [122, 92], height: 58, lean: 0 },
  { inner: [62, 2], outer: [148, 58], height: 64, lean: 0 },
  { inner: [71, -22], outer: [163, 22], height: 67, lean: 0 },
  { inner: [81, -46], outer: [170, -14], height: 64, lean: -1 },
  { inner: [85, -64], outer: [172, -46], height: 54, lean: -2 },
  { inner: [79, -82], outer: [172, -76], height: 48, lean: 0 },
  { inner: [74, -96], outer: [172, -98], height: 43, lean: 1 },
  { inner: [77, -106], outer: [171, -112], height: 42, lean: 3 },
  { inner: [83, -117], outer: [170, -124], height: 41, lean: 5 },
  { inner: [80, -128], outer: [168, -136], height: 40, lean: 1 },
  { inner: [76, -139], outer: [164, -148], height: 34, lean: -2 },
  { inner: [83, -150], outer: [156, -160], height: 22, lean: -2 },
  { inner: [80, -160], outer: [150, -172], height: 15, lean: 1 },
  { inner: [84, -178], outer: [146, -188], height: 15, lean: 1 },
  { inner: [92, -198], outer: [142, -206], height: 13, lean: 1 },
  { inner: [106, -216], outer: [134, -220], height: 9, lean: 0 },
  { inner: [118, -228], outer: [124, -230], height: 1, lean: 0 },
];

// The way of the game along the cliff's foot, and up to the door.
export const PATH = [[14, 60], [20, 34], [36, 4], [49, -24], [56, -50], [55, -78], [58, -98], [66, -110], [84, -117.5]];
// The second way: from the bend to the pale ledges at the far end.
export const LEDGE_PATH = [[58, -98], [56, -118], [50, -134]];

// How far (metres) a point is from a line of [x, z] corners.
export function awayFrom(line, pointX, pointZ) {
  let nearest = Infinity;
  for (let index = 1; index < line.length; index += 1) {
    const from = line[index - 1];
    const acrossX = line[index][0] - from[0];
    const acrossZ = line[index][1] - from[1];
    const along = Math.min(1, Math.max(0, ((pointX - from[0]) * acrossX + (pointZ - from[1]) * acrossZ) / (acrossX * acrossX + acrossZ * acrossZ)));
    nearest = Math.min(nearest, Math.hypot(pointX - from[0] - acrossX * along, pointZ - from[1] - acrossZ * along));
  }
  return nearest;
}

// How far a point is on the bay's side of the cliff's foot (metres, below 0
// under the cliff). Only roughly right far out.
export function awayFromCliff(pointX, pointZ) {
  let nearest = Infinity;
  let side = 1;
  for (let index = 1; index < CLIFF.length; index += 1) {
    const from = CLIFF[index - 1].inner;
    const to = CLIFF[index].inner;
    const acrossX = to[0] - from[0];
    const acrossZ = to[1] - from[1];
    const along = Math.min(1, Math.max(0, ((pointX - from[0]) * acrossX + (pointZ - from[1]) * acrossZ) / (acrossX * acrossX + acrossZ * acrossZ)));
    const offX = pointX - from[0] - acrossX * along;
    const offZ = pointZ - from[1] - acrossZ * along;
    const away = Math.hypot(offX, offZ);
    if (away < nearest) {
      nearest = away;
      side = Math.sign(acrossX * offZ - acrossZ * offX);
    }
  }
  return -nearest * side;
}

// 1 in the middle of an oval, 0 at its ragged rim and past it.
function pool(pointX, pointZ, middleX, middleZ, radiusX, radiusZ, seed) {
  const ragged = (fractalNoise(pointX * 0.07 + 40, pointZ * 0.09 + 40, seed, 4) - 0.5) * 0.85;
  return 1 - smoothStep(0.62, 1.12, Math.hypot((pointX - middleX) / radiusX, (pointZ - middleZ) / radiusZ) + ragged);
}

// How grassy the ground is, 0 to 1: rough dark grass on both sides of the path.
export function grassAt(pointX, pointZ) {
  const path = Math.min(awayFrom(PATH, pointX, pointZ), awayFrom(LEDGE_PATH, pointX, pointZ));
  const patches = fractalNoise(pointX * 0.13 + 70, pointZ * 0.13 + 70, 811, 3);
  const zone = smoothStep(24, -14, pointZ) * smoothStep(-168, -146, pointZ) * smoothStep(26, 40, pointX - 0.16 * Math.max(0, -40 - pointZ));
  const beside = smoothStep(2.6, 5.4, path + (patches - 0.5) * 5) * (1 - smoothStep(13, 19, path + (patches - 0.5) * 9));
  return zone * beside * smoothStep(0.3, 0.5, patches + 0.08);
}

// The height of the ground at a place, before the grid rounds it off.
export function groundHeight(pointX, pointZ) {
  const broad = fractalNoise(pointX * 0.035 + 20, pointZ * 0.035 + 20, 801, 3) - 0.5;
  const lumps = fractalNoise(pointX * 0.16 + 50, pointZ * 0.21 + 50, 803, 3) - 0.5;
  // The mudflat: only just out of the water, so that puddles stand in it.
  let height = 0.02 + broad * 0.5 + lumps * 0.42;
  // The dry side along the cliff's foot.
  const cliff = awayFromCliff(pointX, pointZ);
  const dry = 1 - smoothStep(6, 40, cliff + broad * 14);
  height += dry * (0.8 + 1.1 * smoothStep(0, -90, pointZ)) + (1 - smoothStep(0, 7, cliff)) * 0.7;
  // The pool in front, and the wide one behind the middle boulder.
  const front = pool(pointX, pointZ, 3, -27, 42, 19, 805);
  const back = pool(pointX, pointZ, 2, -112, 50, 25, 807);
  height -= front * 1.15 + back * 1.15;
  // The sunlit spit that reaches into the pool from the left.
  const spitMiddle = -25 + (fractalNoise(pointX * 0.16, 9, 813, 3) - 0.5) * 5;
  const spitHalf = 1.4 + 3.2 * smoothStep(-8, -32, pointX);
  height += front * 1.35 * smoothStep(-3, -13, pointX) * smoothStep(1, 0.35, Math.abs(pointZ - spitMiddle) / spitHalf) * smoothStep(-62, -42, pointX);
  // The bar of torn crusts along the pool's far side, on which the boulders stand.
  height += 0.35 * smoothStep(9, 3, Math.abs(pointZ + 56 + 0.1 * pointX + broad * 12)) * smoothStep(60, 30, Math.abs(pointX));
  // The open side goes down under the sea, with a few bars left.
  const sea = Math.max(smoothStep(-50, -96, pointX + broad * 40), smoothStep(-138, -172, pointZ + broad * 26));
  height -= sea * (0.42 + 0.3 * smoothStep(-96, -130, pointX)) * (1 - dry);
  // Pale ledges at the far end.
  height += 1.0 * smoothStep(20, 9, Math.hypot((pointX - 49) * 0.8, pointZ + 140));
  // The bank up to the door.
  height += 1.3 * smoothStep(17, 3, Math.hypot(pointX - DOOR.x, pointZ - DOOR.z));
  // The path is trodden a little into the ground.
  height -= 0.16 * (1 - smoothStep(1.5, 4.4, awayFrom(PATH, pointX, pointZ))) * smoothStep(30, 10, pointZ);
  // The rim sinks under the mist.
  const rim = Math.min(pointX - FIELD.left, pointZ - FIELD.far, FIELD.near + 14 - pointZ);
  return height - 2.6 * (1 - smoothStep(0, 26, rim + broad * 14));
}

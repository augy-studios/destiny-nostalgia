// Explore: where the new parts of The Outskirts stand, as plain numbers, and the
// lie of the land in the west: the road behind the crescent, the stream under its
// cliff, the road bridge and the wide lake it runs into. It follows the game's
// Trostland, but the stream is only about half as long as the real one.
//
// Paths are lists of [x, z, something]; what the third number means stands beside
// each. +x is right of the fishing lake, +z behind the start. No Three.js here.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

export const SEED = 4127;

// The square with the fountain and the three statues.
export const SQUARE = { x: -44, z: 60, radius: 28, height: 1.55 };

// The curved row of houses on the square: the angles it runs between, seen from
// the fountain (0 toward +z, and on toward +x), and the metres from the fountain
// to its front and to its back. It begins with a corner house in the north and
// ends torn open in the west.
export const TERRACE = { from: 3.35, to: 4.95, cornerTo: 3.67, tornFrom: 4.7, inner: 27.5, outer: 36.5, storeys: 3, base: SQUARE.height + 0.05 };

/* ------------------------------------------------------------------ */
/* The building with the arches                                         */
/* ------------------------------------------------------------------ */

// Its front's left end, seen from the square, and the way it is turned. In its own
// frame x runs along the front to the right and z comes out toward the square.
export const ARCADE = { x: -41, z: 33, turn: -0.38, width: 17.6, depth: 11, height: 5, floor: SQUARE.height + 0.12 };

// The two halls inside, [left, right, back, front] in that frame. A doorway joins
// them.
export const HALLS = {
  first: [0.7, 10.4, -10.6, -0.7],
  second: [11.1, 17, -10.6, -2.4],
};

// A place in the arcade's frame as [x, z] in the world.
export function arcadeToWorld(alongX, alongZ) {
  const cosine = Math.cos(ARCADE.turn);
  const sine = Math.sin(ARCADE.turn);
  return [ARCADE.x + alongX * cosine + alongZ * sine, ARCADE.z - alongX * sine + alongZ * cosine];
}

// A place in the world as [x, z] in the arcade's frame.
export function worldToArcade(pointX, pointZ) {
  const cosine = Math.cos(ARCADE.turn);
  const sine = Math.sin(ARCADE.turn);
  const offX = pointX - ARCADE.x;
  const offZ = pointZ - ARCADE.z;
  return [offX * cosine - offZ * sine, offX * sine + offZ * cosine];
}

// True inside one of the halls, or in the openings that lead into them.
export function isInHalls(pointX, pointZ) {
  const [alongX, alongZ] = worldToArcade(pointX, pointZ);
  if (alongX > -0.4 && alongX < 10.4 && alongZ > -10.6 && alongZ < 0.4) {
    return true;
  }
  if (alongZ < -4 && alongZ > -7.5 && alongX > 10 && alongX < 12) {
    return true;
  }
  const [left, right, back, front] = HALLS.second;
  return alongX > left && alongX < right && alongZ > back && alongZ < front;
}

// 1 where the ground is kept level for the building with the arches, 0 away
// from it, soft between.
export function arcadeShare(pointX, pointZ) {
  const [alongX, alongZ] = worldToArcade(pointX, pointZ);
  const outX = Math.max(0, -1.5 - alongX, alongX - ARCADE.width - 1);
  const outZ = Math.max(0, -ARCADE.depth - 1.5 - alongZ, alongZ - 4);
  return 1 - smoothStep(0, 6, Math.hypot(outX, outZ));
}

// The bank of grass and rubble over the halls, in the arcade's frame: patches
// [left, right, back, front] that end sharply at the building's two free walls.
export const BANK_PATCHES = [[0, 18, -31, -0.05], [18, 35, -31, 11], [-8, 0, -31, -11]];

// How high that bank stands at a place, or null beside it. It runs out to the
// lake, to the street and to the cobbled slope.
export function bankTop(pointX, pointZ) {
  const [alongX, alongZ] = worldToArcade(pointX, pointZ);
  let isCovered = false;
  for (const [left, right, back, front] of BANK_PATCHES) {
    if (alongX >= left - 0.001 && alongX <= right + 0.001 && alongZ >= back - 0.001 && alongZ <= front + 0.001) {
      isCovered = true;
    }
  }
  if (!isCovered) {
    return null;
  }
  const bumps = fractalNoise(pointX * 0.16 + 4, pointZ * 0.16 + 9, SEED + 201, 3) - 0.5;
  const lift = smoothStep(0.4, 2.6, alongX) * smoothStep(-0.05, -2.6, alongZ);
  const top = ARCADE.floor + ARCADE.height + 0.45 + (1 + bumps * 1.9) * lift;
  let share = smoothStep(-8, 0, alongX) * (1 - smoothStep(18, 33, alongX + Math.max(0, alongZ + 4) * 0.4));
  share = share * smoothStep(-31, -20, alongZ);
  if (alongX > 17.99) {
    // Beside the building it tips forward and runs out as a slope of rubble.
    const further = Math.max(0, Math.min(1, (alongX - 18) / 9));
    const from = -0.2 - further * 3;
    share = share * (1 - Math.max(0, Math.min(1, (alongZ - from) / (3.6 + further * 7.4 + bumps * 2))));
  }
  const foot = -0.6;
  return foot + (top - foot) * share;
}

/* ------------------------------------------------------------------ */
/* The west: road, stream, bridge, lake                                 */
/* ------------------------------------------------------------------ */

// The water of the stream and of the lake it runs into.
export const STREAM_HEIGHT = -0.1;
// The stream's middle line, and half its width.
export const STREAM = [[-105, 92, 5.2], [-108.5, 98, 5.6], [-112.5, 105, 4.9], [-117, 113, 4.6], [-121, 122, 5.2], [-125, 132, 6], [-130, 146, 10]];
// Its second arm, round the low islet on the right.
export const STREAM_ARM = [[-108, 94, 3.6], [-118, 95.5, 3.4], [-127, 102, 3.4], [-130, 112, 3.6], [-125, 122, 4]];
export const STREAM_LAKE = { x: -138, z: 174, radiusX: 47, radiusZ: 35 };

// The round-arched door in the cliff: z looks out over the stream.
export const STREAM_DOOR = { x: -107.1, z: 104.8, turn: -2.085 };

// The old road past the ruin into the forest, with its height.
export const WEST_ROAD = [[-64, 74.5, 1.65], [-75, 81, 2.5], [-86, 84.4, 3.9], [-97, 78, 4.7], [-105, 65, 5], [-110, 48, 5.5], [-115, 28, 6.4], [-122, 6, 7.4], [-133, -16, 8]];
// The road over the bridge, on both sides of the water, with its height.
export const BRIDGE = { left: -134.5, right: -115.5, z: 132, halfWidth: 3.6, top: 2.95 };
export const BRIDGE_ROADS = [
  [[-73, 158, 5.5], [-84, 146, 3.9], [-97, 136.4, 3.05], [-108, 132.6, 2.9], [-116.5, 132, 2.9]],
  [[-133.5, 132, 2.9], [-145, 131.4, 2.95], [-159, 128, 3.3], [-176, 119, 4.4]],
];
// The cart track on the grass between the cliff and the bridge.
export const CART_TRACK = [[-105, 112], [-108.6, 119], [-109, 125], [-104, 130]];

// The house torn open behind the crescent: the middle of its floor, its turn, its
// size and the height of its floors. Its open side looks down the stream.
export const RUIN = { x: -90.5, z: 60, turn: -0.5, width: 11, depth: 8.4, floor: 5.25, storey: 3.2 };
// The blockhouse south-west of the square.
export const BUNKER = { x: -69, z: 95, turn: 0.35, width: 11, depth: 8 };
// The planks one climbs to it: from, to, as [x, height, z].
export const RAMP = { from: [-77.4, 2.35, 72.4], to: [-84.2, 5.3, 67.6], width: 4 };

// The part of the land that gets a fine mesh of its own.
export const WEST = { left: -164, right: -62, far: 34, near: 152 };

// How far a place is from a path whose third number is a half width: below 0 inside
// it. Returns { away, share: how far along, x: the path's own x there }.
function widePath(path, pointX, pointZ) {
  let best = { away: Infinity, value: 0, x: 0 };
  for (let index = 0; index < path.length - 1; index += 1) {
    const from = path[index];
    const to = path[index + 1];
    const acrossX = to[0] - from[0];
    const acrossZ = to[1] - from[1];
    const share = Math.min(1, Math.max(0, ((pointX - from[0]) * acrossX + (pointZ - from[1]) * acrossZ) / (acrossX * acrossX + acrossZ * acrossZ)));
    const value = from[2] + (to[2] - from[2]) * share;
    const away = Math.hypot(pointX - from[0] - acrossX * share, pointZ - from[1] - acrossZ * share);
    if (away < best.away) {
      best = { away, value, x: from[0] + acrossX * share };
    }
  }
  return best;
}

// Metres from the edge of the western water, below 0 in it. Its line wanders.
export function westWaterDistance(pointX, pointZ) {
  if (pointX > -70 || pointZ < 78) {
    return 99;
  }
  const wander = 1.7 * (fractalNoise(pointX * 0.16 + 3, pointZ * 0.16 + 8, SEED + 211, 2) - 0.5);
  const stream = widePath(STREAM, pointX, pointZ);
  const arm = widePath(STREAM_ARM, pointX, pointZ);
  const lake = (Math.hypot((pointX - STREAM_LAKE.x) / STREAM_LAKE.radiusX, (pointZ - STREAM_LAKE.z) / STREAM_LAKE.radiusZ) - 1) * 40 + wander * 2;
  return Math.min(stream.away - stream.value, arm.away - arm.value, lake) + wander;
}

// The stream's height at a place, or null on land.
export function streamTop(pointX, pointZ) {
  if (westWaterDistance(pointX, pointZ) < 0.4) {
    return STREAM_HEIGHT;
  }
  return null;
}

// Metres from the middle of the nearest western road.
export function westRoadDistance(pointX, pointZ) {
  let away = widePath(WEST_ROAD, pointX, pointZ).away;
  for (const path of BRIDGE_ROADS) {
    away = Math.min(away, widePath(path, pointX, pointZ).away);
  }
  return away;
}

// Metres from the yard of the house behind the crescent.
export function ruinDistance(pointX, pointZ) {
  return widePath([[-83, 67, 0], [-93, 57, 0]], pointX, pointZ).away;
}

// 1 where the west has its own land, 0 where the older one goes on, soft between.
export function westShare(pointX, pointZ) {
  return smoothStep(-218, -190, pointX) * smoothStep(-64, -78, pointX) * smoothStep(34, 50, pointZ) * smoothStep(236, 214, pointZ);
}

// How deep a place lies inside the fine mesh: 0 at its border, in metres.
export function insideWest(pointX, pointZ) {
  return Math.min(pointX - WEST.left, WEST.right - pointX, pointZ - WEST.far, WEST.near - pointZ);
}

// The western land itself. `older` is the height the land had there without it.
export function westHeight(pointX, pointZ, older) {
  const whole = westShare(pointX, pointZ);
  if (whole <= 0) {
    return older;
  }
  const broad = fractalNoise(pointX * 0.03 + 17, pointZ * 0.03 + 6, SEED + 213, 3);
  const rough = fractalNoise(pointX * 0.14 + 2, pointZ * 0.14 + 31, SEED + 215, 3) - 0.5;
  // Wooded ground with a hillside on the far bank.
  let height = 4 + broad * 3 + rough * 1.1 + 9 * smoothStep(-132, -172, pointX) * (0.5 + broad) * (1 - smoothStep(120, 150, pointZ));
  // The foot of the hill behind the crescent, north of the ruin.
  height = height + 5.5 * smoothStep(-76, -92, pointX) * smoothStep(-104, -96, pointX) * (1 - smoothStep(40, 55, pointZ));
  // The left bank opens to a low meadow by the bridge.
  const meadow = smoothStep(112, 121, pointZ) * smoothStep(-78, -94, pointX);
  height = height + (1.05 + broad * 0.9 + rough * 0.5 - height) * meadow;
  // Low shores round the lake, rising to the woods behind it.
  const fromLake = (Math.hypot((pointX - STREAM_LAKE.x) / STREAM_LAKE.radiusX, (pointZ - STREAM_LAKE.z) / STREAM_LAKE.radiusZ) - 1) * 40;
  const shore = smoothStep(118, 134, pointZ) * (1 - smoothStep(4, 30, fromLake));
  height = height + (0.9 + broad * 1.6 - height) * shore;
  const fromSquare = Math.hypot(pointX - SQUARE.x, pointZ - SQUARE.z);
  height = height + (SQUARE.height - height) * (1 - smoothStep(SQUARE.radius + 5, SQUARE.radius + 15, fromSquare));

  const yard = ruinDistance(pointX, pointZ);
  height = height + (RUIN.floor - 0.35 + rough * 0.4 - height) * (1 - smoothStep(5.5, 11, yard)) * smoothStep(37, 42, fromSquare);

  const water = westWaterDistance(pointX, pointZ);
  const stream = widePath(STREAM, pointX, pointZ);
  const isLeftBank = pointX > stream.x && pointZ > 90;
  if (water < 26 && pointZ > 80) {
    if (isLeftBank) {
      // The cliff: a mossy shelf seven metres over the water.
      const cliff = smoothStep(92, 98, pointZ) * (1 - smoothStep(113, 119, pointZ)) * (1 - smoothStep(9, 22, water));
      height = height + (6.9 + rough * 1.4 - height) * cliff;
    } else {
      const low = 0.35 + Math.max(0, water) * 0.16 + broad * 0.7 + rough * 0.8;
      height = height + (low - height) * (1 - smoothStep(5, 20, water)) * smoothStep(88, 95, pointZ);
    }
  }
  for (const path of [WEST_ROAD, BRIDGE_ROADS[0], BRIDGE_ROADS[1]]) {
    const road = widePath(path, pointX, pointZ);
    height = height + (road.value - 0.12 - height) * (1 - smoothStep(4, 8.5, road.away));
  }
  if (water < 9) {
    let bankWidth = 5.5;
    if (isLeftBank && pointZ > 95 && pointZ < 117) {
      bankWidth = 2.4;
    } else if (pointZ > 118) {
      bankWidth = 3;
    }
    const bed = STREAM_HEIGHT - 0.25 - Math.min(1.5, Math.max(0, -water) * 0.55);
    height = bed + (height - bed) * smoothStep(0, bankWidth, water);
  }
  // Hollowed out behind the round-arched door in the cliff, and before it.
  const cosine = Math.cos(STREAM_DOOR.turn);
  const sine = Math.sin(STREAM_DOOR.turn);
  const doorX = (pointX - STREAM_DOOR.x) * cosine - (pointZ - STREAM_DOOR.z) * sine;
  const doorZ = (pointX - STREAM_DOOR.x) * sine + (pointZ - STREAM_DOOR.z) * cosine;
  if (Math.abs(doorX) < 5 && doorZ > -4.6 && doorZ < 6) {
    height = Math.min(height, STREAM_HEIGHT - 1);
  }
  return older + (height - older) * whole;
}

// How far the coarser lands under the fine mesh are pressed down.
export function westSink(pointX, pointZ) {
  // They stay whole until the fine land has come up, or a ditch would run
  // along its border, right through the square.
  return 9 * smoothStep(2, 15, insideWest(pointX, pointZ));
}

// How the western land is tinted: [red, green, blue] shares of the ground's own
// picture. Dry grass, needles and bare orange earth by the water.
export function westTint(pointX, pointZ) {
  const drift = 0.8 + 0.42 * fractalNoise(pointX * 0.07 + 50, pointZ * 0.07 + 50, SEED + 217, 3);
  const patch = smoothStep(0.4, 0.62, fractalNoise(pointX * 0.05 + 3, pointZ * 0.05 + 77, SEED + 219, 3));
  const tint = [drift * (1.8 - 0.4 * patch), drift * (1.16 + 0.04 * patch), drift * (1.06 - 0.1 * patch)];
  const water = westWaterDistance(pointX, pointZ);
  const earth = (1 - smoothStep(1.5, 9, water)) * 0.85;
  let ruts = 0;
  for (let index = 0; index < CART_TRACK.length - 1; index += 1) {
    const away = widePath([[CART_TRACK[index][0], CART_TRACK[index][1], 0], [CART_TRACK[index + 1][0], CART_TRACK[index + 1][1], 0]], pointX, pointZ).away;
    ruts = Math.max(ruts, 1 - smoothStep(1.2, 2.6, away));
  }
  // The cliff of the left bank is brown stone under moss, not orange earth.
  const cliff = smoothStep(92, 96, pointZ) * (1 - smoothStep(116, 121, pointZ)) * (1 - smoothStep(4, 9, water)) * smoothStep(-120, -112, pointX + (pointZ - 105) * 0.5);
  const worn = Math.max(earth * (1 - cliff), ruts, (1 - smoothStep(3.6, 7, westRoadDistance(pointX, pointZ))) * 0.7);
  for (let index = 0; index < 3; index += 1) {
    tint[index] = tint[index] + ([1.86, 1.16, 0.92][index] * drift - tint[index]) * worn;
    tint[index] = tint[index] + ([1.02, 1.04, 0.72][index] * drift - tint[index]) * cliff;
  }
  return tint;
}

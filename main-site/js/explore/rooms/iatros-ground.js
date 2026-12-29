// Explore: where there is something to stand on in The Chambers besides the
// three islands of the game's own scene: the whole bridge, the dusty cave in
// the west, the moss and the terrace of the high island, the land with the
// standing stone, the terrace before the tunnel in the east, the
// ruins, and the white plaza on top of it all. Only sums, no 3D, so the
// tests can ask it too.
import { lumpsAt, noiseAt } from "../../play/iatros-scene-build.js";

// The bridge from the upper to the middle island: its ends and half its width.
export const BRIDGE = { from: [20, 7.05, 6], to: [14.6, 2.5, -23], half: 5.6 };

// The hole in the cave's roof is the pit in the middle of the plaza.
export const PIT = { x: 14, z: -50, radius: 13 };
// The white island round the cave: the corners of its rim as [angle, radius]
// round the pit. An angle of 0 looks south, where the road comes in.
export const RIM = [
  [-0.36, 196], [0.36, 196], [0.62, 204], [1.12, 196], [1.36, 203], [1.95, 188], [2.4, 196], [2.86, 190],
  [3.42, 190], [3.88, 196], [4.33, 188], [4.92, 203], [5.16, 196], [5.66, 204],
];
export const PLAZA_HEIGHT = 77;
// How much lower the island lies at its rim than in the middle.
const SLOPE = 27;
const FULL_TURN = Math.PI * 2;

// 0 below `low`, 1 above `high`, and soft between them.
export function ramp(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}

// What lies between two values, `share` of the way along.
export function mixed(from, to, share) {
  return from + (to - from) * share;
}

// How far the rim is from the pit in a direction: straight from corner to corner.
export function rimAt(angle) {
  const turned = ((angle + 0.36 + FULL_TURN * 2) % FULL_TURN) - 0.36;
  for (let index = 0; index < RIM.length; index += 1) {
    const [fromAngle, fromFar] = RIM[index];
    let [toAngle, toFar] = RIM[(index + 1) % RIM.length];
    if (index === RIM.length - 1) {
      toAngle += FULL_TURN;
    }
    if (turned >= fromAngle && turned <= toAngle) {
      // Where the ray from the middle meets the line between two corners.
      const wide = Math.sin(toAngle - fromAngle);
      return (fromFar * toFar * wide) / (fromFar * Math.sin(turned - fromAngle) + toFar * Math.sin(toAngle - turned));
    }
  }
  return RIM[0][1];
}

// The top of the white island: a flat ring round the pit, then white dunes
// that run down and outwards in long folds to the rim.
export function plazaHeightAt(x, z) {
  const awayX = x - PIT.x;
  const awayZ = z - PIT.z;
  const far = Math.hypot(awayX, awayZ);
  const angle = Math.atan2(awayX, awayZ);
  const rim = rimAt(angle);
  const bend = noiseAt(x / 34, 3, z / 34) * 1.9;
  const fold = 1 - Math.abs(Math.sin(angle * 5.5 + bend + far * 0.007));
  const share = Math.min(1, Math.max(0, (far - 50) / (rim - 50)));
  const dune = Math.sin(share * Math.PI) ** 0.8;
  const small = (noiseAt(x / 9, 7, z / 9) - 0.5) * 1.1 * ramp(20, 60, far) + (noiseAt(x / 2.4, 9, z / 2.4) - 0.5) * 0.16;
  return PLAZA_HEIGHT - share ** 1.2 * SLOPE + dune * fold ** 1.7 * 25 + small;
}

/* The lands. */

// The lands inside. `edgeAt(angle)` is how far one goes from its middle, and
// `heightAt(x, z)` how high it lies there.
function landOf(at, wide, deep, seed, heightAt, bite = null) {
  return {
    at,
    heightAt,
    edgeAt(angle) {
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      const oval = 1 / Math.hypot(cosine / wide, sine / deep);
      let far = oval * (0.9 + noiseAt(cosine * 1.8 + seed, 5, sine * 1.8) * 0.2);
      if (bite !== null) {
        far *= bite(angle);
      }
      return far;
    },
  };
}

// Soft heaps of drifted dust.
function driftAt(x, z, seed) {
  return (noiseAt(x / 6.5 + seed, 2, z / 5) - 0.42) * 1.7 + (noiseAt(x / 2.3, 6, z / 1.9 + seed) - 0.5) * 0.42;
}

/* The high island. */

// The way from the island's middle to the ledge behind the tower on the terrace, as an angle.
const TOWER_LEDGE = 1.16;
const HIGH_MIDDLE = [24, 18];
const HIGH_FLOOR = 7.05;
// The round plate, and how far the pale ring round it reaches.
export const DISC = { x: 28, z: 20, radius: 4.45, ring: 5.8 };
// The paved road from the bridge to the plate, and half its width.
export const ROAD = { line: [[20, 5.4], [21.6, 9.4], [24.4, 14.8]], half: 2.6 };
// The terrace behind the plate: the line its wall stands on, how much higher
// it lies, and the broad steps that lead up to it.
export const TERRACE = {
  wall: [[20.7, 24.5], [22.9, 26.1], [25.8, 27.5], [29, 27.9], [32, 27.1], [34.8, 25]],
  rise: 1.32,
  left: [11.4, 13.9],
  right: [38.4, 35],
};
export const STEPS = { left: 14.1, right: 20.6, front: 24.4, back: 27.5, count: 7 };

// How far a place is from a line through several points, flat on the ground.
function gapToPath(x, z, line) {
  let least = Infinity;
  for (let index = 1; index < line.length; index += 1) {
    const [fromX, fromZ] = line[index - 1];
    const wayX = line[index][0] - fromX;
    const wayZ = line[index][1] - fromZ;
    const share = Math.min(1, Math.max(0, ((x - fromX) * wayX + (z - fromZ) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    least = Math.min(least, Math.hypot(x - fromX - wayX * share, z - fromZ - wayZ * share));
  }
  return least;
}

// How high the moss lies at the foot of the terrace. It is flat where the
// plate and the road lie in it.
export function mossHeightAt(x, z) {
  const soft = HIGH_FLOOR + 0.1 + (noiseAt(x / 4.2, 1, z / 4.2) - 0.55) * 0.5 + (noiseAt(x / 1.3, 4, z / 1.3) - 0.5) * 0.14;
  const fromDisc = ramp(DISC.ring - 0.2, DISC.ring + 2.2, Math.hypot(x - DISC.x, z - DISC.z));
  const fromRoad = ramp(ROAD.half - 0.2, ROAD.half + 1.5, gapToPath(x, z, ROAD.line));
  return mixed(HIGH_FLOOR, soft, fromDisc * fromRoad);
}

// Where the terrace begins, from the north, at this far east.
export function terraceFrontAt(x) {
  const { wall } = TERRACE;
  if (x < STEPS.right) {
    return STEPS.back;
  }
  for (let index = 1; index < wall.length; index += 1) {
    if (x <= wall[index][0]) {
      const share = (x - wall[index - 1][0]) / (wall[index][0] - wall[index - 1][0]);
      return mixed(wall[index - 1][1], wall[index][1], Math.max(0, share));
    }
  }
  return wall[wall.length - 1][1];
}

// How much higher the terrace is than the moss before it: it runs out at both ends.
export function terraceRiseAt(x) {
  const { rise, left, right } = TERRACE;
  return rise * ramp(left[0], left[1], x) * (1 - ramp(right[1], right[0], x));
}

// How high one stands on the high island: on the moss, the steps or the terrace.
function highHeightAt(x, z) {
  const base = mossHeightAt(x, z);
  if (z > terraceFrontAt(x)) {
    return HIGH_FLOOR + 0.06 + terraceRiseAt(x) + (noiseAt(x / 2.6, 8, z / 2.6) - 0.5) * 0.3 * ramp(1.8, 4, z - terraceFrontAt(x));
  }
  if (x > STEPS.left && x < STEPS.right && z > STEPS.front) {
    const step = Math.floor(((z - STEPS.front) / (STEPS.back - STEPS.front)) * STEPS.count) + 1;
    return HIGH_FLOOR + 0.06 + (step / STEPS.count) * TERRACE.rise;
  }
  return base;
}

/* The land with the standing stone. */

// Its tip, the way it runs from there, how long it is, half its width, and how
// high the paved tongue and the moss behind the fine steps are.
export const CHEST = {
  tip: [-5, 18], way: [-0.4315, 0.9021], long: 27, half: 7.6, tipHalf: 4.4, tongue: 5.3, moss: 6.5,
  tongueEnd: 6.6, stepsEnd: 9.2, disc: { along: 21, radius: 3.35 },
};

// The place on this land that is `along` its axis from the tip, and `across` it: positive is
// left, seen from the ring.
export function placeOnChest(along, across) {
  const { tip, way } = CHEST;
  return [tip[0] + way[0] * along + way[1] * across, tip[1] + way[1] * along - way[0] * across];
}
// The other way round: how far along and across a place is.
function measureOnChest(x, z) {
  const { tip, way } = CHEST;
  const awayX = x - tip[0];
  const awayZ = z - tip[1];
  return [awayX * way[0] + awayZ * way[1], awayX * way[1] - awayZ * way[0]];
}

// How high one stands there.
function chestHeightAt(x, z) {
  const { tongue, moss, tongueEnd, stepsEnd, disc } = CHEST;
  const [along, across] = measureOnChest(x, z);
  if (along < tongueEnd) {
    return tongue;
  }
  if (along < stepsEnd) {
    return mixed(tongue, moss, (along - tongueEnd) / (stepsEnd - tongueEnd));
  }
  const fromDisc = Math.hypot(along - disc.along, across);
  if (fromDisc < disc.radius) {
    return moss + 0.14;
  }
  const soft = (noiseAt(x / 3.4, 1, z / 3.4) - 0.45) * 0.7 + (noiseAt(x / 1.2, 4, z / 1.2) - 0.5) * 0.14;
  return moss + soft * ramp(disc.radius, disc.radius + 2, fromDisc) * ramp(stepsEnd, stepsEnd + 1.6, along);
}

export const LANDS = {
  // The dusty floor of the open cave, joined to the left of the middle island.
  // It keeps clear of the tower of boxes, which hangs over the drop.
  west: landOf([-26, -57], 27, 21, 41, (x, z) => {
    return 2.35 + driftAt(x, z, 41) * ramp(-2, -12, x) + ramp(-62, -84, z) * 1.8;
  }, (angle) => {
    return 1 - 0.46 * Math.exp(-(((angle + 0.02) / 0.42) ** 2));
  }),
  // The high island's mossy floor, with the paved road and the round plate flush in it.
  high: {
    at: HIGH_MIDDLE,
    heightAt: highHeightAt,
    // The rim of the game's own island, so that its rock hangs right under it. Only behind the
    // tower on the terrace it goes further out, so that all of its foot stands on the moss.
    edgeAt(angle) {
      const ledge = 2.3 * Math.exp(-(((angle - TOWER_LEDGE) / 0.21) ** 2));
      return 15 * (0.86 + noiseAt(Math.cos(angle) * 1.7 + 3, 3, Math.sin(angle) * 1.7) * 0.34) + ledge;
    },
  },
  // The path that leads from the top of the steps to the land with the standing stone.
  path: landOf([6.4, 31.6], 11.4, 3.8, 57, (x, z) => {
    return mixed(6.7, 8.32, ramp(-3, 12.5, x)) + (noiseAt(x / 3, 1, z / 3) - 0.5) * 0.4;
  }),
  // The land with the standing stone, whose paved tip points at the ring.
  chest: {
    at: placeOnChest(CHEST.long / 2, 0),
    heightAt: chestHeightAt,
    edgeAt(angle) {
      const wayX = Math.cos(angle);
      const wayZ = Math.sin(angle);
      const along = Math.abs(wayX * CHEST.way[0] + wayZ * CHEST.way[1]);
      const across = Math.abs(wayZ * CHEST.way[0] - wayX * CHEST.way[1]);
      const isTowardsTip = wayX * CHEST.way[0] + wayZ * CHEST.way[1] < 0;
      let half = CHEST.half;
      if (isTowardsTip) {
        half = mixed(CHEST.half, CHEST.tipHalf, along);
      }
      const box = 1 / Math.max(0.0000001, ((along / (CHEST.long / 2 + 0.8)) ** 3.4 + (across / half) ** 3.4)) ** (1 / 3.4);
      return box * (0.95 + noiseAt(wayX * 3 + 9, 5, wayZ * 3) * 0.1);
    },
  },
  // The ground before the tunnel, and the garden of orange balls behind it.
  east: landOf([47, 1], 17, 18.5, 63, (x, z) => {
    return 7 + (noiseAt(x / 4, 1, z / 4) - 0.5) * 0.55 + ramp(52, 62, x) * 1.1;
  }),
  garden: landOf([68, -2], 21, 24, 71, (x, z) => {
    return 7.9 + (noiseAt(x / 4, 1, z / 4) - 0.5) * 1.1 + ramp(74, 88, x) * 3;
  }),
  // The grass between the middle island's plates and the ruins.
  bank: landOf([28.4, -46], 7.2, 5.6, 91, (x, z) => {
    return 2.35 + ramp(20, 33, x) * 1.5 + (noiseAt(x / 3, 1, z / 3) - 0.5) * 0.4;
  }),
  ruins: landOf([41, -33], 10.5, 11, 83, (x, z) => {
    return 2.6 + (noiseAt(x / 3, 1, z / 3) - 0.5) * 0.7;
  }),
};

// How high a land is at a place, or null beside it.
export function landHeightAt(land, x, z) {
  const awayX = x - land.at[0];
  const awayZ = z - land.at[1];
  if (Math.hypot(awayX, awayZ) > land.edgeAt(Math.atan2(awayZ, awayX))) {
    return null;
  }
  return land.heightAt(x, z);
}

// How high the bridge is at a place, or null beside it.
export function bridgeHeightAt(x, z) {
  const { from, to, half } = BRIDGE;
  const wayX = to[0] - from[0];
  const wayZ = to[2] - from[2];
  const long = Math.hypot(wayX, wayZ);
  const along = ((x - from[0]) * wayX + (z - from[2]) * wayZ) / long;
  const across = ((x - from[0]) * wayZ - (z - from[2]) * wayX) / long;
  if (along < 0 || along > long || Math.abs(across) > half) {
    return null;
  }
  return mixed(from[1], to[1], along / long) + 0.1;
}

// The highest ground at a place that isn't above `ceiling`, or null.
export function builtHeightAt(x, z, ceiling) {
  const found = [bridgeHeightAt(x, z)];
  for (const land of Object.values(LANDS)) {
    found.push(landHeightAt(land, x, z));
  }
  const far = Math.hypot(x - PIT.x, z - PIT.z);
  if (far > PIT.radius + 1.5 && far < rimAt(Math.atan2(x - PIT.x, z - PIT.z))) {
    found.push(plazaHeightAt(x, z));
  }
  let best = null;
  for (const height of found) {
    if (height !== null && height <= ceiling && (best === null || height > best)) {
      best = height;
    }
  }
  return best;
}

// How far the wall of one of the new halls stands from its middle in the
// direction `out`, as a share of the hall's half size: rock bulges in.
export function hallShare({ at, half }, out) {
  const place = [0, 1, 2].map((axis) => { return at[axis] + out[axis] * half[axis]; });
  return 1 - (lumpsAt(place, 9, 0.2) * 5 + lumpsAt(place, 3.4, 0.2) * 1.4) / 25;
}

// Whether a place lies inside such a hall.
export function isInHall(hall, x, y, z) {
  const way = [x, y, z].map((value, axis) => { return (value - hall.at[axis]) / hall.half[axis]; });
  const far = Math.hypot(...way);
  if (far < 0.1) {
    return true;
  }
  return far < hallShare(hall, way.map((value) => { return value / far; })) - 0.11;
}

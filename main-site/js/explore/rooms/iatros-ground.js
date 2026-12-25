// Explore: where there is something to stand on in The Chambers besides the
// three islands of the game's own scene: the whole bridge, the dusty cave in
// the west, the mossy spur, the terrace before the tunnel in the east, the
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

export const LANDS = {
  // The dusty floor of the open cave, joined to the left of the middle island.
  // It keeps clear of the tower of boxes, which hangs over the drop.
  west: landOf([-26, -57], 27, 21, 41, (x, z) => {
    return 2.35 + driftAt(x, z, 41) * ramp(-2, -12, x) + ramp(-62, -84, z) * 1.8;
  }, (angle) => {
    return 1 - 0.46 * Math.exp(-(((angle + 0.02) / 0.42) ** 2));
  }),
  // The mossy tongue from the upper island towards the lower one.
  spur: landOf([1, 26.2], 16.5, 8.6, 57, (x, z) => {
    // It falls away towards the low island, so that you look down on that.
    return mixed(3.1, 7, ramp(-16, 8, x + (z - 26) * 0.9)) + (noiseAt(x / 3, 1, z / 3) - 0.5) * 0.5;
  }),
  // The ground before the tunnel, and the garden of orange balls behind it.
  east: landOf([47, 1], 17, 18.5, 63, (x, z) => {
    return 7 + (noiseAt(x / 4, 1, z / 4) - 0.5) * 0.55 + ramp(52, 62, x) * 1.1;
  }),
  garden: landOf([68, -2], 21, 24, 71, (x, z) => {
    return 7.9 + (noiseAt(x / 4, 1, z / 4) - 0.5) * 1.1 + ramp(74, 88, x) * 3;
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

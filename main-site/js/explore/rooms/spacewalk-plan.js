// Explore: the measures of the Morning Star, the station over Europa: where the
// hull, the decks and the ring are, in metres. The way outside runs from the
// airlock (z = 44) along the left flank of the hull to the hangar (z = -128),
// always towards the great ring. x grows to the hull, y up.

// The outline of the hull across its length, [x, y], once round. Between two
// places it changes smoothly. First it hangs over the way like a roof, then it
// swells out beside it.
const ROOFED = [
  [20, -21], [6.6, -15], [6, -6], [6, 8.6], [-9.6, 9.4], [-11.2, 10.4], [-11, 12.6], [-4, 27], [6, 44], [14, 50], [40, 54], [80, 40], [84, 6], [70, -17],
];
const SWOLLEN = [
  [20, -23], [11, -16], [8.2, -7.5], [6.8, 1.4], [5.2, 6.8], [3.6, 11], [2.6, 16], [2.8, 27], [8, 44], [15, 50], [40, 54], [80, 40], [84, 6], [70, -17],
];
export const HULL_KEYS = [
  { z: 92, outline: ROOFED },
  { z: -33, outline: ROOFED },
  { z: -47, outline: SWOLLEN },
  { z: -121, outline: SWOLLEN },
];

export const AIRLOCK = { left: -3.6, right: 4.4, floor: -1.6, roof: 3.6, front: 44, back: 57 };
export const HANGAR = { left: -11, right: 11, floor: -3, roof: 5.4, front: -131, back: -183 };
export const GATE = { middle: [0, -0.2], radius: 3.1, front: -110, back: -131 };
export const HUB = { front: -196, back: -248, middle: [24, 38] };
export const RING = { middle: [24, 34, -262], inner: 188, outer: 230 };
export const KETCH = { at: [-196, 26, -196], length: 118 };
export const FAR_HULL = { right: 46, left: -118, front: 100, back: 142 };

// Flat floors one can land on: [left, right, front, back, height]. front is the
// bigger z. `look` is how it is floored: "slots", "mesh", "tiles" or "vents".
export const DECKS = [
  { box: [-3.4, 4.6, 44, 33, -1.8], look: "slots" },
  { box: [-2.6, 4.8, 28.5, 20, -1], look: "slots" },
  { box: [-3.6, 3.4, 15.5, 6.5, -2.2], look: "slots" },
  { box: [-15, 7, 2, -34, -3], look: "mesh" },
  { box: [-6.2, -3.4, -34, -63, -3.6], look: "slots" },
  { box: [-9.5, 4, -63, -70, -4], look: "mesh" },
  { box: [-8, 5, -101, -111, -2.9], look: "vents" },
  { box: [-17.5, -10.5, -96, -108, -6.4], look: "tiles" },
];

// The rusty girders that stick out of the swollen hull, to be jumped from one to
// the next: where they leave it, how far they reach and how high they are.
export const GIRDERS = [
  { z: -75, reach: 19, height: -3.6, isDark: false },
  { z: -81.5, reach: 24, height: -1.4, isDark: true },
  { z: -88, reach: 20, height: -3, isDark: false },
  { z: -94.5, reach: 23, height: -0.6, isDark: true },
];
export const GIRDER_ROOT = 7.5;
export const GIRDER_WIDE = 1.7;

// The arms that carry the combs of sun panels: foot, way out, and which way the
// panels lie.
export const BOOMS = [
  { foot: [-9, 11, 24], way: [-0.8, -0.46, -0.38], flat: [0.2, 0.3, -1], size: 1 },
  { foot: [-8.5, 11, -27], way: [-0.34, -0.9, -0.24], flat: [-1, 0.3, 0.3], size: 1 },
  { foot: [20, -20, -58], way: [0.04, -0.98, -0.16], flat: [1, 0, 0.1], size: 1 },
  { foot: [30, -18, -14], way: [0.6, -0.78, -0.12], flat: [0.3, 0.2, -1], size: 1 },
  { foot: [5, 42, -66], way: [-0.78, 0.6, -0.12], flat: [0.2, 0.2, -1], size: 1 },
  { foot: [-2, 30, 62], way: [-0.96, 0.2, 0.05], flat: [0.05, 0.2, -1], size: 1 },
  { foot: [2, -13, 76], way: [-0.8, -0.58, 0.05], flat: [0.1, 0.4, -1], size: 1 },
  { foot: [60, 47, -30], way: [0.5, 0.84, -0.1], flat: [0.1, 0.1, -1], size: 1 },
  { foot: [-60, 31, 118], way: [-0.35, 0.93, 0.06], flat: [1, 0.3, 0.1], size: 1 },
];

// The lamps that light what is round them: [x, y, z], how far, colour, strength.
const TEAL = [0.34, 1, 0.84];
const RED = [1, 0.13, 0.08];
const COLD = [0.42, 0.62, 1];
export const LAMPS = [
  { at: [0.4, 2.7, 50], reach: 15, colour: [1, 0.8, 0.74], strength: 1.5 },
  { at: [2.2, 5.6, 35], reach: 20, colour: TEAL, strength: 2.6 },
  { at: [2.4, 5.6, 12], reach: 24, colour: TEAL, strength: 3.8 },
  { at: [-9.5, 5.4, -4], reach: 22, colour: TEAL, strength: 5 },
  { at: [-1, 5.2, -15], reach: 25, colour: TEAL, strength: 5.6 },
  { at: [-9.5, 5.4, -28], reach: 22, colour: TEAL, strength: 5 },
  { at: [1.4, 1.5, -60], reach: 17, colour: TEAL, strength: 4 },
  { at: [0.6, 3.4, -78], reach: 21, colour: [1, 0.72, 0.66], strength: 4.5 },
  { at: [-2, 4.6, -92], reach: 17, colour: [1, 0.66, 0.6], strength: 4 },
  { at: [0, 1.4, -103.4], reach: 7, colour: [1, 0.6, 0.6], strength: 3 },
  { at: [0, 2.2, -116], reach: 13, colour: COLD, strength: 2.3 },
  { at: [0, 2.2, -126], reach: 12, colour: COLD, strength: 2 },
  { at: [0, 4.2, -140], reach: 21, colour: [0.5, 0.95, 0.86], strength: 4 },
  { at: [4, 4.2, -155], reach: 22, colour: [0.66, 0.98, 0.95], strength: 5 },
  { at: [0, 4.2, -171], reach: 23, colour: [0.86, 0.92, 1], strength: 8 },
  { at: [-26, 3.4, 105], reach: 26, colour: [1, 0.72, 0.4], strength: 6 },
  { at: [-67, 0.6, 105], reach: 20, colour: [1, 0.42, 0.34], strength: 6 },
  { at: [-24, -7, -60], reach: 12, colour: RED, strength: 1 },
];

// The way to the light that paints the hull (it comes from beside Europa) and to
// the sun itself, which stands behind Jupiter's right shoulder.
export const KEY_WAY = [-0.7, 0.22, -0.62];
export const SUN_WAY = [0.68, 0.47, -0.56];
// Where the two worlds stand in the sky: the way to the middle, and the half of
// the angle they fill, in radians.
export const EUROPA = { way: [-0.665, -0.24, -0.707], angle: 0.79 };
export const JUPITER = { way: [0.33, 0.31, -0.89], angle: 0.235 };

// A way of length 1.
export function unit(way) {
  const size = Math.hypot(way[0], way[1], way[2]);
  return [way[0] / size, way[1] / size, way[2] / size];
}

// The outline of the hull at a place along it.
export function hullOutlineAt(z) {
  let before = HULL_KEYS[0];
  for (const key of HULL_KEYS) {
    if (key.z <= z) {
      if (key === before) {
        return key.outline;
      }
      const share = (before.z - z) / (before.z - key.z);
      const soft = share * share * (3 - 2 * share);
      return before.outline.map(([x, y], index) => {
        return [x + (key.outline[index][0] - x) * soft, y + (key.outline[index][1] - y) * soft];
      });
    }
    before = key;
  }
  return before.outline;
}

// The floor under a place, or null. `nearY` is how high one is; without it the
// highest counts.
export function floorAt(x, z, nearY = 1000) {
  let best = null;
  function offer(height) {
    if (height <= nearY + 0.6 && (best === null || height > best)) {
      best = height;
    }
  }
  for (const { box } of DECKS) {
    if (x > box[0] && x < box[1] && z < box[2] && z > box[3]) {
      offer(box[4]);
    }
  }
  for (const girder of GIRDERS) {
    if (Math.abs(z - girder.z) < GIRDER_WIDE / 2 && x < GIRDER_ROOT && x > GIRDER_ROOT - girder.reach) {
      offer(girder.height);
    }
  }
  if (x > AIRLOCK.left && x < AIRLOCK.right && z >= AIRLOCK.front && z < AIRLOCK.back) {
    offer(AIRLOCK.floor);
  }
  if (Math.abs(x) < 1.7 && z <= GATE.front && z > GATE.back) {
    offer(-2.7);
  }
  if (x > HANGAR.left && x < HANGAR.right && z <= HANGAR.front && z > HANGAR.back) {
    offer(HANGAR.floor);
  }
  return best;
}

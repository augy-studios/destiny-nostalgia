// Explore: the measures of the Morning Star, the station over Europa: where the
// hull, the rooms, the decks and the ring are, in metres. The way through it runs
// towards -z, always to the great ring: from the wing with the arena (z = 290)
// through the corridors and the airlock (z = 226), over the deck with the dome, along
// the gallery of pipes (z = 126 to 70), past the hanging drums and the platforms on
// their posts, over the two broad decks (z = -52 to -172), round the corner to the
// white flank, and in by the wide mouth (z = -285). x grows to the right, y up.

// The outline of the hull across its length, [x, y], once round. Between two
// places it changes smoothly. ROOFED stands on the right and hangs over the way,
// OVER is only a roof that rises to the right, FLANK is a white wall on the right.
const ROOFED = [
  [20, -21], [6.6, -15], [6, -6], [6, 8.6], [-9.6, 9.4], [-11.2, 10.4], [-11, 12.6], [-4, 27], [6, 44], [14, 50], [40, 54], [80, 40], [84, 6], [70, -17],
];
const OVER = [
  [60, 24], [45, 21], [30, 17.6], [14, 14], [-12, 9.4], [-13.4, 10.4], [-13, 12.6], [-5, 27], [6, 44], [14, 50], [40, 54], [80, 43], [86, 33], [74, 27],
];
const FLANK = [
  [20, -23], [11, -16], [7, -9], [4.4, -2], [3.4, 7.4], [2.8, 14.4], [2.6, 17], [2.8, 27], [6.4, 50], [16, 60], [42, 64], [84, 27], [84, 1], [72, -20],
];
export const HULL_KEYS = [
  { z: 300, outline: ROOFED },
  { z: 132, outline: ROOFED },
  { z: 120, outline: OVER },
  { z: -32, outline: OVER },
  { z: -42, outline: ROOFED },
  { z: -92, outline: ROOFED },
  { z: -104, outline: OVER },
  { z: -122, outline: OVER },
  { z: -132, outline: ROOFED },
  { z: -172, outline: ROOFED },
  { z: -188, outline: FLANK },
  { z: -372, outline: FLANK },
];
// Where the hull has a hole: [from z, to z, first and last side of its outline].
export const HULL_HOLES = [
  { from: 259.4, to: 246.5, first: 2, last: 2 },
  { from: -279, to: -291, first: 4, last: 4 },
  { from: -318, to: -354, first: 11, last: 11 },
];

// Whether the hull hangs over the way like a roof, with a wall on the right.
export function isRoofed(z) {
  return z > 124 || (z < -36 && z > -98) || (z < -126 && z > -174);
}

// The arena's wing and the corridors that lead out of it.
export const FAR_HULL = { right: 46, left: -118, front: 290, back: 332 };
// [left, right, front, back, floor, roof]
export const ROOMS = {
  first: [-3, 27, 303.4, 297.6, -1.6, 2.7],
  orange: [27, 45, 304, 258.4, -1.6, 4.4],
  third: [6, 45.4, 256.4, 249.6, -1.6, 2.9],
  cream: [-5.4, 6, 259.4, 246.6, -1.6, 3.4],
};
export const AIRLOCK = { left: -3.6, right: 4.4, floor: -1.6, roof: 3.6, front: 226, back: 246.6 };
// The dark hall with the orange cylinder is measured by itself; `shift` is where it
// lies in the station. Its left wall has two doors, at these z of its own.
export const CYLINDER = { left: 38, right: 72, front: -250, back: -304, floor: 24, roof: 35, shift: [7.4, -25.6, 550], doors: [-280, -297] };

// The wide mouth in the white flank, and the white hall behind it. The hall is
// measured by itself, along its own -z: `at` is where its middle lies in the
// station, and its -z points to +x.
export const MOUTH = { half: 5.2, high: 4.3, x: 2.9 };
export const HALL = { at: [-127.4, 11, -285], left: -11, right: 11, floor: -3, roof: 5.4, front: -131, back: -183 };
// The round white room behind it, and the last hall with its landing.
export const ROUND = { middle: [68, -285], radius: 6.6, floor: 8.8, roof: 14.4 };
export const REACTOR = { left: 14, right: 80, front: -309, back: -363, floor: 2, roof: 24, landing: 8.8, door: 68 };

export const HUB = { front: -374, back: -440, middle: [24, 38] };
export const RING = { middle: [24, 34, -418], inner: 188, outer: 230, size: 1.6 };
export const KETCH = { at: [-112, 14, -168], length: 118 };

// Flat floors one can land on: [left, right, front, back, height]. front is the
// bigger z. `look` is how it is floored: "slots", "mesh", "tiles", "vents" or "plates".
export const DECKS = {
  // Out of the airlock, down to the deck with the dome, and along the bright catwalk.
  porch: { box: [-5, 5.4, 226, 211.6, -1.8], look: "slots" },
  dome: { box: [-15, 5.4, 205, 169, -7], look: "plates" },
  table: { box: [-10, 2, 190, 178, -2.6], look: "plates" },
  step: { box: [-6.6, 0.6, 168.6, 163.4, -6.4], look: "slots" },
  catwalk: { box: [-3.3, -0.7, 163.4, 137, -5.6], look: "slots" },
  // The gallery of pipes, and the bridge behind it.
  gallery: { box: [-6.6, 0, 126, 70, -4.6], look: "slots" },
  bridge: { box: [-2.4, 0.8, 66, 53, -5.2], look: "slots" },
  // Round the drums: the dark walkway on the left, the cage on the right.
  drumWalk: { box: [-13, -9.4, 45, 8, -7.4], look: "mesh" },
  cage: { box: [11.4, 16.6, 11, 5.8, -9], look: "mesh" },
  // Platforms on posts. The last one has the chest.
  postOne: { box: [-7, -0.4, -3, -10, -9.6], look: "tiles" },
  postTwo: { box: [-9, -2.4, -16.4, -23.4, -11], look: "tiles" },
  postThree: { box: [-7, -0.2, -30, -37.2, -12.4], look: "tiles" },
  // The broad deck with the wall marked 68.
  broad: { box: [-15, 6, -51, -87, -3], look: "plates" },
  // Over the wide gap, from the towers with their dishes to the second broad deck.
  dishes: { box: [-13, 3, -95.4, -98.2, -4.2], look: "mesh" },
  black: { box: [-6, 5, -104.6, -108.8, -4.6], look: "mesh" },
  low: { box: [-4.6, -2.8, -112.6, -130, -10], look: "slots" },
  second: { box: [-17, 6, -136, -172, -3.6], look: "plates" },
  // Round the corner and along the white flank.
  ledgeOne: { box: [-21, -6, -177.6, -180.4, -2.8], look: "slots" },
  ledgeTwo: { box: [-19, -4, -186.4, -189.2, -1], look: "slots" },
  flankOne: { box: [-3.6, 3, -194, -207, 0.4], look: "mesh" },
  flankTwo: { box: [-3.2, 3, -212, -222, 1.6], look: "mesh" },
  beamOne: { box: [-12.4, 3, -238.6, -240.4, 3.6], look: "slots" },
  beamTwo: { box: [-14.4, 3, -245.6, -247.4, 4.4], look: "slots" },
  beamThree: { box: [-11, 3, -252.6, -254.4, 5.2], look: "slots" },
  gate: { box: [-9, 3, -259.6, -264, 5.4], look: "mesh" },
  pink: { box: [-6.4, 3, -264.4, -276.4, 6], look: "vents" },
  last: { box: [-6.6, 2.8, -278.6, -291.4, 7.4], look: "vents" },
};
// Round floors: middle, radius and height.
export const DISCS = [
  { at: [5, 121], radius: 4.2, height: -6.6 },
  { at: [-2, 38], radius: 6.8, height: -7.4 },
  { at: [10.4, 31], radius: 6.4, height: -6.2 },
  { at: [21, 23], radius: 6.4, height: -5 },
  { at: [-12, -230.4], radius: 5.6, height: 2.8 },
];
// The white drums that hang from the hull: middle, radius, top and bottom.
export const DRUMS = [
  { at: [-2, 38], radius: 4.4, top: -1.6, bottom: -15 },
  { at: [10.4, 31], radius: 4.4, top: -0.6, bottom: -9 },
  { at: [21, 23], radius: 4.4, top: 0.4, bottom: -8 },
];

// The arms that carry the combs of sun panels: foot, way out, and which way the
// panels lie.
export const BOOMS = [
  { foot: [-9, 11, 152], way: [-0.8, -0.46, -0.38], flat: [0.2, 0.3, -1] },
  { foot: [22, 15, 62], way: [0.1, -0.94, -0.34], flat: [1, 0, 0.1] },
  { foot: [36, 18, 104], way: [0.72, -0.62, -0.32], flat: [0.3, 0.2, -1] },
  { foot: [28, 17, 84], way: [0.5, -0.8, -0.34], flat: [0.6, 0.2, -1] },
  { foot: [30, -20, -64], way: [0.42, -0.86, -0.3], flat: [1, 0, 0.1] },
  { foot: [-11, 11, -60], way: [-0.84, -0.4, -0.36], flat: [0.1, 0.4, -1] },
  { foot: [16, -19, -150], way: [-0.5, -0.82, -0.26], flat: [1, 0, 0.1] },
  { foot: [-10, 12, -166], way: [-0.9, 0.1, -0.42], flat: [0.1, 0.4, -1] },
  { foot: [62, 48, 98], way: [0.5, 0.84, -0.1], flat: [0.1, 0.1, -1] },
  { foot: [7, 48, -196], way: [-0.6, 0.78, -0.1], flat: [0.2, 0.2, -1] },
];

// The lamps that light what is round them: [x, y, z], how far, colour, strength.
const TEAL = [0.46, 1, 0.87];
const RED = [1, 0.13, 0.08];
const COLD = [0.42, 0.62, 1];
const ROSE = [1, 0.66, 0.6];
const WHITE = [0.84, 0.94, 1];
const PALE = [0.7, 0.97, 0.94];
const MILK = [0.95, 0.88, 1];
const BLUSH = [1, 0.62, 0.66];
const CREAM = [1, 0.8, 0.68];
export const LAMPS = [
  // Out of the airlock and over the deck with the dome.
  { at: [0.4, 2.8, 222], reach: 13, colour: ROSE, strength: 2.34 },
  { at: [-1, 6, 206], reach: 24, colour: TEAL, strength: 3.9 },
  { at: [2.6, 0.4, 201], reach: 11, colour: RED, strength: 1.25 },
  { at: [-2, 6.4, 190], reach: 26, colour: TEAL, strength: 5.46 },
  { at: [-9, 4, 174], reach: 22, colour: TEAL, strength: 3.9 },
  { at: [-1.6, 2, 157], reach: 22, colour: PALE, strength: 6.24 },
  { at: [0, 4, 139], reach: 23, colour: TEAL, strength: 5.15 },
  // The gallery: teal at its start, nearly dark further on.
  { at: [-2, 5, 124], reach: 19, colour: TEAL, strength: 4.68 },
  { at: [-3, 3, 108], reach: 14, colour: COLD, strength: 1.25 },
  { at: [-3.4, 1.4, 96], reach: 12, colour: WHITE, strength: 2.34 },
  { at: [2, 3, 78], reach: 22, colour: PALE, strength: 3.59 },
  { at: [3, 1, 60], reach: 18, colour: PALE, strength: 3.12 },
  // The drums and the cage.
  { at: [-7.6, 5.4, 44], reach: 22, colour: ROSE, strength: 3.9 },
  { at: [4, 6.4, 27], reach: 24, colour: PALE, strength: 3.9 },
  { at: [17, 7, 30], reach: 22, colour: WHITE, strength: 3.9 },
  { at: [-10, -2, 15], reach: 17, colour: ROSE, strength: 2.34 },
  { at: [14, -5, 8.4], reach: 12, colour: RED, strength: 5.46 },
  { at: [19, -1, 14], reach: 17, colour: PALE, strength: 3.12 },
  // The platforms on their posts, before the white block.
  { at: [-6, -4, -4], reach: 18, colour: ROSE, strength: 3.12 },
  { at: [-8, -5, -20], reach: 18, colour: COLD, strength: 3.59 },
  { at: [-6, -7, -34], reach: 17, colour: WHITE, strength: 3.59 },
  // The broad deck.
  { at: [-9.5, 5.4, -57], reach: 23, colour: TEAL, strength: 5.15 },
  { at: [-1, 5.2, -67], reach: 26, colour: TEAL, strength: 5.77 },
  { at: [-9.5, 5.4, -80], reach: 23, colour: TEAL, strength: 5.15 },
  { at: [-9, 3, -94], reach: 20, colour: TEAL, strength: 3.9 },
  { at: [0, 1, -106], reach: 14, colour: COLD, strength: 1.56 },
  // The second one.
  { at: [-10, 5, -139], reach: 24, colour: TEAL, strength: 4.68 },
  { at: [1.6, 5.4, -143], reach: 22, colour: TEAL, strength: 4.99 },
  { at: [-10, 5, -158], reach: 24, colour: TEAL, strength: 5.15 },
  { at: [-8, 4, -174], reach: 23, colour: TEAL, strength: 4.68 },
  { at: [-6, 6, -186], reach: 20, colour: PALE, strength: 2.81 },
  // The white flank: cold white first, then red.
  { at: [-0.6, 7, -199], reach: 21, colour: MILK, strength: 4.5 },
  { at: [-0.6, 8, -216], reach: 20, colour: MILK, strength: 3.89 },
  { at: [-10, 8.4, -226], reach: 17, colour: MILK, strength: 1.58 },
  { at: [-2, 9, -241], reach: 19, colour: COLD, strength: 1.87 },
  { at: [-4, 9, -256], reach: 17, colour: [1, 0.4, 0.38], strength: 2.4 },
  { at: [-1.2, 11.4, -269], reach: 20, colour: BLUSH, strength: 6.24 },
  { at: [-3, 11.6, -285], reach: 18, colour: PALE, strength: 4.68 },
  // The arena's wing.
  { at: [-26, 3.4, 295], reach: 26, colour: [1, 0.72, 0.4], strength: 6 },
  { at: [-67, 0.6, 295], reach: 20, colour: [1, 0.42, 0.34], strength: 6 },
];

// The lamps that only light one thing: a room, or the Ketch.
export const ROOM_LAMPS = {
  // What makes the Ketch stand out from the night.
  ketch: [{ at: [-70, 40, -130], reach: 130, colour: [0.6, 0.72, 1], strength: 120 }],
  corridors: [
    { at: [4, 1.9, 300.5], reach: 14, colour: WHITE, strength: 2.6 },
    { at: [19, 1.9, 300.5], reach: 14, colour: WHITE, strength: 2.6 },
    { at: [33, 3.4, 296], reach: 17, colour: [1, 0.8, 0.6], strength: 4.2 },
    { at: [40, 3.4, 282], reach: 18, colour: [1, 0.72, 0.52], strength: 4.4 },
    { at: [33, 3.4, 268], reach: 17, colour: [1, 0.8, 0.6], strength: 4.2 },
  ],
  cream: [
    { at: [42, 2, 253], reach: 13, colour: CREAM, strength: 2.8 },
    { at: [33, 2, 253], reach: 13, colour: CREAM, strength: 2.8 },
    { at: [24, 2, 253], reach: 13, colour: CREAM, strength: 2.8 },
    { at: [15, 2, 253], reach: 13, colour: CREAM, strength: 2.8 },
    { at: [6, 2, 253], reach: 12, colour: CREAM, strength: 2.8 },
    { at: [-1, 2.4, 253], reach: 13, colour: CREAM, strength: 3.4 },
  ],
  airlock: [
    { at: [-1.6, 2.4, 254], reach: 13, colour: CREAM, strength: 4.4 },
    { at: [0.4, 2.8, 243], reach: 11, colour: CREAM, strength: 3.8 },
    { at: [0.4, 2.7, 231], reach: 13, colour: [1, 0.66, 0.6], strength: 2.4 },
  ],
  cylinder: [
    { at: [51, 5, 296], reach: 18, colour: TEAL, strength: 3.4 },
    { at: [66, 7.6, 290], reach: 24, colour: [1, 0.86, 0.66], strength: 6 },
    { at: [54, 2.4, 278], reach: 18, colour: [0.5, 0.95, 0.88], strength: 5 },
    { at: [66, 7.6, 264], reach: 24, colour: [1, 0.86, 0.66], strength: 5.4 },
    { at: [51, 4, 254], reach: 15, colour: CREAM, strength: 4 },
  ],
  hall: [
    { at: [9, 14.6, -285], reach: 17, colour: PALE, strength: 4.6 },
    { at: [23, 15.2, -285], reach: 20, colour: PALE, strength: 5.6 },
    { at: [36, 15, -285], reach: 20, colour: [0.8, 0.9, 1], strength: 7 },
    { at: [50, 13, -285], reach: 14, colour: BLUSH, strength: 5 },
  ],
  round: [
    { at: [58.6, 11.6, -285], reach: 9, colour: [0.86, 0.8, 0.9], strength: 2.6 },
    { at: [68, 13, -285], reach: 14, colour: [1, 0.94, 0.94], strength: 7 },
    { at: [68, 11.4, -300], reach: 11, colour: [0.6, 0.36, 1], strength: 3.4 },
  ],
  reactor: [
    { at: [47, 18, -318], reach: 34, colour: [0.66, 0.56, 1], strength: 8 },
    { at: [70, 11, -336], reach: 26, colour: [0.62, 0.6, 1], strength: 6 },
    { at: [47, 7, -354], reach: 20, colour: [1, 0.7, 0.3], strength: 7 },
    { at: [24, 11, -336], reach: 26, colour: [0.72, 0.5, 1], strength: 6 },
    { at: [47, 16, -342], reach: 30, colour: [0.8, 0.74, 1], strength: 6 },
    { at: [47, 6, -312], reach: 14, colour: WHITE, strength: 3 },
    { at: [66, 15, -317], reach: 22, colour: [0.86, 0.78, 1], strength: 6 },
  ],
};

// The way to the light that paints the hull (it comes from beside Europa) and to
// the sun itself, which stands behind Jupiter's right shoulder.
export const KEY_WAY = [-0.7, 0.22, -0.62];
export const SUN_WAY = [0.68, 0.47, -0.56];
// Where the haze over Europa is brightest.
export const HAZE_WAY = [0.8, -0.16, -0.58];
// Where the two worlds stand in the sky: the way to the middle, and the half of
// the angle they fill, in radians.
export const EUROPA = { way: [-0.665, -0.24, -0.707], angle: 0.79 };
export const JUPITER = { way: [0.33, 0.31, -0.89], angle: 0.235 };

// What the two pictures of the shadows hold, the front and the back of the
// station: the middle, and half the width, height and depth in metres, seen from
// the light. `border` is the z where one takes over from the other.
export const SHADOW_BOXES = {
  border: 0,
  front: { middle: [2, 8, 150], wide: 196, high: 82, deep: 250 },
  back: { middle: [2, 14, -150], wide: 196, high: 82, deep: 250 },
};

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

// How high the underside of the hull is over a place on the way.
export function underAt(z, x) {
  const outline = hullOutlineAt(z);
  for (let index = 0; index < 4; index += 1) {
    const [right, rightY] = outline[index];
    const [left, leftY] = outline[index + 1];
    if (x <= right && x >= left && right - left > 2) {
      return rightY + ((leftY - rightY) * (right - x)) / (right - left);
    }
  }
  return outline[4][1];
}

// A box of the cylinder's hall, [left, right, front, back], in the station.
function movedBox([left, right, front, back]) {
  const [x, y, z] = CYLINDER.shift;
  return [left + x, right + x, front + z, back + z, CYLINDER.floor + y];
}

// The floors in the rooms, in the same way as those outside.
const ROOM_FLOORS = [
  ...Object.values(ROOMS).map(([left, right, front, back, floor]) => {
    return [left, right, front, back, floor];
  }),
  [AIRLOCK.left, AIRLOCK.right, AIRLOCK.back, AIRLOCK.front, AIRLOCK.floor],
  movedBox([CYLINDER.left, CYLINDER.right, CYLINDER.front, CYLINDER.back]),
  [MOUTH.x, HALL.at[0] - HALL.back, HALL.at[2] + HALL.right, HALL.at[2] + HALL.left, HALL.at[1] + HALL.floor],
  [55, ROUND.middle[0] + ROUND.radius, -278, REACTOR.front, ROUND.floor],
  [40, 73, REACTOR.front, REACTOR.front - 9, REACTOR.landing],
  [REACTOR.left, REACTOR.right, REACTOR.front, REACTOR.back, REACTOR.floor],
];

// The floor under a place, or null. `nearY` is how high one is; without it the
// highest counts.
export function floorAt(x, z, nearY = 1000) {
  let best = null;
  function offer(height) {
    if (height <= nearY + 0.6 && (best === null || height > best)) {
      best = height;
    }
  }
  function offerBox([left, right, front, back, height]) {
    if (x > left && x < right && z < front && z > back) {
      offer(height);
    }
  }
  for (const { box } of Object.values(DECKS)) {
    offerBox(box);
  }
  for (const box of ROOM_FLOORS) {
    offerBox(box);
  }
  for (const { at, radius, height } of DISCS) {
    if (Math.hypot(x - at[0], z - at[1]) < radius) {
      offer(height);
    }
  }
  return best;
}

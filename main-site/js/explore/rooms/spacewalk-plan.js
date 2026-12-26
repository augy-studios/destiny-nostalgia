// Explore: the measures of the Morning Star, the station over Europa: where the
// hull, the rooms, the decks and the ring are, in metres. The way through it runs
// towards -z, always to the great ring: from the wing with the arena (z = 290)
// through the corridors and the airlock (z = 226), over the deck with the dome, along
// the gallery of pipes (z = 126 to 70), past the hanging drums and the platforms on
// their posts, over the two broad decks (z = -52 to -172), round the corner to the
// white flank, and in by the wide mouth (z = -285). x grows to the right, y up.

// The outline of the hull across its length, [x, y], once round. Between two
// places it changes smoothly. ROOFED stands on the right and hangs over the way,
// OVER is only a roof that rises to the right, SLANT a low belly that slants up to the
// right, LID a flat one. FLANK is a white wall on the right, over which the hull leans
// out; NOTCH is the same where the way still runs lower.
const ROOFED = [
  [20, -21], [6.6, -15], [6, -6], [6, 8.6], [-9.6, 9.4], [-11.2, 10.4], [-11, 12.6], [-4, 27], [6, 44], [14, 50], [40, 54], [80, 40], [84, 6], [70, -17],
];
const OVER = [
  [60, 24], [45, 21], [30, 17.6], [14, 14], [-12, 9.4], [-13.4, 10.4], [-13, 12.6], [-5, 27], [6, 44], [14, 50], [40, 54], [80, 43], [86, 33], [74, 27],
];
const SLANT = [
  [60, 27], [46, 22], [30, 14], [13, 6.8], [-13, 0], [-14.8, 1.6], [-14, 5], [-5, 27], [6, 44], [14, 50], [40, 54], [80, 43], [86, 35], [74, 30],
];
const LID = [
  [60, 21], [46, 13], [32, 7], [15, 4.4], [-12, 2.8], [-13.6, 4], [-13, 8], [-5, 27], [6, 44], [14, 50], [40, 54], [80, 43], [86, 31], [74, 25],
];
const NOTCH = [
  [20, -23], [11, -16], [7, -9], [4.4, -3], [3.3, 4], [2.9, 9.2], [-6.4, 13.2], [-5, 24], [5, 50], [16, 60], [42, 64], [84, 27], [84, 1], [72, -20],
];
// ROOFED once more, with its corners counted as those of NOTCH are: from z = BEND_FROM
// on the wall and the roof change into the flank without crossing each other.
const BEND = [
  [20, -21], [6.6, -15], [6.3, -10.5], [6, -6], [6, 2], [6, 8.6], [-9.6, 9.4], [-11, 12.6], [6, 44], [14, 50], [40, 54], [80, 40], [84, 6], [70, -17],
];
export const BEND_FROM = -172;
const FLANK = [
  [20, -23], [11, -16], [7, -9], [4.4, -2], [3.4, 7.4], [2.8, 14.8], [-5.6, 18.6], [-3, 28], [6.4, 50], [16, 60], [42, 64], [84, 27], [84, 1], [72, -20],
];
export const HULL_KEYS = [
  { z: 300, outline: ROOFED },
  { z: 178, outline: ROOFED },
  { z: 165, outline: SLANT },
  { z: 76, outline: SLANT },
  { z: 62, outline: LID },
  { z: -16, outline: LID },
  { z: -42, outline: ROOFED },
  { z: -92, outline: ROOFED },
  { z: -104, outline: OVER },
  { z: -122, outline: OVER },
  { z: -132, outline: ROOFED },
  { z: BEND_FROM, outline: ROOFED },
  { z: BEND_FROM, outline: BEND },
  { z: -188, outline: NOTCH },
  { z: -230, outline: NOTCH },
  { z: -258, outline: FLANK },
  { z: -447, outline: FLANK },
];
// Where the hull has a hole: [from z, to z, first and last side of its outline].
export const HULL_HOLES = [
  { from: 259.4, to: 246.5, first: 2, last: 2 },
  { from: -279, to: -291, first: 4, last: 4 },
  { from: -394, to: -430, first: 11, last: 11 },
];

// Whether the hull hangs over the way like a roof, with a wall on the right.
export function isRoofed(z) {
  return z > 172 || (z < -36 && z > -98) || (z < -126 && z > BEND_FROM);
}

// The arena's wing and the corridors that lead out of it.
export const FAR_HULL = { right: 46, left: -118, front: 290, back: 332 };
// [left, right, front, back, floor, roof]
export const ROOMS = {
  first: [-3, 27, 304, 297, -1.6, 2.6],
  orange: [27, 45, 304, 258.4, -1.6, 2.2],
  third: [6, 45.4, 256.4, 249.6, -1.6, 2.9],
  cream: [-5.4, 6, 259.4, 246.6, -1.6, 3.4],
};
export const AIRLOCK = { left: -3.3, right: 4.1, floor: -1.6, roof: 2.1, front: 226, inner: 235.2, back: 246.6 };
// The tunnel into the dark hall comes in over the corner of two rooms. `at` is a place
// on its middle, `yaw` the way it leads. Worked out here: `wall`, how far the wall at
// its end goes to each side; `bend`, the line that runs into the corner; `wallAt` and
// `frontAt`, where that wall meets the left and the front one.
function tunnelOver({ left, front }, { at, yaw, long, half }) {
  const [aheadX, aheadZ] = [-Math.sin(yaw), -Math.cos(yaw)];
  const [acrossX, acrossZ] = [Math.cos(yaw), -Math.sin(yaw)];
  const end = [at[0] + aheadX * long, at[1] + aheadZ * long];
  const wall = [(left - end[0]) / acrossX, (front - end[1]) / acrossZ];
  return {
    at, yaw, long, half, wall,
    bend: (left - at[0]) * acrossX + (front - at[1]) * acrossZ,
    wallAt: end[1] + acrossZ * wall[0],
    frontAt: end[0] + acrossX * wall[1],
  };
}
// The dark hall with the orange cylinder. `windows` are the feet of the slanted ones,
// `body` is the cylinder.
export const HOLD = {
  left: 45.4, right: 79.4, front: 303.9, back: 246, floor: -1.6, roof: 5.2,
  tunnel: tunnelOver({ left: 45.4, front: 303.9 }, { at: [49, 297], yaw: -0.56, long: 9, half: 4.7 }),
  windows: [[62, 267.1], [79.4, 279.2]],
  body: { at: [68.8, 278.4], along: [0.821, 0.571], long: 14.6, radius: 2.05 },
};

// The wide mouth in the white flank, and the white hall behind it. The hall is
// measured by itself, along its own -z: `at` is where its middle lies in the
// station, and its -z points to +x.
export const MOUTH = { half: 5.2, high: 4.3, x: 2.9 };
export const HALL = { at: [-127.4, 11, -285], left: -14, right: 14, floor: -3, roof: 2.1, front: -131, back: -183 };
// The round white room behind it.
export const ROUND = { middle: [71.4, -285], radius: 10, floor: 8.8, roof: 14.2 };
// The violet way: a stretch along -z, a bend to the left, and a second stretch.
// [left, right, front, back]
export const VIOLET = { first: [67.4, 75.4, -295, -304], bend: [54, 75.4, -304, -313], second: [54, 62, -313, -329], floor: 8.8, high: 4.4 };
// The bright hall and the lilac one behind it, both about the middle of the last hall.
export const CYAN = { middle: 58, half: 7.6, front: -329, back: -359, floor: 8.8, high: 8 };
export const LILAC = { middle: 58, half: 8, front: -359, back: -385, floor: 8.8, high: 6 };
// The last hall, Rapture: everything in it stands about its middle.
export const REACTOR = { left: 36, right: 80, middle: 58, front: -385, back: -435, floor: 8.2, roof: 25, low: 6.6 };

export const HUB = { front: -449, back: -515, middle: [24, 38] };
export const RING = { middle: [24, 34, -493], inner: 188, outer: 230, size: 1.8 };
export const KETCH = { at: [-122, -25, -146], length: 118 };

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
  postOne: { box: [-6.4, -1, -2.6, -10.4, -9.6], look: "tiles" },
  postTwo: { box: [-8.4, -3, -15.8, -23.6, -11], look: "tiles" },
  postThree: { box: [-6.8, -1.2, -29.6, -37.4, -12.4], look: "tiles" },
  // The broad deck with the wall marked 68.
  broad: { box: [-15, 6, -51, -87, -3], look: "plates" },
  // Over the wide gap, from the towers with their dishes to the second broad deck.
  dishes: { box: [-13, 3, -95.4, -98.2, -4.2], look: "mesh" },
  black: { box: [-5.6, 4.6, -102.4, -110.6, -4.6], look: "mesh" },
  low: { box: [-4.6, -2.8, -112.6, -130, -10], look: "slots" },
  second: { box: [-17, 6, -136, -172, -3.6], look: "plates" },
  // Round the corner and along the white flank.
  ledgeOne: { box: [-21, -6, -177, -181, -2.8], look: "slots" },
  ledgeTwo: { box: [-19, -4, -185.8, -189.8, -1], look: "slots" },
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
  { at: [-2, 38], radius: 7.4, height: -5.4 },
  { at: [10.4, 31], radius: 7.2, height: -4.6 },
  { at: [21, 23], radius: 7.2, height: -3.8 },
  { at: [-12, -230.4], radius: 5.6, height: 2.8 },
];
// The low drums that hang from the hull: middle, radius, top and bottom.
export const DRUMS = [
  { at: [-2, 38], radius: 4.9, top: -1, bottom: -5.6 },
  { at: [10.4, 31], radius: 4.9, top: -0.2, bottom: -4.8 },
  { at: [21, 23], radius: 4.9, top: 0.6, bottom: -4 },
];

// The arms that carry the combs of sun panels: foot, way out, and which way the
// panels lie.
export const BOOMS = [
  { foot: [-9, 11, 152], way: [-0.8, -0.46, -0.38], flat: [0.2, 0.3, -1] },
  { foot: [22, 15, 62], way: [0.1, -0.94, -0.34], flat: [1, 0, 0.1] },
  { foot: [36, 18, 104], way: [0.72, -0.62, -0.32], flat: [0.3, 0.2, -1] },
  { foot: [28, 17, 84], way: [0.5, -0.8, -0.34], flat: [0.6, 0.2, -1] },
  { foot: [30, -20, -64], way: [0.42, -0.86, -0.3], flat: [1, 0, 0.1] },
  { foot: [-58, 10, -124], way: [-0.6, -0.74, -0.3], flat: [0.1, 0.4, -1] },
  { foot: [16, -19, -150], way: [-0.5, -0.82, -0.26], flat: [1, 0, 0.1] },
  { foot: [-10, 12, -166], way: [-0.9, 0.1, -0.42], flat: [0.1, 0.4, -1] },
  { foot: [62, 48, 98], way: [0.5, 0.84, -0.1], flat: [0.1, 0.1, -1] },
  { foot: [7, 48, -196], way: [-0.6, 0.78, -0.1], flat: [0.2, 0.2, -1] },
];

// The lamps that light what is round them: [x, y, z], how far, colour, strength.
const TEAL = [0.46, 1, 0.87];
const RED = [1, 0.13, 0.08];
const DUSKY = [1, 0.84, 0.8];
// The warm light of the white lamps over the drums, on their pots and on their legs.
const SAND = [1, 0.86, 0.76];
const COPPER = [1, 0.79, 0.64];
const COLD = [0.42, 0.62, 1];
const ROSE = [1, 0.66, 0.6];
const WHITE = [0.84, 0.94, 1];
const PALE = [0.7, 0.97, 0.94];
const MILK = [0.95, 0.88, 1];
const BLUSH = [1, 0.62, 0.66];
const CREAM = [1, 0.8, 0.68];
export const LAMPS = [
  // Out of the airlock and over the deck with the dome.
  { at: [0.4, 2.8, 222], reach: 12, colour: ROSE, strength: 1.4 },
  { at: [-1, 6, 206], reach: 22, colour: TEAL, strength: 3 },
  { at: [2.6, 0.4, 201], reach: 11, colour: RED, strength: 1.25 },
  { at: [-2, 6.4, 190], reach: 24, colour: TEAL, strength: 4 },
  { at: [-8, 2, 177], reach: 18, colour: TEAL, strength: 2.6 },
  // Under the slanting belly, over the catwalk.
  { at: [-3.4, 0.6, 158], reach: 17, colour: PALE, strength: 4.4 },
  { at: [-11, -4.4, 139], reach: 20, colour: TEAL, strength: 5.4 },
  { at: [1, -2.6, 136], reach: 22, colour: TEAL, strength: 6 },
  // The gallery: teal at its start, nearly dark further on.
  { at: [-2.4, 0.4, 120], reach: 15, colour: TEAL, strength: 3.2 },
  { at: [-3, 0, 107], reach: 12, colour: COLD, strength: 1 },
  { at: [-3.4, 0.4, 96], reach: 11, colour: WHITE, strength: 1.8 },
  { at: [1, 1, 79], reach: 17, colour: PALE, strength: 2 },
  { at: [3, -1, 60], reach: 18, colour: COLD, strength: 2.2 },
  // The drums and the cage.
  { at: [-7, -2.4, 47.6], reach: 16, colour: SAND, strength: 7.5 },
  { at: [2.6, 1.6, 41], reach: 11, colour: COPPER, strength: 6 },
  { at: [15, 2.6, 28.4], reach: 13, colour: COPPER, strength: 6 },
  { at: [4, 0, 24], reach: 15, colour: SAND, strength: 2.4 },
  { at: [17, -2, 39], reach: 17, colour: SAND, strength: 3.6 },
  { at: [-10, -2, 15], reach: 16, colour: ROSE, strength: 1.5 },
  { at: [14, -5, 8.4], reach: 7, colour: [1, 0.3, 0.26], strength: 0.7 },
  { at: [23, 1.6, 23], reach: 12, colour: RED, strength: 2.6 },
  { at: [2, -1, 8], reach: 16, colour: COLD, strength: 1.6 },
  // The platforms on their posts, before the great smooth body.
  { at: [-7, -5.4, -4], reach: 15, colour: DUSKY, strength: 2.4 },
  { at: [-9.4, -2.4, -19], reach: 12, colour: [0.92, 0.98, 1], strength: 2.4 },
  { at: [-9.6, -1.6, -30.4], reach: 16, colour: [0.92, 0.98, 1.06], strength: 5 },
  { at: [-8.6, -9.6, -35], reach: 10, colour: [0.9, 0.96, 1.06], strength: 2 },
  // Before the rounded front of the broad deck, so that it does not stand there black.
  { at: [-7, -7.6, -44.6], reach: 14, colour: [1, 1.14, 1.2], strength: 1.5 },
  // The broad deck.
  { at: [-9.5, 5.4, -57], reach: 21, colour: TEAL, strength: 4 },
  { at: [-1, 5.2, -67], reach: 24, colour: TEAL, strength: 5 },
  { at: [-9.5, 5.4, -80], reach: 21, colour: TEAL, strength: 4 },
  { at: [-9, 3, -92], reach: 17, colour: TEAL, strength: 3.4 },
  // What lights the wide wing over its open side.
  { at: [-26, -3, -66], reach: 30, colour: [0.74, 0.7, 1], strength: 3 },
  { at: [-28, -3, -96], reach: 30, colour: [0.74, 0.7, 1], strength: 2.4 },
  { at: [0, 0.6, -106], reach: 13, colour: DUSKY, strength: 3 },
  // The second one.
  { at: [-10, 5, -139], reach: 22, colour: TEAL, strength: 3.8 },
  { at: [1.6, 5.4, -143], reach: 20, colour: TEAL, strength: 4 },
  { at: [-10, 5, -158], reach: 22, colour: TEAL, strength: 4 },
  { at: [1, 4.6, -161], reach: 15, colour: TEAL, strength: 3.4 },
  { at: [-8, 4, -174], reach: 18, colour: TEAL, strength: 3 },
  { at: [-6, 6, -186], reach: 15, colour: PALE, strength: 1.4 },
  // The white flank: cold white first, then red, and dark between.
  { at: [-0.2, 9, -200], reach: 11.4, colour: MILK, strength: 5.2 },
  { at: [-1.6, 3, -200], reach: 7.6, colour: [1, 0.86, 0.9], strength: 2.2 },
  { at: [-0.6, 10.6, -217.4], reach: 11, colour: MILK, strength: 5 },
  { at: [-1.6, 4.2, -217], reach: 7, colour: [1, 0.86, 0.9], strength: 2.2 },
  { at: [-10, 8.4, -226], reach: 12, colour: MILK, strength: 0.9 },
  { at: [-2.4, 11, -244], reach: 10, colour: MILK, strength: 2.2 },
  { at: [-4, 9, -257], reach: 14, colour: [1, 0.66, 0.66], strength: 1.5 },
  { at: [-1.4, 12, -272], reach: 14, colour: BLUSH, strength: 3.4 },
  { at: [-3, 11.6, -286], reach: 14, colour: PALE, strength: 3.6 },
  // The arena's wing.
  { at: [-26, 3.4, 295], reach: 26, colour: [1, 0.72, 0.4], strength: 6 },
  { at: [-67, 0.6, 295], reach: 20, colour: [1, 0.42, 0.34], strength: 6 },
];

// The lamps that only light one thing: a room, or the Ketch.
export const ROOM_LAMPS = {
  // What makes the Ketch stand out from the night.
  ketch: [{ at: [-66, 20, -80], reach: 150, colour: [0.72, 0.78, 1], strength: 190 }],
  first: [
    { at: [3, 1.5, 300.5], reach: 13, colour: [0.86, 0.78, 1], strength: 3 },
    { at: [13, 1.5, 300.5], reach: 13, colour: [0.86, 0.78, 1], strength: 3 },
    { at: [22.6, 1.6, 300.5], reach: 12, colour: [0.88, 0.8, 1], strength: 4 },
    { at: [29, 0.4, 300.5], reach: 5, colour: [1, 0.6, 0.3], strength: 0.8 },
  ],
  orange: [
    { at: [42.4, 1.3, 292], reach: 12, colour: [1, 0.76, 0.56], strength: 1.6 },
    { at: [30, 1.3, 284], reach: 13, colour: [1, 0.7, 0.5], strength: 1.1 },
    { at: [42.4, 1.3, 281], reach: 12, colour: [1, 0.76, 0.56], strength: 1.6 },
    { at: [36, 1.2, 263], reach: 11, colour: [1, 0.72, 0.5], strength: 2 },
    { at: [33.6, 1.2, 299], reach: 9, colour: [1, 0.7, 0.5], strength: 1 },
    { at: [41, 1.2, 268], reach: 10, colour: [1, 0.7, 0.48], strength: 1 },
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
    { at: [-1.6, 2.2, 252], reach: 11, colour: CREAM, strength: 1.8 },
    { at: [1.6, 1.3, 239.4], reach: 10, colour: [1, 0.84, 0.82], strength: 1.1 },
    { at: [-1.2, 1.2, 230.4], reach: 9, colour: [1, 0.84, 0.83], strength: 1 },
  ],
  cylinder: [
    { at: [52.4, 1.2, 292], reach: 12, colour: [0.74, 1, 0.92], strength: 1.1 },
    { at: [64, 3.4, 285], reach: 15, colour: [1, 0.93, 0.8], strength: 5.6 },
    { at: [50, 1.6, 271], reach: 11, colour: [0.6, 1, 0.95], strength: 2.2 },
    { at: [70, 3, 271], reach: 10, colour: [0.7, 0.8, 1], strength: 2.4 },
    { at: [54, 3.4, 256], reach: 14, colour: [0.7, 0.86, 0.9], strength: 1.8 },
  ],
  hall: [
    { at: [4.6, 12.4, -285], reach: 13, colour: [0.86, 1, 0.98], strength: 5 },
    { at: [16, 12.2, -289], reach: 17, colour: [0.66, 1, 0.94], strength: 4 },
    { at: [26, 12.2, -281], reach: 17, colour: [0.66, 1, 0.94], strength: 4 },
    { at: [38, 12.1, -281], reach: 17, colour: [0.84, 0.88, 1], strength: 5 },
    { at: [50.6, 11.4, -285], reach: 12, colour: [1, 0.66, 0.68], strength: 3.4 },
  ],
  round: [
    { at: [58.8, 11.2, -285], reach: 7, colour: [1, 0.7, 0.5], strength: 0.8 },
    { at: [71.4, 13, -285], reach: 17, colour: [1, 0.96, 0.95], strength: 3.6 },
    { at: [79, 13, -285], reach: 10, colour: [1, 0.97, 0.96], strength: 3 },
  ],
  violet: [
    { at: [71.4, 12.2, -299], reach: 12, colour: [0.42, 0.2, 1], strength: 3.4 },
    { at: [64.6, 12, -308.6], reach: 13, colour: [0.5, 0.24, 1], strength: 3.4 },
    { at: [58, 12.2, -318], reach: 12, colour: [0.42, 0.2, 1], strength: 3.4 },
    { at: [58, 12, -326], reach: 8, colour: [0.55, 0.4, 1], strength: 1.6 },
  ],
  cyan: [
    { at: [57.6, 13, -335], reach: 15, colour: [0.66, 0.97, 1], strength: 3.6 },
    { at: [57.6, 13, -346], reach: 16, colour: [0.62, 0.97, 1], strength: 4.4 },
    { at: [64, 12.6, -352], reach: 12, colour: [0.56, 1, 1], strength: 3.6 },
    { at: [56, 10.4, -358], reach: 6, colour: [1, 0.06, 0.2], strength: 2 },
    { at: [54, 11, -340], reach: 9, colour: [0.86, 0.98, 1], strength: 1.8 },
  ],
  lilac: [
    { at: [56.2, 11.4, -361], reach: 8, colour: [1, 0.06, 0.2], strength: 2.4 },
    { at: [57, 13, -367], reach: 13, colour: [0.72, 0.56, 1], strength: 3.4 },
    { at: [59, 12.8, -376], reach: 13, colour: [0.72, 0.5, 1], strength: 2.6 },
    { at: [52, 10.2, -374], reach: 8, colour: [0.45, 0.42, 1], strength: 1.6 },
    { at: [58, 12.2, -382.6], reach: 7, colour: [0.9, 0.88, 1], strength: 2 },
  ],
  reactor: [
    { at: [58, 14, -391], reach: 16, colour: [1, 0.78, 0.5], strength: 4 },
    { at: [58, 11.6, -400.6], reach: 14, colour: [1, 0.76, 0.42], strength: 3.4 },
    { at: [58, 11.6, -414], reach: 18, colour: [1, 0.72, 0.42], strength: 4 },
    { at: [46, 18, -406], reach: 24, colour: [0.72, 0.58, 0.96], strength: 4 },
    { at: [70, 18, -406], reach: 24, colour: [0.72, 0.58, 0.96], strength: 4 },
    { at: [58, 16, -430], reach: 22, colour: [0.86, 0.72, 0.94], strength: 6 },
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
export const EUROPA = { way: [-0.72, -0.2, -0.67], angle: 0.79 };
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

// The outline of the hull at a place along it. Exactly at BEND_FROM it is the one of
// the part before; a hair further on it is the one that goes on behind.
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

// The floors in the rooms, in the same way as those outside.
const ROOM_FLOORS = [
  ...Object.values(ROOMS).map(([left, right, front, back, floor]) => {
    return [left, right, front, back, floor];
  }),
  [AIRLOCK.left, AIRLOCK.right, AIRLOCK.back, AIRLOCK.front, AIRLOCK.floor],
  [HOLD.left, HOLD.right, HOLD.front, HOLD.back, HOLD.floor],
  [MOUTH.x, HALL.at[0] - HALL.back, HALL.at[2] + HALL.right, HALL.at[2] + HALL.left, HALL.at[1] + HALL.floor],
  [55, ROUND.middle[0] + ROUND.radius, ROUND.middle[1] + ROUND.radius, ROUND.middle[1] - ROUND.radius, ROUND.floor],
  ...[VIOLET.first, VIOLET.bend, VIOLET.second].map((box) => {
    return [...box, VIOLET.floor];
  }),
  ...[CYAN, LILAC].map(({ middle, half, front, back, floor }) => {
    return [middle - half, middle + half, front, back, floor];
  }),
  [REACTOR.middle - 9, REACTOR.middle + 9, REACTOR.front, REACTOR.back, REACTOR.floor],
  [REACTOR.left, REACTOR.right, REACTOR.front, REACTOR.back, REACTOR.low],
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

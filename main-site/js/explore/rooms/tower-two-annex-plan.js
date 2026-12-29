// Explore: the measures of the Annex of the Tower of Destiny 2, in metres, and all that
// tower-two-plan.js needs to know about it: its rooms, floors, lamps, air, and what can be
// seen from where. +z leads to the City (south), -x to the west.
//
// The way in follows the game: from the steel door at the end of the side yard off the
// Bazaar's street one goes north and down, west past closed shops, through a yellow room,
// south down long steel stairs and east through a white passage. That ends on the stairs
// over the Annex road. West of the road is the tiled hall with the way to Ada-1; south of
// it come the blue passage, the teal passage and the big hall that is open to the City.

// How high the floors are.
export const HIGHS = { door: -3.4, tiles: -5.1, gates: -5.9, landing: -7.1, crossing: -8.3, yellow: -10.3, white: -15.1, road: -17.5, dock: -16.2, forge: -18.8, teal: -18.4, hall: -19.5, deck: -18.5, pit: -27 };

// The way down. NORTH_LEG begins right behind the steel door (z -42.3) and ends before the
// folding gates; WEST_LEG goes on between the x of its steps.
export const NORTH_LEG = { left: -114.2, right: -108.8, back: -66, front: -42.3, top: 0.1, steps: [-44, -47.6], sill: -55, lower: [-55.6, -57.2] };
export const WEST_LEG = { left: -142.6, right: -114.2, back: -66, front: -61, top: -1.6, first: [-116, -118.4], second: [-123, -125.4], street: -131.6, third: [-138, -142.6] };
export const YELLOW = { left: -150, right: -142.6, back: -66, front: -60.6, top: -6.9 };
export const LONG_STAIRS = { left: -149.4, right: -146, back: -60.6, front: -50 };
export const WHITE_PASSAGE = { left: -149.4, right: -128, back: -50, front: -46.5, top: -11.7 };

// The road with the raised shops in the east, and the stairs in its north-west corner.
export const ROAD = { left: -128, right: -114, back: -50, front: -28, top: -9.6, dock: -119, stairs: [-126.4, -121.8], stairsFront: -46.7, gate: [-43.4, -36.2], middle: -124 };
export const TILED = { left: -142, right: -128.4, back: -45, front: -31, top: -10, door: [-39.4, -36.8], x: -135.4, z: -38.1 };
export const ADA_WAY = { left: -150.4, right: -142, back: -39.4, front: -36.8, top: -11.6, steps: [-143.4, -146.4] };
export const FORGE = { left: -184, right: -150.4, back: -54, front: -21, top: -9.5, x: -169, z: -38.1, radius: 5.6 };
export const BLUE_PASSAGE = { left: -128.4, right: -119.6, back: -27.4, front: -12, top: -11.8, middle: -124, half: 2.2 };
export const TEAL_PASSAGE = { left: -128, right: -120, back: -12, front: 1, top: -12.9, steps: -9.9, middle: -124, bars: [-8.6, -5.2] };

// The big hall. Its porch lies behind round columns in the north; the lift deck stands over
// a drop and reaches into the opening to the City.
export const ANNEX = { left: -135, right: -95, back: 1, front: 29, top: -6.6 };
export const PORCH = { left: -130, right: -106, back: 1, front: 4.4, step: 6.2, top: -12.7 };
export const ANNEX_PIT = { left: -135, right: -99, back: 10, front: 29 };
export const DECK = { left: -128.4, right: -104.6, back: 11.2, front: 29.6 };
export const DOCK = { left: -135, right: -130.6, back: 1, front: 13.4, y: -18.1 };
export const DECK_STEPS = { left: -127.4, right: -123.8, back: 9.2, front: 11.2 };
export const LEDGE = { left: -99, right: -95, back: 10, front: 29 };
export const OPENING = { left: -131.4, right: -98.4, low: -23, high: -7.6 };
export const DRIFTER = { left: -119, right: -108, back: -9, front: 1, top: -13.6 };
export const WORKS = { left: -94.2, right: -68, back: 4.6, front: 28.6, top: -13.8, door: [18.3, 22.5] };

// Which part a place under the Bazaar is in, or null. Each row: the part, its lowest and
// highest point, and its outline.
const PARTS = [
  ["down", HIGHS.gates - 1, NORTH_LEG.top, NORTH_LEG],
  ["down", HIGHS.yellow - 1, WEST_LEG.top, WEST_LEG],
  ["down", HIGHS.yellow - 1, YELLOW.top, YELLOW],
  ["down", HIGHS.white - 1, YELLOW.top, LONG_STAIRS],
  ["down", HIGHS.white - 1, WHITE_PASSAGE.top, WHITE_PASSAGE],
  ["road", HIGHS.road - 1, ROAD.top, { ...ROAD, right: -111, front: BLUE_PASSAGE.back }],
  ["tiles", HIGHS.road - 1, TILED.top, { ...TILED, right: ROAD.left }],
  ["tiles", HIGHS.forge - 1, ADA_WAY.top, ADA_WAY],
  ["forge", HIGHS.forge - 1, FORGE.top, FORGE],
  ["blue", HIGHS.road - 1, BLUE_PASSAGE.top, BLUE_PASSAGE],
  ["teal", HIGHS.teal - 1, TEAL_PASSAGE.top, TEAL_PASSAGE],
  ["drifter", HIGHS.teal - 1, DRIFTER.top, DRIFTER],
  ["annex", HIGHS.pit - 1, ANNEX.top, ANNEX],
  ["works", HIGHS.hall - 1, WORKS.top, { ...WORKS, left: ANNEX.right }],
];

export function annexPartAt(x, y, z) {
  for (const [part, low, high, { left, right, back, front }] of PARTS) {
    if (y > low && y < high && x > left && x < right && z > back && z < front) {
      return part;
    }
  }
  return null;
}

// What is drawn for an eye in each of these parts.
const SEES = {
  down: ["down"],
  road: ["road", "down", "tiles", "forge", "blue", "teal", "annex", "sky"],
  tiles: ["tiles", "road", "forge", "blue"],
  forge: ["forge", "tiles", "road"],
  blue: ["blue", "road", "tiles", "teal", "annex", "drifter", "sky"],
  teal: ["teal", "blue", "road", "annex", "drifter", "sky"],
  annex: ["annex", "teal", "blue", "road", "drifter", "works", "sky", "wall"],
  drifter: ["drifter", "annex", "teal", "blue", "sky"],
  works: ["works", "annex", "teal", "drifter", "sky"],
};

// Whether a group of meshes can be seen from a place in one of these parts.
export function isSeenInAnnex(group, part, x, y, z) {
  if (part === "down") {
    // Out through the steel door, and through the glass door over the road.
    if (group === "road") {
      return x > -149.5 && z > -50.2 && y < HIGHS.yellow;
    }
    if (["bazaar", "yard", "sky", "wall"].includes(group)) {
      return z > -56 && x > NORTH_LEG.left;
    }
  }
  return SEES[part].includes(group);
}

// Whether one of these groups can be seen from out in the open. Null means that the group
// isn't one of them.
export function isAnnexSeenOutside(group, x, y, z) {
  if (group === "annex") {
    // The big hall is open to the City.
    return z > 26 && y < 10;
  }
  if (group === "down") {
    // Through the steel door, from the side yard, the street and the garden.
    return x > -126 && x < -94 && z < 8 && z > -60 && y < 3;
  }
  if (["road", "tiles", "forge", "blue", "teal", "drifter", "works"].includes(group)) {
    return false;
  }
  return null;
}

// The floors, as in tower-two-plan.js. Slopes with isAcross run from the left to the right.
export const ANNEX_FLOORS = [
  // The first reaches through the steel door to the side yard.
  { box: { ...NORTH_LEG, back: NORTH_LEG.steps[0], front: NORTH_LEG.front + 0.4 }, y: HIGHS.door },
  { box: { ...NORTH_LEG, back: NORTH_LEG.steps[1], front: NORTH_LEG.steps[0] }, y: HIGHS.tiles, to: HIGHS.door },
  { box: { ...NORTH_LEG, back: NORTH_LEG.lower[0], front: NORTH_LEG.steps[1] }, y: HIGHS.tiles },
  { box: { ...NORTH_LEG, back: NORTH_LEG.lower[1], front: NORTH_LEG.lower[0] }, y: HIGHS.gates, to: HIGHS.tiles },
  { box: { ...NORTH_LEG, front: NORTH_LEG.lower[1] }, y: HIGHS.gates },
  { box: { ...WEST_LEG, left: WEST_LEG.first[0] }, y: HIGHS.gates },
  { box: { ...WEST_LEG, left: WEST_LEG.first[1], right: WEST_LEG.first[0] }, y: HIGHS.landing, to: HIGHS.gates, isAcross: true },
  { box: { ...WEST_LEG, left: WEST_LEG.second[0], right: WEST_LEG.first[1] }, y: HIGHS.landing },
  { box: { ...WEST_LEG, left: WEST_LEG.second[1], right: WEST_LEG.second[0] }, y: HIGHS.crossing, to: HIGHS.landing, isAcross: true },
  { box: { ...WEST_LEG, left: WEST_LEG.third[0], right: WEST_LEG.second[1] }, y: HIGHS.crossing },
  { box: { ...WEST_LEG, left: WEST_LEG.third[1], right: WEST_LEG.third[0] }, y: HIGHS.yellow, to: HIGHS.crossing, isAcross: true },
  { box: YELLOW, y: HIGHS.yellow },
  { box: LONG_STAIRS, y: HIGHS.yellow, to: HIGHS.white },
  { box: WHITE_PASSAGE, y: HIGHS.white },
  { box: { ...ROAD, right: ROAD.stairs[0], front: ROAD.stairsFront }, y: HIGHS.white },
  { box: { ...ROAD, left: ROAD.stairs[0], right: ROAD.stairs[1], front: ROAD.stairsFront }, y: HIGHS.white, to: HIGHS.road, isAcross: true },
  { box: { ...ROAD, left: ROAD.dock }, y: HIGHS.dock },
  { box: { ...ROAD, front: BLUE_PASSAGE.back }, y: HIGHS.road },
  { box: { ...TILED, right: ROAD.left }, y: HIGHS.road },
  { box: { ...ADA_WAY, left: ADA_WAY.steps[0] }, y: HIGHS.road },
  { box: { ...ADA_WAY, left: ADA_WAY.steps[1], right: ADA_WAY.steps[0] }, y: HIGHS.forge, to: HIGHS.road, isAcross: true },
  { box: { ...ADA_WAY, right: ADA_WAY.steps[1] }, y: HIGHS.forge },
  { box: FORGE, y: HIGHS.forge },
  { box: BLUE_PASSAGE, y: HIGHS.road },
  { box: { ...TEAL_PASSAGE, front: TEAL_PASSAGE.steps }, y: HIGHS.road, to: HIGHS.teal },
  { box: { ...TEAL_PASSAGE, back: TEAL_PASSAGE.steps }, y: HIGHS.teal },
  { box: PORCH, y: HIGHS.teal },
  { box: { ...PORCH, back: PORCH.front, front: PORCH.step }, y: HIGHS.teal, to: HIGHS.hall },
  { box: DOCK, y: DOCK.y },
  { box: DECK, y: HIGHS.deck },
  { box: { ...ANNEX, front: ANNEX_PIT.back }, y: HIGHS.hall },
  { box: LEDGE, y: HIGHS.hall },
  { box: ANNEX_PIT, y: HIGHS.pit },
  { box: DRIFTER, y: HIGHS.teal },
  { box: { ...WORKS, left: ANNEX.right }, y: HIGHS.hall },
];

// The lamps, as in tower-two-plan.js.
const PALE = [1, 0.88, 0.7];
const SUNNY = [1, 0.84, 0.64];
const TEAL = [0.44, 0.9, 0.78];
const YELLOWISH = [1, 0.8, 0.44];
export const ANNEX_LAMPS = [
  { part: "down", at: [-111.5, -0.9, -43.6], reach: 9, colour: [1, 0.58, 0.4], strength: 0.3 },
  { part: "down", at: [-111.5, -1.4, -51.4], reach: 12, colour: TEAL, strength: 0.73 },
  { part: "down", at: [-111.4, -3.2, -61.4], reach: 10, colour: [1, 0.84, 0.6], strength: 0.53 },
  { part: "down", at: [-120.8, -3.9, -63.4], reach: 10, colour: TEAL, strength: 0.69 },
  { part: "down", at: [-128.6, -2.6, -64.6], reach: 13, colour: [1, 0.86, 0.74], strength: 0.8 },
  { part: "down", at: [-135.4, -5.6, -65], reach: 8, colour: [1, 0.4, 0.18], strength: 0.3 },
  { part: "down", at: [-145.6, -8.8, -64.6], reach: 13, colour: YELLOWISH, strength: 0.72 },
  { part: "down", at: [-147.7, -10.6, -54.8], reach: 9, colour: YELLOWISH, strength: 0.28 },
  { part: "down", at: [-146.8, -12.3, -48.2], reach: 9, colour: [0.8, 0.84, 1], strength: 0.57 },
  { part: "down", at: [-131.6, -12.3, -48.2], reach: 9, colour: [0.86, 0.88, 1], strength: 0.32 },
  { part: "road", at: [-122.4, -11.2, -44], reach: 17, colour: SUNNY, strength: 0.87 },
  { part: "road", at: [-122.6, -13, -34], reach: 13, colour: [1, 0.86, 0.68], strength: 0.75 },
  { part: "road", at: [-126.6, -14.2, -29.4], reach: 6, colour: [1, 0.5, 0.3], strength: 0.23 },
  { part: "road", at: [-112.4, -14.4, -42], reach: 8, colour: [0.66, 0.76, 1], strength: 0.29 },
  { part: "tiles", at: [-133, -10.8, -36.4], reach: 17, colour: SUNNY, strength: 1.55 },
  { part: "tiles", at: [-141, -14, -35], reach: 8, colour: [1, 0.42, 0.24], strength: 0.48 },
  { part: "tiles", at: [-141, -13.6, -41], reach: 7, colour: [1, 0.5, 0.3], strength: 0.3 },
  { part: "tiles", at: [-145.4, -13, -38.1], reach: 8, colour: [0.7, 0.9, 0.86], strength: 0.48 },
  { part: "forge", at: [-169, -11.6, -38.1], reach: 17, colour: [0.72, 0.94, 0.92], strength: 1.3 },
  { part: "forge", at: [-157, -12.2, -38.1], reach: 13, colour: [0.95, 0.96, 1], strength: 0.9 },
  { part: "forge", at: [-159, -13, -25.6], reach: 13, colour: [1, 0.86, 0.86], strength: 0.6 },
  { part: "forge", at: [-159, -13, -50.4], reach: 13, colour: [1, 0.86, 0.86], strength: 0.6 },
  { part: "forge", at: [-174, -13, -24.6], reach: 13, colour: [1, 0.8, 0.82], strength: 0.55 },
  { part: "forge", at: [-174, -13, -51], reach: 13, colour: [1, 0.8, 0.82], strength: 0.55 },
  { part: "blue", at: [-124, -12.8, -24], reach: 10, colour: [0.46, 0.68, 1], strength: 0.29 },
  { part: "blue", at: [-124, -12.8, -17], reach: 10, colour: [0.42, 0.66, 1], strength: 0.29 },
  { part: "teal", at: [-122.6, -13.6, -7.4], reach: 10, colour: [0.36, 0.86, 0.86], strength: 0.66 },
  { part: "teal", at: [-125, -13.8, -1.6], reach: 8, colour: [0.86, 0.9, 0.72], strength: 0.43 },
  { part: "annex", at: [-117, -9, 20], reach: 26, colour: [1, 0.78, 0.54], strength: 1.64 },
  { part: "annex", at: [-127, -9.4, 9], reach: 17, colour: [1, 0.8, 0.6], strength: 0.78 },
  { part: "annex", at: [-105, -9.4, 9], reach: 17, colour: [1, 0.8, 0.6], strength: 0.78 },
  { part: "annex", at: [-131, -11, 20], reach: 14, colour: [1, 0.76, 0.52], strength: 0.98 },
  { part: "annex", at: [-99.6, -11, 16], reach: 13, colour: [1, 0.76, 0.52], strength: 0.92 },
  { part: "annex", at: [-118, -14, 2.8], reach: 11, colour: [0.7, 0.86, 0.76], strength: 0.47 },
  { part: "annex", at: [-97.4, -16.4, 20.4], reach: 8, colour: [0.6, 0.9, 0.84], strength: 0.32 },
  { part: "drifter", at: [-113.6, -14.8, -4], reach: 11, colour: PALE, strength: 2.4 },
  { part: "drifter", at: [-113.6, -16, -7.6], reach: 7, colour: PALE, strength: 1.6 },
  { part: "works", at: [-70.4, -16.6, 20.6], reach: 19, colour: [0.34, 0.92, 0.84], strength: 6.8 },
  { part: "works", at: [-81, -15, 20.4], reach: 15, colour: [0.4, 0.86, 0.8], strength: 1.1 },
  { part: "works", at: [-91, -15, 19], reach: 11, colour: [0.5, 0.86, 0.82], strength: 0.7 },
  { part: "works", at: [-77, -15.4, 8], reach: 10, colour: [1, 0.72, 0.44], strength: 1.86 },
];

// How thick the air is, and how dirty the rooms are.
export const ANNEX_MIST = { down: 0.01, road: 0.007, tiles: 0.007, forge: 0.008, blue: 0.012, teal: 0.01, annex: 0.004, drifter: 0.02, works: 0.05 };
export const ANNEX_AGES = { down: 0.4, road: 0.4, tiles: 0.26, forge: 0.12, blue: 0.34, teal: 0.42, annex: 0.32, drifter: 0.6, works: 0.8 };

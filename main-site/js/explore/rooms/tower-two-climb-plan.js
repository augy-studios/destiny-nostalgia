// Explore: the measures of the climb from the Hangar to the Courtyard in the Tower of
// Destiny 2, in metres: a shaft with two flights of open steps, an upper hall that runs
// north to a balcony, teal stairs back to the west, and a road in the open air. Axes and
// level 0 are those of tower-two-plan.js, which uses the floors and lamps below.

// How far the Hangar stands from where its builders draw it: along x, and down.
export const HANGAR_AT = [24, -14, 0];

// How high the level parts between the flights are, from the Hangar up to the road.
export const RISES = { hangar: HANGAR_AT[1], grate: -11.6, landing: -8.6, loft: -7.2, sill: -5.2, cover: -2, edge: -1.6, foot: -1.2 };

// The shaft. Its steps go up to the west along its south wall; beside them is a deep
// gutter with pipes. `lower` and `upper` are where its two flights lie along x.
export const SHAFT = { left: 62, right: 88, back: 0, front: 10.4, top: 0.4, gutter: 4.4, edge: 10, landing: 74, upper: [74, 79], lower: [83.6, 88] };
// The upper hall with shelves in the west and bays in the east, and the steps up to it.
export const LOFT = { left: 62, right: 74, back: -20, front: 0, top: 0.4, steps: -2.4, stairs: [63.4, 72.6], bays: { left: 74, right: 81, back: -19, front: -6.4, top: -3 }, shelf: 60.2 };
// The yard at its north end, open to the mountains, with a balcony of gratings.
export const YARD_LOFT = { left: 59, right: 79, back: -45, front: -20, top: 1, balcony: -37 };
// The teal stairs: `sill` is the landing between their two flights.
export const TEAL = { left: 50, right: 62.6, back: -26, front: -20, sill: [57, 59] };
// The dark place under a roof at their head, and its wide opening to the west.
export const COVER = { left: 40, right: 50, back: -29, front: -4.6, top: 5.1, opening: [-26, -5.6] };
// The road in the open, and the broad steps from it to the Courtyard at x 30. It grows
// wider to the east: the blue wall on its north side ends at `wide` there.
export const OPEN_WAY = { left: 30, right: 40, back: -18.8, wide: -26, front: -8.4, steps: 33, middle: -13 };

// The higher block over the shaft, between the level behind Rahool and the Hangar.
export const SOUTH_BLOCK = { left: 47, front: 33.6, top: 7.6 };

// The same box where the Hangar really stands.
export function movedBox(box) {
  return { ...box, left: box.left + HANGAR_AT[0], right: box.right + HANGAR_AT[0] };
}

function isInside(x, z, { left, right, back, front }) {
  return x >= left && x <= right && z >= back && z <= front;
}

// Which part of the climb a place is in, or null.
export function climbPartAt(x, y, z) {
  if (y > RISES.hangar - 1.4 && y < SHAFT.top && isInside(x, z, SHAFT)) {
    return "shaft";
  }
  if (y > RISES.landing - 1 && y < YARD_LOFT.top) {
    const isInHall = isInside(x, z, { ...LOFT, left: LOFT.shelf, right: LOFT.bays.right });
    if (isInHall || isInside(x, z, YARD_LOFT)) {
      return "loft";
    }
  }
  if (y > RISES.sill - 1.4 && y < COVER.top) {
    if (isInside(x, z, COVER) || isInside(x, z, { ...TEAL, right: YARD_LOFT.left + 0.001 })) {
      return "rise";
    }
  }
  return null;
}

// The floors of the climb, in the way floorAt() in tower-two-plan.js wants them. Each is a
// little larger than its room, so that there is ground on the seams too.
export const CLIMB_FLOORS = [
  // The raised walk before the shaft, in the bay of the Hangar.
  { box: { left: SHAFT.right, right: 90.7, back: -3, front: 12 }, y: RISES.hangar },
  { box: { ...SHAFT, left: SHAFT.landing }, y: RISES.hangar },
  { box: { ...SHAFT, back: SHAFT.gutter, left: SHAFT.lower[0] }, y: RISES.grate, to: RISES.hangar, isAcross: true },
  { box: { ...SHAFT, back: SHAFT.gutter, left: SHAFT.upper[1], right: SHAFT.lower[0] }, y: RISES.grate },
  { box: { ...SHAFT, back: SHAFT.gutter, left: SHAFT.upper[0], right: SHAFT.upper[1] }, y: RISES.landing, to: RISES.grate, isAcross: true },
  { box: { ...SHAFT, right: SHAFT.landing }, y: RISES.landing },
  { box: { ...LOFT, back: LOFT.steps }, y: RISES.loft, to: RISES.landing },
  { box: { ...LOFT, front: LOFT.steps }, y: RISES.loft },
  { box: LOFT.bays, y: RISES.loft },
  { box: YARD_LOFT, y: RISES.loft },
  { box: { ...TEAL, left: TEAL.sill[1] }, y: RISES.sill, to: RISES.loft, isAcross: true },
  { box: { ...TEAL, left: TEAL.sill[0], right: TEAL.sill[1] }, y: RISES.sill },
  { box: { ...TEAL, right: TEAL.sill[0] }, y: RISES.cover, to: RISES.sill, isAcross: true },
  { box: COVER, y: RISES.edge, to: RISES.cover, isAcross: true },
  { box: { ...OPEN_WAY, left: OPEN_WAY.steps, back: OPEN_WAY.wide }, y: RISES.foot, to: RISES.edge, isAcross: true },
  { box: { ...OPEN_WAY, right: OPEN_WAY.steps }, y: 0, to: RISES.foot, isAcross: true },
].map((floor) => {
  const { left, right, back, front } = floor.box;
  return { ...floor, box: { left: left - 0.01, right: right + 0.01, back: back - 0.01, front: front + 0.01 } };
});

// What light the lamps of the climb give: cold and blue in the shaft, red under the steps
// to the hall, warm in its bays, teal on the stairs. "road" is the road in the open.
const BLUE = [0.58, 0.8, 1];
const GREEN = [0.3, 0.95, 0.76];
const DAY = [0.8, 0.88, 1];
const EMBER = [1, 0.3, 0.12];
export const CLIMB_LAMPS = [
  { part: "shaft", at: [85, -4, 7], reach: 13, colour: [0.66, 0.78, 1], strength: 3.4 },
  { part: "shaft", at: [79, -2.6, 7], reach: 13, colour: BLUE, strength: 3.7 },
  { part: "shaft", at: [72, -2.2, 6], reach: 13, colour: BLUE, strength: 3.7 },
  { part: "shaft", at: [65.4, -2.4, 7], reach: 11, colour: BLUE, strength: 3 },
  { part: "shaft", at: [78.6, -9, 2.2], reach: 7, colour: EMBER, strength: 4 },
  { part: "loft", at: [70, -7.6, 1.2], reach: 6, colour: EMBER, strength: 2.6 },
  { part: "loft", at: [73, -4.4, -3], reach: 6, colour: [1, 0.7, 0.5], strength: 1.4 },
  { part: "loft", at: [77.4, -4.2, -9.6], reach: 8, colour: [1, 0.62, 0.3], strength: 3.4 },
  { part: "loft", at: [77.4, -4.2, -16], reach: 8, colour: [1, 0.62, 0.3], strength: 3 },
  { part: "loft", at: [61.6, -4.4, -11.4], reach: 6, colour: [1, 0.5, 0.3], strength: 1.2 },
  { part: "loft", at: [61, -5.4, -34], reach: 7, colour: [1, 0.92, 0.74], strength: 1.6 },
  { part: "loft", at: [60.8, -2.6, -23], reach: 7, colour: GREEN, strength: 2 },
  // Daylight that comes in over the balcony, and what the sunny road throws back.
  { part: "loft", at: [69, -2.6, -40], reach: 16, colour: DAY, strength: 3.4 },
  { part: "loft", at: [69, -2.4, -29], reach: 14, colour: DAY, strength: 3 },
  { part: "loft", at: [67.4, -3.6, -12], reach: 12, colour: DAY, strength: 1.6 },
  { part: "road", at: [37, 1.6, -11.6], reach: 13, colour: [1, 0.93, 0.82], strength: 2 },
  { part: "road", at: [36, -0.6, -6.6], reach: 8, colour: [1, 0.95, 0.88], strength: 1.5 },
  { part: "road", at: [31.6, 2.6, -13.6], reach: 11, colour: [1, 0.93, 0.82], strength: 1.4 },
  { part: "rise", at: [58, -1.4, -23], reach: 9, colour: GREEN, strength: 2.2 },
  { part: "rise", at: [54, 0.2, -23], reach: 9, colour: GREEN, strength: 2.2 },
  { part: "rise", at: [51, -3.6, -23], reach: 7, colour: GREEN, strength: 2.4 },
];

// How thick the air is in these rooms, and how dirty they are.
export const CLIMB_MIST = { shaft: 0.007, loft: 0.004, rise: 0.005 };
export const CLIMB_AGES = { shaft: 0.42, loft: 0.46, rise: 0.6 };

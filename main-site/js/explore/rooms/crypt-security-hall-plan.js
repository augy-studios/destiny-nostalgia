// Explore, Restricted: where the hall's own things stand, after a video of the
// raid. In metres, as in the game's plan (../../play/crypt-security-scene-plan.js):
// x goes east to the light half, z south, y up. The game keeps its simpler hall,
// because its cameras stand still; here one can go up to everything.
import { DARK_DECK, DARK_DECKS, isInside, SUNKEN_FLOOR } from "../../play/crypt-security-scene-plan.js";

const QUARTER = Math.PI / 2;

// The upper deck in the north west and along the north wall, and the light
// half's platform along the same wall.
export const UPPER_DECK = 2.9;
export const PLATFORM_TOP = 1.5;

// The dark half's decks: the edge of each and how high it lies.
export const DECKS = [
  { edge: DARK_DECKS[0], height: DARK_DECK },
  { edge: DARK_DECKS[1], height: DARK_DECK },
  { edge: [[-25.2, -3.6], [-20.2, -3.6], [-20.2, -10.6], [-25.2, -10.6]], height: DARK_DECK },
  {
    edge: [[-25.2, -10.6], [-20.2, -10.6], [-20.2, -15.9], [-19.9, -16.6], [-19.2, -17.1], [-2.1, -17.1], [-2.1, -22.3], [-22, -22.3], [-24.3, -21.4], [-25.2, -19]],
    height: UPPER_DECK,
  },
  { edge: DARK_DECKS[3], height: DARK_DECK },
];

// The sunken floor of the light half: its north side ends at the platform.
export const PIT_EDGE = [
  [4.2, -14.4], [7.6, -14.4], [7.6, -17.1], [16.6, -17.1], [18.3, -16.8], [19.7, -16], [20.6, -14.8], [21, -13.2], [21, -3], [14.7, -3],
  [14.7, 10], [13.8, 12.8], [11.6, 14.3], [8.8, 14.2], [6.7, 12.6], [5.8, 10], [5.8, 3.9], [6.3, 2.5], [7.6, 1.9], [10.2, 1.8],
  [11.4, 1.1], [11.9, -0.4], [11.9, -5.6], [11.3, -6.9], [10, -7.4], [7.9, -7.4], [6.5, -7.9], [5.9, -9.2], [4.2, -9.9],
];

// The front of the platform, from the middle wall to the east wall, and the whole of it.
export const PLATFORM_FRONT = [[-1.2, -17.1], [16.6, -17.1], [18.3, -16.8], [19.7, -16], [20.6, -14.8]];
export const PLATFORM = [...PLATFORM_FRONT, [25.3, -14.8], [25.3, -19.05], [22, -22.35], [-1.2, -22.35]];
// From its east end the floor runs down gently along the wall: x, and z from and to.
export const EAST_SLOPE = { west: 20.9, east: 25.3, top: -14.8, foot: -9.6 };

// All flights of slats: the middle of the top edge, the way each goes down
// (0 south, a quarter turn east), its width and run, and its heights.
export const FLIGHTS = [
  { x: -20.2, z: -12.1, turn: QUARTER, width: 2.8, run: 3.2, high: UPPER_DECK, low: DARK_DECK, steps: 9 },
  { x: -21.95, z: -10.6, turn: 0, width: 3, run: 3, high: UPPER_DECK, low: DARK_DECK, steps: 9 },
  { x: -20.2, z: -5.4, turn: QUARTER, width: 3.5, run: 4.2, high: DARK_DECK, low: 0, steps: 10 },
  { x: -16.6, z: 6.75, turn: 0, width: 3.4, run: 2.4, high: DARK_DECK, low: 0, steps: 8 },
  { x: -7.95, z: -12.2, turn: QUARTER, width: 2.4, run: 2.4, high: DARK_DECK, low: 0, steps: 8 },
  { x: 2.05, z: -17.1, turn: 0, width: 2.9, run: 2.6, high: PLATFORM_TOP, low: 0, steps: 9 },
];

// The ribs that lean out of the walls: along the west wall by z, along the north
// wall by x, and the floor that each bay between two of them stands on.
export const WEST_RIBS = [2.4, -3.3, -8.2, -10.7, -14.8, -19.05];
export const WEST_FLOORS = [0, DARK_DECK, DARK_DECK, UPPER_DECK, UPPER_DECK];
export const DARK_NORTH_RIBS = [-22, -17.9, -13.9, -9.8, -5.8, -1.9];
export const LIGHT_NORTH_RIBS = [-1.3, 3.4, 8.1, 12.8, 17.4, 21.9];
export const WALLS = { west: -25.3, north: -22.35 };

// The shut doors of the dark half, in the west wall: z and the floor of each.
export const HULL_DOORS = [{ z: -0.55, floor: 0, isPaned: true }, { z: -5.75, floor: DARK_DECK, isPaned: false }, { z: -16.85, floor: UPPER_DECK, isPaned: false }];
// The door through which the raid comes in, across the north east corner.
export const CORNER_DOOR = { x: 23.65, z: -20.7, turn: -QUARTER / 2, wide: 4.67 };

// The height of a flight at a place, or null beside it.
function flightAt({ x, z, turn, width, run, high, low }, atX, atZ) {
  const across = (atX - x) * Math.cos(turn) - (atZ - z) * Math.sin(turn);
  const front = (atX - x) * Math.sin(turn) + (atZ - z) * Math.cos(turn);
  if (Math.abs(across) > width / 2 || front < 0 || front > run) {
    return null;
  }
  return high - ((high - low) * front) / run;
}

// How high the hall's floor is at a place.
export function hallGroundAt(x, z) {
  for (const flight of FLIGHTS) {
    const height = flightAt(flight, x, z);
    if (height !== null) {
      return height;
    }
  }
  if (isInside(PIT_EDGE, x, z)) {
    return SUNKEN_FLOOR;
  }
  if (x < 0) {
    const deck = DECKS.find(({ edge }) => { return isInside(edge, x, z); });
    if (deck !== undefined) {
      return deck.height;
    }
    return 0;
  }
  if (isInside(PLATFORM, x, z)) {
    return PLATFORM_TOP;
  }
  if (x > EAST_SLOPE.west && z > EAST_SLOPE.top && z < EAST_SLOPE.foot) {
    return (PLATFORM_TOP * (EAST_SLOPE.foot - z)) / (EAST_SLOPE.foot - EAST_SLOPE.top);
  }
  return 0;
}

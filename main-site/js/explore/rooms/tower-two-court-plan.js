// Explore: the measures of the middle and the west of the Courtyard in the Tower of
// Destiny 2, in metres: the monument, the sunken garden behind it, the deck where Shaxx
// stands, and the service way to the Bazaar. Axes and level 0 are those of
// tower-two-plan.js, which uses the floors below.

// The monument stands in a round hollow with steps. `outer` is the edge of the hollow.
export const MONUMENT = { x: -1.3, z: 7.4, outer: 6.3, steps: 6, tread: 0.36, high: 13.6 };
// The garden. Its hedges stand on the plaza: `west` and `east` are where they end and the
// way down begins. The two terraces run beside the round court in the middle.
export const GARDEN = {
  back: 10, front: 34.8, west: -8.8, hedge: 0.8, landing: -1.2, deep: -3.6, stairs: [13.2, 18.2],
  westSlope: [14, 24.4], westFlight: [24.4, 25.9], westTop: -0.8, eastFlight: [23.6, 26.4], end: 33,
};
// The round floor below, and the long bed with flowers in it.
export const ROUND_COURT = { x: -0.9, z: 24.6 };
export const FLOWER_BED = { left: -2.4, right: 0.6, back: 25.2, front: 32.6 };
// The footbridge high over the open end of the garden.
export const FOOTBRIDGE = { back: 33.4, front: 34.7 };
// The openings in the hedges, between two tubs each.
export const EXITS = { west: [27.9, 30.5], east: [28.3, 30.9] };
// The deck in the west: a lower part with a plate floor, gratings, and the higher part.
export const DECK = { left: -37, right: -13, back: 29.2, front: 43, grate: -17.4, edge: -19, high: 0.35 };
export const RED_FLOOR = { x: -26, z: 38.4, radius: 3.9 };
// The service way along the outer wall of the gallery, over a gap.
export const SERVICE = { left: -41, right: -37, front: 43, net: 27.6, gap: -46, low: -8.9 };

// A number between two others.
function between(from, to, share) {
  return from + (to - from) * Math.max(0, Math.min(1, share));
}

// Where the plaza ends in the east of the garden at this z. The hedge stands beyond it.
export function gardenEast(z) {
  return between(6.2, 7.2, (z - 12) / 22.8);
}

// The upper edges of the walls round the court: [z, x], from the stairs to the City.
export const WEST_WALL = [[13.2, -5.9], [18.2, -5.9], [20.5, -6.35], [23, -6.5], [25.6, -6.1], [34.8, -6.1]];
export const EAST_WALL = [[13.2, 3.3], [18.2, 3.3], [21, 3.6], [26.4, 4], [34.8, 4.5]];

// The x of one of these edges at this z.
export function wallAt(wall, z) {
  for (let index = 0; index < wall.length - 1; index += 1) {
    const [from, to] = [wall[index], wall[index + 1]];
    if (z <= to[0] || index === wall.length - 2) {
      return between(from[1], to[1], (z - from[0]) / (to[0] - from[0]));
    }
  }
  return 0;
}

// How high the two terraces are at this z.
export function westTerrace(z) {
  if (z < GARDEN.westFlight[0]) {
    return between(GARDEN.landing, GARDEN.westTop, (z - GARDEN.westSlope[0]) / (GARDEN.westSlope[1] - GARDEN.westSlope[0]));
  }
  return between(GARDEN.westTop, 0, (z - GARDEN.westFlight[0]) / (GARDEN.westFlight[1] - GARDEN.westFlight[0]));
}

export function eastTerrace(z) {
  return between(GARDEN.landing, 0, (z - GARDEN.eastFlight[0]) / (GARDEN.eastFlight[1] - GARDEN.eastFlight[0]));
}

// How far the hollow round the monument reaches to both sides at this z, or 0.
export function hollowAt(z) {
  return Math.sqrt(Math.max(MONUMENT.outer ** 2 - (z - MONUMENT.z) ** 2, 0));
}

// The floor of the hollow and the garden at a place, or null where the plaza is. With
// `isUnder` it is the floor of the court below the footbridge.
export function gardenFloor(x, z, isUnder = false) {
  if (z < GARDEN.back) {
    const far = Math.hypot(x - MONUMENT.x, z - MONUMENT.z);
    if (far > MONUMENT.outer) {
      return null;
    }
    const step = Math.min(MONUMENT.steps, Math.floor((MONUMENT.outer - far) / MONUMENT.tread) + 1);
    return (GARDEN.landing * step) / MONUMENT.steps;
  }
  if (z > GARDEN.front || x < GARDEN.west || x > gardenEast(z)) {
    return null;
  }
  if (z < GARDEN.stairs[0]) {
    return GARDEN.landing;
  }
  if (x < wallAt(WEST_WALL, z)) {
    return westTerrace(z);
  }
  if (x > wallAt(EAST_WALL, z)) {
    return eastTerrace(z);
  }
  if (z > FOOTBRIDGE.back && !isUnder) {
    return 0;
  }
  return between(GARDEN.landing, GARDEN.deep, (z - GARDEN.stairs[0]) / (GARDEN.stairs[1] - GARDEN.stairs[0]));
}

// Crypt Security: where everything stands in the hall, in metres. x goes east (the light
// room), z goes south and y goes up; the middle of the hall is 0, 0 and the ground floor is
// y 0. Measured from the map and the pictures of the raid's first encounter. The 3D room
// (crypt-security-scene.js) and the still map (crypt-security-map.js) both use it.

export const BASEMENT_FLOOR = -5.6;
export const BASEMENT_CEILING = -2;
export const SUNKEN_FLOOR = -1.6;
export const DARK_DECK = 1.4;

// The fuse tubes, by fuse number: dark left, middle, right, then light left, middle, right.
export const FUSES = [[-1.9, -0.1], [-2.6, 3.1], [-1.9, 6.3], [1.9, 6.3], [2.5, 3.1], [1.9, -0.1]];
export const FUSE_RADIUS = 1.5;
export const FUSE_HEIGHT = 8.5;

// The columns with a glass floor round them, in window order: x, z and the floor they stand on.
export const COLUMNS = {
  1: [[-10.1, 7.4, 0], [-16.7, 2.9, DARK_DECK], [-10.8, -5.3, 0], [-10.8, -12.3, DARK_DECK]],
  2: [[12.6, 6.4, SUNKEN_FLOOR], [18.3, 0.6, 0], [9.5, -3.4, 0], [15.8, -11.5, SUNKEN_FLOOR]],
};
// Half the width of the eight-sided window round a column.
export const WINDOW_REACH = 1.8;

// The keypads below, D1 to D5 and L1 to L5: x, z and the way each one faces (radians, 0 is south,
// a quarter turn is east). Each hangs flat on its column or wall. L4 sits a metre south of its spot on the map, so that it and L5 can both
// be seen through their window.
const QUARTER = Math.PI / 2;
export const PANELS = [
  { x: -12.6, z: 6.3, turn: 0 },
  { x: -17.5, z: 1.2, turn: -QUARTER },
  { x: -19.8, z: -5.6, turn: QUARTER },
  { x: -10.7, z: -11.3, turn: Math.PI },
  { x: -7.6, z: -14, turn: -QUARTER },
  { x: 11.62, z: 6.4, turn: -QUARTER },
  { x: 17.32, z: 0.6, turn: -QUARTER },
  { x: 10.48, z: -3.4, turn: QUARTER },
  { x: 15.6, z: -10.48, turn: -0.2 },
  { x: 18.6, z: -13.9, turn: 0 },
];
export const PANEL_HEIGHT = BASEMENT_FLOOR + 1.3;

// The server columns below, 1.5 m square. The first three carry D1, D2 and D4.
export const SERVERS_BELOW = [[-12.6, 5.4], [-16.7, 1.2], [-10.7, -10.3], [-12.6, 1.2], [-10.7, -8.1]];

// The augment terminals, by place number (0 below, 1 dark, 2 light): x, floor, z and the way each faces.
export const TERMINALS = [
  { x: 0, y: BASEMENT_FLOOR, z: -1.2, turn: 0 },
  { x: -2.9, y: 0, z: -4.7, turn: -QUARTER - 0.35 },
  { x: 1.2, y: 0, z: -6.1, turn: QUARTER - 0.35 },
];

// The flared pillar below with the six fuse lights: x, z.
export const PILLAR = [0, 4.4];

// The red panels and the round doors of the basement block, west (dark) and east (light).
export const DOOR_BLOCK = { left: -3.7, right: 3.7, top: 15.7, bottom: 22.3 };
export const RED_PANELS = [[-3.78, 1.5, 16.5], [3.78, 1.5, 16.5]];

// The middle wall as a line of [x, z] places, and the two doorways in it.
export const WALL_LINE = [[-1.6, -22.4], [-1.6, -7.4], [0, -3.1], [0, 15.7]];
export const DOORWAYS = [[-1.6, -12.1], [0, 12]];

// Where the Hacker Vandal and the Sentinel Servitor turn up, by room.
export const VANDAL_SPOTS = { 1: [-15.2, 0.62, 8.3], 2: [7.3, 0, -7.6] };
export const SERVITOR_SPOTS = { 1: [-6.2, 2.1, -4.4], 2: [5.2, 2.2, -5.2] };

// The corners of the outline: north corners round, and one wide bowl in the south.
export function outlinePoints(inset, steps) {
  const points = [];
  const half = 25.3 - inset;
  const north = -22.35 + inset;
  const south = 22.35 - inset;
  const corner = 3.3;
  // Adds a bend round a middle, from one angle to another (0 is east, a quarter turn is south).
  function bend(middleX, middleZ, reachX, reachZ, from, to, count) {
    for (let index = 0; index <= count; index += 1) {
      const angle = from + ((to - from) * index) / count;
      points.push([middleX + Math.cos(angle) * reachX, middleZ + Math.sin(angle) * reachZ]);
    }
  }
  bend(half - corner, north + corner, corner, corner, -QUARTER, 0, Math.max(3, Math.round(steps / 5)));
  bend(half - 17.6, south - 17.6, 17.6, 17.6, 0, QUARTER, steps);
  bend(-half + 17.6, south - 17.6, 17.6, 17.6, QUARTER, Math.PI, steps);
  bend(-half + corner, north + corner, corner, corner, Math.PI, Math.PI + QUARTER, Math.max(3, Math.round(steps / 5)));
  return points;
}

// The edge of the light room's sunken floor, as plain corners.
export const SUNKEN_EDGE = [
  [4.2, -14.4], [7.8, -14.4], [7.8, -16.6], [10.3, -16.6], [10.3, -19.3], [17.6, -19.3], [20, -18.3], [21, -16], [21, -3], [14.7, -3],
  [14.7, 10], [13.8, 12.8], [11.6, 14.3], [8.8, 14.2], [6.7, 12.6], [5.8, 10], [5.8, 3.9], [6.3, 2.5], [7.6, 1.9], [10.2, 1.8],
  [11.4, 1.1], [11.9, -0.4], [11.9, -5.6], [11.3, -6.9], [10, -7.4], [7.9, -7.4], [6.5, -7.9], [5.9, -9.2], [4.2, -9.9],
];

// The dark room's raised decks, as plain corners. The first number of each is its height.
export const DARK_DECKS = [
  // Round column 4, with its bridge to the west.
  [[-12.4, -15.9], [-9.4, -15.9], [-8.4, -15.2], [-8, -14.2], [-8, -10.2], [-8.4, -9.1], [-9.4, -8.4], [-12.2, -8.4], [-13.2, -9], [-13.4, -10.4], [-20.2, -10.6], [-20.2, -13.6], [-13.4, -13.9], [-13.3, -15.1]],
  // Round column 2.
  [[-18.8, -0.8], [-14.9, -0.8], [-13.6, -0.2], [-13.1, 1.1], [-13.1, 4.9], [-13.6, 6.1], [-14.9, 6.7], [-18.8, 6.7], [-20.1, 6.1], [-20.6, 4.9], [-20.6, 1.1], [-20.1, -0.2]],
  // Along the west and north walls.
  [[-25.2, -3.6], [-20.2, -3.6], [-20.2, -19.2], [-2.1, -19.2], [-2.1, -22.3], [-22, -22.3], [-24.3, -21.4], [-25.2, -19]],
  // The little one in the south west.
  [[-22.2, 14.6], [-19.6, 12.4], [-17.9, 12.6], [-15, 15.4], [-14.9, 17.4], [-16.9, 19.7]],
];

// How high the ground is upstairs.
export function groundAt(x, z) {
  if (isInside(SUNKEN_EDGE, x, z)) {
    return SUNKEN_FLOOR;
  }
  if (x < 0) {
    for (const deck of DARK_DECKS) {
      if (isInside(deck, x, z)) {
        return DARK_DECK;
      }
    }
  }
  return 0;
}

// Whether a place lies inside a ring of corners.
export function isInside(corners, x, z) {
  let isIn = false;
  let previous = corners[corners.length - 1];
  for (const corner of corners) {
    const isAcross = (corner[1] > z) !== (previous[1] > z);
    if (isAcross && x < ((previous[0] - corner[0]) * (z - corner[1])) / (previous[1] - corner[1]) + corner[0]) {
      isIn = !isIn;
    }
    previous = corner;
  }
  return isIn;
}

// Where the middle wall runs at a z (its x).
export function wallAt(z) {
  if (z < -7.4) {
    return -1.6;
  }
  if (z < -3.1) {
    return -1.6 + ((z + 7.4) / 4.3) * 1.6;
  }
  return 0;
}

// The heights of the hall: the white wall in the middle, its slanted windows, the long beam, the
// ledge round the outside and the dome, from pictures 01, 02 and 08 with fitted cameras.
export const WALL_WHITE = 3.4;
export const BEAM_BOTTOM = 6.2;
export const BEAM_TOP = 8;
export const LEDGE_BOTTOM = 5.3;
export const DOME_BOTTOM = 6.7;
export const DOME_TOP = 15.5;
export const DOME_RING = 8;

// How the shaft under each window opens out below: [shift in x, shift in z, reach in x, reach in z].
// In the raid they spread into wide ovals lined with dashes, so you see far along the basement.
export const WELLS = {
  1: [[-0.6, 0, 2.7, 2.4], [0, 0, 3, 3], [-2.4, -0.2, 4.2, 2.5], [0.2, 0, 3, 3]],
  2: [[0, 0, 1.9, 1.9], [0, 0, 2.2, 2.2], [0, 0, 2.2, 2.2], [0.5, -0.4, 2.7, 2.7]],
};

// The pale flange round a shaft's oval mouth: how wide it is, and how far above the ceiling it lies.
export const FLANGE_WIDTH = 0.35;
export const FLANGE_HEIGHT = 0.22;
const WELL_SIDE_STEPS = 3;

// The corners of a shaft at a share of its way down: eight straight sides at the window (0) and
// a smooth oval round the flange at the basement's ceiling (1).
export function wellCorners(place, index, share) {
  const mouth = wellMouth(place, index, FLANGE_WIDTH);
  const [x, z] = COLUMNS[place][index];
  const top = windowCorners(x, z, WINDOW_REACH);
  return mouth.map((low, spot) => {
    const side = Math.floor(spot / WELL_SIDE_STEPS);
    const along = (spot % WELL_SIDE_STEPS) / WELL_SIDE_STEPS;
    const next = top[(side + 1) % top.length];
    const high = [top[side][0] + (next[0] - top[side][0]) * along, top[side][1] + (next[1] - top[side][1]) * along];
    return [high[0] + (low[0] - high[0]) * share, high[1] + (low[1] - high[1]) * share];
  });
}

// The oval a shaft opens into below, `wider` metres out from its edge.
export function wellMouth(place, index, wider) {
  const [x, z] = COLUMNS[place][index];
  const [shiftX, shiftZ, reachX, reachZ] = WELLS[place][index];
  const count = 8 * WELL_SIDE_STEPS;
  const corners = [];
  for (let spot = 0; spot < count; spot += 1) {
    const angle = Math.PI / 8 + (spot * Math.PI * 2) / count;
    corners.push([x + shiftX + Math.cos(angle) * (reachX + wider), z + shiftZ + Math.sin(angle) * (reachZ + wider)]);
  }
  return corners;
}

// How far down its shaft the ground floor lies, for a window on a raised deck.
export function shareAtGround(deckHeight) {
  return deckHeight / (deckHeight - BASEMENT_CEILING - FLANGE_HEIGHT);
}

// The eight corners of the window round a column.
export function windowCorners(x, z, reach) {
  const corners = [];
  for (let index = 0; index < 8; index += 1) {
    const angle = Math.PI / 8 + (index * Math.PI) / 4;
    corners.push([x + (Math.cos(angle) * reach) / Math.cos(Math.PI / 8), z + (Math.sin(angle) * reach) / Math.cos(Math.PI / 8)]);
  }
  return corners;
}

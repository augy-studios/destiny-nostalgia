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
// a quarter turn is east). Each hangs flat on its column or wall. L4 sits south east on its column
// and not west as on the map, so that it and L5 can both be seen through their window.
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
  { x: 16.43, z: -10.75, turn: 0.7 },
  { x: 19, z: -13.9, turn: 0 },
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

// What Explore alone changes, because there one can really go down: the raid's own order of things in
// the basement's middle, and room for the stairs. The game never uses any of it.
export const WAY_DOWN = {
  // The openings in the hall's floor and the basement's ceiling: half the width, z from and to.
  hallOpening: { half: 1.36, north: 14.15, south: 16.95 },
  ceilingOpening: { half: 1.36, north: 11.82, south: 14.75 },
  // Pieces of the middle wall that would hang into the stairs, out of sight behind the slanting
  // slab: the z of the middle, the foot, the width and the height of each.
  wallCuts: [[14.23, 0, 0.16, 0.53], [14.39, 0, 0.16, 1.1], [14.55, 0, 0.16, 1.67], [14.705, 0, 0.15, 2.24], [14.85, 0, 0.14, 2.77], [15.31, 0, 0.78, 3.2]],
  skirtingEnd: 14.15,
  // The terminal stands before the pillar, facing the door from the stairs.
  pillar: [0, -2.5],
  terminal: { x: 0, y: BASEMENT_FLOOR, z: 0.8, turn: 0 },
  // The middle room that Explore builds (js/explore/rooms/crypt-security-middle.js): half its
  // width, z from and to. The game's own is longer (LONG_WALLS).
  middleRoom: { half: 7.1, north: -4.4, south: 6.6 },
  // More that throws shadow there: x, z, width and depth.
  blocks: [[0, 13, 5.9, 12.8], [-4.3, 6.4, 5.6, 0.4], [4.3, 6.4, 5.6, 0.4]],
  lamps: [
    { at: [0, -2.75, 5.3], colour: [2, 1.6, 1.75], reach: 2.6 },
    { at: [-2.6, -2.5, 2.6], colour: [1.5, 0.52, 0.46], reach: 4 },
    { at: [2.9, -2.5, 1.6], colour: [0.95, 0.62, 0.56], reach: 4 },
    { at: [4.9, -3.4, -2.6], colour: [0.3, 0.75, 0.72], reach: 3.4 },
    { at: [-5.2, -3.8, 1], colour: [0.6, 0.66, 1.15], reach: 2.6 },
    { at: [0.2, -3.6, 1.2], colour: [1.1, 0.85, 0.45], reach: 1.8 },
    { at: [0, -2.4, -6.6], colour: [0.5, 0.55, 0.75], reach: 4 },
  ],
};

// The corners that an opening adds to a floor's straight edge along x 0, for the plate on one side
// (-1 west, 1 east), from its south end to its north end.
export function openingCorners(side, { half, north, south }) {
  return [[0, south], [side * half, south], [side * half, north], [0, north]];
}

// The middle wall as a line of [x, z] places, and the two doorways in it.
export const WALL_LINE = [[-1.6, -22.4], [-1.6, -7.4], [0, -3.1], [0, 15.7]];
export const DOORWAYS = [[-1.6, -12.1], [0, 12]];

// The walls of the basement, after a map of it that players drew. A rounded path: each corner is
// x, z and how wide it bends, and the room lies to the right of the way walked.
function roundedPath(corners) {
  const path = [];
  corners.forEach(([x, z, bend = 0], index) => {
    if (bend === 0) {
      path.push([x, z]);
      return;
    }
    const before = corners[index - 1];
    const after = corners[index + 1];
    const into = [Math.sign(x - before[0]), Math.sign(z - before[1])];
    const onward = [Math.sign(after[0] - x), Math.sign(after[1] - z)];
    const count = Math.max(2, Math.ceil((bend * Math.PI) / 2 / 0.58));
    for (let step = 0; step <= count; step += 1) {
      const angle = (step / count) * (Math.PI / 2);
      const back = bend * (1 - Math.sin(angle));
      const ahead = bend * (1 - Math.cos(angle));
      path.push([x - into[0] * back + onward[0] * ahead, z - into[1] * back + onward[1] * ahead]);
    }
  });
  return path;
}

// The long walls between the middle and both halves: x of their middle, width, z from and to in the game.
export const LONG_WALLS = { x: 6.4, width: 1.4, north: -4.4, south: 9.2 };
// The south wall of both halves, and the north wall with the dead door in the middle.
export const SOUTH_BELOW = 9.9;
export const NORTH_BELOW = -17.9;
// West: past the bay under window 1, the narrower one under window 2, the thick block between D2
// and D3, the long room with D3 and D4, the round end that D5 hangs on, and the stepped north end.
export const DARK_WALLS = roundedPath([
  [-7.1, 6], [-7.1, SOUTH_BELOW, 1], [-15, SOUTH_BELOW, 1], [-15, 5.3, 1.3], [-19.95, 5.3, 1], [-19.95, -0.3, 1], [-11.85, -0.3, 1.3], [-11.85, -3.4, 1.3],
  [-19.95, -3.4, 1], [-19.95, -16, 1.1], [-7.45, -16, 0.9], [-7.45, -12, 1.45], [-4.55, -12, 1.45], [-4.55, -16], [-3.45, -16], [-3.45, -16.9], [-1.75, -16.9],
  [-1.75, NORTH_BELOW], [0, NORTH_BELOW],
]);
// East: the stepped north end, the round end beside the room with L4 and L5, and the outer wall.
export const LIGHT_WALLS = roundedPath([
  [0, NORTH_BELOW], [1.75, NORTH_BELOW], [1.75, -16.9], [3.55, -16.9], [3.55, -16], [5.1, -16], [5.1, -13.4], [6.95, -13.4], [6.95, -11.5, 1.05],
  [9.1, -11.5, 1.05], [9.1, -16], [16.75, -16], [16.75, -14.05, 0.9], [20.3, -14.05], [20.3, SOUTH_BELOW], [7.1, SOUTH_BELOW], [7.1, 6],
]);
// The three racks of fat pipes that come out of the outer wall in the east and part its bays:
// x of the tip, and z of the middle.
export const PIPE_RACKS = [[10.95, -7.8], [14.8, -2.45], [10.15, 3.5]];
export const RACK_WALL = 20.3;
// Blocks that stand free with round ends: x, z, width and depth. The first has dashes all round.
export const FREE_BLOCKS = [[-16.27, -9.9, 3.05, 6.4], [0, -9.3, 11.7, 1.7]];
// Thin round posts: x, z.
export const POSTS_BELOW = [[11.7, -1.6], [15.45, 1.95]];
export const NORTH_COLUMNS = [[-1.75, -11.1], [0, -11.1], [1.75, -11.1]];
// Doors that never open: x, z and the way each one faces.
export const DEAD_DOORS = [[0, NORTH_BELOW, 0], [20.3, 7.3, -QUARTER]];

// The outline of a free block, walked with the room on the right.
export function freeBlockPath([x, z, width, depth]) {
  const bend = Math.min(width, depth) / 2;
  const path = [];
  const count = Math.ceil((bend * Math.PI) / 2 / 0.58);
  for (const [signX, signZ, from] of [[1, -1, 0], [-1, -1, -1], [-1, 1, -2], [1, 1, -3]]) {
    for (let step = 0; step <= count; step += 1) {
      const angle = (from - step / count) * QUARTER;
      const place = [x + signX * (width / 2 - bend) + Math.cos(angle) * bend, z + signZ * (depth / 2 - bend) + Math.sin(angle) * bend];
      const last = path[path.length - 1];
      if (last === undefined || Math.hypot(last[0] - place[0], last[1] - place[1]) > 0.05) {
        path.push(place);
      }
    }
  }
  if (Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) < 0.05) {
    path.pop();
  }
  return path;
}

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
// All of them end short of the walls below.
export const WELLS = {
  1: [[-0.5, 0, 2.7, 2.2], [0, -0.35, 2.7, 2.35], [-2.4, -0.3, 4.2, 2.05], [0.1, 0, 2.8, 2.8]],
  2: [[0, 0, 1.9, 1.9], [0, 0, 1.95, 1.95], [0, 0, 2.05, 2.05], [0.4, -0.4, 2.7, 2.6]],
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

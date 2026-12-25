// Crypt Security: the basement under the hall (see crypt-security-scene.js). West lie the purple
// server rooms, walls of white dashes, black servers with red wires, glass boards with white
// drawings; east the grey green pipe rooms, with bends of glass full of sparks. In the middle
// stand the terminal and the flared pillar with the six fuse lights.

import { pick, roundRing } from "./crypt-security-scene-kit.js";
import { shadowBlock, shadowPost } from "./crypt-security-scene-light.js";
import { makeRandom, SHEET } from "./crypt-security-scene-paint.js";
import {
  BASEMENT_CEILING, BASEMENT_FLOOR, COLUMNS, DARK_WALLS, DEAD_DOORS, FREE_BLOCKS, freeBlockPath, LIGHT_WALLS, LONG_WALLS, NORTH_COLUMNS, openingCorners, outlinePoints, PANEL_HEIGHT,
  PANELS, PILLAR, PIPE_RACKS, POSTS_BELOW, RACK_WALL, SERVERS_BELOW, SOUTH_BELOW, TERMINALS, wellCorners, wellMouth,
} from "./crypt-security-scene-plan.js";
import { addBooth, addDashColumn, addFlange, addHose, addKeypad, addShaft, SLOTS } from "./crypt-security-scene-things.js";

const QUARTER = Math.PI / 2;
const FLOOR = BASEMENT_FLOOR;
const TOP = BASEMENT_CEILING;
const HEIGHT = TOP - FLOOR;

// Glass boards: x, z, turn, how big.
const BOARDS = [[-13.4, -8.6, 0.35, 1], [-8.9, -8.4, 1.1, 1], [-9.2, -1.4, 0.8, 1.05], [-14.1, 8.3, 0.9, 0.95], [-4.3, -6.6, -0.5, 1]];
// The vents on the ceiling, clear of the windows' shafts.
const VENTS = [
  [-18.4, -14.4], [-18.4, -11], [-9.3, -2.2], [-9.4, 1.6], [-13.4, 0.9], [-8.7, -8], [-5.4, -6.4], [-3.6, -13.6], [3.6, -13.6], [5.8, -6.2],
  [9, 1], [9.2, 7.2], [15.8, 7.4], [18.4, 7.4], [13.6, 0.7], [14.4, -5.2], [18, -5.2], [11, -13], [9, -9.4], [12.1, -10.4],
];
// Walls of dashes along the edge of the rooms, each a path with the room on its right.
const DASH_BANDS = [
  [[-19.95, -4.6], [-19.95, -14.7]],
  [[-13.3, -3.4], [-18.8, -3.4]],
  [[-18.8, -0.3], [-13.3, -0.3]],
  [[-19.95, 4.2], [-19.95, 0.8]],
  [[-8.3, SOUTH_BELOW], [-13.8, SOUTH_BELOW]],
  [[-18.6, -16], [-12.3, -16]],
  [[-7.45, -14.9], ...DARK_WALLS.filter(([x, z]) => { return x > -7.6 && x < -4.4 && z < -11.9 && z > -13.6; }), [-4.55, -14.9]],
];
// Glass pipe bends: the points they run through, how fat they are, and how far a dark pipe
// carries on from their level end.
const PIPES = [
  // By the first look at the light side: a small one beside the fat bends of the racks.
  { points: [[9.7, FLOOR + 0.5, 0.7], [9.7, -5, 0.7], [9.9, -4.6, 0.4], [10.3, -4.45, -0.1], [10.7, -4.45, -0.6]], radius: 0.34, run: 0.6 },
  { points: [[16.4, FLOOR + 0.5, 6.9], [16.4, -4.2, 6.9], [16.4, -3.2, 7.2], [16.4, -2.95, 8.1], [16.4, -2.95, 8.9]], radius: 0.7, run: 1 },
  { points: [[8.7, FLOOR + 0.5, 7.9], [8.7, -4.7, 7.9], [8.7, -4.2, 8.2], [8.7, -4.1, 8.7], [8.7, -4.1, 9.1]], radius: 0.4, run: 0.8 },
  { points: [[13.8, -2.1, -0.3], [13.8, -2.6, -0.3], [14, -3.3, -0.3], [14.7, -3.75, -0.3], [15.5, -3.85, -0.3]], radius: 0.34, run: 4.6 },
  { points: [[17.6, FLOOR + 0.5, -5.1], [17.6, -4.2, -5.1], [17.9, -3.2, -5.1], [18.7, -2.95, -5.1], [19.3, -2.95, -5.1]], radius: 0.7, run: 1 },
  { points: [[11.6, FLOOR + 0.5, -14.1], [11.6, -4.2, -14.1], [11.6, -3.2, -14.4], [11.6, -2.95, -15], [11.6, -2.95, -15.5]], radius: 0.6, run: 0.5 },
  { points: [[6, FLOOR + 0.5, -11.9], [6, -4.3, -11.9], [6, -3.3, -12.2], [6, -3, -12.7], [6, -3, -13]], radius: 0.5, run: 0.4 },
];

/* ---- Light ---- */

// `wayDown` is WAY_DOWN in Explore, whose middle room is another, and null in the game.
export function basementLight(wayDown = null) {
  const lamps = [
    // The dark rooms: white violet pools in the bays, and the glow of the dash walls.
    { at: [-18.2, TOP - 0.3, -14.2], colour: [0.72, 0.6, 0.92], reach: 5 },
    { at: [-18.9, -3.9, -9], colour: [0.44, 0.46, 0.9], reach: 4.4 },
    { at: [-13.2, -3.7, -9.4], colour: [0.42, 0.42, 0.8], reach: 4.4 },
    { at: [-15.6, -3.8, -4.4], colour: [0.4, 0.42, 0.85], reach: 4 },
    { at: [-8.3, -3.9, -13.6], colour: [0.36, 0.38, 0.8], reach: 3.6 },
    { at: [-9, TOP - 0.3, -2.4], colour: [0.6, 0.5, 0.8], reach: 5 },
    { at: [-15.4, -3.8, 0.4], colour: [0.4, 0.42, 0.85], reach: 4 },
    { at: [-9.2, -3.8, 3.4], colour: [0.44, 0.42, 0.8], reach: 4.6 },
    { at: [-12.6, TOP - 0.3, 8.9], colour: [0.6, 0.5, 0.78], reach: 4.4 },
    { at: [-4.6, TOP - 0.3, -7], colour: [0.5, 0.4, 0.62], reach: 4.6 },
    { at: [-2.8, TOP - 0.3, -14.4], colour: [0.7, 0.58, 0.84], reach: 5 },
    // The pipe rooms' green grey ceiling light, one lamp for each bay.
    { at: [3, TOP - 0.3, -14.2], colour: [0.32, 0.51, 0.61], reach: 5 },
    { at: [5.4, TOP - 0.3, -6.8], colour: [0.35, 0.67, 0.75], reach: 5 },
    { at: [11.4, TOP - 0.3, -12.8], colour: [0.32, 0.64, 0.71], reach: 5 },
    { at: [18.6, TOP - 0.3, -12.4], colour: [0.32, 0.64, 0.71], reach: 4 },
    { at: [14.6, TOP - 0.3, -5.2], colour: [0.35, 0.67, 0.75], reach: 5 },
    { at: [12.6, TOP - 0.3, 0.6], colour: [0.35, 0.67, 0.75], reach: 5 },
    { at: [16.8, TOP - 0.3, 7.6], colour: [0.43, 0.74, 0.78], reach: 5.4 },
    { at: [9, TOP - 0.3, 6.6], colour: [0.38, 0.67, 0.71], reach: 4.6 },
    // From low down, so the undersides of the vents and pipes stand out.
    { at: [9, FLOOR + 0.5, 1.6], colour: [0.24, 0.27, 0.25], reach: 5 },
    { at: [13.4, FLOOR + 0.5, -4.6], colour: [0.17, 0.2, 0.19], reach: 5 },
  ];
  if (wayDown === null) {
    lamps.push(
      { at: [0, TOP - 0.3, 8.4], colour: [0.07, 0.07, 0.1], reach: 5 },
      // The faint red wash on the west side of the pillar, and the light before the terminal.
      { at: [-3.6, -3, 5.4], colour: [0.34, 0.07, 0.05], reach: 3.2 },
      { at: [3.4, -3, 0.6], colour: [0.5, 0.34, 0.3], reach: 3.6 },
    );
  } else {
    lamps.push(...wayDown.lamps);
  }
  for (const [x, z] of COLUMNS[1]) {
    lamps.push({ at: [x, TOP + 0.3, z], colour: [1.3, 1.12, 1.7], reach: 4.4, down: true });
  }
  for (const [x, z] of COLUMNS[2]) {
    lamps.push({ at: [x, -3.4, z], colour: [0.72, 1.2, 1.36], reach: 4.4 });
  }
  const shadows = [...wallShadows(), ...middleShadows(wayDown)];
  for (const [x, z] of SERVERS_BELOW) {
    shadows.push(shadowBlock(x, z, 1.5, 1.5, FLOOR, TOP, 0));
  }
  for (const [x, z] of COLUMNS[2]) {
    shadows.push(shadowPost(x, z, 0.82, FLOOR, TOP));
  }
  for (const pipe of PIPES) {
    const foot = pipe.points.find((point) => { return point[1] <= FLOOR + 0.5; });
    if (foot !== undefined) {
      shadows.push(shadowPost(foot[0], foot[2], pipe.radius + 0.15, FLOOR, FLOOR + 1.6));
    }
  }
  function skyAt(x, y, z, normalY) {
    const up = 0.7 + 0.3 * normalY;
    if (x < 0) {
      return [0.034 * up, 0.026 * up, 0.044 * up];
    }
    return [0.017 * up, 0.031 * up, 0.035 * up];
  }
  return { lamps, shadows, skyAt };
}

// The walls and blocks that part the bays, as things that throw shadow.
function wallShadows() {
  const { x, width, north, south } = LONG_WALLS;
  const shadows = [
    shadowBlock(-x, (north + south) / 2, width, south - north, FLOOR, TOP, 0),
    shadowBlock(x, (north + south) / 2, 0.5, south - north, FLOOR, TOP, 0),
    // The thick block between D2 and D3, the corner by window 2 and the round end that D5 hangs on.
    shadowBlock(-15.9, -1.85, 8.1, 3, FLOOR, TOP, 0),
    shadowBlock(-17.5, 7.7, 5, 4.8, FLOOR, TOP, 0),
    shadowBlock(-6, -14.7, 2.8, 5.2, FLOOR, TOP, 0),
    // The round end in the north of the light half, and the wall of L5.
    shadowBlock(8.02, -13.8, 2, 4.4, FLOOR, TOP, 0),
    shadowBlock(18.6, -15, 3.5, 1.8, FLOOR, TOP, 0),
  ];
  for (const [blockX, blockZ, wide, deep] of FREE_BLOCKS) {
    shadows.push(shadowBlock(blockX, blockZ, wide - 0.4, deep - 0.4, FLOOR, TOP, 0));
  }
  for (const [tip, z] of PIPE_RACKS) {
    shadows.push(shadowBlock((tip + 1.6 + RACK_WALL) / 2, z, RACK_WALL - tip - 1.6, 0.5, FLOOR, TOP, 0));
    shadows.push(shadowPost(tip + 0.9, z, 0.85, FLOOR, TOP));
  }
  return shadows;
}

// What throws shadow in the middle of the basement.
function middleShadows(wayDown) {
  if (wayDown === null) {
    return [shadowPost(PILLAR[0], PILLAR[1], 1.2, FLOOR, TOP)];
  }
  const blocks = wayDown.blocks.map(([x, z, width, depth]) => { return shadowBlock(x, z, width, depth, FLOOR, TOP, 0); });
  return [shadowPost(wayDown.pillar[0], wayDown.pillar[1], 1.2, FLOOR, TOP), ...blocks];
}

/* ---- The shell ---- */

// The corners of the ceiling: those of the floor, and in Explore the stairs' opening in its edge
// along the middle. The west half's corners close with that edge; in the east it's the last but one.
function ceilingCorners(corners, side, wayDown) {
  if (wayDown === null) {
    return corners;
  }
  const opening = openingCorners(side, wayDown.ceilingOpening);
  if (side < 0) {
    return [...corners, ...opening.reverse()];
  }
  return [...corners.slice(0, -1), ...opening, ...corners.slice(-1)];
}

// `wayDown` is WAY_DOWN in Explore, where stairs come through the ceiling, and null in the game.
function addShell(model, place, wayDown) {
  const isEast = place === 2;
  const side = pick(isEast, 1, -1);
  const outline = outlinePoints(3, 12).filter((point) => { return point[0] * side > 0; });
  const holes = COLUMNS[place].map((column, index) => { return wellMouth(place, index, 0); });
  let corners = [...outline, [0, 19.35], [0, -19.35]];
  let path = [[0, -19.35], ...outline, [0, 19.35]];
  if (!isEast) {
    corners = [[0, 19.35], ...outline, [0, -19.35]];
    path = corners;
  }
  model.use({ map: "floor", mode: "ground", colour: pick(isEast, "#7d8389", "#a693b4"), metres: 8 });
  model.plate(corners, FLOOR);
  model.use({ map: "metal", colour: pick(isEast, "#6f7a7a", "#665a6d"), metres: 6 });
  model.plate(ceilingCorners(corners, side, wayDown), TOP, { holes, isDown: true });
  // Behind the rooms: a plain wall round it all.
  model.use({ map: "plain", colour: "#1d1a20" });
  model.sweep(path, [[0, FLOOR], [0, TOP]]);
  addEdge(model, isEast, wayDown);
  for (const block of FREE_BLOCKS) {
    if (block[0] * side > 0) {
      addWall(model, freeBlockPath(block), "#64546f", "#857a82", true);
    }
  }
  for (const [x, z, turn] of DEAD_DOORS) {
    if (x * side > 0 || (x === 0 && isEast)) {
      addDeadDoor(model, x, z, turn, pick(isEast, "#7d8a88", "#7c6a86"));
    }
  }
}

// The walls round the rooms of one half.
function addEdge(model, isEast, wayDown) {
  let path = pick(isEast, LIGHT_WALLS, DARK_WALLS);
  if (wayDown === null) {
    // In the game the long walls reach further south, right up to the corner.
    path = path.filter(([x, z]) => { return Math.abs(x) !== LONG_WALLS.x + LONG_WALLS.width / 2 || z !== 6; });
  }
  addWall(model, path, pick(isEast, "#7f8f8e", "#7d6c87"), pick(isEast, "#59605c", "#8d7f88"), false);
}

// A wall along a path with the room on its right: a foot, plain panels and a ribbed moulding.
function addWall(model, path, colour, trim, isClosed) {
  model.use({ map: "metal", colour });
  model.sweep(path, [[0.12, FLOOR], [0.1, FLOOR + 0.3], [0, FLOOR + 0.34], [0, TOP]], { largest: 1.4, isClosed });
  addCornice(model, path, trim, isClosed);
}

// White dashes along a wall, round its bends too, between two dark rails.
function addDashBand(model, path, isClosed = false) {
  model.use({ map: "metal", colour: "#2a222e" });
  model.sweep(path, [[0.12, FLOOR + 0.02], [0.13, FLOOR + 0.18], [0.03, FLOOR + 0.18]], { isClosed, largest: 3 });
  model.sweep(path, [[0.03, FLOOR + 2.64], [0.08, FLOOR + 2.64], [0.08, FLOOR + 2.76], [0.01, FLOOR + 2.76]], { isClosed, largest: 3 });
  model.sweep(path, [[0.03, FLOOR + 1.38], [0.06, FLOOR + 1.39], [0.06, FLOOR + 1.44], [0.03, FLOOR + 1.45]], { isClosed, largest: 3 });
  model.use({ map: "dashWall", colour: "#ffffff", glow: 0.95, metres: 2.46 });
  model.sweep(path, [[0.11, 0], [0.035, 0.17], [0.035, 2.46]], { isClosed, largest: 1.6, y: FLOOR + 0.18 });
  // Its glow, every three metres or so.
  for (let index = 0; index < path.length - 1; index += 1) {
    const [fromX, fromZ] = path[index];
    const [toX, toZ] = path[index + 1];
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    if (length > 1.2) {
      const count = Math.max(1, Math.round(length / 3));
      for (let part = 0; part < count; part += 1) {
        const share = (part + 0.5) / count;
        model.halo(fromX + (toX - fromX) * share - ((toZ - fromZ) / length) * 0.4, FLOOR + 1.4, fromZ + (toZ - fromZ) * share + ((toX - fromX) / length) * 0.4, 4.4, "#8c9cff", 0.06);
      }
    }
  }
}

// A round door that never opens, with a lamp bar over it.
function addDeadDoor(model, x, z, turn, colour) {
  const aheadX = Math.sin(turn);
  const aheadZ = Math.cos(turn);
  model.at(x + aheadX * 0.04, FLOOR + 1.42, z + aheadZ * 0.04, turn);
  model.use({ map: "metal", colour });
  model.block(0, -1.42, -0.1, 3.3, 2.98, 0.2, { corner: 0.05, bevel: 0.06 });
  model.use({ map: "metal", colour: "#8d8788" });
  model.block(0, -1.34, 0.02, 2.72, 2.72, 0.16, { corner: 0.05, bevel: 0.05 });
  model.use({ map: "sheet", colour: "#d8d0d2", glow: 0.1 });
  model.decal("vault", 0, 0.02, 0.11, 2.62, 2.66, 0.6);
  model.use({ map: "plain", colour: "#ffeef4", glow: 1.6 });
  model.block(0, 1.62, 0.14, 0.9, 0.05, 0.06, { corner: 0.01 });
  model.at(0, 0, 0);
  model.halo(x + aheadX * 0.4, FLOOR + 3.05, z + aheadZ * 0.4, 1.8, "#ffdfe8", 0.12, { wide: 1.6 });
}

// A moulding under the ceiling: two steps and a row of ribs.
export function addCornice(model, path, colour, isClosed) {
  model.use({ map: "metal", colour });
  model.sweep(path, [[0, TOP - 0.95], [0.16, TOP - 0.92], [0.16, TOP - 0.76], [0.3, TOP - 0.7], [0.36, TOP - 0.2], [0.5, TOP - 0.14], [0.5, TOP]], { isClosed, largest: 1.6 });
  const places = pick(isClosed, [...path, path[0]], path);
  for (let index = 0; index < places.length - 1; index += 1) {
    const [fromX, fromZ] = places[index];
    const [toX, toZ] = places[index + 1];
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    const count = Math.floor(length / 0.55);
    if (count > 0) {
      model.at((fromX + toX) / 2, TOP - 0.66, (fromZ + toZ) / 2, Math.atan2(-(toZ - fromZ), toX - fromX) + Math.PI);
      for (let part = 0; part < count; part += 1) {
        const across = ((part + 0.5) / count - 0.5) * length;
        model.quad([across - 0.05, 0, -0.37], [across + 0.05, 0, -0.37], [across + 0.05, 0.42, -0.41], [across - 0.05, 0.42, -0.41], { largest: 5 });
        model.quad([across + 0.05, 0, -0.37], [across + 0.05, 0, -0.3], [across + 0.05, 0.42, -0.34], [across + 0.05, 0.42, -0.41], { largest: 5 });
      }
    }
  }
  model.at(0, 0, 0);
}

// A block of rooms: rounded purple walls all round, dashes on the sides asked for, and a moulding.
export function addRoomBlock(model, x, z, width, depth, turn, dashSides, colour) {
  model.at(x, FLOOR, z, turn);
  model.use({ map: "metal", colour });
  model.block(0, 0, 0, width, HEIGHT, depth, { corner: 0.55, bevel: 0, steps: 5, largest: 0.9 });
  model.use({ map: "plain", colour: "#1b151d" });
  model.block(0, 0, 0, width + 0.06, 0.14, depth + 0.06, { corner: 0.58, bevel: 0.03, steps: 5 });
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const corners = [];
  for (const [signX, signZ, from] of [[1, -1, -1], [1, 1, 0], [-1, 1, 1], [-1, -1, 2]]) {
    for (let index = 0; index <= 3; index += 1) {
      const angle = (from + index / 3) * QUARTER;
      const localX = signX * (width / 2 - 0.55) + Math.cos(angle) * 0.55;
      const localZ = signZ * (depth / 2 - 0.55) + Math.sin(angle) * 0.55;
      corners.push([x + localX * cos + localZ * sin, z - localX * sin + localZ * cos]);
    }
  }
  model.at(0, 0, 0);
  // The moulding stands out from the block, which is the left of a clockwise walk.
  addCornice(model, [...corners].reverse(), "#8d7f88", true);
  for (const [side, reach] of dashSides) {
    const isAcross = side % 2 === 0;
    const half = pick(isAcross, depth, width) / 2;
    const wide = pick(isAcross, width, depth) - 1.3;
    addDashWall(model, x, z, turn + side * QUARTER, half + 0.02, wide, reach);
  }
}

// A wall of white dashes in a dark frame, `out` in front of x, z.
function addDashWall(model, x, z, turn, out, width, height) {
  model.at(x, FLOOR, z, turn);
  model.use({ map: "metal", colour: "#2a222e" });
  model.block(0, 0.1, out - 0.03, width + 0.24, height + 0.16, 0.08, { corner: 0.03 });
  const across = Math.max(1, Math.round(width / 2.4));
  model.use({ map: "dashWall", colour: "#ffffff", glow: 0.95 });
  model.quad([-width / 2, 0.18, out + 0.03], [width / 2, 0.18, out + 0.03], [width / 2, 0.18 + height, out + 0.03], [-width / 2, 0.18 + height, out + 0.03], { cell: [0, 0, across, 1], largest: 1.5 });
  model.use({ map: "metal", colour: "#2a222e" });
  model.block(0, 0.18 + height * 0.5, out + 0.02, width, 0.07, 0.05, { corner: 0.01 });
  model.at(0, 0, 0);
  const count = Math.max(1, Math.round(width / 3));
  for (let part = 0; part < count; part += 1) {
    const shift = ((part + 0.5) / count - 0.5) * width;
    model.halo(x + Math.sin(turn) * (out + 0.4) + Math.cos(turn) * shift, FLOOR + height * 0.55, z + Math.cos(turn) * (out + 0.4) - Math.sin(turn) * shift, 4.4, "#8c9cff", 0.06);
  }
}

/* ---- The dark half ---- */

// An upright glass board with white line drawings, on white feet.
function addBoard(model, x, z, turn, size) {
  model.at(x, FLOOR, z, turn);
  const wide = 1.24 * size;
  const tall = 2.36 * size;
  model.use({ map: "plain", mode: "blend", colour: "#1b1822", alpha: 0.5 });
  model.quad([-wide / 2, 0.3, 0], [wide / 2, 0.3, 0], [wide / 2, 0.3 + tall, 0], [-wide / 2, 0.3 + tall, 0]);
  model.use({ map: "sheet", mode: "blend", colour: "#ffffff", glow: 0.62 });
  model.decal("board", 0, 0.3 + tall / 2, 0.012, wide * 0.97, tall * 0.98);
  model.use({ map: "metal", colour: "#c9c2d2" });
  for (const side of [-1, 1]) {
    model.block(side * wide * 0.56, 0.05, 0, 0.06, 1.35, 0.09, { corner: 0.03 });
    model.block(side * wide * 0.56, 0, 0, 0.14, 0.06, 0.78, { corner: 0.06, bevel: 0.02, steps: 2 });
  }
  model.use({ map: "metal", colour: "#3b3444" });
  model.block(0, 0.1, 0, wide * 0.8, 0.2, 0.24, { corner: 0.04, bevel: 0.03 });
  model.bar([-wide * 0.52, 0.32 + tall, 0], [wide * 0.52, 0.32 + tall, 0], 0.03);
  model.at(0, 0, 0);
}

function addDarkHalf(model) {
  for (const path of DASH_BANDS) {
    addDashBand(model, path);
  }
  addDashBand(model, freeBlockPath(FREE_BLOCKS[0]), true);
  SERVERS_BELOW.forEach(([x, z], index) => {
    // The red wires face the side a keypad hangs on.
    const turn = [QUARTER, 0, QUARTER, 0, QUARTER][index];
    addDashColumn(model, x, FLOOR + 0.12, z, HEIGHT - 0.3, turn);
    model.at(x, FLOOR, z);
    model.use({ map: "metal", colour: "#5b4c68" });
    // The floor sweeps up to it all round.
    model.loft([[2.6, 0.002], [2.2, 0.03], [1.94, 0.11], [1.8, 0.3]].map(([wide, height]) => {
      return roundRing(0, 0, height, wide, wide, 0.3, 4).map(([across, along, up]) => { return [across, up, -along]; });
    }));
    model.at(0, 0, 0);
  });
  for (const [x, z, turn, size] of BOARDS) {
    addBoard(model, x, z, turn, size);
  }
  // Red cables under the ceiling.
  for (let line = 0; line < 5; line += 1) {
    const shift = line * 0.16;
    addHose(model, [[-7.85 - shift, TOP - 0.16, 9.2], [-7.85 - shift, TOP - 0.14, 2], [-7.85 - shift, TOP - 0.16, -3.6], [-7.2 - shift, TOP - 0.14, -6.4], [-6.4 - shift, TOP - 0.16, -8.4], [-6.4 - shift, TOP - 0.14, -11.2]], 0.05, "#a3303a");
  }
  // A lit line and joints along the floor.
  model.use({ map: "plain", colour: "#cbbfe6", glow: 0.5 });
  model.block(-14.2, FLOOR, -5.6, 0.05, 0.03, 3.6);
  model.use({ map: "plain", colour: "#9b8fb8", glow: 0.16 });
  model.block(-14.5, FLOOR, -11, 0.035, 0.012, 9.6);
  model.block(-10.9, FLOOR, 1.4, 0.035, 0.012, 16);
}

/* ---- The light half ---- */

function addPipe(model, pipe, index) {
  const { points, radius, run } = pipe;
  model.use({ map: "none", mode: "spark", colour: pick(index % 3 === 1, "#2f62d8", "#4486b4"), alpha: 0.1, glow: 0.8, metres: radius * 2.4 });
  model.tube(points, radius, { sides: 22, pieces: 22 });
  // Ribbed dark collars at both ends, and a dark pipe that carries on.
  function collar(end, before) {
    const ahead = [end[0] - before[0], end[1] - before[1], end[2] - before[2]];
    const length = Math.hypot(ahead[0], ahead[1], ahead[2]);
    function along(distance) {
      return [0, 1, 2].map((part) => { return end[part] + (ahead[part] / length) * distance; });
    }
    model.use({ map: "metal", colour: "#5f5a52", metres: 3 });
    model.tube([along(-0.42), along(0.08), along(0.55)], radius * 1.1, { sides: 22, isStraight: true });
    model.use({ map: "metal", colour: "#857f74", metres: 3 });
    for (const shift of [-0.4, -0.12, 0.3]) {
      model.tube([along(shift), along(shift + 0.035), along(shift + 0.1), along(shift + 0.13)], (share) => { return radius * pick(share > 0.1 && share < 0.9, 1.2, 1.08); }, { sides: 22, isStraight: true });
    }
    if (Math.abs(ahead[1]) < length * 0.5) {
      model.use({ map: "metal", colour: "#4e4b45", metres: 3 });
      model.tube([along(0.5), along(0.5 + run)], radius * 0.98, { sides: 20, isStraight: true });
      for (let shift = 1.6; shift < run; shift += 1.6) {
        model.tube([along(shift), along(shift + 0.12)], radius * 1.06, { sides: 20, isStraight: true });
      }
    }
  }
  const last = points.length - 1;
  collar(points[0], points[1]);
  collar(points[last], points[last - 1]);
  const foot = pick(points[0][1] < points[last][1], points[0], points[last]);
  // One that comes down from the ceiling has no foot.
  if (foot[1] > FLOOR + 0.5) {
    return;
  }
  model.at(foot[0], FLOOR, foot[2]);
  model.use({ map: "metal", colour: "#4a4640" });
  model.lathe(0, 0, 0, [[radius * 1.5, 0], [radius * 1.46, 0.07], [radius * 1.28, 0.1], [radius * 1.24, 0.5], [radius * 1.3, 0.54], [radius * 1.3, 0.62], [radius * 1.1, 0.64]], { segments: 26 });
  model.at(0, 0, 0);
}

// A rack that parts two bays: a fat pipe out of the outer wall that ends in a glass bend down to
// the floor, another under it with a long piece of glass, and low trusses before that on each side.
function addPipeRack(model, tip, z, index) {
  const radius = 0.86;
  const foot = tip + radius + 0.05;
  const high = TOP - 1.08;
  const start = foot + 2.1;
  const truss = FLOOR + 1.62;
  addPipe(model, { points: [[foot, FLOOR + 0.5, z], [foot, high - 1.1, z], [foot + 0.32, high - 0.34, z], [foot + 1.1, high, z], [foot + 1.75, high, z]], radius, run: RACK_WALL - foot - 2 }, index);
  model.use({ map: "metal", colour: "#7b7a70", metres: 2.6 });
  model.tube([[foot + 1.5, FLOOR + 0.86, z], [RACK_WALL, FLOOR + 0.86, z]], 0.58, { sides: 20, isStraight: true });
  model.use({ map: "metal", colour: "#4e4b45" });
  for (let x = foot + 1.5; x < RACK_WALL; x += 2.1) {
    model.tube([[x, FLOOR + 0.86, z], [x + 0.16, FLOOR + 0.86, z]], 0.63, { sides: 20, isStraight: true });
  }
  // Lengths of glass full of sparks in both.
  model.use({ map: "none", mode: "spark", colour: "#4486b4", alpha: 0.3, glow: 1, metres: 1.6 });
  model.tube([[start + 0.4, FLOOR + 0.86, z], [(start + RACK_WALL) / 2 + 0.6, FLOOR + 0.86, z]], 0.61, { sides: 20, isStraight: true });
  model.tube([[RACK_WALL - 2.6, high, z], [RACK_WALL - 1.2, high, z]], radius + 0.03, { sides: 22, isStraight: true });
  // The dark between the pipes, so one doesn't look from bay to bay.
  model.use({ map: "metal", colour: "#39403f" });
  model.block((start + RACK_WALL) / 2, FLOOR, z, RACK_WALL - start, HEIGHT, 0.14, { corner: 0 });
  const count = Math.max(2, Math.round((RACK_WALL - start) / 2.3));
  const reach = (RACK_WALL - start) / count;
  model.use({ map: "metal", colour: "#2c3130" });
  for (const side of [-0.94, 0.94]) {
    for (const y of [FLOOR + 0.1, truss]) {
      model.bar([start - 0.3, y, z + side], [RACK_WALL, y, z + side], 0.18, 0.2);
    }
    for (let part = 0; part <= count; part += 1) {
      model.bar([start + part * reach, FLOOR, z + side], [start + part * reach, truss, z + side], 0.13, 0.16);
    }
    for (let part = 0; part < count; part += 1) {
      const isRising = part % 2 === 0;
      model.bar([start + (part + Number(!isRising)) * reach, FLOOR + 0.1, z + side], [start + (part + Number(isRising)) * reach, truss, z + side], 0.14, 0.16);
    }
    // Its end leans in over the bend, and one post in the middle goes up to the ceiling.
    model.bar([start - 0.3, truss, z + side], [start - 1, FLOOR + 0.1, z + side], 0.14, 0.18);
    model.bar([(start + RACK_WALL) / 2, truss, z + side], [(start + RACK_WALL) / 2, TOP, z + side], 0.16, 0.2);
  }
  // The clamps that hold the upper pipe.
  for (const x of [start + 0.5, RACK_WALL - 0.5]) {
    model.block(x, high + 0.55, z, 0.34, TOP - high - 0.55, 1.7, { corner: 0.05, bevel: 0.04 });
  }
}

// A machine on the wall: a ribbed box between two short glass tubes.
function addMachine(model, x, z, turn) {
  model.at(x, FLOOR, z, turn);
  model.use({ map: "metal", colour: "#6a675d" });
  model.block(0, 1.5, 0, 2.4, 0.75, 0.8, { corner: 0.12, bevel: 0.08, steps: 2 });
  model.use({ map: "metal", colour: "#403f3a" });
  for (let index = 0; index < 9; index += 1) {
    model.block(-0.96 + index * 0.24, 1.46, 0, 0.09, 0.84, 0.88, { corner: 0.02 });
  }
  for (const side of [-1, 1]) {
    model.lathe(side * 1.4, 0, 0, [[0.34, 0], [0.3, 0.1], [0.3, 2.4], [0.36, 2.5], [0.36, 3], [0.26, 3.1], [0.26, 3.6]], { segments: 14 });
  }
  model.use({ map: "none", mode: "spark", colour: "#55aeca", alpha: 0.35, glow: 1, metres: 1 });
  model.tube([[-1.2, 1, 0], [0, 1, 0.1], [1.2, 1, 0]], 0.24, { sides: 14 });
  model.at(0, 0, 0);
}

function addLightHalf(model, wayDown) {
  for (const [x, z] of COLUMNS[2]) {
    // The glowing columns, right under the ones upstairs.
    model.at(x, FLOOR, z);
    model.use({ map: "metal", colour: "#4a4c48" });
    model.lathe(0, 0, 0, [[1.02, 0], [1.02, 0.14], [0.92, 0.18], [0.92, 0.42], [1, 0.46], [0.98, 0.56], [0.82, 0.58]], { segments: 26 });
    model.use({ map: "none", mode: "spark", colour: "#a5dbf4", alpha: 0.6, glow: 0.62, metres: 2.4 });
    model.lathe(0, 0, 0, [[0.81, 0.56], [0.81, HEIGHT - 0.2]], { segments: 28, around: 2 });
    model.use({ map: "metal", colour: "#9fb4b4" });
    model.lathe(0, 0, 0, [[0.82, HEIGHT - 0.3], [0.94, HEIGHT - 0.24], [1.02, HEIGHT - 0.05], [0.8, HEIGHT + 0.02]], { segments: 28 });
    model.at(0, 0, 0);
    model.halo(x, FLOOR + 1.8, z, 6, "#8ad4ea", 0.14, { wide: 0.9 });
  }
  PIPES.forEach((pipe, index) => {
    addPipe(model, pipe, index);
  });
  PIPE_RACKS.forEach(([tip, z], index) => {
    addPipeRack(model, tip, z, index * 2);
  });
  for (const [x, z] of POSTS_BELOW) {
    addPost(model, x, z, 0.42, "#59605c");
  }
  addMachine(model, 14.4, -15.5, 0);
  addMachine(model, 12.6, 9.4, Math.PI);
  // Dark pipes along the outer wall of each bay.
  for (const [from, to] of [[-13.9, -8.9], [-6.7, -3.6], [-1.3, 2.4], [4.6, 5.6], [9, 9.8]]) {
    model.use({ map: "metal", colour: "#6a675d", metres: 3 });
    model.tube([[19.98, -2.95, from], [19.98, -2.95, to]], 0.26, { sides: 14, isStraight: true });
    model.use({ map: "metal", colour: "#4d4a43", metres: 3 });
    model.tube([[20.05, -3.65, from], [20.05, -3.65, to]], 0.18, { sides: 12, isStraight: true });
  }
  // Grates in the floor, and ribbed hoses.
  for (const [x, z, width, depth] of [[12.6, 8.2, 4, 2], [14.2, -5.2, 4, 2], [12.8, 0.6, 5, 2], [12.4, -12.4, 3, 3], [5.6, -7.6, 2, 3]]) {
    model.use({ map: "metal", colour: "#5b625f" });
    model.at(x, FLOOR, z);
    model.block(0, 0, 0, width + 0.24, 0.035, depth + 0.24, { corner: 0.05 });
    model.use({ map: "sheet", colour: "#c3ccc6" });
    for (let column = 0; column < width; column += 1) {
      for (let row = 0; row < depth; row += 1) {
        const left = column - width / 2;
        const back = row - depth / 2;
        model.quad([left, 0.04, back + 1], [left + 1, 0.04, back + 1], [left + 1, 0.04, back], [left, 0.04, back], { cell: SHEET.grate });
      }
    }
    model.at(0, 0, 0);
  }
  const low = FLOOR + 0.08;
  addRibbedHose(model, [[8.2, low, 5.6], [9.2, low, 6.6], [10.4, low, 7.6], [11.6, low, 8], [13.6, low, 6.9], [15.2, low, 5.6]]);
  addRibbedHose(model, [[7.6, low, -0.6], [8.6, low, 0.6], [8.2, low, 2], [9.4, low, 2.2], [11.6, low, 1.6], [13.4, low, 2], [16, low, 1]]);
  addRibbedHose(model, [[19.6, low, -5.8], [16.6, low, -6.2], [14.6, low, -4.6], [12.4, low, -5.6], [10, low, -5.8], [7.6, low, -6.6]]);
  addRibbedHose(model, [[13.2, low, -10.2], [12.6, low, -11.6], [13.6, low, -13], [12.8, low, -14.6], [14.4, low, -15.2]]);
  if (wayDown === null) {
    addRibbedHose(model, [[1.8, low, 1], [3.2, low, 2.4], [2.6, low, 4.4], [4.4, low, 6.4], [3.6, low, 8.6]]);
  }
}

// A plain round post from the floor to the ceiling.
function addPost(model, x, z, radius, colour) {
  model.at(x, FLOOR, z);
  model.use({ map: "metal", colour });
  model.lathe(0, 0, 0, [[radius + 0.1, 0], [radius + 0.1, 0.16], [radius, 0.2], [radius, HEIGHT - 0.5], [radius + 0.08, HEIGHT - 0.46], [radius + 0.12, HEIGHT]], { segments: 22 });
  model.at(0, 0, 0);
}

export function addRibbedHose(model, points, colour = "#8a877c") {
  model.use({ map: "metal", colour, metres: 2 });
  model.tube(points, (share) => {
    return 0.075 + pick(Math.floor(share * 90) % 2 === 0, 0.016, 0);
  }, { sides: 7, pieces: 90 });
}

/* ---- The middle: walls, ceiling vents and the pillar ---- */

// The long walls on both sides of the middle: west dashes on both faces, east the pipes.
export function addLongWalls(model, north, south) {
  const { x, width } = LONG_WALLS;
  addRoomBlock(model, -x, (north + south) / 2, width, south - north, 0, [[1, 2.6], [-1, 2.6]], "#6b557a");
  addPipeSide(model, x, north, south);
}

// The lattice in the east: dark beams on both sides of two fat pipes.
function addPipeSide(model, x, north, south) {
  // The dark between them, to be seen from both sides, with a finger between the two.
  model.use({ map: "metal", colour: "#4a3b38" });
  const [east, west] = [x + 0.02, x - 0.02];
  model.quad([east, FLOOR, south], [east, FLOOR, north], [east, TOP, north], [east, TOP, south], { largest: 0.9 });
  model.quad([west, FLOOR, north], [west, FLOOR, south], [west, TOP, south], [west, TOP, north], { largest: 0.9 });
  const windows = [[-2.1, -0.9], [2, 3.2]];
  [FLOOR + 0.98, FLOOR + 2.14].forEach((y, index) => {
    model.use({ map: "metal", colour: "#a56a52", metres: 2.6 });
    model.tube([[x, y, north + 0.05], [x, y, south]], 0.47, { sides: 26, isStraight: true });
    for (const z of [-3.6, -0.6, 0.9, 3.4, 5.4]) {
      model.use({ map: "metal", colour: "#7c4c3c" });
      model.tube([[x, y, z], [x, y, z + 0.18]], 0.51, { sides: 26, isStraight: true });
    }
    // A length of glass full of sparks in each.
    const [from, to] = windows[index];
    model.use({ map: "none", mode: "spark", colour: "#4486b4", alpha: 0.32, glow: 1, metres: 1.4 });
    model.tube([[x, y, from], [x, y, to]], 0.5, { sides: 22, isStraight: true });
  });
  for (const side of [-1, 1]) {
    const front = x + side * 0.62;
    model.use({ map: "metal", colour: "#2a2526" });
    for (const y of [FLOOR + 0.14, FLOOR + 1.56, TOP - 0.62]) {
      model.bar([front, y, north], [front, y, south], 0.14, 0.18);
    }
    const count = Math.round((south - north) / 2.2);
    const reach = (south - north) / count;
    for (let part = 0; part <= count; part += 1) {
      model.bar([front, FLOOR, north + part * reach], [front, TOP, north + part * reach], 0.14, 0.18);
    }
    for (let part = 0; part < count; part += 1) {
      const start = north + part * reach;
      const isRising = part % 2 === 0;
      const lowZ = start + reach * Number(!isRising);
      const highZ = start + reach * Number(isRising);
      model.bar([front, FLOOR + 0.14, lowZ], [front, FLOOR + 1.56, highZ], 0.1, 0.13);
      model.bar([front, FLOOR + 1.56, highZ], [front, TOP - 0.62, lowZ], 0.1, 0.13);
    }
  }
  model.use({ map: "metal", colour: "#5d5650" });
  model.block(x, TOP - 0.55, (north + south) / 2, 1.4, 0.55, south - north, { corner: 0.04, bevel: 0.03 });
}

// The oblong wall behind the pillar and the three round columns behind that.
export function addNorthEnd(model) {
  const path = freeBlockPath(FREE_BLOCKS[1]);
  addWall(model, path, "#5f5562", "#7f7674", true);
  addDashBand(model, path.filter(([x]) => { return x < -4.95; }));
  for (const [x, z] of NORTH_COLUMNS) {
    addPost(model, x, z, 0.6, "#6d6470");
  }
}

// A ceiling vent like stacked plates, 2.6 m wide.
function addVent(model, x, z) {
  model.at(x, TOP, z);
  model.use({ map: "metal", colour: pick(x < 0, "#8a7d86", "#a8a29a"), metres: 3 });
  const outline = [[0, -0.44], [0.44, -0.44], [0.5, -0.4], [0.5, -0.32], [0.66, -0.31], [0.74, -0.26], [0.72, -0.2], [1.06, -0.18], [1.24, -0.12], [1.3, -0.05], [1.2, 0]];
  model.lathe(0, 0, 0, outline, { segments: 28 });
  model.use({ map: "plain", colour: "#1d1a1c" });
  for (let index = 0; index < 7; index += 1) {
    model.block(-0.24 + index * 0.08, -0.45, 0, 0.03, 0.02, 0.5 - Math.abs(index - 3) * 0.08);
  }
  for (let index = 0; index < 10; index += 1) {
    const angle = (index * Math.PI) / 5;
    model.at(x + Math.sin(angle) * 0.92, TOP - 0.2, z + Math.cos(angle) * 0.92, angle);
    model.block(0, 0, 0, 0.12, 0.02, 0.2, { corner: 0.02 });
  }
  model.at(0, 0, 0);
  model.halo(x, TOP - 0.1, z, 2.6, "#ffffff", 1, { mode: "fire", wide: 0.8 });
}

// The pillar spreads out under the ceiling, and six pointed niches sit in its sloping side:
// dark left, middle, right and then light left, middle, right, as seen from the south.
export const LAMP_ANGLES = [-0.94, -0.58, -0.22, 0.22, 0.58, 0.94];
export const LAMP_HEIGHT = -3.55;
const PILLAR_LEAN = 0.42;
const PILLAR_REACH = 1.62;

function addPillar(model, [pillarX, pillarZ]) {
  model.at(pillarX, FLOOR, pillarZ);
  model.use({ map: "metal", colour: "#3a3034" });
  model.lathe(0, 0, 0, [[1.34, 0], [1.3, 0.2], [1.22, 0.24], [1.2, 1.2], [1.3, 1.45], [1.86, 2.7], [2.3, 3.2], [3, 3.5], [3.1, 3.6]], { segments: 40 });
  model.use({ map: "plain", colour: "#1b171b" });
  model.lathe(0, 0, 0, [[1.21, 0.9], [1.225, 0.91], [1.21, 0.92]], { segments: 40 });
  const random = makeRandom(29);
  // The outline of a niche: flat on top and pointed below, going round to the left.
  function outline(share, front) {
    return [[0, -0.57], [0.1, -0.44], [0.15, -0.22], [0.15, 0.5], [-0.15, 0.5], [-0.15, -0.22], [-0.1, -0.44]].map(([across, up]) => {
      return [across * share * 0.86, up * (0.75 + 0.25 * share), front];
    });
  }
  LAMP_ANGLES.forEach((angle, index) => {
    model.at(pillarX + Math.sin(angle) * PILLAR_REACH, LAMP_HEIGHT, pillarZ + Math.cos(angle) * PILLAR_REACH, angle, PILLAR_LEAN);
    // A thin steel rim, grey sides that slope in, and the dark at the back.
    model.use({ map: "metal", colour: "#4b5058" });
    model.loft([outline(1.06, 0.012), outline(1, 0.018)]);
    model.use({ map: "plain", colour: "#50545f" });
    model.loft([outline(1, 0.018), outline(0.74, 0.016)]);
    model.use({ map: "plain", colour: "#08090d" });
    const back = outline(0.74, 0.0155);
    for (let corner = 1; corner < 6; corner += 1) {
      model.quad(back[0], back[corner], back[corner + 1], back[0], { largest: 5 });
    }
    // Dark metal windings above and below, and a small glass tube between them.
    model.use({ map: "metal", colour: "#4a4238", metres: 1 });
    for (let turn = 0; turn < 5; turn += 1) {
      model.lathe(0, 0.2 + turn * 0.05, 0.03, [[0.03, 0], [0.058, 0.012], [0.03, 0.032]], { segments: 10 });
      model.lathe(0, -0.42 + turn * 0.042, 0.03, [[0.026, 0], [0.05, 0.01], [0.026, 0.026]], { segments: 10 });
    }
    model.use({ map: "plain", mode: "blend", colour: "#1a2634", alpha: 0.45 });
    model.lathe(0, 0, 0.03, [[0.036, -0.2], [0.046, -0.17], [0.046, 0.17], [0.036, 0.2]], { segments: 12 });
    // The glass fills with gold when this is the lit one.
    model.use({ map: "plain", mode: "add", colour: "#ffffff", glow: 1, slot: SLOTS.lamp + index });
    model.lathe(0, 0, 0.03, [[0.037, -0.19], [0.047, -0.17], [0.047, 0.17], [0.037, 0.19]], { segments: 12 });
    // The spark: a jagged line no thicker than a wire.
    const jags = [];
    for (let step = 0; step <= 6; step += 1) {
      jags.push([(random() - 0.5) * 0.05, -0.12 + step * 0.04, 0.05 + random() * 0.03]);
    }
    model.use({ map: "plain", colour: "#dfeaff", glow: 3.2, slot: SLOTS.spark + index });
    model.tube(jags, 0.005, { sides: 4, isStraight: true });
    model.halo(0, 0, 0.08, 0.42, "#c6d8ff", 0.14, { slot: SLOTS.spark + index });
    model.halo(0, 0, 0.1, 1.2, "#ffffff", 0.2, { slot: SLOTS.lamp + index });
  });
  model.at(0, 0, 0);
}

// The basement in parts, so only the half under a window has to be drawn when you look down.
export const BASEMENT_PARTS = {
  middle(model, wayDown = null) {
    if (wayDown !== null) {
      // Explore builds the walls round these itself.
      addPillar(model, wayDown.pillar);
      addBooth(model, wayDown.terminal, SLOTS.terminal);
      return;
    }
    addLongWalls(model, LONG_WALLS.north, LONG_WALLS.south);
    addNorthEnd(model);
    // The wall with the way out, behind whoever looks at the terminal.
    addWall(model, [[6, SOUTH_BELOW], [-6, SOUTH_BELOW]], "#7a6878", "#7f7674", false);
    addDeadDoor(model, 0, SOUTH_BELOW, Math.PI, "#7a6878");
    addPillar(model, PILLAR);
    addBooth(model, TERMINALS[0], SLOTS.terminal);
  },
  dark(model, wayDown = null) {
    addShell(model, 1, wayDown);
    addDarkHalf(model);
    addHalfOf(model, 1);
  },
  light(model, wayDown = null) {
    addShell(model, 2, wayDown);
    addLightHalf(model, wayDown);
    addHalfOf(model, 2);
  },
};

// What both halves have: ceiling vents, keypads, windows seen from below and flames.
function addHalfOf(model, place) {
  const side = pick(place === 1, -1, 1);
  for (const [x, z] of VENTS) {
    if (x * side > 0) {
      addVent(model, x, z);
    }
  }
  PANELS.forEach((panel, index) => {
    if (panel.x * side < 0) {
      return;
    }
    // Those right under their window tip up a little more, or you couldn't read them from up there.
    addKeypad(model, panel.x, PANEL_HEIGHT, panel.z, panel.turn, index, { lean: pick([1, 5, 6, 7, 8].includes(index), -0.24, -0.12) });
    // The dark plate it hangs on.
    model.at(panel.x, PANEL_HEIGHT, panel.z, panel.turn);
    model.use({ map: "metal", colour: "#2c2732" });
    model.block(0, -0.42, -0.2, 0.38, 0.86, 0.2, { corner: 0.04 });
    model.at(0, 0, 0);
  });
  // The glowing glass of the windows, as seen from below only.
  COLUMNS[place].forEach(([x, z, floor], index) => {
    addShaft(model, place, index, "cover");
    addFlange(model, place, index, "cover");
    model.use({ map: "plain", mode: "cover", colour: "#000000", glow: pick(place === 1, 0.16, 0.14), slot: pick(place === 1, SLOTS.darkSky, SLOTS.lightSky) });
    model.plate(wellCorners(place, index, 0), floor - 0.1, { isDown: true });
    model.halo(x, TOP - 0.2, z, 5.4, pick(place === 1, "#a79cff", "#8fe6f2"), 0.09);
    model.use({ map: "metal", colour: "#5f6266" });
    model.sweep(wellMouth(place, index, 0), [[0.02, TOP], [-0.14, TOP - 0.08], [-0.3, TOP - 0.06], [-0.34, TOP]], { isClosed: true });
  });
  // Flames out of the floor grates too.
  for (const [x, z] of [[12.6, 8.2], [9, 5], [15.8, 5.8], [14.2, -5.2], [4.4, 1.6], [4.4, -0.8], [-10, 1.4], [-13.6, 8.4], [-8.6, -8.4], [-14.8, -5.6], [-9.4, 8.8]]) {
    if (x * side > 0) {
      model.halo(x, FLOOR + 1, z, 2.4, "#ffffff", 1, { mode: "fire", wide: 0.9 });
    }
  }
}

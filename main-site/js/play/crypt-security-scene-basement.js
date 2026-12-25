// Crypt Security: the basement under the hall (see crypt-security-scene.js). West lie the purple
// server rooms, walls of white dashes, black servers with red wires, glass boards with white
// drawings; east the grey green pipe rooms, with bends of glass full of sparks. In the middle
// stand the terminal and the flared pillar with the six fuse lights.

import { pick, roundRing } from "./crypt-security-scene-kit.js";
import { shadowBlock, shadowPost } from "./crypt-security-scene-light.js";
import { makeRandom, SHEET } from "./crypt-security-scene-paint.js";
import {
  BASEMENT_CEILING, BASEMENT_FLOOR, COLUMNS, openingCorners, outlinePoints, PANEL_HEIGHT, PANELS, PILLAR, SERVERS_BELOW, TERMINALS, wellCorners, wellMouth,
} from "./crypt-security-scene-plan.js";
import { addBooth, addDashColumn, addFlange, addHose, addKeypad, addShaft, SLOTS } from "./crypt-security-scene-things.js";

const QUARTER = Math.PI / 2;
const FLOOR = BASEMENT_FLOOR;
const TOP = BASEMENT_CEILING;
const HEIGHT = TOP - FLOOR;

// The round room of dashes near the middle.
const ROUND_ROOM = [-5.4, 1.4];
// Glass boards: x, z, turn, how big.
const BOARDS = [[-15.4, -9.4, 0.9, 1], [-5.4, 10.6, -0.3, 1.05], [-16.4, 12.2, 0.5, 1], [-6, -6.4, 1.2, 0.95]];
// The vents on the ceiling.
const VENTS = [
  [-14.6, -0.4], [-15.2, -15.4], [-6.4, 5.2], [-8.4, 12.4], [-18.6, 7], [-4.6, -9.2], [6.2, 2.4], [14.8, 3.4], [7.6, 11], [14.2, -7.6], [6.4, -8.6], [12, 14.4], [20, -4.6],
  [9.4, 3.8], [10.1, 0.7], [12.5, 1.9], [12.4, -0.9], [15.1, -1.6], [17.3, 5.3],
];
// Glass pipe bends: the points they run through and how fat they are.
const PIPES = [
  { points: [[8, FLOOR + 0.5, 14.2], [8, -4.1, 14.2], [8.5, -3.1, 14], [9.6, -2.95, 13.6], [10.6, -2.95, 13.2]], radius: 0.72 },
  { points: [[6.4, FLOOR + 0.4, 12.6], [6.4, -4.7, 12.6], [6.8, -4.2, 12.9], [7.4, -4.2, 13.4]], radius: 0.4 },
  { points: [[19.7, FLOOR + 0.5, 5.4], [19.7, -4.2, 5.4], [19.4, -3.2, 5], [18.4, -2.95, 4], [17.4, -2.95, 3]], radius: 0.7 },
  { points: [[6.2, FLOOR + 0.5, -5.8], [6.2, -4.3, -5.8], [6, -3.3, -6.6], [5.7, -3, -7.8], [5.4, -3, -9]], radius: 0.66 },
  { points: [[13, FLOOR + 0.5, -16.4], [13, -4.2, -16.4], [12.6, -3.2, -16.6], [11.6, -2.95, -16.8], [10.4, -2.95, -16.9]], radius: 0.7 },
  { points: [[5.2, -3, 5.9], [6.4, -3, 6.9], [7, -3.4, 7.8], [7.1, -4.4, 8.3], [7.1, FLOOR + 0.5, 8.4]], radius: 0.52 },
  { points: [[11.4, FLOOR + 0.5, 0.9], [11.4, -4.2, 0.9], [11.1, -3.2, 0.3], [10.2, -2.95, -0.7], [9.2, -2.95, -1.3]], radius: 0.6 },
  // What the first look at the light side is full of: a small bend beside the fat one, a big one
  // that comes level out of the wall, and one down from the ceiling.
  { points: [[9.7, FLOOR + 0.5, 1.5], [9.7, -5, 1.5], [9.5, -4.6, 1.1], [9.1, -4.45, 0.5], [8.7, -4.45, 0]], radius: 0.34 },
  { points: [[14.5, FLOOR + 0.5, 3], [14.5, -4.3, 3], [14.8, -3.3, 3.2], [15.7, -2.95, 3.9], [16.6, -2.95, 4.6]], radius: 0.6 },
  { points: [[13.7, -2.1, 0.3], [13.7, -2.6, 0.3], [13.95, -3.3, 0], [14.6, -3.75, -0.7], [15.4, -3.85, -1.5]], radius: 0.34 },
  { points: [[21, FLOOR + 0.5, -8], [21, -4.3, -8], [20.9, -3.4, -8.8], [20.7, -3.1, -10], [20.5, -3.1, -11.4]], radius: 0.6 },
];

/* ---- Light ---- */

// `wayDown` is WAY_DOWN in Explore, whose middle room is another, and null in the game.
export function basementLight(wayDown = null) {
  const lamps = [
    // White violet pools under the dark room's windows, and the dash walls.
    { at: [-21, TOP - 0.3, 13], colour: [0.72, 0.6, 0.92], reach: 6 },
    { at: [-19, TOP - 0.4, -13.4], colour: [0.7, 0.58, 0.9], reach: 6 },
    { at: [-18.6, -3.9, -5.5], colour: [0.44, 0.46, 0.9], reach: 5 },
    { at: [-8.6, -3.9, -14.2], colour: [0.4, 0.42, 0.85], reach: 4.4 },
    { at: [-5.6, -3.7, 3], colour: [0.22, 0.2, 0.4], reach: 4 },
    { at: [-3.4, TOP - 0.2, 12.4], colour: [0.5, 0.12, 0.1], reach: 3.4 },
    // The pipe rooms' green grey ceiling light.
    { at: [5, TOP - 0.3, 16.6], colour: [0.4, 0.5, 0.48], reach: 6.5 },
    { at: [20.6, TOP - 0.3, 0.4], colour: [0.22, 0.38, 0.42], reach: 5 },
    { at: [10, TOP - 0.3, -9.6], colour: [0.24, 0.4, 0.42], reach: 6 },
    { at: [14.6, -2.6, 1.2], colour: [0.2, 0.28, 0.28], reach: 4 },
    // From low down, so the undersides of the vents and pipes stand out.
    { at: [12.2, FLOOR + 0.5, 1.6], colour: [0.24, 0.27, 0.25], reach: 5 },
    { at: [16.6, FLOOR + 0.5, -4.6], colour: [0.17, 0.2, 0.19], reach: 5 },
    { at: [1.4, TOP - 0.3, 8.6], colour: [0.03, 0.03, 0.045], reach: 5 },
    // The faint red wash on the west side of the pillar.
    { at: [-3.6, -3, 5.4], colour: [0.34, 0.07, 0.05], reach: 3.2 },
  ];
  for (const [x, z] of COLUMNS[1]) {
    lamps.push({ at: [x, TOP + 0.3, z], colour: [1.3, 1.12, 1.7], reach: 4.4, down: true });
  }
  for (const [x, z] of COLUMNS[2]) {
    lamps.push({ at: [x, -3.4, z], colour: [0.72, 1.2, 1.36], reach: 4.4 });
  }
  const shadows = [
    ...middleShadows(wayDown),
    shadowBlock(-20.9, -5.5, 1.9, 10, FLOOR, TOP, 0),
    shadowBlock(-5.6, -14.4, 3.7, 6, FLOOR, TOP, 0),
    shadowBlock(-20.6, 8.6, 3, 3.4, FLOOR, TOP, 0.2),
    shadowBlock(18.6, -14.5, 3.6, 0.9, FLOOR, TOP, 0),
  ];
  if (wayDown !== null) {
    lamps.push(...wayDown.lamps);
  }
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
      return [0.026 * up, 0.019 * up, 0.032 * up];
    }
    return [0.009 * up, 0.0135 * up, 0.0145 * up];
  }
  return { lamps, shadows, skyAt };
}

// What throws shadow in the middle of the basement, and the round room beside it.
function middleShadows(wayDown) {
  if (wayDown === null) {
    return [
      shadowPost(PILLAR[0], PILLAR[1], 1.2, FLOOR, TOP),
      shadowPost(ROUND_ROOM[0], ROUND_ROOM[1], 1.5, FLOOR, TOP),
      shadowBlock(0, -12, 1.2, 11, FLOOR, TOP, 0),
      shadowBlock(0, 14.6, 1.2, 7, FLOOR, TOP, 0),
    ];
  }
  const blocks = wayDown.blocks.map(([x, z, width, depth]) => { return shadowBlock(x, z, width, depth, FLOOR, TOP, 0); });
  return [
    shadowPost(wayDown.pillar[0], wayDown.pillar[1], 1.2, FLOOR, TOP),
    shadowPost(wayDown.roundRoom[0], wayDown.roundRoom[1], 1.5, FLOOR, TOP),
    ...blocks,
  ];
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
  // The outer wall with its ribbed moulding on top.
  model.use({ map: "metal", colour: pick(isEast, "#7f8f8e", "#8b749a") });
  model.sweep(path, [[0.12, FLOOR], [0.1, FLOOR + 0.3], [0, FLOOR + 0.34], [0, TOP]], { largest: 1.4 });
  addCornice(model, path, pick(isEast, "#59605c", "#8d7f88"), false);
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

function addDarkHalf(model, wayDown) {
  // The rooms: the wall D3 hangs on, the one D5 hangs on, and one in the south west.
  addRoomBlock(model, -20.95, -5.5, 2, 10, 0, [[1, 2.5]], "#6b557a");
  addRoomBlock(model, -5.55, -14.4, 3.8, 6, 0, [[-1, 2.5], [0, 2.5]], "#6b557a");
  addRoomBlock(model, -20.6, 8.6, 3, 3.6, 0.2, [[1, 2.5], [2, 2.5]], "#6b557a");
  // A round room of dashes near the middle.
  let roundRoom = ROUND_ROOM;
  if (wayDown !== null) {
    ({ roundRoom } = wayDown);
  }
  model.at(roundRoom[0], FLOOR, roundRoom[1]);
  model.use({ map: "metal", colour: "#2a222e" });
  model.lathe(0, 0, 0, [[1.6, 0], [1.6, 0.16], [1.5, 0.18]], { segments: 26 });
  model.use({ map: "dashWall", colour: "#ffffff", glow: 0.95, metres: 2.62 });
  model.lathe(0, 0, 0, [[1.5, 0.18], [1.5, 2.8]], { segments: 26, around: 4 });
  model.use({ map: "metal", colour: "#93858e" });
  model.lathe(0, 0, 0, [[1.52, 2.7], [1.66, 2.74], [1.66, 2.88], [1.8, 2.94], [1.86, 3.36], [2, 3.42], [2, 3.6]], { segments: 26 });
  for (let index = 0; index < 22; index += 1) {
    const angle = (index * Math.PI) / 11;
    model.bar([Math.sin(angle) * 1.84, 2.98, Math.cos(angle) * 1.84], [Math.sin(angle) * 1.9, 3.36, Math.cos(angle) * 1.9], 0.1, 0.06);
  }
  model.at(0, 0, 0);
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
    addHose(model, [[-1.2, TOP - 0.16, 9 + shift], [-6 - shift, TOP - 0.14, 9 + shift], [-8 - shift, TOP - 0.16, 7 + shift], [-8.2 - shift, TOP - 0.14, 0], [-8 - shift, TOP - 0.16, -7]], 0.05, "#a3303a");
  }
  // A lit line and joints along the floor.
  model.use({ map: "plain", colour: "#cbbfe6", glow: 0.5 });
  model.block(-22, FLOOR, 12.6, 0.05, 0.03, 5.4);
  model.use({ map: "plain", colour: "#9b8fb8", glow: 0.16 });
  model.block(-14.6, FLOOR, 2, 0.035, 0.012, 30);
}

/* ---- The light half ---- */

function addPipe(model, pipe, index) {
  const { points, radius } = pipe;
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
      model.tube([along(0.5), along(5)], radius * 0.98, { sides: 20, isStraight: true });
      for (const shift of [1.6, 3, 4.4]) {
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

// A dark A-frame that holds a pipe up.
function addFrame(model, x, z, turn, width, height) {
  model.at(x, FLOOR, z, turn);
  model.use({ map: "metal", colour: "#2c3030" });
  for (const front of [-0.5, 0.5]) {
    model.bar([-width / 2, 0, front], [-width * 0.12, height, front], 0.15, 0.2);
    model.bar([width / 2, 0, front], [width * 0.12, height, front], 0.15, 0.2);
    model.bar([-width * 0.16, height, front], [width * 0.16, height, front], 0.15, 0.2);
    model.bar([-width * 0.34, height * 0.42, front], [width * 0.34, height * 0.42, front], 0.12, 0.14);
  }
  model.bar([-width * 0.12, height, -0.6], [-width * 0.12, height, 0.6], 0.14);
  model.bar([width * 0.12, height, -0.6], [width * 0.12, height, 0.6], 0.14);
  model.at(0, 0, 0);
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
    if (!isInMiddleRoom(wayDown, pipe.points[0][0], pipe.points[0][2])) {
      addPipe(model, pipe, index);
    }
  });
  addFrame(model, 9.4, 13.6, 1.9, 2.2, 2.3);
  addFrame(model, 18.6, 4.1, 0.8, 2.2, 2.3);
  addFrame(model, 5.8, -7.4, 1.4, 2, 2.3);
  addFrame(model, 11.6, -16.8, 1.5, 2.2, 2.3);
  addFrame(model, 10.4, -0.5, 0.75, 2, 2.2);
  addFrame(model, 15.6, 3.8, 0.66, 2, 2.3);
  addMachine(model, 20.6, 1.4, -QUARTER);
  addMachine(model, 8.4, -15.6, 0.2);
  addMachine(model, 14.6, 16.2, Math.PI);
  // Fat dark pipes along the outer wall.
  model.use({ map: "metal", colour: "#4d4a43", metres: 3 });
  model.tube([[21.4, -2.8, -15], [21.6, -2.8, -4], [21.5, -2.8, 6], [18.6, -2.8, 12.6], [12, -2.8, 17.6]], 0.36, { sides: 14, pieces: 26 });
  model.tube([[21.7, -3.7, -15], [21.8, -3.7, -4], [21.7, -3.7, 6], [18.9, -3.7, 12.8], [12, -3.7, 18]], 0.24, { sides: 12, pieces: 26 });
  // The wall L5 hangs on.
  addRoomBlock(model, 18.6, -14.55, 3.6, 0.95, 0, [], "#75898a");
  // Grates in the floor with a rail, and ribbed hoses.
  for (const [x, z, width, depth] of [[13.4, 10.6, 6, 4], [14.4, -4, 5, 3], [11.4, 3.1, 7, 4], [3.2, 0.6, 2, 5]]) {
    if (isInMiddleRoom(wayDown, x, z)) {
      continue;
    }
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
  model.use({ map: "metal", colour: "#2b2f2e" });
  for (const x of [10.6, 13.4, 16.2]) {
    model.bar([x, FLOOR, 12.8], [x, FLOOR + 1.05, 12.8], 0.09);
  }
  model.bar([10.6, FLOOR + 1.05, 12.8], [16.2, FLOOR + 1.05, 12.8], 0.09);
  model.bar([10.6, FLOOR + 0.55, 12.8], [16.2, FLOOR + 0.55, 12.8], 0.05);
  model.use({ map: "plain", colour: "#33383a" });
  // A rail and a dark upright beam close to where you stand when you turn to the light side.
  for (const [x, z] of [[10.3, 1.1], [11, 3.2]]) {
    model.bar([x, FLOOR, z], [x, FLOOR + 1.05, z], 0.08);
  }
  model.bar([10.3, FLOOR + 1.05, 1.1], [11, FLOOR + 1.05, 3.2], 0.08);
  model.bar([10.3, FLOOR + 0.6, 1.1], [11, FLOOR + 0.6, 3.2], 0.05);
  model.use({ map: "metal", colour: "#1c1f1f" });
  model.block(9.5, FLOOR, 5.75, 0.34, HEIGHT, 0.34, { corner: 0.04 });
  const low = FLOOR + 0.08;
  addRibbedHose(model, [[5.8, low, 4.2], [7.4, low, 5], [8.8, low, 4], [10.2, low, 4.8], [11, low, 3.6], [13.2, low, 3.8]]);
  addRibbedHose(model, [[6, low, 4.8], [7.2, low, 6], [9, low, 5.2], [10.4, low, 6.2], [12.6, low, 8.6]]);
  addRibbedHose(model, [[15.8, low, -9.4], [14.8, low, -7.4], [12.6, low, -7.8], [11.4, low, -6.2], [8.4, low, -6.6]]);
  if (wayDown === null) {
    addRibbedHose(model, [[1.8, low, 1], [3.2, low, 2.4], [2.6, low, 4.4], [4.4, low, 6.4], [3.6, low, 9.4]]);
  }
}

export function addRibbedHose(model, points, colour = "#8a877c") {
  model.use({ map: "metal", colour, metres: 2 });
  model.tube(points, (share) => {
    return 0.075 + pick(Math.floor(share * 90) % 2 === 0, 0.016, 0);
  }, { sides: 7, pieces: 90 });
}

/* ---- The middle: walls, ceiling vents and the pillar ---- */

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
    // The wall between the halves, open in the middle.
    addRoomBlock(model, 0, -12, 1.2, 11, 0, [], "#5f5562");
    addRoomBlock(model, 0, 14.6, 1.2, 7, 0, [], "#5f5562");
    addPillar(model, PILLAR);
    addBooth(model, TERMINALS[0], SLOTS.terminal);
  },
  dark(model, wayDown = null) {
    addShell(model, 1, wayDown);
    addDarkHalf(model, wayDown);
    addHalfOf(model, 1, wayDown);
  },
  light(model, wayDown = null) {
    addShell(model, 2, wayDown);
    addLightHalf(model, wayDown);
    addHalfOf(model, 2, wayDown);
  },
};

// Whether something of the game's stands where Explore has its own middle room.
function isInMiddleRoom(wayDown, x, z) {
  if (wayDown === null) {
    return false;
  }
  const { half, north, south } = wayDown.middleRoom;
  return Math.abs(x) < half && z > north && z < south;
}

// What both halves have: ceiling vents, keypads, windows seen from below and flames.
function addHalfOf(model, place, wayDown) {
  const side = pick(place === 1, -1, 1);
  for (const [x, z] of VENTS) {
    if (x * side > 0 && !isInMiddleRoom(wayDown, x, z)) {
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
  for (const [x, z] of [[13.4, 10.6], [11.6, 9.4], [15.4, 11.4], [14.4, -4], [4.4, 1.6], [4.4, -0.8], [-10, 1.4], [-15, 9], [-8.6, -8.4], [-14.8, -5.6], [-9.4, 12]]) {
    if (x * side > 0) {
      model.halo(x, FLOOR + 1, z, 2.4, "#ffffff", 1, { mode: "fire", wide: 0.9 });
    }
  }
}

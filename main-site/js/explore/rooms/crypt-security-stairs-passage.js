// Explore, Restricted: the red passage behind the round doors and the dark
// stairs that start at its third door. The passage follows pictures of the raid:
// bright red end walls, brown long walls that lean out, slotted plates on the
// floor, a black ceiling and a pale hood over the third door. Of the stairs no
// picture shows more than black; they keep to the tunnel's materials.
import { DOOR_BLOCK } from "../../play/crypt-security-scene-plan.js";
import { makeRandom, SHEET } from "../../play/crypt-security-scene-paint.js";
import { roundRing } from "../../play/crypt-security-scene-kit.js";
import { addKeypad, SLOTS } from "../../play/crypt-security-scene-things.js";
import { addDoorFrame, addGrip, addStripCase, addTriangles, addWallWithDoor, face } from "./crypt-security-stairs-doors.js";
import {
  ceilingAt, DIP, DOORS, FOOT, HEAD, MOUTH, NORTH_WALL, onWall, PASSAGE, slopeAt, SOUTH_WALL, STAIR_HALF, STEP_COUNT, STEP_DEPTH, STEP_HEIGHT, TUNNEL,
} from "./crypt-security-stairs-plan.js";

const QUARTER = Math.PI / 2;
const RED = "#d40d06";
const RED_FRAME = "#d8120a";
const BRICK = "#9a5142";
const BRICK_PALE = "#ad6a5b";
const PLATE = "#b0604c";
const DARK = "#1a0e0d";
const PALE_MARK = "#e8b9a8";
const DOOR_Z = DOORS.east.at[2];
// How long the leaning north wall is, from its foot to the ceiling.
const NORTH_HIGH = PASSAGE.top / Math.cos(PASSAGE.northLean) + 0.05;
const SOUTH_HIGH = PASSAGE.top / Math.cos(PASSAGE.southLean) + 0.05;
// What stands beside the doors: the strips of the third door and of the end walls.
export const STAIR_STRIP = { across: -1.92, up: 1.75 };
export const END_STRIP = { beside: 1.86, up: 1.7 };

/* ---- The passage ---- */

// One of the two red end walls, facing in, with its frame and what hangs on it.
function addEndWall(model, side) {
  // Across it, left is south in the west and north in the east.
  const across = side * DOOR_Z;
  const wall = { x: side * PASSAGE.inner, y: 0, z: 0, turn: -side * QUARTER, lean: 0 };
  model.at(wall.x, wall.y, wall.z, wall.turn);
  const edges = [side * 15.76, side * 22.24].sort((first, second) => { return first - second; });
  model.use({ map: "metal", colour: RED });
  addWallWithDoor(model, [edges[0], edges[1], 0, PASSAGE.top], [across, 1.62], 0.5);
  addDoorFrame(model, [across, 1.62], 0.24, { frame: RED_FRAME, inside: "#140405", reach: 0.3, out: 0.16 });
  // North of the door: strip, small triangles and keypad. South of it the grip.
  addStripCase(model, across - side * END_STRIP.beside, END_STRIP.up);
  addTriangles(model, across - side * 2.06, 0.6, 14, -side);
  addGrip(model, across + side * 1.8, 1.55);
  // Vents along the top and the foot, and seams.
  model.use({ map: "plain", colour: "#120304" });
  model.block(across, 3.52, 0.01, 3.6, 0.1, 0.05, { corner: 0.03 });
  for (let slot = 0; slot < 9; slot += 1) {
    model.block(across - 1.6 + slot * 0.4, 3.72, 0.01, 0.26, 0.05, 0.03, { corner: 0.02 });
  }
  model.block(across - side * 2.05, 0.22, 0.01, 0.62, 0.12, 0.05, { corner: 0.03 });
  for (const shift of [-1.72, 1.72]) {
    model.block(across + shift, 3.3, 0.004, 0.012, 0.65, 0.01, { bevel: 0 });
  }
  model.use({ map: "plain", colour: "#d98a2c" });
  for (let dot = 0; dot < 4; dot += 1) {
    model.block(across - side * (1.98 - (dot % 2) * 0.09), 2.45 + Math.floor(dot / 2) * 0.09, 0.006, 0.045, 0.045, 0.01, { bevel: 0 });
  }
  model.at(0, 0, 0);
  const [keyX, keyY, keyZ] = onWall(wall, [across - side * 2.4, 1.62, 0.09]);
  addKeypad(model, keyX, keyY, keyZ, wall.turn, 0, { lean: 0, size: 1.05, glowSlot: 0, gridSlot: SLOTS.fire });
}

// The long wall in the north, which leans, with the third door and its hood.
function addNorthWall(model) {
  const { x, y, z, turn, lean } = NORTH_WALL;
  model.at(x, y, z, turn, lean);
  model.use({ map: "metal", colour: BRICK });
  addWallWithDoor(model, [-PASSAGE.inner, PASSAGE.inner, 0, NORTH_HIGH], [0, 1.62], 0.6);
  addDoorFrame(model, [0, 1.62], 0.22, { frame: BRICK_PALE, inside: "#0c0706", reach: 0.34, out: 0.1 });
  addStripCase(model, STAIR_STRIP.across, STAIR_STRIP.up);
  addGrip(model, 1.86, 1.75);
  addTriangles(model, 2.06, 1.1, 15, 1);
  // The pale hood over the door, open below, with a dark grille in it.
  function hood(wider, front) {
    return roundRing(0, 3.86, front, 3.3 + wider * 2, 0.98 + wider * 2, 0.32 + Math.max(-0.2, wider), 6);
  }
  model.use({ map: "metal", colour: "#cf8a7b" });
  model.loft([hood(0, -0.02), hood(0, 0.5), hood(-0.05, 0.56), hood(-0.17, 0.54), hood(-0.19, 0.46), hood(-0.19, 0)]);
  model.use({ map: "plain", colour: "#0b0605" });
  model.quad([-1.6, 3.4, 0.05], [1.6, 3.4, 0.05], [1.6, 4.3, 0.05], [-1.6, 4.3, 0.05]);
  model.use({ map: "metal", colour: "#3a1f1b" });
  for (let bar = 0; bar < 7; bar += 1) {
    model.bar([-1.48, 3.5 + bar * 0.12, 0.12], [1.48, 3.5 + bar * 0.12, 0.12], 0.035, 0.04);
  }
  // Seams, marks and small plates.
  model.use({ map: "plain", colour: "#3a1713" });
  for (const place of [-2.55, 2.45]) {
    model.quad([place, 0, 0.004], [place + 0.014, 0, 0.004], [place + 0.014, NORTH_HIGH, 0.004], [place, NORTH_HIGH, 0.004], { largest: 5 });
  }
  model.use({ map: "metal", colour: "#8c4031" });
  model.block(2.72, 0.5, 0.01, 0.34, 0.5, 0.05, { corner: 0.04, bevel: 0.02 });
  model.use({ map: "plain", colour: "#0f0807" });
  model.block(2.72, 0.24, 0.01, 0.4, 0.07, 0.04, { corner: 0.03 });
  model.use({ map: "plain", colour: "#d9742a" });
  for (const [dotX, dotY] of [[-2.0, 0.82], [-1.9, 0.82], [-2.0, 0.92], [-1.9, 0.92], [2.3, 2.2], [2.3, 2.3], [2.4, 2.2], [2.4, 2.3]]) {
    model.block(dotX, dotY, 0.006, 0.05, 0.05, 0.01, { bevel: 0 });
  }
  model.use({ map: "plain", colour: PALE_MARK });
  model.at(...onWall(NORTH_WALL, [-1.6, 0.13, 0.01]), turn, lean + QUARTER);
  model.lathe(0, 0, 0, [[0.055, 0], [0, 0.002]], { segments: 14 });
  model.at(0, 0, 0);
  addKeypad(model, ...onWall(NORTH_WALL, [-2.36, 1.75, 0.09]), turn, 0, { lean, size: 1.15, glowSlot: 0, gridSlot: SLOTS.fire });
}

// The plain long wall in the south.
function addSouthWall(model) {
  const { x, y, z, turn, lean } = SOUTH_WALL;
  model.at(x, y, z, turn, lean);
  model.use({ map: "metal", colour: "#96463a" });
  model.quad([-PASSAGE.inner, 0, 0], [PASSAGE.inner, 0, 0], [PASSAGE.inner, SOUTH_HIGH, 0], [-PASSAGE.inner, SOUTH_HIGH, 0], { largest: 0.7 });
  model.use({ map: "plain", colour: "#35140f" });
  for (const place of [-1.1, 0.95]) {
    model.quad([place, 0, 0.004], [place + 0.016, 0, 0.004], [place + 0.016, SOUTH_HIGH, 0.004], [place, SOUTH_HIGH, 0.004], { largest: 5 });
  }
  model.use({ map: "metal", colour: "#5a2a22" });
  model.bar([-PASSAGE.inner, 0.07, 0.04], [PASSAGE.inner, 0.07, 0.04], 0.08, 0.14);
  model.at(0, 0, 0);
}

// The slotted plates of the floor, its small pale marks and the mats at both doors.
function addPassageFloor(model) {
  const y = PASSAGE.floor;
  model.use({ map: "metal", colour: PLATE });
  face(model, [[-3.05, y, PASSAGE.north - 0.2], [3.05, y, PASSAGE.north - 0.2], [3.05, y, 22.2], [-3.05, y, 22.2]], [0, 1, 0], { largest: 0.6 });
  // Long dark slots, in two rows, with a soft edge of steel.
  for (let column = 0; column < 5; column += 1) {
    const x = -1.6 + column * 0.8;
    for (const [middle, long] of [[18.15, 0.95], [20.5, 1.05]]) {
      const z = middle + (column % 2) * 0.24;
      model.use({ map: "metal", colour: "#7c392c" });
      model.block(x, y - 0.03, z, 0.17, 0.04, long + 0.08, { corner: 0.05, bevel: 0.006 });
      model.use({ map: "plain", colour: "#080303" });
      model.block(x, y - 0.03, z, 0.1, 0.044, long, { corner: 0.03, bevel: 0 });
    }
  }
  // Joints between the plates.
  model.use({ map: "plain", colour: "#2c100c" });
  for (const z of [19.28, 21.2]) {
    model.block(0, y - 0.01, z, 3.7, 0.013, 0.02, { bevel: 0 });
  }
  for (const x of [-1.86, 1.86]) {
    model.block(x, y - 0.01, 19.4, 0.02, 0.013, 4.2, { bevel: 0 });
  }
  addFloorMarks(model, y + 0.004);
  for (const side of [-1, 1]) {
    model.use({ map: "metal", colour: "#6b2a20" });
    model.block(side * 2.46, y - 0.02, DOOR_Z, 1, 0.045, 2.9, { corner: 0.09, bevel: 0.012, steps: 2 });
    model.use({ map: "sheet", colour: "#c06a55" });
    for (const z of [18.35, 19.25, 20.15]) {
      model.quad([side * 2.46 - 0.42, y + 0.03, z + 0.9], [side * 2.46 + 0.42, y + 0.03, z + 0.9], [side * 2.46 + 0.42, y + 0.03, z], [side * 2.46 - 0.42, y + 0.03, z], { cell: SHEET.grate });
    }
  }
}

// Printed marks: a line of rings and arrows to the third door, dashes and arcs.
function addFloorMarks(model, y) {
  function ring(x, z, radius, thick, from = 0, to = Math.PI * 2) {
    model.lathe(x, y, z, [[radius, 0], [radius - thick, 0]], { segments: 16, from, to });
  }
  model.use({ map: "plain", colour: PALE_MARK });
  for (const [x, z, radius] of [[-0.4, 18, 0.1], [-0.4, 18.26, 0.055], [-0.4, 18.42, 0.055], [-0.4, 18.58, 0.055], [1.2, 19.75, 0.06], [-1.2, 19.9, 0.07]]) {
    ring(x, z, radius, 0.016);
  }
  model.block(-0.4, y, 19.05, 0.014, 0.004, 0.7, { bevel: 0 });
  for (const [x, z] of [[0.5, 19.62], [0.72, 19.62], [0.94, 19.62], [0.5, 20.02], [0.94, 20.02], [-0.98, 19.6]]) {
    model.block(x, y, z, 0.014, 0.004, 0.13, { bevel: 0 });
  }
  ring(1.35, 20.3, 0.12, 0.016, 0.4, 2.7);
  ring(1.6, 20.3, 0.12, 0.016, 0.4, 2.7);
  model.use({ map: "plain", colour: "#d8c7b9" });
  model.lathe(1.42, y, 18.95, [[0.05, 0], [0, 0.001]], { segments: 14 });
}

// The near black ceiling with its beams, and a tongue of snow at the light door.
function addPassageTop(model) {
  model.use({ map: "metal", colour: "#160c0c" });
  face(model, [[-3.05, PASSAGE.top, 15.7], [3.05, PASSAGE.top, 15.7], [3.05, PASSAGE.top, 22.3], [-3.05, PASSAGE.top, 22.3]], [0, -1, 0]);
  model.use({ map: "metal", colour: "#2b1816" });
  for (const z of [17.1, 18.9, 20.7]) {
    model.bar([-3, PASSAGE.top - 0.08, z], [3, PASSAGE.top - 0.08, z], 0.16, 0.16);
  }
  for (const x of [-1.5, 1.5]) {
    model.bar([x, PASSAGE.top - 0.05, 15.9], [x, PASSAGE.top - 0.05, 22.1], 0.1, 0.1);
  }
  // Two small lamps that hardly show from below.
  for (const side of [-1, 1]) {
    model.use({ map: "plain", colour: "#ffd6cc", glow: 1.3 });
    model.block(side * 2.55, PASSAGE.top - 0.16, DOOR_Z, 0.09, 0.05, 1.3, { corner: 0.03 });
    model.halo(side * 2.55, PASSAGE.top - 0.25, DOOR_Z, 1.6, "#ff9c88", 0.1, { wide: 0.7 });
  }
}

// Snow that has come in with people's boots, high at the door and thin in front.
function addSnow(model) {
  const random = makeRandom(43);
  const [rows, columns] = [13, 20];
  const heights = Array.from({ length: (rows + 1) * (columns + 1) }, () => { return random(); });
  function heightAt(row, column) {
    const inward = row / rows;
    const beside = Math.abs(column / columns - 0.45) * 2;
    const rough = heights[row * (columns + 1) + column];
    return Math.max(-0.02, (1 - inward) * 0.3 * (1.05 - beside) + (rough - 0.55) * 0.13 * (1 - inward * 0.4) - inward * 0.035);
  }
  function pointAt(row, column) {
    return [DOOR_BLOCK.right - 0.62 - (row / rows) * 1.75, PASSAGE.floor + heightAt(row, column) + 0.03, DOOR_Z - 1.28 + (column / columns) * 2.5];
  }
  model.use({ map: "plain", colour: "#a97f7a" });
  model.net(rows, columns, (row, column) => {
    const slopeX = heightAt(Math.min(rows, row + 1), column) - heightAt(Math.max(0, row - 1), column);
    const slopeZ = heightAt(row, Math.min(columns, column + 1)) - heightAt(row, Math.max(0, column - 1));
    const length = Math.hypot(slopeX * 3.7, 1, slopeZ * 4);
    return { point: pointAt(row, column), normal: [(slopeX * 3.7) / length, 1 / length, (-slopeZ * 4) / length], uv: null };
  }, false);
}

// All that is drawn of the passage.
export function addPassage(model) {
  addEndWall(model, -1);
  addEndWall(model, 1);
  addNorthWall(model);
  addSouthWall(model);
  addPassageFloor(model);
  addPassageTop(model);
  addSnow(model);
}

/* ---- The stairs ---- */

// A piece of an upright wall along the stairs, facing in, between two z; `low`
// and `high` give its edges at each z.
function wallAlong(model, side, [from, to], low, high) {
  const x = side * STAIR_HALF;
  face(model, [[x, low(from), from], [x, low(to), to], [x, high(to), to], [x, high(from), from]], [-side, 0, 0], { largest: 0.7 });
}

function underSteps(z) {
  return slopeAt(z) - 0.35;
}

function tunnelTop() {
  return TUNNEL.ceiling;
}

// The dark walls and ceiling round the stairs.
function addShaftWalls(model) {
  const doorTop = PASSAGE.north - ceilingAt(DIP.south) * Math.tan(PASSAGE.northLean);
  model.use({ map: "metal", colour: "#5a2f28" });
  for (const side of [-1, 1]) {
    wallAlong(model, side, [MOUTH, TUNNEL.south], tunnelTop, ceilingAt);
    wallAlong(model, side, [TUNNEL.south, DIP.north], underSteps, ceilingAt);
    wallAlong(model, side, [DIP.north, DIP.south], underSteps, ceilingAt);
    wallAlong(model, side, [DIP.south, doorTop], underSteps, ceilingAt);
    wallAlong(model, side, [doorTop, HEAD], underSteps, ceilingAt);
    wallAlong(model, side, [HEAD, PASSAGE.north], () => { return -0.1; }, ceilingAt);
  }
  model.use({ map: "metal", colour: "#2a1613" });
  for (const [from, to] of [[MOUTH, DIP.north], [DIP.north, DIP.south], [DIP.south, doorTop]]) {
    face(model, [[-STAIR_HALF, ceilingAt(from), from], [STAIR_HALF, ceilingAt(from), from], [STAIR_HALF, ceilingAt(to), to], [-STAIR_HALF, ceilingAt(to), to]], [0, -1, 0.5], { largest: 0.8 });
  }
  // Ribs round the way, and a skirting beam that goes down with the steps.
  model.use({ map: "metal", colour: "#7a4539" });
  for (let z = TUNNEL.south + 0.05; z < HEAD - 0.4; z += 1.25) {
    const high = ceilingAt(z);
    for (const side of [-1, 1]) {
      model.bar([side * (STAIR_HALF - 0.04), underSteps(z), z], [side * (STAIR_HALF - 0.04), high, z], 0.08, 0.14);
    }
    model.bar([-STAIR_HALF, high - 0.05, z], [STAIR_HALF, high - 0.05, z], 0.14, 0.1);
  }
}

// The landing behind the third door, and the steps: slotted treads with a round
// pale nose over dark backs, between two beams.
function addSteps(model) {
  model.use({ map: "metal", colour: "#8a5044" });
  face(model, [[-STAIR_HALF, 0.02, HEAD], [STAIR_HALF, 0.02, HEAD], [STAIR_HALF, 0.02, PASSAGE.north - 0.12], [-STAIR_HALF, 0.02, PASSAGE.north - 0.12]], [0, 1, 0]);
  const [cellX, cellY, cellWide, cellTall] = SHEET.grate;
  const half = STAIR_HALF - 0.09;
  for (let step = 0; step < STEP_COUNT; step += 1) {
    const height = -STEP_HEIGHT * (step + 1);
    const back = HEAD - step * STEP_DEPTH;
    const front = back - STEP_DEPTH;
    model.use({ map: "plain", colour: DARK });
    face(model, [[-half, height, back], [half, height, back], [half, height + STEP_HEIGHT, back], [-half, height + STEP_HEIGHT, back]], [0, 0, -1], { largest: 1.4 });
    if (step < STEP_COUNT - 1) {
      model.use({ map: "metal", colour: "#6f3d32" });
      face(model, [[-half, height, back], [half, height, back], [half, height, front], [-half, height, front]], [0, 1, 0], { largest: 0.7 });
      model.use({ map: "sheet", colour: "#d08873" });
      face(model, [[-half + 0.1, height + 0.004, back], [half - 0.1, height + 0.004, back], [half - 0.1, height + 0.004, front + 0.045], [-half + 0.1, height + 0.004, front + 0.045]], [0, 1, 0], { largest: 0.9, cell: [cellX, cellY, cellWide, cellTall * 0.12] });
      model.use({ map: "metal", colour: "#dcae9f" });
      model.tube([[-half, height - 0.016, front], [half, height - 0.016, front]], 0.022, { sides: 6, isStraight: true });
    }
  }
  // The beams on both sides, down to the floor of the tunnel.
  for (const side of [-1, 1]) {
    const x = side * (STAIR_HALF - 0.05);
    model.use({ map: "metal", colour: "#9c5b4b" });
    model.bar([x, slopeAt(HEAD) - 0.02, HEAD + 0.05], [x, slopeAt(FOOT), FOOT], 0.09, 0.34);
    model.use({ map: "metal", colour: "#4a251e" });
    face(model, [[side * STAIR_HALF, slopeAt(FOOT), FOOT], [side * STAIR_HALF, slopeAt(FOOT), TUNNEL.south], [side * STAIR_HALF, slopeAt(TUNNEL.south), TUNNEL.south], [side * STAIR_HALF, slopeAt(FOOT), FOOT]], [side, 0, 0]);
  }
}

// A pale rail on each side, on brackets, and at the foot on posts.
function addRails(model) {
  for (const side of [-1, 1]) {
    const x = side * (STAIR_HALF - 0.13);
    model.use({ map: "metal", colour: "#d9b3a6", metres: 1 });
    for (const [height, thick] of [[0.95, 0.032], [0.55, 0.02]]) {
      model.tube([[x, slopeAt(HEAD) + height, HEAD - 0.1], [x, slopeAt(FOOT) + height, FOOT], [x, slopeAt(FOOT) + height, FOOT - 0.3]], thick, { sides: 8, isStraight: true });
    }
    model.use({ map: "metal", colour: "#6f3d32" });
    for (let z = FOOT; z < HEAD; z += STEP_DEPTH * 5) {
      model.bar([x, slopeAt(z) - 0.05, z], [x, slopeAt(z) + 0.95, z], 0.045);
    }
    model.bar([x, slopeAt(FOOT), FOOT - 0.3], [x, slopeAt(FOOT) + 0.95, FOOT - 0.3], 0.045);
  }
}

// Two short lamp bars, the only light on the way down.
function addStairLamps(model) {
  for (const z of STAIR_LAMPS) {
    const y = slopeAt(z) + 1.75;
    const x = -STAIR_HALF + 0.05;
    model.use({ map: "metal", colour: DARK });
    model.block(x, y - 0.1, z, 0.1, 0.2, 0.86, { corner: 0.04, bevel: 0.03 });
    model.use({ map: "plain", colour: "#ffe4e6", glow: 1.7 });
    for (const shift of [-0.2, 0.2]) {
      model.block(x + 0.05, y - 0.045, z + shift, 0.04, 0.08, 0.28, { corner: 0.02 });
    }
    model.halo(x + 0.2, y, z, 1.1, "#ffb9ae", 0.16, { wide: 1.4 });
  }
}

// Where the lamps on the way down hang, by z.
export const STAIR_LAMPS = [15.5, 13.2];

// All that is drawn of the stairs.
export function addStairs(model) {
  addShaftWalls(model);
  addSteps(model);
  addRails(model);
  addStairLamps(model);
}

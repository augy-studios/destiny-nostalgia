// Crypt Security: the things both floors share (see crypt-security-scene.js): fuse tubes, glowing
// columns, server columns, augment terminals, keypads and hoses, modelled on pictures of the raid.

import { pick } from "./crypt-security-scene-kit.js";
import { SHEET } from "./crypt-security-scene-paint.js";
import { BASEMENT_CEILING, COLUMNS, FLANGE_HEIGHT, FLANGE_WIDTH, wellCorners, wellMouth } from "./crypt-security-scene-plan.js";

const QUARTER = Math.PI / 2;

// The switches a glow can hang on. Slot 0 is always on.
export const SLOTS = { fuse: 1, foot: 7, keys: 13, lamp: 23, terminal: 29, grid: 34, fire: 44, pale: 45, darkSky: 46, lightSky: 47, spark: 48 };

const WHOLE = [0, 0, 1, 1];

export function addHose(model, points, radius, colour) {
  model.use({ map: "metal", colour });
  model.tube(points, radius, { sides: 6 });
}

// A picture from the sheet bent round an upright cylinder.
function curvedDecal(model, name, radius, middle, width, bottom, height) {
  const cell = SHEET[name];
  model.net(1, 8, (row, column) => {
    const angle = middle + ((column / 8 - 0.5) * width) / radius;
    return {
      point: [Math.sin(angle) * radius, bottom + height * row, Math.cos(angle) * radius],
      normal: [Math.sin(angle), 0, Math.cos(angle)],
      uv: [cell[0] + (cell[2] * column) / 8, 1 - cell[1] - cell[3] * (1 - row)],
    };
  }, true);
}

/* ---- A fuse: a fat white tube with a frosted window ---- */

export function addTube(model, x, z, index) {
  const isDark = index < 3;
  const white = pick(isDark, "#cfc4c0", "#e9efef");
  let front = QUARTER;
  if (isDark) {
    front = -QUARTER;
  }
  if (index % 3 === 0) {
    front += pick(isDark, -0.3, -0.3);
  } else if (index % 3 === 2) {
    front += 0.3;
  }
  model.at(x, 0, z);
  model.use({ map: "metal", colour: white });
  model.lathe(0, 0, 0, [[2.15, 0], [1.95, 0.05], [1.78, 0.16], [1.68, 0.34], [1.62, 0.7], [1.55, 0.82]], { segments: 32 });
  model.use({ map: "metal", colour: "#1c1c20" });
  model.lathe(0, 0, 0, [[1.55, 0.82], [1.46, 0.84], [1.46, 0.98], [1.52, 1], [1.52, 1.08], [1.46, 1.1], [1.46, 1.3], [1.54, 1.32], [1.54, 1.4], [1.32, 1.42]], { segments: 32 });
  model.use({ map: "metal", colour: white });
  model.lathe(0, 0, 0, [[1.32, 4.18], [1.52, 4.2], [1.52, 4.34], [1.47, 4.36], [1.47, 4.42], [1.52, 4.44], [1.5, 4.7], [1.5, 6.1]], { segments: 32 });
  model.lathe(0, 0, 0, [[1.5, 6.13], [1.5, 8.18], [1.46, 8.36], [1.32, 8.5], [1.1, 8.54], [0, 8.56]], { segments: 32 });
  model.use({ map: "plain", colour: "#26282a" });
  model.lathe(0, 0, 0, [[1.49, 6.1], [1.47, 6.115], [1.49, 6.13]], { segments: 32 });
  // The black flank between tubes, all round but in front.
  model.use({ map: "metal", colour: "#131216" });
  model.lathe(0, 0, 0, [[1.42, 1.4], [1.42, 4.2]], { segments: 28, from: front + 1.02, to: front + Math.PI * 2 - 1.02 });
  for (const side of [-1, 1]) {
    const angle = front + side * 1.02;
    model.use({ map: "metal", colour: "#2a2a2e" });
    model.bar([Math.sin(angle) * 1.4, 1.4, Math.cos(angle) * 1.4], [Math.sin(angle) * 1.4, 4.2, Math.cos(angle) * 1.4], 0.1, 0.12);
    // Hinges and bolts on the collar.
    model.use({ map: "metal", colour: "#3a3d40" });
    model.block(Math.sin(angle * 1.02) * 1.5, 4.5, Math.cos(angle * 1.02) * 1.5, 0.16, 0.2, 0.16, { corner: 0.05 });
  }
  // What stands behind the glass: a lit back, three ring lamps on top, and the core.
  model.use({ map: "frost", colour: "#1a2126", glow: 0.3, slot: SLOTS.fuse + index, metres: 1.7 });
  model.lathe(0, 0, 0, [[1.16, 1.42], [1.16, 4.18]], { segments: 24, from: front + 1.35, to: front + Math.PI * 2 - 1.35 });
  model.use({ map: "plain", colour: "#cfe6ff", glow: 1.9, slot: SLOTS.fuse + index });
  for (const reach of [1.14, 1.02, 0.9]) {
    model.lathe(0, 0, 0, [[reach - 0.035, 3.98], [reach + 0.035, 4], [reach - 0.02, 4.05]], { segments: 28 });
  }
  model.use({ map: "metal", colour: "#4d6472", glow: 0.3, slot: SLOTS.fuse + index, metres: 1 });
  model.lathe(0, 0, 0, [[0.62, 1.42], [0.62, 1.7], [0.5, 1.74], [0.42, 1.8], [0.42, 1.96], [0.34, 2]], { segments: 18 });
  model.lathe(0, 0, 0, [[0.34, 3.4], [0.42, 3.44], [0.42, 3.6], [0.55, 3.66], [0.55, 3.98]], { segments: 18 });
  model.use({ map: "plain", colour: "#e8f4ff", glow: 2.8, slot: SLOTS.fuse + index });
  model.lathe(0, 0, 0, [[0.24, 1.98], [0.27, 2.1], [0.27, 3.3], [0.24, 3.42]], { segments: 14 });
  model.use({ map: "metal", colour: "#59636a" });
  for (const side of [-1, 1]) {
    model.bar([Math.sin(front + side * 1.2) * 0.5, 1.7, Math.cos(front + side * 1.2) * 0.5], [Math.sin(front + side * 1.2) * 0.5, 3.7, Math.cos(front + side * 1.2) * 0.5], 0.06);
  }
  // The frosted glass in front, with its dark blotches.
  model.use({ map: "frost", mode: "blend", colour: pick(isDark, "#5b6a78", "#b4dbe4"), alpha: pick(isDark, 0.4, 0.62), glow: 0.24, slot: SLOTS.fuse + index, metres: 1.8 });
  model.lathe(0, 0, 0, [[1.38, 1.4], [1.38, 4.2]], { segments: 28, from: front - 1.03, to: front + 1.03 });
  // Red lights along the foot: they come on when the fuse is hurt.
  for (let part = 0; part < 9; part += 1) {
    const angle = front + (part - 4) * 0.115;
    model.at(x + Math.sin(angle) * 1.49, 1.18, z + Math.cos(angle) * 1.49, angle);
    model.use({ map: "plain", colour: "#241317", glow: 3.4, slot: SLOTS.foot + index });
    model.block(0, 0, 0, 0.1, 0.09, 0.03);
  }
  model.at(x, 0, z);
  model.use({ map: "sheet", colour: "#ffffff" });
  curvedDecal(model, "grille", 1.515, front, 2.1, 4.72, 1.1);
  curvedDecal(model, "vents", 1.69, front, 1.5, 0.34, 0.34);
  for (const side of [-1, 1]) {
    curvedDecal(model, "grille", 1.515, front + side * 2.2, 1.2, 4.78, 0.8);
  }
  // Small raised plates and a pipe up the side.
  model.use({ map: "metal", colour: white });
  for (const [shift, height] of [[0.9, 6.6], [-0.6, 7.3], [0.2, 5.95]]) {
    const angle = front + shift;
    model.at(x + Math.sin(angle) * 1.5, height, z + Math.cos(angle) * 1.5, angle);
    model.block(0, 0, 0, 0.24, 0.36, 0.07, { corner: 0.03 });
  }
  model.at(0, 0, 0);
  model.halo(x + Math.sin(front) * 1.5, 2.9, z + Math.cos(front) * 1.5, 5.2, "#7fb4e6", 0.2, { slot: SLOTS.fuse + index, wide: 0.9 });
}

/* ---- A glowing column with its black box ---- */

export function addGlowColumn(model, x, y, z, height, boxAngle) {
  model.at(x, y, z);
  model.use({ map: "metal", colour: "#f0f6f6" });
  model.lathe(0, 0, 0, [[1.05, 0], [1.02, 0.06], [0.9, 0.12], [0.8, 0.2], [0.76, 0.32], [0.69, 0.34]], { segments: 26 });
  model.use({ map: "none", mode: "spark", colour: "#a5dbf4", alpha: 0.6, glow: 0.62, metres: 2 });
  model.lathe(0, 0, 0, [[0.68, 0.34], [0.68, height - 0.5]], { segments: 26, around: 2 });
  model.use({ map: "metal", colour: "#6d7a62", metres: 3 });
  model.lathe(0, 0, 0, [
    [0.68, height - 0.52], [0.76, height - 0.5], [0.76, height - 0.34], [0.72, height - 0.33], [0.72, height - 0.3], [0.78, height - 0.29],
    [0.78, height - 0.06], [0.72, height], [0, height + 0.02],
  ], { segments: 26 });
  addColumnBox(model, x, y, z, height, boxAngle, 0.7);
  model.at(0, 0, 0);
  model.halo(x, y + height * 0.48, z, height * 1.5, "#9fe0f5", 0.14, { wide: 0.75 });
}

function addColumnBox(model, x, y, z, height, angle, radius) {
  model.at(x, y, z, angle);
  model.use({ map: "metal", colour: "#39424b" });
  model.block(0, height - 1.55, radius + 0.1, 0.66, 1.05, 0.36, { corner: 0.05, bevel: 0.03 });
  model.use({ map: "sheet", colour: "#b4bcc4", glow: 0.1 });
  model.decal("columnBox", 0, height - 1.02, radius + 0.29, 0.62, 1);
  for (const shift of [-0.13, 0.02, 0.15]) {
    addHose(model, [[shift, height - 1.5, radius + 0.1], [shift * 0.7, height - 2, radius + 0.09], [shift * 1.1, 0.5, radius + 0.08], [shift, 0.2, radius + 0.16]], 0.045, "#17191d");
  }
  const front = [x + Math.sin(angle) * (radius + 0.34), y + height - 0.72, z + Math.cos(angle) * (radius + 0.34)];
  model.at(0, 0, 0);
  model.halo(front[0], front[1], front[2], 0.4, "#ff2f38", 0.6);
}

/* ---- A black server column with white dashes ---- */

export function addDashColumn(model, x, y, z, height, turn, { hasSkirt = false } = {}) {
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: "#2d252d" });
  model.block(0, 0, 0, 1.72, 0.14, 1.72, { corner: 0.16, bevel: 0.05, steps: 2 });
  model.block(0, 0.14, 0, 1.5, height - 0.14, 1.36, { corner: 0.07, bevel: 0.05, steps: 1 });
  model.use({ map: "metal", colour: "#463b46" });
  model.block(0, height - 0.12, 0, 1.6, 0.16, 1.6, { corner: 0.08, bevel: 0.04 });
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      model.block(side * 0.7, 0.14, front * 0.7, 0.14, height - 0.26, 0.14, { corner: 0.04 });
    }
  }
  for (const front of [0, Math.PI]) {
    model.at(x, y, z, turn + front);
    model.use({ map: "dashColumn", colour: "#ffffff", glow: 1.4 });
    model.quad([-0.62, 0.2, 0.735], [0.62, 0.2, 0.735], [0.62, height - 0.16, 0.735], [-0.62, height - 0.16, 0.735], { cell: WHOLE });
    model.at(x, y, z, turn + front + QUARTER);
    model.use({ map: "sheet", colour: "#c8aab0" });
    model.quad([-0.6, 0.16, 0.755], [0.6, 0.16, 0.755], [0.6, height - 0.14, 0.755], [-0.6, height - 0.14, 0.755], { cell: SHEET.wires });
  }
  if (hasSkirt) {
    // The white moulded skirt with two slots.
    model.at(x, y, z, turn);
    model.use({ map: "metal", colour: "#d9cfe0" });
    model.block(0, 0, 0, 2.7, 0.08, 2.7, { corner: 0.5, bevel: 0.05, steps: 3 });
    for (const front of [-1, 1]) {
      for (const side of [-1, 1]) {
        model.block(side * 0.62, 0.05, front * 0.8, 0.62, 1.75, 0.16, { corner: 0.07, bevel: 0.06, steps: 2 });
      }
      model.block(0, 0.05, front * 0.8, 1.86, 0.75, 0.16, { corner: 0.07, bevel: 0.06, steps: 2 });
    }
    for (const side of [-1, 1]) {
      model.block(side * 0.85, 0.05, 0, 0.16, 1.75, 1.7, { corner: 0.07, bevel: 0.06, steps: 2 });
    }
  }
  model.at(0, 0, 0);
  for (const front of [-1, 1]) {
    model.halo(x + Math.sin(turn) * front * 1, y + height * 0.52, z + Math.cos(turn) * front * 1, height * 1.05, "#8fa8ff", 0.05, { wide: 0.7 });
  }
}

/* ---- The shaft under a window ---- */

// The slanting sides between a window and the oval mouth in the basement's ceiling: dashes in the
// dark room, bare metal in the light one. The `mode` "cover" is for the copy that is only drawn
// from below.
export function addShaft(model, place, index, mode) {
  const [x, z, floor] = COLUMNS[place][index];
  const corners = wellCorners(place, index, 0);
  const low = wellCorners(place, index, 1);
  const foot = BASEMENT_CEILING + FLANGE_HEIGHT;
  if (place === 1) {
    model.use({ map: "dashWall", mode, colour: "#ffffff", glow: 0.75 });
  } else {
    model.use({ map: "metal", mode, colour: "#8fa6ad", glow: 0.1 });
  }
  let along = 0;
  corners.forEach((corner, part) => {
    const next = (part + 1) % corners.length;
    const length = Math.hypot(low[next][0] - low[part][0], low[next][1] - low[part][1]);
    const start = along;
    along += length;
    function between(row, column, axis) {
      const down = row / 3;
      const top = corner[axis] * (1 - column) + corners[next][axis] * column;
      const bottom = low[part][axis] * (1 - column) + low[next][axis] * column;
      return top * (1 - down) + bottom * down;
    }
    model.net(3, 1, (row, column) => {
      const down = row / 3;
      const point = [between(row, column, 0), (floor - 0.1) * (1 - down) + foot * down, between(row, column, 1)];
      return { point, normal: [(x - point[0]) * 0.5, -0.3, (z - point[2]) * 0.5], uv: [(start + length * column) / 3.4, (down * (floor - foot)) / 3.4] };
    }, false);
  });
}

// The broad pale seal round the shaft's mouth, with a rubber line in it and a lip down through the
// ceiling: what frames the basement when you look down through the glass. `mode` is as for the shaft.
export function addFlange(model, place, index, mode) {
  const foot = BASEMENT_CEILING + FLANGE_HEIGHT;
  function ring(wider, height) {
    return wellMouth(place, index, wider).map(([x, z]) => { return [x, height, z]; }).reverse();
  }
  model.at(0, 0, 0);
  model.use({ map: "metal", mode, colour: pick(place === 1, "#a79db4", "#b3c6cb"), glow: 0.05 });
  model.loft([ring(FLANGE_WIDTH, foot), ring(FLANGE_WIDTH * 0.72, foot + 0.02), ring(FLANGE_WIDTH * 0.62, foot - 0.03)]);
  model.loft([ring(FLANGE_WIDTH * 0.5, foot - 0.03), ring(0.09, foot + 0.02), ring(0.02, foot - 0.02), ring(0, foot - 0.1), ring(0, BASEMENT_CEILING - 0.06)]);
  model.use({ map: "metal", mode, colour: "#1d1a22" });
  model.loft([ring(FLANGE_WIDTH * 0.62, foot - 0.03), ring(FLANGE_WIDTH * 0.5, foot - 0.03)]);
}

/* ---- An augment terminal ---- */

export function addBooth(model, terminal, slot) {
  const isBelow = terminal.y < -2;
  const white = pick(isBelow, "#b9a8a0", "#eceeec");
  model.at(terminal.x, terminal.y, terminal.z, terminal.turn);
  model.use({ map: "metal", colour: white });
  model.block(0, 0, 0, 2.5, 0.15, 2.3, { corner: 0.6, bevel: 0.05, steps: 5 });
  model.use({ map: "sheet", colour: "#cfc2ae" });
  const grate = SHEET.grate;
  model.quad([-0.8, 0.156, 1.02], [0.8, 0.156, 1.02], [0.8, 0.156, -0.8], [-0.8, 0.156, -0.8], { cell: grate, largest: 0.5 });
  // The back wall, its frame, and the glass sides with their black posts.
  model.use({ map: "metal", colour: "#7f7266" });
  model.block(0, 0.12, -1, 2, 2.16, 0.16, { corner: 0.06, bevel: 0.03 });
  model.use({ map: "sheet", colour: "#cdb8a0" });
  model.decal("boothBack", 0, 1.21, -0.905, 1.86, 2.1, 0.4);
  for (const side of [-1, 1]) {
    model.use({ map: "frost", mode: "blend", colour: "#8b8f8c", alpha: 0.24, metres: 3 });
    model.lathe(0, 0, 0, [[1.17, 0.2], [1.17, 2.2]], { segments: 26, from: pick(side > 0, 0.72, -2.45), to: pick(side > 0, 2.45, -0.72) });
    model.use({ map: "metal", colour: "#24221f" });
    for (const angle of [0.7, 1.62, 2.45]) {
      const edgeX = Math.sin(angle) * 1.18 * side;
      const edgeZ = Math.cos(angle) * 1.18;
      model.bar([edgeX, 0.14, edgeZ], [edgeX, 2.25, edgeZ], 0.06, 0.09);
    }
    model.use({ map: "metal", colour: white });
    model.bar([side * 0.8, 0.14, 0.94], [side * 0.8, 2.25, 0.94], 0.1, 0.05);
    model.use({ map: "metal", colour: "#24221f" });
    model.lathe(0, 0, 0, [[1.13, 1.16], [1.2, 1.17], [1.2, 1.22], [1.13, 1.23]], { segments: 26, from: pick(side > 0, 0.72, -2.45), to: pick(side > 0, 2.45, -0.72) });
  }
  // The round white roof with a dark underside, and the brass lamp.
  model.use({ map: "metal", colour: white });
  model.block(0, 2.24, 0, 2.62, 0.3, 2.5, { corner: 0.7, bevel: 0.1, steps: 6 });
  model.block(0, 2.5, 0, 2.2, 0.2, 2.1, { corner: 0.6, bevel: 0.09, steps: 5 });
  model.use({ map: "metal", colour: "#3a3b3a" });
  model.block(0, 2.68, 0, 1.5, 0.06, 1.4, { corner: 0.4, bevel: 0.03, steps: 3 });
  model.use({ map: "metal", colour: "#33271c" });
  model.lathe(0, 0, 0, [[1.1, 2.22], [0.62, 2.2], [0.6, 2.1], [0.44, 2.04], [0.42, 1.96], [0.3, 1.9], [0.14, 1.9]], { segments: 24 });
  model.use({ map: "plain", colour: "#ffd98a", glow: 2.6, slot });
  model.lathe(0, 0, 0, [[0, 1.87], [0.15, 1.88], [0.17, 1.9]], { segments: 16 });
  model.lathe(0, 0, 0, [[0.23, 1.895], [0.26, 1.9], [0.23, 1.91]], { segments: 18 });
  // The amber light: a soft cone and one thin beam.
  model.use({ map: "plain", mode: "add", colour: "#e09a28", glow: 0.1, slot });
  model.lathe(0, 0, 0, [[0.95, 0.2], [0.75, 0.7], [0.45, 1.3], [0.16, 1.88]], { segments: 20, fades: [0.05, 0.25, 0.5, 1] });
  model.lathe(0, 0, 0, [[0.5, 0.2], [0.36, 0.7], [0.24, 1.3], [0.1, 1.88]], { segments: 14, fades: [0.1, 0.35, 0.6, 1] });
  model.use({ map: "plain", mode: "add", colour: "#ffd94d", glow: 0.9, slot });
  model.tube([[0, 1.88, 0], [0.12, 0.17, 0.62]], 0.008, { sides: 4, isStraight: true });
  model.use({ map: "metal", colour: "#4a4036" });
  model.block(0.03, 0.15, -0.55, 0.42, 0.5, 0.4, { corner: 0.08, bevel: 0.05, steps: 2 });
  model.lathe(0.03, 0.65, -0.55, [[0.2, 0], [0.2, 0.05], [0.1, 0.12], [0.1, 0.2], [0, 0.2]], { segments: 14 });
  model.at(0, 0, 0);
  model.halo(terminal.x, terminal.y + 1.75, terminal.z, 1.5, "#ffc152", 0.2, { slot });
  model.halo(terminal.x, terminal.y + 1.2, terminal.z, 4, "#e08a24", 0.18, { slot });
}

/* ---- A keypad ---- */

// An upright box, flat on what it hangs on: a glowing white frame with its two top corners cut,
// black glass with pink keys in a blue burst, and a dark ledge below. The red panel beside the
// round door is the same thing.
export function addKeypad(model, x, y, z, turn, index, { lean = -0.12, size = 1, glowSlot = SLOTS.keys + index, gridSlot = SLOTS.grid + index } = {}) {
  model.at(x, y, z, turn, lean);
  const wide = 0.47 * size;
  const tall = 0.64 * size;
  function ring(inset, front) {
    const right = wide / 2 - inset;
    const top = tall / 2 - inset;
    const cut = 0.08 * size - inset * 0.5;
    return [[right, -top, front], [right, top - cut, front], [right - cut, top, front], [-right + cut, top, front], [-right, top - cut, front], [-right, -top, front]];
  }
  model.use({ map: "metal", colour: "#2c2732" });
  model.block(0, -tall * 0.5, -0.07, wide * 0.96, tall * 0.97, 0.22, { corner: 0.03, bevel: 0.03 });
  model.block(0, -tall * 0.5 - 0.075 * size, -0.03, wide * 0.86, 0.09 * size, 0.24, { corner: 0.02, bevel: 0.02 });
  model.use({ map: "metal", colour: "#cad7ee", glow: 0.12, slot: SLOTS.pale });
  model.loft([ring(0, 0.02), ring(0, 0.1), ring(0.012, 0.12)]);
  model.use({ map: "plain", colour: "#cad7ee", glow: 0.4, slot: SLOTS.pale });
  model.loft([ring(0.012, 0.12), ring(0.046 * size, 0.12), ring(0.054 * size, 0.07)]);
  model.use({ map: "sheet", colour: "#383038", glow: 1.05, slot: glowSlot });
  model.decal("keypad", 0, 0, 0.075, wide * 0.82, tall * 0.86);
  // The hologram grid that only an augment shows lies right on the box, frame and all.
  model.use({ map: "plain", mode: "add", colour: "#ffffff", glow: 1, slot: gridSlot });
  const front = 0.128;
  for (let line = 0; line <= 4; line += 1) {
    const across = (line / 4 - 0.5) * wide;
    model.quad([across - 0.011, -tall * 0.5, front], [across + 0.011, -tall * 0.5, front], [across + 0.011, tall * 0.5, front], [across - 0.011, tall * 0.5, front], { largest: 5 });
  }
  for (let line = 0; line <= 6; line += 1) {
    const up = (line / 6 - 0.5) * tall;
    model.quad([-wide * 0.5, up - 0.011, front], [wide * 0.5, up - 0.011, front], [wide * 0.5, up + 0.011, front], [-wide * 0.5, up + 0.011, front], { largest: 5 });
  }
  model.use({ map: "plain", mode: "add", colour: "#ffffff", glow: 0.1, slot: gridSlot });
  model.quad([-wide * 0.5, -tall * 0.5, front - 0.004], [wide * 0.5, -tall * 0.5, front - 0.004], [wide * 0.5, tall * 0.5, front - 0.004], [-wide * 0.5, tall * 0.5, front - 0.004], { largest: 5 });
  model.at(0, 0, 0);
  const aheadX = Math.sin(turn);
  const aheadZ = Math.cos(turn);
  model.halo(x + aheadX * 0.3, y, z + aheadZ * 0.3, 1.5 * size, "#ffffff", 0.13, { slot: gridSlot });
  model.halo(x + aheadX * 0.25, y, z + aheadZ * 0.25, 1.1 * size, "#b9c8ff", 0.07, { slot: glowSlot });
}

/* ---- Pieces that move by themselves ---- */

// The white shutter that slides over a shut fuse, standing where the tube stands.
export function addShutter(model, index) {
  const isDark = index < 3;
  let front = pick(isDark, -QUARTER, QUARTER);
  if (index % 3 === 0) {
    front -= 0.3;
  } else if (index % 3 === 2) {
    front += 0.3;
  }
  model.at(0, 0, 0);
  model.use({ map: "metal", colour: pick(isDark, "#a89c98", "#e2e9ea") });
  const profile = [[1.43, 1.4]];
  for (let step = 0; step < 7; step += 1) {
    const low = 1.4 + step * 0.4;
    profile.push([1.47, low + 0.03], [1.47, low + 0.35], [1.43, low + 0.38]);
  }
  model.lathe(0, 0, 0, profile, { segments: 24, from: front - 1.06, to: front + 1.06 });
}

// The round door of the way down, in its own frame, facing the front.
export function addVault(model) {
  model.at(0, 0, 0);
  model.use({ map: "metal", colour: "#8d8788" });
  model.block(0, -1.38, -0.06, 2.72, 2.76, 0.16, { corner: 0.3, bevel: 0.05, steps: 4 });
  model.use({ map: "sheet", colour: "#e4dcdc", glow: 0.12 });
  model.decal("vault", 0, 0, 0.105, 2.66, 2.7, 0.5);
  model.at(0, 0, 0.1, 0, QUARTER);
  model.use({ map: "metal", colour: "#6b6568" });
  model.lathe(0, 0, 0, [[0.36, 0], [0.36, 0.05], [0.32, 0.08], [0.1, 0.09], [0, 0.09]], { segments: 22 });
  model.at(0, 0, 0);
}

// A hologram of an augment: "o" Operator, "s" Scanner. Drawn twice, a little apart, for depth.
export function addHologram(model, kind, size) {
  const name = pick(kind === "o", "operator", "scanner");
  model.at(0, 0, 0);
  if (kind === "o") {
    // A dark red layer behind the glow, so the figure stands out against the amber wall.
    model.use({ map: "sheet", mode: "solid", colour: "#300000", glow: 0 });
    model.decal(name, 0, 0, -0.02, size, size);
  }
  model.use({ map: "sheet", mode: "add", colour: pick(kind === "o", "#ff2412", "#ffd27a"), glow: pick(kind === "o", 0.9, 1.6) });
  model.decal(name, 0, 0, 0, size, size);
  model.use({ map: "sheet", mode: "add", colour: pick(kind === "o", "#ff3a24", "#ffd27a"), glow: 0.7 });
  model.decal(name, 0.012, 0.008, -0.04, size * 1.03, size * 1.03);
  model.halo(0, 0, 0, size * 1.7, pick(kind === "o", "#ff2a1c", "#ffb63a"), 0.14);
}

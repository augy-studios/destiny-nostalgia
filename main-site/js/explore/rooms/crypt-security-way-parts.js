// Explore, Restricted: what several rooms on the way in share: the walls with a
// door, their mats and lamps, the painted marks, and what lies about: bundles,
// scraps and the dead Servitors in their nets. A room that one walks through to
// the west is made in a frame of its own (inRoom): x goes to the right, y up from
// its floor, and z back to where one came from.
import { makeRandom, SHEET } from "../../play/crypt-security-scene-paint.js";
import { addDoorMat, addStar } from "./crypt-security-hall-walls.js";
import { addDoorFrame, addGrip, addStripCase, addTriangles, addWallWithDoor, face } from "./crypt-security-stairs-doors.js";
import { AXIS } from "./crypt-security-way-plan.js";

const QUARTER = Math.PI / 2;
export const DOOR_UP = 1.44;
export const STRIP_AT = { across: 1.94, up: DOOR_UP };

// Turns the modeller to one who walks west into a room that begins at an x.
export function inRoom(model, { east }, floor) {
  model.at(east, floor, AXIS, QUARTER);
}

// The path of a moulding along one side of such a room, `reach` metres from its
// middle and from one distance to another, so that its [out, up] goes inwards.
export function sidePath(side, reach, from, to) {
  if (side > 0) {
    return [[reach, -to], [reach, -from]];
  }
  return [[-reach, -from], [-reach, -to]];
}

// A flat piece of wall, floor or ceiling between two corners. `facing` as in face().
export function sheetOf(model, corners, facing, largest = 1.2) {
  face(model, corners, facing, { largest });
}

// A wall with a door in it, in the modeller's own frame (it faces +z): the wall,
// the frame, a slot of light over it, the grip, the holes and vents beside it.
// `side` is -1 where the strip hangs on the left.
export function addDoorWall(model, { half, high, wall, frame, seam, side = 1, lamps = 3, lampColour = "#f2f4ff", mat = "#eef2f2" }) {
  model.use({ map: "metal", colour: wall, metres: 8 });
  addWallWithDoor(model, [-half, half, 0, high], [0, DOOR_UP], 0.7);
  addDoorFrame(model, [0, DOOR_UP], 0.2, { frame, inside: "#0d0e10", reach: 0.27, out: 0.12 });
  // Two seams beside the door, and one over it.
  model.use({ map: "plain", colour: seam });
  for (const across of [-half * 0.72, half * 0.72]) {
    model.quad([across - 0.01, 0.05, 0.006], [across + 0.01, 0.05, 0.006], [across + 0.01, high, 0.006], [across - 0.01, high, 0.006], { largest: 4 });
  }
  model.quad([-half, 2.96, 0.006], [half, 2.96, 0.006], [half, 2.98, 0.006], [-half, 2.98, 0.006], { largest: 4 });
  // The dark slot over the door with its lamps.
  model.use({ map: "plain", colour: "#101113" });
  model.block(0, 3.06, 0.01, Math.min(half * 1.6, 5), 0.13, 0.05, { corner: 0.02 });
  model.use({ map: "plain", colour: lampColour, glow: 3 });
  for (let index = 0; index < lamps; index += 1) {
    model.block((index - (lamps - 1) / 2) * 0.62, 3.09, 0.035, 0.54, 0.07, 0.04, { corner: 0.01 });
  }
  if (lamps > 0) {
    model.halo(0, 3.1, 0.3, 1.3, lampColour, 0.3, { wide: 2.8 });
  }
  addStripCase(model, side * STRIP_AT.across, STRIP_AT.up);
  addGrip(model, -side * STRIP_AT.across, STRIP_AT.up);
  addTriangles(model, side * 2.24, 0.5, 14, side);
  // Low vents, a round lock and small yellow prints.
  model.use({ map: "plain", colour: "#17181a" });
  for (const across of [-half + 0.8, half - 0.8]) {
    if (Math.abs(across) > 2.2) {
      model.block(across, 0.2, 0.004, 0.62, 0.13, 0.02, { corner: 0.04, bevel: 0 });
    }
  }
  model.block(-side * 2.05, 2.62, 0.004, 0.13, 0.13, 0.03, { corner: 0.06, bevel: 0.01, steps: 2 });
  model.use({ map: "plain", colour: "#b98a34" });
  for (let index = 0; index < 4; index += 1) {
    model.block(side * (1.86 + (index % 2) * 0.08), 2.34 + Math.floor(index / 2) * 0.09, 0.003, 0.045, 0.045, 0.01, { corner: 0.02, bevel: 0 });
  }
  addDoorMat(model, 0.86, mat);
}

// Three broad arrowheads that point away from a door, on both its sides.
export function addDoorArrows(model, up, colour) {
  model.use({ map: "plain", colour, glow: 0.12 });
  for (const side of [-1, 1]) {
    for (let index = 0; index < 3; index += 1) {
      const near = 2.2 + index * 0.4;
      for (const half of [-1, 1]) {
        sheetOf(model, [[side * near, up + half * 0.44, 0.012], [side * (near + 0.33), up + half * 0.44, 0.012], [side * (near + 0.58), up + half * 0.02, 0.012], [side * (near + 0.25), up + half * 0.02, 0.012]], [0, 0, 1]);
      }
    }
  }
}

// The star on its stem, flat on a wall in the modeller's own frame.
export function addFlatStar(model, x, y, half, stem, colour, { thick = 0.16, out = 0.012, glow = 0 } = {}) {
  model.use({ map: "plain", colour, glow });
  addStar(model, (across, up) => { return { point: [x + across, y + up, out], normal: [0, 0, 1] }; }, half, stem, thick);
}

// The raid's mark on a floor: an open ring with a round eye and two small stars.
export function addRingMark(model, x, y, z, size, colour) {
  model.at(x, y, z);
  model.use({ map: "plain", colour });
  model.lathe(0, 0, 0, [[size, 0], [size * 0.72, 0]], { segments: 40, from: 0.75, to: 5.75 });
  model.lathe(size * 1.12, 0.0005, size * 0.18, [[size * 0.62, 0], [size * 0.4, 0]], { segments: 30, from: 1.2, to: 6.6 });
  for (const [across, along, half] of [[size * 0.5, size * 0.86, size * 0.36], [-size * 0.1, -size * 1.06, size * 0.27]]) {
    addStar(model, (right, up) => { return { point: [across + right, 0.001, along - up], normal: [0, 1, 0] }; }, half, 0, 0.1);
  }
  model.at(0, 0, 0);
}

// A long soft streak of light on a shiny floor, along x or z in the modeller's own
// frame: bright in its middle, nothing at its edges.
export function addStreak(model, [fromX, fromZ], [toX, toZ], wide, colour, glow, y = 0.012) {
  const long = Math.hypot(toX - fromX, toZ - fromZ);
  const [alongX, alongZ] = [(toX - fromX) / long, (toZ - fromZ) / long];
  model.use({ map: "plain", mode: "add", colour, glow });
  model.net(4, 2, (row, column) => {
    const share = row / 4;
    const aside = (column - 1) * wide * 0.5;
    return {
      point: [fromX + (toX - fromX) * share - alongZ * aside, y, fromZ + (toZ - fromZ) * share + alongX * aside],
      normal: [0, 1, 0],
      uv: [0.5, 0.5],
      fade: Number(column === 1) * Math.sin(Math.PI * Math.min(1, Math.max(0, 0.08 + share * 0.84))),
    };
  }, true);
}

// Black bits of broken machine on a floor.
export function addScraps(model, seed, count, spotOf) {
  const random = makeRandom(seed);
  model.use({ map: "metal", colour: "#16171a" });
  for (let index = 0; index < count; index += 1) {
    const [x, y, z] = spotOf(random(), random());
    const long = 0.08 + random() * 0.24;
    model.at(x, y, z, random() * 6);
    model.block(0, 0.003, 0, long, 0.02 + random() * 0.05, 0.05 + random() * 0.07, { corner: 0.01, bevel: 0.01 });
    if (index % 3 === 0) {
      model.block(long * 0.5, 0.003, 0.08, 0.05, 0.05, 0.2 + random() * 0.1, { corner: 0.01, bevel: 0.01 });
    }
  }
  model.at(0, 0, 0);
}

// Something heavy under a cloth that falls in folds to the floor.
export function addBundle(model, [x, y, z], turn, [wide, tall, deep], colour, seed = 1) {
  const around = 28;
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour, metres: 2.4 });
  // From the middle of its top out over the edge and down.
  const rows = [[0, 1], [0.55, 1.01], [0.86, 0.96], [0.97, 0.8], [1.0, 0.45], [1.08, 0.12], [1.16, 0.01]];
  function placeAt(row, column) {
    const angle = (column / around) * Math.PI * 2;
    const [reach, high] = rows[row];
    const power = 0.42;
    const across = Math.sign(Math.cos(angle)) * Math.pow(Math.abs(Math.cos(angle)), power);
    const along = Math.sign(Math.sin(angle)) * Math.pow(Math.abs(Math.sin(angle)), power);
    const fold = 1 + 0.05 * Math.sin(angle * 9 + seed * 2.1 + row * 0.4) * Math.max(0, row - 2) * 0.5;
    const sag = 1 - 0.09 * Math.sin(angle * 3 + seed) * reach - 0.05 * Math.sin(angle * 5 + seed * 3) * reach;
    return [across * reach * fold * wide * 0.5, Math.max(0.006, high * tall * sag), along * reach * fold * deep * 0.5];
  }
  model.net(rows.length - 1, around, (row, column) => {
    const [first, second] = [placeAt(row, column), placeAt(row, column + 1)];
    const [above, below] = [placeAt(Math.max(0, row - 1), column), placeAt(Math.min(rows.length - 1, row + 1), column)];
    const one = [0, 1, 2].map((part) => { return second[part] - first[part]; });
    const other = [0, 1, 2].map((part) => { return below[part] - above[part]; });
    let normal = [other[1] * one[2] - other[2] * one[1], other[2] * one[0] - other[0] * one[2], other[0] * one[1] - other[1] * one[0]];
    const long = Math.hypot(...normal);
    if (row === 0 || long < 0.00001) {
      normal = [0, 1, 0];
    } else {
      const way = Math.sign(normal[0] * first[0] + normal[1] * 0.3 + normal[2] * first[2]) / long;
      normal = normal.map((part) => { return part * way; });
    }
    return { point: first, normal, uv: null };
  }, false);
  // Two straps.
  model.use({ map: "plain", colour: "#1c1c1e" });
  for (const side of [-0.24, 0.24]) {
    model.block(side * wide, tall * 1.005, 0, 0.05, 0.012, deep * 0.8, { corner: 0, bevel: 0 });
  }
  model.at(0, 0, 0);
}

// A dead Servitor: a round body in worn plates with a dark eye, a crown and stumps.
export function addServitorBody(model, [x, y, z], turn, lean, size, colour, eyeGlow) {
  model.at(x, y, z, turn, lean);
  model.use({ map: "metal", colour, metres: 2 });
  model.lathe(0, 0, 0, [[0, -0.92], [0.42, -0.84], [0.72, -0.6], [0.92, -0.26], [0.96, 0.06], [0.86, 0.42], [0.62, 0.72], [0.3, 0.88], [0, 0.92]].map(([out, up]) => { return [out * size, up * size]; }), { segments: 20 });
  model.use({ map: "metal", colour: "#2b2a26" });
  model.lathe(0, 0, 0, [[0.955, -0.14], [1.02, -0.1], [1.02, 0.06], [0.97, 0.1]].map(([out, up]) => { return [out * size, up * size]; }), { segments: 20 });
  // Plates over its sides and its crown.
  model.use({ map: "metal", colour });
  for (const side of [-1, 1]) {
    model.block(side * size * 0.86, -size * 0.45, 0, size * 0.34, size * 0.86, size * 0.9, { corner: size * 0.12, bevel: size * 0.08, steps: 2 });
    model.tube([[side * size * 0.7, -size * 0.6, size * 0.2], [side * size * 0.92, -size * 1.05, size * 0.34], [side * size * 0.8, -size * 1.4, size * 0.2]], size * 0.07, { sides: 5, pieces: 4 });
  }
  model.block(0, size * 0.72, -size * 0.1, size * 0.9, size * 0.3, size * 0.8, { corner: size * 0.14, bevel: size * 0.09, steps: 2 });
  // The eye in its ring.
  model.at(x, y, z, turn, QUARTER + lean);
  model.use({ map: "metal", colour: "#1d1c1a" });
  model.lathe(0, size * 0.8, 0, [[size * 0.5, 0], [size * 0.48, size * 0.16], [size * 0.36, size * 0.2], [size * 0.3, size * 0.08]], { segments: 18 });
  model.use({ map: "plain", colour: "#0b0a0a" });
  model.lathe(0, size * 0.84, 0, [[size * 0.32, 0], [0, size * 0.1]], { segments: 14 });
  model.at(x, y, z, turn, lean);
  model.use({ map: "plain", mode: "add", colour: "#ff2a16", glow: eyeGlow });
  for (const [across, up] of [[0.62, 0.34], [-0.55, 0.42]]) {
    model.block(across * size, up * size, size * 0.72, 0.05, 0.05, 0.05, { bevel: 0 });
    model.halo(across * size, up * size, size * 0.8, 0.5, "#ff2a16", 0.5);
  }
  model.at(0, 0, 0);
}

// A net that hangs from the ceiling with two or three of them in it.
export function addNet(model, [x, y, z], top, size, seed, { eyeGlow = 1.6, isEmpty = false } = {}) {
  const random = makeRandom(seed);
  if (!isEmpty) {
    addServitorBody(model, [x - size * 0.28, y, z], random() * 6, 0.35, size * 0.62, "#6f6a52", eyeGlow);
    addServitorBody(model, [x + size * 0.34, y + size * 0.52, z + size * 0.1], random() * 6, -0.4, size * 0.52, "#5f5b48", eyeGlow);
  }
  model.at(x, y, z);
  model.use({ map: "metal", colour: "#15140f" });
  const strands = 14;
  const rows = 11;
  // How wide the net hangs at a share of the way up.
  function reachAt(share) {
    return size * (0.12 + 1.02 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, share * 0.84 + 0.05))), 0.6) * (1 - share * 0.52));
  }
  function placeAt(turns, share) {
    const reach = reachAt(share);
    return [Math.cos(turns) * reach, -size * 1.02 + share * size * 3.1, Math.sin(turns) * reach];
  }
  for (const way of [-1, 1]) {
    for (let strand = 0; strand < strands; strand += 1) {
      for (let row = 0; row < rows; row += 1) {
        const [from, to] = [row, row + 1].map((step) => { return placeAt(((strand + way * step * 0.5) / strands) * Math.PI * 2, step / rows); });
        const thick = 0.014;
        model.quad([from[0], from[1] - thick, from[2]], [to[0], to[1] - thick, to[2]], [to[0], to[1] + thick, to[2]], [from[0], from[1] + thick, from[2]], { largest: 9 });
      }
    }
  }
  // The rope up to the ceiling, with a tail of torn cloth.
  model.use({ map: "metal", colour: "#5a2a1c" });
  model.tube([[0, size * 2, 0], [0.03, (top - y + size * 2) / 2, 0], [0, top - y, 0]], 0.035, { sides: 5, pieces: 4 });
  model.quad([0.02, size * 1.5, 0], [0.24, size * 1.4, 0.05], [0.3, size * 2.2, 0.04], [0.02, size * 2.4, 0]);
  model.at(0, 0, 0);
}

// The perforated olive lid of one of the House's cases, or the case itself.
export function addOliveCase(model, [x, y, z], turn, [wide, tall, deep], { lean = 0 } = {}) {
  model.at(x, y, z, turn, lean);
  model.use({ map: "metal", colour: "#5d5b3e" });
  model.block(0, 0, 0, wide, tall, deep, { corner: 0.08, bevel: 0.06, steps: 2 });
  model.use({ map: "sheet", colour: "#6a6748" });
  model.quad([-wide * 0.42, tall * 0.12, deep / 2 + 0.006], [wide * 0.42, tall * 0.12, deep / 2 + 0.006], [wide * 0.42, tall * 0.62, deep / 2 + 0.006], [-wide * 0.42, tall * 0.62, deep / 2 + 0.006], { cell: SHEET.grate });
  model.use({ map: "metal", colour: "#8a5a22" });
  model.block(0, tall * 0.68, deep / 2, wide * 0.94, tall * 0.13, 0.03, { corner: 0.01 });
  model.at(0, 0, 0);
}

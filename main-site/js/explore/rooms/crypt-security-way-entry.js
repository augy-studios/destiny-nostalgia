// Explore, Restricted: the first two rooms behind the porch's gate, after a video
// of the raid: the near black storage room, and the high white entry hall, which
// the House has filled with cases, cloths and an old crane. One comes in from the
// north here and turns right to the ledge with the door. In the building's frame
// (crypt-security-plan.js).
import { SHEET } from "../../play/crypt-security-scene-paint.js";
import { AXIS, ENTRY, GATE, HIGH, RAMP, smoothShare, STORAGE } from "./crypt-security-way-plan.js";
import { addBundle, addDoorWall, addFlatStar, addNet, addOliveCase, addRingMark, addScraps, addServitorBody, inRoom, sheetOf } from "./crypt-security-way-parts.js";

const QUARTER = Math.PI / 2;
const RED = "#7f2c2a";
const LEAF_WIDE = 1.75;
// The bulkhead with the painting, and the recess with the door behind it.
const BULKHEAD = { x: -20.4, half: 5.6, low: HIGH + 3.05, high: HIGH + 5.95 };
const RECESS_HALF = 4.5;
// From here on the ledge is flat.
const LEDGE = -14;

// The wall with a gate that stands ajar, seen from one side: its two leaves carry
// one half each of a round relief. `place` is [x, z, turn]; it faces +z of that.
function addGateWall(model, [x, z, turn], { left, right, top, high, wall, leaf, mark, trim }) {
  const reach = GATE.half + LEAF_WIDE;
  model.at(x, 0, z, turn);
  model.use({ map: "metal", colour: wall, metres: 8 });
  for (const [from, to, low, up] of [[left, -reach, 0, high], [reach, right, 0, high], [-reach, reach, top, high]]) {
    model.quad([from, low, 0], [to, low, 0], [to, up, 0], [from, up, 0], { largest: 1 });
  }
  for (const side of [-1, 1]) {
    model.at(x, 0, z, turn);
    model.use({ map: "metal", colour: leaf });
    model.block(side * (GATE.half + LEAF_WIDE / 2), 0, -0.13, LEAF_WIDE - 0.02, top, 0.16, { corner: 0.02, bevel: 0.02, largest: 0.9 });
    model.use({ map: "metal", colour: trim });
    model.block(side * (GATE.half + 0.07), 0.02, -0.12, 0.14, top - 0.04, 0.26, { corner: 0.02, bevel: 0.02 });
    model.block(side * (reach + 0.12), 0, 0.03, 0.26, top + 0.2, 0.16, { corner: 0.03, bevel: 0.03 });
    // The rings of the relief, each half round the edge of its leaf.
    model.at(x, 2.3, z, turn, QUARTER);
    let from = 0;
    if (side < 0) {
      from = Math.PI;
    }
    const middle = side * (GATE.half + 0.01);
    model.use({ map: "metal", colour: mark });
    model.lathe(middle, -0.05, 0, [[1.62, 0], [1.6, 0.05], [1.32, 0.05], [1.3, 0]], { segments: 44, from, to: from + Math.PI });
    model.lathe(middle, -0.05, 0, [[0.98, 0], [0.96, 0.04], [0.8, 0.04], [0.78, 0]], { segments: 32, from, to: from + Math.PI });
    model.lathe(middle, -0.05, 0, [[0.42, 0], [0.4, 0.09], [0, 0.11]], { segments: 24, from, to: from + Math.PI });
    model.at(x, 0, z, turn);
    for (const angle of [0.5, 0, -0.5]) {
      const [across, up] = [Math.cos(angle), Math.sin(angle)];
      model.bar([middle + side * across * 1.02, 2.3 + up * 1.02, -0.03], [middle + side * across * 1.28, 2.3 + up * 1.28, -0.03], 0.07, 0.05, true);
    }
  }
  model.use({ map: "metal", colour: trim });
  model.block(0, top, 0.03, reach * 2 + 0.5, 0.26, 0.16, { corner: 0.03, bevel: 0.03 });
  model.at(0, 0, 0);
}

/* ---- The storage room ---- */

export function addStorage(model) {
  const { west, east, north, south, top } = STORAGE;
  model.at(0, 0, 0);
  model.use({ map: "floor", colour: "#3c474a", metres: 7 });
  sheetOf(model, [[west, 0, north - 0.5], [east, 0, north - 0.5], [east, 0, south + 0.6], [west, 0, south + 0.6]], [0, 1, 0], 1.1);
  addRingMark(model, -0.9, 0.012, -17.4, 1.15, "#aeb8b8");
  model.use({ map: "metal", colour: "#1c2022" });
  sheetOf(model, [[west, top, north], [east, top, north], [east, top, south], [west, top, south]], [0, -1, 0], 2);
  // The two long walls lean out below a dark band, with panels and rows of holes.
  for (const [x, side] of [[west, 1], [east, -1]]) {
    model.at(x, 0, (north + south) / 2, side * QUARTER);
    const half = (south - north) / 2;
    model.use({ map: "metal", colour: "#5d6a6e" });
    model.sweep([[-half, 0], [half, 0]], [[0.7, 0], [0.62, 0.3], [0.1, 0.55], [0.05, 2.5], [0.45, 3.4], [0.5, top]], { largest: 1.1 });
    model.use({ map: "plain", colour: "#101314" });
    model.quad([-half, 0.62, 0.16], [half, 0.62, 0.16], [half, 0.72, 0.158], [-half, 0.72, 0.158], { largest: 5 });
    for (let across = -half + 1; across < half; across += 2.3) {
      model.quad([across, 0.8, 0.105], [across + 0.025, 0.8, 0.105], [across + 0.025, 2.5, 0.062], [across, 2.5, 0.062], { largest: 5 });
      for (let hole = 0; hole < 9; hole += 1) {
        model.block(across + 0.12, 1.1 + hole * 0.13, 0.1, 0.035, 0.035, 0.02, { bevel: 0 });
      }
    }
    // Upright lamps set into the wall.
    for (const across of [-half * 0.55, half * 0.45]) {
      model.use({ map: "metal", colour: "#2b3032" });
      model.block(across, 1.25, 0.06, 0.95, 1.5, 0.08, { corner: 0.12, bevel: 0.03, steps: 2 });
      model.use({ map: "plain", colour: "#8fb4bd", glow: 0.1 });
      model.block(across, 1.36, 0.1, 0.74, 1.28, 0.06, { corner: 0.08, bevel: 0.02, steps: 2 });
    }
  }
  model.at(0, 0, 0);
  addGateWall(model, [GATE.x, south, Math.PI], { left: -(east - GATE.x), right: GATE.x - west, top: 3.7, high: top, wall: "#56646a", leaf: "#39434a", mark: "#6b7a80", trim: "#23292c" });
  addGateWall(model, [GATE.x, north, 0], { left: west - GATE.x, right: east - GATE.x, top: 4.05, high: top, wall: "#454a4d", leaf: "#3a3536", mark: "#6a5a58", trim: "#23292c" });
  // Fat pipes and ducts under the ceiling.
  model.use({ map: "metal", colour: "#4a5457" });
  for (const [x, up, thick] of [[-5.6, 3.7, 0.3], [-4.6, 3.85, 0.16], [4.4, 3.72, 0.26], [5.2, 3.86, 0.14]]) {
    model.tube([[x, up, north + 0.1], [x, up, south - 0.1]], thick, { sides: 10, isStraight: true });
  }
  model.use({ map: "metal", colour: "#23282a" });
  for (const z of [-21.4, -18.2, -15]) {
    model.block(0, top - 0.32, z, east - west - 0.8, 0.3, 0.34, { corner: 0.04 });
    for (const x of [-5.6, 4.4]) {
      model.at(x, 3.7, z + 0.6, 0, QUARTER);
      model.lathe(0, -0.05, 0, [[0.26, 0], [0.38, 0.01], [0.38, 0.13], [0.26, 0.14]], { segments: 14 });
      model.at(0, 0, 0);
    }
  }
  // A mat of dark slots runs before the far gate.
  model.use({ map: "metal", colour: "#272d30" });
  model.block(-0.5, 0, south - 0.75, 9, 0.03, 0.8, { corner: 0.05, bevel: 0.01 });
  model.use({ map: "sheet", colour: "#59666b" });
  for (const x of [-4, -2.25, 1.25, 3]) {
    model.quad([x - 0.85, 0.036, south - 0.45], [x + 0.85, 0.036, south - 0.45], [x + 0.85, 0.036, south - 1.05], [x - 0.85, 0.036, south - 1.05], { cell: SHEET.grate });
  }
  // What the House keeps here: bundles under cloths and a big dark box.
  addBundle(model, [4.6, 0, -15.2], 0.12, [2.6, 1.1, 1.4], "#4f4c3c", 1);
  addBundle(model, [5, 0, -18.2], -0.2, [1.7, 1.3, 2.4], "#59584a", 2);
  addBundle(model, [-5.4, 0, -21.4], 0.3, [2, 1.2, 1.6], "#4b4a40", 4);
  model.at(-4.3, 0, -18.3, 0.25);
  model.use({ map: "metal", colour: "#34372f" });
  model.block(0, 0.06, 0, 1.7, 1.15, 1.3, { corner: 0.1, bevel: 0.08, steps: 2 });
  model.use({ map: "metal", colour: "#1c1f1d" });
  model.block(0, 1.21, 0, 1.5, 0.14, 1.1, { corner: 0.12, bevel: 0.05, steps: 2 });
  model.block(0, 0, 0, 1.82, 0.12, 1.42, { corner: 0.05 });
  model.use({ map: "plain", colour: "#58b8ff", glow: 2.2 });
  model.block(0.86, 0.66, 0.2, 0.03, 0.09, 0.09, { corner: 0.02 });
  model.at(0, 0, 0);
  // A torn sheet that hangs from the ceiling.
  model.use({ map: "metal", colour: "#41443c" });
  model.net(6, 8, (row, column) => {
    const [across, down] = [column / 8, row / 6];
    const fall = down * (1.5 + 0.5 * Math.sin(column * 2.1));
    return { point: [-3.6 + across * 2.6, top - 0.05 - fall - Math.sin(across * Math.PI) * 0.35, -15.2 + Math.sin(column * 1.7) * 0.12], normal: [0, 0.2, -1], uv: [across, down] };
  }, false);
  addScraps(model, 5, 34, (first, second) => { return [west + 1.5 + first * 11, 0.003, north + 1 + second * 9.5]; });
  // The old arm that reaches across the porch's gate.
  model.use({ map: "metal", colour: "#7d6f63" });
  model.tube([[1.9, 4.0, -24.5], [0.4, 3.35, -24.55]], 0.19, { sides: 10, isStraight: true });
  model.tube([[0.4, 3.35, -24.55], [-1.5, 2.55, -24.6]], 0.055, { sides: 7, isStraight: true });
}

/* ---- The entry hall ---- */

// The floor, the bank up to the ledge, and the ledge itself.
function addEntryFloor(model) {
  const { east, north, south, west } = ENTRY;
  const foot = -10.4;
  // Small enough for the patches of light on it (crypt-security-way.js).
  let tile = 0.5;
  if (model.isCoarse()) {
    tile = 0.95;
  }
  model.at(0, 0, 0);
  model.use({ map: "metal", colour: "#dfeaea", metres: 8 });
  sheetOf(model, [[foot, 0, north], [east, 0, north], [east, 0, south], [foot, 0, south]], [0, 1, 0], tile);
  const bank = [];
  for (let step = 0; step <= 6; step += 1) {
    const x = foot - 3.6 * (step / 6);
    bank.push([x - LEDGE, HIGH * smoothShare(step / 6)]);
  }
  model.sweep([[LEDGE, south], [LEDGE, north]], bank, { largest: 1.1 });
  sheetOf(model, [[BULKHEAD.x, HIGH, north], [LEDGE, HIGH, north], [LEDGE, HIGH, south], [BULKHEAD.x, HIGH, south]], [0, 1, 0], 1);
  sheetOf(model, [[west - 0.2, HIGH, AXIS - RECESS_HALF], [BULKHEAD.x, HIGH, AXIS - RECESS_HALF], [BULKHEAD.x, HIGH, AXIS + RECESS_HALF], [west - 0.2, HIGH, AXIS + RECESS_HALF]], [0, 1, 0], 1);
  // Joints of the big floor plates, and the lids in some of them.
  model.use({ map: "plain", colour: "#4d5a5b" });
  for (const x of [-7, -3.4, 0.2, 3.8, 7.4]) {
    sheetOf(model, [[x, 0.007, north], [x + 0.025, 0.007, north], [x + 0.025, 0.007, south], [x, 0.007, south]], [0, 1, 0], 6);
  }
  for (const z of [-8, -3.6, 5.4, 9.8]) {
    sheetOf(model, [[foot, 0.008, z], [east, 0.008, z], [east, 0.008, z + 0.025], [foot, 0.008, z + 0.025]], [0, 1, 0], 6);
  }
  for (const [x, z] of [[-5.6, -6.4], [2.2, -5.2], [5.4, 7.2], [-1.6, 8.4]]) {
    model.block(x, -0.004, z, 0.8, 0.012, 0.22, { corner: 0.03, bevel: 0 });
  }
  // The dark seam at the head of the bank, and a pale plate with dots behind it.
  sheetOf(model, [[LEDGE - 0.35, HIGH + 0.006, north], [LEDGE - 0.31, HIGH + 0.006, north], [LEDGE - 0.31, HIGH + 0.006, south], [LEDGE - 0.35, HIGH + 0.006, south]], [0, 1, 0], 6);
  model.use({ map: "metal", colour: "#eef4f3" });
  model.block(-17.2, HIGH - 0.01, AXIS, 4.2, 0.03, 5.6, { corner: 0.5, bevel: 0.012, steps: 4 });
  model.use({ map: "sheet", colour: "#aebfbf" });
  for (const z of [AXIS - 1.5, AXIS + 1.5]) {
    model.quad([-16.2, HIGH + 0.027, z + 0.9], [-15.7, HIGH + 0.027, z + 0.9], [-15.7, HIGH + 0.027, z - 0.9], [-16.2, HIGH + 0.027, z - 0.9], { cell: SHEET.grate });
  }
  // A black gap before the recess.
  model.use({ map: "plain", colour: "#121314" });
  sheetOf(model, [[BULKHEAD.x - 0.25, HIGH + 0.006, AXIS - RECESS_HALF], [BULKHEAD.x + 0.25, HIGH + 0.006, AXIS - RECESS_HALF], [BULKHEAD.x + 0.25, HIGH + 0.006, AXIS + RECESS_HALF], [BULKHEAD.x - 0.25, HIGH + 0.006, AXIS + RECESS_HALF]], [0, 1, 0], 6);
}

// The red that is painted on the floor: a broad band from the star, with the ring
// mark in it, and big arrowheads that show the way to the ledge.
function addEntryMarks(model) {
  const y = 0.012;
  model.at(0, 0, 0);
  model.use({ map: "metal", colour: RED });
  sheetOf(model, [[0.62, y, ENTRY.south - 2.4], [0.98, y, ENTRY.south - 2.4], [0.98, y, 8.6], [0.62, y, 8.6]], [0, 1, 0], 1);
  sheetOf(model, [[-4.4, y, 5.6], [3.6, y, 5.6], [4.4, y, 8.6], [-3.6, y, 8.6]], [0, 1, 0], 1);
  addRingMark(model, 0.3, y + 0.006, 7.1, 0.85, "#dfd5d2");
  model.use({ map: "metal", colour: RED });
  for (let index = 0; index < 3; index += 1) {
    const x = -2.6 - index * 1.35;
    for (const half of [-1, 1]) {
      sheetOf(model, [[x + 1.05, y, AXIS + half * 1.05], [x, y, AXIS + half * 1.05], [x - 0.75, y, AXIS + half * 0.06], [x + 0.3, y, AXIS + half * 0.06]], [0, 1, 0]);
    }
  }
}

// The white walls: a slanting foot, panels with seams, and a lip near the top.
function addEntryWalls(model) {
  const { east, north, south, west, top } = ENTRY;
  const profile = [[1.5, 0], [1.42, 0.26], [0.5, 1.15], [0.32, 1.4], [0.06, 1.5], [0, 1.8], [0, 5.7], [0.3, 6.1], [0.42, 6.3], [0.1, 6.4], [0.1, top]];
  // Along the south wall going west, and along the east wall going south.
  for (const path of [[[east, south], [LEDGE + 0.6, south]], [[east, north], [east, south]]]) {
    model.at(0, 0, 0);
    model.use({ map: "metal", colour: "#dce8e8", metres: 8 });
    model.sweep(path, profile, { largest: 1.1 });
  }
  model.use({ map: "metal", colour: "#d3e0e0", metres: 8 });
  model.sweep([[LEDGE + 0.6, south], [BULKHEAD.x - 1, south]], profile.slice(5), { largest: 1.1 });
  model.sweep([[BULKHEAD.x - 1, north], [LEDGE, north]], profile.slice(5), { largest: 1.1 });
  // Seams and small prints on the south wall.
  model.at(0, 0, south, Math.PI);
  model.use({ map: "plain", colour: "#566364" });
  for (const across of [-7.6, -4.9, -2.6, 0.9, 3.6, 6.8, 10.2]) {
    model.quad([across, 1.8, 0.008], [across + 0.02, 1.8, 0.008], [across + 0.02, 5.7, 0.008], [across, 5.7, 0.008], { largest: 5 });
  }
  model.quad([-9.4, 3.4, 0.007], [13, 3.4, 0.007], [13, 3.42, 0.007], [-9.4, 3.42, 0.007], { largest: 6 });
  // The star, whose stem runs down over the foot of the wall to the band.
  addFlatStar(model, -0.8, 4.35, 1.75, 1.5, RED, { thick: 0.36, out: 0.014 });
  model.use({ map: "metal", colour: RED });
  model.quad([-0.98, 1.15, 0.52], [-0.62, 1.15, 0.52], [-0.62, 1.8, 0.02], [-0.98, 1.8, 0.02]);
  model.quad([-0.98, 0.26, 1.435], [-0.62, 0.26, 1.435], [-0.62, 1.15, 0.515], [-0.98, 1.15, 0.515]);
  model.quad([-0.98, 0.012, 2.45], [-0.62, 0.012, 2.45], [-0.62, 0.262, 1.44], [-0.98, 0.262, 1.44]);
  model.at(0, 0, 0);
  // The north wall round the gate from the storage room.
  addGateWall(model, [GATE.x, north, 0], { left: LEDGE - GATE.x, right: east - GATE.x, top: 3.7, high: top, wall: "#cfdcdc", leaf: "#8f9c9d", mark: "#b6c3c3", trim: "#3a4142" });
  model.at(0, 0, 0);
  model.use({ map: "metal", colour: "#34393a" });
  model.block(GATE.x, 0, north + 1.05, 5, 0.03, 1.7, { corner: 0.12, bevel: 0.01, steps: 2 });
  model.use({ map: "sheet", colour: "#7d8888" });
  for (const x of [-1.6, 0, 1.6]) {
    model.quad([GATE.x + x - 0.75, 0.036, north + 1.7], [GATE.x + x + 0.75, 0.036, north + 1.7], [GATE.x + x + 0.75, 0.036, north + 0.4], [GATE.x + x - 0.75, 0.036, north + 0.4], { cell: SHEET.grate });
  }
  // A dark pier beside the gate, and shelves with screens in the east.
  model.use({ map: "metal", colour: "#3b3f3d" });
  model.block(-5.6, 0, north + 0.55, 1.5, top, 1.1, { corner: 0.16, bevel: 0, steps: 2 });
  model.at(east, 0, 2, -QUARTER);
  model.use({ map: "metal", colour: "#4f5c5e" });
  model.block(-4, 1.7, 0.3, 4.4, 2.1, 0.34, { corner: 0.08, bevel: 0.04 });
  model.use({ map: "sheet", colour: "#c5dadb" });
  for (const across of [-5.4, -4, -2.6]) {
    model.quad([across - 0.62, 1.85, 0.48], [across + 0.62, 1.85, 0.48], [across + 0.62, 3.65, 0.48], [across - 0.62, 3.65, 0.48], { cell: SHEET.grille });
  }
  model.at(0, 0, 0);
  // The ceiling: dark, with deep beams and two bright skylights.
  model.use({ map: "metal", colour: "#565b59" });
  sheetOf(model, [[west, top, north], [east, top, north], [east, top, south], [west, top, south]], [0, -1, 0], 2.2);
  model.use({ map: "metal", colour: "#33383a" });
  for (const x of [-17.2, -11.2, -5.2, 0.8, 6.8]) {
    model.block(x, top - 0.75, (north + south) / 2, 0.5, 0.72, south - north, { corner: 0.05, largest: 3 });
  }
  model.use({ map: "plain", colour: "#e4f6f6", glow: 1.1 });
  for (const x of [-8.2, 3.8]) {
    model.block(x, top - 0.1, 1.4, 2.6, 0.08, 9, { corner: 0.2, bevel: 0.02, largest: 4 });
  }
}

// One half of the painted lungs: five plates round a branch, on the bulkhead.
function lungPlates(side) {
  return [
    [[0.14, 0.62], [0.62, 0.92], [0.62, 0.5], [0.14, 0.24]], [[0.7, 0.9], [1.02, 0.6], [1.12, 0.12], [0.7, 0.34]],
    [[0.14, 0.14], [0.6, 0.42], [0.6, -0.05], [0.3, -0.32], [0.14, -0.3]], [[0.7, 0.24], [1.14, 0.0], [1.16, -0.55], [0.7, -0.1]],
    [[0.2, -0.42], [0.66, -0.14], [1.16, -0.66], [1.1, -1], [0.4, -0.92]],
  ].map((plate) => { return plate.map(([across, up]) => { return [side * (across + 0.16), up]; }); });
}

// How far the bulkhead bows out at a height over its lower edge.
function bulkheadAt(up) {
  const share = up / (BULKHEAD.high - BULKHEAD.low);
  return 0.25 + 1.0 * Math.sin(Math.min(1, share * 1.12) * Math.PI * 0.72);
}

// The bulkhead over the way to the door with the painted lungs, the recess behind
// it, and the ribs that stand on the ledge beside it.
function addEntryEnd(model) {
  const tall = BULKHEAD.high - BULKHEAD.low;
  model.at(BULKHEAD.x, BULKHEAD.low, AXIS, QUARTER);
  model.use({ map: "metal", colour: "#e6eeec", metres: 8 });
  const bow = [];
  for (let step = 0; step <= 9; step += 1) {
    bow.push([bulkheadAt((step / 9) * tall), (step / 9) * tall]);
  }
  model.sweep([[-BULKHEAD.half, 0], [BULKHEAD.half, 0]], [[-0.6, 0.06], [0, 0], ...bow], { largest: 0.9 });
  model.use({ map: "plain", colour: "#59605f" });
  model.sweep([[-BULKHEAD.half, 0], [BULKHEAD.half, 0]], [[bulkheadAt(0.32) + 0.008, 0.32], [bulkheadAt(0.34) + 0.008, 0.34]], { largest: 6 });
  // The painting: both lungs, the zigzag between them and the small star below.
  model.use({ map: "plain", colour: "#c23a33" });
  function onBow(across, up) {
    return [across, up, bulkheadAt(up) + 0.016];
  }
  const centre = 1.62;
  for (const side of [-1, 1]) {
    for (const plate of lungPlates(side)) {
      for (let index = 1; index < plate.length - 1; index += 1) {
        const corners = [plate[0], plate[index], plate[index + 1]].map(([across, up]) => { return onBow(across * 1.22, centre + up * 1.22); });
        sheetOf(model, [corners[0], corners[1], corners[2], corners[0]], [0, 0, 1], 0.4);
      }
    }
    for (const [across, up] of [[1.76, 0.1], [1.8, -0.32], [1.74, 0.5]]) {
      sheetOf(model, [onBow(side * across, centre + up), onBow(side * (across + 0.16), centre + up), onBow(side * (across + 0.16), centre + up + 0.12), onBow(side * across, centre + up + 0.12)], [0, 0, 1]);
    }
  }
  for (let index = 0; index < 13; index += 1) {
    const up = centre + 1 - index * 0.155;
    const [from, to] = [0.075 * (1 - 2 * (index % 2)), -0.075 * (1 - 2 * (index % 2))];
    sheetOf(model, [onBow(from - 0.03, up), onBow(from + 0.03, up), onBow(to + 0.03, up - 0.155), onBow(to - 0.03, up - 0.155)], [0, 0, 1]);
  }
  addFlatStar(model, 0, 0.42, 0.2, 0, RED, { out: bulkheadAt(0.42) + 0.02 });
  // The rib at each end of it: a white pier that bends in at its foot.
  for (const side of [-1, 1]) {
    model.at(BULKHEAD.x, HIGH, AXIS + side * (BULKHEAD.half - 0.1), QUARTER);
    model.use({ map: "metal", colour: "#e6eeec", metres: 8 });
    model.block(0, 0, -0.1, 1.5, ENTRY.top - HIGH, 1.7, { corner: 0.4, bevel: 0, steps: 4, largest: 1 });
    model.sweep([[-0.9, 0.7], [0.9, 0.7]], [[1.1, 0], [0.66, 0.1], [0.3, 0.42], [0.1, 1], [0, 1.7]], { largest: 1 });
    model.use({ map: "metal", colour: "#cbd7d6" });
    model.block(side * -1.7, 0, -0.2, 2, ENTRY.top - HIGH, 0.3, { corner: 0.02, bevel: 0 });
  }
  // The wall behind the ribs, from the bulkhead to the sides of the hall.
  model.at(BULKHEAD.x - 0.9, HIGH, 0, QUARTER);
  model.use({ map: "metal", colour: "#a9b1b0", metres: 8 });
  for (const [from, to] of [[-ENTRY.south, -AXIS - BULKHEAD.half + 0.4], [-AXIS + BULKHEAD.half - 0.4, -ENTRY.north]]) {
    model.quad([from, 0, 0], [to, 0, 0], [to, ENTRY.top - HIGH, 0], [from, ENTRY.top - HIGH, 0], { largest: 1.1 });
  }
  // The recess: dark cheeks, a pale ceiling, and the wall with the door.
  model.at(0, 0, 0);
  for (const side of [-1, 1]) {
    const z = AXIS + side * RECESS_HALF;
    model.use({ map: "metal", colour: "#403d3e" });
    sheetOf(model, [[ENTRY.west, HIGH, z], [BULKHEAD.x, HIGH, z], [BULKHEAD.x, HIGH + 3.4, z], [ENTRY.west, HIGH + 3.4, z]], [0, 0, -side], 1);
    model.use({ map: "metal", colour: "#2a2829" });
    for (const x of [-22.6, -25.2, -27.4]) {
      model.block(x, HIGH, z - side * 0.16, 0.6, 3.3, 0.34, { corner: 0.1, bevel: 0 });
    }
  }
  model.use({ map: "metal", colour: "#c9d2d0" });
  sheetOf(model, [[ENTRY.west, HIGH + 3.3, AXIS - RECESS_HALF], [BULKHEAD.x + 0.2, HIGH + 3.1, AXIS - RECESS_HALF], [BULKHEAD.x + 0.2, HIGH + 3.1, AXIS + RECESS_HALF], [ENTRY.west, HIGH + 3.3, AXIS + RECESS_HALF]], [0, -1, 0], 1.2);
  inRoom(model, { east: ENTRY.west }, HIGH);
  addDoorWall(model, { half: RECESS_HALF, high: 3.36, wall: "#e2e0dd", frame: "#f1efec", seam: "#6a6664", lamps: 0 });
  model.at(0, 0, 0);
}

// The ramp of dark slats, with a dark plate before it.
function addRamp(model) {
  const long = RAMP.foot - RAMP.head;
  const count = 22;
  model.at(0, 0, 0);
  model.use({ map: "metal", colour: "#5d5450" });
  for (let index = 0; index < count; index += 1) {
    const share = (index + 0.5) / count;
    model.block(RAMP.foot - share * long, share * HIGH - 0.09, AXIS, (long / count) * 0.84, 0.06, RAMP.half * 2 - 0.1, { corner: 0.08, bevel: 0.02, steps: 2 });
  }
  // It is dark under them.
  model.use({ map: "plain", colour: "#1a1817" });
  sheetOf(model, [[RAMP.foot, 0.02, AXIS - RAMP.half + 0.12], [RAMP.foot, 0.02, AXIS + RAMP.half - 0.12], [RAMP.head, HIGH - 0.13, AXIS + RAMP.half - 0.12], [RAMP.head, HIGH - 0.13, AXIS - RAMP.half + 0.12]], [0, 1, 0], 2);
  model.use({ map: "metal", colour: "#2a2725" });
  for (const side of [-1, 1]) {
    model.bar([RAMP.foot, -0.06, AXIS + side * (RAMP.half - 0.25)], [RAMP.head, HIGH - 0.14, AXIS + side * (RAMP.half - 0.25)], 0.14, 0.2);
  }
  model.use({ map: "metal", colour: "#2d2c2c" });
  model.block(RAMP.foot + 1.35, 0, AXIS, 2.7, 0.025, RAMP.half * 2 + 0.2, { corner: 0.05, bevel: 0.01 });
  model.use({ map: "metal", colour: "#e4ecea" });
  for (const [x, z] of [[-6.7, -0.9], [-6.1, 0.5], [-5.5, -0.7], [-5.2, 1]]) {
    model.block(x, 0.025, AXIS + z, 0.09, 0.008, 0.85, { bevel: 0 });
  }
  // White low cases on both sides of its foot.
  for (const [z, turn, wide] of [[AXIS + 2.8, 0.05, 2.6], [AXIS - 2.7, -0.08, 2]]) {
    model.at(-9.6, 0, z, turn);
    model.use({ map: "metal", colour: "#dbe5e4" });
    model.block(0, 0, 0, wide, 0.62, 1.1, { corner: 0.08, bevel: 0.06, steps: 2 });
    model.use({ map: "plain", colour: "#3f4848" });
    model.block(0, 0.4, 0.552, wide * 0.8, 0.03, 0.01, { bevel: 0 });
  }
  model.at(0, 0, 0);
}

// The hard shade that the beams and the cloths over the hall throw on its white floor.
function addEntryShade(model) {
  model.at(0, 0, 0);
  model.use({ map: "plain", mode: "blend", colour: "#0c1516", alpha: 0.42 });
  for (const [from, to, wide, lean] of [[-9.9, 9, 0.9, 3.4], [-4, 9.4, 0.55, 2.2], [-10, 4.5, 1.5, -2.6]]) {
    const z = -6.4 + wide * 4 + lean;
    model.quad([from, 0.0165, z + wide], [to, 0.0165, z + wide + lean], [to, 0.0165, z + lean], [from, 0.0165, z], { largest: 4 });
  }
  model.quad([-10, 0.0175, 13], [-4.4, 0.0175, 12.4], [-6.2, 0.0175, 9.6], [-10, 0.0175, 8.2], { largest: 4 });
  model.quad([3.4, 0.0175, 10.4], [9.4, 0.0175, 11.8], [9.4, 0.0175, 8.4], [4.6, 0.0175, 8], { largest: 4 });
}

// The House's things: the crane, cases along the ledge, bundles and black scraps.
function addEntryThings(model) {
  addEntryShade(model);
  // The crane on its yellowish post, with an arm in two parts and hoses.
  const [x, z] = [-9.2, 9.4];
  model.at(x, 0, z);
  model.use({ map: "metal", colour: "#a7a083" });
  model.lathe(0, 0, 0, [[0.62, 0], [0.62, 0.16], [0.42, 0.24], [0.4, 1.7], [0.5, 1.76], [0.5, 2.1], [0.34, 2.2], [0.32, 3], [0.4, 3.06], [0.4, 3.3], [0, 3.4]], { segments: 18 });
  model.use({ map: "metal", colour: "#4e7fa3" });
  model.tube([[0, 3.2, 0], [-0.5, 3.9, -0.4], [-1.6, 4.5, -1.1]], 0.2, { sides: 8 });
  model.tube([[0.2, 2.6, 0.5], [0.2, 3.4, 0.6], [-0.6, 3.6, 1.2], [-0.8, 2.6, 1.4], [-0.8, 0.4, 1.4]], 0.16, { sides: 8 });
  model.use({ map: "metal", colour: "#5c605a" });
  model.tube([[-1.6, 4.5, -1.1], [-2.6, 5.6, -2.4], [-3.4, 6.6, -3.2], [-3.6, 7.8, -3.4]], 0.24, { sides: 9 });
  model.tube([[-0.4, 3.6, -0.6], [-1.4, 5.4, -1.2], [-3, 6.2, -3.4], [-3.2, 7.8, -4]], 0.09, { sides: 6 });
  // The great arm that hangs from the ceiling down to the head of the bank.
  model.at(0, 0, 0);
  const foot = [-12.6, 2.1, AXIS + 3.2];
  model.use({ map: "metal", colour: "#8c8571" });
  model.tube([[-9.4, 7.9, AXIS + 6.4], [-10.8, 5.4, AXIS + 5]], 0.42, { sides: 12, isStraight: true });
  model.tube([[-10.8, 5.4, AXIS + 5], [-12.3, 2.7, AXIS + 3.5]], 0.3, { sides: 12, isStraight: true });
  model.use({ map: "metal", colour: "#3a3d3a" });
  for (const side of [-0.34, 0.34]) {
    model.tube([[-9.6 + side, 7.6, AXIS + 6.2], [-11, 4.6, AXIS + 4.8 + side], [-12.4, 2.7, AXIS + 3.6 + side * 0.4]], 0.06, { sides: 5 });
  }
  model.use({ map: "metal", colour: "#7b7056" });
  model.at(...foot);
  model.lathe(0, 0, 0, [[0.6, 0], [0.6, 0.18], [0.44, 0.34], [0.2, 0.56]], { segments: 16 });
  for (const [across, along, turn] of [[-0.6, 0.6, 0.3], [0.7, 0.4, -0.2], [0.4, -0.7, 0.15]]) {
    model.at(foot[0] + across, foot[1] - 0.12, foot[2] + along, turn, 0, 0.35);
    model.block(0, 0, 0, 1.1, 0.06, 0.95, { corner: 0.06, bevel: 0.015 });
  }
  // Olive cases and their lids along the ledge, north and south of the way.
  for (const [place, turn, size, lean] of [
    [[-14.6, HIGH, -2.2], QUARTER, [1.5, 1.25, 0.28], -0.16], [[-14.7, HIGH, -4.2], QUARTER, [1.5, 1.25, 0.28], -0.1], [[-14.9, HIGH, -6.6], QUARTER - 0.1, [2.2, 1.2, 0.5], -0.04],
    [[-14.8, HIGH, -9.3], QUARTER, [2.1, 1.3, 0.5], 0], [[-14.4, HIGH, 7.6], QUARTER + 0.2, [1.7, 1.1, 0.9], 0], [[-7.7, 0.02, AXIS - 2.9], 1.9, [1, 1.7, 0.16], -0.2],
  ]) {
    addOliveCase(model, place, turn, size, { lean });
  }
  addBundle(model, [-8.6, 0, -2.8], 1.45, [2.5, 1.35, 1.5], "#2c3f9e", 3);
  addBundle(model, [-8.8, 0, -5.8], 1.6, [2.2, 1.1, 1.5], "#a9a48c", 5);
  addBundle(model, [-7.2, 0, -8.6], 1.3, [2.6, 1, 1.4], "#7e7f66", 6);
  addBundle(model, [-10.6, 0, 11.4], 0.1, [1.9, 1, 1.4], "#8a8a74", 7);
  addBundle(model, [-15.9, HIGH, -4.9], 1.5, [1.8, 0.95, 1.2], "#9a3024", 8);
  addBundle(model, [-16.6, HIGH, 9.2], 0.4, [2.4, 1.3, 1.6], "#96512e", 9);
  // White cabinets and a dark rack by the south wall.
  model.use({ map: "metal", colour: "#262b2c" });
  for (const [across, along, turn] of [[5.6, 10.4, 0.2], [6.8, 9.8, -0.1], [-6.4, 11, 0.1]]) {
    model.at(across, 0, along, turn);
    model.block(0, 0, 0, 0.9, 1.1, 0.7, { corner: 0.04, bevel: 0.03 });
    model.block(0, 1.14, 0.05, 0.7, 0.05, 0.6, { corner: 0.02 });
  }
  model.at(0, 0, 0);
  addNet(model, [-13.2, HIGH + 3.1, -5.6], ENTRY.top, 0.85, 31, { eyeGlow: 1.2 });
  addServitorBody(model, [-6.7, 0.62, 6.1], 0.9, 0.12, 0.66, "#c9cab4", 0.6);
  addScraps(model, 9, 30, (first, second) => { return [BULKHEAD.x - 0.8 - first * 6.4, HIGH + 0.005, AXIS - 3.8 + second * 7.6]; });
  addScraps(model, 11, 26, (first, second) => { return [-9 + first * 16, 0.004, -9 + second * 18]; });
  addScraps(model, 13, 20, (first, second) => { return [-19.8 + first * 5, HIGH + 0.02, AXIS - 5 + second * 10]; });
  // The orange lamp behind the south rib, and a blue cloth under the ceiling.
  model.use({ map: "plain", colour: "#ffb070", glow: 3.2 });
  model.block(-19.4, HIGH + 2.7, AXIS + 7.1, 0.2, 0.3, 0.2, { corner: 0.08 });
  model.halo(-19.3, HIGH + 2.85, AXIS + 7, 2.6, "#ff7a3a", 0.6);
  model.use({ map: "metal", colour: "#2b3f86" });
  model.net(5, 9, (row, column) => {
    const [across, down] = [column / 9, row / 5];
    return { point: [-11.8 + down * 0.4, ENTRY.top - 0.8 - down * (0.9 + across * 0.9) - Math.sin(across * Math.PI) * 0.4, -9.5 + across * 4.4], normal: [1, -0.2, 0], uv: [across, down] };
  }, false);
}

export function addEntry(model) {
  addEntryFloor(model);
  addEntryMarks(model);
  addEntryWalls(model);
  addEntryEnd(model);
  addRamp(model);
  addEntryThings(model);
}

// Explore, Restricted: the two long teal halls on the way in, after a video of the
// raid: first the specimen hall with its tables, cupboards, big dark panes and
// dead Servitors in nets, then an empty one with teal slopes on both sides and a
// star over its door. In the frame of inRoom(): x right, y up, z back.
import { SHEET } from "../../play/crypt-security-scene-paint.js";
import { roundRing } from "../../play/crypt-security-scene-kit.js";
import { AXIS, SECOND, slopeHeightAt, SPECIMEN, HIGH } from "./crypt-security-way-plan.js";
import { addDoorArrows, addDoorWall, addFlatStar, addNet, addScraps, addServitorBody, addStreak, inRoom, sheetOf, sidePath } from "./crypt-security-way-parts.js";
import { addStar } from "./crypt-security-hall-walls.js";

const QUARTER = Math.PI / 2;
const TEAL = "#4fc4bb";
const DEEP_TEAL = "#2fa39f";
const WHITE = "#dcebeb";
const DARK = "#3d383b";
const LINE = "#1d3f3e";

// The profile [out, up] of a teal slope along a wall `reach` metres from the middle.
function slopeProfile(reach, from, to, height) {
  return Array.from({ length: 9 }, (unused, index) => {
    const aside = from + ((to - from) * index) / 8;
    return [reach - aside, slopeHeightAt(aside, from, to, height)];
  });
}

/* ---- The specimen hall ---- */

const LONG = SPECIMEN.east - SPECIMEN.west;
const HALF = SPECIMEN.half;
const TOP = SPECIMEN.top;
// The left side: flat white walls over a teal foot, and what lies back between them.
const LEFT_WALLS = [[0, 5.6], [12.4, 17], [22.4, 26.6], [34.2, LONG]];
const LEFT_NICHES = [[5.6, 12.4], [26.6, 34.2]];
const VAULT_BAY = [17, 22.4];
// The right side: the slope runs all along; over it the windows and dark bays.
const WINDOWS = [[0.8, 10.4], [11.2, 17], [23.2, 32.4], [33.2, 42.6]];
const TABLES = [[-1.7, 11.6, 7.4], [-1.9, 30.4, 6.6]];

// The left side of the hall between two distances.
function addLeftWall(model, [from, to]) {
  const reach = 4.7;
  model.use({ map: "metal", colour: DEEP_TEAL, metres: 8 });
  model.sweep(sidePath(-1, reach, from, to), [[0.34, 0], [0.12, 0.16], [0, 0.5], [0, 1.55]], { largest: 1 });
  model.use({ map: "metal", colour: WHITE, metres: 8 });
  model.sweep(sidePath(-1, reach, from, to), [[0.012, 1.55], [0.012, 3.5], [0.2, 4.1], [0.7, 4.6], [1.5, TOP]], { largest: 1 });
  model.use({ map: "plain", colour: LINE });
  for (let along = from + 1.4; along < to - 0.4; along += 2.2) {
    model.quad([-reach + 0.02, 0.6, -along], [-reach + 0.02, 0.6, -along - 0.02], [-reach + 0.02, 3.4, -along - 0.02], [-reach + 0.02, 3.4, -along], { largest: 4 });
  }
  // Rounded cheeks at both ends, back to the niche.
  for (const [along, way] of [[from, 1], [to, -1]]) {
    if (along > 0.1 && along < LONG - 0.1) {
      for (const [low, high, colour] of [[0, 1.55, DEEP_TEAL], [1.55, 4.3, WHITE]]) {
        model.use({ map: "metal", colour });
        sheetOf(model, [[-HALF - 0.4, low, -along], [-reach, low, -along], [-reach, high, -along], [-HALF - 0.4, high, -along]], [0, 0, way], 0.9);
      }
    }
  }
}

// The niches, each with a long grey row of cupboards, a hatch over it and pipes.
function addNiches(model) {
  for (const [from, to] of LEFT_NICHES) {
    const wide = to - from;
    // A frame of its own that faces the hall from the left side.
    model.at(SPECIMEN.east - (from + to) / 2, HIGH, AXIS + HALF, Math.PI);
    model.use({ map: "metal", colour: "#6d7577" });
    model.quad([-wide / 2, 0, 0], [wide / 2, 0, 0], [wide / 2, 4.2, 0], [-wide / 2, 4.2, 0], { largest: 1.1 });
    model.use({ map: "metal", colour: "#3a4042" });
    model.quad([-wide / 2, 4.2, 0], [wide / 2, 4.2, 0], [wide / 2, 4.1, 1.5], [-wide / 2, 4.1, 1.5]);
    // The cupboards: a deep row below, a shelf, and a row with panes above.
    model.use({ map: "metal", colour: "#8b9697" });
    model.block(0, 0, 0.42, wide - 0.4, 0.95, 0.8, { corner: 0.06, bevel: 0.04 });
    model.block(0, 1.35, 0.3, wide - 0.4, 1.0, 0.56, { corner: 0.06, bevel: 0.04 });
    const count = Math.round((wide - 0.6) / 0.86);
    for (let index = 0; index < count; index += 1) {
      const across = (index - (count - 1) / 2) * 0.86;
      model.use({ map: "metal", colour: "#a9b5b5" });
      model.block(across, 0.12, 0.83, 0.78, 0.72, 0.03, { corner: 0.04, bevel: 0.012, steps: 2 });
      model.block(across, 1.42, 0.59, 0.78, 0.86, 0.03, { corner: 0.04, bevel: 0.012, steps: 2 });
      model.use({ map: "plain", colour: "#2a2f30" });
      model.block(across + 0.26, 0.62, 0.85, 0.12, 0.03, 0.02, { bevel: 0 });
      if (index % 4 === 1) {
        model.use({ map: "metal", colour: "#7fa6a4", glow: 0.12, metres: 6 });
        model.quad([across - 0.3, 1.5, 0.608], [across + 0.3, 1.5, 0.608], [across + 0.3, 2.2, 0.608], [across - 0.3, 2.2, 0.608]);
      }
    }
    // The hatch above with struts, and pipes that run past it.
    model.use({ map: "metal", colour: "#23282a" });
    model.quad([-wide / 2 + 0.3, 2.65, 0.02], [wide / 2 - 0.3, 2.65, 0.02], [wide / 2 - 0.3, 3.75, 0.02], [-wide / 2 + 0.3, 3.75, 0.02], { largest: 2 });
    model.use({ map: "metal", colour: "#7f8a8b" });
    for (let across = -wide / 2 + 0.8; across < wide / 2 - 1; across += 1.3) {
      model.bar([across, 2.7, 0.1], [across + 0.65, 3.7, 0.1], 0.07);
      model.bar([across + 0.65, 3.7, 0.1], [across + 1.3, 2.7, 0.1], 0.07);
    }
    model.tube([[-wide / 2 + 0.1, 3.2, 0.32], [wide / 2 - 0.9, 3.2, 0.32], [wide / 2 - 0.6, 3.0, 0.34], [wide / 2 - 0.6, 2.4, 0.34]], 0.055, { sides: 7, pieces: 8 });
    model.use({ map: "metal", colour: WHITE, metres: 8 });
    for (const side of [-1, 1]) {
      model.block(side * (wide / 2 - 0.05), 0, 1.26, 0.16, 4.1, 0.14, { corner: 0.05, bevel: 0.03 });
    }
    inRoom(model, SPECIMEN, HIGH);
  }
}

// A round shut door in a dark bay, halfway down the hall on both sides.
function addVaultBay(model, side) {
  const [from, to] = VAULT_BAY;
  const wide = to - from;
  let turn = Math.PI;
  let reach = HALF;
  if (side > 0) {
    turn = 0;
    reach = 5.5;
  }
  model.at(SPECIMEN.east - (from + to) / 2, HIGH, AXIS - side * reach, turn);
  model.use({ map: "metal", colour: DARK, metres: 8 });
  const foot = 1.5 * Number(side > 0);
  model.quad([-wide / 2, foot, 0], [wide / 2, foot, 0], [wide / 2, 4.6, 0.35], [-wide / 2, 4.6, 0.35], { largest: 1 });
  for (const end of [-1, 1]) {
    model.bar([end * (wide / 2 - 0.12), foot, 0.1], [end * (wide / 2 - 0.12), 4.5, 0.42], 0.3, 0.3);
  }
  if (side < 0) {
    model.use({ map: "metal", colour: "#8d8789" });
    model.loft([roundRing(0, 1.3, 0, 2.4, 2.4, 0.42, 5), roundRing(0, 1.3, 0.13, 2.1, 2.1, 0.4, 5), roundRing(0, 1.3, 0.02, 1.96, 1.96, 0.36, 5)]);
    model.use({ map: "sheet", colour: "#a39d9f" });
    model.quad([-0.97, 0.33, 0.03], [0.97, 0.33, 0.03], [0.97, 2.27, 0.03], [-0.97, 2.27, 0.03], { cell: SHEET.vault, largest: 0.7 });
    model.use({ map: "plain", colour: "#e9f0ff", glow: 1.5 });
    model.block(1.42, 0.8, 0.05, 0.06, 0.9, 0.04, { corner: 0.02 });
    model.use({ map: "metal", colour: "#39343a" });
    model.block(0, 0, 0.75, 2.6, 0.03, 1.3, { corner: 0.1, bevel: 0.01 });
  }
  inRoom(model, SPECIMEN, HIGH);
}

// The right side: the teal slope, a dark slot at its head, and over it white
// frames round big dark panes that lean over the hall.
function addRightSide(model) {
  model.use({ map: "metal", colour: TEAL, metres: 8 });
  model.sweep(sidePath(1, HALF, 0, LONG), slopeProfile(HALF, 2.6, 5.4, 1.5), { largest: 0.9 });
  model.use({ map: "plain", colour: "#141a1b" });
  model.sweep(sidePath(1, HALF, 0, LONG), [[0.6, 1.5], [0.36, 1.5], [0.36, 1.6]], { largest: 3 });
  // Joints in the slope, small slots and a rail of thin cable with hooks.
  model.use({ map: "plain", colour: LINE });
  const rows = slopeProfile(HALF, 2.6, 5.4, 1.5);
  for (let along = 4.2; along < LONG; along += 5.1) {
    for (let index = 1; index < rows.length - 1; index += 1) {
      const [[out, up], [nextOut, nextUp]] = [rows[index], rows[index + 1]];
      model.quad([HALF - out, up + 0.008, -along], [HALF - nextOut, nextUp + 0.008, -along], [HALF - nextOut, nextUp + 0.008, -along - 0.022], [HALF - out, up + 0.008, -along - 0.022], { largest: 5 });
    }
  }
  const cable = [];
  for (let along = 1; along < LONG - 6; along += 3.4) {
    cable.push([3.55 + 0.16 * Math.sin(along * 1.3), 0.52 + 0.1 * Math.sin(along * 1.3), -along]);
  }
  model.use({ map: "metal", colour: "#97aeac" });
  model.tube(cable, 0.013, { sides: 4, pieces: 26 });
  model.use({ map: "metal", colour: "#2a3233" });
  cable.forEach(([x, y, z], index) => {
    if (index % 2 === 0) {
      model.bar([x - 0.16, y - 0.1, z - 0.2], [x + 0.05, y + 0.02, z], 0.04);
      model.bar([x + 0.05, y + 0.02, z], [x - 0.12, y - 0.08, z + 0.24], 0.04);
    }
  });
  // What stands behind the frames.
  model.use({ map: "metal", colour: "#2c292b" });
  model.sweep(sidePath(1, HALF, 0, LONG), [[0.02, 1.5], [0.02, TOP]], { largest: 2 });
  model.use({ map: "metal", colour: WHITE, metres: 8 });
  model.sweep(sidePath(1, HALF, 0, LONG), [[1.05, 4.32], [1.5, 4.68], [2.2, TOP]], { largest: 1 });
  for (const [from, to] of WINDOWS) {
    const wide = to - from;
    // In a frame that leans over the hall as the wall does.
    model.at(SPECIMEN.east - (from + to) / 2, HIGH + 1.6, AXIS - (HALF - 0.3), 0, 0.28);
    model.use({ map: "metal", colour: WHITE, metres: 8 });
    const middle = 1.42;
    const outer = roundRing(0, middle, 0, wide, 2.84, 0.1, 5);
    model.loft([outer, roundRing(0, middle, 0.02, wide - 1.1, 1.9, 0.26, 5), roundRing(0, middle, -0.05, wide - 1.2, 1.8, 0.22, 5)]);
    model.use({ map: "metal", colour: "#2b3133", metres: 7 });
    model.quad([-wide / 2 + 0.55, middle - 0.95, -0.06], [wide / 2 - 0.55, middle - 0.95, -0.06], [wide / 2 - 0.55, middle + 0.95, -0.06], [-wide / 2 + 0.55, middle + 0.95, -0.06], { largest: 1.4 });
    model.use({ map: "metal", colour: "#aebdbd" });
    model.block(wide * 0.2, middle - 0.95, -0.05, 0.07, 1.9, 0.05, { corner: 0.01 });
    inRoom(model, SPECIMEN, HIGH);
  }
  model.use({ map: "metal", colour: DARK, metres: 8 });
  for (const [from, to] of [[0, 0.8], [10.4, 11.2], [32.4, 33.2], [42.6, LONG]]) {
    model.sweep(sidePath(1, HALF, from, to), [[0.3, 1.6], [0.3, 3.4], [1.1, 4.34]], { largest: 1 });
  }
}

// Two dark benches with a white line of light along their edge.
function addTables(model) {
  for (const [across, along, long] of TABLES) {
    model.use({ map: "metal", colour: "#2c5a57" });
    model.block(across, 0, -along, 1.3, 0.8, long - 0.3, { corner: 0.08, bevel: 0.03 });
    model.use({ map: "metal", colour: "#241d20" });
    model.block(across, 0.8, -along, 1.75, 0.16, long, { corner: 0.05, bevel: 0.03 });
    model.use({ map: "plain", colour: "#f4fbff", glow: 3 });
    model.block(across + 0.885, 0.79, -along, 0.03, 0.035, long * 0.86, { bevel: 0 });
    addStreak(model, [across + 1.6, -along - long * 0.42], [across + 1.6, -along + long * 0.42], 0.42, "#dcfbff", 0.95);
    model.use({ map: "metal", colour: "#7f8a86" });
    model.block(across - 0.2, 0.96, -along + long * 0.3, 0.5, 0.05, 0.36, { corner: 0.03 });
    model.block(across + 0.3, 0.96, -along - long * 0.2, 0.3, 0.14, 0.22, { corner: 0.03 });
  }
}

// The ceiling: dark red and black, with round marks, beams and dim square lamps.
function addSpecimenTop(model) {
  model.use({ map: "metal", colour: "#4a2f30" });
  sheetOf(model, [[-HALF, TOP, 0], [HALF, TOP, 0], [HALF, TOP, -LONG], [-HALF, TOP, -LONG]], [0, -1, 0], 1.6);
  model.use({ map: "metal", colour: "#2c1f21" });
  for (let along = 4; along < LONG; along += 5.6) {
    model.block(0, TOP - 0.17, -along, HALF * 1.2, 0.15, 0.36, { corner: 0.04 });
  }
  for (const along of [6.8, 18, 29.2, 40.4]) {
    model.at(SPECIMEN.east - along, HIGH + TOP - 0.02, AXIS, 0, Math.PI);
    model.use({ map: "metal", colour: "#2b1d1f" });
    model.lathe(0, 0, 0, [[1.25, 0], [1.24, 0.04], [1.02, 0.04], [1, 0]], { segments: 30 });
    model.use({ map: "metal", colour: "#6a4342" });
    model.lathe(0, 0, 0, [[0.62, 0], [0.6, 0.06], [0.4, 0.06], [0.38, 0.02], [0, 0.02]], { segments: 24 });
    inRoom(model, SPECIMEN, HIGH);
  }
}

// The far end: a dark recess with white cheeks, where the hall gets narrower.
function addSpecimenEnd(model) {
  model.at(SPECIMEN.west, HIGH, AXIS, QUARTER);
  addDoorWall(model, { half: HALF, high: 4.98, wall: "#443d3f", frame: "#837b7c", seam: "#211d1f", lamps: 2, mat: "#f0f5f5" });
  model.use({ map: "metal", colour: WHITE, metres: 8 });
  for (const side of [-1, 1]) {
    model.block(side * 3.55, 0, 0.62, 0.18, 3.6, 1.24, { corner: 0.08, bevel: 0.03, steps: 2 });
    model.use({ map: "metal", colour: DEEP_TEAL, metres: 8 });
    model.block(side * 4.9, 0, 0.9, 2.56, 1.5, 0.12, { corner: 0.02, bevel: 0 });
    model.use({ map: "metal", colour: WHITE, metres: 8 });
    model.block(side * 4.9, 1.5, 0.9, 2.56, 3.4, 0.12, { corner: 0.02, bevel: 0 });
  }
  model.block(0, 3.6, 0.9, 7.3, 1.4, 0.12, { corner: 0.02, bevel: 0 });
}

export function addSpecimenHall(model) {
  model.at(SPECIMEN.east, HIGH, AXIS, -QUARTER);
  addDoorWall(model, { half: HALF, high: TOP, wall: "#443d3f", frame: "#837b7c", seam: "#211d1f", side: -1, lamps: 2 });
  inRoom(model, SPECIMEN, HIGH);
  model.use({ map: "metal", colour: TEAL, metres: 8 });
  sheetOf(model, [[-HALF, 0, 0.3], [2.62, 0, 0.3], [2.62, 0, -LONG - 0.3], [-HALF, 0, -LONG - 0.3]], [0, 1, 0], 0.9);
  model.use({ map: "plain", colour: LINE });
  for (let along = 3.1; along < LONG; along += 5.4) {
    sheetOf(model, [[-4.6, 0.006, -along], [2.5, 0.006, -along], [2.5, 0.006, -along - 0.022], [-4.6, 0.006, -along - 0.022]], [0, 1, 0], 6);
  }
  for (const across of [-3.4, 0.7]) {
    sheetOf(model, [[across, 0.007, 0], [across + 0.022, 0.007, 0], [across + 0.022, 0.007, -LONG], [across, 0.007, -LONG]], [0, 1, 0], 9);
  }
  LEFT_WALLS.forEach((wall) => { addLeftWall(model, wall); });
  // Over the niches the white goes on as a deep lintel.
  model.use({ map: "metal", colour: WHITE, metres: 8 });
  for (const [from, to] of [...LEFT_NICHES, VAULT_BAY]) {
    model.sweep(sidePath(-1, 4.7, from, to), [[-1.4, 4.12], [0.2, 4.1], [0.7, 4.6], [1.5, TOP]], { largest: 1 });
  }
  addNiches(model);
  addVaultBay(model, -1);
  addVaultBay(model, 1);
  addRightSide(model);
  addTables(model);
  addSpecimenTop(model);
  // Hard white lamps on the left wall, and their shine on the floor under them.
  for (const along of [3.6, 14.8, 24.6, 38]) {
    model.use({ map: "plain", colour: "#eafcff", glow: 2.6 });
    model.block(-4.66, 1.62, -along, 0.05, 0.05, 1.9, { bevel: 0 });
    addStreak(model, [-3.7, -along - 1], [-3.7, -along + 1], 0.34, "#dffcff", 0.8);
    addStreak(model, [1.5, -along - 2.2], [1.5, -along + 0.2], 0.3, "#dffcff", 0.55);
  }
  addSpecimenEnd(model);
  inRoom(model, SPECIMEN, HIGH);
  // The dead Servitors: five nets, and three that lie on the floor.
  for (const [across, along, size, seed, up] of [[3.35, 4.6, 0.95, 3, 2.35], [3.3, 25.2, 0.8, 5, 2.2], [3.1, 38.4, 0.95, 8, 1.75], [-3.3, 39.6, 0.9, 13, 1.6], [1.6, 34.6, 0.7, 21, 2.75]]) {
    addNet(model, [SPECIMEN.east - along, HIGH + up, AXIS - across], HIGH + TOP - 0.05, size, seed);
  }
  for (const [across, along, turn, size, up] of [[3.9, 7.2, 2.2, 0.85, 1.1], [-3.4, 21.6, 0.4, 0.95, 0.72], [2.5, 41.4, 1.2, 1, 0.75], [-2.7, 23.6, 2, 0.7, 0.55]]) {
    addServitorBody(model, [SPECIMEN.east - along, HIGH + up, AXIS - across], turn, -0.5, size, "#756d55", 1.2);
  }
  addScraps(model, 21, 40, (first, second) => { return [SPECIMEN.east - 1 - first * (LONG - 2), HIGH + 0.004, AXIS - 2.4 + second * 6.6]; });
}

/* ---- The second teal hall ---- */

const SECOND_LONG = SECOND.east - SECOND.west;

export function addSecondHall(model) {
  model.at(SECOND.east, HIGH, AXIS, -QUARTER);
  addDoorWall(model, { half: SECOND.half, high: SECOND.top, wall: "#2c292b", frame: "#5d585a", seam: "#262324", side: -1, lamps: 0 });
  inRoom(model, SECOND, HIGH);
  model.use({ map: "metal", colour: TEAL, metres: 8 });
  sheetOf(model, [[-2.72, 0, 0.3], [2.72, 0, 0.3], [2.72, 0, -SECOND_LONG - 0.3], [-2.72, 0, -SECOND_LONG - 0.3]], [0, 1, 0], 0.9);
  model.use({ map: "plain", colour: LINE });
  for (const along of [4.4, 9.8, 15.1]) {
    sheetOf(model, [[-2.7, 0.006, -along], [2.7, 0.006, -along], [2.7, 0.006, -along - 0.022], [-2.7, 0.006, -along - 0.022]], [0, 1, 0], 6);
  }
  for (const side of [-1, 1]) {
    const path = sidePath(side, SECOND.half, 0, SECOND_LONG);
    model.use({ map: "metal", colour: TEAL, metres: 8 });
    model.sweep(path, slopeProfile(SECOND.half, 2.7, 5, 1.35), { largest: 0.9 });
    // A dark band stands back over the slope, and a white one leans in to the ceiling.
    model.use({ map: "metal", colour: DARK, metres: 8 });
    model.sweep(path, [[1, 1.352], [0.55, 1.36], [0.35, 1.5], [0.35, 2.75]], { largest: 1 });
    model.use({ map: "metal", colour: WHITE, metres: 8 });
    model.sweep(path, [[0.35, 2.75], [0.9, 2.78], [1, 2.9], [1.2, 3.5], [1.7, 4.1], [2.6, 4.5], [3.4, SECOND.top]], { largest: 1 });
    model.use({ map: "plain", colour: "#1a1718" });
    for (let along = 2.3; along < SECOND_LONG; along += 3.1) {
      const x = side * (SECOND.half - 0.362);
      sheetOf(model, [[x, 1.55, -along], [x, 1.55, -along - 0.03], [x, 2.7, -along - 0.03], [x, 2.7, -along]], [-side, 0, 0], 4);
      // Rows of small holes and slanting slots in the slope.
      const y = slopeHeightAt(3.6, 2.7, 5, 1.35);
      for (let hole = 0; hole < 6; hole += 1) {
        model.block(side * 3.6, y - 0.004, -along - 0.5 - hole * 0.11, 0.05, 0.02, 0.05, { bevel: 0 });
      }
    }
  }
  // The big round dark pier at the left, as one comes in.
  model.use({ map: "metal", colour: "#5e595b" });
  model.lathe(-4.5, 0.3, -2.1, [[1.5, 0], [1.42, 0.9], [1.3, 1.2], [1.3, SECOND.top - 0.3]], { segments: 30 });
  model.use({ map: "plain", colour: "#262223" });
  model.lathe(-4.5, 1.9, -2.1, [[1.312, 0], [1.312, 0.03]], { segments: 30 });
  // The ceiling with three square lamps, and their shine on the floor.
  model.use({ map: "metal", colour: "#8f8a8b", metres: 8 });
  sheetOf(model, [[-SECOND.half, SECOND.top, 0], [SECOND.half, SECOND.top, 0], [SECOND.half, SECOND.top, -SECOND_LONG], [-SECOND.half, SECOND.top, -SECOND_LONG]], [0, -1, 0], 1.4);
  for (const [across, along] of [[0, 4.6], [0, 12.4], [-2, 8.6]]) {
    model.use({ map: "metal", colour: "#3d3a3b" });
    model.block(across, SECOND.top - 0.07, -along, 1.9, 0.06, 1.5, { corner: 0.06, bevel: 0.02 });
    model.use({ map: "plain", colour: "#cdf7ef", glow: 1.7 });
    model.block(across, SECOND.top - 0.1, -along, 1.6, 0.05, 1.2, { corner: 0.04, bevel: 0 });
    addStreak(model, [across + 0.4, -along - 1.1], [across + 0.4, -along + 0.8], 1.3, "#c8fff6", 0.55);
  }
  // A slatted vent high in the left slope.
  model.use({ map: "plain", colour: "#14191a" });
  for (let slat = 0; slat < 7; slat += 1) {
    const aside = 3.35 + slat * 0.2;
    const y = slopeHeightAt(aside, 2.7, 5, 1.35) + 0.012;
    model.block(-aside, y - 0.008, -13.4, 0.09, 0.02, 2.3, { bevel: 0 });
  }
  // The white star on the floor, its stem towards the way in.
  model.use({ map: "metal", colour: "#e3efec" });
  addStar(model, (right, up) => { return { point: [0.7 + right, 0.013, -4.4 - up], normal: [0, 1, 0] }; }, 0.95, 2.1, 0.17);
  // The far end: dark, between white and teal edges, with the star and the arrows.
  model.at(SECOND.west, HIGH, AXIS, QUARTER);
  addDoorWall(model, { half: SECOND.half, high: SECOND.top, wall: "#2c292b", frame: "#5d585a", seam: "#262324", lamps: 0 });
  addDoorArrows(model, 1.3, "#dfeeec");
  addFlatStar(model, 0, 4.02, 0.86, 0.45, "#e3efec", { thick: 0.17, glow: 0.7 });
  for (const side of [-1, 1]) {
    model.use({ map: "metal", colour: WHITE, metres: 8 });
    model.block(side * 3.45, 1.5, 0.35, 0.14, 3.1, 0.7, { corner: 0.05, bevel: 0.02 });
    model.use({ map: "metal", colour: DEEP_TEAL, metres: 8 });
    model.block(side * 3.45, 0, 0.35, 0.14, 1.5, 0.7, { corner: 0.05, bevel: 0 });
  }
  inRoom(model, SECOND, HIGH);
}

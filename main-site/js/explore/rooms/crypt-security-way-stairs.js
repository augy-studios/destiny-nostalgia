// Explore, Restricted: the last two rooms on the way in, after a video of the raid:
// a bright room full of white cabinets with one straight flight of stairs down
// through its middle, and at its foot the small violet airlock, whose other door
// opens to the hall. In the frame of inRoom(): x right, y up, z back.
import { SHEET } from "../../play/crypt-security-scene-paint.js";
import { AXIS, CABINETS, FLIGHT, HIGH, LOCK, LOW } from "./crypt-security-way-plan.js";
import { addDoorWall, addStreak, inRoom, sheetOf, sidePath } from "./crypt-security-way-parts.js";

const QUARTER = Math.PI / 2;
const DROP = HIGH - LOW;
const LONG = CABINETS.east - CABINETS.west;
const HALF = CABINETS.half;
const TOP = CABINETS.top;
// Distances from the door: the head and the foot of the stairs.
const HEAD = CABINETS.east - FLIGHT.head;
const FOOT = CABINETS.east - FLIGHT.foot;
const WHITE = "#e6eef0";
const GREEN = "#3f8f86";
// The lobby at the foot is wider than the stairs, and this high.
const LOBBY = { half: 2.75, top: 3.05 };

// One tall white cabinet with rounded corners, in a frame that faces +z.
function addCabinet(model, x, z, wide, tall, deep, glow) {
  model.use({ map: "metal", colour: WHITE, glow });
  model.block(x, 0, z, wide - 0.05, tall, deep, { corner: 0.16, bevel: 0.08, steps: 3, largest: 1 });
  const front = z + deep / 2;
  model.use({ map: "metal", colour: "#d6e0e2", glow });
  model.block(x, 0.32, front, wide * 0.8, tall * 0.4, 0.05, { corner: 0.14, bevel: 0.02, steps: 3 });
  model.block(x, tall * 0.5, front, wide * 0.8, tall * 0.4, 0.05, { corner: 0.14, bevel: 0.02, steps: 3 });
  model.use({ map: "plain", colour: "#34393b" });
  model.quad([x - wide / 2, tall * 0.465, front + 0.006], [x + wide / 2, tall * 0.465, front + 0.006], [x + wide / 2, tall * 0.475, front + 0.006], [x - wide / 2, tall * 0.475, front + 0.006], { largest: 4 });
  model.block(x + wide * 0.26, tall * 0.4, front + 0.03, 0.07, 0.24, 0.04, { corner: 0.02 });
  model.block(x + wide * 0.26, tall * 0.56, front + 0.03, 0.26, 0.05, 0.04, { corner: 0.02 });
  model.block(x - wide * 0.24, tall * 0.8, front + 0.026, 0.3, 0.09, 0.01, { corner: 0.02, bevel: 0 });
}

// The rows of cabinets along both sides, and the two bright ones over the lobby.
function addCabinets(model) {
  for (const side of [-1, 1]) {
    for (const [index, [along, wide]] of [[1.2, 2.2], [3.5, 2.3], [5.9, 2.3], [8.3, 2.3], [10.3, 1.6]].entries()) {
      model.at(CABINETS.east - along, HIGH, AXIS + side * HALF, side * QUARTER + QUARTER);
      const deep = 1.25 - 0.3 * (index % 2);
      addCabinet(model, 0, deep / 2, wide, 3.5 + 0.35 * ((index + 1) % 2), deep, 0);
    }
  }
}

// The floor round the opening, the green parapets with their rails, and the walls
// of the shaft.
function addUpperFloor(model) {
  const edge = FLIGHT.half;
  model.use({ map: "metal", colour: "#e4ebec", metres: 5 });
  for (const [left, right, from, to] of [[-HALF, HALF, -0.3, HEAD], [-HALF, -edge, HEAD, FOOT], [edge, HALF, HEAD, FOOT], [-HALF, HALF, FOOT, LONG]]) {
    sheetOf(model, [[left, 0, -from], [right, 0, -from], [right, 0, -to], [left, 0, -to]], [0, 1, 0], 0.9);
  }
  for (const side of [-1, 1]) {
    model.use({ map: "metal", colour: GREEN });
    model.block(side * (edge + 0.12), -0.02, -(HEAD + FOOT) / 2 - 0.12, 0.34, 0.32, FOOT - HEAD + 0.55, { corner: 0.06, bevel: 0.05, steps: 2 });
    model.use({ map: "metal", colour: "#6d6f73" });
    sheetOf(model, [[side * edge, -DROP, -HEAD], [side * edge, 0, -HEAD], [side * edge, 0, -FOOT], [side * edge, -DROP, -FOOT]], [-side, 0, 0], 0.8);
    // Dark rails: two on each side with round corners.
    model.use({ map: "metal", colour: "#34393b" });
    for (const [from, to] of [[HEAD + 0.15, HEAD + 2.6], [HEAD + 3.3, FOOT - 0.1]]) {
      const x = side * (edge + 0.12);
      model.tube([[x, 0.28, -from], [x, 0.98, -from], [x, 1.08, -from - 0.12], [x, 1.08, -to + 0.12], [x, 0.98, -to], [x, 0.28, -to]], 0.035, { sides: 7, pieces: 18 });
    }
  }
  model.use({ map: "metal", colour: GREEN });
  model.block(0, -0.02, -FOOT - 0.14, edge * 2 + 0.58, 0.32, 0.34, { corner: 0.06, bevel: 0.05, steps: 2 });
}

// The flight: wide dark ribbed treads with a short pale bar at both their ends.
function addFlight(model) {
  const { half, steps } = FLIGHT;
  const [rise, deep] = [DROP / steps, (FOOT - HEAD) / steps];
  const [cellX, cellY, cellWide, cellTall] = SHEET.grate;
  for (let step = 0; step < steps; step += 1) {
    const y = -(step + 1) * rise;
    const back = -(HEAD + step * deep);
    model.use({ map: "plain", colour: "#1d1e20" });
    sheetOf(model, [[-half, y, back], [half, y, back], [half, y + rise, back], [-half, y + rise, back]], [0, 0, -1], 3);
    if (step < steps - 1) {
      model.use({ map: "metal", colour: "#5a5c5e" });
      sheetOf(model, [[-half, y, back], [half, y, back], [half, y, back - deep], [-half, y, back - deep]], [0, 1, 0], 1);
      model.use({ map: "sheet", colour: "#878a8c" });
      model.quad([-half + 0.34, y + 0.004, back - 0.03], [half - 0.34, y + 0.004, back - 0.03], [half - 0.34, y + 0.004, back - deep + 0.03], [-half + 0.34, y + 0.004, back - deep + 0.03], { largest: 1, cell: [cellX, cellY, cellWide, cellTall * 0.12] });
      model.use({ map: "metal", colour: "#e2e8ea" });
      for (const side of [-1, 1]) {
        model.block(side * (half - 0.17), y + 0.002, back - deep / 2, 0.24, 0.008, deep * 0.6, { corner: 0.02, bevel: 0 });
      }
    }
  }
}

// The lobby under the two bright cabinets: bowed walls, a low ceiling, the door.
function addLobby(model) {
  const { half, top } = LOBBY;
  inRoom(model, CABINETS, LOW);
  model.use({ map: "metal", colour: "#cfd6da", metres: 5 });
  sheetOf(model, [[-half, 0, -FOOT + 0.05], [half, 0, -FOOT + 0.05], [half, 0, -LONG - 0.3], [-half, 0, -LONG - 0.3]], [0, 1, 0], 0.8);
  model.use({ map: "metal", colour: "#8f8b92" });
  sheetOf(model, [[-half, top, -FOOT], [half, top, -FOOT], [half, top, -LONG], [-half, top, -LONG]], [0, -1, 0], 1);
  for (const side of [-1, 1]) {
    model.use({ map: "metal", colour: "#b9b8bf" });
    model.sweep(sidePath(side, half, FOOT, LONG), [[0.34, 0], [0.12, 0.22], [0, 0.7], [0.04, 1.8], [0.24, 2.7], [0.5, top]], { largest: 0.8 });
    // Back to the end of the shaft.
    sheetOf(model, [[side * FLIGHT.half, 0, -FOOT], [side * half, 0, -FOOT], [side * half, top, -FOOT], [side * FLIGHT.half, top, -FOOT]], [0, 0, -1]);
  }
  model.use({ map: "metal", colour: "#dfe6e8" });
  sheetOf(model, [[-FLIGHT.half, top, -FOOT], [FLIGHT.half, top, -FOOT], [FLIGHT.half, DROP, -FOOT], [-FLIGHT.half, DROP, -FOOT]], [0, 0, 1]);
  model.at(CABINETS.west, LOW, AXIS, QUARTER);
  addDoorWall(model, { half, high: top, wall: "#d7dcdf", frame: "#f0f3f4", seam: "#5c6063", lamps: 3 });
}

export function addCabinetRoom(model) {
  model.at(CABINETS.east, HIGH, AXIS, -QUARTER);
  addDoorWall(model, { half: HALF, high: TOP, wall: "#dfe5e7", frame: "#eef2f3", seam: "#777f81", side: -1, lamps: 0 });
  addCabinets(model);
  // The two at the end, which shine in the light of the lamp over them.
  model.at(CABINETS.east - FOOT - 0.75, HIGH, AXIS, QUARTER);
  for (const side of [-1, 1]) {
    addCabinet(model, side * 1.02, 0, 2.04, 4.5, 0.8, 0.55);
    model.use({ map: "plain", colour: "#f6f6f4", glow: 0.4 });
    model.block(side * 0.62, 0.66, 0.44, 0.16, 0.4, 0.05, { corner: 0.06, bevel: 0.01, steps: 2 });
    model.use({ map: "plain", colour: "#c43c34" });
    model.block(side * 0.62, 0.92, 0.47, 0.07, 0.07, 0.02, { corner: 0.03, bevel: 0 });
  }
  model.use({ map: "metal", colour: "#cfe0e0" });
  for (const side of [-1, 1]) {
    sheetOf(model, [[side * 2.05, 0, 0.1], [side * HALF, 0, 0.1], [side * HALF, TOP, 0.1], [side * 2.05, TOP, 0.1]], [0, 0, 1]);
  }
  inRoom(model, CABINETS, HIGH);
  addUpperFloor(model);
  addFlight(model);
  // The ceiling, its lamp over the stairs, and the walls over the cabinets.
  model.use({ map: "metal", colour: "#a9b6b7" });
  sheetOf(model, [[-HALF, TOP, 0], [HALF, TOP, 0], [HALF, TOP, -LONG], [-HALF, TOP, -LONG]], [0, -1, 0], 1.5);
  model.use({ map: "plain", colour: "#d9fffb", glow: 2.4 });
  model.block(0, TOP - 0.1, -FOOT + 1.1, 3.2, 0.06, 1.3, { corner: 0.05, bevel: 0 });
  model.use({ map: "metal", colour: "#4b5557" });
  for (const along of [2, 4.6]) {
    model.block(0, TOP - 0.26, -along, HALF * 2, 0.22, 0.26, { corner: 0.03 });
  }
  model.use({ map: "metal", colour: "#7e8b8d" });
  for (const side of [-1, 1]) {
    model.sweep(sidePath(side, HALF, 0, LONG), [[0, 0], [0, 3.6], [0.4, 4.4], [0.6, TOP]], { largest: 1.4 });
  }
  addLobby(model);
  inRoom(model, CABINETS, HIGH);
}

/* ---- The airlock ---- */

export function addAirlock(model) {
  const long = LOCK.east - LOCK.west;
  const { half, top } = LOCK;
  model.at(LOCK.east, LOW, AXIS, -QUARTER);
  addDoorWall(model, { half, high: top, wall: "#574356", frame: "#7d5c79", seam: "#1b121c", side: -1, lamps: 0, mat: "#6d5a6d" });
  model.at(LOCK.west, LOW, AXIS, QUARTER);
  addDoorWall(model, { half, high: top, wall: "#4d3a4c", frame: "#8a6a86", seam: "#1b121c", lamps: 0, mat: "#cfc6d0" });
  inRoom(model, LOCK, LOW);
  model.use({ map: "metal", colour: "#40343f", metres: 5 });
  sheetOf(model, [[-half, 0, 0.3], [half, 0, 0.3], [half, 0, -long - 0.4], [-half, 0, -long - 0.4]], [0, 1, 0], 0.7);
  model.use({ map: "metal", colour: "#17111a" });
  sheetOf(model, [[-half, top, 0], [half, top, 0], [half, top, -long], [-half, top, -long]], [0, -1, 0], 1);
  // The smooth wall on the left bows in.
  model.use({ map: "metal", colour: "#6a4e69", metres: 8 });
  model.sweep(sidePath(-1, half, 0, long), [[0.62, 0], [0.4, 0.3], [0.16, 0.9], [0.1, 1.6], [0.26, 2.4], [0.66, 3], [1, top]], { largest: 0.6 });
  model.use({ map: "plain", colour: "#1d141f" });
  for (const along of [1.9, 3.8]) {
    model.quad([-half + 0.12, 1, -along], [-half + 0.12, 1, -along - 0.02], [-half + 0.12, 1.7, -along - 0.02], [-half + 0.12, 1.7, -along]);
  }
  // On the right one panel is lit, with an upright lamp of dots beside it.
  model.use({ map: "metal", colour: "#33263a" });
  model.sweep(sidePath(1, half, 0, long), [[0.5, 0], [0.34, 0.24], [0.06, 0.5], [0.02, 2.7], [0.4, top]], { largest: 0.6 });
  model.at(LOCK.east - long * 0.62, LOW, AXIS - half + 0.06, 0);
  model.use({ map: "metal", colour: "#4c3c52" });
  model.block(0, 0.86, 0, 2.1, 1.36, 0.1, { corner: 0.16, bevel: 0.04, steps: 3 });
  model.use({ map: "plain", colour: "#b7a3d2", glow: 0.42 });
  model.block(0, 0.98, 0.05, 1.86, 1.12, 0.04, { corner: 0.12, bevel: 0.01, steps: 3 });
  model.use({ map: "plain", colour: "#f3ecff", glow: 3 });
  model.block(-1.36, 1.24, 0.04, 0.05, 0.62, 0.04, { corner: 0.02 });
  for (const up of [2, 1.12, 0.98, 0.84]) {
    model.block(-1.36, up, 0.04, 0.09, 0.09, 0.04, { corner: 0.04, bevel: 0.01, steps: 2 });
  }
  model.halo(-1.36, 1.5, 0.3, 1.6, "#d9c8ff", 0.32, { wide: 0.6 });
  inRoom(model, LOCK, LOW);
  addStreak(model, [half - 1, -long * 0.62 - 0.8], [half - 1, -long * 0.62 + 0.8], 0.7, "#cbb4ff", 0.3);
  // Ribs across the ceiling.
  model.use({ map: "metal", colour: "#2a1f2f" });
  for (const along of [1.6, 2.9, 4.2]) {
    model.block(0, top - 0.2, -along, half * 2, 0.2, 0.18, { corner: 0.03 });
  }
}

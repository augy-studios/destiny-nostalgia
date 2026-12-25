// Explore, Restricted: the tunnel at the foot of the stairs, after pictures of
// the raid: bundles of thin red cables on the west wall, two fat copper pipes on
// the east wall with thinner ones over them, a slotted steel floor, a plate with
// yellow corners before the fourth door and a lamp bar over it.
import { BASEMENT_FLOOR } from "../../play/crypt-security-scene-plan.js";
import { makeRandom, SHEET } from "../../play/crypt-security-scene-paint.js";
import { addKeypad, SLOTS } from "../../play/crypt-security-scene-things.js";
import { addDoorFrame, addGrip, addStripCase, addWallWithDoor, face } from "./crypt-security-stairs-doors.js";
import { DOORS, MOUTH, STAIR_HALF, TUNNEL } from "./crypt-security-stairs-plan.js";

const FLOOR = BASEMENT_FLOOR;
const { half: HALF, north: NORTH, south: SOUTH, ceiling: TOP } = TUNNEL;
const DOOR_UP = DOORS.basement.at[1];
// Bands of cables: the lowest one, how many, and how far apart.
const BANDS = [{ low: FLOOR + 1.02, count: 6 }, { low: FLOOR + 1.72, count: 12 }];
const CABLE_GAP = 0.085;
export const TUNNEL_STRIP = { across: 1.92, up: DOOR_UP };

// The plain walls, the end wall round the stairs and the ceiling with its beam.
function addTunnelShell(model) {
  model.use({ map: "metal", colour: "#8a4335" });
  face(model, [[-HALF, FLOOR, NORTH], [-HALF, FLOOR, SOUTH], [-HALF, TOP, SOUTH], [-HALF, TOP, NORTH]], [1, 0, 0], { largest: 0.7 });
  model.use({ map: "metal", colour: "#5f2f26" });
  face(model, [[HALF, FLOOR, NORTH], [HALF, FLOOR, SOUTH], [HALF, TOP, SOUTH], [HALF, TOP, NORTH]], [-1, 0, 0], { largest: 0.7 });
  model.use({ map: "metal", colour: "#43221c" });
  for (const side of [-1, 1]) {
    face(model, [[side * STAIR_HALF, FLOOR, SOUTH], [side * HALF, FLOOR, SOUTH], [side * HALF, TOP, SOUTH], [side * STAIR_HALF, TOP, SOUTH]], [0, 0, -1]);
    face(model, [[side * STAIR_HALF, TOP, NORTH], [side * HALF, TOP, NORTH], [side * HALF, TOP, SOUTH], [side * STAIR_HALF, TOP, SOUTH]], [0, -1, 0]);
  }
  face(model, [[-STAIR_HALF, TOP, NORTH], [STAIR_HALF, TOP, NORTH], [STAIR_HALF, TOP, MOUTH], [-STAIR_HALF, TOP, MOUTH]], [0, -1, 0]);
  model.use({ map: "metal", colour: "#7c5a52" });
  for (const z of [8.7, 11.75]) {
    model.bar([-HALF, TOP - 0.07, z], [HALF, TOP - 0.07, z], 0.2, 0.14);
  }
  model.use({ map: "metal", colour: "#2c1713" });
  for (const x of [-1.5, -0.5, 0.5, 1.5]) {
    model.bar([x, TOP - 0.03, NORTH], [x, TOP - 0.03, 11.7], 0.06, 0.06);
  }
}

// The end wall with the fourth door, the lamp bar and the keypad on its left.
function addDoorWall(model) {
  model.at(0, 0, NORTH);
  model.use({ map: "metal", colour: "#33201c" });
  addWallWithDoor(model, [-HALF, HALF, FLOOR, TOP], [0, DOOR_UP], 0.5);
  addDoorFrame(model, [0, DOOR_UP], 0.12, { frame: "#4a332d", inside: "#080404", reach: 0.2, out: 0.1 });
  addStripCase(model, TUNNEL_STRIP.across, TUNNEL_STRIP.up);
  addGrip(model, -1.66, DOOR_UP);
  model.use({ map: "metal", colour: "#241512" });
  for (const side of [-1, 1]) {
    model.block(side * 2.35, FLOOR, 0.06, 0.5, 0.9, 0.18, { corner: 0.05, bevel: 0.03 });
    model.block(side * 2.42, FLOOR + 2.6, 0.05, 0.36, 0.7, 0.14, { corner: 0.05, bevel: 0.03 });
  }
  addLampBar(model, 0, TOP - 0.33, 0.13);
  model.at(0, 0, 0);
  addKeypad(model, -2.12, DOOR_UP + 0.12, NORTH + 0.09, 0, 0, { lean: 0, size: 1.12, glowSlot: 0, gridSlot: SLOTS.fire });
}

// A lamp bar with two bulbs, white with a touch of pink, in the modeller's frame.
export function addLampBar(model, across, up, out) {
  model.use({ map: "metal", colour: "#1a1214" });
  model.block(across, up - 0.09, out - 0.06, 1.15, 0.2, 0.12, { corner: 0.05, bevel: 0.03 });
  model.use({ map: "plain", colour: "#ff9fae", glow: 1.1 });
  model.block(across, up - 0.02, out + 0.01, 0.44, 0.045, 0.05, { corner: 0.02 });
  model.use({ map: "plain", colour: "#fbf2ff", glow: 3 });
  for (const side of [-1, 1]) {
    model.block(across + side * 0.36, up - 0.045, out + 0.02, 0.28, 0.09, 0.07, { corner: 0.03 });
    model.halo(across + side * 0.36, up, out + 0.12, 0.9, "#ffd9e4", 0.34, { wide: 1.7 });
  }
}

// Thin red cables in two bands, held by black clamps, with a little slack.
function addCables(model) {
  const random = makeRandom(17);
  for (const { low, count } of BANDS) {
    for (let cable = 0; cable < count; cable += 1) {
      const y = low + cable * CABLE_GAP;
      const points = [];
      for (let z = NORTH + 0.02; z < SOUTH + 0.2; z += 1.26) {
        points.push([-HALF + 0.09 + random() * 0.035, y + (random() - 0.5) * 0.03, Math.min(z, SOUTH)]);
      }
      let colour = "#ff2a24";
      if (cable % 3 === 1) {
        colour = "#c3141c";
      } else if (cable % 5 === 4) {
        colour = "#8b1420";
      }
      model.use({ map: "plain", colour, glow: 0.03 });
      model.tube(points, 0.034, { sides: 6, pieces: 10 });
    }
    model.use({ map: "metal", colour: "#17100f" });
    for (let z = NORTH + 0.75; z < SOUTH; z += 1.5) {
      model.block(-HALF + 0.09, low - 0.1, z, 0.17, count * CABLE_GAP + 0.12, 0.07, { corner: 0.02, bevel: 0.01 });
    }
  }
}

// Two fat pipes of copper over one another, with collars and white strips, and
// thinner ones above with a dark bend and short lengths of glass.
function addPipes(model) {
  const x = HALF - 0.5;
  for (const y of [FLOOR + 0.92, FLOOR + 1.86]) {
    model.use({ map: "metal", colour: "#d29a80", metres: 2.6 });
    model.tube([[x, y, NORTH], [x, y, SOUTH]], 0.4, { sides: 26, isStraight: true });
    model.use({ map: "metal", colour: "#a9715b", metres: 2 });
    for (const z of [NORTH + 0.05, 8.75, 10.6, 12.5]) {
      model.tube([[x, y, z], [x, y, z + 0.16]], 0.43, { sides: 26, isStraight: true });
    }
    model.use({ map: "metal", colour: "#3a211b" });
    for (const z of [7.6, 9.7, 11.8]) {
      model.block(x + 0.28, y - 0.5, z, 0.5, 0.2, 0.14, { corner: 0.03 });
      model.tube([[x, y, z], [x, y, z + 0.05]], 0.415, { sides: 26, isStraight: true });
    }
    // A white strip along the side that faces the way, and small studs.
    model.use({ map: "plain", colour: "#fff1ea", glow: 0.42 });
    for (const [from, to] of [[6.95, 8.4], [9.1, 9.5]]) {
      model.quad([x - 0.4, y - 0.075, from], [x - 0.4, y - 0.075, to], [x - 0.4, y + 0.075, to], [x - 0.4, y + 0.075, from]);
    }
    model.use({ map: "metal", colour: "#5d3327" });
    for (const z of [8.83, 10.68]) {
      model.block(x - 0.43, y - 0.03, z, 0.05, 0.06, 0.06, { corner: 0.01 });
    }
  }
  const high = TOP - 0.24;
  model.use({ map: "metal", colour: "#ae7a66", metres: 1.4 });
  model.tube([[HALF - 0.3, high, 9.2], [HALF - 0.3, high, SOUTH]], 0.13, { sides: 14, isStraight: true });
  model.tube([[HALF - 0.62, high + 0.04, NORTH], [HALF - 0.62, high + 0.04, SOUTH]], 0.09, { sides: 12, isStraight: true });
  model.use({ map: "metal", colour: "#33201c" });
  model.tube([[HALF - 0.3, high, 9.3], [HALF - 0.32, high, 8.95], [HALF - 0.5, high - 0.1, 8.8], [HALF - 0.55, high - 0.38, 8.75]], 0.16, { sides: 14, pieces: 12 });
  model.use({ map: "plain", colour: "#f6eee9", glow: 0.5 });
  for (const z of [6.9, 7.5, 8.1]) {
    model.tube([[HALF - 0.3, high - 0.02, z], [HALF - 0.3, high - 0.02, z + 0.42]], 0.1, { sides: 12, isStraight: true });
  }
  model.use({ map: "metal", colour: "#4a2a22" });
  model.tube([[HALF - 0.3, high - 0.02, NORTH], [HALF - 0.3, high - 0.02, 8.95]], 0.07, { sides: 10, isStraight: true });
}

// The slotted floor, its solid sides, and the plate before the door.
function addTunnelFloor(model) {
  const y = FLOOR + 0.02;
  model.use({ map: "metal", colour: "#7d3a2c" });
  face(model, [[-HALF, y - 0.01, NORTH], [HALF, y - 0.01, NORTH], [HALF, y - 0.01, SOUTH], [-HALF, y - 0.01, SOUTH]], [0, 1, 0], { largest: 0.7 });
  model.use({ map: "sheet", colour: "#e08a70" });
  const plateEnd = 8.75;
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const left = -1.41 + column * 0.94;
      const near = plateEnd + 0.03 + row * 0.98;
      model.quad([left, y + 0.012, near + 0.98], [left + 0.94, y + 0.012, near + 0.98], [left + 0.94, y + 0.012, near], [left, y + 0.012, near], { cell: SHEET.grate });
    }
  }
  model.use({ map: "metal", colour: "#5a2a20" });
  for (const side of [-1, 1]) {
    model.bar([side * 1.5, FLOOR + 0.03, NORTH], [side * 1.5, FLOOR + 0.03, SOUTH], 0.1, 0.08);
    model.bar([side * (HALF - 0.06), FLOOR + 0.09, NORTH], [side * (HALF - 0.06), FLOOR + 0.09, SOUTH], 0.12, 0.18);
  }
  // The plate: solid, with yellow corners and two white bars by the door.
  model.use({ map: "metal", colour: "#c47a66" });
  model.block(0, FLOOR, (7.1 + plateEnd) / 2, 2.7, 0.05, plateEnd - 7.1, { corner: 0.12, bevel: 0.015, steps: 2 });
  model.use({ map: "plain", colour: "#f0a21c" });
  for (const side of [-1, 1]) {
    for (const [z, way] of [[8.55, -1], [7.42, 1]]) {
      model.block(side * 1.02, FLOOR + 0.05, z, 0.34, 0.004, 0.022, { bevel: 0 });
      model.block(side * 1.18, FLOOR + 0.05, z + way * 0.17, 0.022, 0.004, 0.34, { bevel: 0 });
    }
  }
  model.use({ map: "plain", colour: "#fff3ee", glow: 0.55 });
  model.block(0, FLOOR + 0.05, 7.24, 1.9, 0.005, 0.1, { bevel: 0 });
  for (const side of [-1, 1]) {
    model.block(side * 1.24, FLOOR + 0.03, 6.88, 0.09, 0.01, 0.4, { bevel: 0 });
  }
}

// All that is drawn of the tunnel.
export function addTunnel(model) {
  addTunnelShell(model);
  addDoorWall(model);
  addCables(model);
  addPipes(model);
  addTunnelFloor(model);
}

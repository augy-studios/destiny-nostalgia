// Explore: the trader's shack at the back of the garden, with its gable to the
// fountain, its wooden steps, red carpet, yellow cloth, orange hanging and paper
// lanterns, the great closed water wheel on its river side, and behind it the two
// silos, of which little more than hoops, uprights and ivy is left.

import { countFor } from "../../fishing/scene-parts.js";
import { openingCorners } from "./around-kit.js";
import { GARDEN_LEVEL } from "./the-farm-around-land.js";
import { CELL, CLOTH, PLANK, RUST, STEEL, lookOf } from "./the-farm-around-look.js";
import { BLACK, DARK_IRON, GREY, IRON, WHITE, addCrate, addDrum, addHose, addSheet, addTable, addTurned, glowOf } from "./the-farm-around-parts.js";

// Where the shack stands: 9 m wide (x), 8 m deep (z), its floor a metre up.
export const SHACK = { x: -41, z: 67, floor: GARDEN_LEVEL + 1.05, halfWide: 4.5, halfDeep: 4 };
const EAVE = 3.4;
const RIDGE = 5.7;
export const SILOS = [[-30.4, 82, 21.5], [-34.4, 90.6, 22.5]];
const SILO_RADIUS = 3.2;

const BOARDS = lookOf(PLANK, 2.2, [0.56, 0.62, 0.36], 1);
const POST = lookOf(PLANK, 2, [0.62, 0.5, 0.37], 0.5);
const DARK_BOARDS = lookOf(PLANK, 2.2, [1, 0.52, 0.34]);
const PALE_BOARDS = lookOf(PLANK, 1.8, [1.2, 1.08, 0.86], 0.1);
const FLOOR = lookOf(PLANK, 2.4, [1, 0.66, 0.46], 0.2);
const ORANGE_CLOTH = lookOf(CLOTH, 2.6, [3.2, 0.66, 0.18]);
const YELLOW_CLOTH = lookOf(CLOTH, 2.8, [2.3, 1.45, 0.2]);

/* ------------------------------------------------------------------ */
/* The shack                                                            */
/* ------------------------------------------------------------------ */

// One side of the roof in the shack's frame: boards laid over each other in rows,
// some lifted, one or two gone. `side` is -1 or 1 across.
function addRoofSide(farm, random, level, side) {
  const strips = 7 + level * 4;
  const rows = 3 + level;
  const from = -SHACK.halfDeep - 0.9;
  const to = SHACK.halfDeep + 0.5;
  for (let strip = 0; strip < strips; strip += 1) {
    const near = from + (strip / strips) * (to - from);
    const far = from + ((strip + 1) / strips) * (to - from) + 0.03;
    for (let row = 0; row < rows; row += 1) {
      if (random() > 0.03) {
        const low = row / rows - 0.03;
        const high = (row + 1) / rows + 0.03;
        const lift = random() * 0.06 + row * 0.003 + (strip % 2) * 0.012;
        const light = 0.62 + random() * 0.6;
        const reach = SHACK.halfWide + 0.65;
        // Places across and up for a share of the way from eave to ridge.
        const outLow = side * reach * (1 - low);
        const outHigh = side * reach * (1 - high);
        const upLow = EAVE - 0.33 + (RIDGE - EAVE + 0.45) * low + lift;
        const upHigh = EAVE - 0.33 + (RIDGE - EAVE + 0.45) * high + lift * 0.3;
        const corners = [[outLow, upLow, near], [outHigh, upHigh, near], [outHigh, upHigh, far], [outLow, upLow, far]];
        if (side > 0) {
          corners.reverse();
        }
        corners.reverse();
        farm.slab(corners, 0.07, lookOf(PLANK, 1.9, [0.74 * light, 0.7 * light, 0.5 * light], 0.85));
      }
    }
  }
}

// The gable wall over the front, of upright boards, with the two pale shutters.
function addGable(farm, random, level, z) {
  farm.wall([-SHACK.halfWide, z], [SHACK.halfWide, z], 0.14, [[0, EAVE - 0.5], [9, EAVE - 0.5], [9, EAVE - 0.1], [4.5, RIDGE - 0.05], [0, EAVE - 0.1]], [], BOARDS);
  const front = z - 0.13;
  // Cover strips between the boards.
  for (let strip = 1; strip < 6 + level * 8; strip += 1) {
    const x = -SHACK.halfWide + (strip / (6 + level * 8)) * 9;
    const top = RIDGE - 0.12 - (Math.abs(x) / SHACK.halfWide) * (RIDGE - EAVE);
    if (top > EAVE - 0.3) {
      farm.box(0.08, top - EAVE + 0.46, 0.06, x, EAVE - 0.46, front + 0.04, BOARDS);
    }
  }
  for (const x of [-0.62, 0.62]) {
    farm.box(0.92, 1.3, 0.08, x, EAVE + 0.1, front - 0.03, PALE_BOARDS);
    for (const height of [0.32, 1.1]) {
      farm.box(0.86, 0.09, 0.05, x, EAVE + height, front - 0.09, BOARDS);
    }
  }
  farm.box(2.4, 0.12, 0.2, 0, EAVE + 1.44, front - 0.02, POST);
}

// The paper lanterns that hang on strings, round ones and long ones.
function addLantern(THREE, made, x, top, z, size, colour) {
  made.beam([x, top, z], [x, top + 0.5, z], 0.082, BLACK, 0.03);
  addTurned(THREE, made, [[size * 0.3, top - size * 1.9], [size * 0.8, top - size * 1.5], [size, top - size], [size * 0.8, top - size * 0.4], [size * 0.3, top]], 9, x, z, glowOf(colour));
  made.round(size * 0.34, size * 0.34, 0.06, 8, x, top - 0.02, z, BLACK);
}

// What stands on tables and shelves: jars, boxes, small lamps.
function addWares(made, random, count, fromX, toX, y, z, deep) {
  const kinds = [[0.42, 0.6, 0.66], [0.86, 0.46, 0.2], [0.3, 0.34, 0.4], [0.84, 0.78, 0.6], [0.24, 0.36, 0.26]];
  for (let thing = 0; thing < count; thing += 1) {
    const x = fromX + ((thing + 0.5) / count) * (toX - fromX);
    const back = z + (random() - 0.5) * deep;
    const colour = kinds[Math.floor(random() * kinds.length)];
    const look = lookOf(STEEL, 1, colour);
    if (thing % 3 === 1) {
      made.round(0.07 + random() * 0.05, 0.09 + random() * 0.05, 0.2 + random() * 0.24, 7, x, y, back, look);
    } else {
      made.box(0.16 + random() * 0.22, 0.12 + random() * 0.3, 0.16 + random() * 0.14, x, y, back, look, random());
    }
  }
}

// The whole shack.
function addShack(THREE, farm, made, cards, random, level) {
  const { x, z, floor, halfWide, halfDeep } = SHACK;
  farm.moveTo(x, floor, z);
  made.moveTo(x, floor, z);
  farm.setFootShade(0);
  made.setFootShade(0);
  // Floor boards on beams and posts.
  const boards = 8 + level * 10;
  for (let board = 0; board < boards; board += 1) {
    const light = 0.8 + random() * 0.4;
    farm.box(halfWide * 2 / boards - 0.02, 0.1, halfDeep * 2, -halfWide + ((board + 0.5) / boards) * halfWide * 2, -0.1 + random() * 0.012, 0, lookOf(PLANK, 2.4, [0.78 * light, 0.6 * light, 0.45 * light], 0.25, true));
  }
  farm.box(halfWide * 2 - 0.1, 0.3, 0.2, 0, -0.42, -halfDeep + 0.15, POST);
  farm.box(halfWide * 2 - 0.1, 0.3, 0.2, 0, -0.42, halfDeep - 0.15, POST);
  farm.box(halfWide * 2 - 0.4, 0.05, halfDeep * 2 - 0.4, 0, -0.5, 0, lookOf(PLANK, 2, [0.1, 0.09, 0.08]));
  for (const postX of [-4.3, -1.4, 1.4, 4.3]) {
    for (const postZ of [-3.8, 0, 3.8]) {
      farm.box(0.24, 2.6, 0.24, postX, -2.7, postZ, DARK_BOARDS);
    }
  }
  // Corner posts and beams, crooked ones.
  for (const postX of [-4.4, -1.7, 1.7, 4.4]) {
    farm.beam([postX, -0.4, -3.9], [postX + (random() - 0.5) * 0.1, EAVE - 0.2, -3.9], 0.2, POST);
  }
  farm.beam([-4.7, EAVE - 0.35, -3.98], [4.7, EAVE - 0.35, -3.98], 0.22, POST);
  for (const side of [-1, 1]) {
    farm.beam([side * 4.4, EAVE - 0.3, -4.7], [side * 4.4, EAVE - 0.3, 4.3], 0.2, POST);
    farm.beam([side * 4.4, 2.1, -3.9], [side * 3.6, EAVE - 0.3, -3.95], 0.14, POST);
  }
  // Side and back walls of dark boards; toward the wheel there is a doorway.
  farm.wall([-halfWide, -halfDeep], [-halfWide, halfDeep], 0.13, [[0, 0], [8, 0], [8, EAVE - 0.1], [0, EAVE - 0.1]], [openingCorners(2, 0.02, 1.5, 2.2)], BOARDS);
  farm.wall([halfWide, -halfDeep], [halfWide, halfDeep], 0.13, [[0, 0], [8, 0], [8, EAVE - 0.1], [0, EAVE - 0.1]], [openingCorners(2.4, 1, 2.2, 1.3)], BOARDS);
  farm.wall([-halfWide, halfDeep - 0.1], [halfWide, halfDeep - 0.1], 0.14, [[0, -0.3], [9, -0.3], [9, EAVE - 0.1], [4.5, RIDGE - 0.05], [0, EAVE - 0.1]], [], DARK_BOARDS);
  if (level > 0) {
    for (let strip = 0; strip < 12 + level * 8; strip += 1) {
      const across = -halfWide + 0.3 + (strip / (11 + level * 8)) * (halfWide * 2 - 0.6);
      farm.box(0.1, EAVE - 0.2, 0.05, across, 0, halfDeep - 0.2, DARK_BOARDS);
    }
  }
  addGable(farm, random, level, -halfDeep);
  for (const side of [-1, 1]) {
    addRoofSide(farm, random, level, side);
  }
  farm.beam([0, RIDGE + 0.14, -5], [0, RIDGE + 0.1, 4.6], 0.24, POST);
  for (let rafter = 0; rafter < 3 + level * 2; rafter += 1) {
    const back = -3.6 + (rafter / (2 + level * 2)) * 7.2;
    for (const side of [-1, 1]) {
      farm.beam([side * 4.6, EAVE - 0.32, back], [side * 0.06, RIDGE - 0.1, back], 0.13, DARK_BOARDS);
    }
    farm.beam([-4.4, EAVE - 0.2, back], [4.4, EAVE - 0.2, back], 0.13, DARK_BOARDS);
  }
  // Steps up from the garden, open below, and rails with rope.
  const steps = 5;
  for (let step = 0; step < steps; step += 1) {
    const light = 0.85 + random() * 0.3;
    farm.box(3.2 + random() * 0.14, 0.09, 0.44, 0.1 + (random() - 0.5) * 0.06, -0.19 - step * 0.19, -halfDeep - 0.24 - step * 0.38, lookOf(PLANK, 2, [0.92 * light, 0.74 * light, 0.54 * light], 0.2), (random() - 0.5) * 0.03);
  }
  for (const side of [-1.5, 1.7]) {
    farm.beam([side, -0.2, -halfDeep], [side, -1.25, -halfDeep - 2.1], 0.14, POST, 0.3);
    farm.beam([side * 1.06, -1.4, -halfDeep - 2], [side * 1.06, 0.1, -halfDeep - 2], 0.13, POST);
    farm.beam([side * 1.06, 0.04, -halfDeep - 2], [side * 1.06, 0.95, -halfDeep], 0.1, POST);
  }
  for (const [from, to] of [[-4.4, -1.8], [1.9, 4.4]]) {
    farm.beam([from, 0.95, -3.95], [to, 0.95, -3.95], 0.1, POST);
    farm.beam([from, 0.5, -3.95], [to, 0.5, -3.95], 0.08, POST);
  }
  // The carpet: from the back over the floor and down the steps, with a border.
  const carpet = lookOf(CLOTH, 1.3, [0.95, 0.13, 0.15]);
  const border = lookOf(CLOTH, 1.3, [1.4, 0.5, 0.2]);
  made.box(2.5, 0.03, 6.2, 0.1, 0.035, -0.95, carpet);
  for (const side of [-1.04, 1.24]) {
    made.box(0.09, 0.012, 6, side, 0.07, -0.95, border);
  }
  for (let row = 0; row < 3 + level * 4; row += 1) {
    const back = -3.6 + (row / (3 + level * 4)) * 5.6;
    made.slab([[-0.6, 0.082, back], [0.1, 0.082, back + 0.36], [0.8, 0.082, back], [0.1, 0.082, back - 0.36]], 0.012, border);
  }
  for (let step = 0; step < steps; step += 1) {
    made.box(2.3, 0.02, 0.45, 0.1, -0.093 - step * 0.19, -halfDeep - 0.25 - step * 0.38, carpet);
    made.box(2.3, 0.17, 0.02, 0.1, -0.25 - step * 0.19, -halfDeep - 0.485 - step * 0.38, carpet);
  }
  // The great orange hanging with its sign, in folds.
  addSheet(THREE, made, 8 + level * 10, 2, 8.4, 2.8, ORANGE_CLOTH, function placeAt(across, down) {
    return [4.2 - across * 8.4, EAVE - 0.35 - down * 2.7 - 0.24 * Math.sin(across * Math.PI * 3) * (1 - down) * Math.sin(across * Math.PI * 3), halfDeep - 0.42 - 0.09 * Math.cos(across * 38)];
  });
  cards.addCard([[x + 1.3, floor + 0.55, z + halfDeep - 0.57], [x - 1.3, floor + 0.55, z + halfDeep - 0.57], [x - 1.3, floor + 3, z + halfDeep - 0.57], [x + 1.3, floor + 3, z + halfDeep - 0.57]], CELL.sign, [1.1, 1.1, 1.1], [0, 0.2, -1]);
  // Orange cloth slung under the beams.
  for (const [from, to] of [[-3.2, -0.4], [-0.2, 2.6]]) {
    addSheet(THREE, made, 5, 6 + level * 2, 8, 3.2, lookOf(CLOTH, 2.6, [3, 0.7, 0.2]), function placeAt(across, down) {
      const sag = 0.62 * Math.sin(down * Math.PI) + 0.12 * Math.sin(across * Math.PI);
      return [-4 + across * 8, EAVE - 0.4 - sag, to - down * (to - from)];
    });
  }
  // The yellow cloth over the house's side of the front, with its red hem.
  const reach = -halfDeep - 1.9;
  addSheet(THREE, made, 8 + level * 3, 5, 6, 2.6, YELLOW_CLOTH, function placeAt(across, down) {
    const sag = 0.2 * Math.sin(across * Math.PI * 3) * down * (1 - down * 0.6);
    return [-1.4 + across * 6.4, EAVE - 0.5 - 0.9 * down - 0.35 * Math.sin(down * Math.PI) * 0.4 + sag - 0.22 * across * down, -halfDeep - 0.2 + (reach + halfDeep + 0.2) * down];
  });
  addSheet(THREE, made, 8 + level * 3, 1, 6, 0.4, lookOf(CLOTH, 1.8, [0.85, 0.2, 0.1]), function placeAt(across, down) {
    const drop = 0.2 * Math.sin(across * Math.PI * 3) * 0.4;
    return [-1.4 + across * 6.4, EAVE - 1.4 + drop - 0.22 * across - down * (0.3 + 0.07 * Math.cos(across * 40)), reach - 0.01];
  });
  for (const postX of [-1.4, 1.8, 4.9]) {
    farm.beam([postX, -1.6, reach + 0.06], [postX, EAVE - 1.36, reach + 0.06], 0.1, POST);
  }
  // Tables with cloths, wares on them, two pale screens, crates.
  for (const [tableX, tableZ, colour] of [[-3.1, -1.6, [2.6, 0.7, 0.2]], [3.1, -2.2, [1.5, 0.18, 0.16]], [3.2, 1.4, [2.6, 0.7, 0.2]]]) {
    const cloth = lookOf(CLOTH, 1.6, colour);
    made.box(1.7, 0.05, 1.2, tableX, 0.84, tableZ, cloth);
    for (const side of [-1, 1]) {
      made.box(1.74, 0.6, 0.03, tableX, 0.27, tableZ + side * 0.62, cloth);
      made.box(0.03, 0.66, 1.2, tableX + side * 0.86, 0.21, tableZ, cloth);
    }
    addWares(made, random, 4 + level * 3, tableX - 0.75, tableX + 0.75, 0.89, tableZ, 0.8);
  }
  for (const [screenX, turnX] of [[-2.7, 0.4], [3, -0.4]]) {
    made.moveTo(x + screenX, floor, z + 2.6, Math.PI + turnX);
    made.box(0.09, 1.2, 0.09, 0, 0, -0.06, BLACK);
    made.box(1.12, 0.74, 0.08, 0, 1.16, 0, BLACK);
    made.box(1, 0.62, 0.03, 0, 1.22, 0.05, glowOf([0.5, 0.82, 0.9]));
  }
  made.moveTo(x, floor, z);
  addWares(made, random, 6 + level * 6, -4.1, -1.4, 0, 3, 0.7);
  addWares(made, random, 4 + level * 4, 1.6, 4.2, 0, 3.2, 0.5);
  for (const [lampX, top, lampZ, size, colour] of [[-3.5, 2.5, -4.3, 0.2, [2.1, 0.62, 0.16]], [-2.4, 2.7, -2.6, 0.26, [1.6, 1.2, 0.72]], [2.4, 2.6, -3, 0.24, [2.1, 0.5, 0.14]], [3.5, 2.7, -0.4, 0.2, [1.6, 1.2, 0.7]], [-3.6, 2.6, 1.2, 0.24, [2.1, 0.6, 0.18]], [2.9, 2.35, -4.25, 0.2, [2.1, 0.5, 0.14]], [3.5, 2.7, -4.3, 0.17, [2.1, 0.38, 0.12]], [2, 2.75, -4.2, 0.17, [2.1, 0.62, 0.2]], [-3, 2.8, -4.25, 0.17, [2.1, 0.4, 0.12]]]) {
    addLantern(THREE, made, lampX, top, lampZ, size, colour);
  }
  // The red light under the ridge, and strings of small lamps.
  made.box(0.5, 0.12, 0.14, 0.1, EAVE - 0.62, -3.8, glowOf([2.2, 0.16, 0.08]));
  for (let lamp = 0; lamp < level * 9; lamp += 1) {
    const share = lamp / (level * 9 - 1);
    made.box(0.085, 0.11, 0.085, -4.4 + share * 8.8, EAVE - 0.72 - 0.3 * Math.sin(((share * 3) % 1) * Math.PI), -4.12, glowOf([1.7, 1.05, 0.45]));
  }
  // Crates and a drum outside by the steps.
  addCrate(made, level, x - 3.4, GARDEN_LEVEL, z - 5.2, 0.3, 1.4, 0.7, 0.8, 3);
  addCrate(made, level, x - 3.2, GARDEN_LEVEL + 0.68, z - 5.2, 0.1, 1, 0.5, 0.7, 0);
  addDrum(made, level, x + 5.6, GARDEN_LEVEL, z - 3.4, 0.33, 0.95, IRON);
  addDrum(made, level, x + 5.9, GARDEN_LEVEL, z - 2.6, 0.33, 0.95, lookOf(STEEL, 1.6, [0.34, 0.44, 0.5]));
  addTable(made, level, x + 6, GARDEN_LEVEL, z - 5.6, 0.2, 1.8, 0.8, 0.8);
  // Aerials and panels on the roof.
  made.moveTo(x, floor, z);
  made.setFootShade(0);
  for (const [poleX, poleZ, tall] of [[-1.6, 1, 4.4], [1.2, 2.4, 3.2], [2.6, -1.2, 2.6]]) {
    const foot = RIDGE - 0.1 - (Math.abs(poleX) / 4.5) * (RIDGE - EAVE);
    made.beam([poleX, foot, poleZ], [poleX, foot + tall, poleZ], 0.1, WHITE);
    for (let arm = 0; arm < 3; arm += 1) {
      made.beam([poleX - 0.5, foot + tall * (0.62 + arm * 0.14), poleZ], [poleX + 0.5, foot + tall * (0.62 + arm * 0.14), poleZ], 0.082, WHITE, 0.04);
    }
  }
  for (const [panelX, panelZ] of [[-2.8, -0.8], [-2.8, 1.7]]) {
    const height = RIDGE + 0.42 - (2.8 / 4.5) * (RIDGE - EAVE);
    made.slab([[panelX - 0.9, height - 0.3, panelZ + 1], [panelX + 0.9, height + 0.7, panelZ + 1], [panelX + 0.9, height + 0.7, panelZ - 1], [panelX - 0.9, height - 0.3, panelZ - 1]], 0.07, WHITE);
    made.slab([[panelX - 0.82, height - 0.23, panelZ + 0.9], [panelX + 0.82, height + 0.68, panelZ + 0.9], [panelX + 0.82, height + 0.68, panelZ - 0.9], [panelX - 0.82, height - 0.23, panelZ - 0.9]], 0.02, lookOf(STEEL, 1, [0.12, 0.16, 0.24]));
  }
  // The white tanks at the wheel's side, with pipes.
  made.moveTo(x, floor, z);
  for (const [tankX, tankZ, height] of [[-5.2, 1.6, -0.9], [-5.2, 1.6, 0.8], [-5.2, 1.6, 2.5], [-5.3, 0.3, 1.2], [-5.3, 0.3, 2.9]]) {
    addTurned(THREE, made, [[0.42, height], [0.58, height + 0.12], [0.58, height + 1.36], [0.42, height + 1.5], [0.02, height + 1.54]], 9 + level * 4, tankX, tankZ, WHITE);
    made.round(0.61, 0.61, 0.1, 9 + level * 4, tankX, height + 0.7, tankZ, GREY);
  }
  made.beam([-5.9, -2.2, 1], [-5.9, 4.8, 1], 0.14, GREY);
  made.beam([-4.7, 4.4, 1], [-5.9, 4.4, 1], 0.12, GREY);
  if (level > 0) {
    addHose(THREE, made, [[-5.3, 4.4, 0.3], [-5.2, 5, 0], [-4.7, 4.4, -0.6], [-4.7, 2, -0.9], [-4.72, 0, -1]], 0.12, 12, 6, GREY);
  }
}

// The water wheel: two closed rusty sides with a rim, a round of paddles between,
// and the axle on its two frames. It has stopped for good.
function addWheel(THREE, farm, made, random, level) {
  const middle = [-47.3, 4.2, 74.6];
  const radius = 3.4;
  const sides = 16 + level * 8;
  const rust = lookOf(RUST, 3, [0.92, 0.72, 0.6], 0.25);
  made.moveTo(middle[0], middle[1], middle[2]);
  made.setFootShade(0);
  for (const side of [-1, 1]) {
    // The side is a ring of plates with a gap round the hub.
    for (const [near, far, out, look] of [[0.75, radius - 0.34, 0.78, rust], [radius - 0.4, radius, 0.9, IRON]]) {
      for (let piece = 0; piece < sides; piece += 1) {
        const from = (piece / sides) * 6.283;
        const to = ((piece + 1) / sides) * 6.283;
        const corners = [[from, near], [from, far], [to, far], [to, near]].map(function place([angle, reach]) {
          return [side * out, Math.cos(angle) * reach, Math.sin(angle) * reach];
        });
        if (side > 0) {
          corners.reverse();
        }
        corners.reverse();
        made.slab(corners, 0.07, look);
      }
    }
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = (spoke / 8) * 6.283;
      made.beam([side * 0.86, 0, 0], [side * 0.86, Math.cos(angle) * (radius - 0.2), Math.sin(angle) * (radius - 0.2)], 0.17, DARK_IRON, 0.12);
    }
  }
  const paddles = 16 + level * 4;
  for (let paddle = 0; paddle < paddles; paddle += 1) {
    const angle = (paddle / paddles) * 6.283;
    const next = angle + 0.11;
    farm.moveTo(middle[0], middle[1], middle[2]);
    farm.beam([-0.8, Math.cos(angle) * (radius - 0.5), Math.sin(angle) * (radius - 0.5)], [0.8, Math.cos(next) * (radius - 0.5), Math.sin(next) * (radius - 0.5)], 0.08, lookOf(PLANK, 1.8, [0.62, 0.46, 0.34], 0.7), 0.82);
  }
  const drum = made.makeRound(radius - 0.95, radius - 0.95, 1.5, sides);
  drum.rotateZ(Math.PI / 2);
  made.add(drum, rust);
  const axle = made.makeRound(0.2, 0.2, 3.4, 10);
  axle.rotateZ(Math.PI / 2);
  made.add(axle, DARK_IRON);
  farm.moveTo(middle[0], middle[1], middle[2]);
  for (const side of [-1.35, 1.35]) {
    for (const lean of [-1.3, 1.3]) {
      farm.beam([side, -4, lean], [side, 0, 0], 0.24, DARK_BOARDS);
    }
    farm.beam([side, -1.8, -0.8], [side, -1.8, 0.8], 0.2, DARK_BOARDS);
  }
}

/* ------------------------------------------------------------------ */
/* The silos                                                            */
/* ------------------------------------------------------------------ */

// One silo as a ruin: hoops and uprights, plates on about a third of its skin, the
// domed cap, a ladder, and ivy that climbs from the ground.
function addSilo(THREE, made, cards, random, level, x, z, ground, tall) {
  let uprights = 12;
  if (level === 0) {
    uprights = 9;
  }
  const radius = SILO_RADIUS;
  const base = ground - 0.6;
  const body = tall - 2.4;
  made.moveTo(x, base, z);
  made.setFootShade(0.3);
  // Its concrete foot.
  made.round(radius + 0.35, radius + 0.5, 1.1, 14 + level * 5, 0, 0, 0, lookOf(STEEL, 3, [0.62, 0.62, 0.56], 0.8));
  const hoops = Math.floor(body / (2.7 - level * 0.35));
  for (let hoop = 1; hoop <= hoops; hoop += 1) {
    const height = 0.9 + ((hoop - 0.4) / hoops) * (body - 1);
    for (let piece = 0; piece < uprights; piece += 1) {
      const from = (piece / uprights) * 6.283;
      const to = ((piece + 1) / uprights) * 6.283;
      if (random() > 0.05) {
        made.beam([Math.sin(from) * radius, height, Math.cos(from) * radius], [Math.sin(to) * radius, height, Math.cos(to) * radius], 0.2, DARK_IRON, 0.12);
      }
    }
  }
  for (let upright = 0; upright < uprights; upright += 1) {
    const angle = (upright / uprights) * 6.283;
    made.beam([Math.sin(angle) * radius, 0.9, Math.cos(angle) * radius], [Math.sin(angle) * radius, body + 0.2, Math.cos(angle) * radius], 0.2, IRON, 0.2);
  }
  // Plates: whole ones in patches that hang together, a few bent out at an edge.
  const phase = random() * 6;
  for (let row = 0; row < hoops; row += 1) {
    for (let piece = 0; piece < uprights; piece += 1) {
      const spread = 0.5 + 0.5 * Math.sin(piece * 1.05 + phase) * Math.cos(row * 0.8 + phase * 0.7);
      let limit = 0.35;
      if (row >= hoops - 2) {
        limit = 0.62;
      }
      if (spread * 0.72 + random() * 0.34 < limit) {
        const from = (piece / uprights) * 6.283 + 0.02;
        const to = ((piece + 1) / uprights) * 6.283 - 0.02;
        const low = 0.95 + (row / hoops) * (body - 1);
        const high = low + ((body - 1) / hoops) * (0.86 + random() * 0.14);
        const bent = radius + 0.08 + Math.max(0, random() - 0.72) * 1.4;
        const light = 0.75 + random() * 0.55;
        made.slab([[Math.sin(from) * bent, low, Math.cos(from) * bent], [Math.sin(to) * (radius + 0.09), low, Math.cos(to) * (radius + 0.09)], [Math.sin(to) * (radius + 0.09), high, Math.cos(to) * (radius + 0.09)], [Math.sin(from) * (radius + 0.09), high, Math.cos(from) * (radius + 0.09)]], 0.05, lookOf(RUST, 2.6, [1.3 * light, 0.92 * light, 0.74 * light], 0.15));
      }
    }
  }
  // The cap: a dome of twelve ribs with a stub on it.
  const dome = [[radius + 0.24, body + 0.1], [radius + 0.2, body + 0.36], [radius * 0.92, body + 1], [radius * 0.68, body + 1.62], [radius * 0.36, body + 2.02], [0.56, body + 2.12], [0.56, body + 2.7], [0.04, body + 2.86]];
  addTurned(THREE, made, dome, 12 + level * 6, 0, 0, lookOf(RUST, 3.4, [1.1, 0.82, 0.68], 0.3));
  for (let rib = 0; rib < uprights; rib += 1) {
    const angle = (rib / uprights) * 6.283;
    made.beam([Math.sin(angle) * (radius + 0.22), body + 0.36, Math.cos(angle) * (radius + 0.22)], [Math.sin(angle) * radius * 0.7, body + 1.64, Math.cos(angle) * radius * 0.7], 0.11, DARK_IRON);
  }
  // Ladder and pipe on the side of the yard.
  for (const side of [-0.28, 0.28]) {
    made.beam([side, 0.6, -radius - 0.3], [side, body + 0.6, -radius - 0.3], 0.085, DARK_IRON);
  }
  const rungs = 8 + level * 14;
  for (let rung = 0; rung < rungs; rung += 1) {
    const height = 0.9 + (rung / rungs) * (body - 0.6);
    made.beam([-0.28, height, -radius - 0.3], [0.28, height, -radius - 0.3], 0.082, DARK_IRON, 0.04);
  }
  made.beam([-radius - 0.22, 0, -0.9], [-radius - 0.22, body, -0.9], 0.26, IRON);
  // Something dark still hangs inside, so that the eye doesn't fall right through.
  for (let shred = 0; shred < 4 + level * 4; shred += 1) {
    const angle = random() * 6.283;
    const height = 2 + random() * (body - 5);
    made.beam([Math.sin(angle) * radius * 0.9, height, Math.cos(angle) * radius * 0.9], [Math.sin(angle + 2.2) * radius * 0.9, height + 1 + random() * 3, Math.cos(angle + 2.2) * radius * 0.9], 0.13, DARK_IRON);
  }
  // Ivy, thick at the foot and in two long tongues.
  const sides = 8;
  const reachUp = fineOr(level, 0.75, 0.62);
  for (let side = 0; side < sides; side += 1) {
    const from = (side / sides) * 6.283;
    const to = ((side + 1) / sides) * 6.283;
    const climb = body * reachUp * (0.5 + 0.5 * Math.sin(side * 2.3 + phase));
    cards.addIvy(random, {
      from: [x + Math.sin(from) * (radius + 0.14), z + Math.cos(from) * (radius + 0.14)],
      to: [x + Math.sin(to) * (radius + 0.14), z + Math.cos(to) * (radius + 0.14)],
      bottom: base + 0.6,
      top: base + 3 + climb,
      size: 2.1,
      tone: [0.9, 1.04, 0.82],
      isLeafy(along, height) {
        return random() > 0.12 + 0.6 * Math.max(0, (height - base - 3) / (climb + 1));
      },
    });
  }
}

// One of two numbers: the first on fine detail, the second on coarse.
function fineOr(level, fine, coarse) {
  if (level > 0) {
    return fine;
  }
  return coarse;
}

// Builds shack, wheel and silos.
export function addShackAndSilos(THREE, { farm, made, cards, random, quality, heightAt }) {
  const level = countFor(quality, 2, 1, 0);
  addShack(THREE, farm, made, cards, random, level);
  addWheel(THREE, farm, made, random, level);
  for (const [x, z, tall] of SILOS) {
    addSilo(THREE, made, cards, random, level, x, z, heightAt(x, z), tall);
  }
}

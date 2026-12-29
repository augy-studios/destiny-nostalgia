// Explore: the farmhouse at the Farm: two storeys of bricks and grey plaster, a
// mansard of red tiles with one bay torn open, two gables toward the barn, a
// terrace with crooked rails, the garage wing whose doorway looks at the yard under
// a half raised shutter, and on top of it all the white scaffold decks with their
// stairs, dishes and the huge patchwork ball of the radar. The porch and the annex
// at the lake's end are in the-farm-around-porch.js.
//
// In the house's own frame x runs along it (the lake is at the low end) and z
// points at the barn.

import { countFor } from "../../fishing/scene-parts.js";
import { openingCorners } from "./around-kit.js";
import { BRICK, CLOTH, HOUSE, PLANK, PLASTER, RUST, SHEET, SHINGLE, STEEL, STONE, lookOf } from "./the-farm-around-look.js";
import { addCrate, addTable, glowOf } from "./the-farm-around-parts.js";
import { addTileRoof, tileLook } from "./the-farm-around-porch.js";

const WALL = lookOf(PLASTER, 4.6, [0.96, 0.96, 0.9], 0.2);
const BRICK_WALL = lookOf(STONE, 3.4, [1.16, 1.02, 0.96], 0.2);
const DARK = lookOf(PLASTER, 3, [0.05, 0.048, 0.046]);
const GUTTER = lookOf(PLANK, 2, [0.5, 0.24, 0.17]);
const WOOD = lookOf(PLANK, 2.2, [0.82, 0.72, 0.6], 0.2);
const FRAME = lookOf(PLANK, 1.6, [1.08, 1.2, 0.98]);
const WHITE = lookOf(STEEL, 3.6, [1.3, 1.28, 1.22]);
const COBBLES = lookOf(BRICK, 3.2, [0.72, 0.92, 1.05], 0.3);
const GREY = lookOf(STEEL, 2.4, [0.62, 0.62, 0.62]);
const BRICKS = lookOf(BRICK, 2.2, [0.95, 0.78, 0.72], 0.3);
const DARK_FRAME = lookOf(RUST, 3, [0.3, 0.26, 0.25]);
const CABLE = lookOf(STEEL, 2, [0.05, 0.05, 0.055]);

// The turn that points the house's z at the barn.
export const HOUSE_TURN = -Math.PI / 2;

// One window in a wall that looks along z (or along x, when `isSide`): sill,
// cross bars, a dark room behind and a pair of old shutters.
function addWindow(farm, random, { along, bottom, face, wide, tall, isSide, out, hasShutters }) {
  // Puts a box whose width runs along the wall and whose depth stands out of it.
  function put(width, height, depth, side, low, away, look, tilt = 0) {
    if (isSide) {
      farm.box(depth, height, width, face + away * out, low, along + side, look, 0, 0);
    } else {
      farm.box(width, height, depth, along + side, low, face + away * out, look, 0, tilt);
    }
  }
  put(wide + 0.36, 0.13, 0.34, 0, bottom - 0.13, 0.05, WOOD);
  put(0.07, tall, 0.06, 0, bottom, -0.14, FRAME);
  put(wide, 0.07, 0.06, 0, bottom + tall * 0.58, -0.14, FRAME);
  put(0.09, tall, 0.1, -wide / 2 + 0.05, bottom, -0.12, FRAME);
  put(0.09, tall, 0.1, wide / 2 - 0.05, bottom, -0.12, FRAME);
  if (hasShutters) {
    for (const side of [-1, 1]) {
      if (random() < 0.82) {
        put(wide * 0.5, tall * 1.02, 0.07, side * wide * 0.77, bottom - 0.02, 0.08, lookOf(PLANK, 1.7, [0.92, 1.12, 0.84]), (random() - 0.5) * 0.09);
      }
    }
  }
}

// The house's four walls with their openings, and the dark rooms inside.
function addWalls(farm, random) {
  const front = [];
  const upper = [];
  for (const along of [-8, -2.6, 3.2]) {
    front.push(openingCorners(along + 9, 1.25, 1.15, 2, 6));
    upper.push([along, 4.1, 1.1, 1.6]);
  }
  front.push(openingCorners(0.1 + 9, 0.02, 1.3, 2.5, 6));
  for (const [along, bottom, wide, tall] of upper) {
    front.push(openingCorners(along + 9, bottom, wide, tall));
  }
  // Its lake half shows its bricks, the other half is plaster to the ground.
  const cut = 7.4;
  farm.wall([-9, 4.5], [5, 4.5], -0.36, [[0, -1.6], [cut, -1.6], [cut, 6.5], [0, 6.5]], front.filter(function isLeft(hole) {
    return hole[0][0] < cut;
  }), BRICK_WALL);
  farm.wall([-9, 4.5], [5, 4.5], -0.36, [[cut, -1.6], [14, -1.6], [14, 6.5], [cut, 6.5]], front.filter(function isRight(hole) {
    return hole[0][0] > cut;
  }), WALL);
  const back = [];
  for (const along of [1.6, 5, 8.4, 11.8]) {
    back.push(openingCorners(along, 1.25, 1.15, 1.9, 6), openingCorners(along, 4.1, 1.05, 1.5));
  }
  farm.wall([5, -5], [-9, -5], -0.36, [[0, -1.6], [14, -1.6], [14, 6.5], [0, 6.5]], back, WALL);
  // The porch's door, and its window under boards.
  const lakeSide = [openingCorners(4.6, 1.12, 1.35, 2.4), openingCorners(7.8, 1.95, 1.2, 1.6)];
  farm.wall([-9, -5], [-9, 4.5], -0.36, [[0, -1.6], [9.5, -1.6], [9.5, 6.5], [0, 6.5]], lakeSide, WALL);
  farm.wall([5, 4.5], [5, -5], -0.36, [[0, -1.6], [9.5, -1.6], [9.5, 6.5], [0, 6.5]], [], WALL);
  // The dark inside.
  farm.box(12.7, 6.3, 8.2, -2, 0.02, -0.25, DARK);
  for (const [along, bottom, wide, tall] of [[-8, 1.25, 1.15, 2], [-2.6, 1.25, 1.15, 2], [3.2, 1.25, 1.15, 2]].concat(upper)) {
    addWindow(farm, random, { along, bottom, face: 4.5, wide, tall, isSide: false, out: 1, hasShutters: true });
  }
  for (const along of [3.4, 0, -3.4, -6.8]) {
    addWindow(farm, random, { along, bottom: 1.25, face: -5, wide: 1.15, tall: 1.9, isSide: false, out: -1, hasShutters: false });
    addWindow(farm, random, { along, bottom: 4.1, face: -5, wide: 1.05, tall: 1.5, isSide: false, out: -1, hasShutters: true });
  }
  // A door that hangs open a little.
  farm.box(1.2, 2.4, 0.08, 0.36, 0.02, 4.72, lookOf(PLANK, 2, [0.6, 0.72, 0.6]), 0.5);
}

// The mansard: four steep sides of red tiles round a flat top, with the two gables
// that look at the barn. The bay between them is torn open to its rafters.
function addMansard(farm, random, level) {
  const low = 6.3;
  const high = 9.5;
  const outside = [[-9.6, 5.1], [5.6, 5.1], [5.6, -5.6], [-9.6, -5.6]];
  const inside = [[-7.5, 3], [3.5, 3], [3.5, -3.5], [-7.5, -3.5]];
  for (let side = 0; side < 4; side += 1) {
    const next = (side + 1) % 4;
    const pieces = 5 + level * 3;
    const rows = 2 + level;
    // A corner of the slope: how far along the side, and how far up.
    function placeOn(along, climb, lift) {
      const footX = outside[side][0] + (outside[next][0] - outside[side][0]) * along;
      const footZ = outside[side][1] + (outside[next][1] - outside[side][1]) * along;
      const topX = inside[side][0] + (inside[next][0] - inside[side][0]) * along;
      const topZ = inside[side][1] + (inside[next][1] - inside[side][1]) * along;
      return [footX + (topX - footX) * climb, low + (high - low) * climb + lift, footZ + (topZ - footZ) * climb];
    }
    for (let piece = 0; piece < pieces; piece += 1) {
      for (let row = 0; row < rows; row += 1) {
        const middle = (piece + 0.5) / pieces;
        const isTorn = side === 0 && middle > 0.42 && middle < 0.6 && row > 0;
        if (!isTorn && random() > 0.02) {
          const lift = random() * 0.05;
          farm.slab([placeOn(piece / pieces, row / rows - 0.02, lift), placeOn((piece + 1.01) / pieces, row / rows - 0.02, lift), placeOn((piece + 1.01) / pieces, (row + 1.02) / rows, lift), placeOn(piece / pieces, (row + 1.02) / rows, lift)], 0.12, tileLook(random, 0.3));
        }
      }
    }
    if (side === 0) {
      // Bare rafters and laths in the hole, over the dark of the loft.
      for (let rafter = 0; rafter < 4 + level * 2; rafter += 1) {
        const along = 0.42 + (rafter / (3 + level * 2)) * 0.18;
        farm.beam(placeOn(along, 0.05, -0.14), placeOn(along, 1, -0.14), 0.1, WOOD);
      }
      for (const climb of [0.45, 0.62, 0.8]) {
        farm.beam(placeOn(0.41, climb, -0.06), placeOn(0.61, climb, -0.06), 0.082, WOOD);
      }
      farm.slab([placeOn(0.4, 0, -0.5), placeOn(0.62, 0, -0.5), placeOn(0.62, 0.98, -0.5), placeOn(0.4, 0.98, -0.5)], 0.1, DARK);
    }
    // The eaves and their copper brown gutter.
    farm.beam([outside[side][0], low - 0.06, outside[side][1]], [outside[next][0], low - 0.06, outside[next][1]], 0.24, WOOD);
    farm.beam([outside[side][0] * 1.012, low + 0.02, outside[side][1] * 1.03], [outside[next][0] * 1.012, low + 0.02, outside[next][1] * 1.03], 0.17, GUTTER);
  }
  farm.slab([[-7.5, high, 3], [3.5, high, 3], [3.5, high, -3.5], [-7.5, high, -3.5]], 0.3, lookOf(SHEET, 3, [0.62, 0.6, 0.56], 0.5));
  for (const [middle, half, peak] of [[-6, 2.5, 9.7], [1, 2.3, 9.2]]) {
    // The gable's own wall, standing out a little.
    farm.wall([middle - half, 5.5], [middle + half, 5.5], -0.3, [[0, 3.4], [half * 2, 3.4], [half * 2, 6.7], [half, peak - 0.3], [0, 6.7]], [openingCorners(half, 4.2, 1.05, 1.5), openingCorners(half, 6.6, 0.95, 1.2)], BRICK_WALL);
    farm.box(half * 1.7, 3.5, 0.8, middle, 4, 4.7, DARK);
    // A finger in front of the wall, so the two never share one face.
    farm.box(half * 2 - 0.1, 0.3, 1.04, middle, 3.3, 5, WOOD);
    addWindow(farm, random, { along: middle, bottom: 4.2, face: 5.5, wide: 1.05, tall: 1.5, isSide: false, out: 1, hasShutters: true });
    addWindow(farm, random, { along: middle, bottom: 6.6, face: 5.5, wide: 0.95, tall: 1.2, isSide: false, out: 1, hasShutters: true });
    for (const side of [-1, 1]) {
      farm.wall([middle + side * (half - 0.03), 4.4], [middle + side * (half - 0.03), 5.45], 0.14, [[0, 3.42], [1.05, 3.42], [1.05, 6.68], [0, 6.68]], [], WALL);
      const eaveX = middle + side * (half + 0.45);
      // The slope in strips from the front back into the mansard.
      const strips = 3 + level * 2;
      for (let strip = 0; strip < strips; strip += 1) {
        const lift = random() * 0.05;
        const corners = [[strip / strips, 0], [(strip + 1.02) / strips, 0], [(strip + 1.02) / strips, 1], [strip / strips, 1]].map(function place([back, climb]) {
          const deep = 5.95 - (3.75 + 1.6 * climb) * back;
          return [eaveX + (middle - eaveX) * climb, 6.25 + (peak - 6.25) * climb + lift, deep];
        });
        if (side < 0) {
          corners.reverse();
        }
        farm.slab(corners, 0.14, tileLook(random, 0.3));
      }
      farm.beam([eaveX, 6.16, 5.98], [middle, peak - 0.1, 5.98], 0.17, GUTTER);
    }
  }
  // Dormers toward the lake side and the cliff, one with its roof half gone.
  for (const [middle, isTorn] of [[-4.6, false], [1.4, true]]) {
    farm.box(1.9, 1.9, 1.7, middle, 6.9, -4.1, WALL);
    farm.box(1, 1.15, 0.1, middle, 7.35, -4.98, DARK);
    farm.slab([[middle + 1.2, 8.7, -5.2], [middle - 1.2, 8.7, -5.2], [middle - 1.2, 9.4, -3], [middle + 1.2, 9.4, -3]], 0.14, tileLook(random, 0.4));
    if (isTorn && level > 0) {
      for (let rafter = 0; rafter < 4; rafter += 1) {
        farm.beam([middle - 1 + rafter * 0.6, 8.9, -5.7 - random() * 0.4], [middle - 1 + rafter * 0.6, 9.6, -2.9], 0.09, WOOD);
      }
    }
  }
}

// The garage wing: its wide doorway under the eave toward the yard with a half
// raised shutter and a strip of small panes over it, the ivied gable toward the
// garden with one shuttered window, and the room inside.
function addWing(farm, made, random, level) {
  const face = 3.6;
  farm.wall([5, face], [11.4, face], -0.3, [[0, -2.3], [6.4, -2.3], [6.4, 3.5], [0, 3.5]], [openingCorners(3.2, 0.02, 4.4, 3.2)], WALL);
  farm.wall([11.4, -face], [5, -face], -0.3, [[0, -2.3], [6.4, -2.3], [6.4, 3.5], [0, 3.5]], [openingCorners(1.7, 2.2, 1.3, 0.8), openingCorners(4.2, 2.2, 1.3, 0.8)], BRICK_WALL);
  farm.wall([11.4, face], [11.4, -face], -0.3, [[0, -2.3], [7.2, -2.3], [7.2, 3.5], [3.6, 6.5], [0, 3.5]], [openingCorners(3.6, 3.5, 0.95, 1.25)], BRICK_WALL);
  // The window high in the gable, between its two shutters.
  farm.box(0.05, 1.3, 1, 11.12, 3.48, 0, DARK);
  farm.box(0.09, 1.25, 0.09, 11.3, 3.5, 0, FRAME);
  farm.box(0.09, 0.09, 0.95, 11.3, 4.2, 0, FRAME);
  farm.box(0.3, 0.12, 1.3, 11.42, 3.38, 0, WOOD);
  for (const side of [-0.78, 0.78]) {
    farm.box(0.08, 1.3, 0.5, 11.5, 3.46, side, lookOf(PLANK, 1.7, [0.92, 1.04, 0.84]));
  }
  // The shutter: slats of rusty iron, bent at its lower edge, and its rolls.
  for (let slat = 0; slat < 4; slat += 1) {
    made.box(4.3, 0.16, 0.07, 8.2, 2.28 + slat * 0.15, face - 0.2 - slat * 0.012, lookOf(RUST, 2, [0.62 + 0.08 * slat, 0.5, 0.44]), 0, (slat - 2) * 0.004);
  }
  farm.beam([5.95, 2.9, face - 0.16], [10.45, 2.9, face - 0.16], 0.13, WOOD);
  for (let pane = 0; pane <= 6; pane += 1) {
    farm.box(0.09, 0.36, 0.1, 6.02 + pane * 0.727, 2.88, face - 0.14, WOOD);
  }
  farm.box(4.4, 0.4, 0.04, 8.2, 2.86, face - 0.26, lookOf(PLASTER, 2, [0.1, 0.12, 0.14]));
  farm.beam([5.8, 3.3, face + 0.06], [10.6, 3.3, face + 0.06], 0.24, WOOD);
  for (const along of [5.86, 10.54]) {
    farm.box(0.16, 3.2, 0.16, along, 0, face + 0.02, WOOD);
  }
  // The roof on both sides.
  addTileRoof(farm, random, { from: [4.7, 2.95, 4.35], along: [7.2, 0, 0], up: [0, 3.77, -4.35], columns: 6 + level * 2, rows: 3 + level, moss: 0.35, isGone() {
    return random() < 0.02;
  } });
  addTileRoof(farm, random, { from: [11.9, 2.95, -4.35], along: [-7.2, 0, 0], up: [0, 3.77, 4.35], columns: 6 + level * 2, rows: 3 + level, moss: 0.6, isGone() {
    return random() < 0.02;
  } });
  farm.beam([4.8, 6.82, 0], [12, 6.78, 0], 0.22, lookOf(SHINGLE, 2, [0.9, 0.62, 0.52], 0.6));
  for (const side of [-1, 1]) {
    farm.beam([11.86, 2.84, side * 4.3], [11.86, 6.62, 0], 0.17, GUTTER);
    farm.beam([4.8, 2.86, side * 4.42], [12, 2.86, side * 4.42], 0.16, GUTTER);
  }
  addGarage(farm, made, random, level);
}

// What is in the garage: a blue sheet on the floor, the workbench with its lamp, a
// wagon wheel, a rack of white hulls, the red shelf at the back, crates and beams.
function addGarage(farm, made, random, level) {
  let light = 0.62;
  if (level === 0) {
    light = 0.42;
  }
  const wood = lookOf(PLANK, 2, [0.6 * light, 0.46 * light, 0.34 * light]);
  made.box(6, 0.4, 6.6, 8.2, -0.37, 0, lookOf(STEEL, 2.4, [0.3 * light, 0.32 * light, 0.33 * light]));
  made.box(4.2, 0.02, 4.4, 8.4, 0.045, 0.4, lookOf(CLOTH, 2.2, [0.12 * light, 0.2 * light, 0.74 * light]));
  for (const z of [-2.6, 0, 2.6]) {
    farm.beam([5.2, 3.3, z], [11.2, 3.3, z], 0.2, wood);
  }
  // Workbench on the wall toward the house, lamp and paper on it.
  farm.box(0.9, 0.09, 2.8, 5.6, 0.94, -0.2, wood);
  for (const z of [-1.5, 1.1]) {
    farm.box(0.8, 0.94, 0.12, 5.6, 0, z, wood);
  }
  farm.box(0.8, 0.5, 1.2, 5.58, 0.44, -0.8, wood);
  made.box(0.16, 0.34, 0.16, 5.6, 1.03, 0.6, glowOf([1.7, 1.6, 1.3]));
  made.box(0.42, 0.012, 0.3, 5.7, 1.032, -0.4, lookOf(STEEL, 1, [1.2 * light, 1.2 * light, 1.14 * light]));
  made.box(0.3, 0.24, 0.24, 5.5, 1.03, 1, lookOf(STEEL, 1, [0.36, 0.52, 0.2]));
  // The wagon wheel that leans in the corner.
  farm.moveTo(farm.house.x + 2.6, farm.house.y + 0.72, farm.house.z + 6, HOUSE_TURN, 0, 0);
  for (let piece = 0; piece < 12; piece += 1) {
    const from = (piece / 12) * 6.283;
    const to = ((piece + 1) / 12) * 6.283;
    farm.beam([Math.cos(from) * 0.68, Math.sin(from) * 0.68, 0], [Math.cos(to) * 0.68, Math.sin(to) * 0.68, 0], 0.09, wood);
    if (piece % 2 === 0) {
      farm.beam([0, 0, 0], [Math.cos(from) * 0.68, Math.sin(from) * 0.68, 0], 0.082, wood, 0.05);
    }
  }
  farm.moveTo(farm.house.x, farm.house.y, farm.house.z, HOUSE_TURN);
  // The red shelf at the back with boards, and the rack with two white hulls.
  for (const along of [6.4, 8.4]) {
    made.box(0.1, 2, 0.5, along, 0.03, -2.9, lookOf(STEEL, 1.6, [0.6 * light, 0.12 * light, 0.1 * light]));
  }
  for (const height of [0.5, 1.2, 1.9]) {
    farm.box(2.2, 0.06, 0.5, 7.4, height, -2.9, wood);
  }
  for (const height of [0.7, 1.5]) {
    made.slab([[8.9, height, -0.4], [8.9, height, -2.8], [10.2, height + 0.1, -2.6], [10.6, height + 0.1, -0.8]], 0.3, lookOf(STEEL, 2, [1.1 * light, 1.1 * light, 1.06 * light]));
  }
  made.box(0.12, 2, 0.12, 9.6, 0.03, -3, DARK_FRAME);
  made.box(0.12, 2, 0.12, 9.6, 0.03, -0.3, DARK_FRAME);
  for (const [along, z, height] of [[10.6, 1.2, 0.03], [10.7, 2.2, 0.03], [10.6, 1.6, 0.68]]) {
    made.box(0.9, 0.64, 0.8, along, height, z, lookOf(STEEL, 1.5, [0.2 * light, 0.34 * light, 0.36 * light]), 0.06);
  }
}

// The terrace before the front with its crooked rail, crates, the table on a blue
// sheet, shelves, and three plain steps at the garage's end.
function addTerrace(farm, made, random, level) {
  const from = -6;
  const to = 2.6;
  const middle = (from + to) / 2;
  made.box(to - from, 2.4, 4.24, middle, -1.62, 6.62, BRICKS);
  made.box(to - from + 0.24, 0.16, 4.46, middle, 0.86, 6.66, COBBLES);
  // Its broken edge: stones gone here and there along the front.
  for (let stone = 0; stone < 6 + level * 8; stone += 1) {
    made.box(0.4 + random() * 0.4, 0.2, 0.26, from + random() * (to - from), 0.72 + random() * 0.06, 8.88, lookOf(BRICK, 1.8, [1.1, 0.96, 0.86], 0.6), (random() - 0.5) * 0.2);
  }
  const posts = 8;
  for (let post = 0; post <= posts; post += 1) {
    const along = from + 0.1 + (post / posts) * (to - from - 0.2);
    farm.box(0.13, 1.05 + random() * 0.12, 0.13, along, 0.98, 8.6, WOOD, 0, (random() - 0.5) * 0.12);
    if (post < posts && post !== 3) {
      const next = along + (to - from - 0.2) / posts;
      farm.beam([along, 1.98, 8.6], [next, 1.98 + (random() - 0.5) * 0.12, 8.6], 0.12, WOOD);
      farm.beam([along, 1.46 + (random() - 0.5) * 0.12, 8.6], [next, 1.42, 8.6], 0.09, WOOD);
    }
  }
  for (let step = 0; step < 3; step += 1) {
    made.box(0.42, 0.9, 2.2, to + 0.3 + step * 0.4, 0.74 - step * 0.26 - 0.9, 6.2, lookOf(BRICK, 2.6, [1, 1.02, 0.98], 0.3));
  }
  // Crates along its foot, planks and a red chair on it, a table on a blue sheet.
  for (let crate = 0; crate < 3 + level * 2; crate += 1) {
    made.box(1 + random() * 0.3, 0.6, 0.7, from + 1 + crate * 1.12, 0, 9.5 + random() * 0.2, lookOf(STEEL, 1.4, [[0.13, 0.2, 0.42], [0.62, 0.64, 0.62], [0.18, 0.24, 0.26]][crate % 3]), (random() - 0.5) * 0.3);
  }
  for (let plank = 0; plank < 4; plank += 1) {
    farm.beam([from - 0.3 + plank * 0.24, 0, 9.6 - plank * 0.1], [from + 0.05 + plank * 0.2, 1.1, 8.92], 0.2, WOOD, 0.04);
  }
  made.box(2.6, 0.02, 2, 0.6, 1.035, 6.9, lookOf(CLOTH, 2.2, [0.12, 0.2, 0.66]));
  farm.box(1.7, 0.07, 0.9, 0.6, 1.74, 6.9, WOOD);
  for (const along of [-0.1, 1.3]) {
    farm.box(0.1, 0.7, 0.8, along, 1.04, 6.9, WOOD);
  }
  for (let thing = 0; thing < 3 + level * 2; thing += 1) {
    made.box(0.24 + random() * 0.2, 0.14 + random() * 0.2, 0.24, -0.1 + thing * 0.3, 1.815, 6.8 + random() * 0.24, lookOf(STEEL, 1, [0.5, 0.56, 0.58]), random());
  }
  // Shelves of boxes by the garage, and a second, lower one.
  for (const [along, look] of [[1.7, GREY], [-3.8, WOOD]]) {
    for (const height of [1.1, 1.7, 2.3, 2.86]) {
      made.box(1.5, 0.06, 0.5, along, height, 5, look);
      for (let box = 0; box < 1 + level; box += 1) {
        made.box(0.4, 0.4, 0.38, along - 0.5 + box * 0.48, height + 0.065, 5, lookOf(STEEL, 1.2, [0.5 + 0.2 * (box % 2), 0.56, 0.58]));
      }
    }
    for (const side of [-0.74, 0.74]) {
      made.box(0.09, 2.1, 0.5, along + side, 1.03, 5.01, look);
    }
  }
}

// White rails between places on a deck.
function addRail(made, places, height) {
  for (let index = 0; index < places.length; index += 1) {
    const [x, y, z] = places[index];
    made.beam([x, y, z], [x, y + height, z], 0.06, WHITE);
    if (index > 0) {
      const before = places[index - 1];
      made.beam([before[0], before[1] + height, before[2]], [x, y + height, z], 0.055, WHITE);
      made.beam([before[0], before[1] + height * 0.52, before[2]], [x, y + height * 0.52, z], 0.04, WHITE);
    }
  }
}

// A dish on a stand: a shallow bent plate with ribs behind it.
export function addDish(made, x, y, z, size, turn) {
  const reach = size * 0.5;
  for (let piece = -1; piece <= 1; piece += 1) {
    const angle = turn + piece * 0.42;
    made.box(size * 0.44, size, 0.07, x + Math.sin(angle) * reach, y, z + Math.cos(angle) * reach, WHITE, angle);
  }
  made.beam([x, y - size * 0.8, z], [x, y + size * 0.5, z], 0.14, GREY);
  made.beam([x, y + size * 0.45, z], [x + Math.sin(turn) * reach * 1.9, y + size * 0.5, z + Math.cos(turn) * reach * 1.9], 0.07, WHITE);
  made.box(0.24, 0.24, 0.24, x + Math.sin(turn) * reach * 1.9, y + size * 0.4, z + Math.cos(turn) * reach * 1.9, GREY);
}

// The white scaffold on the roof: two decks, posts down the corners of the
// house, stairs, tanks, dishes and the radar's ball.
function addScaffold(THREE, made, random, quality) {
  const level = countFor(quality, 2, 1, 0);
  made.box(12.6, 0.18, 8, -1.6, 10.2, 0.6, lookOf(STEEL, 4, [0.98, 0.98, 0.96]));
  made.box(6.4, 0.18, 5, 0.6, 12.1, -0.4, lookOf(STEEL, 4, [1.02, 1.02, 1]));
  for (const x of [-7.6, -1.6, 4.5]) {
    for (const z of [-3.2, 4.4]) {
      made.beam([x, 9.4, z], [x, 10.3, z], 0.26, WHITE);
    }
  }
  // The two tall frames that stand on the ground before the front.
  // The lake's one stands closer in, between the annex and the terrace.
  const frames = [[-6.8, 6.2], [5.4, 7.3]];
  for (const [x, z] of frames) {
    made.box(0.42, 13.6, 0.42, x, -0.9, z, WHITE);
    made.box(0.8, 0.3, 0.8, x, -0.2, z, GREY);
    made.beam([x, 10.3, z], [x, 10.3, -3], 0.3, WHITE);
    made.beam([x, 7.4, z - 0.1], [x, 10.2, 3.6], 0.17, WHITE);
    made.box(0.6, 0.5, 0.6, x, 12.4, z, GREY);
    if (level > 0) {
      for (let bolt = 0; bolt < 7; bolt += 1) {
        made.box(0.5, 0.09, 0.09, x, 0.6 + bolt * 1.3, z + 0.1, GREY);
      }
    }
  }
  const [near, far] = frames;
  // A place on the girder between them, `share` of the way along.
  function onGirder(share, height) {
    return [near[0] + (far[0] - near[0]) * share, height, near[1] + (far[1] - near[1]) * share];
  }
  made.beam(onGirder(0, 10.45), onGirder(1, 10.45), 0.3, WHITE);
  const braces = 6 + level * 2;
  for (let brace = 0; brace < braces; brace += 1) {
    let low = 9.5;
    let high = 10.4;
    if (brace % 2 === 1) {
      low = 10.4;
      high = 9.5;
    }
    made.beam(onGirder(brace / braces, low), onGirder((brace + 1) / braces, high), 0.1, WHITE);
  }
  made.beam(onGirder(0, 9.45), onGirder(1, 9.45), 0.18, WHITE);
  addRail(made, [[-7.8, 10.38, 4.5], [-5, 10.38, 4.5], [-2, 10.38, 4.5], [1.4, 10.38, 4.5], [4.6, 10.38, 4.5], [4.6, 10.38, 1.2], [4.6, 10.38, -3.3], [1, 10.38, -3.3]], 1.05);
  addRail(made, [[-2.5, 12.28, 2], [0.6, 12.28, 2], [3.7, 12.28, 2], [3.7, 12.28, -2.8], [0.6, 12.28, -2.8]], 1);
  // Stairs between the decks.
  const treads = 6 + level * 2;
  for (let tread = 0; tread < treads; tread += 1) {
    const share = tread / treads;
    made.box(1.3, 0.07, 0.34, -3.2, 10.4 + share * 1.8, 3.8 - share * 2.5, WHITE);
  }
  for (const side of [-0.7, 0.7]) {
    made.beam([-3.2 + side, 10.35, 4], [-3.2 + side, 12.2, 1.3], 0.13, WHITE);
    made.beam([-3.2 + side, 11.35, 4], [-3.2 + side, 13.2, 1.3], 0.05, WHITE);
  }
  // Barrels and boxes on the decks.
  for (let thing = 0; thing < 5 + level * 5; thing += 1) {
    const x = -6 + random() * 9.4;
    if (thing % 2 === 0) {
      made.round(0.34, 0.34, 0.95, 6 + level * 3, x, 10.38, 2.6 + random() * 1.4, lookOf(STEEL, 1.6, [0.9, 0.9, 0.88]));
    } else {
      made.box(0.6 + random() * 0.7, 0.5 + random() * 0.6, 0.6, x, 10.38, -2.8 + random() * 1.2, lookOf(STEEL, 1.6, [0.34, 0.38, 0.44]), random());
    }
  }
  addDish(made, 3, 13.6, 0.6, 1.9, 0.5);
  addDish(made, 0.4, 13.2, -2, 1.3, -0.9);
  addDish(made, 5.2, 13.3, 6.9, 1, 0.2);
  // The radar: a ball of patched triangles on a drum with pipes round it.
  const ball = [-6.1, 14.6, -0.7];
  made.round(2.1, 2.4, 1.1, 10 + level * 3, ball[0], 10.4, ball[2], WHITE);
  made.round(1.5, 1.9, 0.9, 10 + level * 3, ball[0], 11.4, ball[2], GREY);
  for (let pipe = 0; pipe < 5 + level * 2; pipe += 1) {
    const angle = (pipe / (5 + level * 2)) * 6.283;
    made.beam([ball[0] + Math.cos(angle) * 2.5, 10.4, ball[2] + Math.sin(angle) * 2.5], [ball[0] + Math.cos(angle) * 1.9, 12.7, ball[2] + Math.sin(angle) * 1.9], 0.24, WHITE);
  }
  const shell = new THREE.IcosahedronGeometry(3.05, countFor(quality, 3, 2, 1));
  const position = shell.getAttribute("position");
  for (let first = 0; first < position.count; first += 9) {
    const piece = new THREE.BufferGeometry();
    piece.setAttribute("position", new THREE.BufferAttribute(position.array.slice(first * 3, Math.min(position.count, first + 9) * 3), 3));
    piece.computeVertexNormals();
    piece.translate(ball[0], ball[1], ball[2]);
    const tone = 0.86 + random() * 0.42;
    made.add(piece, lookOf(STEEL, 3.4, [1.16 * tone, 1.06 * tone, 0.86 * tone]));
  }
  shell.dispose();
  for (const [x, z, tall] of [[-8.3, -4.2, 13.4], [4.3, -4.1, 12.9], [-2.2, -4.3, 12]]) {
    made.box(1.25, tall - 6.6, 1.05, x, 6.6, z, BRICKS);
    made.box(1.5, 0.24, 1.3, x, tall - 0.35, z, BRICKS);
    for (const side of [-0.32, 0.32]) {
      made.round(0.17, 0.2, 0.62, 6 + level * 2, x + side, tall - 0.12, z, lookOf(RUST, 1.4, [0.95, 0.72, 0.6]));
    }
  }
}

// Ivy on the front, round the corner by the annex, and all over the garage's gable.
function addHouseIvy(cards, random, level, ground) {
  let size = 1.15;
  if (level === 0) {
    size = 1.9;
  }
  const shade = [0.72, 0.84, 0.66];
  const frontX = HOUSE.x - 4.56;
  const base = ground;
  // From the lake's end inland, with the windows left free.
  cards.addIvy(random, { from: [frontX, HOUSE.z - 7.9], to: [frontX, HOUSE.z + 4.8], bottom: base + 0.2, top: base + 6.3, size, tone: shade, isLeafy(along, height) {
    const up = height - base;
    const onEnd = along < 1.6 && random() < 0.85;
    const overTop = up > 5.2 && random() < 0.6;
    const onRecess = along > 6 && along < 7.3 && random() < 0.7;
    return onEnd || overTop || onRecess;
  } });
  // The gable toward the garden: from the house's back corner to its front one the
  // wall looks inland.
  const gableZ = HOUSE.z + 11.48;
  cards.addIvy(random, { from: [HOUSE.x - 3.6, gableZ], to: [HOUSE.x + 3.6, gableZ], bottom: base - 1.7, top: base + 6.3, size, tone: [1.12, 1.16, 0.9], isLeafy(along, height) {
    const up = height - base;
    const isInWindow = Math.abs(along - 3.6) < 1.35 && up > 3.1 && up < 5.1;
    const roof = 3.2 + (1 - Math.abs(along / 3.6 - 1)) * 3;
    return !isInWindow && up < roof && random() < 0.93;
  } });
  cards.addIvy(random, { from: [HOUSE.x - 3.68, HOUSE.z + 10.2], to: [HOUSE.x - 3.68, HOUSE.z + 11.5], bottom: base, top: base + 3, size: size * 0.8, tone: shade, isLeafy() {
    return random() < 0.7;
  } });
}

// Builds the farmhouse. `farm` and `made` are the two piles, `cards` takes the ivy,
// `ground` is how high the yard is there.
export function addHouse(THREE, { farm, made, cards, random, quality, ground }) {
  const level = countFor(quality, 2, 1, 0);
  farm.house = { x: HOUSE.x, y: ground, z: HOUSE.z };
  for (const pile of [farm, made]) {
    pile.moveTo(HOUSE.x, ground, HOUSE.z, HOUSE_TURN);
    pile.setFootShade(0.4);
  }
  addWalls(farm, random);
  addMansard(farm, random, level);
  addWing(farm, made, random, level);
  addTerrace(farm, made, random, level);
  addScaffold(THREE, made, random, quality);
  addHouseIvy(cards, random, level, ground);
  // Outside the garage: a table with a white hull on it, and crates.
  addTable(made, level, -35.6, ground, 36.6, 0.2, 2, 0.9, 0.8);
  addCrate(made, level, -35.4, ground, 28.6, 1.6, 1.4, 0.66, 0.8, 1);
}

// Fat black cables that sag from one place to the next.
export function addCables(made, from, to, { count, sag, pieces, thickness, spread }) {
  made.moveTo(0, 0, 0);
  made.setFootShade(0);
  for (let cable = 0; cable < count; cable += 1) {
    const aside = (cable - (count - 1) / 2) * spread;
    let before = null;
    for (let piece = 0; piece <= pieces; piece += 1) {
      const share = piece / pieces;
      const drop = sag * (1 + cable * 0.13) * 4 * share * (1 - share);
      const place = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - drop + aside * 0.4, from[2] + (to[2] - from[2]) * share + aside];
      if (before !== null) {
        made.beam(before, place, thickness, CABLE);
      }
      before = place;
    }
  }
}

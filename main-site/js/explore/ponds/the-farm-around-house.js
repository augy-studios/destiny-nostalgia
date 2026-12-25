// Explore: the farmhouse at the Farm: two storeys of rough stone and plaster, a
// shingled mansard, two gables toward the barn, a terrace with rails, a lower
// wing with a rusty roof, and on top of it all the white scaffold decks with
// their stairs, dishes and the huge patchwork ball of the radar.
//
// In the house's own frame x runs along it (the lake is at the low end) and z
// points at the barn.

import { countFor } from "../../fishing/scene-parts.js";
import { openingCorners } from "./around-kit.js";
import { BRICK, HOUSE, PLANK, RUST, SHEET, SHINGLE, STEEL, STONE, lookOf } from "./the-farm-around-look.js";

const WALL = lookOf(STONE, 4.2, [1.06, 1.08, 1], 0.5);
const DARK = lookOf(STONE, 3, [0.055, 0.05, 0.045]);
const ROOF = lookOf(SHINGLE, 3, [0.84, 0.88, 0.66], 0.75);
const WOOD = lookOf(PLANK, 2.2, [0.82, 0.72, 0.6], 0.2);
const FRAME = lookOf(PLANK, 1.6, [1.08, 1.2, 0.98]);
const WHITE = lookOf(STEEL, 3.6, [1.3, 1.28, 1.22]);
const COBBLES = lookOf(BRICK, 3.2, [0.72, 0.92, 1.05], 0.3);
const GREY = lookOf(STEEL, 2.4, [0.62, 0.62, 0.62]);
const BRICKS = lookOf(BRICK, 2.2, [0.95, 0.88, 0.84], 0.3);
const TILES = lookOf(SHINGLE, 2.4, [1.35, 0.76, 0.52], 0.45);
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
  farm.wall([-9, 4.5], [5, 4.5], -0.36, [[0, -1.6], [14, -1.6], [14, 6.5], [0, 6.5]], front, WALL);
  const back = [];
  for (const along of [1.6, 5, 8.4, 11.8]) {
    back.push(openingCorners(along, 1.25, 1.15, 1.9, 6), openingCorners(along, 4.1, 1.05, 1.5));
  }
  farm.wall([5, -5], [-9, -5], -0.36, [[0, -1.6], [14, -1.6], [14, 6.5], [0, 6.5]], back, WALL);
  const lakeSide = [openingCorners(2.6, 1.25, 1.2, 1.9, 6), openingCorners(6.8, 1.25, 1.2, 1.9, 6), openingCorners(4.7, 4, 1.3, 1.7)];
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
  addWindow(farm, random, { along: -2.4, bottom: 1.25, face: -9, wide: 1.2, tall: 1.9, isSide: true, out: -1, hasShutters: true });
  addWindow(farm, random, { along: 1.8, bottom: 1.25, face: -9, wide: 1.2, tall: 1.9, isSide: true, out: -1, hasShutters: true });
  addWindow(farm, random, { along: -0.3, bottom: 4, face: -9, wide: 1.3, tall: 1.7, isSide: true, out: -1, hasShutters: true });
  // A door that hangs open a little.
  farm.box(1.2, 2.4, 0.08, 0.36, 0.02, 4.72, lookOf(PLANK, 2, [0.6, 0.72, 0.6]), 0.5);
}

// The mansard: four steep shingled sides round a flat top, with the two gables
// that look at the barn.
function addMansard(farm, random, level) {
  const low = 6.3;
  const high = 9.5;
  const outside = [[-9.6, 5.1], [5.6, 5.1], [5.6, -5.6], [-9.6, -5.6]];
  const inside = [[-7.5, 3], [3.5, 3], [3.5, -3.5], [-7.5, -3.5]];
  for (let side = 0; side < 4; side += 1) {
    const next = (side + 1) % 4;
    farm.slab([[outside[side][0], low, outside[side][1]], [outside[next][0], low, outside[next][1]], [inside[next][0], high, inside[next][1]], [inside[side][0], high, inside[side][1]]], 0.2, ROOF);
    // The eaves and their gutter.
    farm.beam([outside[side][0], low - 0.06, outside[side][1]], [outside[next][0], low - 0.06, outside[next][1]], 0.24, WOOD);
    farm.beam([outside[side][0] * 1.012, low + 0.02, outside[side][1] * 1.03], [outside[next][0] * 1.012, low + 0.02, outside[next][1] * 1.03], 0.13, lookOf(PLANK, 2, [0.36, 0.3, 0.26]));
  }
  farm.slab([[-7.5, high, 3], [3.5, high, 3], [3.5, high, -3.5], [-7.5, high, -3.5]], 0.3, lookOf(SHEET, 3, [0.62, 0.6, 0.56], 0.5));
  for (const [middle, half, peak] of [[-6, 2.5, 9.7], [1, 2.3, 9.2]]) {
    // The gable's own wall, standing out a little.
    farm.wall([middle - half, 5.5], [middle + half, 5.5], -0.3, [[0, 3.4], [half * 2, 3.4], [half * 2, 6.7], [half, peak - 0.3], [0, 6.7]], [openingCorners(half, 4.2, 1.05, 1.5), openingCorners(half, 6.6, 0.95, 1.2)], WALL);
    farm.box(half * 1.7, 3.5, 0.8, middle, 4, 4.7, DARK);
    // A finger in front of the wall, so the two never share one face.
    farm.box(half * 2 - 0.1, 0.3, 1.04, middle, 3.3, 5, WOOD);
    addWindow(farm, random, { along: middle, bottom: 4.2, face: 5.5, wide: 1.05, tall: 1.5, isSide: false, out: 1, hasShutters: true });
    addWindow(farm, random, { along: middle, bottom: 6.6, face: 5.5, wide: 0.95, tall: 1.2, isSide: false, out: 1, hasShutters: true });
    for (const side of [-1, 1]) {
      farm.wall([middle + side * half, 4.4], [middle + side * half, 5.5], 0.14, [[0, 3.4], [1.1, 3.4], [1.1, 6.7], [0, 6.7]], [], WALL);
      const eaveX = middle + side * (half + 0.45);
      const corners = [[eaveX, 6.25, 5.95], [eaveX, 6.25, 2.2], [middle, peak, 0.6], [middle, peak, 5.95]];
      if (side < 0) {
        corners.reverse();
      }
      farm.slab(corners, 0.18, ROOF);
      farm.beam([eaveX, 6.16, 5.98], [middle, peak - 0.1, 5.98], 0.17, FRAME);
    }
  }
  // Dormers toward the lake side and the cliff, one with its roof half gone.
  for (const [middle, isTorn] of [[-4.6, false], [1.4, true]]) {
    farm.box(1.9, 1.9, 1.7, middle, 6.9, -4.1, WALL);
    farm.box(1, 1.15, 0.1, middle, 7.35, -4.98, DARK);
    farm.slab([[middle + 1.2, 8.7, -5.2], [middle - 1.2, 8.7, -5.2], [middle - 1.2, 9.4, -3], [middle + 1.2, 9.4, -3]], 0.14, ROOF);
    if (isTorn && level > 0) {
      for (let rafter = 0; rafter < 4; rafter += 1) {
        farm.beam([middle - 1 + rafter * 0.6, 8.9, -5.7 - random() * 0.4], [middle - 1 + rafter * 0.6, 9.6, -2.9], 0.09, WOOD);
      }
    }
  }
}

// The lower wing at the far end, with its rusty gable roof and wide doorway.
function addWing(farm, random, level) {
  farm.wall([5, 3.6], [11.4, 3.6], -0.3, [[0, -1.6], [6.4, -1.6], [6.4, 3.5], [0, 3.5]], [openingCorners(3.4, 0.02, 2.5, 2.7)], WALL);
  farm.wall([11.4, -3.6], [5, -3.6], -0.3, [[0, -1.6], [6.4, -1.6], [6.4, 3.5], [0, 3.5]], [openingCorners(2.2, 1.2, 1, 1.4)], WALL);
  farm.wall([11.4, 3.6], [11.4, -3.6], -0.3, [[0, -1.6], [7.2, -1.6], [7.2, 3.5], [3.6, 6.5], [0, 3.5]], [openingCorners(2.1, 1.2, 1, 1.5), openingCorners(5.1, 1.2, 1, 1.5), openingCorners(3.6, 4.2, 0.9, 1)], WALL);
  farm.box(5.7, 3.4, 6.3, 8.1, 0.02, 0, DARK);
  farm.box(1.4, 2, 5.4, 10.4, 3.1, 0, DARK);
  for (const side of [-1, 1]) {
    // The roof in strips that don't lie quite level with each other.
    const strips = 6;
    for (let strip = 0; strip < strips; strip += 1) {
      const from = 4.7 + (strip / strips) * 7.2;
      const to = 4.7 + ((strip + 1) / strips) * 7.2 + 0.05;
      const lift = (random() - 0.5) * 0.09;
      const tint = 0.76 + random() * 0.5;
      const eave = 4.25 + random() * 0.22;
      const corners = [[from, 2.95 + lift, eave * side], [to, 2.95 + lift, eave * side], [to, 6.72 + lift, 0], [from, 6.72 + lift, 0]];
      if (side < 0) {
        corners.reverse();
      }
      farm.slab(corners, 0.1, lookOf(SHINGLE, 2.6, [1.02 * tint, 0.72 * tint, 0.54 * tint], 0.7));
    }
  }
  farm.beam([4.8, 6.78, 0], [12, 6.72, 0], 0.22, lookOf(SHINGLE, 2, [0.8, 0.6, 0.5], 1));
  if (level > 0) {
    farm.box(0.12, 2.6, 1.2, 9.8, 0, 4.1, WOOD, 0.5);
    farm.beam([7, 2.86, 3.95], [10, 2.86, 3.95], 0.26, WOOD);
  }
}

// The terrace before the front with its rails, crates and the tiled porch at the
// lake's end, and the curved steps.
function addTerrace(farm, made, random, level) {
  farm.box(12.4, 2.5, 4.4, -4.6, -1.62, 6.6, WALL);
  made.box(12.7, 0.14, 4.6, -4.6, 0.86, 6.65, COBBLES);
  const posts = 9;
  for (let post = 0; post <= posts; post += 1) {
    const along = -10.6 + (post / posts) * 12;
    farm.box(0.13, 1.05 + random() * 0.12, 0.13, along, 0.98, 8.75, WOOD, 0, (random() - 0.5) * 0.08);
    if (post < posts && post !== 4) {
      const next = along + 12 / posts;
      farm.beam([along, 1.95, 8.75], [next, 1.95 + (random() - 0.5) * 0.08, 8.75], 0.11, WOOD);
      farm.beam([along, 1.42 + (random() - 0.5) * 0.1, 8.75], [next, 1.42, 8.75], 0.08, WOOD);
    }
  }
  // The porch: four posts under old red tiles.
  for (const [along, away] of [[-13.4, 7.4], [-13.4, 3.6], [-9.7, 7.4]]) {
    farm.box(0.2, 3.4, 0.2, along, -0.6, away, WOOD);
  }
  farm.box(4.2, 1.1, 5, -11.5, -1.2, 5.3, WALL);
  farm.slab([[-14, 2.75, 8.2], [-9.4, 2.75, 8.2], [-9.4, 3.95, 5.2], [-14, 3.95, 5.2]], 0.16, TILES);
  farm.slab([[-9.4, 2.75, 2.4], [-14, 2.75, 2.4], [-14, 3.95, 5.2], [-9.4, 3.95, 5.2]], 0.16, TILES);
  // Curved steps down to the yard, and their low wall.
  for (let step = 0; step < 5; step += 1) {
    const radius = 2.5 + step * 0.62;
    const pieces = 3 + 2 * level;
    for (let piece = 0; piece < pieces; piece += 1) {
      const from = -0.35 + (piece / pieces) * 1.95;
      const to = -0.35 + ((piece + 1) / pieces) * 1.95 + 0.02;
      const top = 0.78 - step * 0.2;
      made.slab([
        [1.9 + Math.sin(from) * radius, top, 5 + Math.cos(from) * radius], [1.9 + Math.sin(to) * radius, top, 5 + Math.cos(to) * radius],
        [1.9 + Math.sin(to) * 0.5, top, 5 + Math.cos(to) * 0.5], [1.9 + Math.sin(from) * 0.5, top, 5 + Math.cos(from) * 0.5],
      ], 0.9, lookOf(0, 2.4, [1.35 - 0.06 * step, 1.28 - 0.06 * step, 1.12], 0.35));
    }
  }
  const crates = 4 + level * 5;
  for (let crate = 0; crate < crates; crate += 1) {
    const size = 0.55 + random() * 0.5;
    made.box(size * 1.5, size, size, -9.8 + (crate % 5) * 1.05, 1.0 + Math.floor(crate / 5) * 0.86, 5.6 + random() * 0.5, lookOf(STEEL, 1.4, [0.2, 0.25, 0.32]), (random() - 0.5) * 0.4);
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
  for (const x of [-8.6, 5.5]) {
    made.box(0.42, 13.6, 0.42, x, -0.9, 7.3, WHITE);
    made.beam([x, 10.3, 7.3], [x, 10.3, -3], 0.3, WHITE);
    made.beam([x, 7.4, 7.2], [x, 10.2, 3.8], 0.17, WHITE);
    made.box(0.6, 0.5, 0.6, x, 12.4, 7.3, GREY);
  }
  made.beam([-8.6, 10.45, 7.3], [5.5, 10.45, 7.3], 0.3, WHITE);
  for (let brace = 0; brace < 4 + level * 2; brace += 1) {
    const share = brace / (4 + level * 2);
    made.beam([-8.6 + share * 14.1, 9.5, 7.3], [-8.6 + (share + 1 / (4 + level * 2)) * 14.1, 10.4, 7.3], 0.1, WHITE);
  }
  made.beam([-8.6, 9.45, 7.3], [5.5, 9.45, 7.3], 0.18, WHITE);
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

// Ivy: leafy moss that runs down the walls in sheets, close to them.
function addIvy(farm, random, level) {
  const leaf = lookOf(STONE, 1.3, [0.34, 0.46, 0.14], 1);
  for (let strand = 0; strand < 14 + level * 18; strand += 1) {
    let x = -9 + random() * 3;
    if (random() < 0.4) {
      x = 3 + random() * 2.2;
    }
    const top = 6.4 - random() * 1.2;
    const long = 1 + random() * 4.2;
    farm.box(0.3 + random() * 0.6, long, 0.1 + random() * 0.12, x, top - long, 4.56, leaf, 0, (random() - 0.5) * 0.24);
  }
}

// Builds the farmhouse. `farm` and `made` are the two piles, `ground` how high
// the yard is there.
export function addHouse(THREE, { farm, made, random, quality, ground }) {
  const level = countFor(quality, 2, 1, 0);
  for (const pile of [farm, made]) {
    pile.moveTo(HOUSE.x, ground, HOUSE.z, HOUSE_TURN);
    pile.setFootShade(0.4);
  }
  addWalls(farm, random);
  addMansard(farm, random, level);
  addWing(farm, random, level);
  addTerrace(farm, made, random, level);
  addScaffold(THREE, made, random, quality);
  if (level > 0) {
    addIvy(farm, random, level);
  }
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

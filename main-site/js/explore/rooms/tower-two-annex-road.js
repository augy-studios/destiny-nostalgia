// Explore: the middle of the Annex of the Tower of Destiny 2: the rust-brown road with its
// raised row of shops and the round carved arch, the tiled hall with its low step under
// washing lines, and the dark padded way from there to Ada-1.
import { ADA_WAY, BLUE_PASSAGE, HIGHS, ROAD, TILED, WHITE_PASSAGE } from "./tower-two-annex-plan.js";
import { bareBrick, bowRail, carvedRing, duct, edgedStairs, foldingGate, keg, pennant, shelves, shutter, studded, toned, trims, tub, wallsOf, washing } from "./tower-two-annex-parts.js";
import { add } from "./tower-two-welder.js";
import { PAINTS, archWall, ceilingLamp, crate, girder, holed, lantern, look, lump, patch, pipes, plane, rope, signOn, slab, table, wallLamp } from "./tower-two-parts.js";

const OPEN = 0.04;
// How high the shops of the raised row are.
const SHOP = 3.8;
const FLOOR = HIGHS.road;
const BROWN = look("concrete", [0.42, 0.37, 0.32], OPEN);
const CREAM = look("stone", [0.66, 0.57, 0.46], OPEN);
const PALE = look("concrete", [0.62, 0.55, 0.47], OPEN);
const POST = look("steel", [0.66, 0.59, 0.5], OPEN);
const DARK = look("concrete", [0.17, 0.16, 0.16], 0.02);
const YELLOW = look("steel", [0.8, 0.56, 0.14], OPEN);
const RED = look("steel", [0.62, 0.09, 0.05], OPEN);

// One shop of the raised row: a dark room behind a shutter that is part of the way down.
function shop(w, on, [from, to], foot, drop, seed) {
  const deep = 2.6;
  const top = foot + SHOP;
  const inside = look("concrete", [0.26, 0.27, 0.3], 0.02);
  patch(w, on, [from, to, foot, top], inside, -deep);
  w.quad(on(from, foot, 0), on(to, foot, 0), on(to, foot, -deep), on(from, foot, -deep), look("deck", [0.24, 0.24, 0.26], 0.02));
  w.quad(on(from, top, 0), on(to, top, 0), on(to, top, -deep), on(from, top, -deep), DARK);
  for (const u of [from, to]) {
    w.quad(on(u, foot, 0), on(u, foot, -deep), on(u, top, -deep), on(u, top, 0), inside);
  }
  shutter(w, on, [from + 0.06, to - 0.06, top - drop, top - 0.05], look("container", [0.76, 0.69, 0.58], OPEN), { d: -0.14, isBoxed: false });
  if (drop < 3.2) {
    const back = (u, v, d = 0) => {
      return on(u, v, d - deep);
    };
    shelves(w, back, [from + 0.3, from + 0.3 + (to - from) * 0.52, foot, foot + 1.9], 0.8, seed, 0.03, [RED, PAINTS.dark(OPEN), RED, PAINTS.steel(OPEN)]);
    crate(w, on(to - 0.8, foot, -1.4), [0.9, 0.7, 1.2], RED, 0.1);
  }
}

// The road, the stairs one comes down, the row of shops, and the arch to the blue passage.
export function buildRoad(w) {
  const shine = [];
  const { left, right, back, front, top, dock, stairs: [stairsFrom, stairsTo], stairsFront, gate, middle } = ROAD;
  const walls = wallsOf(ROAD);
  const { deep } = walls;
  slab(w, left, right, back, front, top, look("concrete", [0.3, 0.25, 0.21], OPEN));
  // The floor: rust-brown plates of stone, strips of grating along the platform and
  // before the arch, and hatches with pale rims.
  const rust = look("paving", [0.36, 0.23, 0.17], OPEN);
  slab(w, left, dock, back, front, FLOOR, rust);
  studded(w, [dock - 1.2, dock, stairsFront, -31.2], FLOOR + 0.02, look("studs", [0.44, 0.38, 0.3], OPEN));
  slab(w, left + 0.02, dock, -32, front, FLOOR + 0.035, PAINTS.grate(OPEN));
  for (const z of [-32.06, -30, front + 0.1]) {
    slab(w, left + 0.02, dock, z - 0.06, z + 0.06, FLOOR + 0.05, POST);
  }
  for (const [x, z] of [[-124.6, -35], [-123.4, -41.4]]) {
    slab(w, x - 1, x + 1, z - 0.7, z + 0.7, FLOOR + 0.025, YELLOW);
    slab(w, x - 0.92, x + 0.92, z - 0.62, z + 0.62, FLOOR + 0.04, look("deck", [0.42, 0.28, 0.2], OPEN));
  }
  // The stairs in the north-west corner, a landing first, with rails that bend down.
  const upper = HIGHS.white;
  const lane = (back + stairsFront) / 2;
  const wideStairs = stairsFront - back;
  const grate = PAINTS.grate(OPEN);
  slab(w, left, stairsFrom, back, stairsFront, upper, grate);
  patch(w, plane([left, 0, stairsFront], [1, 0]), [0, stairsFrom - left, FLOOR, upper], BROWN);
  edgedStairs(w, [stairsFrom, upper, lane], [stairsTo, FLOOR, lane], wideStairs, 13, grate, { edge: look("steel", [0.9, 0.5, 0.2], OPEN), side: BROWN, foot: FLOOR });
  bowRail(w, [[left + 0.1, upper, stairsFront - 0.1], [stairsFrom, upper, stairsFront - 0.1], [stairsTo, FLOOR, stairsFront - 0.1], [stairsTo + 0.6, FLOOR, stairsFront - 0.1]], YELLOW);
  bowRail(w, [[stairsFrom - 0.6, upper, back + 0.16], [stairsFrom, upper, back + 0.16], [stairsTo, FLOOR, back + 0.16], [stairsTo + 0.5, FLOOR, back + 0.16]], YELLOW);
  // The north wall, stained, with an old painted line that goes down beside the stairs.
  patch(w, walls.north, [0, walls.wide, FLOOR, top], look("concrete", [0.5, 0.44, 0.37], OPEN));
  for (const [from, to] of [[[0.6, upper + 2.3], [2.4, upper + 2.2]], [[2.4, upper + 2.2], [6.6, FLOOR + 2]]]) {
    w.bar(walls.north(...from, 0.062), walls.north(...to, 0.062), 0.03, 0.12, look("concrete", [0.82, 0.46, 0.14], OPEN));
  }
  trims(w, walls.north, [2.2, walls.wide - 0.3], [FLOOR, top], 41, OPEN, { foot: false, step: 3.4 });
  // The west wall: the glass door above, and the wide gateway to the tiled hall.
  const west = walls.west;
  const door = [front - (WHITE_PASSAGE.back + 3), front - (WHITE_PASSAGE.back + 0.5)];
  const gateway = [front - gate[1], front - gate[0]];
  holed(w, west, [0, deep, FLOOR, top], [[...door, upper, upper + 2.7], [...gateway, FLOOR, FLOOR + 3.3]], BROWN);
  for (const u of [door[0], door[1]]) {
    lump(w, west, [u - 0.12, u + 0.12, upper, upper + 2.8], 0, 0.16, PAINTS.steel(OPEN));
  }
  lump(w, west, [door[0] - 0.12, door[1] + 0.12, upper + 2.7, upper + 2.94], 0, 0.18, PAINTS.steel(OPEN));
  for (const u of gateway) {
    lump(w, west, [u - 0.18, u + 0.18, FLOOR, FLOOR + 3.5], 0, 0.24, POST);
  }
  lump(w, west, [gateway[0] - 0.18, gateway[1] + 0.18, FLOOR + 3.28, FLOOR + 3.7], 0, 0.28, POST);
  for (const u of [gateway[0] - 0.9, gateway[1] + 0.9]) {
    lump(w, west, [u - 0.3, u + 0.3, FLOOR, top], 0, 0.34, BROWN);
  }
  pennant(w, west, gateway[1] + 1.9, FLOOR + 5.6, [0.9, 3], 0.1, OPEN);
  // The platform: a pale concrete edge, planks and tiles on it, shops behind steel posts.
  const high = HIGHS.dock;
  const block = -31.2;
  slab(w, dock, right, back, block, high, look("squares", [0.7, 0.62, 0.52], OPEN));
  slab(w, dock + 0.06, dock + 2.4, back + 0.1, -42, high + 0.02, look("wood", [0.34, 0.24, 0.18], OPEN));
  patch(w, plane([dock, 0, block], [0, -1]), [0, block - back, FLOOR, high], look("concrete", [0.66, 0.58, 0.5], OPEN), 0);
  const kerb = plane([dock, 0, block], [0, -1]);
  lump(w, (u, v, d = 0) => {
    return kerb(u, v, -d);
  }, [0, block - back, high - 0.16, high + 0.03], 0, 0.14, POST);
  const row = plane([right, 0, back], [0, 1]);
  const bays = [[0.5, 4.4, 1.5, 341], [5, 9, 1.3, 342], [9.6, 13.2, 3.7, 343], [13.8, 18.2, 1.9, 344]];
  holed(w, row, [0, deep, FLOOR, top], bays.map(([from, to]) => {
    return [from, to, high, high + SHOP];
  }), PALE);
  for (const [from, to, drop, seed] of bays) {
    shop(w, row, [from, to], high, drop, seed);
  }
  for (const u of [0.25, 4.7, 9.3, 13.5, 18.5]) {
    lump(w, row, [u - 0.26, u + 0.26, high, high + 4.4], 0, 0.34, POST);
    lump(w, row, [u - 0.12, u + 0.12, high + 0.3, high + 4], 0.34, 0.38, look("steel", [0.5, 0.44, 0.37], OPEN));
  }
  lump(w, row, [0, 18.8, high + SHOP + 0.02, high + 4.2], 0, 0.42, POST);
  lump(w, row, [0, 18.8, high + 5.1, high + 5.22], 0, 0.2, POST);
  // At its south end a big shutter looks north; beyond it is the wall with the number.
  const last = plane([right, 0, block], [-1, 0]);
  const toRow = (u, v, d = 0) => {
    return last(u, v, d);
  };
  patch(w, toRow, [0, right - dock, FLOOR, top], BROWN);
  shutter(w, toRow, [0.5, 4.5, high + 0.8, high + 3.5], look("container", [0.74, 0.67, 0.56], OPEN), { d: 0.1 });
  lump(w, toRow, [0.4, 4.6, high + 3.9, high + 4.5], 0, 0.2, POST);
  const side = plane([dock, 0, front], [0, -1]);
  const numbered = (u, v, d = 0) => {
    return side(u, v, -d);
  };
  patch(w, side, [0, front - block, FLOOR, top], BROWN);
  signOn(w, (u, v, d = 0) => {
    return numbered(front - block - u, v, d);
  }, [0.7, 2.1, FLOOR + 1.7, FLOOR + 3.1], 0.03, "number", [0.46, 0.39, 0.32], OPEN);
  bowRail(w, [[dock - 0.2, FLOOR, block - 0.2], [dock - 0.2, FLOOR, block + 1.2]], YELLOW, { high: 1 });
  bowRail(w, [[dock + 0.16, high, -46.4], [dock + 0.16, high, -44.6]], YELLOW, { high: 1 });
  // The south wall with the round arch: a ring of carved stone, and carving in its head.
  const south = walls.south;
  const at = right - middle;
  const ring = { at, foot: FLOOR, spring: FLOOR + 2.5, radius: 1.95, below: 0.5 };
  archWall(w, south, [right - dock, right - left, FLOOR, top], { at, half: ring.radius, spring: ring.spring, below: ring.below }, BROWN, { deep: BLUE_PASSAGE.back - front - 0.001, side: CREAM });
  slab(w, middle - 2.6, middle + 2.6, front, BLUE_PASSAGE.back, FLOOR, PAINTS.steel(OPEN));
  carvedRing(w, south, ring, OPEN);
  archHead(w, south, ring);
  shine.push(lantern(w, south(at + 3.3, FLOOR + 3.2, 0.5), [1, 0.13, 0.05], { wide: 0.34, high: 0.46, strength: 0.26 }));
  w.bar(south(at + 3.3, FLOOR + 3.6, 0), south(at + 3.3, FLOOR + 3.6, 0.6), 0.05, 0.05, PAINTS.black(OPEN));
  // Tables with green kegs beside the arch, boxes, and the pillar one passes.
  table(w, [-127, FLOOR + 0.04, -30.4], [1.4, 1, 3], PAINTS.steel(OPEN), 0);
  slab(w, -127.66, -126.34, -31.9, -28.9, FLOOR + 0.22, PAINTS.steel(OPEN));
  for (let index = 0; index < 5; index += 1) {
    greenCase(w, [-127, FLOOR + 1.04, -31.6 + index * 0.62]);
    greenCase(w, [-127, FLOOR + 0.24, -31.6 + index * 0.62]);
  }
  crate(w, [-127.2, FLOOR, -33.6], [1.1, 0.9, 1.4], look("steel", [0.3, 0.42, 0.36], OPEN), 0);
  tub(w, [-127.2, FLOOR, -35], 0.5, "climber", 4, OPEN);
  // Ducts, pipes, beams, and lamps under the ceiling.
  const zinc = look("steel", [0.66, 0.6, 0.52], OPEN);
  duct(w, [[left + 1.4, top - 0.8, back + 0.4], [left + 1.4, top - 0.8, -36], [-124, top - 0.8, -33], [-119.6, top - 0.8, -32]], 0.36, zinc);
  duct(w, [[right - 0.7, top - 1, back + 0.4], [right - 0.7, top - 1, block]], 0.3, zinc);
  pipes(w, [[dock - 0.6, top - 0.5, back], [dock - 0.6, top - 0.5, front]], 3, 0.09, PAINTS.steel(OPEN), [0.8, 0, 0]);
  for (const z of [-47, -43, -39, -35, -31]) {
    girder(w, [left, top - 0.35, z], [right, top - 0.35, z], 0.5, PAINTS.dark(OPEN));
  }
  shine.push(ceilingLamp(w, [-122.4, top - 0.7, -44.4], [0.4, 2.2], [1, 0.84, 0.6], { open: OPEN, size: 3 }));
  shine.push(ceilingLamp(w, [-121.4, top - 0.7, -34], [0.3, 1.6], [1, 0.72, 0.44], { open: OPEN }));
  shine.push(wallLamp(w, row, [7, high + 4.5], [1, 0.84, 0.62], { long: 1.2, open: OPEN }));
  washing(w, [left + 0.3, top - 0.7, -45], [right - 1.4, top - 0.9, -40.6], 0.5, 7, OPEN);
  rope(w, [left + 0.4, top - 0.5, -38], [right - 0.6, top - 0.6, -33], 0.8, PAINTS.black(OPEN), { thick: 0.05 });
  return shine;
}

// A green steel case with a dark lid, handles and small clasps.
function greenCase(w, [x, y, z]) {
  const green = look("steel", [0.27, 0.4, 0.33], OPEN);
  w.box([x, y + 0.2, z], [0.96, 0.4, 0.5], green, "bottom");
  w.box([x, y + 0.43, z], [1, 0.06, 0.54], look("steel", [0.36, 0.48, 0.4], OPEN), "bottom");
  if (w.detail > 0) {
    for (const side of [-0.28, 0.28]) {
      w.box([x + side, y + 0.5, z], [0.06, 0.08, 0.4], PAINTS.steel(OPEN), "bottom");
    }
  }
}

// The carved head of the round arch: a lintel, and leaves in relief over it.
function archHead(w, on, { at, spring, radius }) {
  const low = spring + 0.35;
  const stone = look("stone", [0.56, 0.45, 0.31], OPEN);
  const carved = look("stone", [0.3, 0.25, 0.18], OPEN);
  const half = Math.sqrt(radius * radius - 0.35 * 0.35);
  const steps = [6, 10, 16][w.detail];
  for (let index = 0; index < steps; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const u = -half + (2 * half * step) / steps;
      return [at + u, spring + Math.sqrt(Math.max(radius * radius - u * u, 0.1225))];
    });
    w.quad(on(one[0], low, -0.3), on(two[0], low, -0.3), on(...two, -0.3), on(...one, -0.3), carved, [[one[0], 0], [two[0], 0], [two[0], two[1] - low], [one[0], one[1] - low]]);
  }
  lump(w, on, [at - half, at + half, low - 0.2, low], -0.42, -0.16, stone);
  if (w.detail === 0) {
    return;
  }
  // Leaves: rosettes with pointed petals, a small button in each, and stems between.
  const pale = look("stone", [0.62, 0.5, 0.35], OPEN);
  const rosettes = [[-1.32, 0.3, 0.26], [-0.8, 0.36, 0.3], [0, 0.42, 0.38], [0.8, 0.36, 0.3], [1.32, 0.3, 0.26], [-0.86, 1, 0.26], [-0.42, 1.12, 0.26], [0.42, 1.12, 0.26], [0.86, 1, 0.26]];
  for (const [u, v, reach] of rosettes) {
    const petals = [0, 6, 8][w.detail];
    for (let index = 0; index < petals; index += 1) {
      const turn = (index / petals) * Math.PI * 2;
      const leaf = (far, aside, d) => {
        return on(at + u + Math.cos(turn) * far - Math.sin(turn) * aside, low + v + Math.sin(turn) * far + Math.cos(turn) * aside, d);
      };
      w.quad(leaf(reach * 0.2, 0, -0.27), leaf(reach * 0.62, reach * 0.24, -0.27), leaf(reach, 0, -0.24), leaf(reach * 0.62, -reach * 0.24, -0.23), pale);
    }
    w.turned(on(at + u, low + v, -0.28), [0, 0, -1], [[0, reach * 0.24], [0.06, reach * 0.16], [0.08, 0.01]], 6, stone);
  }
  for (const u of [-1.06, -0.4, 0.4, 1.06]) {
    w.bar(on(at + u, low + 0.05, -0.27), on(at + u * 0.8, low + 0.9, -0.27), 0.05, 0.05, stone);
  }
}

// The low step in the middle of the tiled hall: orange borders, green stars in its
// corners, and dark diamonds in the middle.
function buildStep(w) {
  const { x, z } = TILED;
  const orange = look("wood", [0.8, 0.44, 0.2], OPEN);
  const green = look("panel", [0.34, 0.44, 0.34], OPEN);
  const dark = look("stone", [0.24, 0.28, 0.22], OPEN);
  const half = 3;
  w.box([x, FLOOR + 0.07, z], [half * 2, 0.14, half * 2], green, "bottom top");
  slab(w, x - half, x + half, z - half, z + half, FLOOR + 0.14, look("squares", [0.36, 0.4, 0.34], OPEN));
  for (const side of [-1, 1]) {
    w.box([x + side * (half - 0.42), FLOOR + 0.17, z], [0.3, 0.1, half * 2 - 2.4], orange, "bottom");
    w.box([x, FLOOR + 0.17, z + side * (half - 0.42)], [half * 2 - 2.4, 0.1, 0.3], orange, "bottom");
    for (const other of [-1, 1]) {
      const [cornerX, cornerZ] = [x + side * (half - 0.64), z + other * (half - 0.64)];
      w.box([cornerX, FLOOR + 0.18, cornerZ], [1.14, 0.12, 1.14], dark, "bottom");
      star(w, [cornerX, FLOOR + 0.25, cornerZ]);
      w.box([cornerX - side * 0.67, FLOOR + 0.17, cornerZ - other * 0.3], [0.2, 0.1, 0.74], orange, "bottom");
      w.box([cornerX - side * 0.3, FLOOR + 0.165, cornerZ - other * 0.67], [0.74, 0.1, 0.2], orange, "bottom");
    }
  }
  const middle = half - 0.62;
  slab(w, x - middle, x + middle, z - middle, z + middle, FLOOR + 0.155, look("rug", [0.2, 0.24, 0.2], OPEN));
}

// A star of green, gold and blue tiles.
function star(w, [x, y, z]) {
  const tints = [look("stone", [0.24, 0.5, 0.34], OPEN), look("stone", [0.7, 0.52, 0.22], OPEN), look("stone", [0.14, 0.32, 0.34], OPEN)];
  for (const [index, [reach, turn]] of [[0.5, 0], [0.4, Math.PI / 4], [0.22, 0]].entries()) {
    const places = [0, 1, 2, 3].map((corner) => {
      const angle = turn + (corner * Math.PI) / 2;
      return [x + Math.cos(angle) * reach, y + index * 0.006, z + Math.sin(angle) * reach];
    });
    w.quad(...places, tints[index]);
  }
}

// The tiled hall: tall cream walls in warm light, a wide gateway, gates and a big door at
// its sides, and the way to Ada-1 between two tall lit panels.
export function buildTiledHall(w) {
  const shine = [];
  const { left, right, back, front, top, door } = TILED;
  const walls = wallsOf(TILED);
  const { wide, deep } = walls;
  slab(w, left, ROAD.left, back, front, FLOOR, look("squares", [0.7, 0.58, 0.46], OPEN));
  slab(w, left, right, back, front, top, look("concrete", [0.36, 0.3, 0.25], OPEN));
  buildStep(w);
  // East: the gateway, its gate folded away to both sides.
  const gateway = [ROAD.gate[0] - back, ROAD.gate[1] - back];
  holed(w, walls.east, [0, deep, FLOOR, top], [[...gateway, FLOOR, FLOOR + 3.3]], CREAM, { deep: ROAD.left - right, side: POST });
  lump(w, walls.east, [gateway[0] - 0.16, gateway[1] + 0.16, FLOOR + 3.3, FLOOR + 3.52], 0, 0.16, POST);
  for (const u of gateway) {
    lump(w, walls.east, [u - 0.16, u + 0.16, FLOOR, FLOOR + 3.4], 0, 0.14, POST);
  }
  const ribs = look("steel", [0.8, 0.7, 0.56], OPEN);
  for (const [from, sign] of [[gateway[0] + 0.1, 1], [gateway[1] - 0.1, -1]]) {
    for (let index = 0; index < [5, 7, 10][w.detail]; index += 1) {
      const u = from + (sign * index * 0.95) / [5, 7, 10][w.detail];
      w.bar(walls.east(u, FLOOR, 0.02 + 0.09 * (index % 2)), walls.east(u, FLOOR + 3.24, 0.02 + 0.09 * (index % 2)), 0.05, 0.1, ribs);
    }
  }
  shelves(w, walls.east, [0.3, 1.5, FLOOR, FLOOR + 2.6], 0.9, 351, OPEN, [RED, RED, PAINTS.wood(OPEN)]);
  for (const [x, z] of [[-130.2, -43.9], [-130.9, -44.4], [-131.6, -44.2]]) {
    keg(w, [x, FLOOR, z], OPEN, 1.2);
  }
  tub(w, [right - 0.9, FLOOR, ROAD.gate[1] + 1.2], 0.62, "tree", 11, OPEN);
  // Shadows of the washing on that wall, where the light from above falls.
  const shade = toned(CREAM, 0.42);
  for (let index = 0; index < 7; index += 1) {
    const u = 6 + index * 0.92;
    const high = top - 0.8 - index * 0.34;
    const long = [1.2, 0.8, 1.5, 0.6, 1.3, 1, 0.7][index];
    w.quad(walls.east(u, high - long, 0.012), walls.east(u + 0.62, high - long - 0.12, 0.012), walls.east(u + 0.66, high - 0.3, 0.012), walls.east(u, high, 0.012), shade);
  }
  slab(w, left, right, front, front + 0.5, FLOOR, POST);
  // South: folding gates before a dark shop. North: a big pale door, and a smaller gate.
  const south = walls.south;
  holed(w, south, [0, wide, FLOOR, top], [[1.2, wide - 2.2, FLOOR, FLOOR + 3.6]], CREAM, { deep: 0.5, side: POST });
  shop(w, (u, v, d = 0) => {
    return south(u, v, d - 0.5);
  }, [1.2, wide - 2.2], FLOOR, 0.6, 352);
  foldingGate(w, south, [5.6, wide - 2.3, FLOOR, FLOOR + 3.5], ribs, 0.06);
  const north = walls.north;
  patch(w, north, [0, wide, FLOOR, top], CREAM);
  lump(w, north, [1.8, 8.2, FLOOR, FLOOR + 3.5], 0, 0.1, look("stone", [0.6, 0.55, 0.49], OPEN));
  for (const v of [0.9, 1.75, 2.6]) {
    lump(w, north, [1.8, 8.2, FLOOR + v, FLOOR + v + 0.04], 0.1, 0.13, POST);
  }
  for (const on of [south, north]) {
    // A steel lintel with a louvred box over it, on both sides.
    lump(w, on, [1, wide - 1.8, FLOOR + 3.6, FLOOR + 3.95], 0, 0.34, POST);
    lump(w, on, [2, wide - 2.6, FLOOR + 4.1, FLOOR + 5.2], 0, 0.26, PAINTS.dark(OPEN));
    for (let slat = 0; slat < [3, 5, 7][w.detail]; slat += 1) {
      const v = FLOOR + 4.2 + slat * (1 / [3, 5, 7][w.detail]);
      lump(w, on, [2.2, wide - 2.8, v, v + 0.05], 0.26, 0.32, POST);
    }
    for (const u of [0.9, wide - 1.7]) {
      lump(w, on, [u - 0.16, u + 0.16, FLOOR, FLOOR + 3.7], 0, 0.3, POST);
    }
  }
  shine.push(...buildAdaFront(w, walls.west, front - door[1], front - door[0]));
  // Lines full of washing, ducts at the back, beams, and the opening the light comes from.
  washing(w, [left + 0.3, top - 0.7, -43.6], [right - 0.2, top - 1, -34.6], 0.6, 1, OPEN);
  washing(w, [left + 0.3, top - 0.8, -40.2], [right - 0.2, top - 0.7, -32.4], 0.7, 2, OPEN);
  washing(w, [-139, top - 0.7, back + 0.2], [-138, top - 0.9, front - 0.2], 0.6, 3, OPEN);
  const zinc = look("steel", [0.46, 0.4, 0.36], OPEN);
  duct(w, [[left + 0.6, top - 1, back + 0.3], [left + 0.6, top - 1, -42], [left + 0.6, top - 2, -41.2], [left + 0.6, top - 2, -40.8]], 0.36, zinc);
  duct(w, [[left + 1.4, top - 0.5, back + 0.3], [left + 1.4, top - 0.5, front - 0.3]], 0.22, zinc);
  for (const x of [-139.4, -135.6, -131.8]) {
    girder(w, [x, top - 0.3, back], [x, top - 0.3, front], 0.46, PAINTS.dark(OPEN));
  }
  w.box([-133.7, top - 0.04, -37.6], [2.6, 0.06, 4.4], look("lamp", [1, 0.86, 0.62], 0.7), "top");
  shine.push([-133.7, top - 0.6, -37.6, 7, 1, 0.78, 0.5, 0.3]);
  rope(w, [left + 0.3, top - 1.4, -33], [right - 0.2, top - 1.6, -42], 0.5, PAINTS.black(OPEN), { thick: 0.03 });
  return shine;
}

// The west wall of the tiled hall: a tall black doorway from u `from` to `to`, lit panels
// with a pale tree on them, barred arches in old brick, lanterns, and tubs of flowers.
function buildAdaFront(w, on, from, to) {
  const shine = [];
  const { left, back, front, top } = TILED;
  const long = front - back;
  const high = ADA_WAY.top;
  holed(w, on, [0, long, FLOOR, top], [[from, to, FLOOR, high]], look("plaster", [0.52, 0.42, 0.34], OPEN));
  for (const u of [from - 0.14, to + 0.14]) {
    lump(w, on, [u - 0.14, u + 0.14, FLOOR, high + 0.3], 0, 0.42, PAINTS.black(OPEN));
  }
  lump(w, on, [from - 0.28, to + 0.28, high, high + 0.34], 0, 0.44, PAINTS.black(OPEN));
  const frame = look("stone", [0.62, 0.46, 0.34], OPEN);
  for (const [middle, side] of [[from - 1.05, -1], [to + 1.05, 1]]) {
    lump(w, on, [middle - 0.74, middle + 0.74, FLOOR, high + 1.2], 0, 0.26, frame);
    lump(w, on, [middle - 0.5, middle + 0.5, FLOOR + 0.7, high + 1], 0.26, 0.34, look("lamp", [0.62, 0.78, 0.76], 0.16));
    // The pale tree: a stem with three pairs of bows.
    const line = look("lamp", [0.96, 1, 0.98], 0.5);
    w.bar(on(middle, FLOOR + 0.9, 0.35), on(middle, high + 0.3, 0.35), 0.02, 0.05, line);
    for (const [v, reach] of [[high - 1.1, 0.36], [high - 0.4, 0.24]]) {
      for (const hand of [-1, 1]) {
        w.bar(on(middle, v, 0.35), on(middle + hand * reach, v + 0.3, 0.35), 0.02, 0.05, line);
        w.bar(on(middle + hand * reach, v + 0.3, 0.35), on(middle + hand * reach, v + 0.8, 0.35), 0.02, 0.05, line);
      }
    }
    for (let v = FLOOR + 1; v < high; v += 0.95) {
      lump(w, on, [middle + side * 0.62 - 0.09, middle + side * 0.62 + 0.09, v, v + 0.86], 0.26, 0.31, look("stone", [0.7, 0.52, 0.38], OPEN));
    }
    shine.push([...on(middle, FLOOR + 3, 0.9), 3, 0.8, 0.95, 0.94, 0.12]);
    // A barred arch in brick beyond it.
    const arch = middle + side * 1.9;
    bareBrick(w, on, [arch + side * 0.2, FLOOR + 1.3], [1.15, 1.7], 360 + side, OPEN, 0.012);
    const steps = [6, 9, 14][w.detail];
    for (let index = 0; index < steps; index += 1) {
      const [one, two] = [index, index + 1].map((step) => {
        const u = -0.62 + (1.24 * step) / steps;
        return [arch + u, FLOOR + 1.9 + Math.sqrt(Math.max(0.3844 - u * u, 0))];
      });
      w.quad(on(one[0], FLOOR, 0.05), on(two[0], FLOOR, 0.05), on(...two, 0.05), on(...one, 0.05), look("concrete", [0.07, 0.07, 0.07], 0.01));
    }
    for (let bar = 0; bar < 6; bar += 1) {
      const u = -0.54 + bar * 0.216;
      w.bar(on(arch + u, FLOOR, 0.09), on(arch + u, FLOOR + 1.9 + Math.sqrt(Math.max(0.3844 - u * u, 0)), 0.09), 0.04, 0.04, PAINTS.black(OPEN));
    }
    for (const v of [0.7, 1.7]) {
      w.bar(on(arch - 0.6, FLOOR + v, 0.11), on(arch + 0.6, FLOOR + v, 0.11), 0.04, 0.05, PAINTS.black(OPEN));
    }
    shine.push(lantern(w, on(arch + side * 1.1, FLOOR + 2.7, 0.5), [1, 0.13, 0.05], { wide: 0.36, high: 0.48, strength: 0.26 }));
    tub(w, on(middle + side * 0.1, FLOOR, 1.1), 0.62, "flowers", 20 + side, OPEN);
  }
  pennant(w, on, 1.1, top - 0.5, [0.9, 3], 0.1, OPEN);
  return shine;
}

// The way to Ada-1: high dark pads with studs, steps down, barred niches in old brick.
export function buildAdaWay(w) {
  const shine = [];
  const { left, right, back, front, top, steps } = ADA_WAY;
  const [high, low] = [HIGHS.road, HIGHS.forge];
  const middle = (back + front) / 2;
  const wide = front - back;
  const pads = look("quilt", [0.21, 0.225, 0.235], OPEN);
  const tile = look("squares", [0.29, 0.2, 0.16], OPEN);
  const black = PAINTS.black(OPEN);
  slab(w, steps[0], right, back, front, high, tile);
  edgedStairs(w, [steps[0], high, middle], [steps[1], low, middle], wide, 7, PAINTS.grate(OPEN), { edge: PAINTS.steel(OPEN) });
  slab(w, left, steps[1], back, front, low, tile);
  slab(w, left + 0.3, steps[1] - 0.6, back + 0.3, middle - 0.1, low + 0.02, PAINTS.dark(OPEN));
  slab(w, left, right, back, front, top, look("concrete", [0.12, 0.13, 0.14], OPEN));
  const from = right - (steps[1] - 0.3);
  const long = right - left;
  for (const hand of [-1, 1]) {
    // u is how far one has gone west.
    const on = (u, v, d = 0) => {
      return [right - u, v, middle + hand * (wide / 2 - d)];
    };
    patch(w, on, [0, from, low, top], pads);
    patch(w, on, [from, long, low + 2.9, top], pads);
    patch(w, on, [from, long, low, low + 2.9], look("concrete", [0.1, 0.1, 0.1], 0.01), -0.5);
    // The niche behind the bars is closed above and at both ends.
    w.quad(on(from, low + 2.9, -0.5), on(long, low + 2.9, -0.5), on(long, low + 2.9, 0), on(from, low + 2.9, 0), black);
    for (const u of [from, long]) {
      w.quad(on(u, low, -0.5), on(u, low, 0), on(u, low + 2.9, 0), on(u, low + 2.9, -0.5), black);
    }
    w.quad(on(from, low, -0.5), on(long, low, -0.5), on(long, low, 0), on(from, low, 0), black);
    bareBrick(w, on, [from + 1.5, low + 1.6], [0.9, 1.1], 370 + hand, OPEN, -0.44);
    for (const u of [0.1, 2, from, long - 0.14]) {
      lump(w, on, [u - 0.1, u + 0.1, low, top], 0, 0.16, black);
    }
    for (const v of [high + 1.5, high + 3.4]) {
      lump(w, on, [0, from, v, v + 0.24], 0, 0.14, PAINTS.dark(OPEN));
    }
    for (let bar = 0; bar < [6, 10, 14][w.detail]; bar += 1) {
      const u = from + 0.2 + ((long - from - 0.4) * bar) / ([6, 10, 14][w.detail] - 1);
      w.bar(on(u, low, 0.05), on(u, low + 2.9, 0.05), 0.045, 0.045, black);
    }
    for (const v of [0.5, 1.6, 2.7]) {
      w.bar(on(from, low + v, 0.07), on(long, low + v, 0.07), 0.05, 0.07, black);
    }
    lump(w, on, [from, long, low + 2.86, low + 3.06], 0, 0.14, PAINTS.dark(OPEN));
  }
  bowRail(w, [[steps[0] + 0.4, high, back + 0.2], [steps[0], high, back + 0.2], [steps[1], low, back + 0.2]], PAINTS.dark(OPEN));
  for (const x of [right - 0.6, -145.6, -148.4]) {
    girder(w, [x, top - 0.24, back], [x, top - 0.24, front], 0.36, PAINTS.dark(OPEN));
  }
  shine.push(ceilingLamp(w, [-144.2, top - 0.2, middle], [0.7, 0.4], [0.8, 0.94, 1], { open: OPEN, size: 1.6 }));
  shine.push(add([left + 0.4, low + 1.8, middle], [0, 0, 0]).concat([3.4, 0.7, 0.86, 0.86, 0.2]));
  return shine;
}

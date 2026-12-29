// Explore: the two passages between the road and the big hall of the Annex of the Tower
// of Destiny 2: the blue one with half-open shops and a ring of white neon, and the teal
// one with plaster fallen off old brick and a barred arch.
import { BLUE_PASSAGE, HIGHS, ROAD, TEAL_PASSAGE } from "./tower-two-annex-plan.js";
import { bareBrick, bowRail, duct, edgedStairs, roundColumn, shelves, shutter, tub, wallsOf } from "./tower-two-annex-parts.js";
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, archWall, ceilingLamp, crate, girder, look, lump, patch, pipes, plane, rope, signOn, slab, wallLamp } from "./tower-two-parts.js";

const OPEN = 0.04;
const MOSAIC = look("diamonds", [0.5, 0.42, 0.36], OPEN);

// A post of ribbed steel between two shops, with a carved foot, head and tiles over it.
function ribbedPost(w, on, u, foot, top) {
  const blue = look("steel", [0.36, 0.43, 0.53], OPEN);
  lump(w, on, [u - 0.32, u + 0.32, foot, foot + 3.2], -0.6, 0, blue);
  if (w.detail > 0) {
    for (let index = 0; index < 4; index += 1) {
      const at = u - 0.22 + index * 0.147;
      lump(w, on, [at - 0.03, at + 0.03, foot + 0.5, foot + 3], 0, 0.035, blue);
    }
  }
  lump(w, on, [u - 0.4, u + 0.4, foot, foot + 0.44], -0.6, 0.08, blue);
  lump(w, on, [u - 0.42, u + 0.42, foot + 3.2, foot + 3.46], -0.6, 0.1, look("brass", [0.5, 0.5, 0.48], OPEN));
  lump(w, on, [u - 0.42, u + 0.42, foot + 3.46, Math.min(foot + 4.9, top)], -0.5, 0.16, MOSAIC);
}

// The blue passage: white tiles between open shops, blue mats, shutters at all heights.
export function buildBluePassage(w) {
  const shine = [];
  const { left, right, back, front, top, middle, half } = BLUE_PASSAGE;
  const floor = HIGHS.road;
  const long = front - back;
  const wall = look("concrete", [0.36, 0.4, 0.47], OPEN);
  const dark = look("concrete", [0.17, 0.2, 0.26], OPEN);
  const white = look("container", [0.64, 0.68, 0.74], OPEN);
  slab(w, middle - half, middle + half, back, front, floor, look("squares", [0.5, 0.58, 0.7], OPEN));
  slab(w, left, middle - half, back, front, floor, look("deck", [0.24, 0.28, 0.36], OPEN));
  slab(w, middle + half, right, back, front, floor, look("deck", [0.24, 0.28, 0.36], OPEN));
  slab(w, left, right, back, front, top, dark);
  const walls = wallsOf(BLUE_PASSAGE);
  patch(w, walls.east, [0, long, floor, top], wall);
  patch(w, walls.west, [0, long, floor, top], wall);
  // The back of the round arch, on blue tiles.
  const spring = floor + 2.5;
  archWall(w, walls.north, [0, right - left, floor, top], { at: middle - left, half: 1.95, spring, below: 0.5 }, look("panel", [0.24, 0.34, 0.5], OPEN), { deep: 0 });
  archBand(w, walls.north, { at: middle - left, spring, below: 0.5 }, 1.95, 2.5, 0.16, look("stone", [0.5, 0.46, 0.4], OPEN), 0.2);
  // Two blue mats.
  const mat = look("cloth", [0.14, 0.17, 0.29], OPEN);
  slab(w, middle - 1.3, middle + 1.3, back + 6.2, back + 9.4, floor + 0.02, mat);
  slab(w, middle - 2.1, middle - 0.9, back + 3, back + 4.6, floor + 0.02, mat);
  slab(w, middle + 0.6, middle + 2, back + 11.4, back + 13.6, floor + 0.02, mat);
  const bays = 3;
  const bay = long / bays;
  for (const hand of [-1, 1]) {
    // u runs south on both sides; d goes towards the middle.
    const on = (u, v, d = 0) => {
      return [middle + hand * (half - d), v, back + u];
    };
    const inside = (u, v, d = 0) => {
      return [middle + hand * (half + 2.2 - d), v, back + u];
    };
    for (let index = 0; index <= bays; index += 1) {
      ribbedPost(w, on, Math.min(Math.max(index * bay, 0.4), long - 0.4), floor, top);
      if (index === bays) {
        continue;
      }
      const [from, to] = [index * bay + 0.46, (index + 1) * bay - 0.46];
      const drop = [[1.5, 0.9, 1.2], [1.1, 0.6, 2.3]][(hand + 1) / 2][index];
      shutter(w, on, [from, to, floor + 3.2 - drop, floor + 3.2], white, { d: -0.2 });
      patch(w, on, [from, to, floor + 3.5, top], dark, -0.3);
      lump(w, on, [from, to, floor + 3.6, floor + 4.4], -0.3, -0.12, PAINTS.dark(OPEN));
      // Benches and shelves in the dark, a door with a frame, a blue shine on the floor.
      const seed = 380 + index * 2 + hand;
      shelves(w, inside, [from + 0.2, from + 2.1, floor, floor + 2.1], 0.6, seed, OPEN, [PAINTS.dark(OPEN), PAINTS.steel(OPEN), PAINTS.blue(OPEN)]);
      lump(w, inside, [to - 1.6, to - 0.3, floor, floor + 2.3], 0, 0.08, look("steel", [0.3, 0.35, 0.42], OPEN));
      lump(w, inside, [to - 1.46, to - 0.44, floor + 0.1, floor + 2.16], 0.08, 0.11, look("steel", [0.22, 0.27, 0.34], OPEN));
      if (index !== 1) {
        lump(w, on, [from + 0.5, to - 0.7, floor, floor + 0.86], -1, -0.44, look("steel", [0.26, 0.31, 0.38], OPEN));
        lump(w, on, [from + 0.4, to - 0.6, floor + 0.86, floor + 0.93], -1.06, -0.38, PAINTS.steel(OPEN));
      }
      if (index === 1 || hand > 0) {
        shine.push(wallLamp(w, on, [(from + to) / 2, floor + 3.72], [0.62, 0.78, 1], { long: 1.4, open: OPEN, size: 2 }));
      }
    }
    lump(w, on, [0, long, floor, floor + 0.05], 0.02, 0.2, PAINTS.steel(OPEN));
    lump(w, on, [0, long, floor + 4.9, floor + 5.2], -0.4, 0.2, PAINTS.dark(OPEN));
  }
  // The neon ring hangs on the right hand, across the way.
  const ring = plane([middle - 1.55, 0, back + 8.6], [-1, 0]);
  archBand(w, ring, { at: 0, spring: floor + 4, below: Math.PI / 2 }, 0.52, 0.58, 0.05, look("lamp", [0.8, 0.9, 1], 1), 0.06);
  shine.push([middle - 1.55, floor + 4, back + 8.5, 2.6, 0.6, 0.78, 1, 0.5]);
  w.bar([middle - 1.55, floor + 4.58, back + 8.6], [middle - 1.55, top, back + 8.6], 0.03, 0.03, PAINTS.black(OPEN));
  // Steel, pipes and scraps of cloth over the way.
  for (const [x, radius, y] of [[middle - 1.5, 0.15, 0.4], [middle - 1.1, 0.15, 0.4], [middle + 0.9, 0.24, 0.5], [middle + 1.5, 0.1, 0.3]]) {
    w.pipe([[x, top - y, back], [x, top - y, front]], radius, look("steel", [0.4, 0.45, 0.52], OPEN), [5, 7, 10][w.detail]);
  }
  // Fat ducts that bend across the way under the beams.
  const tin = look("steel", [0.46, 0.5, 0.56], OPEN);
  const under = top - 1.24;
  duct(w, [[middle + 0.5, under, back + 0.1], [middle + 0.5, under, back + 2.8], [middle + 1.3, under, back + 3.8], [middle + 1.3, under, back + 9.6], [middle + 0.4, under - 0.1, back + 10.6], [middle + 0.4, under - 0.1, front]], 0.23, tin);
  duct(w, [[middle - 0.2, under + 0.06, back + 0.1], [middle - 0.2, under + 0.06, back + 3.2], [middle - 1.2, under + 0.06, back + 4.2], [middle - 1.2, under + 0.06, back + 6.6], [middle - 1.2, top - 0.1, back + 7.2]], 0.17, tin);
  for (const z of [back + 2.4, back + 5.2, back + 10.2, back + 13]) {
    girder(w, [middle - half, top - 0.8, z], [middle + half, top - 0.8, z], 0.3, PAINTS.dark(OPEN));
    if (w.detail > 0) {
      rope(w, [middle - 2, top - 0.7, z], [middle + 2 * chanceAt(z, 1, 88), top - 0.8, z + 2], 0.4 + 0.4 * chanceAt(z, 2, 88), PAINTS.black(OPEN), { thick: 0.04 });
    }
  }
  for (let index = 0; index < 4; index += 1) {
    const x = middle - 1 + index * 0.56;
    patch(w, plane([x, 0, back + 5.2], [1, 0]), [0, 0.42, top - 1.9 + 0.3 * (index % 2), top - 0.9], look("cloth", [[0.44, 0.1, 0.12], [0.2, 0.24, 0.34], [0.5, 0.16, 0.14], [0.26, 0.28, 0.34]][index], OPEN));
  }
  shine.push(ceilingLamp(w, [middle + 0.4, top - 0.8, back + 3.6], [0.24, 1.8], [0.66, 0.82, 1], { open: OPEN }));
  shine.push(ceilingLamp(w, [middle + 0.4, top - 0.8, back + 11.6], [0.24, 1.8], [0.66, 0.82, 1], { open: OPEN }));
  return shine;
}

// A small dark window with a lattice in its upper third and a wooden head, on a plane.
function latticeWindow(w, on, [from, to, low, high]) {
  const wood = look("wood", [0.26, 0.2, 0.15], OPEN);
  patch(w, on, [from, to, low, high], look("glass", [0.08, 0.1, 0.09], OPEN), 0.03);
  patch(w, on, [from, to, high - 0.55, high], look("lattice", [0.3, 0.25, 0.2], OPEN), 0.07);
  for (const u of [from, (from + to) / 2, to]) {
    lump(w, on, [u - 0.05, u + 0.05, low, high], 0.02, 0.1, wood);
  }
  lump(w, on, [from, to, high - 0.6, high - 0.52], 0.02, 0.1, wood);
  lump(w, on, [from - 0.14, to + 0.14, low - 0.12, low], 0, 0.16, wood);
  lump(w, on, [from - 0.1, to + 0.1, high, high + 0.16], 0, 0.16, wood);
  lump(w, on, [from - 0.2, to + 0.2, high + 0.16, high + 0.3], 0, 0.26, wood);
}

// The barred arch in the east: teal plaster in a steel frame, bars, and a short tunnel of
// brick through which one sees into the kitchen.
function buildBarredArch(w, on) {
  const { back, bars, right } = TEAL_PASSAGE;
  const floor = HIGHS.teal;
  const [from, to] = [bars[0] - back, bars[1] - back];
  const at = (from + to) / 2;
  const half = (to - from) / 2;
  const spring = floor + 1.75;
  const teal = look("plaster", [0.5, 0.64, 0.6], OPEN);
  archWall(w, on, [from - 0.5, to + 0.5, floor, floor + 4.2], { at, half, spring }, teal, { deep: 1.01, side: look("brick", [0.5, 0.52, 0.44], OPEN) });
  slab(w, right, right + 1, bars[0], bars[1], floor + 0.001, look("squares", [0.36, 0.5, 0.51], OPEN));
  const black = PAINTS.black(OPEN);
  const count = [9, 15, 22][w.detail];
  for (let index = 1; index < count; index += 1) {
    const u = -half + (2 * half * index) / count;
    w.bar(on(at + u, spring + 0.1, -0.2), on(at + u, spring + Math.sqrt(Math.max(half * half - u * u, 0)), -0.2), 0.035, 0.035, black);
  }
  w.bar(on(from, spring + 0.1, -0.2), on(to, spring + 0.1, -0.2), 0.07, 0.07, black);
  // One leaf of the gate below stands open, the other is shut.
  for (let index = 0; index <= [4, 6, 9][w.detail]; index += 1) {
    const share = index / [4, 6, 9][w.detail];
    w.bar(on(at + 0.1 + share * (half - 0.16), floor + 0.06, -0.2), on(at + 0.1 + share * (half - 0.16), spring + 0.1, -0.2), 0.035, 0.035, black);
    w.bar(on(from + 0.06, floor + 0.06, -0.24 - share * 0.72), on(from + 0.06, spring, -0.24 - share * 0.72), 0.035, 0.035, black);
  }
  bareBrick(w, on, [to + 0.1, floor + 1.4], [0.32, 1], 391, OPEN);
  bareBrick(w, on, [from - 0.16, floor + 2.6], [0.3, 0.8], 392, OPEN);
  const steel = look("steel", [0.4, 0.46, 0.47], OPEN);
  for (const u of [from - 0.7, to + 0.7]) {
    lump(w, on, [u - 0.24, u + 0.24, floor, floor + 4.6], 0, 0.5, steel);
  }
  lump(w, on, [from - 0.94, to + 0.94, floor + 4.1, floor + 4.6], 0, 0.52, steel);
  return [wallLamp(w, on, [at, floor + 3.9], [0.6, 1, 0.94], { long: 1.8, open: OPEN, size: 2.4 })];
}

// The teal passage, from the steps to the porch of the big hall.
export function buildTealPassage(w) {
  const shine = [];
  const { left, right, back, front, top, steps, middle, bars } = TEAL_PASSAGE;
  const [high, floor] = [HIGHS.road, HIGHS.teal];
  const walls = wallsOf(TEAL_PASSAGE);
  const [wide, long] = [walls.wide, walls.deep];
  const plaster = look("plaster", [0.52, 0.57, 0.51], OPEN);
  const dark = look("concrete", [0.2, 0.22, 0.22], OPEN);
  edgedStairs(w, [middle, high, back], [middle, floor, steps], wide, 5, look("stone", [0.42, 0.47, 0.46], OPEN));
  slab(w, left, right, steps, front, floor, look("squares", [0.36, 0.5, 0.51], OPEN));
  slab(w, left, right, back, front, top, dark);
  // The wall over the opening to the blue passage, which is a little wider and higher.
  patch(w, plane([ROAD.left - 0.4, 0, back - 0.002], [1, 0]), [0, wide + 0.8, floor + 5.2, BLUE_PASSAGE.top], dark);
  for (const x of [left - 0.2, right + 0.2]) {
    w.box([x, (high + BLUE_PASSAGE.top) / 2, back - 0.05], [0.44, BLUE_PASSAGE.top - high, 0.1], plaster);
  }
  // East, from the steps to the hall: a wall, the barred arch, and three small windows.
  const east = walls.east;
  patch(w, east, [0, bars[0] - back - 0.5, floor, top], plaster);
  patch(w, east, [bars[0] - back - 0.5, bars[1] - back + 0.5, floor + 4.2, top], plaster);
  patch(w, east, [bars[1] - back + 0.5, long, floor, top], plaster);
  shine.push(...buildBarredArch(w, east));
  for (const [index, u] of [8.6, 10.2, 11.8].entries()) {
    latticeWindow(w, east, [u - 0.4, u + 0.4, floor + 1, floor + 2.7]);
    bareBrick(w, east, [u + 0.75, floor + 1.7 - 0.5 * (index % 2)], [0.4, 0.8], 394 + index, OPEN);
    bareBrick(w, east, [u - 0.2, floor + 3.5], [0.8, 0.3], 398 + index, OPEN);
  }
  bareBrick(w, east, [9.6, floor + 0.4], [1.3, 0.34], 402, OPEN);
  // A carved stone bracket with tiles over it, between the windows.
  lump(w, east, [10.6, 11.4, floor + 3, floor + 4], 0, 0.5, look("relief", [0.52, 0.46, 0.34], OPEN));
  lump(w, east, [10.5, 11.5, floor + 4, floor + 4.16], 0, 0.58, look("stone", [0.5, 0.45, 0.35], OPEN));
  lump(w, east, [10.6, 11.4, floor + 4.16, top], 0, 0.5, MOSAIC);
  // West: a column, a shutter, plaster with brick, crates.
  const west = walls.west;
  patch(w, west, [0, long, floor, top], plaster);
  shutter(w, west, [5.4, 9, floor + 0.3, floor + 3], look("container", [0.7, 0.75, 0.74], OPEN), { d: 0.14 });
  lump(w, west, [5.2, 9.2, floor, floor + 0.3], 0, 0.3, PAINTS.steel(OPEN));
  latticeWindow(w, west, [2.6, 3.6, floor + 1, floor + 2.8]);
  bareBrick(w, west, [1.8, floor + 1.4], [0.6, 1], 404, OPEN);
  bareBrick(w, west, [4.3, floor + 2.9], [0.5, 0.7], 405, OPEN);
  crate(w, [left + 0.7, floor, -0.9], [0.9, 0.8, 1.4], look("steel", [0.3, 0.2, 0.12], OPEN), 0.05);
  // Columns, plants, and the rails of the steps.
  for (const [x, z] of [[right - 0.42, bars[1] + 1.1], [left + 0.42, steps + 0.4], [left + 0.42, -2.6]]) {
    roundColumn(w, [x, floor, z], 3.6, OPEN, { radius: 0.3, block: 1.3, paint: plaster });
  }
  tub(w, [right - 0.9, floor, -2.9], 0.52, "climber", 6, OPEN);
  tub(w, [right - 0.7, floor, 0.1], 0.4, "ferns", 7, OPEN);
  tub(w, [left + 0.9, floor, -3.6], 0.44, "tree", 8, OPEN);
  const yellow = look("steel", [0.7, 0.58, 0.22], OPEN);
  for (const x of [left + 1, right - 1]) {
    bowRail(w, [[x, high, back - 0.1], [x, floor, steps], [x, floor, steps + 0.6]], yellow);
  }
  // The red and white banner over the way, a white tube, and the bar with blue lamps.
  const banner = plane([right - 0.6, 0, -9.4], [-1, 0]);
  const red = look("cloth", [0.62, 0.06, 0.1], OPEN);
  const white = look("cloth", [0.86, 0.82, 0.82], OPEN);
  const bannerWide = wide - 1.2;
  w.quad(banner(0.9, floor + 4, 0), banner(bannerWide - 0.9, floor + 4, 0), banner(bannerWide, floor + 4.9, 0), banner(0, floor + 4.9, 0), red, [[0, 0], [5, 0], [5, 0.9], [0, 0.9]]);
  for (const [one, two] of [[2.4, 3], [3.6, 3], [4.6, 5.4]]) {
    w.quad(banner(one, floor + 4.74, 0.03), banner(one + 0.24, floor + 4.74, 0.03), banner(two + 0.24, floor + 4.12, 0.03), banner(two, floor + 4.12, 0.03), white);
    w.quad(banner(one, floor + 4.74, -0.03), banner(one + 0.24, floor + 4.74, -0.03), banner(two + 0.24, floor + 4.12, -0.03), banner(two, floor + 4.12, -0.03), white);
  }
  const bar = plane([right - 1.6, 0, 0.3], [-1, 0]);
  for (const hand of [-1, 1]) {
    lump(w, (u, v, d = 0) => {
      return bar(u, v, d * hand);
    }, [0, 4.6, floor + 3.9, floor + 4.3], 0, 0.06, look("steel", [0.14, 0.24, 0.42], OPEN));
  }
  for (let index = 0; index < [0, 11, 22][w.detail]; index += 1) {
    lump(w, bar, [0.2 + (4.3 * index) / [1, 11, 22][w.detail], 0.34 + (4.3 * index) / [1, 11, 22][w.detail], floor + 4 + 0.13 * (index % 2), floor + 4.08 + 0.13 * (index % 2)], 0.06, 0.08, look("lamp", [0.34, 0.6, 1], 0.5));
  }
  for (const u of [0.4, 4.2]) {
    w.bar(bar(u, floor + 4.3), bar(u, top), 0.04, 0.04, PAINTS.black(OPEN));
  }
  shine.push(ceilingLamp(w, [right - 1.8, floor + 4.9, -7], [0.2, 2.2], [0.8, 1, 0.98], { open: OPEN }));
  // Bent ducts and pipes under the ceiling.
  const zinc = look("steel", [0.44, 0.48, 0.46], OPEN);
  duct(w, [[left + 1.2, top - 0.6, back], [left + 1.2, top - 0.6, -8], [left + 3, top - 0.6, -6.4], [left + 3, top - 0.6, front]], 0.32, zinc);
  duct(w, [[left + 2.4, top - 0.5, back], [left + 2.4, top - 0.5, -9], [right - 1.2, top - 0.5, -5.4], [right - 1.2, top - 0.5, front]], 0.22, zinc);
  pipes(w, [[middle + 0.8, top - 0.25, back], [middle + 0.8, top - 0.25, front]], 3, 0.07, zinc, [0.7, 0, 0]);
  for (const z of [-10, -4.4, -0.6]) {
    girder(w, [left, top - 0.2, z], [right, top - 0.2, z], 0.34, PAINTS.dark(OPEN));
  }
  // A small round grating in the floor by the steps, and a poster by the shutter.
  signOn(w, west, [9.6, 10.6, floor + 1.5, floor + 2.5], 0.03, "poster", [0.5, 0.46, 0.4], OPEN);
  w.turned([middle, floor, steps + 1.4], [0, 1, 0], [[0.004, 0.5], [0.014, 0.44], [0.014, 0.02]], [8, 12, 20][w.detail], PAINTS.grate(OPEN), { sheetAt: ([x, , z]) => {
    return [x, z];
  } });
  shine.push([middle, floor + 2, front - 0.6, 5, 0.9, 0.92, 0.84, 0.16]);
  return shine;
}

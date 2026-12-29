// Explore: the tall shaft between the Hangar and the upper hall in the Tower of Destiny 2:
// two flights of open steps with red rails, a grating between them, blue grey walls with
// padded plates, strip lamps under the ceiling, and beside the steps a deep gutter with
// steel cylinders and red pipes in an orange glow.
import { RISES, SHAFT } from "./tower-two-climb-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, crate, holed, look, lump, patch, pipes, plane, rope, sail, slab } from "./tower-two-parts.js";
import { flight, gratedFloor, tubeRail } from "./tower-two-climb-parts.js";

const IN = 0.1;
const { left, right, back, front, top, gutter, edge, landing } = SHAFT;
const LOW = RISES.hangar;
const PLATE = look("plates", [0.4, 0.5, 0.6], IN);
const SLATE = look("plates", [0.29, 0.38, 0.47], IN);
const PAD = look("quilt", [0.46, 0.55, 0.63], IN);
const DARK = look("steel", [0.17, 0.2, 0.24], IN);
const STEEL = look("steel", [0.36, 0.42, 0.49], IN);
const RAIL = look("steel", [0.7, 0.13, 0.16], IN);
const RED_PIPE = look("steel", [0.36, 0.06, 0.07], IN);

// The walls, the ceiling and the floors under and between the steps.
function shell(w) {
  slab(w, landing, right, back, front, LOW, look("tread", [0.22, 0.23, 0.26], IN));
  slab(w, left, landing, back, front, RISES.landing, look("deck", [0.3, 0.33, 0.37], IN));
  slab(w, left, right, back, front, top, look("concrete", [0.16, 0.18, 0.21], 0.03));
  // The south wall, seen on the left by one who climbs.
  const south = plane([right, 0, front], [-1, 0]);
  const long = right - left;
  patch(w, south, [0, long, LOW, top], SLATE);
  // Behind the landing, and the step down to the gutter's floor.
  const end = plane([left, 0, front], [0, -1]);
  patch(w, end, [0, front - back, RISES.landing, top], SLATE);
  patch(w, plane([landing, 0, back], [0, 1]), [0, front - back, LOW, RISES.landing], DARK);
  // The north wall ends at the landing, where the hall goes on.
  const north = plane([landing, 0, back], [1, 0]);
  patch(w, north, [0, right - landing, LOW, top], look("plates", [0.31, 0.29, 0.28], IN));
  return { south, end, north };
}

// The south wall: a thick ledge over a lit groove that climbs with the steps, plates and
// padded plates over it, and posts.
function southSide(w, south, shine) {
  const warm = [1, 0.88, 0.64];
  for (const [from, to, y] of [[0.12, 4.2, -9.6], [4.6, 8.8, -8.2], [9.2, 13.6, -6.6], [14, 19.6, -5]]) {
    lump(w, south, [from, to, y, y + 3], 0, 0.62, PLATE);
    lump(w, south, [from, to, y + 3, y + 3.16], 0, 0.72, STEEL);
    lump(w, south, [from + 0.5, to - 0.5, y - 0.1, y - 0.03], 0.1, 0.24, look("lamp", warm, 0.5));
    shine.push([...south((from + to) / 2, y - 0.2, 0.5), 2.6, ...warm, 0.14]);
    lump(w, south, [from, to, y - 1.5, y - 1.3], 0, 0.2, STEEL);
  }
  // Padded plates higher up, with pictures worn off them.
  for (const [from, to, low, high] of [[5, 8.6, -4.9, -1.4], [15, 18.4, -1.7, 0.1], [21, 25, -8.2, -2]]) {
    lump(w, south, [from, to, low, high], 0, 0.24, PAD);
  }
  for (const u of [0.3, 4.4, 9, 13.8, 20]) {
    lump(w, south, [u - 0.2, u + 0.2, LOW, top], 0, 0.8, STEEL);
  }
  for (const [u, v] of [[1.4, -8.4], [2.3, -8.4], [10.6, -5.2]]) {
    lump(w, south, [u, u + 0.5, v, v + 0.8], 0.62, 0.66, look("steel", [0.62, 0.7, 0.76], IN));
  }
}

// The gutter beside the steps: two big cylinders, red pipes with white bands, a bent pipe
// in the glow, and a tall dark frame with a brace where it ends.
function northSide(w, north, shine) {
  const sides = [10, 16, 26][w.detail];
  const shiny = look("steel", [0.44, 0.44, 0.45], IN);
  for (const [x, z, radius] of [[80.6, 1.7, 1.05], [77.3, 1.3, 0.82]]) {
    w.turned([x, LOW, z], [0, 1, 0], [[0, radius * 1.2], [0.5, radius * 1.2], [0.52, radius], [5.6, radius], [5.62, radius * 1.05], [5.9, radius * 1.05], [5.92, radius], [top - LOW - 1.2, radius], [top - LOW - 1.2, radius * 1.24], [top - LOW, radius * 1.24]], sides, shiny);
  }
  for (const [u, high] of [[8.7, 6], [5, 5]]) {
    lump(w, north, [u, u + 2.4, -9, -9 + high], 0, 0.12, look("quilt", [0.36, 0.33, 0.31], IN));
  }
  const pipe = [6, 9, 13][w.detail];
  // They come out of the gutter's floor, rise beside the grating and run on to the landing.
  for (const [z, lift] of [[3.7, 0], [3.1, 0.5]]) {
    const line = [[84.4, LOW, z], [84.4, LOW + 1.1 + lift, z], [83.4, RISES.grate - 0.1 + lift, z], [79.4, RISES.grate - 0.1 + lift, z], [76, RISES.grate + 1.7 + lift, z], [74.1, RISES.grate + 1.7 + lift, z]];
    w.pipe(line, 0.24, RED_PIPE, pipe);
    for (const share of [0.2, 0.5, 0.8]) {
      const way = add(line[3], line[2], -1);
      w.turned(add(line[2], way, share), way, [[0, 0.27], [0.24, 0.27]], pipe, look("steel", [0.56, 0.54, 0.54], IN));
    }
  }
  const glow = [1, 0.36, 0.12];
  w.pipe([[79, LOW, 2.4], [79, RISES.grate + 1.2, 2.4], [78.7, RISES.grate + 1.6, 1.9], [78.4, RISES.grate + 1.7, 0.2]], 0.34, look("steel", [0.72, 0.2, 0.08], IN), pipe);
  w.box([79, RISES.grate + 2.6, 0.3], [0.8, 0.3, 0.3], look("lamp", glow, 0.95));
  shine.push([79, RISES.grate + 2.5, 0.7, 5, ...glow, 0.7], [77, RISES.grate + 0.4, 2.8, 3, ...glow, 0.4]);
  // The dark frame where the gutter ends, with its door of steel.
  const on = plane([landing + 1, 0, gutter - 0.4], [0, -1]);
  lump(w, on, [0, gutter - 0.6, RISES.landing - 1, top], -0.2, 0.1, look("panel", [0.16, 0.21, 0.24], IN));
  for (const u of [0.2, gutter - 0.8]) {
    lump(w, on, [u - 0.16, u + 0.16, RISES.landing - 1, top], 0.1, 0.34, STEEL);
  }
  w.bar(on(0.3, -7.8, 0.2), on(gutter - 0.9, -4, 0.2), 0.3, 0.2, STEEL);
  w.bar(on(0.3, -3.8, 0.2), on(gutter - 0.9, -3.8, 0.2), 0.3, 0.2, STEEL);
  // The pale sheet over something round at the mouth of the gutter.
  sail(w, [[87.4, LOW + 0.1, 1], [87.4, LOW + 0.1, 4], [84.9, LOW + 0.1, 4], [84.9, LOW + 0.1, 1]], -1.5, look("quilt", [0.62, 0.6, 0.64], IN));
}

// What stands on the landing: blue bottles in a rack, plates on the wall, stripes.
function landingThings(w, end, shine) {
  for (const [from, to] of [[1, 4.2], [5, 8.2]]) {
    lump(w, end, [from, to, -7.6, -2.8], 0, 0.2, PAD);
  }
  lump(w, end, [0, front - back, -2.6, -2.1], 0, 0.5, STEEL);
  lump(w, end, [8.6, 9.2, RISES.landing, top], 0, 0.6, STEEL);
  const blue = look("steel", [0.2, 0.42, 0.62], IN);
  for (let index = 0; index < 5; index += 1) {
    w.turned([63.4 + index * 0.56, RISES.landing, 9.6], [0, 1, 0], [[0, 0.24], [1.3, 0.24], [1.5, 0.12], [1.52, 0.16], [1.66, 0.16], [1.67, 0.01]], [7, 9, 13][w.detail], blue);
  }
  for (const v of [0.7, 1.9]) {
    w.box([64.5, RISES.landing + v, 9.2], [3.2, 0.08, 0.08], STEEL);
  }
  for (const x of [62.9, 66.1]) {
    w.box([x, RISES.landing + 1.1, 9.4], [0.1, 2.2, 0.9], STEEL, "bottom");
  }
  w.box([64.5, RISES.landing + 2.2, 9.4], [3.3, 0.1, 1], STEEL);
  crate(w, [63.2, RISES.landing, 6.6], [1, 1.1, 1.8], look("steel", [0.3, 0.38, 0.46], IN), 0);
  shine.push([64.4, RISES.landing + 2.9, 9.4, 3, 0.5, 0.78, 1, 0.2]);
  // Dark plates with a frame of white lines and slanted bars on the floor.
  const y = RISES.landing + 0.02;
  const white = look("steel", [0.6, 0.62, 0.64], IN);
  slab(w, 69.6, 73.6, 0.6, 5.6, y, look("deck", [0.2, 0.22, 0.25], IN));
  for (const box of [[69.5, 69.62, 0.5, 5.7], [73.6, 73.72, 0.5, 5.7], [69.62, 73.6, 0.5, 0.62], [69.62, 73.6, 5.58, 5.7]]) {
    slab(w, ...box, y + 0.012, white);
  }
  for (let index = 0; index < 6; index += 1) {
    const z = 0.9 + index * 0.74;
    w.quad([69.8, y + 0.012, z + 0.8], [73.4, y + 0.012, z + 0.1], [73.4, y + 0.012, z - 0.12], [69.8, y + 0.012, z + 0.58], white);
  }
  // Beams across the floor, as in a frame of plates.
  for (const z of [6.4, 8.4]) {
    slab(w, left, landing, z - 0.07, z + 0.07, y, STEEL);
  }
}

// Strip lamps across the shaft under a frame of dark steel, with cables.
function ceiling(w, shine) {
  const cold = [0.82, 0.93, 1];
  for (let index = 0; index < 7; index += 1) {
    const x = right - 1.6 - index * 3.7;
    w.box([x, top - 0.3, front / 2], [0.4, 0.6, front], DARK, "top");
    if (index > 0) {
      const y = -1 - 0.35 * chanceAt(index, 2, 611);
      const z = 6.4 + 1.6 * (chanceAt(index, 1, 611) - 0.5);
      w.box([x + 1.7, y, z], [0.16, 0.08, 4.2], look("lamp", cold, 0.86), "top");
      w.box([x + 1.7, y + 0.09, z], [0.3, 0.1, 4.4], DARK, "bottom");
      shine.push([x + 1.7, y - 0.1, z, 3, ...cold, 0.4]);
      for (const side of [-1.8, 1.8]) {
        w.bar([x + 1.7, y, z + side], [x + 1.7, top, z + side], 0.05, 0.05, DARK);
      }
    }
  }
  for (const z of [2.4, 9.2]) {
    w.box([(left + right) / 2, top - 0.9, z], [right - left, 0.3, 0.3], DARK);
  }
  pipes(w, [[right, top - 1.3, 8.6], [left + 0.4, top - 1.3, 8.6]], 2, 0.16, STEEL, [0, 0, 1]);
  for (const [from, to, sag] of [[[86, 0, 2], [79, -0.2, 8], 1.2], [[80, 0, 9], [70, -0.2, 3], 1.4], [[72, 0, 1], [64, 0, 8], 1.2]]) {
    rope(w, from, to, sag, PAINTS.black(IN), { thick: 0.07 });
  }
}

// All of the shaft.
export function buildShaft(w) {
  const shine = [];
  const { south, end, north } = shell(w);
  southSide(w, south, shine);
  northSide(w, north, shine);
  landingThings(w, end, shine);
  ceiling(w, shine);
  // The two flights, and the level grating between them with red and white edges.
  const [middle, wide] = [(gutter + edge) / 2, edge - gutter];
  const { lower, upper } = SHAFT;
  flight(w, [lower[0], RISES.grate, middle], [1, 0], { long: lower[1] - lower[0], wide, drop: RISES.grate - LOW, count: 11 });
  flight(w, [upper[0], RISES.landing, middle], [1, 0], { long: upper[1] - upper[0], wide, drop: RISES.landing - RISES.grate, count: 12 });
  gratedFloor(w, [upper[1], lower[0], gutter, edge], RISES.grate, 1.5, IN);
  for (const z of [gutter, edge]) {
    w.box([(upper[1] + lower[0]) / 2, RISES.grate - 0.13, z], [lower[0] - upper[1], 0.24, 0.12], STEEL);
    const inside = z + 0.14 * Math.sign(middle - z);
    slab(w, upper[1], lower[0], inside - 0.12, inside + 0.12, RISES.grate + 0.04, look("barrier", [0.66, 0.1, 0.12], IN));
    tubeRail(w, [lower[1] - 0.1, LOW, z], [lower[0], RISES.grate, z], RAIL);
    tubeRail(w, [lower[0], RISES.grate, z], [upper[1], RISES.grate, z], RAIL);
    tubeRail(w, [upper[1], RISES.grate, z], [upper[0], RISES.landing, z], RAIL);
  }
  tubeRail(w, [landing - 0.05, RISES.landing, gutter], [landing - 0.05, RISES.landing, 0.4], RAIL);
  // Under the grating: posts and a brace, in the dark.
  for (const x of [upper[1] + 0.3, lower[0] - 0.3]) {
    for (const z of [gutter + 0.3, edge - 0.3]) {
      w.bar([x, LOW, z], [x, RISES.grate - 0.02, z], 0.2, 0.2, DARK);
    }
  }
  return shine;
}

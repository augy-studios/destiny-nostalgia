// Explore: the upper hall on the way from the Hangar to the Courtyard in the Tower of
// Destiny 2: a dark road with yellow lines between shelves of big rings and lit bays, a red
// wall with the sign to the Hangar, a hanging box full of plants, and at its north end a
// yard with a balcony of gratings, open to the mountains.
import { LOFT, RISES, TEAL, YARD_LOFT } from "./tower-two-climb-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, girder, holed, ivy, look, lump, patch, pipes, plane, rack, rope, signOn, slab } from "./tower-two-parts.js";
import { banner, bentBeam } from "./tower-two-hangar-parts.js";
import { face, flight, gratedFloor, stepLamps, tubeRail, wallPipes } from "./tower-two-climb-parts.js";

const IN = 0.12;
const FLOOR = RISES.loft;
const { left, right, back, bays, shelf, steps, stairs, top } = LOFT;
const YARD = YARD_LOFT;
const CAST = look("concrete", [0.44, 0.44, 0.47], IN);
const PALE = look("concrete", [0.58, 0.58, 0.63], 0.4);
const DARK = look("steel", [0.17, 0.17, 0.19], IN);
const STEEL = look("steel", [0.4, 0.41, 0.44], IN);
const RED = look("plates", [0.56, 0.1, 0.1], IN);
const GOLD = look("steel", [0.6, 0.45, 0.12], 0.2);
const ORANGE = look("steel", [0.78, 0.27, 0.1], IN);
const RAIL = look("steel", [0.68, 0.12, 0.13], IN);
const BLACK = PAINTS.black(IN);
const ROOF = look("concrete", [0.2, 0.2, 0.22], 0.05);
// The opening to the mountains: narrower at its top, where ivy hangs over it.
export const BALCONY_GATE = { low: [60.2, 77.8], top: [63, 75], high: -0.5 };

// The steps up from the shaft, lit red from below, with floor beside them.
function lowSteps(w, shine) {
  const [from, to] = stairs;
  const middle = (from + to) / 2;
  flight(w, [middle, FLOOR, steps], [0, 1], { long: -steps, wide: to - from, drop: FLOOR - RISES.landing, count: 6 });
  slab(w, left, right, steps, 0, RISES.landing + 0.004, look("deck", [0.2, 0.19, 0.2], IN));
  const riser = plane([left, 0, steps], [1, 0]);
  patch(w, riser, [0, right - left, RISES.landing, FLOOR], look("steel", [0.34, 0.12, 0.1], IN));
  for (const x of [66, 70]) {
    lump(w, riser, [x - left - 0.7, x - left + 0.7, RISES.landing + 0.3, RISES.landing + 0.4], 0, 0.1, look("lamp", [1, 0.3, 0.14], 0.9));
    shine.push([x, RISES.landing + 0.4, steps + 0.6, 2.4, 1, 0.26, 0.12, 0.5]);
  }
  for (const x of [from, to]) {
    tubeRail(w, [x, RISES.landing, -0.05], [x, FLOOR, steps], RAIL);
  }
  tubeRail(w, [left + 0.1, FLOOR, steps - 0.1], [from, FLOOR, steps - 0.1], RAIL);
  tubeRail(w, [to, FLOOR, steps - 0.1], [right - 0.1, FLOOR, steps - 0.1], RAIL);
  // Black bottles and chests with a crest at the foot of the red wall.
  for (let index = 0; index < 6; index += 1) {
    barrel(w, [right - 0.5 - 0.62 * (index % 2), RISES.landing, 0.9 + index * 0.55], 0.27, 1.25, BLACK);
  }
  w.box([right - 0.56, RISES.landing + 0.5, -1.3], [0.9, 1, 1.7], look("steel", [0.22, 0.23, 0.26], IN), "bottom");
}

// The road with its yellow lines, and the plates before the bays.
function road(w) {
  slab(w, left, right, back, steps, FLOOR, look("deck", [0.27, 0.27, 0.29], IN));
  slab(w, YARD.left, YARD.right, YARD.balcony, back, FLOOR, look("deck", [0.3, 0.31, 0.33], 0.3));
  slab(w, bays.left, bays.right, bays.back, bays.front, FLOOR, look("tread", [0.3, 0.29, 0.28], IN));
  const line = FLOOR + 0.02;
  const yellow = look("steel", [0.74, 0.55, 0.14], 0.2);
  const white = look("steel", [0.62, 0.62, 0.62], IN);
  for (const x of [left + 1.7, right - 2.5]) {
    slab(w, x - 0.06, x + 0.06, YARD.balcony + 0.4, steps - 0.6, line, yellow);
  }
  // The arrow beside the eastern line.
  w.quad([right - 2.1, line, -10.4], [right - 1.3, line, -10.4], [right - 1.7, line, -11.3], [right - 1.7, line, -11.3], yellow);
  // A frame of white dashes round the plates.
  slab(w, right - 0.7, right - 0.54, bays.back, bays.front, line, white);
  for (const z of [bays.back + 0.1, bays.front - 0.1]) {
    slab(w, right - 0.54, bays.right, z - 0.08, z + 0.08, line, white);
  }
  for (let index = 0; index < 5; index += 1) {
    const z = back - 4 + index * 3.4;
    slab(w, left + 3.4, left + 4.6, z, z + 0.5, line, look("grate", [0.34, 0.34, 0.36], IN));
  }
}

// The west side: a deep shelf on three levels with big black and orange rings.
function shelves(w, shine) {
  const [near, far] = [-4.4, -18.6];
  const wall = plane([left, 0, 0], [0, -1]);
  const high = -2.9;
  holed(w, wall, [0, -back, FLOOR, top], [[-near, -far, FLOOR, high]], CAST, { deep: left - shelf, side: DARK });
  patch(w, wall, [-near, -far, FLOOR, high], look("panel", [0.18, 0.17, 0.17], IN), shelf - left);
  lump(w, wall, [-near - 0.3, -far + 0.3, high, high + 0.5], 0, 0.3, STEEL);
  lump(w, wall, [0.2, 3.9, -4, -0.6], 0, 0.22, look("plates", [0.36, 0.4, 0.45], IN));
  lump(w, wall, [5.4, 11, -2, 0], 0, 0.2, look("quilt", [0.34, 0.34, 0.37], IN));
  const bay = 3.55;
  const sides = [7, 11, 17][w.detail];
  for (let part = 0; part <= 4; part += 1) {
    const z = near - part * bay;
    for (const x of [left - 0.1, shelf + 0.2]) {
      w.box([x, (FLOOR + high) / 2, Math.max(Math.min(z, near - 0.1), far + 0.1)], [0.16, high - FLOOR, 0.16], look("steel", [0.42, 0.13, 0.1], IN));
    }
    if (part === 4) {
      continue;
    }
    for (let level = 0; level < 3; level += 1) {
      const y = FLOOR + 0.3 + level * 1.36;
      w.box([(left + shelf) / 2, y, z - bay / 2], [left - shelf - 0.1, 0.1, bay - 0.16], STEEL);
      for (let index = 0; index < 3; index += 1) {
        if (chanceAt(index, part * 3 + level, 621) < 0.16) {
          continue;
        }
        const paint = [BLACK, ORANGE, BLACK, look("steel", [0.36, 0.3, 0.28], IN)][Math.floor(chanceAt(index, part * 3 + level, 622) * 3.99)];
        const at = [shelf + 0.5, y + 0.62, z - 0.62 - index * 1.14];
        w.turned(at, [1, 0, 0], [[0, 0.3], [0, 0.44], [0.12, 0.55], [0.5, 0.55], [0.62, 0.44], [0.62, 0.3], [0, 0.3]], sides, paint);
      }
    }
  }
  // Red boxes and bottles before it, as at the head of the steps.
  crate(w, [left + 0.7, FLOOR, -3.6], [1, 0.9, 1.4], RED, 0);
  crate(w, [left + 0.7, FLOOR, -19.2], [0.9, 1.2, 1.1], look("steel", [0.3, 0.3, 0.28], IN), 0.1);
  shine.push([left - 0.4, high - 0.3, -11.4, 1.6, 1, 0.5, 0.3, 0.3]);
}

// The east side: the red wall with the sign, and two lit bays with orange machines behind
// pillars of cast stone under a red beam.
function eastBays(w, shine) {
  const on = plane([right, 0, back], [0, 1]);
  const [low, high] = [bays.back - back, bays.front - back];
  holed(w, on, [0, -back, RISES.landing, top], [[low, high, FLOOR, bays.top]], CAST, { deep: 0.4, side: DARK });
  // The red wall by the steps, with its big pale sign.
  lump(w, on, [high + 0.1, -back, FLOOR - 1.36, 0], 0, 0.16, RED);
  signOn(w, on, [high + 1.1, high + 5.1, -5.6, -1.6], 0.18, "hangarWay", [0.56, 0.1, 0.1], IN);
  lump(w, on, [low, high, bays.top, bays.top + 1.7], 0, 0.3, RED);
  signOn(w, on, [low + 0.3, low + 1.7, bays.top + 0.15, bays.top + 1.55], 0.32, "letter", [0.56, 0.1, 0.1], IN);
  lump(w, on, [low - 0.2, high + 0.2, bays.top + 1.7, bays.top + 2.1], 0, 0.6, STEEL);
  for (const u of [low, (low + high) / 2, high]) {
    lump(w, on, [u - 0.55, u + 0.55, FLOOR, bays.top], -1, 0.2, PALE);
  }
  // Each bay: walls, a ceiling, a letter on the wall, warm lamps, machines on frames.
  const inside = look("concrete", [0.46, 0.4, 0.33], IN);
  patch(w, plane([bays.right, 0, bays.back], [0, 1]), [0, bays.front - bays.back, FLOOR, bays.top], inside);
  patch(w, plane([bays.left, 0, bays.back], [1, 0]), [0, bays.right - bays.left, FLOOR, bays.top], inside);
  patch(w, plane([bays.right, 0, bays.front], [-1, 0]), [0, bays.right - bays.left, FLOOR, bays.top], inside);
  slab(w, bays.left, bays.right, bays.back, bays.front, bays.top, ROOF);
  signOn(w, plane([bays.left, 0, bays.back], [1, 0]), [1.4, 4, FLOOR + 0.8, FLOOR + 3.4], 0.03, "letter", [0.46, 0.4, 0.33], IN);
  const warm = [1, 0.66, 0.36];
  const round = [7, 11, 17][w.detail];
  for (const z of [-9.6, -15.8]) {
    w.box([77.4, bays.top - 0.2, z], [2.2, 0.1, 0.24], look("lamp", warm, 0.9), "top");
    shine.push([77.4, bays.top - 0.4, z, 2.6, ...warm, 0.5]);
    // A round orange tank on a frame, and a red gate on two posts.
    w.turned([76, FLOOR + 1.4, z + 0.4], [1, 0, 0.1], [[0, 0.02], [0.06, 0.5], [0.4, 0.68], [2.1, 0.68], [2.5, 0.46], [2.9, 0.4], [2.92, 0.02]], round, ORANGE);
    for (const x of [76.4, 78.4]) {
      w.box([x, FLOOR + 0.4, z + 0.5], [0.24, 0.8, 1.2], DARK, "bottom");
    }
    for (const x of [79.2, 80.6]) {
      w.bar([x, FLOOR, z - 1.6], [x, FLOOR + 2.9, z - 1.6], 0.2, 0.2, ORANGE);
    }
    w.bar([79, FLOOR + 2.8, z - 1.6], [80.9, FLOOR + 2.8, z - 1.6], 0.2, 0.26, ORANGE, { hasEnds: true });
    w.bar([79.9, FLOOR + 2.7, z - 1.6], [79.9, FLOOR + 1.6, z - 1.6], 0.06, 0.06, BLACK);
    w.box([79.9, FLOOR + 1.4, z - 1.6], [0.5, 0.5, 0.4], RED);
  }
  rack(w, [80.6, FLOOR, -7.6], [-1, 0], [1.8, 2.2], 631, IN);
  tubeRail(w, [right + 0.5, FLOOR, -7.2], [right + 0.5, FLOOR, -12], RAIL);
  tubeRail(w, [right + 0.5, FLOOR, -13.6], [right + 0.5, FLOOR, -15.4], RAIL);
  // Green cases, boxes and a cart at the end of the bays.
  const green = look("steel", [0.22, 0.36, 0.24], IN);
  crate(w, [right - 0.4, FLOOR, -19.6], [1.2, 0.8, 1.6], green, 0);
  crate(w, [right - 0.4, FLOOR + 0.8, -19.7], [0.9, 0.6, 1.1], PAINTS.wood(IN), 0.1);
  crate(w, [right + 1.6, FLOOR, -21], [1.8, 1.1, 1.2], look("steel", [0.5, 0.5, 0.54], 0.3), 0);
  crate(w, [right + 3.6, FLOOR, -21], [1.2, 1.6, 1.2], ORANGE, 0);
}

// Beams, the yellow crane, the hanging box with pipes under it and plants over its edge.
function ceilings(w, shine) {
  slab(w, left, right, back, 0, top, ROOF);
  slab(w, YARD.left, YARD.right, YARD.back, back, YARD.top, look("steel", [0.36, 0.37, 0.41], 0.3));
  patch(w, plane([left, 0, back], [1, 0]), [0, right - left, top, YARD.top], CAST);
  for (let index = 0; index < 5; index += 1) {
    girder(w, [left, top - 0.3, -1.2 - index * 4.2], [right, top - 0.3, -1.2 - index * 4.2], 0.56, DARK);
  }
  for (let index = 0; index < 5; index += 1) {
    girder(w, [YARD.left, YARD.top - 0.3, -23 - index * 4.6], [YARD.right, YARD.top - 0.3, -23 - index * 4.6], 0.56, STEEL);
  }
  // The box: dark, with red parts and pipes on its belly.
  const [from, to, low] = [-20.4, -11.6, -2.7];
  w.box([65.6, (low + top) / 2, (from + to) / 2], [6.6, top - low, to - from], look("panel", [0.2, 0.19, 0.19], IN), "top");
  w.box([65.6, low - 0.2, to - 1.6], [4.6, 0.5, 2.2], RED);
  pipes(w, [[63.2, low - 0.3, from + 0.6], [63.2, low - 0.3, to - 3.4], [67.8, low - 0.3, to - 3.4], [67.8, low - 0.3, from + 0.6]], 2, 0.2, STEEL, [0, 0, 1]);
  for (let index = 0; index < 4; index += 1) {
    w.turned([64 + index * 1.2, low - 0.4, from + 1.4], [0, 0, 1], [[0, 0.02], [0.02, 0.34], [2.6, 0.34], [2.62, 0.02]], [6, 9, 13][w.detail], [DARK, STEEL][index % 2]);
  }
  const leaf = look("leaf", [0.32, 0.44, 0.18], 0.4);
  ivy(w, [62.2, low + 0.35, from - 0.1], [69, low + 0.35, from - 0.1], 1.6, [0, 0, -1], leaf, 641, 1.8);
  ivy(w, [69, low + 0.2, from], [69, low + 0.2, from + 4], 1.2, [1, 0, 0], leaf, 642, 1.8);
  // The crane: a yellow lattice beam that runs out over the yard, and a second across it.
  const bay = [2.6, 1.6, 1.2][w.detail];
  w.truss([71.6, -1.3, -7], [71.6, -1.3, YARD.balcony - 4], { wide: 0.9, high: 0.7, bay, thick: 0.13, strut: 0.07, look: GOLD, sides: ["left right", "left right bottom", "left right bottom"][w.detail] });
  w.truss([64, -0.9, -31.4], [78.6, -0.9, -31.4], { wide: 0.9, high: 0.6, bay, thick: 0.13, strut: 0.07, look: GOLD, sides: "left right" });
  for (const z of [-9, -22, -30]) {
    w.bar([71.6, -1, z], [71.6, YARD.top - 0.4, z], 0.12, 0.12, GOLD);
  }
  bentBeam(w, [[73.4, -0.6, -4], [73.4, -1, -14], [76.6, -0.6, -24], [76.6, -0.6, -40]], 0.12, GOLD);
  // A part of a ship on a hook, against the light.
  const hook = [70, -1.4, -39.6];
  w.bar([hook[0], YARD.top - 0.5, hook[2]], hook, 0.05, 0.05, BLACK);
  w.box(add(hook, [0, -0.2, 0]), [2, 0.12, 0.4], STEEL);
  w.box(add(hook, [-0.3, -0.36, 0]), [1.2, 0.18, 0.5], STEEL);
  for (const side of [-0.8, 0.8]) {
    w.bar(hook, add(hook, [side, -0.18, 0]), 0.03, 0.03, BLACK);
  }
  // Lamps and cables.
  const cold = [0.86, 0.93, 1];
  for (const [x, y, z] of [[66, -0.3, -4], [72.6, -0.2, -8.4], [75.4, 0.5, -26], [64.6, 0.5, -26]]) {
    w.box([x, y, z], [1.3, 0.08, 0.2], look("lamp", cold, 0.8), "top");
    shine.push([x, y - 0.1, z, 1.8, ...cold, 0.4]);
  }
  for (const [one, two, sag] of [[[62.4, -0.4, -3], [73.6, -0.6, -6], 1.1], [[63, -0.4, -8], [73.6, -0.5, -10.6], 0.9], [[60, 0.4, -27], [78, 0.2, -25], 1.3]]) {
    rope(w, one, two, sag, BLACK, { thick: 0.06 });
  }
  for (const x of [64.4, 73.4, 75.2]) {
    w.box([x, -1.1, -22 - (x % 3)], [0.24, 0.3, 0.4], BLACK);
    w.box([x, -1.12, -22.22 - (x % 3)], [0.18, 0.2, 0.02], look("lamp", [1, 0.9, 0.7], 0.8));
  }
}

// The three walls of the yard: pale, with pipes, banners, plants in tubs under slanted
// buttresses, the number of the place, and the way up the teal stairs.
function yardWalls(w, shine) {
  // u runs from the south to the north on both.
  const west = plane([YARD.left, 0, back], [0, -1]);
  const east = plane([YARD.right, 0, YARD.back], [0, 1]);
  const long = back - YARD.back;
  const door = [back - TEAL.front, back - TEAL.back];
  const inner = 0.4;
  holed(w, west, [0, long, FLOOR, YARD.top], [[door[0], door[1], FLOOR, RISES.sill + 5]], PALE);
  patch(w, east, [0, long, FLOOR, YARD.top], PALE);
  patch(w, plane([left, 0, back], [-1, 0]), [0, left - YARD.left, FLOOR, YARD.top], PALE);
  patch(w, plane([YARD.right, 0, back], [-1, 0]), [0, YARD.right - right, FLOOR, YARD.top], PALE);
  // Below the way in: the stairs hide most of it.
  patch(w, west, [door[0], door[1], FLOOR, RISES.sill], DARK);
  // Smooth plates beside the way in, with a joint of bolts.
  lump(w, west, [door[1] + 0.1, door[1] + 2.6, FLOOR, YARD.top - 0.1], 0, inner, look("steel", [0.47, 0.47, 0.54], 0.3));
  lump(w, west, [door[1] + 2.6, door[1] + 2.9, FLOOR, YARD.top - 0.1], 0, inner + 0.3, DARK);
  // The wall south of the steps, stained by the light from above.
  lump(w, plane([left, 0, back], [-1, 0]), [0, left - YARD.left, FLOOR, YARD.top - 0.1], 0, 0.1, look("plaster", [0.4, 0.5, 0.48], IN));
  signOn(w, west, [door[1] + 0.5, door[1] + 1.4, -4.2, -3.3], inner + 0.02, "safety", [0.47, 0.47, 0.54], 0.3);
  // The buttresses lean in to a round fan each, with a tub and a lamp between them.
  const cast = look("concrete", [0.5, 0.49, 0.52], 0.3);
  const starts = [10.2, 13.4, 16.6];
  for (const u of starts) {
    for (const side of [0, 0.7]) {
      face(w, (one, two) => {
        return west(u + side, two, one);
      }, [[0, FLOOR], [1.5, FLOOR], [0.3, -2], [0, -2]], cast);
    }
    w.quad(west(u, FLOOR, 1.5), west(u + 0.7, FLOOR, 1.5), west(u + 0.7, -2, 0.3), west(u, -2, 0.3), cast);
  }
  for (const u of starts.slice(0, 2)) {
    const middle = u + 1.95;
    w.quad(west(u + 0.7, FLOOR, 1.1), west(u + 3.2, FLOOR, 1.1), west(u + 3.2, FLOOR + 1.9, 0.3), west(u + 0.7, FLOOR + 1.9, 0.3), look("concrete", [0.42, 0.42, 0.46], 0.3));
    fan(w, (one, two) => {
      return west(middle + one, FLOOR + 0.95 + two * 0.9, 0.74 - two * 0.38);
    }, 0.78);
    w.box(west(middle, FLOOR + 0.12, 1.4), [0.16, 0.14, 1], look("lamp", [1, 0.95, 0.8], 0.95), "bottom");
    shine.push([...west(middle, FLOOR + 0.2, 1.6), 1.8, 1, 0.92, 0.74, 0.5]);
  }
  for (const u of [9.6, 12.7, 15.9]) {
    tree(w, west(u, FLOOR, 1.7), u);
  }
  wallPipes(w, west, [[9.2, 0.2], [11, -0.6], [19.6, -0.6]], 2, 0.34, look("brass", [0.4, 0.32, 0.2], 0.3), { apart: [0, -0.9], d: 0.6 });
  wallPipes(w, west, [[12.2, -1.2], [12.2, -3.8]], 1, 0.2, STEEL, { d: 0.5 });
  // The number, a grey door, and small boxes.
  signOn(w, west, [20.9, 23.7, -3.6, -0.9], 0.03, "four", [0.58, 0.58, 0.63], 0.5);
  lump(w, west, [21.6, 23, FLOOR, FLOOR + 2.3], 0, 0.1, look("steel", [0.5, 0.52, 0.56], 0.5));
  lump(w, west, [21.46, 23.14, FLOOR + 2.3, FLOOR + 2.42], 0, 0.2, DARK);
  lump(w, west, [23.4, 23.8, FLOOR + 1.3, FLOOR + 1.8], 0, 0.14, look("steel", [0.62, 0.62, 0.6], 0.5));
  // Pipes along the east wall, and the banners.
  wallPipes(w, east, [[0.6, -2.2], [long - 0.6, -2.2]], 2, 0.07, STEEL, { apart: [0, -0.24], d: 0.14 });
  banner(w, west, [24.2, 0], [1.1, 3.4], 0.3, 0.6);
  banner(w, east, [1.2, 0], [1.1, 3.4], 0.3, 0.6);
  banner(w, east, [6.4, 0], [1.1, 3.4], 0.3, 0.6);
  // Flowers in a basket on the east wall, and a bench of pipes.
  w.box(east(9, FLOOR + 1.3, 0.4), [0.7, 0.5, 1.2], look("steel", [0.36, 0.36, 0.34], 0.5), "bottom");
  ivy(w, east(8.2, FLOOR + 2.1, 0.5), east(9.8, FLOOR + 2.1, 0.5), 1, [-1, 0, 0], look("leaf", [0.4, 0.4, 0.2], 0.6), 651, 1.2);
  for (const v of [0.5, 1.1]) {
    pipes(w, [east(11, FLOOR + v, 0.7), east(15.6, FLOOR + v, 0.7)], 2, 0.16, STEEL, [0, 0, 0.8]);
  }
  for (const u of [11.2, 15.4]) {
    w.box(east(u, FLOOR + 0.7, 0.7), [1, 1.4, 0.12], DARK, "bottom");
  }
}

// A round fan with blades; `on` gives a place from metres right of and above its middle.
function fan(w, on, radius) {
  const count = [8, 12, 20][w.detail];
  const at = (turn, size) => {
    return on(Math.cos(turn) * size, Math.sin(turn) * size);
  };
  const pale = look("steel", [0.38, 0.38, 0.41], 0.3);
  for (let index = 0; index < count; index += 1) {
    const [one, two] = [(index / count) * Math.PI * 2, ((index + 1) / count) * Math.PI * 2];
    w.quad(at(one, radius * 0.86), at(two, radius * 0.86), at(two, radius), at(one, radius), pale);
    if (index % 2 === 0) {
      w.quad(at(one, radius * 0.14), at(one + 0.3, radius * 0.14), at(two + 0.12, radius * 0.8), at(one + 0.2, radius * 0.8), pale);
    }
  }
}

// A slim dark tree in a white tub with orange flowers.
function tree(w, [x, y, z], seed) {
  const sides = [8, 12, 18][w.detail];
  w.turned([x, y, z], [0, 1, 0], [[0, 0.3], [0.1, 0.36], [0.62, 0.56], [0.7, 0.58], [0.7, 0.5], [0.62, 0.02]], sides, look("stone", [0.74, 0.73, 0.72], 0.4));
  w.turned([x, y + 0.6, z], [0, 1, 0], [[0, 0.05], [2.9, 0.02]], 5, PAINTS.wood(0.3));
  const leaf = look("leaf", [0.3, 0.4, 0.2], 0.4);
  for (let index = 0; index < [7, 11, 17][w.detail]; index += 1) {
    const turn = index * 2.4 + seed;
    const at = 0.9 + (2.5 * index) / [7, 11, 17][w.detail];
    const reach = 0.66 * (1.15 - at / 4) * (0.8 + 0.4 * chanceAt(index, seed, 3));
    const [wayX, wayZ] = [Math.cos(turn) * reach, Math.sin(turn) * reach];
    const side = [-wayZ * 0.7, wayX * 0.7];
    w.quad([x - side[0], y + 0.5 + at, z - side[1]], [x + wayX * 1.3 - side[0] * 0.5, y + 0.9 + at, z + wayZ * 1.3 - side[1] * 0.5], [x + wayX * 1.3 + side[0] * 0.5, y + 1.2 + at, z + wayZ * 1.3 + side[1] * 0.5], [x + side[0], y + 0.8 + at, z + side[1]], leaf);
  }
  for (let index = 0; index < 7; index += 1) {
    const turn = (index / 7) * Math.PI * 2;
    w.box([x + Math.cos(turn) * 0.4, y + 0.76, z + Math.sin(turn) * 0.4], [0.2, 0.16, 0.2], [look("leaf", [0.34, 0.44, 0.2], 0.5), look("cloth", [0.8, 0.3, 0.1], 0.5)][index % 2], "bottom");
  }
}

// The open end: a frame of cast stone that is narrower at the top, ivy along it, and the
// balcony of gratings with its rails.
function openEnd(w) {
  const on = plane([0, 0, YARD.back], [1, 0]);
  const deep = 0.9;
  const cast = look("concrete", [0.56, 0.56, 0.6], 0.8);
  const { low, top: upper, high } = BALCONY_GATE;
  const pieces = [
    [[YARD.left, FLOOR], [low[0], FLOOR], [upper[0], high], [YARD.left, high]],
    [[low[1], FLOOR], [YARD.right, FLOOR], [YARD.right, high], [upper[1], high]],
    [[YARD.left, high], [YARD.right, high], [YARD.right, YARD.top], [YARD.left, YARD.top]],
  ];
  for (const piece of pieces) {
    face(w, on, piece, cast, deep);
  }
  // The sides of the opening, through the wall and out to its outer face.
  for (const [one, two] of [[[low[0], FLOOR], [upper[0], high]], [[upper[0], high], [upper[1], high]], [[upper[1], high], [low[1], FLOOR]]]) {
    w.quad(on(...one, deep), on(...two, deep), on(...two, -1.02), on(...one, -1.02), cast);
  }
  const leaf = look("leaf", [0.34, 0.45, 0.18], 0.7);
  ivy(w, [upper[0] - 0.4, high + 0.3, YARD.back + deep], [upper[0] + 2.6, high + 0.3, YARD.back + deep], 1.5, [0, 0, 1], leaf, 661, 1.8);
  ivy(w, [upper[1] - 2.2, high + 0.3, YARD.back + deep], [upper[1] + 0.5, high + 0.3, YARD.back + deep], 1.7, [0, 0, 1], leaf, 662, 1.8);
  for (const [x, z, seed] of [[60.8, -43.8, 663], [77.2, -43.8, 664]]) {
    ivy(w, [x - 1.4, high, z], [x + 1.4, high, z], 2.2, [0, 0, 1], leaf, seed, 1.8);
  }
  // The balcony: gratings, and over them a broad frame of dark beams in pieces.
  const box = [YARD.left, YARD.right, YARD.back, YARD.balcony];
  gratedFloor(w, box, FLOOR, 1.86, 0.7);
  const beam = look("steel", [0.24, 0.24, 0.27], 0.6);
  for (const x of [63.2, 68.6, 74]) {
    w.box([x, FLOOR + 0.03, (YARD.back + YARD.balcony) / 2], [0.7, 0.09, YARD.balcony - YARD.back], beam, "bottom");
  }
  w.box([69, FLOOR + 0.035, YARD.balcony], [YARD.right - YARD.left, 0.1, 0.5], beam, "bottom");
  const rail = look("steel", [0.5, 0.51, 0.55], 0.8);
  tubeRail(w, [low[0] + 0.1, FLOOR, YARD.back + 0.3], [low[1] - 0.1, FLOOR, YARD.back + 0.3], rail, { each: 4.2 });
  tubeRail(w, [YARD.left + 0.7, FLOOR, YARD.balcony], [YARD.left + 0.7, FLOOR, YARD.back + 1], look("steel", [0.66, 0.55, 0.2], 0.6), { each: 4 });
}

// The first few steps up to the teal stairs, with orange rails and teal drums.
function tealSteps(w, shine) {
  const { back: near, front: far, sill, right: foot } = TEAL;
  const middle = (near + far) / 2;
  const wide = far - near - 0.3;
  flight(w, [sill[1], RISES.sill, middle], [1, 0], { long: foot - sill[1], wide, drop: RISES.sill - FLOOR, count: 9, marks: look("steel", [0.74, 0.58, 0.12], 0.2) });
  const orange = look("steel", [0.86, 0.32, 0.1], 0.3);
  for (const z of [near + 0.15, far - 0.15]) {
    tubeRail(w, [foot, FLOOR, z], [sill[1] + 0.5, RISES.sill, z], orange);
  }
  shine.push(...stepLamps(w, [foot, FLOOR, near + 0.05], [sill[1], RISES.sill, near + 0.05], 2));
  const teal = look("steel", [0.3, 0.48, 0.5], IN);
  for (const [x, z, high] of [[59.9, -26.8, 1.7], [60.7, -26.7, 1.2], [60.3, -27.6, 1.2]]) {
    barrel(w, [x, FLOOR, z], 0.36, high, teal);
  }
  // Diamond plate at their foot, and a yellow frame of lines round it.
  slab(w, foot, foot + 3.6, near, far, FLOOR + 0.02, look("tread", [0.36, 0.42, 0.42], 0.2));
  const yellow = look("steel", [0.78, 0.6, 0.14], 0.3);
  slab(w, 61.4, 61.54, YARD.balcony + 0.4, near - 0.9, FLOOR + 0.02, yellow);
  slab(w, 61.54, 71, YARD.balcony + 0.4, YARD.balcony + 0.54, FLOOR + 0.026, yellow);
}

// All of it, in two pieces: the hall, and the yard at its end.
export function buildLoft(w) {
  const shine = [];
  lowSteps(w, shine);
  road(w);
  shelves(w, shine);
  eastBays(w, shine);
  ceilings(w, shine);
  return shine;
}

export function buildLoftYard(w) {
  const shine = [];
  yardWalls(w, shine);
  openEnd(w);
  tealSteps(w, shine);
  return shine;
}

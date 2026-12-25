// Explore: the great Vex structure in the lake of the Well of Infinitude (see
// well-of-infinitude-around.js): the prow, a pyramid of slabs that stands on its
// corner; the arms, beams of blocks that cross behind and over it and run into the
// roof and the walls; the bent pipe, the stubs in the milk and the hanging threads
// of light.

import { seededRandom } from "../../fishing/fish-models.js";
import { KIND, splitArea } from "./well-of-infinitude-around-look.js";
import { LAKE_LEVEL, PIPE, PROW, mix, noise } from "./well-of-infinitude-around-plan.js";
import { curve, like } from "./sunken-lair-around-shapes.js";
import { PLATES, dress, finest, plateOn, shadeOf, vexBlock } from "./well-of-infinitude-around-vex.js";

const PROW_LOOK = like(PLATES, { a: 0.3, tint: [1.12, 1.1, 1.05] });
const ARM_LOOK = like(PLATES, { a: 0.34, tint: [0.62, 0.60, 0.60] });
// How deep the prow goes under the milk.
const UNDER = 6.5;

/* ------------------------------------------------------------------ */
/* The prow                                                             */
/* ------------------------------------------------------------------ */

// Its four sides, each from the corner on its left to the one on its right as one
// looks at it, and how much of what lies under its slabs shines.
const SIDES = [
  { name: "prow-front", from: [-1, 0], to: [0, 1], shines: 0.36, lines: 0.12, rises: 1, seed: 11 },
  { name: "prow-front", from: [0, 1], to: [1, 0], shines: 0.52, lines: 0.42, rises: 0.3, seed: 23 },
  { name: "prow-back", from: [1, 0], to: [0, -1], shines: 0.45, lines: 0.4, rises: 0.5, seed: 37 },
  { name: "prow-back", from: [0, -1], to: [-1, 0], shines: 0.4, lines: 0.2, rises: 0.9, seed: 41 },
];

// What stands far out of the sides: [side, from, to (shares along it), foot, head
// (shares of the way up), how far]. Most of it is on the bright one: a block that
// hangs over a dark gap, and ledges over one another further up.
const LEDGES = [
  [0, 0.30, 0.41, 0.09, 0.27, 2.6], [0, 0.20, 0.30, 0.17, 0.25, 1.3], [0, 0.10, 0.17, 0.10, 0.31, 0.9], [0, 0.42, 0.99, 0.375, 0.41, 0.9], [0, 0.12, 0.62, 0.40, 0.45, 1.7], [0, 0.30, 0.98, 0.47, 0.50, 1.1],
  [0, 0.05, 0.50, 0.515, 0.565, 2.1], [0, 0.44, 0.98, 0.575, 0.605, 1.2], [0, 0.10, 0.66, 0.63, 0.67, 1.8], [0, 0.30, 0.98, 0.70, 0.735, 1.1], [0, 0.04, 0.60, 0.76, 0.81, 1.5],
  [1, 0.40, 0.72, 0.40, 0.43, 0.7], [1, 0.30, 0.95, 0.60, 0.64, 1.3], [1, 0.45, 0.96, 0.72, 0.78, 1.5], [1, 0.60, 0.96, 0.46, 0.52, 1.1],
  [2, 0.10, 0.44, 0.30, 0.35, 1.5], [2, 0.36, 0.90, 0.48, 0.52, 1.6], [2, 0.08, 0.60, 0.64, 0.69, 1.4], [2, 0.62, 0.74, 0.10, 0.28, 2.2],
  [3, 0.24, 0.80, 0.36, 0.41, 1.5], [3, 0.10, 0.52, 0.53, 0.58, 1.9], [3, 0.40, 0.94, 0.68, 0.73, 1.4], [3, 0.52, 0.62, 0.08, 0.24, 2.4],
];

// One side: a dark plate whose gaps shine, and courses of slabs over it.
function buildSide(works, side) {
  const random = seededRandom(side.seed * 101);
  const foot = LAKE_LEVEL - UNDER;
  const tall = PROW.top - foot;
  const half = PROW.half * (tall / (PROW.top - LAKE_LEVEL));
  const cornerAt = (way) => {
    return [PROW.x + way[0] * half, foot, PROW.z + way[1] * half];
  };
  const [left, right] = [cornerAt(side.from), cornerAt(side.to)];
  const wide = Math.hypot(right[0] - left[0], right[2] - left[2]);
  const middle = [(left[0] + right[0]) / 2, foot, (left[2] + right[2]) / 2];
  const slope = [PROW.x - middle[0], tall, PROW.z - middle[2]];
  const long = Math.hypot(slope[0], slope[1], slope[2]);
  const face = { at: left, right: [(right[0] - left[0]) / wide, 0, (right[2] - left[2]) / wide], up: slope.map((part) => {
    return part / long;
  }), out: [0, 0, 0], shift: side.seed * 3.7 };
  const [across, up] = [face.right, face.up];
  face.out = [across[1] * up[2] - across[2] * up[1], across[2] * up[0] - across[0] * up[2], across[0] * up[1] - across[1] * up[0]];
  // A place on the face, by its share along the course and how far up it is.
  const placeAt = (share, height) => {
    const narrow = 1 - height / long;
    return [(share - 0.5) * wide * narrow + wide / 2, height];
  };
  const spot = ([along, height]) => {
    return [0, 1, 2].map((axis) => {
      return left[axis] + across[axis] * along + up[axis] * height;
    });
  };
  const seam = { kind: KIND.seam, a: side.shines, b: 0, c: 0, tint: [1, 1, 1], ao: 0.5 };
  works.into(side.name);
  // The plate under them is cut into rows, so that its gaps are lit evenly.
  const rows = 5;
  for (let row = 0; row < rows; row += 1) {
    const [low, high] = [(row / rows) * long, ((row + 1) / rows) * long * 0.9999];
    const corners = [placeAt(0, low), placeAt(1, low), placeAt(1, high), placeAt(0, high)];
    works.face(corners.map(spot), like(seam, { a: side.shines * (1 - 0.45 * (row / rows)) }), corners);
  }
  // The ledges, each with plates of its own on it.
  const own = SIDES.indexOf(side);
  for (const [which, from, to, low, high, out] of LEDGES) {
    if (which !== own) {
      continue;
    }
    const look = like(PROW_LOOK, { a: 0.2, b: 0.12, c: 0, tint: shadeOf(random, PROW_LOOK.tint, 0.12) });
    const [foot, head] = [low * long, high * long];
    const pieces = 1 + Math.floor((to - from) * 2.6);
    for (let piece = 0; piece < pieces; piece += 1) {
      const [start, end] = [mix(from, to, piece / pieces) + 0.001, mix(from, to, (piece + 1) / pieces) - 0.001];
      const rise = out * (0.8 + 0.35 * random());
      const drop = (head - foot) * 0.22 * random();
      plateOn(works, face, [placeAt(start, foot + drop), placeAt(end, foot + drop), placeAt(end, head), placeAt(start, head)], rise, look, 0.06);
      const narrow = wide * (1 - (low + high) / 2);
      if (works.detail > 0) {
        dress(works, face, [start * narrow, foot + drop, end * narrow, head], rise, random, look, works.detail, 0.16, (along, height) => {
          return placeAt(along / narrow, height);
        });
      }
    }
  }
  // The slabs, in three bands of which each is cut up anew, as the face gets
  // narrower. What is far up stands out more, in ledges.
  const least = [8, 6.4, 5.6][works.detail];
  const bands = [0.5, long * 0.34, long * 0.62, long - 5];
  for (let band = 0; band < 3; band += 1) {
    const [low, high] = [bands[band], bands[band + 1]];
    const bandWide = wide * (1 - (low + high) / 2 / long);
    const step = 0.5;
    const area = [Math.round(bandWide / step) * step, Math.round((high - low) / step) * step];
    splitArea(random, 0, 0, area[0], area[1], least, step, (slabLeft, slabLow, slabWide, slabHigh) => {
      const [from, to] = [slabLeft / area[0], (slabLeft + slabWide) / area[0]];
      const [foot, head] = [mix(low, high, slabLow / area[1]), mix(low, high, (slabLow + slabHigh) / area[1])];
      const isEdge = from < 0.001 || to > 0.999;
      const kept = random();
      // Most of them lie level with one another; a few stand out like shelves.
      let rise = [0.12, 0.12, 0.16, 0.42, 0.75 + band * 0.45][Math.floor(random() * 5)];
      rise *= side.rises;
      const shade = shadeOf(random, PROW_LOOK.tint, 0.13);
      if (isEdge) {
        rise = 0.34;
      } else if (kept < 0.06) {
        return;
      }
      // Their seams are thin; one in five leaves a gap for the light behind it.
      let gapAlong = 0.012 / bandWide;
      if (random() < 0.2) {
        gapAlong = (0.07 + 0.12 * random()) / bandWide;
      }
      const gapUp = 0.012 + 0.09 * random() * random() * random();
      let [start, end] = [from + gapAlong, to - gapAlong];
      if (from < 0.001) {
        start = 0;
      }
      if (to > 0.999) {
        end = 1;
      }
      const look = like(PROW_LOOK, { a: 0.17 + 0.08 * random(), c: side.lines * (1 - band * 0.36) * random(), b: 0.1, tint: shade, ao: 1 });
      plateOn(works, face, [placeAt(start, foot + gapUp), placeAt(end, foot + gapUp), placeAt(end, head - gapUp), placeAt(start, head - gapUp)], rise, look, 0.16);
      // Smaller plates on the large ones.
      if (works.detail === 0 || isEdge) {
        return;
      }
      const most = Math.min([0, 5, 9][works.detail], Math.floor((slabWide * slabHigh) / [1, 9, 5.5][works.detail]));
      dress(works, face, [start * bandWide, foot + gapUp, end * bandWide, head - gapUp], rise, random, look, most, 0.5 * (0.45 + 0.55 * side.rises), (along, height) => {
        return placeAt(along / bandWide, height);
      });
    });
  }
}

/* ------------------------------------------------------------------ */
/* The arms                                                             */
/* ------------------------------------------------------------------ */

// The arms: from, to, how thick, how they are turned round themselves.
const ARMS = [
  // What one sees from the platform: blocks that cross on both sides of the tip.
  { bin: "arms-left", from: [-44.4, 87.4, -88], to: [-0.5, 40.1, -85], thick: 7.5, spin: 0.22 },
  { bin: "arms-left", from: [-43.7, 33.3, -86], to: [-26.8, 52.2, -89], thick: 12.7, spin: 0 },
  { bin: "arms-left", from: [-59.2, 42, -84], to: [-27.1, 19.8, -81], thick: 8, spin: 0.24 },
  { bin: "arms-left", from: [-47.7, 71.1, -96], to: [-25.5, 55.7, -93], thick: 5.3, spin: 0.21 },
  { bin: "arms-left", from: [-34, 33.8, -92], to: [-12.3, 66.7, -89], thick: 7.1, spin: 0.16 },
  { bin: "arms-left", from: [-79.3, 1.3, -104], to: [-48.8, 34.5, -107], thick: 6.5, spin: 0.05 },
  { bin: "arms-left", from: [-89.8, 35.2, -108], to: [-44.1, 6.6, -105], thick: 6.8, spin: 0.07 },
  { bin: "arms-left", from: [-22.2, 18.7, -80], to: [-0.5, 41.4, -83], thick: 9.2, spin: 0.2 },
  { bin: "arms-right", from: [7.3, 29.4, -90], to: [38.5, 72.8, -93], thick: 9.2, spin: 0 },
  { bin: "arms-right", from: [14.1, 24.7, -86], to: [48.7, 59.8, -89], thick: 8.8, spin: 0.05 },
  { bin: "arms-right", from: [25.8, 30.9, -82], to: [43, 42.6, -85], thick: 10, spin: 0.05 },
  { bin: "arms-right", from: [14, 57.9, -94], to: [54.1, 5.4, -91], thick: 8.3, spin: 0.11 },
  { bin: "arms-right", from: [29, 25.3, -90], to: [58.9, 41.9, -87], thick: 7.4, spin: 0.22 },
  { bin: "arms-right", from: [20.9, 73.5, -100], to: [46.9, 33.1, -97], thick: 7.6, spin: 0.14 },
  { bin: "arms-right", from: [38, 6.7, -110], to: [74.6, 26.5, -113], thick: 5.9, spin: 0 },
  // Behind the prow, and from there on to the walls.
  { bin: "arms-back", from: [-14, 30, -90], to: [12, 58, -96], thick: 9.4, spin: 0.2 },
  { bin: "arms-back", from: [16, 28, -92], to: [-12, 56, -98], thick: 8.8, spin: 0.1 },
  { bin: "arms-back", from: [2, 26, -88], to: [-10, 54, -146], thick: 10, spin: 0.25 },
  { bin: "arms-back", from: [-24, 6, -94], to: [-52, 40, -134], thick: 8, spin: 0.2 },
  { bin: "arms-back", from: [24, 8, -94], to: [54, 38, -132], thick: 7.6, spin: 0.3 },
  { bin: "arms-back", from: [-34, 48, -112], to: [22, 14, -116], thick: 7, spin: 0.15 },
];

// One arm: blocks of all lengths strung on one line, some thicker, some set off to
// the side, with stubs on them.
function buildArm(works, arm, seed) {
  const random = seededRandom(seed * 131 + 7);
  const way = [0, 1, 2].map((axis) => {
    return arm.to[axis] - arm.from[axis];
  });
  const long = Math.hypot(way[0], way[1], way[2]);
  const yaw = Math.atan2(way[0], way[2]);
  const pitch = Math.acos(way[1] / long);
  const smallest = finest(works, 3.4);
  works.into(arm.bin);
  works.at(arm.from, yaw, () => {
    works.at([0, 0, 0], arm.spin, () => {
      let along = 0;
      while (along < long) {
        const piece = Math.min(long - along + 0.5, arm.thick * (0.42 + random() * 0.85));
        const thick = arm.thick * (0.6 + 0.55 * random());
        const deep = arm.thick * (0.6 + 0.5 * random());
        const aside = [(random() - 0.5) * arm.thick * 0.3, along, (random() - 0.5) * arm.thick * 0.3];
        const look = like(ARM_LOOK, { a: 0.2 + 0.2 * random(), c: 0.02, tint: shadeOf(random, ARM_LOOK.tint, 0.3) });
        const itsSeed = random() * 90 + 2;
        works.at(aside, 0, () => {
          vexBlock(works, [thick, piece + 0.4, deep], itsSeed, look, { sides: ["front", "back", "right", "left"], smallest, deepest: 0.45, bare: 0.08, spread: 0.16 });
        });
        if (random() < 0.3) {
          // A stub that stands out to one side.
          const stub = [thick * (0.4 + 0.3 * random()), piece * (0.35 + 0.3 * random()), deep * (0.4 + 0.3 * random())];
          const out = (thick * 0.5 + stub[0] * 0.35) * Math.sign(random() - 0.5);
          const other = random() * 90 + 3;
          works.at([aside[0] + out, along + piece * 0.3, aside[2] + (random() - 0.5) * deep * 0.5], 0, () => {
            vexBlock(works, stub, other, look, { smallest: smallest * 0.9, deepest: 0.4, bare: 0.25 });
          });
        }
        along += piece;
      }
    });
  }, { pitch });
}

/* ------------------------------------------------------------------ */
/* What stands and hangs in the milk                                    */
/* ------------------------------------------------------------------ */

// Square stubs: [x, z, wide, tall].
const STUBS = [[-45, -66, 2.2, 8.4], [-52, -44, 1.8, 4.2], [36, -66, 2.8, 5.6], [-31, -58, 1.5, 1.2], [52, -72, 3, 8], [-58, -80, 3.6, 9], [30, -118, 3.2, 7], [-28, -122, 3.4, 6]];

// Curtains of light: [x, y of their foot, z, wide, tall, how many lines, yaw].
const CURTAINS = [
  [-19, -0.3, -53.5, 9, 9.5, 24, 0.5], [-27, -0.3, -61, 6, 6.5, 12, 0.3], [16.5, -0.3, -56, 8, 8, 22, -0.5], [25, -0.3, -62, 7, 10, 18, -0.2],
  [47, -0.3, -46, 6, 9.5, 16, -0.4], [-52, -0.3, -52, 5, 7, 10, 0.6], [12, -0.3, -100, 9, 8, 14, 2.6], [-14, -0.3, -101, 9, 9, 14, -2.6],
  [31, -0.3, 13, 3.2, 8, 12, -1.1], [35, -0.3, 29, 3.6, 6.5, 10, -1.4], [-47.5, -0.3, 12, 4, 7, 11, 1.2],
];

// One curtain: lines that stand in the milk, highest in the middle, and turn square
// corners on their way up. Each is a thin three-sided rod.
function buildCurtain(works, row, seed) {
  const [x, y, z, wide, tall, most, yaw] = row;
  const random = seededRandom(seed * 57 + 3);
  const count = Math.round(most * [0.8, 1.3, 1.9][works.detail]);
  const rod = (from, to, thick, look, along) => {
    const isUpright = Math.abs(to[1] - from[1]) > 0.001;
    const ends = [from, to].map((place, end) => {
      return [0, 1, 2].map((step) => {
        const turn = (step / 3) * Math.PI * 2 + 0.5;
        const [one, two] = [Math.cos(turn), Math.sin(turn)];
        if (isUpright) {
          return works.corner([place[0] + one * thick, place[1], place[2] + two * thick], [one, 0, two], 0, along + end * (to[1] - from[1]), look);
        }
        return works.corner([place[0], place[1] + one * thick, place[2] + two * thick], [0, one, two], 0, along, look);
      });
    });
    for (let side = 0; side < 3; side += 1) {
      const next = (side + 1) % 3;
      works.triangle(ends[0][side], ends[0][next], ends[1][next]);
      works.triangle(ends[0][side], ends[1][next], ends[1][side]);
    }
  };
  works.at([x, y, z], yaw, () => {
    for (let line = 0; line < count; line += 1) {
      let across = (random() - 0.5) * wide;
      const inner = 1 - Math.pow(Math.abs(across / wide) * 2, 1.6);
      const top = tall * (0.16 + 0.84 * inner * (0.3 + 0.7 * random()));
      const back = (random() - 0.5) * 1.6;
      const thick = 0.012 + 0.02 * random() * random();
      const look = { kind: KIND.thread, a: 0.2 + 0.6 * random() * random(), b: random(), c: 0, tint: [1, 1, 1], ao: 1 };
      let up = 0;
      if (random() < 0.3) {
        up = top * 0.25 * random();
      }
      while (up < top) {
        const next = Math.min(top, up + 0.3 + random() * tall * 0.2);
        rod([across, up, back], [across, next, back], thick, look, up);
        up = next;
        if (up < top) {
          const beside = across + (0.06 + random() * 0.3) * Math.sign(random() - 0.5);
          rod([across, up, back], [beside, up, back], thick, look, up);
          across = beside;
        }
      }
    }
  });
}

// Everything that stands in the lake.
export function buildProw(works) {
  for (const side of SIDES) {
    buildSide(works, side);
  }
  // Its tip is a heap of upright blocks, with light in them.
  works.into("prow-front");
  const look = like(ARM_LOOK, { a: 0.2, c: 0.16 });
  const tip = [[0, 36.6, 0, 5.6, 8.8], [-2.6, 34, 1.2, 4.6, 8], [2.4, 33, 1.4, 4.4, 7.6], [0.2, 45, -0.2, 3.6, 3.4], [-1.6, 33, -3.4, 5, 9]];
  tip.forEach(([x, y, z, wide, tall], index) => {
    works.at([PROW.x + x, y, PROW.z + z], Math.PI / 4, () => {
      vexBlock(works, [wide, tall, wide], index + 201, look, { smallest: finest(works, 1.1), deepest: 0.4 });
    });
  });
}

export function buildArms(works) {
  ARMS.forEach((arm, index) => {
    buildArm(works, arm, index + 1);
  });
}

export function buildLakeThings(works) {
  works.into("arms-right");
  works.tube(curve(PIPE, [12, 22, 34][works.detail]), 1.25, 12, { kind: KIND.pipe, a: 0.2, b: 0.5, c: 0, tint: [0.7, 0.68, 0.68], ao: 0.8 });
  // A thinner one on the other side, where the structure goes on.
  works.tube(curve([[-20, 50, -96], [-26, 34, -90], [-33, 20, -88], [-34, 8, -90], [-31, -6.5, -92]], [10, 16, 26][works.detail]), 0.8, 10, { kind: KIND.pipe, a: 0.3, b: 0.5, c: 0, tint: [0.7, 0.68, 0.68], ao: 0.7 });
  STUBS.forEach(([x, z, wide, tall], index) => {
    works.into("lake-things");
    const look = like(PLATES, { a: 0.1, c: 0.08, tint: [0.46, 0.45, 0.44] });
    works.at([x, -5.6, z], index * 0.7, () => {
      vexBlock(works, [wide, tall + 5.4, wide], index + 61, look, { sides: ["front", "back", "right", "left"], smallest: finest(works, 0.9), deepest: 0.25 });
      works.at([0, tall + 5.4, 0], 0, () => {
        vexBlock(works, [wide * 1.1, wide * 0.3, wide * 1.08], index + 71, look, { smallest: finest(works, 0.9), deepest: 0.14 });
      });
    });
  });
  // Low rocks and pale lumps of ice in the milk.
  works.into("lake-things");
  for (let index = 0; index < 26; index += 1) {
    const turn = noise(index * 7.3, 2, 1) * Math.PI * 4;
    const reach = 42 + 34 * noise(index * 3.7, 5, 2);
    const x = Math.sin(turn) * reach;
    const z = -52 + Math.cos(turn) * reach * 0.85;
    if (z > -16 || Math.hypot(x - PROW.x, z - PROW.z) < 33) {
      continue;
    }
    const wide = 2 + 5 * noise(index, 9, 4);
    const isIce = index % 3 === 0;
    let look = { kind: KIND.rock, a: 0, b: 0.1, c: 0, tint: [0.8, 0.8, 0.8] };
    let tall = wide * 0.35;
    if (isIce) {
      look = { kind: KIND.ice, a: 0, b: 0.4, c: 0, tint: [1, 1, 1] };
      tall = wide * 0.7;
    }
    works.stone([x, -0.3, z], [wide, tall, wide * 0.8], look, index + 3, 2);
  }
  works.into("threads");
  CURTAINS.forEach((row, index) => {
    buildCurtain(works, row, index + 1);
  });
}

// Explore: Ada-1's room in the Annex of the Tower of Destiny 2: a long white floor with
// red edges that leads to a round stage, white machines on both sides from which broad
// straps of thread rise to the dark ceiling, red lockers along the walls, and over the
// stage the loom in its thin ring, with a jointed figure that hangs in a shaft of light.
import { ADA_WAY, FORGE, HIGHS } from "./tower-two-annex-plan.js";
import { bareBrick, bowRail, edgedStairs, wallsOf } from "./tower-two-annex-parts.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, ceilingLamp, crate, flatRing, girder, holed, look, lump, patch, pipes, roundWall, rope, signOn, slab } from "./tower-two-parts.js";

const FLOOR = HIGHS.forge;
const OPEN = 0.02;
const ROUND = Math.PI * 2;
const BLACK = look("steel", [0.12, 0.12, 0.14], OPEN);
const WHITE = look("stone", [0.62, 0.62, 0.62], OPEN);
const GLOSS = look("paving", [0.5, 0.5, 0.49], OPEN);
const GREY = look("concrete", [0.22, 0.22, 0.24], OPEN);
const RED = look("steel", [0.6, 0.04, 0.06], OPEN);
const PLATE = look("steel", [0.42, 0.44, 0.46], OPEN);
const THREAD = look("strands", [0.74, 0.72, 0.74], OPEN);
const COLD = look("lamp", [0.86, 0.94, 1], 1);
// The white floor: how far it reaches to both sides, how high it lies, where it begins.
const HALF = 3.3;
const RAISED = FLOOR + 0.42;
const START = -155.2;

function ringAt(w, [x, y, z], radius, wide, high, paint, sides, from = 0, to = ROUND) {
  roundWall(w, [x, z], [[radius, y], [radius + wide, y], [radius + wide, y + high], [radius, y + high], [radius, y]], from, to, sides, paint, { sharp: 0.9 });
}

// The room itself: its floor, the white way in, the walls with their lockers, the ceiling.
export function buildForgeRoom(w) {
  const shine = [];
  const { left, right, back, front, top, x, z } = FORGE;
  const walls = wallsOf(FORGE);
  const { wide, deep } = walls;
  slab(w, left, right, back, front, FLOOR, look("concrete", [0.32, 0.31, 0.32], OPEN));
  slab(w, left, right, back, front, top, look("concrete", [0.09, 0.1, 0.11], 0.01));
  // Open steps of grating lead up to it, with a white rail at the side.
  for (let index = 0; index < 2; index += 1) {
    w.box([START + 0.9 - index * 0.62, FLOOR + 0.14 + index * 0.15, z], [0.5, 0.05, HALF * 2 + 1.4 - index * 0.8], PAINTS.grate(OPEN));
    for (const side of [-2.4, 0, 2.4]) {
      w.bar([START + 1.2, FLOOR + 0.03, z + side], [START - 0.1, FLOOR + 0.3, z + side], 0.08, 0.1, PLATE);
    }
  }
  bowRail(w, [[START + 1.4, FLOOR, z + HALF + 1.4], [START - 0.2, FLOOR, z + HALF + 1.4], [START - 0.2, FLOOR, z + HALF + 4.4]], WHITE, { high: 0.95 });
  bowRail(w, [[START + 1.4, FLOOR, z - HALF - 1.4], [START - 0.2, FLOOR, z - HALF - 1.4], [START - 0.2, FLOOR, z - HALF - 4.4]], WHITE, { high: 0.95 });
  // The white floor runs under the stage; red edges with dark joints go along with it.
  const end = x + 3;
  slab(w, end, START, z - HALF, z + HALF, RAISED, GLOSS);
  w.box([START + 0.04, FLOOR + 0.2, z], [0.08, 0.42, HALF * 2], WHITE);
  for (const side of [-1, 1]) {
    w.box([(START + end) / 2, FLOOR + 0.22, z + side * (HALF + 0.16)], [START - end, 0.44, 0.34], RED, "bottom");
    for (let at = START - 1.5; at > end; at -= 1.5) {
      w.box([at, FLOOR + 0.23, z + side * (HALF + 0.16)], [0.05, 0.45, 0.36], BLACK, "bottom");
    }
  }
  // Platforms for the machines on both sides, white too, with red rims.
  for (const side of [-1, 1]) {
    slab(w, x - 2, START, Math.min(z + side * (HALF + 0.33), z + side * 8.2), Math.max(z + side * (HALF + 0.33), z + side * 8.2), FLOOR + 0.24, look("paving", [0.42, 0.42, 0.43], OPEN));
    w.box([(x - 2 + START) / 2, FLOOR + 0.12, z + side * 8.3], [START - x + 2, 0.25, 0.22], RED, "bottom");
    w.box([START, FLOOR + 0.12, z + side * (HALF + 8.5) / 2], [0.2, 0.245, 8.3 - HALF], RED, "bottom");
  }
  // Walls: grey panels, and before them rows of tall red lockers with pale handles.
  for (const [on, long] of [[walls.north, wide], [walls.south, wide], [walls.west, deep]]) {
    patch(w, on, [0, long, FLOOR, top], GREY);
    const count = Math.round(long / 2.1);
    for (let part = 0; part < count; part += 1) {
      const [from, to] = [(long * part) / count, (long * (part + 1)) / count];
      if (on === walls.north && to > long - 3) {
        continue;
      }
      if (on === walls.south && from < 3) {
        continue;
      }
      lump(w, on, [from + 0.04, to - 0.04, FLOOR + 0.2, FLOOR + 6], 0, 0.8, look("steel", [0.56 + 0.06 * (part % 2), 0.04, 0.06], OPEN));
      if (w.detail > 0) {
        lump(w, on, [from + 0.04, to - 0.04, FLOOR + 3, FLOOR + 3.06], 0.8, 0.82, BLACK);
        for (const v of [1.4, 3.9]) {
          lump(w, on, [to - 0.3, to - 0.24, FLOOR + v, FLOOR + v + 0.36], 0.8, 0.86, WHITE);
        }
      }
    }
    lump(w, on, [0, long, FLOOR, FLOOR + 0.2], 0, 0.9, BLACK);
    lump(w, on, [0, long, top - 1.2, top - 0.6], 0, 0.6, BLACK);
  }
  // The east wall, with the way out in a steel frame between pads and old brick.
  const door = [ADA_WAY.back - back, ADA_WAY.front - back];
  const head = FLOOR + 5.2;
  holed(w, walls.east, [0, deep, FLOOR, top], [[...door, FLOOR, head]], GREY);
  for (const u of [door[0] - 0.24, door[1] + 0.24]) {
    lump(w, walls.east, [u - 0.24, u + 0.24, FLOOR, head + 0.4], 0, 0.6, PLATE);
  }
  lump(w, walls.east, [door[0] - 0.48, door[1] + 0.48, head, head + 0.46], 0, 0.62, PLATE);
  const pads = look("quilt", [0.44, 0.43, 0.46], OPEN);
  for (const [from, to] of [[door[0] - 5, door[0] - 0.9], [door[1] + 0.9, door[1] + 5]]) {
    lump(w, walls.east, [from, to, FLOOR, FLOOR + 3.2], 0, 0.3, pads);
    lump(w, walls.east, [from, to, FLOOR + 3.4, FLOOR + 5.6], 0, 0.2, pads);
    lump(w, walls.east, [from - 0.3, from, FLOOR, top], 0, 0.5, BLACK);
    pipes(w, [walls.east(from - 0.6, FLOOR, 0.3), walls.east(from - 0.6, top, 0.3)], 2, 0.09, PLATE, [0, 0, 1]);
  }
  bareBrick(w, walls.east, [door[0] - 6.6, FLOOR + 1.6], [0.9, 1.4], 431, OPEN);
  // A loose pad leans there, with teal boxes and the big grey case with cut corners.
  w.quad([right - 1, FLOOR, z + 3.4], [right - 0.8, FLOOR, z + 5.6], [right - 0.34, FLOOR + 2.4, z + 5.6], [right - 0.5, FLOOR + 2.4, z + 3.5], pads, [[0, 0], [2.2, 0], [2.2, 2.4], [0, 2.4]]);
  const teal = look("steel", [0.24, 0.5, 0.48], OPEN);
  for (const [boxX, boxY, boxZ, size] of [[right - 1.4, 0, z + 6.8, 1], [right - 1.3, 0.62, z + 6.9, 0.8], [right - 1.3, 0, z - 3.6, 1], [right - 1.5, 0, z - 5, 1.1]]) {
    crate(w, [boxX, FLOOR + boxY, boxZ], [0.9 * size, 0.6 * size, 1.3 * size], teal, 0.1);
  }
  bigCase(w, [right - 3.6, FLOOR, z + 7.2]);
  // Steel under the ceiling, thin lamps in rows, and pipes.
  for (let index = 0; index < 6; index += 1) {
    const at = left + 3 + index * 5.6;
    girder(w, [at, top - 0.5, back], [at, top - 0.5, front], 0.6, BLACK);
  }
  for (const [lampX, lampZ] of [[-154, -43.6], [-154, -32.4], [-158.6, -44.6], [-158.6, -31.4], [-163.4, -46], [-163.4, -30]]) {
    w.box([lampX, top - 1.3, lampZ], [1.9, 0.07, 0.12], COLD);
    w.box([lampX, top - 1.22, lampZ], [2.1, 0.1, 0.26], BLACK);
    shine.push([lampX, top - 1.5, lampZ, 1.6, 0.9, 0.94, 1, 0.4]);
  }
  pipes(w, [[left, top - 1.8, back + 1.2], [right, top - 1.8, back + 1.2]], 3, 0.14, BLACK, [0, 0.5, 0]);
  return shine;
}

// The big grey case with six cut corners, ribs, and white hoops at its feet.
function bigCase(w, [x, y, z]) {
  const paint = look("steel", [0.52, 0.53, 0.55], OPEN);
  const line = [[-1.3, 0.3], [-0.8, 0.06], [0.8, 0.06], [1.3, 0.3], [1.3, 1.2], [0.8, 1.6], [-0.8, 1.6], [-1.3, 1.2]];
  const row = (shift, size) => {
    return line.map(([u, v]) => {
      return [x + shift, y + 0.8 + (v - 0.8) * size, z + u * size];
    });
  };
  w.skin([row(-0.8, 0.9), row(-0.66, 1), row(0.66, 1), row(0.8, 0.9)], paint, { isRound: true, sharp: 0.9 });
  for (const shift of [-0.8, 0.8]) {
    const places = row(shift, 0.9);
    for (const [one, two, three, four] of [[0, 1, 2, 3], [0, 3, 4, 7], [7, 4, 5, 6]]) {
      w.quad(places[one], places[two], places[three], places[four], paint);
    }
    for (const u of [-0.6, 0, 0.6]) {
      w.bar([x + shift * 1.02, y + 0.3, z + u], [x + shift * 1.02, y + 1.4, z + u], 0.08, 0.12, WHITE);
    }
  }
  w.box([x, y + 0.03, z], [1.9, 0.06, 2.3], BLACK, "bottom");
}

// One machine beside the white floor. `side` is -1 in the north and 1 in the south. A taut
// strap of threads leans outwards to the ceiling, a slack one swings off to the wall.
function machine(w, x, side, seed) {
  const { z, top } = FORGE;
  const base = FLOOR + 0.24;
  const foot = z + side * (HALF + 1.4);
  const out = [0, 0, side];
  const along = [1, 0, 0];
  const strap = (wide, places) => {
    for (let index = 0; index < places.length - 1; index += 1) {
      const [one, two] = [places[index], places[index + 1]];
      w.quad(add(one, along, -wide / 2), add(one, along, wide / 2), add(two, along, wide / 2), add(two, along, -wide / 2), THREAD, [[seed, index], [seed + wide * 4, index], [seed + wide * 4, index + 1], [seed, index + 1]]);
    }
  };
  strap(0.86, [[x - 0.6, base + 0.7, foot - side * 0.5], [x - 1.1, (base + top) / 2, foot + side * 0.3], [x - 1.6, top - 0.3, foot + side * 1.2]]);
  strap(0.86, [[x - 0.6, base + 0.7, foot - side * 0.36], [x - 1.1, (base + top) / 2, foot + side * 0.5], [x - 1.6, top - 0.3, foot + side * 1.46]]);
  const steps = [6, 9, 14][w.detail];
  strap(1.1, Array.from({ length: steps + 1 }, (empty, index) => {
    const share = index / steps;
    return [x + 1 - 1.2 * share, base + 1 + (top - base - 2.4) * share ** 2.4, foot + side * (0.6 + 8.6 * share ** 0.9)];
  }));
  // The machine: a white trough on a dark foot, cheeks with bolts, rollers and an arm.
  w.within([x, base, foot], along, [0, 1, 0], out, () => {
    w.box([0.3, 0.08, 0.2], [3.2, 0.16, 2], BLACK, "bottom");
    w.box([0.3, 0.42, 0.2], [3.4, 0.54, 1.9], WHITE, "bottom");
    w.box([0.3, 0.76, 0.5], [2.6, 0.2, 1], PLATE);
    for (const end of [-1.3, 0.1]) {
      w.box([end, 0.78, -0.42], [0.16, 0.76, 0.74], PLATE);
      w.box([end, 1.12, -0.42], [0.2, 0.18, 0.5], WHITE);
      if (w.detail > 0) {
        for (const [boltY, boltZ] of [[0.6, -0.62], [0.96, -0.6], [0.78, -0.22]]) {
          w.turned([end - 0.09, boltY, boltZ], [-1, 0, 0], [[0, 0.07], [0.03, 0.07], [0.04, 0.01]], 7, WHITE);
        }
      }
    }
    w.turned([-1.3, 0.72, -0.42], [1, 0, 0], [[0, 0.16], [1.4, 0.16]], [7, 10, 14][w.detail], BLACK);
    w.turned([0.4, 0.96, 0.6], [1, 0, 0], [[0, 0.02], [0, 0.26], [1.3, 0.26], [1.3, 0.02]], [7, 10, 16][w.detail], PLATE);
    // The bent arm with a small green lamp at its elbow.
    w.bar([0.4, 0.8, -0.2], [0.9, 1.5, 0.3], 0.2, 0.26, WHITE, { hasEnds: true });
    w.bar([0.9, 1.5, 0.3], [1.7, 0.8, 0.5], 0.18, 0.24, WHITE, { hasEnds: true });
    w.box([0.9, 1.52, 0.24], [0.3, 0.24, 0.24], PLATE);
    w.box([0.9, 1.52, 0.08], [0.12, 0.12, 0.1], look("lamp", [0.6, 1, 0.76], 0.9));
    w.turned([1.98, 0.5, 0.2], [0, 0, 1], [[0, 0.02], [0, 0.4], [0.24, 0.4], [0.24, 0.02]], [8, 12, 18][w.detail], BLACK);
  });
  return [[x + 0.9, base + 1.52, foot + side * 0.02, 0.8, 0.6, 1, 0.76, 0.4]];
}

// The round stage with its ring, the loom and the figure, the veil of threads behind it,
// benches at its edge, and the machines along the way in.
export function buildForgeStage(w) {
  const shine = [];
  const { x, z, radius, top } = FORGE;
  const sides = [28, 44, 64][w.detail];
  const high = FLOOR + 0.78;
  roundWall(w, [x, z], [[radius + 1.1, FLOOR], [radius + 1.1, FLOOR + 0.37], [radius + 0.5, FLOOR + 0.37], [radius + 0.5, high - 0.1], [radius + 0.6, high - 0.1], [radius + 0.6, high]], 0, ROUND, sides, look("steel", [0.3, 0.31, 0.33], OPEN), { sharp: 0.9 });
  flatRing(w, [x, high, z], 0.02, radius + 0.6, 0, ROUND, sides, GLOSS);
  for (const [inner, outer] of [[radius + 0.2, radius + 0.3], [3.4, 3.46], [1.7, 1.76]]) {
    flatRing(w, [x, high + 0.015, z], inner, outer, 0, ROUND, sides, BLACK);
  }
  ringAt(w, [x, high - 0.3, z], radius + 0.52, 0.04, 0.1, look("lamp", [0.86, 0.94, 1], 0.3), sides);
  // The way from the white floor up to it.
  edgedStairs(w, [x + radius + 0.5, high, z], [x + radius + 1.4, RAISED, z], 3.4, 2, WHITE, { edge: BLACK });
  // A thin dark ring on slim posts, with only a few short pieces of light on it.
  const ringRadius = 3.5;
  const ringHigh = high + 3.5;
  ringAt(w, [x, ringHigh, z], ringRadius, 0.09, 0.08, BLACK, sides);
  ringAt(w, [x, ringHigh + 0.55, z], ringRadius, 0.07, 0.07, BLACK, sides);
  for (let index = 0; index < 8; index += 1) {
    const turn = (index / 8) * ROUND + 0.2;
    const at = [x + Math.cos(turn) * (ringRadius + 0.04), 0, z + Math.sin(turn) * (ringRadius + 0.04)];
    w.bar([at[0], ringHigh, at[2]], [at[0], ringHigh + 0.6, at[2]], 0.05, 0.05, BLACK);
    if (index % 2 === 0) {
      w.bar([at[0], high, at[2]], [at[0], ringHigh, at[2]], 0.07, 0.07, BLACK);
    } else {
      ringAt(w, [x, ringHigh - 0.05, z], ringRadius + 0.01, 0.07, 0.04, COLD, 6, turn - 0.22, turn + 0.22);
      shine.push([at[0], ringHigh, at[2], 1.2, 0.86, 0.94, 1, 0.5]);
    }
    w.bar([x + Math.cos(turn) * 0.5, ringHigh + 1.6, z + Math.sin(turn) * 0.5], [at[0], ringHigh + 0.58, at[2]], 0.03, 0.03, BLACK);
  }
  // A frame of beams high over it, round the shaft the light falls through.
  for (let index = 0; index < 6; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const turn = (step / 6) * ROUND;
      return [x + Math.cos(turn) * 3.4, top - 1.5, z + Math.sin(turn) * 3.4];
    });
    w.truss(one, two, { wide: 0.3, high: 0.6, bay: 1.1, thick: 0.1, strut: 0.06, look: BLACK, sides: "left" });
    w.bar(one, [one[0], top, one[2]], 0.12, 0.12, BLACK);
  }
  w.turned([x, top - 0.08, z], [0, -1, 0], [[0, 2.2], [0.05, 0.02]], sides, look("lamp", [0.6, 0.94, 0.9], 0.8));
  for (let index = 0; index < 5; index += 1) {
    shine.push([x, top - 0.8 - index * 1.1, z, 3.6 - index * 0.2, 0.44, 0.86, 0.82, 0.2]);
  }
  shine.push(...loom(w, [x, high, z], ringHigh));
  veil(w);
  for (const [index, at] of [-157.2, -160.8, -164.4].entries()) {
    for (const side of [-1, 1]) {
      shine.push(...machine(w, at, side, index * 2 + side));
    }
  }
  // Benches at the edge of the stage, with blue screens and folded cloth.
  for (const [turn, far, long] of [[2.4, 4.4, 2.8], [3.2, 4.6, 3], [4.1, 4.4, 2.8], [1.3, 7.6, 2.4], [-1.3, 7.6, 2.4]]) {
    shine.push(...bench(w, turn, far, long));
  }
  signOn(w, wallsOf(FORGE).west, [14.9, 19.1, FLOOR + 5.2, FLOOR + 8.6], 0.03, "shield", [0.3, 0.3, 0.32], OPEN);
  shine.push(ceilingLamp(w, [x + 6, top - 1.2, z], [1.4, 0.2], [0.86, 0.94, 1], { size: 2 }));
  return shine;
}

// The loom: panes of pale light that open like wings round a stem of steel, and a slender
// jointed figure that hangs from it over the stage.
function loom(w, [x, high, z], ringHigh) {
  const shine = [];
  const { top } = FORGE;
  const steel = look("steel", [0.62, 0.66, 0.68], OPEN);
  const pane = look("lamp", [0.74, 0.96, 0.94], 0.5);
  w.turned([x, ringHigh + 0.4, z], [0, 1, 0], [[0, 0.12], [0.2, 0.34], [1.6, 0.3], [1.8, 0.5], [top - ringHigh - 0.6, 0.5]], [8, 12, 16][w.detail], steel);
  for (let index = 0; index < 6; index += 1) {
    const turn = (index / 6) * ROUND + 0.5;
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    const side = [-way[2], 0, way[0]];
    const root = [x, ringHigh, z];
    const at = (out, up, aside) => {
      return add(add(add(root, way, out), [0, 1, 0], up), side, aside);
    };
    w.quad(at(0.5, 0.5, -0.16), at(0.5, 0.5, 0.16), at(1.3, 2.1, 0.4), at(1.3, 2.1, -0.4), pane);
    w.quad(at(1.32, 2.2, -0.4), at(1.32, 2.2, 0.4), at(1.1, 3, 0.3), at(1.1, 3, -0.3), pane);
    for (const aside of [-1, 1]) {
      w.bar(at(0.46, 0.44, 0.2 * aside), at(1.3, 2.14, 0.46 * aside), 0.07, 0.09, steel);
    }
    w.bar(at(0.3, 1.8, 0), at(1.3, 2.15, 0), 0.09, 0.12, WHITE);
    w.bar(at(0.34, 0.2, 0), at(0.24, -0.7, 0), 0.04, 0.06, steel);
  }
  shine.push([x, ringHigh + 1.4, z, 4.6, 0.6, 0.96, 0.9, 0.6]);
  // The figure: a head, a ribbed chest, a waist, arms and legs of thin steel, seen green
  // from the lamps round it. It isn't whole yet: its legs end over the floor.
  const pale = look("steel", [0.6, 0.72, 0.6], OPEN);
  const turnedSides = [6, 9, 14][w.detail];
  w.bar([x, ringHigh + 0.4, z], [x, ringHigh - 0.5, z], 0.05, 0.05, steel);
  w.turned([x, ringHigh - 0.76, z], [0, 1, 0], [[0, 0.05], [0.08, 0.12], [0.2, 0.13], [0.28, 0.02]], turnedSides, pale);
  w.turned([x, ringHigh - 1.5, z], [0, 1, 0], [[0, 0.1], [0.14, 0.15], [0.44, 0.22], [0.6, 0.18], [0.7, 0.05]], turnedSides, pale);
  w.turned([x, ringHigh - 1.84, z], [0, 1, 0], [[0, 0.04], [0.08, 0.17], [0.2, 0.14], [0.34, 0.08]], turnedSides, pale);
  for (const side of [-1, 1]) {
    const shoulder = [x + 0.05, ringHigh - 0.94, z + side * 0.24];
    const elbow = [x + 0.12, ringHigh - 1.4, z + side * 0.42];
    const hip = [x, ringHigh - 1.8, z + side * 0.11];
    const knee = [x + 0.1, ringHigh - 2.3, z + side * 0.13];
    w.bar(shoulder, elbow, 0.08, 0.08, pale);
    w.bar(elbow, [x + 0.3, ringHigh - 1.76, z + side * 0.36], 0.06, 0.06, pale);
    w.bar(hip, knee, 0.1, 0.1, pale);
    w.bar(knee, [x, ringHigh - 2.72, z + side * 0.12], 0.07, 0.07, pale);
    w.box(elbow, [0.1, 0.1, 0.1], BLACK);
    w.box(knee, [0.12, 0.12, 0.12], BLACK);
    w.box([x + 0.5, ringHigh - 0.9, z + side * 0.7], [0.08, 0.4, 0.08], look("lamp", [0.5, 1, 0.6], 0.9));
    w.bar([x + 0.5, ringHigh - 0.7, z + side * 0.7], [x, ringHigh + 0.4, z + side * 0.3], 0.04, 0.04, steel);
  }
  shine.push([x + 0.4, ringHigh - 1.1, z, 2, 0.5, 1, 0.56, 0.7]);
  // A pointed glass under it, and a round table with a pale light.
  w.turned([x, high, z], [0, 1, 0], [[0, 0.8], [0.1, 0.8], [0.14, 0.6], [0.4, 0.5], [0.44, 0.02]], turnedSides, WHITE);
  return shine;
}

// The veil: threads from the ceiling to a low frame behind the stage, in slack bows.
function veil(w) {
  const { x, z, top } = FORGE;
  const threads = look("strands", [0.7, 0.66, 0.72], OPEN);
  const parts = 8;
  const steps = [4, 7, 11][w.detail];
  const grain = [2, 3, 5][w.detail];
  for (let part = 0; part < parts; part += 1) {
    const from = 1.5 + (part * 3.28) / parts;
    const to = 1.5 + ((part + 0.94) * 3.28) / parts;
    const place = (column, step) => {
      const share = step / steps;
      const across = column / grain;
      const turn = from + (to - from) * across;
      const slack = Math.sin(across * Math.PI);
      const far = 3.2 + 5.6 * share ** 1.8 - 0.7 * slack * Math.sin(share * Math.PI);
      const y = top - 0.6 - (top - 0.6 - FLOOR - 1.4) * share ** 0.8 - 0.8 * slack * (1 - share) * share * 4;
      return [x + Math.cos(turn) * far, y, z + Math.sin(turn) * far];
    };
    for (let step = 0; step < steps; step += 1) {
      for (let column = 0; column < grain; column += 1) {
        w.quad(place(column, step + 1), place(column + 1, step + 1), place(column + 1, step), place(column, step), threads, [[part * 3 + column * 0.6, step], [part * 3 + column * 0.6 + 0.6, step], [part * 3 + column * 0.6 + 0.6, step + 1], [part * 3 + column * 0.6, step + 1]]);
      }
    }
    const [one, two] = [place(0, steps), place(grain, steps)];
    w.bar(one, two, 0.3, 0.26, BLACK, { hasEnds: true });
    w.bar([one[0], FLOOR, one[2]], one, 0.2, 0.2, BLACK);
  }
  // Loose threads from the frame of beams to all sides.
  for (let index = 0; index < [8, 14, 22][w.detail]; index += 1) {
    const turn = index * 2.399;
    const far = 6 + 5 * chanceAt(index, 1, 201);
    rope(w, [x + Math.cos(turn) * 3.4, top - 1.6, z + Math.sin(turn) * 3.4], [x + Math.cos(turn + 0.4) * far, top - 0.4, z + Math.sin(turn + 0.4) * far], 0.9, look("steel", [0.7, 0.7, 0.72], OPEN), { thick: 0.02 });
  }
}

// A bench on dark legs: a white top, a pane of blue light, and rolls of cloth.
function bench(w, turn, far, long) {
  const { x, z, radius } = FORGE;
  const way = [Math.cos(turn), 0, Math.sin(turn)];
  const side = [-way[2], 0, way[0]];
  let y = FLOOR + 0.78;
  if (far > radius + 1) {
    y = FLOOR + 0.24;
  }
  const at = add([x, y, z], way, far);
  w.within(at, side, [0, 1, 0], way, () => {
    w.box([0, 0.44, 0], [long, 0.88, 0.8], BLACK, "bottom");
    w.box([0, 0.5, 0], [long * 0.7, 0.5, 0.92], WHITE);
    w.box([0, 0.94, 0], [long + 0.2, 0.1, 1.1], WHITE);
    w.quad([-0.7, 1.05, 0.2], [0.4, 1.05, 0.2], [0.4, 1.7, 0.34], [-0.7, 1.7, 0.34], look("lamp", [0.3, 0.8, 0.94], 0.34));
    w.box([-0.15, 1.02, 0.2], [0.5, 0.08, 0.3], PLATE);
    for (let roll = 0; roll < 3; roll += 1) {
      w.turned([long * 0.24, 1.07 + 0.12 * Math.floor(roll / 2), -0.2 + 0.2 * (roll % 2)], [1, 0, 0], [[0, 0.02], [0, 0.09], [0.5, 0.09], [0.5, 0.02]], [6, 8, 12][w.detail], look("cloth", [[0.6, 0.05, 0.07], [0.7, 0.68, 0.66], [0.2, 0.24, 0.3]][roll], OPEN));
    }
  });
  return [[...add(at, [0, 1, 0], 1.5), 1.6, 0.36, 0.8, 0.95, 0.24]];
}

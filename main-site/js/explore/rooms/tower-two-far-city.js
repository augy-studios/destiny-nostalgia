// Explore: the houses of the City below the Tower of Destiny 2, and the far part of the
// great wall round it. Low houses with many red roofs stand close together on the right,
// taller blocks of glass right below and on the left, and farther out it thins into haze.
// tower-two-far.js puts them into its mesh.
import { LEVELS, WALL } from "./tower-two-plan.js";
import { chanceAt } from "./tower-two-welder.js";

// The quarters: the middle [x, z], how far they reach, how tall their middle is, and how
// many of the houses are of glass.
const QUARTERS = [
  [-330, 330, 260, 30, 0.1], [40, 330, 230, 64, 0.5], [420, 360, 280, 74, 0.6], [-680, 560, 300, 24, 0.05], [-180, 700, 300, 44, 0.2], [300, 800, 300, 58, 0.45],
  [780, 760, 320, 40, 0.3], [-520, 1060, 320, 26, 0.05], [40, 1250, 360, 34, 0.15], [560, 1400, 380, 46, 0.3], [-300, 1750, 380, 22, 0.05], [1150, 1500, 380, 30, 0.2], [420, 2250, 460, 36, 0.2],
];
// How many plots a quarter has along each side, for each detail of the welder.
const PLOTS = { 2: 19, 1: 14, 0: 8 };
// Three shades of red, slate, pale plaster and sand.
const ROOFS = [[0.62, 0.34, 0.33], [0.62, 0.44, 0.42], [0.4, 0.43, 0.5], [0.5, 0.53, 0.58], [0.72, 0.69, 0.71], [0.58, 0.55, 0.55]];
const WALLS = [[0.68, 0.65, 0.66], [0.6, 0.61, 0.66], [0.72, 0.68, 0.68], [0.5, 0.54, 0.62]];
const GLASS = [[0.36, 0.52, 0.6], [0.42, 0.56, 0.62], [0.32, 0.44, 0.56]];
// How strongly a face shows windows: none on roofs and on the great wall.
export const PLAIN = 0;
export const WINDOWS = 1;

// A box with walls that may lean in, and a roof that may rise to a point.
// `box` is { x, z, wide, long, low, top, narrow, turn, peak, wall, roof, windows }.
export function addBuilding(face, box) {
  const { x, z, wide, long, low, top, narrow, turn, peak, wall, roof, windows } = box;
  const right = [Math.cos(turn), Math.sin(turn)];
  const back = [-Math.sin(turn), Math.cos(turn)];
  function at(one, two, y, share) {
    return [x + (right[0] * one * wide + back[0] * two * long) * share, y, z + (right[1] * one * wide + back[1] * two * long) * share];
  }
  const slope = peak / Math.max(Math.min(wide, long), 1);
  const lean = 1 / Math.hypot(1, slope);
  for (const [one, two, three, four] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
    const way = [(one + three) / 2, (two + four) / 2];
    const outwards = [right[0] * way[0] + back[0] * way[1], 0, right[1] * way[0] + back[1] * way[1]];
    face([at(one, two, low, 1), at(three, four, low, 1), at(three, four, top, narrow), at(one, two, top, narrow)], outwards, 2, wall, windows);
    if (peak > 0) {
      const tip = at(0, 0, top + peak, 1);
      face([at(one, two, top, narrow), at(three, four, top, narrow), tip, tip], [outwards[0] * slope * lean, lean, outwards[2] * slope * lean], 2, roof, PLAIN);
    }
  }
  if (peak === 0) {
    face([at(-1, -1, top, narrow), at(1, -1, top, narrow), at(1, 1, top, narrow), at(-1, 1, top, narrow)], [0, 1, 0], 2, roof, PLAIN);
  }
}

// One quarter: plots in crooked rows, some left open as squares.
function addQuarter(face, detail, [middleX, middleZ, reach, tall, glass], quarter) {
  const plots = PLOTS[detail];
  const size = (reach * 2) / plots;
  const turn = chanceAt(quarter, 1, 7) * 1.4;
  for (let row = 0; row < plots; row += 1) {
    for (let column = 0; column < plots; column += 1) {
      const plot = row * plots + column;
      const along = (column + 0.5 + (chanceAt(plot, quarter, 1) - 0.5) * 0.4) * size - reach;
      const across = (row + 0.5 + (chanceAt(plot, quarter, 2) - 0.5) * 0.4) * size - reach;
      const far = Math.hypot(along, across) / reach;
      const isSquare = chanceAt(Math.floor(row / 3), Math.floor(column / 3), quarter + 60) < 0.07;
      if (far > 0.8 + 0.3 * chanceAt(plot, quarter, 3) || isSquare) {
        continue;
      }
      const luck = chanceAt(plot, quarter, 4);
      const high = 11 + 15 * luck + tall * Math.max(1.15 - far, 0) * chanceAt(plot, quarter, 5) ** 1.6;
      const box = {
        x: middleX + Math.cos(turn) * along - Math.sin(turn) * across,
        z: middleZ + Math.sin(turn) * along + Math.cos(turn) * across,
        wide: Math.min(size * 0.45, 19) * (0.6 + 0.4 * chanceAt(plot, quarter, 6)),
        long: Math.min(size * 0.45, 19) * (0.6 + 0.4 * chanceAt(plot, quarter, 8)),
        low: LEVELS.ground - 2,
        top: LEVELS.ground + high,
        narrow: 1,
        turn: turn + (chanceAt(plot, quarter, 9) - 0.5) * 0.16,
        peak: 0,
        wall: WALLS[Math.floor(chanceAt(plot, quarter, 10) * WALLS.length)],
        roof: ROOFS[Math.floor(chanceAt(plot, quarter, 11) * ROOFS.length)],
        windows: WINDOWS,
      };
      // Most roofs are flat, and some of the lowest slope a little.
      if (high < 16 && luck < 0.5) {
        box.peak = 3;
      }
      if (high > 24 && chanceAt(plot, quarter, 12) < glass) {
        box.wall = GLASS[Math.floor(chanceAt(plot, quarter, 13) * GLASS.length)];
        box.roof = [0.6, 0.62, 0.68];
      }
      addBuilding(face, box);
      if (high > 44 && detail > 0) {
        // A smaller block on top of a tall one.
        addBuilding(face, { ...box, wide: box.wide * 0.62, long: box.long * 0.62, low: box.top - 1, top: box.top + high * 0.28 });
      }
    }
  }
}

// All quarters, and far out in the haze a few lone towers: two pale needles and a dark slab.
export function addCity(face, detail) {
  QUARTERS.forEach((quarter, index) => {
    addQuarter(face, detail, quarter, index);
  });
  const { ground } = LEVELS;
  const pale = [0.86, 0.85, 0.88];
  const needle = { narrow: 0.42, turn: 0.4, peak: 0, low: ground, wall: pale, roof: pale, windows: PLAIN };
  addBuilding(face, { ...needle, x: 560, z: 3500, wide: 34, long: 20, top: ground + 330 });
  addBuilding(face, { ...needle, x: 604, z: 3510, wide: 16, long: 16, top: ground + 250 });
  addBuilding(face, { ...needle, x: 1250, z: 3900, wide: 26, long: 22, top: ground + 300 });
  addBuilding(face, { ...needle, x: -560, z: 3700, wide: 24, long: 24, narrow: 0.94, top: ground + 260, wall: [0.4, 0.44, 0.54], roof: [0.4, 0.44, 0.54], windows: WINDOWS });
  addBuilding(face, { ...needle, x: -210, z: 4100, wide: 14, long: 14, top: ground + 230 });
}

// Where the wall goes on from the Tower: to the left (1) far out, pale and even, and to the
// right (-1) only a short way, dark and broken. Straight ahead there is none.
const ARMS = [
  { side: 1, reach: 1.02, steps: { 2: 56, 1: 36, 0: 20 }, wall: [0.66, 0.65, 0.68], dark: [0.52, 0.53, 0.58], broken: 5 },
  { side: -1, reach: 0.68, steps: { 2: 26, 1: 18, 0: 10 }, wall: [0.4, 0.42, 0.48], dark: [0.3, 0.32, 0.38], broken: 24 },
];

// The two arms of the wall from the angle `from` on. They sink into the land at their ends.
export function addFarWall(face, detail, from) {
  const { ground } = LEVELS;
  function onRing(angle, radius, y) {
    return [Math.sin(angle) * radius, y, WALL.z - Math.cos(angle) * radius];
  }
  const inner = WALL.radius - 34;
  const outer = WALL.radius + WALL.half;
  for (const arm of ARMS) {
    const steps = arm.steps[detail];
    for (let index = 0; index < steps; index += 1) {
      const start = arm.side * (from + ((arm.reach - from) * index) / steps);
      const end = arm.side * (from + ((arm.reach - from) * (index + 1)) / steps);
      const half = (start + end) / 2;
      const inwards = [-Math.sin(half), 0, Math.cos(half)];
      const outwards = [-inwards[0], 0, -inwards[2]];
      const sunk = (index / steps) ** 2 * (LEVELS.wall - ground - 30);
      const top = LEVELS.wall - sunk - arm.broken * chanceAt(index, arm.side + 3, 9);
      const foot = ground + 0.3 * (top - ground);
      const stone = arm.wall.map((value) => {
        return value * (0.92 + 0.12 * chanceAt(index, 5, 9));
      });
      face([onRing(start, inner - 40, ground), onRing(end, inner - 40, ground), onRing(end, inner - 12, foot), onRing(start, inner - 12, foot)], inwards, 2, arm.dark, PLAIN);
      face([onRing(start, inner - 12, foot), onRing(end, inner - 12, foot), onRing(end, inner, top), onRing(start, inner, top)], inwards, 2, stone, PLAIN);
      face([onRing(start, inner, top), onRing(end, inner, top), onRing(end, outer, top), onRing(start, outer, top)], [0, 1, 0], 2, stone, PLAIN);
      face([onRing(start, outer, top), onRing(end, outer, top), onRing(end, outer + 20, ground), onRing(start, outer + 20, ground)], outwards, 2, stone, PLAIN);
      // A rib covers the step between two stretches.
      const [x, , z] = onRing(start, inner + 4, 0);
      addBuilding(face, { x, z, wide: 7, long: 27, low: ground, top: top + 10, narrow: 0.86, turn: start, peak: 0, wall: arm.wall, roof: arm.dark, windows: PLAIN });
      // On the broken arm, frames and huts are left from the work on it.
      if (arm.side < 0) {
        const [hutX, , hutZ] = onRing(half, inner + 30, 0);
        addBuilding(face, { x: hutX, z: hutZ, wide: 9 + 9 * chanceAt(index, 6, 9), long: 12, low: top - 1, top: top + 6 + 26 * chanceAt(index, 7, 9), narrow: 0.94, turn: half, peak: 0, wall: arm.dark, roof: stone, windows: WINDOWS });
        const [deckX, , deckZ] = onRing(half, inner - 26, 0);
        addBuilding(face, { x: deckX, z: deckZ, wide: 20, long: 13, low: foot + (top - foot) * 0.35 * chanceAt(index, 8, 9), top: foot + (top - foot) * (0.45 + 0.4 * chanceAt(index, 9, 9)), narrow: 1, turn: half, peak: 0, wall: arm.dark, roof: arm.dark, windows: WINDOWS });
      }
    }
  }
}

// Explore: Ada-1's room in the Annex of the Tower of Destiny 2: a round white stage in
// the dark with the loom over it, white threads from ring to floor, benches, screens in
// the air, and walls of red panels.
import { FORGE, LEVELS } from "./tower-two-plan.js";
import { add, chanceAt } from "./spacewalk-welder.js";
import { PAINTS, ceilingLamp, crate, flatRing, girder, holed, look, lump, patch, pipes, plane, roundWall, rope, sign, signOn, slab } from "./tower-two-parts.js";

const FLOOR = LEVELS.forge;
const BLACK = look("steel", [0.12, 0.12, 0.15], 0.02);
const WHITE = look("stone", [0.74, 0.73, 0.74], 0.02);
const GREY = look("concrete", [0.34, 0.33, 0.38], 0.02);
const COLD = look("lamp", [0.86, 0.9, 1], 1);

function ringAt(w, [x, y, z], radius, wide, high, paint, sides) {
  roundWall(w, [x, z], [[radius, y], [radius + wide, y], [radius + wide, y + high], [radius, y + high], [radius, y]], 0, Math.PI * 2, sides, paint, { sharp: 0.9 });
}

// The room itself: its floor, its walls with red panels, and its ceiling.
export function buildForgeRoom(w) {
  const shine = [];
  const { left, right, back, front, top } = FORGE;
  const wide = right - left;
  const deep = front - back;
  slab(w, left, right, back, front, FLOOR, look("stone", [0.5, 0.49, 0.51], 0.02));
  // Red lines run along its paths.
  for (const z of [-37.4, -21.6]) {
    w.box([(left + right) / 2, FLOOR + 0.015, z], [right - left - 1, 0.03, 0.36], look("steel", [0.5, 0.04, 0.05], 0.02), "bottom");
  }
  slab(w, left, right, back, front, top, look("concrete", [0.14, 0.14, 0.18], 0.01));
  const walls = [[plane([left, 0, back], [1, 0]), wide], [plane([right, 0, front], [-1, 0]), wide], [plane([left, 0, front], [0, -1]), deep]];
  const east = plane([right, 0, back], [0, 1]);
  const door = [-31.6 - back, -28.4 - back];
  for (const [on, long] of walls) {
    patch(w, on, [0, long, FLOOR, top], GREY);
  }
  holed(w, east, [0, deep, FLOOR, top], [[...door, FLOOR, FLOOR + 3.8]], GREY);
  // Red panels between black ribs, with a pale line at their foot.
  const red = look("panel", [0.46, 0.05, 0.04], 0.02);
  for (const [index, [on, long]] of [...walls, [east, deep]].entries()) {
    const count = Math.round(long / 4.6);
    for (let part = 0; part <= count; part += 1) {
      const u = Math.min(Math.max((long * part) / count, 0.3), long - 0.3);
      lump(w, on, [u - 0.3, u + 0.3, FLOOR, top], 0, 0.8, BLACK);
      if (part === count) {
        continue;
      }
      const middle = (long * (part + 0.5)) / count;
      const half = long / count / 2 - 0.5;
      const isDoor = index === 3 && middle + half > door[0] && middle - half < door[1];
      if (isDoor) {
        continue;
      }
      if (index === 1 || (index === 3 && part > 3) || (index === 2 && part % 2 === 0)) {
        lump(w, on, [middle - half, middle + half, FLOOR + 0.8, FLOOR + 3.6], 0, 0.24, red);
        lump(w, on, [middle - half, middle + half, FLOOR + 3.7, FLOOR + 6.4], 0, 0.24, red);
        lump(w, on, [middle - half, middle + half, FLOOR, FLOOR + 0.6], 0, 0.5, WHITE);
      } else {
        lump(w, on, [middle - half, middle + half, FLOOR + 0.6, FLOOR + 6.4], 0, 0.16, look("panel", [0.22, 0.22, 0.28], 0.02));
        lump(w, on, [middle - half + 0.3, middle + half - 0.3, FLOOR + 0.4, FLOOR + 0.5], 0.16, 0.2, COLD);
        shine.push([...on(middle, FLOOR + 0.6, 0.6), 3, 0.6, 0.6, 1, 0.34]);
      }
    }
    lump(w, on, [0, long, top - 1.2, top - 0.6], 0, 0.6, BLACK);
  }
  // Frames of light in the ceiling, over beams.
  for (let index = 0; index < 7; index += 1) {
    const x = left + 3.4 + index * 6.7;
    girder(w, [x, top - 0.6, back], [x, top - 0.6, front], 0.7, BLACK);
  }
  for (const [x, z] of [[-172, -37], [-172, -22], [-148, -37], [-148, -22], [-160, -41.6], [-160, -17.4]]) {
    for (const [sideX, sideZ, sizeX, sizeZ] of [[0, 0.9, 3.4, 0.14], [0, -0.9, 3.4, 0.14], [1.7, 0, 0.14, 1.9], [-1.7, 0, 0.14, 1.9]]) {
      w.box([x + sideX, top - 1.5, z + sideZ], [sizeX, 0.12, sizeZ], COLD);
    }
    w.box([x, top - 1.44, z], [4, 0.06, 2.4], BLACK);
    for (const side of [-1.6, 1.6]) {
      w.bar([x + side, top - 1.4, z], [x + side, top, z], 0.06, 0.06, BLACK);
    }
    shine.push([x, top - 1.8, z, 6, 0.72, 0.72, 1, 0.34]);
  }
  pipes(w, [[left, top - 2.2, back + 0.8], [right, top - 2.2, back + 0.8]], 3, 0.14, BLACK, [0, 0.5, 0]);
  // Black frames of glass stand in front of the door, with a screen in the air beside.
  for (const z of [-34.4, -31.6, -28.4, -25.6]) {
    w.bar([-150.4, FLOOR, z], [-150.4, FLOOR + 5.4, z], 0.24, 0.24, BLACK);
  }
  w.bar([-150.4, FLOOR + 5.4, -34.4], [-150.4, FLOOR + 5.4, -25.6], 0.3, 0.3, BLACK, { hasEnds: true });
  w.bar([-150.4, FLOOR + 0.1, -34.4], [-150.4, FLOOR + 0.1, -31.6], 0.3, 0.2, BLACK);
  w.bar([-150.4, FLOOR + 0.1, -28.4], [-150.4, FLOOR + 0.1, -25.6], 0.3, 0.2, BLACK);
  // Weapons in lit cases on both sides of the way in.
  for (const z of [-36.6, -23.4]) {
    for (let index = 0; index < 3; index += 1) {
      const x = -138.6 - index * 3.6;
      crate(w, [x, FLOOR, z], [2.8, 1.1, 1.3], BLACK, 0);
      w.box([x, FLOOR + 1.14, z], [2.6, 0.06, 1.1], COLD, "bottom");
      w.box([x, FLOOR + 2.7, z], [2.8, 0.1, 0.24], BLACK);
      w.box([x, FLOOR + 1.9, z], [1.5, 0.14, 0.1], look("steel", [0.5, 0.5, 0.56], 0.02));
      w.box([x + 0.5, FLOOR + 1.76, z], [0.2, 0.34, 0.08], look("brass", [0.5, 0.36, 0.18], 0.02));
      for (const side of [-1.36, 1.36]) {
        w.bar([x + side, FLOOR + 1.1, z], [x + side, FLOOR + 2.7, z], 0.08, 0.08, BLACK);
      }
      shine.push([x, FLOOR + 1.3, z, 2.2, 0.8, 0.85, 1, 0.4]);
    }
  }
  return shine;
}

// The stage with its rings, the loom, the threads and the benches.
export function buildForgeStage(w) {
  const shine = [];
  const { x, z, radius, top } = FORGE;
  const round = Math.PI * 2;
  const sides = [28, 44, 64][w.detail];
  const high = FLOOR + 0.5;
  roundWall(w, [x, z], [[radius + 1, FLOOR], [radius + 1, FLOOR + 0.2], [radius + 0.5, FLOOR + 0.2], [radius + 0.5, high]], 0, round, sides, BLACK, { sharp: 0.9 });
  flatRing(w, [x, high, z], 0.02, radius + 0.5, 0, round, sides, look("paving", [0.86, 0.86, 0.88], 0.03));
  for (const [inner, outer, paint] of [[radius - 0.2, radius, BLACK], [4.6, 4.68, BLACK], [4.3, 4.34, BLACK], [2.2, 2.26, BLACK]]) {
    flatRing(w, [x, high + 0.02, z], inner, outer, 0, round, sides, paint);
  }
  ringAt(w, [x, FLOOR + 0.24, z], radius + 0.52, 0.06, 0.1, COLD, sides);
  for (let index = 0; index < 10; index += 1) {
    const turn = (index / 10) * round;
    shine.push([x + Math.cos(turn) * (radius + 0.8), FLOOR + 0.4, z + Math.sin(turn) * (radius + 0.8), 3.4, 0.74, 0.76, 1, 0.34]);
  }
  // Six slanted white legs carry two rings over the stage.
  const ringHigh = FLOOR + 6.6;
  ringAt(w, [x, ringHigh, z], 4.4, 0.34, 0.4, BLACK, sides);
  ringAt(w, [x, ringHigh - 0.08, z], 4.5, 0.1, 0.06, COLD, sides);
  ringAt(w, [x, ringHigh + 2, z], 6.4, 0.3, 0.3, BLACK, sides);
  ringAt(w, [x, FLOOR + 4.6, z], 2.4, 0.12, 0.16, BLACK, sides);
  ringAt(w, [x, FLOOR + 4.52, z], 2.42, 0.06, 0.06, COLD, sides);
  for (let index = 0; index < 6; index += 1) {
    const turn = (index / 6) * round + 0.26;
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    const foot = add([x, FLOOR, z], way, radius + 2.6);
    const head = add([x, top - 0.6, z], way, 4.8);
    if (index !== 0 && index !== 5) {
      w.bar(foot, head, 0.9, 0.42, WHITE, { up: way });
      w.box([foot[0], FLOOR + 0.3, foot[2]], [1.5, 0.6, 1.5], BLACK, "bottom");
    }
    w.bar([x + way[0] * 4.6, ringHigh + 0.4, z + way[2] * 4.6], [x + way[0] * 4.6, top, z + way[2] * 4.6], 0.08, 0.08, BLACK);
    w.bar([x + way[0] * 2.46, FLOOR + 4.7, z + way[2] * 2.46], [x + way[0] * 4.4, ringHigh + 0.2, z + way[2] * 4.4], 0.05, 0.05, BLACK);
  }
  // Curtains of white threads fall from the upper ring to frames round the stage.
  const threads = look("strands", [0.8, 0.79, 0.8], 0.02);
  const steps = [5, 8, 12][w.detail];
  for (const [from, to, reach] of [[1.05, 1.9, 9.6], [2.2, 2.9, 10.4], [3.3, 4.05, 9.8], [4.35, 5.15, 10.2]]) {
    const parts = [5, 8, 12][w.detail];
    const rows = [];
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      const far = 6.5 + (reach - 6.5) * share ** 1.7;
      const y = top - 0.5 + (FLOOR + 1 - top + 0.5) * share;
      const row = [];
      for (let part = 0; part <= parts; part += 1) {
        const turn = from + ((to - from) * part) / parts;
        row.push([x + Math.cos(turn) * far, y, z + Math.sin(turn) * far]);
      }
      rows.push(row);
    }
    for (let step = 0; step < steps; step += 1) {
      for (let part = 0; part < parts; part += 1) {
        w.quad(rows[step][part], rows[step][part + 1], rows[step + 1][part + 1], rows[step + 1][part], threads, [[part, step], [part + 1, step], [part + 1, step + 1], [part, step + 1]]);
      }
    }
    // The frame that holds them at the floor.
    const ends = [rows[steps][0], rows[steps][parts]];
    w.bar(ends[0], ends[1], 0.34, 0.3, BLACK, { hasEnds: true });
    for (const end of ends) {
      w.bar([end[0], FLOOR, end[2]], end, 0.24, 0.24, BLACK);
    }
  }
  for (let index = 0; index < 16; index += 1) {
    const turn = 0.9 + index * 0.28;
    const spread = chanceAt(index, 1, 201);
    rope(w, [x + Math.cos(turn) * 6.5, top - 0.6, z + Math.sin(turn) * 6.5], [x + Math.cos(turn + 0.5) * (2 + 3 * spread), ringHigh + 0.3, z + Math.sin(turn + 0.5) * (2 + 3 * spread)], 0.6, look("strands", [0.8, 0.8, 0.8], 0.02), { thick: 0.03 });
  }
  // The loom hangs in the middle: arms, a head with needles, and green light.
  const steel = look("steel", [0.56, 0.57, 0.6], 0.02);
  w.turned([x, top - 1.8, z], [0, 1, 0], [[0, 0.5], [0.4, 0.8], [1.8, 0.8]], 14, BLACK);
  w.turned([x, FLOOR + 4.7, z], [0, 1, 0], [[0, 0.1], [0.3, 0.42], [1.1, 0.42], [1.3, 0.24], [2, 0.24], [2.2, 0.5], [2.5, 0.5]], 14, steel);
  w.turned([x, FLOOR + 3.1, z], [0, 1, 0], [[0, 0.02], [0.8, 0.09], [1.6, 0.14]], 8, WHITE);
  for (let index = 0; index < 4; index += 1) {
    const turn = (index / 4) * round + 0.5;
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    const elbow = add([x, FLOOR + 5.6, z], way, 1.3);
    w.bar([x, FLOOR + 6.4, z], elbow, 0.2, 0.26, WHITE);
    w.bar(elbow, add([x, FLOOR + 4, z], way, 0.8), 0.14, 0.2, steel);
    w.box(elbow, [0.34, 0.34, 0.34], BLACK);
    w.box(add([x, FLOOR + 5.3, z], way, 0.44), [0.12, 0.5, 0.12], look("lamp", [0.4, 1, 0.6], 0.9));
  }
  shine.push([x, FLOOR + 5.2, z, 3.6, 0.4, 1, 0.62, 0.6]);
  shine.push([x, FLOOR + 3.4, z, 1.8, 0.8, 0.9, 1, 0.8]);
  // The benches on the stage: white tops, dark sides, a glass plate with blue light.
  for (const [turn, far, long] of [[2.5, 5.2, 3.2], [3.5, 5.2, 3.2], [4.6, 5, 2.6], [1.55, 5, 2.6]]) {
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    const side = [-way[2], 0, way[0]];
    w.within(add([x, high, z], way, far), side, [0, 1, 0], way, () => {
      w.box([0, 0.44, 0], [long, 0.88, 1], BLACK, "bottom");
      w.box([0, 0.94, 0], [long + 0.3, 0.12, 1.3], WHITE);
      w.box([-0.4, 1.02, 0], [long * 0.5, 0.04, 0.9], look("lamp", [0.1, 0.5, 0.66], 0.5), "bottom");
      for (const end of [-1, 1]) {
        w.box([(end * long) / 2, 0.44, 0], [0.2, 0.9, 1.2], WHITE, "bottom");
      }
      for (let book = 0; book < 4; book += 1) {
        w.box([long * 0.28 + 0.06 * book, 1.04 + book * 0.06, 0.1 * (book % 2)], [0.4, 0.06, 0.3], look("cloth", [[0.5, 0.42, 0.3], [0.3, 0.1, 0.08], [0.2, 0.24, 0.3]][book % 3], 0.02), "bottom");
      }
    });
    shine.push([...add(add([x, high + 1.3, z], way, far), side, -0.4), 2, 0.24, 0.8, 1, 0.5]);
  }
  // Curved screens in the air behind them.
  for (const [turn, far, foot] of [[2.95, 6.4, 1.7], [4, 6.6, 1.9], [2, 6.6, 1.8]]) {
    const parts = 6;
    const half = 0.24;
    for (let part = 0; part < parts; part += 1) {
      const [one, two] = [part, part + 1].map((step) => {
        const angle = turn + half * (1 - (2 * step) / parts);
        return [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
      });
      w.quad([one[0], high + foot, one[1]], [two[0], high + foot, two[1]], [two[0], high + foot + 1.6, two[1]], [one[0], high + foot + 1.6, one[1]], look("panel", [0.05, 0.2, 0.26], 0.02));
    }
    const [one, two] = [half, -half].map((shift) => {
      return [x + Math.cos(turn + shift) * (far - 0.24), z + Math.sin(turn + shift) * (far - 0.24)];
    });
    sign(w, [[one[0], high + foot + 0.1, one[1]], [two[0], high + foot + 0.1, two[1]], [two[0], high + foot + 1.5, two[1]], [one[0], high + foot + 1.5, one[1]]], "screen", [0.05, 0.16, 0.2], 0.02);
    shine.push([x + Math.cos(turn) * (far - 0.6), high + foot + 0.8, z + Math.sin(turn) * (far - 0.6), 4, 0.2, 0.74, 0.9, 0.26]);
  }
  signOn(w, plane([FORGE.left, 0, FORGE.front], [0, -1]), [14.4, 18.6, FLOOR + 5.4, FLOOR + 9.6], 0.84, "shield", [0.2, 0.2, 0.26], 0.02);
  shine.push(ceilingLamp(w, [x, top - 0.9, z], [1.6, 1.6], [0.86, 0.88, 1], { size: 5 }));
  return shine;
}

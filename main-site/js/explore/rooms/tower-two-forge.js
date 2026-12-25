// Explore: Ada-1's room in the Annex of the Tower of Destiny 2: a round white stage in
// the dark with the loom over it, white threads from ring to floor, benches, screens in
// the air, and walls of red panels.
import { FORGE, LEVELS } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, ceilingLamp, crate, flatRing, girder, holed, look, lump, patch, pipes, plane, roundWall, rope, sign, signOn, slab } from "./tower-two-parts.js";

const FLOOR = LEVELS.forge;
const BLACK = look("steel", [0.12, 0.12, 0.15], 0.02);
const WHITE = look("stone", [0.74, 0.73, 0.74], 0.02);
const GREY = look("concrete", [0.34, 0.33, 0.38], 0.02);
// How far the white floor reaches from the middle of the stage.
const PLATE = 13.2;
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
  slab(w, left, right, back, front, FLOOR, look("concrete", [0.13, 0.12, 0.14], 0.02));
  // The white floor has eight sides, and a way to the door; a red line runs round it.
  const red = look("steel", [0.52, 0.03, 0.05], 0.02);
  const gloss = look("paving", [0.72, 0.71, 0.74], 0.02);
  const middle = [FORGE.x, FLOOR + 0.03, FORGE.z];
  flatRing(w, middle, 7, PLATE, 0, Math.PI * 2, 8, gloss);
  roundWall(w, [FORGE.x, FORGE.z], [[PLATE + 0.44, FLOOR], [PLATE + 0.44, FLOOR + 0.1], [PLATE, FLOOR + 0.1], [PLATE, FLOOR]], 0, Math.PI * 2, 8, red, { sharp: 0.9 });
  slab(w, FORGE.x + PLATE * 0.9, right, -32.6, -27.4, FLOOR + 0.12, gloss);
  for (const z of [-32.6, -27.4]) {
    w.box([(FORGE.x + PLATE * 0.96 + right) / 2, FLOOR + 0.08, z], [right - FORGE.x - PLATE * 0.96, 0.16, 0.4], red, "bottom");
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
  const sheet = look("panel", [0.5, 0.03, 0.05], 0.02);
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
      if (index === 1 || index === 2) {
        lump(w, on, [middle - half, middle + half, FLOOR + 0.8, FLOOR + 3.6], 0, 0.24, sheet);
        lump(w, on, [middle - half, middle + half, FLOOR + 3.7, FLOOR + 6.4], 0, 0.24, sheet);
        lump(w, on, [middle - half, middle + half, FLOOR, FLOOR + 0.6], 0, 0.5, WHITE);
      } else {
        lump(w, on, [middle - half, middle + half, FLOOR + 0.2, FLOOR + 6.4], 0, 0.16, look("quilt", [0.2, 0.2, 0.22], 0.02));
        pipes(w, [on(middle + half + 0.1, FLOOR, 0.5), on(middle + half + 0.1, top, 0.5)], 2, 0.07, PAINTS.steel(0.02), [0.2, 0, 0.2]);
      }
    }
    lump(w, on, [0, long, top - 1.2, top - 0.6], 0, 0.6, BLACK);
  }
  // Frames of light in the ceiling, over beams.
  for (let index = 0; index < 7; index += 1) {
    const x = left + 3.4 + index * 6.7;
    girder(w, [x, top - 0.6, back], [x, top - 0.6, front], 0.7, BLACK);
  }
  for (const [x, z] of [[-172, -37], [-148, -37], [-148, -20]]) {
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
  for (const z of [-41, -18.4]) {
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

// One of the machines at the edge of the white floor, with its two straps of cloth.
function machine(w, turn, seed) {
  const { x, z, top } = FORGE;
  const way = [Math.cos(turn), 0, Math.sin(turn)];
  const side = [-way[2], 0, way[0]];
  const far = PLATE - 0.7;
  const cloth = look("strands", [0.84, 0.83, 0.85], 0.02);
  function strap(wide, shift, places) {
    for (let index = 0; index < places.length - 1; index += 1) {
      const [one, two] = [places[index], places[index + 1]].map(([out, high]) => {
        return add(add([x, high, z], way, out), side, shift);
      });
      w.quad(add(one, side, -wide / 2), add(one, side, wide / 2), add(two, side, wide / 2), add(two, side, -wide / 2), cloth, [[0, index], [wide * 4, index], [wide * 4, index + 1], [0, index + 1]]);
    }
  }
  strap(1.15, 0, [[far - 1.5, top - 0.4], [far - 0.75, (top + FLOOR) / 2], [far, FLOOR + 0.9]]);
  const steps = [6, 10, 16][w.detail];
  strap(0.8, 1.05, Array.from({ length: steps + 1 }, (empty, index) => {
    const share = index / steps;
    return [far - 8.4 + 8.2 * share, FLOOR + 0.8 + (top - FLOOR - 1.2) * (1 - share) ** 2.5];
  }));
  w.within(add([x, FLOOR + 0.04, z], way, far), side, [0, 1, 0], way, () => {
    w.box([0.4, 0.26, 0], [3, 0.4, 1.5], WHITE);
    w.box([0.4, 0.05, 0], [2.6, 0.1, 1.2], BLACK, "bottom");
    w.box([0.4, 0.62, 0.3], [2.6, 0.36, 0.7], look("steel", [0.6, 0.6, 0.63], 0.02));
    w.turned([-0.9, 0.86, 0], [1, 0, 0], [[0, 0.16], [2.7, 0.16], [2.7, 0.01]], [7, 10, 14][w.detail], BLACK);
    for (const end of [-1, 1.8]) {
      w.box([end, 0.66, 0], [0.2, 0.84, 0.9], WHITE, "bottom");
    }
    w.box([1.4, 0.82, -0.5], [0.4, 0.04, 0.3], look("lamp", [0.2, 0.7, 1], 0.8));
  });
  if (seed % 2 === 0) {
    return [[...add(add([x, FLOOR + 1.2, z], way, far - 0.5), side, 1.4), 1.4, 0.3, 0.8, 1, 0.4]];
  }
  return [];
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
  ringAt(w, [x, FLOOR + 0.24, z], radius + 0.52, 0.06, 0.1, look("lamp", [0.86, 0.9, 1], 0.16), sides);
  // Red light washes over the panels in the south and the west.
  for (const [placeX, placeZ] of [[-172, -16.4], [-164, -16.4], [-156, -16.4], [-148, -16.4], [-179.6, -22], [-179.6, -30], [-179.6, -38]]) {
    w.box([placeX, top - 1.5, placeZ], [0.7, 0.14, 0.7], look("lamp", [1, 0.8, 0.78], 0.8));
    shine.push([placeX, top - 1.8, placeZ, 1.7, 1, 0.74, 0.74, 0.6]);
  }
  // Two rings of light hang over the stage.
  const ringHigh = FLOOR + 6.6;
  ringAt(w, [x, ringHigh, z], 4.4, 0.34, 0.4, BLACK, sides);
  ringAt(w, [x, ringHigh - 0.08, z], 4.5, 0.1, 0.06, COLD, sides);
  ringAt(w, [x, ringHigh + 2, z], 6.4, 0.3, 0.3, BLACK, sides);
  ringAt(w, [x, FLOOR + 4.6, z], 2.4, 0.12, 0.16, BLACK, sides);
  ringAt(w, [x, FLOOR + 4.52, z], 2.42, 0.06, 0.06, COLD, sides);
  for (let index = 0; index < 6; index += 1) {
    const turn = (index / 6) * round + 0.26;
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    w.bar([x + way[0] * 4.6, ringHigh + 0.4, z + way[2] * 4.6], [x + way[0] * 4.6, top, z + way[2] * 4.6], 0.08, 0.08, BLACK);
    w.bar([x + way[0] * 2.46, FLOOR + 4.7, z + way[2] * 2.46], [x + way[0] * 4.4, ringHigh + 0.2, z + way[2] * 4.4], 0.05, 0.05, BLACK);
  }
  // A huge white cloth hangs from the ceiling behind the loom, in folds that fan out.
  const threads = look("strands", [0.8, 0.79, 0.81], 0.02);
  const steps = [6, 10, 14][w.detail];
  const parts = [26, 52, 84][w.detail];
  const rows = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const row = [];
    for (let part = 0; part <= parts; part += 1) {
      const turn = 1.75 + (2.8 * part) / parts;
      const fold = (0.06 + 0.4 * share) * Math.sin(turn * 11 + 1.6 * chanceAt(Math.floor(part / 5), 1, 205)) * (1 - 0.6 * share ** 4);
      const far = 5.6 + 5 * share ** 2.1 + fold;
      row.push([x + Math.cos(turn) * far, top - 0.5 + (FLOOR + 0.9 - top + 0.5) * share ** 0.9 + 0.5 * share * Math.abs(Math.sin(turn * 3.2)), z + Math.sin(turn) * far]);
    }
    rows.push(row);
  }
  for (let step = 0; step < steps; step += 1) {
    for (let part = 0; part < parts; part += 1) {
      w.quad(rows[step + 1][part + 1], rows[step + 1][part], rows[step][part], rows[step][part + 1], threads, [[part * 0.4, step], [part * 0.4 + 0.4, step], [part * 0.4 + 0.4, step + 1], [part * 0.4, step + 1]]);
    }
  }
  for (let index = 0; index < 5; index += 1) {
    const [one, two] = [rows[steps][Math.round((parts * index) / 5)], rows[steps][Math.round((parts * (index + 1)) / 5)]];
    w.bar(one, two, 0.4, 0.34, BLACK, { hasEnds: true });
    w.bar([one[0], FLOOR, one[2]], one, 0.26, 0.26, BLACK);
  }
  // Wide straps of cloth come down from the ceiling to low white machines, one of them
  // taut and one that sags.
  for (const [index, turn] of [0.62, 1.2, -0.62, -1.2, -1.75].entries()) {
    shine.push(...machine(w, turn, index));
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
  shine.push([x, FLOOR + 5.4, z, 4.4, 0.4, 1, 0.56, 0.95]);
  shine.push([x, FLOOR + 3.4, z, 1.8, 0.8, 0.9, 1, 0.8]);
  // The benches on the stage: white tops, dark sides, a glass plate with blue light.
  for (const [turn, far, long] of [[2.5, 5.2, 3.2], [3.5, 5.2, 3.2], [4.6, 5, 2.6], [1.55, 5, 2.6]]) {
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    const side = [-way[2], 0, way[0]];
    w.within(add([x, high, z], way, far), side, [0, 1, 0], way, () => {
      w.box([0, 0.44, 0], [long, 0.88, 1], BLACK, "bottom");
      w.box([0, 0.5, 0], [long * 0.7, 0.5, 1.12], WHITE);
      w.box([0, 0.94, 0], [long + 0.3, 0.12, 1.3], WHITE);
      w.box([-0.4, 1.02, 0], [long * 0.5, 0.04, 0.9], look("lamp", [0.1, 0.5, 0.66], 0.34), "bottom");
      for (const end of [-1, 1]) {
        w.box([(end * long) / 2, 0.44, 0], [0.2, 0.9, 1.2], WHITE, "bottom");
      }
      for (let book = 0; book < 4; book += 1) {
        w.box([long * 0.28 + 0.06 * book, 1.04 + book * 0.06, 0.1 * (book % 2)], [0.4, 0.06, 0.3], look("cloth", [[0.5, 0.42, 0.3], [0.3, 0.1, 0.08], [0.2, 0.24, 0.3]][book % 3], 0.02), "bottom");
      }
    });
    shine.push([...add(add([x, high + 1.3, z], way, far), side, -0.4), 1.6, 0.4, 0.8, 1, 0.24]);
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
    shine.push([x + Math.cos(turn) * (far - 0.6), high + foot + 0.8, z + Math.sin(turn) * (far - 0.6), 2.4, 0.2, 0.74, 0.9, 0.16]);
  }
  signOn(w, plane([FORGE.left, 0, FORGE.front], [0, -1]), [14.4, 18.6, FLOOR + 5.4, FLOOR + 9.6], 0.84, "shield", [0.2, 0.2, 0.26], 0.02);
  shine.push(ceilingLamp(w, [x, top - 0.9, z], [1.6, 1.6], [0.86, 0.88, 1], { size: 5 }));
  return shine;
}

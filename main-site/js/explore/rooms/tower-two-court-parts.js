// Explore: what the garden and the monument in the Courtyard of the Tower of Destiny 2
// are put together from: hedges, stone copings, tubs with flowers and trailing plants.
import { add, chanceAt, unitOf } from "./tower-two-welder.js";
import { PAINTS, look } from "./tower-two-paints.js";
import { fern, ivy } from "./tower-two-things.js";

// The stones and plants of the garden.
export const WHITE = look("marble", [0.74, 0.705, 0.705]);
export const FLAGS = look("flags", [0.67, 0.625, 0.64]);
export const TREADS = look("flags", [0.665, 0.62, 0.64]);
export const CARVED = look("carved", [0.7, 0.65, 0.59]);
export const GILT = look("brass", [0.82, 0.62, 0.26]);
export const HEDGE = look("hedge", [0.32, 0.41, 0.2]);
export const VINE = look("leaf", [0.34, 0.43, 0.2]);

// A hedge along places [x, foot, z] on its middle line, whose top is at the height `top`.
// It bulges a little everywhere, and loose shoots stand up from it. `flowers` is how many
// of its places for flowers have one.
export function hedge(w, places, wide, top, seed, { flowers = 1, shoots = 1 } = {}) {
  const paint = { ...HEDGE, open: flowers };
  const step = [1.6, 0.8, 0.5][w.detail];
  for (let part = 0; part < places.length - 1; part += 1) {
    const [from, to] = [places[part], places[part + 1]];
    const way = [to[0] - from[0], 0, to[2] - from[2]];
    const length = Math.hypot(way[0], way[2]);
    const count = Math.max(1, Math.round(length / step));
    const side = [-way[2] / length, 0, way[0] / length];
    const rows = [];
    for (let index = 0; index <= count; index += 1) {
      const middle = add(from, add(to, from, -1), index / count);
      const foot = middle[1];
      const bulge = (key) => {
        // The ends have no bulge, so that two parts meet.
        if (index === 0 || index === count) {
          return 0;
        }
        return (chanceAt(index, key, seed) - 0.5) * 0.16;
      };
      const half = wide / 2;
      const profile = [[-half, foot], [-half - 0.06 + bulge(1), (foot + top) / 2], [-half + 0.02 + bulge(2), top - 0.14], [-half * 0.6, top + bulge(3)], [half * 0.6, top + 0.02 + bulge(4)], [half - 0.02 + bulge(5), top - 0.14], [half + 0.06 + bulge(6), (foot + top) / 2], [half, foot]];
      rows.push(profile.map(([out, y]) => {
        const at = add(middle, side, out);
        return [at[0], y, at[2]];
      }));
    }
    w.skin(rows, paint, { sharp: 0.1 });
    for (const [row, turn] of [[rows[0], 1], [rows[count], -1]]) {
      if ((turn === 1 && part === 0) || (turn === -1 && part === places.length - 2)) {
        for (let index = 0; index < 3; index += 1) {
          w.quad(row[index], row[7 - index], row[6 - index], row[index + 1], paint);
        }
      }
    }
    const total = Math.round(length * [0, 0.6, 2.2][w.detail] * shoots);
    for (let index = 0; index < total; index += 1) {
      const at = add(add(from, add(to, from, -1), chanceAt(index, 1, seed + 3)), side, (chanceAt(index, 2, seed + 3) - 0.5) * wide * 0.8);
      sprig(w, [at[0], top - 0.05, at[2]], 0.14 + 0.14 * chanceAt(index, 3, seed + 3), index + seed);
    }
  }
}

// Two small crossed cards of leaves that stand up from a hedge or a bed.
export function sprig(w, at, size, seed, paint = VINE) {
  const turn = chanceAt(seed, 5, 9) * Math.PI;
  for (const more of [0, 1.4]) {
    const way = [Math.cos(turn + more) * size, 0, Math.sin(turn + more) * size];
    const lean = [(chanceAt(seed, more, 11) - 0.5) * size, size * 1.5, (chanceAt(seed, more, 12) - 0.5) * size];
    w.quad(add(at, way, -1), add(at, way), add(add(at, way), lean), add(add(at, way, -1), lean), paint);
  }
}

// A stone parapet along places at its foot, with a wide smooth cap and a fillet below it.
export function coping(w, places, high, { thick = 0.34, paint = WHITE } = {}) {
  for (let index = 0; index < places.length - 1; index += 1) {
    const [from, to] = [places[index], places[index + 1]];
    const lift = (by) => {
      return [add(from, [0, by, 0]), add(to, [0, by, 0])];
    };
    w.bar(...lift(high / 2 - 0.1), thick, high + 0.2, paint, { hasEnds: true });
    w.bar(...lift(high + 0.05), thick + 0.16, 0.14, paint, { hasEnds: true });
    if (w.detail > 0) {
      w.bar(...lift(high - 0.09), thick + 0.07, 0.07, paint, { hasEnds: true });
    }
  }
}

// A bush of flowers in a tub or a trough: leaves with small bright blossoms over them.
export function blossoms(w, [x, y, z], radius, colour, seed, { leaf = VINE, high = 0.8 } = {}) {
  const sides = [7, 10, 14][w.detail];
  const rings = [[0, 1], [0.34, 1.12], [0.7, 0.86], [0.96, 0.4], [1, 0.02]].map(([up, size]) => {
    return [up * high, size * radius];
  });
  w.turned([x, y, z], [0, 1, 0], rings, sides, { ...HEDGE, colour: [0.27, 0.38, 0.15], open: 0 }, { sharp: 0.1 });
  const count = [24, 42, 120][w.detail];
  for (let index = 0; index < count; index += 1) {
    const turn = index * 2.4;
    const rise = Math.sqrt((index + 0.5) / count);
    const out = radius * (1.16 * Math.sin(rise * 1.5) + 0.04);
    const at = [x + Math.cos(turn) * out, y + high * (0.98 * Math.cos(rise * 1.35) + 0.08 * chanceAt(index, 2, seed)), z + Math.sin(turn) * out];
    if (index % 3 === 2) {
      sprig(w, at, 0.13, index + seed, leaf);
      continue;
    }
    const size = radius * 0.1 + 0.05 * chanceAt(index, 1, seed);
    const lean = unitOf([Math.cos(turn) * rise, 1.1 - rise * 0.6, Math.sin(turn) * rise]);
    const side = unitOf([-lean[2] - 0.01, 0, lean[0]]);
    const up = [side[1] * lean[2] - side[2] * lean[1], side[2] * lean[0] - side[0] * lean[2], side[0] * lean[1] - side[1] * lean[0]];
    const tint = colour.map((value) => {
      return value * (0.8 + 0.3 * chanceAt(index, 4, seed));
    });
    w.quad(add(at, side, -size), add(at, up, -size), add(at, side, size), add(at, up, size), look("bloom", tint), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
}

// A big eight-sided tub of pale stone with gilt fretwork on four of its sides.
export function tub(w, [x, y, z], radius, high, colour, seed) {
  const ring = (size, level) => {
    return Array.from({ length: 8 }, (empty, index) => {
      const turn = ((index + 0.5) / 8) * Math.PI * 2;
      return [x + Math.cos(turn) * size, y + level, z + Math.sin(turn) * size];
    });
  };
  const rows = [[0, 0.94], [0.12, 0.94], [0.16, 0.86], [high - 0.34, 0.86], [high - 0.28, 0.94], [high - 0.12, 0.98], [high - 0.08, 1.12], [high, 1.14], [high, 0.94], [high - 0.12, 0.9]];
  w.skin(rows.map(([level, share]) => {
    return ring(radius * share, level);
  }), WHITE, { isRound: true, sharp: 0.9 });
  const [low, upper] = [ring(radius * 0.875, 0.3), ring(radius * 0.875, high - 0.48)];
  for (let index = 1; index < 8; index += 2) {
    const next = (index + 1) % 8;
    const at = (line, share) => {
      return add(line[index], add(line[next], line[index], -1), share);
    };
    const wide = Math.hypot(low[next][0] - low[index][0], low[next][2] - low[index][2]) * 0.72;
    w.quad(at(low, 0.14), at(low, 0.86), at(upper, 0.86), at(upper, 0.14), look("fretwork", [0.62, 0.52, 0.33]), [[0, 0], [wide, 0], [wide, high - 0.78], [0, high - 0.78]]);
  }
  blossoms(w, [x, y + high - 0.1, z], radius * 0.92, colour, seed);
}

// Low plants along a line in a bed: ferns between small flowers.
export function planting(w, from, to, wide, colours, seed, { size = 0.6, each = 0.7 } = {}) {
  const way = add(to, from, -1);
  const length = Math.hypot(way[0], way[1], way[2]);
  const count = Math.round((length / each) * [0.5, 0.65, 1][w.detail]);
  const flat = unitOf([way[0], 0, way[2]]);
  for (let index = 0; index < count; index += 1) {
    const at = add(add(from, way, (index + 0.5) / count), [-flat[2], 0, flat[0]], (chanceAt(index, 1, seed) - 0.5) * wide);
    if (index % 2 === 0) {
      blossoms(w, at, size * (0.5 + 0.3 * chanceAt(index, 2, seed)), colours[index % colours.length], seed + index, { high: size * 0.8 });
    } else {
      fern(w, at, size * (0.9 + 0.5 * chanceAt(index, 3, seed)), VINE, seed + index, [5, 8, 12][w.detail]);
    }
  }
}

// Ivy that hangs over the edge between two places on both sides it is given ways for.
export function trail(w, from, to, long, out, seed) {
  ivy(w, from, to, long, out, look("leaf", [0.35, 0.44, 0.2]), seed);
}

// A string of tiny lamps along a hedge. Gives their shine.
export function tinyLights(w, from, to, seed) {
  const shine = [];
  const way = add(to, from, -1);
  const count = Math.max(2, Math.round((Math.hypot(way[0], way[1], way[2]) / 0.95) * [0.5, 0.8, 1][w.detail]));
  let last = null;
  for (let index = 0; index < count; index += 1) {
    const at = add(add(from, way, (index + 0.5) / count), [0, 0.16 * Math.sin(index * 1.3 + seed), 0]);
    w.box(at, [0.07, 0.07, 0.07], look("lamp", [1, 0.86, 0.6], 0.8));
    shine.push([...at, 0.32, 1, 0.8, 0.5, 0.3]);
    if (last !== null && w.detail > 0) {
      const low = add(add(last, at, 1).map((value) => {
        return value / 2;
      }), [0, -0.1, 0]);
      w.bar(last, low, 0.02, 0.02, PAINTS.black());
      w.bar(low, at, 0.02, 0.02, PAINTS.black());
    }
    last = at;
  }
  return shine;
}

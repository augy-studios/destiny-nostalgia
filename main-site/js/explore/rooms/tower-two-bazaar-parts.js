// Explore: what the Bazaar in the Tower of Destiny 2 is put together from: planters and
// hedges, leaning buttresses, the round arches with their rings of tiles, tables with
// chairs, long lanterns and lines of cloth.
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, archWall, fern, look, lump, patch, rope } from "./tower-two-parts.js";
import { shrub } from "./tower-two-tree.js";

// The paints of the Bazaar. Each takes how open the place is.
export const HUES = {
  // Old smooth plaster, warm grey, and the pale stone round it.
  wall: (open = 1) => {
    return look("lime", [0.6, 0.555, 0.5], open);
  },
  white: (open = 1) => {
    return look("lime", [0.8, 0.7, 0.64], open);
  },
  red: (open = 1) => {
    return look("lime", [0.68, 0.12, 0.09], open);
  },
  clay: (open = 1) => {
    return look("lime", [0.7, 0.46, 0.32], open);
  },
  carved: (open = 1) => {
    return look("bazaarCarved", [0.68, 0.44, 0.31], open);
  },
  stars: (open = 1) => {
    return look("stars", [0.2, 0.3, 0.4], open);
  },
  steps: (open = 1) => {
    return look("steps", [0.72, 0.55, 0.42], open);
  },
  road: (open = 1) => {
    return look("road", [0.44, 0.34, 0.28], open);
  },
  pavement: (open = 1) => {
    return look("road", [0.43, 0.45, 0.52], open);
  },
  flags: (open = 1) => {
    return look("bazaarFlags", [0.34, 0.29, 0.28], open);
  },
  kerb: (open = 1) => {
    return look("lime", [0.76, 0.74, 0.71], open);
  },
  hedge: (open = 1) => {
    return look("bazaarHedge", [0.3, 0.42, 0.18], open);
  },
  lath: (open = 1) => {
    return look("trellis", [0.4, 0.2, 0.12], open);
  },
  batik: (open = 1) => {
    return look("batik", [0.88, 0.29, 0.07], open);
  },
  orange: (open = 1) => {
    return look("zigzag", [0.86, 0.33, 0.08], open);
  },
  timber: (open = 1) => {
    return look("wood", [0.42, 0.25, 0.17], open);
  },
  ivy: (open = 1) => {
    return look("leaf", [0.32, 0.44, 0.17], open);
  },
};

const FLOWERS = [[0.86, 0.6, 0.1], [0.8, 0.22, 0.08], [0.56, 0.3, 0.72], [0.82, 0.76, 0.66]];

// A handful of flowers over a bed: a few slanted cards with round heads on them.
export function flowers(w, [x, y, z], [wide, deep], seed, colour = FLOWERS[seed % FLOWERS.length]) {
  const count = Math.max(1, Math.round(wide * deep * [0.8, 1.6, 2.4][w.detail]));
  for (let index = 0; index < count; index += 1) {
    const place = [x + (chanceAt(index, seed, 51) - 0.5) * wide, y + 0.1 + 0.2 * chanceAt(index, seed, 52), z + (chanceAt(index, seed, 53) - 0.5) * deep];
    const turn = chanceAt(index, seed, 54) * Math.PI;
    const side = [Math.cos(turn) * 0.42, 0, Math.sin(turn) * 0.42];
    const up = [-Math.sin(turn) * 0.3, 0.26, Math.cos(turn) * 0.3];
    const start = index * 3.7 + seed;
    w.quad(add(add(place, side, -1), up, -1), add(add(place, side), up, -1), add(add(place, side), up), add(add(place, side, -1), up), look("flower", colour), [[start, 0], [start + 0.84, 0], [start + 0.84, 0.8], [start, 0.8]]);
  }
}

// Tall spikes of violet lupins.
export function lupins(w, [x, y, z], [wide, deep], seed, open = 1) {
  const count = Math.round([5, 9, 14][w.detail]);
  for (let index = 0; index < count; index += 1) {
    const foot = [x + (chanceAt(index, seed, 61) - 0.5) * wide, y, z + (chanceAt(index, seed, 62) - 0.5) * deep];
    const tall = 0.5 + 0.6 * chanceAt(index, seed, 63);
    w.turned(add(foot, [0, tall * 0.4, 0]), [0, 1, 0], [[0, 0.09], [tall * 0.5, 0.06], [tall * 0.8, 0.01]], 5, look("bazaarHedge", [0.42, 0.2, 0.66], open * 0.5));
  }
}

// A clipped hedge over a square bed: rounded along its upper edges and a little uneven.
export function hedge(w, [left, right], [back, front], foot, high, seed, open = 1) {
  const long = Math.max(right - left, front - back);
  const isAlongX = right - left > front - back;
  const steps = Math.max(2, Math.round(long * [0.5, 0.9, 1.4][w.detail]));
  let half = (front - back) / 2;
  if (!isAlongX) {
    half = (right - left) / 2;
  }
  const rows = [];
  for (let index = 0; index <= steps; index += 1) {
    const share = index / steps;
    let fall = 1;
    if (index === 0 || index === steps) {
      fall = 0.82;
    }
    const top = high * fall * (0.94 + 0.12 * chanceAt(index, seed, 71));
    const wide = half * (0.97 + 0.08 * chanceAt(index, seed, 72));
    rows.push([[-wide, 0], [-wide, top * 0.8], [-wide * 0.78, top], [wide * 0.78, top], [wide, top * 0.8], [wide, 0]].map(([aside, up]) => {
      if (isAlongX) {
        return [left + (right - left) * share, foot + up, (back + front) / 2 + aside];
      }
      return [(left + right) / 2 + aside, foot + up, back + (front - back) * share];
    }));
  }
  const paint = HUES.hedge(open);
  w.skin(rows, paint, { sharp: 0.3 });
  for (const row of [rows[0], rows[steps]]) {
    w.quad(row[0], row[1], row[4], row[5], paint);
    w.quad(row[1], row[2], row[3], row[4], paint);
  }
}

// A long planter of pale stone whose ends are round, `line` from one end to the other at
// a z, with a seat along its edge and plants in it.
export function planter(w, [left, right], z, foot, [wide, high], seed, { isGreen = true, open = 1 } = {}) {
  const stone = HUES.kerb(open);
  const middle = (left + right) / 2;
  w.box([middle, foot + high / 2, z], [right - left, high, wide], stone, "bottom");
  for (const x of [left, right]) {
    w.turned([x, foot, z], [0, 1, 0], [[0, wide / 2], [high, wide / 2], [high + 0.002, 0.02]], [10, 16, 24][w.detail], stone);
  }
  if (!isGreen) {
    return;
  }
  const count = Math.max(2, Math.round((right - left) / 1.5));
  for (let index = 0; index < count; index += 1) {
    const x = left + 0.4 + ((right - left - 0.8) * index) / (count - 1);
    if (index % 3 === 1) {
      shrub(w, [x, foot + high - 0.4, z], 1.7 + 0.5 * chanceAt(index, seed, 81), seed + index, { open });
    } else {
      fern(w, [x, foot + high, z], 1.05, HUES.ivy(open), seed + index);
    }
    if (index % 2 === 0) {
      lupins(w, [x + 0.5, foot + high, z], [0.9, wide * 0.5], seed + index + 20, open);
    }
  }
}

// A buttress that leans against a wall on a plane: `low` and `high` are how far its foot
// and its head stand out.
export function buttress(w, on, [left, right, foot, top], low, high, paint) {
  const place = (u, v) => {
    return on(u, v, low + ((high - low) * (v - foot)) / (top - foot));
  };
  w.quad(place(left, foot), place(right, foot), place(right, top), place(left, top), paint, [[left, foot], [right, foot], [right, top], [left, top]]);
  for (const u of [left, right]) {
    w.quad(on(u, foot, 0), place(u, foot), place(u, top), on(u, top, 0), paint, [[0, foot], [low, foot], [high, top], [0, top]]);
  }
  w.quad(place(left, top), place(right, top), on(right, top, 0), on(left, top, 0), paint);
}

// A pot of clay with a rim, on the floor, with leaves and flowers in it.
export function pot(w, [x, y, z], radius, seed, { colour = [0.42, 0.34, 0.29], open = 1, isFlowering = true } = {}) {
  w.turned([x, y, z], [0, 1, 0], [[0, radius * 0.6], [radius * 0.9, radius], [radius * 1.06, radius * 1.08], [radius * 1.2, radius * 1.08], [radius * 1.21, radius * 0.9], [radius * 1.1, 0.02]], [9, 13, 20][w.detail], look("stone", colour, open));
  fern(w, [x, y + radius * 1.1, z], radius * 1.5, HUES.ivy(open), seed);
  if (isFlowering) {
    flowers(w, [x, y + radius * 1.4, z], [radius * 1.4, radius * 1.4], seed, [0.9, 0.3, 0.08]);
  }
}

// A bush clipped into a spiral, in a pot.
export function spiralBush(w, [x, y, z], tall, seed) {
  pot(w, [x, y, z], 0.62, seed, { isFlowering: false });
  const turns = [16, 26, 40][w.detail];
  const rows = [];
  for (let index = 0; index <= turns; index += 1) {
    const share = index / turns;
    const angle = share * Math.PI * 5;
    const size = 0.52 * (1.1 - share * 0.8);
    const middle = [x + Math.cos(angle) * size * 0.7, y + 0.9 + share * tall, z + Math.sin(angle) * size * 0.7];
    rows.push(Array.from({ length: 7 }, (empty, corner) => {
      const turn = (corner / 7) * Math.PI * 2;
      return add(middle, [Math.cos(turn) * Math.cos(angle) * size, Math.sin(turn) * size * 0.8, Math.cos(turn) * Math.sin(angle) * size]);
    }));
  }
  w.skin(rows, HUES.hedge(), { isRound: true, sharp: 0.2 });
}

// One face of a wall with a round arch in it as at both ends of the gatehouse: a plain
// clay reveal, and round it a wide horseshoe of star tiles between two bands of relief.
export function gateArch(w, on, [left, right, low, high], shape, foot, paint, { deep, dado = 1.05, isRinged = true } = {}) {
  const { at, half, spring } = shape;
  const clay = HUES.clay();
  archWall(w, on, [left, right, low, high], shape, paint, { deep, side: clay });
  // The reveal stands out a little, down both sides and round the head.
  archBand(w, on, shape, half, half + 0.42, 0.24, clay, 0.24);
  for (const side of [-1, 1]) {
    const [near, far] = [at + side * half, at + side * (half + 0.42)];
    lump(w, on, [Math.min(near, far), Math.max(near, far), low, spring], 0, 0.24, clay);
  }
  if (!isRinged) {
    return;
  }
  const ring = { at, spring: spring - 0.1, below: 0.62 };
  archBand(w, on, ring, half + 0.46, half + 0.86, 0.2, HUES.carved(), 0.2);
  archBand(w, on, ring, half + 0.86, half + 1.8, 0.13, HUES.stars(), 0.13);
  archBand(w, on, ring, half + 1.8, half + 2.24, 0.26, HUES.carved(), 0.26);
  archBand(w, on, ring, half + 2.24, half + 2.5, 0.34, HUES.wall(), 0.34);
  // A foot of the same tiles along the wall, on which the horseshoe stands.
  for (const [from, to] of [[left, at - half - 0.42], [at + half + 0.42, right]]) {
    lump(w, on, [from, to, foot, foot + dado], 0, 0.44, HUES.clay());
    patch(w, on, [from, to, foot + 0.14, foot + dado - 0.16], HUES.stars(), 0.46);
    lump(w, on, [from, to, foot + dado, foot + dado + 0.12], 0, 0.54, HUES.clay());
  }
}

// A square table on one leg, with four chairs of bent steel and bowls on it.
export function seatTable(w, [x, y, z], turn, seed, open = 1) {
  w.within([x, y, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    const steel = PAINTS.black(open);
    w.box([0, 0.76, 0], [1.5, 0.06, 1], look("lime", [0.66, 0.62, 0.6], open));
    w.box([0, 0.37, 0], [0.12, 0.74, 0.12], steel, "top bottom");
    w.box([0, 0.03, 0], [0.7, 0.06, 0.5], steel, "bottom");
    for (const [side, aside] of [[-1, -0.38], [1, 0.38], [-1, 0.42], [1, -0.4]].slice(0, [2, 4, 4][w.detail])) {
      const at = [aside, 0, side * 0.86];
      w.box(add(at, [0, 0.45, 0]), [0.46, 0.05, 0.44], steel);
      w.quad(add(at, [-0.23, 0.5, side * 0.2]), add(at, [0.23, 0.5, side * 0.2]), add(at, [0.23, 0.9, side * 0.32]), add(at, [-0.23, 0.9, side * 0.32]), steel);
      for (const leg of [-0.2, 0.2]) {
        w.bar(add(at, [leg, 0, side * 0.24]), add(at, [leg, 0.45, -side * 0.2]), 0.035, 0.035, steel);
      }
    }
    for (let thing = 0; thing < 3; thing += 1) {
      w.turned([-0.5 + thing * 0.46, 0.79, 0.3 * (chanceAt(thing, seed, 91) - 0.5)], [0, 1, 0], [[0, 0.05], [0.07, 0.12], [0.08, 0.02]], 7, look("mosaic", [0.7, 0.66, 0.58], open));
    }
  });
}

// A long lantern of cloth on a ring, as they hang in the tunnel. Gives its shine.
export function longLantern(w, [x, y, z], colour, [wide, high], strength = 0.34) {
  const black = PAINTS.black(0.4);
  w.turned([x, y, z], [0, -1, 0], [[0, wide * 0.5], [high * 0.5, wide * 0.44], [high, wide * 0.5]], [6, 8, 12][w.detail], look("lamp", colour, strength));
  for (const level of [0, -high]) {
    w.turned([x, y + level + 0.03, z], [0, -1, 0], [[0, wide * 0.3], [0.01, wide * 0.54], [0.05, wide * 0.54], [0.06, 0.01]], [6, 8, 12][w.detail], black);
  }
  w.bar([x, y, z], [x, y + 0.36, z], 0.02, 0.02, black);
  return [x, y - high / 2, z, 1.1, ...colour, 0.22];
}

// Round pans or plates one below the other on a cord, as they hang on many walls.
export function pans(w, [x, y, z], way, count, seed, open = 0.6) {
  const [wayX, wayZ] = way;
  w.bar([x, y, z], [x, y - count * 0.56, z], 0.02, 0.02, PAINTS.black(open));
  for (let index = 0; index < count; index += 1) {
    const radius = 0.16 + 0.12 * chanceAt(index, seed, 95);
    w.turned([x, y - 0.3 - index * 0.56, z], [wayX, 0, wayZ], [[0, 0.02], [0.01, radius], [0.05, radius * 0.86], [0.09, radius * 0.4], [0.1, 0.01]], [8, 11, 16][w.detail], look("brass", [0.56, 0.3, 0.18], open));
  }
}

const CLOTHS = [[0.66, 0.24, 0.1], [0.13, 0.12, 0.14], [0.52, 0.1, 0.09], [0.4, 0.36, 0.24], [0.22, 0.24, 0.24], [0.7, 0.33, 0.12], [0.3, 0.08, 0.1]];

// A line of cloths, `each` metres apart and up to `long` metres long.
export function clothLine(w, from, to, sag, seed, { each = 0.62, long = 0.9, open = 1, tints = CLOTHS } = {}) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  rope(w, from, to, sag, PAINTS.black(open), {
    thick: 0.024, things: Math.max(1, Math.round((length / each) * [0.55, 0.85, 1][w.detail])),
    work(place, index, way) {
      if (chanceAt(index, seed, 41) < 0.12) {
        return;
      }
      const half = each * (0.3 + 0.2 * chanceAt(index, seed, 42));
      const drop = long * (0.5 + 0.5 * chanceAt(index, seed, 43));
      const swing = (chanceAt(index, seed, 44) - 0.5) * 0.3;
      const low = [swing * way[2], -drop, -swing * way[0]];
      const [one, two] = [add(place, way, -half), add(place, way, half)];
      w.quad(add(one, low), add(two, low), two, one, look("cloth", tints[(index * 3 + seed) % tints.length], open));
    },
  });
}

// Ropes from the head of a mast down to places round it, with cloths on some of them.
export function mast(w, foot, high, ends, seed) {
  const top = add(foot, [0, high, 0]);
  w.turned(foot, [0, 1, 0], [[0, 0.12], [high * 0.6, 0.08], [high, 0.05]], [6, 8, 10][w.detail], PAINTS.black());
  ends.forEach((end, index) => {
    clothLine(w, top, end, 0.5, seed + index, { long: 0.7 });
  });
}

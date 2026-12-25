// Explore: the lower ways of the Annex in the Tower of Destiny 2: the blue arcade of
// closed shops with its carved arch, the Drifter's machine hall in green mist, and the
// kitchen behind the old brick arches.
import { ARCADE, DRIFTER, LEVELS, WORKS } from "./tower-two-plan.js";
import { add, chanceAt } from "./spacewalk-welder.js";
import { PAINTS, archBand, archWall, barrel, ceilingLamp, crate, flatRing, girder, holed, lantern, look, lump, patch, pipes, plane, rack, rope, roundWall, signOn, slab, sofa, table, wallLamp } from "./tower-two-parts.js";

const LOW = LEVELS.annex;
const ROUND = Math.PI * 2;

// A roller shutter on a plane, with its box above and a bar at its lower edge.
export function shutter(w, on, [left, right, low, high], paint, { d = 0.06, isBoxed = true } = {}) {
  patch(w, on, [left, right, low, high], look("shutter", paint.colour, paint.open), d);
  lump(w, on, [left, right, low, low + 0.09], 0, d + 0.05, PAINTS.steel(paint.open));
  if (isBoxed) {
    lump(w, on, [left - 0.05, right + 0.05, high - 0.06, high + 0.34], 0, d + 0.22, PAINTS.steel(paint.open));
  }
}

// A gate of thin bars that folds to the side.
export function foldingGate(w, on, [left, right, low, high], paint, d = 0.1) {
  const parts = Math.max(3, Math.round((right - left) / [0.5, 0.34, 0.24][w.detail]));
  const place = (index, v) => {
    return on(left + ((right - left) * index) / parts, v, d);
  };
  for (let index = 0; index <= parts; index += 1) {
    w.bar(place(index, low), place(index, high), 0.035, 0.035, paint);
    if (index < parts && w.detail > 0) {
      for (const v of [low + 0.5, (low + high) / 2, high - 0.5]) {
        w.bar(place(index, v - 0.3), place(index + 1, v + 0.3), 0.02, 0.03, paint);
        w.bar(place(index, v + 0.3), place(index + 1, v - 0.3), 0.02, 0.03, paint);
      }
    }
  }
  for (const v of [low + 0.03, high - 0.03]) {
    w.bar(place(0, v), place(parts, v), 0.08, 0.06, paint);
  }
}

// Clothes on lines from one wall to the other.
export function washing(w, from, to, sag, seed, open) {
  const tints = [[0.4, 0.05, 0.05], [0.1, 0.07, 0.07], [0.5, 0.12, 0.07], [0.26, 0.05, 0.06], [0.48, 0.3, 0.12], [0.16, 0.1, 0.1]];
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  rope(w, from, to, sag, PAINTS.black(open), {
    thick: 0.02, things: Math.round((long / 0.55) * [0.5, 0.8, 1][w.detail]),
    work(place, index, way) {
      if (chanceAt(index, seed, 1) < 0.16) {
        return;
      }
      const half = 0.13 + 0.12 * chanceAt(index, seed, 2);
      const drop = 0.4 + 0.75 * chanceAt(index, seed, 3);
      const swing = (chanceAt(index, seed, 4) - 0.5) * 0.2;
      const low = [swing * way[2], -drop, -swing * way[0]];
      const [one, two] = [add(place, way, -half), add(place, way, half)];
      w.quad(add(one, low), add(two, low), two, one, look("cloth", tints[(index + seed) % tints.length], open));
    },
  });
}

// The arcade: white tiles down the middle, shops with white shutters behind ribbed
// columns on both sides, pipes over them, a carved arch at one end and at the other a
// door that is full of light.
export function buildArcade(w) {
  const shine = [];
  const { left, right, back, front, top, middle, half } = ARCADE;
  const open = 0.03;
  const long = right - left;
  const wall = look("concrete", [0.42, 0.44, 0.48], open);
  const dark = look("concrete", [0.2, 0.22, 0.26], open);
  const white = look("container", [0.72, 0.74, 0.76], open);
  slab(w, left, right, middle - half, middle + half, LOW, look("squares", [0.58, 0.61, 0.64], open));
  slab(w, left, right, back, middle - half, LOW, look("deck", [0.2, 0.21, 0.25], open));
  slab(w, left, right, middle + half, front, LOW, look("deck", [0.2, 0.21, 0.25], open));
  slab(w, left, right, back, front, top, dark);
  patch(w, plane([left, 0, back], [1, 0]), [0, long, LOW, top], dark);
  patch(w, plane([right, 0, front], [-1, 0]), [0, long, LOW, top], dark);
  // The far end, with its door of light.
  const end = plane([left, 0, front], [0, -1]);
  const wide = front - back;
  const at = front - middle;
  holed(w, end, [0, wide, LOW, top], [[at - 1.3, at + 1.3, LOW, LOW + 3]], wall, { deep: 1.4, side: look("concrete", [0.8, 0.82, 0.86], open) });
  patch(w, end, [at - 1.3, at + 1.3, LOW, LOW + 3], look("lamp", [0.9, 0.95, 1], 1), -1.4);
  lump(w, end, [at - 1.6, at - 1.3, LOW, LOW + 3.2], 0, 0.2, PAINTS.steel(open));
  lump(w, end, [at + 1.3, at + 1.6, LOW, LOW + 3.2], 0, 0.2, PAINTS.steel(open));
  lump(w, end, [at - 1.6, at + 1.6, 3 + LOW, LOW + 3.3], 0, 0.24, PAINTS.steel(open));
  shine.push([...end(at, LOW + 1.6, -0.6), 7, 0.86, 0.93, 1, 0.9], [...end(at, LOW + 1.4, 0.5), 11, 0.5, 0.66, 1, 0.34]);
  // Shops: a column, a shutter that is half up, and the dark behind it.
  const bays = 5;
  const bay = long / bays;
  for (const side of [-1, 1]) {
    let on = plane([left, 0, middle - half], [1, 0]);
    let depth = middle - half - back;
    if (side > 0) {
      on = plane([right, 0, middle + half], [-1, 0]);
      depth = front - middle - half;
    }
    for (let index = 0; index <= bays; index += 1) {
      const u = Math.min(Math.max(index * bay, 0.42), long - 0.42);
      lump(w, on, [u - 0.3, u + 0.3, LOW, LOW + 3.3], -0.6, 0, look("concrete", [0.5, 0.53, 0.58], open));
      lump(w, on, [u - 0.4, u + 0.4, LOW, LOW + 0.4], -0.6, 0.08, wall);
      lump(w, on, [u - 0.42, u + 0.42, LOW + 3.3, LOW + 3.56], -0.6, 0.1, PAINTS.cast(open));
      lump(w, on, [u - 0.42, u + 0.42, LOW + 3.56, LOW + 4.3], -0.5, 0.2, look("diamonds", [0.42, 0.34, 0.3], open));
      if (index === bays) {
        continue;
      }
      const [from, to] = [index * bay + 0.46, (index + 1) * bay - 0.46];
      const drop = [1.1, 1.9, 0.5, 1.4, 2.6][(index + (side + 1)) % 5];
      shutter(w, on, [from, to, LOW + 3.3 - drop, LOW + 3.3], white, { d: -0.2 });
      patch(w, on, [from, to, LOW + 3.6, top], dark, -0.3);
      // Shelves and things in the dark, and here and there a lamp.
      const inside = (u2, v, d) => {
        return on(u2, v, d - depth);
      };
      for (const v of [0.9, 1.7]) {
        lump(w, inside, [from + 0.3, to - 0.3, LOW + v, LOW + v + 0.06], 0, 0.5, PAINTS.dark(open));
      }
      for (let thing = 0; thing < 6; thing += 1) {
        const place = from + 0.6 + (to - from - 1.2) * chanceAt(thing, index, side + 80);
        const size = 0.3 + 0.3 * chanceAt(thing, index, side + 84);
        const v = [0, 0.96, 1.76][thing % 3];
        lump(w, inside, [place - size, place + size, LOW + v, LOW + v + size * 1.1], 0.06, 0.44, [PAINTS.dark(open), PAINTS.blue(open), PAINTS.steel(open)][thing % 3]);
      }
      if ((index + side) % 2 === 0) {
        shine.push(wallLamp(w, on, [(from + to) / 2, LOW + 3.86], [0.66, 0.82, 1], { long: 1.6, open, size: 2.4 }));
      } else {
        const place = on((from + to) / 2, LOW, 0.5);
        crate(w, place, [1.5, 0.8, 0.8], [PAINTS.dark(open), PAINTS.steel(open)][index % 2], 0.06);
        if (index % 2 === 0) {
          barrel(w, on(from + 0.2, LOW, 0.4), 0.3, 0.9, PAINTS.blue(open));
        }
      }
    }
    // Beams, and the gutters along both edges of the tiles.
    lump(w, on, [0, long, LOW + 4.3, LOW + 4.6], -0.5, 0.24, PAINTS.dark(open));
    lump(w, on, [0.02, long - 0.02, LOW, LOW + 0.05], 0.1, 0.3, PAINTS.steel(open));
  }
  // Round the arch, seen from in here: a ring of carved stone on blue tiles.
  const near = plane([right, 0, back], [0, 1]);
  const arch = { at: middle - back, spring: LOW + ARCADE.spring };
  archWall(w, near, [0, wide, LOW, top], { ...arch, half: ARCADE.radius }, look("panel", [0.24, 0.34, 0.5], open), { deep: 0 });
  carvedArch(w, near, arch, open);
  // The ceiling is full of pipes, trays and slack cables.
  for (const [z, radius, y] of [[middle - 1.4, 0.16, 0.5], [middle - 0.9, 0.16, 0.5], [middle - 0.4, 0.1, 0.36], [middle + 1.2, 0.3, 0.6]]) {
    w.pipe([[left, top - y, z], [right, top - y, z]], radius, PAINTS.steel(open), [5, 7, 10][w.detail]);
  }
  for (let index = 0; index < 8; index += 1) {
    const x = left + 2 + index * ((long - 4) / 7);
    girder(w, [x, top - 0.9, middle - half], [x, top - 0.9, middle + half], 0.3, PAINTS.dark(open));
    if (w.detail > 0 && index < 7) {
      rope(w, [x, top - 0.8, middle - 2], [x + 3.4, top - 0.8, middle + 2 * (chanceAt(index, 1, 88) - 0.3)], 0.5 + 0.4 * chanceAt(index, 2, 88), PAINTS.black(open), { thick: 0.04 });
    }
  }
  for (const x of [left + 6, left + 17, left + 27]) {
    shine.push(ceilingLamp(w, [x, top - 0.95, middle - 0.2], [2, 0.26], [0.7, 0.84, 1], { open }));
  }
  return shine;
}

// A round arch with a ring of carved stone and a ring of small stones, on two posts.
export function carvedArch(w, on, { at, spring }, open) {
  const radius = ARCADE.radius;
  archBand(w, on, { at, spring }, radius, radius + 0.22, 0.34, PAINTS.cast(open), 0.36);
  archBand(w, on, { at, spring }, radius + 0.22, radius + 0.72, 0.2, look("brass", [0.42, 0.34, 0.26], open), 0.22);
  archBand(w, on, { at, spring }, radius + 0.72, radius + 0.88, 0.3, PAINTS.cast(open), 0.32);
  for (const side of [-1, 1]) {
    const [near, far] = [at + side * radius, at + side * (radius + 0.88)];
    lump(w, on, [Math.min(near, far), Math.max(near, far), LOW, spring - 0.16], 0, 0.3, PAINTS.cast(open));
    lump(w, on, [Math.min(near, far) - 0.06, Math.max(near, far) + 0.06, spring - 0.16, spring + 0.04], 0, 0.42, PAINTS.cast(open));
    lump(w, on, [Math.min(near, far) - 0.06, Math.max(near, far) + 0.06, LOW, LOW + 0.4], 0, 0.4, PAINTS.cast(open));
  }
}

// The machine hall: a great steel column with hoses, a walkway of studded plates with
// red marks, a crane that carries his green banner, and his stand behind an orange rail.
export function buildWorks(w) {
  const shine = [];
  const { left, right, back, front, top } = WORKS;
  const open = 0.03;
  const wall = look("concrete", [0.32, 0.36, 0.36], open);
  const black = PAINTS.black(open);
  const dark = PAINTS.dark(open);
  const [wide, deep] = [right - left, front - back];
  slab(w, left, right, back, front, LOW, look("deck", [0.24, 0.27, 0.27], open));
  slab(w, left, right, back, front, top, look("concrete", [0.16, 0.2, 0.2], open));
  const north = plane([left, 0, back], [1, 0]);
  const south = plane([right, 0, front], [-1, 0]);
  const east = plane([right, 0, back], [0, 1]);
  patch(w, south, [0, wide, LOW, top], wall);
  patch(w, east, [0, deep, LOW, top], wall);
  const west = plane([left, 0, front], [0, -1]);
  const door = [front - WORKS.door[1], front - WORKS.door[0]];
  holed(w, west, [0, deep, LOW, top], [[...door, LOW, LOW + 3.6]], wall);
  // Tall doors of ribbed sheets on the left, half open, with light behind them.
  const sheets = look("container", [0.2, 0.32, 0.34], open);
  for (const [from, to] of [[0.6, 6.4], [6.7, 12.5]]) {
    w.quad(south(from, LOW, 0.3), south(to, LOW, 0.3), south(to, top - 0.5, 0.3), south(from, top - 0.5, 0.3), sheets, [[0, from], [0, to], [5.4, to], [5.4, from]]);
    for (const u of [from, to]) {
      lump(w, south, [u - 0.14, u + 0.14, LOW, top - 0.4], 0, 0.42, dark);
    }
  }
  // A bright gap in the east: the lift for the ships' parts, full of pale green light.
  lump(w, east, [13, 13.5, LOW, top], 0, 0.6, dark);
  lump(w, east, [20.5, 21, LOW, top], 0, 0.6, dark);
  patch(w, east, [13.5, 20.5, LOW + 0.3, top - 0.6], look("lamp", [0.5, 0.92, 0.86], 0.62), 0.08);
  for (let index = 0; index < 5; index += 1) {
    lump(w, east, [14.6 + index * 1.2, 14.7 + index * 1.2, LOW, top], 0.12, 0.24, black);
  }
  lump(w, east, [13.5, 20.5, LOW + 1.9, LOW + 2.05], 0.12, 0.26, black);
  shine.push([...east(17, LOW + 2.6, 1.6), 13, 0.3, 0.86, 0.78, 0.5], [...east(17, LOW + 2, 6), 15, 0.2, 0.62, 0.56, 0.22], [...east(13, LOW + 3, 9), 14, 0.16, 0.5, 0.46, 0.16]);
  // The column: a ribbed foot, a polished drum and a collar, with hoses round it.
  const column = [left + 6.6, LOW, back + 7.8];
  const steps = [14, 22, 32][w.detail];
  const steel = look("steel", [0.34, 0.38, 0.4], open);
  roundWall(w, [column[0], column[2]], [[3.1, LOW], [3.1, LOW + 0.24], [2.7, LOW + 0.3], [2.7, LOW + 0.5], [2.45, LOW + 0.5], [2.45, LOW + 0.7], [2.2, LOW + 0.74], [2.2, LOW + 1.3], [2, LOW + 1.44]], 0, ROUND, steps, dark, { sharp: 0.9 });
  roundWall(w, [column[0], column[2]], [[2, LOW + 1.44], [1.94, LOW + 1.9], [1.94, LOW + 3.9], [2.1, LOW + 4], [2.1, LOW + 4.3], [1.7, LOW + 4.5], [1.7, top]], 0, ROUND, steps, steel, { sharp: 0.8 });
  const ribs = [10, 18, 28][w.detail];
  for (let index = 0; index < ribs; index += 1) {
    const turn = (index / ribs) * ROUND;
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    w.bar(add([column[0], LOW + 0.76, column[2]], way, 2.24), add([column[0], LOW + 1.26, column[2]], way, 2.24), 0.16, 0.18, black);
  }
  for (const turn of [0.4, 1.7, 3.2, 4.6]) {
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    const at = add([column[0], LOW + 1.8, column[2]], way, 2.06);
    w.box(at, [0.7, 0.8, 0.7], dark);
    w.box(add(at, way, 0.38), [0.3, 0.4, 0.3], look("lamp", [0.66, 1, 0.94], 0.7));
    shine.push([...add(at, way, 0.6), 1.8, 0.4, 1, 0.9, 0.4]);
    const far = add(column, way, 5.6);
    w.pipe([add(at, [0, -0.4, 0]), add(add(column, way, 3.3), [0, 0.24, 0]), add(add(column, way, 4.6), [0, 0.16, 0]), [far[0] + 1.4 * way[2], LOW + 0.16, far[2] - 1.4 * way[0]]], 0.17, black, [6, 8, 10][w.detail]);
  }
  // The walkway of studded plates, with red marks at its edges.
  const path = [WORKS.door[0] - 0.4, WORKS.door[1] + 0.4];
  slab(w, left, right - 1, path[0], path[1], LOW + 0.03, look("studs", [0.42, 0.46, 0.47], open));
  for (const z of [path[0] + 0.25, path[1] - 0.25]) {
    for (let x = left + 1; x < right - 2; x += 1.3) {
      slab(w, x, x + 0.8, z - 0.1, z + 0.1, LOW + 0.045, look("steel", [0.62, 0.07, 0.05], open));
    }
    w.box([(left + right) / 2, LOW + 0.03, z + Math.sign(z - path[0] - 1) * 0.4], [wide - 1, 0.08, 0.1], black, "bottom");
  }
  // The crane under the ceiling, and the banner with his snake.
  for (const z of [path[0] + 0.6, path[1] - 0.6]) {
    girder(w, [left, top - 0.6, z], [right, top - 0.6, z], 0.5, dark);
  }
  const trolley = [left + 12.4, top - 1.1, (path[0] + path[1]) / 2];
  const pale = look("steel", [0.74, 0.8, 0.8], open);
  w.box(trolley, [2.2, 0.3, path[1] - path[0] - 0.8], pale);
  for (const x of [-0.8, 0.8]) {
    for (const z of [-1.5, 1.5]) {
      w.turned(add(trolley, [x, 0.36, z - 0.1]), [0, 0, 1], [[0, 0.3], [0.2, 0.3], [0.2, 0.02]], [8, 10, 14][w.detail], pale);
    }
  }
  w.bar(add(trolley, [0, -0.1, -1]), add(trolley, [0.5, -1, -1.6]), 0.2, 0.3, pale, { hasEnds: true });
  const banner = plane([trolley[0] - 0.4, 0, trolley[2] + 1.2], [0, -1]);
  const cloth = look("cloth", [0.12, 0.42, 0.22], open);
  w.skin([[0, 1.2], [0.7, 0.35], [1.6, 0], [3, 0]].map(([v, inset]) => {
    return Array.from({ length: 7 }, (empty, index) => {
      return banner(inset + ((2.4 - 2 * inset) * index) / 6, trolley[1] - 3.2 + v, 0.06 * Math.sin(index * 1.8 + v));
    });
  }), cloth, { sharp: 0.2 });
  for (const d of [0.1, -0.1]) {
    let [one, two] = [0.5, 1.9];
    if (d < 0) {
      [one, two] = [two, one];
    }
    const board = (u, v) => {
      return banner(u, v, d);
    };
    signOn(w, (u, v) => {
      return board(one + (two - one) * u, v);
    }, [0, 1, trolley[1] - 2.1, trolley[1] - 0.7], 0, "snake", [0.12, 0.42, 0.22], open);
  }
  // His stand: a raised floor behind an orange rail, before a brick wall with an arch.
  const stand = { left: left + 13, right: left + 21, back: back + 0.4, front: back + 6 };
  const floor = LOW + 0.9;
  const rail = look("steel", [0.78, 0.26, 0.14], open);
  slab(w, stand.left, stand.right, stand.back, stand.front, floor, PAINTS.grate(open));
  w.box([(stand.left + stand.right) / 2, floor - 0.12, stand.front - 0.1], [stand.right - stand.left, 0.24, 0.2], dark);
  for (const x of [stand.left + 0.2, (stand.left + stand.right) / 2, stand.right - 0.2]) {
    w.box([x, (LOW + floor) / 2, stand.front - 0.4], [0.24, floor - LOW, 0.24], dark, "bottom");
  }
  w.railing([[stand.left, floor, stand.back], [stand.left, floor, stand.front], [stand.right, floor, stand.front], [stand.right, floor, stand.back]], rail, { high: 1.1, step: 2, bars: 2 });
  archWall(w, north, [stand.left - left - 1, stand.right - left + 1, LOW, top], { at: 17, half: 1.3, spring: floor + 1.8 }, PAINTS.brick(open), { deep: 1 });
  // The wall in the north steps back a little behind the bricks.
  patch(w, north, [0, stand.left - left - 1, LOW, top], wall);
  patch(w, north, [stand.right - left + 1, wide, LOW, top], wall);
  archBand(w, north, { at: 17, spring: floor + 1.8 }, 1.3, 1.66, 0.1, PAINTS.cast(open), 0.12);
  shutter(w, north, [15.7, 18.3, floor + 0.9, floor + 2.3], look("container", [0.5, 0.62, 0.6], open), { d: -0.8, isBoxed: false });
  patch(w, north, [15.7, 18.3, LOW, floor + 3.1], look("lamp", [0.3, 0.5, 0.46], 0.4), -1);
  shine.push([...north(17, floor + 1.2, 0), 4, 0.36, 0.8, 0.7, 0.5]);
  for (const side of [-1, 1]) {
    w.bar(north(17 + side * 2.2, LOW, 0.14), north(17 + side * 2.2, top, 0.14), 0.26, 0.26, look("steel", [0.4, 0.1, 0.08], open));
    w.bar(north(17 + side * 2.2, floor + 1.6, 0.14), north(17 + side * 4.6, top, 0.14), 0.24, 0.24, look("steel", [0.4, 0.1, 0.08], open));
  }
  // What he keeps there: a couch, a table with a pan and bottles, parts and boxes.
  sofa(w, [stand.left + 2, floor, stand.back + 1.2], [0, 1], 2.4, look("cloth", [0.26, 0.14, 0.1], open));
  table(w, [stand.left + 4.4, floor, stand.front - 1], [2.6, 0.84, 0.9], PAINTS.wood(open), 0);
  for (let index = 0; index < 8; index += 1) {
    const at = [stand.left + 3.4 + index * 0.28, floor + 0.86, stand.front - 1 + (chanceAt(index, 1, 90) - 0.5) * 0.5];
    const high = 0.2 + 0.14 * chanceAt(index, 2, 90);
    w.turned(at, [0, 1, 0], [[0, 0.06], [high * 0.6, 0.06], [high, 0.02]], 7, look("glass", [[0.1, 0.36, 0.2], [0.4, 0.2, 0.07], [0.5, 0.5, 0.44]][index % 3], 0.2));
  }
  for (const [x, z, size, paint] of [[stand.right - 1.2, stand.back + 1, 1.2, dark], [stand.right - 1.1, stand.front - 1.6, 0.9, PAINTS.orange(open)], [stand.right - 2.6, stand.back + 0.9, 1, PAINTS.steel(open)]]) {
    crate(w, [x, floor, z], [1.3, size, 1], paint, 0.1);
  }
  shine.push(lantern(w, [stand.left + 1, floor + 2.6, stand.front - 0.6], [1, 0.7, 0.4], { wide: 0.3, high: 0.4 }));
  shine.push(ceilingLamp(w, [stand.left + 4, top - 0.5, stand.back + 3], [2, 0.3], [1, 0.84, 0.6], { open }));
  // Boxes of ribbed sheets, coils and barrels along the way.
  for (const [x, z, long, paint] of [[left + 2.6, path[0] - 1.3, 2.6, [0.2, 0.42, 0.42]], [left + 7.6, path[0] - 1.6, 3, [0.24, 0.26, 0.28]], [right - 3, path[1] + 2, 3.4, [0.2, 0.42, 0.42]], [right - 6.4, back + 2.2, 2.4, [0.5, 0.2, 0.1]]]) {
    w.box([x, LOW + 0.75, z], [long, 1.5, 1.5], look("container", paint, open), "bottom");
  }
  for (let index = 0; index < 5; index += 1) {
    barrel(w, [right - 1.4 - index * 0.9, LOW, front - 1.2], 0.42, 1.1, [PAINTS.rail(open), dark, PAINTS.blue(open)][index % 3]);
  }
  rack(w, [right - 1, LOW, back + 3.4], [0, 1], [2.8, 2.4], 91, open);
  pipes(w, [[left, top - 0.4, back + 1], [right, top - 0.4, back + 1]], 3, 0.14, PAINTS.steel(open), [0, 0, 1]);
  for (let index = 0; index < [3, 6, 9][w.detail]; index += 1) {
    const x = left + 2 + index * 2.4;
    rope(w, [x, top - 0.5, path[0]], [x + 1.6, top - 0.6, front - 1], 0.7 + 0.6 * chanceAt(index, 1, 92), black, { thick: 0.05 });
  }
  shine.push(ceilingLamp(w, [left + 3.4, top - 0.2, (path[0] + path[1]) / 2], [2.2, 0.3], [0.6, 1, 0.92], { open }));
  shine.push(ceilingLamp(w, [right - 5, top - 0.2, (path[0] + path[1]) / 2], [2.2, 0.3], [0.6, 1, 0.92], { open }));
  return shine;
}

// The kitchen behind the brick arches: green tiles, ovens, pots and hanging tools in
// pale dusty light.
export function buildKitchen(w) {
  const shine = [];
  const { left, right, back, front, top } = DRIFTER;
  const open = 0.03;
  const [wide, deep] = [right - left, front - 0.7 - back];
  const wall = look("concrete", [0.4, 0.38, 0.34], open);
  const dark = PAINTS.dark(open);
  slab(w, left, right, back, front, LOW, look("squares", [0.42, 0.46, 0.36], open));
  slab(w, left, right, back, front - 0.7, top, look("concrete", [0.24, 0.23, 0.22], open));
  const north = plane([left, 0, back], [1, 0]);
  const sides = [plane([left, 0, front], [0, -1]), plane([right, 0, back], [0, 1])];
  patch(w, north, [0, wide, LOW, top], wall);
  for (const on of sides) {
    patch(w, on, [0, deep + 0.7, LOW, top], wall);
  }
  for (const [side, on] of sides.entries()) {
    let start = 1.2;
    if (side === 1) {
      start = 0.4;
    }
    for (let index = 0; index < 5; index += 1) {
      const u = start + index * 1.6;
      lump(w, on, [u, u + 1.5, LOW, LOW + 0.95], 0, 0.9, dark);
      lump(w, on, [u - 0.02, u + 1.52, LOW + 0.95, LOW + 1.02], 0, 0.96, PAINTS.steel(open));
      lump(w, on, [u + 0.2, u + 1.3, LOW + 0.6, LOW + 0.65], 0.9, 0.98, PAINTS.steel(open));
      if (index % 2 === side) {
        patch(w, on, [u + 0.24, u + 1.26, LOW + 0.16, LOW + 0.5], look("lamp", [1, 0.44, 0.14], 0.5), 0.91);
        shine.push([...on(u + 0.75, LOW + 0.34, 1.1), 1.4, 1, 0.44, 0.16, 0.4]);
      }
      const at = on(u + 0.7, LOW + 1.02, 0.46);
      w.turned(at, [0, 1, 0], [[0, 0.24], [0.26 + 0.14 * chanceAt(index, side, 93), 0.26], [0.3 + 0.14 * chanceAt(index, side, 93), 0.02]], [7, 9, 12][w.detail], [PAINTS.black(open), PAINTS.steel(open)][index % 2]);
    }
    // Tools hang from a bar over them.
    w.bar(on(0.8, LOW + 2.9, 0.6), on(deep - 0.4, LOW + 2.9, 0.6), 0.05, 0.05, PAINTS.steel(open));
    for (let index = 0; index < [8, 16, 24][w.detail]; index += 1) {
      const u = 1 + (index * (deep - 1.6)) / [8, 16, 24][w.detail];
      const long = 0.4 + 0.6 * chanceAt(index, side, 94);
      w.bar(on(u, LOW + 2.88, 0.6), on(u, LOW + 2.88 - long, 0.6), 0.03, 0.03, PAINTS.steel(open));
      w.box(on(u, LOW + 2.84 - long, 0.6), [0.14, 0.16, 0.14], [PAINTS.black(open), look("brass", [0.42, 0.28, 0.14], open), PAINTS.steel(open)][index % 3]);
    }
    lump(w, on, [0.6, deep - 0.2, LOW + 3.3, LOW + 3.8], 0, 1, PAINTS.steel(open));
  }
  // The wall at the end: a hatch with light behind it, a sink and a board.
  shutter(w, north, [4, 8, LOW + 2.3, LOW + 3.3], look("container", [0.6, 0.6, 0.56], open));
  patch(w, north, [4, 8, LOW + 1, LOW + 2.3], look("lamp", [1, 0.92, 0.76], 0.5), 0.03);
  lump(w, north, [3.8, 8.2, LOW + 0.9, LOW + 1], 0, 0.6, PAINTS.steel(open));
  shine.push([...north(6, LOW + 1.7, 0.8), 6, 1, 0.94, 0.8, 0.4]);
  table(w, [(left + right) / 2, LOW, back + 3.4], [1.6, 0.92, 2.8], PAINTS.steel(open), 0);
  for (let index = 0; index < 5; index += 1) {
    w.turned([(left + right) / 2 - 0.4 + (index % 2) * 0.7, LOW + 0.94, back + 2.4 + index * 0.45], [0, 1, 0], [[0, 0.16], [0.05, 0.2], [0.06, 0.02]], 9, [PAINTS.pale(open), look("brass", [0.5, 0.32, 0.16], open)][index % 2]);
  }
  shine.push(ceilingLamp(w, [(left + right) / 2, top - 0.2, back + 4], [0.4, 2.4], [1, 0.94, 0.8], { open }));
  // The roller door over the arches is up.
  w.box([(left + right) / 2, top - 0.5, front - 1.1], [wide - 0.4, 0.5, 0.5], PAINTS.steel(open));
  flatRing(w, [(left + right) / 2, LOW + 0.02, front - 2], 0.02, 0.4, 0, ROUND, 12, PAINTS.grate(open));
  return shine;
}

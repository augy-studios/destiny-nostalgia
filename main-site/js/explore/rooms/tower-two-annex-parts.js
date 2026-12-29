// Explore: what the rooms of the Annex in the Tower of Destiny 2 have in common: plain
// rooms, stairs with a pale edge, shutters, folding gates, washing, carved arches,
// columns, red pennants, tubs with plants, and plaster that has come off old brick.
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, fern, look, lump, patch, plane, rope, stairs } from "./tower-two-parts.js";

const ROUND = Math.PI * 2;

// The four walls of a room as planes that look inwards, with how long each is.
export function wallsOf({ left, right, back, front }) {
  return {
    north: plane([left, 0, back], [1, 0]),
    east: plane([right, 0, back], [0, 1]),
    south: plane([right, 0, front], [-1, 0]),
    west: plane([left, 0, front], [0, -1]),
    wide: right - left,
    deep: front - back,
  };
}

// The colour of a paint made lighter or darker.
export function toned(paint, times) {
  return { ...paint, colour: paint.colour.map((value) => {
    return Math.min(1, value * times);
  }) };
}

// Stairs whose every step has a pale edge, so that they can be read from above. `from` is
// the middle of the upper end, `to` that of the lower one.
export function edgedStairs(w, from, to, wide, count, paint, { edge = null, side = null, foot = null } = {}) {
  stairs(w, from, to, wide, count, paint, side, foot);
  let nose = edge;
  if (nose === null) {
    nose = toned(paint, 1.5);
  }
  const way = [to[0] - from[0], 0, to[2] - from[2]];
  const long = Math.hypot(way[0], way[2]);
  const along = [way[0] / long, 0, way[2] / long];
  const across = [-along[2], 0, along[0]];
  for (let step = 0; step < count; step += 1) {
    const far = (long * (step + 1)) / count;
    const y = from[1] + ((to[1] - from[1]) * (step + 1)) / count + 0.012;
    const near = add([from[0], y, from[2]], along, far - 0.07);
    const next = add([from[0], y, from[2]], along, far + 0.012);
    w.quad(add(near, across, -wide / 2), add(next, across, -wide / 2), add(next, across, wide / 2), add(near, across, wide / 2), nose);
  }
}

// A rail of tubes whose ends bend down in a round bow, as all rails here do. `places`
// lie on the floor.
export function bowRail(w, places, paint, { high = 1.05, step = 1.9 } = {}) {
  const sides = [4, 5, 7][w.detail];
  const lifted = (place, height) => {
    return [place[0], place[1] + height, place[2]];
  };
  for (const level of [high, high * 0.52]) {
    w.pipe(places.map((place) => {
      return lifted(place, level);
    }), 0.035, paint, sides);
  }
  for (let index = 0; index < places.length - 1; index += 1) {
    const [from, to] = [places[index], places[index + 1]];
    const way = add(to, from, -1);
    const count = Math.max(1, Math.round((Math.hypot(way[0], way[2]) / step) * [0.6, 1, 1][w.detail]));
    for (let post = 0; post <= count; post += 1) {
      const foot = add(from, way, post / count);
      w.bar(foot, lifted(foot, high), 0.06, 0.06, paint);
    }
  }
}

// A roller shutter on a plane, with its box above and a bar at its lower edge.
export function shutter(w, on, [left, right, low, high], paint, { d = 0.06, isBoxed = true } = {}) {
  patch(w, on, [left, right, low, high], look("shutter", paint.colour, paint.open), d);
  lump(w, on, [left, right, low, low + 0.09], 0, d + 0.05, PAINTS.steel(paint.open));
  if (isBoxed) {
    lump(w, on, [left - 0.05, right + 0.05, high - 0.06, high + 0.34], 0, d + 0.22, PAINTS.steel(paint.open));
  }
}

// A gate of thin bars that folds to the side.
export function foldingGate(w, on, [left, right, low, high], paint, d = 0.1, grain = null) {
  let each = grain;
  if (each === null) {
    each = [0.5, 0.34, 0.24][w.detail];
  }
  const parts = Math.max(3, Math.round((right - left) / each));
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
  const tints = [[0.44, 0.05, 0.05], [0.2, 0.08, 0.07], [0.54, 0.13, 0.07], [0.32, 0.05, 0.06], [0.48, 0.3, 0.12], [0.5, 0.42, 0.36]];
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

// Old brick that shows where the plaster has come off: a ragged patch round a middle.
export function bareBrick(w, on, [u, v], [wide, high], seed, open, d = 0.02) {
  const count = [7, 10, 14][w.detail];
  const paint = look("brick", [0.42, 0.37, 0.3], open);
  const rim = look("plaster", [0.36, 0.36, 0.32], open);
  const at = (index, reach) => {
    const turn = (index / count) * ROUND;
    const far = reach * (0.82 + 0.26 * chanceAt(index % count, seed, 61));
    // Rather square than round.
    const square = 1 / Math.max(Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn)), 0.6);
    return [u + Math.cos(turn) * wide * far * square, v + Math.sin(turn) * high * far * square];
  };
  for (let index = 0; index < count; index += 1) {
    const [one, two] = [at(index, 1), at(index + 1, 1)];
    const [outerOne, outerTwo] = [at(index, 1.1), at(index + 1, 1.1)];
    w.quad(on(u, v, d), on(...one, d), on(...two, d), on(u, v, d), paint, [[u, v], one, two, [u, v]].map(([across, up]) => {
      return [across * 1.7, up * 1.7];
    }));
    w.quad(on(...one, d), on(...outerOne, d + 0.05), on(...outerTwo, d + 0.05), on(...two, d), rim);
  }
}

// A big round carved ring round a keyhole opening, on two short posts, with a band of
// carving across its upper part: the arch between the road and the blue passage.
export function carvedRing(w, on, { at, foot, spring, radius, below = 0.5 }, open) {
  const stone = look("stone", [0.62, 0.55, 0.44], open);
  const carved = look("brass", [0.56, 0.44, 0.28], open);
  const ring = { at, spring, below };
  archBand(w, on, ring, radius, radius + 0.16, 0.4, stone, 0.44);
  archBand(w, on, ring, radius + 0.16, radius + 0.56, 0.3, look("stone", [0.55, 0.47, 0.36], open), 0.34);
  archBand(w, on, ring, radius + 0.56, radius + 0.72, 0.42, stone, 0.46);
  // Small ribs in the hollow between the two rims.
  const count = [0, 24, 40][w.detail];
  for (let index = 0; index < count; index += 1) {
    const turn = Math.PI + below - ((Math.PI + below * 2) * (index + 0.5)) / count;
    const way = [Math.cos(turn), Math.sin(turn)];
    w.bar(on(at + way[0] * (radius + 0.18), spring + way[1] * (radius + 0.18), 0.33), on(at + way[0] * (radius + 0.54), spring + way[1] * (radius + 0.54), 0.33), 0.05, 0.07, carved);
  }
  for (const side of [-1, 1]) {
    const inner = at + side * radius * Math.cos(below);
    const outer = at + side * (radius + 0.72);
    const [low, high] = [Math.min(inner, outer), Math.max(inner, outer)];
    lump(w, on, [low, high, foot, spring - radius * Math.sin(below) + 0.1], 0, 0.5, stone);
    lump(w, on, [low - 0.08, high + 0.08, foot, foot + 0.24], 0, 0.6, stone);
  }
}

// A round column of green-grey plaster with a carved head and a block of tiles over it.
export function roundColumn(w, [x, y, z], high, open, { radius = 0.34, block = 0, paint = null } = {}) {
  const sides = [8, 12, 18][w.detail];
  let plaster = paint;
  if (plaster === null) {
    plaster = look("plaster", [0.5, 0.56, 0.5], open);
  }
  w.turned([x, y, z], [0, 1, 0], [[0, radius * 1.3], [0.16, radius * 1.3], [0.2, radius * 1.05], [high - 0.6, radius], [high - 0.56, radius * 1.24], [high - 0.46, radius * 1.24]], sides, plaster);
  w.turned([x, y + high - 0.46, z], [0, 1, 0], [[0, radius * 1.1], [0.16, radius * 1.5], [0.34, radius * 1.5], [0.46, radius * 1.7]], sides, look("brass", [0.54, 0.48, 0.34], open));
  if (block > 0) {
    w.box([x, y + high + block / 2, z], [radius * 3, block, radius * 3], look("diamonds", [0.5, 0.4, 0.3], open), "");
  }
}

// A long red pennant with a black point on it and a forked foot. It hangs on a plane from
// `top`, so far out as `d`.
export function pennant(w, on, u, top, [wide, long], d, open) {
  const red = look("cloth", [0.6, 0.06, 0.05], open);
  const half = wide / 2;
  const low = top - long;
  w.quad(on(u - half, low, d), on(u, low + wide * 0.4, d + 0.05), on(u, top, d), on(u - half, top, d), red, [[0, 0], [half, 0], [half, long], [0, long]]);
  w.quad(on(u, low + wide * 0.4, d + 0.05), on(u + half, low, d), on(u + half, top, d), on(u, top, d), red, [[half, 0], [wide, 0], [wide, long], [half, long]]);
  const black = look("cloth", [0.12, 0.08, 0.09], open);
  const pale = look("cloth", [0.78, 0.6, 0.5], open);
  const front = d + 0.075;
  // The point: a dark head whose tip looks down, with three pale spikes on it.
  w.quad(on(u - half * 0.98, top - long * 0.2, front), on(u, top - long * 0.42, front), on(u + half * 0.98, top - long * 0.2, front), on(u, top - long * 0.06, front), black);
  if (w.detail > 0) {
    for (const [shift, deep] of [[-0.5, 0.2], [0, 0.32], [0.5, 0.2]]) {
      w.quad(on(u + half * (shift - 0.16), top - long * 0.08, front + 0.012), on(u + half * shift, top - long * deep, front + 0.012), on(u + half * (shift + 0.16), top - long * 0.08, front + 0.012), on(u + half * shift, top - long * 0.05, front + 0.012), pale);
    }
  }
}

// Plates with fine studs, flat on the ground. `times` is how much finer than usual.
export function studded(w, [left, right, back, front], y, paint, times = 2.6) {
  w.quad([left, y, front], [right, y, front], [right, y, back], [left, y, back], paint, [[left, front], [right, front], [right, back], [left, back]].map(([u, v]) => {
    return [u * times, v * times];
  }));
}

// Red bunting in slack bows along a plane.
export function bunting(w, on, [left, right], y, deep, d, open) {
  const count = Math.max(1, Math.round((right - left) / 1.6));
  const red = look("cloth", [0.7, 0.07, 0.04], open);
  for (let index = 0; index < count; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      return left + ((right - left) * step) / count;
    });
    const middle = (one + two) / 2;
    w.quad(on(one, y - deep * 0.5, d), on(middle, y - deep, d + 0.16), on(middle, y - 0.06, d + 0.05), on(one, y, d), red);
    w.quad(on(middle, y - deep, d + 0.16), on(two, y - deep * 0.5, d), on(two, y, d), on(middle, y - 0.06, d + 0.05), red);
  }
}

// A stone tub. `plant` is "flowers", "climber", "tree" or "ferns".
export function tub(w, [x, y, z], radius, plant, seed, open) {
  const sides = [8, 12, 18][w.detail];
  const high = radius * 1.35;
  const stone = look("stone", [0.5, 0.48, 0.45], open);
  w.turned([x, y, z], [0, 1, 0], [[0, radius * 0.6], [0.05, radius * 0.64], [high * 0.55, radius * 0.94], [high * 0.78, radius], [high * 0.8, radius * 1.05], [high * 0.96, radius * 1.05], [high, radius * 1.12], [high, radius * 0.9], [high - 0.08, 0.02]], sides, stone);
  const top = [x, y + high - 0.04, z];
  const green = look("leaf", [0.3, 0.44, 0.18], open);
  if (plant === "climber") {
    fern(w, top, radius * 1.2, green, seed);
    // Three sticks with small bushes of leaves all the way up.
    for (let index = 0; index < 3; index += 1) {
      const turn = seed + index * 2.1;
      const foot = add(top, [Math.cos(turn), 0, Math.sin(turn)], radius * 0.4);
      const tall = radius * (2.4 + chanceAt(index, seed, 5));
      w.bar(foot, [foot[0] + 0.1, foot[1] + tall, foot[2]], 0.03, 0.03, PAINTS.wood(open));
      const tufts = [2, 4, 6][w.detail];
      for (let tuft = 0; tuft < tufts; tuft += 1) {
        const share = (tuft + 1) / tufts;
        const paint = look("leaf", [0.24 + 0.07 * (tuft % 2), 0.38 + 0.08 * (tuft % 2), 0.17], open);
        fern(w, [foot[0] + 0.1 * share, foot[1] + tall * share, foot[2]], radius * (0.95 - 0.4 * share), paint, seed + index * 7 + tuft, [4, 5, 7][w.detail]);
      }
    }
    return;
  }
  if (plant === "tree") {
    w.turned(top, [0.06, 1, 0.04], [[0, 0.07], [radius * 1.6, 0.05]], 5, look("bark", [0.36, 0.27, 0.2], open));
    for (let index = 0; index < [6, 11, 18][w.detail]; index += 1) {
      const turn = index * 2.4 + seed;
      const far = radius * (0.3 + 0.7 * chanceAt(index, seed, 3));
      const middle = add(add(top, [Math.cos(turn), 0, Math.sin(turn)], far), [0, 1, 0], radius * (1.2 + 1.1 * chanceAt(index, seed, 4)));
      fern(w, middle, radius * 0.95, look("leaf", [0.2 + 0.08 * (index % 3), 0.34 + 0.07 * (index % 3), 0.15], open), seed + index, [5, 6, 8][w.detail]);
    }
    return;
  }
  fern(w, top, radius * 1.25, green, seed);
  if (plant === "flowers") {
    fern(w, add(top, [0, 1, 0], radius * 0.3), radius * 1.1, look("leaf", [0.24, 0.36, 0.16], open), seed + 9);
    const tints = [[0.96, 0.16, 0.08], [0.94, 0.1, 0.08], [0.98, 0.7, 0.14]];
    for (let index = 0; index < [10, 18, 28][w.detail]; index += 1) {
      const turn = index * 2.399 + seed;
      const far = radius * (0.25 + 0.95 * chanceAt(index, seed, 7));
      const middle = add(add(top, [Math.cos(turn), 0, Math.sin(turn)], far), [0, 1, 0], radius * (0.4 + 0.5 * chanceAt(index, seed, 8)));
      w.turned(middle, [Math.cos(turn) * 0.7, 0.8, Math.sin(turn) * 0.7], [[0, 0.02], [0.05, 0.1 + 0.05 * chanceAt(index, seed, 9)]], 6, look("cloth", tints[index % 3], open));
    }
  }
}

// A pipe bent at every place, with collars where its pieces meet.
export function duct(w, places, radius, paint) {
  const sides = [6, 9, 14][w.detail];
  w.pipe(places, radius, paint, sides);
  if (w.detail === 0) {
    return;
  }
  for (let index = 0; index < places.length - 1; index += 1) {
    const way = add(places[index + 1], places[index], -1);
    const long = Math.hypot(way[0], way[1], way[2]);
    for (const share of [0.02, 0.5, 0.96]) {
      w.turned(add(places[index], way, share), way, [[0, radius], [0.01, radius * 1.12], [Math.min(0.12, long * 0.2), radius * 1.12], [Math.min(0.13, long * 0.21), radius]], sides, paint);
    }
  }
}

// A steel frame with boards and things on them, open to the front, against a plane.
export function shelves(w, on, [left, right, low, high], deep, seed, open, tints) {
  const steel = PAINTS.black(open);
  const boards = Math.max(2, Math.round((high - low) / 0.8));
  for (const u of [left, right]) {
    for (const d of [0.05, deep]) {
      w.bar(on(u, low, d), on(u, high, d), 0.07, 0.07, steel);
    }
  }
  for (let board = 0; board <= boards; board += 1) {
    const v = low + 0.1 + ((high - low - 0.12) * board) / boards;
    lump(w, on, [left, right, v, v + 0.05], 0.03, deep + 0.03, steel);
    if (board === boards) {
      continue;
    }
    const count = Math.max(1, Math.round((right - left) / 0.85));
    for (let thing = 0; thing < count; thing += 1) {
      const middle = left + ((right - left) * (thing + 0.5)) / count;
      const half = ((right - left) / count) * (0.28 + 0.16 * chanceAt(thing, board, seed));
      const tall = ((high - low) / boards) * (0.35 + 0.4 * chanceAt(thing, board, seed + 1));
      const paint = tints[Math.floor(chanceAt(thing, board, seed + 2) * tints.length * 0.999)];
      lump(w, on, [middle - half, middle + half, v + 0.05, v + 0.05 + tall], 0.1, deep - 0.08, paint);
    }
  }
}

// A stamped keg of green steel.
export function keg(w, [x, y, z], open, size = 1) {
  const paint = look("steel", [0.3, 0.42, 0.34], open);
  w.turned([x, y, z], [0, 1, 0], [[0, 0.3], [0.01, 0.34], [0.12, 0.34], [0.13, 0.3], [0.3, 0.31], [0.31, 0.34], [0.36, 0.34], [0.37, 0.31], [0.56, 0.31], [0.57, 0.34], [0.62, 0.34], [0.63, 0.3], [0.76, 0.26], [0.77, 0.33], [0.88, 0.33], [0.88, 0.28], [0.78, 0.24], [0.78, 0.02]].map(([high, radius]) => {
    return [high * size, radius * size];
  }), [7, 10, 16][w.detail], paint, { sharp: 0.8 });
}

// What runs along every wall down here: a dark foot, flat ribs of steel, two tubes for
// cables under the ceiling, and here and there a box they lead down to, a vent, or a
// small plate. `floor` and `top` are the heights, `seed` chooses what comes where.
export function trims(w, on, [left, right], [floor, top], seed, open, { step = 2.6, foot = true, tint = [0.36, 0.35, 0.33] } = {}) {
  const long = right - left;
  const steel = look("steel", tint, open);
  const dark = PAINTS.dark(open);
  if (foot) {
    lump(w, on, [left, right, floor, floor + 0.17], 0, 0.043, dark);
  }
  const count = Math.max(1, Math.round(long / step));
  const high = top - 0.72;
  for (const [index, drop] of [0, 0.17].entries()) {
    w.bar(on(left, high - drop, 0.083), on(right, high - drop, 0.083), 0.06 + 0.02 * index, 0.06 + 0.02 * index, steel);
  }
  for (let index = 0; index < count; index += 1) {
    const u = left + (long * (index + 0.5)) / count;
    lump(w, on, [u - 0.09, u + 0.09, floor, top], 0, 0.052, steel);
    if (w.detail === 0) {
      continue;
    }
    // Clamps of the tubes, and one bolt high and one low on the rib.
    lump(w, on, [u + 0.4, u + 0.47, high - 0.26, high + 0.09], 0.02, 0.14, dark);
    for (const v of [floor + 0.5, top - 1.3]) {
      lump(w, on, [u - 0.035, u + 0.035, v, v + 0.07], 0.05, 0.075, dark);
    }
    const chance = chanceAt(index, seed, 71);
    const at = u + 0.5 + 0.4 * chanceAt(index, seed, 72);
    if (at + 0.4 > right) {
      continue;
    }
    if (chance < 0.4) {
      // A box with a small lamp, fed by a tube from above.
      const low = floor + 1.25;
      w.bar(on(at, high - 0.2, 0.083), on(at, low + 0.5, 0.083), 0.05, 0.05, steel);
      lump(w, on, [at - 0.17, at + 0.17, low, low + 0.52], 0, 0.148, look("steel", [0.42, 0.42, 0.38], open));
      lump(w, on, [at - 0.12, at + 0.12, low + 0.06, low + 0.3], 0.148, 0.16, dark);
      lump(w, on, [at - 0.03, at + 0.03, low + 0.38, low + 0.43], 0.148, 0.162, look("lamp", [1, 0.5, 0.2], 0.7));
    } else if (chance < 0.7) {
      // A vent with slats.
      const low = Math.min(floor + 2.5, top - 1.7);
      lump(w, on, [at - 0.4, at + 0.4, low, low + 0.46], 0, 0.092, dark);
      for (let slat = 0; slat < [0, 4, 6][w.detail]; slat += 1) {
        const v = low + 0.06 + (0.36 * slat) / [1, 4, 6][w.detail];
        lump(w, on, [at - 0.35, at + 0.35, v, v + 0.03], 0.092, 0.115, steel);
      }
    } else if (chance < 0.84) {
      lump(w, on, [at - 0.24, at + 0.24, floor + 1.5, floor + 1.84], 0, 0.021, look("concrete", [0.72, 0.62, 0.4], open));
      lump(w, on, [at - 0.19, at + 0.19, floor + 1.62, floor + 1.67], 0.021, 0.027, dark);
    }
  }
}

// Where the sun comes in through a hole above, it lies on a floor or a wall as a slanting
// patch with hard edges, cut by the shadows of bars. `corners` go once round; the patch
// is `parts` strips with gaps between.
export function sunPatch(w, corners, paint, parts = 3) {
  const [one, two, three, four] = corners;
  for (let part = 0; part < parts; part += 1) {
    const [from, to] = [part / parts, (part + 0.8) / parts];
    const between = (start, end, share) => {
      return add(start, add(end, start, -1), share);
    };
    w.quad(between(one, two, from), between(one, two, to), between(four, three, to), between(four, three, from), paint);
  }
}

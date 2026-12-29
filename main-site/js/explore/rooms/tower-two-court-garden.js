// Explore: the sunken garden in the middle of the Courtyard of the Tower of Destiny 2: the
// landing behind the monument, a terrace on each side, the round court with its flower
// bed, the walls with arches and niches, and the planted footbridge over its open end.
import { COURT } from "./tower-two-plan.js";
import { EAST_WALL, EXITS, FLOWER_BED, FOOTBRIDGE, GARDEN, WEST_WALL, eastTerrace, gardenEast, wallAt, westTerrace } from "./tower-two-court-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, archWall, fern, holed, look, lump, patch, plane, slab, stairs } from "./tower-two-parts.js";
import { CARVED, FLAGS, GILT, TREADS, WHITE, blossoms, coping, hedge, planting, sprig, tinyLights, trail, tub } from "./tower-two-court-parts.js";
import { PINK_LEAVES } from "./tower-two-tree.js";

const VIOLET = [0.72, 0.52, 0.9];
const DEEP_VIOLET = [0.42, 0.34, 0.72];
const WALL = look("masonry", [0.7, 0.63, 0.55]);
const LOWEST = -9;

// A floor between two edges that follow z, with its height, in rows at the places `list`.
function terrace(w, list, left, right, height, paint) {
  for (let index = 0; index < list.length - 1; index += 1) {
    const [from, to] = [list[index], list[index + 1]];
    const places = [[left(to), height(to), to], [right(to), height(to), to], [right(from), height(from), from], [left(from), height(from), from]];
    w.quad(...places, paint, places.map((place) => {
      return [place[0], place[2]];
    }));
  }
}

// An upright wall along a list of [z, x], from `low` to `high` metres.
function face(w, list, low, high, paint) {
  for (let index = 0; index < list.length - 1; index += 1) {
    const [[z, x], [nextZ, nextX]] = [list[index], list[index + 1]];
    w.quad([x, low(z), z], [nextX, low(nextZ), nextZ], [nextX, high(nextZ), nextZ], [x, high(z), z], paint, [[z, low(z)], [nextZ, low(nextZ)], [nextZ, high(nextZ)], [z, high(z)]]);
  }
}

function always(value) {
  return () => {
    return value;
  };
}

// Thin dark lines where each step of a flight meets the next one.
function creases(w, from, to, back, front, [low, high], count) {
  const dark = look("marble", [0.42, 0.39, 0.39]);
  const run = (front - back) / count;
  for (let index = 0; index < count; index += 1) {
    const z = back + run * index;
    const y = low + ((high - low) * index) / count;
    let line = [y + 0.006, z - 0.045, z - 0.002];
    if (high < low) {
      line = [low + ((high - low) * (index + 1)) / count + 0.006, z + run + 0.002, z + run + 0.05];
    }
    w.quad([from, line[0], line[2]], [to, line[0], line[2]], [to, line[0], line[1]], [from, line[0], line[1]], dark);
  }
}

// Landing, terraces, stairs and the court.
function floors(w) {
  const { back, front, west, landing, deep, stairs: [stairBack, stairFront], westSlope, westFlight, eastFlight, end } = GARDEN;
  const westIn = (z) => {
    return wallAt(WEST_WALL, z);
  };
  const eastIn = (z) => {
    return wallAt(EAST_WALL, z);
  };
  terrace(w, [back, stairBack], always(west), gardenEast, always(landing), FLAGS);
  // The hollow of the monument is open to the south: its floor meets the landing here.
  terrace(w, [8.6, back], always(-5.6), always(3), always(landing + 0.004), FLAGS);
  terrace(w, [stairBack, westSlope[0], 18.2, 20.5, 23, westFlight[0]], always(west), westIn, westTerrace, FLAGS);
  terrace(w, [westFlight[1], 28, front], always(west), westIn, always(0), FLAGS);
  terrace(w, [stairBack, 18.2, 21, eastFlight[0]], eastIn, gardenEast, always(landing), FLAGS);
  terrace(w, [eastFlight[1], 29, front], eastIn, gardenEast, always(0), FLAGS);
  // The two short flights up to the ways out.
  for (const [flight, from, to, count, foot] of [[westFlight, west, westIn, 5, GARDEN.westTop], [eastFlight, eastIn, gardenEast, 8, landing]]) {
    let [left, right] = [from, to];
    if (typeof from === "number") {
      left = always(from);
    }
    const middle = (flight[0] + flight[1]) / 2;
    const x = (left(middle) + right(middle)) / 2;
    stairs(w, [x, foot, flight[0]], [x, 0, flight[1]], right(middle) - left(middle) + 0.36, count, TREADS);
    creases(w, left(middle), right(middle), flight[0], flight[1], [foot, 0], count);
  }
  // One very broad flight goes down to the court between two sloping beds.
  const [left, right] = [westIn(stairBack), eastIn(stairBack)];
  stairs(w, [(left + right) / 2, landing, stairBack], [(left + right) / 2, deep, stairFront], right - left, 14, TREADS);
  creases(w, left, right, stairBack, stairFront, [landing, deep], 14);
  terrace(w, [stairFront, 20.5, 21, 23, 25.6, 26.4, end], westIn, eastIn, always(deep), look("round", [0.7, 0.665, 0.655]));
}

// The walls round it: under the hedges, under the terraces, and at the open end.
function walls(w) {
  const { back, front, west, landing, deep, stairs: [stairBack, stairFront], end } = GARDEN;
  // Below the hedges.
  const eastLine = [back, stairBack, 18, 23.6, 26.4, front].map((z) => {
    return [z, gardenEast(z)];
  });
  face(w, [[back, west], [stairBack, west], [24.4, west], [25.9, west]], (z) => {
    return westTerrace(z) - 0.3;
  }, always(0.02), WHITE);
  face(w, eastLine, always(landing - 0.1), always(0.02), WHITE);
  // Behind the landing, on both sides of the hollow.
  const aside = Math.sqrt(6.3 ** 2 - (back - 7.4) ** 2);
  for (const [from, to] of [[west, -1.3 - aside], [-1.3 + aside, gardenEast(back)]]) {
    patch(w, plane([from, 0, back], [1, 0]), [0, to - from, landing, 0.02], WHITE);
  }
  // Down to the great wall at the open end.
  const south = plane([-13, 0, front], [1, 0]);
  patch(w, south, [0, wallAt(WEST_WALL, front) + 13, LOWEST, 0], PAINTS.concrete());
  patch(w, south, [wallAt(EAST_WALL, front) + 13, 21, LOWEST, 0], PAINTS.concrete());
  const sill = plane([wallAt(WEST_WALL, end), 0, end], [1, 0]);
  const wide = wallAt(EAST_WALL, end) - wallAt(WEST_WALL, end);
  patch(w, sill, [0, wide, LOWEST, deep], PAINTS.concrete());
  lump(w, sill, [0, wide, deep - 0.5, deep + 0.05], -0.4, 0.12, WHITE);
  for (const wall of [WEST_WALL, EAST_WALL]) {
    face(w, [[end, wallAt(wall, end)], [front, wallAt(wall, front)]], always(LOWEST), always(0), PAINTS.concrete());
  }
  // The sides of the stairs, and the east wall of the court with a carved band.
  face(w, [WEST_WALL[0], WEST_WALL[1]], always(deep), westTerrace, WALL);
  const sideAt = [stairBack, stairFront, 21, 23.6, 26.4, end].map((z) => {
    return [z, wallAt(EAST_WALL, z)];
  });
  face(w, sideAt, always(deep), eastTerrace, WALL);
  for (let index = 1; index < sideAt.length - 1; index += 1) {
    const [[z, x], [nextZ, nextX]] = [sideAt[index], sideAt[index + 1]];
    w.bar([x - 0.04, deep + 0.2, z], [nextX - 0.04, deep + 0.2, nextZ], 0.2, 0.4, WHITE, { hasEnds: true });
    if (index > 1) {
      const on = plane([x, 0, z], [nextX - x, nextZ - z]);
      const long = Math.hypot(nextX - x, nextZ - z);
      const count = Math.max(1, Math.round(long / 2.2));
      for (let part = 0; part < count; part += 1) {
        const u = (long * (part + 0.5)) / count;
        lump(w, on, [u - 0.8, u + 0.8, deep + 0.7, deep + 2], -0.02, 0.06, CARVED);
      }
    }
  }
}

// The west wall of the court: a gilt medal by the stairs, long low niches with candles,
// and three round arches near the City. Gives its shine.
function westWall(w) {
  const shine = [];
  const { deep, end } = GARDEN;
  const dark = look("plaster", [0.36, 0.3, 0.25], 0.5);
  // From the City to the stairs, so that out is towards the court.
  const corners = [[end, wallAt(WEST_WALL, end)], WEST_WALL[4], WEST_WALL[3], WEST_WALL[2], WEST_WALL[1]];
  const parts = [];
  for (let index = 0; index < corners.length - 1; index += 1) {
    const [[z, x], [nextZ, nextX]] = [corners[index], corners[index + 1]];
    parts.push({ on: plane([x, 0, z], [nextX - x, nextZ - z]), long: Math.hypot(nextX - x, nextZ - z), from: z, to: nextZ });
  }
  let candles = 0;
  const candle = (at, high) => {
    w.box(add(at, [0, high / 2, 0]), [0.07, high, 0.07], look("stone", [0.86, 0.78, 0.6]), "bottom");
    w.box(add(at, [0, high + 0.03, 0]), [0.035, 0.07, 0.035], look("lamp", [1, 0.62, 0.24], 0.9));
    candles += 1;
    if (candles % 3 === 0) {
      shine.push([at[0], at[1] + high + 0.05, at[2], 0.36, 1, 0.62, 0.26, 0.1]);
    }
  };
  const vase = (at, size) => {
    w.turned(at, [0, 1, 0], [[0, 0.5 * size], [0.3 * size, 0.62 * size], [0.9 * size, 0.34 * size], [1.2 * size, 0.24 * size], [1.36 * size, 0.36 * size], [1.37 * size, 0.02]], [6, 9, 12][w.detail], GILT);
  };
  // The arches.
  const [arches, second, first, last] = parts;
  const bay = arches.long / 3;
  for (let index = 0; index < 3; index += 1) {
    const at = bay * (index + 0.5);
    const shape = { at, half: 0.72, spring: deep + 1.5 };
    archWall(w, arches.on, [bay * index, bay * (index + 1), deep, 0], shape, WALL, { deep: 0.9, side: CARVED });
    archBand(w, arches.on, shape, 0.72, 0.98, 0.09, CARVED, 0.12);
    lump(w, arches.on, [at - 0.12, at + 0.12, deep + 2.14, deep + 2.62], 0, 0.16, WHITE);
    patch(w, arches.on, [at - 0.8, at + 0.8, deep, deep + 2.4], dark, -0.88);
    // Lattice doors in the last one, trinkets in the others.
    if (index === 2) {
      patch(w, arches.on, [at - 0.72, at + 0.72, deep, deep + 1.5], look("fretwork", [0.3, 0.42, 0.42]), -0.3);
      lump(w, arches.on, [at - 0.03, at + 0.03, deep, deep + 2.1], -0.36, -0.26, PAINTS.dark());
    } else {
      vase(arches.on(at - 0.2, deep, -0.5), 0.42);
      candle(arches.on(at + 0.3, deep, -0.35), 0.4);
      candle(arches.on(at + 0.44, deep, -0.5), 0.6);
      candle(arches.on(at - 0.46, deep, -0.2), 0.26);
    }
    for (const u of [bay * index + 0.14, bay * (index + 1) - 0.14]) {
      lump(w, arches.on, [u - 0.14, u + 0.14, deep, -0.34], 0, 0.12, CARVED);
    }
  }
  // The niches, whose shelves hold candles, vases and small framed things.
  for (const [index, { on, long, from, to }] of [second, first].entries()) {
    const [one, two] = [westTerrace(from), westTerrace(to)];
    const top = Math.min(one, two) - 0.3;
    const hole = [0.3, long - 0.3, deep + 0.85, deep + 1.95];
    holed(w, on, [0, long, deep, top], [hole], WALL, { deep: 0.9, side: CARVED });
    w.quad(on(0, top), on(long, top), on(long, two), on(0, one), WALL);
    patch(w, on, [0.2, long - 0.2, deep + 0.8, deep + 2], dark, -0.88);
    lump(w, on, [0.2, long - 0.2, deep + 0.72, deep + 0.86], 0, 0.14, WHITE);
    lump(w, on, [0.2, long - 0.2, deep + 1.95, deep + 2.07], 0, 0.1, WHITE);
    const things = [5, 9, 13][w.detail];
    for (let thing = 0; thing < things; thing += 1) {
      const u = 0.5 + ((long - 1) * (thing + 0.3 + 0.4 * chanceAt(thing, index, 81))) / things;
      const at = on(u, deep + 0.86, -0.2 - 0.5 * chanceAt(thing, index, 82));
      const key = chanceAt(thing, index, 83);
      if (key < 0.5) {
        candle(at, 0.14 + 0.3 * chanceAt(thing, index, 84));
      } else if (key < 0.75) {
        vase(at, 0.2 + 0.14 * key);
      } else {
        w.box(add(at, [0, 0.17, 0]), [0.08, 0.34, 0.28], GILT, "bottom");
      }
    }
    // Some of them stand on the floor before the wall.
    for (let thing = 0; thing < 4; thing += 1) {
      candle(on(0.4 + thing * 0.62, deep, 0.2 + 0.2 * chanceAt(thing, index, 85)), 0.12 + 0.16 * chanceAt(thing, index, 86));
    }
  }
  // The medal.
  const { on, long, from, to } = last;
  w.quad(on(0, deep), on(long, deep), on(long, westTerrace(to)), on(0, westTerrace(from)), WALL, [[0, deep], [long, deep], [long, westTerrace(to)], [0, westTerrace(from)]]);
  const middle = long / 2;
  lump(w, on, [middle - 0.95, middle + 0.95, deep + 0.4, deep + 2.1], 0, 0.06, CARVED);
  const hub = on(middle, deep + 1.25, 0.06);
  const out = add(on(middle, deep + 1.25, 1.06), hub, -1);
  w.turned(hub, out, [[0, 0.72], [0.1, 0.72], [0.14, 0.62], [0.08, 0.54], [0.08, 0.5]], [12, 20, 32][w.detail], WHITE);
  w.turned(hub, out, [[0.08, 0.54], [0.12, 0.42], [0.16, 0.2], [0.17, 0.01]], [12, 20, 32][w.detail], GILT);
  // A plinth along all of it, and ivy that hangs from the terrace.
  for (const { on: at, long: whole } of [second, first, last]) {
    lump(w, at, [0, whole, deep, deep + 0.3], 0, 0.1, WHITE);
  }
  return shine;
}

// The low walls and beds along the terraces, over the court.
function edges(w) {
  const { landing, stairs: [stairBack, stairFront], westFlight, eastFlight, deep, front } = GARDEN;
  const on = (wall, height, aside, list) => {
    return list.map((z) => {
      return [wallAt(wall, z) + aside, height(z), z];
    });
  };
  // Along the west a bed with ivy, along the east a smooth parapet with a bed outside it.
  coping(w, on(WEST_WALL, westTerrace, -0.14, [stairBack, 18.2, 20.5, 23, westFlight[0], westFlight[1], 28, front]), 0.42);
  coping(w, on(EAST_WALL, eastTerrace, 0.14, [stairBack, 18.2, 21, eastFlight[0], eastFlight[1], 29, front]), 0.42);
  // Two sloping beds go down beside the stairs, each with a wall towards them.
  const drop = (landing - deep) / (stairFront - stairBack);
  for (const [wall, side] of [[WEST_WALL, 1], [EAST_WALL, -1]]) {
    const edge = wall[0][1];
    const inner = edge + side * 1.1;
    const slope = (z, more) => {
      return landing - drop * (z - stairBack) + more;
    };
    coping(w, [[inner, slope(stairBack, 0.1), stairBack], [inner, slope(stairFront, 0.1), stairFront]], 0.5, { thick: 0.26 });
    w.quad([edge, slope(stairBack, 0.44), stairBack], [inner, slope(stairBack, 0.44), stairBack], [inner, slope(stairFront, 0.44), stairFront], [edge, slope(stairFront, 0.44), stairFront], look("lawn", [0.24, 0.32, 0.12]));
    w.quad([edge, deep, stairFront], [inner, deep, stairFront], [inner, deep + 0.5, stairFront], [edge, deep + 0.5, stairFront], WHITE);
    w.quad([edge, landing, stairBack], [inner, landing, stairBack], [inner, landing + 0.5, stairBack], [edge, landing + 0.5, stairBack], WHITE);
    planting(w, [edge + side * 0.5, slope(stairBack + 0.3, 0.42), stairBack + 0.3], [edge + side * 0.5, slope(stairFront - 0.3, 0.42), stairFront - 0.3], 0.5, [[0.8, 0.24, 0.08], [0.8, 0.78, 0.7]], 91 + side, { size: 0.62, each: 0.5 });
    trail(w, [inner - side * 0.02, slope(stairBack, 0.56), stairBack + 0.2], [inner - side * 0.02, slope(stairFront, 0.56), stairFront], 0.8, [side * 0.8, 0, 0], 93 + side);
  }
  // Ivy over the edges into the court.
  const over = (wall, height, side, list, long, seed) => {
    for (let index = 0; index < list.length - 1; index += 1) {
      const [from, to] = [list[index], list[index + 1]];
      trail(w, [wallAt(wall, from) + side * 0.02, height(from) + 0.5, from], [wallAt(wall, to) + side * 0.02, height(to) + 0.5, to], long, [side, 0, 0], seed + index);
    }
  };
  over(WEST_WALL, westTerrace, 1, [18.3, 20.5, 23, 25.4], 1.3, 95);
  over(EAST_WALL, eastTerrace, -1, [18.3, 21, 23.6], 1.5, 101);
  over(EAST_WALL, eastTerrace, -1, [29.6, 32.9], 1.2, 105);
}

// The court: the long bed with its gilt rim, four posts with dials, and pads of stone.
function court(w) {
  const { deep, end } = GARDEN;
  const { left, right, back, front } = FLOWER_BED;
  const [x, z] = [(left + right) / 2, (back + front) / 2];
  for (const [grow, high, paint] of [[0.5, 0.16, WHITE], [0.26, 0.24, GILT]]) {
    const [one, two, three, four] = [left - grow, right + grow, back - grow, front + grow];
    for (const [from, to] of [[[one, three], [two, three]], [[two, three], [two, four]], [[two, four], [one, four]], [[one, four], [one, three]]]) {
      w.bar([from[0], deep + high / 2, from[1]], [to[0], deep + high / 2, to[1]], 0.3, high, paint, { hasEnds: true });
    }
  }
  slab(w, left - 0.12, right + 0.12, back - 0.12, front + 0.12, deep + 0.12, look("bed", [0.5, 0.5, 0.5]));
  // Flowers in loose clumps, most of them at its north end.
  const bright = [[0.86, 0.22, 0.06], [0.9, 0.56, 0.1], [0.8, 0.3, 0.12]];
  const clumps = [9, 16, 26][w.detail];
  for (let index = 0; index < clumps; index += 1) {
    const share = chanceAt(index, 1, 111) ** 1.7;
    const at = [left + 0.35 + (right - left - 0.7) * chanceAt(index, 2, 111), deep + 0.12, back + 0.35 + (front - back - 0.7) * share];
    if (index % 3 === 0) {
      blossoms(w, at, 0.3 + 0.14 * chanceAt(index, 3, 111), bright[index % 3], 112 + index, { high: 0.42 });
    } else {
      fern(w, at, 0.42 + 0.3 * chanceAt(index, 4, 111), look("leaf", [0.46, 0.54, 0.2]), 112 + index, [5, 7, 10][w.detail]);
    }
  }
  // The posts, whose sloping heads carry a dial.
  for (const [aside, at, side] of [[-2.75, 27.4, -1], [-2.75, 31.6, -1], [2.75, 27.4, 1], [2.75, 31.6, 1]]) {
    w.within([x + aside, deep, at], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
      w.box([0, 0.12, 0], [0.8, 0.24, 0.8], WHITE, "bottom");
      w.box([0, 0.66, 0], [0.56, 0.86, 0.56], WHITE, "bottom");
      const head = (y, far, half) => {
        return [[-side * far, y, -half], [-side * far, y, half]];
      };
      const [low, high] = [head(1.05, 0.42, 0.36), head(1.62, 0.12, 0.36)];
      const [lowBack, highBack] = [head(1.05, -0.34, 0.36), head(1.62, -0.34, 0.36)];
      w.quad(low[0], low[1], high[1], high[0], WHITE);
      w.quad(high[0], high[1], highBack[1], highBack[0], WHITE);
      w.quad(lowBack[0], lowBack[1], highBack[1], highBack[0], WHITE);
      w.quad(low[0], low[1], lowBack[1], lowBack[0], WHITE);
      for (const edge of [0, 1]) {
        w.quad(low[edge], high[edge], highBack[edge], lowBack[edge], WHITE);
      }
      const spot = (u, v) => {
        return [-side * (0.27 - v * 0.24 + 0.012), 1.335 + v * 0.456, u * 0.5];
      };
      const round = [10, 16, 24][w.detail];
      for (let index = 0; index < round; index += 1) {
        const [one, two] = [index, index + 1].map((value) => {
          const turn = (value / round) * Math.PI * 2;
          return [Math.cos(turn), Math.sin(turn)];
        });
        const flat = ([u, v]) => {
          return spot(u * 0.5, v * 0.5);
        };
        w.quad(spot(0, 0), flat(one), flat(two), flat(two), look("dial", [0.72, 0.54, 0.24]), [[0, 0], one, two, two]);
      }
    });
    planting(w, [x + aside - 0.6, deep, at + 0.5], [x + aside + 0.6, deep, at + 0.5], 0.2, [[0.8, 0.76, 0.6]], 130 + at, { size: 0.3, each: 0.5 });
  }
  // Round pads, as stepping stones, at the edge over the City.
  for (const [aside, far, size] of [[-4.2, 0.75, 0.75], [-2.4, 0.95, 0.62], [-0.6, 0.8, 0.8], [1.5, 1, 0.66], [3.3, 0.78, 0.76]]) {
    w.turned([x + aside, deep - 0.5, end + far], [0, 1, 0], [[0, size * 0.6], [0.3, size], [0.42, size], [0.43, 0.02]], [8, 12, 18][w.detail], look("stone", [0.42, 0.44, 0.42]));
    for (let index = 0; index < 5; index += 1) {
      sprig(w, [x + aside + size * Math.cos(index * 1.3), deep - 0.12, end + far + size * Math.sin(index * 1.3)], 0.2, 140 + index);
    }
  }
  // Benches of stone in the east.
  for (const at of [28.4, 30.6]) {
    w.box([3.5, deep + 0.26, at], [0.7, 0.52, 0.9], look("stone", [0.7, 0.66, 0.62]), "bottom");
  }
}

// The dark footbridge, thick with plants, and the box with an aerial beside it.
function footbridge(w) {
  const shine = [];
  const { back, front } = FOOTBRIDGE;
  const [left, right] = [wallAt(WEST_WALL, back), wallAt(EAST_WALL, back)];
  const dark = PAINTS.dark();
  slab(w, left, right, back + 0.3, front - 0.3, 0.002, PAINTS.grate());
  slab(w, left, right, back, front, -0.32, PAINTS.shade(0.4));
  for (const z of [back + 0.15, front - 0.15]) {
    w.bar([left, -0.02, z], [right, -0.02, z], 0.3, 0.6, dark, { hasEnds: true });
    w.box([(left + right) / 2, 0.29, z], [right - left, 0.02, 0.26], look("lawn", [0.2, 0.26, 0.1]), "bottom");
    planting(w, [left, 0.28, z], [right, 0.28, z], 0.2, [VIOLET, [0.82, 0.8, 0.76], DEEP_VIOLET], 150 + z, { size: 0.6, each: 0.52 });
    // The lattice under its edge.
    w.truss([left, -0.55, z], [right, -0.55, z], { wide: 0.06, high: 0.44, bay: [2, 1, 0.55][w.detail], thick: 0.06, strut: 0.04, look: dark, sides: "left", isCrossed: w.detail === 2 });
  }
  trail(w, [right, 0.4, back - 0.06], [left, 0.4, back - 0.06], 1.3, [0, 0, -1], 151);
  trail(w, [left, 0.4, front + 0.06], [right, 0.4, front + 0.06], 1.6, [0, 0, 1], 152);
  // Thin posts with curved brackets.
  for (const x of [left + (right - left) * 0.24, left + (right - left) * 0.76]) {
    for (const z of [back + 0.2, front - 0.2]) {
      w.bar([x, -0.4, z], [x, LOWEST, z], 0.16, 0.16, dark);
      for (const side of [-1, 1]) {
        let last = [x, -2, z];
        for (const [out, up] of [[0.34, 0.55], [0.8, 0.95], [1.4, 1.2]]) {
          const next = [x + side * out, -2 + up, z];
          w.bar(last, next, 0.08, 0.1, dark);
          last = next;
        }
      }
    }
  }
  // The grey box with its aerial.
  const [x, z] = [-10.8, COURT.front - 0.7];
  w.box([x, 0.62, z], [1.5, 1.24, 0.9], look("steel", [0.6, 0.6, 0.62]), "bottom");
  w.box([x, 1.3, z], [1.66, 0.14, 1.04], PAINTS.dark());
  const panel = plane([x + 0.75, 0, z - 0.45], [-1, 0]);
  patch(w, panel, [0.16, 0.7, 0.24, 1.08], PAINTS.grate(), 0.02);
  patch(w, panel, [0.8, 1.34, 0.24, 1.08], PAINTS.dark(), 0.02);
  w.turned([x, 1.36, z], [0, 1, 0], [[0, 0.12], [0.5, 0.12], [0.52, 0.06], [3.4, 0.04], [3.5, 0.01]], 7, PAINTS.dark());
  w.turned([x - 0.1, 3.5, z - 0.1], [-0.6, 0.3, -0.7], [[0, 0.06], [0.1, 0.3], [0.24, 0.42], [0.2, 0.36], [0.12, 0.02]], [8, 12, 16][w.detail], PAINTS.steel());
  w.box([x + 0.16, 2.7, z], [0.24, 0.5, 0.3], PAINTS.steel());
  shine.push([x, 4.96, z, 0.4, 1, 0.24, 0.14, -0.2]);
  return shine;
}

// The hedges on the plaza, the tubs at the ways out, and what grows at the edge.
function hedges(w) {
  const shine = [];
  const { back, front, west, hedge: thick } = GARDEN;
  const half = thick / 2;
  const aside = Math.sqrt(6.3 ** 2 - (back - 7.4) ** 2);
  const middle = (z) => {
    return gardenEast(z) + half + 0.02;
  };
  hedge(w, [[-1.3 - aside - 0.6, 0, back - half], [west - half, 0, back - half], [west - half, 0, 17], [west - half, 0, EXITS.west[0] - 1.6]], thick, 0.95, 161);
  hedge(w, [[-1.3 + aside + 0.6, 0, back - half], [middle(back), 0, back - half], [middle(17), 0, 17], [middle(23), 0, 23], [middle(EXITS.east[0] - 1.6), 0, EXITS.east[0] - 1.6]], thick, 0.95, 162);
  // Ivy hangs from them over the walls below, with tiny lamps in it.
  for (const [from, to, seed] of [[10.2, 17, 163], [17, 25, 164]]) {
    trail(w, [west + 0.05, 0.4, from], [west + 0.05, 0.4, to], 1.2, [1, 0, 0], seed);
    shine.push(...tinyLights(w, [west + 0.22, 0.24, from], [west + 0.22, 0.24, to], seed));
    trail(w, [gardenEast(to) - 0.05, 0.4, to], [gardenEast(from) - 0.05, 0.4, from], 1.3, [-1, 0, 0], seed + 4);
    shine.push(...tinyLights(w, [gardenEast(from) - 0.22, 0.3, from], [gardenEast(to) - 0.22, 0.3, to], seed + 4));
  }
  // The tubs, with short white walls that end the hedges.
  const eastX = (z) => {
    return gardenEast(z) + 0.4;
  };
  for (const [x, z, seed, colour] of [[west - half, EXITS.west[0] - 0.75, 171, DEEP_VIOLET], [west - half, EXITS.west[1] + 0.75, 172, DEEP_VIOLET], [eastX(27.6), EXITS.east[0] - 0.75, 173, VIOLET], [eastX(31.6), EXITS.east[1] + 0.75, 174, VIOLET]]) {
    tub(w, [x, 0, z], 0.82, 1.12, colour, seed);
  }
  coping(w, [[west - half, 0, EXITS.west[1] + 1.4], [west - half, 0, front - 0.2]], 0.8);
  coping(w, [[eastX(32.6), 0, EXITS.east[1] + 1.4], [eastX(34.6), 0, front - 0.2]], 0.8);
  // The edge over the City: white parapets with troughs of flowers before them.
  const wallLeft = wallAt(WEST_WALL, front);
  const wallRight = wallAt(EAST_WALL, front);
  coping(w, [[-12.9, 0, front - 0.2], [wallLeft, 0, front - 0.2]], 0.86);
  coping(w, [[wallRight, 0, front - 0.2], [7.5, 0, front - 0.2]], 0.86);
  for (const [from, to, seed] of [[-8.5, wallLeft - 0.3, 181], [wallRight + 0.4, 6.9, 183]]) {
    w.box([(from + to) / 2, 0.24, front - 0.75], [to - from, 0.48, 0.7], WHITE, "bottom");
    w.box([(from + to) / 2, 0.49, front - 0.75], [to - from - 0.16, 0.02, 0.54], look("lawn", [0.2, 0.26, 0.1]), "bottom");
    planting(w, [from + 0.1, 0.48, front - 0.75], [to - 0.1, 0.48, front - 0.75], 0.2, [VIOLET, DEEP_VIOLET, [0.84, 0.6, 0.7]], seed, { size: 0.66, each: 0.5 });
  }
  planting(w, [-12.6, 0.02, front - 0.7], [-11.8, 0.02, front - 0.7], 0.2, [VIOLET], 185, { size: 0.7, each: 0.5 });
  return shine;
}

// Red leaves that the wind has brought from the old tree.
function leaves(w) {
  const count = [50, 130, 240][w.detail];
  for (let index = 0; index < count; index += 1) {
    const z = 3 + 31 * chanceAt(index, 1, 191);
    const x = -8.4 + 16 * chanceAt(index, 2, 191) ** 0.8;
    let y = 0;
    if (z < GARDEN.back) {
      if (Math.hypot(x + 1.3, z - 7.4) > 3.9) {
        continue;
      }
      y = GARDEN.landing;
    } else if (x > gardenEast(z) - 0.3 || (z > GARDEN.stairs[0] && z < GARDEN.stairs[1])) {
      continue;
    } else if (z < GARDEN.stairs[0]) {
      y = GARDEN.landing;
    } else if (x < wallAt(WEST_WALL, z) - 0.5) {
      y = westTerrace(z);
    } else if (x > wallAt(EAST_WALL, z) + 0.5) {
      y = eastTerrace(z);
    } else if (z < GARDEN.end - 0.3 && (x < FLOWER_BED.left - 0.8 || x > FLOWER_BED.right + 0.8) && x > wallAt(WEST_WALL, z) + 0.5 && x < wallAt(EAST_WALL, z) - 0.5) {
      y = GARDEN.deep;
    } else {
      continue;
    }
    if ((z > GARDEN.westFlight[0] && z < GARDEN.westFlight[1] && x < -5) || (z > GARDEN.eastFlight[0] && z < GARDEN.eastFlight[1] && x > 3.5)) {
      continue;
    }
    const size = 0.05 + 0.05 * chanceAt(index, 3, 191);
    const turn = chanceAt(index, 4, 191) * 3;
    const [along, aside] = [Math.cos(turn) * size, Math.sin(turn) * size];
    w.quad([x - along, y + 0.02, z - aside], [x + aside, y + 0.03, z - along], [x + along, y + 0.02, z + aside], [x - aside, y + 0.045, z + along], look("cloth", PINK_LEAVES[index % 4]));
  }
}

// The garden with all that is in it.
export function buildGarden(w) {
  const shine = [];
  floors(w);
  walls(w);
  shine.push(...westWall(w));
  edges(w);
  return shine;
}

export function buildGardenPlants(w) {
  const shine = [];
  court(w);
  shine.push(...footbridge(w), ...hedges(w));
  leaves(w);
  return shine;
}

// Explore: the stone of the Dark Forest (see dark-forest-around.js): boulders on the
// shores, in the backwater and in the stream, and the stones that hang in the air. The
// white shard is in dark-forest-around-fragment.js.

import { POLES, STEPS, STREAM, TANK, WAGON, WATER, awayFrom, barAway, marshAway } from "./dark-forest-around-plan.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

const ROCK = [0.105, 0.135, 0.148];

// Lays a closed or open skin over rows of places. `placeAt(row, column)` gives [x, y, z],
// `lookAt` gives { mark, paint, uv } for a corner. The light on it is worked out from how
// the places lie.
export function addSkin(basket, rows, columns, placeAt, lookAt, isInsideOut = false) {
  const places = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      places.push(placeAt(row, column));
    }
  }
  const across = columns + 1;
  const isRound = Math.hypot(...[0, 1, 2].map((side) => { return places[Math.floor(rows / 2) * across][side] - places[Math.floor(rows / 2) * across + columns][side]; })) < 0.001;
  // The place at a row and column, going round where the skin is closed.
  function at(row, column) {
    let side = column;
    if (isRound) {
      side = ((column % columns) + columns) % columns;
    }
    return places[Math.max(0, Math.min(rows, row)) * across + Math.max(0, Math.min(columns, side))];
  }
  const first = basket.count();
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const left = at(row, column - 1);
      const right = at(row, column + 1);
      const under = at(row - 1, column);
      const over = at(row + 1, column);
      const one = [0, 1, 2].map((side) => { return right[side] - left[side]; });
      const two = [0, 1, 2].map((side) => { return over[side] - under[side]; });
      let normal = [one[1] * two[2] - one[2] * two[1], one[2] * two[0] - one[0] * two[2], one[0] * two[1] - one[1] * two[0]];
      let size = Math.hypot(normal[0], normal[1], normal[2]);
      if (isInsideOut) {
        size = -size;
      }
      if (Math.abs(size) < 0.000001) {
        normal = [0, 1, 0];
        size = 1;
        if (row < rows / 2) {
          size = -1;
        }
      }
      normal = normal.map((part) => { return part / size; });
      const place = places[row * across + column];
      const look = lookAt(row, column, place, normal);
      let uv = [column, row];
      if (look.uv !== undefined) {
        uv = look.uv;
      }
      basket.add(place, normal, uv, look.mark, look.paint);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const here = first + row * across + column;
      if (isInsideOut) {
        basket.indices.push(here, here + across, here + 1, here + 1, here + across, here + across + 1);
      } else {
        basket.indices.push(here, here + 1, here + across, here + 1, here + across + 1, here + across);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Boulders                                                             */
/* ------------------------------------------------------------------ */

// Adds one boulder: a ball that many flat cuts have been taken off. `size` is its half
// width, height and depth. `kind` 0 lies on the ground, 4 hangs in the air.
export function addBoulder(basket, random, place, size, turn, look) {
  const cuts = [];
  for (let index = 0; index < 16; index += 1) {
    const angle = random() * Math.PI * 2;
    const up = random() * 1.9 - 0.75;
    const level = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, up * up)));
    const long = Math.hypot(level, up);
    cuts.push([Math.cos(angle) * level / long, up / long, Math.sin(angle) * level / long, 0.44 + 0.4 * random()]);
  }
  const seed = Math.floor(random() * 900);
  let tone = 0.8 + 0.4 * random();
  if (look.tone !== undefined) {
    tone *= look.tone;
  }
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const rows = look.rows;
  const columns = Math.round(rows * 1.5);
  addSkin(basket, rows, columns, (row, column) => {
    const down = (row / rows) * Math.PI;
    const angle = (column / columns) * Math.PI * 2;
    const way = [Math.sin(down) * Math.cos(angle), -Math.cos(down), Math.sin(down) * Math.sin(angle)];
    let out = 1;
    for (const cut of cuts) {
      const facing = way[0] * cut[0] + way[1] * cut[1] + way[2] * cut[2];
      if (facing > 0.05) {
        out = Math.min(out, cut[3] / facing);
      }
    }
    out *= 1 + (fractalNoise(way[0] * 2.3 + way[1] * 1.1 + 20, way[2] * 2.3 - way[1] * 1.3 + 20, 720 + seed, 3) - 0.5) * 0.2;
    const pointX = way[0] * out * size[0];
    const pointZ = way[2] * out * size[2];
    return [place[0] + pointX * cosine + pointZ * sine, place[1] + way[1] * out * size[1], place[2] - pointX * sine + pointZ * cosine];
  }, (row, column, spot, normal) => {
    const foot = smoothStep(-0.75, 0.2, (spot[1] - place[1]) / size[1]);
    let open = 110 + 145 * foot;
    if (look.kind === 4) {
      open = 255;
    }
    return { mark: [look.kind, 255 * look.moss, open, 0], paint: ROCK.map((part) => { return part * tone * (0.9 + 0.2 * normal[1]); }) };
  }, true);
}

// Where boulders lie, chosen by hand: [x, z, half width, half height, half depth, turn].
const CHOSEN = [
  // A few pale stones on the bar.
  [12.4, -13.6, 0.34, 0.24, 0.28, 0.3], [8.1, -18.2, 0.28, 0.2, 0.24, 1.2], [16.2, -8.8, 0.4, 0.26, 0.3, 2.1], [10.8, -10.4, 0.22, 0.16, 0.2, 0.5],
  // Round dark ones in the backwater, and bent slabs on the way to the tank wagon.
  [7.4, 14.6, 1.15, 0.72, 0.8, 0.3], [9.8, 19.6, 0.9, 0.55, 0.7, 1.4], [10.6, 27.6, 1.25, 0.7, 0.9, 2.4], [6.2, 21.8, 0.8, 0.6, 0.7, 0.9], [15.8, 32.8, 1.1, 0.7, 0.8, 0.2],
  [16.4, 53.4, 2.6, 0.75, 1.2, 0.5], [24.8, 57.4, 1.9, 0.6, 1.1, 2.3], [26.9, 47.2, 1.2, 0.7, 0.9, 1],
  // The round mossy one beside the old green foot on the right shore, and those under the slope.
  [39.4, -22.2, 3.2, 2.7, 2.6, 0.4],
  // The big wet one in the stream, and those round its steps.
  [-29.6, 36.2, 1.35, 1.35, 1.15, 0.4], [-27.6, 41.4, 0.8, 0.7, 0.7, 1.4], [-30.6, 44.2, 1.1, 0.9, 0.8, 2.2], [-33.6, 33.4, 1.3, 1, 1.1, 0.9], [-33.4, 38.6, 1.5, 1.2, 1.2, 2.4], [-32, 41.4, 1, 0.9, 0.9, 0.1], [-27.6, 37.4, 1, 0.8, 1.1, 1.9], [-33.2, 45, 1.8, 1.3, 1.4, 1.1], [-24.2, 41, 2.2, 1.7, 1.6, 2], [-31.6, 57.4, 2.3, 1.9, 1.8, 0.8], [-24.2, 60.2, 2, 1.8, 1.7, 2.6],
  [-31.2, 61.6, 1.5, 1.3, 1.2, 0.2], [-32.6, 72, 2.2, 2, 1.8, 1.4], [-25.4, 72.6, 2.1, 1.9, 1.7, 2.4], [-26.2, 28, 1.6, 1.2, 1.3, 2.9], [-35.6, 27, 2.1, 1.5, 1.6, 0.9], [-36.5, 14, 1.7, 1, 1.4, 0.3],
  // The sloping one in the clearing.
  [4.4, 46.6, 2.6, 1.5, 1.6, 0.7], [2.2, 53.6, 1.6, 1.1, 1.3, 2],
  // Under the slope on the right.
  [36.5, -10, 2.6, 2, 2.1, 0.4], [44, -40, 2.8, 2.6, 2.4, 1], [28, -44, 2.2, 1.6, 1.8, 2.5],
];

// The walls of the stream bulge and hang over it: great blocks set into the banks, the
// upper ones nearer to the water: [x, y, z, half width, half height, half depth, turn].
const WALLS = [
  [-37.2, 1.4, 34.5, 2.9, 2.4, 3.2, 0.3], [-36, 4.6, 36, 3.1, 1.9, 3.4, 1.1], [-33.6, 1.6, 43.5, 2.6, 2.5, 3, 2], [-32.4, 5, 45, 3.1, 2, 3.3, 0.5], [-34.5, 7.4, 40.5, 3.2, 1.6, 3.8, 1.7],
  [-24.6, 1.5, 33.5, 2.5, 2.5, 3, 0.8], [-25.4, 4.7, 34.6, 3, 1.9, 3.2, 2.2], [-22.6, 1.8, 41, 2.6, 2.7, 3.1, 1.3], [-23.8, 5.3, 41.4, 3, 2, 3.5, 0.1], [-24.5, 1.7, 51.5, 2.5, 2.6, 2.9, 2.6], [-25.6, 5, 50.5, 2.7, 1.8, 3, 0.9], [-34.6, 2, 52.5, 2.7, 2.8, 2.9, 1.5], [-33.4, 5.4, 53, 2.6, 1.7, 2.8, 2.9],
];

// Where they hang, and how far round it no tree stands.
export const HANGING_PLACE = { x: 47, z: -25, reach: 11 };
// The open way one looks up to them by.
export const HANGING_WAY = [[38, -3], [47, -25]];
// The stones in the air: [x, height over the ground there, z, half width], and for some
// how tall and how deep they are against that.
const HANGING = [
  [44, 6.4, -21, 1.25], [47.4, 9.2, -24.5, 0.8], [41.2, 8.8, -25.4, 0.6], [49, 5.2, -29, 1.5], [45.6, 12.2, -28.4, 0.95], [52.5, 8.6, -21.4, 1.1], [42.4, 4.6, -16.6, 0.7], [51, 12.4, -26, 0.55], [54.4, 6, -32, 0.85], [46.6, 3.9, -33.4, 0.5],
  // The second group, over the ridge behind the tank wagon: a tall one, two flat ones under
  // it, and pebbles.
  [POLES.x + 2.6, 9.4, POLES.z - 1.4, 1.4, 1.42, 0.8], [POLES.x - 0.8, 7.1, POLES.z - 2, 1.15, 0.42, 0.7], [POLES.x + 0.4, 5.2, POLES.z - 2.6, 1.1, 0.46, 0.66], [POLES.x - 3, 6.6, POLES.z - 1, 0.32], [POLES.x - 3.7, 8, POLES.z - 2.2, 0.22], [POLES.x + 5, 7.4, POLES.z - 0.6, 0.26],
];

// The lowest ground within a few metres: a stone on a slope sits as deep as that.
function lowestRound(heightAt, pointX, pointZ, reach) {
  let lowest = heightAt(pointX, pointZ);
  for (const [stepX, stepZ] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    lowest = Math.min(lowest, heightAt(pointX + stepX * reach, pointZ + stepZ * reach));
  }
  return lowest;
}

// Whether no stone may lie at a place: round the start, on the bar and at both wagons.
function isKeptFree(pointX, pointZ) {
  return Math.hypot(pointX + 2, pointZ - 5) < 12 || barAway(pointX, pointZ) < 1.5 || Math.hypot(pointX - WAGON.x, pointZ - WAGON.z) < 6 || awayFrom([TANK.from, TANK.to], pointX, pointZ) < 4;
}

// Adds the boulders before or behind where one starts. Returns solids: rows of [x, z, reach, top].
export function addBoulders(basket, random, rows, heightAt, wanted, isBehind) {
  const solids = [];
  for (const [pointX, pointZ, wide, tall, deep, turn] of CHOSEN) {
    if ((pointZ > 0) !== isBehind) {
      continue;
    }
    const ground = Math.max(lowestRound(heightAt, pointX, pointZ, (wide + deep) * 0.4), WATER - 0.5);
    addBoulder(basket, random, [pointX, ground + tall * 0.34, pointZ], [wide, tall, deep], turn, { kind: 0, moss: 0.55, rows: Math.max(5, Math.round(rows * Math.min(1, 0.4 + wide * 0.35))), tone: 0.7 });
    solids.push([pointX, pointZ, (wide + deep) / 2, ground + tall * 1.2]);
  }
  if (isBehind) {
    for (const [pointX, height, pointZ, wide, tall, deep, turn] of WALLS) {
      addBoulder(basket, random, [pointX, height, pointZ], [wide, tall, deep], turn, { kind: 0, moss: 0.9, tone: 0.7, rows: Math.round(rows * 1.15) });
      solids.push([pointX, pointZ, Math.min(wide, deep) * 0.85, height + tall * 0.9]);
    }
  }
  // The rest lie along the shores, the stream and the foot of the slope.
  let placed = 0;
  for (let index = 0; index < wanted * 40 && placed < wanted; index += 1) {
    const pointX = -84 + random() * 160;
    let pointZ = -96 * random();
    if (isBehind) {
      pointZ = 94 * random();
    }
    const shore = Math.abs(marshAway(pointX, pointZ) - 1.5);
    const stream = awayFrom(STREAM, pointX, pointZ);
    let likely = 0.04 * smoothStep(8, 0, shore);
    likely = Math.max(likely, 0.6 * smoothStep(9, 3, stream) * smoothStep(6, 22, pointZ));
    likely = Math.max(likely, 0.05 * smoothStep(26, 36, pointX) * smoothStep(56, 44, pointX));
    if (random() > likely || isKeptFree(pointX, pointZ)) {
      continue;
    }
    const size = 0.35 + random() * random() * 1.7;
    addBoulder(basket, random, [pointX, lowestRound(heightAt, pointX, pointZ, size * 0.75) + size * 0.2, pointZ], [size * (0.9 + 0.4 * random()), size * (0.55 + 0.35 * random()), size * (0.8 + 0.3 * random())], random() * 3.1, { kind: 0, moss: 0.6, rows: Math.max(5, Math.round(rows * Math.min(1, 0.45 + size * 0.4))) });
    if (size > 0.8) {
      solids.push([pointX, pointZ, size, heightAt(pointX, pointZ) + size * 0.75]);
    }
    placed += 1;
  }
  return solids;
}

// Adds the stones that hang in the air, each into a basket of its own, since they move.
// Returns [{ x, y, z, basket, start }].
export function makeHanging(random, makeBasket, rows, heightAt) {
  return HANGING.map(([pointX, over, pointZ, half, tall, deep], index) => {
    const size = half * 1.55;
    const basket = makeBasket();
    let shape = [size, size * (0.7 + 0.5 * random()), size * (0.7 + 0.4 * random())];
    if (tall !== undefined) {
      shape = [size, size * tall, size * deep];
    }
    addBoulder(basket, random, [0, 0, 0], shape, random() * 3, { kind: 4, moss: 0.15, rows });
    return { x: pointX, y: Math.max(heightAt(pointX, pointZ), WATER) + over, z: pointZ, basket, start: index * 1.7 };
  });
}

// The two steps the stream comes down: [x, z, how wide, top, foot] each.
export function streamFalls() {
  return STEPS.map((step) => {
    return [step.x, step.z, 3.4, step.top, step.foot];
  });
}

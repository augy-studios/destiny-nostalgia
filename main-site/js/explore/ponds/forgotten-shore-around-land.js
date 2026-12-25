// Explore: the land of the Forgotten Shore (see forgotten-shore-around.js): sand
// and scrub, the banded cliffs behind the beach, loose rock, and the hills where
// the world ends. Heights come from forgotten-shore-around-plan.js.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { KIND } from "./forgotten-shore-around-look.js";
import { HIGH, LAND_REACH, WATER, landAt } from "./forgotten-shore-around-plan.js";

const SEED = 9311;

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// Grid lines along one axis: even between `from` and `to`, then wider and wider,
// but never wider than `most` between the pair in `close`.
function linesFor(from, to, cell, growth, close, most) {
  const lines = [];
  for (let line = from; line < to; line += cell) {
    lines.push(line);
  }
  lines.push(to);
  function stepAfter(step, line) {
    if (line > close[0] && line < close[1]) {
      return Math.min(most, step * growth);
    }
    return step * growth;
  }
  let step = cell;
  while (lines[lines.length - 1] < LAND_REACH) {
    step = stepAfter(step, lines[lines.length - 1]);
    lines.push(Math.min(LAND_REACH, lines[lines.length - 1] + step));
  }
  step = cell;
  while (lines[0] > -LAND_REACH) {
    step = stepAfter(step, lines[0]);
    lines.unshift(Math.max(-LAND_REACH, lines[0] - step));
  }
  return lines;
}

// The number of the last line at or before a value.
function lineBefore(lines, value) {
  let low = 0;
  let high = lines.length - 2;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (lines[middle] <= value) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

// How fine the grid is: [cell near by, growth outside, widest cell on the hill].
function cellFor(quality) {
  if (quality === "low") {
    return [5.6, 1.2, 15];
  }
  if (quality === "medium") {
    return [3.1, 1.12, 8.6];
  }
  return [2.2, 1.09, 6];
}

// Works out the land. Returns { heightAt(x, z), lay(yard) }.
export async function makeGround(quality, breathe) {
  const [cell, growth, most] = cellFor(quality);
  const xs = linesFor(-34, 124, cell, growth, [-350, -34], most);
  const zs = linesFor(-226, 40, cell, growth, [40, 310], most);
  const columns = xs.length;
  const rows = zs.length;
  const heights = new Float32Array(columns * rows);
  const shares = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const found = landAt(xs[column], zs[row]);
      heights[row * columns + column] = found.height;
      shares.push(found);
    }
    await breathe();
  }

  // The height of the triangle that is drawn at a place.
  function heightAt(pointX, pointZ) {
    const column = lineBefore(xs, pointX);
    const row = lineBefore(zs, pointZ);
    const across = (pointX - xs[column]) / (xs[column + 1] - xs[column]);
    const back = (pointZ - zs[row]) / (zs[row + 1] - zs[row]);
    const first = row * columns + column;
    const farLeft = heights[first + columns];
    const nearRight = heights[first + 1];
    if (across + back <= 1) {
      return heights[first] + (nearRight - heights[first]) * across + (farLeft - heights[first]) * back;
    }
    const farRight = heights[first + columns + 1];
    return farRight + (farLeft - farRight) * (1 - across) + (nearRight - farRight) * (1 - back);
  }

  // The way the land faces at a corner of the grid.
  function normalAt(column, row) {
    const left = Math.max(0, column - 1);
    const right = Math.min(columns - 1, column + 1);
    const near = Math.max(0, row - 1);
    const far = Math.min(rows - 1, row + 1);
    const slopeX = (heights[row * columns + right] - heights[row * columns + left]) / (xs[right] - xs[left]);
    const slopeZ = (heights[far * columns + column] - heights[near * columns + column]) / (zs[far] - zs[near]);
    const length = Math.hypot(slopeX, 1, slopeZ);
    return [-slopeX / length, 1 / length, -slopeZ / length];
  }

  // Puts the ground into the yard.
  function lay(yard) {
    const cells = [];
    for (let row = 0; row < rows - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const first = row * columns + column;
        const middleX = (xs[column] + xs[column + 1]) / 2;
        const middleZ = (zs[row] + zs[row + 1]) / 2;
        // What lies deep under the sea is never seen, and the land ends round.
        if (Math.max(heights[first], heights[first + 1], heights[first + columns], heights[first + columns + 1]) < -3.4 || Math.hypot(middleX, middleZ) > 2240) {
          continue;
        }
        cells.push([yard.quarterOf(middleX, middleZ), first, first + 1, first + columns, first + columns + 1]);
      }
    }
    yard.grid(function cornerAt(index) {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const found = shares[index];
      return { place: [xs[column], heights[index], zs[row]], normal: normalAt(column, row), look: { kind: KIND.ground, a: found.grass, b: found.bare, c: found.wet } };
    }, cells);
  }

  return { heightAt, lay, cell };
}

/* ------------------------------------------------------------------ */
/* The cliffs                                                           */
/* ------------------------------------------------------------------ */

// How far a place is from where one starts.
function awayFromStart(pointX, pointZ) {
  return Math.hypot(pointX, pointZ);
}

// One stretch of banded cliff over a run of columns ({ foot, outX, outZ, top,
// low, number, isEnd }).
function layCliff(yard, random, ground, run, rows) {
  if (run.length < 2) {
    return;
  }
  const rings = [];
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows;
    rings.push(run.map(function put(column) {
      const along = column.number;
      const tall = column.top - column.low;
      const top = column.top + (fractalNoise(along * 0.11, 3, SEED + 41, 2) - 0.35) * 1.7;
      // Whole beds stand out or back, and that changes slowly along the cliff.
      const bed = fractalNoise(row * 1.9 + 3, along * 0.04 + 20, SEED + 40, 2) - 0.5;
      const chips = fractalNoise(row * 2.7, along * 0.27, SEED + 42, 2) - 0.5;
      const buttress = fractalNoise(along * 0.075, 9, SEED + 44, 3) - 0.5;
      const size = Math.min(1, tall / 9);
      let out = 1.9 + 1.7 * (1 - share) + bed * (1.8 + 4.2 * size) + chips * 1.7 + buttress * 7 * size + 1.3 * size * smoothStep(0.55, 0.95, share);
      let height = column.low - 1.2 + (top - column.low + 1.2) * (share + (fractalNoise(row * 2.3, along * 0.02, SEED + 43, 1) - 0.5) * 0.7 / rows);
      if (column.isWalled) {
        // Behind the slab wall it is only a bank.
        out = 0.9 - 1.7 * share + bed * 0.9 + chips * 0.5;
      }
      if (column.isEnd) {
        // The last of a stretch goes into the ground.
        out = -1.5 - 5 * share;
        height = Math.min(height, ground.heightAt(column.foot[0] + column.outX * out, column.foot[1] + column.outZ * out) - 0.5);
      }
      return [column.foot[0] + column.outX * out, height, column.foot[1] + column.outZ * out];
    }));
  }
  const light = 1.02 + random() * 0.14;
  const face = { kind: KIND.rock, a: 0.4, b: 0.02, tint: [light, light * 0.97, light * 0.94] };
  yard.loft(rings, face, { isOpen: true });
  // Its worn top goes in under the land behind.
  const slab = [rings[rows]];
  for (const inland of [[2.2, 0.12], [4, 0.02], [6, -0.9]]) {
    slab.push(run.map(function put(column, step) {
      const pointX = column.foot[0] - column.outX * inland[0];
      const pointZ = column.foot[1] - column.outZ * inland[0];
      let height = ground.heightAt(pointX, pointZ) + inland[1];
      if (inland[0] < 4) {
        height = Math.max(height, rings[rows][step][1] - 1);
      }
      if (column.isEnd) {
        height = ground.heightAt(pointX, pointZ) - 0.8;
      }
      return [pointX, height, pointZ];
    }));
  }
  yard.loft(slab, { kind: KIND.rock, a: 0.5, b: 0.08, tint: [0.96, 0.94, 0.9] }, { isOpen: true });
}

// The cliffs behind the beach, from the far right round to the road by the sea.
async function addCliffs(yard, random, quality, ground, breathe) {
  let stride = 3;
  let rows = 11;
  if (quality === "high") {
    stride = 2.1;
    rows = 17;
  }
  if (quality === "low") {
    stride = 7;
    rows = 6;
  }
  const columns = [];
  for (let index = 2; index < 50; index += 1) {
    const from = HIGH[index];
    const to = HIGH[index + 1];
    if (to === undefined || to[0] < -420) {
      break;
    }
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / stride));
    for (let step = 0; step < count; step += 1) {
      const foot = [from[0] + (to[0] - from[0]) * step / count, from[1] + (to[1] - from[1]) * step / count];
      // Walking this way round, the high land is on the left.
      const outX = -(to[1] - from[1]) / long;
      const outZ = (to[0] - from[0]) / long;
      let side = 1;
      if (landAt(foot[0] + outX * 6, foot[1] + outZ * 6).height > landAt(foot[0] - outX * 6, foot[1] - outZ * 6).height) {
        side = -1;
      }
      columns.push({ foot, outX: outX * side, outZ: outZ * side, top: ground.heightAt(foot[0] - outX * side * 5.4, foot[1] - outZ * side * 5.4), low: ground.heightAt(foot[0] + outX * side * 4, foot[1] + outZ * side * 4) });
    }
  }
  // The way out turns softly round the corners of the line.
  const reach = Math.max(1, Math.round(6 / stride));
  const kept = columns.map(function smooth(column, index) {
    const sums = [0, 0, 0, 0, 0, 0];
    let count = 0;
    for (let near = Math.max(0, index - reach); near <= Math.min(columns.length - 1, index + reach); near += 1) {
      const other = columns[near];
      [other.outX, other.outZ, other.top, other.low, other.foot[0], other.foot[1]].forEach(function add(value, place) {
        sums[place] += value;
      });
      count += 1;
    }
    const length = Math.max(0.01, Math.hypot(sums[0], sums[1]));
    return { number: index * stride, foot: [sums[4] / count, sums[5] / count], outX: sums[0] / length, outZ: sums[1] / length, top: sums[2] / count, low: sums[3] / count, isWalled: column.foot[0] < -17 && column.foot[0] > -205 && column.foot[1] < 5 && column.foot[0] - column.foot[1] > -230 };
  });
  const chunk = 12;
  for (let start = 0; start < kept.length - 1; start += chunk) {
    const run = kept.slice(start, start + chunk + 1);
    run.forEach(function mark(column, index) {
      column.isEnd = (start === 0 && index === 0) || start + index === kept.length - 1;
    });
    layCliff(yard, random, ground, run, rows);
    await breathe();
  }
}

/* ------------------------------------------------------------------ */
/* Loose rock                                                           */
/* ------------------------------------------------------------------ */

// Rocks that stand in the pictures: [x, z, half length, half width, height,
// turn, beds]. First the outcrop on the right of where one starts (ref 01), the
// ledges by the sea (01, 03), the flat ones between the ships (05, 08).
const KNOWN_ROCKS = [
  [6.4, -4.2, 3.2, 2.3, 0.9, 0.3, 2], [9.6, -7, 4.8, 3.2, 1.3, 0.25, 3], [13.6, -5.4, 5.4, 3.8, 1.6, -0.1, 3], [6.2, -10.4, 2.4, 1.5, 0.8, 1.1, 2], [8, -14.4, 2.2, 1.4, 0.8, 0.9, 2], [14.4, -11.4, 4.2, 2.8, 1.5, 0.4, 3], [19, -14.4, 4.4, 2.6, 1.4, 0.2, 3], [12, -17.6, 2, 1.2, 0.7, 0.5, 2],
  [-9.4, -14.4, 1.5, 1, 0.8, 0.4, 2], [-8, -9.4, 1.1, 0.7, 0.4, 1, 1], [-11.6, -21, 1.3, 0.8, 0.5, 0.2, 1], [-3, -12, 1.2, 0.6, 0.3, 1.2, 1], [-2.6, -17, 1.4, 0.7, 0.35, 1.4, 1], [-2.8, -22.6, 1.3, 0.8, 0.35, 1.1, 1], [-3.4, -34, 1.6, 1, 0.5, 1, 1], [5, -25, 1.4, 0.9, 0.4, 0.6, 1], [-14.4, -36, 1.6, 0.9, 0.6, 0.4, 1],
  [-6, -46, 3.4, 2, 1.5, 0.2, 3], [-3.4, -43, 3, 1.9, 1.2, -0.3, 2], [-10, -52, 4, 2.4, 1.9, 0.5, 3], [1, -47, 3.4, 1.8, 0.9, 0.1, 2], [-5, -53, 3.2, 2.2, 1.3, 0.7, 2], [-23, -52, 3, 1.6, 0.8, 0.8, 2],
  [-14, -71, 5.6, 3, 1.8, 0.2, 3], [-19, -84, 6.6, 3.4, 2.4, -0.4, 3], [-24, -97, 7.4, 4, 3.1, -0.3, 4], [-13, -92, 5, 3, 1.9, 0.3, 2], [-6, -79, 4, 2.4, 1.2, 0.1, 2], [-18, -106, 6, 3.4, 2.8, 0.3, 3], [-28, -93, 3.4, 2.4, 1.6, 0.8, 2],
  [-6, -66, 3, 1.8, 0.9, 0.4, 1], [1, -76, 3.8, 2.4, 1.2, -0.2, 2], [-34, -50, 4, 2.4, 1.8, 0.1, 2], [-46, -46, 4.6, 2.2, 2.2, 0, 3], [-15, -60, 5, 3, 1.7, 0.6, 3], [-22, -68, 5, 3, 1.8, 0.3, 3], [-39, -84, 2.4, 1.4, 1, 0.4, 1], [-35, -87, 1.6, 1, 0.8, 1, 1],
  [2, -110, 4.4, 2.6, 1.4, 0.1, 2], [17, -118, 5, 3, 1.8, 0.5, 2], [28, -112, 3, 2.2, 1.4, 1.2, 2], [42, -84, 3.4, 2.4, 1.6, 0.6, 2], [50, -66, 3, 2, 1.2, 0.2, 2],
  [38, -138, 7, 4, 3.6, 1.2, 4], [34, -152, 6, 3.6, 3.6, 1.4, 4], [44, -160, 6.4, 3.8, 3.4, 1, 3], [36, -170, 5.6, 4, 5, 1.4, 4], [40, -188, 6, 4.6, 7, 1.3, 5], [50, -204, 7, 5, 8.6, 0.7, 5], [64, -215, 8, 5, 9, 0.2, 5], [84, -217, 8, 5, 9, -0.1, 5], [102, -207, 7, 5, 8, -0.7, 5], [112, -193, 6, 4.4, 6.6, -1, 4],
  [60, -150, 4.6, 3, 2, 0.3, 2], [74, -160, 5.4, 3.6, 2.4, 0.2, 3], [90, -166, 4.6, 3.2, 2.6, -0.4, 3], [98, -146, 4, 3, 2, 0.5, 2], [110, -160, 5, 3, 2.6, 0.6, 3],
  [80, -66, 3.6, 2.6, 1.8, 0.4, 2], [99, -76, 5, 3.2, 3, 1.2, 3], [93, -58, 4, 2.8, 2, 0.2, 2], [84, -24, 5, 3, 2.4, -0.3, 3], [64, -26, 3, 2, 1.2, 0.5, 1], [58, -44, 2.4, 1.6, 1, 1, 1], [70, 4, 4, 2.8, 2.2, 0.3, 2], [46, 22, 3.6, 2.4, 1.8, 0.8, 2], [22, 14, 3.4, 2.2, 1.6, 0.2, 2], [30, 4, 2.6, 1.8, 1.2, 1, 1], [-1, 21, 3, 2, 1.6, 0.3, 2], [10, 20, 2.4, 1.6, 1.4, 0.9, 2],
];

// The sea stack on the left of the ruin (03): [x, z, half width, height].
const SEA_STACKS = [[-172, -66, 7, 13], [-184, -58, 4.6, 7], [-160, -62, 3.6, 4.4]];

// One stone or a heap of beds that weather has rounded into one: an uneven
// outline, bulging beds with worn joints between them, a domed top. `stack`: { x,
// y, z, wide, deep, high, turn, beds, grass, dark }.
function addStack(yard, random, sides, stack, floors) {
  const seed = random() * 90;
  const beds = Math.max(1, Math.min(stack.beds, Math.ceil(stack.high / 0.9)));
  let ringsEach = 3;
  if (sides < 9) {
    ringsEach = 2;
  }
  const count = Math.max(5, beds * ringsEach + 2);
  const light = 0.94 + random() * 0.3;
  const look = { kind: KIND.rock, a: stack.grass, b: stack.dark, c: 1, tint: [light, light * 0.98, light * 0.95] };
  const joint = Object.assign({}, look, { b: Math.min(1, stack.dark + 0.45) });
  yard.within([stack.x, stack.y, stack.z], [stack.turn, (random() - 0.5) * 0.2, (random() - 0.5) * 0.2], function build() {
    const rings = [];
    const joints = [];
    for (let ring = 0; ring <= count; ring += 1) {
      // The rings lie closer together towards the top, which is round.
      const share = 1 - Math.pow(1 - ring / count, 1.6);
      // Where in its bed this ring lies: 0 and 1 are the joints.
      const inBed = (share * beds) % 1;
      const notch = Math.pow(Math.abs(inBed * 2 - 1), 4) * 0.2 * smoothStep(1, 1.6, beds) * (1 - smoothStep(0.86, 1, share));
      joints.push(notch > 0.08);
      // Tall ones have steep sides and a flat top.
      const dome = Math.pow(1 - Math.pow(share, 3.4 * Math.max(1, stack.high / 4)), 0.42);
      const row = [];
      for (let side = 0; side < sides; side += 1) {
        const angle = side / sides * Math.PI * 2;
        const acrossX = Math.cos(angle);
        const acrossZ = Math.sin(angle);
        const outline = 0.5 + 1.0 * fractalNoise(acrossX * 1.5 + seed, acrossZ * 1.5 + seed, SEED + 30, 3);
        const bulge = 0.8 + 0.4 * fractalNoise(acrossX * 2.6 + seed + share * 2.4, acrossZ * 2.6 + share * 3.1, SEED + 31, 2);
        // Each bed ends somewhere else, so the stone steps in and out.
        const step = 1 - 0.22 * fractalNoise(Math.floor(share * beds) * 3.7 + acrossX + seed, acrossZ + 5, SEED + 32, 2);
        const reach = Math.max(0.04, dome) * outline * bulge * step * (1 - notch);
        const lift = (fractalNoise(acrossX * 1.3 + seed, acrossZ * 1.3 + 7, SEED + 33, 2) - 0.5) * 0.34 * share * Math.min(1, 3 / stack.high);
        row.push([acrossX * reach * stack.wide, (share + lift) * stack.high, acrossZ * reach * stack.deep]);
      }
      rings.push(row);
    }
    yard.loft(rings, look, { endCap: true, looks(ring) {
      if (joints[ring]) {
        return joint;
      }
      return null;
    } });
  });
  floors.push({ x: stack.x, z: stack.z, turn: stack.turn, halfWide: stack.wide * 0.66, halfDeep: stack.deep * 0.66, top: stack.y + stack.high * 0.94, isRound: true });
}

// Flat beds of rock that lie on one another like broken plates, each with its own
// ragged outline and worn edges (the right foreground of ref 01). `stack` as above.
function addLedge(yard, random, sides, stack, floors) {
  const beds = stack.beds + 1;
  const light = 0.98 + random() * 0.2;
  const thick = stack.high / beds;
  yard.within([stack.x, stack.y, stack.z], [stack.turn, (random() - 0.5) * 0.12, (random() - 0.5) * 0.12], function build() {
    for (let bed = 0; bed < beds; bed += 1) {
      const seed = random() * 90;
      const size = 1 - 0.17 * bed;
      const shiftX = (random() - 0.3) * 0.34 * stack.wide * bed / beds;
      const shiftZ = (random() - 0.5) * 0.4 * stack.deep * bed / beds;
      const shade = light * (0.9 + random() * 0.18);
      const look = { kind: KIND.rock, a: stack.grass, b: stack.dark, c: 1, tint: [shade, shade * 0.98, shade * 0.95] };
      // Thin where it rests, full above, worn round at the upper edge.
      const rings = [[0, 0.88], [0.22, 0.96], [0.6, 1], [0.86, 0.965], [1, 0.88]].map(function ringAt(row) {
        const ring = [];
        for (let side = 0; side < sides; side += 1) {
          const angle = side / sides * Math.PI * 2;
          const acrossX = Math.cos(angle);
          const acrossZ = Math.sin(angle);
          const outline = 0.62 + 0.72 * fractalNoise(acrossX * 1.9 + seed, acrossZ * 1.9 + seed, SEED + 36, 3);
          const worn = (fractalNoise(acrossX * 2.2 + seed, acrossZ * 2.2 + row[0] * 2, SEED + 37, 2) - 0.5) * 0.24 * thick;
          ring.push([shiftX + acrossX * outline * size * row[1] * stack.wide, (bed + row[0] * 1.04) * thick + worn, shiftZ + acrossZ * outline * size * row[1] * stack.deep]);
        }
        return ring;
      });
      yard.loft(rings, look, { endCap: true });
    }
  });
  floors.push({ x: stack.x, z: stack.z, turn: stack.turn, halfWide: stack.wide * 0.7, halfDeep: stack.deep * 0.7, top: stack.y + stack.high * 0.96, isRound: true });
}

// Puts down the cliffs and all loose rock. `isFree(x, z, reach)` says whether
// nothing else stands at a place.
export async function addRocks(yard, random, quality, ground, floors, isFree, breathe) {
  let sides = 13;
  let loose = 90;
  let most = 5;
  if (quality === "high") {
    sides = 20;
    loose = 170;
  }
  if (quality === "low") {
    sides = 7;
    loose = 16;
    most = 2;
  }
  await addCliffs(yard, random, quality, ground, breathe);
  for (const rock of KNOWN_ROCKS) {
    const height = ground.heightAt(rock[0], rock[1]);
    // Those one starts beside, and the ledges by the creek, are flat plates.
    let own = sides;
    let grass = 0.3 + random() * 0.3;
    if (awayFromStart(rock[0], rock[1]) < 24 || (rock[1] < -40 && rock[1] > -58 && rock[0] < 4)) {
      own = Math.round(sides * 1.7);
      addLedge(yard, random, own, { x: rock[0], y: height - rock[4] * 0.35, z: rock[1], wide: rock[2] * 1.2, deep: rock[3] * 1.2, high: rock[4] * 1.15, turn: rock[5], beds: rock[6], grass: 0.05, dark: random() * 0.12 }, floors);
      await breathe();
      continue;
    }
    addStack(yard, random, own, {
      x: rock[0], y: height - rock[4] * 0.8, z: rock[1], wide: rock[2] * 1.25, deep: rock[3] * 1.25, high: rock[4] * 1.8, turn: rock[5], beds: Math.min(most, rock[6]), grass, dark: random() * 0.14,
    }, floors);
    await breathe();
  }
  for (const stack of SEA_STACKS) {
    addStack(yard, random, sides, { x: stack[0], y: -6, z: stack[1], wide: stack[2], deep: stack[2] * 0.8, high: stack[3] + 6, turn: random(), beds: Math.min(most + 1, 6), grass: 0.5, dark: 0.05 }, floors);
  }
  let placed = 0;
  for (let attempt = 0; attempt < loose * 12 && placed < loose; attempt += 1) {
    let pointX = -36 + random() * 164;
    let pointZ = -220 + random() * 262;
    if (attempt % 4 === 0) {
      pointX = -330 + random() * 460;
      pointZ = 20 + random() * 260;
    }
    const height = ground.heightAt(pointX, pointZ);
    const clump = fractalNoise(pointX * 0.06 + 30, pointZ * 0.06 + 12, SEED + 7, 2);
    if (height < 0.4 || clump < 0.5 || awayFromStart(pointX, pointZ) < 5 || !isFree(pointX, pointZ, 3)) {
      continue;
    }
    const wide = 0.7 + random() * random() * 4.4;
    const high = wide * (0.28 + random() * 0.34);
    addStack(yard, random, sides, {
      x: pointX, y: height - high * 0.8, z: pointZ, wide, deep: wide * (0.55 + random() * 0.4), high: high * 1.8, turn: random() * 6.28, beds: Math.min(most, 1 + Math.floor(random() * 2.6)), grass: 0.2 + random() * 0.4, dark: random() * 0.2,
    }, floors);
    placed += 1;
    if (placed % 6 === 0) {
      await breathe();
    }
  }
}

/* ------------------------------------------------------------------ */
/* The end of the world                                                 */
/* ------------------------------------------------------------------ */

// The hills all round the horizon: hazy tan over the bay on the left (03), low
// over the open sea in front, high and bare inland.
export function addMountains(yard, quality) {
  let columns = 96;
  if (quality === "low") {
    columns = 40;
  }
  const shares = [0, 0.26, 0.55, 0.8, 1, 0.75, 0];
  const rings = shares.map(function start() {
    return [];
  });
  // [angle, half width, height]; 0 is right, a quarter turn is front.
  const peaks = [[0.35, 0.3, 250], [0.95, 0.14, 90], [2.62, 0.16, 210], [2.95, 0.2, 330], [3.5, 0.3, 280], [4.2, 0.4, 330], [5.2, 0.5, 380], [6.0, 0.3, 330]];
  for (let column = 0; column < columns; column += 1) {
    const angle = (column / columns) * Math.PI * 2;
    // Only the open sea in front has a low rim.
    let high = 26;
    for (const peak of peaks) {
      const off = Math.atan2(Math.sin(angle - peak[0]), Math.cos(angle - peak[0]));
      high += peak[2] * Math.exp(-(off * off) / (peak[1] * peak[1]));
    }
    shares.forEach(function rise(share, step) {
      const rough = fractalNoise(Math.cos(angle) * 17 + step * 0.6 + 30, Math.sin(angle) * 17 + 30, SEED + 60, 4);
      const out = 1780 + step * 84 + (rough - 0.5) * 210;
      rings[step].push([Math.cos(angle) * out, WATER - 1 + share * high * (0.5 + 1 * rough) - 14 * (1 - share), -Math.sin(angle) * out]);
    });
  }
  yard.loft(rings, { kind: KIND.far, a: 0.6, tint: [0.46, 0.34, 0.235] });
}

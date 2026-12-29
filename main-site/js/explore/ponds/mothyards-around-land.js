// Explore: the lie of the land round the Mothyards (see mothyards-around.js): the
// lake's two shores, the shelf with the wrecks, the high rock on the right, the
// bowl, the dish hill, the plain, and the hills at the end of it. Also the
// stacked sandstone that lies about everywhere and lines the cliffs.
//
// x grows to the right and z towards the viewer's back; the lake lies in front.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { KIND } from "./mothyards-around-look.js";
import { CAVE, insideOf, shapeLand } from "./mothyards-around-plan.js";

const SEED = 640;
// How far out the land goes.
export const LAND_REACH = 2350;
const LAKE_LEVEL = -0.2;

// The corners [x, z] of the shore on your side, from far left to far right.
const NEAR_SHORE = [
  [-2500, -60], [-1200, -90], [-700, -70], [-420, -120], [-260, -150], [-150, -160], [-104, -138], [-72, -130], [-44, -117], [-24, -94],
  [-13, -72], [-6, -56], [-10, -42], [-17, -28], [-20, -16], [-20, -5], [20, -5], [27, -5], [38, 1], [52, 12], [76, 20], [104, 17], [128, 29], [150, 33],
  [178, 31], [200, 44], [240, 58], [300, 52], [380, 30], [480, 0], [620, -30], [900, -40], [2500, -60], [2500, 2500], [-2500, 2500],
];
// The same for the far shore.
const FAR_SHORE = [
  [-2500, -420], [-1200, -330], [-700, -300], [-400, -262], [-200, -236], [-60, -214], [60, -204], [180, -186], [300, -150], [420, -130], [560, -135],
  [800, -140], [2500, -170], [2500, -2500], [-2500, -2500],
];

// The land's height at chosen places: [x, z, height, how many metres its edge
// takes to come up from the lake, grass (0 to 1), bare rock (0 to 1)].
const PLACES = [
  [0, 12, 7.2, 5, 0.2, 0.9], [0, 28, 7.6, 7, 0.35, 0.7], [-12, 9, 6.4, 5, 0.2, 0.9], [18, 9, 7.2, 5, 0.2, 0.9], [34, 12, 9.5, 5, 0.2, 0.9], [52, 26, 15, 5, 0.25, 0.85],
  [80, 36, 17, 5, 0.3, 0.8], [110, 34, 16, 5, 0.35, 0.7], [150, 55, 16.5, 6, 0.3, 0.6], [180, 60, 15, 6, 0.6, 0.35], [215, 66, 13, 8, 0.9, 0.12], [205, 92, 14.5, 8, 0.9, 0.12], [244, 72, 15, 7, 0.9, 0.12], [262, 92, 16.5, 9, 0.9, 0.12],
  [320, 90, 9, 20, 0.6, 0.2], [30, 45, 9, 6, 0.4, 0.6], [0, 60, 7.5, 6, 0.5, 0.4], [-30, 30, 4.4, 6, 0.5, 0.4], [-28, 2, 2.6, 6, 0.3, 0.8], [-30, -18, 2.4, 6, 0.5, 0.4],
  [-24, -40, 2.2, 7, 0.55, 0.3], [-40, -62, 2.7, 7, 0.6, 0.25], [-20, -75, 1.9, 7, 0.4, 0.5], [-60, -104, 9, 5, 0.45, 0.5], [-42, -103, 7.5, 5, 0.4, 0.5], [-90, -120, 13.5, 5, 0.4, 0.55], [-122, -128, 14, 5, 0.45, 0.5], [-66, -84, 5.5, 6, 0.5, 0.4],
  [-110, -70, 6, 8, 0.6, 0.3], [-80, -30, 3.6, 8, 0.65, 0.2], [-70, 10, 4.6, 8, 0.65, 0.2], [-110, 20, 8, 8, 0.5, 0.4], [-150, -60, 11, 8, 0.5, 0.4], [-170, -130, 14, 7, 0.4, 0.5],
  [-220, -60, 14, 9, 0.5, 0.4], [-52, 62, 4, 8, 0.45, 0.2], [-88, 78, 3.6, 8, 0.4, 0.15], [-134, 62, 17, 8, 0.4, 0.5], [-128, 104, 16, 8, 0.4, 0.5], [-92, 126, 13, 8, 0.5, 0.4],
  [-34, 104, 8, 8, 0.55, 0.3], [20, 100, 9.5, 8, 0.6, 0.3], [62, 90, 13.5, 8, 0.45, 0.5], [104, 108, 15, 8, 0.45, 0.4], [40, 160, 10, 8, 0.65, 0.2], [-20, 170, 9.5, 8, 0.6, 0.2],
  [-80, 190, 11, 8, 0.6, 0.2], [-140, 230, 13, 8, 0.5, 0.2], [-170, 345, 15, 8, 0.4, 0.1], [-60, 330, 14, 8, 0.6, 0.2], [100, 220, 13, 8, 0.6, 0.3], [160, 200, 14, 8, 0.6, 0.3],
  [300, 250, 12, 20, 0.6, 0.1], [-400, 100, 16, 12, 0.6, 0.3], [-300, 250, 16, 12, 0.6, 0.2], [600, 200, 7, 30, 0.6, 0.1], [900, 20, 5, 30, 0.6, 0.1], [-700, 100, 14, 20, 0.6, 0.2],
  [200, 700, 14, 20, 0.6, 0.1], [-500, 700, 18, 20, 0.6, 0.1], [1200, 700, 10, 30, 0.6, 0.1],
  // Over the lake: cut banks and a pale meadow up to the wall.
  [-60, -240, 3, 14, 0.7, 0.2], [60, -232, 2.4, 14, 0.7, 0.2], [-250, -285, 8, 9, 0.6, 0.3], [180, -220, 5, 9, 0.7, 0.3], [-450, -330, 9, 9, 0.7, 0.2], [0, -300, 8, 12, 0.75, 0.1],
  [120, -330, 6.5, 12, 0.8, 0.1], [320, -230, 6, 12, 0.8, 0.1], [600, -230, 6, 20, 0.7, 0.1], [0, -500, 12, 20, 0.8, 0], [-400, -560, 13, 20, 0.8, 0], [420, -520, 9, 20, 0.8, 0],
  [0, -900, 13, 20, 0.6, 0], [-900, -900, 14, 20, 0.6, 0], [900, -800, 9, 20, 0.6, 0], [0, -1400, 26, 20, 0.4, 0.2], [1200, -1500, 22, 20, 0.4, 0.2], [-1300, -1500, 30, 20, 0.4, 0.2],
];

// How far a place is from the pond's own rock underfoot, 0 on it.
function awayFromStart(pointX, pointZ) {
  const aside = Math.max(0, Math.abs(pointX) - 18.4);
  const back = Math.max(0, pointZ - 1.2, -4.4 - pointZ);
  return Math.hypot(aside, back);
}

// The height of the great rock one starts on (picture 02 of the waters): a broad
// dome with worn lips, high over the lake, that rounds off into the water.
function startRockAt(pointX, pointZ) {
  const swell = fractalNoise(pointX * 0.17 + 5, pointZ * 0.23 + 5, SEED + 70, 2);
  const part = swell * 7 - Math.floor(swell * 7);
  const lips = (Math.floor(swell * 7) + smoothStep(0.55, 1, part)) / 7;
  const top = 6.3 + 0.75 * lips - 0.0052 * pointX * pointX + Math.max(0, pointZ) * 0.05;
  const rim = 0.6 + (fractalNoise(pointX * 0.21 + 60, 3, SEED + 71, 2) - 0.5) * 2.2;
  const over = Math.max(0, rim - pointZ);
  return top - over * over * 0.3;
}

// Everything about a place on the land: { height, grass, bare }.
export function landAt(pointX, pointZ) {
  let weight = 0;
  let height = 0;
  let edge = 0;
  let grass = 0;
  let bare = 0;
  for (const place of PLACES) {
    const offX = place[0] - pointX;
    const offZ = place[1] - pointZ;
    const square = offX * offX + offZ * offZ + 30;
    const own = 1 / (square * square);
    weight += own;
    height += place[2] * own;
    edge += place[3] * own;
    grass += place[4] * own;
    bare += place[5] * own;
  }
  height /= weight;
  edge /= weight;
  grass /= weight;
  bare /= weight;
  const near = Math.hypot(pointX, pointZ);
  const swell = fractalNoise(pointX * 0.021 + 40, pointZ * 0.021 + 40, SEED, 3) - 0.5;
  const small = fractalNoise(pointX * 0.11 + 80, pointZ * 0.11 + 80, SEED + 1, 2) - 0.5;
  const calm = smoothStep(4, 60, near);
  height += swell * (1.4 + 4 * calm + Math.min(22, Math.max(0, near - 700) * 0.024)) + small * (0.5 + 1.1 * calm);
  // Steps, as sandstone breaks: the ground goes up in low treads.
  const tread = 2.4;
  const part = height / tread - Math.floor(height / tread);
  const stepped = (Math.floor(height / tread) + smoothStep(0.62, 0.98, part)) * tread;
  height += (stepped - height) * 0.62 * smoothStep(18, 50, near) * smoothStep(2.6, 5, height);
  height = shapeLand(pointX, pointZ, height, swell * 2.2 + small);
  // The shores wander, and the wide sheet of the lake lies between them.
  const wander = (fractalNoise(pointX * 0.06 + 15, pointZ * 0.06 + 15, SEED + 5, 3) - 0.5) * 9 * smoothStep(10, 40, awayFromStart(pointX, pointZ));
  const inside = Math.max(insideOf(NEAR_SHORE, pointX, pointZ), insideOf(FAR_SHORE, pointX, pointZ)) + wander;
  if (inside < 0) {
    height = LAKE_LEVEL - 0.3 + Math.max(-7, inside * 0.75);
  } else {
    // A steep edge, a little rounded at its lip.
    const share = Math.min(1, inside / edge);
    height = LAKE_LEVEL + (height - LAKE_LEVEL) * (0.12 + 0.88 * smoothStep(0, 1, Math.sqrt(share)));
  }
  // Underfoot lies one great worn rock that goes down into the lake.
  const away = awayFromStart(pointX, pointZ);
  if (away < 10) {
    const own = startRockAt(pointX, pointZ);
    const share = smoothStep(0.4, 10, away);
    height = own + (height - own) * share;
    if (pointZ < -4) {
      height = own;
    }
    grass *= 0.25 + 0.75 * share;
    bare = Math.max(bare, 1 - share * 0.5);
  }
  if (pointX > 130 && pointX < 230 && pointZ > 290 && pointZ < 360) {
    // Trodden soil before the cave's mouths.
    grass *= smoothStep(4, 15, CAVE.near(pointX, pointZ).away);
  }
  return { height, grass, bare };
}

// The grid lines along one axis: `cell` metres apart from `from` to `to`, and
// wider and wider outside that.
// `extra` lines lie closer, where one starts.
function linesFor(from, to, cell, growth, extra) {
  const lines = [];
  const count = Math.round((to - from) / cell);
  for (let index = 0; index <= count; index += 1) {
    lines.push(from + (to - from) * index / count);
  }
  let step = cell;
  while (lines[lines.length - 1] < LAND_REACH) {
    step *= growth;
    lines.push(Math.min(LAND_REACH, lines[lines.length - 1] + step));
  }
  step = cell;
  while (lines[0] > -LAND_REACH) {
    step *= growth;
    lines.unshift(Math.max(-LAND_REACH, lines[0] - step));
  }
  for (const line of extra) {
    lines.push(line);
  }
  lines.sort(function byPlace(first, second) {
    return first - second;
  });
  return new Float32Array(lines.filter(function isApart(line, index) {
    return index === 0 || line - lines[index - 1] > 0.05;
  }));
}

// Evenly spaced lines from `from` to `to`.
function closeLines(from, to, cell) {
  const lines = [];
  for (let line = from; line <= to; line += cell) {
    lines.push(line);
  }
  return lines;
}

// The last line at or before `value`.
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

// How fine the land is, by quality: [metres a cell, how fast
// they grow, metres a cell where one starts].
function cellFor(quality) {
  if (quality === "low") {
    return [11.5, 1.45, 3.8];
  }
  if (quality === "medium") {
    return [6.8, 1.36, 1.6];
  }
  return [4.4, 1.26, 1.2];
}

// Measures the land on a grid. Returns { heightAt(x, z) (exactly what is drawn), cell and hillCell (how wide its cells are, there and on the hill),
// lay(yard, shadeAt) (puts it down; shadeAt(x, z) gives how light it is) }.
export async function makeGround(quality, breathe) {
  const [cell, growth, close] = cellFor(quality);
  // All the way over the station hill, whose faces are steep: never too coarse there.
  let hillAcross = [];
  let hillBack = [];
  if (quality === "low") {
    hillAcross = closeLines(6, 228, cell);
    hillBack = closeLines(236, 312, cell);
  }
  const xs = linesFor(-150, 232, cell, growth, closeLines(-22, 22, close).concat(closeLines(-330, -160, cell * 1.9), hillAcross));
  const zs = linesFor(-146, 392, cell, growth, closeLines(-7, 8, close * 0.7).concat(closeLines(404, 440, cell * 2), hillBack));
  const columns = xs.length;
  const rows = zs.length;
  const heights = new Float32Array(columns * rows);
  const grasses = new Float32Array(columns * rows);
  const bares = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const found = landAt(xs[column], zs[row]);
      const index = row * columns + column;
      heights[index] = found.height;
      grasses[index] = found.grass;
      bares[index] = found.bare;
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
    const nearLeft = heights[first];
    const nearRight = heights[first + 1];
    const farLeft = heights[first + columns];
    const farRight = heights[first + columns + 1];
    if (across + back <= 1) {
      return nearLeft + (nearRight - nearLeft) * across + (farLeft - nearLeft) * back;
    }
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

  function lay(yard, shadeAt) {
    const cells = [];
    for (let row = 0; row < rows - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const first = row * columns + column;
        // What lies deep in the lake is never seen.
        if (Math.max(heights[first], heights[first + 1], heights[first + columns], heights[first + columns + 1]) < -3) {
          continue;
        }
        // The land ends round, under the hills, and not in a square.
        if (Math.hypot((xs[column] + xs[column + 1]) / 2, (zs[row] + zs[row + 1]) / 2) > 2240) {
          continue;
        }
        cells.push([yard.quarterOf((xs[column] + xs[column + 1]) / 2, (zs[row] + zs[row + 1]) / 2), first, first + 1, first + columns, first + columns + 1]);
      }
    }
    yard.grid(function cornerAt(index) {
      const column = index % columns;
      const row = Math.floor(index / columns);
      // Where the grid is wide a shadow would smear, so there is none.
      const gap = Math.max(xs[Math.min(columns - 1, column + 1)] - xs[column], zs[Math.min(rows - 1, row + 1)] - zs[row]);
      const light = 1 - (1 - shadeAt(xs[column], zs[row])) * (1 - smoothStep(8, 14, gap));
      // Paler and greener over the lake, browner on this side.
      const far = smoothStep(-150, -300, zs[row]);
      const tint = [light * (1 + 0.16 * far), light * (1 + 0.2 * far), light * (1 + 0.24 * far)];
      return { place: [xs[column], heights[index], zs[row]], normal: normalAt(column, row), look: { kind: KIND.ground, a: grasses[index], b: bares[index], tint } };
    }, cells);
  }

  // How wide its cells are on the station hill.
  let hillCell = cell;
  if (quality === "low") {
    hillCell = cell * 0.6;
  }
  return { heightAt, lay, cell, hillCell };
}

/* ------------------------------------------------------------------ */
/* Stacked sandstone                                                    */
/* ------------------------------------------------------------------ */

// Puts down one stack of flat beds. `stack`: { x, y, z, wide, deep, high, turn,
// beds, grass, dark, ground (to leave out what lies under it) }. Its top is added to `floors`, so that one can sit on it.
export function addStack(yard, random, sides, stack, floors) {
  const seed = random() * 90;
  // Never one tall block: high ones always lie in several beds.
  const beds = Math.max(stack.beds, Math.ceil(stack.high / 1.9));
  // The lowest land round the stack: beds that lie wholly under it are left out.
  let lowest = -Infinity;
  if (stack.ground !== undefined) {
    lowest = Infinity;
    for (let step = 0; step < 8; step += 1) {
      const angle = step / 8 * Math.PI * 2;
      lowest = Math.min(lowest, stack.ground.heightAt(stack.x + Math.cos(angle) * stack.wide, stack.z + Math.sin(angle) * stack.wide));
    }
  }
  yard.within([stack.x, stack.y, stack.z], [stack.turn, (random() - 0.5) * 0.12, (random() - 0.5) * 0.12], function build() {
    const thicks = [];
    let total = 0;
    for (let bed = 0; bed < beds; bed += 1) {
      const thick = 0.45 + random() * random() * 2;
      thicks.push(thick);
      total += thick;
    }
    // Where the corners sit round the stack: never evenly.
    const angles = [];
    for (let side = 0; side < sides; side += 1) {
      angles.push((side + (random() - 0.5) * 0.7) / sides * Math.PI * 2);
    }
    let level = 0;
    for (let bed = 0; bed < beds; bed += 1) {
      const thick = thicks[bed] / total * stack.high;
      const share = bed / Math.max(1, beds - 1);
      if (stack.y + level + thick * 1.3 + 0.12 * stack.wide < lowest) {
        level += thick;
        continue;
      }
      // Beds stick out or stand back by turns, and the upper ones draw in.
      let reach = (1 - 0.24 * share) * (0.78 + random() * 0.34);
      if (bed === beds - 1) {
        reach = Math.max(reach, 0.8);
      }
      const offX = (random() - 0.5) * 0.18 * stack.wide;
      const offZ = (random() - 0.5) * 0.18 * stack.deep;
      const outline = angles.map(function put(angle) {
        const rough = 0.42 + 1.2 * fractalNoise(Math.cos(angle) * 1.7 + seed + bed * 0.5, Math.sin(angle) * 1.7 + seed, SEED + 30, 3);
        return [Math.cos(angle) * stack.wide * reach * rough + offX, Math.sin(angle) * stack.deep * reach * rough + offZ];
      });
      // A bed's rim goes up and down, the same for its upper and lower edge.
      const wave = outline.map(function lift(place) {
        return (fractalNoise(place[0] * 0.5 + seed, place[1] * 0.5 + 7, SEED + 31, 2) - 0.5) * Math.min(1.2, thick * 1.1);
      });
      function ringAt(share2, height) {
        return outline.map(function out(place, index) {
          const chipped = share2 * (0.86 + 0.28 * fractalNoise(index * 0.9 + seed, height * 1.3 + 5, SEED + 32, 2));
          return [offX + (place[0] - offX) * chipped, height + wave[index], offZ + (place[1] - offZ) * chipped];
        });
      }
      const light = 1.0 + random() * 0.34;
      const look = { kind: KIND.rock, a: stack.grass, b: stack.dark, c: 1, tint: [light, light * 0.98, light * 0.95] };
      const under = { kind: KIND.rock, a: 0, b: Math.min(1, stack.dark + 0.7), c: 1, tint: [light, light, light] };
      // Broken edges: upright, sharp at the top, and only a little undercut.
      const rings = [ringAt(0.84, level - thick * 0.12), ringAt(1, level + thick * 0.2), ringAt(0.96 + random() * 0.05, level + thick * 0.94)];
      if (sides > 9) {
        rings.push(ringAt(0.82, level + thick * 1.03));
      }
      yard.loft(rings, look, { endCap: true, looks(ring) {
        if (ring === 0) {
          return under;
        }
        return null;
      } });
      if (bed > 0 && sides > 9) {
        yard.fan(rings[0], Object.assign({}, under, { c: 0.5 }));
      }
      level += thick;
    }
  });
  floors.push({ x: stack.x, z: stack.z, turn: stack.turn, halfWide: stack.wide * 0.66, halfDeep: stack.deep * 0.66, top: stack.y + stack.high, isRound: true });
}

// The place where the land really meets the lake near a corner of NEAR_SHORE's
// line, found by walking out to the lake (`outX`, `outZ`), or null.
function shoreNear(ground, pointX, pointZ, outX, outZ) {
  for (let step = -10; step <= 12; step += 0.8) {
    if (ground.heightAt(pointX + outX * step, pointZ + outZ * step) < LAKE_LEVEL + 0.1) {
      return [pointX + outX * step, pointZ + outZ * step];
    }
  }
  return null;
}

// The cliffs of the near shore: one worn face of beds that stand out and back,
// hang over at the top and run on for hundreds of metres (pictures 01 and 08).
async function addCliffs(yard, random, quality, ground, breathe) {
  let stride = 3.4;
  let rows = 9;
  if (quality === "high") {
    stride = 2.3;
    rows = 14;
  }
  if (quality === "low") {
    stride = 9;
    rows = 5;
  }
  const columns = [];
  for (let index = 4; index < NEAR_SHORE.length - 9; index += 1) {
    const from = NEAR_SHORE[index];
    const to = NEAR_SHORE[index + 1];
    if (from[0] === -20 && to[0] === 20) {
      columns.push(null);
      continue;
    }
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const outX = (to[1] - from[1]) / long;
    const outZ = -(to[0] - from[0]) / long;
    const count = Math.max(1, Math.round(long / stride));
    for (let step = 0; step < count; step += 1) {
      const pointX = from[0] + (to[0] - from[0]) * step / count;
      const pointZ = from[1] + (to[1] - from[1]) * step / count;
      const foot = shoreNear(ground, pointX, pointZ, outX, outZ);
      if (foot === null || awayFromStart(foot[0], foot[1]) < 4) {
        columns.push(null);
        continue;
      }
      columns.push({ foot, outX, outZ, top: ground.heightAt(foot[0] - outX * 3.4, foot[1] - outZ * 3.4) });
    }
  }
  // The way out turns softly round the corners of the line.
  const kept = columns.map(function smooth(column, index) {
    if (column === null) {
      return null;
    }
    let outX = 0;
    let outZ = 0;
    let top = 0;
    let count = 0;
    for (let near = Math.max(0, index - 2); near <= Math.min(columns.length - 1, index + 2); near += 1) {
      if (columns[near] !== null) {
        outX += columns[near].outX;
        outZ += columns[near].outZ;
        top += columns[near].top;
        count += 1;
      }
    }
    const length = Math.hypot(outX, outZ);
    return { foot: column.foot, outX: outX / length, outZ: outZ / length, top: top / count };
  });
  const chunk = 14;
  for (let start = 0; start < kept.length - 1; start += chunk) {
    let run = [];
    for (let index = start; index <= Math.min(kept.length - 1, start + chunk); index += 1) {
      if (kept[index] === null || kept[index].top < 1.3) {
        layCliff(yard, random, ground, run, rows);
        run = [];
      } else {
        const isEnd = index === 0 || index === kept.length - 1 || kept[index - 1] === null || kept[index + 1] === null || kept[index - 1].top < 1.3 || kept[index + 1].top < 1.3;
        run.push(Object.assign({ number: index * stride, isEnd }, kept[index]));
      }
    }
    layCliff(yard, random, ground, run, rows);
    await breathe();
  }
}

// One stretch of cliff from a run of columns (see addCliffs).
function layCliff(yard, random, ground, run, rows) {
  if (run.length < 2) {
    return;
  }
  const rings = [];
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows;
    rings.push(run.map(function put(column) {
      const along = column.number;
      const top = column.top + (fractalNoise(along * 0.13, 3, SEED + 41, 2) - 0.4) * 1.6;
      // Whole beds stand out or back; which, changes slowly along the shore.
      const bed = fractalNoise(row * 1.9 + 3, along * 0.045 + 20, SEED + 40, 2) - 0.5;
      const chips = fractalNoise(row * 3.1, along * 0.31, SEED + 42, 2) - 0.5;
      const size = Math.min(1, column.top / 9);
      let out = 1.6 * (1 - share) + bed * (2.4 + 5.4 * size) + chips * 1.9 + 1.7 * size * smoothStep(0.55, 0.95, share);
      let height = -1.8 + (top + 1.8) * (share + (fractalNoise(row * 2.3, along * 0.02, SEED + 43, 1) - 0.5) * 0.7 / rows);
      if (column.isEnd) {
        // The last of a stretch goes into the ground.
        out = -2 - 6.5 * share;
        height = Math.min(height, ground.heightAt(column.foot[0] + column.outX * out, column.foot[1] + column.outZ * out) - 0.5);
      }
      const pointX = column.foot[0] + column.outX * out;
      const pointZ = column.foot[1] + column.outZ * out;
      return [pointX, height, pointZ];
    }));
  }
  const light = 1.02 + random() * 0.12;
  const face = { kind: KIND.rock, a: 0.45, b: 0.05, tint: [light, light * 0.98, light * 0.96] };
  const under = { kind: KIND.rock, a: 0, b: 0.75, tint: [light, light, light] };
  yard.loft(rings, face, { isOpen: true, looks(row, step) {
    // Dark where the next bed hangs over.
    const lower = rings[row][step];
    const upper = rings[row + 1][step];
    const over = (upper[0] - lower[0]) * run[step].outX + (upper[2] - lower[2]) * run[step].outZ;
    if (over > 0.35 && row < rows - 1) {
      return under;
    }
    return null;
  } });
  // Its top is a worn slab, with grass in places, that goes under the land behind.
  const slab = [rings[rows]];
  for (const inland of [[3, 0.1], [6, 0.1], [9, -0.7]]) {
    slab.push(run.map(function put(column, step) {
      const pointX = column.foot[0] - column.outX * inland[0];
      const pointZ = column.foot[1] - column.outZ * inland[0];
      let height = ground.heightAt(pointX, pointZ) + inland[1];
      if (inland[0] < 4) {
        height = Math.max(height, rings[rows][step][1] - 1.1);
      }
      if (column.isEnd) {
        height = ground.heightAt(pointX, pointZ) - 0.8;
      }
      return [pointX, height, pointZ];
    }));
  }
  yard.loft(slab, { kind: KIND.rock, a: 0.62, b: 0.12, tint: [0.88, 0.87, 0.85] }, { isOpen: true });
}

// Where rock faces run inland: { way ([x, z] corners), wide, high (metres) }.
const ROCK_ROWS = [
  { way: [[-116, 44], [-130, 60], [-128, 80], [-122, 98], [-106, 114], [-86, 116]], wide: 6.5, high: 9 },
  { way: [[-40, 100], [-22, 92], [4, 86], [30, 84], [52, 78]], wide: 5, high: 5 },
];

// A smooth round boulder, sunk into the ground.
export function addBoulder(yard, sides, rows, place, size, turn, floors) {
  yard.within(place, [turn, 0, 0], function build() {
    const rings = [];
    for (let row = 0; row <= rows; row += 1) {
      const angle = -0.5 + row / rows * (Math.PI / 2 + 0.5);
      const ring = [];
      for (let side = 0; side < sides; side += 1) {
        const round = side / sides * Math.PI * 2;
        const flat = Math.max(0.03, Math.cos(angle));
        // Rough all round, and even at the very top, so that it does not pucker.
        const rough = 0.78 + 0.5 * fractalNoise(Math.cos(round) * flat * 0.9 + turn * 7, Math.sin(round) * flat * 0.9 + Math.sin(angle) * 1.3 + 5, SEED + 77, 2);
        ring.push([Math.cos(round) * flat * size[0] * rough, Math.pow(Math.max(0, Math.sin(angle) + 0.48), 0.8) * size[1] * (0.75 + 0.4 * rough) - size[1] * 0.45, Math.sin(round) * flat * size[2] * rough]);
      }
      rings.push(ring);
    }
    yard.loft(rings, { kind: KIND.rock, a: 0.12, b: 0, c: 0, tint: [1.14, 1.06, 0.98] });
  });
  if (size[0] < 0.8) {
    return;
  }
  floors.push({ x: place[0], z: place[2], turn, halfWide: size[0] * 0.75, halfDeep: size[2] * 0.75, top: place[1] + size[1] * 0.95, isRound: true });
}

// Lines the shore's cliffs with stacks, and strews single ones over the land.
// `isFree(x, z, reach)` says whether nothing else stands at a place.
export async function addRocks(yard, random, quality, ground, floors, isFree, breathe) {
  let spacing = 16.5;
  let sides = 9;
  let loose = 30;
  if (quality === "high") {
    spacing = 12;
    sides = 13;
    loose = 50;
  }
  if (quality === "low") {
    spacing = 19;
    sides = 8;
    loose = 8;
  }
  // How many beds a stack has at most.
  let most = 5;
  if (quality === "low") {
    most = 2;
  }
  await addCliffs(yard, random, quality, ground, breathe);
  // Along the near shore, from the left cliffs to the right ones.
  for (let index = 4; index < NEAR_SHORE.length - 9; index += 1) {
    const from = NEAR_SHORE[index];
    const to = NEAR_SHORE[index + 1];
    if (from[0] === -20 && to[0] === 20) {
      continue;
    }
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / spacing));
    for (let step = 0; step < count; step += 1) {
      const share = (step + random() * 0.8) / count;
      const wayX = (to[0] - from[0]) / long;
      const wayZ = (to[1] - from[1]) / long;
      // The land lies to the right of the way along the shore.
      const inland = 2 + random() * 4;
      const pointX = from[0] + (to[0] - from[0]) * share - wayZ * inland;
      const pointZ = from[1] + (to[1] - from[1]) * share + wayX * inland;
      const top = ground.heightAt(pointX - wayZ * 6, pointZ + wayX * 6);
      if (top < 1 || awayFromStart(pointX, pointZ) < 5) {
        continue;
      }
      const high = Math.max(1.4, (top + 1.6) * (0.42 + random() * 0.44));
      const wide = 4.4 + random() * 4.4 + high * 0.2;
      addStack(yard, random, sides, {
        ground,
        x: pointX, y: -1.4, z: pointZ, wide, deep: wide * (0.34 + random() * 0.26), high: high + 1.2, turn: Math.atan2(-wayZ, wayX) + (random() - 0.5) * 0.45,
        beds: Math.round(Math.min(most, 2 + high * 0.4)), grass: 0.4 + random() * 0.3, dark: random() * 0.2,
      }, floors);
    }
    await breathe();
  }
  // Rock faces inland: round the bowl (picture 09).
  for (const row of ROCK_ROWS) {
    for (let index = 0; index < row.way.length - 1; index += 1) {
      const from = row.way[index];
      const to = row.way[index + 1];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const count = Math.max(1, Math.round(long / Math.max(spacing * 0.9, row.wide * 1.35)));
      for (let step = 0; step < count; step += 1) {
        const share = (step + 0.2 + random() * 0.6) / count;
        const pointX = from[0] + (to[0] - from[0]) * share + (random() - 0.5) * 3;
        const pointZ = from[1] + (to[1] - from[1]) * share + (random() - 0.5) * 3;
        const wide = row.wide * (1.05 + random() * 0.6);
        const high = row.high * (0.65 + random() * 0.6);
        addStack(yard, random, sides, {
          ground,
          x: pointX, y: ground.heightAt(pointX, pointZ) - high * 0.42, z: pointZ, wide, deep: wide * (0.45 + random() * 0.35), high, turn: -Math.atan2(to[1] - from[1], to[0] - from[0]) + (random() - 0.5) * 0.6,
          beds: Math.min(most + 1, 4 + Math.floor(random() * 3)), grass: 0.45 + random() * 0.4, dark: 0.05 + random() * 0.3,
        }, floors);
      }
    }
    await breathe();
  }
  // Smooth worn boulders inland, in twos and threes, some beside a low table of
  // broken beds.
  let round = 11;
  if (quality === "high") {
    round = 15;
  }
  if (quality === "low") {
    round = 7;
  }
  let placed = 0;
  for (let attempt = 0; attempt < loose * 9 && placed < loose; attempt += 1) {
    const pointX = -190 + random() * 440;
    const pointZ = -120 + random() * 330;
    const height = ground.heightAt(pointX, pointZ);
    if (height < 1.2 || awayFromStart(pointX, pointZ) < 11 || !isFree(pointX, pointZ, 6)) {
      continue;
    }
    if (placed % 3 === 0) {
      const wide = 4 + random() * 4;
      const high = 1.2 + random() * 1.5;
      addStack(yard, random, sides, {
        ground,
        x: pointX, y: height - high * 0.4 - 0.2, z: pointZ, wide, deep: wide * (0.45 + random() * 0.4), high: high * 1.4, turn: random() * 6.28,
        beds: Math.min(most, 3), grass: 0.4 + random() * 0.3, dark: random() * 0.2,
      }, floors);
      placed += 1;
    }
    const twins = 1 + Math.floor(random() * 2.6);
    for (let twin = 0; twin < twins; twin += 1) {
      const angle = random() * 6.28;
      const wide = (1.1 + random() * 2.6) * (1 - twin * 0.22);
      const besideX = pointX + Math.cos(angle) * (4.4 + random() * 3);
      const besideZ = pointZ + Math.sin(angle) * (4.4 + random() * 3);
      if (isFree(besideX, besideZ, wide)) {
        addBoulder(yard, round, Math.max(3, Math.round(round * 0.4)), [besideX, ground.heightAt(besideX, besideZ) - 0.15, besideZ], [wide, wide * (0.42 + random() * 0.24), wide * (0.62 + random() * 0.3)], random() * 6.28, floors);
      }
    }
    placed += 1;
    if (placed % 6 === 0) {
      await breathe();
    }
  }
  // Small stones lie about in handfuls.
  for (let index = 0; index < loose * 2.6; index += 1) {
    const pointX = -240 + random() * 420;
    const pointZ = -90 + random() * 310;
    const height = ground.heightAt(pointX, pointZ);
    if (height < 1.2 || awayFromStart(pointX, pointZ) < 7 || !isFree(pointX, pointZ, 1)) {
      continue;
    }
    for (let stone = 0; stone < 3; stone += 1) {
      const wide = 0.16 + random() * random() * 0.6;
      const besideX = pointX + (random() - 0.5) * 3;
      const besideZ = pointZ + (random() - 0.5) * 3;
      addBoulder(yard, 5, 2, [besideX, ground.heightAt(besideX, besideZ) - 0.04, besideZ], [wide, wide * 0.7, wide * 0.8], random() * 6.28, floors);
    }
  }
}

/* ------------------------------------------------------------------ */
/* The end of the land                                                  */
/* ------------------------------------------------------------------ */

// The hills all round the horizon: brown and low, and on the right of the wall
// the sand-orange mountain.
export function addMountains(yard, quality) {
  let columns = 72;
  if (quality === "low") {
    columns = 32;
  }
  const rings = [];
  const shares = [0, 0.3, 0.62, 0.86, 1, 0.8, 0];
  for (let step = 0; step < shares.length; step += 1) {
    rings.push([]);
  }
  const peaks = [[0.36, 0.2, 360], [0.05, 0.16, 230], [0.7, 0.14, 210], [-0.5, 0.3, 170], [2.6, 0.5, 130], [3.7, 0.4, 150], [-1.3, 0.4, 120]];
  for (let column = 0; column < columns; column += 1) {
    const angle = (column / columns) * Math.PI * 2;
    // 0 is right, a quarter turn is front.
    let high = 60;
    for (const peak of peaks) {
      const off = Math.atan2(Math.sin(angle - peak[0]), Math.cos(angle - peak[0]));
      high += peak[2] * Math.exp(-(off * off) / (peak[1] * peak[1]));
    }
    shares.forEach(function rise(share, step) {
      const rough = fractalNoise(Math.cos(angle) * 16 + step * 0.7 + 30, Math.sin(angle) * 16 + 30, SEED + 60, 4);
      const out = 1750 + step * 100 + (rough - 0.5) * 190;
      rings[step].push([Math.cos(angle) * out, share * high * (0.55 + 0.9 * rough) - 20 * (1 - share), -Math.sin(angle) * out]);
    });
  }
  const brown = { kind: KIND.far, a: 0.7, tint: [0.3, 0.235, 0.175] };
  const sand = [0.84, 0.47, 0.26];
  yard.loft(rings, brown, { looks(ring, step) {
    // Sandy round the orange mountain, and browner little by little beside it.
    const angle = (step / columns) * Math.PI * 2;
    const off = Math.abs(Math.atan2(Math.sin(angle - 0.36), Math.cos(angle - 0.36)));
    const rough = fractalNoise(step * 0.7, ring * 0.9 + 4, SEED + 61, 2) - 0.5;
    const share = smoothStep(1.1, 0.36, off + rough * 0.5);
    if (share <= 0) {
      return null;
    }
    return { kind: KIND.far, a: 0.7 - 0.1 * share, tint: brown.tint.map(function mix(value, channel) {
      return value + (sand[channel] - value) * share;
    }) };
  } });
}

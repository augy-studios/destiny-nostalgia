// Explore: the white cliffs that close the Valley, in Eternity, all the way round,
// the bare plain on top of them, the land and the lake's bed between them, and the
// great loose rocks: the boulder across the water, the needle peak and the leaning
// wedges by the gap, the stones round the grey tower, ledges and rubble.
//
// The cliffs are one closed sheet. It climbs from the foot over the broken edge
// and out over the plain, and falls away far outside, so there is no gap to see
// through and nothing is hollow. Its face is broken into tall leaning stones with
// deep cracks between them, each with a few flat sides.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { KINDS, addBoulder, addRock, addShard, toLengthOne } from "./valley-eternity-around-shapes.js";
import { CLIFF_FOOT, DYE_HEIGHT, FLOOR, LAKE_LEVEL, MIDDLE, SLAB, insideOutline, landHeightAt } from "./valley-eternity-around-plan.js";

// How far out the plain ends, and how deep its outer side falls.
const PLAIN_END = 330;
const PLAIN_DEPTH = -78;

// The dyes, as they look on the rock.
const VIOLET = [0.30, 0.34, 0.80];
const BLUE = [0.24, 0.42, 0.86];
const TEAL = [0.33, 0.66, 0.70];
const MINT = [0.55, 0.88, 0.80];
const PINK = [0.78, 0.60, 0.86];
const YELLOW = [0.86, 0.88, 0.62];

// Where they ran down: [x, z of the foot, half as wide, from this height, to that one,
// colour, strength]. The great wall on the right has most of them.
const STAINS = [
  [34, -131, 1.6, 0, 30, VIOLET, 0.7], [38, -128, 1.9, 2, 42, PINK, 0.5], [42, -124, 1.4, 0, 20, TEAL, 0.5],
  [50, -114, 2.6, 4, 50, TEAL, 1.1], [53, -110, 2.3, 14, 62, VIOLET, 1.1], [54.5, -107, 1.5, 24, 66, PINK, 0.45], [56, -103, 1.7, 2, 36, YELLOW, 0.28],
  [59, -96, 5, 0, 26, TEAL, 0.62], [61, -91, 1.6, 6, 36, BLUE, 0.6], [65, -77, 2.8, 4, 48, TEAL, 0.95], [66.5, -72, 1.9, 0, 30, MINT, 0.9], [67.5, -67, 1.8, 30, 74, PINK, 0.75], [68, -62, 2.4, 0, 60, BLUE, 0.6],
  [69.5, -52, 3.4, 0, 34, PINK, 0.8], [70, -46, 2.1, 0, 40, VIOLET, 0.8], [69, -36, 3, 0, 26, MINT, 0.7], [68, -24, 2.4, 6, 44, TEAL, 0.6], [66, -13, 2, 0, 30, VIOLET, 0.5],
  [20, -138, 1.5, 0, 26, TEAL, 0.45], [12, -139, 1.2, 0, 20, VIOLET, 0.4], [-20, -133, 2.6, 0, 16, VIOLET, 0.8], [-25, -131, 2.4, 0, 14, TEAL, 0.7], [-58, -118, 2.6, 0, 22, VIOLET, 0.7], [-66, -113, 2, 0, 20, PINK, 0.4],
];

// Stains on the land: [x, z, reach, colour, strength]. The mint green pool of dye on
// the slope under the wall, and what spilled beside it.
const SPILLS = [
  [55, -62, 11, MINT, 0.62], [50, -51, 8, MINT, 0.45], [58, -46, 8, PINK, 0.55], [48, -70, 7, TEAL, 0.4], [42, -58, 6, PINK, 0.3], [60, -30, 9, MINT, 0.4], [54, -24, 7, VIOLET, 0.32],
  [47, -88, 8, PINK, 0.42], [40, -98, 7, TEAL, 0.3], [32, -112, 8, VIOLET, 0.35], [44, -38, 7, PINK, 0.32], [36, -70, 6, MINT, 0.28], [-28, -112, 7, VIOLET, 0.36],
];

/* ------------------------------------------------------------------ */
/* Broken stone                                                         */
/* ------------------------------------------------------------------ */

// A number from 0 to 1 for a cell of broken stone, the same every time.
function numberFor(column, row, which) {
  const mixed = Math.sin(column * 127.1 + row * 311.7 + which * 74.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}

const stone = { edge: 0, across: 0, up: 0, column: 0, row: 0 };

// Finds the stone a place lies on (places in stones): how far it is from the crack
// round it, where on it the place is, and which stone it is. `around` is after how
// many columns the pattern joins up with itself.
function findStone(across, up, around) {
  const firstColumn = Math.floor(across);
  const firstRow = Math.floor(up);
  let nearest = 9;
  let second = 9;
  for (let stepUp = -1; stepUp <= 1; stepUp += 1) {
    for (let step = -1; step <= 1; step += 1) {
      const column = (((firstColumn + step) % around) + around) % around;
      const row = firstRow + stepUp;
      const offAcross = across - (firstColumn + step + 0.14 + 0.72 * numberFor(column, row, 1));
      const offUp = up - (row + 0.14 + 0.72 * numberFor(column, row, 2));
      const away = offAcross * offAcross + offUp * offUp;
      if (away < nearest) {
        second = nearest;
        nearest = away;
        stone.across = offAcross;
        stone.up = offUp;
        stone.column = column;
        stone.row = row;
      } else if (away < second) {
        second = away;
      }
    }
  }
  stone.edge = Math.sqrt(second) - Math.sqrt(nearest);
}

// How far one stone of the cliff stands out at the place findStone() was asked for,
// 0 to about 1: the lowest of a few leaning flat sides, so it has edges.
function standOut() {
  const { across, up, column, row } = stone;
  const own = numberFor(column, row, 3);
  const lean = numberFor(column, row, 4) - 0.5;
  const left = 0.98 + across * (0.9 + lean) - up * 0.1;
  const right = 0.98 - across * (0.9 - lean) + up * 0.14;
  const front = 0.62 + 0.3 * own + up * (0.5 * numberFor(column, row, 5) - 0.38);
  const top = 1.15 - up * 1.35;
  return Math.min(left, right, front, top) * (0.62 + 0.5 * own);
}

/* ------------------------------------------------------------------ */
/* The cliffs                                                           */
/* ------------------------------------------------------------------ */

// A smooth closed line through CLIFF_FOOT in even steps: rows of { x, z, high,
// outX, outZ (the way out of the valley), along (metres from the start) }.
function walkFoot(step) {
  const dense = [];
  const count = CLIFF_FOOT.length;
  for (let index = 0; index < count; index += 1) {
    const rows = [-1, 0, 1, 2].map((shift) => { return CLIFF_FOOT[(index + shift + count) % count]; });
    for (let part = 0; part < 12; part += 1) {
      const share = part / 12;
      dense.push([0, 1, 2].map((axis) => {
        const [before, from, to, after] = rows.map((row) => { return row[axis]; });
        return from + 0.5 * share * (to - before + share * (2 * before - 5 * from + 4 * to - after + share * (3 * from - before - 3 * to + after)));
      }));
    }
  }
  const lengths = [0];
  for (let index = 0; index < dense.length; index += 1) {
    const next = dense[(index + 1) % dense.length];
    lengths.push(lengths[index] + Math.hypot(next[0] - dense[index][0], next[1] - dense[index][1]));
  }
  const whole = lengths[dense.length];
  const columns = Math.round(whole / step);
  const line = [];
  let at = 0;
  for (let column = 0; column < columns; column += 1) {
    const along = (whole * column) / columns;
    while (lengths[at + 1] < along) {
      at += 1;
    }
    const share = (along - lengths[at]) / (lengths[at + 1] - lengths[at]);
    const from = dense[at];
    const to = dense[(at + 1) % dense.length];
    line.push({ x: from[0] + (to[0] - from[0]) * share, z: from[1] + (to[1] - from[1]) * share, high: from[2] + (to[2] - from[2]) * share, outX: 0, outZ: 0, along });
  }
  // The way out is taken over a few metres, so that it turns softly.
  const reach = Math.max(1, Math.round(7 / step));
  for (let column = 0; column < columns; column += 1) {
    const before = line[(column - reach + columns) % columns];
    const after = line[(column + reach) % columns];
    const long = Math.hypot(after.x - before.x, after.z - before.z);
    line[column].outX = (after.z - before.z) / long;
    line[column].outZ = -(after.x - before.x) / long;
  }
  return { line, whole };
}

// Paints the dyes on the walls: across, once round the valley as seen from its
// middle, and upward the height. Red, green and blue are the colour, alpha how much.
export function drawDyes(THREE) {
  const wide = 1024;
  const tall = 64;
  const bytes = new Uint8Array(wide * tall * 4);
  const strengths = new Float32Array(wide * tall);
  for (const [x, z, half, from, to, colour, strength] of STAINS) {
    const away = Math.hypot(x - MIDDLE[0], z - MIDDLE[1]);
    const middle = (Math.atan2(x - MIDDLE[0], z - MIDDLE[1]) / (Math.PI * 2) + 0.5) * wide;
    const reach = (half * 1.35 * wide) / (away * Math.PI * 2);
    for (let row = 0; row < tall; row += 1) {
      const height = ((row + 0.5) / tall) * DYE_HEIGHT;
      const upright = smoothStep(from - 5, from + 3, height) * smoothStep(to + 6, to - 10, height);
      for (let step = -Math.ceil(reach * 3); step <= reach * 3; step += 1) {
        const column = (Math.round(middle) + step + wide) % wide;
        const cover = strength * upright * Math.exp(-(step * step) / (reach * reach * 1.4));
        const spot = row * wide + column;
        const total = strengths[spot] + cover;
        if (cover < 0.004) {
          continue;
        }
        for (let channel = 0; channel < 3; channel += 1) {
          const before = bytes[spot * 4 + channel];
          bytes[spot * 4 + channel] = Math.round(before + (colour[channel] * 255 - before) * (cover / total));
        }
        strengths[spot] = total;
        bytes[spot * 4 + 3] = Math.round(Math.min(1, total) * 255);
      }
    }
  }
  // The colour goes on a little where there is no dye, or its edges would be dark.
  for (let row = 0; row < tall; row += 1) {
    for (let round = 0; round < 2; round += 1) {
      for (let column = 0; column < wide; column += 1) {
        const spot = row * wide + column;
        const before = row * wide + ((column + wide - 1) % wide);
        if (strengths[spot] === 0) {
          bytes.copyWithin(spot * 4, before * 4, before * 4 + 3);
        }
      }
    }
  }
  const picture = new THREE.CanvasTexture({ data: bytes, width: wide, height: tall });
  picture.isDataTexture = true;
  picture.flipY = false;
  picture.wrapS = THREE.RepeatWrapping;
  picture.minFilter = THREE.LinearFilter;
  picture.generateMipmaps = false;
  picture.needsUpdate = true;
  return picture;
}

// How high the plain is at a place, without its cracks.
function plainAt(pointX, pointZ, edgeHeight, share) {
  const swell = 13 * (fractalNoise(pointX * 0.013, pointZ * 0.013, 311, 3) - 0.5);
  const goal = 37 + swell + 10 * smoothStep(-60, -190, pointZ);
  return edgeHeight + (goal - edgeHeight) * smoothStep(0, 0.9, share) + 1.6 * (fractalNoise(pointX * 0.07, pointZ * 0.07, 313, 3) - 0.5);
}

// Adds the closed sheet: the cliffs to the heap `heap`, and the plain on top, which
// the lake never shows, to `plainHeap`.
export async function addCliffs(heap, plainHeap, quality, breathe) {
  const step = countFor(quality, 1.7, 3, 4.4);
  const { line, whole } = walkFoot(step);
  const faceRows = countFor(quality, 24, 10, 8);
  const plainShares = countFor(quality, [0.03, 0.07, 0.12, 0.18, 0.25, 0.33, 0.42, 0.52, 0.64, 0.77, 0.9, 1], [0.04, 0.1, 0.18, 0.28, 0.4, 0.55, 0.74, 1], [0.06, 0.18, 0.4, 1]);
  const columns = line.length;
  const bigAround = Math.round(whole / 12);
  const smallAround = Math.round(whole / 5.2);
  // The sheet as a grid of places first: columns round, rows upward and outward.
  const grid = [];
  const cracks = [];
  const angles = [];
  for (let column = 0; column < columns; column += 1) {
    const spot = line[column];
    const share = spot.along / whole;
    const rowPlaces = [];
    const rowCracks = [];
    const foot = landHeightAt(spot.x, spot.z) - 2.5;
    // Every tall stone ends at a height of its own, which breaks the skyline.
    findStone(share * bigAround, 40.5, bigAround);
    const knob = numberFor(stone.column, 7, 6) - 0.5;
    findStone(share * smallAround, 90.5, smallAround);
    const smallKnob = numberFor(stone.column, 8, 6) - 0.5;
    const tall = (spot.high - foot) * (1 + 0.2 * knob + 0.07 * smallKnob);
    // Low cliffs lie back like heaps of boulders, high ones stand sheer.
    const slack = 9 * smoothStep(40, 24, spot.high) + 3;
    for (let row = 0; row <= faceRows; row += 1) {
      const up = row / faceRows;
      const height = foot + tall * up;
      const bend = (fractalNoise(spot.along * 0.05, height * 0.05, 211, 2) - 0.5) * 9;
      findStone(share * bigAround + bend / 12 + height * 0.012, height / 26 + 0.25 * Math.sin(spot.along * 0.09), bigAround);
      let out = 8.6 * standOut() - 4.4 * smoothStep(0.17, 0, stone.edge);
      let crack = smoothStep(-0.03, 0.16, stone.edge);
      findStone(share * smallAround + bend / 6, height / 12 + 3, smallAround);
      out += 1.5 * standOut() - 1.1 * smoothStep(0.2, 0, stone.edge);
      crack *= 0.5 + 0.5 * smoothStep(-0.02, 0.24, stone.edge);
      out += 0.7 * (fractalNoise(spot.along * 0.3, height * 0.22, 217, 3) - 0.5);
      // It leans back, most near the top, where the edge is worn round.
      const back = slack * up * up + 0.16 * tall * up + 5.5 * smoothStep(0.86, 1, up) * smoothStep(0.86, 1, up) - out * (1 - 0.5 * smoothStep(0.9, 1, up)) + 4.2;
      rowPlaces.push([spot.x + spot.outX * back, height, spot.z + spot.outZ * back]);
      rowCracks.push(crack);
    }
    const edge = rowPlaces[faceRows];
    // Which way the edge lies from the middle, counted on without a jump.
    let angle = Math.atan2(edge[0] - MIDDLE[0], edge[2] - MIDDLE[1]);
    if (column > 0) {
      angle += Math.PI * 2 * Math.round((angles[column - 1] - angle) / (Math.PI * 2));
    }
    angles.push(angle);
    grid.push(rowPlaces);
    cracks.push(rowCracks);
    if (column % 12 === 0) {
      await breathe();
    }
  }
  // Out on the plain the columns go apart evenly, in their order, even where the edge
  // turns back on itself; or it would lie in folds.
  let sense = 1;
  if (angles[columns - 1] < angles[0]) {
    sense = -1;
  }
  const evenAngles = angles.slice().sort((one, other) => { return (one - other) * sense; });
  // How far out the edge lies, over some twenty metres of it.
  const edgeAways = grid.map((places) => { return Math.hypot(places[faceRows][0] - MIDDLE[0], places[faceRows][2] - MIDDLE[1]); });
  const around = Math.round(11 / step);
  const evenAways = edgeAways.map((unused, column) => {
    let total = 0;
    for (let shift = -around; shift <= around; shift += 1) {
      total += edgeAways[(column + shift + columns) % columns];
    }
    return total / (around * 2 + 1);
  });
  for (let column = 0; column < columns; column += 1) {
    const spot = line[column];
    const share = spot.along / whole;
    const rowPlaces = grid[column];
    const rowCracks = cracks[column];
    const edge = rowPlaces[faceRows];
    const angle = evenAngles[column];
    const end = PLAIN_END + 34 * (fractalNoise(Math.cos(angle) * 2.2 + 5, Math.sin(angle) * 2.2 + 5, 401, 3) - 0.5) + 7 * (numberFor(Math.floor(share * 70), 1, 9) - 0.5);
    for (const plainShare of plainShares) {
      const edgeAway = edgeAways[column] + (evenAways[column] - edgeAways[column]) * smoothStep(0, 0.3, plainShare);
      const away = edgeAway + (end - edgeAway) * plainShare;
      const turn = angles[column] + (angle - angles[column]) * smoothStep(0, 0.3, plainShare);
      const pointX = MIDDLE[0] + Math.sin(turn) * away;
      const pointZ = MIDDLE[1] + Math.cos(turn) * away;
      // Away from the edge every stone's own height is soon forgotten, or it would run
      // out over the whole plain as a furrow.
      const edgeHeight = edge[1] + (spot.high - edge[1]) * smoothStep(0, 0.09, plainShare);
      let height = plainAt(pointX, pointZ, edgeHeight, plainShare);
      // Deep cracks cut the white ground into blocks.
      findStone(pointX / 17 + 300, pointZ / 17 + 300, 100000);
      const open = smoothStep(0.13, 0.02, stone.edge);
      height += 1.6 * (numberFor(stone.column, stone.row, 3) - 0.5) - 1.3 * open;
      rowPlaces.push([pointX, height, pointZ]);
      rowCracks.push(1 - 0.75 * open);
    }
    const rim = rowPlaces[rowPlaces.length - 1];
    for (const [further, fall] of [[3, 0.16], [6, 0.5], [18, 1]]) {
      const away = end + further + 5 * (numberFor(Math.floor(share * 110), fall * 10, 4) - 0.5);
      rowPlaces.push([MIDDLE[0] + Math.sin(angle) * away, rim[1] + (PLAIN_DEPTH - rim[1]) * fall, MIDDLE[1] + Math.cos(angle) * away]);
      rowCracks.push(0.7);
    }
    if (column % 12 === 0) {
      await breathe();
    }
  }
  const { facings, turned } = findFacings(grid);
  layCliffs(heap, grid, cracks, { facings, turned, fromRow: 0, toRow: faceRows + 1 });
  layCliffs(plainHeap, grid, cracks, { facings, turned, fromRow: faceRows + 1, toRow: grid[0].length - 1 });
  closeUnderside(plainHeap, grid);
  await breathe();
  return line;
}

// Closes the land from below, for whoever flies in under its edge.
function closeUnderside(heap, grid) {
  const lowest = grid[0].length - 1;
  heap.choose(MIDDLE[0], MIDDLE[1]);
  heap.setCasting(false);
  const middle = heap.add([MIDDLE[0], PLAIN_DEPTH, MIDDLE[1]], [0, -1, 0], null, 0.5, KINDS.wornRock, 0);
  const rim = grid.map((places) => { return heap.add(places[lowest], [0, -1, 0], null, 0.5, KINDS.wornRock, 0); });
  rim.forEach((corner, index) => {
    heap.triangle(middle, corner, rim[(index + 1) % rim.length]);
  });
  heap.setCasting(true);
}

// Works out which way every place of the sheet faces: { facings, turned }, where
// `turned` is -1 if all of them have to be turned round.
function findFacings(grid) {
  const columns = grid.length;
  const rows = grid[0].length;
  const facings = grid.map((places, column) => {
    const before = grid[(column - 1 + columns) % columns];
    const after = grid[(column + 1) % columns];
    return places.map((place, row) => {
      const under = places[Math.max(0, row - 1)];
      const over = places[Math.min(rows - 1, row + 1)];
      const across = [after[row][0] - before[row][0], after[row][1] - before[row][1], after[row][2] - before[row][2]];
      const upward = [over[0] - under[0], over[1] - under[1], over[2] - under[2]];
      return toLengthOne([upward[1] * across[2] - upward[2] * across[1], upward[2] * across[0] - upward[0] * across[2], upward[0] * across[1] - upward[1] * across[0]]);
    });
  });
  // On flat ground they must point up: turn them all if they don't.
  let turned = 1;
  if (facings[0][rows - 5][1] < 0) {
    turned = -1;
  }
  return { facings, turned };
}

// Puts the sheet in the heap from one row to another, in pieces that share a column
// with the next.
function layCliffs(heap, grid, cracks, { facings, turned, fromRow, toRow }) {
  const columns = grid.length;
  const PIECE = Math.ceil(columns / 24);
  for (let start = 0; start < columns; start += PIECE) {
    const end = Math.min(columns, start + PIECE);
    const middle = grid[Math.floor((start + end) / 2) % columns][0];
    heap.choose(middle[0], middle[2]);
    const numbers = [];
    for (let column = start; column <= end; column += 1) {
      const own = column % columns;
      numbers.push(grid[own].slice(fromRow, toRow + 1).map((place, index) => {
        const row = fromRow + index;
        const facing = facings[own][row].map((value) => { return value * turned; });
        return heap.add(place, facing, null, 0.3 + 0.7 * cracks[own][row], KINDS.rock, 0);
      }));
    }
    for (let column = 0; column < numbers.length - 1; column += 1) {
      for (let row = 0; row < toRow - fromRow; row += 1) {
        const here = numbers[column][row];
        const next = numbers[column + 1][row];
        const over = numbers[column][row + 1];
        const beside = numbers[column + 1][row + 1];
        heap.triangle(here, next, over);
        heap.triangle(next, beside, over);
      }
    }
  }
}

// Stands great boulders and splinters of rock against the cliffs, side by side and
// over each other, up to the edge and beyond it. They are what one sees of the
// cliffs; the sheet behind them closes the gaps. Round the wreck and on the great
// wall the rock is worn into round lumps, by the gap behind the slab it is broken
// flat and sharp. `line` is what addCliffs() gave.
export async function addSplinters(heap, random, quality, line, breathe) {
  const parts = countFor(quality, 2, 2, 1);
  const wide = countFor(quality, 7.2, 9.2, 13.2);
  const net = countFor(quality, [10, 8], [6, 6], [5, 4]);
  const whole = line.length;
  const step = line[1].along - line[0].along;
  const columns = Math.round((whole * step) / wide);
  for (let column = 0; column < columns; column += 1) {
    let up = -2;
    let row = 0;
    while (row < 12) {
      const spot = line[Math.round(((column + 0.5 * (row % 2) + random() * 0.5) / columns) * whole) % whole];
      // In front of the planet the ridge is a smooth white slope.
      const isLow = spot.z < -112 && spot.x > -52 && spot.x < 12;
      if (up > spot.high - 3 || (isLow && up > spot.high * 0.2)) {
        break;
      }
      // Tall ones low down, broken ones near the edge.
      let tall = Math.min(8 + random() * 11, 5 + (spot.high - up) * 0.55);
      if (isLow) {
        tall *= 0.62;
      }
      const share = Math.min(1, Math.max(0, (up + tall * 0.6) / spot.high));
      const slack = 9 * smoothStep(40, 24, spot.high) + 3;
      const back = slack * share * share + 0.16 * spot.high * share + 1.4 + random() * 2.6;
      const broad = wide * (0.5 + random() * 0.62) * (1 + 0.4 * smoothStep(48, 72, spot.high));
      const slant = Math.sign(random() - 0.5) * (0.35 + random() * 1.1);
      let pieces = parts;
      if (row > 1) {
        pieces = Math.max(1, parts - 1);
      }
      if (random() < 0.94 - 0.68 * smoothStep(-6, 22, spot.z)) {
        // It leans on the wall behind it.
        const stand = tall * (0.86 + random() * 0.3);
        addBoulder(heap, random, {
          at: [spot.x + spot.outX * (back + 1.2), landHeightAt(spot.x, spot.z) + up + tall * 0.55, spot.z + spot.outZ * (back + 1.2)],
          size: [broad * 1.08, stand * 1.02, 6.4 + random() * 3],
          turn: Math.atan2(-spot.outX, -spot.outZ) + random() * 0.5 - 0.25,
          lean: [random() * 0.34 - 0.17, -0.05 - random() * 0.2],
          across: net[0], upward: net[1], isClosed: up + stand * 1.6 > spot.high,
        });
        up += tall * (1 + random() * 0.3);
        row += 1;
        continue;
      }
      addShard(heap, random, {
        at: [spot.x + spot.outX * back, landHeightAt(spot.x, spot.z) + up + tall * 0.55, spot.z + spot.outZ * back],
        size: [broad, tall * 1.12, 5.5 + random() * 3],
        turn: Math.atan2(-spot.outX, -spot.outZ) + random() * 0.56 - 0.28,
        lean: [random() * 0.56 - 0.28, -0.06 - random() * 0.24],
        cuts: [[slant, 1, 0.5, 0.62 + random() * 0.2], [0.8 + random() * 0.3, 0.1 + random() * 0.5, 0.62, 0.72 + random() * 0.24], [-0.8 - random() * 0.3, 0.1 + random() * 0.5, 0.62, 0.72 + random() * 0.24], [slant * 0.4, 0.3 + random() * 0.6, 1, 0.8 + random() * 0.16]],
        chips: 5, crooked: 0.6, parts: pieces, backShade: 0.75,
      });
      up += tall * (1.1 + random() * 0.3);
      row += 1;
    }
    if (column % 6 === 0) {
      await breathe();
    }
  }
}

/* ------------------------------------------------------------------ */
/* The land                                                             */
/* ------------------------------------------------------------------ */

// Even lines of the land's grid, closer together round the slab and the wreck.
function gridLines(from, to, cell, closeFrom, closeTo) {
  const lines = [from];
  while (lines[lines.length - 1] < to) {
    const last = lines[lines.length - 1];
    let wide = cell * 1.35;
    if (last > closeFrom && last < closeTo) {
      wide = cell;
    }
    lines.push(last + wide);
  }
  return lines;
}

// Makes the land and the lake's bed: a grid of heights as far as the cliffs' foot.
// Returns { heightAt(x, z) (just what is drawn), addTo(heap) }.
export async function makeLand(quality, breathe) {
  const cell = countFor(quality, 1.2, 2.3, 3.4);
  const columnPlaces = gridLines(-96, 84, cell, -48, 40);
  const rowPlaces = gridLines(-150, 116, cell, -112, 22);
  const heights = new Float32Array(columnPlaces.length * rowPlaces.length);
  const inside = new Float32Array(columnPlaces.length * rowPlaces.length);
  for (let row = 0; row < rowPlaces.length; row += 1) {
    for (let column = 0; column < columnPlaces.length; column += 1) {
      const index = row * columnPlaces.length + column;
      inside[index] = insideOutline(CLIFF_FOOT, columnPlaces[column], rowPlaces[row]);
      if (inside[index] > -16) {
        heights[index] = landHeightAt(columnPlaces[column], rowPlaces[row]);
      }
    }
    await breathe();
  }

  // The last line at or before a value.
  function lineAt(lines, value) {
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

  function heightAt(pointX, pointZ) {
    const column = lineAt(columnPlaces, pointX);
    const row = lineAt(rowPlaces, pointZ);
    const across = Math.min(1, Math.max(0, (pointX - columnPlaces[column]) / (columnPlaces[column + 1] - columnPlaces[column])));
    const back = Math.min(1, Math.max(0, (pointZ - rowPlaces[row]) / (rowPlaces[row + 1] - rowPlaces[row])));
    const first = row * columnPlaces.length + column;
    const near = heights[first] * (1 - across) + heights[first + 1] * across;
    const far = heights[first + columnPlaces.length] * (1 - across) + heights[first + columnPlaces.length + 1] * across;
    return near * (1 - back) + far * back;
  }

  // The dye on the land at a place, or null.
  function spillAt(pointX, pointZ) {
    let best = null;
    for (const spill of SPILLS) {
      const away = Math.hypot(pointX - spill[0], pointZ - spill[1]) / spill[2] + 0.9 * (fractalNoise(pointX * 0.13, pointZ * 0.13, 71, 2) - 0.5);
      const strength = spill[4] * smoothStep(1.1, 0.25, away);
      if (strength > 0.03 && (best === null || strength > best[3])) {
        best = [spill[3][0], spill[3][1], spill[3][2], strength];
      }
    }
    return best;
  }

  // Puts the drawn part of the grid in the heap, in squares of 12 cells.
  function addTo(heap) {
    const PIECE = 12;
    for (let fromRow = 0; fromRow < rowPlaces.length - 1; fromRow += PIECE) {
      for (let fromColumn = 0; fromColumn < columnPlaces.length - 1; fromColumn += PIECE) {
        const toRow = Math.min(rowPlaces.length - 1, fromRow + PIECE);
        const toColumn = Math.min(columnPlaces.length - 1, fromColumn + PIECE);
        heap.choose((columnPlaces[fromColumn] + columnPlaces[toColumn]) / 2, (rowPlaces[fromRow] + rowPlaces[toRow]) / 2);
        const numbers = new Map();
        const numberAt = (column, row) => {
          const index = row * columnPlaces.length + column;
          if (!numbers.has(index)) {
            const spot = [columnPlaces[column], heights[index], rowPlaces[row]];
            const left = heightAt(spot[0] - 0.9, spot[2]);
            const right = heightAt(spot[0] + 0.9, spot[2]);
            const near = heightAt(spot[0], spot[2] + 0.9);
            const far = heightAt(spot[0], spot[2] - 0.9);
            let paint = null;
            if (spot[1] > LAKE_LEVEL) {
              paint = spillAt(spot[0], spot[2]);
            }
            numbers.set(index, heap.add(spot, toLengthOne([left - right, 1.8, far - near]), paint, 1, KINDS.sand, 0));
          }
          return numbers.get(index);
        };
        for (let row = fromRow; row < toRow; row += 1) {
          for (let column = fromColumn; column < toColumn; column += 1) {
            const index = row * columnPlaces.length + column;
            if (Math.max(inside[index], inside[index + 1], inside[index + columnPlaces.length], inside[index + columnPlaces.length + 1]) < -7) {
              continue;
            }
            // Nobody sees the ground under the middle of the slab.
            if (insideOutline(SLAB, columnPlaces[column], rowPlaces[row]) > 4) {
              continue;
            }
            heap.triangle(numberAt(column, row), numberAt(column, row + 1), numberAt(column + 1, row));
            heap.triangle(numberAt(column + 1, row), numberAt(column, row + 1), numberAt(column + 1, row + 1));
          }
        }
      }
    }
  }
  return { heightAt, addTo };
}

/* ------------------------------------------------------------------ */
/* Loose rocks                                                          */
/* ------------------------------------------------------------------ */

// Dye on a rock that stands by a stained place.
function dyed(colour, strength, height) {
  return function paintAt(spot) {
    const cover = 0.66 * strength * smoothStep(0.36, 0.62, fractalNoise(spot[0] * 0.3 + spot[2] * 0.3, spot[1] * 0.07, 88, 2)) * smoothStep(height + 6, height - 4, spot[1]);
    return [colour[0], colour[1], colour[2], cover];
  };
}

// The great rocks that pictures show by name. The biggest are finest.
function addNamedRocks(heap, random, quality, land) {
  const plain = countFor(quality, 3, 2, 2);
  // The cliff-sized boulder across the water: a broad flat face toward the slab, cut
  // by two leaning seams, with a thin fin on its right.
  const parts = countFor(quality, 4, 3, 2);
  addShard(heap, random, { at: [-47, 9, -5], size: [13, 18, 13], parts, crooked: 0.5, chips: 3, lean: [0.03, 0], cuts: [[1, 0.1, 0.12, 0.8], [0.9, 0.12, -0.7, 0.92], [0.94, 0.42, 0.3, 0.9], [0.3, 1, 0.12, 0.8], [0.8, 0.1, 1, 0.98]] });
  addShard(heap, random, { at: [-39.5, 7, 2.5], size: [6, 13, 5.5], parts, crooked: 0.45, chips: 5, lean: [0.12, -0.18], cuts: [[1, 0.34, -0.2, 0.78], [0.5, 1, 0.5, 0.86]] });
  addShard(heap, random, { at: [-39.6, 8, -13.5], size: [5, 15, 4.4], parts, crooked: 0.4, chips: 4, lean: [0.1, -0.24], cuts: [[1, 0.24, 0.25, 0.74], [0.5, 0.5, -1, 0.86]] });
  addShard(heap, random, { at: [-40.5, 6, -21], size: [3.2, 17, 7.4], parts, crooked: 0.35, chips: 3, lean: [0.12, 0.42], cuts: [[1, 0.2, 0.1, 0.6], [-1, 0.1, 0, 0.7], [0, 1, -0.8, 0.86]] });
  addShard(heap, random, { at: [-38, 3, 9.5], size: [5.4, 8, 6], parts, crooked: 0.4, chips: 7, lean: [0.1, 0.2], cuts: [[1, 0.5, 0.2, 0.8]] });
  addShard(heap, random, { at: [-60, 14, -20], size: [14, 24, 14], parts, crooked: 0.7, chips: 7, lean: [0.06, 0.05], cuts: [[0.6, 1, 0.3, 0.86], [1, 0.4, -0.6, 0.94]] });
  addShard(heap, random, { at: [-61, 11, 9], size: [12, 20, 13], parts, crooked: 0.7, chips: 7, lean: [-0.06, 0.08], cuts: [[0.7, 1, 0.5, 0.84], [1, 0.3, 0.7, 0.92]] });
  // The needle peak and what leans on it, where the slab looks back to the left.
  for (const [x, z, wide, tall, sideLean, frontLean] of [[-52, 32, 5.6, 40, 0.03, 0.02], [-49.5, 35.5, 4.2, 31, -0.08, 0.06], [-55.5, 30, 5.4, 32, 0.12, -0.05], [-57, 35, 7, 27, 0.05, 0.08], [-48, 30, 4.4, 20, -0.14, -0.1], [-52.5, 26, 6.5, 19, 0.02, -0.2], [-60, 27, 6.4, 24, 0.12, -0.06]]) {
    addShard(heap, random, { at: [x, tall * 0.36, z], size: [wide, tall * 0.66, wide * 1.05], turn: random() * 3, lean: [sideLean, frontLean], cuts: [[1, 0.52, 0.3, 0.72], [-1, 0.44, 0.4, 0.74], [0.2, 0.5, -1, 0.74], [-0.2, 0.42, 1, 0.8]], chips: 8, crooked: 0.45, parts: 3 });
  }
  // The fan of leaning wedges on the left of the gap, seen from the wreck and from
  // the water (pictures 07 and 08).
  for (const [x, z, wide, tall, deep, sideLean, frontLean] of [[-41.5, 53, 4.6, 24, 7.5, 0.34, 0.12], [-44.5, 46, 5, 27, 8, 0.36, 0.02], [-46, 39.5, 4.4, 21, 7, 0.42, -0.12], [-43, 60, 4.4, 26, 7, 0.24, 0.16], [-45, 68, 4.6, 30, 7, 0.16, 0.1], [-47, 77, 5, 30, 7, 0.1, 0]]) {
    addShard(heap, random, { at: [x - 5, tall * 0.3, z], size: [wide, tall * 0.76, deep], lean: [sideLean, frontLean], cuts: [[1, 0.3, 0.16, 0.7], [0.8, 0.2, -0.7, 0.86], [0.7, 0.2, 0.75, 0.88], [0.5, 1, random() - 0.5, 0.84]], chips: 6, crooked: 0.45, parts: 3 });
  }
  // Great broken stones at the foot of the sheer cliff behind the slab.
  for (const [x, z, wide, tall, sideLean] of [[13, 33, 6.4, 9, 0.1], [27, 31, 8, 13, -0.1], [40, 25, 7, 11, 0.12], [2, 36, 5, 7, 0.2], [-7, 38, 4.6, 9, -0.1], [50, 14, 7.5, 12, 0.1], [57, -2, 6, 11, -0.08], [33, 24, 4, 5, 0.2], [20, 28, 3.6, 4.2, 0.1], [45, 5, 3.6, 4.6, 0]]) {
    addShard(heap, random, { at: [x, land.heightAt(x, z) + tall * 0.2, z], size: [wide, tall, wide * 0.85], turn: random() * 3, chips: 9, parts: 3, lean: [sideLean, random() * 0.2 - 0.1] });
  }
  // Tall leaning stones against the foot of the stained wall.
  for (const [x, z, wide, tall, colour, strength] of [[58, -84, 4, 17, TEAL, 0.9], [56.5, -89, 3, 11, TEAL, 0.95], [63, -66, 4.6, 19, BLUE, 0.5], [61, -72, 3.2, 12, MINT, 0.9], [65, -55, 5, 21, PINK, 0.4], [64.5, -40, 5, 17, MINT, 0.5], [63, -24, 5, 16, VIOLET, 0.4], [50, -103, 4.5, 15, TEAL, 0.6], [43, -114, 4.5, 14, PINK, 0.6], [34, -122, 5, 13, VIOLET, 0.6], [24, -130, 5, 11, TEAL, 0.4], [62, -10, 5, 14, TEAL, 0.3]]) {
    // The flat front looks at the lake; the back is lost in the wall.
    const toLake = Math.atan2(MIDDLE[0] - x, MIDDLE[1] - z);
    const outX = Math.sin(toLake) * 3.2;
    const outZ = Math.cos(toLake) * 3.2;
    if (random() < 0.62) {
      addBoulder(heap, random, { at: [x - outX, land.heightAt(x, z) + tall * 0.14, z - outZ], size: [wide * 1.5, tall * 0.66, wide * 1.3], turn: toLake + random() * 0.5 - 0.25, lean: [random() * 0.36 - 0.18, -0.1 - random() * 0.12], across: 3 + plain * 3, upward: 4 + plain * 2, isClosed: true, paintAt: dyed(colour, strength, tall) });
      continue;
    }
    addShard(heap, random, { at: [x - outX, land.heightAt(x, z) + tall * 0.1, z - outZ], size: [wide * 1.5, tall * 0.6, wide * 1.2], turn: toLake + random() * 0.5 - 0.25, parts: 2, lean: [random() * 0.36 - 0.18, -0.16 - random() * 0.12], cuts: [[random() * 0.4 - 0.2, 0.18, 1, 0.72], [1, 0.1, 0.5, 0.82], [-1, 0.2, 0.4, 0.86], [random() * 0.8 - 0.4, 1, 0.3, 0.86]], paintAt: dyed(colour, strength, tall) });
  }
  // Rounded stones under the tower, the tilted block and the ridge behind them.
  for (const [x, z, wide, tall, colour, strength] of [[-38.5, -106, 3.4, 8.5, null, 0], [-34, -104, 3.4, 9.5, null, 0], [-29.5, -104, 3.6, 8.5, VIOLET, 0.6], [-25.5, -108, 4, 8, TEAL, 0.6], [-31, -111, 6, 11, null, 0], [-22, -116, 6, 10, VIOLET, 0.4], [-39, -114, 6, 13, null, 0], [-55, -108, 6, 13, VIOLET, 0.5], [-63, -101, 7, 12, null, 0], [-70, -92, 7, 14, null, 0], [-73, -78, 7, 14, null, 0], [-75, -62, 7, 13, null, 0], [-20, -129, 6, 9, null, 0], [-4, -136, 6, 10, null, 0], [8, -135, 6, 12, TEAL, 0.3], [-51, -101, 3, 4.5, null, 0], [-41, -101.5, 2.4, 4, null, 0], [-57, -97, 4, 5, null, 0]]) {
    let paintAt = null;
    if (colour !== null) {
      paintAt = dyed(colour, strength, tall);
    }
    addBoulder(heap, random, { at: [x, land.heightAt(x, z) + tall * 0.2, z], size: [wide * 1.1, tall * 0.88, wide * 1.05], turn: Math.atan2(MIDDLE[0] - x, MIDDLE[1] - z) + random() * 0.8 - 0.4, lean: [random() * 0.3 - 0.15, -random() * 0.16], across: 4 + plain * 2, upward: 3 + plain * 2, isClosed: true, paintAt });
  }
}

// Stones that stand up out of the edge of the cliffs, singly and in rows.
function addTeeth(heap, random, quality, line, tops) {
  const count = countFor(quality, 56, 34, 20);
  const parts = countFor(quality, 2, 1, 1);
  for (let index = 0; index < count; index += 1) {
    const spot = line[Math.floor(((index + random() * 0.8) / count) * line.length) % line.length];
    const back = 9 + random() * 16 + 0.16 * spot.high;
    const x = spot.x + spot.outX * back;
    const z = spot.z + spot.outZ * back;
    const base = tops.heightAt(x, z);
    if (!Number.isFinite(base)) {
      continue;
    }
    // Not on the very point of another stone, where it would sit like a ball.
    const around = [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].map(([stepX, stepZ]) => { return tops.heightAt(x + stepX, z + stepZ); });
    if (base - Math.min(...around) > 3.2) {
      continue;
    }
    // Not in front of the planet, where the ridge is a bare white slope.
    const isLow = z < -110 && x > -40 && x < 16;
    let tall = 3 + random() * 6;
    if (isLow) {
      tall = 1.2 + random() * 1.4;
    }
    const wide = 1.6 + random() * 3.2;
    if (z < 4) {
      tall = Math.min(tall, wide * 1.4);
      addBoulder(heap, random, { at: [x, base + tall * 0.2, z], size: [wide * 1.2, tall * 0.9, wide * 1.1], turn: random() * 6, lean: [random() * 0.6 - 0.3, random() * 0.5 - 0.25], across: 4 + parts * 2, upward: 4 + parts, isClosed: true });
      continue;
    }
    addShard(heap, random, { at: [x, base + tall * 0.25, z], size: [wide, tall, wide * (0.7 + random() * 0.6)], turn: random() * 3, cuts: [[random() - 0.5, 1, random() - 0.5, 0.7], [1, 0.4 + random() * 0.4, 0.3, 0.7], [-1, 0.3 + random() * 0.5, -0.4, 0.72], [0.3, 0.5, -1, 0.74]], parts, crooked: 0.2, lean: [random() * 0.7 - 0.35, random() * 0.7 - 0.35] });
  }
}

// Where small rubble gathers: [x, z, reach, how many (at high), largest, on the lake].
const RUBBLE = [
  [-32, -14, 7, 46, 1.1], [-31, 4, 6, 26, 0.9], [-33, -24, 6, 30, 1.0], [-36, 16, 7, 24, 1.2], [-28, -4, 4, 14, 0.5],
  [6, 27, 13, 46, 1.5], [26, 23, 13, 50, 1.7], [44, 10, 12, 42, 1.6], [55, -10, 10, 34, 1.6], [-10, 32, 9, 34, 1.4], [-16, 44, 7, 24, 1.3],
  [57, -34, 10, 40, 1.7], [58, -58, 10, 42, 1.7], [54, -78, 9, 40, 1.8], [46, -98, 9, 36, 1.7], [32, -112, 10, 34, 1.5], [14, -122, 10, 26, 1.4], [-6, -120, 9, 24, 1.3],
  [26, -44, 9, 34, 1.0], [15, -58, 8, 34, 0.9], [36, -30, 8, 26, 1.0], [5, -73, 7, 24, 0.8], [30, -68, 9, 24, 1.1],
  [-46, -98, 8, 40, 1.3], [-56, -92, 7, 28, 1.1], [-31, -98, 7, 30, 1.1], [-62, -76, 9, 26, 1.2], [-62, -56, 9, 22, 1.1], [-27, -80, 6, 18, 0.8], [-22, -88, 6, 16, 0.9],
  [-44, -78, 9, 20, 0.7], [-38, -88, 8, 18, 0.7], [-41, 40, 7, 22, 1.2], [-42, 60, 6, 18, 1.1], [-28, 66, 6, 16, 1.1], [-22, 40, 6, 20, 1.1], [30, 8, 6, 16, 0.8], [23, -14, 6, 16, 0.6],
];

// Whether a place is kept clear: the slab, the wreck's floor and the beam's way in.
function isKeptClear(pointX, pointZ) {
  return insideOutline(SLAB, pointX, pointZ) > -0.6 || Math.hypot(pointX - FLOOR.x, pointZ - FLOOR.z) < FLOOR.radius + 1.5;
}

// Scatters the rubble. Most of it is small, sunk in the dust, no two alike.
async function addRubble(heap, random, quality, land, breathe) {
  const share = countFor(quality, 0.62, 0.18, 0.14);
  const finer = countFor(quality, 0.32, 0.48, 1);
  for (const [middleX, middleZ, reach, count, largest] of RUBBLE) {
    for (let index = 0; index < count * share; index += 1) {
      const angle = random() * Math.PI * 2;
      const away = Math.sqrt(random()) * reach;
      const x = middleX + Math.cos(angle) * away;
      const z = middleZ + Math.sin(angle) * away;
      const size = 0.16 + largest * Math.pow(random(), 2.4);
      if (isKeptClear(x, z)) {
        continue;
      }
      let detail = 0;
      if (size > finer) {
        detail = 1;
      }
      if (size > finer * 3) {
        detail = 2;
      }
      const height = land.heightAt(x, z);
      if (height < LAKE_LEVEL - 0.6) {
        continue;
      }
      if (detail > 0) {
        addShard(heap, random, { at: [x, height + size * 0.16, z], size: [size * (0.8 + random() * 0.6), size * (0.45 + random() * 0.5), size * (0.7 + random() * 0.5)], turn: random() * 6, chips: 7, crooked: 0.12 * size, parts: detail, lean: [random() * 0.7 - 0.35, random() * 0.7 - 0.35] });
        continue;
      }
      addRock(heap, random, { at: [x, height + size * 0.16, z], size: [size * (0.8 + random() * 0.6), size * (0.5 + random() * 0.5), size * (0.7 + random() * 0.6)], detail, turn: random() * 6, planes: 9, edge: 30, rough: 0.04, lean: [random() * 0.8 - 0.4, random() * 0.8 - 0.4] });
    }
    await breathe();
  }
}

// Broken slabs of rock along the ledges of the right bank, flat on top, dark in front.
function addLedgeStones(heap, random, quality, land) {
  const parts = countFor(quality, 4, 3, 2);
  for (const [x, z, long, tall, deep, turn] of [[5, -66.5, 4.4, 1.5, 2.6, 0.9], [9, -58.5, 5, 1.8, 2.8, 0.95], [13, -48.5, 5.4, 2, 3, 0.95], [19.5, -39, 5, 1.8, 3, 1.0], [27, -28, 4.6, 1.7, 3, 0.9], [9.5, -70, 5, 1.7, 3, 0.8], [15, -60.5, 5.4, 2.1, 3.2, 0.8], [25, -48, 5.6, 2.2, 3.4, 1.0], [34, -34, 5.4, 2.1, 3.2, 0.95], [41, -20, 5, 1.9, 3.2, 1.1], [29, -58, 5, 1.8, 3, 0.9], [38, -44, 5, 1.9, 3, 1.0], [23, -22, 3, 1.2, 2.2, 1.1]]) {
    const height = land.heightAt(x, z);
    for (const [shift, share] of [[-0.55, 0.8], [0.5, 1]]) {
      const along = shift * long;
      addShard(heap, random, { at: [x + Math.cos(turn) * along, height - tall * 0.1 - share * 0.2 + 0.2, z - Math.sin(turn) * along], size: [long * 0.72, tall * share, deep], parts, crooked: 0.4, chips: 6, turn: turn + random() * 0.4 - 0.2, lean: [random() * 0.14 - 0.07, random() * 0.2 - 0.02], cuts: [[random() * 0.3 - 0.15, 1, 0.08, 0.62]] });
    }
  }
}

// Adds every rock that isn't part of the cliffs: large ones to the heap `solid`, small
// ones to `loose`. `line` is what addCliffs() gave and `tops` how high the
// cliffs reach (makeTops).
export async function addRocks({ solid, loose }, random, quality, { land, line, tops, breathe }) {
  addNamedRocks(solid, random, quality, land);
  await breathe();
  addTeeth(solid, random, quality, line, tops);
  await breathe();
  addLedgeStones(loose, random, quality, land);
  await addRubble(loose, random, quality, land, breathe);
}

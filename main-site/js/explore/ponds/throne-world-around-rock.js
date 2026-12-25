// Explore: the rock round the Miasma's lake. The long pale limestone cliff
// with its hollow and the roof that hangs over the water, the leaning slabs
// under it, the undercut mesas of the swamp and all the boulders. Every piece
// is one closed shape: it has a back, a top and an underside.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { LOOK } from "./throne-world-around-look.js";

const FULL_TURN = Math.PI * 2;

// Puts a rock together. `shades` is the light on each corner (hollows are
// dark) and `mosses` how much moss may grow there (below 0: as much, on rock
// that shows no beds); the swamp material reads
// both out of the place where other pieces keep their picture's.
export function finishRock(THREE, positions, shades, mosses, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  const uvs = new Float32Array(shades.length * 2);
  for (let index = 0; index < shades.length; index += 1) {
    uvs[index * 2] = shades[index];
    uvs[index * 2 + 1] = mosses[index];
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// How far a bed of the limestone stands out (-0.5 to 0.5) at a height and a
// place along the rock, and how deep in the joint between two beds it is.
function bedAt(along, height, thickness, seed) {
  const level = height / thickness + (fractalNoise(along * 0.09, height * 0.12 + 9, seed, 2) - 0.5) * 2.4;
  const bed = Math.floor(level);
  const within = level - bed;
  const jut = fractalNoise(along * 0.22 + bed * 13.7, bed * 5.3, seed + 3, 3) - 0.5;
  return { jut, joint: 1 - smoothStep(0, 0.24, Math.min(within, 1 - within)) };
}

/* ------------------------------------------------------------------ */
/* The long cliff                                                       */
/* ------------------------------------------------------------------ */

// The foot of the cliff from the land at the left round into the mist. Each
// place: x, z, height of its top, how far its roof hangs out, how deep the
// hollow under it is, how thick the roof is, how far the ledge at its foot
// stands out, that ledge's height, and how far back the rock goes.
const CLIFF = [
  [-52, 40, 0.8, 0.3, 0, 1, 0.6, 0, 6],
  [-46, 32, 4.5, 0.8, 0.6, 2.4, 1.5, 0.3, 12],
  [-38, 22, 9.5, 2.6, 2.4, 3.4, 2.5, 0.5, 21],
  [-30, 12, 12, 6.2, 4.6, 3.6, 3.5, 0.5, 27],
  [-25, 3, 13, 8.6, 5.6, 3.5, 4, 0.4, 30],
  [-23.6, -6, 12.8, 9.2, 5.8, 3.4, 4, 0.4, 31],
  [-24, -14, 11.6, 6, 5, 3.8, 3, 0.5, 30],
  [-23, -20.5, 10.6, 3.4, 3.6, 4.4, 2.2, 0.7, 29],
  [-19, -26.5, 10.4, 2.2, 3, 5, 2, 0.8, 28],
  [-14.5, -32, 10.2, 1.8, 2.6, 5.4, 1.7, 0.6, 27],
  [-12, -39, 9.8, 1.8, 2.4, 5.2, 1.6, 0.5, 25],
  [-8.5, -47, 9.2, 1.7, 2.4, 5, 1.8, 0.4, 23],
  [-3.6, -53.5, 8.8, 1.5, 2.2, 4.8, 1.6, 0.4, 20],
  [2.5, -60, 8.2, 1.4, 1.8, 4.4, 1.4, 0.4, 18],
  [9.5, -66, 6.8, 1, 1.3, 3.6, 1.2, 0.3, 15],
  [17, -71, 4.6, 0.7, 0.8, 2.4, 1.1, 0.3, 12],
  [24.5, -76, 2.2, 0.3, 0.4, 1.2, 0.7, 0.2, 9],
  [31, -80, -0.8, 0, 0, 0.4, 0, 0, 5],
];

// One number out of four neighbours in a list, eased between the middle two.
function eased(before, from, to, after, share) {
  const square = share * share;
  const cube = square * share;
  return 0.5 * (2 * from + (to - before) * share + (2 * before - 5 * from + 4 * to - after) * square + (3 * from - before - 3 * to + after) * cube);
}

// The row of numbers at `place` (0 to rows.length - 1) between listed rows.
function rowAt(rows, place) {
  const first = Math.min(rows.length - 2, Math.floor(place));
  const share = place - first;
  const before = rows[Math.max(0, first - 1)];
  const after = rows[Math.min(rows.length - 1, first + 2)];
  return rows[first].map(function blend(value, index) {
    return eased(before[index], value, rows[first + 1][index], after[index], share);
  });
}

// The cliff cut across, from its foot in the lake up through the hollow, round
// the roof's lip and down the back: [metres toward the lake, height, light,
// moss, how much the beds of the rock show].
function cliffSection(values) {
  const [top, lip, hollow, roof, ledge, ledgeHeight, width] = values.slice(2);
  const under = top - roof;
  return [
    [ledge + 1.4, -1.7, 0.6, 0, 0.6],
    [ledge + 0.5, ledgeHeight * 0.3 - 0.1, 0.85, 0.2, 1],
    [ledge - 0.7, ledgeHeight + 0.25, 0.9, 0.7, 0.7],
    [-hollow * 0.7, ledgeHeight + under * 0.16, 0.5, 0.5, 1],
    [-hollow, under * 0.55, 0.3, 0, 1.3],
    [-hollow * 0.6 + lip * 0.2, under * 0.9, 0.22, 0, 1],
    [lip * 0.72, under, 0.3, 0, 0.8],
    [lip + 0.5, under + roof * 0.35, 0.85, 0.1, 1.3],
    [lip + 0.1, under + roof * 0.72, 1.15, 0.5, 1.3],
    [lip - 1.6, top - 0.15, 1.05, 1, 0.8],
    [-width * 0.22, top + 0.5, 0.75, 1, 0.3],
    [-width * 0.5, top - 0.5, 0.75, 1, 0.3],
    [-width * 0.74, top * 0.62, 0.8, 1, 1],
    [-width * 0.9, top * 0.2, 0.7, 0.8, 1],
    [-width, -1.8, 0.6, 0.6, 0.6],
  ];
}
// How many of the rows go to each stretch between two of those places.
const SECTION_WEIGHTS = [1, 1.4, 1.6, 2.6, 2.4, 1.6, 2, 2.4, 2.2, 1.6, 1.4, 1.8, 1.6, 1];

// The places down the section for a wanted number of rows.
function sectionSteps(rows) {
  let total = 0;
  for (const weight of SECTION_WEIGHTS) {
    total += weight;
  }
  const steps = [];
  for (let row = 0; row <= rows; row += 1) {
    let left = (row / rows) * total;
    let stretch = 0;
    while (stretch < SECTION_WEIGHTS.length - 1 && left > SECTION_WEIGHTS[stretch]) {
      left -= SECTION_WEIGHTS[stretch];
      stretch += 1;
    }
    steps.push(stretch + Math.min(1, left / SECTION_WEIGHTS[stretch]));
  }
  return steps;
}

// The whole cliff as one closed shape.
function makeCliff(THREE, quality) {
  const columns = countFor(quality, 138, 92, 46);
  const steps = sectionSteps(countFor(quality, 33, 23, 14));
  const seed = 71;
  const positions = [];
  const shades = [];
  const mosses = [];
  const indices = [];
  let along = 0;
  let lastRow = null;
  for (let column = 0; column <= columns; column += 1) {
    const place = (column / columns) * (CLIFF.length - 1);
    const values = rowAt(CLIFF, place);
    const ahead = rowAt(CLIFF, Math.min(CLIFF.length - 1, place + 0.05));
    const behind = rowAt(CLIFF, Math.max(0, place - 0.05));
    const headX = ahead[0] - behind[0];
    const headZ = ahead[1] - behind[1];
    const flat = Math.hypot(headX, headZ);
    // The way to the lake.
    const outX = -headZ / flat;
    const outZ = headX / flat;
    if (lastRow !== null) {
      along += Math.hypot(values[0] - lastRow[0], values[1] - lastRow[1]);
    }
    lastRow = values;
    // The rock is broken in blocks: some stretches stand out, some lie back.
    const block = (fractalNoise(along * 0.13, 3.5, seed + 11, 3) - 0.5) * 3.4;
    const roofBlock = (fractalNoise(along * 0.21, 8.5, seed + 12, 2) - 0.5) * 2.6;
    const calm = smoothStep(0, 5, values[2]);
    const section = cliffSection(values);
    for (let row = 0; row < steps.length; row += 1) {
      const [out, height, light, moss, bedded] = rowAt(section, steps[row]);
      const isOnTop = smoothStep(8.6, 9.6, steps[row]) * (1 - smoothStep(11.6, 12.4, steps[row]));
      const isRoof = smoothStep(5, 6.4, steps[row]) * (1 - smoothStep(9, 10, steps[row]));
      const bed = bedAt(along, height + out * 0.12 - along * 0.13, 1.05, seed);
      const rough = fractalNoise(along * 0.34 + 4, height * 0.5 + out * 0.3 + 4, seed + 5, 4) - 0.5;
      const push = calm * (block * (1 - isRoof * 0.6) + roofBlock * isRoof + (bed.jut * 2.3 - bed.joint * 0.42) * bedded * (1 - isOnTop) + rough * 1.9 * (1 - isOnTop * 0.7));
      const lift = calm * (isOnTop * (fractalNoise(along * 0.12 + 7, out * 0.12 + 7, seed + 8, 3) - 0.5) * 2.4 + rough * 0.5);
      positions.push(values[0] + outX * (out + push), height + lift, values[1] + outZ * (out + push));
      const crease = 1 - bed.joint * 0.5 * bedded * (1 - isOnTop);
      shades.push(light * crease * (0.72 + 0.6 * fractalNoise(along * 0.2 + 30, height * 0.3 + out * 0.2, seed + 9, 3)) * (1 + rough * 0.7));
      mosses.push(moss * (0.55 + 0.45 * isOnTop));
      if (column < columns && row < steps.length - 1) {
        const first = column * steps.length + row;
        const next = first + steps.length;
        indices.push(first, first + 1, next, first + 1, next + 1, next);
      }
    }
  }
  return finishRock(THREE, positions, shades, mosses, indices);
}

/* ------------------------------------------------------------------ */
/* Loose rock                                                           */
/* ------------------------------------------------------------------ */

// `value` raised to a power with its sign kept: below 1 it squares a circle.
function squared(value, power) {
  return Math.sign(value) * Math.pow(Math.abs(value), power);
}

// A closed, bedded block of rock round its own middle. `rock`: { seed, size:
// [x, y, z] (half sizes), square (1 is an egg, lower is a block), bed (metres,
// 0 for none), dip (how much the beds fall along x), rough (0 to 1), taper
// (how much narrower its +x end is), pits, moss, columns, rows }.
export function makeBoulder(THREE, rock) {
  const { seed, size, square, bed, rough, columns, rows } = rock;
  let dip = 0;
  let taper = 0;
  let mossy = 1;
  if (rock.dip !== undefined) {
    dip = rock.dip;
  }
  if (rock.taper !== undefined) {
    taper = rock.taper;
  }
  if (rock.moss !== undefined) {
    mossy = rock.moss;
  }
  const positions = [];
  const shades = [];
  const mosses = [];
  const indices = [];
  let mossSign = 1;
  if (bed === 0) {
    mossSign = -1;
  }
  const least = Math.min(size[0], size[1], size[2]);
  for (let row = 0; row <= rows; row += 1) {
    const climb = (row / rows - 0.5) * Math.PI;
    const level = squared(Math.sin(climb), square);
    const girth = Math.pow(Math.max(0, Math.cos(climb)), square);
    for (let column = 0; column < columns; column += 1) {
      const angle = (column / columns) * FULL_TURN;
      const cosine = squared(Math.cos(angle), square);
      const sine = squared(Math.sin(angle), square);
      const broad = fractalNoise(cosine * girth * 1.3 + seed * 1.7 + sine * 0.6, level * 1.3 + sine * girth * 1.1 + 20, seed, 3) - 0.5;
      const fine = fractalNoise(cosine * girth * 4.6 + level * 1.7 + 40, sine * girth * 4.6 + level * 3.1 + 40, seed + 4, 3) - 0.5;
      const narrow = 1 - taper * smoothStep(-0.6, 1, cosine * girth);
      let pointX = size[0] * cosine * girth * (1 + broad * rough * 0.7);
      let pointY = size[1] * level * narrow * (1 + broad * rough * 0.9);
      let pointZ = size[2] * sine * girth * narrow * (1 + broad * rough);
      let crease = 1;
      if (bed > 0) {
        const beds = bedAt(pointX * 0.8 + pointZ * 0.5 + seed, pointY + pointX * dip, bed, seed);
        const push = (beds.jut * 1.5 - beds.joint * 0.35) * Math.min(1, bed) * girth;
        pointX += cosine * push * 0.8;
        pointZ += sine * push;
        crease = 1 - beds.joint * 0.45;
      }
      pointX += fine * rough * least * 0.55 * cosine;
      pointY += fine * rough * least * 0.4;
      pointZ += fine * rough * least * 0.55 * sine;
      positions.push(pointX, pointY, pointZ);
      shades.push(crease * (0.52 + 0.5 * smoothStep(-0.8, 0.35, level)) * (0.8 + 0.5 * (broad + 0.5)) * (1 + fine * 0.8));
      mosses.push(mossSign * mossy);
      if (row < rows) {
        const next = (column + 1) % columns;
        const first = row * columns;
        const above = first + columns;
        indices.push(first + column, above + column, first + next, first + next, above + column, above + next);
      }
    }
  }
  return finishRock(THREE, positions, shades, mosses, indices);
}

// A pale limestone pillar standing on y 0, closed below and above: its foot
// spreads into the mud, its head spreads under the roof, and deep, uneven
// gutters run down it. `pillar`: { seed, height, wide, columns, rows }.
export function makePillar(THREE, pillar) {
  const { seed, height, wide, columns, rows } = pillar;
  const positions = [];
  const shades = [];
  const mosses = [];
  const indices = [];
  const leanX = (fractalNoise(seed * 1.3, 2.5, seed, 1) - 0.5) * 1.6;
  const leanZ = (fractalNoise(seed * 1.9, 5.5, seed, 1) - 0.5) * 1.6;
  for (let row = 0; row <= rows; row += 1) {
    // The last row closes the flat head.
    const share = Math.min(1, row / (rows - 1));
    const spread = 0.58 + 0.95 * Math.pow(1 - share, 1.7) + 0.24 * Math.pow(share, 3.2);
    const level = -1 + share * (height + 1);
    for (let column = 0; column < columns; column += 1) {
      const angle = (column / columns) * FULL_TURN;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      // The gutters wander a little on their way down.
      const gutter = fractalNoise(cosine * 2.7 + 30 + share * 0.5, sine * 2.7 + 30 + share * 0.3, seed, 3) - 0.5;
      const lump = fractalNoise(cosine * 1.1 + 12, sine * 1.1 + share * 4 + 12, seed + 3, 3) - 0.5;
      let out = wide * spread * (1 + gutter * 1.25 + lump * 0.7);
      if (row === 0 || row === rows) {
        out = 0.01;
      }
      positions.push(cosine * out + leanX * share * share, level, sine * out * 0.8 + leanZ * share * share);
      shades.push((0.62 + 0.5 * smoothStep(-0.22, 0.12, gutter)) * (0.95 + lump * 0.7) * (1 - 0.35 * smoothStep(0.62, 1, share)));
      mosses.push(-0.15);
      if (row < rows) {
        const next = (column + 1) % columns;
        const first = row * columns;
        const above = first + columns;
        indices.push(first + column, above + column, first + next, first + next, above + column, above + next);
      }
    }
  }
  return finishRock(THREE, positions, shades, mosses, indices);
}

// How wide a mesa is at `share` of its height, for how far it is undercut.
function mesaGirth(share, undercut) {
  const waist = 1 - undercut * smoothStep(0.02, 0.4, share) * (1 - smoothStep(0.52, 0.86, share));
  return waist * (0.94 + 0.06 * smoothStep(0.8, 0.92, share)) * (1 - 0.1 * smoothStep(0.93, 1, share));
}

// An undercut mesa standing on y 0: a flat, mossy top wider than its waist.
// `mesa`: { seed, radius, height, undercut (0 to 0.5), long (how much longer
// it is along x), columns, rows }.
export function makeMesa(THREE, mesa) {
  const { seed, radius, height, undercut, columns, rows } = mesa;
  const positions = [];
  const shades = [];
  const mosses = [];
  const indices = [];
  const foot = -3;
  const capRings = Math.max(2, Math.round(rows * 0.45));
  const total = rows + capRings;
  // How far out the top reaches in each direction: never round.
  function outline(angle) {
    return radius * (0.72 + 0.56 * fractalNoise(Math.cos(angle) * 1.7 + 20, Math.sin(angle) * 1.7 + 20, seed, 3));
  }
  for (let row = 0; row <= total; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const angle = (column / columns) * FULL_TURN;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      const reach = outline(angle);
      let out = reach;
      let level = height;
      let shade = 0.85;
      let mossy = 1;
      if (row <= rows) {
        const share = row / rows;
        level = foot + (height - foot) * share;
        const above = Math.max(0, level / height);
        // Uprights of rock with clefts between, like curtains of stone.
        const flute = fractalNoise(angle * radius * 0.42 + 9, above * 1.1, seed + 6, 3) - 0.5;
        const seamless = Math.min(1, Math.min(column, columns - column) / 3);
        const beds = bedAt(angle * radius * 0.5, level, 1.3, seed + 2);
        out = reach * mesaGirth(above, undercut * (0.3 + 0.8 * fractalNoise(cosine + 5, sine + 5, seed + 7, 2))) + (flute * 5 * (1 - above * 0.55) + beds.jut * 1.1 - beds.joint * 0.25) * seamless;
        shade = (0.42 + 0.62 * smoothStep(0.35, 0.95, above) + 0.2 * (1 - smoothStep(0, 0.25, above))) * (1 + flute * 0.9) * (1 - beds.joint * 0.3);
        mossy = 0.35 + 0.65 * smoothStep(0.86, 1, above);
      } else {
        const inward = (row - rows) / capRings;
        out = reach * (1 - 0.1) * (1 - inward);
        level = height + 0.25 + (fractalNoise(cosine * out * 0.2 + 30, sine * out * 0.2 + 30, seed + 8, 3) - 0.4) * height * 0.22 * smoothStep(0, 0.35, inward);
        if (inward >= 1) {
          out = 0.01;
        }
      }
      positions.push(cosine * out * mesa.long, level, sine * out);
      shades.push(shade * (0.8 + 0.4 * fractalNoise(angle * 3 + 7, level * 0.4 + 7, seed + 9, 2)));
      mosses.push(mossy);
      if (row < total) {
        const next = (column + 1) % columns;
        const first = row * columns;
        const above = first + columns;
        indices.push(first + column, above + column, first + next, first + next, above + column, above + next);
      }
    }
  }
  return finishRock(THREE, positions, shades, mosses, indices);
}

/* ------------------------------------------------------------------ */
/* All the rock                                                         */
/* ------------------------------------------------------------------ */

// The mesas of the near swamp: x, z, radius, height, undercut, length, turn.
// The first is the one across the lily bed, with pale pillars under its roof.
export const MESAS = [
  { x: 44, z: 13, radius: 15, height: 8.4, undercut: 0.46, long: 1.25, turn: 1.45, seed: 501 },
  { x: 45.5, z: 34, radius: 8, height: 9, undercut: 0.2, long: 1.25, turn: 0.7, seed: 517 },
  { x: 79, z: 44, radius: 12, height: 10.5, undercut: 0.16, long: 1.3, turn: 2.2, seed: 523 },
  { x: 42, z: 82, radius: 11, height: 12, undercut: 0.2, long: 1.15, turn: 0.4, seed: 541 },
  { x: -34, z: 62, radius: 13, height: 9.5, undercut: 0.22, long: 1.2, turn: 2.7, seed: 557 },
  { x: -70, z: 34, radius: 11, height: 7, undercut: 0.2, long: 1.4, turn: 0.9, seed: 563 },
  { x: -82, z: -52, radius: 12, height: 9, undercut: 0.24, long: 1.2, turn: 1.9, seed: 569 },
  { x: -52, z: -104, radius: 13, height: 10, undercut: 0.18, long: 1.3, turn: 0.2, seed: 577 },
  { x: 84, z: -104, radius: 11, height: 8, undercut: 0.24, long: 1.25, turn: 2.4, seed: 587 },
  { x: 95, z: 4, radius: 10, height: 6.5, undercut: 0.18, long: 1.3, turn: 1.5, seed: 593 },
];

// Rock pieces placed by hand: [look, x, y, z, turn, tiltX, tiltZ, rock].
function placedRocks() {
  return [
    // The two pale tongues that lie over each other on the front of the cliff,
    // and the ledge at the waterline under them.
    ["paleRock", -24.6, 7.7, -25.6, -0.1, 0.12, -0.24, { seed: 877, size: [9.4, 3.3, 5.4], square: 0.62, bed: 0.8, dip: 0.04, rough: 0.85, taper: 0.28, moss: 0.35, isLarge: true }],
    ["paleRock", -20.8, 4.4, -25.4, 0.12, 0.1, -0.16, { seed: 883, size: [8.8, 3.1, 5.4], square: 0.62, bed: 0.9, dip: 0.02, rough: 0.9, taper: 0.28, moss: 0.25, isLarge: true }],
    ["paleRock", -21, 0.1, -22, 0.1, 0, -0.06, { seed: 827, size: [8.4, 1.9, 3.2], square: 0.66, bed: 0.5, dip: 0.02, rough: 0.55, taper: 0.6, moss: 0.4, isLarge: true }],
    ["paleRock", -9.5, 0, -44, 0.8, 0, -0.04, { seed: 853, size: [7.5, 1.7, 2.6], square: 0.68, bed: 0.6, dip: 0.02, rough: 0.55, taper: 0.5, moss: 0.5, isLarge: true }],
    ["paleRock", -3, 5.4, -53.5, 0.9, 0.1, -0.2, { seed: 859, size: [5, 1.5, 2.6], square: 0.7, bed: 0.7, dip: 0.02, rough: 0.5, taper: 0.5, moss: 0.6, isLarge: true }],
    // The broken nose at the end of the roof.
    ["paleRock", -14.6, 10.1, -12.6, 0.5, 0.1, -0.24, { seed: 811, size: [4, 1.6, 2.8], square: 0.7, bed: 0.8, dip: 0.05, rough: 0.55, taper: 0.45, moss: 0.4, isLarge: true }],
    ["paleRock", -15.2, 11.3, -4.5, 0.9, 0, -0.1, { seed: 813, size: [4.4, 1.2, 2.7], square: 0.7, bed: 0.7, dip: 0.05, rough: 0.55, taper: 0.3, moss: 0.8, isLarge: true }],
    // Long pale slabs that lean on the back of the hollow, one behind the other,
    // tops to the left, feet in the mud.
    ["slab", -23, 3.4, -2.6, 0.2, 0.55, 0.38, { seed: 731, size: [2.2, 7.4, 3.6], square: 0.84, bed: 0, rough: 0.55, taper: 0.25, moss: 0.25, isLarge: true }],
    ["slab", -21.8, 3.6, -8.4, 0.3, 0.7, 0.42, { seed: 733, size: [1, 7.8, 2.6], square: 0.92, bed: 0, rough: 0.5, moss: 0.25, isLarge: true }],
    ["slab", -20.6, 1.4, -12.4, -0.1, 0.95, 0.3, { seed: 739, size: [0.8, 6, 1.2], square: 0.9, bed: 0, rough: 0.6, moss: 0.2, isLarge: true }],
    ["slab", -26.2, 3.4, 5.6, 0.7, 0.42, 0.5, { seed: 743, size: [2.6, 6.4, 3], square: 0.8, bed: 0, rough: 0.6, moss: 0.35, isLarge: true }],
    // The rock shelf beside the giant trunk, with the great pale boulder it
    // rests on, before the ruin's wall.
    ["paleRock", -17.4, 6, 20.6, 0.75, 0.05, -0.09, { seed: 751, size: [8, 1.3, 4.8], square: 0.66, bed: 0.7, dip: 0.02, rough: 0.5, taper: 0.4, moss: 0.35, isLarge: true }],
    ["paleRock", -13.9, 2.1, 17.6, 0.5, 0.1, 0.16, { seed: 757, size: [2.6, 3.4, 2.5], square: 0.72, bed: 0, rough: 0.6, moss: 0.2, isLarge: true }],
    ["rock", -20.6, 2.2, 22.5, 1.1, 0, 0, { seed: 761, size: [3.4, 3.6, 3], square: 0.72, bed: 1, dip: 0.02, rough: 0.6, moss: 0.7, isLarge: true }],
    // Boulders at the foot of the ruin's wall.
    ["paleRock", 24.5, 1.1, 37.8, 0.5, 0, 0.1, { seed: 769, size: [4.6, 2.2, 2.8], square: 0.75, bed: 0.8, dip: 0.05, rough: 0.6, moss: 0.6, isLarge: true }],
    ["paleRock", 30.5, 0.8, 33.5, 1.4, 0.1, 0, { seed: 773, size: [2.8, 1.8, 2.2], square: 0.75, bed: 0, rough: 0.65, moss: 0.6 }],
    ["paleRock", 13, 0.6, 33.4, 2.2, 0, 0.1, { seed: 787, size: [2.2, 1.3, 1.6], square: 0.75, bed: 0, rough: 0.65, moss: 0.6 }],
    ["paleRock", 3, 0.6, 33.8, 0.3, 0, 0, { seed: 797, size: [1.7, 1.5, 1.3], square: 0.75, bed: 0, rough: 0.7, moss: 0.6 }],
    ["paleRock", -7.6, 0.6, 38, 0.9, 0, 0, { seed: 809, size: [2.6, 1.5, 1.9], square: 0.75, bed: 0, rough: 0.65, moss: 0.7 }],
    // Mossy standing stones along the road.
    ["rock", 19, 2.2, 28.6, 0.3, 0.04, -0.09, { seed: 821, size: [1.2, 3.4, 1.4], square: 0.75, bed: 0, rough: 0.7, moss: 1 }],
    ["rock", 29.6, 1.3, 46, 1.2, -0.06, 0.1, { seed: 823, size: [1.4, 3.6, 1.2], square: 0.75, bed: 0, rough: 0.7, moss: 1 }],
    ["rock", 54, 2.4, 52.5, 2.1, 0.05, 0.05, { seed: 829, size: [1.5, 4, 1.6], square: 0.72, bed: 0, rough: 0.7, moss: 1 }],
    ["rock", 47.6, 1.4, 61.4, 0.8, 0, 0, { seed: 839, size: [3.4, 2.4, 2.6], square: 0.75, bed: 1, rough: 0.6, moss: 1, isLarge: true }],
    ["rock", 8.6, 1.4, 22.4, 0.4, 0, 0.14, { seed: 841, size: [1, 2.4, 0.9], square: 0.75, bed: 0, rough: 0.7, moss: 1 }],
  ];
}

// The pale pillars across the lily bed, in uneven clusters: x, z, half width.
const PILLARS = [
  [34.6, -2.4, 1.7], [33.2, -0.2, 0.9], [32.6, 2.8, 1.5], [33.4, 4.7, 1.8], [32.2, 6.6, 0.7], [31.7, 9.4, 1.1], [32.6, 11, 1.6],
  [33.7, 14.4, 2.1], [32.3, 16.6, 0.8], [32.9, 18.9, 1.3], [34.4, 20.6, 1.6], [35.6, 23.6, 1.9],
];

// How far a place lies behind the lip of the cliff's roof, in metres: below 0
// it is out over the lake.
export function behindLip(pointX, pointZ) {
  let nearest = Infinity;
  let behind = 0;
  for (let index = 0; index < CLIFF.length - 1; index += 1) {
    const from = CLIFF[index];
    const to = CLIFF[index + 1];
    const alongX = to[0] - from[0];
    const alongZ = to[1] - from[1];
    const length = Math.hypot(alongX, alongZ);
    const share = Math.min(1, Math.max(0, ((pointX - from[0]) * alongX + (pointZ - from[1]) * alongZ) / (length * length)));
    const away = Math.hypot(pointX - from[0] - alongX * share, pointZ - from[1] - alongZ * share);
    if (away < nearest) {
      nearest = away;
      const out = ((pointZ - from[1]) * alongX - (pointX - from[0]) * alongZ) / length;
      behind = from[3] + (to[3] - from[3]) * share - out;
    }
  }
  return behind;
}

// Where moss hangs down from the cliff's roof: places along its lip over the
// hollow, `step` metres apart.
export function lipPoints(THREE, random, step) {
  const points = [];
  let place = 2.2;
  while (place < 11) {
    const values = rowAt(CLIFF, place);
    const ahead = rowAt(CLIFF, place + 0.05);
    const headX = ahead[0] - values[0];
    const headZ = ahead[1] - values[1];
    const flat = Math.hypot(headX, headZ);
    const out = values[3] * (0.62 + random() * 0.42);
    // It hangs in curtains with bare rock between.
    // Beyond the hollow only a few tufts do.
    const least = 0.46 + 0.22 * smoothStep(5.8, 6.6, place);
    if (fractalNoise(place * 5.3, 6.5, 97, 2) > least) {
      points.push(new THREE.Vector3(values[0] - (headZ / flat) * out, values[2] - values[5] + 0.3, values[1] + (headX / flat) * out));
    }
    place += (step * 0.05) / flat;
  }
  return points;
}

// Adds all the rock to `pile`. `scatterRocks` is a list of { x, y, z, size,
// turn } for small mossy boulders. Returns how many corners each closed piece
// has, in order, for makeTops.
export async function addRock(THREE, pile, { quality, scatterRocks, breathe }) {
  const pieces = [];
  function place(geometry, look) {
    pieces.push(geometry.index.count);
    pile.add(geometry, look, true);
  }
  pile.setFootShade(0);
  pile.moveTo(0, 0, 0);
  place(makeCliff(THREE, quality), LOOK.rock);
  await breathe();
  for (const placed of placedRocks()) {
    const [look, pointX, pointY, pointZ, turn, tiltX, tiltZ, rock] = placed;
    let grid = [countFor(quality, 16, 11, 6), countFor(quality, 11, 8, 5)];
    if (rock.isLarge === true) {
      grid = [countFor(quality, 24, 16, 9), countFor(quality, 14, 10, 6)];
    }
    pile.moveTo(pointX, pointY, pointZ, turn, tiltX, tiltZ);
    place(makeBoulder(THREE, Object.assign({}, rock, { columns: grid[0], rows: grid[1] })), LOOK[look]);
    await breathe();
  }
  // Pale pillars under the roof of the mesa across the lily bed, shoulder to
  // shoulder, no two alike.
  for (let index = 0; index < PILLARS.length; index += 1) {
    const [pointX, pointZ, wide] = PILLARS[index];
    pile.moveTo(pointX - 0.9, 0, pointZ, index * 1.3);
    // They stand a little out from the foot of the mesa.
    place(makePillar(THREE, { seed: 900 + index * 7, height: 7.1, wide, columns: countFor(quality, 20, 13, 7), rows: countFor(quality, 11, 8, 5) }), LOOK.pillar);
  }
  for (const mesa of MESAS) {
    pile.moveTo(mesa.x, 0, mesa.z, mesa.turn);
    place(makeMesa(THREE, Object.assign({ columns: countFor(quality, 30, 21, 11), rows: countFor(quality, 10, 7, 4) }, mesa)), LOOK.earth);
    await breathe();
  }
  for (let index = 0; index < scatterRocks.length; index += 1) {
    const spot = scatterRocks[index];
    pile.moveTo(spot.x, spot.y, spot.z, spot.turn);
    place(makeBoulder(THREE, { seed: 1000 + index * 3, size: [spot.size * 1.4, spot.size * spot.tall, spot.size], square: 0.8, bed: 0, rough: 0.7, moss: 1, columns: countFor(quality, 9, 7, 6), rows: countFor(quality, 6, 4, 4) }), LOOK.rock);
  }
  return pieces;
}

/* ------------------------------------------------------------------ */
/* What you can stand on                                                */
/* ------------------------------------------------------------------ */

// How far over a flyer rock may begin and still be in its way, in metres.
const HEADROOM = 1.4;

// The solid stretches of rock over every place, read off the finished meshes
// on a net of 1 m squares, so that a flyer passes under a roof and over it.
// Returns { add(mesh, pieces, breathe), topAt(x, z, nearY) }: topAt gives the
// top of whatever reaches down to `nearY` there, or null. `pieces` lists how
// many corners each closed piece of the mesh has; without it the mesh counts
// as one piece.
export function makeTops() {
  const left = -130;
  const back = -200;
  const columns = 261;
  const rows = 325;
  // Each place's list: bottom, top, bottom, top and so on.
  const spans = new Map();

  // Reads one piece: the heights where an upright line meets it.
  function readPiece(position, index, from, to) {
    const hits = new Map();
    const corners = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let start = from; start < to; start += 3) {
      for (let step = 0; step < 3; step += 1) {
        const vertex = index.getX(start + step);
        corners[step][0] = position.getX(vertex);
        corners[step][1] = position.getY(vertex);
        corners[step][2] = position.getZ(vertex);
      }
      const [first, second, third] = corners;
      const area = (second[0] - first[0]) * (third[2] - first[2]) - (third[0] - first[0]) * (second[2] - first[2]);
      if (Math.abs(area) < 0.00001) {
        continue;
      }
      const fromColumn = Math.max(0, Math.ceil(Math.min(first[0], second[0], third[0]) - left));
      const toColumn = Math.min(columns - 1, Math.floor(Math.max(first[0], second[0], third[0]) - left));
      const fromRow = Math.max(0, Math.ceil(Math.min(first[2], second[2], third[2]) - back));
      const toRow = Math.min(rows - 1, Math.floor(Math.max(first[2], second[2], third[2]) - back));
      for (let row = fromRow; row <= toRow; row += 1) {
        for (let column = fromColumn; column <= toColumn; column += 1) {
          const outX = column + left - first[0];
          const outZ = row + back - first[2];
          const one = (outX * (third[2] - first[2]) - (third[0] - first[0]) * outZ) / area;
          const two = ((second[0] - first[0]) * outZ - outX * (second[2] - first[2])) / area;
          if (one < 0 || two < 0 || one + two > 1) {
            continue;
          }
          const cell = row * columns + column;
          if (!hits.has(cell)) {
            hits.set(cell, []);
          }
          hits.get(cell).push(first[1] + (second[1] - first[1]) * one + (third[1] - first[1]) * two);
        }
      }
    }
    for (const [cell, heights] of hits) {
      heights.sort(function rising(one, two) {
        return one - two;
      });
      // An odd one out has its foot in the ground.
      if (heights.length % 2 === 1) {
        heights.unshift(-3);
      }
      if (!spans.has(cell)) {
        spans.set(cell, []);
      }
      spans.get(cell).push(...heights);
    }
  }

  // The top over one corner of the net, or null.
  function cellTop(cell, nearY) {
    const list = spans.get(cell);
    if (list === undefined) {
      return null;
    }
    let top = null;
    for (let index = 0; index < list.length; index += 2) {
      if (list[index] < nearY + HEADROOM && (top === null || list[index + 1] > top)) {
        top = list[index + 1];
      }
    }
    return top;
  }

  return {
    async add(mesh, pieces, breathe) {
      const position = mesh.geometry.getAttribute("position");
      const index = mesh.geometry.index;
      let from = 0;
      for (const count of pieces) {
        readPiece(position, index, from, from + count);
        from += count;
        await breathe();
      }
      if (from < index.count) {
        readPiece(position, index, from, index.count);
      }
    },
    topAt(pointX, pointZ, nearY) {
      const across = pointX - left;
      const down = pointZ - back;
      const column = Math.floor(across);
      const row = Math.floor(down);
      if (column < 0 || row < 0 || column >= columns - 1 || row >= rows - 1) {
        return null;
      }
      let height = Infinity;
      if (Number.isFinite(nearY)) {
        height = nearY;
      }
      let sum = 0;
      let weight = 0;
      for (const corner of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const top = cellTop((row + corner[1]) * columns + column + corner[0], height);
        const share = Math.abs(1 - corner[0] - (across - column)) * Math.abs(1 - corner[1] - (down - row));
        if (top !== null) {
          sum += top * share;
          weight += share;
        }
      }
      if (weight < 0.45) {
        return null;
      }
      return sum / weight;
    },
  };
}

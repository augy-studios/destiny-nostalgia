// Explore: the white stonework of the Gardens of Esila (see
// gardens-of-esila-around.js): the rim wall that the pond spills over, kerbs,
// planters and urns, the pool of banded marble, the upper pool and the basin of
// stones, the veiled statues, the harp gate, the dark door in the cliff, and the
// reflecting pool with its blades of star glass.

import { BASIN, DOOR, GLASS_POOL, HARP, ONYX, POND, RIDGE, RING_PLANTER, SPILLS, STATUES, TREE_PLANTER, UPPER_POOL, WATER, groundHeight, smoothPath } from "./gardens-of-esila-around-plan.js";
import { addBlade, addHorn } from "./gardens-of-esila-around-dome.js";
import { LEAVES } from "./gardens-of-esila-around-look.js";
import { coatLine, addClump, hangVines, plantBed } from "./gardens-of-esila-around-plants.js";
import { KIND, addDrawn, addTube, addTurned } from "./gardens-of-esila-around-shapes.js";

const WHITE = { kind: KIND.marble, tone: 1.04, moss: 0.16, open: 1 };
const SOIL = { kind: KIND.leafy, tone: 1, moss: 1, open: 1 };
// Flowers and leaves for the beds: [leaf, width, height, tint].
export const FLOWERS = [[LEAVES.purple, 0.5, 0.62, [0.95, 0.9, 0.95]], [LEAVES.pink, 0.55, 0.5, [0.95, 0.9, 0.9]], [LEAVES.blossom, 0.6, 0.5, [1.05, 1.0, 0.95]], [LEAVES.sward, 1.2, 0.5, [0.8, 1.02, 0.6]], [LEAVES.fern, 0.9, 0.6, [1.1, 1.08, 0.8]]];
export const FERNS = [[LEAVES.fern, 1.1, 0.8, [1.1, 1.08, 0.8]], [LEAVES.grass, 0.8, 0.8, [1.15, 1.05, 0.75]], [LEAVES.palm, 1.3, 1.1, [1.1, 1.05, 0.8]], [LEAVES.ground, 0.9, 0.5, [1.1, 1, 0.8]]];

/* ------------------------------------------------------------------ */
/* Round the pond                                                       */
/* ------------------------------------------------------------------ */

// The outer edge of the terrace on the open side, from behind to ahead.
function rimLine() {
  const numbers = [31, 32, 33, 34, 0, 1, 2, 3, 4];
  return smoothPath(numbers.map((number) => {
    return [RIDGE[number].outer[0] + 0.5, 0, RIDGE[number].outer[1]];
  }), 8);
}

const RIM_PROFILE = [[-1.15, -9], [-1.0, -4], [-0.62, -1.2], [-0.5, 0.62, true], [-0.62, 0.72], [-0.6, 0.98, true], [0.34, 0.98, true], [0.36, 0.7, true], [0.26, 0.62], [0.26, -1]];

// Whether the rim is open at a place, for the pond to spill through.
function isSpill(pointZ) {
  return SPILLS.some((middle) => { return Math.abs(pointZ - middle) < 1.05; });
}

// Adds the rim wall. Returns its line, for the vines on it.
export function addRim(heap) {
  const line = rimLine();
  // The finer line where the openings are, so that their sides stand true.
  const fine = [];
  for (let index = 1; index < line.length; index += 1) {
    const from = line[index - 1];
    const to = line[index];
    const parts = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.7));
    for (let part = 0; part < parts; part += 1) {
      fine.push(from.map((value, place) => { return value + (to[place] - value) * (part / parts); }));
    }
  }
  let piece = [];
  // Ends a stretch of wall with a small post at either end.
  function end() {
    if (piece.length > 1) {
      addDrawn(heap, piece, RIM_PROFILE, { ...WHITE, moss: 0.3 });
      for (const corner of [piece[0], piece[piece.length - 1]]) {
        if (corner[2] < -12 && corner[2] > -32) {
          addTurned(heap, [[0.72, -2.4], [0.6, 0.6], [0.78, 0.9], [0.8, 1.2, true], [0.5, 1.36], [0, 1.42]], { x: corner[0] - 0.12, y: 0, z: corner[2], around: 10, ...WHITE });
        }
      }
    }
    piece = [];
  }
  for (const corner of fine) {
    if (isSpill(corner[2])) {
      end();
    } else {
      piece.push(corner);
    }
  }
  end();
  // The sills that the water runs over.
  for (const middle of SPILLS) {
    const at = fine.reduce((best, corner) => {
      if (Math.abs(corner[2] - middle) < Math.abs(best[2] - middle)) {
        return corner;
      }
      return best;
    });
    addDrawn(heap, [[at[0], 0, middle + 1.2], [at[0], 0, middle], [at[0], 0, middle - 1.2]], [[-1.15, -9], [-0.9, -4], [-0.72, -0.9], [-0.95, -0.44], [-0.7, WATER - 0.06], [0.1, WATER - 0.09], [0.3, -1]], { ...WHITE, moss: 0.45 });
  }
  return fine;
}

// Adds the low kerb along the pond's near side, and the long curved planters
// that stand on both sides of the angler.
export function addKerbs(heap) {
  const near = smoothPath([POND[20], POND[21], POND[22], POND[0], POND[1], POND[2], POND[3], POND[4]].map((corner) => {
    return [corner[0], 0, corner[1]];
  }), 5);
  addDrawn(heap, near, [[-0.34, -1.2], [-0.32, 0.12], [-0.24, 0.2, true], [0.3, 0.2, true], [0.36, 0.13], [0.38, -0.3]], { ...WHITE, moss: 0.3 });
  for (const planter of PLANTERS) {
    addPlanter(heap, planter);
  }
}

// Long planters: a curved line down their middle, half their width, their height.
export const PLANTERS = [
  { line: [[-7.4, -1.6], [-10.5, -1.9], [-13.8, -3.2], [-17, -5.6], [-20, -7.4]], half: 0.95, height: 0.82 },
  { line: [[7.6, -1.5], [10.6, -1.7], [13.6, -2.9], [16.6, -4.6]], half: 0.95, height: 0.82 },
  { line: [[-22.6, 5.6], [-24.6, 1.6], [-25, -3]], half: 0.8, height: 0.7 },
  { line: [[27.6, 3.2], [28.6, -3], [29.2, -10], [31, -17], [33.6, -21.5]], half: 0.62, height: 1.15 },
  { line: [[-7.6, 14.8], [-8, 11], [-6.2, 8]], half: 0.85, height: 0.72 },
  { line: [[9.8, 13.6], [10.6, 10], [9, 7.4]], half: 0.85, height: 0.72 },
  { line: [[-7.6, 31], [-6.6, 36], [-2, 40]], half: 0.85, height: 0.72 },
];

// Adds one long planter with rounded ends, and its soil.
function addPlanter(heap, planter) {
  const middle = smoothPath(planter.line.map((corner) => { return [corner[0], 0, corner[1]]; }), 5);
  // Once round it, so that its wall is one closed line.
  const sides = [[], []];
  middle.forEach((corner, index) => {
    const before = middle[Math.max(0, index - 1)];
    const after = middle[Math.min(middle.length - 1, index + 1)];
    const long = Math.hypot(after[0] - before[0], after[2] - before[2]);
    const share = index / (middle.length - 1);
    // Its ends are drawn in to a blunt point.
    const wide = planter.half * Math.pow(Math.max(0.04, Math.sin(Math.min(1, Math.max(0, share * 0.94 + 0.03)) * 3.1416)), 0.42);
    const awayX = (-(after[2] - before[2]) / long) * wide;
    const awayZ = ((after[0] - before[0]) / long) * wide;
    sides[0].push([corner[0] - awayX, 0, corner[2] - awayZ]);
    sides[1].push([corner[0] + awayX, 0, corner[2] + awayZ]);
  });
  const round = sides[0].concat(sides[1].reverse());
  addDrawn(heap, round, [[-0.16, -0.4], [-0.12, planter.height * 0.66], [-0.2, planter.height * 0.84], [-0.2, planter.height, true], [0.14, planter.height, true], [0.14, planter.height - 0.3]], { ...WHITE, moss: 0.34, isClosed: true });
  let former = null;
  for (let index = 0; index < sides[0].length; index += 1) {
    const left = sides[0][index];
    const right = sides[1][sides[1].length - 1 - index];
    const mark = [KIND.leafy, 1, 1, 1];
    const row = [0, 0.5, 1].map((share) => {
      return heap.corner(left[0] + (right[0] - left[0]) * share, planter.height - 0.14 + 0.2 * Math.sin(share * 3.1416), left[2] + (right[2] - left[2]) * share, mark, index, share);
    });
    if (former !== null) {
      for (let part = 1; part < 3; part += 1) {
        heap.face(former[part - 1], former[part], row[part - 1]);
        heap.face(former[part], row[part], row[part - 1]);
      }
    }
    former = row;
  }
}

// Plants the long planters: flowers, ferns, and vines over their sides.
export function dressPlanters(leaves, random, share) {
  for (const planter of PLANTERS) {
    const line = smoothPath(planter.line, 6);
    for (const corner of line) {
      plantBed(leaves, random, corner, planter.half * 0.8, Math.ceil(3.4 * share), FLOWERS.concat(FERNS.slice(0, 2)), () => { return planter.height - 0.02; });
      if (random() < 0.8 * share) {
        const way = random() * 6.3;
        hangVines(leaves, random, [corner[0] + Math.cos(way) * planter.half, planter.height + 0.05, corner[1] + Math.sin(way) * planter.half], -way + 1.57, 1, planter.height * (0.6 + 0.4 * random()), LEAVES.vine, 1.05);
      }
    }
  }
}

// Hangs vines over the rim wall on the outside, thick and thin.
export function dressRim(leaves, random, line, step) {
  for (let index = 1; index < line.length; index += step) {
    const corner = line[index];
    if (isSpill(corner[2]) || random() < 0.24) {
      continue;
    }
    const before = line[index - 1];
    const turn = Math.atan2(-(corner[2] - before[2]), corner[0] - before[0]);
    let kind = LEAVES.curtain;
    if (random() < 0.4) {
      kind = LEAVES.vine;
    }
    hangVines(leaves, random, [corner[0] - 0.66, 1, corner[2]], turn, 1.8 + random() * 1.4, 1.2 + random() * random() * 6, kind, 1);
  }
}

/* ------------------------------------------------------------------ */
/* Urns, lamps, round planters                                          */
/* ------------------------------------------------------------------ */

const URNS = [[-8.2, 1, 1.15], [8.4, 1.2, 1.15], [-23.4, 10.6, 1], [7.6, 28.6, 1.1], [-5.4, 47, 1.1], [13.6, 47.4, 1.1], [19.4, 5.4, 1], [28.4, -24.8, 0.9]];

// Adds the faceted white urns that stand along the walk, with their soil.
export function addUrns(heap, fine) {
  for (const [x, z, size] of URNS) {
    const y = groundHeight(x, z) - 0.05;
    addTurned(heap, [[0.42, 0], [0.4, 0.1, true], [0.24, 0.2], [0.3, 0.36], [0.62, 0.74], [0.72, 1.08], [0.6, 1.34], [0.66, 1.42, true], [0.54, 1.42, true], [0.5, 1.28]].map((row) => { return [row[0] * size, row[1] * size].concat(row.slice(2)); }), { x, y, z, around: Math.max(8, Math.round(9 * fine)), ...WHITE, waves: [6, 0.04] });
    addTurned(heap, [[0.56 * size, 1.3 * size], [0, 1.4 * size]], { x, y, z, around: 8, ...SOIL });
  }
}

export function dressUrns(leaves, random, share) {
  for (const [x, z, size] of URNS) {
    const y = groundHeight(x, z) + 1.3 * size;
    plantBed(leaves, random, [x, z], 0.4 * size, Math.ceil(7 * share), FLOWERS, () => { return y; });
  }
}

const LAMPS = [[-9.8, 0.1], [12.4, 0.2], [-1.6, 11.6], [7.2, 13.6], [-6.6, 25.4], [0.4, 37.4], [11.6, 44.6], [-3.4, 58.6], [3.6, 59.4], [21, 1.4], [26.6, -21.4], [-19.8, 17.8], [-14.4, 24.2]];

// Adds small teal lamps along the walk: a white claw with a light in it.
export function addLamps(heap, fine) {
  for (const [x, z] of LAMPS) {
    const y = groundHeight(x, z) - 0.04;
    addTurned(heap, [[0.24, 0], [0.18, 0.14], [0.08, 0.2], [0.12, 0.34], [0.05, 0.62], [0.0, 0.72]], { x, y, z, around: Math.round(8 * fine), ...WHITE });
    addTurned(heap, [[0.125, 0.22], [0.15, 0.33], [0.1, 0.46]], { x, y, z, around: 7, kind: KIND.glow, tone: 1.1, moss: 0, open: 1 });
  }
}

// Adds the two round planters on the walk: a white ring with soil in it.
export function addRoundPlanters(heap, fine) {
  for (const thing of [RING_PLANTER, TREE_PLANTER]) {
    const { x, z, radius } = thing;
    addTurned(heap, [[radius, -0.3], [radius + 0.04, 0.34], [radius + 0.16, 0.46], [radius + 0.16, 0.66, true], [radius - 0.46, 0.68, true], [radius - 0.5, 0.4]], { x, y: 0, z, around: Math.round(34 * fine), ...WHITE, moss: 0.3 });
    addTurned(heap, [[radius - 0.44, 0.52], [radius * 0.6, 0.82], [0, 1.02]], { x, y: 0, z, around: Math.round(22 * fine), ...SOIL });
  }
}

/* ------------------------------------------------------------------ */
/* The pools                                                            */
/* ------------------------------------------------------------------ */

// Adds the pool of banded marble: a shallow bowl under a skin of water, benches
// with small lights round it, horns, and the blade in its white claw.
export function addOnyxPool(heap, fine) {
  const { x, z, radius } = ONYX;
  const around = Math.round(56 * fine);
  // The bowl is drawn by its own polar places: how far out, and the turn.
  let former = null;
  const rings = Math.round(9 * fine);
  for (let ring = 0; ring <= rings; ring += 1) {
    const reach = radius * (1 - ring / rings);
    const row = [];
    for (let side = 0; side <= around; side += 1) {
      const angle = (side / around) * Math.PI * 2;
      row.push(heap.corner(x + Math.cos(angle) * reach, 0.12, z - Math.sin(angle) * reach, [KIND.onyx, 1, 0, 1], reach, angle));
    }
    if (former !== null) {
      for (let index = 1; index < row.length; index += 1) {
        heap.face(former[index - 1], former[index], row[index - 1]);
        heap.face(former[index], row[index], row[index - 1]);
      }
    }
    former = row;
  }
  addTurned(heap, [[radius + 0.62, -0.4], [radius + 0.6, 0.2], [radius + 0.5, 0.28, true], [radius + 0.02, 0.26, true], [radius - 0.06, 0.02]], { x, y: 0, z, around, ...WHITE });
  // The island of grass in it.
  addTurned(heap, [[3.05, 0.02], [3.1, 0.4], [2.96, 0.5, true], [2.7, 0.5, true], [2.6, 0.42]], { x: x - 2.6, y: 0, z: z + 1.2, around: Math.round(26 * fine), ...WHITE, moss: 0.4, squash: 0.8 });
  addTurned(heap, [[2.66, 0.4], [1.4, 0.7], [0, 0.86]], { x: x - 2.6, y: 0, z: z + 1.2, around: Math.round(18 * fine), ...SOIL, squash: 0.8 });
  for (const [from, to] of [[0.5, 1.35], [2.0, 2.9], [3.7, 4.5], [5.3, 6.0]]) {
    addBench(heap, { x, z, radius: radius + 2.1, from, to, y: 0 }, fine);
  }
  addHorn(heap, [x + 10.6, 0.1, z + 8.6], 7.4, 2, fine, 0.7);
  addHorn(heap, [x + 13.4, 0.1, z - 5], 6.4, 1.8, fine, -0.4);
  addBlade(heap, [x - 11.4, 0.1, z + 10.4], 11.6, 0.6, 0.03, fine);
}

// Adds a curved white bench with a teal light under its seat.
export function addBench(heap, bench, fine) {
  const line = [];
  const light = [];
  const steps = Math.max(5, Math.round(9 * fine));
  for (let step = 0; step <= steps; step += 1) {
    const angle = bench.from + ((bench.to - bench.from) * step) / steps;
    line.push([bench.x + Math.cos(angle) * bench.radius, bench.y, bench.z - Math.sin(angle) * bench.radius]);
    if (step > 0 && step < steps) {
      light.push([bench.x + Math.cos(angle) * (bench.radius - 0.3), bench.y + 0.3, bench.z - Math.sin(angle) * (bench.radius - 0.3), 0.045]);
    }
  }
  // The line runs to the left as seen from the middle: its right hand is outside.
  addDrawn(heap, line, [[-0.3, 0], [-0.24, 0.32], [-0.46, 0.4], [-0.46, 0.52, true], [0.26, 0.54, true], [0.36, 1.02], [0.46, 1.04, true], [0.44, 0]], { ...WHITE, sizeAt: (share) => { return 0.72 + 0.28 * Math.sin(share * 3.1416); } });
  addTube(heap, light, { kind: KIND.glow, tone: 1, moss: 0, open: 1, around: 4 });
}

// Adds the upper pool on the right, the round basin of stones, and the veiled
// statues along the cliff.
export function addRightPools(heap, fine) {
  const pool = UPPER_POOL;
  const around = Math.round(36 * fine);
  const squash = pool.radiusZ / pool.radiusX;
  addTurned(heap, [[pool.radiusX + 0.3, -0.6], [pool.radiusX + 0.26, 0.8], [pool.radiusX + 0.36, 0.98], [pool.radiusX + 0.34, 1.2, true], [pool.radiusX - 0.16, 1.22, true], [pool.radiusX - 0.2, 0.6]], { x: pool.x, y: 0, z: pool.z, around, squash, ...WHITE, moss: 0.36 });
  addTurned(heap, [[pool.radiusX - 0.1, 0], [pool.radiusX * 0.5, 0], [0, 0]], { x: pool.x, y: pool.height, z: pool.z, around, squash, kind: KIND.still, tone: 1, moss: 0.6, open: 1 });
  addTurned(heap, [[BASIN.radius + 0.5, -1.4], [BASIN.radius + 0.24, BASIN.height * 0.6], [BASIN.radius + 0.5, BASIN.height + 0.02], [BASIN.radius + 0.46, BASIN.height + 0.26, true], [BASIN.radius - 0.1, BASIN.height + 0.28, true], [BASIN.radius - 0.16, BASIN.height - 0.4]], { x: BASIN.x, y: 0, z: BASIN.z, around, ...WHITE, moss: 0.32 });
  addTurned(heap, [[BASIN.radius - 0.1, 0], [BASIN.radius * 0.5, 0], [0, 0]], { x: BASIN.x, y: BASIN.height - 0.08, z: BASIN.z, around, kind: KIND.still, tone: 0.8, moss: 0, open: 1 });
  STATUES.forEach((place, index) => {
    addStatue(heap, place[0], groundHeight(place[0], place[1]) - 0.2, place[1], index, fine);
  });
}

// Adds a slim veiled woman of blue-white stone, about seven metres high.
function addStatue(heap, x, y, z, index, fine) {
  const around = Math.round(20 * fine);
  const base = { x, z, around, kind: KIND.veil, tone: 1, moss: 0, open: 1 };
  addTurned(heap, [[1.35, 0], [1.35, 0.5, true], [1.1, 0.6, true], [1.05, 0.9]], { ...base, y, kind: KIND.marble, moss: 0.4 });
  // Folds down to the ground, narrow at the knees and the neck, and a hood.
  const lean = 0.07 * (index - 1);
  addTurned(heap, [[1.12, 0.6], [0.86, 1.2], [0.62, 2.4], [0.6, 3.2], [0.72, 4.1], [0.56, 4.7], [0.66, 5.2], [0.62, 5.6], [0.34, 5.95], [0.4, 6.3], [0.46, 6.7], [0.4, 7.05], [0.2, 7.3], [0.02, 7.38]], { ...base, y, x: x + lean, waves: [9, 0.09], squash: 0.74 });
  // Arms folded under the veil, and the veil's two long ends.
  for (const side of [-1, 1]) {
    addTube(heap, [[x + lean - 0.1, y + 5.3, z + side * 0.5, 0.22], [x - 0.42, y + 4.6, z + side * 0.62, 0.2], [x - 0.66, y + 4.2, z + side * 0.2, 0.15], [x - 0.6, y + 4.4, z - side * 0.06, 0.1]], { kind: KIND.veil, tone: 1.02, moss: 0, open: 1, around: Math.max(5, Math.round(6 * fine)) });
    addTube(heap, [[x + 0.1, y + 6.6, z + side * 0.36, 0.14], [x + 0.36, y + 5, z + side * 0.72, 0.2], [x + 0.4, y + 3, z + side * 0.66, 0.2], [x + 0.6, y + 1, z + side * 0.92, 0.12]], { kind: KIND.veil, tone: 0.95, moss: 0, open: 1, around: Math.max(5, Math.round(6 * fine)), squash: 0.6 });
  }
}

// Adds the reflecting pool on its island over the cloud: a thin sheet of water,
// five blades of star glass and curved benches round it. The floor holds an orb.
export function addGlassPool(heap, fine) {
  const { x, z, radius, top } = GLASS_POOL;
  const around = Math.round(52 * fine);
  addTurned(heap, [[radius + 3.6, -1.2], [radius + 3.5, 0.02, true], [radius + 1.6, 0.06, true], [radius + 1.5, 0.16, true], [radius + 0.2, 0.18, true], [radius, 0.02]], { x, y: top - 0.1, z, around, ...WHITE, moss: 0.24 });
  addTurned(heap, [[radius + 0.1, 0], [radius * 0.6, 0], [0, 0]], { x, y: top - 0.02, z, around, kind: KIND.still, tone: 1.6, moss: 1, open: 1 });
  [[0.5, 0.86, 9.5], [1.75, 0.92, 13], [3.0, 0.88, 10.5], [4.3, 0.9, 14.5], [5.5, 0.84, 9]].forEach((row, index) => {
    const way = row[0];
    addBlade(heap, [x + Math.cos(way) * radius * row[1], top - 0.1, z - Math.sin(way) * radius * row[1]], row[2], way + 1.57, 0.035 * (index - 2), fine);
  });
  for (const [from, to] of [[-0.15, 0.25], [1.0, 1.5], [2.2, 2.75], [3.4, 4.0], [4.7, 5.2]]) {
    addBench(heap, { x, z, radius: radius + 2.4, from, to, y: top - 0.04 }, fine);
  }
}

/* ------------------------------------------------------------------ */
/* The harp gate and the door                                           */
/* ------------------------------------------------------------------ */

// Where the middle of a harp's crescent runs, `share` of the way up; `side` is
// -1 or 1.
function harpAt(side, share) {
  const swing = Math.sin(Math.min(3.05, share * 3.0 + 0.08));
  return [HARP.x + side * (4.3 + 3.0 * swing - 0.9 * share), 0.9 + HARP.height * share, HARP.z];
}

// How thick the crescent is there.
function harpThick(share) {
  return 0.24 + 0.44 * Math.pow(Math.sin(Math.min(1, share * 0.8 + 0.12) * 3.1416), 0.8) + 0.22 * share;
}

// Adds the harp gate: two crescents under leaves with their open sides to each
// other, a straight post and strings in each, round white pots at their feet, and
// a small red light on every post.
export function addHarp(heap, fine) {
  const steps = Math.round(18 * fine);
  for (const side of [-1, 1]) {
    const path = [];
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      const place = harpAt(side, share);
      path.push([place[0], place[1], place[2], harpThick(share)]);
    }
    addTube(heap, path, { ...WHITE, moss: 0.62, around: Math.round(9 * fine), squash: 0.72 });
    // Its head is cut off flat, a white tooth that points at its twin.
    const head = harpAt(side, 1);
    addTube(heap, [[head[0] + side * 0.7, head[1] - 0.6, head[2], 0.62], [head[0] - side * 0.3, head[1] + 0.3, head[2], 0.62], [head[0] - side * 1.1, head[1] + 1.05, head[2], 0.66], [head[0] - side * 1.14, head[1] + 1.09, head[2], 0.02]], { ...WHITE, around: 4, squash: 0.7 });
    // Dark ropes of root wind up it.
    for (let rope = 0; rope < 3; rope += 1) {
      const wound = [];
      for (let step = 0; step <= steps; step += 1) {
        const share = step / steps;
        const place = harpAt(side, share);
        const angle = share * 11 + rope * 2.1;
        const reach = harpThick(share) * 1.02;
        wound.push([place[0] + Math.cos(angle) * reach, place[1], place[2] + Math.sin(angle) * reach * 0.8, 0.13 - 0.06 * share]);
      }
      addTube(heap, wound, { kind: KIND.bark, tone: 1, moss: 0.4, open: 1, around: Math.max(4, Math.round(5 * fine)), knots: 0.3, seed: 311 + rope + side });
    }
    // The post and its strings.
    const postX = HARP.x + side * 3.7;
    addTube(heap, [[postX, 0.9, HARP.z, 0.27], [postX, 7, HARP.z, 0.24], [postX, HARP.height + 0.7, HARP.z, 0.2]], { ...WHITE, tone: 0.88, around: Math.round(7 * fine) });
    for (let string = 0; string < 3; string += 1) {
      const out = HARP.x + side * (4.3 + string * 0.45);
      const low = 1.6 + string * 1.1;
      addTube(heap, [[out, low, HARP.z, 0.045], [out, 7, HARP.z, 0.04], [out, HARP.height + 0.2 - string * 0.5, HARP.z, 0.045]], { kind: KIND.marble, tone: 1.15, moss: 0, open: 1, around: 4 });
    }
    addTube(heap, [[postX, 3.6, HARP.z - 0.28, 0.07], [postX, 4.7, HARP.z - 0.28, 0.07]], { kind: KIND.glow, tone: 1.25, moss: 1, open: 1, around: 4 });
    addTube(heap, [[postX, 3.6, HARP.z + 0.28, 0.07], [postX, 4.7, HARP.z + 0.28, 0.07]], { kind: KIND.glow, tone: 1.25, moss: 1, open: 1, around: 4 });
    addTurned(heap, [[1.9, -0.3], [2.2, 0.5], [2.5, 1.0], [2.56, 1.24, true], [2.2, 1.28, true], [2.1, 1.0]], { x: HARP.x + side * 4.9, y: 0, z: HARP.z, around: Math.round(26 * fine), ...WHITE, moss: 0.3 });
    addTurned(heap, [[2.16, 1.04], [1, 1.3], [0, 1.42]], { x: HARP.x + side * 4.9, y: 0, z: HARP.z, around: Math.round(14 * fine), ...SOIL });
  }
}

export function dressHarp(leaves, random, count) {
  for (const side of [-1, 1]) {
    const line = [];
    for (let step = 1; step <= 14; step += 1) {
      line.push(harpAt(side, step / 14.6));
    }
    coatLine(leaves, random, line, [HARP.x + side * 3, 7, HARP.z], 0.85, 4, { leaf: LEAVES.ivy, tint: [0.8, 1.0, 0.8] }, 1);
    coatLine(leaves, random, line, [HARP.x + side * 3, 7, HARP.z], 0.8, 2, { leaf: LEAVES.spray, tint: [0.9, 0.9, 0.95] }, 1);
  }
  for (let index = 0; index < count; index += 1) {
    let side = -1;
    if (index % 2 === 0) {
      side = 1;
    }
    const share = 0.06 + 0.92 * random();
    const place = harpAt(side, share);
    const wide = harpThick(share) + 0.1;
    let crown = { leaf: LEAVES.ivy, tint: [1.05, 1.0, 0.75] };
    if (random() < 0.42) {
      crown = { leaf: LEAVES.spray, tint: [1.15, 0.95, 1.12] };
    }
    addClump(leaves, random, [place[0] + side * wide * 0.3, place[1], place[2] + (random() - 0.5) * wide], wide * 0.9, wide * 0.9, 3, crown);
    if (random() < 0.4) {
      hangVines(leaves, random, place, 0, 1.4 + random(), 1 + random() * 3, LEAVES.vine, 1);
    }
  }
  for (const side of [-1, 1]) {
    plantBed(leaves, random, [HARP.x + side * 4.9, HARP.z], 1.9, 18, FLOWERS.concat(FERNS), () => { return 1.2; });
  }
}

// Adds the way on: a tall pointed door in the cliff, dark behind, with two thin
// lines of light.
export function addCliffDoor(heap, fine) {
  const { x, z } = DOOR;
  const y = groundHeight(x, z - 3) - 0.1;
  for (const side of [-1, 1]) {
    const post = [];
    const light = [];
    for (let step = 0; step <= 12; step += 1) {
      const share = step / 12;
      const out = side * 2.2 * Math.sqrt(Math.max(0, 1 - Math.pow(share, 2.3)));
      post.push([x + out, y + 6.6 * share, z - 1.7, 0.46 - 0.2 * share]);
      light.push([x + out * 0.8, y + 6.1 * share, z - 1.75, 0.05]);
    }
    addTube(heap, post, { ...WHITE, around: Math.round(8 * fine) });
    addTube(heap, light, { kind: KIND.glow, tone: 0.9, moss: 0, open: 1, around: 4 });
  }
  // The dark behind it: a leaf of the door on either side, folded shut.
  const mark = [KIND.dark, 0.9, 0, 0.6];
  const middle = heap.corner(x, y + 2.4, z - 1.05, mark);
  let former = -1;
  for (let step = 0; step <= 20; step += 1) {
    const share = (step / 20) * 2 - 1;
    const out = 2.3 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.abs(share), 2.3)));
    const corner = heap.corner(x + Math.sign(share) * out, y + 6.7 * (1 - Math.abs(share)) - 0.2, z - 1.1, mark, share, 0);
    if (former >= 0) {
      heap.face(middle, former, corner);
    }
    former = corner;
  }
}

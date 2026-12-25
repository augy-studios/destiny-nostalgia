// Explore: what stands round the Sanctified Mind's lake: the dark grooved wall
// on the right, the mossy cliffs, the ruin islands with their pale trees, the
// black spikes left-behind, the loose spires and hills behind, and the two rails
// that run on into the haze.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { PALE, PLATING } from "./sanctified-mind-around-look.js";
import { addCrown, addVexStone, ORANGE_SHARD } from "./sanctified-mind-around-arena.js";
import { addBlock, addCliff, addDrip, addLeafCard, addShard, addSpike, addTree, frameAt } from "./sanctified-mind-around-shapes.js";

const PALE_STONE = [0.8, 0.94, 0.96];
const BARK = [0.3, 0.32, 0.36];

// How much finer or coarser things are cut, by quality.
export function finenessFor(quality) {
  if (quality === "high") {
    return 0.53;
  }
  if (quality === "medium") {
    return 0.322;
  }
  return 0.118;
}

// How many splinters lean on each big spike, by the same fineness.
function splintersFor(finer) {
  if (finer > 0.5) {
    return 4;
  }
  if (finer > 0.2) {
    return 2;
  }
  return 1;
}

/* ------------------------------------------------------------------ */
/* Right                                                                */
/* ------------------------------------------------------------------ */

// The spires at the end of the dark wall, and the teeth that fall away from
// it: x, z, height, wide, thin.
const WALL_SPIRES = [
  [87, 49, 50, 9, 6], [81.5, 55, 40, 6, 4], [90, 60, 44, 8, 5], [80, 63, 29, 6, 4], [87, 71, 24, 8, 5], [74, 70, 17, 6, 4],
  [77, 79, 13, 7, 4], [68, 78, 9, 5, 4], [63, 84, 11, 5, 3], [70, 90, 8, 7, 5], [57, 88, 5, 4, 3],
];

// The huge dark wall and the spires on its end. Returns tops.
export function addDarkWall(heap, random, quality) {
  const finer = finenessFor(quality);
  const tops = [];
  tops.push(addCliff(heap, { spine: [[93, -62, 10, 46], [97, -50, 13, 55], [94, -34, 14, 56], [98, -10, 14, 55], [96, 14, 13, 53], [91, 40, 10, 45]], foot: -4, columns: Math.round(330 * finer), rows: Math.round(22 * finer) + 2, rings: Math.round(5 * finer) + 1, groove: 6.4, depth: 3.1, lean: 0.12, rounding: 0.12, ragged: 6, teeth: 0.13, bays: 5.5, crags: 9, colour: [0.075, 0.096, 0.08], tile: 21, seed: 411, mossTop: 0.95, mossSide: 0.42 }));
  // Spires that stand up out of its top toward the end.
  for (const [x, z, height, wide] of [[93, 38, 63, 6], [91, 44, 55, 5], [96, 27, 66, 8], [95, 15, 62, 7], [92, 20, 59, 5], [97, -30, 63, 8]]) {
    addSpike(heap, { x, z, foot: 36, height, wide, thin: wide * 0.7, turn: random() * 3, leanX: random() * 2, leanZ: (random() - 0.3) * 4, blunt: random() * 0.7, columns: Math.round(12 * finer) + 3, rows: Math.round(12 * finer) + 2, seed: Math.round(x * 5 + z), colour: [0.12, 0.146, 0.138], moss: 0.3, tile: 7 });
  }
  // Lower shoulders that stand out from its face, and break its foot up.
  for (const [startX, startZ, endX, endZ, half, height] of [[84, -58, 85, -46, 5, 17], [82, -38, 80, -22, 5, 11], [84, -12, 82, 2, 6, 24], [80, 16, 78, 30, 5, 13]]) {
    tops.push(addCliff(heap, { spine: [[startX, startZ, half, height * 0.8], [(startX + endX) / 2 - 1, (startZ + endZ) / 2, half, height], [endX, endZ, half, height * 0.6]], foot: -3, columns: Math.round(64 * finer), rows: Math.round(12 * finer) + 2, rings: Math.round(4 * finer) + 1, groove: 4.4, depth: 1.8, lean: 0.16, rounding: 0.16, ragged: height * 0.3, teeth: 0.15, colour: [0.08, 0.104, 0.09], tile: 12, seed: 417 + Math.round(startZ), mossTop: 0.7, mossSide: 0.12 }));
  }
  for (const [x, z, height, wide, thin] of WALL_SPIRES) {
    addSpike(heap, { x, z, foot: -3, height, wide: wide * 1.3, thin: thin * 1.3, turn: random() * 3, leanX: (random() - 0.7) * height * 0.12, leanZ: (random() - 0.4) * height * 0.1, blunt: 0.2 + random() * 0.6, splinters: splintersFor(finer), columns: Math.round(12 * finer) + 3, rows: Math.round(16 * finer) + 3, seed: Math.round(x * 3 + z), colour: [0.1, 0.134, 0.13], moss: 0.16, tile: 7 });
  }
  // Broken rock along its foot.
  for (let rock = 0; rock < 15; rock += 1) {
    const z = -62 + rock * 7 + random() * 5;
    const height = 1.5 + random() * random() * 9;
    addSpike(heap, { x: 74 + random() * 6 + Math.abs(z + 20) * 0.03, z, foot: -2, height, wide: 4 + random() * 5, thin: 3 + random() * 3, turn: random() * 3, leanX: random() * 2, leanZ: (random() - 0.5) * 2, blunt: 0.5, columns: Math.round(9 * finer) + 3, rows: Math.round(8 * finer) + 2, seed: 500 + rock, colour: [0.13, 0.17, 0.16], moss: 0.5, tile: 5 });
  }
  return tops;
}

// The mossy yellow-green cliff front-right, the white broken blocks at its foot
// and the ruin island before it. Returns tops.
export function addMossyCliff(THREE, heap, shards, drips, random, quality) {
  const finer = finenessFor(quality);
  const tops = [];
  tops.push(addCliff(heap, { spine: [[38, -119, 9, 19], [50, -117, 12, 31], [65, -111, 14, 44], [80, -100, 12, 38], [89, -91, 9, 25]], foot: -4, columns: Math.round(170 * finer), rows: Math.round(18 * finer) + 2, rings: Math.round(6 * finer) + 1, groove: 5.2, depth: 1.9, lean: 0.1, rounding: 0.3, ragged: 7, teeth: 0.13, bays: 4.4, crags: 8, colour: [0.42, 0.44, 0.31], tile: 13, seed: 431, mossTop: 1, mossSide: 0.8 }));
  // A lower shoulder of it that comes forward.
  tops.push(addCliff(heap, { spine: [[70, -96, 6, 13], [79, -87, 6, 9]], foot: -3, columns: Math.round(56 * finer), rows: Math.round(10 * finer) + 2, rings: Math.round(4 * finer) + 1, groove: 3.6, depth: 1.2, lean: 0.14, rounding: 0.3, ragged: 4, teeth: 0.16, colour: [0.36, 0.45, 0.34], tile: 10, seed: 433, mossTop: 1, mossSide: 0.6 }));
  // Thin splinters at its left end.
  for (const [x, z, height, wide] of [[29, -114, 17, 3.4], [25.5, -116, 11, 3], [32, -109, 9, 3.6], [22, -112, 5, 2.6]]) {
    addSpike(heap, { x, z, foot: -3, height, wide, thin: wide * 0.7, turn: random() * 3, leanX: random() * 1.5 - 1, leanZ: 0.5, blunt: 0.1, columns: Math.round(9 * finer) + 3, rows: Math.round(10 * finer) + 2, seed: Math.round(x * 5 - z), colour: [0.3, 0.35, 0.3], moss: 0.5, tile: 5 });
  }
  let cuts = 4;
  if (quality === "medium") {
    cuts = 3;
  } else if (quality === "low") {
    cuts = 1;
  }
  // The blocks at its foot, leaning on each other like tents.
  for (const [x, z, size] of [[41, -98, 5], [46, -96, 7], [51, -99, 4], [60, -95, 8], [66, -97, 5], [56, -92, 3.4], [71, -90, 6]]) {
    for (const side of [-1, 1]) {
      addBlock(THREE, heap, frameAt(THREE, x + side * size * 0.24, size * 0.36, z + random(), 0.3 + random() * 0.4, 0.1, side * (0.4 + random() * 0.24)), { size: [size * 0.34, size * (0.9 + random() * 0.3), size * (0.6 + random() * 0.4)], cuts, wear: 0.35, taper: 0.8, surface: PALE, moss: 0.2, colour: [0.78, 0.9, 0.88], tile: 5, random });
    }
  }
  // The island with the pale ruins and the burnt slivers.
  const island = { foot: -2.4, groove: 2.6, depth: 0.7, lean: 0.08, rounding: 0.12, teeth: 0.24, bays: 1.8, broken: 1.4, crags: 0.6, colour: [0.28, 0.33, 0.3], tile: 6 };
  tops.push(addCliff(heap, Object.assign({}, island, { spine: [[52, -42, 7, 2.4], [59, -50, 8.5, 3.4], [66, -54, 6, 2.6]], columns: Math.round(90 * finer), rows: Math.round(8 * finer) + 2, rings: Math.round(6 * finer) + 1, ragged: 1.2, seed: 441, mossTop: 1, mossSide: 0.45 })));
  tops.push(addCliff(heap, Object.assign({}, island, { spine: [[60, -17, 5, 1.6], [66, -23, 6, 2.4]], columns: Math.round(60 * finer), rows: Math.round(6 * finer) + 2, rings: Math.round(5 * finer) + 1, ragged: 0.9, seed: 443, mossTop: 1, mossSide: 0.4 })));
  addRuins(THREE, heap, shards, drips, random, quality, tops, [
    { x: 53, z: -44, height: 5.2, isBurnt: true }, { x: 58.5, z: -48, height: 7.6, isBurnt: true }, { x: 63, z: -53, height: 5.6, isBurnt: true }, { x: 56.5, z: -53, height: 3.4, isBurnt: false }, { x: 63, z: -20, height: 5.8, isBurnt: true },
  ]);
  return tops;
}

/* ------------------------------------------------------------------ */
/* Left                                                                 */
/* ------------------------------------------------------------------ */

// Stands Vex stones and pale blocks on islands. `tops` are the islands' tops.
function addRuins(THREE, heap, shards, drips, random, quality, tops, places) {
  let detail = 3;
  let slivers = 12;
  let count = 4;
  if (quality === "medium") {
    detail = 2;
    slivers = 6;
  } else if (quality === "low") {
    detail = 1;
    slivers = 3;
    count = 2;
  }
  for (const place of places) {
    const ground = topOf(tops, place.x, place.z);
    addVexStone(THREE, heap, drips, random, { x: place.x, z: place.z, foot: ground - 0.4, height: place.height, turn: random() * 3, leanX: (random() - 0.5) * 0.24, leanZ: (random() - 0.5) * 0.24, cap: Math.floor(random() * 2), detail, isBurnt: place.isBurnt });
    if (place.isBurnt) {
      addCrown(THREE, shards, random, { x: place.x, y: ground + place.height * 0.86, z: place.z, wide: place.height * 0.36, high: place.height * 0.5, count: slivers * 8, colour: ORANGE_SHARD });
    }
    for (let block = 0; block < count; block += 1) {
      const turn = random() * 6.28;
      const x = place.x + Math.cos(turn) * (2 + random() * 2.6);
      const z = place.z + Math.sin(turn) * (2 + random() * 2.6);
      const wide = 0.8 + random() * 2.2;
      const high = 0.6 + random() * random() * 2.6;
      let surface = PALE;
      if (random() < 0.24) {
        surface = PLATING;
      }
      addBlock(THREE, heap, frameAt(THREE, x, topOf(tops, x, z) + high * 0.4, z, random() * 3, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3), { size: [wide, high, wide * (0.6 + random() * 0.5)], cuts: detail, wear: 0.12, taper: 0.92, surface, moss: 0.4, colour: PALE_STONE, tile: 3, random });
    }
  }
}

// The highest of `tops` at a place, or the milk.
export function topOf(tops, pointX, pointZ) {
  let height = -0.4;
  for (const topAt of tops) {
    const top = topAt(pointX, pointZ);
    if (top !== null) {
      height = Math.max(height, top);
    }
  }
  return height;
}

// The ruin islands front-left with their trees and terraces, the tall leaning
// stone, and the flat-topped ribbed cliff behind. Returns { tops, islands }.
export function addLeftSide(THREE, heap, shards, drips, leaves, random, quality) {
  const finer = finenessFor(quality);
  const rock = { foot: -2.6, groove: 3.4, depth: 1.25, lean: 0.08, rounding: 0.06, teeth: 0.26, colour: [0.27, 0.32, 0.27], tile: 6, ragged: 1.6, bays: 2.6, broken: 3.2, crags: 1.1 };
  const islands = [];
  islands.push(addCliff(heap, Object.assign({}, rock, { spine: [[-61, -28, 7, 4.8], [-66, -37, 9.5, 6.4], [-69, -48, 7, 8.4]], columns: Math.round(120 * finer), rows: Math.round(10 * finer) + 2, rings: Math.round(9 * finer) + 1, seed: 451, mossTop: 1, mossSide: 0.3 })));
  islands.push(addCliff(heap, Object.assign({}, rock, { spine: [[-56, -64, 6, 6.0], [-66, -70, 7.5, 8.2]], columns: Math.round(80 * finer), rows: Math.round(10 * finer) + 2, rings: Math.round(6 * finer) + 1, seed: 457, mossTop: 1, mossSide: 0.32 })));
  islands.push(addCliff(heap, Object.assign({}, rock, { spine: [[-80, -12, 6, 5.0], [-84, -24, 7, 8.6]], columns: Math.round(80 * finer), rows: Math.round(10 * finer) + 2, rings: Math.round(6 * finer) + 1, seed: 461, mossTop: 1, mossSide: 0.3 })));
  // The cliff behind, cut into upright ribs, its lip bright with moss.
  const cliffs = [];
  cliffs.push(addCliff(heap, { spine: [[-70, -108, 9, 24], [-92, -96, 11, 31], [-103, -66, 11, 34], [-104, -34, 10, 29], [-101, -10, 8, 20]], foot: -4, columns: Math.round(250 * finer), rows: Math.round(16 * finer) + 2, rings: Math.round(4 * finer) + 1, groove: 6.6, depth: 3.4, lean: 0.08, rounding: 0.1, ragged: 4, teeth: 0.1, bays: 5, crags: 9, colour: [0.2, 0.23, 0.18], tile: 13, seed: 463, mossTop: 1, mossSide: 0.62 }));
  addRuins(THREE, heap, shards, drips, random, quality, islands, [
    { x: -60, z: -30, height: 4.4, isBurnt: false }, { x: -69.5, z: -45, height: 6.8, isBurnt: false }, { x: -64, z: -41, height: 3.2, isBurnt: false }, { x: -58, z: -65, height: 5.4, isBurnt: false }, { x: -67, z: -71, height: 4.8, isBurnt: false }, { x: -82, z: -20, height: 6.4, isBurnt: false },
  ]);
  addDecking(THREE, heap, random, islands, -63.5, -33.5);
  addDecking(THREE, heap, random, islands, -66.5, -30.5);
  // Stepped terraces of old stone against the higher end.
  let cuts = 4;
  if (quality !== "high") {
    cuts = 2;
  }
  for (let step = 0; step < 5; step += 1) {
    addBlock(THREE, heap, frameAt(THREE, -70.5 - step * 0.7, 7.9 + step * 0.62, -49 - step * 0.8, 0.5 + (random() - 0.5) * 0.1, 0.02, 0.03), { size: [7 - step * 1.0, 1.1, 5 - step * 0.6], cuts, wear: 0.18, taper: 0.97, surface: PALE, moss: 0.55, colour: PALE_STONE, tile: 4, random });
  }
  addLeaningStone(THREE, heap, shards, drips, random, quality);
  let levels = 4;
  let blossom = 2;
  if (quality !== "high") {
    levels = 3;
    blossom = 4;
  }
  if (quality === "low") {
    levels = 2;
    blossom = 5;
  }
  for (const [x, z, height] of [[-66.5, -42.5, 9.4], [-61.5, -67.5, 8.6], [-84, -16.5, 7.8], [-60.5, -33.5, 6.6]]) {
    addTree(THREE, heap, leaves, { x, y: topOf(islands, x, z), z, height, levels, twist: 0.7, random, colour: BARK, moss: 0.2, blossom });
  }
  // The dead one in the middle, and bare ones on the cliffs.
  addTree(THREE, heap, null, { x: -64.8, y: topOf(islands, -64.8, -36), z: -36, height: 5.6, levels, twist: 1.3, random, colour: BARK, moss: 0.5, blossom: 0 });
  for (const [x, z] of [[-94, -90], [-101, -62], [-102, -38]]) {
    addTree(THREE, heap, null, { x, y: topOf(cliffs, x, z), z, height: 5 + random() * 3, levels: Math.min(levels, 3), twist: 1, random, colour: BARK, moss: 0.4, blossom: 0 });
  }
  // Black teeth along the milk, thickest at the islands' feet.
  for (const [x, z, height, wide] of [
    [-53.6, -24.6, 2.8, 2.6], [-55.4, -21.4, 4.2, 3.2], [-52.2, -28.8, 1.7, 2.2], [-59.4, -19.6, 3.0, 2.8], [-55.6, -38.4, 2.4, 2.6], [-57.8, -45.6, 3.4, 3.2],
    [-76.4, -29.6, 5.2, 3.4], [-73.6, -23.4, 3.6, 3.0], [-49.6, -58.0, 2.4, 2.8], [-51.4, -70.2, 3.8, 3.4], [-77.2, -58.6, 6.4, 4.2], [-72.4, -4.8, 4.4, 3.8],
  ]) {
    addSpike(heap, { x, z, foot: -2, height, wide, thin: wide * 0.55, turn: random() * 3, leanX: (random() - 0.5) * 1.6, leanZ: (random() - 0.5) * 1.6, blunt: 0.2, columns: Math.round(11 * finer) + 3, rows: Math.round(10 * finer) + 2, seed: Math.round(600 - x * 3 + z), colour: [0.24, 0.3, 0.29], moss: 0.75, tile: 3.4 });
  }
  return { islands, tops: islands.concat(cliffs) };
}

// Stacked slats like broken decking, sliding off the grass.
function addDecking(THREE, heap, random, tops, x, z) {
  for (let slat = 0; slat < 9; slat += 1) {
    const away = slat * 0.42;
    addBlock(THREE, heap, frameAt(THREE, x + away * 0.7, topOf(tops, x, z) + 0.5 - slat * 0.09 + random() * 0.08, z + away * 0.7, 0.8 + (random() - 0.5) * 0.12, 0.05, 0.2 + (random() - 0.5) * 0.08), { size: [3.0 + random() * 1.4, 0.13, 0.3], cuts: 1, wear: 0.05, taper: 1, surface: PLATING, moss: 0.5, colour: [0.42, 0.5, 0.46], tile: 3, random });
  }
}

// The tall pale stone that leans on the left, two great broken slabs one on the
// other with a crown of slivers, and the pieces round its foot.
function addLeaningStone(THREE, heap, shards, drips, random, quality) {
  let cuts = 6;
  if (quality === "medium") {
    cuts = 4;
  } else if (quality === "low") {
    cuts = 2;
  }
  const parent = frameAt(THREE, -59, -1, -19.5, 0.72, 0.04, 0.12);
  // One slab of it, worn through where the two meet.
  function addSlab(x, y, z, size, turn, taper) {
    addBlock(THREE, heap, frameAt(THREE, x, y, z, turn, 0, 0, parent), {
      size, cuts: [cuts, cuts + 1, cuts], wear: 0.5, taper, surface: PALE, moss: 0.26, colour: PALE_STONE, tile: 5, random,
      damage(spot) {
        return 0.5 - 0.09 * Math.abs(spot[1] + y - 8.6);
      },
    });
  }
  addSlab(0, 3.6, 0, [7.0, 10.4, 5.2], 0, 0.82);
  addSlab(-1.1, 13.4, 0.2, [5.6, 11.6, 3.8], 0.08, 0.5);
  addSlab(-4.6, 6.4, -1.2, [3.0, 13.0, 4.2], -0.1, 0.8);
  addSlab(4.4, 2.2, 1.4, [3.2, 6.0, 3.4], 0.4, 0.9);
  addBlock(THREE, heap, frameAt(THREE, 2.0, 9.4, 1.5, -0.05, 0, 0, parent), { size: [1.7, 4.6, 1.8], cuts: 1, wear: 0.1, taper: 0.9, surface: PLATING, moss: 0.1, colour: [0.5, 0.64, 0.64], tile: 3, random });
  addDrip(THREE, drips, frameAt(THREE, 1.4, 11.0, 2.5, 0.1, -0.05, 0, parent), { wide: 2.6, high: 4.4, isBurnt: false, light: 0.8, random, folds: 1, fine: 1 });
  let count = 210;
  if (quality !== "high") {
    count = 80;
  }
  for (let shard = 0; shard < count; shard += 1) {
    const up = random();
    const light = 0.4 + random() * 0.9;
    const frame = frameAt(THREE, -1.6 + (random() - 0.5) * 3.2 * (1 - up * 0.6), 18.4 + up * up * 4.2, (random() - 0.5) * 2.4 * (1 - up * 0.6), random() * 3, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3, parent);
    addShard(THREE, shards, frame, 0.07 + random() * 0.1, 0.4 + random() * 1.2, [0.34 * light, 0.5 * light, 0.86 * light], random());
  }
}

/* ------------------------------------------------------------------ */
/* Behind                                                               */
/* ------------------------------------------------------------------ */

// The black spikes left-behind: x, z, height, wide, thin. One is a very tall
// slab.
const LEFT_SPIKES = [
  [-44, 25, 6, 5, 3.4], [-49, 21, 10, 5, 3], [-54, 27, 15, 6, 4], [-51, 35, 27, 8.5, 3.6], [-60, 33, 19, 7, 4], [-57, 43, 12, 6, 4], [-66, 26, 22, 8, 5],
  [-67, 40, 24, 8, 5], [-62, 51, 15, 7, 4], [-52, 53, 8, 5, 3.4], [-73, 33, 17, 7, 5], [-74, 48, 20, 8, 5], [-58, 62, 18, 7, 4], [-48, 64, 7, 5, 3], [-66, 66, 12, 7, 5],
  [-78, 14, 14, 8, 5], [-86, 6, 18, 9, 6], [-84, 24, 25, 9, 6], [-88, 40, 22, 9, 6], [-70, 8, 7, 6, 4], [-60, 14, 4, 5, 3.4],
];

// The loose spires behind: x, z, height, wide, thin, how it leans to the side.
// The pair in the middle stands like horns.
const BACK_SPIRES = [
  [-17, 92, 23, 6.5, 4, 2.5], [-9, 94, 18, 5, 3.4, -2.5], [-31, 84, 14, 6, 4, -1], [-38, 95, 21, 7, 4, 1.4], [15, 104, 26, 8, 4.4, 1.6], [22, 100, 16, 6, 4, -1.6],
  [31, 90, 10, 6, 4, 0.8], [3, 90, 8, 5, 4, 0.5], [-48, 80, 12, 6, 4, -0.8], [38, 102, 18, 7, 5, -1.4], [46, 94, 8, 6, 4, 0.7], [-25, 106, 16, 7, 5, 0.8], [-3, 110, 13, 8, 5, -0.6],
];

// The spikes, the spires, the pale far rock like a tent and the low hills.
// Returns the hills' tops.
export function addBehind(THREE, heap, random, quality) {
  const finer = finenessFor(quality);
  for (const [x, z, height, wide, thin] of LEFT_SPIKES) {
    addSpike(heap, { x, z, foot: -2.5, height, wide: wide * 1.35, thin: thin * 1.3, turn: random() * 3, leanX: (random() - 0.4) * height * 0.16, leanZ: (random() - 0.5) * height * 0.14, blunt: 0.2 + random() * 0.8, splinters: splintersFor(finer), columns: Math.round(12 * finer) + 3, rows: Math.round(14 * finer) + 3, seed: Math.round(700 + x * 3 + z), colour: [0.13, 0.17, 0.165], moss: 0.42, tile: 6 });
  }
  for (const [x, z, height, wide, thin, lean] of BACK_SPIRES) {
    addSpike(heap, { x, z, foot: -3, height: height * 1.38, wide: wide * 1.45, thin: thin * 1.4, turn: (random() - 0.5) * 0.7, leanX: lean, leanZ: (random() - 0.5) * 2, blunt: 0.2 + random() * 0.8, splinters: splintersFor(finer), columns: Math.round(11 * finer) + 3, rows: Math.round(14 * finer) + 3, seed: Math.round(900 + x * 3 + z), colour: [0.15, 0.19, 0.195], moss: 0.24, tile: 6 });
  }
  let cuts = 4;
  if (quality !== "high") {
    cuts = 2;
  }
  addBlock(THREE, heap, frameAt(THREE, 52, 4, 104, 0.5, 0.12, 0.5), { size: [6, 13, 11], cuts, wear: 1.1, taper: 0.7, surface: PALE, moss: 0.2, colour: PALE_STONE, tile: 7, random });
  addBlock(THREE, heap, frameAt(THREE, 58, 4, 105, 0.7, -0.05, -0.55), { size: [5, 12, 10], cuts, wear: 1.1, taper: 0.7, surface: PALE, moss: 0.2, colour: PALE_STONE, tile: 7, random });
  const tops = [];
  // Low hills, closed all round, and in front the long smooth one that falls
  // from left to right; the furthest are only haze and outline.
  const hills = [[-60, 128, -5, 133, 14, 7], [-10, 146, 55, 140, 17, 10], [50, 122, 96, 112, 14, 8], [-118, 62, -98, 104, 14, 13], [104, 66, 112, 98, 13, 12], [-120, 12, -124, 48, 11, 16], [-108, -140, -30, -178, 12, 20], [4, -184, 62, -176, 12, 8], [84, -152, 126, -120, 15, 17]];
  hills.forEach(([startX, startZ, endX, endZ, half, height], index) => {
    tops.push(addCliff(heap, { spine: [[startX, startZ, half, height * 0.6], [(startX + endX) / 2, (startZ + endZ) / 2 + 3, half, height], [endX, endZ, half, height * 0.5]], foot: -4, columns: Math.round(42 * finer) + 8, rows: Math.round(6 * finer) + 2, rings: 2, groove: 9, depth: 1.8, lean: 1.0, rounding: 0.7, ragged: 6, teeth: 0.07, colour: [0.24, 0.3, 0.29], tile: 14, seed: 471 + index, mossTop: 0.8, mossSide: 0.66 }));
  });
  // The great dark ridge behind the left cliff: one long slope of layered rock
  // that falls from the left to the right, past the Mind.
  tops.push(addCliff(heap, { spine: [[-172, -20, 20, 58], [-166, -78, 24, 74], [-138, -134, 24, 62], [-88, -178, 22, 45], [-30, -204, 18, 30], [26, -218, 14, 17]], foot: -5, columns: Math.round(150 * finer) + 20, rows: Math.round(16 * finer) + 3, rings: 3, groove: 12, depth: 3.4, lean: 0.75, rounding: 0.5, ragged: 5, teeth: 0.05, bays: 5, crags: 4, colour: [0.11, 0.125, 0.11], tile: 18, seed: 497, mossTop: 0.5, mossSide: 0.3 }));
  return tops;
}

/* ------------------------------------------------------------------ */
/* Rails                                                                */
/* ------------------------------------------------------------------ */

// The two rails run on side by side past the wedge, and the left one also on
// toward you between the islands and the floor. The right one ends in a stone
// post.
export function addRails(THREE, heap, random, quality) {
  let cuts = 3;
  let piece = 5;
  if (quality !== "high") {
    cuts = 1;
    piece = 8;
  }
  const lines = [[-21.5, -60, -13, -88], [-13, -88, -10, -205], [21.5, -60, 13, -88], [13, -88, 10, -205], [-47, -31, -72, -2.6]];
  for (const [startX, startZ, endX, endZ] of lines) {
    const length = Math.hypot(endX - startX, endZ - startZ);
    const pieces = Math.max(1, Math.round(length / piece));
    const turn = Math.atan2(endX - startX, endZ - startZ);
    for (let index = 0; index < pieces; index += 1) {
      const share = (index + 0.5) / pieces;
      const sag = (fractalNoise(index * 0.9, startX, 53, 1) - 0.5) * 0.12;
      addBlock(THREE, heap, frameAt(THREE, startX + (endX - startX) * share, -0.3 + sag, startZ + (endZ - startZ) * share, turn + (random() - 0.5) * 0.008, sag * 0.05, 0), { size: [1.3, 1.24, length / pieces - 0.08 - random() * 0.12], cuts, wear: 0.09, taper: 0.94, surface: PALE, moss: 0.12, colour: [1.1, 1.36, 1.4], tile: 4, random });
    }
  }
  addBlock(THREE, heap, frameAt(THREE, 48, 0.8, -30, -0.72, 0.02, -0.03), { size: [2.6, 3.8, 2.6], cuts: 3, wear: 0.16, taper: 0.9, surface: PALE, moss: 0.3, colour: PALE_STONE, tile: 3, random });
  addBlock(THREE, heap, frameAt(THREE, 48, 2.8, -30, -0.7, 0, 0.02), { size: [3.1, 0.7, 3.1], cuts: 3, wear: 0.12, taper: 0.94, surface: PALE, moss: 0.4, colour: PALE_STONE, tile: 3, random });
}

// Vines and ferns that hang over the islands' edges. `count` cards for each.
export function addIslandLeaves(THREE, leaves, random, islands, count) {
  for (const spine of [[-60, -27, -72, -50, 9], [-55, -62, -67, -72, 7], [-79, -10, -85, -26, 6.6], [51, -40, 67, -55, 8]]) {
    for (let leaf = 0; leaf < count; leaf += 1) {
      const share = random();
      const turn = random() * 6.28;
      let away = spine[4] + 4;
      const middleX = spine[0] + (spine[2] - spine[0]) * share;
      const middleZ = spine[1] + (spine[3] - spine[1]) * share;
      while (away > 1 && topOf(islands, middleX + Math.cos(turn) * away, middleZ + Math.sin(turn) * away) < 0) {
        away -= 0.1;
      }
      const x = middleX + Math.cos(turn) * away;
      const z = middleZ + Math.sin(turn) * away;
      const top = topOf(islands, x, z);
      if (top < 0) {
        continue;
      }
      const light = 0.28 + random() * 0.34;
      if (random() < 0.6) {
        addLeafCard(THREE, leaves, frameAt(THREE, x + Math.cos(turn) * 0.25, top + 0.1, z + Math.sin(turn) * 0.25, Math.PI / 2 - turn, 0.1, 0), "vine", 1.6 + random() * 1.4, 1.4 + random() * 2.2, [light, light, light], true);
      } else {
        addLeafCard(THREE, leaves, frameAt(THREE, x, top - 0.1, z, random() * 6, (random() - 0.5) * 0.9, 0), "fern", 1.0 + random() * 0.6, 1.0 + random() * 0.6, [light, light, light], false);
      }
    }
  }
}

// Explore: the ground and the rock of the Gardens of Esila (see
// gardens-of-esila-around.js): the lawns, the loop of cliffs that goes down into
// the cloud, the crags that carry the dome and the trees, boulders, stones in
// the water, and the islands far out.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { addLooseRock, addSplitStone, blocksAt } from "./drowned-wishes-around-stone.js";
import { DOME, DOOR, GLASS_POOL, INNER_EDGE, ISLET, RIDGE, SHORE, distanceToLoop, groundHeight, insideTerrace, smoothLoop } from "./gardens-of-esila-around-plan.js";
import { KIND, addCrag, addSlab, joinRows } from "./gardens-of-esila-around-shapes.js";

// How deep the rock goes: the cloud hides it long before.
const FOOT = -46;

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// Makes the ground: squares of `cell` metres, none far under the cliffs.
export async function makeGround(THREE, cell, breathe) {
  const left = -49;
  const far = -78;
  const columns = Math.ceil(100 / cell);
  const rows = Math.ceil(182 / cell);
  const positions = [];
  const numbers = new Int32Array((columns + 1) * (rows + 1)).fill(-1);
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const pointX = left + column * cell;
      const pointZ = far + row * cell;
      if (insideTerrace(pointX, pointZ) < 0.4 || distanceToLoop(INNER_EDGE, pointX, pointZ) > 3.4) {
        continue;
      }
      numbers[row * (columns + 1) + column] = positions.length / 3;
      positions.push(pointX, groundHeight(pointX, pointZ), pointZ);
    }
    await breathe();
  }
  const indices = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const place = row * (columns + 1) + column;
      const corners = [numbers[place], numbers[place + columns + 1], numbers[place + 1], numbers[place + columns + 2]];
      if (corners[0] >= 0 && corners[1] >= 0 && corners[2] >= 0) {
        indices.push(corners[0], corners[1], corners[2]);
      }
      if (corners[1] >= 0 && corners[2] >= 0 && corners[3] >= 0) {
        indices.push(corners[2], corners[1], corners[3]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  const count = positions.length / 3;
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(count * 4), 4));
  geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, body: [positions, indices] };
}

/* ------------------------------------------------------------------ */
/* The cliffs                                                           */
/* ------------------------------------------------------------------ */

const RIDGE_LINE = smoothLoop(RIDGE.map((place) => {
  return [place.inner[0], place.inner[1], place.outer[0], place.outer[1], place.height];
}), 6);

// The places along the ridge, evenly spaced: [inner x, z, outer x, z, height,
// metres so far].
function evenRidge(cell) {
  const places = [];
  let along = 0;
  let due = 0;
  const count = RIDGE_LINE.length;
  for (let index = 0; index < count; index += 1) {
    const here = RIDGE_LINE[index];
    const next = RIDGE_LINE[(index + 1) % count];
    // Halfway between the foot and the edge, or a bend would crowd one of them.
    const long = Math.hypot((next[0] + next[2] - here[0] - here[2]) / 2, (next[1] + next[3] - here[1] - here[3]) / 2);
    while (due < along + long) {
      const share = (due - along) / long;
      places.push(here.map((value, part) => { return value + (next[part] - value) * share; }).concat([due]));
      due += cell;
    }
    along += long;
  }
  places.push(places[0].slice(0, 5).concat([along]));
  return { places, length: along };
}

// How calm the rock is at a place: nothing stands out before the dark door.
function calmAt(pointX, pointZ, height) {
  return smoothStep(3.5, 7, Math.hypot(pointX - DOOR.x, pointZ - DOOR.z, height * 0.35));
}

// Adds a stretch of the loop of cliffs, from one share of its length to another:
// its face toward the garden, its top, and its outside down into the cloud.
export function addRidge(heap, fromShare, toShare, sizes) {
  const { places, length } = evenRidge(sizes.cell);
  const last = places.length - 1;
  const first = Math.round(fromShare * last);
  const end = Math.round(toShare * last);
  let former = null;
  for (let index = first; index <= end; index += 1) {
    const [innerX, innerZ, outerX, outerZ, plain, along] = places[index];
    let wayX = outerX - innerX;
    let wayZ = outerZ - innerZ;
    const width = Math.hypot(wayX, wayZ);
    wayX /= width;
    wayZ /= width;
    // The noise must join up again after one round, so it is read off a drum.
    const drum = Math.abs(((along / length) * 2) % 2 - 1) * length * 0.5 + 40;
    const side = Math.sign(along / length - 0.5) * 300;
    const bold = smoothStep(3, 16, plain);
    const height = plain + ((blocksAt(drum + side + 400, 90, 11, 30, 701) - 0.5) * 9 + (fractalNoise(drum * 0.16 + 60, side * 0.01 + 60, 705, 2) - 0.5) * 7) * bold;
    const row = [];
    // Adds a corner: `out` metres from the foot toward the edge.
    function add(out, up, stands, mossy) {
      const wide = 1 - 0.5 * smoothStep(-2, 2, up) * (1 - bold);
      const pointX = innerX + wayX * out;
      const pointZ = innerZ + wayZ * out;
      // It stays under the floor of the dome.
      const most = DOME.floor - 1 + 60 * smoothStep(19.6, 36, Math.hypot(pointX - DOME.x, pointZ - DOME.z));
      row.push(heap.corner(pointX, Math.min(up, most), pointZ, [KIND.rock, 1 + 0.09 * stands, mossy * wide, 0.55 + 0.45 * smoothStep(-2.4, 1.6, stands)], drum + side, up));
    }
    // The face, broken into blocks and ledges, leaning back a little.
    for (let step = 0; step <= sizes.face; step += 1) {
      const share = step / sizes.face;
      const up = -1.4 + (height + 1.4) * Math.pow(share, 0.9);
      const calm = calmAt(innerX, innerZ, up);
      const stands = ((blocksAt(drum + side + 400, up + 60, 6.2, 19, 707) - 0.5) * 5.2 + (blocksAt(drum + side + 440, up + 60, 2.7, 6.4, 709) - 0.5) * 2.2) * bold * calm;
      const ledge = 1.5 * Math.floor(share * 3.2 + 0.7 * fractalNoise(drum * 0.08 + 30, side * 0.01 + 30, 711, 2)) * bold;
      add(Math.min(width * 0.45, 0.3 + ledge + share * 1.6 * bold) - stands * 0.5, up + stands * 0.2 * share, stands, 0.8);
    }
    const edge = Math.min(width * 0.45, 0.3 + 4.5 * bold + 1.6 * bold);
    // The top rolls on its own behind the broken edge of the face.
    const [overX, overZ] = [outerX * 0.045 + 60, outerZ * 0.045 + 60];
    const rolling = plain + (fractalNoise(overX, overZ, 719, 3) - 0.5) * 15 * bold;
    for (let step = 1; step <= sizes.top; step += 1) {
      const share = step / sizes.top;
      const out = edge + (width - edge) * share;
      const lumps = (fractalNoise((innerX + wayX * out) * 0.13 + 60, (innerZ + wayZ * out) * 0.13 + 60, 713, 3) - 0.45) * 7 * bold;
      add(out, height + (rolling - height) * smoothStep(0.05, 0.75, share) + (lumps + 1.6 * bold) * Math.sin(share * 3.1416), 0.5, 1);
    }
    for (let step = 1; step <= sizes.back; step += 1) {
      const share = step / sizes.back;
      const up = rolling + (FOOT - rolling) * share;
      const stands = (blocksAt(drum + side + 400, up + 90, 7.5, 24, 715) - 0.5) * 7 + (blocksAt(drum + side + 440, up + 90, 3, 7.4, 717) - 0.5) * 3;
      // Narrower under the edge, then out again.
      const under = -3.2 * Math.sin(Math.min(1, share * 1.4) * 3.1416) + 5 * share * share;
      add(width + under + stands * 0.55 * smoothStep(0, 0.12, share), up, stands, 0.75 * smoothStep(0.5, 0.1, share));
    }
    if (former !== null) {
      joinRows(heap, row, former);
    }
    former = row;
  }
}

/* ------------------------------------------------------------------ */
/* Crags                                                                */
/* ------------------------------------------------------------------ */

// Crags near the garden: x, z, top, foot, rows of [share of the height, radius],
// rough, seed, squash, turn.
const CRAGS = [
  // Under the dome.
  { x: DOME.x, z: DOME.z, top: DOME.floor - 1.1, foot: -4, rows: [[0, 26], [0.5, 25], [0.85, 24.2], [1, 23.4]], rough: 1, seed: 801, detail: 1.9 },
  // The block between the saucer and the drop.
  { x: -21.5, z: -42.5, top: 12.5, foot: -4, rows: [[0, 7.2], [0.3, 6.6], [0.7, 6.4], [1, 5.6]], rough: 1.2, seed: 803, squash: 1.15, dome: 1.2, detail: 1.1 },
  { x: -15.5, z: -47.5, top: 6.4, foot: -4, rows: [[0, 5], [0.6, 4.4], [1, 3.7]], rough: 0.9, seed: 805, dome: 0.8, detail: 0.8 },
  // The two peaks behind the dome.
  { x: 4, z: -97, top: 35, foot: FOOT, rows: [[0, 13], [0.55, 11], [0.72, 8.6], [0.9, 5.6], [1, 3.6]], rough: 1.7, seed: 807, dome: 1.6, detail: 1.2 },
  { x: 52, z: -84, top: 47, foot: FOOT, rows: [[0, 15], [0.35, 12], [0.7, 8.4], [0.9, 5.6], [1, 3.4]], rough: 1.9, seed: 809, dome: 1.8, detail: 1.2 },
  // What the stair rests on, and the island of the reflecting pool.
  { x: ISLET.x, z: ISLET.z, top: ISLET.top, foot: FOOT, rows: [[0, 5.4], [0.5, 3.6], [0.85, 4.4], [1, ISLET.radius]], rough: 0.9, seed: 811, dome: 0.5, detail: 0.7 },
  { x: GLASS_POOL.x, z: GLASS_POOL.z, top: GLASS_POOL.top - 0.55, foot: FOOT, rows: [[0, 15], [0.4, 13], [0.75, 17], [0.94, 20.4], [1, GLASS_POOL.land]], rough: 1.3, seed: 813, dome: 0.1, detail: 1.5 },
  // Big mossy rocks behind on the right.
  { x: 33.5, z: 24, top: 6.4, foot: -2, rows: [[0, 5], [0.5, 4.7], [1, 3]], rough: 0.7, seed: 815, squash: 0.8, turn: 0.5, dome: 1.1, detail: 1 },
  // Low mossy islets in the pond.
  { x: 5.4, z: -30, top: 0.75, foot: -1.6, rows: [[0, 4.8], [0.7, 4.2], [1, 3]], rough: 0.4, seed: 829, squash: 0.6, turn: 0.2, dome: 0.7, detail: 0.45 },
  { x: 13, z: -39.5, top: 1.1, foot: -1.6, rows: [[0, 6.4], [0.7, 5.6], [1, 4]], rough: 0.5, seed: 841, squash: 0.55, turn: -0.2, dome: 1.1, detail: 0.6 },
  { x: -1.5, z: -44, top: 0.7, foot: -1.6, rows: [[0, 4.4], [0.7, 3.8], [1, 2.4]], rough: 0.4, seed: 843, squash: 0.6, turn: 0.6, dome: 0.7, detail: 0.4 },
  { x: 14.6, z: -21, top: 0.4, foot: -1.4, rows: [[0, 3.2], [0.7, 2.8], [1, 1.8]], rough: 0.3, seed: 845, squash: 0.6, turn: -0.5, dome: 0.5, detail: 0.3 },
  { x: 6.4, z: 20.6, top: 2.7, foot: -1, rows: [[0, 2.9], [0.4, 2.7], [0.75, 2.1], [1, 1.25]], rough: 0.6, seed: 819, squash: 0.8, turn: 0.4, dome: 0.9, detail: 0.9 },
  { x: 17, z: 31, top: 2.3, foot: -1, rows: [[0, 2.1], [0.5, 1.8], [1, 1]], rough: 0.4, seed: 821, squash: 0.85, turn: 1, dome: 0.6, detail: 0.25 },
  { x: -11.5, z: 63.5, top: 5.2, foot: -2, rows: [[0, 4.4], [0.5, 4.1], [1, 2]], rough: 0.6, seed: 823, squash: 0.8, turn: 0.4, dome: 1.2, detail: 1.3 },
  { x: 11.8, z: 61, top: 7, foot: -2, rows: [[0, 4.6], [0.5, 4.2], [1, 2.2]], rough: 0.7, seed: 825, squash: 0.75, turn: 2.2, dome: 1.4, detail: 1.3 },
  { x: 14.6, z: 52, top: 4.6, foot: -2, rows: [[0, 2.3], [0.5, 2.1], [1, 1]], rough: 0.4, seed: 827, squash: 0.6, turn: 0.2, dome: 0.6, detail: 0.35 },
  { x: 27.5, z: 41, top: 5, foot: -2, rows: [[0, 4.4], [0.5, 4.2], [1, 2.6]], rough: 0.6, seed: 817, squash: 0.75, turn: 1.4, dome: 1, detail: 1 },
];
// Islands of rock out in the cloud: x, z, top, radius, seed.
export const ISLANDS = [[-150, -74, 9, 13, 831], [-196, -140, 16, 18, 833], [-126, -186, 5, 12, 835], [-236, 6, 20, 20, 837], [-92, -262, 24, 19, 839], [-178, 86, 3, 14, 841], [-118, 24, -6, 7, 843], [-108, -118, -3, 8, 845]];
export const ISLAND_TREES = ISLANDS.slice(0, 6).map((row) => { return { x: row[0], z: row[1], top: row[2], radius: row[3] }; });

// Whether a crag stands where the pond mirrors it.
function isMirrored(crag) {
  return crag.x > -30 && crag.z < -15 && crag.z > -72;
}

// Adds the crags near the garden: those the pond mirrors, or the others. `fine`
// scales how many corners they have.
export function addCrags(heap, fine, ofPond) {
  for (const crag of CRAGS) {
    if (isMirrored(crag) !== ofPond) {
      continue;
    }
    addCrag(heap, { around: Math.round(26 * fine * Math.sqrt(crag.detail)), up: Math.round(14 * fine * Math.min(1.5, Math.sqrt(crag.detail) * 1.1)), tone: 1, moss: 0.95, ...crag });
  }
}

// Adds the islands far out.
export function addIslands(heap, fine) {
  for (const [x, z, top, radius, seed] of ISLANDS) {
    addCrag(heap, { x, z, top, foot: -60, rows: [[0, radius * 0.7], [0.5, radius * 0.62], [0.8, radius * 0.95], [0.94, radius], [1, radius * 0.8]], rough: 2.6, seed, dome: 2.5, tone: 0.95, moss: 1, around: Math.round(24 * fine), up: Math.round(12 * fine) });
  }
}

/* ------------------------------------------------------------------ */
/* Stones                                                               */
/* ------------------------------------------------------------------ */

// Rocks with their feet in the pond: x, z, width, height, depth, turn, seed. The
// first three carry the roots of the great tree.
const POND_ROCKS = [
  [-13.4, -29.5, 7.6, 4.6, 6, 0.3, 851], [-5.4, -31, 6, 3.6, 5.4, 1.2, 853], [-9.8, -20.6, 5, 2.4, 4.4, 2.2, 855],
  [-17.4, -33.5, 6, 5.4, 5, 0.8, 857], [2.5, -37, 5.4, 2.2, 4.6, 0.4, 859], [9.5, -45, 8, 3.6, 5.6, 0.2, 861], [18, -44, 6.4, 3, 5, 1, 863], [19.6, -27, 5.6, 2, 4.4, 1.9, 865],
  [21.5, -14.5, 5, 2.3, 4, 0.5, 867], [-20.6, -13, 4.6, 1.5, 3.6, 1.1, 869], [1, -44, 4, 1.4, 3.4, 2.6, 871], [13.5, -35, 3.4, 0.9, 3, 0.7, 873], [8, -27, 2.6, 0.5, 2.2, 1.7, 875], [-15, -18, 2.4, 0.6, 2, 0.1, 877],
  [12.4, -5.6, 3.6, 1.6, 2.6, 0.2, 879], [-12.6, -8.6, 2.6, 0.8, 2.2, 0.9, 881],
];

// Adds the rocks in and round the pond, and loose ones along the cliffs' feet.
export function addStones(heap, random, detail, count) {
  for (const [x, z, wide, tall, deep, turn, seed] of POND_ROCKS) {
    const half = wide / 2;
    const outline = [[-half, -1.6], [-half * 1.04, tall * 0.34], [-half * 0.72, tall * 0.8], [-half * 0.2, tall], [half * 0.42, tall * 0.9], [half * 0.86, tall * 0.52], [half * 1.05, -1.6]];
    addSplitStone(heap, outline, deep, { x, y: -0.35, z, turn, detail: Math.max(5, Math.round(detail * Math.min(1, 0.45 + tall * 0.16))), rough: 0.16 + tall * 0.05, seed, tone: 1.06, moss: 0.95, pinch: 0.62, splits: [[half * 0.3, -0.4, 0.5]] });
  }
  const line = INNER_EDGE;
  let placed = 0;
  let tries = 0;
  while (placed < count && tries < count * 12) {
    tries += 1;
    const number = Math.floor(random() * line.length);
    const corner = line[number];
    const size = 0.6 + random() * random() * 3.4;
    const pointX = corner[0] + (random() - 0.5) * 4;
    const pointZ = corner[1] + (random() - 0.5) * 4;
    const inward = -distanceToLoop(INNER_EDGE, pointX, pointZ);
    if (inward < 0.2 || pointX < -20 || distanceToLoop(SHORE, pointX, pointZ) < 1 || Math.hypot(pointX - DOOR.x, pointZ - DOOR.z) < 6) {
      continue;
    }
    placed += 1;
    addLooseRock(heap, random, [pointX, groundHeight(pointX, pointZ) + size * 0.1, pointZ], size, Math.max(4, Math.round(detail * 0.36)), { tone: 1, moss: 0.95, flat: 0.8 });
  }
}

// Adds the lily pads in drifts beside the rocks, and the flat brown stones that
// fill the round basin.
export function addPads(heap, random, count) {
  const drifts = [[-15.5, -24, 3.4], [15.5, -23, 4], [18, -34, 3.6], [6, -40, 3.4], [-20.6, -20, 3], [17.4, -12.5, 2.4], [-15.4, -12.5, 2.2], [11, -30, 2.6], [-2.6, -40, 3], [-9, -38, 2.8], [21.6, -39, 2.4], [-23.6, -27, 2]];
  for (let index = 0; index < count; index += 1) {
    const drift = drifts[index % drifts.length];
    const way = random() * 6.3;
    const away = Math.pow(random(), 0.7) * drift[2];
    const pointX = drift[0] + Math.cos(way) * away;
    const pointZ = drift[1] + Math.sin(way) * away * 0.8;
    const size = 0.2 + random() * 0.32;
    const turn = random() * 6.3;
    const tone = 0.8 + random() * 0.7;
    const height = -0.165 + random() * 0.012;
    const middle = heap.corner(pointX, height, pointZ, [KIND.pad, tone, 0, 1], 0, 0);
    let former = -1;
    for (let side = 0; side <= 8; side += 1) {
      // A notch is left open, as in a real one.
      const angle = turn + 0.22 + (side / 8) * 5.84;
      const corner = heap.corner(pointX + Math.cos(angle) * size, height + 0.008 + 0.02 * random(), pointZ - Math.sin(angle) * size, [KIND.pad, tone, 0, 1], size, angle);
      if (former >= 0) {
        heap.face(middle, former, corner);
      }
      former = corner;
    }
  }
}

// Fills a round basin with flat stones that lie over each other.
export function addBasinStones(heap, random, basin, count) {
  for (let index = 0; index < count; index += 1) {
    const way = index * 2.399963;
    const away = Math.sqrt((index + 0.5) / count) * (basin.radius - 0.9);
    addSlab(heap, random, [basin.x + Math.cos(way) * away, basin.height - 0.12 + random() * 0.18, basin.z + Math.sin(way) * away], 0.5 + random() * 0.55, 0.3, [KIND.pebble, 0.8 + random() * 0.4, 0, 0.9]);
  }
}

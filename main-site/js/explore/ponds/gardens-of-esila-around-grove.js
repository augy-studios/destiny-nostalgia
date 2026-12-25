// Explore: where the trees, the vines and the beds of the Gardens of Esila stand
// (see gardens-of-esila-around.js).

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { CROWNS, addTree, hangVines, plantBed, standPlant } from "./gardens-of-esila-around-plants.js";
import { ISLAND_TREES } from "./gardens-of-esila-around-land.js";
import { LEAVES } from "./gardens-of-esila-around-look.js";
import { DOME, INNER_EDGE, ONYX, PATH_LINES, RIDGE, SHORE, TREE_PLANTER, distanceToLine, distanceToLoop, groundHeight, insideTerrace } from "./gardens-of-esila-around-plan.js";
import { addGreatTree } from "./gardens-of-esila-around-tree.js";
import { FERNS, FLOWERS } from "./gardens-of-esila-around-terrace.js";

const { gold, orange, olive } = CROWNS;

// The trees one comes near: zone, x, z, height, reach, crown, lean [x, z], turn.
// Their feet stand on whatever is there.
const TREES = [
  // On the block between the saucer and the drop.
  ["north", -23.5, -41.5, 6.4, 4.6, orange, [-1.6, 0.6], 0.4], ["north", -19.2, -43.5, 7.4, 4.8, gold, [0.8, -0.5], 1.4], ["north", -24.6, -45.6, 5, 3.8, orange, [-1.8, -0.4], 2.6], ["north", -15.6, -48, 5, 3.8, olive, [0.5, 0.4], 0.9],
  // Out of the side of the drop.
  ["north", -28, -39, 4.4, 3.8, orange, [-2.6, 0.4], 3],
  // The two peaks, and round the dome.
  ["north", 3.4, -96.6, 8, 6, olive, [-0.8, 0.4], 0.2], ["north", 6.4, -99, 6, 4.6, olive, [1.4, -0.6], 1.7], ["north", 51.6, -83.6, 9, 6.4, orange, [-1, 0.8], 0.6], ["north", 55, -86, 6.6, 5, olive, [1.6, -0.4], 2.4],
  ["north", -4, -66, 7, 5.2, orange, [-1.2, 0.6], 1.1], ["north", 0.4, -73.5, 8, 5.6, olive, [-0.6, 0.6], 2.2], ["north", 43.6, -73.5, 8, 5.8, olive, [-1.2, 1], 0.3], ["north", 47.5, -59, 9, 6.4, orange, [-2, 1.2], 1.9], ["north", 44.4, -51, 8, 6, gold, [-2.2, 0.6], 2.8], ["north", 34, -96, 7, 5, olive, [0.4, -1.4], 0.7],
  // Up on the cliff on the right.
  ["east", 50.5, -36, 9, 6.8, olive, [-2.4, 0.8], 0.4], ["east", 53, -21, 10, 7, orange, [-2.6, -0.6], 1.6], ["east", 50, -7, 8, 6, gold, [-2, 0.8], 2.6], ["east", 52.5, 9, 10, 7, orange, [-2.4, 0], 0.9], ["east", 47, 24, 9, 6.6, olive, [-2.2, 0.6], 2], ["east", 42, 38, 8.4, 6.4, gold, [-2, 0.4], 0.2],
  ["east", 62, -42, 9, 6.4, olive, [0, -1], 1], ["east", 66, -10, 9, 6.4, olive, [1, 0], 2.1], ["east", 64, 26, 9, 6.6, orange, [0.6, 1], 0.5], ["east", 57, 56, 9, 6.4, olive, [0.4, 1], 1.5],
  // On the terrace.
  ["south", TREE_PLANTER.x + 1.5, TREE_PLANTER.z + 0.9, 5.6, 4.8, orange, [1.2, -0.6], 1.2], ["south", ONYX.x - 2.8, ONYX.z + 1.4, 5, 5.4, gold, [2.6, 0.8], 0.2],
  ["south", 24.6, 5.6, 5.2, 5, gold, [-1.6, -0.6], 2.6], ["south", 29.4, -16.6, 6.4, 5.6, olive, [-1.6, 0.4], 0.4], ["south", 26, 21.6, 6.8, 5.6, gold, [-1.8, 1], 1.9], ["south", 24, 48, 6.6, 5.2, gold, [-1.4, 0.4], 2.9],
  ["south", -38.4, 39.5, 5.4, 5, gold, [-2, 0.8], 0.6], ["south", -41.4, 25, 4.6, 4.4, gold, [-2.2, 0], 1.5], ["south", -33.5, 11.6, 4.2, 4, olive, [-1.8, -1], 2.4], ["south", -25.6, 50, 6.6, 5.6, gold, [0.6, -1.4], 1],
  // On both sides of the harps, one over the other.
  ["south", -15.4, 68, 9.4, 5.8, gold, [1.4, -1.2], 0.6], ["south", -18, 61.4, 8.4, 5.6, gold, [0.4, -1.8], 1.8], ["south", 16.4, 66, 9, 5.8, olive, [-1.6, -1], 2.5], ["south", 20.4, 58, 8.6, 5.8, orange, [-0.6, -1.6], 0.9], ["south", -12.8, 79, 7, 5, olive, [1.4, 0], 0.2], ["south", 14.4, 80, 7, 5, orange, [-1.6, 0], 1.4],
  // At the reflecting pool, and on the rock the stair rests on.
  ["west", -79, -29.4, 6.6, 5.4, gold, [-1, 1], 0.3], ["west", -82.6, -47.6, 6, 5, orange, [-1.4, -0.4], 1.6], ["west", -60, -56.4, 5.4, 4.6, gold, [1, -1], 2.4], ["west", -57.4, -25, 4.6, 4, olive, [1, 0.8], 0.8], ["west", -23.6, -77.6, 4.2, 3.8, orange, [-1.2, -0.4], 2],
];

// Plants the trees. `zones`: { name: { wood, leaves } }; topOf(x, z) is the height
// of the rock or the ground at a place.
export async function plantTrees({ zones, random, cards, around, topOf, breathe }) {
  let number = 0;
  // The great one on the saucer.
  addGreatTree(zones.over.wood, zones.over.leaves, random, { around: around + 1, steps: Math.max(1, Math.round(around / 3)), fork: Math.round(around * 0.7), cards: Math.max(4, Math.round(cards * 0.55)) });
  await breathe();
  for (const [zone, treeX, treeZ, height, reach, crown, lean, turn] of TREES) {
    number += 1;
    const foot = topOf(treeX, treeZ);
    if (foot < -8) {
      continue;
    }
    addTree(zones[zone].wood, zones[zone].leaves, random, { x: treeX, y: foot, z: treeZ, height, reach, crown, lean, turn, limbs: 7 + (number % 3), cards, around, seed: number * 1.37, roots: 3, steps: 6 });
    await breathe();
  }
  for (const island of ISLAND_TREES) {
    for (let tree = 0; tree < 3; tree += 1) {
      number += 1;
      const way = tree * 2.1 + island.x;
      addTree(zones.far.wood, zones.far.leaves, random, { x: island.x + Math.cos(way) * island.radius * 0.45, y: island.top + 0.6, z: island.z + Math.sin(way) * island.radius * 0.45, height: 9, reach: 7, crown: olive, lean: [Math.cos(way) * 2, Math.sin(way) * 2], turn: way, limbs: 4, cards: Math.max(5, Math.round(cards * 0.5)), around: 4, thick: 0.6, seed: number * 1.3, steps: 4 });
    }
  }
}

// Hangs vines from the edges of the cliffs, thickest under the dome.
export function hangCliffVines({ zones, random, count, topOf }) {
  for (let index = 0; index < count; index += 1) {
    const place = Math.floor(random() * RIDGE.length);
    const here = RIDGE[place];
    const next = RIDGE[(place + 1) % RIDGE.length];
    if (here.height < 6 || next.height < 6) {
      continue;
    }
    const share = random();
    const innerX = here.inner[0] + (next.inner[0] - here.inner[0]) * share;
    const innerZ = here.inner[1] + (next.inner[1] - here.inner[1]) * share;
    // None under the dome's own floor.
    if (Math.hypot(innerX - DOME.x, innerZ - DOME.z) < 22) {
      continue;
    }
    const outX = here.outer[0] - here.inner[0];
    const outZ = here.outer[1] - here.inner[1];
    const long = Math.hypot(outX, outZ);
    const step = 1.4 + random() * 5;
    const height = topOf(innerX + (outX / long) * step, innerZ + (outZ / long) * step);
    if (height < 4) {
      continue;
    }
    const drop = Math.min(height - 0.5, 2 + random() * random() * 12);
    const turn = Math.atan2(-(next.inner[1] - here.inner[1]), next.inner[0] - here.inner[0]);
    let zone = zones.east;
    if (innerZ < -44) {
      zone = zones.north;
    } else if (innerX < 24) {
      zone = zones.south;
    }
    let kind = LEAVES.curtain;
    if (random() < 0.3) {
      kind = LEAVES.vine;
    }
    hangVines(zone.leaves, random, [innerX + (outX / long) * (step - 1.3), height + 0.2, innerZ + (outZ / long) * (step - 1.3)], turn, 2.4 + random() * 2.6, drop, kind, 0.9);
  }
}

// Plants the lawns: gold grass, ferns at the cliffs' feet, flowers in drifts, and
// reeds and grass along the pond.
export function plantLawns({ zones, random, count }) {
  let placed = 0;
  let tries = 0;
  while (placed < count && tries < count * 9) {
    tries += 1;
    const pointX = -46 + random() * 91;
    const pointZ = -12 + random() * 102;
    if (insideTerrace(pointX, pointZ) < 1 || distanceToLoop(INNER_EDGE, pointX, pointZ) > -0.3) {
      continue;
    }
    const height = groundHeight(pointX, pointZ);
    let walked = Infinity;
    for (const path of PATH_LINES) {
      walked = Math.min(walked, distanceToLine(path.line, pointX, pointZ) - path.half);
    }
    if (height < -0.05 || walked < 0.3 || Math.hypot(pointX - ONYX.x, pointZ - ONYX.z) < ONYX.radius + 2.6 || distanceToLoop(SHORE, pointX, pointZ) < 0.4) {
      continue;
    }
    placed += 1;
    const drift = fractalNoise(pointX * 0.14 + 50, pointZ * 0.14 + 50, 61, 2);
    let rows = [[LEAVES.sward, 1.3, 0.55, [0.8, 1.02, 0.6]], [LEAVES.grass, 0.9, 0.62, [0.92, 1.08, 0.62]], [LEAVES.sward, 1.6, 0.7, [0.88, 1.04, 0.6]]];
    if (drift > 0.56) {
      rows = FLOWERS;
    } else if (walked < 1.4 && random() < 0.5) {
      rows = FERNS;
    }
    plantBed(zones.south.leaves, random, [pointX, pointZ], 0.5, 1, rows, groundHeight);
  }
  // Along the pond's rocks and its far banks.
  for (let index = 0; index < count * 0.3; index += 1) {
    const corner = SHORE[Math.floor(random() * SHORE.length)];
    if (corner[0] < -21) {
      continue;
    }
    const pointX = corner[0] + (random() - 0.5) * 2.4;
    const pointZ = corner[1] + (random() - 0.5) * 2.4;
    const shore = distanceToLoop(SHORE, pointX, pointZ);
    if (shore < -0.7 || Math.hypot(pointX, pointZ) < 9) {
      continue;
    }
    let kind = LEAVES.reeds;
    let size = 0.9;
    if (shore > 0.2) {
      kind = LEAVES.fern;
      size = 0.8;
    }
    size *= 0.7 + 0.6 * random();
    standPlant(zones.middle.leaves, random, [pointX, Math.max(-0.3, groundHeight(pointX, pointZ)) - 0.05, pointZ], kind, size * 1.1, size, [1.15, 1.06, 0.72]);
  }
}

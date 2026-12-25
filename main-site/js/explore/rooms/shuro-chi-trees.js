// Explore: what grows in and round the First Spire (see shuro-chi.js): old trees
// with flat crowns, bare dead ones, curtains of ivy, shrubs and golden grass.

import { isOnWay } from "./shuro-chi-rocks.js";
import { FLOORS, rimAt } from "./shuro-chi-plan.js";
import { KIND, addTube } from "./shuro-chi-shapes.js";
import { BEDS, TUBS } from "./shuro-chi-things.js";
import { LEAVES } from "../ponds/gardens-of-esila-around-look.js";
import { addPad, addTree, addTwigs, hangVines, standPlant } from "../ponds/gardens-of-esila-around-plants.js";

const OLIVE = { leaf: LEAVES.crown, pad: LEAVES.pad, tint: [1.05, 1.06, 0.95] };
const RUST = { leaf: LEAVES.crownOld, pad: LEAVES.padOld, tint: [0.96, 0.92, 0.86] };
const DRY = { leaf: LEAVES.crownOld, pad: LEAVES.padOld, tint: [0.6, 0.52, 0.42] };
const THIN = { leaf: LEAVES.crownThin, pad: LEAVES.pad, tint: [1, 0.98, 0.84] };
// Trees on the rocks: [x, z, height, reach, crown, lean]. The first three are
// the crooked ones before the tower.
const PINES = [
  [-37, -31, 10.5, 6.4, OLIVE, [4, -4]], [-36.5, -25.5, 10, 6, RUST, [1, -1]], [-42, -20, 12, 7, OLIVE, [-6, 7]],
  [0, -46, 9, 5.5, THIN, [2.4, -2.4]], [3, -43.5, 6, 4, THIN, [-2, 1]], [8, -73, 11, 7, OLIVE, [-3, -2]], [31, -68, 9.5, 6.4, OLIVE, [2.4, -2]], [-36, -139, 13, 8, OLIVE, [-4, 2]], [84, -70, 13, 8, OLIVE, [3, 3]], [36, -102, 14, 9, RUST, [-2, 4]],
  [7, 50, 9, 6, OLIVE, [2, 3]], [43, 40, 10, 7, OLIVE, [3, 2]], [-52, 30, 9, 6, RUST, [-3, 2]], [-61, 15, 11, 7.5, OLIVE, [-4, 1]], [71, -20, 11, 7.6, THIN, [3, 1]], [-20, -84, 10, 6.6, OLIVE, [-3, -2]], [-68, 33, 10, 7, OLIVE, [-3, 3]],
];

// A bare dead tree: a crooked trunk that forks and forks. `roots` gives it roots
// that hang in the air, for the one that floats.
function addDeadTree(heap, leaves, random, foot, height, lean, roots, depth) {
  // The twigs are as dark as the branches.
  const darkLeaves = {
    card(kind, middle, side, up, normal, tint, loose) {
      leaves.card(kind, middle, side, up, normal, tint.map((part) => { return part * 0.2; }), loose);
    },
  };
  // One branch and what grows out of it.
  function branch(from, way, long, wide, left) {
    const crook = (random() - 0.5) * 0.5;
    const middle = [from[0] + way[0] * long * 0.5 - way[2] * crook * long * 0.5, from[1] + way[1] * long * 0.5, from[2] + way[2] * long * 0.5 + way[0] * crook * long * 0.5];
    const end = [from[0] + way[0] * long, from[1] + way[1] * long + long * 0.06, from[2] + way[2] * long];
    addTube(heap, [[from[0], from[1], from[2], wide], [middle[0], middle[1], middle[2], wide * 0.8], [end[0], end[1], end[2], wide * 0.5]], { kind: KIND.bark, tone: 0.17, moss: 0, open: 1, around: Math.max(4, 5 + left), knots: 0.4, seed: Math.round(wide * 97) });
    const out = [end[0] - middle[0], end[1] - middle[1], end[2] - middle[2]];
    if (left === 0) {
      addTwigs(darkLeaves, random, end, out, long * 1.7, 2);
      return;
    }
    for (let next = 0; next < 2; next += 1) {
      const turn = random() * 6.28;
      const spread = 0.55 + random() * 0.3;
      const newWay = [way[0] + Math.cos(turn) * spread, way[1] * 0.8 + 0.12 + (random() - 0.4) * 0.5, way[2] + Math.sin(turn) * spread];
      const size = Math.hypot(...newWay);
      branch(end, newWay.map((part) => { return part / size; }), long * (0.62 + random() * 0.22), wide * 0.55, left - 1);
    }
  }
  const size = Math.hypot(lean[0], 1, lean[1]);
  branch(foot, [lean[0] / size, 1 / size, lean[1] / size], height * 0.42, height * 0.075, depth);
  for (let root = 0; root < roots; root += 1) {
    const angle = (root / roots) * 6.28 + random();
    const long = height * (0.1 + random() * 0.14);
    addTube(heap, [
      [foot[0], foot[1] + 0.3, foot[2], height * 0.045], [foot[0] + Math.cos(angle) * long * 0.5, foot[1] - long * 0.4, foot[2] + Math.sin(angle) * long * 0.5, height * 0.026], [foot[0] + Math.cos(angle + 0.4) * long * 0.7, foot[1] - long * 1.5, foot[2] + Math.sin(angle + 0.4) * long * 0.7, 0.02],
    ], { kind: KIND.bark, tone: 0.17, moss: 0, open: 1, around: 5, knots: 0.4, seed: root });
  }
}

// A shrub of leaves.
function addShrub(leaves, random, place, size, crown) {
  addPad(leaves, random, [place[0], place[1] + size * 0.3, place[2]], size, 7, crown, 0.95);
  for (let index = 0; index < 3; index += 1) {
    standPlant(leaves, random, [place[0] + (random() - 0.5) * size, place[1] - 0.05, place[2] + (random() - 0.5) * size], LEAVES.fern, size * 1.3, size * 0.9, [0.66, 0.56, 0.42]);
  }
}

// Ivy that hangs over the edge of the floors: [floor, from angle, to angle, how
// long]. Angles as in the plan.
const IVY = [[2, 2.0, 2.2, 7], [2, 2.42, 2.62, 9], [2, 3.02, 3.32, 7], [2, 1.0, 1.24, 6], [2, 4.6, 4.9, 7], [2, 0.02, 0.2, 5], [1, 1.75, 1.95, 5], [1, 2.95, 3.2, 6], [1, 4.4, 4.6, 5], [1, 0.95, 1.1, 5], [2, 5.5, 5.7, 6]];

function addIvy(leaves, random, detail) {
  for (const [floor, from, to, long] of IVY) {
    const count = Math.round((to - from) * 40 * 1.6 * detail);
    for (let index = 0; index < count; index += 1) {
      const angle = from + ((to - from) * (index + random())) / count;
      const reach = rimAt(angle) + 0.34 + 0.3 * random();
      const place = [Math.cos(angle) * reach, FLOORS[floor] + 0.25, -Math.sin(angle) * reach];
      const turn = angle + Math.PI / 2 + (random() - 0.5) * 0.7;
      const middle = 1 - Math.abs((index / count) * 2 - 1);
      hangVines(leaves, random, place, turn, 1.9 + random(), long * (0.3 + 0.5 * random() + 0.3 * middle), [LEAVES.curtain, LEAVES.vine][index % 2], 1.02, [0.98, 0.95, 0.76]);
      if (index % 2 === 0) {
        addPad(leaves, random, [Math.cos(angle) * (reach - 0.5), FLOORS[floor] + 0.12, -Math.sin(angle) * (reach - 0.5)], 0.8 + random() * 0.5, 4, THIN, 1);
      }
    }
  }
}

// Plants all of it. `heightAt` is the height of the rock at a place, or null.
export function addPlants(heap, leaves, random, heightAt, detail) {
  let around = 6;
  let cards = 5;
  if (detail > 0.8) {
    around = 8;
    cards = 7;
  }
  if (detail < 0.5) {
    around = 5;
    cards = 4;
  }
  PINES.forEach(([x, z, height, reach, crown, lean], index) => {
    const ground = heightAt(x, z);
    if (ground === null) {
      return;
    }
    addTree(heap, leaves, random, { x, y: ground - 0.4, z, height, reach, turn: index * 1.3, lean, crown, limbs: Math.round(6 + 5 * detail), cards, around, seed: 5 + index * 1.7, thick: height * 0.05, roots: 4, mossy: 0.3 });
  });
  TUBS.forEach(([x, z, floor, reach, tall, plant], index) => {
    const place = [x, FLOORS[floor] + tall - 0.1, z];
    if (plant === "pine") {
      addTree(heap, leaves, random, { x, y: place[1], z, height: 7.5, reach: 5, turn: index, lean: [1.4 * Math.cos(index), 1.4 * Math.sin(index)], crown: RUST, limbs: Math.round(5 + 4 * detail), cards, around, seed: 40 + index, thick: 0.3, roots: 0 });
    } else if (plant === "dead") {
      addDeadTree(heap, leaves, random, place, 8.5, [-0.55, 0.25], 0, 3);
    }
    addShrub(leaves, random, place, reach * 0.72, [DRY, RUST][index % 2]);
  });
  // Low growth fills the beds.
  for (const [x, z, floor, reachX, reachZ] of BEDS) {
    const count = Math.round((3 + 6 * detail) * reachX * reachZ * 0.5);
    for (let index = 0; index < count; index += 1) {
      const angle = random() * 6.28;
      const share = Math.sqrt(random()) * 0.86;
      const [kind, wide, tall] = [[LEAVES.sward, 1.7, 0.55], [LEAVES.spray, 1.1, 0.7], [LEAVES.sward, 1.5, 0.45], [LEAVES.fern, 0.9, 0.5]][index % 4];
      standPlant(leaves, random, [x + Math.cos(angle) * share * reachX, FLOORS[floor] + 0.1, z + Math.sin(angle) * share * reachZ], kind, wide, tall, [0.56, 0.52, 0.42]);
    }
  }
  // The one that hangs in the air beside the drum, with its roots.
  addDeadTree(heap, leaves, random, [-24, FLOORS[2] + 4.6, -13], 13, [-0.35, -0.3], 9, 3);
  addIvy(leaves, random, detail);
  addGrass(leaves, random, heightAt, detail);
}

// Grass on the ground before the door and on the tops of the rocks.
function addGrass(leaves, random, heightAt, detail) {
  const beds = [[-32, -62, 13, 230], [-42, -86, 13, 150], [-26, -50, 8, 120], [-53, -77, 8, 190], [7, -72, 13, 80], [31, -66, 9, 50], [-38, -36, 5, 70], [-36, -27, 6, 70], [-43, -18, 6, 60], [-46, -4, 6, 40], [-48, 12, 5, 40], [-61, 14, 8, 50], [57, -51, 17, 90], [46, -29, 7, 90], [-7, 53, 7, 70], [24, 50, 7, 40], [42, 39, 6, 40], [70, -20, 11, 60]];
  const kinds = [[LEAVES.sward, 1.9, 0.8, [0.92, 0.86, 0.66]], [LEAVES.grass, 1.2, 1.1, [0.86, 0.8, 0.64]], [LEAVES.sward, 2.1, 0.7, [0.78, 0.84, 0.6]], [LEAVES.spray, 1, 0.8, [0.7, 0.62, 0.54]]];
  for (const [middleX, middleZ, spread, count] of beds) {
    for (let index = 0; index < count * detail; index += 1) {
      const angle = random() * 6.28;
      const reach = Math.sqrt(random()) * spread;
      const x = middleX + Math.cos(angle) * reach;
      const z = middleZ + Math.sin(angle) * reach;
      const ground = heightAt(x, z);
      const beside = heightAt(x + 1, z);
      const before = heightAt(x, z + 1);
      if (isOnWay(x, z, 6) || ground === null || beside === null || before === null || Math.abs(ground - beside) + Math.abs(ground - before) > 1.1) {
        continue;
      }
      const [kind, wide, tall, tint] = kinds[Math.floor(random() * kinds.length)];
      const size = 0.7 + random() * 0.6;
      standPlant(leaves, random, [x, ground - 0.1, z], kind, wide * size, tall * size, tint);
    }
  }
}

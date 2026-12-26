// Explore: the dead wood of the Dark Forest that has a place and a shape of its own (see
// dark-forest-around.js): the bent tree and the fallen one in the marsh, the horned stump
// and its row of claws, the giant on the left, the swollen trees and their roots by the
// backwater, the two great trees with a log between them, the pale leaning log, the thin
// birches, and the tall bare trunks with hooked tops behind the white shard.
//
// Nearly all of them are led by hand along places read off the real wood, and get their
// thinner branches from the same grower as the rest (dark-forest-around-trees.js).

import { FORKED, POLES, SWEPT, WATER } from "./dark-forest-around-plan.js";
import { PETAL } from "./dark-forest-around-paint.js";
import { addBranches, growBent, skinTree, wrapLimb } from "./dark-forest-around-trees.js";
import { smoothStep } from "../../fishing/scene-terrain.js";

const PALE_BARK = [0.21, 0.25, 0.26];
const MOSSY_BARK = [0.075, 0.115, 0.092];
const BIRCH_BARK = [0.17, 0.21, 0.23];

/* ------------------------------------------------------------------ */
/* Leading a limb                                                       */
/* ------------------------------------------------------------------ */

// Draws a soft line through places of [x, y, z, radius], `steps` pieces between two of
// them. `knots`: how much the wood swells and shrinks on its way.
function ledThrough(random, places, steps, knots) {
  const points = [];
  for (let index = 0; index < places.length - 1; index += 1) {
    const before = places[Math.max(0, index - 1)];
    const from = places[index];
    const to = places[index + 1];
    const after = places[Math.min(places.length - 1, index + 2)];
    for (let step = 0; step < steps; step += 1) {
      const rest = step / steps;
      const point = [0, 1, 2].map((side) => {
        return 0.5 * (2 * from[side] + (to[side] - before[side]) * rest + (2 * before[side] - 5 * from[side] + 4 * to[side] - after[side]) * rest * rest + (3 * from[side] - before[side] - 3 * to[side] + after[side]) * rest * rest * rest);
      });
      point.push((from[3] + (to[3] - from[3]) * rest) * (1 + (random() - 0.5) * knots));
      points.push(point);
    }
  }
  points.push(places[places.length - 1].slice());
  return points;
}

// Turns places given as [to its side, up, across that, radius] into places of the world.
function standing(foot, turn, places) {
  return places.map(([side, up, across, radius]) => {
    return [foot[0] + Math.cos(turn) * side - Math.sin(turn) * across, foot[1] + up, foot[2] + Math.sin(turn) * side + Math.cos(turn) * across, radius];
  });
}

// Skins limbs with their own paint.
function skinLimbs(basket, limbs, detail, moss, seed, paint) {
  limbs.forEach((limb, index) => {
    const sides = detail.sides[Math.min(3, limb.level)];
    if (sides > 0) {
      wrapLimb(basket, limb, sides, 1, moss, seed + index * 0.7, 1, paint);
    }
  });
}

/* ------------------------------------------------------------------ */
/* In the marsh                                                         */
/* ------------------------------------------------------------------ */

// The bent dead tree: it leaves the water leaning, makes an elbow, and spreads long bare
// snaking limbs.
function addBentTree(basket, random, detail) {
  const foot = [4.4, WATER, -2.1];
  const turn = -0.42;
  const limbs = [];
  const shapes = [
    [[-0.35, -0.6, 0, 0.62], [0.05, 0.1, 0, 0.46], [0.8, 0.95, 0.05, 0.36], [1.45, 1.75, 0, 0.36], [1.75, 2.5, -0.1, 0.27], [1.35, 3.2, -0.2, 0.2], [0.55, 3.9, -0.1, 0.15], [0.3, 4.7, 0.1, 0.11], [0.75, 5.5, 0.2, 0.08], [0.6, 6.3, 0.1, 0.045], [0.15, 7.0, 0, 0.015]],
    [[1.5, 1.9, 0, 0.27], [2.3, 2.25, 0.35, 0.2], [3.2, 2.35, 0.6, 0.16], [4.0, 3.0, 0.7, 0.12], [4.5, 4.0, 0.5, 0.09], [5.2, 4.7, 0.4, 0.06], [5.3, 5.8, 0.3, 0.015]],
    [[1.65, 2.4, 0, 0.2], [2.2, 3.2, -0.5, 0.15], [2.2, 4.2, -0.9, 0.11], [2.8, 5.1, -1.0, 0.08], [2.6, 6.2, -1.2, 0.045], [3.1, 6.9, -1.2, 0.012]],
    [[1.2, 1.5, 0, 0.22], [2.2, 1.2, 0.9, 0.15], [3.3, 1.35, 1.5, 0.12], [4.3, 0.9, 1.9, 0.09], [5.3, 1.2, 2.3, 0.05], [6.1, 0.75, 2.5, 0.012]],
    [[1.5, 3.05, -0.2, 0.16], [0.6, 3.2, -0.9, 0.11], [-0.4, 3.9, -1.3, 0.085], [-1.0, 4.9, -1.2, 0.055], [-1.9, 5.3, -1.4, 0.012]],
    [[3.6, 2.6, 0.65, 0.12], [4.7, 2.6, 0.2, 0.085], [5.6, 3.2, -0.1, 0.055], [6.6, 3.1, -0.3, 0.012]],
    [[0.45, 4.2, 0, 0.1], [-0.3, 5.1, 0.6, 0.07], [-0.2, 6.0, 0.9, 0.012]],
  ];
  shapes.forEach((shape, index) => {
    const limb = { points: ledThrough(random, standing(foot, turn, shape), 3, 0.16), level: Math.min(1, index), isTrunk: index === 0, base: WATER };
    limbs.push(limb);
    addBranches(random, limbs, limb, { count: 8, from: 0.3, long: 1.9, spread: 0.55, lift: 0.16, curl: 0.12, next: { count: 2.6, from: 0.35, long: 0.6, spread: 0.6, lift: 0.1, curl: 0.1 } });
  });
  skinTree(basket, { limbs }, detail, 0.4, 3);
}

// The fallen tree left of the shard: its trunk lies in the water, and a fan of long bare
// branches rises from it to the left.
function addFallenTree(basket, random, detail) {
  const foot = [-7.4, WATER, -15.4];
  const limbs = [];
  const trunk = { points: ledThrough(random, standing(foot, 3.02, [[-0.9, 0.55, 0.1, 0.12], [-0.3, 0.42, 0, 0.42], [0.7, 0.3, 0, 0.36], [2.2, 0.3, -0.1, 0.3], [4.0, 0.5, 0, 0.23], [5.6, 0.95, 0.1, 0.15], [7.2, 1.2, 0, 0.07], [8.4, 1.6, 0, 0.012]]), 3, 0.2), level: 0 };
  limbs.push(trunk);
  // Roots that stand up at its broken end.
  for (let root = 0; root < 7; root += 1) {
    const way = root * 0.9 + random();
    limbs.push({ level: 1, points: ledThrough(random, [[foot[0] + 0.3, 0.2, foot[2], 0.14], [foot[0] + 0.7 + 0.3 * random(), 0.25 + 0.5 * Math.sin(way), foot[2] + 0.5 * Math.cos(way), 0.09], [foot[0] + 0.9 + 0.8 * random(), 0.2 + 1.2 * Math.max(-0.2, Math.sin(way)), foot[2] + 1.1 * Math.cos(way), 0.015]], 3, 0.2) });
  }
  const fan = [[0.3, 2.4, 3.6, -0.7], [0.6, 4.6, 4.6, 0.3], [1.0, 6.0, 4.0, -0.9], [1.6, 7.4, 3.6, 0.8], [2.2, 8.2, 2.8, -0.2], [3.0, 9.0, 2.0, 0.7], [3.4, 9.2, 1.3, -0.9], [1.2, 5.4, 2.4, 1.8], [0.9, 1.0, 2.4, 0.5]];
  for (const [from, to, tall, aside] of fan) {
    const reach = to - from;
    const limb = { level: 1, points: ledThrough(random, standing(foot, 3.02, [[from, 0.35, 0, 0.17], [from + reach * 0.33, tall * 0.3, aside * 0.35, 0.11], [from + reach * 0.64, tall * 0.6, aside * 0.8, 0.07], [to - 0.1, tall * 0.8, aside, 0.045], [to + 0.35, tall, aside * 1.3, 0.01]]), 3, 0.16) };
    limbs.push(limb);
    addBranches(random, limbs, limb, { count: 6, from: 0.25, long: 1.35, spread: 0.5, lift: 0.12, curl: 0.06, next: { count: 1.3, from: 0.4, long: 0.5, spread: 0.6, lift: 0.1, curl: 0.1 } });
  }
  skinTree(basket, { limbs }, detail, 0.35, 8);
}

// The horned stump: a black hollow one with a hook, on a lying trunk that shows a row of
// curved claws like ribs when one comes along the bar.
function addHornedStump(basket, random, detail) {
  // The trunk lies along (0.55, -0.84); its claws curl the other way.
  const foot = [-5, WATER + 0.05, -19.5];
  const turn = Math.atan2(-0.84, 0.55);
  const limbs = [];
  limbs.push({ level: 0, points: ledThrough(random, standing(foot, turn, [[-3.0, 0.05, 0, 0.1], [-2.3, 0.2, 0, 0.5], [-1, 0.32, 0.1, 0.62], [0.4, 0.4, 0, 0.7], [1.6, 0.25, -0.1, 0.55], [2.9, -0.1, 0, 0.3]]), 3, 0.3) });
  // The hollow stump itself, open to one side.
  limbs.push({ level: 0, isHollow: true, points: ledThrough(random, standing(foot, turn, [[0.7, 0.1, 0, 0.95], [0.55, 0.9, 0, 0.72], [0.4, 1.7, 0, 0.62], [0.2, 2.3, 0, 0.5], [0.25, 2.2, 0, 0.36], [0.45, 1.2, 0, 0.3]]), 2, 0.12) });
  for (const [start, tall, reach, thick, across] of [[0.35, 3.1, 1.75, 0.36, 0.1], [-1.0, 1.75, 1.2, 0.3, 0.3], [-2.2, 1.35, 1.0, 0.26, -0.1], [1.5, 1.9, 1.05, 0.28, -0.3], [0.6, 2.5, -0.35, 0.22, 0.45]]) {
    limbs.push({ level: 0, points: ledThrough(random, standing(foot, turn, [[start + 0.2, 0.25, across, thick], [start + 0.3, tall * 0.42, across, thick * 0.86], [start + 0.05, tall * 0.78, across * 0.8, thick * 0.62], [start - reach * 0.45, tall, across * 0.6, thick * 0.36], [start - reach, tall * 0.93, across * 0.5, 0.015]]), 3, 0.14) });
  }
  skinTree(basket, { limbs }, detail, 0.3, 12);
}

// The thin bare shrub before the crystals.
function addShrub(basket, random, foot, tall, stems, detail) {
  const limbs = [];
  for (let stem = 0; stem < stems; stem += 1) {
    const turn = stem * 2.4 + random();
    const reach = 0.25 + 0.75 * random();
    const own = tall * (0.65 + 0.4 * random());
    const limb = { level: 1, points: ledThrough(random, standing(foot, turn, [[0.05, -0.2, 0, 0.055], [reach * 0.4, own * 0.35, 0.1, 0.042], [reach * 0.6, own * 0.7, -0.1, 0.028], [reach * 1.1, own, 0, 0.008]]), 2, 0.2) };
    limbs.push(limb);
    addBranches(random, limbs, limb, { count: 5, from: 0.3, long: 0.8, spread: 0.5, lift: 0.3, curl: 0.1 });
  }
  skinTree(basket, { limbs }, detail, 0, foot[0]);
}

// A torn up heap of roots, black and spiky.
function addRootHeap(basket, random, foot, size, spikes, detail) {
  const limbs = [];
  for (let spike = 0; spike < spikes; spike += 1) {
    const turn = spike * 2.4 + random() * 0.6;
    const reach = size * (0.4 + 0.75 * random());
    const tall = size * (0.25 + 0.75 * random()) * (1.15 - 0.45 * reach / size);
    const start = size * 0.25 * random();
    limbs.push({ level: 1 - Number(spike < 3), points: ledThrough(random, standing(foot, turn, [[start * 0.3, -0.2, 0, 0.2 * size * 0.6], [start + reach * 0.35, tall * 0.7, 0.2 * (random() - 0.5), 0.15 * size * 0.6], [start + reach * 0.75, tall * (0.7 + 0.3 * random()), 0.7 * (random() - 0.5), 0.06 * size * 0.6], [start + reach, tall * (0.55 + 0.7 * random()), 0.9 * (random() - 0.5), 0.01]]), 3, 0.3) });
  }
  skinTree(basket, { limbs }, detail, 0.3, foot[2]);
}

// Low black brush that lies in the water: thin arcs with thorny twigs.
function addBrush(basket, random, foot, size, arcs, detail) {
  const limbs = [];
  for (let arc = 0; arc < arcs; arc += 1) {
    const turn = arc * 2.4 + random();
    const reach = size * (0.5 + 0.6 * random());
    const tall = size * (0.25 + 0.4 * random());
    const limb = { level: 1, points: ledThrough(random, standing(foot, turn, [[0, -0.3, 0, 0.09], [reach * 0.35, tall * 0.8, 0.1, 0.06], [reach * 0.7, tall, -0.2, 0.04], [reach, tall * (0.3 + 0.9 * random()), 0.2, 0.01]]), 3, 0.2) };
    limbs.push(limb);
    addBranches(random, limbs, limb, { count: 6, from: 0.2, long: size * 0.34, spread: 0.6, lift: 0.2, curl: 0.1 });
  }
  skinTree(basket, { limbs }, detail, 0, foot[0]);
}

/* ------------------------------------------------------------------ */
/* Great and swollen trees                                              */
/* ------------------------------------------------------------------ */

// The giant on the left, as one sees it from the marsh: [to the right, up, toward the eye's
// far side, radius]. Three great legs part low down and meet again at a third of its
// height, so that one looks through between them. Over that it parts into stems: two bent
// over like crooks, one a broken spike, one with an elbow.
const GIANT_STEMS = [
  // The middle leg, the thickest, up to where all of them meet.
  { isTrunk: true, places: [[-1.6, -0.8, 0.2, 1.9], [-1.5, 1.4, 0.2, 1.55], [-1.3, 4.2, -0.1, 1.35], [-0.6, 7.4, 0.1, 1.3], [0.6, 10.4, 0, 1.45], [1.6, 13.2, 0.1, 1.55], [2.0, 15.2, 0, 1.2], [2.1, 17.4, 0.1, 0.95], [2.2, 19.6, 0, 0.74], [2.9, 22.4, -0.2, 0.5], [3.9, 25.6, -0.3, 0.4], [4.9, 28.2, -0.2, 0.32], [6.6, 29.8, -0.1, 0.23], [8.4, 29.9, 0, 0.13], [9.7, 29.2, 0.1, 0.02]] },
  // The left leg bows far out before it comes in.
  { places: [[-4.8, -0.8, 0.8, 1.2], [-5.0, 1.6, 0.8, 0.95], [-5.6, 4.6, 0.5, 0.92], [-5.1, 7.4, 0.2, 0.98], [-3.0, 9.8, 0, 1.02], [-0.6, 11.8, -0.1, 1.0], [1.0, 13.4, 0, 0.7]] },
  // The right leg, with a second one that parts from it and grows back.
  { places: [[1.9, -0.8, -0.7, 1.15], [1.7, 1.2, -0.7, 0.86], [2.4, 4.0, -0.5, 0.78], [3.5, 7.2, -0.3, 0.7], [4.3, 10.0, -0.1, 0.74], [3.6, 12.2, 0, 0.82], [2.4, 14.0, 0, 0.7]] },
  { places: [[0.2, 0.6, 1.0, 0.5], [0.9, 2.6, 1.2, 0.42], [2.4, 4.2, 0.5, 0.4], [2.9, 5.6, -0.2, 0.36]] },
  // The second crook, thinner, comes from the bow of the left leg and stands apart.
  { places: [[-4.3, 8.0, 0.2, 0.85], [-4.4, 10.6, 0.5, 0.6], [-3.4, 14.6, 0.9, 0.52], [-3.0, 18.8, 1.1, 0.42], [-1.9, 23.0, 1.2, 0.36], [-0.6, 26.8, 1.1, 0.3], [1.6, 29.6, 1.0, 0.22], [4.4, 30.6, 0.9, 0.14], [6.6, 30.0, 0.9, 0.02]] },
  // The shorter fork beside the first crook, which bends the same way.
  { places: [[2.2, 18.4, 0, 0.55], [1.8, 20.4, 0.4, 0.4], [2.5, 23.4, 0.5, 0.26], [3.7, 26.0, 0.3, 0.16], [4.3, 27.4, 0, 0.1]] },
  // The broken spike in the middle.
  { places: [[2.6, 13.6, -0.2, 1.0], [3.5, 16.0, -0.4, 0.72], [4.5, 18.8, -0.5, 0.62], [5.4, 21.4, -0.5, 0.52], [5.8, 23.8, -0.5, 0.3], [6.0, 25.6, -0.5, 0.02]] },
  // The stem with the elbow on the right; it leans back to the spike higher up.
  { places: [[2.4, 13.0, 0.2, 0.95], [4.4, 12.9, 0.4, 0.68], [6.1, 13.7, 0.5, 0.6], [6.5, 15.6, 0.4, 0.5], [5.8, 17.8, 0.1, 0.42], [6.3, 20.0, -0.2, 0.32], [6.0, 22.2, -0.4, 0.2]] },
  // Limbs that lie across from stem to stem, and reach out over the water to the right.
  { places: [[2.2, 17.2, 0, 0.42], [3.4, 18.2, -0.1, 0.34], [5.6, 19.8, -0.3, 0.3], [8.2, 19.6, -0.2, 0.22], [10.2, 20.8, 0.2, 0.12], [12.0, 22.6, 0.4, 0.015]] },
  { places: [[4.8, 19.4, -0.5, 0.34], [7.2, 21.6, -0.7, 0.2], [9.4, 22.2, -0.8, 0.13], [11.4, 24.4, -1.2, 0.015]] },
  { places: [[4.2, 9.6, -0.1, 0.42], [6.0, 11.0, 0.3, 0.28], [8.2, 10.8, 0.8, 0.2], [10.2, 11.8, 1.0, 0.12], [11.6, 13.6, 1.1, 0.015]] },
  { places: [[-3.9, 12.2, 0.7, 0.36], [-5.8, 14.2, 1.2, 0.24], [-7.0, 17.4, 1.4, 0.14], [-6.6, 20.0, 1.5, 0.015]] },
  { places: [[6.2, 14.4, 0.4, 0.34], [7.8, 15.0, 0.6, 0.22], [8.9, 16.8, 0.6, 0.12], [9.4, 18.6, 0.7, 0.015]] },
  // A thin one that snakes up beside it.
  { places: [[4.6, -0.8, -1.4, 0.36], [6.2, 1.6, -1.3, 0.3], [7.6, 4.0, -1.2, 0.26], [7.4, 7.0, -1.3, 0.22], [8.3, 10.0, -1.4, 0.16], [8.8, 13.2, -1.4, 0.02]] },
];
// Turns it so that its broad side looks at the marsh and at the start.
const GIANT_TURN = -0.775;

// Adds the giant.
function addGiant(basket, random, detail, foot) {
  const limbs = [];
  GIANT_STEMS.forEach(({ places, isTrunk }, index) => {
    const limb = { points: ledThrough(random, standing(foot, GIANT_TURN, places), 3, 0.2), level: 0, base: foot[1] };
    if (isTrunk === true) {
      limb.isTrunk = true;
    }
    limbs.push(limb);
    let count = 4;
    let from = 0.45;
    if (index > 7) {
      count = 5;
      from = 0.3;
    }
    // The legs carry only a few dead sticks.
    if (index > 0 && index < 4) {
      count = 2;
    }
    addBranches(random, limbs, limb, { count, from, long: 3.6, spread: 0.66, lift: 0.14, curl: 0.12, next: { count: 2.6, from: 0.3, long: 1.5, spread: 0.6, lift: 0.1, curl: 0.1 } });
  });
  // Knots where the wood swelled round old wounds.
  for (const [side, up, across, size] of [[-1.7, 6.4, 0.5, 0.55], [-5.9, 5.6, 0.3, 0.6], [1.2, 11.4, 1.3, 0.6], [4.3, 8.6, 0.1, 0.5], [0.8, 14.0, 1.0, 0.5]]) {
    const knot = [[side, up - size * 1.3, across, size * 0.3], [side, up - size * 0.6, across, size * 0.9], [side + 0.05, up + 0.1, across, size], [side, up + size * 0.8, across, size * 0.7], [side, up + size * 1.4, across, size * 0.12]];
    limbs.push({ points: standing(foot, GIANT_TURN, knot), level: 0 });
  }
  skinTree(basket, { limbs }, detail, 0.5, 21);
}

// A swollen old tree that stands on its roots, so high that one can look through under
// them, and broke off above. `lean` pushes it over to the side `turn`.
function addSwollen(basket, random, detail, foot, size, tall, turn, lean, paint) {
  const limbs = [];
  const waist = 1.5 * size;
  const trunk = { level: 0, points: ledThrough(random, standing(foot, turn, [
    [0, waist * 0.35, 0, 0.78 * size], [0.03, waist * 0.7, 0, 0.99 * size], [0.05, waist, 0, 1.06 * size], [lean * 0.18, waist + tall * 0.2, 0.1, 0.98 * size], [lean * 0.42, waist + tall * 0.42, -0.1, 0.72 * size], [lean * 0.55, waist + tall * 0.62, 0.15, 0.62 * size], [lean * 0.9, waist + tall * 0.85, 0, 0.36 * size], [lean * 1.3, waist + tall, 0.2, 0.05],
  ]), 5, 0.14) };
  limbs.push(trunk);
  const roots = 10;
  for (let root = 0; root < roots; root += 1) {
    const way = (root / roots) * Math.PI * 2 + (random() - 0.5) * 0.5;
    const reach = size * (1.7 + 1.3 * random());
    const thick = size * (0.13 + 0.2 * random());
    limbs.push({ level: 0, points: ledThrough(random, standing(foot, way, [[size * 0.35, waist * 1.15, 0, thick * 1.5], [size * 0.85, waist * 0.85, 0.1, thick * 1.15], [reach * 0.62, waist * 0.36, 0.3 * (random() - 0.5), thick * 0.85], [reach * 0.85, 0.02, 0.5 * (random() - 0.5), thick * 0.7], [reach * 1.15, -0.5, 0.6 * (random() - 0.5), thick * 0.4]]), 3, 0.45) });
  }
  // Dead stubs and a few long arms with twigs.
  for (let arm = 0; arm < 6; arm += 1) {
    const from = trunk.points[Math.min(trunk.points.length - 3, 10 + arm * 3)];
    const long = size * (1.6 + 2.6 * random());
    const limb = { level: 1, points: growBent(random, from.slice(0, 3), turn + arm * 2.2 + random(), long, from[3] * 0.45, 0.03, [1.1, 1.3, 0.5, 0.1, 0.6], { steps: 8, veer: 1.4, wobble: 0.24, taper: 0.7 }) };
    limbs.push(limb);
    addBranches(random, limbs, limb, { count: 4, from: 0.35, long: 1.5 * size, spread: 0.65, lift: 0.1, curl: 0.12, next: { count: 2, from: 0.4, long: 0.7, spread: 0.6, lift: 0.05, curl: 0.05 } });
  }
  let moss = 0.42;
  if (paint !== undefined) {
    moss = 0.8;
  }
  skinLimbs(basket, limbs, detail, moss, foot[0], paint);
}

// The forked tree at the top of the bank: one straight thick stem that parts high up, with
// a thicket of thin bare stems at its foot.
function addForkedTree(basket, random, detail, foot) {
  const limbs = [];
  const trunk = { level: 0, isTrunk: true, base: foot[1], points: ledThrough(random, standing(foot, 0, [[0, -0.5, 0, 0.72], [0.1, 2, 0, 0.58], [-0.2, 5.4, 0.1, 0.52], [0.25, 9, 0, 0.5], [0.7, 12.6, 0, 0.5], [1.5, 15, 0.2, 0.34], [3.2, 17.6, 0.3, 0.22], [4.2, 20.6, 0.2, 0.12], [5.6, 23, 0.3, 0.03]]), 4, 0.2) };
  limbs.push(trunk);
  const shapes = [
    [[0.6, 12.4, 0, 0.36], [-0.8, 14.4, 0.2, 0.28], [-1.6, 17, 0, 0.18], [-3, 19.4, -0.3, 0.1], [-3.4, 21.8, 0, 0.02]],
    [[1.4, 14.6, 0.2, 0.2], [3.4, 15.2, 0.8, 0.14], [5.2, 16.8, 1, 0.08], [6.4, 17.2, 1.2, 0.015]],
    [[-0.1, 6.6, 0, 0.2], [-1.6, 8, -0.4, 0.14], [-2.2, 10.2, -0.6, 0.09], [-3.6, 11.6, -0.6, 0.015]],
  ];
  for (const shape of shapes) {
    limbs.push({ level: 1, points: ledThrough(random, standing(foot, 0, shape), 4, 0.16) });
  }
  for (const limb of limbs.slice()) {
    addBranches(random, limbs, limb, { count: 7, from: 0.45, long: 3, spread: 0.6, lift: 0.14, curl: 0.12, next: { count: 3, from: 0.3, long: 1.1, spread: 0.6, lift: 0.1, curl: 0.1 } });
  }
  skinTree(basket, { limbs }, detail, 0.5, 31);
  addShrub(basket, random, [foot[0] - 1.7, foot[1], foot[2] + 0.5], 5.4, 7, detail);
  addShrub(basket, random, [foot[0] + 1.5, foot[1], foot[2] + 0.9], 4.2, 6, detail);
}

// The tree the wind bent: a very thick foot, and every limb swept over to the right.
function addSweptTree(basket, random, detail, foot) {
  const limbs = [];
  const shapes = [
    [[-0.5, -0.6, 0, 1.45], [-0.15, 1, 0, 1.12], [0.5, 2.8, 0, 1.0], [1.7, 4.6, 0.1, 0.86], [3.6, 6.4, 0, 0.62], [6.4, 7.9, 0.3, 0.42], [9.6, 9.4, 0.2, 0.24], [13, 10.4, 0.6, 0.04]],
    [[1.2, 3.8, 0, 0.6], [2.6, 6.8, -0.5, 0.44], [5.0, 9.6, -0.9, 0.3], [8.2, 11.6, -1.0, 0.17], [11.4, 13.4, -1.4, 0.03]],
    [[0.7, 3.2, 0, 0.46], [1.2, 6.2, 0.7, 0.32], [2.6, 9.4, 1.2, 0.21], [5.0, 12.4, 1.4, 0.11], [6.8, 14.4, 1.7, 0.02]],
    [[1.9, 4.6, 0.1, 0.5], [4.6, 5.6, 1.2, 0.34], [7.6, 6.0, 1.9, 0.2], [10.8, 6.9, 2.5, 0.03]],
    [[0.2, 2.2, 0, 0.42], [-1.4, 3.6, 0.6, 0.27], [-1.9, 6.2, 0.7, 0.2], [-1.1, 9.4, 0.9, 0.12], [-1.9, 12.4, 1.1, 0.02]],
    [[-1.1, 3.4, 0.5, 0.24], [-2.7, 5.4, 1.1, 0.16], [-2.8, 8.4, 1.3, 0.09], [-4.0, 10.6, 1.4, 0.015]],
    [[4.2, 6.7, 0, 0.36], [6.6, 9, 0.6, 0.23], [9.8, 10.8, 0.8, 0.13], [12.6, 12.6, 1, 0.02]],
  ];
  shapes.forEach((shape, index) => {
    const limb = { points: ledThrough(random, standing(foot, 0.12, shape), 4, 0.2), level: Math.min(1, index), isTrunk: index === 0, base: foot[1] };
    limbs.push(limb);
    addBranches(random, limbs, limb, { count: 7, from: 0.35, long: 3.2, spread: 0.52, lift: 0.12, curl: 0.1, next: { count: 3, from: 0.3, long: 1.1, spread: 0.6, lift: 0.1, curl: 0.1 } });
  });
  skinTree(basket, { limbs }, detail, 0.7, 37);
}

/* ------------------------------------------------------------------ */
/* Logs, poles and birches                                              */
/* ------------------------------------------------------------------ */

// Adds a log or a pole from one place to another, with broken stubs if it is bark.
function addLog(basket, random, detail, from, to, thick, thin, paint, stubs) {
  const places = [];
  for (let step = 0; step <= 5; step += 1) {
    const share = step / 5;
    const bend = 0.12 * Math.sin(share * 7 + from[0]);
    places.push([from[0] + (to[0] - from[0]) * share + bend, from[1] + (to[1] - from[1]) * share + bend * 0.7, from[2] + (to[2] - from[2]) * share, thick + (thin - thick) * share]);
  }
  const limbs = [{ level: 0, points: ledThrough(random, places, 3, 0.14) }];
  for (let stub = 0; stub < stubs; stub += 1) {
    const root = limbs[0].points[2 + Math.floor(random() * 12)];
    const turn = random() * 6.3;
    const long = 0.3 + 0.7 * random();
    limbs.push({ level: 1, points: [[root[0], root[1], root[2], root[3] * 0.35], [root[0] + Math.cos(turn) * long * 0.5, root[1] + long * 0.4, root[2] + Math.sin(turn) * long * 0.5, root[3] * 0.24], [root[0] + Math.cos(turn) * long, root[1] + long * 0.9, root[2] + Math.sin(turn) * long, 0.012]] });
  }
  skinLimbs(basket, limbs, detail, 0.5 * Number(paint === undefined), from[2], paint);
}

// A thin birch: a few pale stems out of one foot, with small leaves on their twigs.
function addBirch(basket, random, foot, tall, stems, detail) {
  const limbs = [];
  for (let stem = 0; stem < stems; stem += 1) {
    const turn = stem * 2.3 + random();
    const own = tall * (0.7 + 0.4 * random());
    const reach = own * (0.08 + 0.16 * random());
    const limb = { level: 1, points: ledThrough(random, standing(foot, turn, [[0.06, -0.2, 0, 0.05], [reach * 0.5, own * 0.35, 0.05, 0.04], [reach * 0.7, own * 0.7, -0.05, 0.026], [reach, own, 0, 0.007]]), 2, 0.2) };
    limbs.push(limb);
    addBranches(random, limbs, limb, { count: 8, from: 0.3, long: tall * 0.2, spread: 0.5, lift: 0.3, curl: 0.05 });
  }
  skinLimbs(basket, limbs, detail, 0, foot[0], BIRCH_BARK);
  for (const limb of limbs) {
    for (let leaf = 0; leaf < 4 - limb.level; leaf += 1) {
      if (random() < 0.3) {
        continue;
      }
      const root = limb.points[limb.points.length - 1 - Math.min(limb.points.length - 1, leaf)];
      addLeaf(basket, random, [root[0], root[1], root[2]]);
    }
  }
}

// One small leaf: slim and pointed, hanging a little to one side.
function addLeaf(basket, random, place) {
  const turn = random() * 6.3;
  const long = 0.055 + 0.055 * random();
  const wide = long * (0.34 + 0.2 * random());
  const lean = 0.3 + 0.8 * random();
  const tone = 0.45 + 0.8 * random();
  // Out from its twig and down, and square to that.
  const out = [Math.cos(turn) * Math.sin(lean), -Math.cos(lean), Math.sin(turn) * Math.sin(lean)];
  const beside = [-Math.sin(turn), 0, Math.cos(turn)];
  const reach = PETAL[2] * 0.7;
  const corners = [[0, 0], [0.24, -0.86], [0.24, 0.86], [0.6, -0.8], [0.6, 0.8], [1, 0]].map(([along, side]) => {
    const spot = [0, 1, 2].map((axis) => { return place[axis] + out[axis] * along * long * 2 + beside[axis] * side * wide; });
    return basket.add(spot, [0, 1, 0], [PETAL[0] + side * reach, PETAL[1] + (along - 0.5) * reach], [5, 0, 255, 0], [0.066 * tone, 0.118 * tone, 0.074 * tone]);
  });
  basket.indices.push(corners[0], corners[1], corners[2], corners[2], corners[1], corners[3], corners[2], corners[3], corners[4], corners[4], corners[3], corners[5]);
}

/* ------------------------------------------------------------------ */
/* The hooked row behind the shard                                      */
/* ------------------------------------------------------------------ */

// Tall thin bare trunks that snake up and end in long hooks: [x, z, how tall, how thick,
// to which side, how far the hook reaches].
const HOOKED = [
  [-7.4, -45.6, 19, 0.3, 0.2, 1.6], [-5.6, -48.4, 25, 0.36, 2.9, 2.4], [-3.9, -46.2, 17, 0.26, 0.5, 1.2], [-2.6, -50, 28, 0.4, 0.1, 3.4], [-0.9, -46.6, 21, 0.33, 3.3, 2.2], [0.6, -49.4, 26, 0.38, 0.3, 2.8], [2.4, -46, 16, 0.28, 2.6, 1.4], [3.6, -51, 30, 0.44, 0.2, 3.8],
  [5.2, -46.8, 22, 0.34, 3.0, 2.6], [6.9, -49.6, 27, 0.42, 0.4, 3.2], [8.4, -46.2, 24, 0.36, 2.8, 3], [10.2, -51.4, 31, 0.46, 0.1, 4], [12.4, -47.4, 26, 0.38, 3.2, 3], [15.2, -50.6, 30, 0.44, 0.3, 3.6], [18.6, -46.8, 27, 0.4, 2.9, 3], [22.4, -48.6, 30, 0.42, 0.2, 3.2],
  // On the left shore, where the wood stands over the water.
  [-33.6, -13.4, 21, 0.36, 0.2, 3], [-37.8, -17.8, 24, 0.4, 2.8, 2.6], [-35.4, -8.6, 18, 0.34, 0.5, 2.2], [-31.2, -4.4, 20, 0.36, 3.1, 2.6], [-46.4, -36.4, 22, 0.38, 0.3, 3],
  // And some on the right one.
  [33.4, -15.6, 23, 0.38, 3, 2.8], [34, -5, 25, 0.42, 0.2, 3], [35.6, 6.4, 21, 0.36, 2.9, 2.6], [36.4, 16.8, 24, 0.4, 3.3, 3],
];

// Adds the hooked trunks, each with a few dead sticks.
function addHooked(basket, random, detail, heightAt) {
  for (const [pointX, pointZ, wanted, thin, turn, hook] of HOOKED) {
    // Those behind the shard stand twice as high as it does.
    const isBehindShard = pointX > -9 && pointX < 9;
    const tall = wanted * (1 + 0.32 * Number(isBehindShard));
    const thick = thin * (1.1 + 0.4 * Number(isBehindShard));
    const foot = [pointX, Math.max(heightAt(pointX, pointZ), WATER - 0.5), pointZ];
    const wave = 0.5 + 0.9 * random();
    const beat = random() * 6.3;
    const places = [];
    for (let step = 0; step <= 8; step += 1) {
      const share = step / 8;
      places.push([wave * Math.sin(share * 6.5 + beat) * smoothStep(0, 0.3, share) * (1 - 0.4 * share), tall * share * 0.93 - 0.5 * Number(step === 0), 0.6 * wave * Math.cos(share * 5.1 + beat), thick * (1.45 - 1.0 * share)]);
    }
    const top = places[8];
    places.push([top[0] + hook * 0.22, tall * 0.975, top[2], thick * 0.33], [top[0] + hook * 0.62, tall, top[2], thick * 0.2], [top[0] + hook, tall * (0.99 - 0.025 * random()), top[2], 0.012]);
    const limb = { level: 0, isTrunk: true, base: foot[1], points: ledThrough(random, standing(foot, turn, places), 2, 0.2) };
    const limbs = [limb];
    addBranches(random, limbs, limb, { count: 9, from: 0.2, long: 2.6, spread: 0.72, lift: 0.12, curl: 0.16, next: { count: 1.4, from: 0.4, long: 0.9, spread: 0.6, lift: 0.1, curl: 0.1 } });
    // Now and then a second hook parts from it.
    if (random() < 0.45) {
      const root = limb.points[Math.floor(limb.points.length * (0.4 + 0.2 * random()))];
      limbs.push({ level: 1, points: growBent(random, root.slice(0, 3), turn + 2.6, tall * 0.36, root[3] * 0.7, 0.012, [0.7, 0.35, 0.05, 0.1, 0.3, 1.1], { steps: 9, veer: 0.8, wobble: 0.1, taper: 0.8 }) });
    }
    skinTree(basket, { limbs }, detail, 0.3, pointX);
  }
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Which of it stands where, [x, z] and what the maker needs.
const GIANT_PLACE = [-40, -32];
const SWOLLEN = [
  // By the backwater: size, height over its waist, turn, lean.
  [1.4, 20.4, 1.35, 8.5, 0.4, -2.2], [5.0, 29.2, 1.15, 7.4, 2.4, 1.6], [-0.6, 14.2, 0.9, 6.4, 3.6, 1.8], [6.6, 37.2, 1.3, 9, 3.2, 2.4], [15.6, 50.6, 0.95, 8, 0.6, 2.2], [44, 60.6, 1.3, 9, 2.6, 2.6],
];

// Adds the half before or behind the marsh's near shore (z 9). Returns solids: rows of
// [x, z, reach, top].
export function addDeadWood(basket, random, detail, heightAt, isBehind) {
  const solids = [];
  // The ground at a place, or the marsh's bed, not too deep.
  function footAt(pointX, pointZ) {
    return [pointX, Math.max(heightAt(pointX, pointZ), WATER - 0.4), pointZ];
  }
  if (!isBehind) {
    addBentTree(basket, random, detail);
    addFallenTree(basket, random, detail);
    addHornedStump(basket, random, detail);
    addShrub(basket, random, footAt(-0.1, -22), 2.9, 6, detail);
    addShrub(basket, random, footAt(1.2, -21), 1.7, 4, detail);
    addRootHeap(basket, random, footAt(21, -24), 2.4, 17, detail);
    addRootHeap(basket, random, footAt(24.4, -22.6), 1.1, 9, detail);
    const giant = footAt(GIANT_PLACE[0], GIANT_PLACE[1]);
    addGiant(basket, random, detail, giant);
    addSwollen(basket, random, detail, footAt(36.4, -26.4), 1.7, 8.5, 2.6, 2.8, MOSSY_BARK);
    addHooked(basket, random, { sides: [Math.max(4, Math.min(7, detail.sides[0] - 4)), 4, 3, 0], every: Math.min(3, detail.every) }, heightAt);
    solids.push([GIANT_PLACE[0], GIANT_PLACE[1], 3.4, giant[1] + 7], [36.4, -26.4, 2.2, heightAt(36.4, -26.4) + 6], [-5, -19.5, 1.2, 1.9], [21, -24, 1.4, 1.6], [4.9, -2.3, 0.9, 1.2]);
    return solids;
  }
  for (const [pointX, pointZ, size, tall, turn, lean] of SWOLLEN) {
    const foot = footAt(pointX, pointZ);
    addSwollen(basket, random, detail, foot, size, tall, turn, lean);
    solids.push([pointX, pointZ, size * 1.3, foot[1] + size * 3.6]);
  }
  const forked = footAt(FORKED.x, FORKED.z);
  const swept = footAt(SWEPT.x, SWEPT.z);
  addForkedTree(basket, random, detail, forked);
  addSweptTree(basket, random, detail, swept);
  solids.push([FORKED.x, FORKED.z, 0.9, forked[1] + 8], [SWEPT.x, SWEPT.z, 1.9, swept[1] + 5]);
  // The dark log that leans from the one to the other.
  addLog(basket, random, detail, [FORKED.x + 1.2, forked[1] + 0.35, FORKED.z - 0.9], [SWEPT.x + 0.2, swept[1] + 5.6, SWEPT.z - 0.7], 0.3, 0.2, undefined, 8);
  // The pale one that leans against the forest, the pale pole beside the backwater, and
  // the dark log half in the water before that.
  addLog(basket, random, detail, footAt(27.4, 51.6), [34.6, heightAt(34.6, 55) + 5.6, 55.4], 0.19, 0.12, PALE_BARK, 0);
  addLog(basket, random, detail, [14.4, heightAt(14.4, 12) + 0.35, 11.6], [15.9, heightAt(15.9, 29) + 0.55, 29], 0.16, 0.1, PALE_BARK, 3);
  addLog(basket, random, detail, [5.6, WATER + 0.02, 11.4], [12.6, WATER + 0.18, 10.4], 0.27, 0.2, undefined, 5);
  addLog(basket, random, detail, footAt(29.8, 33.6), [33.4, heightAt(33.4, 40) + 1.9, 39.6], 0.17, 0.1, undefined, 5);
  addLog(basket, random, detail, footAt(32.6, 31.8), [36.8, heightAt(36.8, 35) + 2.8, 35.4], 0.15, 0.08, undefined, 4);
  // The pointed stump at the water, with brush round it.
  addRootHeap(basket, random, footAt(18.4, 32), 1.3, 11, detail);
  addLog(basket, random, detail, footAt(18.4, 32), [18.1, heightAt(18.4, 32) + 1.75, 32.2], 0.46, 0.05, undefined, 6);
  addBrush(basket, random, footAt(5, 23.6), 2.3, 9, detail);
  addBrush(basket, random, footAt(8.4, 21), 1.5, 6, detail);
  addBrush(basket, random, footAt(20.6, 28.4), 1.8, 7, detail);
  addBrush(basket, random, footAt(29.4, 22.4), 1.9, 7, detail);
  for (const [pointX, pointZ, tall, stems] of [[23.2, 54.4, 4.6, 4], [26.6, 60.4, 5.2, 4], [21.8, 61.4, 4, 3], [29, 59.2, 3.6, 3], [24.8, 65.4, 4.4, 4], [18.4, 58.2, 3.4, 3], [44.6, 54.6, 4.8, 4]]) {
    addBirch(basket, random, footAt(pointX, pointZ), tall, stems, detail);
  }
  // A straight pale trunk in the glade.
  addLog(basket, random, detail, footAt(53.4, 52.8), [53.9, heightAt(53.4, 52.8) + 13, 52.6], 0.24, 0.1, PALE_BARK, 4);
  // Bare thin poles on the ridge behind the tank wagon, leaning all ways.
  for (let pole = 0; pole < 26; pole += 1) {
    const pointX = POLES.x - 17 + pole * 1.36 + random();
    const pointZ = POLES.z + 0.1 * (pointX - POLES.x) - 1 + 4 * random();
    const tall = 9 + 6 * random();
    const lean = (random() - 0.42) * 0.75;
    addLog(basket, random, { sides: [Math.min(5, detail.sides[0]), 3, 3, 0] }, footAt(pointX, pointZ), [pointX + lean * tall, heightAt(pointX, pointZ) + tall * Math.cos(lean), pointZ + (random() - 0.5) * 3], 0.15 + 0.1 * random(), 0.025, undefined, 2);
  }
  return solids;
}

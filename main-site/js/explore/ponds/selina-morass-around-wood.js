// Explore: the great roots of the Selina Morass (see selina-morass-around.js):
// the huge tree that grows on the hut and pours its roots over it, the root trees
// over the small hull in the east and the pod in the west, the arches one can fly
// under, and the giant that stands in the mist in the south.

import { addClump, addVine } from "./selina-morass-around-leaves.js";
import { HUT, TRUNK, besideHut, heightAt, hutRadiusAt } from "./selina-morass-around-plan.js";
import { addRoot, smoothLine } from "./selina-morass-around-solid.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

// Ends a root in the ground at a place.
function intoGround(pointX, pointZ, radius) {
  return [pointX, heightAt(pointX, pointZ) - radius * 1.3, pointZ, radius];
}

// A place on the hut's skin at a height above its floor, `off` metres out.
function onSkin(turn, above, off) {
  const [pointX, pointZ] = besideHut(turn, hutRadiusAt(above) + off);
  return [pointX, HUT.floor + above, pointZ];
}

// Winds some thinner strands round a root, given as places with a radius.
export function wrapRoot(wood, line, fine, strands, radius, out = 1.02) {
  const lineAt = smoothLine(line);
  for (let strand = 0; strand < strands; strand += 1) {
    const from = 0.02 + 0.16 * ((strand * 0.618) % 1);
    const to = 0.98 - 0.22 * ((strand * 0.382) % 1);
    const phase = strand * 2.4;
    let winding = 1.3;
    if (strand % 2 === 0) {
      winding = -1.1;
    }
    const path = [];
    for (let step = 0; step <= 6; step += 1) {
      const share = from + ((to - from) * step) / 6;
      const here = lineAt(share);
      const ahead = lineAt(Math.min(1, share + 0.02));
      const back = lineAt(Math.max(0, share - 0.02));
      const way = [ahead[0] - back[0], ahead[1] - back[1], ahead[2] - back[2]];
      const long = Math.max(0.0001, Math.hypot(way[0], way[1], way[2]));
      const level = Math.max(0.0001, Math.hypot(way[0], way[2]));
      // Two ways straight out from the root.
      let side = [-way[2] / level, 0, way[0] / level];
      if (level < long * 0.05) {
        side = [1, 0, 0];
      }
      const other = [(side[1] * way[2] - side[2] * way[1]) / long, (side[2] * way[0] - side[0] * way[2]) / long, (side[0] * way[1] - side[1] * way[0]) / long];
      const turn = phase + winding * step * 0.75;
      const thick = radius * (0.75 + 0.5 * ((strand * 0.27 + step * 0.31) % 1)) * (1 - 0.35 * share);
      const off = here[3] * out + thick * 0.25;
      path.push([here[0] + (side[0] * Math.cos(turn) + other[0] * Math.sin(turn)) * off, here[1] + (side[1] * Math.cos(turn) + other[1] * Math.sin(turn)) * off, here[2] + (side[2] * Math.cos(turn) + other[2] * Math.sin(turn)) * off, thick]);
    }
    addRoot(wood, path, { steps: fine.rootSteps + 2, sides: Math.max(4, fine.rootSides - 1), moss: 0.7, tone: 1, seed: strand + 3 });
  }
}

// The roots on the hut: which way round it they come down, how thick they are, how
// far out from it they stand, and how much they wander. Few, fat and uneven.
const HUT_ROOTS = [
  [-0.84, 0.66, 2.4, 0.1], [-1.2, 1.02, 3.8, -0.16], [-1.66, 0.62, 1.6, 0.14], [-2.02, 0.94, 3.2, -0.1], [-2.5, 0.7, 2, 0.16],
  [1.68, 0.64, 1, -0.1], [1.98, 0.94, 1.7, 0.13], [2.36, 1.04, 3.2, -0.12], [2.74, 0.6, 1.2, 0.12], [3.16, 0.88, 2.2, -0.14],
];

// The cushion of root and moss that has grown over the whole roof. It leaves the
// window open in front.
function addMound(wood, fine) {
  const rows = Math.max(6, Math.round(fine.skinRows * 0.4));
  const columns = fine.skinColumns;
  wood.grid(rows + 1, columns + 1, 1, function moundCorner(row, column) {
    const turn = (column / columns) * Math.PI * 2;
    const wayX = Math.sin(turn);
    const wayZ = Math.cos(turn);
    const beforeWindow = Math.exp(-Math.pow(Math.sin((turn - HUT.windowTurn) / 2) / 0.24, 4));
    const edge = 7.6 + 3.6 * fractalNoise(wayX * 2.2 + 7, wayZ * 2.2 + 7, 953, 2) + 4.2 * beforeWindow - 1.6 * smoothStep(0.3, -0.9, wayZ);
    const share = row / rows;
    const above = edge + (HUT.top - 0.04 - edge) * (1 - Math.pow(1 - share, 1.5));
    const lumps = fractalNoise(wayX * 3.4 + above * 0.33 + 17, wayZ * 3.4 + above * 0.21 + 17, 957, 3);
    const strands = Math.abs(Math.sin(turn * 11 + above * 0.55 + lumps * 7));
    let off = -0.32 + smoothStep(0, 0.16, share) * (0.36 + 1.25 * lumps + 0.34 * strands);
    off *= 1 - 0.45 * beforeWindow;
    const [pointX, pointZ] = besideHut(turn, hutRadiusAt(above) + off);
    return { point: [pointX, HUT.floor + above + 0.7 * share * lumps, pointZ], across: turn * 8.55, along: above, tone: 1.06, moss: 0.72 + 0.4 * lumps, open: 0.62 + 0.38 * strands };
  }, { isRound: true });
}

// The tree on the hut: its trunk, its crown and the roots over the roof. Returns
// what throws shade: { roots, clumps }.
export function addHutTree(wood, cards, random, fine) {
  const roots = [];
  const clumps = [];
  const tilt = [(TRUNK.topX - TRUNK.x), (TRUNK.topZ - TRUNK.z)];
  // The trunk's middle line at a height.
  function trunkAt(height) {
    const share = (height - TRUNK.foot) / (TRUNK.top - TRUNK.foot);
    return [TRUNK.x + tilt[0] * Math.pow(Math.max(0, share), 1.25) + Math.sin(share * 5) * 0.7, height, TRUNK.z + tilt[1] * Math.pow(Math.max(0, share), 1.25)];
  }
  const line = [];
  for (const [height, radius] of [[9.4, 7.3], [12, 6.5], [14.4, 5.4], [17, 4.2], [20.5, 3.4], [25, 3], [31, 2.6], [38, 1.9]]) {
    line.push([...trunkAt(height), radius]);
  }
  addRoot(wood, line, { steps: fine.trunkSteps, sides: fine.trunkSides, ropes: 8, depth: 0.28, twist: 0.9, knots: 0.07, moss: 0.62, tone: 1.12, seed: 2 });
  addMound(wood, fine);

  // Lays one root from the trunk over the shoulder of the hut to the ground.
  function pourRoot([turn, radius, out, wander], seed) {
    const centre = trunkAt(17);
    const start = turn - wander * 1.5;
    const path = [
      [centre[0] + Math.sin(start) * 2.7, 17.4 + random(), centre[2] + Math.cos(start) * 2.7, radius * 0.95],
      [...onSkin(turn - wander, 13.7, 0.5), radius * 1.1],
      [...onSkin(turn + wander * 0.4, 10.8, 0.75 + out * 0.08), radius * 1.12],
      [...onSkin(turn + wander, 7.6, 0.8 + out * 0.26), radius * 0.98],
      [...onSkin(turn + wander * 0.2, 4.4, 0.7 + out * 0.5), radius * 0.86],
      [...onSkin(turn - wander * 0.8, 1.9, 0.8 + out * 0.7), radius * 0.9],
    ];
    const [nearX, nearZ] = besideHut(turn - wander * 0.6, HUT.radius + 1.2 + out);
    const [farX, farZ] = besideHut(turn + wander, HUT.radius + 3 + out * 1.5);
    path.push([nearX, heightAt(nearX, nearZ) + radius * 0.25, nearZ, radius * 0.98]);
    path.push(intoGround(farX, farZ, radius * 0.5));
    addRoot(wood, path, { steps: fine.rootSteps + 4, sides: fine.rootSides + 3, ropes: 3, depth: 0.17, knots: 0.13, moss: 0.86, tone: 1.08, seed });
    roots.push(path.slice(-4));
    // A thinner one that leaves it half way down.
    const fork = [path[2], path[3]].map((spot) => { return [spot[0], spot[1], spot[2], radius * 0.5]; });
    fork.push([...onSkin(turn + wander * 2.6, 5, 0.5 + out * 0.3), radius * 0.42], [...onSkin(turn + wander * 2.2, 2.4, 0.5 + out * 0.6), radius * 0.38]);
    const [forkX, forkZ] = besideHut(turn + wander * 3, HUT.radius + 1.4 + out * 0.9);
    fork.push(intoGround(forkX, forkZ, radius * 0.32));
    addRoot(wood, fork, { steps: fine.rootSteps, sides: fine.rootSides, knots: 0.12, moss: 0.8, tone: 1.04, seed: seed + 9 });
  }
  HUT_ROOTS.forEach((row, index) => {
    pourRoot(row, index + 1);
  });
  wrapRoot(wood, line, fine, 4, 0.5, 1.12);

  // The one great root that starts high on the trunk's left and comes down over
  // the roof to the right of the porch.
  const high = trunkAt(21.5);
  const [greatX, greatZ] = besideHut(1.5, HUT.radius + 2.6);
  const [endX, endZ] = besideHut(1.62, HUT.radius + 4.6);
  const great = [
    [high[0] - 0.6, high[1], high[2] + 2.2, 1.5], [...onSkin(-0.25, 15.1, 1.9), 1.5], [...onSkin(0.42, 13.7, 1), 1.34], [...onSkin(0.86, 11.6, 1), 1.24], [...onSkin(1.2, 8.8, 1.3), 1.14],
    [...onSkin(1.44, 5.2, 1.5), 1], [...onSkin(1.42, 2.2, 1.9), 1.02], [greatX, heightAt(greatX, greatZ) + 0.2, greatZ, 1.12], intoGround(endX, endZ, 0.5),
  ];
  addRoot(wood, great, { steps: fine.rootSteps + 10, sides: fine.rootSides + 6, ropes: 4, depth: 0.2, knots: 0.12, moss: 0.86, tone: 1.1, seed: 47 });
  wrapRoot(wood, great, fine, 2, 0.34);
  roots.push(great.slice(-4));
  // Fat ones that hang down on the left of the window and end on the wall.
  const hanging = [
    [[...onSkin(-0.3, 13.4, 0.9), 0.62], [...onSkin(-0.46, 11, 1.1), 0.66], [...onSkin(-0.42, 8.6, 1.2), 0.56], [...onSkin(-0.52, 6.4, 0.9), 0.5], [...onSkin(-0.66, 4.7, 0.4), 0.36], [...onSkin(-0.7, 3.4, 0.1), 0.2]],
    [[...onSkin(-0.44, 7.6, 1), 0.36], [...onSkin(-0.38, 5.6, 0.7), 0.32], [...onSkin(-0.44, 4.2, 0.3), 0.24], [...onSkin(-0.36, 3, 0.1), 0.13]],
    [[...onSkin(0.5, 13.2, 0.8), 0.5], [...onSkin(0.72, 11.4, 0.9), 0.5], [...onSkin(0.7, 9.4, 0.7), 0.4], [...onSkin(0.8, 7.4, 0.4), 0.3], [...onSkin(0.76, 5.8, 0.1), 0.14]],
  ];
  hanging.forEach((path, index) => {
    addRoot(wood, path, { steps: fine.rootSteps, sides: fine.rootSides + 1, ropes: 2, depth: 0.12, knots: 0.14, moss: 0.84, tone: 1.06, seed: 60 + index });
  });
  // The one that lies over the window like a brow.
  const brow = [];
  for (const [turn, above, radius] of [[-0.44, 10.2, 0.42], [-0.28, 11.6, 0.52], [0.02, 12.3, 0.62], [0.36, 12.1, 0.58], [0.6, 10.8, 0.48], [0.72, 9, 0.34]]) {
    brow.push([...onSkin(turn, above, radius * 0.7), radius]);
  }
  addRoot(wood, brow, { steps: fine.rootSteps, sides: fine.rootSides + 1, ropes: 2, knots: 0.12, moss: 0.95, tone: 1.1, seed: 71 });
  // A slender stem beside the great one.
  const stem = trunkAt(16);
  addRoot(wood, [[stem[0] + 3, 14.6, stem[2] - 0.6, 1.1], [stem[0] + 4.6, 18.4, stem[2] - 1, 0.86], [stem[0] + 5.4, 23, stem[2] - 2.6, 0.7], [stem[0] + 8, 27.4, stem[2] - 3, 0.5], [stem[0] + 9.4, 31, stem[2] - 4.4, 0.24]], { steps: fine.rootSteps, sides: fine.rootSides + 1, knots: 0.1, moss: 0.6, seed: 73 });
  clumps.push([stem[0] + 9.4, 31.4, stem[2] - 4.4, 4.8], [stem[0] + 7, 29.4, stem[2] - 1.4, 3.8]);
  // Thin ones that creep over everything.
  for (let index = 0; index < fine.creepers; index += 1) {
    const start = 1.4 + index * (4.3 / fine.creepers) + random() * 0.2;
    const line3 = [];
    const top = 7 + 5 * random();
    for (let step = 0; step < 5; step += 1) {
      const above = top * (1 - step / 4) + 0.2;
      line3.push([...onSkin(start + Math.sin(step * 1.3 + index) * 0.16, above, 0.1), 0.13 - step * 0.014]);
    }
    addRoot(wood, line3, { steps: fine.limbSteps, sides: 4, moss: 0.55, tone: 0.9, seed: index });
  }

  /* The crown, far up. */

  const limbCount = 9;
  for (let limb = 0; limb < limbCount; limb += 1) {
    const turn = (limb / limbCount) * 6.283 + random() * 0.5;
    const start = trunkAt(26 + 11 * ((limb * 0.618) % 1));
    const out = 9 + 7.5 * random();
    const rise = 2.5 + 6 * ((limb * 0.382) % 1);
    const crook = (random() - 0.5) * 0.9;
    const joint = [start[0] + Math.sin(turn + crook) * out * 0.4, start[1] + rise * 0.55, start[2] + Math.cos(turn + crook) * out * 0.4, 0.72];
    const bow = [start[0] + Math.sin(turn) * out * 0.72, start[1] + rise * 0.7, start[2] + Math.cos(turn) * out * 0.72, 0.48];
    const end = [start[0] + Math.sin(turn - crook * 0.5) * out, start[1] + rise, start[2] + Math.cos(turn - crook * 0.5) * out, 0.2];
    addRoot(wood, [[start[0], start[1], start[2], 1.3], joint, bow, end], { steps: fine.limbSteps + 3, sides: fine.rootSides, knots: 0.1, moss: 0.6, seed: limb + 5 });
    for (const [spot, size] of [[end, 4.6], [bow, 4], [joint, 3.4]]) {
      const wide = size * (0.85 + 0.3 * random());
      clumps.push([spot[0] + (random() - 0.5) * 2, spot[1] + 1.2, spot[2] + (random() - 0.5) * 2, wide]);
      if (spot !== joint) {
        addVine(cards, [spot[0], spot[1] + 0.3, spot[2]], 5 + 6 * random(), 1.3, random() * 3, "vine", 0.9);
        addVine(cards, [spot[0] + 1.6, spot[1] + 0.5, spot[2] - 1.2], 3 + 4 * random(), 1.2, random() * 3, "beard", 1);
      }
    }
  }
  const crest = trunkAt(38);
  clumps.push([crest[0], crest[1] + 5.4, crest[2], 5.6], [crest[0] + 3.4, crest[1] + 3.6, crest[2] + 2, 4.6]);
  for (const spot of clumps) {
    const light = 0.92 + 0.2 * random();
    addClump(cards, spot, spot[3], fine.clumpCards, random, [light * 0.98, light, light]);
  }
  return { roots, clumps };
}

// The root tree on the right bank: a squat hand of thick limbs over the small
// hull. The last two reach out towards the hut.
const HULL_LEGS = [
  [[19.4, 11.6, -23.4, 1.7], [17.4, 9.8, -21.2, 1.5], [15, 7.6, -19.4, 1.16], [13.6, 4.6, -18.8, 0.98], [12.3, 2.2, -17.6, 1.02], [11.1, 0.4, -17.4, 1.12], [9.4, -0.9, -17.8, 0.7]],
  [[20.4, 11.4, -23, 1.5], [21.2, 8.6, -20.4, 1.26], [20.6, 5.6, -18.2, 1], [21.4, 2.6, -17.2, 0.98], [22, 0.3, -16.2, 1.1], [22.6, -1, -15.2, 0.7]],
  [[19, 11.4, -24.6, 1.4], [16.4, 8.6, -26.2, 1.1], [14.4, 5.4, -26.4, 0.88], [12.6, 2.4, -27.4, 0.9], [11.4, 0, -28.6, 0.9], [10.6, -1, -29.4, 0.5]],
  [[20.8, 11.4, -25, 1.4], [23, 7.6, -26.4, 1.12], [25, 3.2, -27, 0.96], [26.4, -0.4, -27.2, 0.9]],
  [[17.8, 9.4, -22, 0.9], [16.8, 7, -20, 0.72], [18, 4.4, -18.4, 0.6], [17.8, 2, -17, 0.56], [18.4, -0.7, -15.8, 0.5]],
  [[18.4, 10.8, -22.6, 1.3], [15, 10.2, -20.2, 1.06], [11.6, 8.8, -18.6, 0.94], [8.9, 6.4, -18.2, 0.84], [7.6, 3.6, -17.2, 0.72], [6.6, 1.2, -17, 0.72], [5.6, -0.9, -16.2, 0.6]],
  [[11.4, 8.6, -18.6, 0.64], [9.8, 6, -16.8, 0.54], [10.2, 3.4, -15.6, 0.5], [9.2, 1.2, -14.8, 0.5], [8.8, -0.8, -14, 0.44]],
];
const HULL_TRUNKS = [
  [[19.4, 7.6, -23.4, 2.9], [19.6, 10.8, -23.4, 2.6], [20.4, 14.6, -24, 2], [22.2, 19, -25.4, 1.6], [22.6, 23.4, -27, 1.2], [21.4, 27, -28.4, 0.7]],
  [[20.2, 12.4, -23.6, 1.2], [24, 17, -23, 0.95], [27.4, 21, -21.4, 0.66], [30, 23.6, -20, 0.36]],
  [[19.2, 13, -23.6, 1], [16.6, 17.6, -22.6, 0.76], [13, 20.8, -21.4, 0.5], [9.4, 22.2, -20.8, 0.24]],
];
const HULL_CLUMPS = [
  [21.4, 28.6, -28.4, 4.6], [24.4, 26.6, -30.6, 4], [18.6, 27, -31, 3.8], [30.4, 24.6, -20, 4.2], [27, 22.8, -22.6, 3.6], [32.6, 23, -23, 3.4],
  [9, 22.8, -20.8, 3.6], [12.8, 22.4, -22.6, 3.8], [14.4, 21.4, -18.8, 3.2], [22.4, 24.4, -23.6, 3.8], [6.6, 21.4, -18.8, 2.6],
];

// Adds the root tree. Returns what throws shade.
export function addHullTree(wood, cards, random, fine) {
  HULL_LEGS.forEach((leg, index) => {
    if (index < 3 || index === 5) {
      wrapRoot(wood, leg, fine, 2, 0.26);
    }
    addRoot(wood, leg, { steps: fine.rootSteps + 2, sides: fine.rootSides + 3, ropes: 3, depth: 0.17, knots: 0.15, moss: 0.84, tone: 1.1, seed: index + 3 });
  });
  HULL_TRUNKS.forEach((trunk, index) => {
    addRoot(wood, trunk, { steps: fine.rootSteps, sides: fine.rootSides + 5, ropes: 5, depth: 0.22, knots: 0.08, moss: 0.6, seed: index + 13 });
  });
  addClumps(cards, random, HULL_CLUMPS, fine);
  return { roots: HULL_LEGS, clumps: HULL_CLUMPS };
}

// The tree in the west that straddles the pod on its roots.
const POD_LEGS = [
  [[-29, 7, 7, 1.6], [-26.8, 5.6, 8.9, 1.16], [-25, 3, 9.6, 0.92], [-23.8, 0.6, 9.7, 0.96], [-22.6, -0.9, 10.2, 0.6]],
  [[-29, 7, 6.6, 1.3], [-27, 6, 4.4, 0.94], [-25.2, 3.6, 3.2, 0.76], [-24.6, 1, 2.6, 0.74], [-23.8, -0.8, 1.8, 0.5]],
  [[-29.8, 7, 6.6, 1.4], [-31.4, 4, 3.6, 1.1], [-32, 1, 2, 1], [-32.4, -0.8, 1.2, 0.7]],
  [[-30.4, 6.6, 7.8, 1.4], [-32.6, 3.4, 10, 1.05], [-33.6, -0.6, 11.4, 0.9]],
  [[-29.2, 6.8, 8.2, 1.2], [-28.6, 3.6, 11, 0.9], [-27.6, 1, 12.4, 0.86], [-27, -0.8, 13.4, 0.6]],
  [[-27.6, 6.2, 5.2, 0.5], [-26, 5.2, 5.6, 0.42], [-25, 3, 5.2, 0.34], [-24.8, 1.2, 4.6, 0.3], [-24, -0.6, 4.4, 0.26]],
];
const POD_TRUNKS = [
  [[-29.6, 5, 7.2, 2.4], [-30, 9, 7.6, 1.8], [-29.4, 14, 8.6, 1.5], [-30.6, 19, 9.4, 1.24], [-30, 25, 8.6, 0.7]],
  [[-29.6, 13, 8.4, 0.9], [-26.4, 17, 6.6, 0.72], [-23.4, 18.8, 6, 0.5], [-20.4, 21, 4, 0.26]],
  [[-30, 15.6, 8.8, 0.8], [-31, 19, 13, 0.6], [-28.6, 21.4, 17, 0.4], [-27, 23, 19.4, 0.2]],
];
const POD_CLUMPS = [
  [-30, 26, 8.6, 5.2], [-27, 24.4, 10.6, 4.4], [-33, 24, 6.4, 4.2], [-20, 21.4, 4, 4.6], [-23.4, 20, 7.4, 4], [-23.8, 19.6, 3.6, 3.6], [-27, 23.4, 19.4, 4.4], [-30, 21.8, 15.6, 4],
];

// Adds the tree over the pod. Returns what throws shade.
export function addPodTree(wood, cards, random, fine) {
  POD_LEGS.forEach((leg, index) => {
    addRoot(wood, leg, { steps: fine.rootSteps, sides: fine.rootSides + 3, ropes: 3, depth: 0.17, knots: 0.14, moss: 0.84, tone: 1.06, seed: index + 83 });
  });
  POD_TRUNKS.forEach((trunk, index) => {
    addRoot(wood, trunk, { steps: fine.rootSteps, sides: fine.rootSides + 5, ropes: 5, depth: 0.2, knots: 0.08, moss: 0.6, seed: index + 93 });
  });
  addClumps(cards, random, POD_CLUMPS, fine);
  return { roots: POD_LEGS, clumps: POD_CLUMPS };
}

// The giant in the southern mist, whose foot spreads like a skirt.
export const GIANT = { x: 14, z: 47 };

// The boughs over the meadow and their clumps.
const BOUGHS = [
  [[0.4, 7.4, 26.7, 0.5], [0.2, 8.7, 23.4, 0.36], [2.2, 8.5, 19.4, 0.26], [5.4, 8.6, 16.2, 0.16], [8, 8, 14.6, 0.06]],
  [[0.6, 8.8, 22.8, 0.24], [-2, 9, 20, 0.18], [-4.6, 8.4, 17.6, 0.06]],
];
const BOUGH_CLUMPS = [[0.4, 9, 23, 2.8], [2.6, 8.9, 19, 2.9], [6, 8.9, 16, 2.6], [8.4, 8.3, 14.4, 2], [-2.6, 9.3, 19.6, 2.6], [-5, 8.7, 17.2, 2.2]];

export function addGiant(wood, cards, random, fine) {
  const foot = heightAt(GIANT.x, GIANT.z);
  const line = [[0, -1, 0, 4.3], [0, 1.2, 0, 3.4], [0.1, 4, 0, 2.5], [0.4, 8, 0.2, 2.05], [0.2, 14, 0.8, 1.9], [-0.8, 21, 1.2, 1.7], [-0.4, 28, 2.4, 1.3], [0.6, 34, 3, 0.7]].map(([x, y, z, radius]) => { return [GIANT.x + x, foot + y, GIANT.z + z, radius]; });
  addRoot(wood, line, { steps: fine.trunkSteps, sides: fine.trunkSides, ropes: 9, depth: 0.3, twist: 0.5, knots: 0.05, moss: 0.5, seed: 101 });
  const roots = [];
  for (let root = 0; root < 7; root += 1) {
    const turn = root * 0.9 + random() * 0.4;
    const far = 5.4 + 2.6 * random();
    const path = [[GIANT.x + Math.sin(turn) * 1.6, foot + 4.6, GIANT.z + Math.cos(turn) * 1.6, 0.8], [GIANT.x + Math.sin(turn) * 3.4, foot + 1.4, GIANT.z + Math.cos(turn) * 3.4, 0.8], intoGround(GIANT.x + Math.sin(turn + 0.2) * far, GIANT.z + Math.cos(turn + 0.2) * far, 0.44)];
    addRoot(wood, path, { steps: fine.limbSteps + 2, sides: fine.rootSides + 1, knots: 0.12, moss: 0.66, seed: root + 110 });
    roots.push(path);
  }
  const clumps = [];
  for (let limb = 0; limb < 6; limb += 1) {
    const turn = limb * 1.05 + random() * 0.3;
    const from = smoothLine(line)(0.62 + 0.05 * limb);
    const out = 8 + 4 * random();
    const end = [from[0] + Math.sin(turn) * out, from[1] + 3 + 3 * random(), from[2] + Math.cos(turn) * out, 0.2];
    addRoot(wood, [[from[0], from[1], from[2], 0.9], [from[0] + Math.sin(turn + 0.2) * out * 0.5, from[1] + 1.2, from[2] + Math.cos(turn + 0.2) * out * 0.5, 0.56], end], { steps: fine.limbSteps + 1, sides: fine.rootSides, moss: 0.5, seed: limb + 120 });
    clumps.push([end[0], end[1] + 0.4, end[2], 5], [from[0] + Math.sin(turn) * out * 0.6, from[1] + 3.4, from[2] + Math.cos(turn) * out * 0.6, 4.4]);
  }
  // A low bough of the tree on the meadow, which hangs into the view of the hut.
  BOUGHS.forEach((bough, index) => {
    addRoot(wood, bough, { steps: fine.rootSteps, sides: fine.rootSides, knots: 0.12, moss: 0.66, seed: index + 131 });
  });
  addClumps(cards, random, clumps, fine);
  BOUGH_CLUMPS.forEach((spot, index) => {
    const light = 1.05 + 0.2 * random();
    addClump(cards, spot, spot[3], fine.clumpCards + 3, random, [light, light, light]);
    if (index % 2 === 0) {
      addVine(cards, [spot[0] + 0.6, spot[1], spot[2] + 0.4], 1.6 + 0.9 * random(), 0.7, random() * 3, "beard", 1.1);
    }
  });
  // The boughs throw no shade: the meadow under them is bright in the film.
  return { roots, clumps };
}

// Adds clumps with a vine under every one.
export function addClumps(cards, random, clumps, fine) {
  clumps.forEach((spot, index) => {
    const light = 0.9 + 0.22 * random();
    addClump(cards, spot, spot[3], fine.clumpCards, random, [light, light, light]);
    let cell = "vine";
    if (index % 3 === 2) {
      cell = "beard";
    }
    addVine(cards, [spot[0] + (random() - 0.5) * 3, spot[1] + 0.2, spot[2] + (random() - 0.5) * 3], 3.5 + 6 * random(), 1.1 + 0.5 * random(), random() * 3, cell, 0.9);
  });
}

/* ------------------------------------------------------------------ */
/* The arches                                                           */
/* ------------------------------------------------------------------ */

// West of the hut: a thick limb that lies across the path and comes down again
// on a foot as wide as a trunk.
const WEST_ARCH = [
  { line: [[-29, -0.9, -12, 2.1], [-27.6, 2.4, -10.8, 1.5], [-25.8, 5, -9, 1.16], [-22.6, 6.5, -7.4, 1.04], [-19.2, 6.5, -6.4, 1], [-16.2, 5.3, -6.4, 0.98], [-14.3, 3.3, -7, 1.04], [-13, 1.3, -8.2, 1.3], [-10.9, -0.9, -10, 1.5]], ropes: 4 },
  { line: [[-17.8, 6.2, -6.2, 0.56], [-15.8, 6.5, -4.6, 0.46], [-13.6, 5.4, -3.8, 0.4], [-13, 3.4, -4.2, 0.36], [-12.2, 1.4, -4, 0.34], [-11.8, -0.6, -4.4, 0.3]], ropes: 0 },
  { line: [[-22.4, 6, -7.4, 0.5], [-20.4, 4.4, -5.8, 0.42], [-17.9, 3.6, -5, 0.3], [-16.4, 3.2, -4.4, 0.14]], ropes: 0 },
  { line: [[-20.4, 4.3, -5.8, 0.26], [-19.4, 2.6, -5, 0.2], [-19, 1.6, -4.4, 0.09]], ropes: 0 },
  { line: [[-23.4, 6.6, -7.8, 0.5], [-23, 8.8, -7.6, 0.4], [-21, 10.6, -6.6, 0.3], [-20.4, 12.6, -5, 0.12]], ropes: 0 },
];
// East, north of the way out: two dark legs that lean out from the ledge onto a
// low flat rock.
const EAST_ARCH = [
  { line: [[24, 8.6, -12, 0.8], [19.6, 8.4, -8.8, 0.62], [16, 7, -6.6, 0.52], [12.8, 4.2, -4.6, 0.46], [10.6, 1.6, -3.6, 0.48], [9.2, -0.8, -2.8, 0.42]], ropes: 3 },
  { line: [[19.8, 8.4, -9, 0.52], [17, 6, -8.6, 0.44], [14.6, 3.2, -7.8, 0.4], [13.3, 1.1, -7.4, 0.42], [12.5, -0.8, -6.6, 0.36]], ropes: 2 },
];
// Behind the way out: one over the dim path to the next part of the Morass.
const PATH_ARCH = [
  { line: [[37, -0.9, -2.6, 1.5], [37.6, 3, -0.8, 1.04], [38.4, 6, 2.2, 0.94], [38.6, 6.6, 5.4, 0.9], [38.2, 4.8, 8.6, 0.98], [37.6, 1.6, 10.6, 1.2], [37, -0.9, 12, 1.1]], ropes: 4 },
  { line: [[38.4, 6.4, 3.4, 0.56], [36, 5, 5, 0.44], [35, 2.4, 6.4, 0.38], [34.6, -0.8, 7.2, 0.34]], ropes: 0 },
];
const ARCHES = [WEST_ARCH, EAST_ARCH, PATH_ARCH];
// Beards that hang under the arches: which arch, how far along its main root.
const BEARDS = [[0, 0.36], [0, 0.42], [0, 0.48], [0, 0.55], [0, 0.6], [1, 0.12], [1, 0.26], [1, 0.4], [2, 0.36], [2, 0.44], [2, 0.52], [2, 0.6]];

// Adds the arches. Returns what throws shade, and where ferns grow on them.
export function addArches(wood, cards, random, fine) {
  const roots = [];
  const perches = [];
  ARCHES.forEach((arch, index) => {
    arch.forEach((root, place) => {
      let sides = fine.rootSides;
      if (root.ropes > 0) {
        wrapRoot(wood, root.line, fine, 2 + Math.floor(root.ropes / 2), 0.28);
        sides += 5;
      }
      addRoot(wood, root.line, { steps: fine.rootSteps + 2, sides, ropes: root.ropes, depth: 0.18, knots: 0.13, moss: 0.86, tone: 1.06, seed: index * 7 + place });
      roots.push(root.line);
    });
    const lineAt = smoothLine(arch[0].line);
    for (let share = 0.24; share < 0.72; share += 0.075) {
      const here = lineAt(share);
      perches.push([here[0] + (random() - 0.5) * 0.7, here[1] + here[3] * 0.72, here[2] + (random() - 0.5) * 0.7]);
    }
  });
  for (const [arch, share] of BEARDS) {
    const here = smoothLine(ARCHES[arch][0].line)(share);
    let cell = "beard";
    if (random() < 0.4) {
      cell = "vine";
    }
    addVine(cards, [here[0], here[1] - here[3] * 0.5, here[2]], 1.4 + 2.2 * random(), 0.7 + 0.4 * random(), random() * 3, cell, 0.9);
  }
  return { roots, perches };
}

// Explore: the great roots of the Selina Morass (see selina-morass-around.js):
// the huge tree that grows on the hut and pours its roots over it, the root tree
// over the small hull, and the arches one can fly under.

import { addClump, addVine } from "./selina-morass-around-leaves.js";
import { HUT, TRUNK, besideHut, heightAt, hutRadiusAt } from "./selina-morass-around-plan.js";
import { addRoot, smoothLine } from "./selina-morass-around-solid.js";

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
function wrapRoot(wood, line, fine, strands, radius, out = 1.02) {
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

// The roots on the hut: which way round it they come down, how thick, how far
// they go on over the ground, and how much they wander.
const FRONT_LEFT = [-0.62, -0.78, -0.93, -1.07, -1.22, -1.38, -1.52, -1.7, -1.88, -2.08];
const RIGHT_BACK = [1.44, 1.62, 1.86, 2.1, 2.34, 2.58, 2.82, 3.08, 3.36, 3.7, 3.95];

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
  for (const [height, radius] of [[10.4, 5.4], [13, 4.3], [16, 3.3], [19.5, 2.8], [23, 2.5], [28.5, 2.35], [33.5, 2.15], [38, 1.7]]) {
    line.push([...trunkAt(height), radius]);
  }
  addRoot(wood, line, { steps: fine.trunkSteps, sides: fine.trunkSides, ropes: 9, depth: 0.26, twist: 0.9, moss: 0.5, tone: 1.12, seed: 2 });

  // Lays one root from the trunk over the skin of the hut to the ground.
  function pourRoot(turn, radius, length, seed, foot = 0) {
    const start = 13.8 + 3.4 * random();
    const centre = trunkAt(start);
    // Where on the trunk it begins, seen from the hut's middle.
    const away = turn + (random() - 0.5) * 0.3;
    const line2 = [
      [centre[0] + Math.sin(away) * 2.1, start + 2.2, centre[2] + Math.cos(away) * 2.1, radius * 0.9],
      [centre[0] + Math.sin(away) * 3.3, start - 0.4, centre[2] + Math.cos(away) * 3.3, radius * 1.15],
    ];
    let swing = turn;
    for (const above of [11.6, 9, 6, 3, 0.6]) {
      if (above < foot) {
        break;
      }
      swing = turn + Math.sin(above * 0.9 + seed * 2.1) * 0.075 + (random() - 0.5) * 0.05;
      line2.push([...onSkin(swing, above, radius * (0.55 + 0.25 * random())), radius * (0.72 + 0.025 * above)]);
    }
    if (foot === 0) {
      const [nearX, nearZ] = besideHut(swing + 0.04, HUT.radius + 0.9 + length * 0.4);
      const [farX, farZ] = besideHut(swing + (random() - 0.5) * 0.25, HUT.radius + 1 + length);
      line2.push([nearX, heightAt(nearX, nearZ) + radius * 0.3, nearZ, radius * 0.66]);
      line2.push(intoGround(farX, farZ, radius * 0.42));
    }
    addRoot(wood, line2, { steps: fine.rootSteps, sides: fine.rootSides, ropes: 2, depth: 0.12, moss: 0.72, tone: 1.05, seed });
    roots.push(line2.slice(-3));
  }
  FRONT_LEFT.forEach((turn, index) => {
    pourRoot(turn, 0.4 + 0.24 * ((index * 0.618) % 1), 1.6 + 2.6 * random(), index + 1);
  });
  RIGHT_BACK.forEach((turn, index) => {
    pourRoot(turn, 0.38 + 0.36 * ((index * 0.618) % 1), 2.4 + 4 * random(), index + 31);
  });
  wrapRoot(wood, line, fine, 5, 0.34, 1.2);
  // Two short ones that end above the porch and the window.
  pourRoot(1.24, 0.5, 0, 61, 5);
  pourRoot(0.72, 0.3, 0, 62, 8);
  pourRoot(-0.4, 0.34, 0, 63, 5);
  // Fat ones on the shoulders, over the window.
  pourRoot(-0.56, 0.72, 0, 64, 8.4);
  pourRoot(-0.22, 0.6, 0, 65, 11);
  pourRoot(0.34, 0.66, 0, 66, 11);
  pourRoot(0.62, 0.78, 0, 67, 8.4);
  pourRoot(1, 0.62, 0, 68, 6);

  // The one that lies round the front like a brow, over the window and down on
  // both sides.
  const brow = [];
  for (const [turn, above, radius] of [[-0.98, 3.2, 0.3], [-0.74, 7.6, 0.36], [-0.42, 10.8, 0.42], [-0.05, 12.2, 0.48], [0.4, 12, 0.48], [0.78, 10.3, 0.44], [1.08, 7.5, 0.36], [1.3, 3.6, 0.3], [1.36, 0.4, 0.26]]) {
    brow.push([...onSkin(turn, above, radius * 0.7), radius]);
  }
  addRoot(wood, brow, { steps: fine.rootSteps + 6, sides: fine.rootSides, moss: 0.78, seed: 71 });
  // Thin ones that creep over everything.
  for (let index = 0; index < fine.creepers; index += 1) {
    const start = 0.95 + index * (5.3 / fine.creepers) + random() * 0.2;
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
    addRoot(wood, [[start[0], start[1], start[2], 1.2], joint, bow, end], { steps: fine.limbSteps + 3, sides: fine.rootSides, moss: 0.5, seed: limb + 5 });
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

// The root tree on the right bank: legs that meet high up, over the small hull.
const HULL_LEGS = [
  [[19.6, 13, -23.6, 1.47], [17.6, 9.6, -21.6, 1.31], [15.2, 6.2, -19.6, 1.18], [12.9, 3, -18.5, 1.08], [11.2, 0.6, -18.1, 1.02], [9.7, -0.6, -18.6, 0.77]],
  [[20.4, 12.6, -23, 1.47], [20.9, 8.8, -20.6, 1.28], [21, 5, -18.4, 1.1], [21.6, 1.9, -17.2, 1.08], [22.4, -0.4, -16.4, 0.9]],
  [[19, 12, -24.6, 1.28], [16.6, 8, -26, 1.1], [13.8, 3.8, -26.6, 0.95], [12.2, 0.8, -27.4, 0.9], [11.2, -0.6, -28.4, 0.64]],
  [[20.8, 12, -25, 1.28], [23, 7.6, -26.4, 1.08], [25, 3.2, -27, 0.9], [26.4, -0.2, -27.2, 0.77]],
  [[18.2, 9.8, -22.4, 0.64], [16.4, 6.8, -21.9, 0.54], [14.6, 4.6, -22.2, 0.46], [12.6, 2, -22.6, 0.44], [11, 0, -23, 0.38]],
  [[20.6, 9.2, -21.2, 0.54], [18.8, 6, -18.8, 0.46], [17.6, 2.8, -17.4, 0.41], [16.8, 0, -16.6, 0.36]],
];
const HULL_TRUNKS = [
  [[19.6, 10.8, -23.4, 1.7], [20.6, 14.6, -24, 1.55], [22.4, 19, -25.4, 1.3], [22.6, 23.4, -27, 1.05], [21.4, 27, -28.4, 0.7]],
  [[20.2, 12.4, -23.6, 1], [24, 17, -23, 0.85], [27.4, 21, -21.4, 0.6], [30, 23.6, -20, 0.36]],
  [[19.2, 13, -23.6, 0.8], [16.6, 17.6, -22.6, 0.66], [13, 20.8, -21.4, 0.46], [9.4, 22.2, -20.8, 0.24]],
];
const HULL_CLUMPS = [
  [21.4, 28.6, -28.4, 4.6], [24.4, 26.6, -30.6, 4], [18.6, 27, -31, 3.8], [30.4, 24.6, -20, 4.2], [27, 22.8, -22.6, 3.6], [32.6, 23, -23, 3.4],
  [9, 22.8, -20.8, 3.6], [12.8, 22.4, -22.6, 3.8], [14.4, 21.4, -18.8, 3.2], [22.4, 24.4, -23.6, 3.8], [6.6, 21.4, -18.8, 2.6],
];

// Adds the root tree. Returns what throws shade.
export function addHullTree(wood, cards, random, fine) {
  HULL_LEGS.forEach((leg, index) => {
    if (index < 4) {
      wrapRoot(wood, leg, fine, 2, 0.3);
    }
    addRoot(wood, leg, { steps: fine.rootSteps, sides: fine.rootSides + 3, ropes: 4, depth: 0.22, moss: 0.62, tone: 1.06, seed: index + 3 });
  });
  HULL_TRUNKS.forEach((trunk, index) => {
    addRoot(wood, trunk, { steps: fine.rootSteps, sides: fine.rootSides + 5, ropes: 5, depth: 0.22, moss: 0.55, seed: index + 13 });
  });
  addClumps(cards, random, HULL_CLUMPS, fine);
  return { roots: HULL_LEGS, clumps: HULL_CLUMPS };
}

// Adds clumps with a vine under every one.
function addClumps(cards, random, clumps, fine) {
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

// West of the hut: a leaning tree whose thick limb lies across the path and
// comes down again on a crooked leg.
const WEST_ARCH = [
  { line: [[-27.6, -0.6, -11, 1.17], [-27.2, 2.6, -10.2, 0.9], [-25.6, 5, -8.8, 0.82], [-22.4, 6.3, -7, 0.78], [-18.8, 6.2, -5.6, 0.72], [-15.6, 4.9, -5.2, 0.62], [-13.9, 2.9, -5.6, 0.51], [-13.7, 1, -6.4, 0.47], [-13, -0.6, -7, 0.55]], ropes: 5 },
  { line: [[-17.8, 6, -5.6, 0.48], [-15.8, 6.3, -3.8, 0.41], [-13.2, 5, -2.2, 0.34], [-12, 2.6, -1.4, 0.28], [-11.4, -0.4, -0.8, 0.25]], ropes: 0 },
  { line: [[-21.6, 6.2, -6.8, 0.39], [-20.6, 4.4, -8.6, 0.3], [-20.2, 2, -9.6, 0.25], [-20.6, -0.3, -10.2, 0.22]], ropes: 0 },
  { line: [[-23.4, 6.4, -7.4, 0.39], [-22.6, 8.6, -7.2, 0.31], [-20.6, 9.8, -6, 0.23], [-19.2, 9.4, -4.6, 0.12]], ropes: 0 },
];
// East: roots that reach from the ledge over the little stream, like a hand.
const EAST_ARCH = [
  { line: [[20, 9.6, 2.2, 1.1], [17, 9, 1.7, 1.06], [14, 8.2, 1, 1], [11, 7, 0.2, 0.92], [8, 5, -0.7, 0.8], [5.9, 2.6, -1.5, 0.7], [4.8, 0.6, -2, 0.66], [4.2, -1, -2.4, 0.5]], ropes: 5 },
  { line: [[13.6, 8.1, 0.8, 0.7], [11.8, 5.8, -0.9, 0.62], [10.8, 3.2, -2.1, 0.56], [10.2, 1, -2.8, 0.52], [9.6, -0.8, -3.4, 0.4]], ropes: 3 },
  { line: [[14.4, 8.2, 1.2, 0.68], [12.4, 6, 2.6, 0.6], [11, 3.2, 3.6, 0.52], [10.5, 1, 4.1, 0.5], [10, -0.7, 4.6, 0.4]], ropes: 3 },
  { line: [[11, 7, 0.2, 0.5], [8.6, 6.2, 1.6, 0.42], [6.8, 4, 2.6, 0.34], [5.8, 1.6, 3.2, 0.3], [5.4, -0.4, 3.4, 0.26]], ropes: 0 },
  { line: [[16.6, 8.9, 1.6, 0.6], [16, 6, 0, 0.5], [15.2, 3, -1, 0.42], [15, 0.2, -1.6, 0.38]], ropes: 0 },
  { line: [[17.4, 9.2, 2, 0.6], [15.8, 6.6, 3.6, 0.5], [15, 3.4, 5, 0.42], [14.4, 0, 5.8, 0.36]], ropes: 0 },
];
// South, where no picture looks: one over the stream below the fall.
const SOUTH_ARCH = [
  { line: [[-9.4, -0.6, 29.6, 1.2], [-8.4, 2.6, 29.2, 0.98], [-5.4, 5, 28.6, 0.92], [-1.6, 6.2, 28.4, 0.88], [2.6, 6.5, 28.8, 0.86], [7, 6.2, 29.6, 0.92], [11.6, 6.8, 31, 1.02], [15.4, 9.6, 33, 1.1], [18.4, 13.6, 35, 1.1]], ropes: 5 },
  { line: [[7.4, 6.2, 29.7, 0.56], [8.4, 4, 27.8, 0.46], [8.6, 1.8, 26.6, 0.4], [9, -0.3, 25.8, 0.34]], ropes: 0 },
  { line: [[-1, 6.3, 28.4, 0.5], [-2.2, 4, 30.2, 0.4], [-3, 1.8, 31.4, 0.34], [-3.2, -0.3, 32.2, 0.3]], ropes: 0 },
];
const ARCHES = [WEST_ARCH, EAST_ARCH, SOUTH_ARCH];
// Beards that hang under the arches: which arch, how far along its main root.
const BEARDS = [[0, 0.32], [0, 0.42], [0, 0.5], [0, 0.6], [1, 0.12], [1, 0.26], [1, 0.36], [1, 0.45], [2, 0.3], [2, 0.42], [2, 0.52], [2, 0.64]];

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
      addRoot(wood, root.line, { steps: fine.rootSteps + 2, sides, ropes: root.ropes, depth: 0.24, moss: 0.74, tone: 1.02, seed: index * 7 + place });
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

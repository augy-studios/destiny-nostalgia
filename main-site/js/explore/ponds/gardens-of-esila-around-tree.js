// Explore: the great old tree on the saucer in the Gardens of Esila (see
// gardens-of-esila-around.js): a split, mossy trunk, long bare twisting limbs that
// spread low and very wide, fans of fine twigs, and small flat pads of leaves at
// their ends.

import { SAUCER, smoothPath } from "./gardens-of-esila-around-plan.js";
import { CROWNS, addPad, addTwigs } from "./gardens-of-esila-around-plants.js";
import { KIND, addTube } from "./gardens-of-esila-around-shapes.js";

// The tree is drawn as one sees it from over the pond: rows of [right, up, away,
// radius] in metres from the middle of its foot.
const ACROSS = [0.633, -0.774];
const AWAY = [-0.774, -0.633];

// The trunk and the roots, which carry moss.
const TRUNK = [
  [[0.5, -0.5, 0, 1.55], [0.1, 0.7, 0, 1.25], [0.2, 1.7, 0.1, 0.92], [-0.1, 2.9, 0, 0.68], [-0.8, 3.8, -0.1, 0.55], [-1.8, 4.5, -0.2, 0.44]],
  [[1.0, -0.4, 0.3, 1.1], [0.9, 1.2, 0.3, 0.8], [0.5, 2.8, 0.3, 0.52], [0.0, 4.4, 0.3, 0.36]],
  [[0.6, 1.4, 0.2, 0.62], [0.9, 2.9, 0.2, 0.6], [1.9, 3.8, 0.3, 0.56], [2.9, 4.1, 0.3, 0.46]],
  [[-2.7, -0.3, 0.3, 0.9], [-1.9, 0.9, 0.2, 0.95], [-0.7, 1.5, 0.1, 0.8]],
  // The root that arches out over the rim on the left.
  [[-6.1, -0.9, -0.9, 0.28], [-5.7, 0.1, -0.9, 0.32], [-4.7, 0.9, -0.8, 0.35], [-3.8, 1.7, -0.7, 0.36], [-3.1, 2.05, -0.6, 0.38], [-2.7, 1.6, -0.5, 0.37], [-3.0, 0.8, -0.5, 0.35], [-3.6, -0.1, -0.6, 0.32]],
  [[1.2, 1.5, -0.3, 0.42], [2.4, 1.8, -0.6, 0.36], [3.2, 1.3, -0.8, 0.36], [3.3, 0.5, -0.8, 0.34], [2.8, -0.2, -0.7, 0.3]],
  [[0.3, 0.8, -0.8, 0.5], [0.5, 0.4, -1.9, 0.36], [0.2, 0.0, -3.2, 0.2]],
  [[0.2, 0.8, 0.8, 0.5], [-0.4, 0.5, 2.0, 0.36], [-0.2, 0.0, 3.4, 0.2]],
];
// The bare limbs. The last number of a first row says what colour its pads have:
// 0 olive, 1 rust, 2 dark.
const LIMBS = [
  { pads: "olive", line: [[-1.6, 4.4, -0.2, 0.44], [-3.0, 5.2, -0.3, 0.32], [-4.3, 5.5, -0.1, 0.24], [-5.6, 6.2, -0.3, 0.16], [-6.9, 6.7, -0.2, 0.08]] },
  { pads: "olive", line: [[-1.2, 3.0, 0.3, 0.46], [-2.8, 3.7, 0.6, 0.32], [-4.6, 3.5, 1.0, 0.22], [-6.6, 4.0, 1.3, 0.14], [-8.7, 4.2, 1.4, 0.06]] },
  { pads: "orange", line: [[0.0, 4.2, 0.3, 0.36], [-0.5, 5.6, 0.2, 0.27], [0.2, 6.5, 0.0, 0.21], [-0.1, 7.4, -0.2, 0.15], [0.9, 8.1, -0.1, 0.07]] },
  { pads: "orange", line: [[2.8, 4.1, 0.3, 0.46], [4.1, 3.7, 0.2, 0.31], [5.5, 4.4, 0.0, 0.23], [7.1, 4.8, -0.2, 0.15], [9.1, 5.7, -0.3, 0.06]] },
  { pads: "orange", line: [[2.1, 4.0, 0.0, 0.34], [2.5, 5.1, -0.4, 0.24], [3.3, 5.0, -0.7, 0.19], [3.6, 6.0, -0.8, 0.14], [5.6, 6.8, -0.9, 0.06]] },
  { pads: "gold", line: [[0.5, 3.0, 0.8, 0.42], [1.2, 4.2, 2.4, 0.29], [1.0, 4.7, 4.3, 0.19], [2.0, 5.6, 6.4, 0.07]] },
  { pads: "olive", line: [[-0.4, 3.0, -0.6, 0.40], [-0.7, 3.7, -2.3, 0.28], [-1.7, 4.2, -4.1, 0.18], [-1.5, 5.1, -6.2, 0.07]] },
  { pads: "orange", line: [[1.4, 3.7, -0.3, 0.36], [2.4, 4.3, -1.9, 0.25], [3.6, 4.6, -3.4, 0.16], [4.4, 5.4, -5.2, 0.06]] },
  { pads: "olive", line: [[-0.8, 3.7, 0.4, 0.34], [-2.2, 4.9, 1.9, 0.23], [-3.4, 5.1, 3.4, 0.15], [-4.6, 6.0, 4.8, 0.06]] },
  { pads: "orange", line: [[1.6, 1.2, 0.8, 0.26], [3.1, 1.6, 1.3, 0.2], [4.0, 2.7, 1.5, 0.14], [5.8, 3.2, 1.7, 0.06]] },
];

const CROWN_OF = {
  olive: { leaf: CROWNS.olive.leaf, pad: CROWNS.olive.pad, tint: [0.82, 1.04, 0.76] },
  orange: { leaf: CROWNS.gold.leaf, pad: CROWNS.orange.pad, tint: [0.78, 0.86, 0.74] },
  gold: { leaf: CROWNS.gold.leaf, pad: CROWNS.gold.pad, tint: [0.86, 1.02, 0.80] },
};

// Turns a place on the drawing into one in the garden.
function placeOf(row) {
  return [SAUCER.x + ACROSS[0] * row[0] + AWAY[0] * row[2], SAUCER.top + 0.35 + row[1], SAUCER.z + ACROSS[1] * row[0] + AWAY[1] * row[2], row[3]];
}

// Grows the tree. `around`: the sides of the trunk; `fork`: how many branches a
// limb has; `cards`: how many leaves a pad has.
export function addGreatTree(heap, leaves, random, { around, steps, fork, cards }) {
  TRUNK.forEach((path, index) => {
    addTube(heap, smoothPath(path.map(placeOf), steps), { kind: KIND.bark, tone: 1.75, moss: 0.95, open: 0.95, around: around + 2, knots: 0.6, seed: 301 + index * 7 });
  });
  // Grows one crooked branch and what is on it. `way` is [x, y, z], one metre long.
  function branch(from, way, long, wide, crown, depth) {
    const sideX = -way[2];
    const sideZ = way[0];
    const crook = (random() - 0.5) * 0.5 * long;
    const lift = long * (0.04 + 0.16 * random());
    const middle = [from[0] + way[0] * long * 0.45 + sideX * crook, from[1] + way[1] * long * 0.45 - 0.05 * long, from[2] + way[2] * long * 0.45 + sideZ * crook];
    const end = [from[0] + way[0] * long, from[1] + way[1] * long + lift, from[2] + way[2] * long];
    addTube(heap, [[from[0], from[1], from[2], wide], [middle[0], middle[1], middle[2], wide * 0.68], [end[0], end[1], end[2], wide * 0.30]], { kind: KIND.bark, tone: 2.0, moss: 0.02, open: 1, around: Math.max(3, around - 4), knots: 0.3, seed: 400 + Math.floor(random() * 90) });
    const out = [end[0] - middle[0], end[1] - middle[1], end[2] - middle[2]];
    if (depth > 0) {
      for (let next = 0; next < 2; next += 1) {
        const turn = (next * 2 - 1) * (0.35 + 0.5 * random());
        const flat = Math.hypot(out[0], out[2]) || 1;
        const cosine = Math.cos(turn);
        const sine = Math.sin(turn);
        const nextX = (out[0] / flat) * cosine - (out[2] / flat) * sine;
        const nextZ = (out[0] / flat) * sine + (out[2] / flat) * cosine;
        branch(end, [nextX * 0.93, 0.04 + 0.18 * random(), nextZ * 0.93], long * (0.62 + 0.25 * random()), wide * 0.42, crown, depth - 1);
      }
      return;
    }
    finish(end, out, long * 0.55, crown);
  }
  // Ends a branch: a fan of twigs, and over most of them a pad of leaves.
  function finish(end, out, size, crown) {
    addTwigs(leaves, random, end, out, 1.0 + size * 0.7, 2);
    if (random() < 0.44) {
      const long = Math.hypot(out[0], out[2]) || 1;
      const reach = 0.72 + 0.5 * random();
      addPad(leaves, random, [end[0] + (out[0] / long) * reach * 0.6, end[1] + 0.42 + 0.2 * random(), end[2] + (out[2] / long) * reach * 0.6], reach, cards, crown, 0.92 + 0.2 * random());
    }
  }
  for (const limb of LIMBS) {
    const line = smoothPath(limb.line.map(placeOf), steps);
    addTube(heap, line, { kind: KIND.bark, tone: 1.95, moss: 0.12, open: 1, around, knots: 0.5, seed: 331 + limb.line.length });
    const crown = CROWN_OF[limb.pads];
    const last = line.length - 1;
    for (let index = 0; index < fork; index += 1) {
      const share = 0.32 + 0.62 * ((index + 0.5 * random()) / fork);
      const here = line[Math.min(last - 1, Math.floor(share * last))];
      const next = line[Math.min(last, Math.floor(share * last) + 1)];
      const flat = Math.hypot(next[0] - here[0], next[2] - here[2]) || 1;
      const turn = ((index % 2) * 2 - 1) * (0.5 + 0.7 * random());
      const cosine = Math.cos(turn);
      const sine = Math.sin(turn);
      const wayX = ((next[0] - here[0]) * cosine - (next[2] - here[2]) * sine) / flat;
      const wayZ = ((next[0] - here[0]) * sine + (next[2] - here[2]) * cosine) / flat;
      let depth = 1;
      if (index === fork - 1) {
        depth = 0;
      }
      branch(here, [wayX * 0.94, 0.02 + 0.26 * random(), wayZ * 0.94], 1.5 + 1.1 * random(), Math.max(0.045, here[3] * 0.5), crown, depth);
    }
    const end = line[last];
    const before = line[last - 1];
    finish(end, [end[0] - before[0], end[1] - before[1], end[2] - before[2]], 1.2, crown);
  }
}

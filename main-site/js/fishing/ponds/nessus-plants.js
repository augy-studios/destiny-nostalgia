// Fishing: paints what grows on the far shore of the Cistern (see
// ponds/nessus-shore.js): the wide flat-topped tree, airy bushes, dry grass, and the
// moss that hangs from the slabs.
//
// The pens work in metres on an upright sheet, with up as up. Colours are written as
// they should look on the screen.

import { blend, inkOf } from "../scene-cave.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

const FULL_TURN = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Wood                                                                 */
/* ------------------------------------------------------------------ */

// Draws one bough that bends through `points` ([x, y] each) and thins from `wide` to
// `thin`, darker underneath than on top.
function drawBough(pen, points, wide, thin, colour) {
  const [from, middle, to] = points;
  const steps = 7;
  // The whole bough in its dark colour first, then a lighter line along its lit side.
  for (const layer of [[0, 1, 0.75], [0.2, 0.45, 1.2]]) {
    pen.strokeStyle = inkOf([colour[0] * layer[2], colour[1] * layer[2], colour[2] * layer[2]], 1);
    let last = from;
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      const rest = 1 - share;
      const next = [from[0] * rest * rest + 2 * middle[0] * rest * share + to[0] * share * share, from[1] * rest * rest + 2 * middle[1] * rest * share + to[1] * share * share];
      const width = wide + (thin - wide) * share;
      pen.lineWidth = width * layer[1];
      pen.beginPath();
      pen.moveTo(last[0] - width * layer[0], last[1] + width * layer[0]);
      pen.lineTo(next[0] - width * layer[0], next[1] + width * layer[0]);
      pen.stroke();
      last = next;
    }
  }
}

// One clump of small leaves round (x, y), `wide` and `tall` metres to each side: dark
// underneath, lighter above, thinning out at its rim.
function drawLeaves(pen, random, x, y, wide, tall, count, look) {
  for (let leaf = 0; leaf < count; leaf += 1) {
    const around = random() * FULL_TURN;
    const out = Math.pow(random(), 0.55) * (0.8 + 0.5 * random());
    const aside = Math.cos(around) * out;
    const up = Math.sin(around) * out;
    const share = Math.min(1, Math.max(0, 0.42 + up * 0.5 - aside * 0.16 + (random() - 0.5) * 0.5));
    let colour = blend(look.dark, look.light, share);
    if (random() < look.redShare * (0.45 + share)) {
      colour = blend(colour, look.red, 0.4 + random() * 0.5);
    }
    pen.fillStyle = inkOf(colour, 0.72 + random() * 0.28);
    pen.beginPath();
    pen.ellipse(x + aside * wide, y + up * tall, look.leaf * (0.5 + random() * 0.9), look.leaf * (0.25 + random() * 0.4), random() * FULL_TURN, 0, FULL_TURN);
    pen.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

// The wide flat-topped tree: a short thick trunk that fans out into crooked limbs, and
// a crown like an uneven table, much wider than it is tall. `tree` holds the middle of
// its foot (x, y), how far its crown reaches to the `left` and the `right`, how high
// its `top` is over the foot, and its colours.
export function paintFlatTree(pen, random, tile, tree) {
  const { x, y, left, right, top, thick, look } = tree;
  const tips = [];
  // How high the crown is at a place: highest off its middle, sagging at both ends.
  function crownAt(across) {
    let reach = left;
    if (across > x) {
      reach = right;
    }
    const aside = Math.abs(across - x) / reach;
    return y + top * (1 - 0.2 * aside * aside * aside) + (noiseAt(tile, across * 16 + 40, 12) - 0.5) * top * 0.16;
  }
  // Grows a limb, and smaller ones from where it ends.
  function grow(from, across, share, wide, fork) {
    const high = crownAt(across) - top * 0.1;
    const to = [from[0] + (across - from[0]) * share, from[1] + (high - from[1]) * (share + (1 - share) * 0.16)];
    const middle = [(from[0] + to[0]) / 2 + (from[0] - to[0]) * 0.12 + (random() - 0.5) * 0.4, (from[1] + to[1]) / 2 + (random() - 0.25) * 0.5];
    drawBough(pen, [from, middle, to], wide, wide * 0.6, look.wood);
    if (fork === 0) {
      tips.push(to);
      return;
    }
    for (let branch = 0; branch < 3; branch += 1) {
      const spread = (branch - 1) * (0.9 + random() * 1.1) * fork * 0.8 + (random() - 0.5) * 0.8;
      grow(to, across + spread, 0.55 + random() * 0.35, wide * 0.52, fork - 1);
    }
  }
  // The far side of the crown shows dark behind the limbs.
  const under = { dark: look.dark, light: blend(look.dark, look.light, 0.3), red: look.red, redShare: 0.05, leaf: look.leaf };
  const width = left + right;
  for (let clump = 0; clump < 46; clump += 1) {
    const across = x - left * 0.86 + width * 0.86 * ((clump + random()) / 46);
    drawLeaves(pen, random, across, crownAt(across) - top * (0.1 + random() * 0.09), width * 0.045, top * 0.045, 46, under);
  }
  const limbs = [-0.72, -0.54, -0.34, -0.1, 0.16, 0.42, 0.7, 0.9];
  for (const limb of limbs) {
    let reach = right;
    if (limb < 0) {
      reach = left;
    }
    grow([x + limb * thick * 0.7, y + top * 0.05], x + limb * reach * (0.86 + random() * 0.12), 0.4 + random() * 0.14, thick * (0.24 + random() * 0.14), 2);
  }
  drawBough(pen, [[x - thick * 0.1, y - 0.4], [x + thick * 0.1, y + top * 0.08], [x - thick * 0.05, y + top * 0.2]], thick * 1.25, thick * 0.7, look.wood);
  // Leaves at the end of every twig, then flat pads of them over the whole top, which
  // leave gaps between them.
  for (const tip of tips) {
    drawLeaves(pen, random, tip[0], tip[1] + top * 0.02, width * (0.02 + random() * 0.03), top * (0.018 + random() * 0.03), 34, Object.assign({}, look, { redShare: look.redShare * 0.5 }));
  }
  for (let pad = 0; pad < 170; pad += 1) {
    const across = x - left + width * ((pad + random()) / 170);
    const hole = noiseAt(tile, across * 30, 80);
    if (hole < 0.36) {
      continue;
    }
    let reach = left;
    if (across > x) {
      reach = right;
    }
    const inside = 1 - Math.abs(across - x) / reach;
    const redness = smoothStep(0.44, 0.64, noiseAt(tile, across * 13 + 90, 33 + pad));
    const thinness = 0.4 + 0.6 * smoothStep(0, 0.35, inside);
    drawLeaves(pen, random, across, crownAt(across) - top * random() * 0.3 * thinness, width * (0.018 + random() * 0.042), top * (0.024 + random() * 0.042) * thinness, 26 + 44 * thinness, Object.assign({}, look, { redShare: look.redShare * (0.15 + 1.2 * redness) }));
  }
}

// An airy little tree or bush: thin crooked stems and loose clumps of leaves with sky
// between them. `bush` holds its foot (x, y), how `wide` and `tall` it is, its look, and
// how many clumps grow all the way down round its stems (`skirt`), and how full each
// clump is (`leafiness`, 1 for dense).
export function paintBush(pen, random, bush) {
  const { x, y, wide, tall, look, skirt, leafiness } = bush;
  // Grows a stem on, turning a little, until it is too thin.
  function grow(from, turn, long, thick, fork) {
    const to = [from[0] + Math.sin(turn) * long * (wide / tall), from[1] + Math.cos(turn) * long];
    const middle = [(from[0] + to[0]) / 2 + (random() - 0.5) * long * 0.3, (from[1] + to[1]) / 2];
    drawBough(pen, [from, middle, to], thick, thick * 0.62, look.wood);
    if (fork < 4) {
      const size = 0.4 + random() * 1.1;
      drawLeaves(pen, random, to[0], to[1], wide * 0.1 * size, tall * 0.066 * size, (12 + 26 * size) * leafiness, look);
    }
    if (fork === 0) {
      return;
    }
    const branches = 2 + Math.floor(random() * 1.7);
    for (let branch = 0; branch < branches; branch += 1) {
      grow(to, turn * 0.8 + (random() - 0.5) * 2.1, long * (0.62 + random() * 0.26), thick * 0.62, fork - 1);
    }
  }
  for (let clump = 0; clump < skirt; clump += 1) {
    const up = random();
    const size = 0.4 + random() * 0.9;
    drawLeaves(pen, random, x + (random() - 0.5) * wide * (0.95 - 0.4 * up), y + up * tall * 0.75, wide * 0.11 * size, tall * 0.07 * size, (12 + 22 * size) * leafiness, look);
  }
  const stems = 3 + Math.floor(random() * 2);
  for (let stem = 0; stem < stems; stem += 1) {
    const lean = (stem / (stems - 1) - 0.5) * 1.3;
    grow([x + lean * wide * 0.14, y - tall * 0.04], lean + (random() - 0.5) * 0.3, tall * (0.2 + random() * 0.1), tall * 0.022, 5);
  }
}

/* ------------------------------------------------------------------ */
/* Moss and grass                                                       */
/* ------------------------------------------------------------------ */

// Moss along the top of a slab, from one [x, y] to the next in `line`, hanging in
// uneven curtains: thick in places, a few threads in others, bare in between. `longs`
// is how far down it may hang at each of them (metres), `shares` how much grows there.
export function paintHangingMoss(pen, random, tile, moss) {
  const { line, longs, shares, dark, light } = moss;
  for (let index = 0; index + 1 < line.length; index += 1) {
    const from = line[index];
    const to = line[index + 1];
    const threads = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) * 60);
    for (let thread = 0; thread < threads; thread += 1) {
      const along = random();
      const x = from[0] + (to[0] - from[0]) * along;
      const y = from[1] + (to[1] - from[1]) * along;
      const share = shares[index] + (shares[index + 1] - shares[index]) * along;
      const long = longs[index] + (longs[index + 1] - longs[index]) * along;
      const grown = smoothStep(0.62 - share * 0.5, 0.86 - share * 0.4, noiseAt(tile, x * 11 + 25, 140));
      const colour = blend(dark, light, random() * random());
      // Tufts and hummocks on the edge itself.
      if (random() < 0.06 + 0.5 * smoothStep(0.4, 0.7, noiseAt(tile, x * 46, 9))) {
        pen.fillStyle = inkOf(blend(colour, light, 0.25), 0.85);
        pen.beginPath();
        pen.ellipse(x, y + (random() * random() - 0.42) * 0.36, 0.02 + random() * random() * 0.12, 0.015 + random() * 0.035, random() * 3, 0, FULL_TURN);
        pen.fill();
      }
      if (random() > grown) {
        continue;
      }
      const length = long * grown * (0.1 + 0.9 * random() * random()) * (0.1 + 1.5 * noiseAt(tile, x * 38, 77));
      const drift = (random() - 0.5) * 0.16;
      const steps = 4;
      for (let step = 0; step < steps; step += 1) {
        pen.strokeStyle = inkOf(colour, 0.42 * (1 - 0.75 * (step / steps)));
        pen.lineWidth = 0.06 * (1 - 0.6 * (step / steps)) * (0.5 + random());
        pen.beginPath();
        pen.moveTo(x + drift * (step / steps), y - length * (step / steps));
        pen.lineTo(x + drift * ((step + 1) / steps), y - length * ((step + 1.1) / steps));
        pen.stroke();
      }
    }
  }
}

// A low spit of sand in the milk with dry grass and dark reeds on it, `wide` metres
// across round x, its foot at y.
export function paintSpit(pen, random, tile, spit) {
  const { x, y, wide, tall, reeds, sand, shade } = spit;
  const rows = 520 * Math.max(0.5, wide / 9);
  for (let dab = 0; dab < rows; dab += 1) {
    const aside = random() * 2 - 1;
    const across = x + (aside * wide) / 2;
    const rise = tall * (1 - aside * aside) * (0.35 + 0.9 * noiseAt(tile, across * 28, 200));
    const up = random();
    const colour = blend(shade, sand, Math.min(1, up * 0.9 + (random() - 0.4) * 0.5));
    pen.fillStyle = inkOf(colour, 0.9);
    pen.beginPath();
    pen.ellipse(across, y + rise * up, 0.12 + random() * 0.24, 0.03 + random() * 0.07, (random() - 0.5) * 0.3, 0, FULL_TURN);
    pen.fill();
  }
  pen.lineCap = "round";
  // The blades stand in a few tufts, each of its own height, with bare sand between.
  const tufts = [];
  for (let tuft = 0; tuft < 2 + wide * 0.5; tuft += 1) {
    tufts.push([(random() * 2 - 1) * 0.92, 0.1 + random() * 0.4, 0.3 + random() * 0.9]);
  }
  for (let blade = 0; blade < reeds; blade += 1) {
    const tuft = tufts[Math.floor(random() * random() * tufts.length)];
    const across = x + (tuft[0] * wide) / 2 + (random() + random() - 1) * tuft[1] * 1.6;
    const aside = Math.min(1, Math.abs(across - x) / (wide / 2));
    const height = (0.12 + random() * random() * 0.7) * tuft[2];
    let colour = blend([52, 58, 40], [150, 128, 76], random());
    if (random() < 0.08) {
      colour = [118, 62, 48];
    }
    pen.strokeStyle = inkOf(colour, 0.9);
    pen.lineWidth = 0.025 + random() * 0.03;
    pen.beginPath();
    pen.moveTo(across, y + tall * 0.2 * (1 - aside * aside));
    pen.lineTo(across + (random() - 0.5) * 0.22, y + tall * 0.3 + height);
    pen.stroke();
  }
}

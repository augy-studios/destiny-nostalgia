// Fishing: the flat-topped trees and the wild plants painted for the Simulant Past (see
// ponds/simulant-past.js).
//
// A tree is a few bare limbs of ribbed bark that open out into wide shelves, like a giant
// fungus: dark red underneath, ribbed and full of holes, with a ragged pink growth all
// over the top and dead leaves hanging below.
//
// Everything is in the places of the drawing described in simulant-past-sky.js.

import { drawLine, fillShape } from "../scene-paintings.js";
import { curveThrough, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { blend, inkOf } from "./simulant-past-sky.js";
import { addRock } from "./simulant-past-stone.js";

// What a tree is painted in, near to: the ribbed underside of its shelves in the shade and
// in the light, the pink growth on top in the shade and in the light, and its bark.
const UNDERSIDE = [88, 28, 42];
const RIB = [178, 76, 84];
const FRINGE_DARK = [128, 44, 74];
const FRINGE = [204, 108, 142];
const FRINGE_LIGHT = [252, 198, 210];
const BARK_DARK = [60, 38, 54];
const BARK_LIGHT = [146, 84, 88];
const BARK_FOOT = [52, 54, 82];
const BARK_RIM = [252, 206, 176];

// Where the sun is across the drawing: limbs are lit on the side toward it.
const SUN_ACROSS = 786;

/* ------------------------------------------------------------------ */
/* Limbs                                                                */
/* ------------------------------------------------------------------ */

// One limb of ribbed bark along `path` ([across, down, how wide] each), lit from the left
// or the right. `foot` is how far down the tree stands: bark near it is dark and blue. A
// branch (`isBranch`) comes out of what it grows on without an edge of its own at first.
function addLimb(pen, random, tile, path, isLitFromLeft, foot, isBranch, tint) {
  const points = curveThrough(path, 9);
  const seed = random() * 200;
  const last = path[path.length - 1];
  let widest = 0;
  for (const point of path) {
    widest = Math.max(widest, point[2]);
  }
  const strips = Math.min(44, Math.max(4, Math.round(widest / 1.15)));
  const ways = points.map((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const long = Math.max(0.001, Math.hypot(after[0] - before[0], after[1] - before[1]));
    // Always out toward the lit side.
    const way = [(after[1] - before[1]) / long, -(after[0] - before[0]) / long];
    if ((way[0] > 0) === isLitFromLeft) {
      return [-way[0], -way[1]];
    }
    return way;
  });
  // Knots and hollows in its outline.
  const swell = points.map((point, index) => {
    return 1 + (noiseAt(tile, index * 3.1 + seed, seed) - 0.5) * 0.34;
  });
  pen.lineCap = "butt";
  for (let strip = 0; strip < strips; strip += 1) {
    const side = strip / (strips - 1);
    for (let index = 0; index + 1 < points.length; index += 1) {
      const from = points[index];
      const to = points[index + 1];
      let grown = 1;
      if (isBranch) {
        grown = smoothStep(0.05, 0.42, index / points.length);
      }
      const share = 0.5 + (side - 0.5) * (0.2 + 0.8 * grown);
      const twist = noiseAt(tile, index * 1.6 + seed, share * 7 + seed) * 12;
      const groove = noiseAt(tile, index * 1.1 + seed, share * widest * 1.5 + twist + seed) - noiseAt(tile, index * 1.1 + seed, share * widest * 1.5 + twist + seed + 2.6);
      const mottle = noiseAt(tile, from[0] * 1.6 + seed, from[1] * 1.6 + share * 20);
      const tone = Math.min(1.15, Math.max(0, 0.84 - share * 1.05 + groove * 3.4 + (mottle - 0.5) * 0.9));
      let colour = blend(BARK_DARK, BARK_LIGHT, tone);
      colour = blend(colour, BARK_FOOT, 0.86 * smoothStep(92, 14, foot - from[1]) * (1 - tone * 0.5));
      // The sun creeps round its edge.
      colour = blend(colour, BARK_RIM, 0.4 * grown * smoothStep(0.1, 0, share) * (0.3 + mottle));
      const start = (0.5 - side) * from[2] * swell[index];
      const end = (0.5 - side) * to[2] * swell[index + 1];
      drawLine(pen, [[from[0] + ways[index][0] * start, from[1] + ways[index][1] * start], [to[0] + ways[index + 1][0] * end + (to[0] - from[0]) * 0.1, to[1] + ways[index + 1][1] * end + (to[1] - from[1]) * 0.1]], widest / strips + 0.9, inkOf(tint(colour), 1));
    }
  }
  // Folds in the bark run along it, none for its whole length.
  for (let fold = 0; fold < widest * 1.1; fold += 1) {
    const start = Math.floor(random() * points.length * 0.9);
    const end = Math.min(points.length, start + 3 + Math.floor(random() * points.length * 0.5));
    const share = random() * 0.94 - 0.47;
    const line = [];
    for (let index = start; index < end; index += 1) {
      const away = (share + (noiseAt(tile, index * 1.3 + fold * 17, seed) - 0.5) * 0.2) * points[index][2] * swell[index] * 0.98;
      line.push([points[index][0] + ways[index][0] * away, points[index][1] + ways[index][1] * away]);
    }
    let ink = inkOf(tint([40, 24, 42]), (0.2 + random() * 0.45).toFixed(2));
    if (random() < 0.36) {
      ink = inkOf(tint([216, 152, 138]), (0.12 + random() * 0.36 + share * 0.3).toFixed(2));
    }
    drawLine(pen, line, 0.5 + random() * Math.min(1.6, widest * 0.05), ink);
  }
  pen.lineCap = "round";
  // Its end forks out into the shelf it bears.
  if (last[2] > 12) {
    return;
  }
  const before = path[path.length - 2];
  const heading = Math.atan2(last[1] - before[1], last[0] - before[0]);
  for (let twig = 0; twig < 5; twig += 1) {
    const long = last[2] * (1.1 + random() * 1.5);
    const turn = heading + (random() - 0.5) * 1.9;
    const elbow = [last[0] + Math.cos(turn) * long * 0.5, last[1] + Math.sin(turn) * long * 0.5];
    const tip = [elbow[0] + Math.cos(turn) * long * 0.7, elbow[1] + Math.sin(turn) * long * 0.28];
    const colour = inkOf(tint(blend(BARK_DARK, RIB, 0.2 + random() * 0.5)), 1);
    drawLine(pen, [[last[0], last[1]], elbow], last[2] * (0.4 + random() * 0.25), colour);
    drawLine(pen, [elbow, tip], last[2] * (0.16 + random() * 0.2), colour);
  }
}

// The path of a limb with its width worked out along it: thick at its foot, thinning fast
// and then slowly.
function taperedPath(points, from, to) {
  return points.map((point, index) => {
    if (point.length > 2) {
      return point;
    }
    return [point[0], point[1], from + (to - from) * Math.pow(index / (points.length - 1), 0.7)];
  });
}

/* ------------------------------------------------------------------ */
/* Shelves                                                              */
/* ------------------------------------------------------------------ */

// The outline of one shelf: { left, right, topAt, footAt }, all uneven. `plate` holds its
// `middle` across, how far down its rim is (`high`), how far it reaches each way (`half`),
// how deep it hangs (`thick`), how it leans (`lean`, points down per point across), and
// `root`, where its ribs meet.
function shapeOfPlate(random, tile, plate) {
  const { middle, high, half, thick, lean, root } = plate;
  const seed = random() * 220;
  const left = middle - half * (0.92 + random() * 0.16);
  const right = middle + half * (0.92 + random() * 0.16);
  const fullest = 0.36 + random() * 0.28;
  // How full it is at a place, 0 at its ends.
  const fullnessAt = (across) => {
    const share = Math.min(1, Math.max(0, (across - left) / (right - left)));
    if (share < fullest) {
      return Math.pow(Math.max(0, 1 - Math.pow(1 - share / fullest, 2.1)), 0.62);
    }
    return Math.pow(Math.max(0, 1 - Math.pow((share - fullest) / (1 - fullest), 2.1)), 0.62);
  };
  const levelAt = (across) => {
    return high + (across - middle) * lean + (noiseAt(tile, across * 0.34 + seed, seed) - 0.5) * thick * 1.15;
  };
  return {
    left, right,
    topAt(across) {
      const lumps = noiseAt(tile, across * 0.8 + seed, seed + 40);
      const bits = noiseAt(tile, across * 3.4 + seed, seed + 90);
      return levelAt(across) - fullnessAt(across) * thick * (0.08 + 0.62 * lumps + 0.2 * bits);
    },
    footAt(across) {
      const lumps = noiseAt(tile, across * 1.1 + seed + 70, seed + 20);
      const bits = noiseAt(tile, across * 4 + seed, seed + 130);
      const funnel = Math.exp(-Math.pow((across - root[0]) / (half * 0.24), 2));
      return levelAt(across) + 1 + fullnessAt(across) * thick * (0.1 + 0.66 * lumps + 0.24 * bits + 0.42 * funnel);
    },
  };
}

// The dark ribbed flesh of a shelf seen from below, with its holes.
function addFlesh(pen, random, tile, plate, shape, tint) {
  const { high, half, thick, root } = plate;
  const { left, right, topAt, footAt } = shape;
  const rim = [];
  const belly = [];
  for (let across = left; across <= right; across += 1.4) {
    rim.push([across, topAt(across)]);
    belly.push([across, footAt(across)]);
  }
  pen.save();
  const shade = pen.createLinearGradient(left, 0, right, 0);
  shade.addColorStop(0, inkOf(tint(blend(UNDERSIDE, RIB, 0.75)), 1));
  shade.addColorStop(Math.min(0.9, Math.max(0.1, (root[0] - left) / (right - left))), inkOf(tint(blend(UNDERSIDE, RIB, 0.12)), 1));
  shade.addColorStop(1, inkOf(tint(blend(UNDERSIDE, RIB, 0.75)), 1));
  fillShape(pen, rim.concat(belly.slice().reverse()), shade);
  pen.clip();
  // Thick ribs fork out from the limb toward the rim, with finer ones between them.
  for (let rib = 0; rib < half * 0.62; rib += 1) {
    const across = left + (right - left) * random();
    const reach = 0.5 + random() * 0.5;
    const end = [root[0] + (across - root[0]) * reach, topAt(across) + (footAt(across) - topAt(across)) * random()];
    const bend = [root[0] + (end[0] - root[0]) * 0.5, Math.min(footAt((root[0] + end[0]) / 2), high + thick * (0.35 + random() * 0.5))];
    let colour = blend(UNDERSIDE, RIB, 0.5 + random() * 0.6);
    let wide = 0.7 + random() * 1.7;
    if (random() < 0.45) {
      colour = [54, 16, 32];
      wide = 0.6 + random() * 1.2;
    }
    drawLine(pen, curveThrough([[root[0], root[1] + 2, 0], [bend[0], bend[1], 0], [end[0], end[1], 0]], 5), wide, inkOf(tint(colour), 0.5 + random() * 0.4));
  }
  // Short wrinkles across the ribs.
  for (let wrinkle = 0; wrinkle < half * 1.5; wrinkle += 1) {
    const across = left + (right - left) * random();
    const down = topAt(across) + (footAt(across) - topAt(across)) * (0.25 + random() * 0.75);
    const long = 1.5 + random() * 4;
    let colour = [50, 16, 32];
    if (random() < 0.42) {
      colour = blend(RIB, [232, 130, 124], random() * 0.6);
    }
    drawLine(pen, [[across - long, down + random()], [across, down + 0.7], [across + long, down - random()]], 0.5 + random() * 0.6, inkOf(tint(colour), 0.65));
  }
  // The rim below, rounded and lit.
  for (let index = 1; index < belly.length; index += 1) {
    const glint = noiseAt(tile, belly[index][0] * 2.3, high + 50);
    drawLine(pen, [[belly[index - 1][0], belly[index - 1][1] - 0.6], [belly[index][0], belly[index][1] - 0.6]], 1.3, inkOf(tint(blend(RIB, [240, 156, 148], glint)), (0.2 + glint * 0.6).toFixed(3)));
  }
  pen.restore();
  // Holes where the sky shows through, larger and longer toward the rim.
  for (let hole = 0; hole < half / 11; hole += 1) {
    const across = left + (right - left) * (0.03 + random() * 0.94);
    const out = Math.abs(across - root[0]) / half;
    if (out < 0.24) {
      continue;
    }
    const deep = footAt(across) - topAt(across);
    const down = topAt(across) + deep * (0.42 + random() * 0.36);
    const wide = (1 + random() * random() * half * 0.08) * (0.6 + out * 0.6);
    const tall = Math.min(deep * 0.18, 0.5 + random() * wide * 0.34);
    const turn = (across - root[0]) / half * -0.24 + (random() - 0.5) * 0.3;
    const points = [];
    for (let step = 0; step < 14; step += 1) {
      const around = (step / 14) * Math.PI * 2;
      const uneven = 0.6 + random() * 0.6;
      const along = Math.cos(around) * wide * uneven;
      const over = Math.sin(around) * tall * uneven;
      points.push([across + along * Math.cos(turn) - over * Math.sin(turn), down + along * Math.sin(turn) + over * Math.cos(turn)]);
    }
    pen.save();
    pen.globalCompositeOperation = "destination-out";
    fillShape(pen, points, "rgba(0, 0, 0, " + (0.4 + random() * 0.5).toFixed(2) + ")");
    pen.restore();
    pen.strokeStyle = inkOf(tint(blend(RIB, FRINGE_LIGHT, random() * 0.7)), 0.7);
    pen.lineWidth = 0.6;
    pen.beginPath();
    pen.ellipse(across, down, wide, tall, turn, 0.2, 2.9);
    pen.stroke();
  }
}

// The pink growth on a shelf: little forked sprigs in clumps, thick in some places and
// thin in others, over its top and hanging at its ends.
function addGrowth(pen, random, tile, plate, shape, tint) {
  const { high, half, middle } = plate;
  const { left, right, topAt, footAt } = shape;
  const size = Math.max(1.5, Math.min(4.6, half * 0.036));
  const seed = random() * 200;
  let toSun = -1;
  if (middle < SUN_ACROSS) {
    toSun = 1;
  }
  const count = half * 12;
  for (let sprig = 0; sprig < count; sprig += 1) {
    // Those at the back first and in the shade, then those in front, in the light.
    const front = sprig / count;
    const across = left + (right - left) * random();
    const clump = noiseAt(tile, across * 1.7 + seed, seed + high);
    const patch = noiseAt(tile, across * 0.5 + seed + 80, seed);
    if (clump * 0.6 + patch * 0.6 < 0.27 + random() * 0.3 && random() < 0.72) {
      continue;
    }
    const top = topAt(across);
    const deep = footAt(across) - top;
    const down = top + 0.8 + deep * 0.5 * random() * random() * (0.4 + front);
    const tall = size * (0.35 + random() * random() * 1.7) * (0.45 + clump * 1.1);
    const lean = (random() - 0.5) * 1.5;
    const lit = Math.min(1, Math.max(0, front * 0.75 + random() * 0.5 - 0.25 + 0.2 * toSun * ((across - middle) / half) - (down - top) * 0.05));
    let colour = blend(FRINGE_DARK, FRINGE, Math.min(1, lit * 1.8));
    if (lit > 0.55) {
      colour = blend(FRINGE, FRINGE_LIGHT, (lit - 0.55) * 2);
    }
    const ink = inkOf(tint(colour), 0.92);
    const wide = 0.5 + size * 0.13 * (0.6 + random() * 0.8);
    const elbow = [across + lean * tall * 0.3, down - tall * 0.55];
    drawLine(pen, [[across, down], elbow, [across + lean * tall * 0.8, down - tall]], wide, ink);
    if (random() < 0.6) {
      drawLine(pen, [elbow, [elbow[0] - lean * tall * 0.6 + (random() - 0.5), elbow[1] - tall * 0.42]], wide * 0.8, ink);
    }
  }
  // Some hangs over the rim, most of it near the ends.
  for (let sprig = 0; sprig < half * 1.6; sprig += 1) {
    const across = left + (right - left) * random();
    if (noiseAt(tile, across * 1.3 + seed + 40, seed + 10) < 0.4 + random() * 0.24) {
      continue;
    }
    const foot = footAt(across) - random() * 2;
    const long = size * (0.3 + random() * 0.8);
    drawLine(pen, [[across, foot - 1], [across + (random() - 0.5) * 2, foot + long]], 0.8, inkOf(tint(blend(FRINGE_DARK, FRINGE_LIGHT, random() * 0.8)), 0.8));
  }
}

// Dead leaves hanging below a shelf in strands: a few groups of them, each strand its own
// length, broken and thinning toward its end.
function addVines(pen, random, plate, shape, groups, tint) {
  const { half } = plate;
  for (let group = 0; group < groups; group += 1) {
    const middle = shape.left + (shape.right - shape.left) * (0.1 + random() * 0.8);
    const strands = 2 + Math.floor(random() * 6);
    const reach = 6 + random() * Math.min(30, half * 0.42);
    for (let strand = 0; strand < strands; strand += 1) {
      let across = middle + (random() + random() - 1) * (3 + half * 0.07);
      if (across < shape.left + 3 || across > shape.right - 3) {
        continue;
      }
      const from = shape.footAt(across) - 2;
      const long = reach * (0.25 + random() * 0.85);
      let bead = 0;
      while (bead < long) {
        const wide = (0.8 + random() * 1.2) * (1 - (bead / long) * 0.4);
        pen.fillStyle = inkOf(tint(blend([72, 38, 56], [138, 88, 78], random() * 0.6)), 0.9);
        pen.fillRect(across - wide / 2 + (random() - 0.5) * 0.9, from + bead, wide, 1 + random() * 1.4);
        bead += 1.3 + random() * 1.1;
        across += (random() - 0.5) * 0.6;
      }
    }
  }
}

// One shelf with smaller ones growing out of it, so that no two have the same outline.
function addPlate(pen, random, tile, plate, tint) {
  const { middle, high, half, thick, lean, root } = plate;
  const parts = [];
  const count = 3 + Math.floor(random() * 2 + half / 45);
  for (let part = 0; part < count; part += 1) {
    // Spread over the whole width, but not evenly.
    const side = ((part + 0.15 + random() * 0.7) / count) * 1.7 - 0.85;
    const across = middle + side * half;
    const level = high + side * half * lean + thick * (random() * 0.95 - 0.62);
    parts.push({ middle: across, high: level, half: half * (0.2 + random() * 0.24), thick: thick * (0.34 + random() * 0.3), lean: lean + side * 0.05 + (random() - 0.5) * 0.07, root: [across + (root[0] - across) * 0.4, level + thick * 0.3] });
  }
  // The broad one lies among them.
  parts.splice(Math.floor(count * 0.4), 0, Object.assign({}, plate, { thick: thick * 0.72 }));
  // Arms reach out below to carry them.
  for (const part of parts) {
    const from = [root[0], root[1] + 3];
    const level = part.high + part.thick * 0.2;
    const bend = [root[0] + (part.middle - root[0]) * 0.5, from[1] + (level - from[1]) * (0.3 + random() * 0.2)];
    const wide = Math.max(1, thick * 0.12);
    const arm = curveThrough([[from[0], from[1], 0], [bend[0], bend[1], 0], [part.middle, level, 0]], 6);
    drawLine(pen, arm, wide, inkOf(tint(blend(UNDERSIDE, BARK_DARK, 0.4)), 1));
    drawLine(pen, arm.map((point) => {
      return [point[0], point[1] - wide * 0.3];
    }), wide * 0.35, inkOf(tint(blend(RIB, BARK_LIGHT, random())), 0.8));
  }
  for (const part of parts) {
    const shape = shapeOfPlate(random, tile, part);
    addVines(pen, random, part, shape, Math.round(part.half / 20 + random()), tint);
    addFlesh(pen, random, tile, part, shape, tint);
    addGrowth(pen, random, tile, part, shape, tint);
  }
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

// The earth heaped round a tree's foot: knobs of root and red soil, with sand blown over.
function addMound(pen, random, tile, foot, wide, tint) {
  const colours = [[96, 62, 74], [146, 94, 88], [214, 152, 122]].map(tint);
  const sand = [tint([196, 140, 102]), tint([242, 192, 132])];
  for (const heap of [[-0.42, 0.5, 0.15], [0.46, 0.46, 0.17], [-0.68, 0.2, 0.18], [0.02, 0.72, 0.1]]) {
    addRock(pen, random, tile, [foot[0] + wide * (heap[0] + (random() - 0.5) * 0.16), foot[1] + 3, wide * heap[1], wide * heap[2] * (0.7 + random() * 0.6)], colours, sand);
  }
  for (let grain = 0; grain < 46; grain += 1) {
    pen.fillStyle = inkOf(tint(blend([196, 140, 102], [242, 192, 132], random())), 0.5);
    pen.beginPath();
    pen.ellipse(foot[0] + (random() + random() - 1) * wide * 1.5, foot[1] + 2.5 + random() * 3, wide * (0.08 + random() * 0.16), 0.8 + random() * 1.8, 0, 0, Math.PI * 2);
    pen.fill();
  }
}

// One tree: `limbs` ([points, how wide at its foot, how wide at its end]), `plates`
// from the back to the front, and `haze` (0 to 1): how far it has faded into `air`. It is
// painted on a canvas of its own, so that its holes show what is behind it.
function addTree(pen, random, tile, scale, tree) {
  const { limbs, plates, haze, air } = tree;
  const tint = (colour) => {
    return blend(colour, air, haze);
  };
  const foot = limbs[0][0][0];
  let left = foot[0] - limbs[0][1] * 2;
  let right = foot[0] + limbs[0][1] * 2;
  let top = foot[1];
  for (const plate of plates) {
    left = Math.min(left, plate.middle - plate.half * 1.15 - 12);
    right = Math.max(right, plate.middle + plate.half * 1.15 + 12);
    top = Math.min(top, plate.high - plate.thick * 1.6 - 16);
  }
  const bottom = foot[1] + 14;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((right - left) * scale);
  canvas.height = Math.ceil((bottom - top) * scale);
  const own = canvas.getContext("2d");
  own.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
  own.lineCap = "round";
  own.lineJoin = "round";
  const behind = plates.slice(0, Math.floor(plates.length / 2));
  for (const plate of behind) {
    addPlate(own, random, tile, plate, tint);
  }
  const isLitFromLeft = foot[0] > SUN_ACROSS;
  limbs.forEach((limb, index) => {
    const path = taperedPath(limb[0], limb[1], limb[2]);
    if (index > 0) {
      // It starts as a narrow ridge on the bark of what it grows out of.
      const [across, down, wide] = path[0];
      const aside = (foot[0] - across) * 0.7;
      const under = Math.max(10, foot[1] - down) * 0.6;
      const long = Math.hypot(aside, under);
      // One that grows high up on another limb is not drawn down to the trunk.
      const reach = Math.min(long, wide * 0.8 + 5) * (0.25 + 0.75 * smoothStep(100, 60, under / 0.6));
      path.unshift([across + (aside / long) * reach, down + (under / long) * reach, wide * 0.3]);
    }
    addLimb(own, random, tile, path, isLitFromLeft, foot[1], index > 0, tint);
  });
  for (const plate of plates.slice(behind.length)) {
    addPlate(own, random, tile, plate, tint);
  }
  addMound(own, random, tile, foot, limbs[0][1], tint);
  // Haze gathers low down.
  own.globalCompositeOperation = "source-atop";
  const low = own.createLinearGradient(0, top, 0, foot[1]);
  low.addColorStop(0.45, inkOf(air, 0));
  low.addColorStop(0.8, inkOf(air, (0.06 + haze * 0.3).toFixed(3)));
  low.addColorStop(1, inkOf(air, 0.03));
  own.fillStyle = low;
  own.fillRect(left, top, right - left, bottom - top);
  pen.drawImage(canvas, left, top, canvas.width / scale, canvas.height / scale);
}

// The trees of the real view, and a few more of the same kind for a wide window.
const TREES = [
  // Far off, under the great cylinder and behind the one straight ahead.
  { isBehind: true, haze: 0.62, air: [206, 186, 220], limbs: [[[[262, 592], [268, 572], [250, 554], [238, 546]], 9, 4], [[[264, 580], [290, 562], [310, 552]], 6, 3], [[[266, 574], [272, 556], [276, 548]], 5, 3]],
    plates: [{ middle: 268, high: 548, half: 52, thick: 9, lean: 0.02, root: [266, 562] }, { middle: 352, high: 544, half: 70, thick: 10, lean: -0.03, root: [340, 560] }] },
  { haze: 0.44, air: [230, 178, 196], limbs: [[[[566, 634], [556, 598], [530, 566], [484, 546], [452, 536]], 19, 6], [[[540, 574], [528, 540], [520, 506]], 9, 5], [[[556, 598], [590, 560], [650, 534], [690, 528]], 8, 3], [[[500, 552], [478, 524], [470, 500]], 7, 4]],
    plates: [{ middle: 690, high: 526, half: 38, thick: 6, lean: 0, root: [668, 532] }, { middle: 486, high: 524, half: 48, thick: 11, lean: 0.03, root: [490, 540] }, { middle: 502, high: 484, half: 78, thick: 22, lean: 0.02, root: [512, 512] }] },
  // The one with many stems, behind the fat one.
  { haze: 0.3, air: [226, 182, 188], limbs: [[[[990, 642], [992, 618], [976, 596], [958, 584]], 15, 4], [[[994, 622], [1022, 602], [1056, 580], [1076, 556]], 11, 5], [[[992, 616], [1004, 592], [1012, 574]], 7, 3], [[[1040, 592], [1064, 586], [1084, 572]], 5, 3]],
    plates: [{ middle: 1022, high: 584, half: 40, thick: 7, lean: 0, root: [1010, 592] }, { middle: 986, high: 568, half: 42, thick: 8, lean: 0.02, root: [990, 580] }, { middle: 1090, high: 549, half: 84, thick: 13, lean: -0.03, root: [1074, 562] }] },
  // The fat one, in front of the sun.
  { haze: 0.12, air: [240, 190, 170], limbs: [[[[926, 641, 84], [925, 626, 68], [925, 600, 60], [928, 572, 62], [932, 546, 80], [938, 520, 128]], 82, 58], [[[930, 566], [896, 548], [866, 538]], 28, 9], [[[934, 560], [980, 536], [1024, 516]], 34, 12], [[[930, 552], [916, 528], [900, 514]], 36, 18]],
    plates: [{ middle: 886, high: 545, half: 62, thick: 13, lean: -0.02, root: [912, 552] }, { middle: 944, high: 508, half: 146, thick: 29, lean: -0.012, root: [938, 536] }] },
  // The great one on the right.
  { haze: 0.14, air: [214, 176, 190], limbs: [[[[1330, 669, 54], [1330, 656, 44], [1331, 630, 40], [1337, 603, 44]], 46, 40], [[[1334, 616], [1300, 580], [1268, 548], [1240, 516]], 23, 8], [[[1338, 612], [1326, 572], [1312, 530], [1300, 496]], 17, 8], [[[1340, 610], [1366, 574], [1392, 536], [1410, 506]], 20, 9], [[[1344, 612], [1410, 586], [1466, 546], [1486, 500], [1492, 474]], 21, 9], [[[1382, 552], [1420, 540], [1450, 534]], 8, 4], [[[1268, 548], [1232, 528], [1190, 514]], 8, 4]],
    plates: [{ middle: 1434, high: 527, half: 78, thick: 18, lean: 0.02, root: [1412, 544] }, { middle: 1222, high: 504, half: 92, thick: 19, lean: 0.03, root: [1250, 524] }, { middle: 1212, high: 456, half: 102, thick: 23, lean: 0.01, root: [1262, 490] }, { middle: 1356, high: 487, half: 150, thick: 32, lean: -0.05, root: [1350, 524] }, { middle: 1532, high: 463, half: 126, thick: 17, lean: -0.012, root: [1490, 490] }] },
  // More of them, further to the sides.
  { haze: 0.34, air: [206, 184, 214], limbs: [[[[1946, 640], [1950, 616], [1942, 592], [1916, 572]], 21, 7], [[[1948, 610], [1980, 582], [2010, 562]], 14, 6], [[[1946, 600], [1954, 570], [1958, 552]], 11, 6]],
    plates: [{ middle: 1904, high: 564, half: 52, thick: 11, lean: 0.02, root: [1922, 576] }, { middle: 2032, high: 556, half: 60, thick: 11, lean: -0.02, root: [2008, 568] }, { middle: 1962, high: 542, half: 80, thick: 17, lean: 0, root: [1956, 562] }] },
  { haze: 0.2, air: [196, 180, 216], limbs: [[[[2450, 677, 64], [2451, 660, 50], [2452, 626, 45], [2446, 584, 58]], 54, 40], [[[2448, 610], [2500, 570], [2552, 540]], 26, 9], [[[2446, 606], [2400, 566], [2360, 540]], 24, 9]],
    plates: [{ middle: 2560, high: 540, half: 96, thick: 18, lean: -0.02, root: [2536, 556] }, { middle: 2430, high: 506, half: 170, thick: 32, lean: 0.015, root: [2446, 566] }] },
  { isBehind: true, haze: 0.42, air: [198, 182, 218], limbs: [[[[-300, 622], [-304, 592], [-320, 562], [-350, 538]], 22, 8], [[[-306, 588], [-276, 556], [-246, 534]], 15, 6]],
    plates: [{ middle: -372, high: 530, half: 66, thick: 13, lean: 0.02, root: [-346, 544] }, { middle: -238, high: 522, half: 72, thick: 13, lean: -0.02, root: [-250, 538] }, { middle: -308, high: 500, half: 88, thick: 17, lean: 0, root: [-306, 532] }] },
  { haze: 0.16, air: [186, 172, 212], limbs: [[[[-880, 691, 70], [-878, 672, 54], [-876, 636, 48], [-884, 582, 64]], 58, 44], [[[-880, 610], [-940, 566], [-990, 536]], 28, 10], [[[-880, 604], [-820, 560], [-776, 530]], 26, 10]],
    plates: [{ middle: -1000, high: 536, half: 104, thick: 19, lean: 0.02, root: [-970, 554] }, { middle: -870, high: 494, half: 190, thick: 34, lean: -0.01, root: [-882, 560] }] },
];

// The trees of the view that stand behind the building (`isBehind`), or all the others.
export function addTrees(pen, random, tile, scale, isBehind) {
  for (const tree of TREES) {
    if ((tree.isBehind === true) === isBehind) {
      addTree(pen, random, tile, scale, tree);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Wild plants                                                          */
/* ------------------------------------------------------------------ */

// One pink flower spike, `tall` points high from its foot.
export function addSpike(pen, random, across, foot, tall, shade) {
  const lean = (random() - 0.5) * tall * 0.22;
  const pink = blend([208, 72, 118], [150, 62, 128], shade);
  drawLine(pen, [[across, foot], [across + lean * 0.4, foot - tall * 0.4]], Math.max(0.6, tall * 0.035), inkOf([126, 110, 60], 1));
  for (let bud = 0; bud < 16; bud += 1) {
    const share = 0.26 + (bud / 16) * 0.74;
    const wide = tall * 0.085 * (1.12 - share * 0.86);
    const colour = blend(pink, [250, 164, 190], random() * 0.6 * (1 - shade * 0.6));
    pen.fillStyle = inkOf(colour, 1);
    pen.beginPath();
    pen.ellipse(across + lean * share + (random() - 0.5) * wide * 0.9, foot - tall * share, wide * (0.6 + random() * 0.5), tall * 0.036, random() - 0.5, 0, Math.PI * 2);
    pen.fill();
  }
}

// One dry stalk with a round seed head.
export function addStalk(pen, random, across, foot, tall) {
  const lean = (random() - 0.5) * tall * 0.12;
  drawLine(pen, [[across, foot], [across + lean * 0.3, foot - tall * 0.5], [across + lean, foot - tall]], Math.max(0.7, tall * 0.026), "rgba(84, 56, 50, 1)");
  pen.fillStyle = "rgba(150, 118, 100, 1)";
  pen.beginPath();
  pen.ellipse(across + lean, foot - tall, tall * 0.062, tall * 0.07, 0, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "rgba(226, 196, 168, 0.9)";
  pen.beginPath();
  pen.ellipse(across + lean - tall * 0.018, foot - tall * 1.016, tall * 0.03, tall * 0.036, 0, 0, Math.PI * 2);
  pen.fill();
}

// A clump of stiff red-bronze reeds, all leaning one way (`lean`, points across per point
// up).
export function addReeds(pen, random, across, foot, tall, lean) {
  for (let reed = 0; reed < 26; reed += 1) {
    const from = across + (random() - 0.5) * tall * 1.3;
    const long = tall * (0.5 + random() * 0.6);
    const colour = blend([156, 84, 56], [226, 150, 104], random());
    drawLine(pen, [[from, foot + random() * tall * 0.08], [from + lean * long * (0.8 + random() * 0.4), foot - long]], Math.max(0.6, tall * 0.018), inkOf(colour, 0.95));
  }
}

// A tuft of golden grass.
export function addTuft(pen, random, across, foot, tall) {
  for (let blade = 0; blade < 9; blade += 1) {
    const from = across + (random() - 0.5) * tall * 0.8;
    const long = tall * (0.45 + random() * 0.7);
    const bend = (random() - 0.4) * long * 0.9;
    const colour = blend([176, 120, 44], [248, 206, 110], random());
    drawLine(pen, [[from, foot], [from + bend * 0.3, foot - long * 0.7], [from + bend, foot - long]], Math.max(0.6, tall * 0.05), inkOf(colour, 0.95));
  }
}

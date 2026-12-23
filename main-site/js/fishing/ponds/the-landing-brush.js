// Fishing: what the painters of the Landing share (see ponds/the-landing.js): where the
// drawing stands, and brushes for leaves, trees, ivy, concrete and tiles.
//
// Everything is in the places of a drawing 2560 wide and 1440 high: the view over the pond
// to the copper statue, with eye height 1160 down it. The light comes from the left, high
// behind the player. Colours are written as they should look on the screen (see
// scene-paintings.js).

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, paintSoftly } from "../scene-paintings.js";
import { curveThrough, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the view across the drawing, eye height in it, and how much of a metre one
// of its points is, one metre out.
export const SHOT = { middle: 1650, seaLine: 1160, pointShare: 0.00046 };

// The colour of the air far out, and the same for the veil under every picture.
export const AIR = [156, 176, 198];
export const VEIL_COLOUR = "120, 138, 146";

// Leaves are filled in heaps of this many.
const HEAP = 420;

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

// Collects leaves to be painted together. `tones` are their colours from the darkest to the
// lightest: lighter ones are painted later, so they lie on top. add() takes where a leaf is,
// how long it is, which way it points (radians), and its place among the tones (0 to 1).
// `slim` is half their width as a share of their length: 0.3 for leaves, 0.09 for needles.
export function gatherLeaves(pen, tones, slim = 0.3) {
  const heaps = tones.map(() => {
    return [];
  });
  return {
    add(across, down, long, turn, light) {
      const tone = Math.min(tones.length - 1, Math.max(0, Math.floor(light * tones.length)));
      heaps[tone].push(across, down, long, turn);
    },
    paint() {
      for (let tone = 0; tone < tones.length; tone += 1) {
        const heap = heaps[tone];
        pen.fillStyle = inkOf(tones[tone], 1);
        for (let start = 0; start < heap.length; start += HEAP * 4) {
          pen.beginPath();
          for (let index = start; index < Math.min(heap.length, start + HEAP * 4); index += 4) {
            const alongX = Math.cos(heap[index + 3]) * heap[index + 2];
            const alongY = Math.sin(heap[index + 3]) * heap[index + 2];
            const across = heap[index];
            const down = heap[index + 1];
            pen.moveTo(across - alongX * 0.5, down - alongY * 0.5);
            pen.lineTo(across - alongY * slim, down + alongX * slim);
            pen.lineTo(across + alongX * 0.6, down + alongY * 0.6);
            pen.lineTo(across + alongY * slim, down - alongX * slim);
            pen.closePath();
          }
          pen.fill();
        }
      }
    },
  };
}

// Mixes every colour of a list some way toward another, for things far off in the air.
export function fadeTones(tones, toward, share) {
  return tones.map((tone) => {
    return blend(tone, toward, share);
  });
}

// Greens, dark to light: ivy in the sun, ivy in the shade, pine needles, and teal leaves.
export const IVY = [[14, 26, 16], [28, 48, 26], [48, 74, 34], [72, 102, 46], [100, 130, 62], [140, 164, 88]];
export const SHADE_IVY = [[16, 34, 34], [28, 54, 48], [42, 76, 62], [60, 100, 76], [90, 130, 94]];
export const PINE = [[13, 26, 21], [22, 42, 31], [36, 66, 45], [53, 86, 59], [84, 118, 78], [134, 168, 120]];
export const TEAL = [[16, 54, 62], [30, 88, 98], [46, 122, 130], [78, 158, 156], [124, 196, 184]];
export const PINK = [[96, 58, 76], [146, 84, 100], [190, 112, 126], [214, 142, 152], [232, 172, 176]];
export const PEACH = [[84, 48, 38], [122, 74, 56], [162, 102, 78], [198, 136, 106], [226, 174, 140]];

// A mass of leaves in an oval round `middle`, `wide` and `tall` across, lit from the upper
// left: many lumps of all sizes, the nearer and lower ones over the others, each light on top
// and dark at its foot, with gaps between them and twigs that stick out. The leaves are
// about `long`, some three times as large as others.
export function addBush(pen, random, middle, wide, tall, tones, count, long) {
  const lumps = [];
  for (let lump = 0; lump < 13; lump += 1) {
    const turn = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * 0.76;
    lumps.push([Math.cos(turn) * away, Math.sin(turn) * away, 0.13 + random() * random() * 0.34, (random() - 0.5) * 0.24]);
  }
  lumps.sort((one, other) => {
    return one[1] - other[1];
  });
  let whole = 0;
  for (const lump of lumps) {
    whole += lump[2] * lump[2];
  }
  for (const [asideOfLump, underOfLump, size, bright] of lumps) {
    const leaves = gatherLeaves(pen, tones);
    const own = Math.ceil((count * size * size) / whole);
    for (let leaf = 0; leaf < own; leaf += 1) {
      const turn = random() * Math.PI * 2;
      const away = Math.pow(random(), 0.55) * (0.8 + random() * 0.45);
      const aside = asideOfLump + Math.cos(turn) * away * size;
      const under = underOfLump + Math.sin(turn) * away * size;
      const light = 0.42 + bright - Math.cos(turn) * away * 0.18 - Math.sin(turn) * away * 0.36 - underOfLump * 0.16 + (random() - 0.5) * 0.34;
      leaves.add(middle[0] + aside * wide * 0.5, middle[1] + under * tall * 0.5, long * (0.5 + random() * random() * 1.3), random() * 6.283, light);
    }
    // A twig or two that has grown past the rest.
    for (let twig = 0; twig < 2; twig += 1) {
      const turn = Math.atan2(underOfLump - 0.5, asideOfLump) + (random() - 0.5) * 1.6;
      const from = [middle[0] + (asideOfLump + Math.cos(turn) * size * 0.8) * wide * 0.5, middle[1] + (underOfLump + Math.sin(turn) * size * 0.8) * tall * 0.5];
      addSpray(random, leaves, from, turn, Math.min(wide, tall) * (0.08 + random() * 0.12), long * 0.8, 0.46 + bright, Math.min(9, 2 + Math.round(own * 0.04)));
    }
    leaves.paint();
  }
}

// Small flowers strewn over an oval.
export function addFlowers(pen, random, middle, wide, tall, colour, count, size) {
  for (let flower = 0; flower < count; flower += 1) {
    const turn = random() * 6.283;
    const away = Math.sqrt(random()) * 0.46;
    const across = middle[0] + Math.cos(turn) * away * wide;
    const down = middle[1] + Math.sin(turn) * away * tall;
    pen.fillStyle = inkOf(blend(colour, [255, 255, 255], random() * 0.5), 0.95);
    pen.beginPath();
    pen.ellipse(across, down, size * (0.6 + random() * 0.6), size * (0.4 + random() * 0.5), random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
}

// Ivy hanging over an edge. `topAt(across)` is the edge, from `left` to `right`, and
// `longest` how far the longest strands reach. They hang in bunches, with bare wall between
// where `thin` (0 to 1) is high.
export function addIvy(pen, random, tile, look) {
  const { left, right, topAt, longest, tones, size, thin } = look;
  const leaves = gatherLeaves(pen, tones);
  const start = random() * 200;
  const strands = (right - left) / (size * 0.75);
  for (let strand = 0; strand < strands; strand += 1) {
    let across = left + random() * (right - left);
    const bunch = noiseAt(tile, across * 64 / longest + start, start * 0.7);
    const thick = smoothStep(thin - 0.12, thin + 0.3, bunch);
    if (random() > 0.25 + thick) {
      continue;
    }
    const long = longest * (0.1 + 0.9 * thick * (0.45 + random() * 0.55));
    const light = 0.3 + random() * 0.4;
    const top = topAt(across);
    for (let down = -size; down < long; down += size * (0.5 + random() * 0.5)) {
      across += (random() - 0.5) * size * 0.4;
      const share = down / long;
      if (random() < share * 0.35) {
        continue;
      }
      leaves.add(across + (random() - 0.5) * size, top + down, size * (0.7 + random() * 0.8), 0.6 + random() * 2, light + (random() - 0.5) * 0.5 - 0.1 * share);
    }
  }
  leaves.paint();
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

// A spray of small leaves along a twig: the leaves stand off it to both sides, as in a
// feather, and get smaller toward its end. `leaf` is how long the first ones are and `light`
// how lit the spray is (0 to 1).
export function addSpray(random, leaves, from, turn, long, leaf, light, count) {
  const droop = 0.18 + random() * 0.3;
  for (let index = 0; index < count; index += 1) {
    const share = (index + random()) / count;
    let side = 1;
    if (index % 2 === 0) {
      side = -1;
    }
    const size = leaf * (1.15 - 0.6 * share) * (0.7 + random() * 0.6);
    const away = side * size * (0.3 + random() * 0.5);
    const across = from[0] + Math.cos(turn) * long * share - Math.sin(turn) * away;
    const down = from[1] + Math.sin(turn) * long * share + Math.cos(turn) * away + droop * long * share * share;
    leaves.add(across, down, size, turn + side * (0.5 + random() * 0.5), light + 0.12 * share + (random() - 0.5) * 0.36);
  }
}

// A small airy tree in leaf, like those on the terraces: an upright crown of feathery sprays
// with dark gaps. `look` holds its `foot`, how `tall` it is, its bark's `dark` and `light`,
// the `tones` of its leaves, how many (`count`) there are and how `long` each is, how much it
// `lean`s (radians) and how wide its crown is (`spread`, 0.3 slim to 0.7 wide).
export function addLeafTree(pen, random, look) {
  const { foot, tall, dark, light, tones, count, long, lean, spread } = look;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  const middle = [foot[0] + Math.sin(lean) * tall * 0.6, foot[1] - tall * 0.6];
  const wide = tall * (0.16 + 0.42 * spread);
  const high = tall * 0.43;
  const fork = [foot[0] + (middle[0] - foot[0]) * 0.4, foot[1] - tall * 0.2];
  // How far the crown reaches on each side: an open, uneven outline.
  const reaches = [];
  for (let sector = 0; sector < 11; sector += 1) {
    reaches.push(0.66 + random() * 0.46);
  }
  // Where its sprays start, those deep inside first.
  const sprays = [];
  for (let spray = 0; spray < 62; spray += 1) {
    const turn = random() * Math.PI * 2;
    const away = Math.sqrt((spray + 0.5) / 62) * (0.8 + random() * 0.2) * reaches[Math.floor((turn / (Math.PI * 2)) * 10.99)];
    // The crown is widest below its middle.
    const taper = 1 - 0.3 * Math.max(0, -Math.sin(turn)) * away;
    sprays.push([middle[0] + Math.cos(turn) * away * wide * taper, middle[1] + Math.sin(turn) * away * high, turn, away]);
  }
  const trunk = tall * 0.024;
  // Draws the limb to a spray, `width` thick.
  function addLimb(spray, width) {
    const bend = [fork[0] + (spray[0] - fork[0]) * 0.36 + (random() - 0.5) * tall * 0.03, fork[1] + (spray[1] - fork[1]) * 0.56];
    drawLine(pen, [fork, bend, [spray[0], spray[1]]], width, inkOf(blend(dark, light, random() * 0.5), 0.9));
  }
  drawLine(pen, [foot, fork], trunk, inkOf(dark, 1));
  drawLine(pen, [[foot[0] - trunk * 0.25, foot[1]], [fork[0] - trunk * 0.25, fork[1]]], trunk * 0.35, inkOf(light, 0.9));
  for (let limb = 0; limb < sprays.length; limb += 2) {
    addLimb(sprays[limb], trunk * (0.2 + 0.3 * random()));
  }
  const each = Math.max(6, Math.round(count / sprays.length));
  // The far half of the leaves, then limbs, then the near half, so that limbs show in it.
  for (const half of [0, 1]) {
    const leaves = gatherLeaves(pen, tones, 0.26);
    for (let index = half; index < sprays.length; index += 2) {
      const spray = sprays[index];
      const lit = 0.06 + half * 0.14 + 0.36 * spray[3] - Math.cos(spray[2]) * 0.18 * spray[3] - Math.sin(spray[2]) * 0.24 * spray[3] + (random() - 0.4) * 0.24;
      // A few feathers fan out from each, up and outward.
      const outward = Math.atan2(spray[1] - (middle[1] + high * 0.9), spray[0] - middle[0]);
      for (let feather = 0; feather < 5; feather += 1) {
        addSpray(random, leaves, [spray[0], spray[1]], outward + (feather - 2) * 0.55 + (random() - 0.5) * 0.5, tall * (0.06 + random() * random() * 0.15), long * (0.8 + random() * 0.6), lit, each / 5);
      }
    }
    leaves.paint();
    if (half === 0) {
      for (let limb = 1; limb < sprays.length; limb += 5) {
        addLimb(sprays[limb], trunk * (0.16 + 0.24 * random()));
      }
    }
  }
}

// One flat plate of a pine's crown round `middle`, `half` wide: feathery sprays of thin
// needles that reach out and up from it, far past its edge here and there, with holes where
// the sky and the limbs show. Those below are dark, the last ones on top catch the sun.
export function addNeedles(pen, random, middle, half, thick, tones, count) {
  const leaves = gatherLeaves(pen, tones, 0.075);
  const sprays = Math.max(12, Math.min(34, Math.round(half * 0.4)));
  // Where nothing grows.
  const holes = [];
  for (let hole = 0; hole < 3; hole += 1) {
    holes.push([(random() - 0.5) * 1.5, 0.12 + random() * 0.13]);
  }
  for (let spray = 0; spray < sprays; spray += 1) {
    const aside = (random() + random() - 1) * 0.9;
    let isBare = false;
    for (const [place, reach] of holes) {
      if (Math.abs(aside - place) < reach) {
        isBare = true;
      }
    }
    if (isBare && random() < 0.8) {
      continue;
    }
    const under = 1 - spray / sprays;
    const edge = Math.sqrt(1 - aside * aside);
    const from = [middle[0] + aside * half * 0.86, middle[1] + thick * (under * 1.2 - 0.6) * edge + Math.abs(aside) * thick * 0.35];
    // They fan out: level at the ends, upward in the middle.
    const turn = -Math.PI / 2 + aside * 1.5 + (random() - 0.5) * 1.1;
    const long = half * (0.2 + random() * random() * 0.5) + thick * 0.2;
    const lit = 0.66 - under * 0.56 - aside * 0.14;
    const needles = Math.max(8, Math.round((count * 1.5) / sprays));
    const bend = (random() - 0.3) * 0.7;
    for (let needle = 0; needle < needles; needle += 1) {
      const share = (needle + random()) / needles;
      let side = 1;
      if (needle % 2 === 0) {
        side = -1;
      }
      const way = turn + bend * share;
      const size = Math.max(7, thick * 0.5) * (1.15 - 0.7 * share) * (0.6 + random() * 0.8);
      const lean = way + side * (0.42 + random() * 0.4);
      const stem = [from[0] + Math.cos(way) * long * share, from[1] + Math.sin(way) * long * share * 0.75 + long * 0.22 * share * share];
      leaves.add(stem[0] + Math.cos(lean) * size * 0.45, stem[1] + Math.sin(lean) * size * 0.45, size, lean, lit + 0.16 * share + (random() - 0.5) * 0.4);
    }
  }
  leaves.paint();
}

// A flat-topped pine: a bent trunk through `trunk` ([across, down] each, from the foot),
// limbs out to each of its `plates` ([across, down, half, thick]) and needles on them.
export function addFlatPine(pen, random, look) {
  const { trunk, wide, plates, tones, dark, light, count } = look;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  addTaper(pen, trunk, wide, wide * 0.4, dark, light);
  const top = trunk[trunk.length - 1];
  const fork = trunk[Math.max(0, trunk.length - 2)];
  for (const plate of plates) {
    let from = top;
    if (random() < 0.5) {
      from = [(top[0] + fork[0]) / 2, (top[1] + fork[1]) / 2];
    }
    const middle = [(from[0] + plate[0]) / 2 + (random() - 0.5) * 12, (from[1] + plate[1]) / 2 + Math.abs(plate[0] - from[0]) * 0.1];
    addTaper(pen, [from, middle, [plate[0], plate[1]]], wide * 0.42, wide * 0.12, dark, light);
  }
  for (const plate of plates) {
    // Twigs under the plate.
    for (let twig = 0; twig < plate[2] * 0.2; twig += 1) {
      const aside = (random() - 0.5) * 1.5;
      drawLine(pen, [[plate[0], plate[1] + plate[3] * 0.4], [plate[0] + aside * plate[2], plate[1] - plate[3] * 0.1]], wide * 0.07, inkOf(dark, 0.9));
    }
    addNeedles(pen, random, plate, plate[2], plate[3], tones, count * plate[2]);
  }
}

// A round tapering limb through `points`, `from` wide at its foot and `to` at its end,
// lit on its left.
export function addTaper(pen, points, from, to, dark, light) {
  const spine = curveThrough(points.map((point) => {
    return [point[0], point[1], 0];
  }), 8);
  const steps = spine.length - 1;
  let bands = [[0, 1, dark], [-0.16, 0.62, blend(dark, light, 0.5)], [-0.26, 0.3, light]];
  if (from > 30) {
    // On a thick one the light fades in many steps, broken by dark grooves in its bark.
    bands = [];
    for (let band = 0; band < 14; band += 1) {
      const share = band / 14;
      let colour = blend(dark, light, share);
      if (band % 3 === 1) {
        colour = blend(dark, light, share * 0.4);
      }
      bands.push([-0.3 * share, 1 - 0.9 * share, colour]);
    }
  }
  for (const [offset, width, colour] of bands) {
    const left = [];
    const right = [];
    for (let step = 0; step <= steps; step += 1) {
      const near = spine[Math.max(0, step - 1)];
      const next = spine[Math.min(steps, step + 1)];
      const long = Math.max(0.001, Math.hypot(next[0] - near[0], next[1] - near[1]));
      const way = [-(next[1] - near[1]) / long, (next[0] - near[0]) / long];
      const half = (from + (to - from) * (step / steps)) / 2;
      // The light comes from the left and a little above.
      const shift = -offset * 2 * half * (way[0] * -0.9 + way[1] * -0.44);
      left.push([spine[step][0] + way[0] * (shift + half * width), spine[step][1] + way[1] * (shift + half * width)]);
      right.push([spine[step][0] + way[0] * (shift - half * width), spine[step][1] + way[1] * (shift - half * width)]);
    }
    fillShape(pen, left.concat(right.reverse()), inkOf(colour, 1));
  }
}

// A thick old trunk, painted point by point: `look.spine` holds [down, middle, half its
// width] from its top to its foot. Twisted grooves run down its bark, with knots, moss on the
// left and a warm light on the right edge. `dark`, `light` and `rim` are the bark's colours
// and `mossy` (0 to 1) how much moss it wears.
export function addBarkTrunk(picture, tile, step, look) {
  const { spine, dark, light, rim, mossy } = look;
  const middles = spine.map((row) => {
    return [row[0], row[1]];
  });
  const halves = spine.map((row) => {
    return [row[0], row[2]];
  });
  const start = spine[0][1] * 1.7;
  let left = Infinity;
  let right = -Infinity;
  for (const [, middle, half] of spine) {
    left = Math.min(left, middle - half * 1.5);
    right = Math.max(right, middle + half * 1.5);
  }
  paintArea(picture, { left, top: spine[0][0], right, bottom: spine[spine.length - 1][0] }, step, (across, down) => {
    const bend = (noiseAt(tile, start, down * 0.12) - 0.5) * 34 + (noiseAt(tile, start + 50, down * 0.5) - 0.5) * 9;
    const half = stepBetween(halves, down);
    const aside = (across - stepBetween(middles, down) - bend * Math.min(1, half / 30)) / half;
    // Bulges and hollows along both edges.
    let edge = 0.9 + (noiseAt(tile, start + 90, down * 0.36) - 0.5) * 0.36 + (noiseAt(tile, start + 130, down * 1.6) - 0.5) * 0.16;
    if (aside < 0) {
      edge = 0.9 + (noiseAt(tile, start + 170, down * 0.31) - 0.5) * 0.36 + (noiseAt(tile, start + 210, down * 1.7) - 0.5) * 0.16;
    }
    if (Math.abs(aside) > edge) {
      return [dark[0], dark[1], dark[2], 0];
    }
    const twist = (aside * half + (noiseAt(tile, start + aside * 24, down * 0.2) - 0.5) * 60) * 0.8 + 400;
    const groove = noiseAt(tile, twist + start, down * 0.11) - noiseAt(tile, twist + start - 4, down * 0.11 + 1);
    const fine = noiseAt(tile, twist * 3.1, down * 0.5 + 40) - 0.5;
    const crack = smoothStep(0.05, 0.015, Math.abs(noiseAt(tile, twist * 0.9 + 90, down * 0.09 + 20) - 0.47));
    const knot = smoothStep(0.72, 0.82, noiseAt(tile, twist * 0.7 + 40, down * 0.5 + 70));
    const lit = 0.38 + aside * 0.16 + groove * 2 + fine * 0.6 - knot * 0.3 - 0.5 * crack - 0.26 * smoothStep(0.5, 1, Math.abs(aside));
    let colour = blend(dark, light, Math.min(1, Math.max(0, lit)));
    colour = blend(colour, rim, smoothStep(0.6, 0.9, aside / edge) * (0.35 + groove * 1.6));
    const moss = smoothStep(0.5, 0.66, noiseAt(tile, across * 0.4 + 30, down * 0.17 + 90) * 0.7 + noiseAt(tile, across * 2.3, down * 1.2) * 0.3 + mossy * 0.5 - 0.3 - aside * 0.18);
    colour = blend(colour, mossColour(tile, across * 0.8, down * 0.8, 0.3 + lit), moss * 0.9);
    return [colour[0], colour[1], colour[2], 255];
  });
}

/* ------------------------------------------------------------------ */
/* Stone                                                                */
/* ------------------------------------------------------------------ */

// Paints part of a picture point by point: `area` is { left, top, right, bottom }, `step` how
// coarse it is, and colourAt(across, down) gives [red, green, blue, cover 0 to 255].
export function paintArea(picture, area, step, colourAt) {
  picture.pen.imageSmoothingEnabled = true;
  const soft = paintSoftly(area, step, colourAt);
  picture.pen.drawImage(soft, area.left, area.top, soft.width * step, soft.height * step);
}

// How bright old concrete is at a place on it (about 0.6 to 1.1): grain, rain streaks
// running down, pits and blotches.
export function concreteLight(tile, across, down) {
  const streaks = noiseAt(tile, across * 1.7 + 20, down * 0.12 + 60) - 0.5;
  const thin = noiseAt(tile, across * 5.1 + 90, down * 0.3 + 10) - 0.5;
  const blotch = noiseAt(tile, across * 0.35 + 140, down * 0.4) - 0.5;
  const grain = noiseAt(tile, across * 9.1, down * 8.3) - 0.5;
  let pit = 0;
  if (noiseAt(tile, across * 4.6 + 33, down * 4.2 + 71) > 0.82) {
    pit = 0.3;
  }
  return 0.92 + 0.34 * streaks + 0.2 * thin + 0.26 * blotch + 0.16 * grain - pit;
}

// How much moss lies on concrete at a place, 0 to 1. `wish` is how much there should be; it
// breaks up into grains and drips at its edges.
export function mossShare(tile, across, down, wish) {
  const broad = noiseAt(tile, across * 0.55 + 12, down * 0.32 + 50);
  const fine = noiseAt(tile, across * 3.1 + 60, down * 2.3 + 130);
  const dots = noiseAt(tile, across * 12.7 + 60, down * 10.9);
  return smoothStep(0.96, 1.1, wish + broad * 0.54 + fine * 0.36 + dots * 0.3);
}

// The colour of moss that is `light` lit (0 to 1).
export function mossColour(tile, across, down, light) {
  const leaf = noiseAt(tile, across * 6.7 + down * 2.1, down * 6.1 - across * 1.7);
  return blend([16, 28, 18], [96, 122, 58], Math.min(1, Math.max(0, light * (0.35 + 0.9 * leaf))));
}

/* ------------------------------------------------------------------ */
/* Tiles                                                                */
/* ------------------------------------------------------------------ */

// What the big star tiles are painted in.
const STAR = { ground: "#6189a5", pale: "#98afb8", deep: "#2f4a70", navy: "#222c47", gold: "#bda654", rim: "#857a50" };

// A line round a star tile's middle with eight corners, `reach` out.
function traceEight(pen, reach) {
  pen.beginPath();
  for (let corner = 0; corner < 8; corner += 1) {
    const turn = ((corner + 0.5) / 8) * Math.PI * 2;
    pen.lineTo(Math.cos(turn) * reach * 1.082, Math.sin(turn) * reach * 1.082);
  }
  pen.closePath();
}

// A big blue tile with eight sides: arrowheads of dark blue, sky blue and gold pointing out
// from a gold middle, inside a gold and navy rim. `reach` is from its middle to a side.
export function addStarTile(pen, random, across, down, reach) {
  pen.save();
  pen.translate(across, down);
  traceEight(pen, reach);
  pen.fillStyle = STAR.rim;
  pen.fill();
  for (const [share, colour] of [[0.94, STAR.navy], [0.89, STAR.gold], [0.85, STAR.navy], [0.81, STAR.ground]]) {
    traceEight(pen, reach * share);
    pen.fillStyle = colour;
    pen.fill();
  }
  pen.clip();
  for (let arm = 0; arm < 4; arm += 1) {
    pen.save();
    pen.rotate((arm * Math.PI) / 2);
    // Pale wedges in the corners between the arms.
    pen.save();
    pen.rotate(Math.PI / 4);
    fillShape(pen, [[0, 0], [reach * 0.9, -reach * 0.24], [reach * 0.9, reach * 0.24]], STAR.pale);
    fillShape(pen, [[reach * 0.44, 0], [reach * 0.84, -reach * 0.13], [reach * 0.84, reach * 0.13]], STAR.deep);
    pen.restore();
    // Arrowheads one inside another.
    for (const [from, wide, colour] of [[0.8, 0.52, STAR.deep], [0.7, 0.44, STAR.pale], [0.62, 0.38, STAR.ground], [0.54, 0.31, STAR.navy], [0.47, 0.25, STAR.gold], [0.4, 0.2, STAR.deep], [0.32, 0.15, STAR.pale]]) {
      fillShape(pen, [[0, 0], [reach * (from - wide * 0.62), -reach * wide], [reach * from, -reach * wide * 0.55], [reach * (from - 0.14), 0], [reach * from, reach * wide * 0.55], [reach * (from - wide * 0.62), reach * wide]], colour);
    }
    pen.restore();
  }
  traceEight(pen, reach * 0.15);
  pen.fillStyle = STAR.navy;
  pen.fill();
  traceEight(pen, reach * 0.1);
  pen.fillStyle = STAR.gold;
  pen.fill();
  // Grout lines, uneven in strength.
  pen.lineWidth = reach * 0.012;
  for (let line = -4; line <= 4; line += 1) {
    pen.strokeStyle = "rgba(30, 36, 52, " + (0.2 + random() * 0.4).toFixed(2) + ")";
    pen.beginPath();
    pen.moveTo(line * reach * 0.21, -reach);
    pen.lineTo(line * reach * 0.21, reach);
    pen.moveTo(-reach, line * reach * 0.21);
    pen.lineTo(reach, line * reach * 0.21);
    pen.stroke();
  }
  pen.restore();
}

// A square tile set on its corner, that goes between two of those: frames of blue round a
// gold middle, and a dark eye in each corner. `reach` is from its middle to a corner.
export function addSquareTile(pen, across, down, reach) {
  pen.save();
  pen.translate(across, down);
  for (const [share, colour] of [[1, STAR.rim], [0.95, STAR.pale], [0.8, STAR.ground], [0.5, STAR.navy], [0.4, STAR.pale], [0.3, STAR.navy], [0.18, STAR.gold]]) {
    let size = reach * share;
    if (share < 0.6) {
      // The inner frames stand square.
      size *= 0.72;
      fillShape(pen, [[-size, -size], [size, -size], [size, size], [-size, size]], colour);
      continue;
    }
    fillShape(pen, [[-size, 0], [0, -size], [size, 0], [0, size]], colour);
  }
  for (const [x, y] of [[-0.68, 0], [0.68, 0], [0, -0.68], [0, 0.68]]) {
    pen.fillStyle = STAR.deep;
    pen.beginPath();
    pen.ellipse(x * reach, y * reach, reach * 0.1, reach * 0.07, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
}

// Wears painted tiles: dirt that runs down, chips and stains, all over a canvas.
export function wearDown(canvas, tile, strength) {
  const pen = canvas.getContext("2d");
  pen.setTransform(1, 0, 0, 1, 0, 0);
  const image = pen.getImageData(0, 0, canvas.width, canvas.height);
  const share = 512 / canvas.height;
  for (let row = 0; row < canvas.height; row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      const across = column * share;
      const down = row * share;
      const spot = (row * canvas.width + column) * 4;
      const dirt = noiseAt(tile, across * 0.31, down * 0.16 + 40) - 0.5;
      const grain = noiseAt(tile, across * 1.9 + 50, down * 1.7) - 0.5;
      const chip = smoothStep(0.76, 0.86, noiseAt(tile, across * 0.93 + 170, down * 0.99 + 20));
      const light = 1 + strength * (dirt * 0.7 + grain * 0.5);
      for (let part = 0; part < 3; part += 1) {
        const worn = [118, 112, 98][part];
        const value = image.data[spot + part] * light;
        image.data[spot + part] = value + (worn - value) * chip * 0.7 * strength;
      }
    }
  }
  pen.putImageData(image, 0, 0);
}

export { blend, inkOf };

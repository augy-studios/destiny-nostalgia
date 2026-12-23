// Fishing: the dunes, the Vex ruins and the shore painted for the Simulant Past, and
// what the ground underfoot is made of (see ponds/simulant-past.js).
//
// Everything over the water is in the places of the drawing described in
// simulant-past-sky.js.

import { drawLine, fillShape, finishPicture, openPicture, paintSoftly, waterDepthAt } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { SHOT, VEIL_COLOUR, blend, inkOf, warmBySun } from "./simulant-past-sky.js";
import { addReeds, addSpike, addStalk, addTrees, addTuft } from "./simulant-past-trees.js";

/* ------------------------------------------------------------------ */
/* The dunes behind the lake                                            */
/* ------------------------------------------------------------------ */

// The tops of the dunes, furthest first, by how far across the drawing.
const DUNES = [
  [[-1900, 636], [-700, 628], [-200, 640], [420, 652], [700, 642], [820, 652], [960, 634], [1010, 628], [1100, 640], [1190, 626], [1262, 622], [1360, 638], [1480, 650], [1600, 636], [1690, 618], [1860, 610], [2100, 626], [2700, 616], [3500, 630]],
  [[-1900, 668], [-900, 672], [-300, 664], [0, 690], [420, 696], [560, 688], [700, 676], [800, 670], [960, 652], [1060, 664], [1150, 662], [1300, 658], [1420, 676], [1560, 694], [1700, 690], [2000, 668], [2440, 662], [3500, 680]],
  [[-1900, 712], [-600, 706], [0, 728], [420, 724], [640, 742], [800, 716], [960, 700], [1100, 692], [1300, 700], [1520, 716], [1700, 712], [3500, 716]],
];

// The colour of the dunes at a place, with how much of it there is.
function duneAt(tile, across, down) {
  // Nothing below the shore: the lake is there.
  if (down > shoreFootAt(across) - 3) {
    return [150, 106, 80, 0];
  }
  let front = -1;
  let depth = 0;
  for (let index = 0; index < DUNES.length; index += 1) {
    const ragged = (noiseAt(tile, across * 0.2 + index * 70, 30 + index * 50) - 0.5) * 11;
    const top = stepBetween(DUNES[index], across) + ragged;
    if (down > top) {
      front = index;
      depth = down - top;
    }
  }
  if (front < 0) {
    return [236, 204, 190, 0];
  }
  // Sand on the slopes, golden grass where it lies flatter.
  const slope = noiseAt(tile, across * 0.34 + down * 0.5 + front * 40, down * 1.1);
  const light = Math.min(1, Math.max(0, 0.55 + (slope - noiseAt(tile, across * 0.34 + 5 + down * 0.5 + front * 40, down * 1.1 + 5)) * 5));
  let colour = blend([146, 104, 92], [228, 170, 124], light);
  const grass = noiseAt(tile, across * 0.5 + 12 + front * 90, down * 2.3 + 50);
  const gold = blend([198, 146, 72], [240, 196, 112], noiseAt(tile, across * 2.6, down * 5));
  colour = blend(colour, gold, (0.25 + 0.3 * front) * smoothStep(0.34, 0.62, grass));
  // The sun catches every crest; hollows are plum.
  colour = blend(colour, [255, 222, 176], 0.8 * Math.exp(-depth / 3.2));
  colour = blend(colour, [112, 90, 112], 0.42 * smoothStep(0.44, 0.24, slope) * smoothStep(4, 18, depth));
  // Further dunes are paler.
  colour = blend(colour, [226, 190, 186], [0.46, 0.22, 0.05][front]);
  return [colour[0], colour[1], colour[2], 255 * smoothStep(0, 2, depth)];
}

/* ------------------------------------------------------------------ */
/* Ruins                                                                */
/* ------------------------------------------------------------------ */

// A long low block of Vex stone: its front, the light on its top edge, joints, and specks
// of light.
function addBlock(pen, random, left, top, right, foot, colour) {
  const shade = pen.createLinearGradient(0, top, 0, foot);
  shade.addColorStop(0, inkOf(blend(colour, [236, 220, 226], 0.16), 1));
  shade.addColorStop(1, inkOf(blend(colour, [78, 74, 104], 0.34), 1));
  pen.fillStyle = shade;
  pen.fillRect(left, top, right - left, foot - top);
  pen.fillStyle = inkOf(blend(colour, [255, 236, 224], 0.55), 0.9);
  pen.fillRect(left, top, right - left, 1.8);
  let across = left + 8 + random() * 26;
  while (across < right - 4) {
    pen.fillStyle = "rgba(60, 54, 80, " + (0.2 + random() * 0.3).toFixed(2) + ")";
    pen.fillRect(across, top + 2, 0.9, foot - top - 2);
    across += 14 + random() * 44;
  }
  for (let worn = 0; worn < ((right - left) * (foot - top)) / 70; worn += 1) {
    let ink = "rgba(66, 58, 86, " + (random() * 0.2).toFixed(3) + ")";
    if (random() < 0.4) {
      ink = "rgba(246, 236, 244, " + (random() * 0.18).toFixed(3) + ")";
    }
    pen.fillStyle = ink;
    pen.fillRect(left + random() * (right - left - 6), top + 2 + random() * (foot - top - 4), 3 + random() * 9, 1.5 + random() * 4);
  }
  for (let speck = 0; speck < (right - left) / 16; speck += 1) {
    pen.fillStyle = "rgba(236, 246, 255, " + (0.3 + random() * 0.5).toFixed(2) + ")";
    pen.fillRect(left + random() * (right - left), top + 4 + random() * (foot - top - 5), 1.2, 1.2);
  }
}

// The low stepped building under the great cylinder.
function addTemple(pen, random) {
  const far = [160, 158, 186];
  const near = [134, 136, 166];
  for (const block of [[64, 570, 102, 585], [118, 566, 171, 585], [266, 573, 306, 585], [314, 565, 381, 585], [-130, 572, -60, 585], [-300, 568, -190, 585]]) {
    addBlock(pen, random, block[0], block[1], block[2], block[3], far);
  }
  addBlock(pen, random, -390, 584, 427, 613, [166, 164, 190]);
  // The dark hall under its roof, with a teal glow inside.
  addBlock(pen, random, -300, 613, 366, 664, [104, 108, 146]);
  const glow = pen.createRadialGradient(152, 644, 4, 152, 644, 46);
  glow.addColorStop(0, "rgba(150, 226, 232, 0.9)");
  glow.addColorStop(1, "rgba(90, 170, 190, 0)");
  pen.fillStyle = glow;
  pen.fillRect(100, 616, 104, 52);
  addBlock(pen, random, -420, 650, 160, 674, [150, 150, 178]);
  addBlock(pen, random, 300, 642, 458, 676, near);
  addBlock(pen, random, 366, 668, 516, 700, near);
  // The steps up to it.
  for (let step = 0; step < 9; step += 1) {
    pen.fillStyle = inkOf(blend([160, 160, 188], [112, 114, 148], step / 9), 1);
    pen.fillRect(232 - step * 3, 668 + step * 4, 142 + step * 7, 2.4);
    pen.fillStyle = "rgba(92, 92, 128, 1)";
    pen.fillRect(232 - step * 3, 670.4 + step * 4, 142 + step * 7, 1.7);
  }
  addBlock(pen, random, -460, 682, 292, 716, [142, 142, 172]);
}

// The stone steps and blocks among the dunes on the right, and the pits' dark walls.
function addRuins(pen, random) {
  const stone = [156, 146, 156];
  addBlock(pen, random, 676, 620, 786, 640, [190, 160, 160]);
  addBlock(pen, random, 706, 608, 754, 622, [196, 158, 152]);
  addBlock(pen, random, 798, 616, 846, 636, [176, 146, 146]);
  addBlock(pen, random, 806, 608, 838, 618, [184, 142, 134]);
  addBlock(pen, random, 756, 638, 847, 680, stone);
  addBlock(pen, random, 847, 638, 945, 672, [138, 128, 140]);
  // A pit in the sand under the middle cylinder, and one on the right.
  fillShape(pen, [[432, 722], [560, 702], [676, 716], [736, 706], [806, 698], [824, 704], [784, 728], [700, 742], [560, 748], [450, 744]], "rgb(112, 108, 128)");
  drawLine(pen, [[432, 722], [560, 702], [676, 716], [736, 706], [806, 698], [824, 704]], 2.2, "rgba(236, 182, 130, 1)");
  fillShape(pen, [[1286, 684], [1340, 672], [1410, 668], [1520, 676], [1604, 690], [1560, 700], [1500, 702], [1380, 706], [1320, 694]], "rgb(102, 102, 122)");
  drawLine(pen, [[1286, 684], [1340, 672], [1410, 668], [1520, 676], [1604, 690]], 2, "rgba(214, 170, 132, 1)");
  for (let crack = 0; crack < 120; crack += 1) {
    let across = 440 + random() * 360;
    let down = 712;
    if (crack % 2 === 0) {
      across = 1310 + random() * 260;
      down = 686;
    }
    pen.fillStyle = "rgba(70, 68, 92, " + (random() * 0.4).toFixed(2) + ")";
    pen.fillRect(across, down + random() * 18, 1 + random() * 6, 2 + random() * 7);
  }
  // White lines of light on a block in the pit.
  addBlock(pen, random, 440, 722, 540, 748, [146, 142, 160]);
  drawLine(pen, [[460, 746], [460, 730], [482, 730], [482, 746]], 1.6, "rgba(242, 250, 255, 0.95)");
  // Dark smooth rocks in the sand.
  for (const rock of [[1194, 688, 44, 28], [1152, 657, 20, 13], [1246, 690, 14, 13], [1054, 682, 13, 9], [76, 748, 62, 34], [430, 750, 30, 14], [1204, 702, 34, 8], [1760, 680, 40, 20], [-160, 720, 60, 24]]) {
    const [across, foot, half, tall] = rock;
    fillShape(pen, [[across - half, foot], [across - half * 0.8, foot - tall * 0.5], [across - half * 0.3, foot - tall * 0.92], [across + half * 0.1, foot - tall], [across + half * 0.6, foot - tall * 0.6], [across + half, foot]], "rgb(74, 68, 88)");
    fillShape(pen, [[across - half * 0.8, foot - tall * 0.5], [across - half * 0.3, foot - tall * 0.92], [across + half * 0.1, foot - tall], [across - half * 0.2, foot - tall * 0.66]], "rgba(166, 138, 142, 0.8)");
  }
}

// The dunes alone, coarse and wide: they go on past both ends of the picture under this
// one, for a wide window.
export function paintWideDunes(tile, scale, step) {
  const picture = openPicture(-1900, 600, 3500, 960, scale);
  const soft = paintSoftly(picture, step, (across, down) => {
    return duneAt(tile, across, down);
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, -1900, 600, 5400, 360);
  warmBySun(picture, 0.72, 480);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The land behind the lake, with its ruins and trees, from the horizon down to behind the
// shore. `step` is how coarse its soft colours are.
export function paintDunes(random, tile, scale, step) {
  const picture = openPicture(-1300, 420, 2760, 880, scale);
  const { pen } = picture;
  const soft = paintSoftly({ left: -1300, top: 600, right: 2760, bottom: 880 }, step, (across, down) => {
    return duneAt(tile, across, down);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, -1300, 600, 4060, 280);
  addTemple(pen, random);
  addRuins(pen, random);
  addTrees(pen, random);
  // Drifts of pink among the grass, and tufts of it.
  for (let drift = 0; drift < 11; drift += 1) {
    const middle = -1200 + random() * 3900;
    const level = 690 + random() * 36;
    for (let spike = 0; spike < 16; spike += 1) {
      addSpike(pen, random, middle + (random() - 0.5) * 120, level + random() * 8, 6 + random() * 7, 0.2);
    }
  }
  for (let tuft = 0; tuft < 260; tuft += 1) {
    addTuft(pen, random, -1300 + random() * 4060, 676 + random() * 80, 3 + random() * 5);
  }
  warmBySun(picture, 0.72, 480);
  return finishPicture(picture, 60, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The shore                                                            */
/* ------------------------------------------------------------------ */

// Where the lake ends, by how far across the drawing: furthest straight ahead, coming
// round nearer on both sides.
const SHORE_FOOT = [
  [-1900, 1010], [-1200, 930], [-700, 860], [-374, 818], [-100, 784], [200, 756], [420, 744], [640, 738], [860, 740], [1040, 746], [1220, 752], [1400, 760], [1600, 778], [1800, 800], [2060, 836], [2500, 900], [3000, 966], [3500, 1010],
];
// How high (the drawing's points) its raised rim of bare earth stands over the water.
const RIM_TALL = [
  [-1900, 290], [-1000, 170], [-600, 84], [-374, 58], [-160, 40], [60, 46], [260, 30], [480, 18], [640, 13], [800, 15], [930, 26], [1010, 50], [1090, 68], [1170, 58], [1260, 38], [1400, 44], [1540, 36], [1700, 46], [1900, 74], [2100, 104], [2600, 190], [3500, 310],
];

// How far down the drawing the lake ends at a place across it.
export function shoreFootAt(across) {
  return stepBetween(SHORE_FOOT, across);
}

// How far out (metres) that is.
export function shoreDepthAt(across) {
  return waterDepthAt(SHOT, shoreFootAt(across));
}

// The colour of the shore at a place, with how much of it there is: grass on top, a
// worn ridge that catches the sun, and its shaded face going down to the water.
function shoreAt(tile, across, down) {
  const foot = shoreFootAt(across);
  const tall = stepBetween(RIM_TALL, across);
  const bumps = (noiseAt(tile, across * 0.3 + 40, 90) - 0.5) * tall * 0.9 + (noiseAt(tile, across * 1.3 + 7, 170) - 0.5) * tall * 0.22;
  const ridge = foot - tall - bumps;
  if (down < ridge) {
    return [150, 106, 80, 0];
  }
  const share = (down - ridge) / Math.max(4, foot - ridge);
  // Rills run down its face.
  const rill = noiseAt(tile, across * 1.9 + down * 0.8, share * 16 + 30) * 0.55 + noiseAt(tile, across * 0.6 + down * 0.4 + 90, share * 9) * 0.45;
  const lit = Math.min(1, Math.max(0, 0.5 + (rill - 0.5) * 2.2));
  let colour = blend([94, 64, 58], [176, 122, 88], lit);
  colour = blend(colour, [232, 180, 126], 0.85 * Math.exp(-share * 7) * (0.5 + lit * 0.5));
  // Patches of grass and grey mud on it.
  const patch = noiseAt(tile, across * 0.42 + 130, down * 1.4 + 20);
  colour = blend(colour, blend([190, 138, 60], [242, 196, 100], noiseAt(tile, across * 3, down * 4)), 0.8 * smoothStep(0.54, 0.7, patch) * smoothStep(0.75, 0.3, share));
  colour = blend(colour, [104, 90, 80], 0.6 * smoothStep(0.45, 0.25, patch) * smoothStep(0.3, 0.8, share));
  // Wet and dark at the water's edge.
  colour = blend(colour, [66, 50, 50], 0.72 * smoothStep(0.86, 0.99, share));
  return [colour[0], colour[1], colour[2], 255 * smoothStep(0, 2.4, down - ridge)];
}

// The shore from `left` to `right` across the drawing, with what grows on it. `fade` lets
// its ends melt into a wider, coarser picture of the same shore behind it.
export function paintShore(random, tile, left, right, scale, step, fade) {
  const top = 530;
  let bottom = 0;
  for (const across of [left, right, 840]) {
    bottom = Math.max(bottom, shoreFootAt(across));
  }
  const picture = openPicture(left, top, right, bottom + 2, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    if (down > shoreFootAt(across) + 1.5) {
      return [66, 50, 50, 0];
    }
    return shoreAt(tile, across, down);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, left, top, right - left, bottom + 2 - top);
  const plants = Math.round((right - left) * 0.42);
  for (let plant = 0; plant < plants; plant += 1) {
    const across = left + random() * (right - left);
    const foot = shoreFootAt(across);
    const tall = stepBetween(RIM_TALL, across);
    // How many points a metre is there.
    const metre = 1 / (SHOT.pointShare * shoreDepthAt(across));
    const bumps = (noiseAt(tile, across * 0.3 + 40, 90) - 0.5) * tall * 0.9;
    const down = foot - tall - bumps + 2 + random() * random() * tall * 0.6;
    const clump = noiseAt(tile, across * 0.36 + 60, 40);
    // The steep dunes are bare sand.
    if (tall > 34 && across > 960 && random() < 0.8) {
      continue;
    }
    const kind = random();
    if (kind < 0.1 && clump > 0.55) {
      addStalk(pen, random, across, down, metre * (0.4 + random() * 0.5));
    } else if (kind < 0.42 && clump < 0.44) {
      addSpike(pen, random, across, down, metre * (0.26 + random() * 0.24), random() * 0.7);
    } else {
      addTuft(pen, random, across, down + 1, metre * (0.1 + random() * 0.14));
    }
  }
  // Reeds where the ground is wet, and a black rock with its foot in the lake.
  for (const reeds of [[930, 0.45], [980, 0.5], [170, 0.4], [1690, 0.5], [1740, 0.55], [-220, 0.5], [2160, 0.6], [-560, 0.6]]) {
    if (reeds[0] > left && reeds[0] < right) {
      const metre = 1 / (SHOT.pointShare * shoreDepthAt(reeds[0]));
      addReeds(pen, random, reeds[0], shoreFootAt(reeds[0]) - 3, metre * reeds[1] * 1.5, -0.62);
    }
  }
  if (left < 1500 && right > 1700) {
    const foot = shoreFootAt(1620);
    fillShape(pen, [[1520, foot], [1552, foot - 13], [1584, foot - 17], [1600, foot - 26], [1618, foot - 24], [1660, foot - 13], [1712, foot - 5], [1730, foot]], "rgb(40, 34, 42)");
    fillShape(pen, [[1584, foot - 17], [1600, foot - 26], [1618, foot - 24], [1640, foot - 17], [1610, foot - 14]], "rgba(128, 104, 104, 0.8)");
  }
  warmBySun(picture, 0.34, 420);
  return finishPicture(picture, fade, "150, 106, 80");
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

// A square of dry ground in light grey: grains, crumbs and short straws lying every way,
// to be coloured sand, straw or earth. It tiles.
export function paintDryGround(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const lumps = noiseAt(tile, column * share * 3 + 40, row * share * 3 + 90);
      const grain = noiseAt(tile, column * share * 8 + 9, row * share * 8);
      const level = 255 * Math.min(1, Math.max(0, 0.6 + 0.4 * (lumps - 0.5) + 0.36 * (grain - 0.5)));
      const spot = (row * size + column) * 4;
      image.data[spot] = level;
      image.data[spot + 1] = level;
      image.data[spot + 2] = level;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const scale = size / 100;
  pen.lineCap = "round";
  for (let straw = 0; straw < 1500; straw += 1) {
    const across = random() * 100;
    const along = random() * 100;
    const turn = random() * 6.283;
    const long = 1 + random() * 3.4;
    let ink = "rgba(255, 255, 255, " + (0.2 + random() * 0.5).toFixed(2) + ")";
    if (random() < 0.45) {
      ink = "rgba(60, 60, 60, " + (0.2 + random() * 0.4).toFixed(2) + ")";
    }
    // Drawn again a tile away, so that it goes on over the edge.
    for (const aside of [-100, 0, 100]) {
      pen.setTransform(scale, 0, 0, scale, aside * scale, 0);
      drawLine(pen, [[across, along], [across + Math.cos(turn) * long, Math.min(99.5, Math.max(0.5, along + Math.sin(turn) * long))]], 0.26 + random() * 0.3, ink);
    }
  }
  return canvas;
}

// The bare earth you stand on: dark ground with roots over it and fallen pink petals,
// which fades away toward its edges.
export function paintRoots(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 2;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size / 2);
  const share = 256 / size;
  for (let row = 0; row < size / 2; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const aside = (column / size - 0.5) * 2;
      const along = (row / size - 0.25) * 4;
      const ragged = (noiseAt(tile, column * share * 1.4, row * share * 1.4 + 30) - 0.5) * 0.7;
      const cover = smoothStep(1, 0.72, Math.sqrt(aside * aside + along * along) + ragged);
      const lumps = noiseAt(tile, column * share * 3 + 40, row * share * 3 + 90);
      const grain = noiseAt(tile, column * share * 9 + 9, row * share * 9);
      const tone = 0.5 + 0.7 * lumps + 0.5 * (grain - 0.5);
      const spot = (row * size + column) * 4;
      image.data[spot] = 104 * tone;
      image.data[spot + 1] = 78 * tone;
      image.data[spot + 2] = 72 * tone;
      image.data[spot + 3] = 255 * Math.max(0.08, cover);
    }
  }
  pen.putImageData(image, 0, 0);
  const scale = size / 100;
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.globalCompositeOperation = "source-atop";
  pen.lineCap = "round";
  for (let root = 0; root < 34; root += 1) {
    const points = [[50 + (random() - 0.5) * 84, random() * 50]];
    let heading = random() * 6.283;
    for (let step = 0; step < 12; step += 1) {
      const last = points[points.length - 1];
      heading += (random() - 0.5) * 0.9;
      points.push([last[0] + Math.cos(heading) * 2.2, last[1] + Math.sin(heading) * 2.2]);
    }
    const wide = 0.18 + random() * 0.4;
    drawLine(pen, points.map((point) => { return [point[0] + 0.12, point[1] - 0.16]; }), wide * 1.3, "rgba(38, 24, 28, 0.6)");
    drawLine(pen, points, wide, "rgba(132, 82, 70, 0.95)");
    drawLine(pen, points.map((point) => { return [point[0] - wide * 0.1, point[1] + wide * 0.2]; }), wide * 0.3, "rgba(214, 154, 124, 0.7)");
  }
  // Petals lie in drifts.
  for (let petal = 0; petal < 1500; petal += 1) {
    const across = random() * 100;
    const along = random() * 50;
    if (noiseAt(tile, across * 5 + 11, along * 5 + 60) < 0.42 + random() * 0.24) {
      continue;
    }
    const turn = random() * 3.1;
    const long = 0.24 + random() * 0.26;
    pen.fillStyle = "rgba(40, 24, 30, 0.45)";
    pen.beginPath();
    pen.ellipse(across + 0.1, along - 0.12, long, long * 0.5, turn, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = inkOf(blend([196, 128, 140], [248, 212, 206], random()), 1);
    pen.beginPath();
    pen.ellipse(across, along, long, long * 0.45, turn, 0, Math.PI * 2);
    pen.fill();
  }
  return canvas;
}

// How many kinds of plant the cards show.
export const PLANT_KINDS = 2;

// The pictures on the cards of plants near to, side by side: pink spikes and dry stalks.
export function paintPlants(random, size) {
  const picture = openPicture(0, 0, 100 * PLANT_KINDS, 100, size / 100);
  const { pen, canvas } = picture;
  pen.lineCap = "round";
  for (let spike = 0; spike < 5; spike += 1) {
    addSpike(pen, random, 16 + spike * 17 + (random() - 0.5) * 8, 100, 48 + random() * 48, random() * 0.35);
  }
  for (let stalk = 0; stalk < 6; stalk += 1) {
    addStalk(pen, random, 150 + (random() - 0.5) * 56, 100, 46 + random() * 46);
  }
  // Under the edges, so that they do not blend into black.
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(196, 138, 62, 0.1)";
  pen.fillRect(0, 0, 100 * PLANT_KINDS, 100);
  return canvas;
}

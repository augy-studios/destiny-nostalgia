// Fishing: the cave painted for the Sunken Lair (see ponds/sunken-lair.js): the daylight
// outside, the misty wall across the lake, the dark rock round the hole in the roof, the
// vines that hang from it, the big boulder and the wet rocks along the shore.
//
// Everything is in the places of one drawing of the real view, 1680 by 945 points, which
// goes on past its edges for wide and tall windows. Colours are written as they should
// look on the screen (see scene-paintings.js).

import { blend, inkOf, layeredLight, rockColour, spotShare } from "../scene-cave.js";
import { fillShape, finishPicture, openPicture, paintSoftly, waterDepthAt } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { addHut, addPole, addRail, addSacks, addSail, paintArea } from "./sunken-lair-things.js";

// The middle of the view across the drawing, its horizon, and how much of a metre one
// of its points is, one metre out.
export const SHOT = { middle: 760, seaLine: 790, pointShare: 0.00065 };

// The colour of the mist, under the edges of the pictures that stand far out in it (the
// rest use a colour of their own).
export const VEIL_COLOUR = "70, 82, 116";
// The mist over the lake.
const MIST = [80, 92, 128];

/* ------------------------------------------------------------------ */
/* Daylight                                                             */
/* ------------------------------------------------------------------ */

// The bright sky outside, seen through the hole in the roof.
export function paintDaylight(tile, step) {
  const picture = openPicture(-3000, -800, 4500, 900, 0.14);
  const soft = paintSoftly(picture, step, (across, down) => {
    const cloud = noiseAt(tile, across * 0.3, down * 0.5);
    const colour = blend([214, 214, 224], [250, 246, 242], smoothStep(0.25, 0.7, cloud) * 0.6 + 0.4 * spotShare([960, 260, 420, 420], across, down));
    return [colour[0], colour[1], colour[2], 255];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  return picture;
}

/* ------------------------------------------------------------------ */
/* Across the lake                                                      */
/* ------------------------------------------------------------------ */

// The top of the far wall by how far across the drawing: over it is daylight.
const FAR_TOP = [[-3000, 100], [200, 190], [318, 236], [352, 262], [398, 288], [430, 330], [520, 352], [900, 346], [958, 338], [1040, 326], [1078, 250], [1120, 190], [1240, 120], [1700, 60], [4500, 0]];
// The left edge of the lit rock column on its right, by how far down.
const COLUMN_LEFT = [[200, 1046], [330, 1050], [380, 1092], [450, 1108], [520, 1072], [600, 1068], [660, 1046], [720, 1022], [800, 1000], [860, 985]];

// How far across it is painted: a little past the hole in the dark rock before it on both
// sides, since nothing further shows from anywhere you can stand.
const FAR_WALL = { left: 130, right: 1680 };

// Broad ledges of rock that stick out of it, with the crew's tents on them: [the top by
// how far across, how thick the rock is, how dark it is under it].
const TERRACES = [
  [[[768, 640], [790, 632], [820, 630], [880, 634], [930, 638], [962, 644], [984, 650]], 44, 0.8],
  [[[832, 694], [852, 688], [880, 684], [940, 686], [1000, 684], [1060, 686], [1120, 688]], 50, 0.95],
  [[[432, 612], [462, 610], [500, 608], [548, 610], [572, 614]], 30, 0.65],
];

// How thick the rock of a terrace is at a place: thin at its ends.
function terraceThickAt(tile, terrace, across) {
  const top = terrace[0];
  const inside = Math.min(across - top[0][0], top[top.length - 1][0] - across) + (noiseAt(tile, across * 2.6, 330) - 0.5) * 16;
  return terrace[1] * (0.12 + 0.88 * smoothStep(0, 46, inside));
}

// How far under the top of a terrace a place is, in the drawing's points. Under 0 above it
// and to either side.
function underTerrace(tile, terrace, across, down) {
  const top = terrace[0];
  if (across < top[0][0] || across > top[top.length - 1][0]) {
    return -1;
  }
  // Its top edge is read a little to one side in each layer, so that the layers don't line up.
  const slab = Math.min(top[top.length - 1][0], Math.max(top[0][0], across + (noiseAt(tile, 40, Math.floor(down / 9) * 41) - 0.5) * 30));
  return down - stepBetween(top, slab) - (noiseAt(tile, across * 2.4, 150) - 0.5) * 14 - (noiseAt(tile, across * 9, 60) - 0.5) * 7;
}

// The colour of the terraces at a place: a lit lip, their front, and the hollow under it.
function terraceAt(tile, across, down, lit) {
  let colour = [44, 50, 78];
  for (const terrace of TERRACES) {
    const under = underTerrace(tile, terrace, across, down);
    if (under >= 0) {
      const thick = terraceThickAt(tile, terrace, across);
      // Broken layers, each with a lit edge and shade under it.
      const layer = (under + (noiseAt(tile, across * 1.4, 210) - 0.5) * 14) / 12;
      const share = layer - Math.floor(layer);
      const front = blend([42, 38, 58], [152, 114, 108], Math.min(1, Math.max(0, lit * 0.95 + 0.3 * (0.6 - share))));
      const rough = under + (noiseAt(tile, across * 3, 20) - 0.5) * thick;
      colour = blend(blend([176, 146, 134], front, smoothStep(0, 3, under)), blend([32, 38, 62], [54, 66, 100], smoothStep(thick * 1.2, thick * 2.4, under)), smoothStep(thick * 0.7, thick * 1.1, rough));
    }
  }
  return colour;
}

// How much the terraces cover a place, 0 to 1: their hollows melt into the wall lower down.
function terraceCoverAt(tile, across, down) {
  let cover = 0;
  for (const terrace of TERRACES) {
    const under = underTerrace(tile, terrace, across, down);
    if (under >= 0) {
      const thick = terraceThickAt(tile, terrace, across);
      const top = terrace[0];
      const ends = smoothStep(top[0][0], top[0][0] + 14, across) * smoothStep(top[top.length - 1][0], top[top.length - 1][0] - 14, across);
      cover = Math.max(cover, 0.88 * smoothStep(0, 2, under) * Math.max(smoothStep(thick * 1.3, thick, under), ends * terrace[2] * smoothStep(thick * 4, thick, under)));
    }
  }
  return cover;
}

// The colour of the far wall at a place, with how much of it there is.
function farWallAt(tile, crags, across, down) {
  const top = stepBetween(FAR_TOP, across) + (noiseAt(tile, across * 1.1, 40) - 0.5) * 26;
  if (down < top) {
    return [206, 196, 196, 0];
  }
  const lit = layeredLight(tile, crags, across, down, 0.7, [0.1, 1.2], 0.42);
  // How much mist lies before it: thin high up, thick over the water.
  let mist = 0.4 + 0.3 * smoothStep(420, 700, down);
  let colour = rockColour([34, 36, 56], [148, 118, 116], lit);
  const haze = blend(blend([128, 124, 138], [66, 76, 106], smoothStep(340, 480, down)), MIST, smoothStep(560, 760, down));
  // The cliff outside on the left stands in the sun.
  const outside = smoothStep(430, 330, across) * smoothStep(600, 480, down);
  colour = blend(colour, rockColour([70, 54, 66], [236, 186, 156], lit), outside);
  mist *= 1 - 0.78 * outside;
  // So does the column on the right, high up most of all.
  const edge = stepBetween(COLUMN_LEFT, down) + (noiseAt(tile, 7, down * 1.6) - 0.5) * 40;
  const column = smoothStep(edge - 3, edge + 5, across);
  const sunny = smoothStep(860, 420, down) * smoothStep(1600, 1240, across);
  colour = blend(colour, rockColour(blend([58, 50, 66], [96, 80, 78], sunny), blend([150, 124, 118], [226, 190, 152], sunny), lit), column);
  mist *= 1 - column * 0.66;
  colour = blend(colour, haze, mist);
  colour = blend(colour, terraceAt(tile, across, down, lit), terraceCoverAt(tile, across, down));
  // Daylight falls across it from the upper left in broad shafts.
  const slant = across - (down - 300) * 0.34;
  const beam = smoothStep(940, 1010, slant) * smoothStep(1260, 1090, slant) * (0.7 + 0.5 * noiseAt(tile, slant * 0.7, 20));
  colour = blend(colour, [214, 198, 186], 0.46 * beam * smoothStep(900, 420, down));
  // Pale mist right on the water.
  colour = blend(colour, [96, 108, 146], 0.6 * smoothStep(770, 824, down));
  return [colour[0], colour[1], colour[2], 255 * smoothStep(top, top + 3, down)];
}

// One slim waterfall: threads of water that fall at their own speeds, ragged at the edges,
// and spread a little lower down. `fall` holds its middle `across`, its `top` and `foot`, how
// far it reaches to each side at its top (`from`) and at its foot (`to`), and its `colour`.
function addFall(picture, tile, step, fall) {
  const { across: middle, top, foot, from, to, colour } = fall;
  const area = { left: middle - to * 2.2, top, right: middle + to * 2.2, bottom: foot };
  paintArea(picture, area, step, (across, down) => {
    const share = (down - top) / (foot - top);
    const wide = from + (to - from) * share + (noiseAt(tile, 12, down * 0.9) - 0.5) * 2.4;
    const aside = (across - middle - (noiseAt(tile, 90, down * 0.4) - 0.5) * 3) / wide;
    const thread = noiseAt(tile, across * 11 + 40, down * 0.36 + middle);
    const clot = noiseAt(tile, across * 4, down * 1.1 + 70);
    const edge = smoothStep(1, 0.35, Math.abs(aside) + (thread - 0.5) * 0.9);
    const shown = blend(blend(colour, [92, 88, 112], 0.6), [246, 230, 226], Math.min(1, Math.max(0, 0.2 + (thread - 0.3) * 1.2 + (clot - 0.5) * 0.5)));
    return [shown[0], shown[1], shown[2], 255 * edge * (0.68 + 0.3 * thread) * smoothStep(0, 0.05, share)];
  });
}

// A broken boulder, wet and lit from above: its middle, its foot, and its size.
function addBoulder(picture, tile, crags, step, across, foot, half, tall) {
  const area = { left: across - half - 2, top: foot - tall - 4, right: across + half + 2, bottom: foot + 8 };
  paintArea(picture, area, step, (right, down) => {
    const aside = (right - across) / half;
    const edge = foot - tall * Math.sqrt(Math.max(0, 1 - aside * aside)) * (0.72 + 0.5 * noiseAt(tile, right * 2.6, across));
    const lit = layeredLight(tile, crags, right * 2, down * 2, 0.6, [0.1, 0.6], 0.5);
    const up = smoothStep(foot, foot - tall, down);
    const colour = blend(blend([46, 46, 70], [178, 150, 146], lit * (0.4 + 0.6 * up)), MIST, 0.34 + 0.3 * (1 - up));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(edge, edge + 1.2, down) * smoothStep(1, 0.95, Math.abs(aside))];
  });
}

// The wall across the lake, with its falls, ledges and tents. `step` is how coarse its
// soft colours are.
export function paintFarWall(random, tile, crags, scale, step) {
  const picture = openPicture(FAR_WALL.left, 60, FAR_WALL.right, 824, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    return farWallAt(tile, crags, across, down);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  // The tents, huts and stores on its terraces, pale in the mist.
  const fine = step * 0.4;
  const cloth = { dark: [84, 70, 118], light: [168, 140, 196], under: [196, 160, 206], through: 0.4, sag: 0.24 };
  const steel = { dark: [82, 78, 100], light: [186, 164, 160], seams: 0.3, panels: 3, bands: [0.02], sun: [0.5, 0.56, 0.36], wall: 0.4 };
  pen.lineCap = "round";
  for (const hut of [[1024, 686, 24, 34], [1046, 688, 14, 20], [812, 634, 20, 26], [508, 612, 18, 24]]) {
    addHut(picture, tile, fine, Object.assign({ across: hut[0], foot: hut[1], wide: hut[2], tall: hut[3] }, steel));
  }
  for (const pole of [[850, 636, 612], [886, 636, 618], [960, 686, 650], [1010, 686, 664], [478, 612, 590], [530, 612, 594]]) {
    addPole(pen, [pole[0], pole[1]], [pole[0], pole[2]], 1.4, [70, 62, 84], [164, 140, 146]);
  }
  addSail(pen, tile, random, [858, 608], [[820, 624], [856, 626], [902, 630]], cloth);
  addSail(pen, tile, random, [972, 646], [[934, 668], [972, 666], [1022, 670]], cloth);
  addSail(pen, tile, random, [502, 584], [[470, 602], [504, 600], [540, 604]], cloth);
  for (const heap of [[876, 637, 22, 7], [916, 640, 18, 6], [948, 688, 24, 8], [986, 686, 20, 7], [556, 614, 14, 5]]) {
    addSacks(pen, random, heap[0], heap[1], heap[2], heap[3], [62, 56, 78], [158, 134, 138]);
  }
  addRail(pen, [784, 806, 828, 850, 872, 894, 916, 938].map((across) => {
    return [across, stepBetween(TERRACES[0][0], across) + 4];
  }), 6, [66, 60, 82], [160, 138, 144]);
  // The high fall comes out of a shadow in the rock.
  const cleft = pen.createRadialGradient(1012, 516, 3, 1012, 516, 40);
  cleft.addColorStop(0, "rgba(46, 42, 58, 0.75)");
  cleft.addColorStop(1, "rgba(46, 42, 58, 0)");
  pen.fillStyle = cleft;
  pen.fillRect(972, 476, 80, 80);
  addFall(picture, tile, fine, { across: 1012, top: 512, foot: 684, from: 6, to: 8, colour: [186, 166, 172] });
  addFall(picture, tile, fine, { across: 889, top: 684, foot: 800, from: 9, to: 12, colour: [196, 164, 164] });
  // Boulders where the low one lands, in its spray.
  for (const rock of [[836, 814, 24, 12], [862, 808, 30, 24], [914, 808, 34, 30], [944, 813, 26, 18], [888, 816, 24, 14], [974, 816, 20, 9]]) {
    addBoulder(picture, tile, crags, fine, rock[0], rock[1], rock[2], rock[3]);
  }
  const spray = pen.createRadialGradient(890, 798, 2, 890, 798, 44);
  spray.addColorStop(0, "rgba(206, 194, 212, 0.75)");
  spray.addColorStop(1, "rgba(150, 156, 190, 0)");
  pen.fillStyle = spray;
  pen.fillRect(840, 750, 100, 74);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The dark rock round it all                                           */
/* ------------------------------------------------------------------ */

// The hole you see the daylight and the lake through, round to its foot in the water.
const HOLE = [[232, 860], [226, 800], [250, 700], [276, 610], [300, 545], [308, 470], [320, 420], [303, 385], [320, 312], [356, 236], [386, 206], [414, 192], [421, 160], [480, 149], [512, 146], [548, 128], [580, 108], [640, 95], [702, 92], [724, 77], [792, 70], [812, 90], [838, 112], [880, 146], [906, 186], [958, 208], [990, 200], [1024, 212],
  [1062, 216], [1108, 252], [1172, 330], [1226, 430], [1310, 486], [1420, 540], [1492, 610], [1540, 700], [1560, 790], [1566, 860]];

// Light on the dark rock: [across, down, reach across, reach down], its colour, and how
// strong it is.
const WALL_LIGHTS = [
  [[930, 96, 190, 160], [196, 170, 150], 1.0], [[1010, 40, 120, 90], [226, 178, 150], 0.7], [[1130, 210, 190, 130], [150, 146, 104], 0.6],
  [[-150, 330, 620, 440], [98, 74, 76], 0.75], [[1950, 420, 620, 440], [120, 88, 74], 0.75],
  [[1560, 640, 420, 330], [176, 126, 90], 0.9], [[1400, 440, 260, 160], [104, 108, 60], 0.5], [[300, 380, 120, 240], [92, 74, 82], 0.7],
  [[150, 660, 420, 240], [86, 54, 74], 0.8], [[-560, 700, 460, 230], [104, 62, 74], 0.7], [[2300, 720, 520, 300], [110, 84, 78], 0.7], [[-1700, 760, 700, 300], [70, 66, 92], 0.6], [[3300, 760, 700, 320], [74, 70, 94], 0.6],
];

// The colour of the dark rock at a place. `bend` is how far aside its bulges are pushed, so
// that none of them stands in a straight line.
function darkRockAt(tile, crags, across, down, bend) {
  const lit = layeredLight(tile, crags, across + bend, down, 2.2, [1.25, 0.4], 0.24);
  // The roof is nearly black, and the walls a little blue with mist lower down.
  const low = smoothStep(120, 760, down);
  let shade = blend([10, 9, 13], [22, 20, 32], low);
  let light = blend([44, 32, 31], [78, 54, 55], low);
  for (const spot of WALL_LIGHTS) {
    const share = spotShare(spot[0], across, down) * spot[2];
    if (share > 0) {
      light = blend(light, spot[1], Math.min(1, share));
      shade = blend(shade, [spot[1][0] * 0.26, spot[1][1] * 0.24, spot[1][2] * 0.32], Math.min(1, share));
    }
  }
  const colour = rockColour(shade, light, lit);
  // Daylight hangs in the air at the upper right of the hole.
  const glare = 0.55 * spotShare([930, 130, 230, 170], across, down) + 0.3 * spotShare([1090, 330, 300, 330], across, down);
  return blend(blend(colour, [188, 172, 162], glare), [50, 58, 88], 0.42 * smoothStep(660, 850, down));
}

// Cuts the hole out of the rock, with a rough edge.
function cutHole(pen, tile) {
  pen.save();
  pen.globalCompositeOperation = "destination-out";
  pen.beginPath();
  for (let index = 0; index < HOLE.length - 1; index += 1) {
    const from = HOLE[index];
    const to = HOLE[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const steps = Math.ceil(long / 5);
    for (let step = 0; step < steps; step += 1) {
      const across = from[0] + ((to[0] - from[0]) * step) / steps;
      const down = from[1] + ((to[1] - from[1]) * step) / steps;
      const rough = (noiseAt(tile, across * 1.7 + 30, down * 1.7) - 0.5) * 22;
      pen.lineTo(across + rough * ((to[1] - from[1]) / long), down - rough * ((to[0] - from[0]) / long));
    }
  }
  pen.lineTo(1566, 1000);
  pen.lineTo(232, 1000);
  pen.closePath();
  pen.fill();
  pen.restore();
}

// The dark rock from `left` to `right` across the drawing. `fade` lets its ends melt into
// a wider, coarser picture of the same rock behind it.
export function paintDarkRock(tile, crags, left, right, scale, step, fade) {
  const picture = openPicture(left, -620, right, 853, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    // Nothing shows in the middle of the hole.
    if (across > 400 && across < 1040 && down > 270) {
      return [24, 24, 38, 255];
    }
    const bend = (noiseAt(tile, 20, down * 0.26) - 0.5) * 90;
    const colour = darkRockAt(tile, crags, across, down, bend);
    return [colour[0], colour[1], colour[2], 255];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, left, -620, right - left, 1473);
  cutHole(pen, tile);
  return finishPicture(picture, fade, "24, 24, 38");
}

/* ------------------------------------------------------------------ */
/* Vines                                                                */
/* ------------------------------------------------------------------ */

// The upper edge of the curtain of vines, and how far down its tips reach.
const VINE_TOP = [[958, 66], [990, 120], [1016, 172], [1060, 196], [1096, 212], [1128, 256], [1180, 312], [1226, 384], [1290, 402], [1350, 420], [1420, 470], [1456, 512], [1464, 552]];
const VINE_FOOT = [[958, 96], [990, 176], [1020, 226], [1048, 330], [1064, 372], [1078, 250], [1100, 262], [1128, 312], [1170, 372], [1196, 440], [1210, 530], [1244, 534], [1270, 590], [1296, 618], [1330, 628], [1366, 664], [1396, 712], [1422, 786], [1438, 826], [1454, 650], [1464, 566]];

// One hanging strand of leaves from a place, `long` points long, brightest in the sun.
function addStrand(pen, random, across, top, long, sun, size) {
  let sway = 0;
  for (let along = 0; along < long; along += size * 0.8) {
    const share = along / long;
    sway += (random() - 0.5) * size * 0.34;
    const wide = size * (1.15 - share * 0.75);
    const light = Math.min(1, Math.max(0, sun * (0.55 + random() * 0.75)));
    pen.fillStyle = inkOf(blend(blend([30, 40, 32], [104, 122, 50], Math.min(1, light * 1.7)), [180, 190, 104], Math.max(0, light - 0.55) * 2), 0.95);
    pen.beginPath();
    pen.ellipse(across + sway + (random() - 0.5) * wide * 1.6, top + along, wide * (0.4 + random() * 0.4), wide * (0.3 + random() * 0.4), random() * 3.1, 0, Math.PI * 2);
    pen.fill();
  }
}

// The curtain of vines on the right, with the long thin ones that hang from it.
export function paintVines(random, tile, scale) {
  const picture = openPicture(930, 40, 1500, 912, scale);
  const { pen } = picture;
  for (let strand = 0; strand < 1700; strand += 1) {
    const across = 958 + random() * 506;
    const top = stepBetween(VINE_TOP, across);
    const foot = stepBetween(VINE_FOOT, across) + (random() - 0.5) * 44;
    const from = top + random() * random() * (foot - top) * 0.9 - 6;
    // Broad slanting shadows lie across them.
    const slant = across + (from - 300) * 0.5;
    const shadow = smoothStep(0.28, 0.46, noiseAt(tile, slant * 0.95, 60 + from * 0.12));
    const sun = (0.24 + 0.76 * shadow) * (0.7 + 0.3 * smoothStep(200, 420, from));
    addStrand(pen, random, across, from, Math.min(foot - from, 26 + random() * 76), sun, 4.4);
  }
  // Long thin ones.
  for (const vine of [[1062, 330, 500, 0.35], [1066, 360, 466, 0.2], [1310, 600, 660, 0.7], [1390, 640, 712, 0.75], [1431, 580, 834, 0.7], [1437, 610, 800, 0.6], [1425, 560, 772, 0.6]]) {
    for (let copy = 0; copy < 4; copy += 1) {
      addStrand(pen, random, vine[0] + copy * 1.4 + ((vine[2] - vine[1]) * 0.06 * copy) / 4, vine[1] + random() * 40, (vine[2] - vine[1]) * (0.6 + 0.3 * random()), vine[3], 2.6);
    }
  }
  return finishPicture(picture, 0, "60, 66, 50");
}

/* ------------------------------------------------------------------ */
/* The boulder                                                          */
/* ------------------------------------------------------------------ */

// The outline of the boulder, by places in the drawing.
const BOULDER = [[1384, 918], [1364, 880], [1336, 850], [1310, 806], [1292, 752], [1296, 706], [1318, 664], [1336, 632], [1378, 620], [1440, 632], [1468, 604], [1504, 578], [1548, 574], [1604, 596], [1660, 634], [1700, 672], [1714, 716], [1752, 724], [1798, 758], [1816, 812], [1858, 838], [1890, 918]];

// The deep creases between its bulges, by how far down: [down, across] all along each.
const CREASES = [
  [[600, 1372], [660, 1352], [740, 1336], [820, 1356], [912, 1398]],
  [[590, 1476], [650, 1452], [720, 1440], [800, 1462], [912, 1512]],
  [[570, 1590], [660, 1566], [740, 1572], [820, 1610], [912, 1668]],
];

// How a crease changes the light at a place: up to 0.7 brighter on the bulge to its left,
// down to -1 in the crease itself.
function creaseAt(tile, across, down) {
  let change = 0;
  for (const crease of CREASES) {
    const aside = across - stepBetween(crease, down) - (noiseAt(tile, 30 + crease[0][1], down * 1.4) - 0.5) * 34;
    change += 0.7 * smoothStep(-62, -8, aside) * smoothStep(0, -8, aside) - smoothStep(-5, 1, aside) * smoothStep(26, 3, aside);
  }
  return change;
}

// How much sun falls on it at a place: most on its upper left. The rest is in shade, wet
// at its foot.
function boulderSun(across, down) {
  return Math.min(1, smoothStep(330, 40, Math.hypot((across - 1390) * 0.9, down - 660)) * smoothStep(880, 760, down + (across - 1330) * 0.1) + 0.5 * spotShare([1540, 600, 110, 70], across, down));
}

// The big sunlit boulder at the water on the right. `step` is how coarse its soft
// colours are.
export function paintBoulder(tile, crags, scale, step) {
  const picture = openPicture(1280, 560, 1900, 912, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    const crease = creaseAt(tile, across, down);
    const hard = 0.5 - 0.2 * smoothStep(1500, 1620, across);
    const lit = Math.min(1, Math.max(0, layeredLight(tile, crags, across, down, 0.8, [0.2, 0.55], hard) + 0.25 * crease));
    const sun = boulderSun(across, down);
    let colour = rockColour(blend([34, 26, 34], [128, 82, 68], sun), blend([112, 78, 66], [255, 222, 186], sun), lit);
    colour = blend(colour, [48, 54, 82], 0.55 * smoothStep(820, 912, down));
    return [colour[0], colour[1], colour[2], 255];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  pen.save();
  pen.globalCompositeOperation = "destination-in";
  const outline = [];
  for (let index = 0; index < BOULDER.length; index += 1) {
    const from = BOULDER[index];
    const to = BOULDER[(index + 1) % BOULDER.length];
    for (let part = 0; part < 9; part += 1) {
      const across = from[0] + ((to[0] - from[0]) * part) / 9;
      const down = from[1] + ((to[1] - from[1]) * part) / 9;
      outline.push([across + (noiseAt(tile, across * 2, down * 2) - 0.5) * 13, down + (noiseAt(tile, across * 2 + 80, down * 2) - 0.5) * 13]);
    }
  }
  fillShape(pen, outline, "rgb(0, 0, 0)");
  pen.restore();
  return finishPicture(picture, 0, "80, 64, 68");
}

/* ------------------------------------------------------------------ */
/* The shore                                                            */
/* ------------------------------------------------------------------ */

// Where the lake ends, by how far across the drawing: at the far wall in the middle,
// coming round nearer on both sides.
const SHORE_FOOT = [[-5000, 1430], [-3600, 1430], [-2600, 1330], [-1600, 1215], [-1000, 1095], [-500, 990], [-160, 924], [100, 878], [240, 850], [420, 832], [760, 823], [1200, 832], [1400, 858], [1600, 910], [1800, 948], [2200, 1040], [2700, 1155], [3400, 1290], [4600, 1430], [6600, 1430]];
// How far down the drawing the rock behind the lake ends: the rocks along the shore stand
// at least that high, so that no water shows behind them.
const BACK_FOOT = 816;

// How far down the drawing the lake ends at a place across it. Small coves and points
// break up the sides, but not beside the player, where they would fold the rocks.
export function shoreFootAt(across) {
  const foot = stepBetween(SHORE_FOOT, across);
  const aside = smoothStep(150, -200, across) * smoothStep(-1500, -900, across) + smoothStep(1690, 1880, across) * smoothStep(2750, 2300, across);
  const coves = 0.06 * Math.sin(across * 0.019) + 0.035 * Math.sin(across * 0.031 + 1.3);
  return foot + (foot - SHOT.seaLine) * coves * aside;
}

// How far out (metres) that is.
export function shoreDepthAt(across) {
  return waterDepthAt(SHOT, shoreFootAt(across));
}

// How large (in the drawing's points for one near the player) things on the shore look.
function shoreSizeAt(across) {
  return Math.max(0.3, (shoreFootAt(across) - SHOT.seaLine) / 150);
}

// How long the shore is from the left end to each tenth place across, as it looks from
// close by: rows of [across, length].
function measureShore() {
  const rows = [];
  let shoreLength = 0;
  for (let across = -5000; across <= 6600; across += 10) {
    rows.push([across, shoreLength]);
    shoreLength += 10 / shoreSizeAt(across);
  }
  return rows;
}
const SHORE_LENGTHS = measureShore();

// The same for any place across.
function shoreLengthAt(across) {
  const spot = Math.min(SHORE_LENGTHS.length - 2, Math.max(0, Math.floor((across + 5000) / 10)));
  const from = SHORE_LENGTHS[spot];
  return from[1] + ((SHORE_LENGTHS[spot + 1][1] - from[1]) * (across - from[0])) / 10;
}

// How high the rocks of the shore stand at a place, in the drawing's points.
function shoreRidgeAt(tile, across) {
  const tall = Math.max(0, shoreFootAt(across) - BACK_FOOT);
  const along = shoreLengthAt(across);
  const boulders = Math.abs(noiseAt(tile, along * 0.5 + 40, 90) - 0.5) * 1.5 + 0.16 * noiseAt(tile, along * 1.6, 30);
  // They run out into the lake in low spits, one each side.
  const spit = Math.max(smoothStep(150, -480, across), smoothStep(1690, 2010, across));
  return (tall * (0.95 + boulders) + 6) * (0.05 + 0.95 * spit);
}

// The wet rocks along the shore on both sides, one side at a time.
export function paintShoreRocks(tile, crags, left, right, scale, step) {
  let bottom = 0;
  let top = 860;
  for (let across = left; across <= right; across += 20) {
    bottom = Math.max(bottom, shoreFootAt(across));
    top = Math.min(top, shoreFootAt(across) - shoreRidgeAt(tile, across));
  }
  const picture = openPicture(left, top - 4, right, bottom + 2, scale);
  const soft = paintSoftly(picture, step, (across, down) => {
    const foot = shoreFootAt(across);
    const ridge = foot - shoreRidgeAt(tile, across);
    if (down < ridge || down > foot + 1) {
      return [40, 38, 54, 0];
    }
    const lit = layeredLight(tile, crags, shoreLengthAt(across), (down - foot) / shoreSizeAt(across) + 300, 1.1, [-0.05, 0.3], 0.5);
    const share = (down - ridge) / Math.max(1, foot - ridge);
    // Warm on the left near the camp's lamps, daylit on the right.
    const warm = spotShare([-300, 960, 620, 260], across, down);
    const day = spotShare([2050, 980, 720, 420], across, down);
    const light = blend(blend([66, 56, 64], [132, 82, 74], warm), [150, 114, 94], day);
    let colour = rockColour([20, 18, 28], light, lit * (1 - 0.3 * share));
    // Wet and dark at the water, and paler with mist further out.
    colour = blend(colour, [18, 22, 36], 0.7 * smoothStep(0.8, 0.98, share));
    colour = blend(colour, [58, 66, 98], 0.45 * smoothStep(9, 26, shoreDepthAt(across)));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(ridge, ridge + 2.5, down)];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  return finishPicture(picture, 0, "40, 40, 58");
}

// Fishing: the cave painted for the Sunken Lair (see ponds/sunken-lair.js): the daylight
// outside, the misty wall across the lake, the dark rock round the hole in the roof, the
// vines that hang from it, the big boulder and the wet rocks along the shore.
//
// Everything is in the places of one drawing of the real view, 1680 by 945 points, which
// goes on past its edges for wide and tall windows. Colours are written as they should
// look on the screen (see scene-paintings.js).

import { drawLine, fillShape, finishPicture, openPicture, paintSoftly, waterDepthAt } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the view across the drawing, its horizon, and how much of a metre one
// of its points is, one metre out.
export const SHOT = { middle: 760, seaLine: 790, pointShare: 0.00065 };

// The colour of the mist, under the edges of the pictures that stand far out in it (the
// rest use a colour of their own).
export const VEIL_COLOUR = "70, 82, 116";
// The mist over the lake.
const MIST = [80, 92, 128];

// The colour `share` of the way from one to another ([red, green, blue] each).
export function blend(from, to, share) {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
}

// A colour as the pen takes it, `cover` 0 to 1.
export function inkOf(colour, cover) {
  return "rgba(" + Math.round(colour[0]) + ", " + Math.round(colour[1]) + ", " + Math.round(colour[2]) + ", " + cover.toFixed(3) + ")";
}

/* ------------------------------------------------------------------ */
/* Rock                                                                 */
/* ------------------------------------------------------------------ */

// How far out the rock stands at a place: broad rounded bulges with smaller ones on them.
function bulgeAt(tile, across, down) {
  const bend = noiseAt(tile, across * 0.16 + 30, down * 0.14 + 70) * 40;
  const large = Math.abs(noiseAt(tile, across * 0.3 + bend, down * 0.3 - bend * 0.4) - 0.5);
  const middling = Math.abs(noiseAt(tile, across * 0.8 + 90 + bend * 0.6, down * 0.95) - 0.5);
  return large * 1.5 + middling * 0.7;
}

// The broken edges of the rock's layers at a place: under 0 in the dark gap beneath one,
// over 0 on its lit lip. `gap` is how far apart the layers are.
function layerEdgeAt(tile, across, down, gap) {
  const bend = noiseAt(tile, across * 0.24 + 11, down * 0.24 + 140);
  const layer = (down + across * 0.42 + bend * 90) / gap;
  const share = layer - Math.floor(layer);
  const start = Math.floor(layer) * 37;
  // Each edge runs for a while and stops.
  const run = smoothStep(0.47, 0.62, noiseAt(tile, across * 0.7 + start, 20 + start));
  return run * (0.9 * smoothStep(0.34, 0.06, share) - 1.5 * smoothStep(0.76, 0.98, share));
}

// How lit the rock is at a place, about 0 to 1, by light from the upper right. `size` is
// how large its bulges are.
export function rockLight(tile, across, down, size) {
  const right = across / size;
  const under = down / size;
  const here = bulgeAt(tile, right, under);
  const toward = bulgeAt(tile, right + 4, under - 4);
  const grain = noiseAt(tile, across * 2.6 + down * 1.1, down * 3.7 - across * 0.9) - 0.5;
  const edges = layerEdgeAt(tile, right, under, 15) + 0.7 * layerEdgeAt(tile, right * 1.9 + 60, under * 1.9, 13);
  return Math.min(1, Math.max(0, 0.42 + (here - toward) * 2.3 + (here - 0.32) * 0.5 + edges * 0.2 + grain * 0.32));
}

// The colour of rock that is `lit`, from its shade to its light.
function rockColour(shade, light, lit) {
  return blend(shade, light, lit * lit * (3 - 2 * lit));
}

// How much of a soft round spot there is at a place: 1 in its middle, 0 at its edge.
// `spot` is [across, down, how far it reaches across, how far down].
export function spotShare(spot, across, down) {
  const aside = (across - spot[0]) / spot[2];
  const under = (down - spot[1]) / spot[3];
  return smoothStep(1, 0, Math.sqrt(aside * aside + under * under));
}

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

// Broad ledges of rock that stick out of it, with the crew's tents on them: [the top by
// how far across, how thick the rock is, how dark it is under it].
const TERRACES = [
  [[[770, 660], [784, 638], [820, 632], [880, 634], [930, 640], [962, 652], [976, 676]], 26, 0.75],
  [[[838, 716], [852, 690], [880, 684], [940, 686], [1000, 684], [1060, 688], [1100, 694]], 30, 0.95],
  [[[440, 640], [462, 616], [500, 610], [548, 612], [566, 634]], 18, 0.6],
];

// How far under the top of a terrace a place is, in the drawing's points. Under 0 above it
// and to either side.
function underTerrace(tile, terrace, across, down) {
  const top = terrace[0];
  if (across < top[0][0] || across > top[top.length - 1][0]) {
    return -1;
  }
  return down - stepBetween(top, across) - (noiseAt(tile, across * 2.4, 150) - 0.5) * 18;
}

// The colour of the terraces at a place: a lit lip, their front, and the hollow under it.
function terraceAt(tile, across, down, lit) {
  let colour = [44, 50, 78];
  for (const terrace of TERRACES) {
    const under = underTerrace(tile, terrace, across, down);
    if (under >= 0) {
      const front = blend([50, 48, 72], [140, 112, 112], lit);
      colour = blend(blend([172, 144, 138], front, smoothStep(0, 6, under)), [40, 46, 74], smoothStep(terrace[1] * 0.7, terrace[1] * 1.2, under));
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
      const top = terrace[0];
      const ends = smoothStep(top[0][0], top[0][0] + 14, across) * smoothStep(top[top.length - 1][0], top[top.length - 1][0] - 14, across);
      cover = Math.max(cover, 0.88 * smoothStep(0, 2, under) * Math.max(smoothStep(terrace[1] * 1.3, terrace[1], under), ends * terrace[2] * smoothStep(terrace[1] * 4, terrace[1], under)));
    }
  }
  return cover;
}

// The colour of the far wall at a place, with how much of it there is.
function farWallAt(tile, across, down) {
  const top = stepBetween(FAR_TOP, across) + (noiseAt(tile, across * 1.1, 40) - 0.5) * 26;
  if (down < top) {
    return [206, 196, 196, 0];
  }
  const lit = rockLight(tile, across, down, 1.15);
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

// A tent of purple cloth on a far ledge: the middle of its foot, how far it reaches to
// each side, and how tall it is.
function addFarTent(pen, across, down, wide, tall, cover) {
  fillShape(pen, [[across - wide, down], [across - wide * 0.3, down - tall * 0.8], [across - wide * 0.1, down - tall], [across + wide * 0.2, down - tall * 0.5], [across + wide, down - tall * 0.12], [across + wide * 0.3, down + tall * 0.12]], inkOf([124, 96, 172], cover));
  drawLine(pen, [[across - wide * 0.1, down - tall], [across + wide * 0.2, down - tall * 0.5], [across + wide, down - tall * 0.12]], 1.4, inkOf([206, 178, 224], cover));
}

// One slim waterfall down to `foot`, from `from` to `to` points wide.
function addFall(pen, random, across, top, foot, from, to, colour) {
  for (let thread = 0; thread < 46; thread += 1) {
    const share = random() * 2 - 1;
    const start = top + random() * random() * (foot - top) * 0.5;
    drawLine(pen, [[across + share * from, start], [across + share * (from + to) * 0.5, (start + foot) / 2], [across + share * to, foot - random() * 5]], 0.8 + random() * 1.4, inkOf(blend(colour, [250, 238, 238], random() * 0.6), 0.2 + random() * 0.4));
  }
}

// The wall across the lake, with its falls, ledges and tents. `step` is how coarse its
// soft colours are.
export function paintFarWall(random, tile, scale, step) {
  const picture = openPicture(-1000, 60, 2600, 824, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    return farWallAt(tile, across, down);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  // The tents and a hut on its terraces.
  addFarTent(pen, 842, 626, 34, 17, 0.7);
  addFarTent(pen, 990, 662, 52, 22, 0.75);
  addFarTent(pen, 500, 598, 24, 12, 0.4);
  fillShape(pen, [[1006, 682], [1008, 662], [1018, 652], [1034, 652], [1044, 662], [1046, 684]], "rgba(142, 130, 142, 0.85)");
  // The high fall comes out of a shadow in the rock.
  const cleft = pen.createRadialGradient(1012, 516, 3, 1012, 516, 40);
  cleft.addColorStop(0, "rgba(46, 42, 58, 0.75)");
  cleft.addColorStop(1, "rgba(46, 42, 58, 0)");
  pen.fillStyle = cleft;
  pen.fillRect(972, 476, 80, 80);
  addFall(pen, random, 1012, 516, 684, 4, 8, [176, 160, 172]);
  addFall(pen, random, 889, 690, 798, 8, 11, [186, 156, 164]);
  // Boulders where the low one lands, in its spray.
  for (const rock of [[858, 806, 34, 22], [908, 808, 40, 30], [932, 812, 28, 18], [884, 812, 26, 14], [836, 814, 22, 10]]) {
    const [across, foot, half, tall] = rock;
    fillShape(pen, [[across - half, foot + 10], [across - half * 0.8, foot - tall * 0.5], [across - half * 0.2, foot - tall], [across + half * 0.5, foot - tall * 0.8], [across + half, foot - tall * 0.1], [across + half, foot + 10]], "rgba(92, 90, 118, 0.9)");
    fillShape(pen, [[across - half * 0.5, foot - tall * 0.6], [across - half * 0.2, foot - tall], [across + half * 0.5, foot - tall * 0.8], [across + half * 0.3, foot - tall * 0.3]], "rgba(156, 138, 148, 0.75)");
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

// The colour of the dark rock at a place.
function darkRockAt(tile, across, down) {
  const lit = rockLight(tile, across, down, 1.7);
  // The roof is nearly black, and the walls a little blue with mist lower down.
  const low = smoothStep(120, 760, down);
  let shade = blend([10, 9, 13], [22, 20, 32], low);
  let light = blend([46, 37, 38], [76, 60, 68], low);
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
export function paintDarkRock(tile, left, right, scale, step, fade) {
  const picture = openPicture(left, -620, right, 853, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    const colour = darkRockAt(tile, across, down);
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
const VINE_FOOT = [[958, 96], [990, 176], [1020, 226], [1048, 330], [1064, 372], [1078, 250], [1100, 262], [1128, 312], [1170, 372], [1196, 440], [1210, 530], [1244, 534], [1270, 590], [1296, 618], [1330, 628], [1366, 660], [1398, 696], [1424, 716], [1450, 610], [1464, 570]];

// One hanging strand of leaves from a place, `long` points long, brightest in the sun.
function addStrand(pen, random, across, top, long, sun, size) {
  let sway = 0;
  for (let along = 0; along < long; along += size * 0.8) {
    const share = along / long;
    sway += (random() - 0.5) * size * 0.34;
    const wide = size * (1.15 - share * 0.75);
    const light = Math.min(1, Math.max(0, sun * (0.55 + random() * 0.75)));
    pen.fillStyle = inkOf(blend(blend([30, 40, 32], [104, 122, 50], Math.min(1, light * 1.7)), [186, 200, 112], Math.max(0, light - 0.55) * 2), 0.95);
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
    const shadow = smoothStep(0.36, 0.6, noiseAt(tile, slant * 0.95, 60 + from * 0.12));
    const sun = (0.24 + 0.76 * shadow) * (0.7 + 0.3 * smoothStep(200, 420, from));
    addStrand(pen, random, across, from, Math.min(foot - from, 26 + random() * 76), sun, 4.4);
  }
  // Long thin ones.
  for (const vine of [[1062, 330, 500, 0.35], [1066, 360, 466, 0.2], [1310, 600, 660, 0.7], [1390, 640, 712, 0.75], [1432, 640, 834, 0.8], [1436, 640, 800, 0.7], [1426, 640, 760, 0.6]]) {
    for (let copy = 0; copy < 4; copy += 1) {
      addStrand(pen, random, vine[0] + copy * 1.4 + ((vine[2] - vine[1]) * 0.06 * copy) / 4, vine[1], (vine[2] - vine[1]) * (0.7 + 0.3 * random()), vine[3], 3.4);
    }
  }
  return finishPicture(picture, 0, "60, 66, 50");
}

/* ------------------------------------------------------------------ */
/* The boulder                                                          */
/* ------------------------------------------------------------------ */

// The outline of the boulder, by places in the drawing.
const BOULDER = [[1384, 918], [1364, 880], [1336, 850], [1310, 806], [1292, 752], [1296, 706], [1318, 664], [1336, 632], [1378, 620], [1440, 632], [1468, 604], [1504, 578], [1548, 574], [1604, 596], [1660, 640], [1730, 690], [1800, 744], [1856, 820], [1890, 918]];

// The big sunlit boulder at the water on the right. `step` is how coarse its soft
// colours are.
export function paintBoulder(tile, scale, step) {
  const picture = openPicture(1280, 560, 1900, 912, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    const lit = rockLight(tile, across, down, 1.5);
    // The sun falls on its upper left; the rest is in shade, wet at its foot.
    const sun = smoothStep(330, 40, Math.hypot((across - 1390) * 0.9, down - 660)) * smoothStep(880, 760, down + (across - 1330) * 0.1) + 0.5 * spotShare([1540, 600, 110, 70], across, down);
    let colour = rockColour(blend([34, 26, 34], [128, 82, 68], Math.min(1, sun)), blend([112, 78, 66], [255, 222, 186], Math.min(1, sun)), lit);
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
    for (let step = 0; step < 9; step += 1) {
      const across = from[0] + ((to[0] - from[0]) * step) / 9;
      const down = from[1] + ((to[1] - from[1]) * step) / 9;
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
export function paintShoreRocks(tile, left, right, scale, step) {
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
    const lit = rockLight(tile, shoreLengthAt(across), (down - foot) / shoreSizeAt(across) + 300, 1.1);
    const share = (down - ridge) / Math.max(1, foot - ridge);
    // Warm on the left near the camp's lamps, daylit on the right.
    const warm = spotShare([-300, 960, 620, 260], across, down);
    const day = spotShare([2050, 980, 720, 420], across, down);
    let light = blend(blend([66, 56, 64], [132, 82, 74], warm), [150, 114, 94], day);
    let colour = rockColour([20, 18, 28], light, lit * (1 - 0.3 * share));
    // Wet and dark at the water, with a thin bright line where it laps.
    colour = blend(colour, [18, 22, 36], 0.7 * smoothStep(0.8, 0.98, share));
    colour = blend(colour, [58, 66, 98], 0.45 * smoothStep(9, 26, shoreDepthAt(across)));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(ridge, ridge + 2.5, down)];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  return finishPicture(picture, 0, "40, 40, 58");
}

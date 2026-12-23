// Fishing: the painted cliffs round the Sanctified Mind's lake (see
// ponds/sanctified-mind.js).
//
// They are painted here on canvases, in the places of a drawing 1600 wide and 900
// high: the view across the lake, with the horizon 690 down it. Colours are
// written as they should look on the screen (see scene-paintings.js).

import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { grey, lineOf, noiseAt, paintRock, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the drawing across, its horizon, and how much of a metre one of
// its points is, one metre out.
const DRAWING_MIDDLE = 819;
const SEA_LINE = 690;
const POINT_SHARE = 0.00102;

// Turns a place in the drawing, and how far out it is, into one in the world.
export function placeInShot(across, down, depth) {
  return [(across - DRAWING_MIDDLE) * POINT_SHARE * depth, 1.7 - (down - SEA_LINE) * POINT_SHARE * depth, 0.2 - depth];
}

// The colour of the night haze, under the edges of every picture and over
// whatever is far away.
const VEIL_COLOUR = "30, 56, 56";
const HAZE = [32, 60, 59];

// Bare rock, pale streaks and moss (see paintRock), dark on the left and lit
// green on the right.
const LEFT_COLOURS = { rock: [[13, 30, 30], [58, 98, 88]], pale: [[14, 32, 32], [60, 98, 92]], moss: [[12, 32, 22], [56, 104, 52]] };
const RIGHT_COLOURS = { rock: [[16, 36, 32], [82, 130, 112]], pale: [[24, 46, 42], [110, 158, 144]], moss: [[18, 42, 24], [84, 126, 62]] };

// "rgb(...)" for a colour, `tone` times as bright.
function shade(colour, tone) {
  return "rgb(" + Math.round(colour[0] * tone) + ", " + Math.round(colour[1] * tone) + ", " + Math.round(colour[2] * tone) + ")";
}

// The light on one cliff: long folds that wander down from its top, as if the rock
// had once flowed. `wall` has lineAt(across), from, to and size.
function paintFolds(pen, random, wall) {
  const count = Math.round((wall.to - wall.from) * 0.5);
  for (let fold = 0; fold < count; fold += 1) {
    const start = wall.from + random() * (wall.to - wall.from);
    const line = wall.lineAt(start);
    const from = line - 8 + random() * random() * (720 - line);
    const tall = (60 + random() * 190) * wall.size;
    const lean = (random() - 0.62) * tall * 0.34;
    const wander = (random() - 0.5) * 22;
    const points = [];
    for (let step = 0; step <= 6; step += 1) {
      const share = step / 6;
      points.push([start + lean * share + Math.sin(share * 5 + fold) * wander * share, from + tall * share]);
    }
    const wide = (2 + random() * random() * 17) * wall.size;
    if (random() < 0.5) {
      drawLine(pen, points, wide, "rgba(255, 255, 255, " + (0.05 + random() * 0.13) + ")");
    } else {
      drawLine(pen, points, wide * 0.8, "rgba(0, 0, 0, " + (0.08 + random() * 0.24) + ")");
    }
  }
}

// The rock's big shapes, 0 (a hollow) to 1 (a shoulder that catches the light).
// They hang down the cliff, each leaning a little.
function shoulderAt(tile, across, down) {
  const lean = across + down * 0.22 + 80 * noiseAt(tile, across * 0.4, down * 0.6 + 9);
  const broad = noiseAt(tile, lean * 0.55 + 30, down * 0.42 + 70);
  const ribs = noiseAt(tile, lean * 1.5 + 90, down * 0.5 + 15);
  return smoothStep(0.3, 0.7, broad * 0.55 + ribs * 0.45);
}

// Paints cliffs that stand behind one another, nearest first in `cliffs`. Each has
// its `top` (rows of [across, down]; it is only there between the first and the
// last), and describe(across, below, place, down), which says how the rock looks
// `below` points under its top (see paintRock).
function paintCliffs(picture, scale, tile, random, palette, cliffs) {
  const tops = [];
  const walls = [];
  for (const cliff of cliffs) {
    const from = cliff.top[0][0];
    const to = cliff.top[cliff.top.length - 1][0];
    tops.push(lineOf(picture, scale, (across) => {
      if (across < from || across > to) {
        return 9999;
      }
      return stepBetween(cliff.top, across) + 7 * (noiseAt(tile, across * 1.6, 60) - 0.5) + 5 * (noiseAt(tile, across * 5, 90) - 0.5);
    }));
    // The farthest are painted first.
    walls.unshift({ lineAt: (across) => { return stepBetween(cliff.top, across); }, from: Math.max(from, picture.left), to: Math.min(to, picture.right), size: cliff.size });
  }
  paintRock(picture, scale, tile, palette, (light) => {
    light.fillStyle = grey(0.55);
    light.fillRect(picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
    light.lineCap = "round";
    for (const wall of walls) {
      paintFolds(light, random, wall);
    }
  }, (across, down, place) => {
    for (let index = 0; index < cliffs.length; index += 1) {
      const below = down - tops[index](across);
      if (below > -1) {
        place.hazeRed = HAZE[0];
        place.hazeGreen = HAZE[1];
        place.hazeBlue = HAZE[2];
        place.pale = 0;
        cliffs[index].describe(across, below, place, down);
        // Its shoulders are lit and mossy, and the hollows between them dark.
        const shoulder = shoulderAt(tile, across, down);
        place.light *= 0.36 + 1.25 * shoulder;
        place.moss += 0.3 * (shoulder - 0.4);
        // The mist on the milk hides every foot.
        place.haze = Math.min(0.96, place.haze + 0.5 * smoothStep(610, 690, down));
        return smoothStep(-1, 1, below);
      }
    }
    return 0;
  });
}

// A block of pale ruined stone inside [left, top, right, bottom], lit on its left.
function paintRuin(pen, random, box, tone) {
  const [left, top, right, bottom] = box;
  const wide = right - left;
  const lit = [92, 138, 142];
  fillShape(pen, [[left, bottom], [left + wide * 0.04, top + 4], [left + wide * 0.4, top], [right, top + 7], [right - 2, bottom]], shade(lit, tone * 0.62));
  fillShape(pen, [[left, bottom], [left + wide * 0.04, top + 4], [left + wide * 0.4, top], [left + wide * 0.34, bottom]], shade(lit, tone));
  for (let mark = 0; mark < wide * 1.1; mark += 1) {
    const across = left + random() * wide;
    const down = top + 8 + random() * (bottom - top - 10);
    pen.fillStyle = shade(lit, tone * (0.3 + random() * 0.65));
    pen.fillRect(across, down, 1 + random() * 5, 1 + random() * 4);
  }
}

// A tree of pale blue blossom: thin dark limbs under loose sprays of flowers.
function paintBlossomTree(pen, random, tree) {
  const [across, down, reach, tone] = tree;
  for (let limb = 0; limb < 6; limb += 1) {
    const lean = (random() - 0.5) * reach * 1.6;
    drawLine(pen, [[across, down + reach * 0.9], [across + lean * 0.3, down + reach * 0.3], [across + lean, down - random() * reach * 0.4]], 1.4, "#0c1a1c");
  }
  for (let spray = 0; spray < 8; spray += 1) {
    const middle = across + (random() + random() - 1) * reach * 1.1;
    const level = down + (random() - 0.6) * reach * 0.75;
    for (let flower = 0; flower < 26; flower += 1) {
      pen.fillStyle = shade([128, 150, 190], tone * (0.35 + random() * 0.8));
      pen.fillRect(middle + (random() + random() - 1) * reach * 0.42, level + (random() + random() - 1) * reach * 0.16, 1 + random() * 1.8, 1 + random() * 1.4);
    }
  }
}

// A splinter of bare rock standing on `foot`.
function paintSpike(pen, across, top, foot, wide, tone) {
  fillShape(pen, [[across - wide, foot], [across - wide * 0.55, (top + foot) / 2], [across - wide * 0.1, top], [across + wide * 0.4, top + (foot - top) * 0.35], [across + wide, foot]], shade([30, 56, 52], tone));
  fillShape(pen, [[across - wide * 0.1, top], [across - wide * 0.55, (top + foot) / 2], [across - wide, foot], [across - wide * 0.3, foot]], shade([42, 74, 68], tone));
}

// The dark cliffs on the left, with ruins and blossom trees on their terraces, and
// the low far ridge behind the middle of the lake.
export function paintLeftCliffs(random, scale, tile) {
  const picture = openPicture(-1500, 200, 1090, 720, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // The far cliffs: the ridge at the back and the long wall under it.
  paintCliffs(picture, scale, tile, random, LEFT_COLOURS, [
    { top: [[142, 455], [150, 470], [165, 486], [186, 500], [207, 560], [214, 720]], size: 0.6, describe: (across, below, place) => {
      place.light = 0.86 - 0.4 * smoothStep(150, 200, across);
      place.moss = 0.44;
      place.haze = 0.2;
    } },
    { top: [[-1500, 420], [-1150, 350], [-800, 372], [-520, 330], [-300, 430], [-90, 462], [0, 482], [57, 485], [119, 499], [230, 540]], size: 0.8, describe: (across, below, place) => {
      place.light = 0.95 * (1 - 0.45 * smoothStep(20, 190, below));
      place.moss = 0.40 + 0.18 * smoothStep(40, 0, below);
      place.haze = 0.22;
    } },
    { top: [[-1500, 300], [-1100, 262], [-760, 300], [-420, 288], [-160, 346], [0, 387], [28, 398], [51, 418], [85, 435], [142, 455], [227, 478], [300, 540]], size: 0.9, describe: (across, below, place) => {
      place.light = 0.34;
      place.moss = 0;
      place.haze = 0.3;
    } },
    { top: [[560, 540], [602, 552], [682, 569], [733, 561], [800, 577], [880, 592], [925, 602], [975, 607], [1012, 622], [1050, 650], [1085, 690]], size: 0.6, describe: (across, below, place) => {
      place.light = 0.4;
      place.moss = 0;
      place.haze = 0.62 + 0.2 * smoothStep(700, 900, across);
    } },
  ]);
  for (const tree of [[40, 598, 30, 0.6], [92, 590, 24, 0.7], [165, 577, 28, 0.62], [-240, 560, 40, 0.6], [-620, 540, 44, 0.6]]) {
    paintBlossomTree(pen, random, tree);
  }
  paintRuin(pen, random, [-10, 612, 104, 640], 0.7);
  // The two great domed cliffs nearer the middle.
  const near = openPicture(180, 410, 700, 720, scale);
  paintCliffs(near, scale, tile, random, LEFT_COLOURS, [
    { top: [[414, 700], [428, 650], [446, 632], [470, 620], [492, 622], [510, 640], [530, 688], [534, 700]], size: 0.45, describe: (across, below, place) => {
      place.light = 1.4 - 0.35 * smoothStep(460, 530, across);
      place.moss = 0.60;
      place.haze = 0.05;
    } },
    { top: [[196, 640], [207, 520], [222, 498], [239, 475], [262, 446], [289, 431], [296, 449], [335, 452], [372, 460], [398, 472], [426, 484], [437, 515], [440, 625], [444, 720]], size: 0.8, describe: (across, below, place) => {
      place.light = (1.5 - 0.55 * smoothStep(250, 420, across)) * (1 - 0.35 * smoothStep(30, 200, below));
      place.moss = 0.38 + 0.36 * smoothStep(20, 0, below) * smoothStep(330, 250, across);
      place.haze = 0.14 + 0.24 * smoothStep(240, 440, across);
    } },
    { top: [[470, 640], [477, 520], [490, 503], [506, 497], [517, 512], [546, 514], [574, 523], [600, 538], [610, 560], [616, 600], [624, 700]], size: 0.7, describe: (across, below, place) => {
      place.light = 1.1 - 0.25 * smoothStep(500, 610, across);
      place.moss = 0.34 + 0.4 * smoothStep(14, 0, below);
      place.haze = 0.36 + 0.24 * smoothStep(480, 620, across);
    } },
  ]);
  pen.drawImage(near.canvas, near.left, near.top, near.right - near.left, near.bottom - near.top);
  // The dark cleft between them, the ruins in it and the trees above.
  paintSpike(pen, 456, 496, 690, 26, 0.72);
  paintRuin(pen, random, [366, 572, 443, 682], 0.86);
  paintRuin(pen, random, [468, 584, 488, 626], 0.95);
  paintRuin(pen, random, [512, 634, 562, 684], 0.6);
  for (const tree of [[449, 515, 30, 0.9], [496, 541, 20, 0.7], [418, 562, 22, 0.75], [330, 560, 16, 0.5]]) {
    paintBlossomTree(pen, random, tree);
  }
  // Small rocks and spikes along the far shore.
  for (let spike = 0; spike < 46; spike += 1) {
    const across = 610 + random() * 460;
    const high = 5 + random() * random() * 34;
    paintSpike(pen, across, 692 - high, 696, 2 + high * 0.24, 0.8);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The huge mossy cliff on the right, and the long wall that runs out from behind it
// to a row of splinters.
export function paintRightCliff(random, scale, tile) {
  const picture = openPicture(1030, 130, 3150, 720, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // The bulges on the front of the great cliff, mossy on top and dark under their
  // chins: how the rock looks on one that is `tone` bright.
  function bulge(tone) {
    return (across, below, place) => {
      place.light = tone * (1 - 0.5 * smoothStep(60, 230, below));
      place.moss = 0.5 + 0.42 * smoothStep(74, 0, below);
      place.haze = 0.05 + 0.18 * smoothStep(1700, 2600, across);
    };
  }
  paintCliffs(picture, scale, tile, random, RIGHT_COLOURS, [
    { top: [[1274, 700], [1279, 520], [1296, 468], [1322, 446], [1350, 452], [1374, 490], [1388, 560], [1396, 700]], size: 0.8, describe: bulge(1.7) },
    { top: [[1470, 700], [1484, 590], [1520, 540], [1580, 522], [1640, 536], [1700, 516], [1790, 540], [1840, 700]], size: 0.8, describe: bulge(1.2) },
    { top: [[1392, 700], [1402, 520], [1430, 462], [1480, 436], [1530, 446], [1590, 420], [1680, 432], [1760, 410], [1850, 450], [1960, 700]], size: 0.9, describe: bulge(1.25) },
    { top: [[1326, 700], [1334, 460], [1352, 392], [1392, 350], [1450, 334], [1520, 352], [1600, 322], [1720, 330], [1840, 300], [2000, 350], [2160, 330], [2400, 420], [2700, 380], [3150, 460]], size: 1, describe: bulge(1.4) },
    { top: [[1270, 700], [1275, 539], [1275, 480], [1289, 453], [1318, 434], [1322, 400], [1327, 376], [1340, 356], [1350, 326], [1368, 309], [1385, 276], [1437, 266], [1514, 255], [1576, 252], [1640, 262], [1760, 232], [1900, 226], [2060, 268], [2240, 236], [2460, 300], [2700, 262], [3150, 330]], size: 1, describe: (across, below, place, down) => {
      // Broad shelves of moss, thickest on the lit left shoulder.
      const shelf = Math.pow(0.5 + 0.5 * Math.sin(down * 0.062 + Math.sin(across * 0.013) * 1.9 + across * 0.004), 3);
      place.light = 1.36 - 0.4 * smoothStep(1300, 1560, across) * smoothStep(20, 160, below) - 0.34 * smoothStep(560, 680, down);
      place.moss = 0.6 + 0.22 * shelf + 0.14 * smoothStep(1360, 1284, across) + 0.3 * smoothStep(26, 0, below);
      place.pale = 0.3 * noiseAt(tile, across * 0.9, down * 0.5 + 20);
      place.haze = 0.05 + 0.18 * smoothStep(1700, 2600, across);
    } },
    { top: [[1062, 700], [1072, 590], [1076, 530], [1084, 470], [1096, 448], [1112, 436], [1136, 424], [1174, 422], [1230, 397], [1289, 372], [1320, 342], [1346, 305], [1400, 290], [1500, 300]], size: 0.85, describe: (across, below, place) => {
      place.light = (1.05 - 0.3 * smoothStep(1100, 1280, across)) * (1 - 0.3 * smoothStep(60, 220, below));
      place.moss = 0.66 + 0.16 * smoothStep(20, 0, below);
      place.haze = 0.2 + 0.2 * smoothStep(1160, 1070, across);
    } },
  ]);
  for (const spike of [[1066, 500, 690, 15, 1], [1086, 440, 620, 15, 1.05], [1106, 426, 560, 14, 1.1], [1126, 420, 520, 16, 1.15], [1078, 566, 690, 16, 0.85], [1122, 578, 684, 14, 0.7], [1104, 612, 686, 12, 0.65]]) {
    paintSpike(pen, ...spike);
  }
  // Pieces of pale stone caught in the rock.
  fillShape(pen, [[1420, 412], [1458, 414], [1452, 436], [1452, 456], [1460, 474], [1444, 466], [1430, 444]], "#7ea4aa");
  fillShape(pen, [[1452, 414], [1458, 414], [1452, 436], [1452, 456], [1460, 474], [1448, 456]], "#557c80");
  fillShape(pen, [[1488, 524], [1522, 480], [1526, 484], [1493, 527]], "#6e9498");
  fillShape(pen, [[1424, 502], [1436, 498], [1438, 508], [1428, 512]], "#6a9094");
  // The dull rust-coloured glow low down.
  const glow = pen.createRadialGradient(1120, 670, 0, 1120, 670, 120);
  glow.addColorStop(0, "rgba(120, 62, 34, 0.34)");
  glow.addColorStop(1, "rgba(120, 62, 34, 0)");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = glow;
  pen.fillRect(1030, 540, 260, 180);
  pen.globalCompositeOperation = "source-over";
  return finishPicture(picture, 0, VEIL_COLOUR);
}

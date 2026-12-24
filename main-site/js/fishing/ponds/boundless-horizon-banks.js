// Fishing: the banks before the cliffs of the Boundless Horizon (see
// ponds/boundless-horizon.js): the mossy mound with its great roots and blossom tree on
// the left, and on the right the low dark wall, more roots and the trees that lean out
// of the shade. Built up and lit like the cliffs (boundless-horizon-relief.js), in the
// places of the drawing in boundless-horizon-parts.js.

import { drawLine, finishPicture, openPicture } from "../scene-paintings.js";
import { curveThrough, lineOf, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { RELIEF_COLOURS, VEIL_COLOUR } from "./boundless-horizon-cliffs.js";
import { ROOT, addCrest, addRoot, addSlab, addWall, openRelief, paintRelief } from "./boundless-horizon-relief.js";
import { paintTree } from "./boundless-horizon-trees.js";

// The top of the green mound on the left, of the low wall on the right, and of
// the ground under the right-hand trees.
const LEFT_MOUND = [[-1750, 470], [-1400, 530], [-1050, 486], [-700, 524], [-480, 490], [-300, 520], [0, 545], [130, 518], [260, 540], [330, 574], [420, 606], [520, 650], [600, 700], [700, 740], [780, 780], [840, 806]];
const RIGHT_WALL = [[1210, 790], [1300, 752], [1390, 700], [1480, 640], [1560, 596], [1640, 566], [1700, 560], [1780, 566], [1850, 562], [1900, 584], [1990, 572], [2100, 580], [2200, 566], [2320, 580], [2500, 552], [2800, 566], [4150, 530]];

// The right-hand roots, back to front, and the tongue that runs out over the far end of
// the milk: [across, down, thickness] along each.
const RIGHT_ROOTS = [
  [[1640, 570, 20], [1600, 610, 38], [1520, 664, 46], [1420, 716, 40], [1330, 748, 26], [1262, 760, 10]],
  [[1660, 600, 24], [1640, 660, 44], [1560, 706, 56], [1450, 742, 50], [1360, 770, 30], [1280, 786, 10]],
  [[1596, 584, 22], [1634, 640, 34], [1644, 700, 38], [1630, 768, 26]],
  [[1600, 636, 20], [1530, 690, 28], [1470, 700, 22], [1400, 706, 14], [1320, 726, 8]],
  [[1860, 770, 22], [1760, 766, 52], [1650, 778, 48], [1560, 792, 26], [1490, 806, 8]],
  [[1300, 764, 18], [1200, 766, 30], [1080, 770, 28], [1010, 776, 18], [958, 794, 6]],
];

// The left mound's roots.
const LEFT_ROOTS = [
  [[-1750, 600, 40], [-500, 580, 44], [-160, 612, 40], [60, 632, 34], [210, 616, 30], [330, 612, 18]],
  [[-1750, 700, 44], [-520, 690, 46], [-240, 706, 36], [-60, 740, 22]],
  [[204, 570, 18], [178, 626, 28], [150, 690, 24], [128, 742, 12]], [[262, 580, 14], [268, 640, 24], [248, 700, 20], [226, 736, 10]], [[96, 610, 14], [70, 670, 22], [40, 736, 14]],
  [[-420, 800, 26], [-160, 776, 40], [20, 752, 44], [160, 722, 50], [290, 676, 54], [420, 648, 54], [540, 680, 54], [622, 728, 46], [700, 768, 28], [756, 794, 12]],
  [[566, 800, 14], [640, 764, 34], [722, 740, 40], [788, 758, 28], [842, 804, 6]],
  [[770, 756, 14], [812, 782, 10], [826, 808, 4]], [[736, 764, 12], [764, 790, 10], [772, 810, 4]],
  [[290, 806, 10], [470, 798, 16], [650, 806, 9]],
];

// The line of the great root on the left: under it is a dark hollow.
const HOLLOW_TOP = [[-420, 800], [-160, 776], [20, 752], [160, 722], [290, 676], [420, 648], [540, 680], [610, 760]];

// Where leaves hang down the low wall on the right: [middle, top, half width, length].
const CURTAINS = [[1960, 580, 90, 170], [1880, 572, 40, 90], [2130, 580, 70, 120], [2380, 574, 110, 190], [2700, 570, 160, 180], [3200, 560, 240, 180], [3800, 550, 260, 180]];

// Splintered dead trunks in the mist behind the trees: [across, top, width, height].
const SPIRES = [[1548, 322, 44, 420], [1590, 304, 42, 400], [1568, 420, 46, 300], [1490, 470, 30, 330], [1514, 500, 30, 300]];

// Moss hanging from the underside of a root (points along it) in uneven curtains of
// small leaves.
function paintFringe(pen, random, tile, points, light) {
  for (let index = 2; index + 2 < points.length; index += 1) {
    const point = points[index];
    const thick = noiseAt(tile, index * 5 + points[0][0], points[0][1]);
    if (thick < 0.58) {
      continue;
    }
    for (let thread = 0; thread < 7; thread += 1) {
      let across = point[0] + (random() - 0.5) * 16;
      let down = point[1] + point[2] * (0.16 + random() * 0.3);
      const end = down + random() * (thick - 0.4) * Math.min(150, 40 + point[2] * 2);
      while (down < end) {
        const tone = light * (0.45 + random() * 0.75);
        pen.fillStyle = "rgba(" + Math.round(116 * tone) + ", " + Math.round(130 * tone) + ", " + Math.round(36 * tone) + ", 0.85)";
        pen.fillRect(across, down, 1.2 + random() * 1.8, 1.4 + random() * 2.6);
        across += (random() - 0.5) * 1.6;
        down += 1.6 + random() * 2.4;
      }
    }
  }
}

// How much the leaves hang over the low wall at a place.
function curtainAt(tile, across, down) {
  let most = 0;
  for (const curtain of CURTAINS) {
    const under = down - curtain[1];
    const aside = Math.abs(across - curtain[0]) / curtain[2];
    if (aside < 1.1 && under > -10) {
      const length = curtain[3] * (0.35 + noiseAt(tile, across * 1.9, curtain[0]));
      most = Math.max(most, 0.66 * smoothStep(1.1, 0.7, aside) * smoothStep(length, length * 0.6, under));
    }
  }
  return most;
}

// Everything between the cliffs and the flowers.
export function paintBanks(random, scale, tile) {
  const picture = openPicture(-1750, 240, 4150, 850, scale);
  const { pen } = picture;
  const relief = openRelief(picture, scale);
  for (const spire of SPIRES) {
    addSlab(relief, tile, { across: spire[0], top: spire[1], wide: spire[2], tall: spire[3], lean: (random() - 0.4) * 0.05, blunt: 0.2 + random() * 0.35, slant: 1.1 * (random() - 0.5), out: random() * 12 - 20, seed: Math.floor(random() * 256) });
  }
  const mound = { lineAt: (across) => { return stepBetween(LEFT_MOUND, across); }, foot: 850, from: -1790, to: 840, sizeAt: () => { return 1.5; }, tall: 0.42, out: 0 };
  const wall = { lineAt: (across) => { return stepBetween(RIGHT_WALL, across); }, foot: 850, from: 1240, to: 4190, sizeAt: () => { return 0.95; }, tall: 0.85, out: 0 };
  addWall(relief, tile, random, mound);
  addWall(relief, tile, random, wall);
  addCrest(relief, tile, random, wall, RIGHT_WALL.slice(5));
  // Bare splinters that stand up along the low wall.
  for (let across = 1690; across < 4100; across += 34 + random() * 90) {
    const wide = 22 + random() * 34;
    addSlab(relief, tile, { across, top: stepBetween(RIGHT_WALL, across) - random() * 26 + random() * 90, wide, tall: 90 + random() * 150, lean: -0.1 - random() * 0.24, blunt: 0.2 + random() * 0.3, slant: (random() - 0.5) * 1.2, out: 26 + random() * 16, seed: Math.floor(random() * 256) });
  }
  const roots = [];
  for (let index = 0; index < RIGHT_ROOTS.length; index += 1) {
    roots.push({ points: curveThrough(RIGHT_ROOTS[index].map((point) => { return [point[0], point[1], point[2] * 1.25]; }), 9), far: 46 + index * 9, light: 0.9 });
  }
  for (let index = 0; index < LEFT_ROOTS.length; index += 1) {
    roots.push({ points: curveThrough(LEFT_ROOTS[index].map((point) => { return [point[0], point[1], point[2] * 1.4]; }), 9), far: 46 + index * 7, light: 1 });
  }
  for (let index = 0; index < roots.length; index += 1) {
    addRoot(relief, tile, roots[index].points, roots[index].far, 10 + index * 13);
  }
  const wallOn = lineOf(picture, scale, (across) => { return stepBetween(RIGHT_WALL, across); });
  const hollowOn = lineOf(picture, scale, (across) => { return stepBetween(HOLLOW_TOP, across); });
  paintRelief(picture, relief, tile, RELIEF_COLOURS, (across, down, place, kind) => {
    place.pale = 0;
    place.ivy = 0;
    place.haze = 0.05;
    place.hazeRed = 62;
    place.hazeGreen = 108;
    place.hazeBlue = 78;
    if (across < 840) {
      place.moss = 0.42;
      place.light = 0.96;
      if (kind === ROOT) {
        // The claws that reach into the milk are bare.
        place.moss = 0.36 - 0.5 * smoothStep(742, 776, across) * smoothStep(758, 780, down);
      } else if (across > -420 && across < 610 && down > hollowOn(across)) {
        place.light = 0.16;
        place.moss = 0;
      }
      return;
    }
    const top = wallOn(across);
    // The low wall stands in the shade of the trunks above it, all but its left end.
    const sunny = smoothStep(1730, 1560, across + 40 * noiseAt(tile, down * 0.9, 77));
    place.light = 0.56 + 0.4 * sunny - 0.18 * smoothStep(80, 240, down - top) * (1 - sunny);
    place.moss = 0.16 + 0.34 * smoothStep(36, 0, down - top) + 0.2 * sunny;
    if (kind === ROOT) {
      place.moss = 0.36;
    } else if (across > 1700) {
      place.ivy = curtainAt(tile, across, down);
    }
    place.haze = 0.05 + 0.16 * smoothStep(1500, 1300, across);
    if (kind !== ROOT && down < top - 6) {
      // The dead trunks stand further off, in the mist.
      place.haze = 0.34 + 0.2 * smoothStep(1540, 1480, across);
      place.moss = 0;
      place.light = 0.72;
    }
  });
  for (const root of roots) {
    // The thin claws in the milk have none.
    if (root.points[0][0] > 730 && root.points[0][0] < 800) {
      continue;
    }
    paintFringe(pen, random, tile, root.points, root.light);
  }
  // A bare branch reaching out of the shade.
  for (const branch of [[[1556, 262, 2], [1566, 280, 3], [1580, 292, 4], [1604, 304, 5], [1626, 330, 7], [1660, 350, 9]], [[1602, 304, 3], [1606, 284, 2], [1600, 262, 1]]]) {
    const points = curveThrough(branch, 6);
    for (let index = 0; index + 1 < points.length; index += 1) {
      drawLine(pen, [points[index], points[index + 1]], points[index][2], "#24402f");
      drawLine(pen, [[points[index][0], points[index][1] - points[index][2] * 0.25], [points[index + 1][0], points[index + 1][1] - points[index][2] * 0.25]], points[index][2] * 0.35, "#4c6a48");
    }
  }

  paintTree(pen, random, [
    [[1786, 540, 7], [1770, 566, 5], [1742, 580, 2]], [[1786, 540, 7], [1806, 566, 4], [1836, 574, 2]],
    [[1786, 552, 11], [1790, 500, 9], [1770, 440, 7], [1740, 380, 5]], [[1788, 510, 7], [1840, 440, 5], [1826, 370, 3]], [[1800, 440, 5], [1870, 410, 4], [1906, 350, 2]], [[1770, 450, 4], [1700, 440, 3], [1664, 410, 2]],
  ], [[1700, 390, 34, 32], [1735, 330, 50, 36], [1790, 370, 58, 40], [1842, 352, 42, 34], [1764, 428, 40, 24], [1722, 298, 22, 14]], 0.82);
  paintTree(pen, random, [
    [[1650, 566, 8], [1672, 594, 6], [1680, 622, 2]], [[1648, 570, 7], [1630, 600, 5], [1636, 626, 2]],
    [[1650, 584, 11], [1620, 540, 9], [1596, 490, 6]], [[1640, 566, 8], [1560, 560, 6], [1500, 570, 3]], [[1630, 550, 6], [1690, 500, 3], [1650, 470, 2]], [[1654, 580, 6], [1700, 560, 3], [1730, 540, 2]],
  ], [[1586, 436, 58, 34], [1596, 484, 50, 36], [1546, 500, 28, 26], [1510, 548, 32, 22], [1512, 590, 34, 28], [1560, 552, 20, 14]], 0.9);

  // The great tree on the left.
  paintTree(pen, random, [
    [[334, 622, 12], [306, 660, 8], [270, 688, 3]], [[340, 630, 11], [366, 664, 7], [398, 672, 3]], [[334, 630, 13], [326, 676, 8], [330, 712, 3]], [[330, 616, 7], [286, 636, 5], [236, 640, 2]],
    [[332, 640, 22], [338, 600, 21], [364, 556, 18], [410, 500, 13], [440, 440, 8]], [[350, 580, 14], [300, 552, 9], [330, 520, 6], [290, 470, 4]], [[380, 536, 12], [470, 520, 9], [530, 470, 6], [560, 400, 4]],
    [[400, 510, 8], [350, 440, 6], [310, 400, 3]], [[420, 480, 7], [420, 400, 5], [410, 350, 3]], [[430, 530, 8], [500, 570, 6], [560, 600, 4], [630, 610, 2]], [[372, 560, 12], [420, 580, 9], [440, 620, 6], [420, 650, 4]], [[530, 470, 4], [610, 440, 3], [670, 420, 1.5]],
  ], [
    [318, 396, 66, 30], [252, 420, 40, 24], [226, 472, 32, 20], [414, 340, 40, 36], [400, 384, 62, 38], [470, 366, 44, 30], [540, 356, 46, 44], [566, 410, 48, 42], [500, 426, 48, 34], [436, 440, 42, 26],
    [342, 494, 36, 20], [330, 524, 28, 14], [404, 540, 26, 24], [478, 488, 44, 34], [540, 498, 52, 36], [570, 548, 38, 38], [504, 560, 40, 34], [516, 612, 38, 26], [636, 610, 44, 24], [598, 658, 18, 13],
  ], 1);
  drawLine(pen, [[210, 634], [206, 662], [202, 688]], 7, "rgba(80, 230, 204, 0.35)");
  drawLine(pen, [[210, 634], [206, 662], [202, 688]], 2.2, "rgba(214, 255, 246, 0.95)");
  // Very wide windows see the ends of the picture, which melt into the haze.
  return finishPicture(picture, 180, VEIL_COLOUR);
}

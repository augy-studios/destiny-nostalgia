// Fishing: the mountain and the dead wood round the marsh in the Dark Forest (see
// ponds/dark-forest.js): pale rows of spruce in the mist, horned trees in front of the
// Shard, a black wall of trees on both sides, and the great swollen tree on the left.
//
// Everything is in the places of the drawing described in dark-forest-sky.js.

import { blend, inkOf } from "../scene-cave.js";
import { finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { FAR_LEFT, FAR_RIGHT, brightAt } from "./dark-forest-sky.js";
import { addBark, addLimb, addPole, addSpruce, colourOver, growBranch } from "./dark-forest-trees.js";

// The colour of the mist, under the edges of every picture.
export const VEIL_COLOUR = "52, 100, 120";

// How high up the near trees go, out of sight even on an upright phone.
const TREE_TOP = -250;

/* ------------------------------------------------------------------ */
/* Rows of trees                                                        */
/* ------------------------------------------------------------------ */

// Paints one row of trees by itself, colours it, and lays it into the picture.
function addRow(picture, scale, step, colourAt, paintTrees) {
  const row = openPicture(picture.left, picture.top, picture.right, picture.bottom, scale);
  row.pen.lineCap = "round";
  paintTrees(row.pen);
  colourOver(row, step, colourAt);
  picture.pen.drawImage(row.canvas, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

// Gives the colour of a row of trees at a place: `high` at `top` going to `low` at `foot`,
// with drifting mist in it, and the light behind it leaking round the trunks by `leak`.
function rowColour(tile, high, low, top, foot, leak) {
  return function colourAt(across, down) {
    const drift = noiseAt(tile, across * 0.13 + 70, down * 0.42 + 30) - 0.5;
    const share = smoothStep(top, foot, down + drift * 130);
    let colour = blend(high, low, share);
    colour = blend(colour, [136, 176, 198], brightAt(across, down) * leak);
    const tone = 1 + drift * 0.16;
    return [colour[0] * tone, colour[1] * tone, colour[2] * tone, 255];
  };
}

// Lays mist behind and between everything painted so far, thicker toward the water.
function layMist(picture, step, tile, look) {
  const { colour, top, foot, cover } = look;
  const mist = paintSoftly(picture, step, (across, down) => {
    const drift = noiseAt(tile, across * 0.1 + 20, down * 0.3 + 110) - 0.5;
    // It thins out before the picture's ends.
    const ends = smoothStep(picture.left, picture.left + 330, across) * smoothStep(picture.right, picture.right - 330, across);
    return [colour[0], colour[1], colour[2], 255 * cover * ends * smoothStep(top, foot, down + drift * 150)];
  });
  const { pen } = picture;
  pen.save();
  pen.globalCompositeOperation = "destination-over";
  pen.imageSmoothingEnabled = true;
  pen.drawImage(mist, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* Far away                                                             */
/* ------------------------------------------------------------------ */

// The top of the mountain, and of the low wooded hills on both sides of it.
const MOUNTAIN_TOP = [
  [-2700, 620], [-1500, 650], [-700, 610], [-100, 660], [230, 720], [300, 648], [350, 596], [404, 548], [432, 540], [470, 512], [520, 497], [566, 484], [600, 482], [640, 488], [700, 486], [738, 472],
  [800, 466], [850, 470], [905, 500], [960, 548], [1040, 590], [1200, 640], [1500, 660], [2100, 620], [3000, 560], [5000, 580],
];

// The round-shouldered mountain, pale blue in the mist, with gullies down its face.
export function paintMountain(tile, scale) {
  const picture = openPicture(FAR_LEFT, 430, FAR_RIGHT, 936, scale);
  const soft = paintSoftly(picture, 1.6 / scale, (across, down) => {
    const ragged = (noiseAt(tile, across * 1.1 + 40, 20) - 0.5) * 13 + (noiseAt(tile, across * 5, 77) - 0.5) * 5;
    const deep = down - stepBetween(MOUNTAIN_TOP, across) - ragged;
    if (deep <= 0) {
      return [120, 146, 166, 0];
    }
    const slant = across * 0.7 - deep * 0.55;
    const fall = noiseAt(tile, slant * 0.95 + 30, deep * 0.8 + 90) - noiseAt(tile, slant * 0.95 + 36, deep * 0.8 + 86);
    const fine = noiseAt(tile, slant * 3.2, deep * 2.2 + 50) - noiseAt(tile, slant * 3.2 + 5, deep * 2.2 + 46);
    let colour = blend([112, 138, 162], [86, 124, 146], smoothStep(0, 150, deep));
    colour = blend(colour, [78, 106, 134], Math.min(0.55, Math.max(0, fall * 1.7 + fine * 0.8)));
    colour = blend(colour, [160, 180, 194], Math.min(0.45, Math.max(0, -fall * 1.3 - fine * 0.7)));
    colour = blend(colour, [82, 128, 146], smoothStep(90, 300, deep + (noiseAt(tile, across * 0.2, down * 0.5) - 0.5) * 120));
    colour = blend(colour, [206, 224, 230], 0.6 * brightAt(across, down));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(0, 2.5, deep)];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// How high the tops of the far spruces are across the drawing.
const FAR_TREES_TOP = [[-900, 380], [-300, 470], [150, 590], [420, 640], [600, 640], [760, 660], [880, 610], [1000, 560], [1300, 560], [1600, 470], [2100, 380]];
// The same for the row in front of them.
const MID_TREES_TOP = [[-900, 260], [-300, 420], [100, 560], [330, 700], [520, 730], [760, 740], [900, 660], [1100, 610], [1400, 560], [2100, 300]];

// The pale rows of thin spruce far off in the mist, with bare trees on the hill under the
// Shard.
export function paintFarWood(random, tile, scale) {
  const picture = openPicture(-900, 240, 2200, 952, scale);
  addRow(picture, scale, 12, rowColour(tile, [96, 128, 154], [84, 126, 146], 520, 800, 0.7), (pen) => {
    // Bare trees on the hill, all branches.
    for (const place of [[860, 660, 150], [905, 690, 170], [955, 700, 140], [1010, 720, 150], [820, 690, 90], [1080, 730, 150], [760, 700, 70]]) {
      for (let stem = 0; stem < 4; stem += 1) {
        growBranch(pen, random, [place[0] + (random() - 0.5) * 14, place[1]], -Math.PI / 2 + (random() - 0.5) * 1.1, place[2] * (0.7 + random() * 0.5), 6, { kinks: 0.5, up: 0.3, twigs: 0.8, smallest: 14 });
      }
    }
    for (let tree = 0; tree < 120; tree += 1) {
      const across = -900 + random() * 3100;
      const top = stepBetween(FAR_TREES_TOP, across) + (random() - 0.25) * 90;
      addSpruce(pen, random, across, 930, 930 - top, 13 + random() * 12, 4.6, 0.06);
    }
  });
  layMist(picture, 14, tile, { colour: [84, 130, 148], top: 640, foot: 880, cover: 0.85 });
  addRow(picture, scale, 12, rowColour(tile, [70, 106, 132], [68, 112, 130], 560, 860, 0.55), (pen) => {
    for (let tree = 0; tree < 105; tree += 1) {
      const across = -900 + random() * 3100;
      const top = stepBetween(FAR_TREES_TOP, across) + 70 + random() * random() * 170;
      addSpruce(pen, random, across, 944, 944 - top, 14 + random() * 15, 5, 0.1);
    }
    for (let pole = 0; pole < 46; pole += 1) {
      const across = -900 + random() * 3100;
      addPole(pen, random, across, 944, 944 - stepBetween(FAR_TREES_TOP, across) + (random() - 0.3) * 90, 4 + random() * 3);
    }
  });
  layMist(picture, 14, tile, { colour: [70, 118, 134], top: 700, foot: 940, cover: 0.9 });
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The next row: darker spruces, bare poles and crooked thin trees.
export function paintMidWood(random, tile, scale) {
  const picture = openPicture(-900, 160, 2200, 966, scale);
  addRow(picture, scale, 12, rowColour(tile, [46, 86, 112], [48, 94, 112], 560, 880, 0.5), (pen) => {
    for (let tree = 0; tree < 92; tree += 1) {
      let across = -900 + random() * 3100;
      // They leave a gap to the far water, left of the middle.
      if (across > 430 && across < 800 && random() < 0.62) {
        across -= 700;
      }
      const top = stepBetween(MID_TREES_TOP, across) + (random() - 0.3) * 130;
      addSpruce(pen, random, across, 958, 958 - top, 17 + random() * 18, 5.6, 0.16);
    }
    for (let pole = 0; pole < 40; pole += 1) {
      const across = -900 + random() * 3100;
      addPole(pen, random, across, 958, 958 - stepBetween(MID_TREES_TOP, across) + 30 + random() * 130, 5 + random() * 5);
    }
    // Two crooked ones stand out by themselves.
    addLimb(pen, random, [[560, 958, 10], [572, 860, 8], [604, 780, 8], [612, 700, 7], [600, 640, 6], [606, 590, 5], [596, 548, 2]], 0.2);
    addLimb(pen, random, [[716, 958, 11], [712, 850, 9], [728, 760, 8], [724, 640, 7], [736, 520, 3]], 0.2);
    for (const place of [[690, 958, 200, -2.2], [700, 940, 220, -1.0], [640, 958, 190, -2.7], [850, 950, 200, -2.5], [880, 950, 220, -1.9], [330, 958, 220, -0.9]]) {
      growBranch(pen, random, [place[0], place[1]], place[3], place[2], 13, { kinks: 0.7, up: 0.35, twigs: 0.85, smallest: 24 });
    }
  });
  layMist(picture, 14, tile, { colour: [54, 104, 122], top: 760, foot: 955, cover: 0.86 });
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* In front of the Shard                                                */
/* ------------------------------------------------------------------ */

// The horned trees between the Shard and the fragment: [across, down, thickness] each.
const HORNED_TREES = [
  [[1096, 990, 74], [1086, 880, 52], [1062, 760, 32], [1052, 650, 22], [1062, 560, 18], [1054, 470, 15], [1064, 390, 11], [1084, 322, 3]],
  [[1080, 800, 34], [1094, 690, 25], [1106, 610, 19], [1092, 530, 15], [1076, 466, 11], [1040, 424, 3]],
  [[1104, 616, 17], [1130, 554, 13], [1160, 498, 10], [1188, 452, 3]],
  [[1062, 474, 8], [1080, 456, 6], [1092, 436, 2]],
  [[1206, 990, 92], [1192, 850, 62], [1172, 720, 46], [1164, 630, 38], [1150, 566, 27], [1122, 520, 13], [1114, 502, 4]],
  [[964, 990, 34], [950, 890, 24], [962, 790, 17], [946, 706, 14], [974, 640, 11], [1004, 584, 3]],
  [[1026, 990, 38], [1014, 850, 28], [1006, 730, 21], [990, 670, 14], [978, 640, 4]],
  [[1130, 990, 40], [1140, 800, 30], [1132, 680, 26], [1136, 590, 15], [1134, 546, 3]],
  [[1252, 990, 16], [1256, 700, 11], [1246, 540, 9], [1240, 452, 5]],
  [[1284, 990, 16], [1280, 700, 11], [1268, 560, 9], [1258, 426, 4]],
  [[1370, 990, 44], [1362, 780, 32], [1376, 640, 24], [1356, 520, 18], [1366, 420, 13], [1398, 340, 8], [1430, 290, 3]],
  [[1364, 560, 13], [1338, 500, 10], [1326, 440, 7], [1330, 400, 2]],
  // The swollen broken trunk, and its horn.
  [[1610, 990, 270], [1596, 850, 200], [1584, 700, 158], [1572, 560, 140], [1548, 440, 98], [1528, 360, 62], [1506, 250, 32], [1486, 140, 24], [1490, 20, 22], [1478, -120, 16], [1486, -250, 10]],
  [[1546, 640, 78], [1512, 520, 60], [1486, 440, 42], [1452, 398, 18], [1436, 380, 4]],
  // Two crooked ones behind it that lean together.
  [[1846, 990, 90], [1832, 800, 66], [1836, 620, 54], [1800, 460, 46], [1786, 330, 38], [1746, 180, 32], [1710, 60, 26], [1700, -80, 20], [1716, -250, 12]],
  [[1850, 560, 46], [1868, 440, 38], [1842, 330, 32], [1848, 210, 28], [1806, 110, 22], [1744, 66, 14], [1700, 50, 3]],
];

// Bare branches on them: [across, down, turn, how long, how thick].
const HORNED_BRANCHES = [
  [1066, 800, -2.7, 190, 16], [1090, 860, -2.9, 230, 20], [1014, 850, -2.6, 150, 12], [1186, 800, -2.6, 170, 16], [1196, 760, -0.6, 170, 15], [1172, 700, -0.9, 130, 11], [952, 830, -2.8, 150, 9], [960, 900, -3.38, 170, 12],
  [1016, 900, -2.9, 190, 15], [1134, 720, -2.4, 120, 9], [1210, 880, -0.3, 160, 16], [1098, 930, -0.4, 170, 18], [1366, 700, -0.8, 130, 10], [1364, 640, -2.5, 120, 9], [1500, 270, -0.5, 150, 6], [1810, 480, 0.1, 210, 18], [1486, 150, -0.1, 110, 5],
  [1056, 520, -2.6, 60, 5], [1110, 620, -0.2, 70, 5], [1836, 620, -2.8, 150, 12], [1838, 360, -2.7, 130, 9], [1376, 620, -0.3, 110, 8],
];

// The spruces right of the fragment, nearest last: [across, how high its top is, how far it
// reaches to each side]. They stand apart, so that the sky shows between them.
const PALE_SPRUCES = [
  [1236, 610, 40], [1420, 520, 46], [1500, 455, 50], [1668, 560, 44], [1716, 430, 56], [1806, 350, 54], [1890, 500, 50], [1968, 300, 62], [2040, 455, 54], [2150, 330, 60], [2236, 225, 66], [2330, 400, 60], [2410, 280, 68],
];
const MIDDLE_SPRUCES = [[1310, 565, 48], [1420, 610, 50], [1700, 520, 54], [1880, 405, 64], [1960, 480, 56], [2110, 230, 76], [2216, 400, 66], [2300, 300, 74], [2380, 170, 84], [2560, 260, 78]];
const NEAR_SPRUCES = [[1752, 372, 66], [1812, 292, 62], [1990, 500, 62], [2052, 150, 98], [2196, 330, 88], [2286, 40, 112], [2430, 250, 104], [2540, 90, 110], [2640, -40, 100]];
// The thick trunks among them lean and bend: [across, down, thickness] each.
const NEAR_TRUNKS = [
  [[2168, 995, 128], [2160, 830, 78], [2142, 640, 62], [2172, 450, 54], [2232, 280, 46], [2262, 110, 38], [2242, -60, 32], [2290, -260, 22]],
  [[2352, 995, 170], [2348, 820, 112], [2362, 620, 92], [2338, 420, 80], [2286, 230, 66], [2262, 60, 54], [2290, -110, 42], [2280, -260, 34]],
];

// Where the light behind the wood breaks through it: [across, down, how far across, how far
// down, how strongly].
const GLARES = [[1722, 560, 105, 120, 1], [1790, 470, 60, 110, 0.7], [1950, 440, 105, 190, 1], [2112, 540, 70, 170, 1], [2236, 420, 60, 130, 0.7]];

// How high the solid dark of the wood is behind their trunks.
const RIGHT_BODY = [[880, 1020], [1000, 930], [1080, 850], [1160, 790], [1230, 720], [1330, 690], [1500, 730], [1700, 745], [1900, 730], [2100, 715], [2300, 690], [2460, 670], [2800, 620], [3300, 560], [5000, 500]];
const LEFT_BODY = [[-2700, 330], [-1500, 440], [-900, 570], [-560, 690], [-300, 780], [-60, 870], [100, 960], [200, 1100], [330, 1300]];

// The solid dark of a wood seen through many trunks, with a ragged top of twigs and leaves.
// Well under its top there are no holes in it.
function addBody(picture, step, tile, top, colourAt) {
  const body = paintSoftly(picture, step, (across, down) => {
    const deep = down - stepBetween(top, across);
    const leaves = noiseAt(tile, across * 2.2 + 60, down * 1.7 + 80) + noiseAt(tile, across * 0.6, 70) * 0.9;
    const colour = colourAt(across, down);
    const cover = smoothStep(0, 0.14, deep / 110 + leaves - 0.9);
    return [colour[0], colour[1], colour[2], 255 * cover * smoothStep(picture.left, picture.left + 200, across)];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(body, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

// Soft ovals of light through the wood: over everything painted so far, or, when `how` is
// "source-atop", only on what is there already. `colour` is "r, g, b".
function addGlare(pen, how, colour, size, strength) {
  pen.save();
  pen.globalCompositeOperation = how;
  for (const [across, down, wide, high, strong] of GLARES) {
    pen.save();
    pen.translate(across, down);
    pen.scale(wide * size, high * size);
    const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, "rgba(" + colour + ", " + (strong * strength).toFixed(3) + ")");
    light.addColorStop(0.45, "rgba(" + colour + ", " + (strong * strength * 0.78).toFixed(3) + ")");
    light.addColorStop(1, "rgba(" + colour + ", 0)");
    pen.fillStyle = light;
    pen.fillRect(-1, -1, 2, 2);
    pen.restore();
  }
  pen.restore();
}

// Darkens the wood toward the far right, where it is nearest: the same on the horned wood and
// on the wall that goes on behind its end, so that no seam shows.
function darkenRight(picture) {
  colourOver(picture, 16, (across, down) => {
    return [6, 34, 54, 150 * smoothStep(2000, 3300, across) * smoothStep(1010, 640, down)];
  });
}

// Lets a picture's right end fade out over `wide` points, further in some places than others.
function fadeRightEnd(picture, tile, wide) {
  const fade = paintSoftly(picture, 8, (across, down) => {
    const ragged = (noiseAt(tile, across * 0.3 + 40, down * 0.7) - 0.5) * wide * 1.1;
    return [0, 0, 0, 255 * smoothStep(picture.right - wide, picture.right - 20, across + ragged)];
  });
  const { pen } = picture;
  pen.save();
  pen.globalCompositeOperation = "destination-out";
  pen.drawImage(fade, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  pen.restore();
}

// The wood from the horned trees to the great dark trunks on the right.
export function paintHornedWood(random, tile, scale) {
  const picture = openPicture(660, TREE_TOP, 2720, 1000, scale);
  // One row of spruces from a list.
  function addSpruces(pen, spruces, leaf, bare) {
    for (const [across, top, half] of spruces) {
      addSpruce(pen, random, across, 994, 994 - top, half, leaf, bare);
    }
  }
  addRow(picture, scale, 10, rowColour(tile, [62, 108, 130], [50, 104, 122], 400, 900, 0.5), (pen) => {
    addSpruces(pen, PALE_SPRUCES, 9, 0.1);
    for (let pole = 0; pole < 12; pole += 1) {
      const across = 900 + random() * 1500;
      addPole(pen, random, across, 985, 985 - 560 + (random() - 0.5) * 340, 7 + random() * 8);
    }
  });
  addGlare(picture.pen, "source-over", "243, 252, 255", 1.5, 1);
  addRow(picture, scale, 10, rowColour(tile, [24, 74, 98], [22, 76, 95], 480, 900, 0.35), (pen) => {
    addSpruces(pen, MIDDLE_SPRUCES, 11, 0.12);
    for (let pole = 0; pole < 9; pole += 1) {
      const across = 900 + random() * 1500;
      addPole(pen, random, across, 985, 985 - 480 + (random() - 0.5) * 380, 8 + random() * 9);
    }
  });
  addGlare(picture.pen, "source-atop", "226, 247, 252", 1.1, 0.75);
  addBody(picture, 5, tile, RIGHT_BODY, rowColour(tile, [13, 58, 82], [14, 66, 85], 560, 980, 0.2));
  addRow(picture, scale, 10, rowColour(tile, [9, 46, 68], [13, 63, 82], 520, 980, 0.12), (pen) => {
    addSpruces(pen, NEAR_SPRUCES, 14, 0.08);
    for (const tree of HORNED_TREES) {
      addLimb(pen, random, tree, 0.24);
    }
    for (const branch of HORNED_BRANCHES) {
      growBranch(pen, random, [branch[0], branch[1]], branch[2], branch[3], branch[4], { kinks: 0.75, up: 0.42, twigs: 0.75, smallest: 22 });
    }
    // Dead needles still cling to the swollen trunk.
    addSpruce(pen, random, 1590, 1000, 760, 168, 13, 0.1);
    addSpruce(pen, random, 1500, 1000, 470, 90, 12, 0.14);
    for (const trunk of NEAR_TRUNKS) {
      addLimb(pen, random, trunk, 0.2);
      growBranch(pen, random, [trunk[4][0], trunk[4][1]], -2.5, 240, trunk[4][2] * 0.34, { kinks: 0.7, up: 0.4, twigs: 0.8, smallest: 24 });
      growBranch(pen, random, [trunk[3][0], trunk[3][1]], -0.5, 200, trunk[3][2] * 0.3, { kinks: 0.7, up: 0.4, twigs: 0.8, smallest: 24 });
    }
  });
  // The light eats into the edges of what stands before it, and spills into the mist.
  addGlare(picture.pen, "source-atop", "127, 186, 210", 1.5, 0.3);
  darkenRight(picture);
  layMist(picture, 14, tile, { colour: [30, 80, 99], top: 830, foot: 985, cover: 0.8 });
  fadeRightEnd(picture, tile, 280);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The black wall of trees at one side. On the right it starts behind the horned wood's end.
export function paintWoodWall(random, tile, scale, side) {
  let left = 1960;
  let right = FAR_RIGHT;
  let body = RIGHT_BODY;
  if (side < 0) {
    left = FAR_LEFT;
    right = 330;
    body = LEFT_BODY;
  }
  const picture = openPicture(left, TREE_TOP, right, 1004, scale);
  const count = Math.round((right - left) / 74);
  // How high a tree's top is there: over the picture's edge, but low by the open marsh.
  function topAt(across) {
    if (side > 0) {
      return stepBetween([[1960, 330], [2300, 110], [2700, -60], [3300, -200], [5000, -260]], across);
    }
    return stepBetween([[-2700, -260], [-900, -240], [-560, -120], [-330, 90], [-100, 330], [100, 560], [330, 760]], across);
  }
  // Places for `trees` trees, spread out but unevenly, that keep clear of the picture's end
  // by the open marsh.
  function placeTrees(trees) {
    const places = [];
    const from = left + 110;
    const wide = right - 130 - from;
    for (let tree = 0; tree < trees; tree += 1) {
      places.push(from + (wide * (tree + random() * random() * 1.7)) / (trees + 0.7));
    }
    return places;
  }
  // Paler where the left wall thins out behind the great tree.
  function wallColour(high, low, top, foot) {
    const colourAt = rowColour(tile, high, low, top, foot, 0.25);
    return function paledColour(across, down) {
      const colour = colourAt(across, down);
      const shown = blend(colour, [66, 112, 136], 0.62 * smoothStep(-900, -60, across) * smoothStep(1200, 600, across));
      return [shown[0], shown[1], shown[2], 255];
    };
  }
  addRow(picture, scale, 14, wallColour([44, 90, 114], [38, 90, 110], 300, 950), (pen) => {
    for (const across of placeTrees(count)) {
      addSpruce(pen, random, across, 995, 995 - topAt(across) - 40 - random() * 330, 46 + random() * 30, 11, 0.12);
    }
  });
  addRow(picture, scale, 14, wallColour([18, 60, 84], [20, 70, 90], 300, 950), (pen) => {
    for (const across of placeTrees(Math.round(count * 0.55))) {
      addSpruce(pen, random, across, 995, 995 - topAt(across) - random() * 420, 58 + random() * 34, 13, 0.12);
    }
  });
  addBody(picture, 5, tile, body, wallColour([10, 48, 70], [15, 63, 82], 380, 970));
  addRow(picture, scale, 14, wallColour([8, 40, 61], [13, 58, 77], 420, 990), (pen) => {
    for (const across of placeTrees(Math.round(count * 0.42))) {
      addSpruce(pen, random, across, 1000, 1000 - topAt(across) - random() * random() * 560, 78 + random() * 40, 15, 0.1);
    }
    for (const across of placeTrees(Math.round(count * 0.24))) {
      if (side < 0 && across > -420) {
        // They would stand out behind the great tree.
        continue;
      }
      const wide = 26 + random() * random() * 80;
      const bend = (random() - 0.5) * 230;
      const top = topAt(across) + random() * 120;
      addLimb(pen, random, [[across, 1002, wide * 2], [across + bend * 0.1, 840, wide * 1.1], [across + bend * 0.8, 460 + top * 0.3, wide * 0.8], [across + bend * 0.6, 180 + top * 0.7, wide * 0.56], [across + bend * 1.5, top, wide * 0.24], [across + bend * 1.8, top - 70, 2]], 0.24);
      for (let branch = 0; branch < 3; branch += 1) {
        growBranch(pen, random, [across + bend * 0.7, 260 + random() * 460], -Math.PI / 2 + (random() - 0.5) * 2.6, 160 + random() * 170, wide * 0.32, { kinks: 0.75, up: 0.4, twigs: 0.75, smallest: 30 });
      }
    }
  });
  if (side > 0) {
    darkenRight(picture);
  }
  layMist(picture, 16, tile, { colour: [26, 73, 92], top: 800, foot: 990, cover: 0.85 });
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The great tree                                                       */
/* ------------------------------------------------------------------ */

// The swollen tree on the left, in the places of the real picture: [across, down,
// thickness] each.
const GREAT_TREE = [
  // Its bole, bulging, that leans up to the right.
  [[112, 960, 260], [120, 880, 196], [122, 800, 176], [116, 720, 200], [108, 650, 204], [136, 575, 172], [176, 505, 128], [210, 432, 98], [236, 360, 82], [248, 300, 62]],
  // The two stems it splits into, and the horn on the left one.
  [[228, 400, 70], [206, 340, 52], [204, 276, 46], [210, 222, 36], [194, 172, 24], [186, 160, 12]],
  [[200, 186, 24], [216, 120, 17], [238, 82, 11], [266, 54, 2]],
  [[246, 330, 58], [258, 240, 46], [266, 160, 38], [276, 90, 30], [284, 44, 16], [288, 4, 2]],
  [[238, 250, 20], [230, 200, 14], [246, 150, 9], [254, 80, 2]],
  // The arm that bends out and up on the right.
  [[226, 420, 44], [272, 412, 38], [306, 398, 34], [314, 340, 26], [302, 280, 18], [296, 236, 9], [306, 200, 2]],
  // The other arm that comes out of the foot and meets it.
  [[150, 800, 90], [214, 726, 78], [252, 668, 62], [264, 610, 54], [260, 552, 46], [240, 502, 38], [230, 450, 32], [236, 380, 26]],
  [[264, 540, 20], [282, 488, 16], [270, 430, 12], [276, 390, 5]],
  // Long branches.
  [[272, 178, 18], [330, 158, 13], [380, 136, 10], [440, 130, 6], [488, 118, 2]],
  [[270, 212, 18], [330, 184, 13], [366, 168, 11], [402, 190, 9], [444, 172, 5], [470, 148, 1.5]],
  [[262, 262, 20], [330, 228, 14], [380, 208, 10], [424, 192, 2]],
  [[306, 364, 13], [342, 350, 10], [366, 330, 7], [388, 288, 1.5]],
  [[246, 474, 17], [300, 446, 12], [350, 420, 9], [392, 414, 6], [432, 392, 1.5]],
  // Two more trees close behind it on the left.
  [[96, 980, 70], [106, 800, 50], [126, 640, 40], [134, 500, 30], [146, 392, 30], [140, 372, 28], [110, 372, 26], [120, 300, 26], [120, 214, 26], [148, 112, 25], [148, 0, 24], [154, -120, 18], [146, -260, 12]],
  [[-56, 990, 90], [-44, 850, 62], [-30, 700, 46], [-20, 470, 36], [16, 370, 34], [40, 280, 32], [44, 160, 32], [38, 90, 30], [20, 0, 26], [28, -120, 20], [6, -260, 12]],
  [[36, 980, 40], [52, 760, 30], [60, 560, 26], [84, 380, 22], [98, 300, 18], [92, 200, 15], [70, 110, 10], [54, 62, 2]],
  [[42, 280, 16], [92, 160, 15], [130, 114, 11], [212, 82, 2]],
  // Roots and broken spikes round its foot.
  [[150, 900, 60], [230, 880, 40], [300, 912, 20], [350, 950, 5]], [[90, 900, 70], [10, 900, 44], [-80, 950, 16]],
  [[190, 800, 40], [220, 770, 22], [252, 736, 3]], [[60, 960, 30], [92, 872, 20], [130, 818, 3]],
  // The torn roots that stand up beside it, curling and tapering.
  [[170, 940, 74], [226, 902, 52], [272, 856, 40], [284, 806, 28], [262, 772, 16], [232, 760, 3]],
  [[262, 880, 40], [290, 838, 30], [316, 806, 18], [322, 780, 9], [304, 764, 2]],
  [[210, 930, 46], [282, 908, 34], [330, 884, 22], [352, 850, 12], [342, 826, 2]],
  [[240, 850, 30], [222, 812, 20], [232, 784, 10], [254, 752, 2]],
  [[280, 940, 40], [336, 926, 24], [382, 936, 12], [410, 958, 3]],
];

// The knots that swell out of its bole: [across, down, how far across, how far down, turn].
const GREAT_KNOTS = [[34, 640, 44, 66, 0.2], [66, 742, 42, 50, -0.3], [176, 690, 46, 40, 0.5], [66, 560, 40, 46, 0.5], [250, 664, 40, 46, -0.2], [186, 470, 34, 44, 0.6]];

// The bare twigs that stand up from its long branches: [across, down, turn, how long].
const GREAT_TWIGS = [
  [300, 168, -1.2, 120], [330, 158, -1.0, 110], [352, 150, -1.1, 120], [392, 136, -0.9, 90], [430, 130, -0.8, 80], [340, 182, -1.2, 110], [404, 188, -1.1, 90], [310, 240, -1.2, 70], [346, 224, -1.0, 60],
  [380, 300, -1.3, 60], [350, 420, -1.3, 90], [386, 414, -1.4, 80], [300, 446, 1.0, 70], [340, 428, 0.9, 80], [310, 360, 0.6, 50], [200, 190, -1.9, 90], [120, 230, -2.6, 90], [130, 320, -0.4, 90], [60, 420, -0.6, 110],
  [250, 700, 0.3, 110], [262, 640, -0.3, 60], [30, 260, -2.4, 90], [240, 130, -0.4, 60], [100, 440, -2.8, 110], [296, 480, 0.2, 70],
];

// The great swollen tree, and thorny bushes round its foot. Its places are the real
// picture's, set down and made a little larger here.
export function paintGreatTree(random, tile, scale) {
  const picture = openPicture(-460, TREE_TOP, 720, 1016, scale);
  // How the real picture's places come into the drawing.
  const size = 1.1;
  const colour = rowColour(tile, [9, 40, 61], [15, 58, 76], 430, 950, 0.12);
  addRow(picture, scale, 10, colour, (pen) => {
    pen.save();
    pen.transform(size, 0, 0, size, -120, 1006 - 930 * size);
    for (const limb of GREAT_TREE) {
      addLimb(pen, random, limb, 0.2);
    }
    for (const knot of GREAT_KNOTS) {
      pen.beginPath();
      pen.ellipse(knot[0], knot[1], knot[2], knot[3], knot[4], 0, Math.PI * 2);
      pen.fill();
    }
    for (const twig of GREAT_TWIGS) {
      growBranch(pen, random, [twig[0], twig[1]], twig[2], twig[3], 4.4, { kinks: 0.5, up: 0.25, twigs: 0.6, smallest: 17 });
    }
    // Thorn bushes lie about its foot.
    for (const bush of [[170, 940, -0.6], [230, 946, -1.0], [250, 944, -1.9], [310, 950, -1.2], [340, 950, -0.7], [40, 950, -2.2], [-60, 950, -1.0], [140, 930, -2.4], [420, 950, -1.4], [280, 950, -2.6]]) {
      growBranch(pen, random, [bush[0], bush[1]], bush[2], 110 + random() * 90, 8, { kinks: 0.6, up: 0.2, twigs: 0.9, smallest: 16 });
    }
    pen.restore();
  });
  // Its old bark, on everything thick enough to show it.
  const { pen } = picture;
  pen.save();
  pen.transform(size, 0, 0, size, -120, 1006 - 930 * size);
  for (const limb of GREAT_TREE) {
    if (limb[0][2] >= 40) {
      addBark(pen, random, limb, { fold: [6, 30, 46], ridge: [32, 80, 100], rim: [44, 98, 120] });
    }
  }
  // The knots are round: dark under their left side, lit on their right.
  pen.globalCompositeOperation = "source-atop";
  for (const knot of GREAT_KNOTS) {
    pen.save();
    pen.translate(knot[0], knot[1]);
    pen.rotate(knot[4]);
    pen.scale(knot[2], knot[3]);
    for (const [aside, under, colour, cover] of [[-0.45, 0.5, [5, 26, 41], 0.75], [0.5, -0.42, [44, 96, 118], 0.24]]) {
      const shade = pen.createRadialGradient(aside, under, 0, aside, under, 0.85);
      shade.addColorStop(0, inkOf(colour, cover));
      shade.addColorStop(1, inkOf(colour, 0));
      pen.fillStyle = shade;
      pen.fillRect(-1.3, -1.3, 2.6, 2.6);
    }
    pen.restore();
  }
  pen.restore();
  layMist(picture, 12, tile, { colour: [40, 92, 108], top: 880, foot: 1006, cover: 0.4 });
  return finishPicture(picture, 0, VEIL_COLOUR);
}

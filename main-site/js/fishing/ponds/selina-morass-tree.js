// Fishing: the great tree on the right bank of Selina Morass (see ponds/selina-morass.js),
// standing on thick bare roots over a second small mossy shell, with the dark wood behind.
//
// It is painted in the places of the same drawing as the rest (selina-morass-parts.js).

import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { BARK, STEEL, addRoot, closeSurface, mossAt, openSurface, paintBlades, paintCrown, paintRosette, paintVine, shade } from "./selina-morass-wood.js";

// The colour of the mist, under the edges of the picture.
const VEIL_COLOUR = "44, 92, 98";

// The top of the small shell under the root tree.
const SMALL_HULL_TOP = [[1236, 640], [1262, 560], [1300, 490], [1350, 440], [1420, 408], [1490, 404], [1560, 430], [1620, 480], [1660, 560], [1680, 660]];

/* ------------------------------------------------------------------ */
/* The small shell                                                      */
/* ------------------------------------------------------------------ */

// The colour of the small shell at a place: a mat of moss, thin over a few bare plates,
// above a skirt of dark steel.
function smallHullAt(tile, across, down, under) {
  const leaf = mossAt(tile, across * 1.15, down * 1.15);
  const clump = noiseAt(tile, across * 2.3 + 60, down * 2.6 + 20) - noiseAt(tile, across * 2.3 + 63, down * 2.6 + 23.5);
  const patch = noiseAt(tile, across * 1.2 + 90, down * 1.3 + 180);
  const skirt = 588 + (across - 1440) * 0.02 + (noiseAt(tile, across * 1.6, 30) - 0.5) * 5;
  let light = (0.96 - 0.5 * smoothStep(0, 170, under)) * (1 - 0.6 * smoothStep(1500, 1650, across)) * (0.5 + 0.5 * smoothStep(1236, 1330, across));
  const grain = noiseAt(tile, across * 5, down * 2.4);
  const steel = 0.3 + 0.5 * grain + 0.3 * (patch - 0.5);
  let green = smoothStep(0.32, 0.46, patch + 0.08 + (leaf - 0.5) * 0.24);
  if (down > skirt) {
    light *= 0.6 + 0.5 * smoothStep(7, 0, down - skirt);
    green *= 0.35 * smoothStep(30, 0, down - skirt);
  } else {
    light *= 1 - 0.6 * smoothStep(6, 0, skirt - down);
  }
  const lit = Math.max(0.04, 0.38 + 0.95 * clump + 0.72 * (leaf - 0.45));
  const bare = [10 + 46 * steel, 26 + 74 * steel, 25 + 62 * steel];
  const mossy = [8 + 62 * lit, 24 + 140 * lit, 20 + 88 * lit];
  return [2 + (bare[0] + (mossy[0] - bare[0]) * green) * light, 7 + (bare[1] + (mossy[1] - bare[1]) * green) * light, 8 + (bare[2] + (mossy[2] - bare[2]) * green) * light];
}

// Paints the small shell on a surface.
function addSmallHull(surface, tile) {
  const { image, left, top, scale } = surface;
  for (let column = Math.floor((1237 - left) * scale); column < Math.ceil((1680 - left) * scale); column += 1) {
    const across = left + column / scale;
    const edge = stepBetween(SMALL_HULL_TOP, across) + (noiseAt(tile, across * 2, 44) - 0.5) * 9 + (noiseAt(tile, across * 6, 144) - 0.5) * 4;
    for (let row = Math.max(0, Math.floor((edge - top) * scale)); row < image.height; row += 1) {
      const down = top + row / scale;
      const colour = smallHullAt(tile, across, down, down - edge);
      const spot = (row * image.width + column) * 4;
      const cover = smoothStep(-1, 1, down - edge);
      for (let part = 0; part < 3; part += 1) {
        image.data[spot + part] += (colour[part] - image.data[spot + part]) * cover;
      }
      image.data[spot + 3] = Math.max(image.data[spot + 3], cover * 255);
    }
  }
}

// Its little window with a red lamp inside, and the bars across it.
function paintSmallWindow(pen, random) {
  fillShape(pen, [[1398, 587], [1408, 560], [1424, 536], [1446, 522], [1470, 519], [1496, 528], [1518, 548], [1530, 588]], "#040d0f");
  for (let spark = 0; spark < 90; spark += 1) {
    pen.fillStyle = "rgba(" + Math.round(150 + random() * 70) + ", " + Math.round(50 + random() * 30) + ", 44, " + (0.08 + random() * 0.4) + ")";
    pen.fillRect(1424 + random() * 46, 586 - random() * random() * 26, 1 + random() * 1.6, 1 + random());
  }
  const haze = pen.createRadialGradient(1446, 580, 2, 1446, 580, 34);
  haze.addColorStop(0, "rgba(236, 72, 58, 0.5)");
  haze.addColorStop(1, "rgba(200, 50, 40, 0)");
  pen.fillStyle = haze;
  pen.fillRect(1410, 546, 72, 42);
  drawLine(pen, [[1428, 573], [1465, 572]], 5, "#7e2620");
  drawLine(pen, [[1430, 572.6], [1463, 571.8]], 2.6, "#ff8a72");
}

/* ------------------------------------------------------------------ */
/* The tree                                                             */
/* ------------------------------------------------------------------ */

// How brightly the tree is lit: most on the left root's back and the trunk's left side,
// dark toward the foot and to the right.
function treeLight(across, down) {
  const back = 0.26 * Math.exp(-Math.pow((across - 1400) / 110, 2) - Math.pow((down - 290) / 130, 2));
  return (0.66 + back) * (1 - 0.45 * smoothStep(1500, 1660, across)) * (1 - 0.35 * smoothStep(420, 640, down)) * (0.62 + 0.38 * smoothStep(-260, 40, down));
}

// The tree's roots and trunk, back to front: [path, what they are made of, how brightly
// they are lit beside the rest].
const MOSSY = Object.assign({}, BARK, { mossy: 0.62 });
const BARE = Object.assign({}, BARK, { mossy: 0.2, grooves: 1.3 });
const TWISTED = Object.assign({}, BARK, { mossy: 0.3, grooves: 1.4, twist: 1.4 });
const ROOTS = [
  [[[1760, 60, 70], [1800, 240, 62], [1780, 420, 56], [1830, 700, 90]], BARE, 0.8],
  [[[1640, 120, 60], [1700, 260, 52], [1690, 420, 44], [1720, 560, 44], [1760, 700, 60]], MOSSY, 0.8],
  [[[1530, 190, 44], [1540, 320, 36], [1510, 420, 28], [1502, 500, 19], [1474, 570, 6]], BARE, 0.6],
  [[[1470, 200, 60], [1494, 262, 46], [1500, 330, 36], [1508, 390, 26], [1512, 440, 16], [1504, 480, 5]], BARE, 0.9],
  // The great root that reaches out to the left, with thinner ones along it.
  [[[1506, 170, 90], [1476, 240, 74], [1428, 290, 62], [1382, 330, 56], [1340, 392, 46], [1306, 446, 40], [1276, 502, 34], [1246, 556, 24], [1218, 604, 14], [1206, 636, 5]], BARK, 0.95],
  [[[1440, 262, 26], [1384, 310, 30], [1340, 366, 24], [1308, 420, 18], [1290, 470, 9]], Object.assign({}, MOSSY, { mossy: 0.85 }), 1.0],
  [[[1400, 330, 22], [1360, 392, 22], [1330, 452, 20], [1312, 512, 17], [1298, 572, 13], [1286, 640, 5]], BARE, 0.9],
  [[[1326, 420, 16], [1296, 474, 18], [1268, 494, 15], [1240, 512, 12], [1216, 548, 4]], BARE, 0.85],
  [[[1296, 480, 14], [1272, 540, 17], [1256, 590, 14], [1250, 650, 5]], MOSSY, 0.8],
  [[[1246, 548, 9], [1228, 562, 10], [1210, 588, 7], [1202, 612, 3]], BARE, 0.7],
  // The trunk: twisted bark round a mossy shoulder.
  [[[1500, -200, 170], [1452, 20, 160], [1448, 150, 120], [1474, 230, 60], [1484, 270, 10]], BARK, 0.4],
  [[[1530, -420, 230], [1520, -240, 210], [1504, -90, 210], [1486, 40, 206], [1484, 140, 170], [1492, 220, 110], [1500, 270, 60]], TWISTED, 0.96],
  [[[1392, 118, 14], [1424, 128, 26], [1460, 146, 26], [1486, 176, 18], [1500, 210, 6]], TWISTED, 0.86],
  [[[1396, 158, 12], [1424, 166, 22], [1448, 190, 22], [1462, 226, 14], [1466, 262, 5]], TWISTED, 0.86],
  [[[1400, 186, 14], [1416, 214, 22], [1446, 244, 24], [1470, 280, 10]], BARE, 1.0],
  [[[1520, 20, 20], [1500, 90, 34], [1488, 160, 34], [1492, 230, 26], [1486, 300, 9]], TWISTED, 0.86],
  [[[1560, -120, 40], [1552, 20, 48], [1530, 110, 46], [1536, 200, 38], [1522, 280, 14]], TWISTED, 0.95],
  [[[1480, -60, 80], [1430, 24, 78], [1392, 92, 58], [1386, 150, 40], [1396, 196, 28], [1420, 226, 10]], MOSSY, 1.0],
  // Roots that come down on the right, in front of the shell.
  [[[1580, -200, 60], [1590, -40, 56], [1572, 80, 48], [1580, 180, 44], [1604, 260, 42], [1622, 360, 40], [1614, 470, 38], [1640, 590, 36], [1650, 700, 40]], MOSSY, 0.95],
  [[[1560, 150, 40], [1590, 240, 48], [1588, 330, 50], [1566, 420, 44], [1548, 500, 36], [1540, 580, 28], [1530, 650, 16]], MOSSY, 1.15],
  [[[1590, 300, 20], [1576, 390, 24], [1548, 460, 20], [1536, 530, 14], [1540, 590, 5]], BARE, 1.1],
  [[[1564, 470, 12], [1582, 540, 18], [1586, 610, 18], [1600, 690, 14]], BARE, 0.9],
];

// The dark wood behind the tree, with trunks standing in it.
function paintWoodBehind(picture, random, scale, tile) {
  const { pen } = picture;
  const wood = pen.createLinearGradient(1400, 0, 1700, 0);
  wood.addColorStop(0, "rgba(9, 30, 33, 0)");
  wood.addColorStop(0.45, "#0b2629");
  wood.addColorStop(1, "#0a2225");
  pen.fillStyle = wood;
  pen.fillRect(1400, -400, 2000, 1080);
  for (let crown = 0; crown < 54; crown += 1) {
    paintCrown(pen, random, [1660 + random() * 1740, -390 + random() * 800, 60 + random() * 80, 24 + random() * 30], null, [24, 66, 62], 0.5 + random() * 0.7);
  }
  const surface = openSurface(picture, scale);
  const far = Object.assign({}, BARK, { haze: [12, 38, 41], hazeShare: 0.42 });
  for (const root of [[[1960, -400, 60], [2000, 0, 56], [1950, 340, 70], [2000, 700, 130]], [[2330, -400, 120], [2290, -40, 100], [2350, 330, 120], [2300, 700, 210]], [[2700, -400, 60], [2740, 0, 54], [2690, 360, 66], [2730, 700, 120]], [[3150, -400, 100], [3110, 0, 84], [3170, 340, 100], [3130, 700, 180]], [[2140, 700, 50], [2220, 500, 44], [2300, 360, 50], [2320, 240, 40]], [[2480, 700, 40], [2420, 540, 40], [2370, 420, 46], [2350, 300, 30]]]) {
    addRoot(surface, tile, root, 0.6, far);
  }
  addSmallHull(surface, tile);
  closeSurface(picture, surface);
}

// The great tree, its small shell and the wood behind them.
export function paintRootTree(random, scale, tile) {
  const picture = openPicture(1180, -400, 3400, 680, scale);
  const { pen } = picture;
  paintWoodBehind(picture, random, scale, tile);
  paintSmallWindow(pen, random);

  const surface = openSurface(picture, scale);
  for (const bar of [[[[1438, 588, 5], [1456, 552, 5], [1472, 520, 5]], 0.6], [[[1470, 520, 4], [1484, 556, 4], [1498, 588, 4]], 0.5], [[[1400, 574, 4], [1460, 572, 4], [1528, 575, 4]], 0.5]]) {
    addRoot(surface, tile, bar[0], bar[1], STEEL);
  }
  // The dark arch of the shell's frame, mossy on its back.
  const arch = Object.assign({}, STEEL, { mossy: 0.5, wood: [[6, 18, 19], [44, 78, 74]] });
  addRoot(surface, tile, [[1478, 400, 18], [1446, 416, 24], [1420, 452, 25], [1398, 500, 25], [1384, 548, 24], [1378, 600, 24], [1376, 650, 20]], 0.62, arch);
  addRoot(surface, tile, [[1466, 402, 8], [1436, 424, 10], [1408, 462, 10], [1386, 512, 9], [1374, 560, 6]], 0.8, Object.assign({}, STEEL, { mossy: 0.8 }));
  for (const root of ROOTS) {
    addRoot(surface, tile, root[0], (across, down) => {
      return treeLight(across, down) * root[2];
    }, root[1]);
  }
  closeSurface(picture, surface);

  for (const crown of [[1600, 14, 120, 34], [1660, 120, 90, 36], [1590, 196, 44, 14]]) {
    paintCrown(pen, random, crown, null, [28, 84, 64], 0.62);
  }
  // Plants on the roots and before the shell, some of them going rusty.
  const leafy = [40, 112, 78];
  for (const plant of [[1262, 440, 38, 6, -1.4, 1.2, 0.8], [1360, 566, 74, 7, -1.1, 1.3, 0.95], [1332, 520, 52, 5, -1.3, 1.4, 1], [1402, 440, 46, 6, -0.4, 1.4, 0.9], [1252, 566, 56, 6, -1.6, 0.8, 0.85], [1580, 640, 56, 6, -1.3, 1.3, 0.7], [1452, 408, 34, 6, -1.2, 1.3, 1.05], [1570, 90, 70, 5, -1.9, -0.6, 0.6], [1600, 240, 54, 5, -1.8, 0.4, 0.55]]) {
    paintRosette(pen, random, [plant[0], plant[1]], plant[2], plant[3], [plant[4], plant[5]], [leafy[0] * plant[6], leafy[1] * plant[6], leafy[2] * plant[6]]);
  }
  for (let weed = 0; weed < 80; weed += 1) {
    const across = 1210 + random() * 620;
    paintBlades(pen, random, [across, 612 + random() * 50], 12 + random() * 26, 7, [-1.1, 1.1], [18 + random() * 12, 58 + random() * 34, 50 + random() * 18]);
  }
  for (const vine of [[1620, 60, 200, 5], [1690, 100, 260, 7], [1740, 0, 300, 4], [1900, 80, 260, 8], [1926, 60, 180, 4], [2120, 60, 320, 7], [2480, 90, 240, 6], [2600, 0, 330, 8], [2860, 60, 300, 6], [1566, 60, 130, 3]]) {
    paintVine(pen, random, [vine[0], vine[1]], vine[2], [28, 82, 72], vine[3]);
  }
  // Threads under the great root.
  for (let thread = 0; thread < 26; thread += 1) {
    const share = random();
    const across = 1286 + share * 120;
    const down = stepBetween([[1286, 516], [1340, 420], [1406, 340]], across);
    drawLine(pen, [[across, down], [across + (random() - 0.5) * 5, down + 14], [across + (random() - 0.5) * 9, down + 20 + random() * 60]], 0.5 + random(), shade([48, 104, 86], 0.4 + random() * 0.5));
  }
  const foot = pen.createLinearGradient(0, 590, 0, 680);
  foot.addColorStop(0, "rgba(6, 22, 26, 0)");
  foot.addColorStop(1, "rgba(8, 30, 32, 0.9)");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = foot;
  pen.fillRect(1180, 590, 2220, 90);
  pen.globalCompositeOperation = "source-over";
  return finishPicture(picture, 0, VEIL_COLOUR);
}

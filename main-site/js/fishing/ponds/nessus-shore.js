// Fishing: the far shore of the Cistern (see ponds/nessus.js), painted on sheets that
// stand in the milk at their own depths.
//
// At the left stands a broken round column on courses of great pale blocks, with dark
// Vex works in the wound in its side. Under the tower lie smooth slabs and boulders
// with a wide flat-topped tree behind them. At the right two leaning slabs with moss
// on their tops stand beside a rough hump with white falls at its foot, and low ruins
// lie in the mist behind everything.
//
// The stones are solids at their real places (nessus-cut-stone.js), so light, shade
// and perspective fall as they would, and only the picture of them is flat.

import { inkOf, makeCragTile } from "../scene-cave.js";
import { countFor } from "../scene-parts.js";
import { makeNoiseTile, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { seededRandom } from "../fish-models.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { EYE, brightnessOf, cutBlock, cutBoulder, cutDrum, cutSlab, paintStones, slabFrontAt } from "./nessus-cut-stone.js";
import { paintBush, paintFlatTree, paintHangingMoss, paintSpit } from "./nessus-plants.js";

/* ------------------------------------------------------------------ */
/* Sheets                                                               */
/* ------------------------------------------------------------------ */

// A blank sheet from (left, bottom) to (right, top) in metres, standing `away` metres
// before the player, with `scale` points to a metre. Its pen works in metres, up as up.
function openSheet(left, bottom, right, top, away, scale) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((right - left) * scale);
  canvas.height = Math.round((top - bottom) * scale);
  const pen = canvas.getContext("2d");
  pen.setTransform(scale, 0, 0, -scale, -left * scale, top * scale);
  pen.lineCap = "round";
  return { canvas, pen, left, right, bottom, top, away, scale };
}

// Where a place in the world is seen on a sheet.
function onSheet(sheet, x, y, z) {
  const share = sheet.away / (EYE[2] - z);
  return [x * share, EYE[1] + (y - EYE[1]) * share];
}

// A soft round patch of light or mist on a sheet.
function paintPatch(pen, x, y, wide, tall, colour, cover) {
  pen.save();
  pen.translate(x, y);
  pen.scale(wide, tall);
  const patch = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  patch.addColorStop(0, inkOf(colour, cover));
  patch.addColorStop(0.45, inkOf(colour, cover * 0.45));
  patch.addColorStop(1, inkOf(colour, 0));
  pen.fillStyle = patch;
  pen.fillRect(-1, -1, 2, 2);
  pen.restore();
}

// Tells whether a place on a sheet is dark in `picture`, a copy of the sheet's points.
function isDarkAt(sheet, picture, x, y) {
  const column = Math.round((x - sheet.left) * sheet.scale);
  const row = Math.round((sheet.top - y) * sheet.scale);
  const spot = (row * picture.width + column) * 4;
  return picture.data[spot + 3] > 200 && picture.data[spot + 1] < 76;
}

// Lays a wash over what is already on the sheet, and nowhere else.
function tintPainted(pen, paint) {
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  paint();
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* The column at the left                                               */
/* ------------------------------------------------------------------ */

const COLUMN = { x: -47, z: -52, radius: 9.2 };

// Where the pale skin of the column ends, by how far across it is: a jagged slant that
// leaves a tall strip standing at the right.
const SKIN_EDGE = [[-57, 13.2], [-53.5, 14.4], [-50.4, 12.6], [-48.2, 14.8], [-45.4, 17.2], [-42.6, 15.2], [-41.2, 12.2], [-40.4, 8.6], [-39.4, 6.4], [-37, 5.6]];

// What the wound in the column's side is like at a place: broken stone under the edge
// of the skin, then the dark works. `cloud` and `coarse` are the noise there.
function columnBite(x, y, cloud, coarse) {
  const edge = stepBetween(SKIN_EDGE, x) + (cloud - 0.5) * 3 + (coarse - 0.5) * 3.4;
  const under = edge - y;
  const inside = smoothStep(-0.12, 0.12, under);
  // The rubble under the skin is thick at the right and thin at the left.
  const rubble = 1.1 + 3.4 * smoothStep(-49.5, -43.5, x) + (coarse - 0.5) * 3 + (cloud - 0.5) * 2;
  const works = smoothStep(rubble, rubble + 0.5, under) * smoothStep(-38.9, -39.7, x + (coarse - 0.5) * 0.6);
  // Higher up a long flake of the skin has come off the right side.
  const flake = smoothStep(-0.1, 0.14, x + 37.1 + 1.9 * smoothStep(14, 22, y) + (cloud - 0.5) * 2.2 + (coarse - 0.5) * 2.4) * smoothStep(11, 13.5, y + (coarse - 0.5) * 4);
  return {
    rough: Math.max(inside, flake * 0.8, smoothStep(0.9, 0.1, -under) * smoothStep(0.52, 0.62, coarse)),
    deep: Math.max(flake * 0.12, inside * (0.35 + 0.3 * smoothStep(0, 5, under))),
    works,
    overhang: 1 - 0.62 * inside * smoothStep(2.4, 0, under) - 0.5 * smoothStep(rubble + 2, rubble, under) * works,
  };
}

// The column, the courses of blocks at its foot and the bushes beside it.
function paintColumn(random, tile, paint, scale) {
  const sheet = openSheet(-66, -0.6, -15.5, 31, 41.4, scale);
  const { pen } = sheet;
  const airy = { wood: [74, 82, 62], dark: [66, 86, 66], light: [128, 152, 104], red: [150, 92, 76], redShare: 0.34, leaf: 0.075 };
  for (const bush of [[-30.2, 1.8, 7.4, 8.2], [-24.9, 1.2, 6.2, 4.6], [-34, 2.6, 5, 5.4]]) {
    const foot = onSheet(sheet, bush[0], bush[1], -57);
    paintBush(pen, random, { x: foot[0], y: foot[1], wide: bush[2] * 0.72, tall: bush[3] * 0.72, skirt: 3, leafiness: 0.42, look: airy });
  }
  const shaded = { isRound: true, light: [236, 244, 232], shade: [84, 102, 88], dirt: 0.6, haze: 0.06, round: 2.2, chips: 0, wear: 0.3, pits: 0.3 };
  const block = { light: [218, 230, 222], shade: [66, 84, 74], dirt: 0.8, pits: 0.42, haze: 0.08, wear: 0.24, round: 0.26, chips: 0.42 };
  const mossy = Object.assign({}, block, { moss: 0.7, mossLong: 0.7, dirt: 0.95, light: [196, 210, 198] });
  const stones = [
    cutDrum(random, { x: COLUMN.x, z: COLUMN.z, radius: COLUMN.radius, bottom: -2, top: 22.6, flare: 0.055 }, Object.assign({}, shaded, { biteAt: columnBite })),
    cutDrum(random, { x: COLUMN.x + 0.3, z: COLUMN.z, radius: COLUMN.radius + 1, bottom: 22.9, top: 44, flare: 0.03 }, shaded),
  ];
  // [x, foot, z, wide, tall, deep, turn, tilt], then whether moss grows on it.
  const blocks = [
    [-61.4, -1, -42.4, 7.6, 5.4, 7, 0.02, 0, 1], [-53.4, -1, -42.2, 6.6, 5.1, 7, -0.03, 0.01, 0], [-47.7, 2.9, -43.4, 5.6, 1.5, 6, 0.02, 0, 0], [-47.6, -1, -45.4, 6, 4.4, 5, 0, 0, 1],
    [-42.7, -1, -42.2, 5.4, 4.9, 7, 0.02, -0.012, 0], [-38.6, -1, -42.6, 2.5, 4.5, 6, -0.05, 0.01, 0],
    [-59.2, 4.3, -43.8, 12.4, 3.9, 6, 0.01, 0.004, 1], [-46, 4.0, -43.6, 13.6, 4.3, 6, -0.015, -0.006, 0],
    [-37.2, -1, -45.2, 3.6, 7.6, 4, 0.1, 0.02, 0], [-34.2, -1, -46.4, 3.4, 6.1, 4, -0.08, -0.02, 1], [-31.6, -1, -44.6, 5.2, 3.7, 5, 0.04, 0.012, 0], [-28.2, -1, -43.8, 2.2, 3.2, 4, -0.12, 0, 0],
    // Broken lumps on the second course, before the works.
    [-54.4, 8, -44.6, 4.4, 4.6, 3, 0.16, 0.09, 1], [-50.7, 8, -44.4, 3.2, 2.7, 3, -0.2, -0.05, 0], [-57.8, 8, -45, 3.4, 5.4, 3, 0.1, -0.07, 1], [-48, 8, -44.8, 2.2, 1.4, 2, 0.4, 0.06, 0],
  ];
  for (const row of blocks) {
    let look = block;
    if (row[8] === 1) {
      look = mossy;
    }
    stones.push(cutBlock(random, { x: row[0], y: row[1] + WATER_LEVEL, z: row[2], wide: row[3], tall: row[4], deep: row[5], turn: row[6], tilt: row[7], knocks: 4 }, look));
  }
  // Rubble at the edge of the milk.
  for (let piece = 0; piece < 44; piece += 1) {
    const x = -52 + random() * 34;
    const size = 0.16 + random() * random() * 0.75;
    stones.push(cutBlock(random, { x, y: WATER_LEVEL - size * 0.3, z: -41.7 - random() * 1.6, wide: size * (1 + random() * 1.4), tall: size * (0.7 + random() * 0.6), deep: size, turn: random() * 3, tilt: (random() - 0.5) * 0.5, knocks: 4 }, { haze: 0.05, wear: 0.1, round: 0.08, chips: 0.05, mist: 0.25, pits: 0.2 }));
  }
  paintStones(sheet, stones, paint);
  // Moss on the ledge at the foot of the blocks.
  for (const spit of [[-47.5, 11, 0.55], [-36, 7, 0.3], [-27, 6, 0.24]]) {
    paintSpit(pen, random, tile, { x: spit[0], y: WATER_LEVEL - 0.05, wide: spit[1], tall: spit[2], reeds: 40, sand: [122, 128, 82], shade: [62, 74, 48] });
  }
  // Struts and pipes in the works, and the small cyan lights that still burn there.
  const picture = pen.getImageData(0, 0, sheet.canvas.width, sheet.canvas.height);
  for (let strut = 0; strut < 26; strut += 1) {
    const x = -52 + random() * 11.4;
    const place = onSheet(sheet, x, 0, -45);
    const foot = 7.6 + random() * 1.4;
    const tall = 0.8 + random() * 4;
    const light = random() * 46;
    const cover = 0.25 + random() * 0.35;
    const thick = 0.04 + random() * 0.09;
    const top = foot + Math.min(tall, stepBetween(SKIN_EDGE, x) - foot - 5);
    // Only where the dark works show, never over a block or broken stone.
    if (top <= foot || !isDarkAt(sheet, picture, place[0], foot) || !isDarkAt(sheet, picture, place[0], top)) {
      continue;
    }
    pen.fillStyle = inkOf([50 + light, 64 + light, 52 + light * 0.8], cover);
    pen.fillRect(place[0], foot, thick, top - foot);
  }
  for (const lamp of [[-50.2, 11.4, 0.42], [-46.2, 10.3, 1.1], [-43.0, 9.0, 0.36], [-47.6, 9.2, 0.3]]) {
    const place = onSheet(sheet, lamp[0], lamp[1], -45);
    paintPatch(pen, place[0], place[1], lamp[2] * 1.1, lamp[2] * 0.5, [96, 214, 232], 0.7);
    paintPatch(pen, place[0], place[1], lamp[2] * 0.22, lamp[2] * 0.16, [232, 255, 255], 1);
  }
  return sheet;
}

/* ------------------------------------------------------------------ */
/* Under the tower                                                      */
/* ------------------------------------------------------------------ */

// The shallow slots cut into the back of the great white boulder, in two rows that
// run up it: dark on the side away from the light, with a bright worn rim below.
function paintCutSlots(pen, random) {
  // [x, y, how wide, how tall] each, on the sheet.
  const slots = [[-13.4, 3.42, 0.95, 0.3], [-12.05, 3.72, 0.9, 0.34], [-10.8, 3.98, 0.62, 0.26], [-12.4, 3.0, 1.15, 0.32], [-10.85, 3.3, 1.2, 0.36], [-9.25, 3.62, 0.8, 0.28]];
  for (const slot of slots) {
    const [x, y, wide, tall] = slot;
    const rise = wide * (0.2 + random() * 0.06);
    // The bright rim first, then the hollow a little above it.
    for (const layer of [[-0.06, [240, 246, 238], 0.7], [0, [138, 156, 142], 0.8], [0.12, [82, 102, 90], 0.55]]) {
      pen.fillStyle = inkOf(layer[1], layer[2]);
      pen.beginPath();
      pen.moveTo(x + random() * 0.05, y + layer[0]);
      pen.lineTo(x + wide * 0.5, y + layer[0] + rise * 0.5 + (random() - 0.5) * 0.05);
      pen.lineTo(x + wide + random() * 0.05, y + layer[0] + rise);
      pen.lineTo(x + wide * 0.92 + tall, y + rise + tall);
      pen.lineTo(x + tall * 1.1 + random() * 0.08, y + tall + (random() - 0.5) * 0.04);
      pen.closePath();
      pen.fill();
    }
  }
}

// The slabs and boulders in the middle, the flat-topped tree and the spits of sand.
function paintMiddle(random, tile, paint, scale) {
  const sheet = openSheet(-27, -0.6, 19, 13.4, 43.4, scale);
  const { pen } = sheet;
  // A long hill of broken stone behind it, rising to the right.
  const far = { light: [176, 186, 164], shade: [92, 112, 92], dirt: 0.9, moss: 0.55, mossLong: 1.4, haze: 0.42, wear: 0.7, round: 0.5, chips: 0.6 };
  const hill = [];
  for (const row of [[-25, 2.6, 9, 0.05], [-19, 3.9, 9, 0.16], [-13, 5.6, 9, 0.15], [-7.4, 7.2, 8, 0.12], [-1, 7.4, 9, -0.04], [5, 6.2, 8, -0.12], [11, 4.6, 8, -0.2]]) {
    hill.push(cutBlock(random, { x: row[0], y: -2.6, z: -62, wide: row[2] + 2, tall: row[1] + 2.4, deep: 6, turn: (random() - 0.5) * 0.4, tilt: row[3], knocks: 7 }, far));
  }
  paintStones(sheet, hill, paint);
  const airy = { wood: [70, 80, 60], dark: [60, 84, 62], light: [118, 138, 94], red: [142, 90, 72], redShare: 0.22, leaf: 0.075 };
  for (const bush of [[12.6, 0.4, 6.6, 5.6], [16, 0.2, 4.6, 4.4], [-18, 2.4, 5, 3.4]]) {
    const foot = onSheet(sheet, bush[0], bush[1], -55);
    paintBush(pen, random, { x: foot[0], y: foot[1], wide: bush[2] * 0.8, tall: bush[3] * 0.8, skirt: 10, leafiness: 0.65, look: airy });
  }
  const treeFoot = onSheet(sheet, -2.6, 4.4, -53);
  paintFlatTree(pen, random, tile, {
    x: treeFoot[0], y: treeFoot[1], left: 7.4, right: 9.2, top: 5.9, thick: 1.25,
    look: { wood: [52, 56, 44], dark: [34, 46, 36], light: [76, 80, 58], red: [126, 58, 46], redShare: 0.36, leaf: 0.1 },
  });

  const pale = { light: [232, 240, 230], shade: [82, 104, 90], dirt: 0.5, pits: 0.3, haze: 0.07, wear: 0.34, round: 0.75, chips: 0.32, mist: 0.45 };
  const shady = Object.assign({}, pale, { light: [176, 188, 168], shade: [62, 82, 66], dirt: 0.85, moss: 0.35, mossLong: 1.1 });
  const sharp = Object.assign({}, pale, { round: 0.24, chips: 0.5, wear: 0.26, dirt: 0.65, haze: 0.12 });
  const rusty = Object.assign({}, sharp, { light: [196, 190, 172], shade: [66, 76, 62], dirt: 0.9, moss: 0.5, mossLong: 1.6 });
  const stones = [
    // The great smooth slab, lying with its white back to the light.
    cutSlab(random, { outline: [[-21.8, -2, 0], [-1.8, -2, 0.2], [-0.8, 3.6, 0], [-3.4, 6.0, 0], [-7.6, 7.2, 0], [-14.4, 6.6, 0], [-21, 4.9, 0.3], [-22.4, 3.4, 0.2]], front: -49.6, deep: 9, facing: [-0.1, 0.1, 1] }, Object.assign({}, shady, { moss: 0.12 })),
    cutBoulder(random, { middle: [-10.6, 2.8, -53.2], radii: [12.4, 5.2, 5.6], turn: -0.06, cuts: 24, lines: [[[0.12, 0.8, 0.62], 0.8, 0]] }, pale),
    // The long low boulders before it.
    cutBoulder(random, { middle: [-13.6, 0.5, -47.4], radii: [6.6, 3.4, 3.2], turn: 0.12, lines: [[[-0.3, 0.8, 0.5], 0.78, 0]] }, Object.assign({}, pale, { light: [212, 222, 208], dirt: 0.75 })),
    cutBoulder(random, { middle: [-6.4, 0.6, -46.8], radii: [5, 3.5, 2.8], turn: -0.1, lines: [[[0.2, 0.7, 0.7], 0.8, 0]] }, pale),
    cutBlock(random, { x: -1.7, y: -1.2, z: -46.8, wide: 2.8, tall: 4.7, deep: 3.4, turn: 0.2, tilt: 0.03 }, Object.assign({}, sharp, { round: 0.5 })),
    // The white boulder that slopes away to the right.
    cutSlab(random, { outline: [[0.6, -2, 0.2], [14.2, -2, 0], [12.8, 1.0, 0.1], [8, 3.6, 0.1], [4.2, 5.4, 0.3], [2.4, 5.3, 0.4], [1.2, 3, 0.3]], front: -46.2, deep: 5, facing: [0.12, 0.44, 0.9] }, pale),
    cutBoulder(random, { middle: [3.6, 0.9, -46.6], radii: [4.4, 3.6, 2.6], turn: 0.3 }, pale),
    // The low sheet of rock that slides under the milk.
    cutSlab(random, { outline: [[-6.6, -2, 0], [7.4, -2, 0], [4.6, 0.9, 0.1], [1.6, 1.4, 0.1], [-4.4, 0.25, 0]], front: -44.2, deep: 3, facing: [0, 0.6, 0.8] }, Object.assign({}, pale, { round: 0.5, dirt: 0.35 })),
    // The standing blocks behind.
    cutBlock(random, { x: 3.1, y: -1, z: -50.8, wide: 5.4, tall: 8.0, deep: 4, turn: 0.24, tilt: 0.05, knocks: 9 }, Object.assign({}, shady, { moss: 0.6 })),
    cutBlock(random, { x: 6.9, y: -1, z: -49.6, wide: 3.7, tall: 9.6, deep: 4, turn: -0.2, tilt: -0.02, knocks: 7 }, sharp),
    cutBlock(random, { x: 10.6, y: 3.9, z: -50, wide: 3.5, tall: 3.6, deep: 4, turn: 0.12, tilt: -0.07, knocks: 7 }, rusty),
    cutBlock(random, { x: 10.7, y: -1, z: -49.8, wide: 3.9, tall: 4.6, deep: 4, turn: 0.06, tilt: -0.02, knocks: 7 }, sharp),
    cutBlock(random, { x: 12.6, y: -1, z: -48, wide: 4.2, tall: 3.0, deep: 3, turn: -0.12, tilt: -0.05, knocks: 7 }, sharp),
    // Loose boulders at the left.
    cutBoulder(random, { middle: [-23, 0.2, -49], radii: [3, 2.6, 2.4] }, shady),
    cutBoulder(random, { middle: [-19.6, 0.1, -48], radii: [2.6, 1.9, 2] }, Object.assign({}, pale, { dirt: 0.8 })),
    cutBlock(random, { x: -21.6, y: 1.4, z: -51.4, wide: 3, tall: 3.2, deep: 2, turn: 0.3, tilt: 0.16 }, sharp),
  ];
  for (let piece = 0; piece < 26; piece += 1) {
    const size = 0.2 + random() * random() * 0.9;
    stones.push(cutBoulder(random, { middle: [-24 + random() * 40, WATER_LEVEL + size * 0.1, -44.4 - random() * 1.4], radii: [size * (1 + random()), size * 0.7, size], turn: random() * 3, cuts: 13 }, Object.assign({}, pale, { round: 0.14, wear: 0.1, chips: 0.04 })));
  }
  paintStones(sheet, stones, paint);
  tintPainted(pen, function paintSlots() {
    paintCutSlots(pen, random);
  });
  // Dead red moss low on the stones, and cracks full of shade.
  tintPainted(pen, function paintRust() {
    for (let stain = 0; stain < 150; stain += 1) {
      const x = 9.6 + random() * 2.6;
      const place = onSheet(sheet, x, 7.4 - random() * random() * 2.6, -49);
      paintPatch(pen, place[0], place[1], 0.04 + random() * 0.14, 0.08 + random() * 0.4, [98, 60, 44], 0.2 + random() * 0.24);
    }
  });
  const sand = { sand: [176, 160, 112], shade: [98, 90, 62] };
  for (const spit of [[-7.4, 10.4, 0.62, 130], [2.2, 3.6, 0.3, 34], [8.6, 4.8, 0.26, 40], [-14.6, 5, 0.24, 30]]) {
    paintSpit(pen, random, tile, Object.assign({ x: spit[0], y: WATER_LEVEL - 0.06, wide: spit[1], tall: spit[2], reeds: spit[3] }, sand));
  }
  return sheet;
}

/* ------------------------------------------------------------------ */
/* The slabs at the right                                               */
/* ------------------------------------------------------------------ */

// Where the pale skin of the hump gives way to broken, mossy rock.
function humpBite(x, y, cloud, coarse) {
  const rough = smoothStep(0.44, 0.62, cloud * 0.7 + coarse * 0.3 + 0.05 * smoothStep(9, 3, y));
  return { rough, deep: rough * 0.3, works: 0, overhang: 1 - 0.25 * rough };
}

// The dark works let into the slabs, high up under a ledge of rock.
function ledgeBite(x, y, cloud, coarse) {
  const works = smoothStep(11.4, 11.0, y + (coarse - 0.5) * 0.7);
  return { rough: 0.7 * smoothStep(12.6, 12, y + (cloud - 0.5) * 2), deep: 0, works, overhang: 1 - 0.5 * works };
}

// The leaning slabs, the hump with the falls beside them, and the mound at their foot.
function paintRight(random, tile, paint, scale) {
  const sheet = openSheet(13.6, -0.6, 74, 18.4, 43.4, scale);
  const { pen } = sheet;
  const bushy = { wood: [54, 64, 48], dark: [48, 70, 50], light: [104, 126, 86], red: [124, 84, 64], redShare: 0.1, leaf: 0.075 };
  const hump = { light: [218, 226, 212], shade: [84, 108, 88], dirt: 0.8, moss: 0.4, mossLong: 1.2, haze: 0.22, wear: 0.9, round: 0.5, chips: 0.7, biteAt: humpBite };
  const face = { light: [166, 196, 174], shade: [76, 108, 88], dirt: 0.85, pits: 0.24, moss: 0.95, mossLong: 2.6, patches: 0.22, haze: 0.2, wear: 0.34, round: 0.34, chips: 0.4, mist: 1 };
  const dim = Object.assign({}, face, { light: [146, 178, 156], shade: [66, 98, 78], haze: 0.24, moss: 0.8 });
  const great = { outline: [[31.6, -2, 0], [40.6, -2, 0], [44.6, 15.1, 0.05], [29.6, 17.2, 0.02], [27.9, 11.6, 0.04]], front: -48, deep: 6, facing: [-0.1, -0.05, 1] };
  const back = { outline: [[39, -2, 0], [60, -2, 0], [58, 11.6, 0.3], [50, 14.4, 0.2], [43, 15.6, 0.05]], front: -51.4, deep: 6, facing: [0.12, 0.02, 1] };
  const last = { outline: [[57.8, -2, 0], [77, -2, 0.5], [75.4, 5.4, 0.6], [72.4, 10.6, 0.5], [68.6, 12.4, 0.4], [61.8, 11.2, 0.2]], front: -46.4, deep: 6, facing: [-0.12, 0.05, 1] };
  const stones = [
    // The hump.
    cutSlab(random, { outline: [[17, -2, 0], [31, -2, 0], [31, 13.4, 0], [28, 13.6, 0.5], [25.2, 12.6, 0.6], [22.6, 9.8, 0.6], [20.4, 7.4, 0.5], [18.4, 3.4, 0.5]], front: -57, deep: 7, facing: [-0.16, 0.2, 1] }, hump),
    cutBlock(random, { x: 26.4, y: -1, z: -52, wide: 3.4, tall: 9.4, deep: 3, turn: 0.4, tilt: 0.12, knocks: 9 }, Object.assign({}, hump, { light: [150, 164, 136], moss: 0.9, mossLong: 4 })),
    cutBlock(random, { x: 18.6, y: -1, z: -53.6, wide: 3.4, tall: 4.2, deep: 3, turn: -0.3, tilt: 0.18, knocks: 9 }, Object.assign({}, hump, { light: [150, 164, 136], moss: 0.8, mossLong: 3 })),
    // The white sheet that the falls run over.
    cutBlock(random, { x: 22.4, y: -1, z: -53, wide: 6, tall: 5.4, deep: 2, turn: 0.1, lean: -0.3, tilt: -0.05 }, { light: [238, 244, 242], shade: [140, 160, 156], haze: 0.1, wear: 0.4, dirt: 0.2 }),
    // The great leaning slab.
    cutSlab(random, great, Object.assign({}, face, { mossLong: 5 })),
    // The slab it leans on, further back, and the one that has slipped down before that.
    cutSlab(random, back, Object.assign({}, dim, { biteAt: ledgeBite })),
    cutSlab(random, { outline: [[38.6, -2, 0], [57.4, -2, 0], [60.6, 9.4, 0.35], [57.6, 10.4, 0.3], [47, 11.4, 0.12], [43.8, 10.2, 0]], front: -48.4, deep: 3, facing: [0.1, 0.12, 1] }, Object.assign({}, face, { moss: 0.3, mossLong: 0.8, light: [186, 212, 196] })),
    cutSlab(random, last, dim),
    cutBlock(random, { x: 52.8, y: 12.6, z: -50.6, wide: 7.4, tall: 2.0, deep: 3, turn: 0.1, tilt: -0.12, knocks: 8 }, hump),
    // The mound and its white rock.
    cutBoulder(random, { middle: [49.6, -0.6, -45.6], radii: [8.6, 3.6, 2.6], turn: 0.05, lines: [[[0, 0.8, 0.5], 0.7, 0.4]] }, { light: [176, 172, 128], shade: [84, 98, 68], dirt: 0.7, moss: 0.5, mossLong: 1, haze: 0.12, wear: 0.5, round: 0.9, chips: 0.2 }),
    cutBoulder(random, { middle: [50.6, -0.5, -43.8], radii: [5, 2.0, 1.6], turn: 0.05 }, { light: [226, 236, 228], shade: [120, 144, 132], haze: 0.1, round: 0.6, dirt: 0.3 }),
    cutBlock(random, { x: 53, y: 0.8, z: -44, wide: 3.4, tall: 0.8, deep: 1, turn: 0.2, tilt: -0.24 }, { light: [196, 140, 104], shade: [104, 78, 60], haze: 0.1, dirt: 0.6 }),
  ];
  // Rubble where the falls land, and along the feet of the slabs.
  for (let piece = 0; piece < 34; piece += 1) {
    let x = 15 + random() * 12;
    if (piece > 22) {
      x = 28 + random() * 34;
    }
    const size = 0.25 + random() * random() * 1.1;
    let light = [224, 230, 218];
    if (random() < 0.2) {
      light = [186, 142, 112];
    }
    stones.push(cutBoulder(random, { middle: [x, WATER_LEVEL + size * 0.05, -44.6 - random() * 2.6], radii: [size * (0.9 + random()), size * 0.75, size], turn: random() * 3, cuts: 12 }, { light, haze: 0.1, wear: 0.16, round: 0.1, chips: 0.1 }));
  }
  paintStones(sheet, stones, paint);

  // White water over the sheet, in threads that lie apart.
  tintPainted(pen, function paintFoam() {
    for (let thread = 0; thread < 190; thread += 1) {
      const place = onSheet(sheet, 19.8 + random() * 5.6, 0, -52);
      const top = 3.6 + random() * 0.8 - Math.abs(random() - 0.5);
      const start = top - random() * 2.4;
      pen.strokeStyle = inkOf([236, 246, 250], 0.1 + random() * 0.4);
      pen.lineWidth = 0.02 + random() * 0.08;
      pen.beginPath();
      pen.moveTo(place[0], start);
      pen.lineTo(place[0] + (random() - 0.5) * 0.2, start - 0.4 - random() * 1.8);
      pen.stroke();
    }
  });
  // Bushes that climb the hump beside the slab.
  for (const bush of [[28, 5.6, 3.4, 5.6, 8], [26.6, 1.4, 4.2, 6.6, 14], [24.7, 0.1, 3.6, 3.4, 12], [28.2, 0.1, 3.4, 3.8, 12], [17.6, 0.1, 3.8, 5, 12]]) {
    const foot = onSheet(sheet, bush[0], bush[1], -52);
    paintBush(pen, random, { x: foot[0], y: foot[1], wide: bush[2] * 0.8, tall: bush[3] * 0.8, skirt: bush[4], leafiness: 0.6, look: bushy });
  }
  const sprig = onSheet(sheet, 51, 13.6, -51);
  paintBush(pen, random, { x: sprig[0], y: sprig[1], wide: 1.9, tall: 1.7, skirt: 0, leafiness: 0.5, look: Object.assign({}, bushy, { redShare: 0.05, leaf: 0.08 }) });
  // Moss on the tops, thickest where the slabs meet.
  const greens = { dark: [48, 76, 46], light: [92, 122, 72] };
  // Each row: the slab, places along its top, how long the moss is there, how much grows.
  const rows = [
    [great, [[29.7, 17.2], [34, 16.6], [38, 16.0], [42, 15.5], [44.6, 15.1]], [0.9, 1.6, 3.6, 5.2, 3.6], [0.1, 0.35, 0.75, 1, 0.9]],
    [back, [[49.6, 14.5], [54, 13], [58, 11.6]], [2.2, 1.2, 0.8], [0.7, 0.4, 0.2]],
    [last, [[61.8, 11.2], [68.6, 12.4], [72.4, 10.6]], [1.2, 2.2, 1.4], [0.3, 0.6, 0.4]],
  ];
  for (const row of rows) {
    const line = row[1].map(function placeOnSlab(place) {
      return onSheet(sheet, place[0], place[1], slabFrontAt(row[0], place[0], place[1]));
    });
    paintHangingMoss(pen, random, tile, { line, longs: row[2], shares: row[3], dark: [48, 76, 46], light: [92, 122, 72] });
  }
  // One cyan light in the works, and spray where stone meets milk.
  const lamp = onSheet(sheet, 46.4, 11.5, -48);
  paintPatch(pen, lamp[0], lamp[1], 0.7, 0.32, [96, 214, 232], 0.5);
  paintPatch(pen, lamp[0], lamp[1], 0.14, 0.1, [232, 255, 255], 1);
  tintPainted(pen, function paintSpray() {
    for (const spray of [[21, 5, 1.6, 0.6], [34, 8, 2.4, 0.34], [38, 4, 2.6, 0.4], [60, 9, 1.8, 0.3]]) {
      paintPatch(pen, spray[0], 0.1, spray[1], spray[2], [204, 226, 224], spray[3]);
    }
  });
  return sheet;
}

/* ------------------------------------------------------------------ */
/* Ruins in the mist                                                    */
/* ------------------------------------------------------------------ */

// Low broken walls far behind, on both sides: courses of long blocks along the far edge
// of the lake, which curves towards the player at both ends. None stand behind the
// tower, whose own foot is there.
function paintRuins(random, tile, paint, scale) {
  const sheet = openSheet(-104, -0.6, 104, 9.4, 46, scale);
  const look = { light: [196, 218, 202], shade: [104, 142, 120], haze: 0.6, dirt: 0.8, moss: 0.4, mossLong: 2, wear: 0.7, round: 0.4, chips: 0.6, mist: 0.9 };
  const stones = [];
  let x = -112;
  while (x < 108) {
    const wide = 4 + random() * 9;
    const middle = x + wide / 2;
    x += wide * (0.72 + random() * 0.24);
    const away = Math.max(47, 22 + 68 * Math.sqrt(Math.max(0, 1 - (middle / 104) * (middle / 104))));
    if (middle / away > -0.12 && middle / away < 0.3) {
      continue;
    }
    const swell = noiseAt(tile, middle * 2.6 + 60, 20);
    const tall = (2.6 + 8 * smoothStep(0.3, 0.75, swell) * (0.6 + random() * 0.5)) * (0.4 + 0.6 * away / 90);
    const turn = Math.atan2(-middle, away) * 0.7 + (random() - 0.5) * 0.3;
    stones.push(cutBlock(random, { x: middle, y: -1.4, z: -away - random() * 3, wide: wide + 1.6, tall: tall + 1.2, deep: 6, turn, tilt: (random() - 0.5) * 0.06, knocks: 6 }, look));
    if (random() < 0.4) {
      stones.push(cutBlock(random, { x: middle, y: -1.4, z: 2 - away, wide: 2 + random() * 5, tall: 1.8 + random() * 1.6, deep: 3, turn: turn + (random() - 0.5) * 0.6, tilt: (random() - 0.5) * 0.2, knocks: 6 }, look));
    }
  }
  paintStones(sheet, stones, paint);
  return sheet;
}

/* ------------------------------------------------------------------ */
/* Standing the sheets up                                               */
/* ------------------------------------------------------------------ */

// A material that shows painted colours as they are: it undoes the tone mapping of this
// pond ("neutral", which only takes a little off each colour). `weather` holds how
// bright the day is, how much haze the rain brings, its colour, and a strike's flash.
function makeSheetMaterial(THREE, map, weather, hazeShare) {
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4, fog: false });
  material.onBeforeCompile = function showAsPainted(shader) {
    Object.assign(shader.uniforms, weather);
    shader.fragmentShader = "uniform float dayLight;\nuniform float dayHaze;\nuniform float dayFlash;\nuniform vec3 hazeColour;\n" + shader.fragmentShader.replace("#include <opaque_fragment>", [
      "#include <opaque_fragment>",
      "vec3 painted = mix(gl_FragColor.rgb * dayLight, hazeColour, clamp(dayHaze * " + hazeShare.toFixed(3) + ", 0.0, 1.0));",
      "gl_FragColor.rgb = painted * (1.0 + 0.7 * dayFlash) + 0.03;",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "cistern-sheet-" + hazeShare.toFixed(3);
  };
  // Nothing else knows this picture, so it goes when the sheet does.
  material.addEventListener("dispose", function freeMap() {
    map.dispose();
  });
  return material;
}

// Paints the far shore and stands it up. `marble` and `panels` are the canvases of the
// painted stone and of the painted Vex panels. Returns the weather's uniforms for
// setShoreWeather().
export function addFarShore(THREE, context, marble, panels) {
  const { group, quality, settings } = context;
  const random = seededRandom(617);
  const tile = makeNoiseTile(random);
  const paint = { tile, crags: makeCragTile(random), marble: brightnessOf(marble), panels: brightnessOf(panels) };
  const share = countFor(quality, 1, 0.68, 0.42);
  const weather = { dayLight: { value: 1 }, dayHaze: { value: 0 }, dayFlash: { value: 0 }, hazeColour: { value: new THREE.Color(settings.rainFog) } };
  const rows = [
    { sheet: paintRuins(random, tile, paint, 19 * share), haze: 1, order: 1.05 },
    { sheet: paintColumn(random, tile, paint, 31 * share), haze: 0.66, order: 1.1 },
    { sheet: paintRight(random, tile, paint, 29 * share), haze: 0.74, order: 1.12 },
    { sheet: paintMiddle(random, tile, paint, 32 * share), haze: 0.72, order: 1.14 },
  ];
  for (const row of rows) {
    const { sheet } = row;
    const map = new THREE.CanvasTexture(sheet.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = countFor(quality, 4, 2, 1);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sheet.right - sheet.left, sheet.top - sheet.bottom), makeSheetMaterial(THREE, map, weather, row.haze));
    mesh.position.set((sheet.left + sheet.right) / 2, (sheet.top + sheet.bottom) / 2, EYE[2] - sheet.away);
    mesh.renderOrder = row.order;
    group.add(mesh);
  }
  return weather;
}

// Greys, dims and lights the far shore with the weather (`look` as the pond gets it).
export function setShoreWeather(weather, look) {
  weather.dayLight.value = 1 - 0.12 * look.cloudiness - 0.36 * look.storminess;
  weather.dayHaze.value = 0.32 * look.cloudiness + 0.2 * look.storminess;
  weather.dayFlash.value = 0.8 * look.lightningGlow;
}

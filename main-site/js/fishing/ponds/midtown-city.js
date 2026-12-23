// Fishing: the sky and the city painted for Midtown (see ponds/midtown.js).
//
// Everything is in the places of a drawing 1680 wide and 944 high: the view down the
// canal, with the horizon 692 down it. Straight edges of buildings run toward that
// horizon, so rows of windows are written as shares of the way down to it (0 at the
// roof, 1 at the horizon). Colours are written as they should look on the screen
// (see scene-paintings.js).

import { fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the view across the drawing, its horizon, and how much of a metre
// one of its points is, one metre out.
export const SHOT = { middle: 770, seaLine: 692, pointShare: 0.001 };

// The colour of the blue haze, under the edges of every picture.
export const VEIL_COLOUR = "150, 166, 200";

// The buildings are a little lower than the real ones, so their roofs are in the
// picture: heights over this line shrink to this share.
const SQUASH_LINE = 590;
const SQUASH_SHARE = 0.85;

/* ------------------------------------------------------------------ */
/* Tools                                                                */
/* ------------------------------------------------------------------ */

// Where a place this far down the real view comes in the drawing.
function squash(down) {
  if (down >= SQUASH_LINE) {
    return down;
  }
  return SQUASH_LINE - (SQUASH_LINE - down) * SQUASH_SHARE;
}

// Goes from one colour ([red, green, blue]) to another.
function blend(from, to, share) {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
}

// One flat side of a building: its left and right edges, how far down its roof is at
// each, and how far down it goes.
export function makeSide(left, topLeft, right, topRight, foot) {
  return { left, topLeft: squash(topLeft), right, topRight: squash(topRight), foot };
}

// How far down a side a row is: `share` of the way from its roof to the horizon,
// `along` of the way across it.
function rowAt(side, along, share) {
  const top = side.topLeft + (side.topRight - side.topLeft) * along;
  return top + (SHOT.seaLine - top) * share;
}

// Fills the part of a side between two shares across and two shares down.
function fillPart(pen, side, from, to, high, low, colour) {
  const left = side.left + (side.right - side.left) * from;
  const right = side.left + (side.right - side.left) * to;
  fillShape(pen, [
    [left, Math.min(side.foot, rowAt(side, from, high))], [right, Math.min(side.foot, rowAt(side, to, high))],
    [right, Math.min(side.foot, rowAt(side, to, low))], [left, Math.min(side.foot, rowAt(side, from, low))],
  ], colour);
}

// Paints a side: `light` at the top going to `haze` at its foot, with faint stains and
// the joints between its panels.
export function paintSide(pen, random, side, light, haze) {
  const shade = pen.createLinearGradient(0, Math.min(side.topLeft, side.topRight), 0, side.foot);
  shade.addColorStop(0, light);
  shade.addColorStop(1, haze);
  fillPart(pen, side, 0, 1, 0, 3, shade);
  const wide = side.right - side.left;
  for (let stain = 0; stain < wide * 0.5; stain += 1) {
    const from = random();
    const high = random() * 0.8;
    const dark = random() < 0.5;
    let colour = "rgba(255, 250, 248, 0.05)";
    if (dark) {
      colour = "rgba(38, 48, 88, 0.05)";
    }
    fillPart(pen, side, from, Math.min(1, from + (1 + random() * 5) / wide), high, high + 0.05 + random() * 0.3, colour);
  }
}

// Rows of windows or slats across a side, from share `high` to share `low`, one every
// `pitch`, each `thick` deep. A few are lit by the sky.
function paintRows(pen, random, side, area, look) {
  const { from, to, high, low } = area;
  const { pitch, thick, colour, glass } = look;
  for (let share = high; share < low; share += pitch) {
    fillPart(pen, side, from, to, share, share + thick, colour);
    if (glass !== undefined && random() < 0.3) {
      const start = from + random() * (to - from) * 0.7;
      fillPart(pen, side, start, Math.min(to, start + (to - from) * (0.1 + random() * 0.4)), share, share + thick * 0.7, glass);
    }
  }
}

// The city's own sign: a strip of thick bars, joined by turns into a kind of maze.
function paintMaze(pen, random, side, area, colour) {
  const { from, to, high, low, pitch } = area;
  const wide = to - from;
  let row = 0;
  for (let share = high; share < low; share += pitch) {
    let start = from;
    let end = from + wide * 0.62;
    if (row % 3 === 1) {
      start = from + wide * 0.34;
      end = to;
    }
    if (row % 5 !== 4) {
      fillPart(pen, side, start, end, share, share + pitch * 0.42, colour);
    }
    if (random() < 0.72) {
      const post = from + wide * (0.3 * Math.floor(random() * 3) + 0.04);
      fillPart(pen, side, post, post + wide * 0.26, share, share + pitch * 1.3, colour);
    }
    row += 1;
  }
}

// Weather for everything that is built: a square picture of dark smears and pale worn
// places, mostly running down, to lay over the paintings again and again.
export function makeGrime(tile) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1024;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(512, 1024);
  for (let row = 0; row < 1024; row += 1) {
    for (let column = 0; column < 512; column += 1) {
      // Whole shares of the noise's 256 points, so that it tiles.
      const broad = noiseAt(tile, column * 0.5, row * 0.5);
      const runs = (noiseAt(tile, column * 2 + 17, row * 0.25 + 90) + noiseAt(tile, column * 2 + 17, row * 0.25 + 96) + noiseAt(tile, column * 2 + 17, row * 0.25 + 103)) / 3;
      const fine = noiseAt(tile, column * 4 + 60, row * 2 + 31);
      const wear = broad * 0.42 + runs * 0.4 + fine * 0.18 - 0.5;
      const spot = (row * 512 + column) * 4;
      if (wear < 0) {
        image.data[spot] = 26;
        image.data[spot + 1] = 28;
        image.data[spot + 2] = 48;
        image.data[spot + 3] = Math.min(255, -wear * 620);
      } else {
        image.data[spot] = 240;
        image.data[spot + 1] = 236;
        image.data[spot + 2] = 232;
        image.data[spot + 3] = Math.min(255, wear * 260);
      }
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Lays grime over what is painted: `size` is how many of the drawing's points one
// copy of it covers, `strength` how much of it shows (0 to 1), and `dark` how much
// darker (0 to 1) everything gets in the evening light.
export function weatherPicture(picture, grime, size, strength, dark) {
  const { pen, left, top, right, bottom } = picture;
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = "rgba(38, 40, 66, " + dark + ")";
  pen.fillRect(left, top, right - left, bottom - top);
  pen.globalAlpha = strength;
  pen.translate(left, top);
  pen.scale(size / 512, size / 512);
  pen.fillStyle = pen.createPattern(grime, "repeat");
  pen.fillRect(0, 0, ((right - left) * 512) / size, ((bottom - top) * 512) / size);
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// How far down the drawing the top of a wide view is, and how much the real sky is
// squeezed under it.
const SKY_TOP = 232;
const SKY_SQUEEZE = 0.62;

// The clouds, in the places of the real view: [across, down, half as wide, half as
// high, how thick] each. Those above 0 are only in a tall view.
const CLOUDS = [
  [930, 232, 105, 74, 1.15], [1030, 262, 70, 40, 0.8], [790, 112, 50, 74, 0.55], [650, 84, 42, 34, 0.7], [640, 142, 60, 26, 0.6], [560, 190, 80, 48, 0.75],
  [1110, 130, 110, 100, 0.8], [1380, 170, 130, 140, 1.15], [1500, 90, 220, 130, 1.1], [1290, 230, 110, 60, 0.75], [1120, 372, 74, 18, 0.7], [1600, 220, 130, 50, 0.7],
  [250, 60, 260, 40, 0.4], [-200, 180, 330, 90, 0.75], [-800, 120, 420, 140, 0.95], [2100, 120, 380, 140, 1], [2800, 200, 420, 150, 0.95],
  [900, -180, 260, 90, 0.9], [560, -330, 200, 80, 0.75], [1250, -420, 300, 110, 0.9], [760, -560, 240, 80, 0.7],
];

// How thick the clouds are at a place in the real sky.
function cloudAt(tile, across, down) {
  let thick = 0;
  for (const cloud of CLOUDS) {
    const right = (across - cloud[0]) / cloud[2];
    const low = (down - cloud[1]) / cloud[3];
    const near = right * right + low * low;
    if (near < 4) {
      thick = Math.max(thick, cloud[4] * (1 - near * 0.42));
    }
  }
  if (thick <= 0) {
    return 0;
  }
  const billow = noiseAt(tile, across * 0.17 + 30, down * 0.2) * 0.5 + noiseAt(tile, across * 0.44 + 60, down * 0.5 + 20) * 0.32 + noiseAt(tile, across * 1.1 + 9, down * 1.3 + 110) * 0.18;
  return thick * 0.7 + (billow - 0.55) * 2.1;
}

// A lilac and blue evening sky with a little pink high up, white billows to the right
// of the towers and a long dark bank of cloud low over the city. `step` is how many
// of the drawing's points each painted one covers.
export function paintSky(tile, step) {
  const picture = openPicture(-1500, -240, 3400, 720, 0.5);
  const high = [112, 118, 154];
  const middle = [142, 170, 202];
  const low = [146, 166, 182];
  const pink = [176, 138, 160];
  const violet = [126, 122, 150];
  const soft = paintSoftly(picture, step, (across, drawn) => {
    const down = (drawn - SKY_TOP) / SKY_SQUEEZE;
    let colour = blend(high, middle, smoothStep(-60, 300, down));
    colour = blend(colour, low, smoothStep(360, 560, down));
    // Lilac on the left, clearest blue to the right of the towers.
    colour = blend(colour, violet, 0.7 * smoothStep(800, 300, across) * smoothStep(600, 260, down));
    const streak = noiseAt(tile, across * 0.12 + down * 0.1, down * 0.42 + 40) * 0.62 + noiseAt(tile, across * 0.4, down * 1.2 + 80) * 0.38;
    colour = blend(colour, pink, 0.85 * smoothStep(0.42, 0.66, streak) * smoothStep(210, 20, down) * smoothStep(1500, 900, across));
    colour = blend(colour, [198, 206, 218], 0.34 * smoothStep(0.5, 0.78, streak) * smoothStep(80, 220, down));
    // The dark bank low on the right, with a pale yellow gleam under it.
    const ragged = (noiseAt(tile, across * 0.12, 12) - 0.5) * 60 + (noiseAt(tile, across * 0.5, 70) - 0.5) * 24;
    const bankEdge = stepBetween([[900, 440], [1100, 385], [1300, 325], [1560, 285], [1900, 270], [3400, 290]], across) + ragged;
    const bank = smoothStep(bankEdge - 8, bankEdge + 60, down) * smoothStep(930, 1260, across);
    colour = blend(colour, blend([98, 110, 132], [158, 176, 152], smoothStep(400, 520, down + (streak - 0.5) * 90)), 0.88 * bank);
    const thick = cloudAt(tile, across, down);
    if (thick > 0.05) {
      // Lit from the right and above.
      const light = Math.min(1, Math.max(0, 0.42 + (thick - cloudAt(tile, across + 20, down - 26)) * 1.1));
      colour = blend(colour, blend([122, 134, 160], [206, 215, 214], light), 0.86 * smoothStep(0.05, 0.55, thick));
    }
    return [colour[0], colour[1], colour[2], 255];
  });
  const { pen } = picture;
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  return picture;
}

/* ------------------------------------------------------------------ */
/* The city far off                                                     */
/* ------------------------------------------------------------------ */

// The buildings to the right of the towers, furthest first: [left, corner, right,
// top, how lit its right side is (0 to 1), how near (0 to 1)] each.
const FAR_BLOCKS = [
  [962, 998, 1012, 432, 0.4, 0.1], [1008, 1060, 1074, 418, 0.2, 0.1], [1078, 1118, 1136, 416, 0.2, 0.1], [1185, 1200, 1214, 402, 0.4, 0.1], [1262, 1300, 1322, 420, 0.3, 0.1],
  [930, 934, 951, 478, 0.9, 0.35], [1028, 1034, 1062, 440, 0.8, 0.2], [1064, 1068, 1092, 443, 0.6, 0.2], [1120, 1126, 1152, 424, 0.8, 0.2], [1152, 1158, 1191, 436, 0.5, 0.15],
  [1096, 1100, 1128, 438, 0.6, 0.25], [1208, 1214, 1234, 428, 0.8, 0.2], [1226, 1230, 1262, 419, 0.7, 0.15], [1283, 1290, 1318, 432, 0.7, 0.2], [1318, 1326, 1340, 430, 0.8, 0.2],
  [1124, 1130, 1162, 466, 0.7, 0.3], [1256, 1262, 1286, 466, 0.9, 0.3], [952, 956, 976, 500, 0.5, 0.35],
  [1000, 1004, 1066, 500, 0.3, 0.6], [972, 976, 1002, 522, 0.6, 0.5], [1060, 1066, 1118, 512, 0.35, 0.65], [1006, 1012, 1068, 522, 0.45, 0.7],
  [1108, 1112, 1146, 556, 0.1, 0.8], [1140, 1150, 1166, 548, 0.2, 0.8], [1176, 1182, 1206, 544, 0.4, 0.6], [1214, 1218, 1250, 544, 0.2, 0.75], [1246, 1250, 1288, 542, 0.6, 0.8],
  [1508, 1516, 1562, 508, 0.3, 0.6], [1548, 1590, 1652, 424, 0.35, 0.45], [1648, 1660, 1720, 470, 0.4, 0.5],
];

// One plain building of the city: its left side in blue shade, its right side in the
// sun, both paler the further off they are, with rows of windows.
function paintBlock(pen, random, block, foot) {
  const [left, corner, right, top, lit, near] = block;
  const paler = 1 - near;
  const shade = blend([84, 98, 146], [132, 152, 198], paler);
  const sunny = blend(shade, blend([206, 200, 206], [190, 206, 230], paler), lit);
  const haze = blend(blend(shade, [146, 164, 204], 0.5), [150, 168, 206], paler);
  const slope = (right - left) * 0.04;
  const sides = [[makeSide(left, top + slope, corner, top, foot), shade], [makeSide(corner, top, right, top + slope * 0.7, foot), sunny]];
  for (const pair of sides) {
    const [side, colour] = pair;
    if (side.right - side.left < 3) {
      fillPart(pen, side, 0, 1, 0, 3, "rgb(" + colour.map(Math.round).join(", ") + ")");
      continue;
    }
    paintSide(pen, random, side, "rgb(" + colour.map(Math.round).join(", ") + ")", "rgb(" + blend(colour, haze, 0.55).map(Math.round).join(", ") + ")");
    const strong = 0.22 + 0.3 * near;
    const pitch = (3.4 + random() * 2.4) / Math.max(60, SHOT.seaLine - side.topLeft);
    const kind = random();
    if (kind < 0.62) {
      paintRows(pen, random, side, { from: 0.1, to: 0.9, high: pitch * 2, low: 1.2 }, { pitch, thick: pitch * 0.5, colour: "rgba(62, 78, 134, " + strong + ")", glass: "rgba(196, 224, 240, 0.5)" });
    } else {
      const columns = 2 + Math.floor(random() * 3);
      for (let column = 0; column < columns; column += 1) {
        const from = 0.12 + (column * 0.8) / columns;
        paintRows(pen, random, side, { from, to: from + 0.5 / columns, high: pitch * 2, low: 1.2 }, { pitch: pitch * 1.3, thick: pitch * 0.7, colour: "rgba(62, 78, 134, " + strong + ")", glass: "rgba(206, 230, 244, 0.5)" });
      }
    }
  }
  // Something small on the roof.
  const box = left + (right - left) * (0.2 + random() * 0.4);
  pen.fillStyle = "rgb(" + shade.map(Math.round).join(", ") + ")";
  pen.fillRect(box, squash(top) - 3 - random() * 4, (right - left) * 0.24, 8);
}

// The pale, worn concrete stacks in front of the far city, on the right: [left,
// right, top, colour] of each of their ribs.
const STACKS = [
  [1348, 1368, 446, "#92a7c4"], [1366, 1394, 436, "#a7bad0"], [1394, 1442, 432, "#dadbe0"],
  [1284, 1296, 536, "#6f8cb0"], [1296, 1306, 532, "#46557e"], [1306, 1322, 530, "#9dbccc"], [1322, 1332, 528, "#5a6b92"], [1332, 1350, 530, "#8fb2c6"], [1350, 1356, 528, "#4c5c86"], [1356, 1372, 526, "#9cbccc"],
  [1372, 1396, 524, "#dcd9dc"], [1396, 1404, 526, "#8d7f8c"], [1404, 1420, 527, "#4d5a88"], [1420, 1444, 528, "#d6d4d8"], [1444, 1450, 532, "#6a7298"], [1450, 1470, 534, "#c6ccc8"],
];

// The far city, from the towers to well past the right edge, and off to the left
// where only a wide view sees it.
export function paintCity(random, grime, scale) {
  const picture = openPicture(-1300, 330, 3000, 700, scale);
  const { pen } = picture;
  // More of the city out to both sides.
  for (let across = -1300; across < 2990; across += 24 + random() * 26) {
    if (across > 380 && across < 1540) {
      continue;
    }
    const wide = 34 + random() * 40;
    paintBlock(pen, random, [across, across + wide * (0.15 + random() * 0.3), across + wide, 380 + random() * 120, 0.3 + random() * 0.6, random() * 0.35], 700);
  }
  for (const block of FAR_BLOCKS) {
    paintBlock(pen, random, block, 700);
  }
  for (let across = 1690; across < 2990; across += 46 + random() * 50) {
    const wide = 60 + random() * 60;
    paintBlock(pen, random, [across, across + wide * 0.3, across + wide, 470 + random() * 70, 0.2 + random() * 0.5, 0.45 + random() * 0.3], 700);
  }
  // Masts.
  pen.fillStyle = "#8c9cc4";
  pen.fillRect(1199, squash(386), 1.4, 22);
  pen.fillRect(1328, squash(400), 1, 18);
  // Haze lies over the foot of it all.
  const haze = pen.createLinearGradient(0, 470, 0, 640);
  haze.addColorStop(0, "rgba(150, 168, 208, 0)");
  haze.addColorStop(1, "rgba(140, 158, 200, 0.34)");
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = haze;
  pen.fillRect(-1300, 470, 4300, 230);
  pen.restore();
  for (const stack of STACKS) {
    const side = makeSide(stack[0], stack[2], stack[1], stack[2] + 1, 700);
    paintSide(pen, random, side, stack[3], stack[3]);
    fillPart(pen, side, 0.88, 1, 0, 3, "rgba(50, 60, 100, 0.35)");
    for (let stain = 0; stain < 5; stain += 1) {
      const from = random() * 0.8;
      fillPart(pen, side, from, from + 0.12, 0, 0.2 + random() * 0.7, "rgba(110, 104, 110, 0.16)");
    }
  }
  const tall = makeSide(1394, 432, 1442, 434, 530);
  for (let row = 0; row < 4; row += 1) {
    fillPart(pen, tall, 0.12, 0.9, 0.05 + row * 0.09, 0.075 + row * 0.09, "rgba(104, 122, 168, 0.75)");
  }
  weatherPicture(picture, grime, 300, 0.4, 0.1);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The tower block                                                      */
/* ------------------------------------------------------------------ */

const DARK_SLAT = "rgba(44, 56, 106, 0.78)";
const ORANGE = "#a98468";

// A dark fin with a light at its tip, sticking out from a roof.
function paintFin(pen, from, to, down, thick) {
  fillShape(pen, [[from, squash(down)], [to, squash(down + 3)], [to, squash(down + 3) + thick], [from + (to - from) * 0.14, squash(down) + thick]], "#373d5c");
}

// The huge pale block over the canal, with its blue slatted corner, and the lower
// blocks that climb to it from the left.
export function paintTowers(random, grime, scale) {
  const picture = openPicture(370, 230, 935, 712, scale);
  const { pen } = picture;
  const foot = 712;
  // The pale one furthest left, with the city's sign down it.
  let side = makeSide(376, 298, 427, 300, foot);
  paintSide(pen, random, side, "#a5abc4", "#8f9bbd");
  side = makeSide(425, 326, 467, 330, foot);
  paintSide(pen, random, side, "#d3d5e0", "#b9bed2");
  paintRows(pen, random, side, { from: 0, to: 1, high: 0.02, low: 0.2 }, { pitch: 0.016, thick: 0.007, colour: "rgba(90, 108, 160, 0.6)", glass: "rgba(214, 238, 246, 0.8)" });
  paintMaze(pen, random, side, { from: 0.05, to: 0.68, high: 0.27, low: 0.65, pitch: 0.035 }, "#6c83b4");
  // The brown slatted one behind.
  side = makeSide(467, 342, 522, 346, foot);
  paintSide(pen, random, side, "#a29aa8", "#8a86a0");
  paintRows(pen, random, side, { from: 0, to: 1, high: 0.02, low: 0.9 }, { pitch: 0.018, thick: 0.009, colour: "rgba(70, 66, 100, 0.55)" });
  // Blue, with a sandy side.
  side = makeSide(474, 378, 496, 364, foot);
  paintSide(pen, random, side, "#7387b8", "#5f74ac");
  paintRows(pen, random, side, { from: 0.1, to: 0.9, high: 0.02, low: 1.05 }, { pitch: 0.016, thick: 0.008, colour: "rgba(44, 60, 114, 0.5)" });
  side = makeSide(496, 364, 514, 368, foot);
  paintSide(pen, random, side, "#aaa4b0", "#8c8aa6");
  // The dark one with orange lines.
  side = makeSide(512, 350, 538, 336, foot);
  paintSide(pen, random, side, "#6f83b4", "#5970a8");
  paintRows(pen, random, side, { from: 0.25, to: 0.62, high: 0.03, low: 1 }, { pitch: 0.017, thick: 0.009, colour: "rgba(150, 128, 122, 0.8)" });
  side = makeSide(537, 336, 557, 336, foot);
  paintSide(pen, random, side, "#3d466c", "#4c5a8c");
  for (const share of [0.16, 0.24, 0.42, 0.62]) {
    fillPart(pen, side, 0, 1, share, share + 0.012, ORANGE);
  }
  // Low blue boxes and sandy columns at their feet.
  side = makeSide(480, 492, 522, 486, foot);
  paintSide(pen, random, side, "#6680b8", "#5870ac");
  fillPart(pen, side, 0.1, 0.4, 0.05, 0.16, "#7cc2d0");
  side = makeSide(520, 478, 552, 482, foot);
  paintSide(pen, random, side, "#4c62a4", "#4a60a0");
  paintRows(pen, random, side, { from: 0.02, to: 0.3, high: 0.02, low: 1 }, { pitch: 0.036, thick: 0.02, colour: "rgba(172, 146, 128, 0.85)" });
  side = makeSide(552, 440, 570, 436, foot);
  paintSide(pen, random, side, "#a39399", "#8c86a0");
  paintRows(pen, random, side, { from: 0, to: 0.8, high: 0.05, low: 1 }, { pitch: 0.05, thick: 0.022, colour: "rgba(62, 70, 116, 0.8)" });
  // The climbing blue ones, with little green lights.
  side = makeSide(556, 322, 577, 296, foot);
  paintSide(pen, random, side, "#8b9cc2", "#6078b0");
  side = makeSide(572, 276, 602, 254, foot);
  paintSide(pen, random, side, "#7f9cce", "#4c68a8");
  for (let light = 0; light < 90; light += 1) {
    const from = 0.12 + Math.floor(random() * 8) * 0.1;
    const high = 0.12 + random() * 0.6;
    fillPart(pen, side, from, from + 0.045, high, high + 0.014 + random() * 0.03, "rgba(136, 214, 190, " + (0.35 + random() * 0.4) + ")");
  }
  side = makeSide(600, 244, 620, 246, foot);
  paintSide(pen, random, side, "#3d4a78", "#4a5a90");
  for (const share of [0.17, 0.255, 0.46]) {
    fillPart(pen, side, 0, 0.8, share, share + 0.012, ORANGE);
  }
  paintRows(pen, random, side, { from: 0, to: 0.7, high: 0.47, low: 1 }, { pitch: 0.022, thick: 0.012, colour: "rgba(168, 142, 126, 0.8)" });
  side = makeSide(617, 232, 636, 226, foot);
  paintSide(pen, random, side, "#4e5c8c", "#4c5a90");
  fillPart(pen, side, 0.5, 0.86, 0.12, 1, "#a18f92");
  paintRows(pen, random, side, { from: 0.5, to: 0.86, high: 0.34, low: 1 }, { pitch: 0.05, thick: 0.025, colour: "rgba(58, 68, 116, 0.85)" });
  // The main block's shaded side: a glass strip, then slats.
  side = makeSide(626, 200, 646, 180, foot);
  paintSide(pen, random, side, "#7f9ccc", "#56709f");
  side = makeSide(642, 181, 686, 184, foot);
  paintSide(pen, random, side, "#6f88c0", "#46578f");
  fillPart(pen, side, 0, 0.36, 0.01, 0.16, "#93c2c8");
  paintRows(pen, random, side, { from: 0, to: 0.36, high: 0.02, low: 0.16 }, { pitch: 0.014, thick: 0.005, colour: "rgba(70, 90, 140, 0.6)" });
  paintRows(pen, random, side, { from: 0.36, to: 0.95, high: 0.02, low: 1 }, { pitch: 0.0155, thick: 0.009, colour: DARK_SLAT, glass: "rgba(122, 196, 214, 0.45)" });
  paintRows(pen, random, side, { from: -0.2, to: 0.34, high: 0.17, low: 1 }, { pitch: 0.024, thick: 0.015, colour: "rgba(36, 46, 92, 0.8)" });
  // Its great pale front, in the sun.
  side = makeSide(684, 180, 782, 199, foot);
  paintSide(pen, random, side, "#c9c7d6", "#b4aebf");
  fillPart(pen, side, 0, 0.3, 0.05, 0.13, "#a4ccd2");
  paintRows(pen, random, side, { from: 0, to: 0.3, high: 0.05, low: 0.13 }, { pitch: 0.013, thick: 0.004, colour: "rgba(214, 226, 236, 0.9)" });
  fillPart(pen, side, 0, 0.3, 0.145, 0.158, "#6c6a80");
  fillPart(pen, side, 0, 0.3, 0.18, 0.2, "#6c6a80");
  for (let patch = 0; patch < 60; patch += 1) {
    const from = random() * 0.34;
    const high = 0.23 + random() * 0.72;
    fillPart(pen, side, from, from + 0.04 + random() * 0.12, high, high + 0.006, "rgba(120, 104, 124, " + (0.2 + random() * 0.3) + ")");
  }
  for (const band of [[0.03, 0.205], [0.232, 0.655], [0.675, 0.95]]) {
    paintRows(pen, random, side, { from: 0.45, to: 0.69, high: band[0], low: band[1] }, { pitch: 0.0178, thick: 0.0098, colour: "rgba(92, 90, 118, 0.86)", glass: "rgba(148, 218, 232, 0.75)" });
    paintRows(pen, random, side, { from: 0.71, to: 0.95, high: band[0], low: band[1] }, { pitch: 0.0178, thick: 0.0098, colour: "rgba(92, 90, 118, 0.86)", glass: "rgba(148, 218, 232, 0.75)" });
  }
  fillPart(pen, side, 0, 1, 0.212, 0.219, "#77748c");
  fillPart(pen, side, 0.45, 1, 0.662, 0.669, "#77748c");
  // The machine hung on it, high up.
  fillPart(pen, side, 0.05, 0.32, 0.02, 0.068, "#4e5270");
  fillPart(pen, side, 0.08, 0.26, 0.028, 0.06, "#9a9cb4");
  // Its plain far end.
  side = makeSide(781, 204, 835, 217, foot);
  paintSide(pen, random, side, "#b9b9c9", "#aaa5b6");
  paintRows(pen, random, side, { from: 0, to: 1, high: 0.02, low: 1 }, { pitch: 0.0085, thick: 0.0022, colour: "rgba(108, 106, 134, 0.34)" });
  // The one beside it: a blue side with dark windows, and the sign down its front.
  side = makeSide(824, 266, 852, 258, foot);
  paintSide(pen, random, side, "#6a82bc", "#4c609c");
  fillPart(pen, side, 0.3, 1, 0.02, 0.05, "#3c456c");
  for (const pane of [[0.13, 0.22], [0.235, 0.29], [0.3, 0.38], [0.4, 0.5], [0.62, 0.72]]) {
    fillPart(pen, side, 0.28, 0.96, pane[0], pane[1], "rgba(52, 58, 92, 0.85)");
  }
  side = makeSide(851, 258, 906, 300, foot);
  paintSide(pen, random, side, "#d9d8df", "#c4c0cc");
  paintRows(pen, random, side, { from: 0.02, to: 0.48, high: 0.02, low: 0.21 }, { pitch: 0.016, thick: 0.009, colour: "rgba(104, 112, 146, 0.75)" });
  paintRows(pen, random, side, { from: 0.55, to: 0.92, high: 0.02, low: 0.24 }, { pitch: 0.028, thick: 0.017, colour: "rgba(96, 100, 132, 0.75)" });
  paintMaze(pen, random, side, { from: 0.02, to: 0.5, high: 0.345, low: 0.95, pitch: 0.036 }, "#5e6a9c");
  fillPart(pen, side, 0.93, 0.99, 0.02, 3, "#3c4468");
  side = makeSide(905, 372, 924, 376, foot);
  paintSide(pen, random, side, "#c6c6d4", "#b6b4c4");
  pen.fillStyle = "#747a98";
  pen.fillRect(874, squash(262), 15, 26);
  pen.fillStyle = "#a6aabe";
  pen.fillRect(877, squash(266), 9, 18);
  paintFin(pen, 600, 563, 250, 9);
  paintFin(pen, 580, 550, 267, 9);
  paintFin(pen, 902, 929, 307, 9);
  paintFin(pen, 902, 929, 331, 9);
  for (const light of [[564, 251], [551, 269], [688, 183], [784, 205], [929, 309]]) {
    pen.fillStyle = "rgba(255, 252, 244, 0.95)";
    pen.fillRect(light[0] - 1, squash(light[1]) - 1, 2.2, 2.2);
  }
  weatherPicture(picture, grime, 210, 0.6, 0.1);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

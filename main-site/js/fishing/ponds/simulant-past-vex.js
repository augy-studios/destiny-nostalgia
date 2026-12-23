// Fishing: the Vex stonework painted for the Simulant Past (see
// ponds/simulant-past.js): the great cylinder that hangs over the dunes with its white
// rings, the smaller one straight ahead, and the slabs and cubes floating between them.
//
// Everything is in the places of the drawing described in simulant-past-sky.js.

import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { VEIL_COLOUR, blend, inkOf, warmBySun } from "./simulant-past-sky.js";

/* ------------------------------------------------------------------ */
/* The skin                                                             */
/* ------------------------------------------------------------------ */

const LINE_COLOUR = "rgba(244, 250, 255, ";

// A patch of broken circuit: a grid of thin white lines with pieces missing, and a dot
// where some of them meet.
function addCircuit(pen, random, left, top, columns, rows, cell) {
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const across = left + column * cell;
      const down = top + row * cell;
      // Thinner toward the edges of the patch.
      const middle = Math.min(column, columns - column, row, rows - row);
      const chance = 0.42 + 0.14 * Math.min(3, middle);
      const cover = (0.4 + random() * 0.5).toFixed(2) + ")";
      if (random() < chance && column < columns) {
        drawLine(pen, [[across, down], [across + cell, down]], 1.15, LINE_COLOUR + cover);
      }
      if (random() < chance && row < rows) {
        drawLine(pen, [[across, down], [across, down + cell]], 1.15, LINE_COLOUR + cover);
      }
      if (random() < 0.3) {
        pen.fillStyle = LINE_COLOUR + "0.95)";
        pen.fillRect(across - 1.2, down - 1.2, 2.4, 2.4);
      }
    }
  }
}

// The stone of a cylinder laid out flat, `wide` round its front half and `tall`: small
// worn blocks, darker joints, and stains.
function paintSkin(random, wide, tall, scale, colour) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(wide * scale);
  canvas.height = Math.round(tall * scale);
  const pen = canvas.getContext("2d");
  pen.scale(scale, scale);
  pen.fillStyle = inkOf(colour, 1);
  pen.fillRect(0, 0, wide, tall);
  for (let down = 0; down < tall; down += 7) {
    let across = -random() * 14;
    while (across < wide) {
      const long = 7 + random() * 13;
      const tone = random();
      let ink = "rgba(70, 48, 46, " + (tone * 0.2).toFixed(3) + ")";
      if (tone > 0.6) {
        ink = "rgba(222, 196, 186, " + ((tone - 0.6) * 0.26).toFixed(3) + ")";
      }
      pen.fillStyle = ink;
      pen.fillRect(across, down, long - 0.8, 6.3);
      across += long;
    }
  }
  for (let stain = 0; stain < wide / 5; stain += 1) {
    pen.fillStyle = "rgba(70, 48, 50, 0.06)";
    pen.fillRect(random() * wide, random() * tall, 4 + random() * 30, 20 + random() * 90);
  }
  return { canvas, pen };
}

/* ------------------------------------------------------------------ */
/* Cylinders                                                            */
/* ------------------------------------------------------------------ */

// Wraps a flat skin round a standing cylinder. `shape` holds its middle across the
// drawing, its radius, its top and foot at the middle, and sagAt(down): how much further
// down its sides are than its middle there, since it is seen from below.
function wrapSkin(pen, skin, shape) {
  const { middle, radius, top, foot, sagAt } = shape;
  const wide = skin.width;
  const sagTop = sagAt(top);
  const sagFoot = sagAt(foot);
  for (let across = -radius; across < radius; across += 1.5) {
    const share = Math.min(0.9999, Math.max(-0.9999, (across + 0.75) / radius));
    const turn = Math.asin(share);
    const sag = 1 - Math.cos(turn);
    const start = Math.min(wide - 2, Math.max(0, (turn / Math.PI + 0.5) * wide));
    const taken = Math.max(1, (1.5 / radius / Math.max(0.12, Math.cos(turn)) / Math.PI) * wide);
    const high = top + sagTop * sag;
    pen.drawImage(skin, start, 0, Math.min(taken, wide - start), skin.height, middle + across, high, 1.9, foot + sagFoot * sag - high);
  }
}

// The outline of a cylinder's front, to shade within.
function outlineOf(shape) {
  const { middle, radius, top, foot, sagAt } = shape;
  const points = [];
  for (let step = 0; step <= 24; step += 1) {
    const turn = (step / 24 - 0.5) * Math.PI;
    points.push([middle + Math.sin(turn) * radius, top + sagAt(top) * (1 - Math.cos(turn))]);
  }
  for (let step = 24; step >= 0; step -= 1) {
    const turn = (step / 24 - 0.5) * Math.PI;
    points.push([middle + Math.sin(turn) * radius, foot + sagAt(foot) * (1 - Math.cos(turn))]);
  }
  return points;
}

// The great cylinder: its rings and lines on brown stone, brightest round its foot, whose
// ring lights the air under it pale blue.
function addGreatCylinder(pen, random) {
  const shape = {
    middle: 216, radius: 219, top: -330, foot: 508,
    sagAt(down) {
      return 6 + (508 - down) * 0.21;
    },
  };
  const tall = shape.foot - shape.top;
  const wide = 690;
  const skin = paintSkin(random, wide, tall, 1.5, [150, 128, 122]);
  const inner = skin.pen;
  // Heavier blocks and sunken lines in a band round it.
  for (let block = 0; block < 60; block += 1) {
    const across = random() * wide;
    const down = 500 + random() * 56;
    inner.strokeStyle = "rgba(70, 50, 52, 0.55)";
    inner.lineWidth = 2.4;
    inner.strokeRect(across, down, 10 + random() * 26, 8 + random() * 18);
  }
  // [across, down, columns, rows] of the patches of circuit.
  for (const patch of [[40, 390, 5, 6], [150, 420, 4, 4], [230, 380, 7, 11], [262, 440, 5, 8], [388, 360, 7, 10], [420, 430, 6, 7], [560, 380, 6, 8], [96, 470, 4, 4], [330, 480, 5, 3],
    [40, 640, 7, 7], [120, 660, 5, 9], [250, 620, 8, 6], [340, 660, 6, 12], [430, 640, 7, 7], [520, 700, 7, 9], [590, 620, 5, 8], [200, 740, 8, 6], [396, 752, 9, 6], [70, 770, 6, 4], [620, 760, 4, 5],
    [130, 200, 7, 9], [300, 140, 7, 11], [450, 220, 6, 8], [560, 120, 5, 9], [60, 90, 6, 7], [390, 40, 6, 9]]) {
    addCircuit(inner, random, patch[0], patch[1], patch[2], patch[3], 7.6);
  }
  // Long bright bars, standing.
  for (const bar of [[320, 400, 230, 4], [322, 640, 70, 3], [398, 690, 126, 8], [150, 690, 130, 4], [454, 352, 60, 4], [205, 650, 60, 3], [540, 640, 70, 3], [288, 570, 40, 7], [440, 560, 34, 9], [476, 560, 24, 5],
    [94, 700, 60, 3], [250, 780, 40, 3], [330, 772, 50, 4], [566, 742, 70, 3], [612, 560, 60, 3], [60, 556, 54, 3], [510, 772, 40, 5], [180, 800, 30, 3], [300, 160, 120, 4], [500, 90, 150, 3]]) {
    inner.fillStyle = LINE_COLOUR + "0.95)";
    inner.fillRect(bar[0], bar[1], bar[3], bar[2]);
  }
  // Short bright steps lying down.
  for (let step = 0; step < 34; step += 1) {
    inner.fillStyle = LINE_COLOUR + (0.6 + random() * 0.4).toFixed(2) + ")";
    inner.fillRect(random() * wide, 430 + random() * 400, 8 + random() * 34, 2 + random() * 3.4);
  }
  // The rings: [down, thick, from, to].
  for (const ring of [[330, 17, 0, wide], [382, 8, 0, 130], [410, 9, 520, wide], [576, 14, 0, wide], [622, 6, 60, 200], [664, 15, 0, wide], [694, 5, 400, 560], [150, 14, 0, wide], [818, 20, 0, wide]]) {
    inner.fillStyle = "rgba(196, 218, 255, 0.34)";
    inner.fillRect(ring[2], ring[0] - 5, ring[3] - ring[2], ring[1] + 10);
    inner.fillStyle = LINE_COLOUR + "1)";
    inner.fillRect(ring[2], ring[0], ring[3] - ring[2], ring[1]);
  }
  // The light of the lowest ring on the stone over it.
  const glow = inner.createLinearGradient(0, 560, 0, tall);
  glow.addColorStop(0, "rgba(170, 196, 246, 0)");
  glow.addColorStop(0.6, "rgba(176, 200, 246, 0.34)");
  glow.addColorStop(1, "rgba(226, 238, 255, 0.85)");
  inner.fillStyle = glow;
  inner.fillRect(0, 560, wide, tall - 560);
  // The dark underside, and the ring's own rim.
  pen.fillStyle = "rgb(156, 158, 200)";
  pen.beginPath();
  pen.ellipse(shape.middle, shape.foot + 4, shape.radius - 2, 24, 0, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "rgb(128, 128, 172)";
  pen.beginPath();
  pen.ellipse(shape.middle, shape.foot + 6, shape.radius - 26, 15, 0, 0, Math.PI * 2);
  pen.fill();
  wrapSkin(pen, skin.canvas, shape);
  // The lowest ring blazes, whitest near the middle.
  const blaze = pen.createLinearGradient(0, shape.foot - 34, 0, shape.foot + 34);
  blaze.addColorStop(0, "rgba(224, 236, 255, 0)");
  blaze.addColorStop(0.5, "rgba(250, 253, 255, 0.95)");
  blaze.addColorStop(1, "rgba(224, 236, 255, 0)");
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = blaze;
  pen.fillRect(shape.middle - shape.radius, shape.foot - 34, shape.radius * 2, 68);
  pen.restore();
  // Round: dim on the far left, with the sun along its right edge.
  pen.save();
  const shade = pen.createLinearGradient(shape.middle - shape.radius, 0, shape.middle + shape.radius, 0);
  shade.addColorStop(0, "rgba(96, 92, 130, 0.5)");
  shade.addColorStop(0.3, "rgba(110, 96, 110, 0.12)");
  shade.addColorStop(0.7, "rgba(196, 164, 150, 0.12)");
  shade.addColorStop(0.95, "rgba(232, 196, 176, 0.42)");
  shade.addColorStop(1, "rgba(255, 244, 226, 0.95)");
  fillShape(pen, outlineOf(shape), shade);
  pen.restore();
}

// The cylinder straight ahead: a small one, half sunk in the glare, over its own pit.
function addMiddleCylinder(pen, random) {
  const shape = {
    middle: 617, radius: 56, top: 456, foot: 706,
    sagAt(down) {
      return (down - 590) * 0.05;
    },
  };
  const skin = paintSkin(random, 176, 250, 3, [140, 112, 106]);
  const inner = skin.pen;
  for (const patch of [[30, 72, 6, 4], [90, 66, 6, 5], [70, 158, 6, 4], [120, 100, 4, 7], [16, 120, 4, 6]]) {
    addCircuit(inner, random, patch[0], patch[1], patch[2], patch[3], 5);
  }
  for (const seam of [14, 21, 28, 42]) {
    inner.fillStyle = "rgba(66, 46, 46, 0.6)";
    inner.fillRect(0, seam, 176, 1.8);
  }
  for (const ring of [[52, 7], [150, 3.4], [240, 3]]) {
    inner.fillStyle = "rgba(210, 226, 255, 0.4)";
    inner.fillRect(0, ring[0] - 2.5, 176, ring[1] + 5);
    inner.fillStyle = LINE_COLOUR + "1)";
    inner.fillRect(0, ring[0], 176, ring[1]);
  }
  inner.fillStyle = LINE_COLOUR + "0.95)";
  inner.fillRect(46, 104, 2.4, 50);
  inner.fillRect(168, 60, 2.4, 130);
  // Glassy panels near its foot.
  for (let panel = 0; panel < 11; panel += 1) {
    inner.fillStyle = "rgba(226, 214, 214, " + (0.35 + random() * 0.4).toFixed(2) + ")";
    inner.fillRect(4 + panel * 16, 213, 13, 9);
  }
  pen.fillStyle = "rgb(96, 74, 74)";
  pen.beginPath();
  pen.ellipse(shape.middle, shape.foot, shape.radius - 6, 8, 0, 0, Math.PI * 2);
  pen.fill();
  wrapSkin(pen, skin.canvas, shape);
  const shade = pen.createLinearGradient(shape.middle - shape.radius, 0, shape.middle + shape.radius, 0);
  shade.addColorStop(0, "rgba(255, 238, 218, 0.7)");
  shade.addColorStop(0.1, "rgba(200, 160, 146, 0.18)");
  shade.addColorStop(0.55, "rgba(80, 56, 60, 0.12)");
  shade.addColorStop(0.92, "rgba(210, 164, 146, 0.24)");
  shade.addColorStop(1, "rgba(255, 246, 230, 0.95)");
  fillShape(pen, outlineOf(shape), shade);
}

/* ------------------------------------------------------------------ */
/* Floating stone                                                       */
/* ------------------------------------------------------------------ */

// The floating slabs and cubes: the outlines of the left face, the right face and the
// underside of each, how many roots hang under it, and its colour.
const FLOATING = [
  { left: [[304, 280], [430, 217], [430, 256], [304, 307]], right: [[430, 217], [547, 248], [547, 284], [430, 256]], under: [[304, 307], [430, 256], [547, 284], [427, 324]], roots: 40, colour: [156, 130, 122] },
  { left: [[578, 246], [659, 220], [661, 309], [579, 325]], right: [[659, 220], [742, 244], [742, 315], [661, 309]], under: [[579, 325], [661, 309], [742, 315], [657, 341]], roots: 34, colour: [190, 156, 142] },
  { left: [[690, 407], [741, 397], [741, 456], [690, 453]], right: [[741, 397], [793, 408], [793, 453], [741, 456]], under: [[690, 453], [741, 456], [793, 453], [742, 461]], roots: 10, colour: [214, 178, 160] },
  { left: [[574, 71], [605, 51], [607, 74], [574, 90]], right: [[605, 51], [661, 71], [661, 87], [607, 74]], under: [[574, 90], [607, 74], [661, 87], [635, 107]], roots: 0, colour: [140, 116, 114] },
  { left: [[466, 182], [489, 175], [490, 180], [467, 190]], right: [[489, 175], [517, 190], [515, 200], [490, 180]], under: [[467, 190], [490, 180], [515, 200], [491, 197]], roots: 0, colour: [140, 112, 112] },
  { left: [[514, 197], [520, 195], [521, 207], [514, 209]], right: [[520, 195], [527, 202], [527, 219], [521, 207]], under: [[514, 209], [521, 207], [527, 219], [522, 216]], roots: 0, colour: [130, 104, 104] },
  { left: [[516, 451], [558, 445], [558, 470], [516, 474]], right: [[558, 445], [656, 453], [656, 474], [558, 470]], under: [[516, 474], [558, 470], [656, 474], [600, 478]], roots: 6, colour: [206, 172, 164] },
  { left: [[127, 315], [172, 315], [172, 348], [128, 335]], right: [[172, 315], [189, 326], [189, 346], [172, 348]], under: [[128, 335], [172, 348], [189, 346], [150, 340]], roots: 0, colour: [84, 76, 104] },
  { left: [[-210, 300], [-120, 268], [-118, 330], [-208, 346]], right: [[-120, 268], [-60, 290], [-60, 336], [-118, 330]], under: [[-208, 346], [-118, 330], [-60, 336], [-140, 362]], roots: 20, colour: [140, 122, 136] },
  { left: [[-420, 430], [-360, 418], [-360, 450], [-420, 456]], right: [[-360, 418], [-280, 430], [-280, 452], [-360, 450]], under: [[-420, 456], [-360, 450], [-280, 452], [-340, 462]], roots: 8, colour: [150, 134, 154] },
];

// Fills one face with worn stone: its colour, darker or lighter, then small blocks and
// specks of light, all inside its outline.
function addFace(pen, random, points, colour, light) {
  pen.save();
  fillShape(pen, points, inkOf([colour[0] * light, colour[1] * light, colour[2] * light], 1));
  pen.clip();
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let foot = -Infinity;
  for (const point of points) {
    left = Math.min(left, point[0]);
    right = Math.max(right, point[0]);
    top = Math.min(top, point[1]);
    foot = Math.max(foot, point[1]);
  }
  for (let block = 0; block < ((right - left) * (foot - top)) / 34; block += 1) {
    const tone = random();
    let ink = "rgba(70, 46, 46, " + (tone * 0.14).toFixed(3) + ")";
    if (tone > 0.6) {
      ink = "rgba(255, 232, 214, " + ((tone - 0.6) * 0.24).toFixed(3) + ")";
    }
    pen.fillStyle = ink;
    pen.fillRect(left + random() * (right - left), top + random() * (foot - top), 4 + random() * 9, 3 + random() * 5);
  }
  for (let speck = 0; speck < ((right - left) * (foot - top)) / 130; speck += 1) {
    pen.fillStyle = LINE_COLOUR + (0.3 + random() * 0.6).toFixed(2) + ")";
    pen.fillRect(left + Math.floor((random() * (right - left)) / 5) * 5, top + Math.floor((random() * (foot - top)) / 5) * 5, 1.1, 1.1);
  }
  pen.restore();
}

// One floating stone with its roots and a bent white line on two of its corners.
function addFloating(pen, random, stone) {
  const { left, right, under, roots, colour } = stone;
  addFace(pen, random, under, colour, 0.86);
  addFace(pen, random, left, colour, 0.94);
  addFace(pen, random, right, colour, 1.1);
  // Dry growth along its top edge.
  drawLine(pen, [left[0], left[1], right[1]], 2.2, "rgba(150, 84, 66, 0.75)");
  if (roots >= 10) {
    const reach = (right[1][0] - left[0][0]) * 0.17;
    drawLine(pen, [[right[1][0] - reach, right[1][1] + 6], [right[1][0] - 1, right[1][1] + 13]], 2, LINE_COLOUR + "0.95)");
    drawLine(pen, [[left[0][0] + 1.5, left[0][1] + 5], [left[0][0] + 1.5, left[3][1] - 3]], 1.8, LINE_COLOUR + "0.85)");
    drawLine(pen, [[left[0][0] + 1.5, left[3][1] - 4], [left[0][0] + reach, left[3][1] - 9]], 1.8, LINE_COLOUR + "0.85)");
  }
  for (let root = 0; root < roots; root += 1) {
    const from = random();
    const side = random();
    const high = blend([under[0][0], under[0][1], 0], [under[2][0], under[2][1], 0], from);
    const low = under[3];
    let across = high[0] + (low[0] - high[0]) * side;
    let down = high[1] + (low[1] - high[1]) * side - 3;
    const long = 5 + random() * random() * 26;
    for (let bead = 0; bead < long; bead += 2.2) {
      pen.fillStyle = "rgba(78, 52, 62, " + (0.85 - (bead / long) * 0.5).toFixed(2) + ")";
      pen.fillRect(across - 0.7, down + bead, 1.2 + random() * 1.6, 2);
      across += (random() - 0.5) * 1.1;
    }
  }
}

/* ------------------------------------------------------------------ */
/* The pictures                                                         */
/* ------------------------------------------------------------------ */

// The great cylinder and the stones floating round it.
export function paintVex(random, scale) {
  const picture = openPicture(-440, -330, 820, 560, scale);
  const { pen } = picture;
  addGreatCylinder(pen, random);
  // The cold light that spills from its lowest ring.
  pen.save();
  pen.globalCompositeOperation = "destination-over";
  // Squashed flat, so that it has faded away by the foot of the picture.
  pen.translate(0, 516);
  pen.scale(1, 0.13);
  const spill = pen.createRadialGradient(216, 0, 30, 216, 0, 300);
  spill.addColorStop(0, "rgba(220, 234, 255, 0.85)");
  spill.addColorStop(0.5, "rgba(206, 220, 255, 0.3)");
  spill.addColorStop(1, "rgba(206, 220, 255, 0)");
  pen.fillStyle = spill;
  pen.fillRect(-140, -320, 760, 640);
  pen.restore();
  for (const stone of FLOATING) {
    addFloating(pen, random, stone);
  }
  warmBySun(picture, 0.6, 620);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The cylinder straight ahead, in a picture of its own: it stands nearer.
export function paintMiddleVex(random, scale) {
  const picture = openPicture(540, 440, 700, 726, scale);
  addMiddleCylinder(picture.pen, random);
  warmBySun(picture, 0.62, 420);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

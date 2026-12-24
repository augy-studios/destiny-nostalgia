// Fishing: the Vex stonework painted for the Simulant Past (see
// ponds/simulant-past.js): the great cylinder that hangs over the dunes with its white
// rings, the smaller one straight ahead, and the slabs and cubes floating between them
// (simulant-past-stone.js paints those).
//
// Everything is in the places of the drawing described in simulant-past-sky.js.

import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { VEIL_COLOUR, inkOf, warmBySun } from "./simulant-past-sky.js";
import { addFloating, layGrime } from "./simulant-past-stone.js";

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
// down its sides are than its middle there, since it is seen from below. `skinTop` and
// `skinTall` are the rows of the skin (its canvas's points) that go on it.
function wrapSkin(pen, skin, shape) {
  const { middle, radius, top, foot, sagAt, skinTop, skinTall } = shape;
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
    pen.drawImage(skin, start, skinTop, Math.min(taken, wide - start), skinTall, middle + across, high, 1.9, foot + sagFoot * sag - high);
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
function addGreatCylinder(pen, random, grime) {
  const shape = {
    middle: 216, radius: 219, top: -330, foot: 508,
    sagAt(down) {
      return 6 + (508 - down) * 0.21;
    },
  };
  const tall = shape.foot - shape.top;
  const wide = 690;
  const skin = paintSkin(random, wide, tall, 1.5, [150, 128, 122]);
  shape.skinTop = 0;
  shape.skinTall = skin.canvas.height;
  const inner = skin.pen;
  layGrime(inner, random, grime.blotches, [0, 0], [wide, 0], [0, tall], 1.8, 0.4);
  // Heavier blocks and sunken lines in a band round it.
  for (let block = 0; block < 150; block += 1) {
    const across = Math.floor((random() * wide) / 7) * 7;
    const down = 494 + Math.floor(random() * 9) * 8;
    const long = 7 * (1 + Math.floor(random() * 4));
    const high = 8 * (1 + Math.floor(random() * 2.4)) - 1;
    inner.fillStyle = "rgba(64, 44, 48, " + (0.1 + random() * 0.3).toFixed(3) + ")";
    if (random() < 0.4) {
      inner.fillStyle = "rgba(214, 188, 178, " + (0.08 + random() * 0.16).toFixed(3) + ")";
    }
    inner.fillRect(across, down, long, high);
    inner.fillStyle = "rgba(52, 34, 40, 0.5)";
    inner.fillRect(across, down + high, long * (0.6 + random() * 0.4), 1.4);
    inner.fillRect(across + long, down, 1.2, high * (0.5 + random() * 0.5));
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

// The bands of the cylinder straight ahead, from its stepped top to its foot: [top, foot,
// radius, how much its stone is lit].
const MIDDLE_BANDS = [
  [456, 462, 53, 0.95], [461.5, 474, 55, 1.06], [473.5, 487, 54.2, 0.94], [486.5, 503, 56.2, 1.04], [502.5, 517, 55.2, 1],
  [516.5, 664, 56, 1], [663.5, 682, 54.8, 0.96], [681.5, 706, 56.4, 1.03], [705.5, 711, 50, 0.74],
];

// The old stone of that cylinder laid out flat, `wide` and `tall`: its courses, its larger
// plates, what the rain has run down it, its rings, its thin lines and its foot of old
// glass.
function paintMiddleSkin(random, grime, wide, tall, scale) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(wide * scale);
  canvas.height = Math.round(tall * scale);
  const pen = canvas.getContext("2d");
  pen.scale(scale, scale);
  const top = MIDDLE_BANDS[0][0];
  for (const band of MIDDLE_BANDS) {
    pen.fillStyle = inkOf([148 * band[3], 119 * band[3], 113 * band[3]], 1);
    pen.fillRect(0, band[0] - top, wide, band[1] - band[0] + 1);
  }
  layGrime(pen, random, grime.courses, [0, 0], [wide, 0], [0, tall], 0.62, 0.95);
  layGrime(pen, random, grime.blotches, [0, 0], [wide, 0], [0, tall], 0.7, 0.75);
  layGrime(pen, random, grime.blotches, [0, 0], [wide, 0], [0, tall], 2, 0.62);
  // Plates that stand out or lie deeper, lit along their tops.
  for (let plate = 0; plate < 46; plate += 1) {
    const across = Math.floor((random() * wide) / 6) * 6;
    const down = 62 + Math.floor((random() * 142) / 5) * 5;
    const long = 4 + random() * 13;
    const high = 4 + random() * 9;
    pen.fillStyle = "rgba(66, 42, 46, " + (0.06 + random() * 0.2).toFixed(3) + ")";
    if (random() < 0.42) {
      pen.fillStyle = "rgba(255, 226, 206, " + (0.06 + random() * 0.14).toFixed(3) + ")";
    }
    pen.fillRect(across, down, long, high);
    pen.fillStyle = "rgba(56, 36, 42, 0.42)";
    pen.fillRect(across, down + high, long * (0.5 + random() * 0.5), 0.6);
    pen.fillRect(across + long, down + random() * 2, 0.6, high * 0.8);
  }
  // Seams between the bands, with dirt run down from each.
  for (const band of MIDDLE_BANDS) {
    const down = band[0] - top;
    pen.fillStyle = "rgba(48, 30, 38, 0.62)";
    pen.fillRect(0, down - 0.2, wide, 1);
    let across = 0;
    while (across < wide) {
      const long = 3 + random() * 16;
      pen.fillStyle = "rgba(255, 234, 216, " + (random() * 0.5).toFixed(3) + ")";
      pen.fillRect(across, down + 0.9, long, 0.7);
      across += long;
    }
    const reach = Math.min(60, (band[1] - band[0]) * 0.8);
    for (let drip = 0; drip < 60; drip += 1) {
      const from = random() * wide;
      const long = reach * (0.15 + random() * random());
      const shade = pen.createLinearGradient(0, down, 0, down + long);
      shade.addColorStop(0, "rgba(56, 34, 42, " + (0.1 + random() * 0.32).toFixed(3) + ")");
      shade.addColorStop(1, "rgba(56, 34, 42, 0)");
      pen.fillStyle = shade;
      pen.fillRect(from, down, 0.5 + random() * 2.4, long);
    }
  }
  // Fine grooves round its cap.
  for (const groove of [9, 13, 22, 26, 35, 40]) {
    pen.fillStyle = "rgba(56, 36, 42, 0.38)";
    pen.fillRect(0, groove, wide, 0.7);
  }
  // Old glass and vents round its foot, no two alike.
  let across = -4;
  while (across < wide) {
    const long = 5 + random() * 18;
    const pale = 0.2 + random() * 0.55;
    pen.fillStyle = "rgba(58, 42, 50, 0.7)";
    pen.fillRect(across, 211, long, 12);
    pen.fillStyle = "rgba(232, 222, 224, " + pale.toFixed(2) + ")";
    pen.fillRect(across + 0.8, 212, long - 1.8, 9.6);
    pen.fillStyle = "rgba(70, 52, 60, 0.6)";
    if (random() < 0.5) {
      pen.fillRect(across + long * 0.25, 215 + random() * 3, long * 0.4, 1.6);
    }
    for (let stain = 0; stain < 3; stain += 1) {
      pen.fillStyle = "rgba(76, 54, 60, " + (random() * 0.4).toFixed(2) + ")";
      pen.fillRect(across + random() * long, 212, 0.8 + random() * 3, 3 + random() * 7);
    }
    across += long + 0.6;
  }
  for (const patch of [[42, 63, 5, 3], [94, 62, 6, 5], [104, 122, 4, 6], [76, 156, 6, 5], [20, 118, 3, 5], [132, 72, 4, 4]]) {
    addCircuit(pen, random, patch[0], patch[1], patch[2], patch[3], 4.6);
  }
  // [down, thick] of its rings, and the glow each throws on the stone.
  for (const ring of [[53, 6.4], [152.6, 2.8], [247, 2.2]]) {
    const glow = pen.createLinearGradient(0, ring[0] - 9, 0, ring[0] + ring[1] + 9);
    glow.addColorStop(0, "rgba(214, 226, 255, 0)");
    glow.addColorStop(0.5, "rgba(222, 232, 255, 0.62)");
    glow.addColorStop(1, "rgba(214, 226, 255, 0)");
    pen.fillStyle = glow;
    pen.fillRect(0, ring[0] - 9, wide, ring[1] + 18);
    pen.fillStyle = LINE_COLOUR + "1)";
    pen.fillRect(0, ring[0], wide, ring[1]);
  }
  // Standing bars of light: [across, from, to].
  for (const bar of [[52, 104, 150], [160, 134, 184], [36, 60, 78], [120, 22, 34]]) {
    pen.fillStyle = "rgba(222, 232, 255, 0.3)";
    pen.fillRect(bar[0] - 1.2, bar[1], 4.2, bar[2] - bar[1]);
    pen.fillStyle = LINE_COLOUR + "0.96)";
    pen.fillRect(bar[0], bar[1], 1.8, bar[2] - bar[1]);
  }
  return canvas;
}

// The cylinder straight ahead: a small one, half sunk in the glare, over its own pit. It
// is put together of bands, each a little wider or narrower than the next.
function addMiddleCylinder(pen, random, grime, scale) {
  const middle = 617;
  const top = MIDDLE_BANDS[0][0];
  const tall = MIDDLE_BANDS[MIDDLE_BANDS.length - 1][1] - top;
  const skin = paintMiddleSkin(random, grime, 176, tall, scale);
  const share = skin.height / tall;
  const sagAt = (down) => {
    return (606 - down) * 0.042;
  };
  pen.fillStyle = "rgb(84, 64, 70)";
  pen.beginPath();
  pen.ellipse(middle, 709, 48, 4.4, 0, 0, Math.PI * 2);
  pen.fill();
  // The narrow bands first, so that the wide ones stand out over them.
  const bands = MIDDLE_BANDS.slice().sort((one, other) => {
    return one[2] - other[2];
  });
  for (const band of bands) {
    wrapSkin(pen, skin, { middle, radius: band[2], top: band[0], foot: band[1] + 0.6, sagAt, skinTop: (band[0] - top) * share, skinTall: Math.min((band[1] - band[0] + 0.6) * share, skin.height - (band[0] - top) * share) });
  }
  // Round: the glare of the sun creeps round both its edges.
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  const shade = pen.createLinearGradient(middle - 57, 0, middle + 57, 0);
  shade.addColorStop(0, "rgba(255, 238, 218, 0.72)");
  shade.addColorStop(0.05, "rgba(226, 190, 178, 0.32)");
  shade.addColorStop(0.2, "rgba(150, 116, 118, 0.12)");
  shade.addColorStop(0.5, "rgba(72, 50, 62, 0.2)");
  shade.addColorStop(0.82, "rgba(140, 104, 104, 0.08)");
  shade.addColorStop(0.96, "rgba(236, 194, 172, 0.34)");
  shade.addColorStop(1, "rgba(255, 246, 230, 0.9)");
  pen.fillStyle = shade;
  pen.fillRect(middle - 60, 440, 120, 286);
  pen.restore();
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

/* ------------------------------------------------------------------ */
/* The pictures                                                         */
/* ------------------------------------------------------------------ */

// The great cylinder and the stones floating round it.
export function paintVex(random, grime, scale) {
  const picture = openPicture(-440, -330, 820, 560, scale);
  const { pen } = picture;
  addGreatCylinder(pen, random, grime);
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
    addFloating(pen, random, grime, stone);
  }
  warmBySun(picture, 0.6, 620);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The cylinder straight ahead, in a picture of its own: it stands nearer.
export function paintMiddleVex(random, grime, scale) {
  const picture = openPicture(540, 440, 700, 726, scale);
  addMiddleCylinder(picture.pen, random, grime, scale);
  warmBySun(picture, 0.62, 420);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

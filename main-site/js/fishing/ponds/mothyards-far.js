// Fishing: what is painted far off at the Mothyards (see ponds/mothyards.js): the sky, the
// mountain and the launch towers in the haze, the Cosmodrome's long wall, and the meadow
// and the worn bank under it.
//
// Everything is in the places of a drawing 1680 wide: the view over the lake, with the
// horizon 440 down it. Colours are written as they should look on the screen (see
// scene-paintings.js).

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture, paintSoftly, waterLineAt } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the view across the drawing, its horizon, and how much of a metre one of
// its points is, one metre out.
export const SHOT = { middle: 840, seaLine: 440, pointShare: 0.00127 };

// How far out (metres) the far bank is, where it meets the lake.
export const BANK_REACH = 64;

// The colour of the haze, under the edges of every picture.
const VEIL_COLOUR = "186, 196, 196";
const HAZE = [192, 201, 200];

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// The heaped clouds: [across, down, half as wide, half as high, how thick] each.
const CLOUDS = [
  [210, 262, 230, 58, 0.95], [520, 214, 190, 50, 0.8], [760, 268, 150, 40, 0.85], [980, 226, 170, 48, 1], [1190, 252, 150, 40, 0.9], [1430, 190, 210, 66, 0.8],
  [380, 110, 240, 54, 0.7], [860, 74, 260, 52, 0.62], [1300, 70, 220, 46, 0.5], [90, 40, 260, 60, 0.6], [650, -70, 330, 70, 0.66], [1180, -120, 300, 80, 0.55],
  [-240, 210, 300, 80, 0.9], [-700, 150, 360, 100, 0.85], [-1100, 230, 340, 80, 0.8], [1760, 250, 220, 50, 0.8], [2080, 170, 300, 90, 0.85], [2600, 220, 380, 90, 0.8],
  [300, -240, 360, 90, 0.7], [900, -330, 380, 80, 0.6], [1500, -300, 340, 90, 0.7],
];

// How thick the heaped clouds are at a place.
function cloudAt(tile, across, down) {
  let thick = 0;
  for (const cloud of CLOUDS) {
    const right = (across - cloud[0]) / cloud[2];
    // Flatter underneath than on top.
    let low = (down - cloud[1]) / cloud[3];
    if (low > 0) {
      low *= 1.7;
    }
    const near = right * right + low * low;
    if (near < 3) {
      thick = Math.max(thick, cloud[4] * (1 - near * 0.42));
    }
  }
  if (thick <= 0) {
    return 0;
  }
  const billow = noiseAt(tile, across * 0.2 + 30, down * 0.34) * 0.46 + noiseAt(tile, across * 0.55 + 60, down * 0.85 + 20) * 0.32 + noiseAt(tile, across * 1.5 + 9, down * 2 + 110) * 0.22;
  return thick * 0.72 + (billow - 0.56) * 2.2;
}

// A washed blue sky with cream heaps of cloud, thinner high up. `step` is how many of the
// drawing's points each painted one covers.
export function paintSky(tile, step) {
  const picture = openPicture(-1500, -430, 3200, 470, 0.6);
  const soft = paintSoftly(picture, step, (across, down) => {
    let colour = blend([112, 146, 176], [146, 172, 190], smoothStep(-260, 180, down));
    colour = blend(colour, [186, 194, 192], smoothStep(150, 400, down));
    // Long thin cloud high up.
    const streak = noiseAt(tile, across * 0.1 + down * 0.16, down * 0.5 + 40) * 0.6 + noiseAt(tile, across * 0.36 + down * 0.3, down * 1.3 + 80) * 0.4;
    colour = blend(colour, [203, 208, 208], 0.75 * smoothStep(0.42, 0.72, streak) * smoothStep(380, 200, down));
    const thick = cloudAt(tile, across, down);
    if (thick > 0.03) {
      // Lit from the right and above, grey underneath.
      const light = Math.min(1, Math.max(0, 0.5 + (thick - cloudAt(tile, across + 16, down - 20)) * 0.95));
      colour = blend(colour, blend([150, 163, 174], [226, 220, 208], light), 0.92 * smoothStep(0.03, 0.5, thick));
    }
    // Everything is lost in white haze low down.
    colour = blend(colour, [200, 206, 203], 0.72 * smoothStep(270, 400, down));
    return [colour[0], colour[1], colour[2], 255];
  });
  const { pen } = picture;
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  return picture;
}

/* ------------------------------------------------------------------ */
/* The mountain and the towers                                          */
/* ------------------------------------------------------------------ */

const MOUNTAIN = [[1180, 408], [1290, 382], [1380, 350], [1450, 344], [1540, 324], [1640, 308], [1720, 316], [1830, 330], [1950, 324], [2080, 338], [2240, 328], [2420, 350], [2700, 368], [3000, 388]];

// One launch tower: a dark trunk with ragged floors sticking out, paler toward its foot.
function paintTower(pen, random, tower) {
  const { across, top, wide, haze } = tower;
  const foot = 402;
  const shade = pen.createLinearGradient(0, top, 0, foot);
  shade.addColorStop(0, inkOf(blend([74, 80, 88], HAZE, haze), 1));
  shade.addColorStop(0.55, inkOf(blend([92, 98, 104], HAZE, haze + 0.12), 1));
  shade.addColorStop(1, inkOf(HAZE, 0));
  const left = [];
  const right = [];
  for (let down = top; down <= foot; down += 5) {
    left.push([across - wide * (0.42 + random() * 0.16), down]);
    right.push([across + wide * (0.42 + random() * 0.16), down]);
  }
  fillShape(pen, left.concat(right.reverse()), shade);
  // Broken floors and struts.
  for (let down = top + 4; down < foot - 26; down += 4 + random() * 7) {
    const reach = wide * (0.5 + random() * random() * 0.34);
    let side = 1;
    if (random() < 0.5) {
      side = -1;
    }
    drawLine(pen, [[across, down], [across + side * reach, down + (random() - 0.6) * 6]], 0.8 + random() * 1.2, shade);
  }
  for (let slot = 0; slot < 16; slot += 1) {
    const down = top + random() * (foot - top) * 0.6;
    pen.fillStyle = inkOf(blend([176, 186, 190], HAZE, haze), 0.4 * random());
    pen.fillRect(across + (random() - 0.5) * wide * 0.7, down, 1 + random() * 2, 2 + random() * 7);
  }
}

// What stands behind the wall on the right: a warm mountain, two blocks, the launch towers,
// and white haze at their feet.
export function paintMountain(random, tile, scale, step) {
  const picture = openPicture(1160, 150, 2960, 450, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    const top = stepBetween(MOUNTAIN, across) + (noiseAt(tile, across * 1.1, 30) - 0.5) * 16 + (noiseAt(tile, across * 4, 90) - 0.5) * 4;
    if (down < top) {
      return [HAZE[0], HAZE[1], HAZE[2], 0];
    }
    const deep = down - top;
    const slope = noiseAt(tile, across * 1.3 + deep * 0.8, deep * 1.7 + 60) - noiseAt(tile, across * 1.3 + deep * 0.8 + 7, deep * 1.7 + 57);
    let colour = blend([134, 142, 148], [208, 172, 142], Math.min(1, Math.max(0, 0.5 - slope * 2.4)) * smoothStep(4, 40, deep) * smoothStep(1300, 1480, across));
    colour = blend(colour, HAZE, 0.34 + 0.6 * smoothStep(346, 404, down));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(0, 3, deep)];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  for (const tower of [{ across: 1484, top: 284, wide: 22, haze: 0.62 }, { across: 1632, top: 196, wide: 44, haze: 0.42 }, { across: 1720, top: 200, wide: 40, haze: 0.46 }, { across: 2120, top: 226, wide: 46, haze: 0.5 }, { across: 2190, top: 268, wide: 28, haze: 0.6 }]) {
    paintTower(pen, random, tower);
  }
  // The bridge between the two towers, and the crane that leans against them.
  drawLine(pen, [[1648, 276], [1716, 272]], 6, inkOf(blend([80, 86, 94], HAZE, 0.48), 1));
  drawLine(pen, [[1578, 276], [1620, 322]], 4, inkOf(blend([92, 98, 104], HAZE, 0.52), 1));
  for (let rung = 0; rung < 9; rung += 1) {
    const share = rung / 9;
    drawLine(pen, [[1578 + 42 * share, 276 + 46 * share], [1584 + 42 * share, 267 + 46 * share]], 1.6, inkOf(blend([92, 98, 104], HAZE, 0.52), 1));
  }
  // Two plain blocks.
  for (const block of [[1330, 350, 40, 46], [1418, 366, 22, 34]]) {
    pen.fillStyle = inkOf(blend([150, 138, 134], HAZE, 0.35), 0.9);
    pen.fillRect(block[0], block[1], block[2], block[3]);
    pen.fillStyle = inkOf(blend([106, 104, 110], HAZE, 0.35), 0.9);
    pen.fillRect(block[0], block[1], block[2] * 0.3, block[3]);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The wall                                                             */
/* ------------------------------------------------------------------ */

// Where the roof of the wall is, and where its foot is, at places across the drawing: the
// roof dips in a notch right of the middle and rises again.
const WALL_TOP = [[-900, 300], [-300, 304], [120, 308], [520, 311], [800, 314], [950, 315], [975, 321], [1012, 327], [1052, 317], [1100, 312], [1300, 314], [1480, 328], [1640, 344], [1800, 356]];
const WALL_FOOT = [[-900, 396], [800, 392], [1300, 390], [1640, 387], [1800, 385]];

// How much haze lies in front of the wall at a place across: more at its far right end.
function wallHazeAt(across) {
  return 0.2 + 0.06 * smoothStep(700, 1000, across) + 0.56 * smoothStep(1360, 1760, across);
}

// One white pier of the wall, `wide` points across. Those on the right half are bent like a
// knee: out from the wall at the top, and back in further down. `lean` is how far.
function paintPier(pen, random, across, top, foot, wide, lean, haze) {
  const tall = foot - top;
  const lit = inkOf(blend([228, 220, 210], HAZE, haze * 0.7), 1);
  const shade = inkOf(blend([122, 132, 140], HAZE, haze), 1);
  const knee = top + tall * 0.24;
  const edge = [[across, top - 2], [across + lean, knee], [across + lean * 0.2, foot]];
  // Its shaded side, then its bright face.
  fillShape(pen, [[edge[0][0] - wide * 0.5, top], [edge[1][0] - wide * 0.5, knee], [edge[2][0] - wide * 0.7, foot], edge[2], edge[1], edge[0]], shade);
  fillShape(pen, [edge[0], edge[1], edge[2], [edge[2][0] + wide * 0.9, foot], [edge[1][0] + wide * 0.8, knee], [edge[0][0] + wide * 0.8, top - 1]], lit);
  // Rust and dirt run down it.
  for (let stain = 0; stain < 4; stain += 1) {
    const start = top + random() * tall * 0.5;
    const aside = across + wide * 0.8 * random() + lean * 0.5;
    drawLine(pen, [[aside, start], [aside, start + tall * (0.1 + random() * 0.35)]], 0.4 + random() * 0.7, inkOf([146, 112, 96], 0.16 + random() * 0.24));
  }
}

// One lattice tower: two posts with crossed struts between them.
function paintLattice(pen, across, top, foot, wide, ink) {
  drawLine(pen, [[across, top], [across, foot]], 1, ink);
  drawLine(pen, [[across + wide, top], [across + wide, foot]], 1, ink);
  for (let down = top; down < foot - wide * 0.6; down += wide * 1.2) {
    drawLine(pen, [[across, down], [across + wide, Math.min(foot, down + wide * 1.2)]], 0.7, ink);
    drawLine(pen, [[across + wide, down], [across, Math.min(foot, down + wide * 1.2)]], 0.7, ink);
  }
}

// What is between two piers: a deep recess with rusty plates at its back, lattice towers in
// some on the left half (`isOpen` is for the right half), and leaning pipes.
function paintBay(pen, random, from, to, top, foot, isOpen, haze) {
  const tall = foot - top;
  const back = pen.createLinearGradient(0, top, 0, foot);
  back.addColorStop(0, inkOf(blend([96, 104, 112], HAZE, haze), 1));
  back.addColorStop(0.6, inkOf(blend([122, 134, 140], HAZE, haze + 0.08), 1));
  back.addColorStop(1, inkOf(blend([152, 164, 166], HAZE, haze + 0.24), 1));
  pen.fillStyle = back;
  pen.fillRect(from, top, to - from, tall);
  // Its back: broad rusty or grey plates between dark seams.
  let across = from;
  while (across < to) {
    const wide = Math.min(to - across, 5 + random() * 12);
    const high = top + tall * (0.15 + random() * 0.05);
    let plate = [142, 104, 90];
    const kind = random();
    if (kind < 0.3) {
      plate = [120, 116, 118];
    } else if (kind < 0.45) {
      plate = [178, 150, 134];
    } else if (kind < 0.62) {
      plate = [58, 60, 70];
    }
    const face = pen.createLinearGradient(0, high, 0, foot);
    face.addColorStop(0, inkOf(blend(blend(plate, [48, 50, 60], 0.55), HAZE, haze), 1));
    face.addColorStop(0.3, inkOf(blend(plate, HAZE, haze), 1));
    face.addColorStop(1, inkOf(blend(plate, HAZE, haze + 0.12), 1));
    pen.fillStyle = face;
    pen.fillRect(across, high, wide, foot - high);
    pen.fillStyle = inkOf(blend([48, 48, 58], HAZE, haze), 0.8);
    pen.fillRect(across, high, 0.9, foot - high);
    for (let rib = 1.6; rib < wide - 1; rib += 1.7) {
      pen.fillStyle = inkOf(blend([70, 58, 60], HAZE, haze), 0.16 + random() * 0.16);
      pen.fillRect(across + rib, high, 0.5, foot - high);
    }
    // A gangway, or a window, here and there.
    if (random() < 0.4) {
      const down = high + tall * (0.2 + random() * 0.4);
      pen.fillStyle = inkOf(blend([214, 206, 198], HAZE, haze), 0.8);
      pen.fillRect(across, down, wide, 0.9);
      pen.fillStyle = inkOf(blend([44, 46, 56], HAZE, haze), 0.6);
      pen.fillRect(across + 1, down + 1.4, wide * 0.6, 3 + random() * 5);
    }
    across += wide;
  }
  if (!isOpen && random() < 0.5) {
    paintLattice(pen, from + (to - from) * (0.2 + random() * 0.5), top + tall * 0.18, foot, 5, inkOf(blend([222, 216, 210], HAZE, haze), 0.9));
  }
  // Thick rusty pipes that lean out from the wall's foot; most of them on the right half.
  let pipes = 1;
  if (isOpen) {
    pipes = 2;
  }
  for (let pipe = 0; pipe < pipes; pipe += 1) {
    const start = from + (to - from) * (0.16 + 0.4 * pipe + 0.12 * random());
    const slant = (to - from) * 0.17;
    const head = top + tall * 0.24;
    drawLine(pen, [[start, head], [start + slant, foot]], 4.4, inkOf(blend([92, 54, 50], HAZE, haze), 1));
    drawLine(pen, [[start + 0.9, head], [start + slant + 0.9, foot]], 2.3, inkOf(blend([204, 128, 100], HAZE, haze), 1));
  }
  // The girder under the roof, with its crossed struts.
  const girder = top + tall * 0.13;
  drawLine(pen, [[from, girder], [to, girder]], 1.3, inkOf(blend([214, 208, 202], HAZE, haze), 0.9));
  drawLine(pen, [[from, girder + 7], [to, girder + 7]], 0.9, inkOf(blend([188, 172, 164], HAZE, haze), 0.85));
  for (let place = from; place < to - 4; place += 7) {
    drawLine(pen, [[place, girder], [place + 3.5, girder + 7], [place + 7, girder]], 0.6, inkOf(blend([200, 190, 184], HAZE, haze), 0.8));
  }
}

// The roof between two piers: a worn pipe in lengths of rust, old teal paint and white,
// uneven along its top.
function paintRoof(pen, random, from, to, topAt, haze) {
  let across = from - 2;
  while (across < to) {
    const wide = 3 + random() * random() * 34;
    const top = topAt(across + wide / 2) + (random() - 0.4) * 2.4;
    const thick = 7 + random() * 2.4;
    let paint = [204, 194, 186];
    const kind = random();
    if (kind < 0.42) {
      paint = [186, 138, 118];
    } else if (kind < 0.56) {
      paint = [172, 190, 190];
    }
    const shade = pen.createLinearGradient(0, top, 0, top + thick);
    shade.addColorStop(0, inkOf(blend(blend(paint, [246, 240, 232], 0.42), HAZE, haze * 0.8), 1));
    shade.addColorStop(0.5, inkOf(blend(paint, HAZE, haze), 1));
    shade.addColorStop(1, inkOf(blend(blend(paint, [84, 88, 98], 0.62), HAZE, haze), 1));
    pen.fillStyle = shade;
    pen.fillRect(across, top, wide + 0.6, thick);
    for (let patch = 0; patch < 3; patch += 1) {
      pen.fillStyle = inkOf(blend([164, 104, 84], HAZE, haze), 0.16 + random() * 0.34);
      pen.fillRect(across + random() * wide, top + random() * thick * 0.7, 1 + random() * 4, 0.8 + random() * 2);
    }
    across += wide;
  }
}

// The wall from `left` to `right`: bay after bay between white piers, straight ones on the
// left half and bent ones on the right, with the haze rising from its foot.
export function paintWall(random, tile, left, right, scale) {
  const picture = openPicture(left, 278, right, 414, scale);
  const { pen } = picture;
  // How far down the top of the wall is at a place across.
  function topAt(across) {
    return stepBetween(WALL_TOP, across);
  }
  const piers = [];
  let across = left - 20;
  while (across < right) {
    const isOpen = across > 1040;
    let wide = 54 + random() * 34;
    if (across > 700 && !isOpen) {
      wide = 26 + random() * 26;
    } else if (isOpen) {
      wide = 40 + random() * 26 - 14 * smoothStep(1300, 1700, across);
    }
    const top = topAt(across + wide / 2);
    const foot = stepBetween(WALL_FOOT, across);
    const haze = wallHazeAt(across);
    paintBay(pen, random, across, across + wide, top + 6, foot, isOpen, haze);
    paintRoof(pen, random, across, across + wide, topAt, haze);
    let lean = 0;
    let thick = 8 + random() * 3;
    if (isOpen) {
      lean = 7 + random() * 2;
      thick = 7 + random() * 2;
    } else if (across > 700) {
      thick = 5.5 + random() * 2;
    }
    piers.push([across + wide, topAt(across + wide), foot, thick, lean, haze]);
    across += wide;
  }
  // The piers stand in front of the bays.
  for (const pier of piers) {
    paintPier(pen, random, ...pier);
  }
  // Dirt in broad patches, only on the wall.
  pen.globalCompositeOperation = "source-atop";
  const dirt = paintSoftly(picture, 2, (place, down) => {
    const wear = noiseAt(tile, place * 1.4 + 20, down * 1.1) * 0.6 + noiseAt(tile, place * 5, down * 2 + 70) * 0.4;
    if (wear < 0.5) {
      return [88, 84, 92, 255 * (0.5 - wear) * 0.9];
    }
    return [240, 234, 226, 255 * (wear - 0.5) * 0.8];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(dirt, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  // White haze lies at its foot.
  const mist = pen.createLinearGradient(0, 324, 0, 398);
  mist.addColorStop(0, inkOf([206, 212, 209], 0.02));
  mist.addColorStop(0.5, inkOf([206, 212, 209], 0.18));
  mist.addColorStop(1, inkOf([204, 210, 204], 0.86));
  pen.fillStyle = mist;
  pen.fillRect(left, 278, right - left, 136);
  pen.globalCompositeOperation = "source-over";
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The meadow and the bank                                              */
/* ------------------------------------------------------------------ */

// Where the grass ends and the worn bank starts, down the drawing.
const BRINK = [[-1300, 430], [-200, 431], [300, 432], [700, 432], [1000, 430], [1300, 427], [1700, 424], [2200, 426], [3000, 428]];

// A far bush or a thin tree on the meadow, a smudge of dabs with its light on the right.
function paintBush(pen, random, across, foot, tall, haze) {
  const dabs = 7 + Math.floor(tall * 1.6);
  for (let dab = 0; dab < dabs; dab += 1) {
    const high = random();
    const aside = (random() - 0.5) * tall * 0.8 * (1 - high * 0.6);
    const light = 0.55 + 0.4 * smoothStep(-0.3, 0.3, aside / tall) + 0.2 * high;
    pen.fillStyle = inkOf(blend([96 * light, 108 * light, 74 * light], HAZE, haze), 0.5 + random() * 0.4);
    pen.beginPath();
    pen.ellipse(across + aside, foot - tall * high, 0.7 + random() * tall * 0.13, 0.6 + random() * tall * 0.1, random() * 3, 0, 6.283);
    pen.fill();
  }
}

// A parked aircraft, very small: a pale low body with a wing, and an upright fin.
function paintParkedPlane(pen, random, across, foot, long, haze) {
  let side = 1;
  if (random() < 0.5) {
    side = -1;
  }
  const pale = inkOf(blend([212, 200, 188], HAZE, haze), 0.95);
  const dark = inkOf(blend([104, 108, 116], HAZE, haze), 0.9);
  fillShape(pen, [[across - side * long * 0.5, foot - long * 0.12], [across + side * long * 0.36, foot - long * 0.13], [across + side * long * 0.5, foot - long * 0.05], [across + side * long * 0.3, foot], [across - side * long * 0.36, foot]], pale);
  drawLine(pen, [[across - side * long * 0.36, foot], [across + side * long * 0.34, foot]], long * 0.05, dark);
  fillShape(pen, [[across - side * long * 0.5, foot - long * 0.1], [across - side * long * 0.62, foot - long * 0.3], [across - side * long * 0.55, foot - long * 0.31], [across - side * long * 0.3, foot - long * 0.11]], pale);
  fillShape(pen, [[across - side * long * 0.05, foot - long * 0.06], [across - side * long * 0.4, foot + long * 0.06], [across - side * long * 0.3, foot + long * 0.07], [across + side * long * 0.14, foot - long * 0.04]], dark);
}

// The far side of the lake from `left` to `right`: a broad pale meadow in haze with bushes
// and parked aircraft on it, and under it a worn bank in blue shade that falls to the water.
export function paintFarBank(random, tile, crags, left, right, scale, step, lightAt) {
  const water = waterLineAt(SHOT, BANK_REACH);
  const picture = openPicture(left, 366, right, water + 1, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    const top = 380 + (noiseAt(tile, across * 0.5, 40) - 0.5) * 5;
    if (down < top) {
      return [204, 210, 204, 0];
    }
    const brink = stepBetween(BRINK, across) + (noiseAt(tile, across * 0.9, 120) - 0.5) * 7 + (noiseAt(tile, across * 4, 180) - 0.5) * 2.4;
    const haze = 0.72 * smoothStep(432, 380, down);
    if (down < brink) {
      // The meadow, seen nearly from the side: long flat patches of grass and bare ground.
      const patch = noiseAt(tile, across * 0.55 + 70, down * 6) * 0.6 + noiseAt(tile, across * 2.6, down * 15 + 60) * 0.4;
      let colour = blend([112, 120, 82], [190, 178, 142], smoothStep(0.32, 0.66, patch));
      colour = blend(colour, [148, 124, 96], 0.5 * smoothStep(0.6, 0.8, noiseAt(tile, across * 1.1 + 9, down * 9 + 30)));
      colour = blend(colour, HAZE, 0.16 + haze);
      return [colour[0], colour[1], colour[2], 255 * smoothStep(top, top + 6, down)];
    }
    // The bank: ledges of rock in blue shade, with grass hanging over their lit tops.
    const share = (down - brink) / Math.max(1, water - brink);
    const lit = lightAt(tile, crags, across, down * 1.5, 0.42, [0.04, 0.16], 0.8);
    let colour = blend([50, 66, 80], [160, 152, 130], lit);
    colour = blend(colour, [140, 146, 104], 0.6 * smoothStep(0.52, 0.68, noiseAt(tile, across * 2.2 + 50, down * 6)) * (1 - 0.7 * share));
    colour = blend(colour, [52, 84, 112], 0.42 * smoothStep(0.55, 1, share));
    colour = blend(colour, HAZE, 0.2);
    return [colour[0], colour[1], colour[2], 255];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  // Bushes and thin trees, small far off and larger near the brink.
  const bushes = Math.round((right - left) / 7);
  for (let bush = 0; bush < bushes; bush += 1) {
    const across = left + random() * (right - left);
    const near = Math.pow(random(), 1.4);
    if (noiseAt(tile, across * 0.8, near * 60 + 10) < 0.46) {
      continue;
    }
    paintBush(pen, random, across, 388 + near * 44, 2.4 + near * 7 * (0.5 + random()), 0.62 - 0.44 * near);
  }
  // Boulders fallen from the wall, and pale rubble.
  for (let stone = 0; stone < (right - left) / 12; stone += 1) {
    const across = left + random() * (right - left);
    const near = random();
    const size = 0.6 + near * 2.4 * random();
    pen.fillStyle = inkOf(blend([210, 202, 190], HAZE, 0.5 - 0.4 * near), 0.8);
    pen.fillRect(across, 388 + near * 42, size * 1.7, size);
  }
  for (const plane of [[1204, 418, 24], [1256, 403, 17], [1406, 405, 18], [1476, 421, 24], [1550, 403, 17], [1640, 418, 23], [1840, 421, 25], [180, 398, 17], [2050, 411, 21], [-260, 403, 20]]) {
    if (plane[0] > left + 30 && plane[0] < right - 30) {
      paintParkedPlane(pen, random, plane[0], plane[1], plane[2], 0.52 - 0.02 * (plane[1] - 398));
    }
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

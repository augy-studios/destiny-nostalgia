// Fishing: the painted parts of Selina Morass that lie near the water (see
// ponds/selina-morass.js): the black bank on the left, the mist, the ground and the small
// plants. The hut, the great root tree and what lies far off have files of their own.
//
// They share the places of a drawing 1600 wide and 900 high: the view up the channel (see
// scene-paintings.js). Colours are written as they should look on the screen.

import { drawLine, fillShape, finishPicture, makeShot, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { paintBlades, shade } from "./selina-morass-wood.js";

// Turns a place in the drawing, and how far out it is, into one in the world.
export const placeInShot = makeShot({ pitch: -0.072, width: 1600, height: 900, scale: 0.8, middle: 905, seaLine: 533, seaShare: 0.45 });

// The colour of the mist, under the edges of every picture.
const VEIL_COLOUR = "44, 92, 98";

/* ------------------------------------------------------------------ */
/* The near left bank and the mist                                      */
/* ------------------------------------------------------------------ */

// The black bank on the left, with thin blue-green sprigs along its crest.
export function paintShadowBank(random, scale) {
  const picture = openPicture(-1300, 380, 640, 760, scale);
  const { pen } = picture;
  const crest = [[-1300, 420], [-900, 470], [-600, 430], [-300, 476], [-60, 450], [60, 480], [120, 520], [180, 570], [290, 588], [420, 610], [500, 640], [560, 672], [620, 716], [636, 758]];
  const dark = pen.createLinearGradient(0, 430, 0, 760);
  dark.addColorStop(0, "#0a2425");
  dark.addColorStop(0.3, "#071a1b");
  dark.addColorStop(1, "#040f10");
  fillShape(pen, crest.concat([[636, 760], [-1300, 760]]), dark);
  for (let blade = 0; blade < 2600; blade += 1) {
    const across = -1300 + random() * 1930;
    const line = stepBetween(crest, across);
    const down = line + Math.pow(random(), 2) * 90;
    const tone = (0.34 + random() * 0.5) * (1 - (down - line) / 150) * (0.6 + 0.9 * smoothStep(260, 520, across));
    // Each blade is broad at its foot and runs out to a point.
    const half = 0.6 + random() * 0.9;
    const tip = [across + (random() - 0.5) * 16, down - 4 - random() * random() * 24];
    pen.fillStyle = shade([40, 104, 88], tone);
    pen.beginPath();
    pen.moveTo(across - half, down + 5);
    pen.quadraticCurveTo(across - half * 0.4, (down + tip[1]) / 2, tip[0], tip[1]);
    pen.quadraticCurveTo(across + half * 1.4, (down + tip[1]) / 2, across + half, down + 5);
    pen.fill();
  }
  for (let sprig = 0; sprig < 34; sprig += 1) {
    const across = 380 + random() * 236;
    const line = stepBetween(crest, across) + random() * 24;
    paintBlades(pen, random, [across, line], 20 + random() * 24, 5, [-0.8, 0.8], [24 + random() * 12, 70 + random() * 18, 82 + random() * 26]);
  }
  for (const fern of [[560, 676, 46], [600, 706, 52], [470, 634, 34], [200, 588, 40], [-120, 470, 44]]) {
    paintBlades(pen, random, [fern[0], fern[1]], fern[2], 9, [-1.5, 1.5], [30, 88, 70]);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// A long low bank of mist, soft at every edge and thicker in some places than in others.
// It is worked out point by point, since many faint layers of paint leave a pattern.
export function paintMistBank(random, size, tile) {
  const canvas = document.createElement("canvas");
  canvas.width = size * 4;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(canvas.width, canvas.height);
  // How much still shows through the mist at each point.
  const clear = new Float32Array(canvas.width * canvas.height).fill(1);
  for (let puff = 0; puff < 60; puff += 1) {
    const across = (0.12 + 0.76 * random()) * canvas.width;
    const down = (0.42 + 0.24 * random()) * size;
    const reach = (0.14 + 0.18 * random()) * size;
    for (let row = Math.max(0, Math.floor(down - reach)); row < Math.min(size, down + reach); row += 1) {
      for (let column = Math.max(0, Math.floor(across - reach * 2.4)); column < Math.min(canvas.width, across + reach * 2.4); column += 1) {
        const far = Math.hypot((column - across) / 2.4, row - down) / reach;
        clear[row * canvas.width + column] *= 1 - 0.13 * smoothStep(1, 0, far);
      }
    }
  }
  const share = 128 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      const spot = row * canvas.width + column;
      const wisp = 0.72 + 0.56 * noiseAt(tile, column * share * 0.5, row * share * 1.6);
      image.data[spot * 4] = 112;
      image.data[spot * 4 + 1] = 166;
      image.data[spot * 4 + 2] = 178;
      // A little unevenness hides the steps between one shade and the next.
      image.data[spot * 4 + 3] = Math.min(1, (1 - clear[spot]) * wisp) * 255 + random() * 0.9;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Ground and small plants                                              */
/* ------------------------------------------------------------------ */

// One clump of grass that leans its own way, on the square of the plants' picture that
// starts at `left`: `blades` of them, `tall` at most, spread over `wide`, the ones behind
// dark and the ones in front lit toward their tips.
function paintGrass(pen, random, left, blades, wide, tall, lean) {
  for (let blade = 0; blade < blades; blade += 1) {
    const share = blade / blades;
    const side = (random() + random() - 1) * wide;
    const foot = left + 50 + side * 0.95;
    const long = tall * (0.35 + 0.65 * random()) * (1 - 0.45 * Math.abs(side) / wide);
    const tip = [Math.min(left + 97, Math.max(left + 3, foot + side * 0.25 + lean * random() + (random() - 0.5) * 30)), 100 - long];
    const middle = [foot + (tip[0] - foot) * 0.3, 100 - long * 0.62];
    const half = 1.1 + random() * 1.7;
    const tint = pen.createLinearGradient(0, 100, 0, 100 - long);
    tint.addColorStop(0, shade([34, 84, 64], 0.4 + 0.3 * share));
    tint.addColorStop(1, shade([58, 140, 98], 0.62 + 0.62 * share + random() * 0.24));
    pen.fillStyle = tint;
    pen.beginPath();
    pen.moveTo(foot - half, 101);
    pen.quadraticCurveTo(middle[0] - half, middle[1], tip[0], tip[1]);
    pen.quadraticCurveTo(middle[0] + half, middle[1], foot + half, 101);
    pen.fill();
  }
}

// Eight plants side by side on a clear ground: grass, blue-green sprigs, a fern and a reed
// with its tall head, then four more clumps of grass, so that no two that stand together
// look the same.
export const PLANT_KINDS = 8;
export function paintPlants(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * PLANT_KINDS;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  pen.lineCap = "round";
  paintGrass(pen, random, 0, 58, 34, 82, 0);
  paintGrass(pen, random, 400, 70, 44, 66, 16);
  paintGrass(pen, random, 500, 96, 46, 78, -18);
  paintGrass(pen, random, 600, 24, 22, 96, 20);
  paintGrass(pen, random, 700, 100, 47, 60, -10);
  // Thin sprigs with small curled leaves, blue only at their tips.
  for (let sprig = 0; sprig < 7; sprig += 1) {
    const across = 130 + random() * 40;
    const lean = (random() - 0.5) * 34;
    const tall = 46 + random() * 46;
    drawLine(pen, [[across, 100], [across + lean * 0.3, 100 - tall * 0.5], [across + lean, 100 - tall]], 1.8, shade([34, 82, 88], 0.8));
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const share = 0.25 + 0.75 * random();
      const from = [across + lean * share * share, 100 - tall * share];
      const side = (random() - 0.5) * 22;
      drawLine(pen, [from, [from[0] + side * 0.6, from[1] - 3 - random() * 4], [from[0] + side, from[1] - 9 - random() * 7]], 2.2, shade([34 + 10 * share, 92 + 8 * share, 92 + 36 * share], 0.6 + random() * 0.55));
    }
  }
  paintBlades(pen, random, [250, 100], 88, 26, [-1.35, 1.35], [40, 112, 82]);
  for (let reed = 0; reed < 3; reed += 1) {
    const across = 334 + reed * 14;
    drawLine(pen, [[across, 100], [across + 3, 40], [across + 6, 4 + reed * 18]], 3.2, "#2c6a62");
  }
  fillShape(pen, [[339.5, 34], [342, 10], [344, 2], [346, 10], [347.5, 34], [344, 38]], "#22362c");
  return canvas;
}

// Mossy ground from above, tiling, wet and dark in its hollows.
export function paintBankGround(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share, row * share);
      const leaf = noiseAt(tile, column * share * 4 + 30, row * share * 4 + 60);
      // Tiny leaves and grit, each with a lit side.
      const fine = noiseAt(tile, column * share * 8 + 90, row * share * 8 + 14) - noiseAt(tile, column * share * 8 + 93, row * share * 8 + 17);
      const tone = Math.max(0.1, 0.25 + 0.7 * broad + 0.6 * (leaf - 0.5) + 1.5 * fine);
      const spot = (row * size + column) * 4;
      // Brown mud shows between the moss.
      const mud = smoothStep(0.5, 0.34, broad * 0.75 + leaf * 0.25);
      image.data[spot] = (46 + 40 * mud) * tone + 6;
      image.data[spot + 1] = (124 - 58 * mud) * tone + 14 - 4 * mud;
      image.data[spot + 2] = (88 - 40 * mud) * tone + 14 - 6 * mud;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Fishing: the painted parts of the Boundless Horizon (see
// ponds/boundless-horizon.js).
//
// The drawing that everything far off is laid out in is 2560 wide and 1080 high: the
// view over the milk from the stone rim of the pool (see scene-paintings.js). The
// ground, the flowers and the carved stone are painted here; the cliffs and the
// banks have files of their own (boundless-horizon-cliffs.js and -banks.js). Colours
// are written as they should look on the screen.

import { drawLine, makeShot } from "../scene-paintings.js";
import { TILE_SIZE, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// Turns a place in the drawing, and how far out it is, into one in the world.
// The pitch is the same as `cameraPitch` in the look file.
export const placeInShot = makeShot({ pitch: -0.072, width: 1920, height: 1080, scale: 0.62, middle: 1050, seaLine: 790, seaShare: 0.46 });

/* ------------------------------------------------------------------ */
/* Ground, flowers and carved stone                                     */
/* ------------------------------------------------------------------ */

// Two clumps of flowers side by side, white and red, on a clear ground.
export function paintFlowers(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * 2;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  const kinds = [[[214, 208, 184], [178, 176, 140]], [[198, 58, 40], [150, 40, 32]]];
  for (let kind = 0; kind < 2; kind += 1) {
    const left = kind * 100;
    for (let blade = 0; blade < 110; blade += 1) {
      const across = left + 14 + random() * 72;
      const tone = 0.7 + random() * 0.4;
      drawLine(pen, [[across, 100], [across + (random() - 0.5) * 18, 16 + random() * 62]], 2 + random() * 3.4, "rgb(" + Math.round(104 * tone) + ", " + Math.round(122 * tone) + ", " + Math.round(46 * tone) + ")");
    }
    for (let flower = 0; flower < 20; flower += 1) {
      const across = left + 14 + random() * 72;
      const down = 14 + random() * 60;
      const tone = 1.08 - 0.45 * (down / 90) + random() * 0.14;
      const colour = kinds[kind][Math.floor(random() * 1.4)];
      pen.fillStyle = "rgb(" + Math.round(colour[0] * tone) + ", " + Math.round(colour[1] * tone) + ", " + Math.round(colour[2] * tone) + ")";
      for (let petal = 0; petal < 5; petal += 1) {
        const turn = (petal / 5) * Math.PI * 2 + flower;
        pen.beginPath();
        pen.ellipse(across + Math.cos(turn) * 3.6, down + Math.sin(turn) * 2.6, 3.4, 2.2, turn, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  return canvas;
}

// Mossy ground from above, tiling, with a few pale petals on it.
export function paintMossGround(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = TILE_SIZE / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share, row * share);
      const leaf = noiseAt(tile, column * share * 4 + 30, row * share * 4 + 60);
      const tone = 0.42 + 0.5 * broad + 0.55 * (leaf - 0.5);
      const spot = (row * size + column) * 4;
      image.data[spot] = 104 * tone + 12;
      image.data[spot + 1] = 122 * tone + 16;
      image.data[spot + 2] = 44 * tone + 10;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  for (let petal = 0; petal < 260; petal += 1) {
    pen.fillStyle = "rgba(206, 202, 172, " + (0.3 + random() * 0.6) + ")";
    pen.fillRect(random() * size, random() * size, size * 0.008, size * 0.006);
  }
  return canvas;
}

// Pale carved stone, `size` points square and tiling: broad stains, fine cracks,
// rows of cut signs that are half worn away, and moss creeping in.
export function paintCarvedStone(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = TILE_SIZE / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share + 50, row * share + 20);
      const pit = noiseAt(tile, column * share * 5, row * share * 5);
      const next = noiseAt(tile, column * share * 5 + 1.4, row * share * 5 + 1.4);
      const stain = 0.45 * smoothStep(0.45, 0.95, noiseAt(tile, column * share * 2 + 90, row * share * 2 + 140));
      const tone = 0.8 + 0.24 * broad + (pit - next) * 1.1;
      const spot = (row * size + column) * 4;
      image.data[spot] = 196 * tone * (1 - 0.34 * stain);
      image.data[spot + 1] = 198 * tone * (1 - 0.24 * stain);
      image.data[spot + 2] = 172 * tone * (1 - 0.36 * stain);
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const unit = size / 100;
  // Rows of cut signs: short strokes and hooks, light on one side.
  for (const block of [[8, 12, 5, 9], [56, 20, 4, 7], [30, 62, 6, 8], [74, 70, 4, 9]]) {
    for (let line = 0; line < block[2]; line += 1) {
      for (let sign = 0; sign < block[3]; sign += 1) {
        if (random() < 0.3) {
          continue;
        }
        const across = (block[0] + sign * 2.5) * unit;
        const down = (block[1] + line * 3.1) * unit;
        const long = (0.7 + random() * 1.5) * unit;
        const hook = (random() - 0.5) * 1.8 * unit;
        const fade = 0.2 + random() * 0.4;
        drawLine(pen, [[across + 0.2 * unit, down + 0.2 * unit], [across + 0.2 * unit, down + long], [across + hook, down + long]], 0.42 * unit, "rgba(250, 250, 226, " + fade * 0.7 + ")");
        drawLine(pen, [[across, down], [across, down + long], [across + hook, down + long]], 0.42 * unit, "rgba(58, 70, 50, " + fade + ")");
      }
    }
  }
  for (let crack = 0; crack < 9; crack += 1) {
    let across = random() * size;
    let down = random() * size;
    const points = [[across, down]];
    const turn = random() * 6.3;
    for (let step = 0; step < 9; step += 1) {
      across += Math.cos(turn + (random() - 0.5) * 1.6) * size * 0.022;
      down += Math.sin(turn + (random() - 0.5) * 1.6) * size * 0.022;
      points.push([across, down]);
    }
    drawLine(pen, points, 0.24 * unit, "rgba(46, 58, 40, 0.6)");
  }
  return canvas;
}

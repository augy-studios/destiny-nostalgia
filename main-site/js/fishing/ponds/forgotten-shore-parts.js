// Fishing: the painted parts of the Forgotten Shore (see ponds/forgotten-shore.js).
//
// The sky, the haze on the sea and the tiles of the banks are painted here; the wrecks,
// the beached ship and the quay have files of their own (forgotten-shore-wrecks.js,
// -ship.js and -quay.js, all of the stuff in forgotten-shore-stuff.js). They are
// painted in the places of a drawing 1600 wide and 900 high: the view up the creek,
// with the horizon 452 down it. Colours are written as they should look on
// the screen (see scene-paintings.js).

import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the drawing across, its horizon, and how much of a metre one of
// its points is, one metre out.
const DRAWING_MIDDLE = 850;
const SEA_LINE = 452;
const POINT_SHARE = 0.00122;

// Turns a place in the drawing, and how far out it is, into one in the world.
export function placeInShot(across, down, depth) {
  return [(across - DRAWING_MIDDLE) * POINT_SHARE * depth, 1.7 - (down - SEA_LINE) * POINT_SHARE * depth, 0.2 - depth];
}

// The colour of the sea mist, under the edges of every picture.
const VEIL_COLOUR = "152, 158, 158";

// "rgb(...)" for a colour, `tone` times as bright.
function shade(colour, tone) {
  return "rgb(" + Math.round(colour[0] * tone) + ", " + Math.round(colour[1] * tone) + ", " + Math.round(colour[2] * tone) + ")";
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// How thick the cloud is at a place: broad banks broken into ever smaller heaps.
function cloudAt(tile, across, down) {
  let sum = 0;
  let share = 0.5;
  let reach = 1;
  for (let layer = 0; layer < 5; layer += 1) {
    sum += share * noiseAt(tile, across * reach + layer * 37, down * reach + layer * 53);
    share *= 0.5;
    reach *= 2.1;
  }
  return sum;
}

// The sky: blue-grey behind broad banks of soft warm cloud, misty toward the sea,
// with a dark headland under it at the left and a thin pink light along the horizon.
export function paintSky(tile, scale) {
  const picture = openPicture(-1200, -640, 2800, 470, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, 1.25 / scale, (across, down) => {
    // Clouds nearer the horizon are farther off, so they lie flatter and closer.
    const away = smoothStep(-200, 440, down);
    const wide = 0.1 + 0.05 * away;
    const high = 0.17 + 0.2 * away;
    const x = across * wide + 11;
    const y = down * high + 40;
    const thick = cloudAt(tile, x, y);
    // Thinner toward the light, up and to the left, is brighter.
    const lit = thick - cloudAt(tile, x - 3, y - 6);
    const cover = smoothStep(0.36, 0.49, thick);
    const light = Math.max(0, Math.min(1, 0.72 + lit * 4.6 - 0.6 * smoothStep(0.52, 0.72, thick)));
    const blue = smoothStep(-640, 420, down);
    const colour = [92 + 78 * blue, 118 + 66 * blue, 152 + 38 * blue, 255];
    const cloud = [146 + 92 * light, 153 + 76 * light, 164 + 52 * light];
    const share = cover * (0.94 - 0.35 * away);
    for (let part = 0; part < 3; part += 1) {
      colour[part] += (cloud[part] - colour[part]) * share;
    }
    return colour;
  });
  pen.drawImage(soft, -1200, -640, 4000, 1110);
  const mist = pen.createLinearGradient(0, 200, 0, 460);
  mist.addColorStop(0, "rgba(172, 186, 190, 0)");
  mist.addColorStop(1, "rgba(168, 183, 188, 0.92)");
  pen.fillStyle = mist;
  pen.fillRect(-1200, 200, 4000, 270);
  // The headland, lost in its own mist, with a little pink light caught in it.
  const ridge = [[-1200, 146], [-900, 196], [-600, 186], [-380, 232], [-200, 238], [-40, 292], [60, 318], [150, 350], [240, 396], [340, 424], [430, 452], [520, 470]];
  const land = { left: -1200, top: 130, right: 520, bottom: 470 };
  const headland = paintSoftly(land, 2.5, (across, down) => {
    const broad = noiseAt(tile, across * 0.24 + 60, down * 0.3 + 20);
    const fine = noiseAt(tile, across * 0.8 + 11, down * 1.6);
    const below = down - stepBetween(ridge, across) + (broad - 0.5) * 34 + (fine - 0.5) * 10;
    const cover = 0.6 * smoothStep(-4, 64, below) * smoothStep(500, 300, across);
    const pink = smoothStep(0.62, 0.8, noiseAt(tile, across * 0.5 + 140, down * 2.2 + 90)) * smoothStep(8, 40, below) * 0.5;
    return [86 + 98 * pink + 26 * (fine - 0.5), 97 + 58 * pink + 26 * (fine - 0.5), 109 + 44 * pink + 26 * (fine - 0.5), 255 * cover];
  });
  pen.drawImage(headland, land.left, land.top, headland.width * 2.5, headland.height * 2.5);
  const streak = pen.createLinearGradient(200, 0, 560, 0);
  streak.addColorStop(0, "rgba(214, 170, 160, 0.55)");
  streak.addColorStop(1, "rgba(214, 170, 160, 0)");
  pen.fillStyle = streak;
  pen.fillRect(200, 441, 360, 4);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The pale haze that lies on the far sea, with two small rocks lost in it.
export function paintSeaHaze(scale) {
  const picture = openPicture(-1300, 436, 2900, 500, scale);
  const { pen } = picture;
  const haze = pen.createLinearGradient(0, 438, 0, 496);
  haze.addColorStop(0, "rgba(150, 171, 178, 0)");
  haze.addColorStop(0.2, "rgba(146, 168, 176, 0.9)");
  haze.addColorStop(0.5, "rgba(128, 152, 162, 0.62)");
  haze.addColorStop(1, "rgba(118, 142, 152, 0)");
  pen.fillStyle = haze;
  pen.fillRect(-1300, 438, 4200, 60);
  fillShape(pen, [[482, 489], [488, 481], [496, 477], [504, 482], [510, 486], [516, 489]], "rgba(84, 104, 114, 0.9)");
  fillShape(pen, [[466, 488], [470, 484], [478, 484], [482, 488]], "rgba(92, 112, 122, 0.8)");
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* Ground and plants                                                    */
/* ------------------------------------------------------------------ */

// Sand from above, tiling: soft ripples and grain, for tinting.
export function paintSand(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share, row * share);
      const ripple = noiseAt(tile, column * share * 2 + 60, row * share * 6);
      const grain = noiseAt(tile, column * share * 8 + 9, row * share * 8);
      const tone = 0.5 + 0.42 * broad + 0.06 * ripple + 0.26 * grain;
      const spot = (row * size + column) * 4;
      image.data[spot] = 188 * tone;
      image.data[spot + 1] = 142 * tone;
      image.data[spot + 2] = 104 * tone;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Cracked sandstone, tiling: thin beds along it and dark joints across.
export function paintSandstone(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share + 80, row * share);
      const bed = noiseAt(tile, column * share * 2 + broad * 40, row * share * 5 + broad * 30);
      const grain = noiseAt(tile, column * share * 6, row * share * 6 + 40);
      const joint = Math.abs(noiseAt(tile, column * share + 20, row * share * 2 + 120) - 0.5);
      let tone = 0.84 + 0.75 * (bed - 0.5) + 0.4 * (broad - 0.5) + 0.8 * (grain - 0.5);
      tone *= 0.6 + 0.4 * smoothStep(0.002, 0.02, joint);
      const spot = (row * size + column) * 4;
      image.data[spot] = 160 * tone;
      image.data[spot + 1] = 130 * tone;
      image.data[spot + 2] = 110 * tone;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Three plants side by side on a clear ground: olive scrub, dry grass and rusty
// scrub.
export const PLANT_KINDS = 3;
export function paintPlants(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * PLANT_KINDS;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  pen.lineCap = "round";
  for (let sprig = 0; sprig < 46; sprig += 1) {
    const across = 50 + (random() - 0.5) * 40;
    const lean = (across - 50) * (0.7 + random() * 0.6);
    const top = 14 + random() * 52;
    drawLine(pen, [[across, 100], [across + lean * 0.5, (100 + top) / 2], [across + lean, top]], 2, shade([84, 84, 44], 0.6 + random() * 0.5));
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const share = 0.35 + random() * 0.65;
      const middle = [across + lean * share, 100 - (100 - top) * share];
      drawLine(pen, [middle, [middle[0] + (random() - 0.5) * 15, middle[1] - 3 - random() * 8]], 2.6, shade([94, 94, 58], 0.5 + random() * 0.7));
    }
  }
  for (let blade = 0; blade < 60; blade += 1) {
    const across = 150 + (random() - 0.5) * 60;
    drawLine(pen, [[across, 100], [across + (random() - 0.5) * 10, 62], [across + (random() - 0.5) * 34, 16 + random() * 54]], 1.5, shade([170, 142, 88], 0.5 + random() * 0.6));
  }
  for (let sprig = 0; sprig < 40; sprig += 1) {
    const across = 250 + (random() - 0.5) * 44;
    const top = 30 + random() * 50;
    drawLine(pen, [[across, 100], [across + (random() - 0.5) * 34, top]], 2, shade([112, 80, 54], 0.5 + random() * 0.6));
    for (let leaf = 0; leaf < 4; leaf += 1) {
      const down = top + random() * (92 - top);
      drawLine(pen, [[across, down], [across + (random() - 0.5) * 20, down - 6]], 2, shade([132, 86, 56], 0.5 + random() * 0.6));
    }
  }
  // Under the edges, so that they do not blend into black.
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(96, 86, 54, 0.1)";
  pen.fillRect(0, 0, 100 * PLANT_KINDS, 100);
  return canvas;
}

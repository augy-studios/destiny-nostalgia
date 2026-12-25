// Explore: the painted sheets of Midtown: plaster, concrete, roof tiles, carved
// friezes, windows, signs, paving, the fronts of the far towers, and the leaves.
//
// The sheets of what was built are layers of one stack, so that a whole street is one
// draw call. Signs are our own drawings of the ones in the pictures.

import { countFor } from "../../fishing/scene-parts.js";
import { noiseAt } from "../../fishing/scene-rock-paint.js";
import { smoothStep } from "../../fishing/scene-terrain.js";

// The layers, by number.
export const PLASTER = 0;
export const CONCRETE = 1;
export const TILES = 2;
export const WOOD = 3;
export const FRIEZE = 4;
export const RUBBLE = 5;
export const WINDOWS = 6;
export const DOORS = 7;
export const RIBBON = 8;
export const GLASS = 9;
export const SIGNS = 10;
export const NEON = 11;
export const ASPHALT = 12;
export const BRICKS = 13;
export const SLABS = 14;
export const GRASS = 15;
export const METAL = 16;
export const LOUVRES = 17;
export const FLATS = 18;
export const RUSTY = 19;
export const MARKS = 20;
const LAYERS = 21;

// Parts of the sheets with four pictures on them: [left, foot, right, top].
const IN = 0.004;
export const LEFT_TOP = [IN, 0.5 + IN, 0.5 - IN, 1 - IN];
export const RIGHT_TOP = [0.5 + IN, 0.5 + IN, 1 - IN, 1 - IN];
export const LEFT_FOOT = [IN, IN, 0.5 - IN, 0.5 - IN];
export const RIGHT_FOOT = [0.5 + IN, IN, 1 - IN, 0.5 - IN];

// Fills a square canvas point by point. colourAt(across, down) gets places from 0 to
// 256 and gives [red, green, blue], 0 to 255.
function fillPoints(pen, size, colourAt) {
  const image = pen.createImageData(size, size);
  const step = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const colour = colourAt(column * step, row * step);
      const spot = (row * size + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
}

// Mixes two colours of three parts.
function mixed(first, second, share) {
  return [first[0] + (second[0] - first[0]) * share, first[1] + (second[1] - first[1]) * share, first[2] + (second[2] - first[2]) * share];
}

// The same colour, lighter or darker.
function lit(colour, light) {
  return [colour[0] * light, colour[1] * light, colour[2] * light];
}

/* ------------------------------------------------------------------ */
/* Walls and roofs                                                      */
/* ------------------------------------------------------------------ */

// Old painted plaster: mottled, with small spots where the paint is off. It is almost
// white, and the house brings the colour.
function paintPlaster(pen, size, tile) {
  fillPoints(pen, size, function plasterAt(across, down) {
    const broad = noiseAt(tile, across + 9, down + 40);
    const second = noiseAt(tile, across * 3 + 50, down * 3 + 10);
    const fine = noiseAt(tile, across * 9 + 3, down * 9 + 7);
    const run = noiseAt(tile, across * 7 + 90, down + 20);
    const bare = smoothStep(0.7, 0.78, second * 0.72 + fine * 0.28) * smoothStep(0.4, 0.7, broad);
    const crack = Math.abs(noiseAt(tile, across * 2 + 31, down * 2 + 9) - 0.5);
    const isCracked = smoothStep(0.55, 0.72, noiseAt(tile, across + 130, down + 71));
    let light = 0.84 + 0.12 * broad + 0.1 * (second - 0.5) + 0.12 * (fine - 0.5) - 0.06 * smoothStep(0.5, 0.85, run);
    light *= 1 - 0.1 * bare;
    light *= 1 - 0.18 * isCracked * smoothStep(0.009, 0.001, crack);
    return lit([246, 243, 240], light);
  });
}

// Pale concrete cast in panels, with the holes of the boards and long dark runs.
function paintConcrete(pen, size, tile) {
  fillPoints(pen, size, function concreteAt(across, down) {
    const broad = noiseAt(tile, across + 70, down + 5);
    const fine = noiseAt(tile, across * 11, down * 11);
    const run = noiseAt(tile, across * 3 + 20, down + 90) * 0.6 + noiseAt(tile, across * 8 + 70, down * 2 + 9) * 0.4;
    const seam = Math.min(across % 128, 128 - (across % 128), down % 64, 64 - (down % 64));
    const holeAcross = Math.abs((across % 64) - 32) - 22;
    const holeDown = Math.abs((down % 64) - 32) - 20;
    let light = 0.86 + 0.12 * broad + 0.1 * (fine - 0.5) - 0.13 * smoothStep(0.5, 0.8, run);
    light *= 0.76 + 0.24 * smoothStep(0.25, 1.1, seam);
    light *= 0.78 + 0.22 * smoothStep(1, 1.9, Math.hypot(holeAcross, holeDown));
    return lit(mixed([246, 243, 238], [226, 219, 208], smoothStep(0.45, 0.8, broad)), light);
  });
}

// Round roof tiles in rows that run down the roof, grey with pale worn backs.
function paintTiles(pen, size, tile) {
  fillPoints(pen, size, function tileAt(across, down) {
    const column = Math.floor(across / 16);
    const inside = (across % 16) / 16;
    const row = Math.floor((down + (column % 2) * 4) / 32);
    const drop = ((down + (column % 2) * 4) % 32) / 32;
    const round = Math.sin(inside * Math.PI);
    const tone = noiseAt(tile, (column * 53 + row * 17) % 256, (row * 71 + column * 13) % 256);
    const fine = noiseAt(tile, across * 7 + 9, down * 7);
    const worn = noiseAt(tile, across + 40, down + 60);
    let light = (0.2 + 0.86 * Math.pow(round, 0.7)) * (0.7 + 0.4 * tone) * (0.85 + 0.3 * fine);
    light *= 0.35 + 0.65 * smoothStep(0, 0.13, drop);
    light *= 1.1 - 0.24 * drop;
    return lit(mixed([188, 192, 204], [128, 126, 132], worn), light);
  });
}

// Dark brown beams side by side, their grain running up the sheet.
function paintWood(pen, size, tile) {
  fillPoints(pen, size, function woodAt(across, down) {
    const board = Math.floor(across / 64);
    const inside = (across % 64) / 64;
    const grain = noiseAt(tile, across * 9 + board * 37, down + board * 20);
    const broad = noiseAt(tile, across * 2 + 60, down + 90);
    const edge = Math.min(inside, 1 - inside);
    const light = (0.5 + 0.6 * grain) * (0.72 + 0.5 * broad) * (0.3 + 0.7 * smoothStep(0.01, 0.05, edge));
    return lit([186, 162, 142], light);
  });
}

// One eight-pointed star in a square of `reach`, cut into the stone: how high the
// stone stands at a place from its middle, 0 to 1.
function starHeight(offAcross, offDown, reach) {
  const away = Math.hypot(offAcross, offDown) / reach;
  const angle = Math.atan2(offDown, offAcross);
  const points = 0.72 + 0.16 * Math.cos(angle * 8);
  const band = Math.abs(away - points);
  const flower = 0.3 + 0.12 * Math.cos(angle * 8 + Math.PI);
  let height = smoothStep(0.13, 0.05, band);
  height = Math.max(height, 0.8 * smoothStep(0.06, -0.02, away - flower) * (0.5 + 0.5 * smoothStep(0.05, 0.12, away)));
  return height;
}

// A band of carved stars between two rims; the band is the whole height of the sheet.
function paintFrieze(pen, size, tile) {
  fillPoints(pen, size, function carvedAt(across, down) {
    // Two rows of two, the same picture twice up the sheet.
    const inBand = down % 128;
    let height = 1;
    if (inBand > 16 && inBand < 112) {
      const cell = (across % 85.333) - 42.667;
      const line = inBand - 64;
      height = 0.25 + 0.7 * starHeight(cell, line, 42);
      const between = Math.abs(Math.abs(cell) - 42.667);
      height = Math.max(height, 0.25 + 0.6 * smoothStep(6, 3, Math.abs(Math.hypot(between, Math.abs(line) - 8) - 13)));
    } else {
      const lip = Math.min(Math.abs(inBand - 16), Math.abs(inBand - 112), Math.abs(inBand - 7), Math.abs(inBand - 121));
      height = 0.45 + 0.55 * smoothStep(0.6, 2.4, lip);
    }
    const dirt = noiseAt(tile, across * 2, down * 2 + 60);
    const fine = noiseAt(tile, across * 9, down * 9 + 60);
    return lit(mixed([214, 158, 128], [226, 190, 160], height), (0.34 + 0.66 * height) * (0.7 + 0.42 * dirt) * (0.86 + 0.26 * fine));
  });
}

// Rough yellow-grey stones in a wall, each with its own size and shade.
function paintRubble(pen, size, tile) {
  fillPoints(pen, size, function stoneAt(across, down) {
    const bend = (noiseAt(tile, across * 3, down * 3) - 0.5) * 5;
    const row = Math.floor(((down + bend + 256) % 256) / 18.2857);
    const upright = ((down + bend + 256) % 256) % 18.2857;
    const wide = 28.4444;
    const from = ((row * 41) % 29) + (noiseAt(tile, down * 3 + 40, across * 3) - 0.5) * 6;
    const along = (across + from + 256) % 256;
    const stone = Math.floor(along / wide);
    const inside = along % wide;
    const joint = Math.min(inside, wide - inside, upright, 18.2857 - upright);
    const tone = noiseAt(tile, (stone * 61 + row * 23) % 256, (row * 97 + stone * 7) % 256);
    const fine = noiseAt(tile, across * 7 + 60, down * 7);
    const body = lit(mixed([206, 194, 176], [166, 154, 144], tone), (0.68 + 0.4 * fine) * (0.84 + 0.16 * smoothStep(1.4, 4.5, joint)));
    return mixed(lit([126, 114, 104], 0.7 + 0.5 * fine), body, smoothStep(0.5, 1.8, joint));
  });
}

/* ------------------------------------------------------------------ */
/* Windows and doors                                                    */
/* ------------------------------------------------------------------ */

// Lays a tiling grime over a picture: `amount` 0 to 1.
function dirty(pen, size, tile, amount) {
  const image = pen.getImageData(0, 0, size, size);
  const step = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column * step;
      const down = row * step;
      const fine = noiseAt(tile, across * 6, down * 6 + 20);
      const broad = noiseAt(tile, across * 2 + 90, down + 9);
      const light = 1 - amount * (0.7 * (1 - broad) + 0.8 * (fine - 0.5));
      const spot = (row * size + column) * 4;
      image.data[spot] *= light;
      image.data[spot + 1] *= light;
      image.data[spot + 2] *= light;
    }
  }
  pen.putImageData(image, 0, 0);
}

// Works in a quarter of a sheet with places from 0 to 1.
function inQuarter(pen, size, column, row, draw) {
  pen.save();
  pen.translate(column * size / 2, row * size / 2);
  pen.scale(size / 2, size / 2);
  pen.beginPath();
  pen.rect(0, 0, 1, 1);
  pen.clip();
  draw();
  pen.restore();
}

// A filled box.
function fillBox(pen, left, top, wide, high, colour) {
  pen.fillStyle = colour;
  pen.fillRect(left, top, wide, high);
}

// Dark glass with a soft curtain behind it.
function drawPane(pen, left, top, wide, high, curtain) {
  const shade = pen.createLinearGradient(left, top, left, top + high);
  shade.addColorStop(0, "#20262e");
  shade.addColorStop(0.5, curtain);
  shade.addColorStop(1, "#1c2027");
  fillBox(pen, left, top, wide, high, shade);
  for (let fold = 0; fold < 9; fold += 1) {
    fillBox(pen, left + wide * (fold + 0.2) / 9, top, wide * 0.035, high, "rgba(12, 16, 22, 0.35)");
  }
}

// A lattice of crossed bars in a box; `count` is how many cross its width.
function drawLattice(pen, left, top, wide, high, count, thick, colour) {
  pen.save();
  pen.beginPath();
  pen.rect(left, top, wide, high);
  pen.clip();
  pen.strokeStyle = colour;
  pen.lineWidth = thick;
  const step = wide / count;
  for (let line = -Math.ceil(high / step) - 1; line < count + 1; line += 1) {
    pen.beginPath();
    pen.moveTo(left + line * step, top);
    pen.lineTo(left + line * step + high, top + high);
    pen.moveTo(left + line * step + high, top);
    pen.lineTo(left + line * step, top + high);
    pen.stroke();
  }
  pen.restore();
}

// The four windows: brown wood with a carved head; tall and narrow between green lace
// shutters; an iron rose in a wooden frame; and a small one with a round head.
function paintWindows(pen, size, tile) {
  inQuarter(pen, size, 0, 0, () => {
    fillBox(pen, 0, 0, 1, 1, "#4b3324");
    fillBox(pen, 0.05, 0.03, 0.9, 0.95, "#6d4c36");
    fillBox(pen, 0.1, 0.05, 0.8, 0.22, "#241a16");
    drawLattice(pen, 0.1, 0.05, 0.8, 0.22, 8, 0.022, "#8a6246");
    drawPane(pen, 0.12, 0.31, 0.34, 0.63, "#56706a");
    drawPane(pen, 0.54, 0.31, 0.34, 0.63, "#4c645f");
    fillBox(pen, 0.47, 0.3, 0.06, 0.66, "#7b573f");
    for (const down of [0.3, 0.52, 0.93]) {
      fillBox(pen, 0.1, down, 0.8, 0.025, "#7b573f");
    }
  });
  inQuarter(pen, size, 1, 0, () => {
    fillBox(pen, 0, 0, 1, 1, "#d6d0c6");
    drawPane(pen, 0.3, 0.04, 0.4, 0.92, "#333c48");
    for (const left of [0.02, 0.72]) {
      fillBox(pen, left, 0.03, 0.26, 0.94, "#3d4a34");
      for (let row = 0; row < 26; row += 1) {
        for (let column = 0; column < 6; column += 1) {
          pen.fillStyle = "#a8ab78";
          pen.beginPath();
          pen.arc(left + 0.03 + column * 0.04, 0.055 + row * 0.036, 0.0125, 0, 6.3);
          pen.fill();
        }
      }
      pen.strokeStyle = "#c2c096";
      pen.lineWidth = 0.02;
      pen.strokeRect(left + 0.01, 0.04, 0.24, 0.92);
    }
    fillBox(pen, 0.485, 0.03, 0.03, 0.94, "#594638");
    for (const down of [0.33, 0.64]) {
      fillBox(pen, 0.3, down, 0.4, 0.02, "#594638");
    }
  });
  inQuarter(pen, size, 0, 1, () => {
    fillBox(pen, 0, 0, 1, 1, "#7a553a");
    fillBox(pen, 0.05, 0.03, 0.9, 0.94, "#a17850");
    fillBox(pen, 0.14, 0.1, 0.72, 0.8, "#1b1c22");
    pen.strokeStyle = "#0a0b0f";
    pen.lineWidth = 0.02;
    pen.strokeStyle = "#5c5c62";
    for (const [middleAcross, middleDown] of [[0.32, 0.27], [0.68, 0.27], [0.32, 0.5], [0.68, 0.5], [0.32, 0.73], [0.68, 0.73]]) {
      for (const turn of [0, 1.57, 3.14, 4.71]) {
        pen.beginPath();
        pen.arc(middleAcross + Math.cos(turn) * 0.075, middleDown + Math.sin(turn) * 0.05, 0.06, turn, turn + 4.6);
        pen.stroke();
      }
    }
    fillBox(pen, 0.485, 0.1, 0.03, 0.8, "#4c4c54");
    fillBox(pen, 0.14, 0.375, 0.72, 0.02, "#4c4c54");
    fillBox(pen, 0.14, 0.61, 0.72, 0.02, "#4c4c54");
  });
  inQuarter(pen, size, 1, 1, () => {
    fillBox(pen, 0, 0, 1, 1, "#c4a07c");
    pen.fillStyle = "#1a1c24";
    pen.beginPath();
    pen.moveTo(0.14, 1);
    pen.lineTo(0.14, 0.42);
    pen.arc(0.5, 0.42, 0.36, Math.PI, 0);
    pen.lineTo(0.86, 1);
    pen.fill();
    pen.save();
    pen.clip();
    drawLattice(pen, 0.14, 0.05, 0.72, 0.95, 5, 0.018, "#565058");
    pen.restore();
    pen.strokeStyle = "#8d6a4e";
    pen.lineWidth = 0.04;
    pen.stroke();
  });
  dirty(pen, size, tile, 0.42);
}

// The four doors: a carved wooden door in a round head of stone and rubble; a long low
// grille; a folding gate; and a white door under a round white head.
function paintDoors(pen, size, tile) {
  inQuarter(pen, size, 0, 0, () => {
    fillBox(pen, 0, 0, 1, 1, "#3c3029");
    for (let row = 0; row < 14; row += 1) {
      for (let column = -1; column < 7; column += 1) {
        const tone = noiseAt(tile, column * 41 + row * 17, row * 53);
        pen.fillStyle = "rgb(" + [150, 118, 88].map((part) => { return Math.round(part * (0.62 + 0.62 * tone)); }).join(", ") + ")";
        pen.fillRect(column * 0.16 + (row % 2) * 0.08 + 0.008, row * 0.0715 + 0.006, 0.145, 0.058);
      }
    }
    for (const [reach, colour] of [[0.36, "#7d5c44"], [0.33, "#c49a72"], [0.285, "#8d6547"], [0.26, "#5b3b26"]]) {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.moveTo(0.5 - reach, 1);
      pen.lineTo(0.5 - reach, 0.46);
      pen.arc(0.5, 0.46, reach, Math.PI, 0);
      pen.lineTo(0.5 + reach, 1);
      pen.fill();
    }
    pen.strokeStyle = "#a87a50";
    pen.lineWidth = 0.014;
    for (let point = 0; point < 8; point += 1) {
      const angle = point * Math.PI / 4;
      pen.beginPath();
      pen.moveTo(0.5, 0.37);
      pen.lineTo(0.5 + Math.cos(angle) * 0.11, 0.37 + Math.sin(angle) * 0.09);
      pen.stroke();
    }
    for (const left of [0.27, 0.52]) {
      fillBox(pen, left, 0.52, 0.21, 0.4, "#2a1c16");
      drawLattice(pen, left, 0.52, 0.21, 0.4, 4, 0.016, "#9c6d48");
    }
    fillBox(pen, 0.24, 0.94, 0.52, 0.06, "#7d5c44");
  });
  inQuarter(pen, size, 1, 0, () => {
    fillBox(pen, 0, 0, 1, 1, "#9b5f34");
    fillBox(pen, 0.03, 0.1, 0.94, 0.8, "#14140f");
    pen.strokeStyle = "#8d8a52";
    pen.lineWidth = 0.022;
    for (let line = 0; line < 6; line += 1) {
      pen.beginPath();
      pen.moveTo(0.03, 0.2 + line * 0.12);
      pen.lineTo(0.97, 0.2 + line * 0.12);
      pen.stroke();
    }
    pen.lineWidth = 0.03;
    for (const left of [0.14, 0.34, 0.6, 0.8]) {
      pen.strokeRect(left - 0.05, 0.28, 0.1, 0.22);
      pen.strokeRect(left, 0.45, 0.12, 0.26);
    }
    fillBox(pen, 0.485, 0.08, 0.03, 0.84, "#9b5f34");
  });
  inQuarter(pen, size, 0, 1, () => {
    fillBox(pen, 0, 0, 1, 1, "#262a33");
    for (let post = 0; post <= 16; post += 1) {
      fillBox(pen, post / 16 - 0.008, 0, 0.016, 1, "#b7b3b0");
    }
    pen.strokeStyle = "#9c9896";
    pen.lineWidth = 0.007;
    for (let row = 0; row < 8; row += 1) {
      for (let post = 0; post < 16; post += 1) {
        pen.beginPath();
        pen.moveTo(post / 16, row / 8);
        pen.lineTo((post + 1) / 16, (row + 1) / 8);
        pen.moveTo((post + 1) / 16, row / 8);
        pen.lineTo(post / 16, (row + 1) / 8);
        pen.stroke();
      }
    }
    fillBox(pen, 0, 0, 1, 0.035, "#8b8886");
    fillBox(pen, 0, 0.96, 1, 0.04, "#7c6f68");
  });
  inQuarter(pen, size, 1, 1, () => {
    fillBox(pen, 0, 0, 1, 1, "#d9d2cc");
    pen.fillStyle = "#4a4650";
    pen.beginPath();
    pen.moveTo(0.1, 1);
    pen.lineTo(0.1, 0.44);
    pen.arc(0.5, 0.44, 0.4, Math.PI, 0);
    pen.lineTo(0.9, 1);
    pen.fill();
    pen.fillStyle = "#20222a";
    pen.beginPath();
    pen.arc(0.5, 0.42, 0.34, Math.PI, 0);
    pen.fill();
    pen.strokeStyle = "#5d5a60";
    pen.lineWidth = 0.012;
    for (let spoke = 1; spoke < 8; spoke += 1) {
      pen.beginPath();
      pen.moveTo(0.5, 0.42);
      pen.lineTo(0.5 - Math.cos(spoke * Math.PI / 8) * 0.34, 0.42 - Math.sin(spoke * Math.PI / 8) * 0.34);
      pen.stroke();
    }
    fillBox(pen, 0.16, 0.43, 0.68, 0.57, "#cfc8c3");
    fillBox(pen, 0.495, 0.43, 0.012, 0.57, "#8f8985");
    fillBox(pen, 0.2, 0.5, 0.25, 0.012, "#a9a29d");
    fillBox(pen, 0.52, 0.7, 0.07, 0.1, "#77716f");
  });
  dirty(pen, size, tile, 0.36);
}

// A concrete front with a long row of windows and green curtains: one floor high.
function paintRibbon(pen, size, tile) {
  fillPoints(pen, size, function wallAt(across, down) {
    const broad = noiseAt(tile, across + 170, down + 25);
    const run = noiseAt(tile, across * 6, down + 90);
    const fine = noiseAt(tile, across * 9, down * 9);
    const crack = Math.abs(noiseAt(tile, across * 2 + 60, down * 2 + 9) - 0.5);
    const cracked = smoothStep(0.5, 0.7, noiseAt(tile, across + 20, down + 99)) * smoothStep(0.012, 0.002, crack);
    return lit([228, 220, 204], (0.72 + 0.24 * broad + 0.12 * (fine - 0.5) - 0.12 * smoothStep(0.55, 0.95, run)) * (1 - 0.4 * cracked));
  });
  const share = size / 256;
  fillBox(pen, 0, 62 * share, size, 92 * share, "#2e2723");
  for (let pane = 0; pane < 4; pane += 1) {
    const left = (pane * 64 + 4) * share;
    pen.save();
    drawPane(pen, left, 68 * share, 56 * share, 80 * share, ["#5d6f58", "#4c5f50", "#66745c", "#3f4e48"][pane]);
    pen.restore();
    fillBox(pen, left + 27 * share, 66 * share, 3 * share, 84 * share, "#4e4038");
  }
  fillBox(pen, 0, 154 * share, size, 5 * share, "#d9cfbe");
  for (let streak = 0; streak < 40; streak += 1) {
    const left = noiseAt(tile, streak * 37, 9) * size;
    fillBox(pen, left, 159 * share, (1 + (streak % 3)) * share, (12 + 50 * noiseAt(tile, streak * 19, 77)) * share, "rgba(70, 48, 40, 0.2)");
  }
}

// Squares of old workshop glass in brown bars, with shelves and lamps behind.
function paintGlass(pen, size, tile) {
  fillBox(pen, 0, 0, size, size, "#4a3a34");
  const cell = size / 8;
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      const tone = noiseAt(tile, column * 47 + row * 19, row * 83 + column * 5);
      const light = 0.5 + 0.75 * tone;
      let colour = [112, 118, 132];
      if (tone > 0.7 && row === 3) {
        colour = [186, 132, 92];
      }
      const left = column * cell + cell * 0.06;
      const top = row * cell * 2 + cell * 0.08;
      const shade = pen.createLinearGradient(0, top, 0, top + cell * 1.84);
      shade.addColorStop(0, "rgb(" + colour.map((part) => { return Math.round(part * light * 0.6); }).join(", ") + ")");
      shade.addColorStop(0.55, "rgb(" + colour.map((part) => { return Math.round(part * light); }).join(", ") + ")");
      shade.addColorStop(1, "rgb(" + colour.map((part) => { return Math.round(part * light * 0.45); }).join(", ") + ")");
      fillBox(pen, left, top, cell * 0.88, cell * 1.84, shade);
      fillBox(pen, left + cell * 0.1, top + cell * (0.9 + tone * 0.5), cell * (0.3 + 0.4 * tone), cell * (0.85 - tone * 0.5), "rgba(214, 214, 224, 0.25)");
      fillBox(pen, left, top + cell * 0.9, cell * 0.88, cell * 0.05, "#5d4a41");
    }
  }
  dirty(pen, size, tile, 0.4);
}

/* ------------------------------------------------------------------ */
/* Signs                                                                */
/* ------------------------------------------------------------------ */

// The boards on the roofs: the plant over blue and sand, the white loop on blue, the
// white signs on teal, and the red and white awning over the gates.
function paintSigns(pen, size, tile) {
  inQuarter(pen, size, 0, 0, () => {
    fillBox(pen, 0, 0, 1, 1, "#eef0f2");
    pen.fillStyle = "#e0b98e";
    pen.beginPath();
    pen.moveTo(0, 0.52);
    pen.lineTo(0.5, 1);
    pen.lineTo(0, 1);
    pen.moveTo(1, 0.52);
    pen.lineTo(0.5, 1);
    pen.lineTo(1, 1);
    pen.fill();
    pen.strokeStyle = "#7aa9d4";
    pen.lineWidth = 0.17;
    pen.beginPath();
    pen.moveTo(-0.05, 0.47);
    pen.lineTo(0.5, 0.86);
    pen.lineTo(1.05, 0.47);
    pen.moveTo(0.34, 1.02);
    pen.lineTo(0.7, 0.72);
    pen.stroke();
    pen.fillStyle = "#6fa2d2";
    pen.beginPath();
    pen.ellipse(0.5, 0.29, 0.29, 0.21, 0, 0, 6.3);
    pen.fill();
    pen.fillStyle = "#edbf92";
    for (const [middleAcross, middleDown, turn, long] of [[0.5, 0.2, 0, 0.075], [0.42, 0.28, -0.7, 0.07], [0.58, 0.28, 0.7, 0.07], [0.44, 0.35, -1, 0.05], [0.56, 0.35, 1, 0.05]]) {
      pen.beginPath();
      pen.ellipse(middleAcross, middleDown, 0.035, long, turn, 0, 6.3);
      pen.fill();
    }
    fillBox(pen, 0.49, 0.25, 0.02, 0.17, "#edbf92");
    fillBox(pen, 0.42, 0.41, 0.16, 0.02, "#edbf92");
  });
  inQuarter(pen, size, 1, 0, () => {
    fillBox(pen, 0, 0, 1, 1, "#35b4ea");
    pen.strokeStyle = "#f2fafe";
    pen.lineWidth = 0.13;
    pen.beginPath();
    pen.moveTo(0.16, 0.88);
    pen.bezierCurveTo(0.95, 0.85, 0.9, 0.5, 0.5, 0.47);
    pen.bezierCurveTo(0.12, 0.44, 0.14, 0.14, 0.44, 0.15);
    pen.bezierCurveTo(0.72, 0.16, 0.7, 0.42, 0.44, 0.5);
    pen.bezierCurveTo(0.2, 0.58, 0.2, 0.75, 0.3, 0.9);
    pen.stroke();
  });
  inQuarter(pen, size, 0, 1, () => {
    fillBox(pen, 0, 0, 1, 1, "#2f9e92");
    fillBox(pen, 0, 0, 0.36, 1, "#bfe2dc");
    fillBox(pen, 0.4, 0.34, 0.08, 0.66, "#e8f6f3");
    pen.fillStyle = "#e8f6f3";
    pen.beginPath();
    pen.moveTo(0.9, 0.06);
    pen.lineTo(0.62, 0.5);
    pen.lineTo(0.82, 0.5);
    pen.lineTo(1, 0.26);
    pen.lineTo(1, 0.06);
    pen.moveTo(0.6, 0.58);
    pen.lineTo(0.88, 0.96);
    pen.lineTo(1, 0.96);
    pen.lineTo(1, 0.8);
    pen.lineTo(0.82, 0.58);
    pen.fill();
    fillBox(pen, 0.69, 0, 0.012, 1, "#d8655a");
  });
  inQuarter(pen, size, 1, 1, () => {
    fillBox(pen, 0, 0, 1, 1, "#c22742");
    pen.fillStyle = "#efe9e4";
    for (const left of [-0.12, 0.42, 0.98]) {
      pen.beginPath();
      pen.moveTo(left, 0);
      pen.lineTo(left + 0.2, 0);
      pen.lineTo(left + 0.08, 1);
      pen.lineTo(left - 0.12, 1);
      pen.fill();
    }
    pen.strokeStyle = "#efe9e4";
    pen.lineWidth = 0.05;
    pen.strokeRect(0, 0.02, 1, 0.96);
  });
  dirty(pen, size, tile, 0.2);
}

// What shines: the dragon in its oval, the bowl, the eye; and the banner's crest.
function paintNeon(pen, size, tile) {
  fillBox(pen, 0, 0, size, size, "#0a0a12");
  inQuarter(pen, size, 0, 0, () => {
    pen.strokeStyle = "#ff5a86";
    pen.lineWidth = 0.02;
    pen.beginPath();
    pen.ellipse(0.5, 0.5, 0.44, 0.47, 0, 0, 6.3);
    pen.stroke();
    for (const [colour, wide] of [["#ff4d74", 0.05], ["#fff0f4", 0.02]]) {
      pen.strokeStyle = colour;
      pen.lineWidth = wide;
      pen.beginPath();
      pen.moveTo(0.36, 0.9);
      pen.bezierCurveTo(0.9, 0.98, 0.86, 0.66, 0.5, 0.6);
      pen.bezierCurveTo(0.14, 0.54, 0.2, 0.32, 0.5, 0.36);
      pen.bezierCurveTo(0.76, 0.38, 0.8, 0.22, 0.62, 0.17);
      pen.lineTo(0.78, 0.1);
      pen.moveTo(0.62, 0.17);
      pen.lineTo(0.44, 0.14);
      pen.stroke();
    }
    pen.strokeStyle = "#ffd6e0";
    pen.lineWidth = 0.012;
    for (const [fromAcross, fromDown, toAcross, toDown] of [[0.3, 0.5, 0.18, 0.44], [0.34, 0.58, 0.22, 0.64], [0.72, 0.68, 0.86, 0.64], [0.72, 0.82, 0.86, 0.86], [0.5, 0.36, 0.52, 0.26], [0.46, 0.92, 0.32, 0.97], [0.62, 0.62, 0.68, 0.54]]) {
      pen.beginPath();
      pen.moveTo(fromAcross, fromDown);
      pen.lineTo(toAcross, toDown);
      pen.stroke();
    }
  });
  inQuarter(pen, size, 1, 0, () => {
    pen.lineWidth = 0.03;
    pen.strokeStyle = "#e6f0ff";
    pen.beginPath();
    pen.arc(0.5, 0.5, 0.45, 0, 6.3);
    pen.stroke();
    pen.setLineDash([0.02, 0.03]);
    pen.beginPath();
    pen.arc(0.5, 0.5, 0.39, 0, 6.3);
    pen.stroke();
    pen.setLineDash([]);
    pen.strokeStyle = "#ff6a78";
    pen.lineWidth = 0.035;
    pen.beginPath();
    pen.moveTo(0.22, 0.56);
    pen.lineTo(0.78, 0.56);
    pen.arc(0.5, 0.56, 0.28, 0, Math.PI);
    pen.stroke();
    pen.strokeStyle = "#8ec2ff";
    pen.beginPath();
    pen.moveTo(0.42, 0.5);
    pen.bezierCurveTo(0.32, 0.4, 0.52, 0.34, 0.42, 0.2);
    pen.moveTo(0.56, 0.5);
    pen.lineTo(0.76, 0.24);
    pen.moveTo(0.63, 0.5);
    pen.lineTo(0.82, 0.3);
    pen.stroke();
  });
  inQuarter(pen, size, 0, 1, () => {
    pen.fillStyle = "#3c4a86";
    pen.beginPath();
    pen.arc(0.5, 0.5, 0.47, 0, 6.3);
    pen.fill();
    pen.strokeStyle = "#eef4ff";
    pen.lineWidth = 0.04;
    pen.stroke();
    pen.strokeStyle = "#8d9ccc";
    pen.lineWidth = 0.045;
    for (const reach of [0.05, 0.14, 0.23]) {
      pen.beginPath();
      pen.arc(0.5, 0.5, reach, 0, 6.3);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(0.16, 0.7);
    pen.lineTo(0.34, 0.62);
    pen.moveTo(0.66, 0.38);
    pen.lineTo(0.84, 0.3);
    pen.stroke();
  });
  // The banner: dark red cloth, a round face split in three in a wreath, pale rims.
  inQuarter(pen, size, 1, 1, () => {
    const cloth = pen.createLinearGradient(0, 0, 1, 0);
    for (const [place, colour] of [[0, "#7c1730"], [0.2, "#a82440"], [0.45, "#8a1a34"], [0.7, "#b02a45"], [1, "#7c1730"]]) {
      cloth.addColorStop(place, colour);
    }
    fillBox(pen, 0, 0, 1, 1, cloth);
    fillBox(pen, 0.07, 0, 0.03, 1, "#d9bfc2");
    fillBox(pen, 0.9, 0, 0.03, 1, "#d9bfc2");
    fillBox(pen, 0, 0.03, 1, 0.03, "#e4d3d2");
    pen.strokeStyle = "#eadfdd";
    pen.fillStyle = "#eadfdd";
    pen.lineWidth = 0.03;
    // The banner is three times as high as wide.
    pen.save();
    pen.translate(0.5, 0.3);
    pen.scale(1, 0.34);
    pen.beginPath();
    pen.arc(0, 0, 0.2, 0, 6.3);
    pen.fill();
    pen.beginPath();
    pen.arc(0, 0, 0.32, -0.9, 4.04);
    pen.stroke();
    pen.strokeStyle = "#8a1a34";
    pen.lineWidth = 0.05;
    for (const angle of [1.57, 3.66, 5.76]) {
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(Math.cos(angle) * 0.22, Math.sin(angle) * 0.22);
      pen.stroke();
    }
    pen.restore();
  });
  dirty(pen, size, tile, 0.12);
}

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// Dark asphalt worn through to the round cobbles under it.
function paintAsphalt(pen, size, tile) {
  fillPoints(pen, size, function streetAt(across, down) {
    const row = Math.floor(down / 10.6667);
    const upright = down % 10.6667;
    const along = (across + (row % 2) * 8) % 16;
    const joint = Math.min(along, 16 - along, upright, 10.6667 - upright) + 1.6 * (noiseAt(tile, across * 5, down * 5) - 0.5);
    const tone = noiseAt(tile, (Math.floor(((across + (row % 2) * 8) % 256) / 16) * 59 + row * 37) % 256, (row * 91) % 256);
    const fine = noiseAt(tile, across * 11, down * 11);
    const broad = noiseAt(tile, across + 40, down + 140);
    const stone = lit([150, 142, 148], (0.6 + 0.5 * tone) * (0.8 + 0.3 * fine) * (0.35 + 0.65 * smoothStep(0.5, 2.6, joint)));
    const tar = lit([112, 106, 112], 0.62 + 0.4 * fine + 0.3 * (broad - 0.5));
    const worn = smoothStep(0.5, 0.57, noiseAt(tile, across + 88, down + 12) * 0.8 + 0.2 * noiseAt(tile, across * 4, down * 4));
    return mixed(tar, stone, worn);
  });
}

// Red-brown paving bricks laid across each other, with pale joints.
function paintPavingBricks(pen, size, tile) {
  fillPoints(pen, size, function brickAt(across, down) {
    const first = (across + down) % 256;
    const second = (across - down + 256) % 256;
    const row = Math.floor(first / 16);
    const inRow = first % 16;
    const along = (second + (row % 2) * 16) % 32;
    const joint = Math.min(inRow, 16 - inRow, along, 32 - along);
    const tone = noiseAt(tile, (row * 67 + Math.floor(((second + (row % 2) * 16) % 256) / 32) * 29) % 256, (row * 31) % 256);
    const fine = noiseAt(tile, across * 8, down * 8 + 30);
    const dirt = noiseAt(tile, across + 12, down + 9);
    const brick = lit(mixed([164, 126, 112], [132, 106, 102], tone), 0.66 + 0.46 * fine);
    return lit(mixed([176, 158, 140], brick, smoothStep(0.4, 1.5, joint)), 0.7 + 0.42 * dirt);
  });
}

// Big cream slabs, cracked and stained brown.
function paintSlabs(pen, size, tile) {
  fillPoints(pen, size, function slabAt(across, down) {
    const row = Math.floor(down / 42.6667);
    const upright = down % 42.6667;
    const along = (across + (row % 2) * 32) % 64;
    const joint = Math.min(along, 64 - along, upright, 42.6667 - upright);
    const tone = noiseAt(tile, (Math.floor(((across + (row % 2) * 32) % 256) / 64) * 77 + row * 43) % 256, (row * 57) % 256);
    const fine = noiseAt(tile, across * 8 + 70, down * 8);
    const dirt = noiseAt(tile, across + 30, down + 190);
    const crack = Math.abs(noiseAt(tile, across * 3 + 90, down * 3 + 60) - 0.5);
    const cracked = smoothStep(0.46, 0.66, noiseAt(tile, across + 77, down + 5)) * smoothStep(0.02, 0.004, crack);
    let colour = lit(mixed([224, 204, 172], [200, 180, 154], tone), 0.7 + 0.34 * fine);
    colour = mixed(colour, [122, 90, 66], 0.5 * smoothStep(0.52, 0.8, dirt * 0.7 + fine * 0.3));
    return lit(colour, (0.42 + 0.58 * smoothStep(0.3, 1.3, joint)) * (1 - 0.55 * cracked));
  });
}

// Rough yellow-green grass seen from above, with bare brown spots.
function paintGrassSheet(pen, size, tile, random) {
  fillPoints(pen, size, function soilAt(across, down) {
    const broad = noiseAt(tile, across + 3, down + 200);
    const fine = noiseAt(tile, across * 9, down * 9);
    return lit(mixed([104, 92, 48], [122, 124, 56], broad), 0.52 + 0.5 * fine);
  });
  const count = size * 26;
  for (let blade = 0; blade < count; blade += 1) {
    const left = random() * size;
    const top = random() * size;
    const lush = noiseAt(tile, left * 256 / size + 3, top * 256 / size + 200);
    const light = 0.55 + random() * 0.75;
    const long = size * (0.012 + random() * 0.02);
    const angle = random() * 6.3;
    pen.strokeStyle = "rgba(" + mixed([158, 142, 84], [116, 128, 68], lush).map((part) => { return Math.min(255, Math.round(part * light)); }).join(", ") + ", 0.75)";
    pen.lineWidth = size * 0.0022;
    for (const across of [-size, 0, size]) {
      if (left + across > -long && left + across < size + long) {
        pen.beginPath();
        pen.moveTo(left + across, top);
        pen.lineTo(left + across + Math.cos(angle) * long, top + Math.sin(angle) * long);
        pen.stroke();
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Metal and far towers                                                 */
/* ------------------------------------------------------------------ */

// Grey sheet metal in panels, scratched, with rust along the seams.
function paintMetal(pen, size, tile) {
  fillPoints(pen, size, function metalAt(across, down) {
    const seam = Math.min(across % 64, 64 - (across % 64), down % 64, 64 - (down % 64));
    const broad = noiseAt(tile, across, down + 60);
    const fine = noiseAt(tile, across * 2, down * 13);
    const rust = smoothStep(0.56, 0.72, noiseAt(tile, across * 2 + 50, down * 2 + 10) * 0.7 + noiseAt(tile, across * 9, down * 9) * 0.2 + 0.12 * smoothStep(6, 0, seam));
    const colour = mixed(lit([206, 208, 214], 0.72 + 0.24 * broad + 0.14 * (fine - 0.5)), [140, 86, 60], 0.72 * rust);
    return lit(colour, 0.5 + 0.5 * smoothStep(0.4, 1.7, seam));
  });
}

// The weather on a far tower: pale runs and worn patches, as a light of about 1.
function wornLight(tile, across, down) {
  const broad = noiseAt(tile, across + 30, down + 30);
  const run = noiseAt(tile, across * 6 + 40, down * 0.6 + 9);
  return 0.86 + 0.2 * broad - 0.16 * smoothStep(0.52, 0.8, run) + 0.08 * (noiseAt(tile, across * 7, down * 7) - 0.5);
}

// The side of a far tower: two bays of close level louvres between pale ribs, a dark
// slot, and a bay of pale plates.
function paintLouvres(pen, size, tile) {
  fillPoints(pen, size, function louvreAt(across, down) {
    let colour = [226, 226, 234];
    let light = wornLight(tile, across, down);
    if (across < 116) {
      const inside = across % 58;
      const story = down % 64;
      const isDark = inside > 7 && inside < 55 && story > 5 && (down % 5.333) < 3;
      if (isDark) {
        colour = mixed([64, 78, 116], [112, 124, 156], noiseAt(tile, Math.floor(across / 58) * 31 + 7, Math.floor(down / 64) * 47));
      } else if (inside > 7 && inside < 55) {
        colour = [168, 174, 194];
      }
    } else if (across < 126) {
      colour = [58, 68, 100];
      if (down % 32 < 5) {
        colour = [150, 156, 176];
      }
    } else {
      // Close plates, a few of them warmer or greener than the rest, and some windows.
      const column = Math.floor((across - 126) / 32.5);
      const inside = (across - 126) % 32.5;
      const row = Math.floor(down / 16);
      const plate = noiseAt(tile, row * 73 + column * 90, column * 61 + 3);
      colour = mixed(colour, [214, 190, 192], 0.7 * smoothStep(0.5, 0.75, plate));
      colour = mixed(colour, [150, 176, 192], 0.6 * smoothStep(0.44, 0.25, plate));
      if (plate > 0.36 && plate < 0.47 && inside > 5 && inside < 28 && down % 16 > 5 && down % 16 < 12) {
        colour = [72, 88, 122];
      }
      if (down % 8 < 1 || inside < 1.6) {
        light *= 0.8;
      }
    }
    return lit(colour, light);
  });
}

// The flats of a far tower: rows of windows in groups, open galleries on some floors, a
// dark stairway bay, a few blinds down.
function paintFlats(pen, size, tile) {
  fillPoints(pen, size, function flatAt(across, down) {
    const column = Math.floor(across / 16);
    const row = Math.floor(down / 21.333);
    const inside = across % 16;
    const upright = down % 21.333;
    const tone = noiseAt(tile, column * 43 + row * 11, row * 67 + column * 3);
    const floorTone = noiseAt(tile, row * 91 + 5, row * 37 + 60);
    let colour = lit([232, 229, 230], wornLight(tile, across, down));
    const glass = lit(mixed([48, 62, 96], [124, 148, 182], smoothStep(6, 17, upright)), 0.7 + 0.5 * tone);
    if (column === 5 || column === 11) {
      // Bays set back, with a landing on every floor.
      colour = lit([98, 108, 140], 0.7 + 0.4 * tone);
      if (upright < 4) {
        colour = [186, 188, 200];
      }
    } else if (floorTone > 0.56) {
      // An open gallery along the whole floor.
      if (upright > 5 && upright < 14) {
        colour = lit([56, 66, 94], 0.7 + 0.6 * tone);
      }
    } else if (inside > 2 && inside < 14 && upright > 5 && upright < 16 && tone > 0.34) {
      colour = glass;
      if (upright < 5 + 9 * noiseAt(tile, column * 91, row * 29)) {
        colour = [172, 174, 184];
      }
    }
    if (upright < 1.4) {
      colour = lit(colour, 0.66);
    }
    return colour;
  });
}

// White plates with strips of dark marks of all lengths, as on the towers beside the
// great one.
function paintMarks(pen, size, tile) {
  fillPoints(pen, size, function markAt(across, down) {
    let colour = [240, 240, 246];
    let light = wornLight(tile, across, down);
    const inside = across % 128;
    const row = Math.floor(down / 8);
    const upright = down % 8;
    if (inside > 34 && inside < 98 && upright > 2) {
      const half = Math.floor((inside - 34) / 16);
      const tone = noiseAt(tile, half * 57 + row * 23 + Math.floor(across / 128) * 11, row * 89);
      if (tone > 0.52) {
        colour = mixed([40, 48, 78], [92, 108, 144], noiseAt(tile, row * 41, half * 71));
      }
    }
    if (inside < 2 || Math.abs(inside - 33) < 1 || Math.abs(inside - 99) < 1 || down % 64 < 1.6) {
      light *= 0.74;
    }
    return lit(colour, light);
  });
}

// One leaf of ivy, its tip down, about 0 with a size of 1.
function traceLeaf(pen) {
  pen.beginPath();
  pen.moveTo(0, -0.42);
  pen.lineTo(0.2, -0.5);
  pen.lineTo(0.46, -0.2);
  pen.lineTo(0.3, 0.02);
  pen.lineTo(0.22, 0.22);
  pen.lineTo(0, 0.52);
  pen.lineTo(-0.22, 0.22);
  pen.lineTo(-0.3, 0.02);
  pen.lineTo(-0.46, -0.2);
  pen.lineTo(-0.2, -0.5);
  pen.closePath();
}

// Draws a leaf at a place with a shade of `light`; `green` is its colour.
function drawLeaf(pen, across, down, long, turn, green, light) {
  pen.save();
  pen.translate(across, down);
  pen.rotate(turn);
  pen.scale(long, long);
  traceLeaf(pen);
  pen.fillStyle = "rgb(" + lit(green, light).map((part) => { return Math.min(255, Math.round(part)); }).join(", ") + ")";
  pen.fill();
  pen.strokeStyle = "rgba(226, 230, 170, 0.28)";
  pen.lineWidth = 0.05;
  pen.beginPath();
  pen.moveTo(0, -0.4);
  pen.lineTo(0, 0.4);
  pen.stroke();
  pen.restore();
}

// A tall panel of the wall with the banners: pale concrete, rust that runs down from
// its ledge in tongues, dark water stains, and green at its foot.
function paintRustyWall(pen, size, tile) {
  fillPoints(pen, size, function wallAt(across, down) {
    const broad = noiseAt(tile, across + 70, down + 5);
    const fine = noiseAt(tile, across * 11, down * 11);
    const narrow = noiseAt(tile, across * 13 + 9, down + 40);
    const tongue = noiseAt(tile, across * 5 + 33, 17);
    const seam = Math.min(down % 85.333, 85.333 - (down % 85.333));
    const long = 24 + 330 * Math.pow(Math.max(0, tongue - 0.32), 1.5) + 40 * (narrow - 0.5);
    const rust = smoothStep(1, 0.1, down / Math.max(12, long)) * smoothStep(0.34, 0.66, narrow * 0.55 + tongue * 0.3 + 0.24 * noiseAt(tile, across * 29, down * 2));
    let colour = lit(mixed([250, 248, 246], [226, 222, 216], broad), 0.88 + 0.1 * broad + 0.1 * (fine - 0.5));
    colour = mixed(colour, mixed([214, 128, 70], [150, 74, 44], smoothStep(0.4, 0.8, narrow)), Math.min(0.92, rust));
    const stain = smoothStep(0.55, 0.8, noiseAt(tile, across * 9 + 60, down + 120)) * smoothStep(200, 60, down);
    colour = lit(colour, 1 - 0.2 * stain);
    const green = smoothStep(206, 250, down + 40 * (noiseAt(tile, across * 5, down * 3) - 0.5));
    colour = mixed(colour, lit([112, 112, 52], 0.6 + 0.6 * fine), 0.8 * green * smoothStep(0.3, 0.55, noiseAt(tile, across * 4 + 9, down * 4)));
    return lit(colour, 0.78 + 0.22 * smoothStep(0.3, 1.3, seam));
  });
}

/* ------------------------------------------------------------------ */
/* The stack                                                            */
/* ------------------------------------------------------------------ */

// Paints all layers. Resolves to a texture for a sampler2DArray.
export async function paintSheets(THREE, { quality, tile, random, breathe }) {
  const size = countFor(quality, 512, 512, 256);
  const painters = [];
  painters[PLASTER] = paintPlaster;
  painters[CONCRETE] = paintConcrete;
  painters[TILES] = paintTiles;
  painters[WOOD] = paintWood;
  painters[FRIEZE] = paintFrieze;
  painters[RUBBLE] = paintRubble;
  painters[WINDOWS] = paintWindows;
  painters[DOORS] = paintDoors;
  painters[RIBBON] = paintRibbon;
  painters[GLASS] = paintGlass;
  painters[SIGNS] = paintSigns;
  painters[NEON] = paintNeon;
  painters[ASPHALT] = paintAsphalt;
  painters[BRICKS] = paintPavingBricks;
  painters[SLABS] = paintSlabs;
  painters[GRASS] = paintGrassSheet;
  painters[METAL] = paintMetal;
  painters[LOUVRES] = paintLouvres;
  painters[FLATS] = paintFlats;
  painters[RUSTY] = paintRustyWall;
  painters[MARKS] = paintMarks;
  const data = new Uint8Array(size * size * 4 * LAYERS);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  for (let layer = 0; layer < LAYERS; layer += 1) {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    painters[layer](pen, size, tile, random);
    const picture = pen.getImageData(0, 0, size, size).data;
    // The stack is read from the foot up.
    for (let row = 0; row < size; row += 1) {
      data.set(picture.subarray(row * size * 4, (row + 1) * size * 4), (layer * size + size - 1 - row) * size * 4);
    }
    await breathe();
  }
  // The site's small copy of three.js doesn't hand out its texture for stacks, but its
  // renderer knows one by these marks.
  const texture = new THREE.CanvasTexture(canvas);
  texture.isCanvasTexture = false;
  texture.isDataArrayTexture = true;
  texture.image = { data, width: size, height: size, depth: LAYERS };
  texture.layerUpdates = new Set();
  texture.addLayerUpdate = function addLayerUpdate(layer) {
    texture.layerUpdates.add(layer);
  };
  texture.clearLayerUpdates = function clearLayerUpdates() {
    texture.layerUpdates.clear();
  };
  texture.flipY = false;
  texture.unpackAlignment = 1;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.wrapR = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.anisotropy = countFor(quality, 8, 4, 2);
  texture.needsUpdate = true;
  return texture;
}

// A tile of noise for the shaders: red is broad and soft, green is fine, blue is heaps.
export function paintNoise(THREE, tile) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  fillPoints(canvas.getContext("2d"), 256, function noiseColour(across, down) {
    const heaps = 1 - Math.abs(noiseAt(tile, across * 2 + 9, down * 2 + 130) * 2 - 1);
    return [255 * noiseAt(tile, across, down), 255 * noiseAt(tile, across * 5 + 11, down * 5 + 60), 255 * (heaps * 0.62 + 0.38 * noiseAt(tile, across * 5 + 60, down * 5))];
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

// Where each plant is on the picture of leaves: [left, foot, right, top].
export const LEAF_CELL = {
  hanging: [0.004, 0.504, 0.246, 0.996],
  climbing: [0.254, 0.504, 0.496, 0.996],
  needles: [0.504, 0.504, 0.746, 0.996],
  small: [0.754, 0.504, 0.996, 0.996],
  grass: [0.004, 0.004, 0.246, 0.496],
  flowers: [0.254, 0.004, 0.496, 0.496],
  bush: [0.504, 0.004, 0.746, 0.496],
};

// The picture of all leaves, cut out by its alpha. What is see-through has the leaves'
// own colour under it, so that small far copies don't turn black.
export function paintLeaves(THREE, quality, random) {
  const cell = countFor(quality, 512, 256, 128);
  const canvas = document.createElement("canvas");
  canvas.width = cell * 4;
  canvas.height = cell * 2;
  const pen = canvas.getContext("2d", { willReadFrequently: true });

  // Draws in one cell, with places from 0 to 1.
  function inCell(column, row, draw) {
    pen.save();
    pen.translate(column * cell, row * cell);
    pen.scale(cell, cell);
    pen.beginPath();
    pen.rect(0.01, 0.01, 0.98, 0.98);
    pen.clip();
    draw();
    pen.restore();
  }

  // Strands that hang down, thick at the top.
  inCell(0, 0, () => {
    for (let strand = 0; strand < 13; strand += 1) {
      const left = 0.08 + 0.84 * ((strand * 0.618) % 1);
      const long = 0.45 + 0.52 * random();
      const count = Math.round(long * 22);
      for (let leaf = 0; leaf < count; leaf += 1) {
        const down = 0.03 + (leaf / count) * long;
        const long2 = 0.085 - 0.035 * (leaf / count) + random() * 0.02;
        drawLeaf(pen, left + (random() - 0.5) * 0.07, down, long2, (random() - 0.5) * 1.3, mixed([134, 140, 66], [92, 112, 58], random()), 0.55 + 0.6 * random());
      }
    }
  });
  // A thick patch that climbs.
  inCell(1, 0, () => {
    for (let leaf = 0; leaf < 330; leaf += 1) {
      const angle = random() * 6.3;
      const away = Math.sqrt(random()) * 0.43 * (0.82 + 0.18 * Math.sin(angle * 5 + 1));
      drawLeaf(pen, 0.5 + Math.cos(angle) * away, 0.5 + Math.sin(angle) * away, 0.075 + random() * 0.03, (random() - 0.5) * 1.7, mixed([122, 130, 62], [82, 102, 56], random()), 0.34 + 0.75 * (leaf / 330) * (0.7 + 0.4 * random()));
    }
  });
  // Flat sprays of the old garden trees: short twigs thick with small leaves.
  inCell(2, 0, () => {
    for (let twig = 0; twig < 40; twig += 1) {
      const angle = random() * 6.3;
      const away = 0.06 + random() * 0.3;
      const middleAcross = 0.5 + Math.cos(angle) * away * 0.9;
      const middleDown = 0.5 + Math.sin(angle) * away * 0.8;
      const light = 0.42 + 0.7 * (twig / 40);
      for (let leaf = 0; leaf < 13; leaf += 1) {
        const out = random() * 0.15;
        const lean = angle + (random() - 0.5) * 1.5;
        pen.save();
        pen.translate(middleAcross + Math.cos(lean) * out, middleDown + Math.sin(lean) * out);
        pen.rotate(lean);
        pen.fillStyle = "rgb(" + lit(mixed([168, 176, 70], [104, 138, 62], random()), light * (0.75 + random() * 0.45)).map((part) => { return Math.min(255, Math.round(part)); }).join(", ") + ")";
        pen.beginPath();
        pen.ellipse(0, 0, 0.026, 0.0075, 0, 0, 6.3);
        pen.fill();
        pen.restore();
      }
    }
  });
  // Small round leaves with gaps, in white: the pink and yellow trees colour them.
  inCell(3, 0, () => {
    for (let leaf = 0; leaf < 300; leaf += 1) {
      const angle = random() * 6.3;
      const away = Math.pow(random(), 0.62) * 0.46;
      const tone = Math.round(255 * (0.5 + 0.5 * random()));
      pen.fillStyle = "rgb(" + tone + ", " + tone + ", " + tone + ")";
      pen.beginPath();
      pen.ellipse(0.5 + Math.cos(angle) * away, 0.5 + Math.sin(angle) * away, 0.024 + random() * 0.012, 0.014, random() * 6.3, 0, 6.3);
      pen.fill();
    }
  });
  // A tuft of grass.
  inCell(0, 1, () => {
    for (let blade = 0; blade < 120; blade += 1) {
      const root = 0.1 + random() * 0.8;
      const lean = (random() - 0.5) * 0.42;
      const tall = 0.2 + random() * random() * 0.76;
      pen.strokeStyle = "rgb(" + lit(mixed([178, 162, 98], [120, 134, 72], random()), 0.6 + random() * 0.5).map((part) => { return Math.min(255, Math.round(part)); }).join(", ") + ")";
      pen.lineWidth = 0.012 + random() * 0.012;
      pen.beginPath();
      pen.moveTo(root, 1);
      pen.quadraticCurveTo(root + lean * 0.2, 1 - tall * 0.6, Math.min(0.97, Math.max(0.03, root + lean)), 1 - tall);
      pen.stroke();
    }
  });
  // Dark leaves with violet flowers, for the pots.
  inCell(1, 1, () => {
    for (let leaf = 0; leaf < 260; leaf += 1) {
      const angle = random() * 6.3;
      const away = Math.sqrt(random()) * 0.42;
      drawLeaf(pen, 0.5 + Math.cos(angle) * away, 0.5 + Math.sin(angle) * away, 0.09, random() * 6.3, mixed([92, 110, 62], [70, 92, 60], random()), 0.4 + 0.7 * (leaf / 260));
    }
    for (let flower = 0; flower < 46; flower += 1) {
      const angle = random() * 6.3;
      const away = Math.sqrt(random()) * 0.42;
      for (let petal = 0; petal < 5; petal += 1) {
        pen.fillStyle = ["#9a78d2", "#7f62c0", "#b79be2"][flower % 3];
        pen.beginPath();
        pen.arc(0.5 + Math.cos(angle) * away + Math.cos(petal * 1.257) * 0.018, 0.5 + Math.sin(angle) * away + Math.sin(petal * 1.257) * 0.018, 0.015, 0, 6.3);
        pen.fill();
      }
    }
  });
  // Dark round bushes and the tops of the park's trees.
  inCell(2, 1, () => {
    for (let leaf = 0; leaf < 420; leaf += 1) {
      const angle = random() * 6.3;
      const away = Math.sqrt(random()) * 0.45 * (0.86 + 0.14 * Math.sin(angle * 7));
      pen.fillStyle = "rgb(" + lit(mixed([116, 130, 70], [86, 108, 66], random()), 0.35 + 0.8 * (leaf / 420) * (0.7 + random() * 0.4)).map((part) => { return Math.round(part); }).join(", ") + ")";
      pen.beginPath();
      pen.ellipse(0.5 + Math.cos(angle) * away, 0.5 + Math.sin(angle) * away, 0.026, 0.016, random() * 6.3, 0, 6.3);
      pen.fill();
    }
  });

  spreadColours(pen, cell);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = countFor(quality, 4, 2, 1);
  return texture;
}

// Gives every see-through point of each cell the middle colour of its leaves, with an
// alpha too low to be drawn.
function spreadColours(pen, cell) {
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const image = pen.getImageData(column * cell, row * cell, cell, cell);
      const total = [0, 0, 0];
      let count = 0;
      for (let spot = 0; spot < image.data.length; spot += 4) {
        if (image.data[spot + 3] > 200) {
          total[0] += image.data[spot];
          total[1] += image.data[spot + 1];
          total[2] += image.data[spot + 2];
          count += 1;
        }
      }
      if (count === 0) {
        continue;
      }
      for (let spot = 0; spot < image.data.length; spot += 4) {
        const alpha = image.data[spot + 3] / 255;
        for (let part = 0; part < 3; part += 1) {
          image.data[spot + part] = image.data[spot + part] * alpha + (total[part] / count) * (1 - alpha);
        }
        image.data[spot + 3] = Math.max(20, image.data[spot + 3]);
      }
      pen.putImageData(image, column * cell, row * cell);
    }
  }
}

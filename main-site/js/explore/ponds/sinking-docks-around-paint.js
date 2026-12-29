// Explore: the painted sheets of the Sinking Docks: worn steel in five colours, deck
// plates, mesh, crates, letters, the dome's glass and the Hive's rock.
//
// They are layers of one stack, so that a whole rig is one draw call. The walls are
// painted with the same tools as the pond's own (js/fishing/ponds/sinking-docks-steel.js).

import { drawLine, fillShape } from "../../fishing/scene-paintings.js";
import { countFor } from "../../fishing/scene-parts.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { drawBroken, layDirt, paintWall } from "../../fishing/ponds/sinking-docks-steel.js";

// The layers, by number.
export const WHITE = 0;
export const CRIMSON = 1;
export const DARK = 2;
export const ORANGE = 3;
export const TEAL = 4;
export const DECK = 5;
export const STEEL = 6;
export const CARGO = 7;
export const GRIP = 8;
export const SIGN = 9;
export const MARKS = 10;
export const GLASS = 11;
export const HIVE = 12;
export const INSIDE = 13;
export const LAMP = 14;
export const SCREEN = 15;
export const UNDER = 16;
export const WARNINGS = 17;
// Red studded plates, and after them a crimson wall whose paint peels to lilac.
export const STUDS = 18;
const PEELED = 19;
const LAYERS = 20;

// Where the names are on their sheet: { sheet, box: [left, foot, right, top] }.
export const SIGNS_HIGH = {
  stormvogel: { sheet: SIGN, box: [0.01, 0.805, 0.99, 0.995] },
  kemphaan: { sheet: SIGN, box: [0.01, 0.605, 0.99, 0.795] },
  poelruiter: { sheet: SIGN, box: [0.01, 0.405, 0.99, 0.595] },
  developer: { sheet: SIGN, box: [0.01, 0.205, 0.99, 0.395] },
  register: { sheet: SIGN, box: [0.01, 0.105, 0.49, 0.195] },
  cargo: { sheet: SIGN, box: [0.51, 0.105, 0.99, 0.195] },
  small: { sheet: SIGN, box: [0.01, 0.01, 0.99, 0.095] },
};
export const SIGNS_LOW = {
  two: { sheet: MARKS, box: [0.01, 0.51, 0.49, 0.99] },
  three: { sheet: MARKS, box: [0.51, 0.51, 0.99, 0.99] },
  letter: { sheet: MARKS, box: [0.01, 0.01, 0.49, 0.49] },
  one: { sheet: MARKS, box: [0.51, 0.255, 0.745, 0.49] },
  diamond: { sheet: MARKS, box: [0.755, 0.255, 0.99, 0.49] },
  hazard: { sheet: MARKS, box: [0.51, 0.01, 0.99, 0.12] },
  checker: { sheet: MARKS, box: [0.51, 0.13, 0.99, 0.245] },
};

export const SIGNS_MORE = {
  safety: { sheet: WARNINGS, box: [0.01, 0.805, 0.99, 0.995] },
  smoking: { sheet: WARNINGS, box: [0.01, 0.655, 0.99, 0.795] },
  crate: { sheet: WARNINGS, box: [0.01, 0.505, 0.49, 0.645] },
  door: { sheet: WARNINGS, box: [0.51, 0.505, 0.75, 0.645] },
  dots: { sheet: WARNINGS, box: [0.76, 0.505, 0.99, 0.645] },
  triangles: { sheet: WARNINGS, box: [0.01, 0.01, 0.49, 0.495] },
  chevrons: { sheet: WARNINGS, box: [0.51, 0.255, 0.99, 0.495] },
  parking: { sheet: WARNINGS, box: [0.51, 0.01, 0.99, 0.245] },
};

/* ------------------------------------------------------------------ */
/* Noise and dirt                                                       */
/* ------------------------------------------------------------------ */

const SIZE = 256;

// One square of noise from 0 to 1 that repeats at its edges and nowhere else. It begins
// with `across` by `down` big cells and halves them until they are a point or two wide.
function makeFineTile(random, across, down, keep = 0.55) {
  const tile = new Float32Array(SIZE * SIZE);
  let strength = 1;
  let total = 0;
  for (let times = 1; Math.max(across, down) * times <= 128; times *= 2) {
    const [columns, rows] = [across * times, down * times];
    const grid = new Float32Array(columns * rows);
    for (let index = 0; index < grid.length; index += 1) {
      grid[index] = random();
    }
    for (let row = 0; row < SIZE; row += 1) {
      const y = row / SIZE * rows;
      const top = Math.floor(y);
      const downShare = smoothStep(0, 1, y - top);
      const below = (top + 1) % rows;
      for (let column = 0; column < SIZE; column += 1) {
        const x = column / SIZE * columns;
        const left = Math.floor(x);
        const share = smoothStep(0, 1, x - left);
        const right = (left + 1) % columns;
        const high = grid[top * columns + left] * (1 - share) + grid[top * columns + right] * share;
        const low = grid[below * columns + left] * (1 - share) + grid[below * columns + right] * share;
        tile[row * SIZE + column] += (high * (1 - downShare) + low * downShare) * strength;
      }
    }
    total += strength;
    strength *= keep;
  }
  for (let index = 0; index < tile.length; index += 1) {
    tile[index] = Math.min(1, Math.max(0, (tile[index] / total - 0.5) * 1.7 + 0.5));
  }
  return tile;
}

// The noise the shaders read: red in broad heaps, green in fine grain, blue in folds.
export function paintNoise(THREE, random) {
  const broad = makeFineTile(random, 4, 4);
  const fine = makeFineTile(random, 19, 19);
  const folds = makeFineTile(random, 9, 9);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(SIZE, SIZE);
  for (let spot = 0; spot < SIZE * SIZE; spot += 1) {
    image.data[spot * 4] = 255 * broad[spot];
    image.data[spot * 4 + 1] = 255 * fine[spot];
    image.data[spot * 4 + 2] = 255 * (1 - Math.abs(folds[spot] * 2 - 1));
    image.data[spot * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// The kinds of dirt the walls are worn with, as in sinking-docks-steel.js, but none of
// them repeats inside its square: here one sees whole walls of it at once.
function makeWear(random) {
  const broad = makeFineTile(random, 5, 5);
  const other = makeFineTile(random, 7, 7);
  const fine = makeFineTile(random, 23, 23);
  const threads = makeFineTile(random, 64, 3, 0.7);
  // A square of one colour, as thick at each point as coverAt(spot) says.
  function paintDirt(tint, coverAt) {
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const pen = canvas.getContext("2d");
    const image = pen.createImageData(SIZE, SIZE);
    for (let spot = 0; spot < SIZE * SIZE; spot += 1) {
      image.data.set([tint[0], tint[1], tint[2], 255 * coverAt(spot)], spot * 4);
    }
    pen.putImageData(image, 0, 0);
    return canvas;
  }
  return {
    cloud: paintDirt([24, 34, 24], (spot) => { return 0.66 * smoothStep(0.46, 0.86, broad[spot] * 0.62 + fine[spot] * 0.38); }),
    runs: paintDirt([30, 34, 20], (spot) => { return 0.78 * smoothStep(0.52, 0.84, threads[spot]) * smoothStep(0.38, 0.7, other[spot]); }),
    rust: paintDirt([104, 58, 28], (spot) => { return 0.85 * smoothStep(0.62, 0.76, fine[spot] * 0.55 + other[spot] * 0.45) * smoothStep(0.44, 0.64, broad[spot]); }),
    scour: paintDirt([238, 240, 212], (spot) => { return 0.5 * smoothStep(0.55, 0.8, fine[spot] * 0.6 + broad[SIZE * SIZE - 1 - spot] * 0.4); }),
    moss: paintDirt([126, 128, 58], (spot) => { return 0.6 * smoothStep(0.5, 0.82, other[spot] * 0.6 + fine[spot] * 0.4); }),
    slime: paintDirt([10, 18, 8], (spot) => { return 0.9 * smoothStep(0.36, 0.66, other[spot] * 0.6 + fine[spot] * 0.4); }),
  };
}

/* ------------------------------------------------------------------ */
/* Steel                                                                */
/* ------------------------------------------------------------------ */

const SQUARE = [[0, 0], [256, 0], [256, 256], [0, 256]];

// A wall of worn plates. `look` as for paintWall(), and `pale` lays scratches down to
// the steel over it.
function paintPlates(pen, random, wear, colour, look) {
  fillShape(pen, SQUARE, colour);
  paintWall(pen, random, wear, SQUARE, colour, Object.assign({ plate: [50, 66], size: 1, seam: 1.5, foot: 0, edge: 0 }, look));
  // Rivets along some of the seams, and small covers.
  for (let row = 0; row < 7; row += 1) {
    const down = random() * 256;
    const start = random() * 200;
    pen.fillStyle = "rgba(20, 28, 20, 0.42)";
    for (let rivet = 0; rivet < 12; rivet += 1) {
      pen.fillRect(start + rivet * 4.4, down, 1.1, 1.1);
    }
  }
  for (let cover = 0; cover < 5; cover += 1) {
    const [left, top] = [10 + random() * 220, 10 + random() * 220];
    const [wide, high] = [7 + random() * 16, 6 + random() * 18];
    pen.fillStyle = "rgba(240, 244, 226, 0.1)";
    pen.fillRect(left, top, wide, high);
    pen.strokeStyle = "rgba(24, 32, 24, 0.55)";
    pen.lineWidth = 0.9;
    pen.strokeRect(left, top, wide, high);
  }
}

// Long rust stains that start at a spot and run down.
function paintRuns(pen, random, count, ink) {
  for (let run = 0; run < count; run += 1) {
    const [across, down] = [random() * 256, random() * 200];
    const long = 20 + random() * random() * 120;
    const wide = 1 + random() * 5;
    const shade = pen.createLinearGradient(0, down, 0, down + long);
    shade.addColorStop(0, "rgba(" + ink + ", " + (0.2 + random() * 0.45).toFixed(3) + ")");
    shade.addColorStop(1, "rgba(" + ink + ", 0)");
    pen.fillStyle = shade;
    pen.beginPath();
    pen.moveTo(across - wide, down);
    pen.lineTo(across + wide, down);
    pen.lineTo(across + wide * 0.3, down + long);
    pen.lineTo(across - wide * 0.2, down + long);
    pen.fill();
  }
}

function paintWhite(pen, tools) {
  const { random } = tools;
  paintPlates(pen, random, tools.wear, "#e2e1da", { plate: [86, 128], cloud: 0.16, runs: 0.2, rust: 0.05, scour: 0.2, ribs: 9, seamInk: "38, 42, 38" });
  paintRuns(pen, random, 7, "96, 72, 50");
  paintRuns(pen, random, 12, "58, 64, 56");
  // Black mould eats at the paint in specks that crowd together into torn islands.
  for (let island = 0; island < 11; island += 1) {
    const [middle, down] = [random() * 256, random() * 256];
    const spread = 7 + random() * 22;
    for (let speck = 0; speck < 130; speck += 1) {
      const away = random() * random() * spread;
      const turn = random() * 6.3;
      const size = 0.5 + random() * random() * 2.6;
      pen.fillStyle = "rgba(26, 30, 26, " + (0.12 + random() * 0.4).toFixed(3) + ")";
      pen.fillRect(middle + Math.cos(turn) * away, down + Math.sin(turn) * away * 1.4, size, size * (0.7 + random()));
    }
  }
  // Some of it starts at the seams and runs down in torn threads.
  for (let patch = 0; patch < 5; patch += 1) {
    const [middle, top] = [random() * 256, Math.floor(random() * 2) * 128 + random() * 10];
    const spread = 6 + random() * 20;
    for (let thread = 0; thread < 34; thread += 1) {
      const across = middle + (random() + random() - 1) * spread;
      const start = top + random() * 24;
      const long = 5 + random() * random() * 74;
      const shade = pen.createLinearGradient(0, start, 0, start + long);
      shade.addColorStop(0, "rgba(20, 28, 18, " + (0.1 + random() * 0.32).toFixed(3) + ")");
      shade.addColorStop(1, "rgba(20, 28, 18, 0)");
      pen.fillStyle = shade;
      pen.fillRect(across, start, 0.7 + random() * 2.2, long);
    }
  }
}

function paintCrimson(pen, tools) {
  paintPlates(pen, tools.random, tools.wear, "#8e1029", { plate: [86, 100], cloud: 0.26, runs: 0.24, rust: 0.06, scour: 0.12, seamInk: "20, 8, 12" });
  paintRuns(pen, tools.random, 14, "24, 14, 14");
  paintRuns(pen, tools.random, 10, "150, 120, 100");
}

function paintDark(pen, tools) {
  paintPlates(pen, tools.random, tools.wear, "#262d29", { cloud: 0.4, runs: 0.5, rust: 0.3, scour: 0.16, seamInk: "6, 8, 6", plate: [70, 58] });
  paintRuns(pen, tools.random, 20, "112, 118, 100");
  paintRuns(pen, tools.random, 16, "84, 56, 34");
}

function paintOrange(pen, tools) {
  paintPlates(pen, tools.random, tools.wear, "#c67a28", { cloud: 0.36, runs: 0.55, rust: 0.35, scour: 0.3, ribs: 7, seamInk: "44, 30, 16" });
  paintRuns(pen, tools.random, 22, "52, 36, 22");
}

function paintTeal(pen, tools) {
  paintPlates(pen, tools.random, tools.wear, "#4d9a98", { cloud: 0.36, runs: 0.5, rust: 0.24, scour: 0.35, seamInk: "18, 38, 38" });
  paintRuns(pen, tools.random, 20, "40, 46, 34");
}

// Big deck plates: some a little darker, scraped, oil-stained, with dark gaps.
function paintDeck(pen, tools) {
  const { random, wear } = tools;
  fillShape(pen, SQUARE, "#a9aeaa");
  let down = 0;
  while (down < 256) {
    const high = Math.min(256 - down, 52 + Math.floor(random() * 44));
    let across = 0;
    while (across < 256) {
      const wide = Math.min(256 - across, 60 + Math.floor(random() * 80));
      const tone = random() - 0.5;
      pen.fillStyle = "rgba(234, 240, 222, " + (0.2 * tone + 0.1).toFixed(3) + ")";
      if (tone < 0) {
        pen.fillStyle = "rgba(24, 32, 28, " + (-tone * 0.3).toFixed(3) + ")";
      }
      pen.fillRect(across, down, wide, high);
      drawBroken(pen, random, [across, down], [across + wide, down], 1.7, "14, 20, 16", 0.85, 14);
      drawBroken(pen, random, [across, down], [across, down + high], 1.7, "14, 20, 16", 0.85, 14);
      drawBroken(pen, random, [across + 1.6, down + 1.6], [across + wide, down + 1.6], 0.8, "226, 234, 212", 0.4, 9);
      across += wide;
    }
    down += high;
  }
  layDirt(pen, random, wear.scour, 0.4, 1, 1);
  layDirt(pen, random, wear.cloud, 0.34, 1.4, 1);
  layDirt(pen, random, wear.rust, 0.14, 1, 1);
  // Oil, and the tracks of what was dragged over it.
  for (let stain = 0; stain < 7; stain += 1) {
    // Many thin blots one over another, so that no stain is round.
    const [middle, top, radius] = [random() * 256, random() * 256, 5 + random() * 15];
    for (let blot = 0; blot < 14; blot += 1) {
      const [across, down] = [middle + (random() - 0.5) * radius * 2, top + (random() - 0.5) * radius * 1.3];
      pen.fillStyle = "rgba(16, 18, 14, 0.07)";
      pen.beginPath();
      pen.ellipse(across, down, radius * (0.2 + random() * 0.6), radius * (0.15 + random() * 0.35), random() * 3, 0, 6.3);
      pen.fill();
    }
  }
  for (let track = 0; track < 44; track += 1) {
    const [from, top] = [random() * 256, random() * 256];
    const turn = random() * 6.3;
    const long = 4 + random() * 22;
    drawBroken(pen, random, [from, top], [from + Math.cos(turn) * long, top + Math.sin(turn) * long], 0.4 + random() * 0.5, ["220, 226, 206", "26, 30, 24"][track % 2], 0.34, 7);
  }
}

// Plain old steel in grey, for bars and pipes in any tint.
function paintSteelSheet(pen, tools) {
  const { random, wear } = tools;
  fillShape(pen, SQUARE, "#c4c6b8");
  layDirt(pen, random, wear.cloud, 0.55, 1.2, 1);
  layDirt(pen, random, wear.scour, 0.3, 0.8, 1);
  layDirt(pen, random, wear.rust, 0.2, 1, 1);
  layDirt(pen, random, wear.runs, 0.5, 1, 1);
  for (let scratch = 0; scratch < 160; scratch += 1) {
    pen.fillStyle = ["rgba(250, 250, 236, 0.3)", "rgba(40, 40, 30, 0.3)"][scratch % 2];
    pen.fillRect(random() * 256, random() * 256, 1 + random() * 12, 0.6 + random());
  }
}

// The side of a cargo crate: a frame, a cross rib, a plate with lines on it, a latch.
function paintCrate(pen, tools) {
  const { random, wear } = tools;
  paintWall(pen, random, wear, SQUARE, "#789088", { plate: [120, 70], size: 1, seam: 2, seamInk: "26, 36, 30", cloud: 0.3, runs: 0.5, rust: 0.12, scour: 0.2, foot: 0.3, edge: 0 });
  pen.strokeStyle = "#35443d";
  pen.lineWidth = 15;
  pen.strokeRect(7, 7, 242, 242);
  pen.strokeStyle = "rgba(190, 206, 190, 0.5)";
  pen.lineWidth = 1.6;
  pen.strokeRect(15, 15, 226, 226);
  drawLine(pen, [[14, 128], [242, 128]], 8, "#3b4a42");
  drawLine(pen, [[14, 123], [242, 123]], 1.2, "rgba(200, 214, 196, 0.45)");
  for (let line = 0; line < 4; line += 1) {
    drawLine(pen, [[36, 156 + line * 14], [150 - line * 12, 156 + line * 14]], 3, "rgba(34, 46, 40, 0.65)");
  }
  pen.fillStyle = "rgba(20, 28, 24, 0.75)";
  pen.fillRect(186, 146, 34, 26);
  pen.fillStyle = "rgba(206, 214, 194, 0.75)";
  pen.fillRect(30, 40, 78, 22);
  pen.fillRect(30, 68, 40, 9);
  layDirt(pen, random, wear.scour, 0.26, 1.1, 1);
}

// Mesh flooring: bent wire over nothing. What is open has an alpha of 0 and the wire's
// own colour under it.
function paintGrip(pen, tools) {
  const { random } = tools;
  const cells = 20;
  const step = 256 / cells;
  // How far a crossing is pulled out of place.
  function pull(column, row, seed) {
    const turnX = ((column % cells) + cells) % cells;
    const turnY = ((row % cells) + cells) % cells;
    return Math.sin(turnX * 12.9 + turnY * 78.2 + seed * 37.7) * 1.3;
  }
  for (const [wide, ink, out] of [[4.4, "#2a312a", 0.8], [3, "#a7b09c", 0], [1, "#e6ead6", -0.7]]) {
    for (let row = 0; row < cells; row += 1) {
      for (let column = 0; column < cells; column += 1) {
        const from = [column * step + pull(column, row, 1) + out, row * step + pull(column, row, 3) + out];
        const right = [(column + 1) * step + pull(column + 1, row, 1) + out, row * step + pull(column + 1, row, 3) + out];
        const below = [column * step + pull(column, row + 1, 1) + out, (row + 1) * step + pull(column, row + 1, 3) + out];
        drawLine(pen, [from, right], wide, ink);
        drawLine(pen, [from, below], wide, ink);
      }
    }
  }
  pen.globalCompositeOperation = "source-atop";
  for (let patch = 0; patch < 40; patch += 1) {
    pen.fillStyle = "rgba(86, 58, 30, " + (random() * 0.4).toFixed(3) + ")";
    pen.beginPath();
    pen.ellipse(random() * 256, random() * 256, 6 + random() * 26, 4 + random() * 14, random() * 3, 0, 6.3);
    pen.fill();
  }
  pen.globalCompositeOperation = "source-over";
}

/* ------------------------------------------------------------------ */
/* Letters                                                              */
/* ------------------------------------------------------------------ */

const LETTERING = "'Arial Narrow', 'Roboto Condensed', 'Liberation Sans Narrow', Arial, sans-serif";

// Rubs worn places out of what was painted.
function wearOff(pen, tools, strength) {
  const { random, wear } = tools;
  pen.globalCompositeOperation = "destination-out";
  layDirt(pen, random, wear.rust, strength, 0.8, 1);
  layDirt(pen, random, wear.runs, strength * 0.7, 0.7, 2);
  for (let scratch = 0; scratch < 150; scratch += 1) {
    pen.fillStyle = "rgba(0, 0, 0, " + (0.3 + random() * 0.6).toFixed(2) + ")";
    pen.fillRect(random() * 256, random() * 256, 0.5 + random() * 3, 0.5 + random() * 2.4);
  }
  pen.globalCompositeOperation = "source-over";
}

// Writes one line into a box, as wide as it fits.
function write(pen, text, left, top, wide, high) {
  pen.save();
  pen.font = "bold 100px " + LETTERING;
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  const size = pen.measureText(text).width;
  pen.translate(left + wide / 2, top + high * 0.93);
  pen.scale((wide * 0.97) / size, (high * 0.88) / 72);
  pen.fillStyle = "#ffffff";
  pen.fillText(text, 0, 0);
  pen.restore();
}

// The names of the rigs, in white: each wall tints them.
function paintNames(pen, tools) {
  write(pen, "STORMVOGEL", 3, 2, 250, 47);
  write(pen, "KEMPHAAN", 3, 53, 250, 47);
  write(pen, "POELRUITER", 3, 104, 250, 47);
  write(pen, "DEVERLOPER", 3, 155, 250, 47);
  write(pen, "REG. 89-0812", 3, 207, 122, 22);
  write(pen, "S24", 132, 207, 60, 22);
  write(pen, "UTRECHT-HAVEN  39  DOK 02", 3, 233, 250, 20);
  wearOff(pen, tools, 0.5);
}

// Numbers with the gaps of a stencil, the long A, the diamond, stripes and squares.
function paintMarks(pen, tools) {
  // Cuts the upright gaps of a stencil into a number.
  function cutStencil(places) {
    pen.globalCompositeOperation = "destination-out";
    pen.fillStyle = "#000000";
    for (const [left, top, wide, high] of places) {
      pen.fillRect(left, top, wide, high);
    }
    pen.globalCompositeOperation = "source-over";
  }
  write(pen, "02", 3, 4, 122, 118);
  write(pen, "03", 131, 4, 122, 118);
  cutStencil([[3, 60, 60, 4], [131, 60, 60, 4], [96, 4, 4, 14], [220, 4, 4, 14]]);
  // The A of the Poelruiter: a sail and a drop.
  pen.fillStyle = "#ffffff";
  pen.beginPath();
  pen.moveTo(44, 132);
  pen.quadraticCurveTo(78, 134, 90, 176);
  pen.quadraticCurveTo(98, 216, 122, 246);
  pen.lineTo(78, 246);
  pen.quadraticCurveTo(70, 196, 58, 168);
  pen.quadraticCurveTo(54, 150, 44, 132);
  pen.fill();
  pen.beginPath();
  pen.moveTo(40, 158);
  pen.quadraticCurveTo(58, 196, 58, 218);
  pen.quadraticCurveTo(56, 246, 34, 246);
  pen.quadraticCurveTo(10, 244, 12, 218);
  pen.quadraticCurveTo(18, 196, 40, 158);
  pen.fill();
  write(pen, "01", 131, 131, 59, 58);
  // The diamond with the angular letters.
  pen.save();
  pen.translate(223, 160);
  pen.rotate(Math.PI / 4);
  pen.strokeStyle = "#ffffff";
  pen.lineWidth = 2.6;
  pen.strokeRect(-19, -19, 38, 38);
  pen.fillRect(-16.5, -16.5, 33, 33);
  pen.globalCompositeOperation = "destination-out";
  pen.lineWidth = 2.6;
  for (const line of [[-11, -16, -11, 6], [-11, 6, -2, 6], [-4, -16, -4, -2], [-4, -2, 6, -2], [4, -11, 16, -11], [10, -11, 10, 4], [2, 4, 2, 16], [2, 11, 12, 11], [-16, 12, -5, 12]]) {
    pen.beginPath();
    pen.moveTo(line[0], line[1]);
    pen.lineTo(line[2], line[3]);
    pen.stroke();
  }
  pen.restore();
  // Slanting stripes.
  pen.save();
  pen.beginPath();
  pen.rect(131, 226, 122, 27);
  pen.clip();
  for (let stripe = 0; stripe < 8; stripe += 1) {
    fillShape(pen, [[131 + stripe * 18, 226], [140 + stripe * 18, 226], [124 + stripe * 18, 253], [115 + stripe * 18, 253]], "#ffffff");
  }
  pen.restore();
  for (let square = 0; square < 16; square += 1) {
    pen.fillStyle = "#ffffff";
    pen.fillRect(131 + square * 7.6, 194 + (square % 2) * 14, 7.6, 14);
  }
  wearOff(pen, tools, 0.45);
}

// Warnings, the crates' mark, and the patterns on the big containers.
function paintWarnings(pen, tools) {
  // The same narrow letters as the names, but thin and round.
  function writeThin(text, left, top, wide, high) {
    pen.save();
    pen.font = "100px Arial, 'Liberation Sans', sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "alphabetic";
    pen.lineJoin = "round";
    pen.lineWidth = 5;
    const size = pen.measureText(text).width;
    pen.translate(left + wide / 2, top + high * 0.92);
    pen.scale((wide * 0.95) / size, (high * 0.84) / 73);
    pen.strokeStyle = "#ffffff";
    pen.fillStyle = "#ffffff";
    pen.fillText(text, 0, 0);
    pen.strokeText(text, 0, 0);
    pen.restore();
  }
  writeThin("SAFETY FIRST", 3, 2, 250, 47);
  write(pen, "NO SMOKING", 3, 53, 250, 34);
  write(pen, "VA-40", 3, 92, 122, 34);
  writeThin("3E", 133, 93, 56, 32);
  // A square card with nine dots.
  pen.fillStyle = "#ffffff";
  pen.fillRect(197, 94, 54, 32);
  pen.globalCompositeOperation = "destination-out";
  for (let dot = 0; dot < 9; dot += 1) {
    pen.beginPath();
    pen.arc(206 + (dot % 3) * 18, 100 + Math.floor(dot / 3) * 10, 3.6, 0, 6.3);
    pen.fill();
  }
  pen.globalCompositeOperation = "source-over";
  // Rows of three-cornered flags, each half its square.
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const [left, top] = [4 + column * 40.6, 132 + row * 40.6];
      if (row === 0 && column < 2) {
        fillShape(pen, [[left, top + 28], [left + 40, top + 28], [left + 40, top + 40], [left, top + 40]], "#ffffff");
      }
      fillShape(pen, [[left + 40, top], [left + 40, top + 40], [left, top + 40]], "#ffffff");
    }
  }
  // Two bent bands side by side.
  for (const [left, wide] of [[150, 26], [186, 42]]) {
    fillShape(pen, [[left, 130], [left + wide, 130], [left + wide, 148], [left + wide - 16, 168], [left + wide - 16, 191], [left - 16, 191], [left - 16, 168], [left, 148]], "#ffffff");
  }
  // The corner of a parking bay, hatched.
  pen.fillStyle = "#ffffff";
  pen.fillRect(131, 195, 122, 5);
  pen.fillRect(131, 195, 5, 58);
  for (let stripe = 0; stripe < 7; stripe += 1) {
    const left = 140 + stripe * 16;
    fillShape(pen, [[left + 12, 204], [left + 19, 204], [left + 5, 226], [left - 2, 226]], "#ffffff");
  }
  wearOff(pen, tools, 0.5);
}

// Red studded floor plates: rows of short raised ridges that lie to and fro.
function paintStuds(pen, tools) {
  const { random, wear } = tools;
  fillShape(pen, SQUARE, "#a4a49c");
  for (let row = 0; row < 16; row += 1) {
    for (let column = 0; column < 16; column += 1) {
      const [middle, down] = [column * 16 + 8, row * 16 + 8];
      let way = 5;
      if ((row + column) % 2 === 0) {
        way = -5;
      }
      drawLine(pen, [[middle - 5, down - way + 1.4], [middle + 5, down + way + 1.4]], 3.4, "rgba(16, 14, 14, 0.75)");
      drawLine(pen, [[middle - 5, down - way], [middle + 5, down + way]], 2.4, "#eeeee4");
    }
  }
  for (const at of [0, 128]) {
    pen.fillStyle = "rgba(10, 10, 10, 0.8)";
    pen.fillRect(at, 0, 2, 256);
    pen.fillRect(0, at, 256, 2);
  }
  layDirt(pen, random, wear.cloud, 0.8, 1.2, 1);
  layDirt(pen, random, wear.scour, 0.4, 0.9, 1);
}

// Crimson paint in thick coats, peeled away to an old lilac one, with long wet runs.
function paintPeeled(pen, tools) {
  const { random, wear } = tools;
  paintPlates(pen, random, wear, "#98142e", { cloud: 0.26, runs: 0.3, rust: 0.02, scour: 0.1, seamInk: "30, 6, 12", plate: [128, 128] });
  const image = pen.getImageData(0, 0, tools.size, tools.size);
  const step = SIZE / tools.size;
  const broad = makeFineTile(random, 3, 3, 0.62);
  for (let row = 0; row < tools.size; row += 1) {
    for (let column = 0; column < tools.size; column += 1) {
      const here = broad[Math.floor(row * step) * SIZE + Math.floor(column * step)];
      const spot = (row * tools.size + column) * 4;
      // The bare coat has a thin dark edge where the red breaks off.
      const edge = smoothStep(0.722, 0.734, here) * (1 - smoothStep(0.74, 0.752, here));
      const bare = smoothStep(0.738, 0.75, here);
      [150, 118, 172].forEach((tone, channel) => {
        const red = image.data[spot + channel] * (1 - 0.6 * edge);
        image.data[spot + channel] = red * (1 - bare) + (tone + 40 * (here - 0.4)) * bare;
      });
    }
  }
  pen.putImageData(image, 0, 0);
  paintRuns(pen, random, 18, "36, 6, 12");
}

/* ------------------------------------------------------------------ */
/* Glass, rock, rooms                                                   */
/* ------------------------------------------------------------------ */

// The dome's mosaic of three-cornered panes: moss-green glass, here and there a pane that
// catches the light.
function paintGlass(pen, tools) {
  const { random } = tools;
  const cells = 12;
  const step = 256 / cells;
  for (let row = 0; row < cells; row += 1) {
    for (let column = 0; column < cells; column += 1) {
      const [left, top] = [column * step, row * step];
      for (const half of [0, 1]) {
        const shine = Math.pow(random(), 2.4);
        const tone = random();
        let corners = [[left, top], [left + step, top], [left, top + step]];
        if (half === 1) {
          corners = [[left + step, top], [left + step, top + step], [left, top + step]];
        }
        fillShape(pen, corners, "rgb(" + Math.round(22 + 26 * tone + 120 * shine) + ", " + Math.round(58 + 34 * tone + 150 * shine) + ", " + Math.round(44 + 22 * tone + 128 * shine) + ")");
      }
    }
  }
  pen.strokeStyle = "rgba(12, 24, 18, 0.8)";
  pen.lineWidth = 1.1;
  for (let line = 0; line <= cells; line += 1) {
    drawLine(pen, [[line * step, 0], [line * step, 256]], 1.1, "rgba(12, 24, 18, 0.7)");
    drawLine(pen, [[0, line * step], [256, line * step]], 1.1, "rgba(12, 24, 18, 0.7)");
    drawLine(pen, [[line * step, 0], [0, line * step]], 0.8, "rgba(12, 24, 18, 0.6)");
    drawLine(pen, [[256, line * step], [line * step, 256]], 0.8, "rgba(12, 24, 18, 0.6)");
  }
  layDirt(pen, random, tools.wear.moss, 0.6, 1.2, 1);
}

// Pitted grey rock with knobs.
function paintHive(pen, tools) {
  const image = pen.createImageData(tools.size, tools.size);
  const step = SIZE / tools.size;
  const [heaps, lumps, holes] = [makeFineTile(tools.random, 4, 4), makeFineTile(tools.random, 11, 11), makeFineTile(tools.random, 29, 29)];
  for (let row = 0; row < tools.size; row += 1) {
    for (let column = 0; column < tools.size; column += 1) {
      const here = Math.floor(row * step) * SIZE + Math.floor(column * step);
      const broad = heaps[here];
      const knobs = 1 - Math.abs(lumps[here] * 2 - 1);
      const pits = holes[here];
      const light = 0.42 + broad * 0.4 + knobs * 0.28 - Math.pow(Math.max(0, 0.46 - pits) * 2.2, 1.2) * 0.8;
      const spot = (row * tools.size + column) * 4;
      image.data[spot] = 122 * light;
      image.data[spot + 1] = 126 * light;
      image.data[spot + 2] = 112 * light;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
}

// The walls of a room: grey panels, ribs, a run of pipes and small lit tell-tales.
function paintInside(pen, tools) {
  const { random, wear } = tools;
  paintWall(pen, random, wear, SQUARE, "#6d766d", { plate: [64, 85], size: 1, seam: 2, seamInk: "14, 18, 14", cloud: 0.7, runs: 0.7, rust: 0.45, scour: 0.35, foot: 0, edge: 0 });
  for (const left of [0, 128]) {
    pen.fillStyle = "rgba(26, 32, 28, 0.85)";
    pen.fillRect(left, 0, 13, 256);
    pen.fillStyle = "rgba(196, 206, 188, 0.35)";
    pen.fillRect(left + 13, 0, 1.6, 256);
  }
  for (let pipe = 0; pipe < 4; pipe += 1) {
    const down = 34 + pipe * 9;
    pen.fillStyle = "rgba(20, 26, 22, 0.8)";
    pen.fillRect(0, down, 256, 7);
    pen.fillStyle = ["rgba(150, 160, 144, 0.75)", "rgba(142, 86, 40, 0.75)", "rgba(84, 130, 126, 0.75)", "rgba(150, 160, 144, 0.75)"][pipe];
    pen.fillRect(0, down + 1, 256, 3);
  }
  pen.fillStyle = "rgba(34, 42, 36, 0.9)";
  pen.fillRect(40, 118, 54, 62);
  pen.fillRect(168, 140, 40, 34);
  for (let light = 0; light < 14; light += 1) {
    pen.fillStyle = ["#ffc36a", "#8fe8e0", "#ff5a3c"][light % 3];
    pen.fillRect(44 + (light % 7) * 6.6, 124 + Math.floor(light / 7) * 9, 3, 2.4);
  }
  layDirt(pen, random, wear.runs, 0.6, 1, 2.4);
}

// A lamp's milk glass.
function paintLamp(pen) {
  fillShape(pen, SQUARE, "#f4f7ee");
  for (let bar = 0; bar < 8; bar += 1) {
    pen.fillStyle = "rgba(150, 160, 150, 0.6)";
    pen.fillRect(bar * 32, 0, 3, 256);
  }
}

// A screen in dark glass: red squares and lines of text.
function paintScreen(pen, tools) {
  const { random } = tools;
  fillShape(pen, SQUARE, "#0d0708");
  pen.fillStyle = "#b9202c";
  pen.fillRect(18, 18, 112, 92);
  pen.fillRect(142, 18, 96, 40);
  pen.strokeStyle = "#1a0709";
  pen.lineWidth = 8;
  pen.beginPath();
  pen.arc(74, 64, 28, 0.6, 5.6);
  pen.stroke();
  for (let line = 0; line < 13; line += 1) {
    pen.fillStyle = ["#e35a4a", "#f0b27a", "#d8d2c0"][line % 3];
    pen.fillRect(18, 128 + line * 8.6, 30 + random() * 180, 3.4);
  }
  pen.fillStyle = "#e35a4a";
  for (let square = 0; square < 18; square += 1) {
    pen.fillRect(142 + (square % 6) * 16, 68 + Math.floor(square / 6) * 14, 11, 9 * random() + 1);
  }
}

// The dark underside of a deck: beams, boxes, runs of pipe.
function paintUnder(pen, tools) {
  const { random, wear } = tools;
  fillShape(pen, SQUARE, "#2b322d");
  for (let row = 0; row < 8; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      pen.fillStyle = "rgba(" + ["70, 80, 70", "12, 16, 13"][Math.floor(random() * 2)] + ", " + (random() * 0.5).toFixed(2) + ")";
      pen.fillRect(column * 32 + 2, row * 32 + 2, 28, 28);
    }
  }
  for (let beam = 0; beam < 4; beam += 1) {
    for (const isUpright of [true, false]) {
      const at = beam * 64;
      pen.fillStyle = "#4c564d";
      if (isUpright) {
        pen.fillRect(at, 0, 9, 256);
      } else {
        pen.fillRect(0, at, 256, 9);
      }
      pen.fillStyle = "rgba(6, 9, 7, 0.85)";
      if (isUpright) {
        pen.fillRect(at + 9, 0, 4, 256);
      } else {
        pen.fillRect(0, at + 9, 256, 4);
      }
    }
  }
  for (let pipe = 0; pipe < 9; pipe += 1) {
    const at = random() * 250;
    const ink = ["#6a4a34", "#5f6e66", "#35564f"][pipe % 3];
    if (pipe % 2 === 0) {
      pen.fillStyle = ink;
      pen.fillRect(0, at, 256, 2.6 + random() * 3);
    } else {
      pen.fillStyle = ink;
      pen.fillRect(at, 0, 2.6 + random() * 3, 256);
    }
  }
  layDirt(pen, random, wear.rust, 0.8, 1, 1);
  layDirt(pen, random, wear.cloud, 0.7, 1.4, 1);
}

/* ------------------------------------------------------------------ */
/* The stack                                                            */
/* ------------------------------------------------------------------ */

// Paints all sheets and stacks them. Every painter works on a square of 256 points.
export async function paintSheets(THREE, { quality, random, breathe }) {
  const size = countFor(quality, 512, 512, 256);
  const wear = makeWear(random);
  await breathe();
  const tools = { random, wear, size };
  const painters = [];
  painters[WHITE] = paintWhite;
  painters[CRIMSON] = paintCrimson;
  painters[DARK] = paintDark;
  painters[ORANGE] = paintOrange;
  painters[TEAL] = paintTeal;
  painters[DECK] = paintDeck;
  painters[STEEL] = paintSteelSheet;
  painters[CARGO] = paintCrate;
  painters[GRIP] = paintGrip;
  painters[SIGN] = paintNames;
  painters[MARKS] = paintMarks;
  painters[GLASS] = paintGlass;
  painters[HIVE] = paintHive;
  painters[INSIDE] = paintInside;
  painters[LAMP] = paintLamp;
  painters[SCREEN] = paintScreen;
  painters[UNDER] = paintUnder;
  painters[WARNINGS] = paintWarnings;
  painters[STUDS] = paintStuds;
  painters[PEELED] = paintPeeled;
  const data = new Uint8Array(size * size * 4 * LAYERS);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  for (let layer = 0; layer < LAYERS; layer += 1) {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.globalCompositeOperation = "source-over";
    pen.clearRect(0, 0, size, size);
    pen.setTransform(size / 256, 0, 0, size / 256, 0, 0);
    painters[layer](pen, tools);
    const picture = pen.getImageData(0, 0, size, size).data;
    if (layer === GRIP || layer === SIGN || layer === MARKS || layer === WARNINGS) {
      fillOpenPlaces(picture, layer);
    }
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

// Gives the open places of a cut-out sheet the colour of what is painted, so that small
// far copies don't turn black.
function fillOpenPlaces(picture, layer) {
  let colour = [255, 255, 255];
  if (layer === GRIP) {
    colour = [138, 146, 128];
  }
  for (let spot = 0; spot < picture.length; spot += 4) {
    const alpha = picture[spot + 3] / 255;
    for (let part = 0; part < 3; part += 1) {
      picture[spot + part] = picture[spot + part] * alpha + colour[part] * (1 - alpha);
    }
  }
}

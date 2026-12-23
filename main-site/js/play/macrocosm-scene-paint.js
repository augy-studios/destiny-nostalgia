// The painted surfaces of Macrocosm's room. Every picture here is drawn by this code on a
// canvas when the room is built, to look like the real one: black ribbed slabs, the smooth
// plates of the gate, the gold inlay of the triangles, the studded plates, the fifteen
// planets, grime for the figures, crumpled foil for the water, soft glows and plain noise
// for the shaders.
//
// createPainter(THREE, { detail }) returns { textures, dispose() }. `detail` is 1 for
// full size pictures and 0.5 for half size ones on slow devices.

// A small random number maker that gives the same numbers every time for one seed.
export function seededRandom(seed) {
  let state = seed;
  return function nextNumber() {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// Smoothly mixes two numbers.
export function mix(first, second, amount) {
  return first + (second - first) * amount;
}

// 0 below `low`, 1 above `high`, and a soft curve between them.
export function smoothStep(low, high, value) {
  const amount = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return amount * amount * (3 - 2 * amount);
}

const NOISE_SIZE = 64;
const noiseTable = (() => {
  const random = seededRandom(90210);
  const table = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let index = 0; index < table.length; index += 1) {
    table[index] = random();
  }
  return table;
})();

// Smooth noise from 0 to 1 that repeats every `period` steps (at most 64).
export function tilingNoise(x, y, period) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const partX = x - left;
  const partY = y - top;
  const softX = partX * partX * (3 - 2 * partX);
  const softY = partY * partY * (3 - 2 * partY);
  const firstColumn = ((left % period) + period) % period;
  const secondColumn = (firstColumn + 1) % period;
  const firstRow = (((top % period) + period) % period) * NOISE_SIZE;
  const secondRow = (((top + 1) % period + period) % period) * NOISE_SIZE;
  const upper = mix(noiseTable[firstRow + firstColumn], noiseTable[firstRow + secondColumn], softX);
  const lower = mix(noiseTable[secondRow + firstColumn], noiseTable[secondRow + secondColumn], softX);
  return mix(upper, lower, softY);
}

// Several layers of noise, each finer and weaker. x and y run from 0 to 1 over a tile.
export function layeredNoise(x, y, startPeriod, layers) {
  let total = 0;
  let strength = 0.5;
  let period = startPeriod;
  let strengthSum = 0;
  for (let layer = 0; layer < layers; layer += 1) {
    total += tilingNoise(x * period, y * period, period) * strength;
    strengthSum += strength;
    strength *= 0.55;
    period = Math.min(NOISE_SIZE, period * 2);
  }
  return total / strengthSum;
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Lays a cloudy tint over a canvas: `colour` [r, g, b] shows where the noise is above
// `threshold`. It is worked out small and stretched, which is quick and looks soft.
function stain(context, colour, { period, threshold, softness, strength, offset = 0, layers = 4 }) {
  const size = 256;
  const small = makeCanvas(size, size);
  const smallContext = small.getContext("2d");
  const picture = smallContext.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const value = layeredNoise(column / size + offset, row / size + offset * 0.7, period, layers);
      const index = (row * size + column) * 4;
      picture.data[index] = colour[0];
      picture.data[index + 1] = colour[1];
      picture.data[index + 2] = colour[2];
      picture.data[index + 3] = smoothStep(threshold, threshold + softness, value) * strength * 255;
    }
  }
  smallContext.putImageData(picture, 0, 0);
  context.imageSmoothingEnabled = true;
  context.drawImage(small, 0, 0, context.canvas.width, context.canvas.height);
}

// Scatters fine grit so that no surface is one flat colour.
function grit(context, random, count, alpha) {
  const { width, height } = context.canvas;
  for (let index = 0; index < count; index += 1) {
    let tone = "190, 222, 232";
    if (random() < 0.62) {
      tone = "4, 10, 14";
    }
    context.fillStyle = `rgba(${tone}, ${random() * alpha})`;
    const size = 0.6 + random() * random() * 3.4;
    context.fillRect(random() * width, random() * height, size, size * (0.6 + random()));
  }
}

// The black slabs everything is built from: long fine ribs with short raised strips,
// panel joints, scratches and pale wear. It is mid grey, so the models' colours tint it.
function paintSlab(detail) {
  const size = 1024 * detail;
  const canvas = makeCanvas(size, size);
  const context = canvas.getContext("2d");
  context.scale(detail, detail);
  const random = seededRandom(41);
  context.fillStyle = "#7d878b";
  context.fillRect(0, 0, 1024, 1024);
  // Bands of ribs, no two alike.
  let top = 0;
  while (top < 1024) {
    const height = 3 + random() * random() * 34;
    const tone = 84 + random() * 66;
    context.fillStyle = `rgb(${tone * 0.94}, ${tone}, ${tone * 1.04})`;
    context.fillRect(0, top, 1024, height);
    context.fillStyle = "rgba(8, 14, 18, 0.75)";
    context.fillRect(0, top + height - 1.6, 1024, 1.8);
    context.fillStyle = "rgba(214, 236, 242, 0.24)";
    context.fillRect(0, top, 1024, 1.1);
    top += height;
  }
  // Short strips and notches that break the ribs up.
  for (let index = 0; index < 620; index += 1) {
    const x = random() * 1024;
    const y = random() * 1024;
    const width = 8 + random() * random() * 170;
    const height = 1.5 + random() * 6;
    let colour = `rgba(6, 12, 16, ${0.3 + random() * 0.5})`;
    if (random() < 0.42) {
      colour = `rgba(190, 214, 222, ${0.08 + random() * 0.24})`;
    }
    context.fillStyle = colour;
    context.fillRect(x, y, width, height);
    context.fillRect(x - 1024, y, width, height);
  }
  // The upright joints between panels.
  for (let index = 0; index < 9; index += 1) {
    const x = random() * 1024;
    const from = random() * 800;
    const length = 120 + random() * 420;
    context.fillStyle = "rgba(4, 8, 12, 0.8)";
    context.fillRect(x, from, 3, length);
    context.fillStyle = "rgba(200, 226, 234, 0.2)";
    context.fillRect(x + 3, from, 1.4, length);
  }
  // Small panels let into the stone: a dark hollow, a lit sill below it and worn corners.
  for (let index = 0; index < 34; index += 1) {
    const x = random() * 960;
    const y = random() * 980;
    const width = 16 + random() * 62;
    const height = 9 + random() * 24;
    context.fillStyle = "rgba(4, 8, 11, 0.62)";
    context.fillRect(x, y, width, height);
    context.fillStyle = `rgba(206, 228, 234, ${0.2 + random() * 0.3})`;
    context.fillRect(x - 2, y + height, width + 4, 2.4);
    context.fillRect(x + width, y + 2, 1.4, height - 2);
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  stain(context, [6, 12, 16], { period: 5, threshold: 0.46, softness: 0.3, strength: 0.62 });
  stain(context, [176, 200, 206], { period: 7, threshold: 0.6, softness: 0.2, strength: 0.3, offset: 0.37 });
  stain(context, [52, 74, 58], { period: 9, threshold: 0.64, softness: 0.16, strength: 0.34, offset: 0.71 });
  grit(context, random, 8000 * detail, 0.26);
  return canvas;
}

// The great plates of the gate: smooth dark panels with a few wide seams between them, a
// breath of grain, dull patches and here and there a run of water that dried.
function paintGate(detail) {
  const size = 1024 * detail;
  const canvas = makeCanvas(size, size);
  const context = canvas.getContext("2d");
  context.scale(detail, detail);
  const random = seededRandom(63);
  const rows = [0, 214, 372, 640, 818, 1024];
  for (let row = 0; row < rows.length - 1; row += 1) {
    // Each row is cut into two or three panels, at another place than the one below it.
    const cuts = [0, 230 + random() * 260, 640 + random() * 240, 1024];
    for (let column = 0; column < cuts.length - 1; column += 1) {
      const tone = 104 + random() * 30;
      const shade = context.createLinearGradient(0, rows[row], 0, rows[row + 1]);
      shade.addColorStop(0, `rgb(${tone + 14}, ${tone + 16}, ${tone + 20})`);
      shade.addColorStop(1, `rgb(${tone - 12}, ${tone - 10}, ${tone - 6})`);
      context.fillStyle = shade;
      context.fillRect(cuts[column], rows[row], cuts[column + 1] - cuts[column], rows[row + 1] - rows[row]);
      context.fillStyle = "rgba(6, 9, 16, 0.6)";
      context.fillRect(cuts[column], rows[row], 3, rows[row + 1] - rows[row]);
    }
    context.fillStyle = "rgba(4, 6, 12, 0.85)";
    context.fillRect(0, rows[row], 1024, 7);
    context.fillStyle = "rgba(214, 226, 250, 0.3)";
    context.fillRect(0, rows[row] + 7, 1024, 2);
  }
  // Faint grain along the panels, and a few drips.
  for (let index = 0; index < 260; index += 1) {
    context.fillStyle = `rgba(8, 12, 22, ${random() * 0.13})`;
    context.fillRect(random() * 1024, random() * 1024, 60 + random() * 260, 1 + random() * 3);
  }
  for (let index = 0; index < 22; index += 1) {
    context.fillStyle = `rgba(196, 210, 240, ${0.03 + random() * 0.07})`;
    context.fillRect(random() * 1024, rows[Math.floor(random() * 5)] + 8, 2 + random() * 5, 40 + random() * 130);
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  stain(context, [8, 11, 20], { period: 4, threshold: 0.48, softness: 0.3, strength: 0.5 });
  stain(context, [170, 184, 216], { period: 5, threshold: 0.6, softness: 0.24, strength: 0.22, offset: 0.43 });
  grit(context, random, 1600 * detail, 0.12);
  return canvas;
}

// Follows a list of corners with rounded turns, `radius` wide.
function roundedPath(context, corners, radius) {
  context.beginPath();
  corners.forEach((corner, index) => {
    const before = corners[(index + corners.length - 1) % corners.length];
    const after = corners[(index + 1) % corners.length];
    const far = Math.hypot(corner[0] - before[0], corner[1] - before[1]);
    const start = [mix(corner[0], before[0], Math.min(0.5, radius / far)), mix(corner[1], before[1], Math.min(0.5, radius / far))];
    if (index === 0) {
      context.moveTo(...start);
    } else {
      context.lineTo(...start);
    }
    const next = Math.hypot(after[0] - corner[0], after[1] - corner[1]);
    const share = Math.min(0.5, radius / next);
    context.quadraticCurveTo(corner[0], corner[1], mix(corner[0], after[0], share), mix(corner[1], after[1], share));
  });
  context.closePath();
}

// The top of a triangle, seen from above with its three corners at the edge of the
// picture: dull black panels, and one big field of brushed gold let into the middle with
// rounded corners and black arms reaching into it, as on the real slabs.
function paintInlay(detail) {
  const size = 1024 * detail;
  const canvas = makeCanvas(size, size);
  const context = canvas.getContext("2d");
  context.scale(detail, detail);
  const random = seededRandom(77);
  context.fillStyle = "#1a2024";
  context.fillRect(0, 0, 1024, 1024);
  // Panels of slightly different blacks, with fine joints.
  for (let index = 0; index < 70; index += 1) {
    const tone = 16 + random() * 22;
    context.fillStyle = `rgba(${tone}, ${tone * 1.16}, ${tone * 1.28}, 0.8)`;
    const x = random() * 1024;
    const y = random() * 1024;
    const width = 60 + random() * 190;
    const height = 30 + random() * 130;
    context.fillRect(x, y, width, height);
    context.strokeStyle = "rgba(140, 166, 174, 0.16)";
    context.lineWidth = 1.6;
    context.strokeRect(x, y, width, height);
  }
  const field = [[392, 330], [496, 330], [560, 440], [690, 500], [800, 690], [700, 736], [560, 736], [520, 650], [410, 650], [360, 736], [270, 700], [318, 520]];
  roundedPath(context, field, 34);
  context.save();
  context.clip();
  const gold = context.createLinearGradient(220, 220, 820, 800);
  gold.addColorStop(0, "#a8803e");
  gold.addColorStop(0.45, "#7c5a26");
  gold.addColorStop(1, "#b18b4a");
  context.fillStyle = gold;
  context.fillRect(0, 0, 1024, 1024);
  // Broad brush sweeps and stains, as if the gold had been washed over by water.
  for (let index = 0; index < 420; index += 1) {
    let tone = "224, 180, 98";
    if (random() < 0.55) {
      tone = "40, 28, 12";
    }
    context.strokeStyle = `rgba(${tone}, ${random() * 0.2})`;
    context.lineWidth = 1 + random() * 9;
    const x = random() * 1024;
    const y = random() * 1024;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + 60 + random() * 90, y - 30 + random() * 60, x + 150 + random() * 160, y + random() * 40);
    context.stroke();
  }
  context.restore();
  context.lineWidth = 9;
  context.strokeStyle = "#0a0e10";
  context.stroke();
  context.lineWidth = 2.6;
  context.strokeStyle = "rgba(210, 214, 196, 0.75)";
  context.stroke();
  // Black arms that cut into the gold, each with a thin bright edge.
  for (const arm of [[[440, 250], [620, 250], [590, 420], [440, 400]], [[590, 590], [900, 590], [900, 660], [620, 660]], [[180, 560], [372, 560], [372, 622], [180, 622]]]) {
    roundedPath(context, arm, 16);
    context.fillStyle = "#12181b";
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = "rgba(176, 190, 184, 0.6)";
    context.stroke();
  }
  // Two thin frames that follow the outline of the slab.
  for (const share of [0.86, 0.79]) {
    const corners = [[906, 775], [204, 768], [417, 145]].map(([x, y]) => {
      return [mix(500, x, share), mix(570, y, share)];
    });
    roundedPath(context, corners, 10);
    context.strokeStyle = "rgba(160, 184, 190, 0.34)";
    context.lineWidth = 2.4;
    context.stroke();
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  stain(context, [8, 11, 12], { period: 6, threshold: 0.46, softness: 0.3, strength: 0.6 });
  stain(context, [70, 92, 66], { period: 8, threshold: 0.64, softness: 0.18, strength: 0.3, offset: 0.3 });
  grit(context, random, 6000 * detail, 0.2);
  return canvas;
}

// The face of a plate, as in the middle of the real room: a pale disc with nineteen dark
// round studs, joined by dark lines like a net, inside a black rim. White is the pale part.
function paintPlate(detail) {
  const size = 512 * Math.max(detail, 0.75);
  const canvas = makeCanvas(size, size);
  const context = canvas.getContext("2d");
  context.scale(size / 512, size / 512);
  context.fillStyle = "#000000";
  context.fillRect(0, 0, 512, 512);
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.arc(256, 256, 218, 0, Math.PI * 2);
  context.fill();
  // The studs sit on a net of triangles: one, then six, then twelve.
  const gap = 90;
  const studs = [];
  for (let row = -2; row <= 2; row += 1) {
    const count = 5 - Math.abs(row);
    for (let column = 0; column < count; column += 1) {
      studs.push([256 + (column - (count - 1) / 2) * gap, 256 + row * gap * 0.866]);
    }
  }
  context.strokeStyle = "#191919";
  context.lineWidth = 15;
  studs.forEach((stud, index) => {
    for (const other of studs.slice(index + 1)) {
      if (Math.hypot(other[0] - stud[0], other[1] - stud[1]) < gap * 1.1 && (index + studs.indexOf(other)) % 3 !== 0) {
        context.beginPath();
        context.moveTo(...stud);
        context.lineTo(...other);
        context.stroke();
      }
    }
  });
  context.lineWidth = 7;
  context.beginPath();
  context.arc(256, 256, 156, 0, Math.PI * 2);
  context.stroke();
  for (const [x, y] of studs) {
    context.fillStyle = "#0b0b0b";
    context.beginPath();
    context.arc(x, y, 25, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#4a4a4a";
    context.lineWidth = 4;
    context.beginPath();
    context.arc(x, y, 14, 0, Math.PI * 2);
    context.stroke();
  }
  context.lineWidth = 5;
  context.strokeStyle = "#6a6a6a";
  context.beginPath();
  context.arc(256, 256, 243, 0, Math.PI * 2);
  context.stroke();
  return canvas;
}

/* The planets. */

// The fifteen planets, by their number in the rules: L1 to L3, R1 to R3, L4 to L6, R4 to
// R6, and the three in the middle. Colours run from the darkest to the brightest part.
// `kind` says how the surface is drawn; `rim` is the thin shining edge.
export const PLANET_LOOKS = [
  { kind: "stormy", colours: ["#04093f", "#0a1fb0", "#1f3fe0", "#a9c4ff"], rim: "#37b7ff" },
  { kind: "cloudy", colours: ["#0a3a40", "#1f7a74", "#3f9d8c", "#bfe6d2"], rim: "#7fd6c4" },
  { kind: "halved", colours: ["#2c2a20", "#7a7150", "#b7a778", "#e9e2c0"], rim: "#d9cfa4" },
  { kind: "cloudy", colours: ["#0b0f2a", "#1f2553", "#40409a", "#8f8ae0"], rim: "#8a83d8" },
  { kind: "cloudy", colours: ["#8c7a5a", "#c9b78e", "#e6dabb", "#fbf5e2"], rim: "#f2e6c6" },
  { kind: "cloudy", colours: ["#3d1613", "#7c3227", "#9c5243", "#f1ece6"], rim: "#c9b0a8" },
  { kind: "icy", colours: ["#5fc9b4", "#a8e4e2", "#d9f5f8", "#ffffff"], rim: "#e6ffff" },
  { kind: "banded", colours: ["#2b1408", "#7a3a14", "#b9822c", "#e8c766"], rim: "#e09a55" },
  { kind: "cloudy", colours: ["#28342c", "#56675a", "#80907c", "#c6cfb8"], rim: "#a9b8a4" },
  { kind: "stormy", colours: ["#061a24", "#124250", "#2a6a78", "#8fc3cc"], rim: "#5fa3b0" },
  { kind: "cloudy", colours: ["#7a2f10", "#c25a22", "#e58238", "#ffc489"], rim: "#ffa566" },
  { kind: "patchy", colours: ["#3a2a14", "#7a6a34", "#b3a567", "#efe8c8"], rim: "#d9cf9c" },
  { kind: "rocky", colours: ["#5b615c", "#868d86", "#a0a69e", "#c3c8be"], rim: "#c6cec4" },
  { kind: "patchy", colours: ["#6d6a1e", "#b5ad48", "#d3cb68", "#f4eda0"], rim: "#e9e28c" },
  { kind: "cloudy", colours: ["#181d40", "#343c70", "#59659a", "#a9b6dc"], rim: "#8390c8" },
];

function hexParts(hex) {
  return [1, 3, 5].map((start) => {
    return parseInt(hex.slice(start, start + 2), 16);
  });
}

// How bright a spot of a planet is, 0 to 1 along its colours. u runs round it, v up it.
function planetTone(kind, u, v, shift) {
  const broad = layeredNoise(u + shift, v + shift * 0.6, 4, 4);
  if (kind === "banded" || kind === "stormy") {
    // Winds drag the clouds into long streaks along the bands.
    const streak = layeredNoise(u + shift + broad * 0.12, v * 9 + shift, 3, 5);
    const band = tilingNoise(3.5, (v + broad * 0.03) * 13 + shift * 40, 64);
    if (kind === "stormy") {
      return smoothStep(0.2, 1.05, streak * 0.75 + band * 0.25) + smoothStep(0.66, 0.78, streak) * 0.4;
    }
    return smoothStep(0.22, 0.82, streak * 0.55 + band * 0.5);
  }
  if (kind === "icy") {
    const streak = layeredNoise(u + shift + broad * 0.1, v * 2 + shift, 5, 5);
    return 1 - smoothStep(0.54, 0.76, streak);
  }
  if (kind === "rocky") {
    const fine = layeredNoise(u + shift, v * 0.5 + shift, 16, 3);
    return smoothStep(0.25, 0.85, broad * 0.55 + fine * 0.5);
  }
  if (kind === "patchy") {
    const swirl = layeredNoise(u + shift + broad * 0.16, v * 1.6 + shift, 5, 5);
    const fleck = layeredNoise(u + shift * 2, v + 0.3, 24, 2);
    return smoothStep(0.18, 0.8, swirl) - smoothStep(0.72, 0.84, fleck) * 0.55;
  }
  const swirl = layeredNoise(u + shift + broad * 0.22, v * 1.7 + shift + broad * 0.1, 5, 5);
  return smoothStep(0.26, 0.78, swirl);
}

// All fifteen planets on one sheet, four by four.
function paintPlanets(detail) {
  let cellWidth = 512 * detail;
  if (detail >= 1) {
    cellWidth = 640;
  }
  const cellHeight = cellWidth / 2;
  const canvas = makeCanvas(cellWidth * 4, cellHeight * 4);
  const context = canvas.getContext("2d");
  PLANET_LOOKS.forEach((look, planet) => {
    const picture = context.createImageData(cellWidth, cellHeight);
    const tones = look.colours.map(hexParts);
    for (let row = 0; row < cellHeight; row += 1) {
      for (let column = 0; column < cellWidth; column += 1) {
        const tone = Math.min(0.999, Math.max(0, planetTone(look.kind, column / cellWidth, row / cellHeight, planet * 0.137))) * 3;
        const step = Math.floor(tone);
        const part = tone - step;
        const index = (row * cellWidth + column) * 4;
        for (let channel = 0; channel < 3; channel += 1) {
          picture.data[index + channel] = mix(tones[step][channel], tones[step + 1][channel], part);
        }
        picture.data[index + 3] = 255;
      }
    }
    context.putImageData(picture, (planet % 4) * cellWidth, Math.floor(planet / 4) * cellHeight);
  });
  return canvas;
}

// Scuffed plating and skin for the Cabal and the Guardians, pale so that it can be tinted.
function paintGrime() {
  const canvas = makeCanvas(256, 256);
  const context = canvas.getContext("2d");
  const random = seededRandom(9);
  context.fillStyle = "#cfd0cc";
  context.fillRect(0, 0, 256, 256);
  for (let index = 0; index < 240; index += 1) {
    let tone = "20, 22, 26";
    if (random() < 0.4) {
      tone = "255, 255, 250";
    }
    context.fillStyle = `rgba(${tone}, ${0.03 + random() * 0.12})`;
    context.fillRect(random() * 256, random() * 256, 1 + random() * 14, 0.6 + random() * 0.8);
  }
  stain(context, [60, 58, 60], { period: 6, threshold: 0.5, softness: 0.3, strength: 0.42 });
  return canvas;
}

function paintGlow() {
  const canvas = makeCanvas(128, 128);
  const context = canvas.getContext("2d");
  const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, "rgba(255, 255, 255, 1)");
  glow.addColorStop(0.22, "rgba(255, 255, 255, 0.55)");
  glow.addColorStop(0.55, "rgba(255, 255, 255, 0.14)");
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, 128, 128);
  return canvas;
}

// Plain numbers for the shaders: broad noise in red, fine noise in green, and
// wind-stretched noise (clouds) in blue. It tiles.
function paintNoise() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const context = canvas.getContext("2d");
  const picture = context.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const u = column / size;
      const v = row / size;
      const index = (row * size + column) * 4;
      picture.data[index] = layeredNoise(u, v, 4, 5) * 255;
      picture.data[index + 1] = layeredNoise(u + 0.4, v + 0.2, 16, 3) * 255;
      picture.data[index + 2] = layeredNoise(u + 0.1, v + 0.6, 6, 5) * 255;
      picture.data[index + 3] = 255;
    }
  }
  context.putImageData(picture, 0, 0);
  return canvas;
}

// Crumpled foil, for the falling water, the ripples on the floor and the fire inside a Dark
// planet: which way the surface leans in red and green, how sharp the crease is in blue.
function paintFoil(detail) {
  const size = 512 * Math.max(detail, 0.5);
  const heights = new Float32Array(size * size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const u = column / size;
      const v = row / size;
      const bendAcross = tilingNoise(u * 7, v * 7, 7) * 0.12 + tilingNoise(u * 18 + 3, v * 18, 18) * 0.045;
      const bendDown = tilingNoise(u * 7 + 3.3, v * 7 + 1.7, 7) * 0.12 + tilingNoise(u * 18, v * 18 + 5, 18) * 0.045;
      let height = 0;
      let strength = 0.55;
      for (const period of [9, 19, 40]) {
        const fold = tilingNoise((u + bendAcross) * period, (v + bendDown) * period, period);
        height += (1 - Math.abs(fold * 2 - 1)) * strength;
        strength *= 0.56;
      }
      heights[row * size + column] = height;
    }
  }
  const canvas = makeCanvas(size, size);
  const context = canvas.getContext("2d");
  const picture = context.createImageData(size, size);
  const steep = size * 0.034;
  for (let row = 0; row < size; row += 1) {
    const above = ((row + size - 1) % size) * size;
    const below = ((row + 1) % size) * size;
    for (let column = 0; column < size; column += 1) {
      const across = heights[row * size + ((column + 1) % size)] - heights[row * size + ((column + size - 1) % size)];
      const down = heights[below + column] - heights[above + column];
      const index = (row * size + column) * 4;
      picture.data[index] = (0.5 + across * steep) * 255;
      picture.data[index + 1] = (0.5 + down * steep) * 255;
      picture.data[index + 2] = smoothStep(0.45, 0.98, heights[row * size + column]) * 255;
      picture.data[index + 3] = 255;
    }
  }
  context.putImageData(picture, 0, 0);
  return canvas;
}

// The light all around, wrapped on a ball: only used so wet stone and metal have
// something to mirror. Nearly all of it is dark; the bright strip is the falling water with
// the beam above it, and the small lights are the floor lamps.
function paintSurroundings() {
  const canvas = makeCanvas(256, 128);
  const context = canvas.getContext("2d");
  const room = context.createLinearGradient(0, 0, 0, 128);
  room.addColorStop(0, "#12323c");
  room.addColorStop(0.42, "#1d4b57");
  room.addColorStop(0.56, "#0c1f26");
  room.addColorStop(1, "#04090c");
  context.fillStyle = room;
  context.fillRect(0, 0, 256, 128);
  const water = context.createRadialGradient(64, 40, 0, 64, 40, 34);
  water.addColorStop(0, "rgba(236, 252, 255, 1)");
  water.addColorStop(0.5, "rgba(150, 206, 220, 0.7)");
  water.addColorStop(1, "rgba(110, 170, 186, 0)");
  context.fillStyle = water;
  context.fillRect(20, 0, 90, 90);
  context.fillStyle = "#cfeef6";
  for (const [x, width] of [[150, 3], [178, 5], [205, 3], [236, 4]]) {
    context.fillRect(x, 26, width, 30);
  }
  return canvas;
}

// Paints everything once and returns the textures by name.
export function createPainter(THREE, { detail }) {
  const textures = {};

  // Turns a canvas into a texture. Repeating ones tile in both directions.
  function add(name, canvas, isRepeating, isColour) {
    const texture = new THREE.CanvasTexture(canvas);
    if (isRepeating) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    if (isColour) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    texture.anisotropy = 4;
    textures[name] = texture;
  }
  add("slab", paintSlab(detail), true, true);
  add("gate", paintGate(detail), true, true);
  add("inlay", paintInlay(detail), false, true);
  add("plate", paintPlate(detail), false, false);
  add("planets", paintPlanets(detail), false, true);
  add("grime", paintGrime(), true, true);
  add("glow", paintGlow(), false, false);
  add("noise", paintNoise(), true, false);
  add("foil", paintFoil(detail), true, false);
  add("surroundings", paintSurroundings(), false, true);
  // 303 is Three.js' own number for a picture wrapped all the way round.
  textures.surroundings.mapping = 303;
  return {
    textures,
    dispose() {
      for (const texture of Object.values(textures)) {
        texture.dispose();
      }
    },
  };
}

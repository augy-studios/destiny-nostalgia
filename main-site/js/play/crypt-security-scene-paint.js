// Crypt Security: the painted surfaces of the 3D rooms (see crypt-security-scene.js). Everything is
// drawn in code on canvases while looking at pictures of the raid: worn white panels, scuffed
// floor slabs, walls of white dashes, and one big sheet of single things (doors, the terminal's
// back wall, keypads, holograms, murals, drawings on glass).

const NOISE_SIZE = 256;

// A small random number maker that always gives the same numbers for a seed.
export function makeRandom(seed) {
  let state = seed;
  return function nextNumber() {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export function clamp(value, lowest, highest) {
  return Math.max(lowest, Math.min(highest, value));
}

// Goes softly from 0 to 1 while value goes from start to end.
export function smoothStep(start, end, value) {
  const share = clamp((value - start) / (end - start), 0, 1);
  return share * share * (3 - 2 * share);
}

// The noise every surface is dirtied with. cloud(x, y) gives 0 to 1 and repeats after 256 units.
export function makeNoise(seed) {
  const random = makeRandom(seed);
  const table = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let index = 0; index < table.length; index += 1) {
    table[index] = random();
  }
  const mask = NOISE_SIZE - 1;
  function at(x, y) {
    const left = Math.floor(x);
    const top = Math.floor(y);
    let across = x - left;
    let down = y - top;
    across = across * across * (3 - 2 * across);
    down = down * down * (3 - 2 * down);
    const firstRow = (top & mask) * NOISE_SIZE;
    const secondRow = ((top + 1) & mask) * NOISE_SIZE;
    const firstColumn = left & mask;
    const secondColumn = (left + 1) & mask;
    const upper = table[firstRow + firstColumn] * (1 - across) + table[firstRow + secondColumn] * across;
    const lower = table[secondRow + firstColumn] * (1 - across) + table[secondRow + secondColumn] * across;
    return upper * (1 - down) + lower * down;
  }
  function cloud(x, y) {
    return at(x, y) * 0.5 + at(x * 2 + 17, y * 2 + 31) * 0.26 + at(x * 4 + 53, y * 4 + 7) * 0.15 + at(x * 8 + 5, y * 8 + 71) * 0.09;
  }
  return { at, cloud };
}

// An empty canvas and its pen.
export function makeSheet(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, pen: canvas.getContext("2d", { willReadFrequently: true }) };
}

// Multiplies every point of a sheet by shadeAt(across, down), from 0 to 1 each way.
function shadeSheet(canvas, pen, shadeAt) {
  const { width, height } = canvas;
  const image = pen.getImageData(0, 0, width, height);
  let spot = 0;
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const shade = shadeAt(column / width, row / height);
      image.data[spot] *= shade;
      image.data[spot + 1] *= shade;
      image.data[spot + 2] *= shade;
      spot += 4;
    }
  }
  pen.putImageData(image, 0, 0);
}

function line(pen, points, width, colour) {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) {
      pen.moveTo(x, y);
    } else {
      pen.lineTo(x, y);
    }
  });
  pen.stroke();
}

function roundBox(pen, x, y, width, height, corner) {
  pen.beginPath();
  pen.roundRect(x, y, width, height, corner);
}

// Thin scratches and scuffs, each a short wandering line.
function scratch(pen, size, count, random, colour) {
  for (let index = 0; index < count; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const angle = random() * Math.PI;
    const length = size * (0.008 + random() * 0.05);
    pen.globalAlpha = 0.12 + random() * 0.3;
    line(pen, [[x, y], [x + Math.cos(angle) * length, y + Math.sin(angle) * length]], 0.6 + random() * 1.4, colour);
  }
  pen.globalAlpha = 1;
}

// Little stencilled marks: a row of dots, a short word of blocks, a warning triangle.
function stencil(pen, x, y, scale, random, colour) {
  pen.fillStyle = colour;
  const kind = Math.floor(random() * 3);
  if (kind === 0) {
    for (let index = 0; index < 5; index += 1) {
      pen.fillRect(x + index * 4 * scale, y, 2 * scale, 2 * scale);
    }
  } else if (kind === 1) {
    let place = x;
    for (let index = 0; index < 7; index += 1) {
      const width = (1.5 + random() * 3) * scale;
      pen.fillRect(place, y, width, 4 * scale);
      place += width + 1.2 * scale;
    }
    pen.fillRect(x, y + 6 * scale, 15 * scale, scale);
  } else {
    pen.fillRect(x, y, 2.5 * scale, 11 * scale);
    pen.fillRect(x + 4 * scale, y, 1.2 * scale, 11 * scale);
  }
}

// White painted metal, 4 m of it each way: thin dark seams at uneven places, bolts, stencils,
// grime running down from the seams, and yellowed patches.
export function paintMetal(size, noise) {
  const { canvas, pen } = makeSheet(size, size);
  const random = makeRandom(11);
  const metre = size / 4;
  pen.fillStyle = "#e9ecec";
  pen.fillRect(0, 0, size, size);
  const seams = [[0, 0, 4, 0], [0, 2.3, 4, 2.3], [0, 0, 0, 4], [1.55, 0, 1.55, 2.3], [2.7, 2.3, 2.7, 4], [2.9, 0, 2.9, 1.4], [1.55, 1.4, 4, 1.4]];
  for (const [fromX, fromY, toX, toY] of seams) {
    line(pen, [[fromX * metre, fromY * metre], [toX * metre, toY * metre]], size / 300, "#5b6264");
    line(pen, [[fromX * metre + size / 380, fromY * metre + size / 380], [toX * metre + size / 380, toY * metre + size / 380]], size / 700, "#ffffff");
  }
  pen.fillStyle = "#7c8486";
  for (const [x, y] of [[0.14, 0.14], [1.4, 0.14], [1.7, 0.14], [2.75, 1.26], [0.14, 2.16], [3.86, 2.16], [2.55, 2.45], [2.85, 3.86]]) {
    pen.beginPath();
    pen.arc(x * metre, y * metre, size / 260, 0, Math.PI * 2);
    pen.fill();
  }
  for (let index = 0; index < 7; index += 1) {
    stencil(pen, random() * size * 0.9, random() * size * 0.9, size / 900, random, "#6d7678");
  }
  scratch(pen, size, 90, random, "#a3aaac");
  scratch(pen, size, 70, random, "#ffffff");
  shadeSheet(canvas, pen, (across, down) => {
    const cloud = noise.cloud(across * 8, down * 8);
    const run = smoothStep(0.5, 0.95, noise.at(across * 32, down * 4 + 9)) * smoothStep(0.45, 0.75, noise.cloud(across * 8 + 40, down * 8));
    const spot = smoothStep(0.62, 0.78, noise.cloud(across * 16 + 90, down * 16 + 20));
    const grain = noise.at(across * 256, down * 256);
    return clamp(0.9 + cloud * 0.16 - run * 0.13 - spot * 0.06 + (grain - 0.5) * 0.03, 0.2, 1);
  });
  return canvas;
}

// Floor slabs, 8 m each way: big plates with dark joints, water marks, foot scuffs and tyre lines.
export function paintFloor(size, noise) {
  const { canvas, pen } = makeSheet(size, size);
  const random = makeRandom(23);
  const metre = size / 8;
  pen.fillStyle = "#d3d5d6";
  pen.fillRect(0, 0, size, size);
  const plates = [[0, 0, 3.4, 4.6], [3.4, 0, 4.6, 2.2], [3.4, 2.2, 4.6, 2.4], [0, 4.6, 5.2, 3.4], [5.2, 4.6, 2.8, 3.4]];
  for (const [x, y, width, height] of plates) {
    const tone = 200 + Math.floor(random() * 26);
    pen.fillStyle = `rgb(${tone}, ${tone}, ${tone})`;
    pen.fillRect(x * metre, y * metre, width * metre, height * metre);
    pen.strokeStyle = "#3f4244";
    pen.lineWidth = size / 330;
    pen.strokeRect(x * metre, y * metre, width * metre, height * metre);
    pen.strokeStyle = "rgba(255, 255, 255, 0.55)";
    pen.lineWidth = size / 900;
    pen.strokeRect(x * metre + size / 340, y * metre + size / 340, width * metre, height * metre);
  }
  for (let index = 0; index < 5; index += 1) {
    stencil(pen, random() * size * 0.9, random() * size * 0.9, size / 1000, random, "#777c7e");
  }
  scratch(pen, size, 260, random, "#6b6e70");
  scratch(pen, size, 90, random, "#ffffff");
  shadeSheet(canvas, pen, (across, down) => {
    const cloud = noise.cloud(across * 8 + 3, down * 8 + 9);
    const edge = noise.cloud(across * 8 + 61, down * 8 + 27);
    // Dried puddles: a darker patch with a darker rim.
    const puddle = smoothStep(0.55, 0.6, edge) * 0.17 + (1 - smoothStep(0, 0.02, Math.abs(edge - 0.565))) * 0.1;
    const wear = smoothStep(0.6, 0.8, noise.cloud(across * 32, down * 16 + 80));
    const grain = noise.at(across * 256, down * 256) * 0.6 + noise.at(across * 128 + 9, down * 128) * 0.4;
    return clamp(0.88 + cloud * 0.17 - puddle * 0.3 - wear * 0.05 + (grain - 0.5) * 0.07, 0.15, 1);
  });
  return canvas;
}

// Black server fronts with rows of white dashes. `columns` and `rows` count the dashes; some are
// out, and with redShare a few red dots sit between them.
export function paintDashes(width, height, columns, rows, redShare, noise) {
  const { canvas, pen } = makeSheet(width, height);
  const random = makeRandom(columns * 31 + rows);
  pen.fillStyle = "#17121b";
  pen.fillRect(0, 0, width, height);
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const x = column * cellWidth;
      const y = row * cellHeight;
      pen.fillStyle = "#0a080d";
      roundBox(pen, x + cellWidth * 0.08, y + cellHeight * 0.16, cellWidth * 0.84, cellHeight * 0.66, cellHeight * 0.3);
      pen.fill();
      pen.strokeStyle = "#2d2633";
      pen.lineWidth = Math.max(1, width / 700);
      pen.stroke();
      const isOut = noise.at(column * 5.3 + 0.5, row * 3.7 + 0.5) < 0.2;
      if (isOut) {
        pen.fillStyle = "#3a2a30";
        pen.fillRect(x + cellWidth * 0.3, y + cellHeight * 0.44, cellWidth * 0.42, cellHeight * 0.1);
        continue;
      }
      // A thin pale blue bar, a little dimmer here and there.
      pen.fillStyle = "#b4d3f7";
      if (noise.at(column * 3.1 + 40, row * 2.3 + 9) < 0.3) {
        pen.fillStyle = "#93b6e2";
      }
      roundBox(pen, x + cellWidth * 0.13, y + cellHeight * 0.4, cellWidth * 0.74, cellHeight * 0.2, cellHeight * 0.08);
      pen.fill();
      if (random() < redShare) {
        pen.fillStyle = "#ff3b62";
        pen.beginPath();
        pen.arc(x + cellWidth * 0.02, y + cellHeight * 0.5, cellHeight * 0.3, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  return canvas;
}

/* The sheet of single things. SHEET gives each one's place as [x, y, width, height] in parts of 1. */

const CELL = 1 / 8;
export const SHEET = {
  boothBack: [0, 0, CELL * 2, CELL * 2],
  vault: [CELL * 2, 0, CELL * 2, CELL * 2],
  treeMural: [CELL * 4, 0, CELL * 2, CELL * 2],
  figureMural: [CELL * 6, 0, CELL * 2, CELL * 2],
  board: [0, CELL * 2, CELL, CELL * 2],
  columnBox: [CELL, CELL * 2, CELL, CELL * 2],
  wires: [CELL * 2, CELL * 2, CELL, CELL * 2],
  grille: [CELL * 3, CELL * 2, CELL, CELL],
  vents: [CELL * 3, CELL * 3, CELL, CELL],
  operator: [CELL * 4, CELL * 2, CELL * 2, CELL * 2],
  scanner: [CELL * 6, CELL * 2, CELL * 2, CELL * 2],
  keypad: [0, CELL * 4, CELL * 2, CELL * 2],
  frost: [CELL * 2, CELL * 4, CELL * 2, CELL * 2],
  grate: [CELL * 4, CELL * 4, CELL * 2, CELL * 2],
  slits: [CELL * 6, CELL * 4, CELL * 2, CELL],
  carton: [CELL * 6, CELL * 5, CELL, CELL],
  drawers: [CELL * 7, CELL * 5, CELL, CELL],
  stream: [0, CELL * 6, CELL * 2, CELL * 2],
  dot: [CELL * 2, CELL * 6, CELL, CELL],
  extinguisher: [CELL * 3, CELL * 6, CELL, CELL],
  green: [CELL * 2, CELL * 7, CELL, CELL],
  servitor: [CELL * 4, CELL * 6, CELL * 2, CELL * 2],
  soot: [CELL * 6, CELL * 6, CELL * 2, CELL * 2],
};

// The Operator: a figure with a cog round its head, a raised hand and a spark over it.
function drawOperator(pen) {
  pen.fillStyle = "#ffffff";
  pen.strokeStyle = "#ffffff";
  pen.lineCap = "butt";
  pen.lineWidth = 8;
  pen.beginPath();
  pen.arc(44, 31, 21, Math.PI * 0.8, Math.PI * 2.16);
  pen.stroke();
  for (let index = 0; index < 8; index += 1) {
    const angle = Math.PI * (0.86 + index * 0.178);
    line(pen, [[44 + Math.cos(angle) * 23, 31 + Math.sin(angle) * 23], [44 + Math.cos(angle) * 29.5, 31 + Math.sin(angle) * 29.5]], 6, "#ffffff");
  }
  pen.beginPath();
  pen.ellipse(45, 32, 9.5, 12, 0, 0, Math.PI * 2);
  pen.fill();
  pen.beginPath();
  pen.moveTo(40, 42);
  pen.lineTo(50, 42);
  pen.bezierCurveTo(51, 50, 60, 50, 62, 58);
  pen.lineTo(74, 50);
  pen.lineTo(80, 38);
  pen.lineTo(84, 40);
  pen.lineTo(80, 54);
  pen.lineTo(64, 70);
  pen.lineTo(61, 96);
  pen.lineTo(24, 96);
  pen.bezierCurveTo(21, 74, 23, 54, 34, 51);
  pen.bezierCurveTo(39, 49, 40, 46, 40, 42);
  pen.fill();
  pen.beginPath();
  pen.moveTo(90, 28);
  pen.quadraticCurveTo(91, 35, 98, 36);
  pen.quadraticCurveTo(91, 37, 90, 44);
  pen.quadraticCurveTo(89, 37, 82, 36);
  pen.quadraticCurveTo(89, 35, 90, 28);
  pen.fill();
}

// The Scanner: a wide pointed face with a round mark, dots on top, over a cone of light.
function drawScanner(pen) {
  const shade = pen.createLinearGradient(0, 40, 0, 100);
  shade.addColorStop(0, "rgba(255, 255, 255, 0.75)");
  shade.addColorStop(1, "rgba(255, 255, 255, 0.35)");
  pen.fillStyle = shade;
  pen.beginPath();
  pen.moveTo(24, 42);
  pen.lineTo(76, 42);
  pen.lineTo(56, 99);
  pen.lineTo(48, 99);
  pen.fill();
  pen.fillStyle = "#ffffff";
  pen.beginPath();
  pen.moveTo(5, 31);
  pen.quadraticCurveTo(22, 12, 50, 11);
  pen.quadraticCurveTo(78, 12, 95, 31);
  pen.quadraticCurveTo(80, 47, 50, 48);
  pen.quadraticCurveTo(20, 47, 5, 31);
  pen.fill();
  for (let index = 0; index < 7; index += 1) {
    pen.fillRect(33 + index * 5, 3 + (index % 2) * 2.4, 3, 3);
  }
  pen.globalCompositeOperation = "destination-out";
  pen.lineWidth = 2.6;
  pen.beginPath();
  pen.arc(50, 17, 13, 0.1, Math.PI - 0.1);
  pen.stroke();
  pen.beginPath();
  pen.arc(50, 15, 6, 0.1, Math.PI - 0.1);
  pen.stroke();
  line(pen, [[50, 30], [50, 48]], 2, "#000000");
  pen.globalCompositeOperation = "source-over";
}

// Cuts the hologram's fine grid into a drawing.
function cutGrid(pen) {
  pen.globalCompositeOperation = "destination-out";
  pen.globalAlpha = 0.3;
  for (let index = 0; index < 34; index += 1) {
    pen.fillRect(index * 3, 0, 0.6, 100);
    pen.fillRect(0, index * 3, 100, 0.6);
  }
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = "source-over";
}

// The round crypt door: two half plates, a hub with three arms, curved marks, handles, red lights.
function drawVault(pen) {
  pen.fillStyle = "#6d676b";
  roundBox(pen, 0, 0, 100, 100, 9);
  pen.fill();
  pen.fillStyle = "#585257";
  roundBox(pen, 3, 4, 44, 92, 7);
  pen.fill();
  roundBox(pen, 50, 4, 47, 43, 7);
  pen.fill();
  roundBox(pen, 50, 53, 47, 43, 7);
  pen.fill();
  pen.lineWidth = 1;
  for (const [reach, tone] of [[45, "#332e33"], [36, "#7d777b"], [27, "#3a353a"], [18, "#807a7e"]]) {
    pen.strokeStyle = tone;
    pen.beginPath();
    pen.arc(49, 50, reach, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.strokeStyle = "#a39d9a";
  pen.lineWidth = 3;
  for (const [from, to] of [[-2.5, -1.75], [0.7, 1.4], [1.75, 2.5], [-1.35, -0.7]]) {
    pen.beginPath();
    pen.arc(49, 50, 32, from, to);
    pen.stroke();
  }
  // The hub and its arms.
  pen.fillStyle = "#4a4549";
  pen.fillRect(45.5, 0, 7, 100);
  pen.fillRect(49, 45, 51, 10);
  line(pen, [[49, 0], [49, 100]], 0.8, "#1b181b");
  pen.beginPath();
  pen.arc(49, 50, 13, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#2e2a2e";
  pen.beginPath();
  pen.arc(49, 50, 9, 0, Math.PI * 2);
  pen.fill();
  line(pen, [[40, 50], [58, 50]], 1, "#8f898c");
  // Little triangles down the left.
  pen.fillStyle = "#241f24";
  for (let index = 0; index < 22; index += 1) {
    const angle = Math.PI * (0.72 + index * 0.0265);
    pen.beginPath();
    pen.arc(49 + Math.cos(angle) * 40, 50 + Math.sin(angle) * 40, 0.9, 0, Math.PI * 2);
    pen.fill();
  }
  // The window at the top left, the handles and the red lights.
  pen.fillStyle = "#14080c";
  roundBox(pen, 5, 7, 17, 16, 4);
  pen.fill();
  for (const angle of [-1.1, -0.72, -0.32, 0.32, 0.72, 1.1]) {
    pen.save();
    pen.translate(49 + Math.cos(angle) * 40, 50 + Math.sin(angle) * 40);
    pen.rotate(angle + Math.PI / 2);
    pen.fillStyle = "#b1aba8";
    pen.fillRect(-2.2, -4, 4.4, 8);
    pen.fillStyle = "#3b363a";
    pen.fillRect(-1, -3, 2, 6);
    pen.restore();
  }
  pen.fillStyle = "#ff3a26";
  for (let index = 0; index < 6; index += 1) {
    pen.fillRect(72 + index * 2.3, 48.4, 1.7, 3);
  }
  pen.fillStyle = "#e79a1f";
  pen.fillRect(27, 10, 2.6, 2.6);
  pen.fillStyle = "#241f24";
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      pen.fillRect(77 + column * 2.2, 8 + row * 2.2, 1, 1);
    }
  }
}

// The terminal's back wall: rows of slots, two chrome knobs and a hatch in the middle.
function drawBoothBack(pen) {
  pen.fillStyle = "#c9b7a6";
  pen.fillRect(0, 0, 100, 100);
  for (let row = 0; row < 13; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      for (const left of [9, 69]) {
        pen.fillStyle = "#4a3a30";
        roundBox(pen, left + column * 8, 8 + row * 6.2, 6.4, 3.2, 1);
        pen.fill();
      }
    }
  }
  pen.fillStyle = "#efe6da";
  pen.fillRect(34.5, 6, 31, 80);
  pen.fillStyle = "#1c1613";
  pen.fillRect(37, 8.5, 26, 75);
  pen.fillStyle = "#51463d";
  for (let index = 0; index < 5; index += 1) {
    pen.fillRect(43, 14 + index * 4, 14, 1.6);
  }
  pen.fillRect(46, 58, 10, 4);
  pen.fillRect(48, 62, 6, 14);
  pen.fillStyle = "#8d7f70";
  pen.fillRect(47, 66, 8, 2);
  for (const x of [20, 80]) {
    const shade = pen.createRadialGradient(x - 1.5, 47, 0.5, x, 49, 8);
    shade.addColorStop(0, "#fff7ea");
    shade.addColorStop(0.35, "#6b5a4b");
    shade.addColorStop(0.55, "#e8dac8");
    shade.addColorStop(0.8, "#4c3d32");
    shade.addColorStop(1, "#b9a794");
    pen.fillStyle = shade;
    pen.beginPath();
    pen.arc(x, 49, 7.5, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = "#231a15";
    pen.beginPath();
    pen.arc(x, 49, 2.4, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = "#f4ece0";
  pen.fillRect(0, 91, 100, 9);
}

// A round tree with cut lines through it, and small signs beside it.
function drawTreeMural(pen) {
  pen.fillStyle = "#ffffff";
  pen.beginPath();
  pen.ellipse(47, 45, 27, 34, 0, 0, Math.PI * 2);
  pen.fill();
  pen.fillRect(30, 72, 34, 22);
  pen.globalCompositeOperation = "destination-out";
  const cuts = [
    [[47, 96], [47, 58], [30, 44], [30, 30]], [[47, 70], [66, 54], [66, 40]], [[47, 58], [47, 36], [58, 27], [58, 16]],
    [[47, 40], [38, 31], [38, 18]], [[30, 44], [20, 44]], [[66, 54], [76, 54]], [[30, 80], [42, 80]], [[52, 84], [66, 84]],
  ];
  for (const cut of cuts) {
    line(pen, cut, 3.4, "#000000");
  }
  pen.globalCompositeOperation = "source-over";
  line(pen, [[80, 16], [88, 16], [92, 12], [98, 12]], 1.4, "#ffffff");
  for (const y of [22, 60, 88]) {
    pen.fillRect(82, y, 13, 1.6);
    pen.fillRect(82, y + 3, 9, 1.2);
  }
}

// The tall mural of a woman with a cog behind her head and one hand up.
function drawFigureMural(pen) {
  pen.fillStyle = "#ffffff";
  pen.strokeStyle = "#ffffff";
  pen.lineWidth = 6;
  pen.beginPath();
  pen.arc(56, 24, 15, 0, Math.PI * 2);
  pen.stroke();
  for (let index = 0; index < 10; index += 1) {
    const angle = (index * Math.PI) / 5;
    line(pen, [[56 + Math.cos(angle) * 17, 24 + Math.sin(angle) * 17], [56 + Math.cos(angle) * 22, 24 + Math.sin(angle) * 22]], 4.4, "#ffffff");
  }
  pen.beginPath();
  pen.ellipse(54, 25, 7.4, 10, 0, 0, Math.PI * 2);
  pen.fill();
  pen.beginPath();
  pen.moveTo(50, 32);
  pen.lineTo(61, 32);
  pen.bezierCurveTo(62, 44, 80, 42, 82, 56);
  pen.lineTo(86, 100);
  pen.lineTo(42, 100);
  pen.lineTo(43, 72);
  pen.lineTo(26, 64);
  pen.lineTo(15, 38);
  pen.lineTo(13, 22);
  pen.lineTo(17, 21);
  pen.lineTo(21, 37);
  pen.lineTo(32, 56);
  pen.lineTo(44, 54);
  pen.bezierCurveTo(48, 48, 51, 44, 50, 32);
  pen.fill();
}

// White line drawings on a glass board: a frame, five long lines, chevrons and a cloud of dashes.
function drawBoard(pen) {
  const random = makeRandom(5);
  pen.strokeStyle = "#ffffff";
  pen.lineWidth = 0.9;
  roundBox(pen, 4, 5, 92, 190, 5);
  pen.stroke();
  line(pen, [[9, 22], [9, 15], [91, 15], [91, 24]], 0.8, "#ffffff");
  for (const x of [22, 36, 50, 64, 78]) {
    line(pen, [[x, 16], [x, 188]], 0.8, "#e8eef2");
  }
  for (let index = 0; index < 13; index += 1) {
    const y = 22 + index * 12.6;
    if (random() < 0.82) {
      let tone = "#ffffff";
      if (index === 2 || index === 6) {
        tone = "#ff7a70";
      }
      line(pen, [[23, y + 6], [29, y], [35, y + 6]], 1.6, tone);
    }
    if (random() < 0.4) {
      line(pen, [[37, y], [43, y + 6], [49, y]], 1.5, "#ffffff");
    }
    line(pen, [[80, y + 8], [90, y]], 0.9, "#cfd9df");
  }
  for (let index = 0; index < 300; index += 1) {
    pen.globalAlpha = 0.4 + random() * 0.6;
    pen.fillStyle = "#f3f7fa";
    pen.fillRect(51 + random() * 26, 20 + random() * 164, 1 + random() * 4, 0.9);
  }
  pen.globalAlpha = 1;
  pen.clearRect(51, 120, 43, 17);
  roundBox(pen, 52, 122, 40, 12, 1);
  pen.stroke();
  pen.fillStyle = "#ffffff";
  pen.fillRect(9, 8, 6, 4);
  pen.fillStyle = "#ff5c54";
  pen.fillRect(88, 9, 3, 3);
}

// The black box on a glowing column: a red light on top, tiny white writing and slits.
function drawColumnBox(pen) {
  const random = makeRandom(8);
  pen.fillStyle = "#3d454d";
  roundBox(pen, 0, 0, 100, 200, 5);
  pen.fill();
  pen.fillStyle = "#272d34";
  pen.fillRect(6, 8, 88, 34);
  pen.fillStyle = "#1b1f25";
  pen.fillRect(8, 52, 84, 140);
  pen.fillStyle = "#59636d";
  for (let index = 0; index < 5; index += 1) {
    pen.fillRect(12, 14 + index * 5, 22, 2);
    pen.fillRect(66, 14 + index * 5, 22, 2);
  }
  for (let row = 0; row < 17; row += 1) {
    let x = 14;
    while (x < 82) {
      const width = 2 + random() * 9;
      if (random() < 0.72) {
        pen.fillStyle = `rgba(214, 226, 236, ${0.25 + random() * 0.5})`;
        pen.fillRect(x, 60 + row * 7.4, width, 2.6);
      }
      x += width + 3;
    }
  }
  pen.fillStyle = "#ff2b3a";
  pen.beginPath();
  pen.arc(50, 25, 6.5, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#ffd0d0";
  pen.beginPath();
  pen.arc(48.5, 23, 2.4, 0, Math.PI * 2);
  pen.fill();
}

// Bundles of red wires that wander down a dark frame, with loops at the side.
function drawWires(pen) {
  const random = makeRandom(3);
  pen.fillStyle = "#1d161c";
  pen.fillRect(0, 0, 100, 200);
  pen.fillStyle = "#4a4150";
  pen.fillRect(0, 0, 14, 200);
  pen.fillRect(86, 0, 14, 200);
  for (let index = 0; index < 40; index += 1) {
    pen.fillStyle = "#0e0b10";
    pen.fillRect(74, index * 5, 11, 2.6);
  }
  for (let index = 0; index < 46; index += 1) {
    const start = 22 + random() * 40;
    const tone = 128 + Math.floor(random() * 90);
    pen.strokeStyle = `rgb(${tone}, ${Math.floor(tone * 0.27)}, ${Math.floor(tone * 0.27)})`;
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.moveTo(start, 0);
    pen.bezierCurveTo(start + random() * 16 - 8, 60, 30 + random() * 28, 90, 26 + random() * 36, 130);
    pen.bezierCurveTo(24 + random() * 34, 160, start + 4, 180, start, 200);
    pen.stroke();
  }
  for (let index = 0; index < 15; index += 1) {
    pen.strokeStyle = "#a23a3a";
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.moveTo(74, 24 + index * 6);
    pen.quadraticCurveTo(46, 28 + index * 5, 52, 60 + index * 7);
    pen.stroke();
  }
  for (const y of [40, 96, 150]) {
    line(pen, [[24, y], [62, y + 4]], 1.8, "#160f14");
  }
}

// The keypad's face: 3 by 4 pink keys in a blue burst of fine lines, on black glass.
function drawKeypad(pen) {
  pen.fillStyle = "#08060a";
  pen.fillRect(0, 0, 100, 100);
  const shade = pen.createLinearGradient(0, 0, 100, 100);
  shade.addColorStop(0, "rgba(120, 50, 70, 0.3)");
  shade.addColorStop(0.45, "rgba(20, 10, 26, 0)");
  pen.fillStyle = shade;
  pen.fillRect(0, 0, 100, 100);
  for (let index = 0; index < 13; index += 1) {
    const offset = (index - 6) * 2.7;
    const reach = 31 - Math.abs(index - 6) * 1.7;
    line(pen, [[50 + offset, 50 - reach], [50 + offset, 50 + reach]], 1.1, "#5fb0ff");
    line(pen, [[50 - reach, 50 + offset], [50 + reach, 50 + offset]], 1.1, "#5fb0ff");
  }
  pen.fillStyle = "#2a1330";
  pen.fillRect(34, 31, 32, 38);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      pen.fillStyle = "#ff9fe4";
      roundBox(pen, 36 + column * 9.8, 33 + row * 9, 7.6, 6.6, 1.3);
      pen.fill();
    }
  }
}

// Blotchy frost and dirt on glass: white with holes, its strength in the alpha.
function paintFrost(pen, noise, x, y, size) {
  const image = pen.createImageData(size, size);
  let spot = 0;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      const cloud = noise.cloud(across * 8, down * 8);
      const fine = noise.cloud(across * 32 + 9, down * 32 + 50);
      const dark = smoothStep(0.52, 0.66, noise.cloud(across * 16 + 70, down * 16 + 30) * 0.65 + fine * 0.4);
      const tone = 255 * (0.5 + cloud * 0.55 - dark * 0.42);
      image.data[spot] = tone * 0.93;
      image.data[spot + 1] = tone * 0.98;
      image.data[spot + 2] = tone;
      image.data[spot + 3] = 255 * clamp(0.42 + cloud * 0.5 + dark * 0.35, 0, 1);
      spot += 4;
    }
  }
  pen.putImageData(image, x, y);
}

// The Sentinel Servitor's face: a dark disc with a ring of violet lights round a violet comb and a
// white eye, plates, scratches and a rusty strut.
function drawServitor(pen) {
  const random = makeRandom(17);
  pen.fillStyle = "#2c2630";
  pen.beginPath();
  pen.arc(50, 50, 50, 0, Math.PI * 2);
  pen.fill();
  for (let index = 0; index < 9; index += 1) {
    const angle = (index * Math.PI * 2) / 9 + 0.2;
    line(pen, [[50 + Math.cos(angle) * 37, 50 + Math.sin(angle) * 37], [50 + Math.cos(angle) * 50, 50 + Math.sin(angle) * 50]], 1.2, "#0d0a10");
  }
  pen.strokeStyle = "#4b4452";
  pen.lineWidth = 1.4;
  for (const reach of [49, 42, 34, 26]) {
    pen.beginPath();
    pen.arc(50, 50, reach, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.strokeStyle = "#b98aff";
  pen.lineWidth = 3.6;
  for (let index = 0; index < 8; index += 1) {
    const angle = (index * Math.PI) / 4 + 0.1;
    pen.beginPath();
    pen.arc(50, 50, 38, angle, angle + 0.5 + random() * 0.18);
    pen.stroke();
  }
  pen.strokeStyle = "#a062f0";
  pen.lineWidth = 7;
  pen.beginPath();
  pen.arc(50, 50, 20, 0, Math.PI * 2);
  pen.stroke();
  pen.fillStyle = "#5a2aa8";
  for (let index = 0; index < 30; index += 1) {
    const angle = (index * Math.PI) / 15;
    const reach = 18 + (index % 2) * 4;
    pen.beginPath();
    pen.arc(50 + Math.cos(angle) * reach, 50 + Math.sin(angle) * reach, 1.3, 0, Math.PI * 2);
    pen.fill();
  }
  const shade = pen.createRadialGradient(50, 50, 0, 50, 50, 14);
  shade.addColorStop(0, "#ffffff");
  shade.addColorStop(0.42, "#f0e4ff");
  shade.addColorStop(0.62, "#8a4cff");
  shade.addColorStop(1, "rgba(30, 10, 70, 0)");
  pen.fillStyle = shade;
  pen.beginPath();
  pen.arc(50, 50, 14, 0, Math.PI * 2);
  pen.fill();
  line(pen, [[21, 12], [40, 38]], 5, "#6f4532");
  line(pen, [[22, 12], [39, 36]], 1.4, "#b4805e");
  line(pen, [[66, 52], [99, 46]], 3.4, "#332c38");
  line(pen, [[44, 62], [38, 96]], 3, "#332c38");
  for (let index = 0; index < 30; index += 1) {
    const angle = random() * Math.PI * 2;
    const reach = 25 + random() * 24;
    pen.globalAlpha = 0.35;
    line(pen, [[50 + Math.cos(angle) * reach, 50 + Math.sin(angle) * reach], [50 + Math.cos(angle + 0.1) * reach, 50 + Math.sin(angle + 0.1) * reach]], 0.7, "#978ca0");
  }
  pen.globalAlpha = 1;
}

// Everything on one sheet. The places are those of SHEET.
export function paintSheet(size, noise) {
  const { canvas, pen } = makeSheet(size, size);
  const random = makeRandom(41);

  // Runs a drawing inside its cell, with the cell 100 wide.
  function inside(name, draw) {
    const [x, y, width, height] = SHEET[name];
    pen.save();
    pen.beginPath();
    pen.rect(x * size, y * size, width * size, height * size);
    pen.clip();
    pen.translate(x * size, y * size);
    pen.scale((width * size) / 100, (width * size) / 100);
    draw(pen);
    pen.restore();
  }
  inside("boothBack", drawBoothBack);
  inside("vault", drawVault);
  inside("treeMural", drawTreeMural);
  inside("figureMural", drawFigureMural);
  inside("board", drawBoard);
  inside("columnBox", drawColumnBox);
  inside("wires", drawWires);
  inside("operator", () => {
    drawOperator(pen);
    cutGrid(pen);
  });
  inside("scanner", () => {
    drawScanner(pen);
    cutGrid(pen);
  });
  inside("keypad", drawKeypad);
  inside("servitor", drawServitor);
  // The oval grille high on a tube: a black mesh, and the white outside the oval left clear.
  inside("grille", () => {
    pen.fillStyle = "#15181b";
    pen.beginPath();
    pen.roundRect(2, 4, 96, 92, [46, 46, 10, 10]);
    pen.fill();
    pen.fillStyle = "#7d8a90";
    for (let row = 0; row < 9; row += 1) {
      for (let column = 0; column < 16; column += 1) {
        const x = 8 + column * 5.4;
        const y = 12 + row * 8.8;
        if (y > 50 || Math.hypot((x - 48) / 46, (y - 50) / 42) < 1) {
          pen.fillRect(x, y, 4.2, 3);
        }
      }
    }
  });
  // Small dark holes in white, for the tubes' feet.
  inside("vents", () => {
    pen.fillStyle = "#22282b";
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 12; column += 1) {
        pen.beginPath();
        pen.ellipse(6 + column * 8, 30 + row * 20, 2.6, 5, 0, 0, Math.PI * 2);
        pen.fill();
      }
    }
  });
  // A floor grate: dark bars with long open slots.
  inside("grate", () => {
    pen.fillStyle = "#4b4640";
    pen.fillRect(0, 0, 100, 100);
    for (let row = 0; row < 6; row += 1) {
      for (let column = 0; column < 14; column += 1) {
        pen.fillStyle = "#0b0a0a";
        roundBox(pen, 2 + column * 7, 2 + row * 16.4, 4, 13, 2);
        pen.fill();
      }
    }
  });
  // The sides of the dark room's decks: black with rows of slits, a few of them lit.
  inside("slits", () => {
    pen.fillStyle = "#17131a";
    pen.fillRect(0, 0, 100, 50);
    for (let row = 0; row < 9; row += 1) {
      for (let column = 0; column < 13; column += 1) {
        pen.fillStyle = "#3a3242";
        if (random() < 0.045) {
          pen.fillStyle = "#e6efff";
        }
        roundBox(pen, 1.5 + column * 7.6, 2 + row * 5.3, 5.4, 2.2, 1);
        pen.fill();
      }
    }
  });
  // The rounded crate's face, and the drawer cart's.
  inside("carton", () => {
    pen.fillStyle = "#c8d6d6";
    roundBox(pen, 4, 4, 92, 92, 12);
    pen.fill();
    pen.strokeStyle = "#5a6b6c";
    pen.lineWidth = 2;
    roundBox(pen, 9, 9, 82, 82, 10);
    pen.stroke();
    pen.fillStyle = "#28343a";
    pen.fillRect(47, 26, 4, 16);
    pen.fillStyle = "#c33a34";
    pen.fillRect(48, 48, 2, 6);
    pen.fillStyle = "#28343a";
    pen.beginPath();
    pen.arc(74, 78, 4, 0, Math.PI * 2);
    pen.fill();
  });
  inside("drawers", () => {
    pen.fillStyle = "#dfe6e8";
    pen.fillRect(0, 0, 100, 100);
    for (const top of [3, 52]) {
      pen.strokeStyle = "#6a7478";
      pen.lineWidth = 1.6;
      pen.strokeRect(4, top, 92, 45);
      for (let row = 0; row < 3; row += 1) {
        line(pen, [[10, top + 11 + row * 10], [90, top + 11 + row * 10]], 1.2, "#8a959a");
        pen.fillStyle = "#39424a";
        pen.fillRect(12, top + 14 + row * 10, 11, 1.6);
      }
      pen.fillRect(76, top + 5, 10, 3);
    }
  });
  // Drifting sparks in the glass pipes: slanted pale lines and bright flecks.
  inside("stream", () => {
    pen.fillStyle = "#1a5a78";
    pen.fillRect(0, 0, 100, 100);
    for (let index = 0; index < 10; index += 1) {
      for (const shift of [-100, 0, 100]) {
        pen.globalAlpha = 0.28;
        pen.strokeStyle = "#8fd8f0";
        pen.lineWidth = 1.6;
        pen.beginPath();
        pen.moveTo(index * 10 + shift, 0);
        pen.bezierCurveTo(index * 10 + 20 + shift, 30, index * 10 + 24 + shift, 70, index * 10 + 50 + shift, 100);
        pen.stroke();
      }
    }
    for (let index = 0; index < 170; index += 1) {
      pen.globalAlpha = 0.45 + random() * 0.55;
      pen.fillStyle = "#ffffff";
      const reach = 0.35 + random() * 0.75;
      pen.save();
      pen.translate(2 + random() * 96, 2 + random() * 96);
      pen.rotate(random() * 3);
      pen.fillRect(-reach, -reach * 0.5, reach * 2, reach);
      pen.restore();
    }
    pen.globalAlpha = 1;
  });
  inside("dot", () => {
    const shade = pen.createRadialGradient(50, 50, 0, 50, 50, 49);
    shade.addColorStop(0, "rgba(255, 255, 255, 1)");
    shade.addColorStop(0.2, "rgba(255, 255, 255, 0.55)");
    shade.addColorStop(0.5, "rgba(255, 255, 255, 0.16)");
    shade.addColorStop(1, "rgba(255, 255, 255, 0)");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 100, 100);
  });
  inside("extinguisher", () => {
    pen.fillStyle = "#1c1c20";
    roundBox(pen, 30, 6, 40, 88, 6);
    pen.fill();
    pen.fillStyle = "#c8232c";
    roundBox(pen, 38, 24, 24, 60, 8);
    pen.fill();
    pen.fillStyle = "#ff8f8a";
    pen.fillRect(42, 30, 4, 46);
    pen.fillStyle = "#c9ced2";
    pen.fillRect(45, 12, 10, 12);
  });
  inside("green", () => {
    pen.fillStyle = "#12160f";
    roundBox(pen, 30, 4, 40, 92, 6);
    pen.fill();
    pen.fillStyle = "#9dff3c";
    pen.fillRect(38, 26, 24, 62);
    pen.fillStyle = "#1c3a0b";
    pen.beginPath();
    pen.moveTo(50, 34);
    pen.lineTo(60, 48);
    pen.lineTo(54, 48);
    pen.lineTo(54, 74);
    pen.lineTo(46, 74);
    pen.lineTo(46, 48);
    pen.lineTo(40, 48);
    pen.fill();
  });
  const [frostX, frostY, frostSize] = SHEET.frost;
  paintFrost(pen, noise, frostX * size, frostY * size, frostSize * size);
  // Soot: soft black smears.
  const [sootX, sootY, sootSize] = SHEET.soot;
  const image = pen.createImageData(sootSize * size, sootSize * size);
  for (let index = 0; index < image.width * image.height; index += 1) {
    const across = (index % image.width) / image.width;
    const down = Math.floor(index / image.width) / image.width;
    const edge = smoothStep(0.5, 0.2, Math.hypot(across - 0.5, down - 0.5));
    image.data[index * 4 + 3] = 235 * edge * smoothStep(0.4, 0.66, noise.cloud(across * 12, down * 12 + 5));
  }
  pen.putImageData(image, sootX * size, sootY * size);
  return canvas;
}

// Dirt and frost on one pane of the dome: thick at the edges, thin specks in the middle.
export function paintPane(size, noise) {
  const { canvas, pen } = makeSheet(size, size);
  const image = pen.createImageData(size, size);
  let spot = 0;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      const edge = Math.max(1 - Math.min(across, 1 - across) * 5, 1 - (1 - down) * 2.6, 0.6 - down * 6, 0);
      const speck = noise.cloud(across * 32, down * 64) * 0.7 + noise.cloud(across * 8 + 40, down * 16 + 9) * 0.3;
      const dirt = smoothStep(0.57, 0.68, speck + edge * 0.15 - 0.07);
      const veil = noise.cloud(across * 4 + 11, down * 8 + 3) * 0.2 + edge * 0.24;
      image.data[spot] = 235 - dirt * 215;
      image.data[spot + 1] = 240 - dirt * 218;
      image.data[spot + 2] = 245 - dirt * 220;
      image.data[spot + 3] = 255 * clamp(veil + dirt * 0.62, 0, 1);
      spot += 4;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// The mountains outside the dome, all round: snow on dark rock under a pale sky.
export function paintMountains(width, height, noise) {
  const { canvas, pen } = makeSheet(width, height);
  const image = pen.createImageData(width, height);
  let spot = 0;
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const across = column / width;
      const down = row / height;
      let tone = 0.62 + noise.cloud(across * 16, down * 8) * 0.34 - down * 0.1;
      for (const [seed, base, reach, shade] of [[3, 0.5, 0.42, 0.52], [31, 0.68, 0.36, 0.36]]) {
        const ridge = base - (noise.cloud(across * 16 + seed, seed) - 0.42) * reach * 1.7;
        if (down > ridge) {
          const slope = noise.cloud(across * 128 + down * 40, down * 90 + seed) * 0.5 + noise.cloud(across * 32 + down * 12, down * 14 + seed) * 0.5;
          const snow = smoothStep(0.42, 0.62, slope + (down - ridge) * 0.25);
          tone = shade * (0.82 + snow * 0.34) + (down - ridge) * 0.1;
        }
      }
      const value = clamp(tone, 0, 1) * 255;
      image.data[spot] = value * 0.94;
      image.data[spot + 1] = value * 0.98;
      image.data[spot + 2] = value;
      image.data[spot + 3] = 255;
      spot += 4;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

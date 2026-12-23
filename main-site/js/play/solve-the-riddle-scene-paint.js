// The painted surfaces of Solve the Riddle's rooms, made in the browser: stone cut full of
// tiny lines and blocks, big worn panels, stepped square spirals, black metal, cracked ochre
// ground with puddles, planks, the inlaid floor, the stained glass, the wheels, and the smoke.
//
// Stone, metal and the wheel are data and not colours: red is how pale a spot is, green its
// height (for the light) and blue how much it shines, all from 0 to 1. The other pictures are
// real colours.

import { symbolSvg } from "./solve-the-riddle-art.js";

// The symbols in the order they stand in the sheet, four by four.
export const SHEET_SYMBOLS = ["darkness", "drink", "enter", "give", "guardian", "hive", "kill", "light", "pyramid", "queen", "stop", "traveler", "witness", "worm", "worship"];

// The painted floor of the centre covers this many metres, with its middle here (x and z).
export const FLOOR_SIZE = 48;
export const FLOOR_MIDDLE = [0, 2];

// A random number maker that always gives the same numbers for the same seed.
export function seededRandom(seed) {
  let state = seed % 4294967296;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function clamp(value) {
  return Math.min(Math.max(value, 0), 1);
}

// Layers of finer and finer smooth noise in one picture that repeats at its edges, 0 to 1.
function layeredPicture(random, size, startPeriod, layers) {
  const picture = new Float32Array(size * size);
  let share = 0.5;
  let total = 0;
  for (let layer = 0; layer < layers; layer += 1) {
    const period = startPeriod * 2 ** layer;
    const lattice = Float32Array.from({ length: period * period }, () => {
      return random();
    });
    const step = period / size;
    // How far each column lies between its two corners is the same for every row.
    const columns = Array.from({ length: size }, (unused, column) => {
      const left = Math.floor(column * step);
      const across = column * step - left;
      return [left, (left + 1) % period, across * across * (3 - 2 * across)];
    });
    for (let row = 0; row < size; row += 1) {
      const top = Math.floor(row * step);
      const down = row * step - top;
      const easeDown = down * down * (3 - 2 * down);
      const upperRow = top * period;
      const lowerRow = ((top + 1) % period) * period;
      for (let column = 0; column < size; column += 1) {
        const [left, right, ease] = columns[column];
        const upper = lattice[upperRow + left] * (1 - ease) + lattice[upperRow + right] * ease;
        const lower = lattice[lowerRow + left] * (1 - ease) + lattice[lowerRow + right] * ease;
        picture[row * size + column] += (upper * (1 - easeDown) + lower * easeDown) * share;
      }
    }
    total += share;
    share *= 0.55;
  }
  for (let index = 0; index < picture.length; index += 1) {
    picture[index] /= total;
  }
  return picture;
}

function makeCanvas(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

// A fill for a data picture: how pale, how high and how shiny, from 0 to 1.
function dataFill(pale, height, shine) {
  return `rgb(${Math.round(clamp(pale) * 255)},${Math.round(clamp(height) * 255)},${Math.round(clamp(shine) * 255)})`;
}

// Goes over a painted data picture with stains, wear and grain.
function weather(canvas, seed, { stains, grain, streaks }) {
  const size = canvas.width;
  const context = canvas.getContext("2d");
  const random = seededRandom(seed);
  const broad = layeredPicture(random, size, 3, 5);
  const fine = layeredPicture(random, size, 32, 3);
  const image = context.getImageData(0, 0, size, size);
  for (let index = 0; index < size * size; index += 1) {
    const stain = (broad[index] - 0.5) * stains;
    const speck = (fine[index] - 0.5) * grain;
    const worn = clamp((broad[index] - 0.62) * 8);
    image.data[index * 4] += (stain + speck) * 255;
    // Where it is worn, the cuts are shallower.
    image.data[index * 4 + 1] += (speck * 0.8 + (0.55 - image.data[index * 4 + 1] / 255) * worn * 0.6) * 255;
    image.data[index * 4 + 2] += (speck - stain * 0.8) * 255;
  }
  context.putImageData(image, 0, 0);
  context.globalAlpha = 0.16;
  for (let index = 0; index < streaks; index += 1) {
    context.fillStyle = dataFill(random() * 0.9, random(), random());
    context.fillRect(random() * size, random() * size, 10 + random() ** 3 * size * 0.3, 1);
  }
  context.globalAlpha = 1;
  return canvas;
}

// Nested squares cut into a block, open at one corner, as on the real buttresses.
function cutSpiral(context, random, x, y, width, height, line, step) {
  context.lineWidth = line;
  const count = Math.floor(Math.min(width, height) / 2 / step);
  for (let ring = 0; ring < count; ring += 1) {
    const inset = ring * step + step * 0.6;
    const wide = width - inset * 2;
    const tall = height - inset * 2;
    if (wide < line || tall < line) {
      return;
    }
    context.strokeStyle = dataFill(0.16 + random() * 0.1, 0.12, 0.2);
    context.strokeRect(x + inset, y + inset, wide, tall);
    context.strokeStyle = dataFill(0.86, 0.85, 0.5);
    context.lineWidth = line * 0.35;
    context.strokeRect(x + inset + line * 0.7, y + inset + line * 0.7, wide, tall);
    context.lineWidth = line;
  }
}

// Thin lines that run level over a surface, close together and hardly paler or darker than it.
function ruleLines(context, random, size, { apart, strength }) {
  for (let row = random() * apart; row < size; row += apart * (0.4 + random() * 1.2)) {
    let left = -random() * size * 0.3;
    while (left < size) {
      const width = size * (0.08 + random() * 0.6);
      const isDark = random() > 0.42;
      context.fillStyle = dataFill(0.95, 0.9, 0.6);
      if (isDark) {
        context.fillStyle = dataFill(0.02, 0.1, 0.2);
      }
      context.globalAlpha = strength * (0.35 + random() * 0.65);
      context.fillRect(left, row, width, 1);
      left += width + size * random() * 0.12;
    }
  }
  context.globalAlpha = 1;
}

// A band of tiny blocks and notches, `rowHeight` high each.
function tinyBlocks(context, random, { left, top, width, height, rowHeight }) {
  for (let row = top; row < top + height - 1; row += rowHeight) {
    let at = left;
    while (at < left + width) {
      const wide = Math.min(rowHeight * (0.8 + random() ** 2 * 5), left + width - at);
      const lift = random();
      context.fillStyle = dataFill(0.24 + lift ** 2 * 0.26, 0.4 + lift * 0.35, 0.3 + random() * 0.4);
      context.fillRect(at, row, Math.max(wide - 1.5, 1), rowHeight - 1.5);
      if (lift > 0.86) {
        // A few catch the light on their upper edge.
        context.fillStyle = dataFill(0.9, 0.95, 0.9);
        context.fillRect(at, row, Math.max(wide - 2, 1), 1);
      }
      at += wide;
    }
  }
}

// The narrow strips of a pillar: bands of tiny blocks between smooth ones with fine lines, like
// a circuit board cut in stone. 5 metres of wall.
function paintCircuit(size) {
  const random = seededRandom(5150);
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  context.fillStyle = dataFill(0.36, 0.6, 0.4);
  context.fillRect(0, 0, size, size);
  ruleLines(context, random, size, { apart: size * 0.007, strength: 0.42 });
  let top = 0;
  while (top < size) {
    const height = size * (0.05 + random() * 0.13);
    if (random() > 0.62) {
      context.fillStyle = dataFill(0.27, 0.46, 0.3);
      context.fillRect(0, top, size, height);
      tinyBlocks(context, random, { left: 0, top: top + 2, width: size, height: height - 4, rowHeight: size * (0.012 + random() * 0.009) });
    }
    top += height;
    context.fillStyle = dataFill(0.06, 0.1, 0.2);
    context.fillRect(0, top - 2, size, 2);
  }
  return weather(canvas, 11, { stains: 0.45, grain: 0.2, streaks: 500 });
}

// The big smooth planes: wide plates that hardly differ, covered in thin level lines, with a
// few cut corners and here and there a patch of tiny blocks. 8 metres of wall.
function paintPanel(size) {
  const random = seededRandom(8086);
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  context.fillStyle = dataFill(0.4, 0.55, 0.4);
  context.fillRect(0, 0, size, size);
  for (const [top, height] of [[0, 0.34], [0.34, 0.27], [0.61, 0.39]]) {
    let left = random() * 0.2 - 0.3;
    while (left < 1) {
      const width = 0.4 + random() * 0.4;
      const lift = random();
      context.fillStyle = dataFill(0.33 + lift * 0.13, 0.5 + lift * 0.1, 0.35 + random() * 0.15);
      context.fillRect(left * size + 1, top * size + 1, width * size - 2, height * size - 2);
      left += width;
    }
  }
  ruleLines(context, random, size, { apart: size * 0.0066, strength: 0.42 });
  // Lines that run a while, turn a corner aslant and run on.
  for (let count = 0; count < 16; count += 1) {
    const startX = random() * size;
    const startY = random() * size;
    const run = size * (0.05 + random() * 0.25);
    const drop = (random() - 0.5) * size * 0.1;
    context.strokeStyle = dataFill(0.1, 0.15, 0.3);
    if (random() > 0.5) {
      context.strokeStyle = dataFill(0.66, 0.85, 0.6);
    }
    context.lineWidth = size * 0.0013;
    context.beginPath();
    context.moveTo(startX, startY);
    context.lineTo(startX + run, startY);
    context.lineTo(startX + run + Math.abs(drop), startY + drop);
    context.lineTo(startX + run * 1.7 + Math.abs(drop), startY + drop);
    context.stroke();
  }
  for (let count = 0; count < 5; count += 1) {
    tinyBlocks(context, random, { left: random() * size * 0.8, top: random() * size * 0.9, width: size * (0.08 + random() * 0.2), height: size * (0.02 + random() * 0.05), rowHeight: size * 0.0085 });
  }
  return weather(canvas, 23, { stains: 0.42, grain: 0.14, streaks: 420 });
}

// Big stepped square spirals over rows of scales, for the gold-lit side rooms. 5 metres.
function paintSpirals(size) {
  const random = seededRandom(1717);
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  context.fillStyle = dataFill(0.3, 0.4, 0.35);
  context.fillRect(0, 0, size, size);
  // The scales fill the upper part.
  const scale = size / 14;
  for (let row = 0; row < 8; row += 1) {
    for (let column = -1; column < 15; column += 1) {
      const x = (column + (row % 2) * 0.5) * scale + scale / 2;
      const y = row * scale * 0.62;
      const light = context.createLinearGradient(0, y - scale * 0.2, 0, y + scale * 0.62);
      light.addColorStop(0, dataFill(0.12, 0.15, 0.3));
      light.addColorStop(1, dataFill(0.55 + random() * 0.2, 0.9, 0.6));
      context.fillStyle = light;
      context.beginPath();
      context.arc(x, y, scale * 0.56, 0, Math.PI);
      context.fill();
    }
  }
  const start = size * 0.38;
  const blocks = [[0, 0.62], [0.62, 0.38]];
  for (const [left, wide] of blocks) {
    context.fillStyle = dataFill(0.4, 0.6, 0.45);
    context.fillRect(left * size + 3, start, wide * size - 6, size - start - 4);
    cutSpiral(context, random, left * size + 3, start, wide * size - 6, size - start - 4, size * 0.02, size * 0.036);
  }
  return weather(canvas, 37, { stains: 0.5, grain: 0.22, streaks: 500 });
}

// Black metal, worn along its long way, with thin grooves. 3 metres.
function paintMetal(size) {
  const random = seededRandom(404);
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  context.fillStyle = dataFill(0.42, 0.5, 0.6);
  context.fillRect(0, 0, size, size);
  for (let count = 0; count < 260; count += 1) {
    context.fillStyle = dataFill(0.2 + random() * 0.5, 0.35 + random() * 0.4, 0.4 + random() * 0.5);
    context.globalAlpha = 0.35;
    context.fillRect(random() * size, random() * size, size * random() * 0.5, 1 + random() * 2);
  }
  context.globalAlpha = 1;
  return weather(canvas, 51, { stains: 0.7, grain: 0.35, streaks: 900 });
}

// A colour picture made pixel by pixel. paint(index, column, row) gives [red, green, blue], 0 to 255.
function paintColours(size, paint) {
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  const image = context.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const index = row * size + column;
      const [red, green, blue] = paint(index, column, row);
      image.data[index * 4] = red;
      image.data[index * 4 + 1] = green;
      image.data[index * 4 + 2] = blue;
      image.data[index * 4 + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

// Broken ochre slabs with deep cracks and black puddles. 14 metres of ground.
function paintGround(size) {
  const random = seededRandom(660);
  const broad = layeredPicture(random, size, 3, 6);
  const fine = layeredPicture(random, size, 24, 4);
  const cracks = layeredPicture(random, size, 4, 5);
  const moss = layeredPicture(random, size, 6, 6);
  return paintColours(size, (index) => {
    const crack = clamp(1 - Math.abs(cracks[index] - 0.5) * 60);
    // Puddles lie low, with moss eating into their edges.
    const water = clamp((0.445 - broad[index] + (fine[index] - 0.5) * 0.1) * 26);
    const shore = clamp(1 - Math.abs(broad[index] - 0.47) * 22) * clamp((moss[index] - 0.44) * 9);
    const light = 0.62 + (fine[index] - 0.5) * 0.9 + (broad[index] - 0.5) * 0.8;
    const colour = [118 * light, 98 * light, 44 * light];
    colour[0] += (96 - colour[0]) * shore * 0.7;
    colour[1] += (92 - colour[1]) * shore * 0.7;
    colour[2] += (26 - colour[2]) * shore * 0.7;
    const dark = Math.max(crack * 0.88, water);
    return [colour[0] + (9 - colour[0]) * dark, colour[1] + (12 - colour[1]) * dark, colour[2] + (18 - colour[2]) * dark];
  });
}

// Long dark planks of stone with a worn shine. 6 metres of floor across, 12 along.
function paintPlanks(size) {
  const random = seededRandom(909);
  const broad = layeredPicture(random, size, 3, 5);
  const fine = layeredPicture(random, size, 32, 3);
  const plankCount = 9;
  const shades = Array.from({ length: plankCount }, () => {
    return 0.6 + random() * 0.6;
  });
  return paintColours(size, (index, column, row) => {
    const plank = (column / size) * plankCount;
    const inside = plank % 1;
    const joint = clamp((0.045 - Math.min(inside, 1 - inside)) * 40);
    const line = clamp((0.004 - Math.abs(((row / size) + Math.floor(plank) * 0.37) % 1 - 0.5)) * 300);
    const light = shades[Math.floor(plank) % plankCount] * (0.7 + (broad[index] - 0.5) * 1.3 + (fine[index] - 0.5) * 0.7) * (1 - Math.max(joint, line) * 0.85);
    return [84 * light, 68 * light, 62 * light];
  });
}

// The middle of the floor: polished slabs, big inlaid curves of dark red and black with thin
// gold lines, meeting where the pale disc lies.
function paintFloor(size) {
  const random = seededRandom(31337);
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  const metre = size / FLOOR_SIZE;
  context.fillStyle = "#443a4a";
  context.fillRect(0, 0, size, size);
  // Slabs of slightly different shades.
  for (let count = 0; count < 260; count += 1) {
    const shade = 44 + random() * 34;
    context.fillStyle = `rgba(${shade + 14},${shade},${shade + 20},0.6)`;
    context.fillRect(random() * size, random() * size, metre * (1 + random() * 6), metre * (0.4 + random() * 2));
  }
  context.save();
  context.translate(size / 2 - FLOOR_MIDDLE[0] * metre, size / 2 - FLOOR_MIDDLE[1] * metre);
  context.scale(metre, metre);
  function circle(x, y, radius, fill, line, width) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    if (fill !== null) {
      context.fillStyle = fill;
      context.fill();
    }
    context.strokeStyle = line;
    context.lineWidth = width;
    context.stroke();
  }
  // A leaf from one point to another, bulging to both sides by its own amounts.
  function leaf(fromX, fromY, toX, toY, bulge, otherBulge, fill) {
    const middleX = (fromX + toX) / 2;
    const middleY = (fromY + toY) / 2;
    const acrossX = -(toY - fromY);
    const acrossY = toX - fromX;
    context.beginPath();
    context.moveTo(fromX, fromY);
    context.quadraticCurveTo(middleX + acrossX * bulge, middleY + acrossY * bulge, toX, toY);
    context.quadraticCurveTo(middleX - acrossX * otherBulge, middleY - acrossY * otherBulge, fromX, fromY);
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = "#b98b3a";
    context.lineWidth = 0.07;
    context.stroke();
    context.lineWidth = 0.02;
    context.strokeStyle = "#e9c877";
    context.stroke();
  }
  const middleZ = 3.2;
  circle(0, middleZ, 15.2, "#4a4254", "#8d6a35", 0.09);
  circle(0, middleZ, 14.4, "#3f3448", "#1a141c", 0.2);
  circle(0, middleZ, 10.6, "#5b4549", "#b98b3a", 0.07);
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2 + 0.26;
    const next = angle + Math.PI / 3;
    leaf(Math.cos(angle) * 14.2, middleZ + Math.sin(angle) * 14.2, Math.cos(next) * 14.2, middleZ + Math.sin(next) * 14.2, 0.36, -0.18, "#2a2030");
    leaf(Math.cos(angle) * 3.1, middleZ + Math.sin(angle) * 3.1, Math.cos(angle) * 9.9, middleZ + Math.sin(angle) * 9.9, 0.3, 0.12, ["#4f1d25", "#17121a"][index % 2]);
    leaf(Math.cos(angle + 0.5) * 5, middleZ + Math.sin(angle + 0.5) * 5, Math.cos(next - 0.1) * 9.2, middleZ + Math.sin(next - 0.1) * 9.2, 0.42, -0.05, ["#1b1520", "#461a22"][index % 2]);
    leaf(Math.cos(angle + 0.34) * 4.1, middleZ + Math.sin(angle + 0.34) * 4.1, Math.cos(angle + 0.42) * 6, middleZ + Math.sin(angle + 0.42) * 6, 0.25, 0.25, "#8d8076");
  }
  // The rings the lenses stand in, and the paler slabs round the disc.
  for (const [x, z] of [[0, 9.2], [-6.2, 0], [6.2, 0]]) {
    circle(x, z, 3.1, "#33293a", "#b98b3a", 0.08);
    circle(x, z, 2.5, "#4a3d49", "#1a141c", 0.12);
  }
  circle(0, middleZ, 3.2, "#6d6266", "#b98b3a", 0.06);
  // Straight joints that run out to the walls.
  context.strokeStyle = "#17121a";
  context.lineWidth = 0.1;
  for (let index = 0; index < 12; index += 1) {
    const angle = (index / 12) * Math.PI * 2 + 0.13;
    context.beginPath();
    context.moveTo(Math.cos(angle) * 15.2, middleZ + Math.sin(angle) * 15.2);
    context.lineTo(Math.cos(angle) * 40, middleZ + Math.sin(angle) * 40);
    context.stroke();
  }
  context.restore();
  // Worn and stained all over.
  const wear = makeCanvas(512);
  const wearContext = wear.getContext("2d");
  const noise = layeredPicture(random, 512, 5, 6);
  const image = wearContext.createImageData(512, 512);
  noise.forEach((value, index) => {
    const dark = clamp((value - 0.36) * 2.6);
    image.data[index * 4 + 3] = dark * 205;
  });
  wearContext.putImageData(image, 0, 0);
  context.drawImage(wear, 0, 0, size, size);
  context.globalAlpha = 0.17;
  for (let count = 0; count < 5200; count += 1) {
    context.fillStyle = ["#0b0810", "#c9a877", "#8f86a8"][count % 3];
    context.fillRect(random() * size, random() * size, metre * random() ** 2 * 2.6, 1 + random() * 1.5);
  }
  context.globalAlpha = 1;
  return canvas;
}

// Long upright panes of leaded glass, dull gold and olive with a few of bright jade. It goes
// twice round the drum.
function paintGlass(size) {
  const random = seededRandom(2024);
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  context.fillStyle = "#0a0908";
  context.fillRect(0, 0, size, size);
  let left = 0;
  while (left < size) {
    const width = Math.min(size - left, size * (0.012 + random() * 0.03));
    let top = 0;
    while (top < size) {
      const height = size * (0.08 + random() ** 2 * 0.7);
      const light = 0.45 + random() * 0.8;
      let colour = [150, 122, 66];
      const pick = random();
      if (pick > 0.86) {
        colour = [44, 158, 100];
      } else if (pick > 0.6) {
        colour = [104, 102, 66];
      } else if (pick < 0.12) {
        colour = [58, 50, 44];
      }
      const pane = context.createLinearGradient(left, top, left + width, top + height);
      pane.addColorStop(0, `rgb(${colour.map((part) => { return Math.round(Math.min(255, part * light)); }).join(",")})`);
      pane.addColorStop(1, `rgb(${colour.map((part) => { return Math.round(part * light * 0.55); }).join(",")})`);
      context.fillStyle = pane;
      context.fillRect(left + size * 0.002, top + size * 0.003, width - size * 0.004, height - size * 0.006);
      // Marbling in the glass.
      context.strokeStyle = "rgba(255,240,190,0.16)";
      context.lineWidth = 1;
      for (let count = 0; count < 4; count += 1) {
        context.beginPath();
        context.moveTo(left + random() * width, top + random() * height);
        context.quadraticCurveTo(left + random() * width, top + random() * height, left + random() * width, top + random() * height);
        context.stroke();
      }
      top += height;
    }
    left += width;
  }
  return canvas;
}

// The face of a wheel, as data: a broad ring of fine cut lines, thin spokes, and the frames of
// the seven places. The picture is as wide as the wheel.
function paintWheel(size) {
  const random = seededRandom(777);
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  const half = size / 2;
  context.fillStyle = dataFill(0.4, 0.5, 0.45);
  context.fillRect(0, 0, size, size);
  context.translate(half, half);
  // Short blocks round the ring, like a cut city.
  for (let ring = 0; ring < 13; ring += 1) {
    const radius = half * (0.58 + ring * 0.029);
    let angle = random();
    const end = angle + Math.PI * 2;
    while (angle < end) {
      const length = 0.04 + random() ** 2 * 0.3;
      const lift = random();
      context.strokeStyle = dataFill(0.25 + lift * 0.5, 0.3 + lift * 0.6, 0.4 + random() * 0.3);
      context.lineWidth = half * 0.022;
      context.beginPath();
      context.arc(0, 0, radius, angle, angle + length - 0.012);
      context.stroke();
      angle += length;
    }
  }
  context.strokeStyle = dataFill(0.1, 0.1, 0.3);
  context.lineWidth = half * 0.012;
  for (const radius of [0.3, 0.35, 0.5, 0.56, 0.955]) {
    context.beginPath();
    context.arc(0, 0, half * radius, 0, Math.PI * 2);
    context.stroke();
  }
  for (let spoke = 0; spoke < 4; spoke += 1) {
    context.save();
    context.rotate((spoke * Math.PI) / 2 + 0.05);
    context.fillStyle = dataFill(0.8, 0.95, 0.7);
    context.fillRect(half * 0.3, -half * 0.008, half * 0.26, half * 0.016);
    context.restore();
  }
  for (let slot = 0; slot < 7; slot += 1) {
    context.save();
    context.rotate((slot / 7) * Math.PI * 2);
    context.translate(0, -half * 0.765);
    context.fillStyle = dataFill(0.62, 0.95, 0.6);
    hexagon(context, half * 0.158);
    context.fillStyle = dataFill(0, 0.05, 0.4);
    hexagon(context, half * 0.13);
    context.restore();
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  return weather(canvas, 61, { stains: 0.5, grain: 0.2, streaks: 200 });
}

function hexagon(context, radius) {
  context.beginPath();
  for (let corner = 0; corner < 6; corner += 1) {
    const angle = (corner / 6) * Math.PI * 2 + Math.PI / 6;
    context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  context.fill();
}

// A black panel with red lines that run and turn like circuits, and red half discs.
function paintRedLines(size) {
  const random = seededRandom(1984);
  const canvas = makeCanvas(size);
  const context = canvas.getContext("2d");
  context.fillStyle = "#16121c";
  context.fillRect(0, 0, size, size);
  for (let count = 0; count < 60; count += 1) {
    const shade = 18 + random() * 22;
    context.fillStyle = `rgb(${shade + 6},${shade},${shade + 9})`;
    context.fillRect(Math.floor(random() * 8) * size / 8, Math.floor(random() * 12) * size / 12, size * 0.12, size * 0.075);
  }
  context.strokeStyle = "#a3262e";
  context.lineWidth = size * 0.007;
  for (let count = 0; count < 13; count += 1) {
    let x = random() * size;
    let y = random() * size;
    context.beginPath();
    context.moveTo(x, y);
    for (let bend = 0; bend < 4; bend += 1) {
      if (bend % 2 === 0) {
        x += (random() - 0.5) * size * 0.55;
      } else {
        y += (random() - 0.5) * size * 0.45;
      }
      context.lineTo(x, y);
    }
    context.stroke();
  }
  context.fillStyle = "#c22b30";
  for (const [x, y, turn] of [[0.3, 0.12, 0], [0.85, 0.3, 1.57], [0.12, 0.55, 0], [0.7, 0.72, 3.14]]) {
    context.beginPath();
    context.arc(x * size, y * size, size * 0.05, turn + Math.PI, turn + Math.PI * 2);
    context.fill();
  }
  return canvas;
}

// Glowing red-orange behind glass: dark at the top, brightest low down, with soft clouds in it
// that are drawn out upwards.
function paintLava(size) {
  const random = seededRandom(1666);
  const broad = layeredPicture(random, size, 2, 3);
  const wisps = layeredPicture(random, size, 9, 4);
  return paintColours(size, (index, column, row) => {
    const down = row / size;
    const cloud = broad[Math.floor(row * 0.4) * size + column] - 0.5;
    const wisp = clamp((wisps[Math.floor(row * 0.45) * size + (column + (row >> 1)) % size] - 0.5) * 3.6);
    const heat = clamp(0.05 + down ** 1.4 * 0.5 + cloud * 1.6 * (0.3 + down) + wisp * 0.75 * (0.25 + down) - clamp((down - 0.86) * 7) * 0.4);
    return [96 + heat * 134, 16 + heat ** 1.4 * 136, 24 + heat ** 1.7 * 84];
  });
}

// The smoke, as data that repeats: red is broad clouds, green finer ones, blue thin bright
// curls, as in stirred milk.
function paintSmoke(size) {
  const random = seededRandom(4242);
  const broad = layeredPicture(random, size, 3, 5);
  const middle = layeredPicture(random, size, 6, 5);
  const bend = layeredPicture(random, size, 4, 4);
  const turn = layeredPicture(random, size, 4, 4);
  function read(picture, column, row) {
    return picture[(((Math.round(row) % size) + size) % size) * size + (((Math.round(column) % size) + size) % size)];
  }
  return paintColours(size, (index, column, row) => {
    const pushAcross = (bend[index] - 0.5) * size * 0.55;
    const pushDown = (turn[index] - 0.5) * size * 0.55;
    const bent = read(middle, column + pushAcross, row + pushDown);
    const curl = clamp(1 - Math.abs(bent - 0.5) * 9) ** 1.6;
    return [clamp((broad[index] - 0.5) * 1.9 + 0.5) * 255, clamp((bent - 0.5) * 2 + 0.5) * 255, curl * 255];
  });
}

// Draws all fifteen symbols in one sheet. The pictures arrive a moment later.
async function paintSymbols(canvas) {
  const context = canvas.getContext("2d");
  const tile = canvas.width / 4;
  await Promise.all(SHEET_SYMBOLS.map(async (symbol, index) => {
    const picture = new Image();
    picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(symbolSvg(symbol, tile))}`;
    await picture.decode();
    context.drawImage(picture, (index % 4) * tile, Math.floor(index / 4) * tile, tile, tile);
  }));
}

// Every picture the rooms need. `detail` is 1, or 0.5 for the low quality. Each one is painted
// the first time it is asked for. Returns { get(name), dispose() }.
export function createPictures(THREE, { detail, anisotropy }) {
  const made = new Map();
  const painters = {
    circuit: () => { return paintCircuit(1024 * detail); },
    panel: () => { return paintPanel(1024 * detail); },
    spirals: () => { return paintSpirals(1024 * detail); },
    metal: () => { return paintMetal(512 * detail); },
    ground: () => { return paintGround(1024 * detail); },
    planks: () => { return paintPlanks(512 * detail); },
    floor: () => { return paintFloor(2048 * detail); },
    glass: () => { return paintGlass(1024 * detail); },
    wheel: () => { return paintWheel(1024 * detail); },
    redLines: () => { return paintRedLines(512 * detail); },
    lava: () => { return paintLava(256); },
    smoke: () => { return paintSmoke(512 * detail); },
    symbols: () => { return makeCanvas(1024 * detail); },
  };
  return {
    get(name) {
      if (made.has(name)) {
        return made.get(name);
      }
      const canvas = painters[name]();
      const texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = anisotropy;
      if (name === "symbols") {
        paintSymbols(canvas).then(() => {
          texture.needsUpdate = true;
        }, () => {
          // Without the pictures the wheels stay dark; the panel shows every symbol.
        });
      }
      made.set(name, texture);
      return texture;
    },
    dispose() {
      for (const texture of made.values()) {
        texture.dispose();
      }
      made.clear();
    },
  };
}

// Shuro Chi: the painted surfaces of her pergola and the puzzle room (see shuro-chi-scene.js).
// Everything is drawn in code: pale polished stone with scuffs and scratches, dirty plaster,
// dark bronze, carved bands of leaves and triangles, cliff rock, a worn grain for armour and cloth,
// leaves, and the floor of the dais with its orbits.
//
// A surface is two pictures: its colours, close to grey because each thing in the room brings its own
// colour and the two are multiplied, and its relief (which way every point leans), so that pits have a
// dark side and a lit lip wherever the light comes from.

const NOISE_SIZE = 256;

// A small random number maker that always gives the same numbers for a seed.
export function makeRandom(seed) {
  let state = seed;
  return function nextNumber() {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// The least and most a value may be.
export function clamp(value, lowest, highest) {
  return Math.max(lowest, Math.min(highest, value));
}

// Goes softly from 0 to 1 while value goes from start to end.
export function smoothStep(start, end, value) {
  const share = clamp((value - start) / (end - start), 0, 1);
  return share * share * (3 - 2 * share);
}

// Makes the noise every surface is dirtied with. Returns { at, cloud, cells }. at(x, y, wide, high) and
// cloud(...) give 0 to 1 and repeat after `wide` and `high` units (whole powers of two, up to 256), so
// painted tiles join up without a seam.
export function makeNoise(seed) {
  const random = makeRandom(seed);
  const table = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let index = 0; index < table.length; index += 1) {
    table[index] = random();
  }

  // Smooth noise with one bump per unit.
  function at(x, y, wide = NOISE_SIZE, high = NOISE_SIZE) {
    const left = Math.floor(x);
    const top = Math.floor(y);
    let across = x - left;
    let down = y - top;
    across = across * across * (3 - 2 * across);
    down = down * down * (3 - 2 * down);
    const firstRow = (top & (high - 1)) * NOISE_SIZE;
    const secondRow = ((top + 1) & (high - 1)) * NOISE_SIZE;
    const firstColumn = left & (wide - 1);
    const secondColumn = (left + 1) & (wide - 1);
    const upper = table[firstRow + firstColumn] * (1 - across) + table[firstRow + secondColumn] * across;
    const lower = table[secondRow + firstColumn] * (1 - across) + table[secondRow + secondColumn] * across;
    return upper * (1 - down) + lower * down;
  }

  // Four sizes of noise on top of each other. The finest stops at the table's own size.
  function cloud(x, y, wide = NOISE_SIZE / 8, high = NOISE_SIZE / 8) {
    return at(x, y, wide, high) * 0.5 + at(x * 2 + 17, y * 2 + 31, wide * 2, high * 2) * 0.26 + at(x * 4 + 53, y * 4 + 7, wide * 4, high * 4) * 0.15 + at(x * 8 + 5, y * 8 + 71, wide * 8, high * 8) * 0.09;
  }

  // Scattered round spots, one to a unit square: { away (0 in the middle of the nearest, 1 at its edge), size }.
  const nearest = { away: 9, size: 0 };
  function cells(x, y, wide, high) {
    const left = Math.floor(x);
    const top = Math.floor(y);
    nearest.away = 9;
    for (let row = top - 1; row <= top + 1; row += 1) {
      for (let column = left - 1; column <= left + 1; column += 1) {
        const first = table[(row & (high - 1)) * NOISE_SIZE + (column & (wide - 1))];
        const second = table[((row + 97) & (high - 1)) * NOISE_SIZE + ((column + 41) & (wide - 1)) + 128];
        const size = 0.22 + ((first * 7.3 + second * 3.1) % 1) * 0.42;
        const awayX = column + 0.2 + first * 0.6 - x;
        const awayY = (row + 0.2 + second * 0.6 - y) * (0.75 + ((first * 13) % 1) * 0.6);
        const away = Math.sqrt(awayX * awayX + awayY * awayY) / size;
        if (away < nearest.away) {
          nearest.away = away;
          nearest.size = size;
        }
      }
    }
    return nearest;
  }
  return { at, cloud, cells };
}

// An empty canvas of this size, to paint a surface on.
export function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Paints one surface. pointAt(across, down, point), both from 0 to 1, fills in point.light (0 to 1), point.red,
// point.green and point.blue (what the light is multiplied by) and point.height. `steepness` is how
// strongly the heights lean. Returns { colours, relief }, two canvases.
function paintSurface(size, steepness, pointAt) {
  const colours = newCanvas(size, size);
  const relief = newCanvas(size, size);
  const heights = new Float32Array(size * size);
  const point = { light: 1, red: 1, green: 1, blue: 1, height: 0 };
  const colourPen = colours.getContext("2d");
  const colourImage = colourPen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const spot = row * size + column;
      point.red = 1;
      point.green = 1;
      point.blue = 1;
      pointAt(column / size, row / size, point);
      const base = clamp(point.light, 0.02, 1) * 240;
      colourImage.data[spot * 4] = base * point.red;
      colourImage.data[spot * 4 + 1] = base * point.green;
      colourImage.data[spot * 4 + 2] = base * point.blue;
      colourImage.data[spot * 4 + 3] = 255;
      heights[spot] = point.height;
    }
  }
  colourPen.putImageData(colourImage, 0, 0);
  const reliefPen = relief.getContext("2d");
  const reliefImage = reliefPen.createImageData(size, size);
  const strength = (steepness * size) / 1024;
  for (let row = 0; row < size; row += 1) {
    const above = ((row + size - 1) % size) * size;
    const below = ((row + 1) % size) * size;
    for (let column = 0; column < size; column += 1) {
      const spot = row * size + column;
      const leanX = (heights[row * size + ((column + size - 1) % size)] - heights[row * size + ((column + 1) % size)]) * strength;
      const leanY = (heights[below + column] - heights[above + column]) * strength;
      const length = Math.sqrt(leanX * leanX + leanY * leanY + 1);
      reliefImage.data[spot * 4] = (leanX / length) * 127 + 128;
      reliefImage.data[spot * 4 + 1] = (leanY / length) * 127 + 128;
      reliefImage.data[spot * 4 + 2] = (1 / length) * 127 + 128;
      reliefImage.data[spot * 4 + 3] = 255;
    }
  }
  reliefPen.putImageData(reliefImage, 0, 0);
  return { colours, relief };
}

// How close noise is to its middle: 0 on a thin wandering line, 1 away from it.
function lineIn(value, width) {
  return smoothStep(0.0004, width, Math.abs(value - 0.5));
}

// The wear on armour, cloth and skin: stains, hair cracks and scattered pits on near-white.
export function paintGrain(size, noise) {
  return paintSurface(size, 34, (across, down, point) => {
    const stain = noise.cloud(across * 4, down * 4, 4, 4);
    const crack = lineIn(noise.cloud(across * 4 + 40, down * 4 + 11, 4, 4), 0.006);
    const field = smoothStep(0.5, 0.62, noise.cloud(across * 4 + 22, down * 4 + 77, 4, 4));
    const spots = noise.cells(across * 64, down * 64, 64, 64);
    const pit = (1 - smoothStep(0.4, 1, spots.away)) * field * 0.6;
    const grain = noise.at(across * 128, down * 128, 128, 128);
    point.light = (0.72 + (stain - 0.5) * 0.7 + (grain - 0.5) * 0.12) * (0.55 + crack * 0.45) * (1 - pit * 0.4);
    point.height = stain * 0.16 + crack * 0.03 - pit * 0.05 + grain * 0.006;
  });
}

// A soft white dot for glows, sparks and the shadows under feet.
export function paintDot(size) {
  const canvas = newCanvas(size, size);
  const pen = canvas.getContext("2d");
  const half = size / 2;
  const shade = pen.createRadialGradient(half, half, 0, half, half, half);
  shade.addColorStop(0, "rgba(255, 255, 255, 1)");
  shade.addColorStop(0.25, "rgba(255, 255, 255, 0.55)");
  shade.addColorStop(0.6, "rgba(255, 255, 255, 0.13)");
  shade.addColorStop(1, "rgba(255, 255, 255, 0)");
  pen.fillStyle = shade;
  pen.fillRect(0, 0, size, size);
  return canvas;
}

// Fine scratches in every direction: 1 on a scratch, 0 elsewhere. `count` is how many cross the picture.
function scratchAt(noise, across, down, count) {
  const bend = noise.at(across * 4 + 77, down * 4 + 19, 4, 4) * 0.25;
  const first = 1 - lineIn(noise.at(across * count + bend, down * 4 + 7, count, 4), 0.03);
  const second = 1 - lineIn(noise.at(across * 4 + down * 8 + 61, down * count + 33 + bend, 4, count), 0.022);
  const where = smoothStep(0.45, 0.62, noise.cloud(across * 4 + 15, down * 4 + 81, 4, 4));
  return Math.max(first * 0.8, second) * where;
}

// Pale stone polished by feet: big soft stains, sand blown into the hollows, small three-cornered chips
// and long scratches.
export function paintStone(size, noise) {
  return paintSurface(size, 34, (across, down, point) => {
    const cloud = noise.cloud(across * 4 + 3, down * 4 + 9, 4, 4);
    const dirt = smoothStep(0.46, 0.72, noise.cloud(across * 8 + 90, down * 8 + 33, 8, 8));
    const scratch = scratchAt(noise, across, down, 32);
    // The chips: short slanted cuts, in patches.
    const patch = smoothStep(0.5, 0.64, noise.cloud(across * 4 + 40, down * 4 + 120, 4, 4));
    const cellX = across * 32;
    const cellY = down * 32;
    const kind = noise.at(Math.floor(cellX) * 3.7 + 0.3, Math.floor(cellY) * 5.9 + 0.2);
    const partX = cellX - Math.floor(cellX) - 0.3 - kind * 0.3;
    const partY = cellY - Math.floor(cellY) - 0.4;
    const isChip = (1 - smoothStep(0.0, 0.05, Math.abs(partY) - 0.13 + partX * 0.5)) * smoothStep(-0.02, 0.02, partX) * patch * smoothStep(0.45, 0.5, kind);
    const crack = lineIn(noise.at(across * 4 + 20 + cloud, down * 4 + 51 + cloud, 4, 4), 0.004);
    const grain = noise.at(across * 256, down * 256);
    point.light = (0.72 + (cloud - 0.5) * 0.42 - dirt * 0.075 + (grain - 0.5) * 0.07) * (1 - scratch * 0.16) * (1 - isChip * 0.42) * (0.72 + crack * 0.28);
    point.green = 1 - dirt * 0.05;
    point.blue = 1 - dirt * 0.13;
    point.height = cloud * 0.06 - isChip * 0.03 - scratch * 0.008 + crack * 0.02 + grain * 0.0016;
  });
}

// Old plaster: patches where a paler coat has come away, runs of damp, scratches and pits.
export function paintPlaster(size, noise) {
  return paintSurface(size, 46, (across, down, point) => {
    const cloud = noise.cloud(across * 4 + 3, down * 4 + 9, 4, 4);
    const bend = noise.cloud(across * 8, down * 8, 8, 8);
    const coat = noise.cloud(across * 4 + 20 + bend * 0.4, down * 4 + 51 + bend * 0.4, 4, 4);
    const isBare = smoothStep(0.52, 0.55, coat);
    const lip = smoothStep(0.49, 0.525, coat) * (1 - isBare);
    const damp = noise.cloud(across * 32, down * 2 + 7, 32, 2);
    const scratch = scratchAt(noise, across, down, 64);
    const spots = noise.cells(across * 64, down * 64, 64, 64);
    const pit = (1 - smoothStep(0.4, 1, spots.away)) * smoothStep(0.5, 0.7, bend) * 0.8;
    const grain = noise.at(across * 256, down * 256);
    point.light = (0.56 + (cloud - 0.5) * 0.5 + (damp - 0.5) * 0.3 + isBare * 0.12 + lip * 0.1 + (grain - 0.5) * 0.08) * (1 - pit * 0.14) + scratch * 0.12;
    point.red = 1 + isBare * 0.03;
    point.blue = 1 - isBare * 0.09;
    point.height = cloud * 0.08 - isBare * 0.018 - pit * 0.03 + scratch * 0.006 + damp * 0.02 + grain * 0.002;
  });
}

// Dark bronze: brushed along its length, rubbed bright in places and gone green-black in others.
export function paintBronze(size, noise) {
  return paintSurface(size, 26, (across, down, point) => {
    const cloud = noise.cloud(across * 4 + 13, down * 4 + 59, 4, 4);
    const brush = noise.cloud(across * 64, down * 4, 64, 4);
    const rub = smoothStep(0.55, 0.75, noise.cloud(across * 8 + 5, down * 8 + 17, 8, 8));
    const scratch = scratchAt(noise, across, down, 64);
    const grain = noise.at(across * 256, down * 256);
    point.light = 0.5 + (cloud - 0.5) * 0.5 + (brush - 0.5) * 0.28 + rub * 0.16 + scratch * 0.22 + (grain - 0.5) * 0.08;
    point.blue = 1 - rub * 0.12;
    point.height = brush * 0.03 + cloud * 0.05 - scratch * 0.008 + grain * 0.002;
  });
}

// Cliffs and tree trunks: ledges broken along slanting lines.
export function paintRock(size, noise) {
  return paintSurface(size, 60, (across, down, point) => {
    const cloud = noise.cloud(across * 4, down * 4, 4, 4);
    const chip = noise.cloud(across * 8 + down * 8 + 31, down * 16 - across * 8 + 57, 8, 8) * 6;
    const part = chip - Math.floor(chip);
    const terrace = Math.floor(chip) + smoothStep(0.55, 1, part);
    const crack = lineIn(noise.cloud(across * 4 + 60, down * 2 + 20, 4, 2), 0.006);
    const grain = noise.at(across * 256, down * 256);
    point.light = (0.5 + (cloud - 0.5) * 0.6 + smoothStep(0.5, 0.8, part) * 0.14 + (grain - 0.5) * 0.12) * (0.6 + crack * 0.4);
    point.height = cloud * 0.1 + terrace * 0.02 + crack * 0.02 + grain * 0.002;
  });
}

// Where each carved band lies in its picture, from its lower to its upper edge (0 to 1).
export const TRIM_STRIPS = {
  leaves: [0.757, 0.993], triangles: [0.507, 0.743], lips: [0.257, 0.493], petals: [0.007, 0.243],
};

// How near a point is to a leaf that stands on y 0 and is 1 high: 1 inside, 0 outside.
function leafAt(x, y, wide) {
  if (y <= 0 || y >= 1) {
    return 0;
  }
  const edge = wide * Math.sin(Math.PI * y ** 0.7) * (1 - y * 0.25);
  return 1 - smoothStep(edge * 0.86, edge + 0.012, Math.abs(x));
}

// Four carved bands that run across the picture: long leaves lying over each other, triangles with
// ribs in them (the rims of the crystal plates), plain worn lips, and round petals (the wall frames).
export function paintTrim(size, noise) {
  return paintSurface(size, 34, (across, down, point) => {
    const strip = Math.min(3, Math.floor(down * 4));
    const high = 1 - (down * 4 - strip);
    const wear = noise.cloud(across * 16, down * 16, 16, 16);
    const grain = noise.at(across * 256, down * 256);
    const scratch = scratchAt(noise, across, down, 32);
    const isInside = smoothStep(0.08, 0.1, high) * (1 - smoothStep(0.9, 0.92, high));
    let raised = 0;
    let line = 0;
    if (strip === 0) {
      const column = across * 14 + high * 0.8;
      const part = column - Math.floor(column) - 0.5;
      const other = (column + 0.5) - Math.floor(column + 0.5) - 0.5;
      const front = leafAt(part, (high - 0.12) / 0.76, 0.36);
      raised = Math.max(front, leafAt(other, (high - 0.2) / 0.6, 0.3) * 0.5);
      line = (1 - smoothStep(0.0, 0.04, Math.abs(part))) * front + (1 - smoothStep(0.0, 0.1, Math.abs(((high * 7 + Math.abs(part) * 5) % 1) - 0.5))) * front * 0.5;
    } else if (strip === 1) {
      const column = across * 20;
      const cell = Math.floor(column);
      const part = column - cell;
      let up = (high - 0.12) / 0.76;
      if (cell % 2 === 1) {
        up = 1 - up;
      }
      const inside = 0.5 - Math.abs(part - 0.5) - up * 0.42;
      raised = smoothStep(0.02, 0.05, inside) * isInside;
      line = (1 - smoothStep(0.0, 0.2, Math.abs(((inside * 14) % 1) - 0.5))) * raised * smoothStep(0.08, 0.12, inside);
    } else if (strip === 2) {
      const groove = Math.abs(((high * 3) % 1) - 0.5) * 2;
      raised = 1 - groove ** 6;
      line = groove ** 10;
    } else {
      const column = across * 10;
      const part = column - Math.floor(column) - 0.5;
      const petal = Math.hypot(part * 1.9, (high - 0.3) * 1.15);
      raised = (1 - smoothStep(0.5, 0.54, petal)) * isInside;
      line = (1 - smoothStep(0.0, 0.05, Math.abs(petal - 0.36))) * raised + (1 - smoothStep(0.0, 0.03, Math.abs(part))) * raised * 0.8;
    }
    point.light = (0.46 + raised * 0.22 + (wear - 0.5) * 0.6 + (grain - 0.5) * 0.1) * (1 - line * 0.5) + scratch * 0.08;
    point.blue = 0.95;
    point.height = raised * 0.045 - line * 0.02 + wear * 0.03 + grain * 0.002;
  });
}

// A spray of small leaves on nothing, for the trees and the vines.
export function paintLeaves(size) {
  const canvas = newCanvas(size, size);
  const pen = canvas.getContext("2d");
  const random = makeRandom(61);
  pen.scale(size / 100, size / 100);
  for (let leaf = 0; leaf < 150; leaf += 1) {
    const angle = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * 42;
    const light = 70 + random() * 160;
    pen.save();
    pen.translate(50 + Math.cos(angle) * away, 50 + Math.sin(angle) * away);
    pen.rotate(random() * 7);
    pen.fillStyle = `rgb(${light}, ${light * 0.98}, ${light * 0.8})`;
    pen.beginPath();
    pen.ellipse(0, 0, 2.4 + random() * 3.4, 1.2 + random() * 1.6, 0, 0, Math.PI * 2);
    pen.fill();
    pen.restore();
  }
  return canvas;
}

function ringOn(pen, x, y, radius, width, colour, from = 0, to = Math.PI * 2) {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  pen.arc(x, y, radius, from, to);
  pen.stroke();
}

// The floor of the dais, seen from above: blue-black stone, clouded like a night sky and scratched, with thin
// pale orbits that swing round points of their own. Returns { colours, lines }: the stone, and the orbits
// alone on black, which glow.
export function paintDais(size, noise) {
  const { colours } = paintSurface(size, 1, (across, down, point) => {
    const cloud = noise.cloud(across * 8, down * 8);
    const swirl = noise.cloud(across * 4 + cloud * 1.6 + 40, down * 4 + cloud * 1.2 + 12);
    const vein = 1 - lineIn(noise.cloud(across * 6 + 90 + cloud, down * 6 + 21), 0.02);
    const rub = smoothStep(0.52, 0.75, noise.cloud(across * 14 + 7, down * 14 + 60));
    const grain = noise.at(across * 256, down * 256);
    point.light = 0.12 + swirl * 0.16 + vein * 0.12 + rub * 0.1 + (grain - 0.5) * 0.05;
    point.red = 0.62 + rub * 0.42;
    point.green = 0.86 + rub * 0.1;
    point.blue = 1.28 - rub * 0.4;
    point.height = 0;
  });
  const lines = newCanvas(size, size);
  const pen = lines.getContext("2d");
  const random = makeRandom(31);
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, size, size);
  pen.scale(size / 1000, size / 1000);
  // Whole rings round the middle, then arcs round places of their own, each with its little moon.
  for (const [radius, width, strength] of [[60, 3, 0.8], [118, 2, 0.6], [214, 3.4, 0.95], [226, 1.4, 0.5], [330, 2, 0.6], [402, 3.6, 0.9], [470, 5, 0.75], [482, 1.6, 0.5]]) {
    ringOn(pen, 500, 500, radius, width, `rgba(190, 232, 244, ${strength})`);
  }
  for (let orbit = 0; orbit < 26; orbit += 1) {
    const turn = random() * Math.PI * 2;
    const away = 60 + random() * 170;
    const x = 500 + Math.cos(turn) * away;
    const y = 500 + Math.sin(turn) * away;
    const radius = 40 + random() * (430 - away);
    const from = random() * Math.PI * 2;
    const span = 1 + random() * 3.4;
    ringOn(pen, x, y, radius, 1.2 + random() * 2.6, `rgba(178, 226, 240, ${(0.35 + random() * 0.6).toFixed(2)})`, from, from + span);
    pen.fillStyle = "rgba(220, 246, 255, 0.9)";
    pen.beginPath();
    pen.arc(x + Math.cos(from) * radius, y + Math.sin(from) * radius, 3 + random() * 5, 0, Math.PI * 2);
    pen.fill();
  }
  for (let ray = 0; ray < 9; ray += 1) {
    const angle = random() * Math.PI * 2;
    pen.strokeStyle = "rgba(178, 226, 240, 0.4)";
    pen.lineWidth = 1.4;
    pen.beginPath();
    pen.moveTo(500 + Math.cos(angle) * 214, 500 + Math.sin(angle) * 214);
    pen.lineTo(500 + Math.cos(angle + 0.12) * 470, 500 + Math.sin(angle + 0.12) * 470);
    pen.stroke();
  }
  return { colours, lines };
}

// The bowl of a crystal plate from above, on nothing outside its rim: four dark blue petals held apart by
// four prongs, and rings of light in the middle. Returns { colours, lines } as paintDais does.
export function paintBowl(size) {
  const colours = newCanvas(size, size);
  const lines = newCanvas(size, size);
  const stone = colours.getContext("2d");
  const pen = lines.getContext("2d");
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, size, size);
  for (const one of [stone, pen]) {
    one.scale(size / 200, size / 200);
    one.translate(100, 100);
  }
  stone.fillStyle = "#1d1712";
  stone.fillRect(-100, -100, 200, 200);
  const random = makeRandom(5);
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const turn = (quarter * Math.PI) / 2;
    for (const one of [stone, pen]) {
      one.save();
      one.rotate(turn);
    }
    // One petal: a quarter of the bowl, with round shoulders and its sides cut back for the prongs.
    const shade = stone.createRadialGradient(0, 0, 20, 0, 0, 96);
    shade.addColorStop(0, "#2f7688");
    shade.addColorStop(0.5, "#123a4c");
    shade.addColorStop(0.85, "#0a1a33");
    shade.addColorStop(1, "#244a66");
    for (const one of [stone, pen]) {
      one.beginPath();
      one.moveTo(0, 0);
      one.bezierCurveTo(26, -4, 60, -12, 82, -40);
      one.bezierCurveTo(96, -10, 96, 10, 82, 40);
      one.bezierCurveTo(60, 12, 26, 4, 0, 0);
      one.closePath();
    }
    stone.fillStyle = shade;
    stone.fill();
    stone.beginPath();
    stone.moveTo(0, 0);
    stone.arc(0, 0, 94, -0.62, 0.62);
    stone.closePath();
    stone.fill();
    pen.strokeStyle = "rgba(120, 214, 240, 0.55)";
    pen.lineWidth = 1;
    pen.beginPath();
    pen.arc(0, 0, 93, -0.6, 0.6);
    pen.stroke();
    // The prong between two petals, and its white-violet light.
    for (const one of [stone, pen]) {
      one.rotate(Math.PI / 4);
    }
    stone.fillStyle = "#4a3a2b";
    stone.beginPath();
    stone.moveTo(98, -7);
    stone.lineTo(46, 0);
    stone.lineTo(98, 7);
    stone.fill();
    const lamp = pen.createRadialGradient(84, 0, 0, 84, 0, 13);
    lamp.addColorStop(0, "rgba(240, 226, 255, 1)");
    lamp.addColorStop(0.3, "rgba(190, 160, 255, 0.5)");
    lamp.addColorStop(1, "rgba(150, 120, 255, 0)");
    pen.fillStyle = lamp;
    pen.fillRect(66, -15, 34, 30);
    for (const one of [stone, pen]) {
      one.restore();
    }
  }
  const heart = pen.createRadialGradient(0, 0, 2, 0, 0, 62);
  heart.addColorStop(0, "rgba(214, 255, 250, 0.95)");
  heart.addColorStop(0.3, "rgba(92, 212, 214, 0.55)");
  heart.addColorStop(1, "rgba(40, 130, 132, 0)");
  pen.fillStyle = heart;
  pen.fillRect(-64, -64, 128, 128);
  for (const [radius, width, strength] of [[8, 3, 1], [15, 1.4, 0.8], [21, 2.6, 1], [28, 1.2, 0.7], [34, 2.2, 0.9], [42, 1.2, 0.6], [49, 1.8, 0.75], [58, 1, 0.45]]) {
    ringOn(pen, 0, 0, radius, width, `rgba(190, 250, 240, ${strength})`);
  }
  for (let arc = 0; arc < 9; arc += 1) {
    const from = random() * 7;
    ringOn(pen, (random() - 0.5) * 24, (random() - 0.5) * 24, 26 + random() * 34, 1, "rgba(150, 230, 250, 0.4)", from, from + 1.6);
  }
  return { colours, lines };
}

// What feet leave in the sand of the puzzle room, seen from above, on nothing: trails of footprints that cross
// between the plates, each a dark hollow with a pale lip, and scuffs where somebody has slid.
export function paintFootprints(size) {
  const canvas = newCanvas(size, size);
  const pen = canvas.getContext("2d");
  pen.scale(size / 1000, size / 1000);
  const random = makeRandom(41);
  for (let trail = 0; trail < 26; trail += 1) {
    let x = 120 + random() * 760;
    let y = 120 + random() * 760;
    let heading = random() * Math.PI * 2;
    const steps = 9 + Math.floor(random() * 16);
    for (let step = 0; step < steps; step += 1) {
      heading += (random() - 0.5) * 0.4;
      x += Math.cos(heading) * 26;
      y += Math.sin(heading) * 26;
      let side = 1;
      if (step % 2 === 0) {
        side = -1;
      }
      pen.save();
      pen.translate(x - Math.sin(heading) * side * 6, y + Math.cos(heading) * side * 6);
      pen.rotate(heading + (random() - 0.5) * 0.3);
      const strength = 0.25 + random() * 0.4;
      pen.fillStyle = `rgba(214, 204, 180, ${strength * 0.5})`;
      pen.beginPath();
      pen.ellipse(1.6, 1.4, 8.4, 4, 0, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = `rgba(24, 20, 18, ${strength})`;
      pen.beginPath();
      pen.ellipse(3, 0, 5, 3.1, 0, 0, Math.PI * 2);
      pen.ellipse(-4.4, 0, 2.8, 2.4, 0, 0, Math.PI * 2);
      pen.fill();
      pen.restore();
    }
  }
  for (let scuff = 0; scuff < 150; scuff += 1) {
    pen.save();
    pen.translate(random() * 1000, random() * 1000);
    pen.rotate(random() * 6);
    pen.fillStyle = `rgba(28, 24, 20, ${0.12 + random() * 0.3})`;
    pen.beginPath();
    pen.moveTo(-6 - random() * 10, 0);
    pen.lineTo(2, -2 - random() * 3);
    pen.lineTo(8 + random() * 8, 1);
    pen.fill();
    pen.restore();
  }
  return canvas;
}

// The light ring that floats over a plate, laid out flat: a thin line with fine ticks that hang from it
// like drops, some longer than others. White on nothing, `size` wide.
export function paintTicks(size) {
  const canvas = newCanvas(size, size / 16);
  const pen = canvas.getContext("2d");
  pen.scale(size / 1024, size / 1024);
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 2, 1024, 5);
  for (let tick = 0; tick < 64; tick += 1) {
    const x = tick * 16 + 8;
    let long = 16;
    if (tick % 4 === 0) {
      long = 48;
    } else if (tick % 2 === 0) {
      long = 28;
    }
    pen.beginPath();
    pen.moveTo(x - 1.6, 6);
    pen.lineTo(x + 1.6, 6);
    pen.lineTo(x + 1.1, 6 + long * 0.55);
    pen.ellipse(x, 6 + long * 0.78, 2.6, long * 0.2, 0, 0, Math.PI * 2);
    pen.lineTo(x - 1.1, 6 + long * 0.55);
    pen.fill();
  }
  return canvas;
}

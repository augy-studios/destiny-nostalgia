// Explore: the painted pictures of Dominion. The skin that all stone and metal
// shares, the glowing lines on the Upended and on the block over the arena, and
// the sunk paths of the arena's floor.
import { PATHS } from "./upended-arena.js";
import { chanceAt } from "./upended-shape.js";

// How much of the arena the picture of the paths covers, in metres.
export const FLOOR_PICTURE = { west: -30, east: 30, back: -62, front: 34 };
// How many metres of the block's front its lines are drawn on.
export const BLOCK_PICTURE = { wide: 32, high: 74 };
const SKIN_SIZES = { low: 256, medium: 512, high: 512 };
const LINES_SIZES = { low: 512, medium: 1024, high: 1024 };
const FLOOR_SIZES = { low: 640, medium: 1024, high: 1280 };

function rest() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function smooth(share) {
  return share * share * (3 - 2 * share);
}

// Soft noise from 0 to 1 that repeats after `cells` cells.
function makeNoise(cells, salt) {
  const values = new Float32Array(cells * cells);
  for (let index = 0; index < values.length; index += 1) {
    values[index] = chanceAt(index % cells, Math.floor(index / cells), salt);
  }
  return function noiseAt(across, down) {
    const x = across * cells;
    const y = down * cells;
    const left = Math.floor(x);
    const top = Math.floor(y);
    const shareX = smooth(x - left);
    const shareY = smooth(y - top);
    const right = (left + 1) % cells;
    const under = (top + 1) % cells;
    const upper = values[(top % cells) * cells + (left % cells)] * (1 - shareX) + values[(top % cells) * cells + right] * shareX;
    const lower = values[under * cells + (left % cells)] * (1 - shareX) + values[under * cells + right] * shareX;
    return upper * (1 - shareY) + lower * shareY;
  };
}

// The shared skin. Red: clouds, as in marble and mist. Green: the height of
// hammered metal. Blue: plates and slots in rows, as on the pyramid's walls.
async function paintSkin(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const picture = context.createImageData(size, size);
  const layers = [4, 8, 16, 32, 64, 128].map((cells, index) => {
    return makeNoise(cells, index + 1);
  });
  // One dent in each cell of a grid, pushed a little aside.
  const dents = 14;
  const middles = [];
  for (let index = 0; index < dents * dents; index += 1) {
    middles.push([(index % dents) + 0.15 + 0.7 * chanceAt(index, 61), Math.floor(index / dents) + 0.15 + 0.7 * chanceAt(index, 62)]);
  }
  const rows = 32;
  for (let y = 0; y < size; y += 1) {
    const down = y / size;
    for (let x = 0; x < size; x += 1) {
      const across = x / size;
      let clouds = 0;
      let share = 0.5;
      for (const noiseAt of layers) {
        clouds += noiseAt(across, down) * share;
        share *= 0.5;
      }
      const cellX = Math.floor(across * dents);
      const cellY = Math.floor(down * dents);
      let nearest = 9;
      for (let aside = -1; aside <= 1; aside += 1) {
        for (let below = -1; below <= 1; below += 1) {
          const [middleX, middleY] = middles[((cellY + below + dents) % dents) * dents + ((cellX + aside + dents) % dents)];
          let gapX = Math.abs(across * dents - middleX);
          let gapY = Math.abs(down * dents - middleY);
          gapX = Math.min(gapX, dents - gapX);
          gapY = Math.min(gapY, dents - gapY);
          nearest = Math.min(nearest, gapX * gapX + gapY * gapY);
        }
      }
      // Rows of plates of uneven length, some of them split into slots.
      const row = Math.floor(down * rows);
      const inRow = down * rows - row;
      const plates = 3 + Math.floor(chanceAt(row, 63) * 6);
      const place = across * plates + chanceAt(row, 64);
      const plate = Math.floor(place) % plates;
      const inPlate = place - Math.floor(place);
      let height = 0.35 + 0.5 * chanceAt(row, plate, 65);
      if (chanceAt(row, plate, 66) > 0.72) {
        height *= 0.35 + 0.65 * Number((inPlate * (6 + Math.floor(chanceAt(row, plate, 67) * 14))) % 1 > 0.45);
      }
      if (inRow < 0.12 || inPlate < 0.012 * plates) {
        height = 0.05;
      }
      const at = (y * size + x) * 4;
      picture.data[at] = Math.min(255, Math.max(0, (clouds - 0.5) * 2.1 + 0.5) * 255);
      picture.data[at + 1] = Math.min(1, nearest * 1.15) * 255;
      picture.data[at + 2] = height * 255;
      picture.data[at + 3] = 255;
    }
    if (y % 64 === 63) {
      await rest();
    }
  }
  context.putImageData(picture, 0, 0);
  return canvas;
}

// Draws lines and discs in one colour channel: soft wide ones first, then the
// sharp ones. `soft` and `sharp` are the colours.
function drawBoth(context, draw, width, soft, sharp) {
  context.globalCompositeOperation = "lighter";
  context.lineJoin = "round";
  context.lineCap = "round";
  for (let step = 7; step >= 1; step -= 1) {
    context.strokeStyle = soft;
    context.fillStyle = soft;
    draw(width * (1 + step * 1.15), step * 0.6 * width);
  }
  context.lineCap = "butt";
  context.strokeStyle = sharp;
  context.fillStyle = sharp;
  draw(width, 0);
}

// One line through corners with a small curve at each.
function strokeLine(context, corners, round) {
  context.beginPath();
  context.moveTo(corners[0][0], corners[0][1]);
  for (let index = 1; index < corners.length - 1; index += 1) {
    context.arcTo(corners[index][0], corners[index][1], corners[index + 1][0], corners[index + 1][1], round);
  }
  const last = corners[corners.length - 1];
  context.lineTo(last[0], last[1]);
  context.stroke();
}

// The lines on one face of the Upended, read off pictures of the real one: x from
// its plain corner (0) to the split one (1), y from the top (0) down (1).
const GIANT_LINES = [
  [[0.53, 0.035], [0.52, 0.79]],
  [[0.43, 0.055], [0.5, 0.055], [0.53, 0.095]], [[0.63, 0.055], [0.56, 0.055], [0.53, 0.095]],
  [[0.43, 0.105], [0.5, 0.105], [0.53, 0.145]], [[0.63, 0.105], [0.56, 0.105], [0.53, 0.145]],
  [[0.24, 0.27], [0.25, 0.335], [0.52, 0.335], [0.525, 0.39]],
  [[0.525, 0.325], [0.55, 0.292], [0.69, 0.285], [0.695, 0.236], [0.94, 0.228]],
  [[0.09, 0.44], [0.5, 0.44], [0.525, 0.5]], [[0.18, 0.44], [0.18, 0.49]], [[0.27, 0.44], [0.27, 0.49]],
  [[0.52, 0.585], [0.545, 0.547], [0.94, 0.54]],
];
const GIANT_DOTS = [[0.31, 0.62], [0.31, 0.67], [0.4, 0.672]];

// The lines on the front of the hanging block, in metres: x out from the slit,
// y up from the underside. The first list is the west half, the second the east.
const BLOCK_LINES = {
  west: [
    [[8.2, 21.5], [8.2, 56]], [[5.6, 54], [10.4, 52.8]], [[5.2, 51.6], [10.8, 50.2]], [[4.6, 49.4], [9.6, 48.3]],
    [[14.6, 47.4], [14, 42], [8.2, 41]], [[8.2, 41], [5, 42.4], [4.6, 44.2], [0.4, 44]],
    [[1.8, 38], [14.8, 40]], [[5.4, 31.6], [15.6, 33.4]],
    [[0.2, 27], [8, 27], [11, 24.6], [11.4, 22.4]], [[0.2, 25.4], [6.6, 25.4], [6.6, 10]], [[6.6, 14.6], [12.4, 14.6]],
  ],
  east: [
    [[6.2, 41], [6.2, 24.6], [0.2, 24.4]], [[6.2, 41], [10, 41.4]], [[2, 38.6], [11.4, 36.8]], [[4.4, 36], [10.6, 34.6]],
    [[0.2, 25.8], [13.4, 25.8]], [[0.2, 22.6], [6.2, 22.6], [6.2, 11.6]], [[6.2, 18.6], [12, 18.6], [12, 13.6]],
  ],
};
// [x, y, radius, the way its round side looks, in quarter turns from the right]
const BLOCK_DISCS = { west: [[14.6, 47.4, 1.9, 2], [11.2, 21.8, 1.9, 2], [13.6, 14.6, 1.7, 3]], east: [[10.6, 41.4, 1.9, 3], [12.6, 25.7, 1.6, 1], [11.9, 13.4, 1.9, 0]] };

function halfDisc(context, x, y, radius, quarter) {
  const from = (quarter - 1) * (Math.PI / 2);
  context.beginPath();
  context.arc(x, y, radius, from, from + Math.PI);
  context.closePath();
  context.fill();
}

// Left half of the picture: a face of the Upended. Right half: the block over the
// arena, its west part above its east one. Red is the line, green its soft halo.
function paintLines(size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#000";
  context.fillRect(0, 0, size, size);
  const half = size / 2;
  context.save();
  context.beginPath();
  context.rect(0, 0, half, size);
  context.clip();
  drawBoth(context, (width, grow) => {
    context.lineWidth = width;
    for (const line of GIANT_LINES) {
      strokeLine(context, line.map(([x, y]) => {
        return [x * half, y * size];
      }), size * 0.018);
    }
    const radius = size * 0.026 + grow * 0.6;
    halfDisc(context, 0.262 * half, 0.245 * size, radius, 2);
    halfDisc(context, 0.86 * half, 0.545 * size, radius * 0.95, 3);
    for (const [x, y] of GIANT_DOTS) {
      const wide = size * 0.0065 + grow * 0.5;
      context.fillRect(x * half - wide, y * size - wide * 1.2, wide * 2, wide * 2.4);
    }
  }, size * 0.0068, "rgb(0, 20, 0)", "rgb(255, 0, 0)");
  context.restore();
  ["west", "east"].forEach((side, index) => {
    const top = index * half;
    context.save();
    context.beginPath();
    context.rect(half, top, half, half);
    context.clip();
    const scaleX = half / BLOCK_PICTURE.wide;
    const scaleY = half / BLOCK_PICTURE.high;
    context.translate(half, top + half);
    context.scale(scaleX, -scaleY);
    drawBoth(context, (width, grow) => {
      context.lineWidth = width;
      for (const line of BLOCK_LINES[side]) {
        strokeLine(context, line, 0.9);
      }
      for (const [x, y, radius, quarter] of BLOCK_DISCS[side]) {
        // Up is down on a canvas, so the quarters run the other way.
        halfDisc(context, x, y, radius + grow * 0.6, (4 - quarter) % 4);
      }
    }, 0.62, "rgb(0, 24, 0)", "rgb(255, 0, 0)");
    context.restore();
  });
  return canvas;
}

// The sunk paths of the floor, seen from above. Red is the path, green its halo.
function paintFloor(size) {
  const { west, east, back, front } = FLOOR_PICTURE;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = Math.round((size * (front - back)) / (east - west) / 2) * 2;
  const context = canvas.getContext("2d");
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const scale = size / (east - west);
  context.scale(scale, scale);
  context.translate(-west, -back);
  context.globalCompositeOperation = "lighter";
  function drawAll(grow) {
    for (const [width, line] of PATHS.lines) {
      context.lineWidth = width * 2 + grow * 2;
      context.lineCap = "butt";
      strokeLine(context, line, 1.6);
    }
    for (const [x, z, radius, way] of PATHS.discs) {
      halfDisc(context, x, z, radius + grow, 2 + way);
    }
  }
  for (let step = 6; step >= 1; step -= 1) {
    context.strokeStyle = "rgb(0, 34, 0)";
    context.fillStyle = "rgb(0, 34, 0)";
    drawAll(step * 0.07);
  }
  context.strokeStyle = "rgb(255, 0, 0)";
  context.fillStyle = "rgb(255, 0, 0)";
  drawAll(0);
  return canvas;
}

// Paints them all. `quality` is low, medium or high.
export async function paintPictures(THREE, renderer, quality) {
  const sharpness = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const made = [];
  function textureOf(canvas, isRepeated) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = sharpness;
    if (isRepeated) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    texture.flipY = false;
    // Sent to the graphics card now, not while somebody is already flying.
    renderer.initTexture(texture);
    made.push(texture);
    return texture;
  }
  const skin = textureOf(await paintSkin(SKIN_SIZES[quality]), true);
  await rest();
  const lines = textureOf(paintLines(LINES_SIZES[quality]), false);
  await rest();
  const floor = textureOf(paintFloor(FLOOR_SIZES[quality]), false);
  return {
    skin,
    lines,
    floor,
    dispose() {
      for (const texture of made) {
        texture.dispose();
      }
    },
  };
}

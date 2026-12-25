// Explore: the painted pictures of the Dark Forest (see dark-forest-around.js): one
// tile that holds peat, stone and bark in its three colours, and a sheet of needles and
// sedge. The pictures of whole trees are drawn in dark-forest-around-trees.js.

import { seededRandom } from "../../fishing/fish-models.js";

// A soft noise that fits a tile: `cells` a side.
function makeTileNoise(random, cells) {
  const corners = new Float32Array(cells * cells);
  for (let index = 0; index < corners.length; index += 1) {
    corners[index] = random();
  }
  return function noiseAt(across, down) {
    const column = Math.floor(across * cells);
    const row = Math.floor(down * cells);
    let shareX = across * cells - column;
    let shareY = down * cells - row;
    shareX = shareX * shareX * (3 - 2 * shareX);
    shareY = shareY * shareY * (3 - 2 * shareY);
    const left = ((column % cells) + cells) % cells;
    const top = (((row % cells) + cells) % cells) * cells;
    const right = (left + 1) % cells;
    const low = (top + cells) % (cells * cells);
    const upper = corners[top + left] + (corners[top + right] - corners[top + left]) * shareX;
    const lower = corners[low + left] + (corners[low + right] - corners[low + left]) * shareX;
    return upper + (lower - upper) * shareY;
  };
}

// The same with two sizes, for bark: many cells across, few down.
function makeLongNoise(random, wide, tall) {
  const corners = new Float32Array(wide * tall);
  for (let index = 0; index < corners.length; index += 1) {
    corners[index] = random();
  }
  return function noiseAt(across, down) {
    const placeX = across * wide;
    const placeY = down * tall;
    const column = Math.floor(placeX);
    const row = Math.floor(placeY);
    const shareX = placeX - column;
    let shareY = placeY - row;
    shareY = shareY * shareY * (3 - 2 * shareY);
    const left = ((column % wide) + wide) % wide;
    const top = (((row % tall) + tall) % tall) * wide;
    const right = (left + 1) % wide;
    const low = (top + wide) % (wide * tall);
    const upper = corners[top + left] + (corners[top + right] - corners[top + left]) * shareX;
    const lower = corners[low + left] + (corners[low + right] - corners[low + left]) * shareX;
    return upper + (lower - upper) * shareY;
  };
}

// Broken faces that fit a tile: how far a place is from the nearest seam between two of
// them, and how light its own face is.
function makeFaces(random, cells) {
  const spots = [];
  for (let index = 0; index < cells * cells; index += 1) {
    spots.push([random(), random(), random(), random() - 0.5, random() - 0.5]);
  }
  return function faceAt(across, down, answer) {
    const column = Math.floor(across * cells);
    const row = Math.floor(down * cells);
    let nearest = 9;
    let second = 9;
    for (let stepY = -1; stepY <= 1; stepY += 1) {
      for (let stepX = -1; stepX <= 1; stepX += 1) {
        const spot = spots[((((row + stepY) % cells) + cells) % cells) * cells + (((column + stepX) % cells) + cells) % cells];
        const offX = column + stepX + spot[0] - across * cells;
        const offY = row + stepY + spot[1] - down * cells;
        const away = Math.hypot(offX, offY);
        if (away < nearest) {
          second = nearest;
          nearest = away;
          answer[1] = spot[2] + offX * spot[3] + offY * spot[4];
        } else if (away < second) {
          second = away;
        }
      }
    }
    answer[0] = second - nearest;
  };
}

// Paints the tile of grains: red is peat, green broken stone, blue bark.
export async function paintGrains(THREE, size, breathe) {
  const random = seededRandom(9041);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  // Roots, needles and dead leaves lie on the peat; they are drawn first.
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, size, size);
  const unit = size / 512;
  for (let index = 0; index < 2600; index += 1) {
    const grey = Math.round(40 + 190 * random());
    pen.strokeStyle = "rgba(" + grey + "," + grey + "," + grey + "," + (0.25 + 0.5 * random()).toFixed(2) + ")";
    pen.lineWidth = (0.7 + 1.6 * random() * random()) * unit;
    let long = (3 + 12 * random()) * unit;
    if (index < 70) {
      long *= 5;
      pen.lineWidth = (1.4 + 2.4 * random()) * unit;
    }
    const startX = random() * size;
    const startY = random() * size;
    const turn = random() * Math.PI * 2;
    const bend = (random() - 0.5) * 1.4;
    for (const [moveX, moveY] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
      pen.beginPath();
      pen.moveTo(startX + moveX, startY + moveY);
      pen.quadraticCurveTo(startX + moveX + Math.cos(turn) * long * 0.5, startY + moveY + Math.sin(turn) * long * 0.5, startX + moveX + Math.cos(turn + bend) * long, startY + moveY + Math.sin(turn + bend) * long);
      pen.stroke();
    }
  }
  const picture = pen.getImageData(0, 0, size, size);
  const dots = picture.data;
  const soft = [4, 9, 21, 47, 110].map((cells) => { return makeTileNoise(random, cells); });
  const large = makeFaces(random, 5);
  const small = makeFaces(random, 14);
  const furrows = makeLongNoise(random, 13, 3);
  const ridges = makeLongNoise(random, 37, 7);
  const fibres = makeLongNoise(random, 120, 11);
  const first = [0, 0];
  const second = [0, 0];
  for (let row = 0; row < size; row += 1) {
    const down = row / size;
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const place = (row * size + column) * 4;
      const bend = soft[1](across, down) - 0.5;
      const bend2 = soft[2](down, across) - 0.5;
      const cloud = soft[0](across, down) * 0.35 + soft[2](across, down) * 0.3 + soft[3](across, down) * 0.2 + soft[4](across, down) * 0.15;
      const litter = dots[place] / 255;
      dots[place] = 255 * Math.max(0, Math.min(1, cloud * 1.15 - 0.12 + (litter - 0.5) * 0.75));
      large(across + bend * 0.09 + bend2 * 0.03, down + bend2 * 0.07, first);
      small(across + bend2 * 0.05, down + bend * 0.05, second);
      let stone = 0.22 + 0.26 * first[1] + 0.12 * second[1] + 0.34 * (cloud - 0.3) + 0.22 * (soft[4](down, across) - 0.5);
      stone -= (0.05 + 0.2 * soft[1](down, across)) * Math.max(0, 1 - first[0] / 0.06) + 0.05 * Math.max(0, 1 - second[0] / 0.12);
      stone += 0.34 * (soft[3](across, down) - 0.5) + 0.2 * (soft[2](down, across) - 0.5);
      dots[place + 1] = 255 * Math.max(0.02, Math.min(1, stone));
      // Bark: long lifted plates with deep furrows between them.
      const slide = across + bend * 0.07 + bend2 * 0.025;
      const deep = Math.abs(furrows(slide, down) - 0.5) * 2;
      const rib = Math.abs(ridges(slide, down + bend * 0.1) - 0.5) * 2;
      let bark = 0.16 + 0.5 * Math.pow(deep, 0.7) + 0.34 * Math.pow(rib, 0.8) + 0.3 * (fibres(slide, down) - 0.5) + 0.22 * (cloud - 0.5);
      bark *= 0.8 + 0.4 * soft[2](across, down);
      dots[place + 2] = 255 * Math.max(0.02, Math.min(1, bark));
      dots[place + 3] = 255;
    }
    if (row % 6 === 0) {
      await breathe();
    }
  }
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// A stroke on a sheet of cards: all of it covered, `tone` (0 to 1) light.
export function inkFor(tone) {
  return "rgb(255," + Math.round(255 * Math.max(0.02, Math.min(1, tone))) + ",0)";
}

// Where the spray of twigs lies on the sheet of small cards: left, top, width, height.
export const TWIG_FIELD = [0.504, 0.504, 0.492, 0.494];

// Where the full disc lies on the sheet of small cards: its middle and its radius.
export const PETAL = [0.955, 0.46, 0.03];

// Paints the sheet of small cards: a drooping twig of needles in the upper half (its
// stem at the left), a tuft of sedge and a spray of thorny twigs below.
export function paintSprays(THREE, size) {
  const random = seededRandom(5227);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, size, size);
  pen.lineCap = "round";
  const unit = size / 512;
  // The twig: side shoots that hang, each a comb of needles.
  const stemY = size * 0.16;
  for (let shoot = 0; shoot < 46; shoot += 1) {
    const along = 0.05 + 0.93 * (shoot / 46);
    const startX = along * size;
    const startY = stemY + Math.sin(along * 5) * 5 * unit + along * along * 40 * unit;
    let side = 1;
    if (shoot % 3 === 0) {
      side = -0.45;
    }
    const long = side * (60 + 120 * random()) * (1 - 0.72 * along) * unit * (0.5 + random() * 0.7);
    if (random() < 0.16) {
      continue;
    }
    const lean = (12 + 34 * random()) * unit;
    const steps = Math.ceil(Math.abs(long) / (3.4 * unit));
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      const placeX = startX + lean * share;
      const placeY = startY + long * share;
      const reach = (13 * (1 - 0.6 * share) + 4) * unit;
      pen.strokeStyle = inkFor(0.25 + 0.55 * random() * (1 - 0.3 * share));
      pen.lineWidth = (1.5 + random()) * unit;
      pen.beginPath();
      pen.moveTo(placeX - reach * (0.5 + random() * 0.6), placeY + reach * 0.7 * Math.sign(side));
      pen.lineTo(placeX, placeY);
      pen.lineTo(placeX + reach * (0.5 + random() * 0.6), placeY + reach * 0.6 * Math.sign(side));
      pen.stroke();
    }
  }
  pen.strokeStyle = inkFor(0.3);
  pen.lineWidth = 5 * unit;
  pen.beginPath();
  pen.moveTo(0, stemY);
  pen.quadraticCurveTo(size * 0.5, stemY + 6 * unit, size * 0.96, stemY + 42 * unit);
  pen.stroke();
  // The sedge, thin and bent, in the lower left quarter.
  const half = size / 2;
  for (let blade = 0; blade < 58; blade += 1) {
    const root = half * (0.5 + 0.36 * (random() + random() - 1));
    const lean = (root / half - 0.5) * half * 0.5 + (random() - 0.5) * half * 0.34;
    const tall = half * (0.32 + 0.64 * random());
    const thick = (1.0 + 1.5 * random()) * unit;
    pen.fillStyle = inkFor(0.2 + 0.7 * random());
    pen.beginPath();
    pen.moveTo(root - thick, size);
    pen.quadraticCurveTo(root + lean * 0.15 - thick, size - tall * 0.7, root + lean, size - tall);
    pen.quadraticCurveTo(root + lean * 0.15 + thick, size - tall * 0.62, root + thick, size);
    pen.fill();
  }
  // A spray of thin twigs in the lower right quarter: bent stems with short thorns on both
  // sides, like the combs of dead larch.
  function comb(startX, startY, turn, long, thick, deep) {
    let placeX = startX;
    let placeY = startY;
    let way = turn;
    const bend = (random() - 0.5) * 0.16;
    const steps = Math.max(4, Math.round(long / (15 * unit)));
    let side = 1;
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      const nextX = Math.max(half + 3, Math.min(size - 3, placeX + Math.cos(way) * long / steps));
      const nextY = Math.max(half + 3, Math.min(size - 1, placeY + Math.sin(way) * long / steps));
      pen.strokeStyle = inkFor(0.25 + 0.35 * random());
      pen.lineWidth = Math.max(1.3 * unit, thick * (1 - 0.8 * share));
      pen.beginPath();
      pen.moveTo(placeX, placeY);
      pen.lineTo(nextX, nextY);
      pen.stroke();
      placeX = nextX;
      placeY = nextY;
      way += bend + (random() - 0.5) * 0.34;
      side = -side;
      if (deep > 0 && share > 0.12 && share < 0.8 && random() < 0.24) {
        comb(placeX, placeY, way + side * (0.45 + 0.45 * random()), long * (0.34 + 0.3 * random()) * (1.1 - share), thick * 0.62, deep - 1);
      } else {
        const thorn = (6 + 17 * random()) * unit * (1.1 - 0.6 * share);
        const lean = way + side * (0.6 + 0.4 * random());
        pen.lineWidth = 1.25 * unit;
        pen.beginPath();
        pen.moveTo(placeX, placeY);
        pen.lineTo(Math.max(half + 2, Math.min(size - 2, placeX + Math.cos(lean) * thorn)), Math.max(half + 2, placeY + Math.sin(lean) * thorn));
        pen.stroke();
      }
    }
  }
  for (let stem = 0; stem < 4; stem += 1) {
    comb(size * 0.75 + (stem - 1.5) * 4 * unit, size, -Math.PI / 2 + (stem - 1.5) * 0.36, half * (0.6 + 0.36 * random()), 3 * unit, 1);
  }
  // A small full disc, for petals and the bulbs of the reeds.
  pen.fillStyle = "#000000";
  pen.fillRect(size * 0.9, size * 0.42, size * 0.1, size * 0.08);
  pen.fillStyle = inkFor(0.85);
  pen.beginPath();
  pen.ellipse(size * PETAL[0], size * PETAL[1], size * PETAL[2], size * PETAL[2], 0, 0, Math.PI * 2);
  pen.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
}

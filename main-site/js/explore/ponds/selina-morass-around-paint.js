// Explore: the pictures the Selina Morass is covered with (see
// selina-morass-around.js), painted once while the place is built: one tile with
// the grain of moss, bark and rock in its three colours, and one sheet with every
// leaf, fern, vine and blade there is.

import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";

/* ------------------------------------------------------------------ */
/* The grain                                                            */
/* ------------------------------------------------------------------ */

// Soft random numbers on a tile of `size` dots with `across` by `down` cells,
// which goes on at its edges. Returns one number from 0 to 1 for each dot.
function tileNoise(size, across, down, random) {
  const corners = new Float32Array(across * down);
  for (let index = 0; index < corners.length; index += 1) {
    corners[index] = random();
  }
  const result = new Float32Array(size * size);
  const columns = [];
  for (let column = 0; column < size; column += 1) {
    const place = (column / size) * across;
    const cell = Math.floor(place);
    const share = place - cell;
    columns.push([cell % across, (cell + 1) % across, share * share * (3 - 2 * share)]);
  }
  for (let row = 0; row < size; row += 1) {
    const place = (row / size) * down;
    const cell = Math.floor(place);
    const raw = place - cell;
    const share = raw * raw * (3 - 2 * raw);
    const upper = (cell % down) * across;
    const lower = ((cell + 1) % down) * across;
    for (let column = 0; column < size; column += 1) {
      const [left, right, blend] = columns[column];
      const top = corners[upper + left] + (corners[upper + right] - corners[upper + left]) * blend;
      const bottom = corners[lower + left] + (corners[lower + right] - corners[lower + left]) * blend;
      result[row * size + column] = top + (bottom - top) * share;
    }
  }
  return result;
}

// Makes a ridge of soft numbers: 1 along the middle line, 0 away from it.
function ridge(value) {
  return 1 - Math.abs(value * 2 - 1);
}

// Moss and earth in red, bark in green (its grooves run down), rock in blue.
async function paintGrain(THREE, size, breathe) {
  const random = seededRandom(4421);
  // Makes some layers of soft numbers and takes a break after each.
  async function layers(list) {
    const made = [];
    for (const [across, down] of list) {
      made.push(tileNoise(size, across, down, random));
      await breathe();
    }
    return made;
  }
  const moss = await layers([[7, 7], [19, 19], [47, 47], [113, 113]]);
  const bark = await layers([[11, 2], [27, 4], [61, 9], [9, 31], [127, 60]]);
  const rock = await layers([[5, 5], [11, 13], [26, 31], [67, 71], [140, 140]]);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const picture = pen.createImageData(size, size);
  const dots = picture.data;
  // Reads a layer at a dot that was pushed aside by some others.
  function readAt(layer, column, row, asideX, asideY) {
    const placeX = (column + Math.round(asideX * size) + size) % size;
    const placeY = (row + Math.round(asideY * size) + size) % size;
    return layer[placeY * size + placeX];
  }
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const index = row * size + column;
      const clump = moss[0][index] * 0.22 + moss[1][index] * 0.28 + moss[2][index] * 0.28 + moss[3][index] * 0.22;
      dots[index * 4] = Math.min(255, Math.max(0, (clump - 0.5) * 1.75 + 0.5 + (random() - 0.5) * 0.16) * 255);
      const bend = (bark[3][index] - 0.5) * 0.05;
      const rope = ridge(readAt(bark[0], column, row, bend, 0)) * 0.42 + ridge(readAt(bark[1], column, row, bend * 1.3, 0)) * 0.36 + readAt(bark[2], column, row, bend, 0) * 0.24;
      dots[index * 4 + 1] = Math.min(255, Math.max(0, (rope - 0.5) * 1.5 + 0.46 + (bark[4][index] - 0.5) * 0.24) * 255);
      const pushX = (rock[1][index] - 0.5) * 0.06;
      const pushY = (rock[0][index] - 0.5) * 0.06;
      const broken = 1 - ridge(readAt(rock[1], column, row, pushX, pushY)) * 0.5 - ridge(readAt(rock[2], column, row, pushY, pushX)) * 0.34;
      dots[index * 4 + 2] = Math.min(255, Math.max(0, (broken - 0.45) * 1.25 + 0.42 + (rock[3][index] - 0.5) * 0.4 + (rock[4][index] - 0.5) * 0.22) * 255);
      dots[index * 4 + 3] = 255;
    }
    if (row % 16 === 0) {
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

/* ------------------------------------------------------------------ */
/* The leaves                                                           */
/* ------------------------------------------------------------------ */

// Where each plant is on the sheet: left, top, wide, tall, as shares of it.
export const LEAF_CELLS = {
  spray: [0, 0, 0.5, 0.5],
  tuft: [0.5, 0, 0.5, 0.5],
  vine: [0, 0.5, 0.25, 0.5],
  beard: [0.25, 0.5, 0.25, 0.5],
  fern: [0.5, 0.5, 0.25, 0.25],
  broad: [0.75, 0.5, 0.25, 0.25],
  grass: [0.5, 0.75, 0.25, 0.25],
  flower: [0.75, 0.75, 0.25, 0.25],
};

// Paints one narrow leaf from a place, turned by `turn`.
function paintLeaf(pen, pointX, pointY, turn, long, wide, ink) {
  pen.save();
  pen.translate(pointX, pointY);
  pen.rotate(turn);
  pen.fillStyle = ink;
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.quadraticCurveTo(long * 0.45, -wide, long, 0);
  pen.quadraticCurveTo(long * 0.45, wide, 0, 0);
  pen.fill();
  pen.restore();
}

// Mixes two colours given as [red, green, blue] into words for the pen.
function inkBetween(from, to, share) {
  const parts = from.map((value, index) => { return Math.round(value + (to[index] - value) * share); });
  return "rgb(" + parts.join(",") + ")";
}

// The crown's leaves: feathery twigs that fan out from the middle, dark inside
// and pale at the tips, as the trees of the Morass have them.
function paintSpray(pen, size, random, twigs, isFlat) {
  const deep = [22, 58, 44];
  const pale = [134, 178, 122];
  // One twig with small leaves down both sides, and shorter twigs off it.
  function paintTwig(startX, startY, turn, long, level) {
    let pointX = startX;
    let pointY = startY;
    let way = turn;
    const steps = Math.max(4, Math.round(long / (size * 0.032)));
    for (let step = 0; step < steps; step += 1) {
      const along = step / steps;
      const nextX = pointX + Math.cos(way) * (long / steps);
      const nextY = pointY + Math.sin(way) * (long / steps);
      const out = Math.min(1, Math.hypot(nextX - size / 2, nextY - size / 2) / (size * 0.48));
      if (out > 0.985) {
        return;
      }
      pen.strokeStyle = inkBetween([30, 44, 34], [70, 92, 62], out);
      pen.lineWidth = size * 0.008 * (1.3 - along) * (1 - level * 0.25);
      pen.beginPath();
      pen.moveTo(pointX, pointY);
      pen.lineTo(nextX, nextY);
      pen.stroke();
      const ink = inkBetween(deep, pale, Math.min(1, Math.max(0, out * 0.85 + (random() - 0.5) * 0.4)));
      const leaf = size * (0.05 + 0.03 * random()) * (1 - along * 0.35);
      paintLeaf(pen, nextX, nextY, way + 0.75 + random() * 0.3, leaf, leaf * 0.2, ink);
      paintLeaf(pen, nextX, nextY, way - 0.75 - random() * 0.3, leaf, leaf * 0.2, ink);
      if (level < 1 && step > 1 && random() < 0.55) {
        let side = 1;
        if (step % 2 === 0) {
          side = -1;
        }
        paintTwig(nextX, nextY, way + side * (0.55 + random() * 0.4), long * (0.5 - along * 0.28), level + 1);
      }
      pointX = nextX;
      pointY = nextY;
      way += (random() - 0.5) * 0.22;
    }
  }
  for (let twig = 0; twig < twigs; twig += 1) {
    let turn = (twig / twigs) * Math.PI * 2 + (random() - 0.5) * 0.5;
    if (isFlat) {
      // More to the sides than up and down: the clumps are flat.
      turn += Math.sin(turn * 2) * -0.42;
    }
    const start = random() * size * 0.12;
    paintTwig(size / 2 + Math.cos(turn) * start, size / 2 + Math.sin(turn) * start, turn, size * (0.3 + 0.2 * random()), 0);
  }
}

// Several small sprays with air between them, so that a crown looks like many
// tufts and not like a few large leaves.
function paintSprays(pen, size, random, count, isFlat) {
  for (let index = 0; index < count; index += 1) {
    const turn = index * 2.399963 + random() * 0.5;
    const out = size * 0.32 * Math.sqrt(index / count);
    const wide = size * (0.3 + 0.12 * random());
    let flat = 1;
    if (isFlat) {
      flat = 0.8;
    }
    pen.save();
    pen.translate(size / 2 + Math.cos(turn) * out - wide / 2, size / 2 + Math.sin(turn) * out * flat - wide / 2);
    paintSpray(pen, wide, random, 8, isFlat);
    pen.restore();
  }
}

// Ropes that hang, with small leaves, and strands of moss between them.
function paintVines(pen, wide, tall, random, ropes, strands) {
  for (let strand = 0; strand < strands; strand += 1) {
    const top = wide * (0.1 + 0.8 * random());
    const long = tall * (0.22 + 0.6 * random() * random());
    pen.strokeStyle = inkBetween([26, 60, 44], [96, 140, 104], random());
    pen.lineWidth = wide * (0.006 + 0.008 * random());
    pen.beginPath();
    pen.moveTo(top, 0);
    pen.quadraticCurveTo(top + (random() - 0.5) * wide * 0.1, long * 0.5, top + (random() - 0.5) * wide * 0.12, long);
    pen.stroke();
  }
  for (let rope = 0; rope < ropes; rope += 1) {
    const top = wide * (0.14 + (0.72 * (rope + random() * 0.8)) / ropes);
    const long = tall * (0.5 + 0.47 * random());
    const swing = wide * 0.05 * (0.5 + random());
    const phase = random() * 6.3;
    const steps = 46;
    let pointX = top;
    let pointY = 0;
    for (let step = 1; step <= steps; step += 1) {
      const along = step / steps;
      const nextX = top + Math.sin(along * 7 + phase) * swing * along;
      const nextY = long * along;
      pen.strokeStyle = inkBetween([24, 34, 26], [62, 84, 58], random());
      pen.lineWidth = wide * 0.024 * (1.15 - along * 0.75);
      pen.beginPath();
      pen.moveTo(pointX, pointY);
      pen.lineTo(nextX, nextY);
      pen.stroke();
      if (random() < 0.62) {
        let turn = 0.7;
        if (random() < 0.5) {
          turn = Math.PI - 0.7;
        }
        const leaf = wide * (0.05 + 0.07 * random());
        paintLeaf(pen, nextX, nextY, turn + (random() - 0.5) * 0.7, leaf, leaf * 0.28, inkBetween([34, 82, 52], [128, 172, 108], random()));
      }
      pointX = nextX;
      pointY = nextY;
    }
  }
}

// One long fern leaf that stands up from the middle of the lower edge.
function paintFern(pen, size, random) {
  const steps = 30;
  for (let step = 0; step <= steps; step += 1) {
    const along = step / steps;
    const pointX = size * 0.5 + Math.sin(along * 1.7) * size * 0.05;
    const pointY = size * (0.99 - 0.95 * along);
    const leaf = size * 0.44 * Math.pow(Math.sin(Math.PI * Math.min(1, along * 0.86 + 0.12)), 0.8);
    const ink = inkBetween([30, 84, 50], [140, 186, 96], Math.min(1, along * 0.6 + random() * 0.4));
    paintLeaf(pen, pointX, pointY, -0.45 - along * 0.4, leaf, size * 0.023, ink);
    paintLeaf(pen, pointX, pointY, Math.PI + 0.45 + along * 0.4, leaf, size * 0.023, ink);
  }
  pen.strokeStyle = "rgb(58,84,50)";
  pen.lineWidth = size * 0.014;
  pen.beginPath();
  pen.moveTo(size * 0.5, size);
  pen.quadraticCurveTo(size * 0.55, size * 0.5, size * 0.548, size * 0.06);
  pen.stroke();
}

// One broad leaf with veins, as the plants on the hut have them.
function paintBroad(pen, size, random) {
  const shade = pen.createLinearGradient(0, size, 0, 0);
  shade.addColorStop(0, "rgb(34,86,52)");
  shade.addColorStop(0.7, "rgb(92,150,84)");
  shade.addColorStop(1, "rgb(130,176,100)");
  pen.fillStyle = shade;
  pen.beginPath();
  pen.moveTo(size * 0.5, size);
  pen.bezierCurveTo(size * 0.1, size * 0.72, size * 0.12, size * 0.28, size * 0.5, size * 0.02);
  pen.bezierCurveTo(size * 0.88, size * 0.28, size * 0.9, size * 0.72, size * 0.5, size);
  pen.fill();
  pen.save();
  pen.clip();
  for (let vein = 0; vein < 13; vein += 1) {
    const from = size * (0.93 - vein * 0.066);
    for (const side of [-1, 1]) {
      pen.strokeStyle = "rgba(18,52,36," + (0.28 + random() * 0.3).toFixed(2) + ")";
      pen.lineWidth = size * 0.011;
      pen.beginPath();
      pen.moveTo(size * 0.5, from);
      pen.quadraticCurveTo(size * (0.5 + side * 0.18), from - size * 0.05, size * (0.5 + side * 0.36), from - size * 0.18);
      pen.stroke();
    }
  }
  pen.restore();
  pen.strokeStyle = "rgb(112,160,96)";
  pen.lineWidth = size * 0.013;
  pen.beginPath();
  pen.moveTo(size * 0.5, size);
  pen.lineTo(size * 0.5, size * 0.12);
  pen.stroke();
}

// A tuft of thin blades; with `isFlowering`, tall stems with blue flowers.
function paintBlades(pen, size, random, count, isFlowering) {
  for (let blade = 0; blade < count; blade += 1) {
    const root = size * (0.5 + 0.4 * (random() + random() - 1));
    const lean = (root - size * 0.5) * 0.8 + (random() - 0.5) * size * 0.22;
    const tall = size * (0.34 + 0.6 * random());
    const thick = size * (0.005 + 0.006 * random());
    pen.fillStyle = inkBetween([28, 74, 48], [128, 172, 104], random());
    pen.beginPath();
    pen.moveTo(root - thick, size);
    pen.quadraticCurveTo(root + lean * 0.2 - thick, size - tall * 0.65, root + lean, size - tall);
    pen.quadraticCurveTo(root + lean * 0.2 + thick, size - tall * 0.6, root + thick, size);
    pen.fill();
    if (isFlowering && blade % 4 === 0) {
      for (let bud = 0; bud < 9; bud += 1) {
        const down = bud / 9;
        paintLeaf(pen, root + lean * (1 - down * 0.4) + (random() - 0.5) * size * 0.03, size - tall * (1 - down * 0.34), random() * 6.3, size * (0.03 + 0.03 * down), size * 0.012, inkBetween([44, 88, 168], [124, 172, 226], random()));
      }
    }
  }
}

// Paints the sheet. Its clear dots have a leaf's colour too and are never quite
// clear, or the small copies of the picture would mix black in and turn far
// trees into black stripes.
async function paintLeaves(THREE, size, breathe) {
  const random = seededRandom(9127);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const painters = {
    spray(wide) { paintSprays(pen, wide, random, 6, true); },
    tuft(wide) { paintSprays(pen, wide, random, 6, false); },
    vine(wide, tall) { paintVines(pen, wide, tall, random, 4, 16); },
    beard(wide, tall) { paintVines(pen, wide, tall, random, 2, 46); },
    fern(wide) { paintFern(pen, wide, random); },
    broad(wide) { paintBroad(pen, wide, random); },
    grass(wide) { paintBlades(pen, wide, random, 74, false); },
    flower(wide) { paintBlades(pen, wide, random, 26, true); },
  };
  for (const [name, cell] of Object.entries(LEAF_CELLS)) {
    // A little air at the edges, so that neighbours never mix.
    const air = 0.012 * size * cell[2];
    pen.save();
    pen.beginPath();
    pen.rect(cell[0] * size + air, cell[1] * size + air, cell[2] * size - air * 2, cell[3] * size - air);
    pen.clip();
    pen.translate(cell[0] * size, cell[1] * size);
    painters[name](cell[2] * size, cell[3] * size);
    pen.restore();
    await breathe();
  }
  const picture = pen.getImageData(0, 0, size, size);
  const dots = picture.data;
  for (let index = 0; index < dots.length; index += 4) {
    const share = dots[index + 3] / 255;
    dots[index] = dots[index] * share + 62 * (1 - share);
    dots[index + 1] = dots[index + 1] * share + 104 * (1 - share);
    dots[index + 2] = dots[index + 2] * share + 74 * (1 - share);
    dots[index + 3] = Math.max(4, dots[index + 3]);
  }
  await breathe();
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Paints both pictures.
export async function paintPictures(THREE, quality, breathe) {
  const grain = await paintGrain(THREE, countFor(quality, 1024, 512, 256), breathe);
  const leaves = await paintLeaves(THREE, countFor(quality, 2048, 1024, 512), breathe);
  return { grain, leaves };
}

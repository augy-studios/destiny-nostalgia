// Explore: the pictures the Selina Morass is covered with (see
// selina-morass-around.js), painted once while the place is built: one tile with
// the grain of moss, bark and rock in its three colours, and one sheet with every
// leaf, fern, vine and blade there is, and the yellow sign behind the hut.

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
  const bark = await layers([[9, 2], [23, 3], [53, 5], [3, 4], [127, 60], [6, 9]]);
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
  // The same, but between two dots, so that a slow bend has no steps in it.
  function readBetween(layer, column, row, asideX) {
    const place = column + asideX * size + size;
    const left = Math.floor(place);
    const share = place - left;
    const first = layer[row * size + (left % size)];
    return first + (layer[row * size + ((left + 1) % size)] - first) * share;
  }
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const index = row * size + column;
      const clump = moss[0][index] * 0.22 + moss[1][index] * 0.28 + moss[2][index] * 0.28 + moss[3][index] * 0.22;
      dots[index * 4] = Math.min(255, Math.max(0, (clump - 0.5) * 1.75 + 0.5 + (random() - 0.5) * 0.16) * 255);
      // Its ropes bend slowly, and swell round a few knots.
      const bend = (bark[3][index] - 0.5) * 0.17 + (bark[5][index] - 0.5) * 0.05;
      const rope = ridge(readBetween(bark[0], column, row, bend)) * 0.46 + ridge(readBetween(bark[1], column, row, bend * 1.15)) * 0.34 + readBetween(bark[2], column, row, bend) * 0.2;
      dots[index * 4 + 1] = Math.min(255, Math.max(0, (rope - 0.5) * 1.5 + 0.46 + (bark[4][index] - 0.5) * 0.2) * 255);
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
  tuft: [0.5, 0, 0.25, 0.25],
  raft: [0.75, 0, 0.25, 0.25],
  holed: [0.5, 0.25, 0.25, 0.25],
  strap: [0.75, 0.25, 0.25, 0.25],
  vine: [0, 0.5, 0.25, 0.5],
  beard: [0.25, 0.5, 0.25, 0.5],
  fern: [0.5, 0.5, 0.25, 0.25],
  broad: [0.75, 0.5, 0.25, 0.25],
  grass: [0.5, 0.75, 0.25, 0.25],
  cattail: [0.75, 0.75, 0.125, 0.25],
  sprig: [0.875, 0.75, 0.125, 0.25],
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

// The crown's leaves: feathery twigs with fine needles that fan out from the
// middle, dark inside and pale at the tips, as the trees of the Morass have them.
function paintSpray(pen, size, random, twigs, isFlat) {
  const deep = [22, 58, 44];
  const pale = [134, 178, 122];
  // One twig with small leaves down both sides, and shorter twigs off it.
  function paintTwig(startX, startY, turn, long, level) {
    let pointX = startX;
    let pointY = startY;
    let way = turn;
    const steps = Math.max(4, Math.round(long / (size * 0.026)));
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
      const leaf = size * (0.046 + 0.03 * random()) * (1 - along * 0.3);
      paintLeaf(pen, nextX, nextY, way + 0.75 + random() * 0.3, leaf, leaf * 0.15, ink);
      paintLeaf(pen, nextX, nextY, way - 0.75 - random() * 0.3, leaf, leaf * 0.15, ink);
      if (level < 1 && step > 1 && random() < 0.62) {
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
    const wide = size * (0.32 + 0.14 * random());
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

// A tuft of thin blades.
function paintBlades(pen, size, random, count) {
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
  }
}

// Paints a thin bent stem and returns where it is at a share of its way up.
function paintStem(pen, foot, top, bow, thick, ink) {
  pen.strokeStyle = ink;
  pen.lineWidth = thick;
  pen.beginPath();
  pen.moveTo(foot[0], foot[1]);
  pen.quadraticCurveTo((foot[0] + top[0]) / 2 + bow, (foot[1] + top[1]) / 2, top[0], top[1]);
  pen.stroke();
  return function stemAt(share) {
    const rest = 1 - share;
    return [0, 1].map((part) => {
      const middle = (foot[part] + top[part]) / 2 + bow * (1 - part);
      return rest * rest * foot[part] + 2 * rest * share * middle + share * share * top[part];
    });
  };
}

// Three cattails with pale furry heads, and long blades round them.
function paintCattails(pen, wide, tall, random) {
  for (let blade = 0; blade < 9; blade += 1) {
    const root = wide * (0.32 + 0.36 * random());
    const tip = wide * (0.1 + 0.8 * random());
    paintLeaf(pen, root, tall, Math.atan2(-tall * (0.35 + 0.4 * random()), tip - root), tall * (0.35 + 0.35 * random()), wide * 0.03, inkBetween([34, 88, 58], [112, 160, 100], random()));
  }
  for (const [foot, tip, high] of [[0.42, 0.24, 0.72], [0.5, 0.56, 0.97], [0.58, 0.82, 0.6]]) {
    const top = [wide * tip, tall * (1 - high)];
    const stemAt = paintStem(pen, [wide * foot, tall], top, wide * 0.05 * (random() - 0.5), wide * 0.028, "rgb(86,120,82)");
    const long = tall * 0.2 * high;
    for (let tuft = 0; tuft < 120; tuft += 1) {
      const share = tuft / 120;
      const place = stemAt(1 - (share * long) / (tall * high));
      const swell = Math.sin(Math.PI * Math.min(1, share * 0.94 + 0.05));
      paintLeaf(pen, place[0], place[1], (random() - 0.5) * 1.6 + Math.PI * Math.floor(random() * 2), wide * 0.1 * swell * (0.7 + 0.5 * random()), wide * 0.014, inkBetween([92, 118, 98], [152, 172, 146], random()));
    }
  }
}

// Sprigs of a blue lily: stems with whorls of narrow blue-green leaves and a star
// of blue at the top.
function paintSprigs(pen, wide, tall, random) {
  for (const [foot, tip, high] of [[0.44, 0.18, 0.78], [0.5, 0.52, 0.93], [0.56, 0.84, 0.68], [0.5, 0.34, 0.5]]) {
    const stemAt = paintStem(pen, [wide * foot, tall], [wide * tip, tall * (1 - high)], wide * 0.06 * (random() - 0.5), wide * 0.022, "rgb(70,110,98)");
    for (let whorl = 2; whorl < 8; whorl += 1) {
      const place = stemAt(whorl / 8);
      for (let leaf = 0; leaf < 6; leaf += 1) {
        const turn = -Math.PI * (0.02 + (0.96 * leaf) / 5) + (random() - 0.5) * 0.3;
        paintLeaf(pen, place[0], place[1], turn, wide * (0.17 + 0.08 * random()), wide * 0.022, inkBetween([52, 110, 116], [104, 160, 170], random()));
      }
    }
    const top = stemAt(0.985);
    for (let petal = 0; petal < 9; petal += 1) {
      paintLeaf(pen, top[0], top[1], petal * 0.7 + random() * 0.3, wide * (0.13 + 0.06 * random()), wide * 0.034, inkBetween([62, 98, 150], [120, 160, 200], random()));
    }
  }
}

// A great round leaf on its stalk, with notches in its edge and holes along its
// ribs.
function paintHoled(pen, size, random) {
  paintStem(pen, [size * 0.5, size], [size * 0.5, size * 0.42], size * 0.04, size * 0.022, "rgb(66,104,66)");
  const middle = [size * 0.5, size * 0.42];
  const shade = pen.createRadialGradient(middle[0], middle[1], size * 0.03, middle[0], middle[1], size * 0.44);
  shade.addColorStop(0, "rgb(92,142,84)");
  shade.addColorStop(0.5, "rgb(76,126,74)");
  shade.addColorStop(1, "rgb(54,98,58)");
  pen.fillStyle = shade;
  const ribs = 13;
  pen.beginPath();
  for (let step = 0; step <= 156; step += 1) {
    const turn = Math.PI / 2 + (step / 156) * Math.PI * 2;
    const inRib = Math.abs((((step / 156) * ribs) % 1) * 2 - 1);
    const reach = size * (0.4 - 0.1 * Math.pow(inRib, 5) + 0.02 * Math.sin(turn * 3)) * (0.86 + 0.14 * Math.min(1, Math.abs(turn - Math.PI / 2) * 1.4));
    pen.lineTo(middle[0] + Math.cos(turn) * reach, middle[1] + Math.sin(turn) * reach);
  }
  pen.fill();
  pen.globalCompositeOperation = "destination-out";
  for (let rib = 0; rib < ribs; rib += 1) {
    const turn = Math.PI / 2 + (rib / ribs) * Math.PI * 2;
    const reach = size * (0.19 + 0.05 * random());
    paintLeaf(pen, middle[0] + Math.cos(turn) * reach, middle[1] + Math.sin(turn) * reach, turn, size * (0.07 + 0.04 * random()), size * 0.02, "rgb(0,0,0)");
  }
  pen.globalCompositeOperation = "source-over";
  for (let rib = 0; rib < ribs; rib += 1) {
    const turn = Math.PI / 2 + ((rib + 0.5) / ribs) * Math.PI * 2;
    // The leaf sinks towards the gap on both sides of a rib, and small veins run
    // out from the rib on a slant.
    pen.globalCompositeOperation = "source-atop";
    for (const [inkOfPart, turnedBy, thick] of [["rgba(20,54,34,0.34)", Math.PI / ribs, 0.05], ["rgba(20,54,34,0.3)", Math.PI / ribs, 0.022], ["rgba(124,164,96,0.24)", 0, 0.04], ["rgba(134,170,106,0.5)", 0, 0.011]]) {
      pen.strokeStyle = inkOfPart;
      pen.lineWidth = size * thick;
      pen.beginPath();
      pen.moveTo(middle[0], middle[1]);
      pen.lineTo(middle[0] + Math.cos(turn + turnedBy) * size * 0.4, middle[1] + Math.sin(turn + turnedBy) * size * 0.4);
      pen.stroke();
    }
    pen.strokeStyle = "rgba(120,158,94,0.4)";
    pen.lineWidth = size * 0.005;
    for (let vein = 2; vein < 8; vein += 1) {
      const away = size * 0.045 * vein;
      for (const side of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(middle[0] + Math.cos(turn) * away, middle[1] + Math.sin(turn) * away);
        pen.lineTo(middle[0] + Math.cos(turn + side * 0.2) * (away + size * 0.05), middle[1] + Math.sin(turn + side * 0.2) * (away + size * 0.05));
        pen.stroke();
      }
    }
    pen.globalCompositeOperation = "source-over";
  }
}

// One long strap of a leaf, green at its foot and orange at its tip and edges.
function paintStrap(pen, size, random) {
  const shade = pen.createLinearGradient(0, size, 0, 0);
  shade.addColorStop(0, "rgb(40,92,50)");
  shade.addColorStop(0.5, "rgb(112,152,72)");
  shade.addColorStop(0.8, "rgb(186,136,66)");
  shade.addColorStop(1, "rgb(190,92,50)");
  pen.fillStyle = shade;
  pen.beginPath();
  pen.moveTo(size * 0.4, size);
  pen.bezierCurveTo(size * 0.26, size * 0.66, size * 0.24, size * 0.36, size * 0.5, size * 0.02);
  pen.bezierCurveTo(size * 0.76, size * 0.36, size * 0.74, size * 0.66, size * 0.6, size);
  pen.fill();
  pen.save();
  pen.clip();
  for (let line = 0; line < 26; line += 1) {
    const from = size * (0.38 + 0.24 * random());
    const to = size * (0.5 + (from / size - 0.5) * 1.7);
    pen.strokeStyle = "rgba(24,60,34," + (0.1 + random() * 0.24).toFixed(2) + ")";
    pen.lineWidth = size * (0.004 + 0.008 * random());
    pen.beginPath();
    pen.moveTo(from, size);
    pen.quadraticCurveTo(to, size * 0.5, size * 0.5, size * 0.05);
    pen.stroke();
  }
  // Rusty spots along the edges.
  for (let spot = 0; spot < 26; spot += 1) {
    const share = 0.25 + 0.75 * random();
    let side = 1;
    if (spot % 2 === 0) {
      side = -1;
    }
    paintLeaf(pen, size * (0.5 + side * 0.2), size * (1 - share), side * 0.4 - Math.PI / 2, size * (0.05 + 0.08 * random()), size * 0.03, "rgba(196,104,52,0.5)");
  }
  pen.restore();
  pen.strokeStyle = "rgb(160,184,104)";
  pen.lineWidth = size * 0.015;
  pen.beginPath();
  pen.moveTo(size * 0.5, size);
  pen.lineTo(size * 0.5, size * 0.1);
  pen.stroke();
}

// A raft of tiny round leaves as they drift together on the water.
function paintRaft(pen, size, random) {
  for (let leaf = 0; leaf < 620; leaf += 1) {
    const turn = random() * 6.283;
    const uneven = 0.34 + 0.09 * Math.sin(turn * 3 + 1) + 0.05 * Math.sin(turn * 7);
    const away = Math.pow(random(), 0.62) * uneven * size * (0.9 + 0.35 * random() * random());
    const pointX = size * 0.5 + Math.cos(turn) * away;
    const pointY = size * 0.5 + Math.sin(turn) * away;
    pen.fillStyle = inkBetween([30, 74, 44], [122, 166, 92], random());
    pen.beginPath();
    pen.ellipse(pointX, pointY, size * (0.009 + 0.011 * random()), size * (0.008 + 0.009 * random()), random() * 3, 0, 6.3);
    pen.fill();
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
    grass(wide) { paintBlades(pen, wide, random, 74); },
    raft(wide) { paintRaft(pen, wide, random); },
    holed(wide) { paintHoled(pen, wide, random); },
    strap(wide) { paintStrap(pen, wide, random); },
    cattail(wide, tall) { paintCattails(pen, wide, tall, random); },
    sprig(wide, tall) { paintSprigs(pen, wide, tall, random); },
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

/* ------------------------------------------------------------------ */
/* The sign                                                             */
/* ------------------------------------------------------------------ */

// The sign's four large letters, as lines on a square of ten by ten, and the
// small line under them, on a square of four by six each.
const LARGE_LETTERS = [
  [[1, 3, 9, 3], [1, 3, 1, 6.6], [9, 3, 9, 6.6], [1, 6.6, 9, 6.6], [5, 0.6, 5, 9.6]],
  [[3.4, 0.6, 0.8, 3.4], [2.2, 2, 2.2, 5.2], [6, 0.6, 6, 4.4], [6, 4.4, 9, 4.4], [9, 4.4, 9, 3.2], [8.6, 1.4, 6, 3], [0.8, 6.8, 9.4, 6.8], [5, 5.2, 5, 9.6]],
  [[2.4, 0.4, 1.8, 1.8], [1.2, 1.8, 4.2, 1.8], [1.2, 1.8, 1.2, 7.4], [1.2, 7.4, 0.6, 9.4], [4.2, 1.8, 4.2, 9.4], [0.4, 5.2, 4.8, 5.2], [2.7, 3, 2.7, 4.2], [2.7, 6.4, 2.7, 7.8], [7, 0.4, 7.4, 1.6], [5.2, 2.6, 9.6, 2.6], [6.2, 4.6, 8.4, 4.6], [6.2, 4.6, 6.2, 7.4], [6.2, 7.4, 5.2, 9.4], [8.4, 4.6, 8.4, 9], [8.4, 9, 9.8, 9], [9.8, 9, 9.8, 7.8]],
  [[1.2, 1.4, 8.8, 1.4], [0.6, 4.6, 9.4, 4.6], [5, 1.4, 5, 4.6], [5, 4.6, 3.6, 7.4], [3.6, 7.4, 0.8, 9.6], [5, 4.6, 6.4, 7.4], [6.4, 7.4, 9.4, 9.6]],
];
const SMALL_LETTERS = {
  A: [[0, 6, 2, 0], [2, 0, 4, 6], [0.8, 4, 3.2, 4]], C: [[4, 0.6, 1, 0], [1, 0, 0, 3], [0, 3, 1, 6], [1, 6, 4, 5.4]], E: [[4, 0, 0, 0], [0, 0, 0, 6], [0, 6, 4, 6], [0, 3, 3, 3]],
  F: [[4, 0, 0, 0], [0, 0, 0, 6], [0, 3, 3, 3]], H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], I: [[2, 0, 2, 6]], N: [[0, 6, 0, 0], [0, 0, 4, 6], [4, 6, 4, 0]], O: [[0, 0, 4, 0], [4, 0, 4, 6], [4, 6, 0, 6], [0, 6, 0, 0]],
  R: [[0, 6, 0, 0], [0, 0, 4, 0.4], [4, 0.4, 3.6, 3], [3.6, 3, 0, 3], [1.6, 3, 4, 6]], S: [[4, 0, 0, 0.4], [0, 0.4, 0, 3], [0, 3, 4, 3], [4, 3, 4, 6], [4, 6, 0, 6]], T: [[0, 0, 4, 0], [2, 0, 2, 6]], U: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 0]],
};

// The yellow sign, faded and scratched, with moss over its edges.
function paintSign(THREE, wide) {
  const random = seededRandom(5167);
  const tall = Math.round(wide * 0.32);
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = tall;
  const pen = canvas.getContext("2d");
  const ground = pen.createLinearGradient(0, 0, wide, tall);
  ground.addColorStop(0, "rgb(206,196,74)");
  ground.addColorStop(0.55, "rgb(196,190,80)");
  ground.addColorStop(1, "rgb(148,150,66)");
  pen.fillStyle = ground;
  pen.fillRect(0, 0, wide, tall);
  // Draws the lines of one letter with its corner at a place.
  function writeLetter(lines, left, top, scaleX, scaleY, thick) {
    pen.lineWidth = thick;
    pen.beginPath();
    for (const [fromX, fromY, toX, toY] of lines) {
      pen.moveTo(left + fromX * scaleX, top + fromY * scaleY);
      pen.lineTo(left + toX * scaleX, top + toY * scaleY);
    }
    pen.stroke();
  }
  pen.strokeStyle = "rgb(40,44,24)";
  pen.lineCap = "square";
  LARGE_LETTERS.forEach((lines, index) => {
    writeLetter(lines, wide * (0.27 + index * 0.158), tall * 0.17, wide * 0.0128, tall * 0.047, wide * 0.0115);
  });
  Array.from("AERONAUTICS OF CHINA").forEach((letter, index) => {
    if (letter !== " ") {
      writeLetter(SMALL_LETTERS[letter], wide * (0.29 + index * 0.0288), tall * 0.76, wide * 0.0046, tall * 0.016, wide * 0.0034);
    }
  });
  // The round mark beside them.
  pen.fillStyle = "rgb(40,44,24)";
  pen.beginPath();
  pen.arc(wide * 0.155, tall * 0.5, tall * 0.17, 0, 6.3);
  pen.fill();
  paintLeaf(pen, wide * 0.155, tall * 0.33, -0.9, tall * 0.2, tall * 0.05, "rgb(40,44,24)");
  // Scratches, stains that run down, and moss at the edges.
  for (let scratch = 0; scratch < 150; scratch += 1) {
    const light = random();
    pen.strokeStyle = "rgba(" + Math.round(60 + 150 * light) + "," + Math.round(66 + 140 * light) + "," + Math.round(36 + 60 * light) + "," + (0.12 + 0.24 * random()).toFixed(2) + ")";
    pen.lineWidth = wide * (0.001 + 0.004 * random());
    const left = random() * wide;
    const top = random() * tall;
    pen.beginPath();
    pen.moveTo(left, top);
    pen.lineTo(left + (random() - 0.5) * wide * 0.06, top + random() * tall * 0.34);
    pen.stroke();
  }
  for (let spot = 0; spot < 420; spot += 1) {
    let left = random() * wide;
    let top = random() * tall;
    if (spot % 3 > 0) {
      const side = Math.floor(random() * 4);
      const near = random() * random() * 0.12;
      if (side < 2) {
        top = tall * Math.abs(side - near);
      } else {
        left = wide * Math.abs(side - 2 - near * 0.4);
      }
    }
    pen.fillStyle = "rgba(" + Math.round(28 + 40 * random()) + "," + Math.round(58 + 40 * random()) + ",30," + (0.2 + 0.5 * random()).toFixed(2) + ")";
    pen.beginPath();
    pen.arc(left, top, wide * (0.002 + 0.012 * random() * random()), 0, 6.3);
    pen.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Paints all the pictures.
export async function paintPictures(THREE, quality, breathe) {
  const grain = await paintGrain(THREE, countFor(quality, 1024, 512, 256), breathe);
  const leaves = await paintLeaves(THREE, countFor(quality, 2048, 1024, 512), breathe);
  const sign = paintSign(THREE, countFor(quality, 768, 512, 256));
  await breathe();
  return { grain, leaves, sign };
}

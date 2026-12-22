// Fishing: the painted pictures and the shaped rock of the Miasma's pond
// (see throne-world.js): bedded limestone, ghost trees, mist and scum.

import { WATER_LEVEL, fractalNoise, smoothStep } from "../scene-terrain.js";
import { seededRandom } from "../fish-models.js";

const FULL_TURN = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Painted pictures                                                     */
/* ------------------------------------------------------------------ */

// A canvas texture painted by `paint(brush, width, height)`.
export function paintedTexture(THREE, width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Dirty limestone: pale, with grey-brown and mossy stains, run marks, pits and
// thin cracks between the beds, which run down to the right by `slope`. It
// repeats without a seam.
export function paintLimestone(brush, width, height, slope) {
  const random = seededRandom(3701);
  brush.fillStyle = "#b9b7a2";
  brush.fillRect(0, 0, width, height);
  // Draws at a place and at its copies over the picture's edges, so it tiles.
  function everywhere(x, y, reach, draw) {
    for (const shiftX of [-width, 0, width]) {
      for (const shiftY of [-height, 0, height]) {
        if (x + shiftX > -reach && x + shiftX < width + reach && y + shiftY > -reach && y + shiftY < height + reach) {
          draw(x + shiftX, y + shiftY);
        }
      }
    }
  }
  const inks = ["226,224,204,", "84,82,60,", "72,78,44,", "104,86,58,", "58,58,44,"];
  for (let stain = 0; stain < 420; stain += 1) {
    const reach = width * (0.015 + random() * random() * 0.13);
    const ink = inks[Math.floor(random() * inks.length)];
    const strength = 0.1 + random() * 0.26;
    everywhere(random() * width, random() * height, reach, function wash(x, y) {
      const blend = brush.createRadialGradient(x, y, 0, x, y, reach);
      blend.addColorStop(0, "rgba(" + ink + strength + ")");
      blend.addColorStop(1, "rgba(" + ink + "0)");
      brush.fillStyle = blend;
      brush.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    });
  }
  // Where water has run down the face.
  for (let run = 0; run < 150; run += 1) {
    const across = width * (0.002 + random() * 0.01);
    const length = height * (0.08 + random() * 0.3);
    const strength = 0.08 + random() * 0.24;
    everywhere(random() * width, random() * height, length, function mark(x, y) {
      const blend = brush.createLinearGradient(0, y, 0, y + length);
      blend.addColorStop(0, "rgba(40,40,26," + strength + ")");
      blend.addColorStop(1, "rgba(40,40,26,0)");
      brush.fillStyle = blend;
      brush.fillRect(x, y, across, length);
    });
  }
  // The thin edges of the beds: hundreds of short, broken, dark flakes, each
  // with a pale worn edge over it.
  for (let flake = 0; flake < 2200; flake += 1) {
    const length = width * (0.015 + random() * random() * 0.13);
    const thickness = width * (0.0008 + random() * random() * 0.0085);
    const strength = 0.2 + random() * 0.55;
    const bend = (random() - 0.5) * thickness * 5;
    const isLit = random() < 0.4;
    everywhere(random() * width, random() * height, length * 1.2, function edge(x, y) {
      const drop = length * slope;
      if (isLit) {
        brush.fillStyle = "rgba(224,222,202," + strength * 0.6 + ")";
        brush.beginPath();
        brush.moveTo(x, y - thickness);
        brush.quadraticCurveTo(x + length / 2, y + drop / 2 + bend - thickness * 3, x + length, y + drop - thickness);
        brush.lineTo(x, y - thickness);
        brush.fill();
      }
      brush.fillStyle = "rgba(34,32,20," + strength + ")";
      brush.beginPath();
      brush.moveTo(x, y);
      brush.quadraticCurveTo(x + length / 2, y + drop / 2 + bend - thickness, x + length, y + drop);
      brush.quadraticCurveTo(x + length * 0.4, y + drop * 0.4 + bend + thickness * 2, x, y);
      brush.fill();
    });
  }
  // Longer cracks, wandering, a dark line with a lit edge under it.
  for (let crack = 0; crack < 190; crack += 1) {
    const startX = random() * width;
    const startY = random() * height;
    const steps = 8 + Math.floor(random() * 26);
    const points = [[startX, startY]];
    for (let step = 0; step < steps; step += 1) {
      const last = points[points.length - 1];
      points.push([last[0] + width * 0.012, last[1] + width * 0.012 * slope + (random() - 0.5) * height * 0.012]);
    }
    const thickness = (0.6 + random() * 1.8) * width / 1024;
    everywhere(startX, startY, width * 0.45, function line(x, y) {
      for (const stroke of [["rgba(222,220,198,0.35)", thickness * 1.6], ["rgba(30,28,18,0.6)", 0]]) {
        brush.strokeStyle = stroke[0];
        brush.lineWidth = thickness;
        brush.beginPath();
        brush.moveTo(x, y + stroke[1]);
        for (const point of points) {
          brush.lineTo(x + point[0] - startX, y + point[1] - startY + stroke[1]);
        }
        brush.stroke();
      }
    });
  }
  for (let pit = 0; pit < 5200; pit += 1) {
    const size = (0.5 + random() * random() * 3.4) * width / 1024;
    brush.fillStyle = "rgba(38,36,24," + (0.12 + random() * 0.4) + ")";
    if (random() < 0.3) {
      brush.fillStyle = "rgba(232,230,210,0.3)";
    }
    brush.beginPath();
    brush.ellipse(random() * width, random() * height, size * 1.6, size, 0, 0, FULL_TURN);
    brush.fill();
  }
}

// Four ghost trees side by side, all of different builds: a broad bushy mass, a
// spreading tree with a forked trunk, a tall ragged one and a low leaning one.
// Moss hangs from their boughs. White on clear, the material colours them.
export function paintGhostTrees(brush, width, height) {
  const random = seededRandom(412);
  const cell = width / 4;
  // A ragged, flat-topped rag of leaves with moss under it.
  function rag(x, y, wide, tall) {
    for (let leaf = 0; leaf < 60; leaf += 1) {
      const across = (random() + random() - 1) * wide;
      const level = (random() * random() - 0.25) * tall;
      const size = 0.4 + random() * 0.9;
      brush.fillStyle = "rgba(255,255,255," + (0.12 + random() * 0.3) + ")";
      brush.beginPath();
      brush.ellipse(x + across, y + level, wide * 0.13 * size, tall * 0.2 * size, (random() - 0.5) * 1.4, 0, FULL_TURN);
      brush.fill();
    }
    for (let strand = 0; strand < 9; strand += 1) {
      const startX = x + (random() - 0.5) * wide * 1.5;
      const length = tall * (0.6 + random() * 2.2);
      const blend = brush.createLinearGradient(0, y, 0, y + length);
      blend.addColorStop(0, "rgba(255,255,255,0.4)");
      blend.addColorStop(1, "rgba(255,255,255,0)");
      brush.fillStyle = blend;
      brush.fillRect(startX, y, 1 + random() * 4, length);
    }
  }
  // A crooked limb through `points` (shares of the cell and the height).
  function limb(left, points, thickness) {
    brush.strokeStyle = "rgba(255,255,255,0.7)";
    brush.lineCap = "round";
    brush.lineJoin = "round";
    for (let step = 1; step < points.length; step += 1) {
      brush.lineWidth = cell * thickness * (1 - 0.6 * step / points.length);
      brush.beginPath();
      brush.moveTo(left + points[step - 1][0] * cell, points[step - 1][1] * height);
      brush.lineTo(left + points[step][0] * cell, points[step][1] * height);
      brush.stroke();
    }
  }
  limb(0, [[0.45, 1], [0.44, 0.7], [0.5, 0.45], [0.42, 0.25]], 0.09);
  limb(0, [[0.62, 1], [0.6, 0.75], [0.66, 0.5]], 0.06);
  for (const place of [[0.3, 0.3, 0.2, 0.1], [0.5, 0.2, 0.24, 0.12], [0.68, 0.34, 0.2, 0.12], [0.45, 0.42, 0.3, 0.14], [0.6, 0.55, 0.26, 0.12], [0.34, 0.6, 0.2, 0.1]]) {
    rag(place[0] * cell, place[1] * height, place[2] * cell, place[3] * height);
  }
  limb(cell, [[0.52, 1], [0.5, 0.78], [0.53, 0.62], [0.4, 0.5], [0.22, 0.4]], 0.075);
  limb(cell, [[0.53, 0.64], [0.66, 0.5], [0.84, 0.42]], 0.05);
  limb(cell, [[0.52, 0.66], [0.55, 0.45], [0.5, 0.3]], 0.05);
  for (const place of [[0.2, 0.38, 0.15, 0.05], [0.36, 0.45, 0.12, 0.05], [0.5, 0.29, 0.2, 0.06], [0.82, 0.41, 0.14, 0.05], [0.67, 0.36, 0.13, 0.05], [0.7, 0.52, 0.1, 0.04]]) {
    rag(cell + place[0] * cell, place[1] * height, place[2] * cell, place[3] * height);
  }
  limb(cell * 2, [[0.5, 1], [0.54, 0.6], [0.48, 0.3], [0.53, 0.08]], 0.06);
  limb(cell * 2, [[0.52, 0.5], [0.7, 0.36]], 0.03);
  for (const place of [[0.55, 0.1, 0.14, 0.05], [0.4, 0.22, 0.16, 0.05], [0.7, 0.34, 0.14, 0.05], [0.42, 0.42, 0.1, 0.04]]) {
    rag(cell * 2 + place[0] * cell, place[1] * height, place[2] * cell, place[3] * height);
  }
  limb(cell * 3, [[0.35, 1], [0.42, 0.76], [0.56, 0.6], [0.76, 0.52]], 0.08);
  limb(cell * 3, [[0.45, 0.74], [0.36, 0.55], [0.4, 0.42]], 0.05);
  for (const place of [[0.74, 0.5, 0.17, 0.08], [0.4, 0.42, 0.22, 0.08], [0.55, 0.52, 0.16, 0.07], [0.2, 0.55, 0.12, 0.05]]) {
    rag(cell * 3 + place[0] * cell, place[1] * height, place[2] * cell, place[3] * height);
  }
}

// The low bank under the ghost trees: solid below a soft, uneven top edge that
// falls to the right, gone at both ends. White, the material colours it.
export function paintFarBank(brush, width, height) {
  const picture = brush.createImageData(width, height);
  for (let column = 0; column < width; column += 1) {
    const across = column / (width - 1);
    const top = 0.18 + 0.4 * smoothStep(0.05, 0.75, across) + (fractalNoise(across * 14, 3, 91, 3) - 0.5) * 0.2;
    const ends = smoothStep(0, 0.09, across) * (1 - smoothStep(0.9, 1, across));
    for (let row = 0; row < height; row += 1) {
      const down = row / (height - 1);
      const patch = 0.86 + fractalNoise(across * 20, down * 6, 92, 2) * 0.28;
      const alpha = smoothStep(top - 0.1, top + 0.18, down) * ends * (1 - 0.65 * smoothStep(0.75, 1, down));
      const shade = Math.min(255, 235 * patch);
      picture.data.set([shade, shade, shade, Math.round(alpha * 255)], (row * width + column) * 4);
    }
  }
  brush.putImageData(picture, 0, 0);
}

// A soft bank of mist, thick in the middle, gone at every edge.
export function paintMistBank(brush, width, height) {
  const random = seededRandom(93);
  for (let puff = 0; puff < 90; puff += 1) {
    const reach = height * (0.12 + random() * 0.2);
    const x = reach + random() * (width - reach * 2);
    const y = height * 0.5 + (random() - 0.5) * (height - reach * 2);
    const blend = brush.createRadialGradient(x, y, 0, x, y, reach);
    blend.addColorStop(0, "rgba(255,255,255,0.13)");
    blend.addColorStop(1, "rgba(255,255,255,0)");
    brush.fillStyle = blend;
    brush.fillRect(x - reach, y - reach, reach * 2, reach * 2);
  }
}

// The sky over the lake as the player sees it: a wide white-green glow right of
// the middle, with dark murk at the corners and drifting before it. Places are
// shares of the desktop view, and the picture reaches past it on every side.
// Mixed in numbers and not with the brush, whose faint washes leave a pattern
// of dots when hundreds of them are laid over each other.
export function paintMurk(brush, width, height) {
  const random = seededRandom(1207);
  const reds = new Float32Array(width * height);
  const greens = new Float32Array(width * height);
  const blues = new Float32Array(width * height);
  const covers = new Float32Array(width * height);
  // One soft blot at a share of the view: how wide and tall, its ink and how strong.
  function blot(viewX, viewY, wide, tall, ink, strength) {
    const middleX = (0.5 + (viewX - 0.5) * 0.764) * width;
    const middleY = (0.446 + viewY) * height;
    const reachX = wide * 0.764 * width;
    const reachY = tall * height;
    for (let row = Math.max(0, Math.floor(middleY - reachY)); row < Math.min(height, middleY + reachY); row += 1) {
      for (let column = Math.max(0, Math.floor(middleX - reachX)); column < Math.min(width, middleX + reachX); column += 1) {
        const away = Math.hypot((column - middleX) / reachX, (row - middleY) / reachY);
        if (away >= 1) {
          continue;
        }
        const fade = 1 - away * away;
        const share = strength * fade * fade;
        const index = row * width + column;
        const cover = share + covers[index] * (1 - share);
        const part = share / Math.max(cover, 0.0001);
        reds[index] += (ink[0] - reds[index]) * part;
        greens[index] += (ink[1] - greens[index]) * part;
        blues[index] += (ink[2] - blues[index]) * part;
        covers[index] = cover;
      }
    }
  }
  const dark = [84, 98, 68];
  const light = [172, 206, 150];
  blot(0.02, 0.1, 0.62, 0.6, dark, 0.6);
  blot(0.72, 0.08, 0.46, 0.44, light, 0.85);
  blot(0.9, 0.12, 0.26, 0.34, [160, 188, 128], 0.85);
  blot(1.03, 0.1, 0.1, 0.5, [50, 62, 30], 0.8);
  blot(1.1, 0.1, 0.27, 0.62, [44, 54, 28], 0.97);
  blot(0.71, 0.09, 0.18, 0.2, [208, 232, 194], 0.88);
  blot(0.62, 0.24, 0.13, 0.14, light, 0.5);
  for (let wisp = 0; wisp < 90; wisp += 1) {
    let ink = dark;
    if (random() < 0.5) {
      ink = light;
    }
    blot(0.3 + random() * 0.75, random() * 0.36 - 0.05, 0.03 + random() * 0.12, 0.02 + random() * 0.07, ink, 0.05 + random() * 0.12);
  }
  // Ragged murk under the glow, sinking into the trees below it: many small
  // faint rags and no outline.
  for (let puff = 0; puff < 230; puff += 1) {
    const across = random();
    const level = 0.15 + 0.2 * random() + 0.05 * Math.sin(across * 9);
    blot(0.66 + across * 0.34, level, 0.012 + random() * 0.05, 0.02 + random() * 0.06, [104, 126, 76], 0.05 + random() * 0.13);
  }
  // Light still comes through it at the right, and the far corner is dark.
  blot(0.85, 0.11, 0.15, 0.22, [170, 200, 138], 0.42);
  blot(1.1, 0.12, 0.25, 0.6, [40, 50, 24], 0.92);
  const picture = brush.createImageData(width, height);
  for (let index = 0; index < covers.length; index += 1) {
    const grain = random() - 0.5;
    picture.data.set([reds[index] + grain, greens[index] + grain, blues[index] + grain, covers[index] * 255 + grain], index * 4);
  }
  brush.putImageData(picture, 0, 0);
}

// Threads and rags of rust-gold scum, drawn out sideways: long wisps in loose
// bands, broken up by clear water.
export function paintScum(brush, width, height) {
  const random = seededRandom(58);
  for (let raft = 0; raft < 270; raft += 1) {
    const middleX = width * (0.1 + random() * 0.8);
    const middleY = height * (0.1 + random() * 0.8);
    if (fractalNoise(middleX / width * 5, middleY / height * 8, 59, 2) < 0.5) {
      continue;
    }
    const reach = width * (0.03 + random() * 0.08);
    const count = 14 + Math.floor(random() * 30);
    const flow = (random() - 0.5) * 0.7;
    for (let thread = 0; thread < count; thread += 1) {
      let x = middleX + (random() + random() - 1) * reach * 1.4;
      let y = middleY + (random() + random() - 1) * reach * 0.45;
      let heading = flow + (random() - 0.5) * 0.9;
      const length = 0.0015 + random() * 0.0045;
      brush.strokeStyle = ["rgba(150,112,44,", "rgba(112,98,44,", "rgba(98,98,50,"][Math.floor(random() * 3)] + (0.1 + random() * 0.38) + ")";
      brush.lineWidth = 1 + random() * random() * 8;
      brush.beginPath();
      brush.moveTo(x, y);
      for (let step = 0; step < 10; step += 1) {
        heading += (random() - 0.5) * 0.9;
        x += Math.cos(heading) * width * length;
        y += Math.sin(heading) * height * length * 0.7;
        brush.lineTo(x, y);
      }
      brush.stroke();
    }
    // A thin film between the threads.
    const film = brush.createRadialGradient(middleX, middleY, 0, middleX, middleY, reach);
    film.addColorStop(0, "rgba(116,98,44,0.13)");
    film.addColorStop(1, "rgba(110,92,40,0)");
    brush.fillStyle = film;
    brush.fillRect(middleX - reach, middleY - reach, reach * 2, reach * 2);
  }
}

// Three long streaks of far sunset light side by side, the middle one the
// strongest: uneven across and along, soft at their edges, narrower and stronger
// toward the foot.
export function paintStreaks(brush, width, height) {
  const picture = brush.createImageData(width, height);
  const cell = width / 3;
  const strengths = [0.6, 1, 0.55];
  for (let row = 0; row < height; row += 1) {
    const along = row / (height - 1);
    const reach = 0.42 - 0.2 * along;
    for (let column = 0; column < width; column += 1) {
      const streak = Math.min(2, Math.floor(column / cell));
      const place = (column - streak * cell) / cell;
      const middle = 0.5 + (fractalNoise(along * 2.2, 5 + streak * 4, 31, 2) - 0.5) * 0.14;
      const across = Math.abs(place - middle) / reach;
      const uneven = 0.55 + fractalNoise(place * 4 + streak * 9, along * 1.6, 33, 3) * 0.9;
      const alpha = strengths[streak] * Math.pow(Math.max(0, 1 - across * across), 1.5) * (0.35 + 0.65 * along) * uneven * (1 - smoothStep(0.72, 1, along)) * smoothStep(0, 0.2, along);
      picture.data.set([255, 255, 255, Math.round(Math.min(1, alpha) * 255)], (row * width + column) * 4);
    }
  }
  brush.putImageData(picture, 0, 0);
}

// The light on the water, seen from above with the raft at the foot: a pale
// sheen under the glow at the right, brown murk in the middle and by the raft,
// cool green at the left. Clear where the water's own colour is right.
export function paintWaterLight(brush, width, height) {
  const picture = brush.createImageData(width, height);
  const inks = [[132, 148, 112], [54, 56, 30], [46, 68, 46]];
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const across = column / (width - 1);
      const near = row / (height - 1);
      const drift = (fractalNoise(across * 7, near * 11, 71, 3) - 0.5) * 0.3;
      const pale = Math.max(0, 1 - Math.hypot((across - 0.63 + near * 0.05) / 0.15, (near - 0.62) / 0.42) + drift) * 1.25;
      const brown = Math.max(0, 1 - Math.hypot((across - 0.5) / 0.17, (near - 0.8) / 0.42) + drift) * 0.95;
      const green = smoothStep(0.44, 0.2, across + drift * 0.3) * 0.6;
      const weights = [pale, brown, green];
      let total = 0.0001;
      const mixed = [0, 0, 0];
      for (let ink = 0; ink < 3; ink += 1) {
        total += weights[ink];
        for (let part = 0; part < 3; part += 1) {
          mixed[part] += inks[ink][part] * weights[ink];
        }
      }
      const edge = smoothStep(0, 0.15, across) * smoothStep(1, 0.85, across) * smoothStep(0, 0.2, near) * smoothStep(1, 0.94, near);
      picture.data.set([mixed[0] / total, mixed[1] / total, mixed[2] / total, Math.min(0.85, total) * edge * 255], (row * width + column) * 4);
    }
  }
  brush.putImageData(picture, 0, 0);
}

/* ------------------------------------------------------------------ */
/* Bedded rock                                                          */
/* ------------------------------------------------------------------ */

// How far a bed of the limestone stands out (0 to 1) at `along` metres and
// height `y`, and how deep in the joint between two beds that point is (0 to 1).
function bedAt(along, y, seed) {
  const level = y * 1.15 + (fractalNoise(along * 0.11, y * 0.2 + 9, seed, 2) - 0.5) * 2.6;
  const bed = Math.floor(level);
  const within = level - bed;
  const jut = fractalNoise(along * 0.34 + bed * 13.7, bed * 5.3, seed + 3, 3);
  const joint = 1 - smoothStep(0, 0.2, Math.min(within, 1 - within));
  return { jut, joint };
}

// The upright block of rock at `along` metres, for blocks about `width` wide:
// how far it stands out (0 to 1) and how deep in the cleft beside it that
// point is (0 to 1).
function blockAt(along, width, seed) {
  const place = along / width + (fractalNoise(along * 0.2, 2.5, seed, 2) - 0.5) * 0.8;
  const block = Math.floor(place);
  const within = place - block;
  const own = fractalNoise(block * 7.31 + 0.5, 1.7, seed + 1, 2);
  const next = fractalNoise(block * 7.31 + 7.81, 1.7, seed + 1, 2);
  const turned = smoothStep(0.86, 1, within);
  return { jut: own + (next - own) * turned, cleft: 1 - smoothStep(0, 0.13, Math.min(within, 1 - within)) };
}

// The long cliff: a wall of beds along `wall.path` (a list of [x, z, height of
// its top]), worn hollow above the water with a lip hanging over, a broken
// ledge at its foot and its top rounded back. Colours in its corners darken the
// hollows, the joints and the wet foot.
export function layeredWall(THREE, wall, columns, rows) {
  const line = new THREE.CatmullRomCurve3(wall.path.map(function toPoint(place) {
    return new THREE.Vector3(place[0], place[2], place[1]);
  }));
  const length = line.getLength();
  const positions = [];
  const colours = [];
  const indices = [];
  const spot = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const seed = wall.seed;
  for (let column = 0; column <= columns; column += 1) {
    const share = column / columns;
    line.getPointAt(share, spot);
    line.getTangentAt(share, heading);
    const flat = Math.hypot(heading.x, heading.z);
    const outX = -heading.z / flat;
    const outZ = heading.x / flat;
    const along = share * length;
    const top = spot.y * (0.86 + fractalNoise(along * 0.13, 4, seed, 3) * 0.3);
    const bulge = (fractalNoise(along * 0.075, 1.5, seed + 1, 2) - 0.5) * 5;
    // Great upright blocks, each standing out by its own amount, with smaller
    // ones on them and dark clefts between.
    const block = blockAt(along, 5.2, seed + 21);
    const chip = blockAt(along, 1.9, seed + 22);
    // Under the tongue at the left hardly any light gets in.
    const isShut = 0.12 + 0.88 * smoothStep(36, 60, along);
    const hollowDepth = 0.8 + fractalNoise(along * 0.1, 7.5, seed + 2, 2) * 2;
    for (let row = 0; row <= rows; row += 1) {
      const up = row / rows;
      // The last rows lie back over the top.
      const climb = Math.min(1, up / 0.86);
      const back = Math.max(0, (up - 0.86) / 0.14);
      const y = -1.4 + climb * (top + 1.4);
      const share01 = y / Math.max(top, 0.1);
      const hollow = smoothStep(0.06, 0.24, share01) * (1 - smoothStep(0.42, 0.66, share01));
      const bed = bedAt(along, y, seed);
      const ledge = (1 - smoothStep(0.02, 0.2, share01)) * (0.3 + 1.2 * fractalNoise(along * 0.21, 3.1, seed + 5, 2));
      const rough = (fractalNoise(along * 0.7 + 30, y * 0.8 + 30, seed + 8, 3) - 0.5) * 1.5;
      let out = bulge + block.jut * 3.4 + chip.jut * 0.9 - (block.cleft + chip.cleft * 0.4) * 0.8 + ledge - hollow * hollowDepth + bed.jut * 1.3 - bed.joint * 0.34 + rough * 0.7 + smoothStep(0.6, 0.95, share01) * 0.9;
      out -= back * 7 + smoothStep(0.88, 1, climb) * 1.3;
      positions.push(spot.x + outX * out, WATER_LEVEL + y + back * 0.5, spot.z + outZ * out);
      const stain = fractalNoise(along * 1.1, y * 0.12, seed + 11, 3);
      let light = 0.62 + stain * 0.7;
      light *= (1 - 0.4 * hollow) * (1 - 0.6 * block.cleft) * (1 - 0.35 * chip.cleft) * isShut;
      light *= 1 - 0.5 * bed.joint;
      light *= 0.5 + 0.5 * smoothStep(0, 1.1, y);
      light *= 1 - 0.6 * smoothStep(0.75, 1, share01) * (0.4 + stain);
      const green = 0.06 * hollow + 0.05 * (1 - smoothStep(0, 1.5, y));
      colours.push(light * (1 - green), light * (1 + green * 0.4), light * (1 - green * 2));
      if (row < rows && column < columns) {
        const first = column * (rows + 1) + row;
        const next = first + rows + 1;
        indices.push(first, next, first + 1, first + 1, next, next + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The height at `x` on a line through `points` (a list of [x, y], left to right).
function heightOn(points, x) {
  for (let index = 1; index < points.length; index += 1) {
    if (x <= points[index][0] || index === points.length - 1) {
      const from = points[index - 1];
      const to = points[index];
      const share = Math.min(1, Math.max(0, (x - from[0]) / (to[0] - from[0])));
      return from[1] + (to[1] - from[1]) * share;
    }
  }
  return points[0][1];
}

// A shelf of thin, broken beds seen from the lake, its right end snapped off in
// steps. `shelf`: { seed, z (its face), depth (how far it bellies out), top and
// foot (outlines, lists of [x, y] in metres over the water), dip (how much the
// beds fall to the right per metre), bed (thickness of one), steps (how far the
// end is broken back), shade (how light the stone is) }. `grid` is how many steps it has along and down.
export function brokenShelf(THREE, shelf, grid) {
  const [columns, rows] = grid;
  const left = shelf.top[0][0];
  const right = shelf.top[shelf.top.length - 1][0];
  const seed = shelf.seed;
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  for (let column = 0; column <= columns; column += 1) {
    const across = column / columns;
    const wantedX = left + (right - left) * across;
    // Notches in the outline: broken in blocks, not in waves.
    const block = Math.floor(wantedX / 1.7 + fractalNoise(wantedX, 7, seed, 2) * 1.5);
    const notch = (fractalNoise(block * 3.7, 2.2, seed + 1, 2) - 0.5) * 1.3 * shelf.bed / 0.5 + (fractalNoise(wantedX * 2.6, 4, seed + 2, 3) - 0.5) * 0.4;
    const foot = heightOn(shelf.foot, wantedX) + (fractalNoise(block * 5.1, 9.2, seed + 3, 2) - 0.5) * 0.8 * shelf.bed / 0.5;
    for (let row = 0; row <= rows; row += 1) {
      // The first rows come over the top from behind, the last go back under.
      const down = (row / rows - 0.08) / 0.8;
      const face = Math.min(1, Math.max(0, down));
      const over = Math.max(0, -down) * 10;
      const under = Math.max(0, down - 1) / 0.15;
      // The notches bite into the outline only, the beds run on behind them.
      let y = heightOn(shelf.top, wantedX) + (heightOn(shelf.foot, wantedX) - heightOn(shelf.top, wantedX)) * face;
      y += notch * (1 - smoothStep(0, 0.16, face)) + (foot - heightOn(shelf.foot, wantedX)) * smoothStep(0.8, 1, face);
      const level = (y + shelf.dip * wantedX) / shelf.bed + (fractalNoise(wantedX * 0.35, y * 0.3, seed + 4, 2) - 0.5) * 2.2;
      const bed = Math.floor(level);
      const within = level - bed;
      // Every bed is broken off in its own places along its length.
      const piece = Math.floor(wantedX / (1.1 + fractalNoise(bed * 9.1, 3.3, seed + 5, 1) * 2.4) + bed * 0.37);
      const jut = fractalNoise(piece * 4.3 + bed * 1.9, bed * 6.1, seed + 6, 2);
      const joint = 1 - smoothStep(0, 0.26, Math.min(within, 1 - within));
      const coarse = Math.floor(level / 2.3);
      const end = right - shelf.steps * Math.pow(fractalNoise(coarse * 8.7, 5.5, seed + 7, 1), 0.8) - 0.3 * fractalNoise(bed * 5.7, 1.5, seed + 8, 1) - shelf.steps * 0.5 * (1 - smoothStep(0.05, 0.4, face));
      const past = Math.max(0, wantedX - end);
      const x = wantedX - past;
      const fine = fractalNoise(wantedX * 1.1 + 60, y * 2.2 + 60, seed + 9, 3) - 0.5;
      const broad = fractalNoise(wantedX * 0.3 + 90, y * 0.5 + 90, seed + 10, 2) - 0.5;
      const belly = Math.pow(Math.max(0, Math.sin(Math.PI * (0.12 + 0.76 * face))), 0.6);
      let deep = belly * shelf.depth + (jut - 0.5) * 0.8 - joint * 0.12 + fine * 0.55 + broad * 1.6;
      deep -= past * 2.2 + over * 5 + under * 7;
      y += over * 0.02 + under * 0.5 - Math.min(past, 1) * 0.12;
      positions.push(x + fine * 0.25, WATER_LEVEL + y, shelf.z + deep);
      // As seen from the raft, so faces turned away from us are not drawn out.
      uvs.push((x - deep * 0.65) / 10, y / 10);
      const stain = fractalNoise(wantedX * 0.6 + 20, y * 1.3 + 20, seed + 12, 3);
      let light = (0.7 + fine * 0.7 + (jut - 0.5) * 0.4 + (stain - 0.5) * 0.6 + 0.35 * (1 - smoothStep(0, 0.35, face))) * shelf.shade;
      // Some joints are open cracks, others have closed up.
      light *= 1 - 0.75 * joint * smoothStep(0.4, 0.62, fractalNoise(wantedX * 0.5 + bed * 3.3, bed * 2.7, seed + 13, 2));
      light *= 1 - 0.55 * smoothStep(0.62, 1, face + (stain - 0.5) * 0.4);
      light *= 1 - 0.85 * smoothStep(0, 0.4, under);
      light *= 1 - 0.45 * smoothStep(0.05, 0.6, past);
      light = Math.max(0.05, light);
      // Brown and olive stains.
      const brown = 0.1 * smoothStep(0.55, 0.75, stain);
      const olive = 0.12 * smoothStep(0.5, 0.3, stain);
      colours.push(light * (1 + brown - olive * 0.6), light * (1 - brown * 0.3), light * (0.95 - brown - olive));
      if (row < rows && column < columns) {
        const first = column * (rows + 1) + row;
        const next = first + rows + 1;
        indices.push(first, first + 1, next, first + 1, next + 1, next);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The thicket                                                          */
/* ------------------------------------------------------------------ */

// A thicket seen from the lake, `rows.length` layers of it one above the other
// in the picture: a solid, lumpy mass with twigs and a few flat crowns breaking
// its top edge, thinning out at its foot into hanging strands. Each of `rows`:
// { seed, top and foot (outlines, lists of [metres along, height]), crowns (a
// list of [metres along, height over the mass]), inks }. `size`: { length,
// height } in metres of one layer.
export function paintThicket(brush, width, height, rows, size) {
  const tall = height / rows.length;
  const perX = width / size.length;
  const perY = tall / size.height;
  for (let layer = 0; layer < rows.length; layer += 1) {
    const row = rows[layer];
    const random = seededRandom(row.seed);
    const ground = tall * (layer + 1);
    brush.save();
    brush.beginPath();
    brush.rect(0, tall * layer + 2, width, tall - 4);
    brush.clip();
    // One soft-edged dab of leaves at a place in metres.
    function dab(along, y, reach, ink, strength) {
      brush.globalAlpha = strength;
      brush.fillStyle = ink;
      brush.beginPath();
      brush.ellipse(along * perX, ground - y * perY, reach * perX * 1.6, reach * perY * 0.5, (random() - 0.5) * 1.3, 0, FULL_TURN);
      brush.fill();
    }
    // How high the mass stands: great lumps with small ones on them.
    function topAt(along) {
      return heightOn(row.top, along) - 0.4 + (fractalNoise(along * 0.33, 1, row.seed + 1, 2) - 0.4) * 2.2 + (fractalNoise(along * 1.7, 4, row.seed + 4, 3) - 0.5) * 1.5;
    }
    for (let along = 0; along < size.length; along += 0.22) {
      const top = topAt(along);
      const foot = heightOn(row.foot, along) + (fractalNoise(along * 0.8, 5, row.seed + 2, 2) - 0.5) * 1.6;
      if (top - foot < 0.3) {
        continue;
      }
      // The body, soft at its foot.
      const blend = brush.createLinearGradient(0, ground - top * perY, 0, ground - foot * perY);
      blend.addColorStop(0, row.inks[0]);
      blend.addColorStop(0.72, row.inks[0]);
      blend.addColorStop(1, "rgba(20,23,11,0)");
      brush.globalAlpha = 1;
      brush.fillStyle = blend;
      brush.fillRect(along * perX, ground - top * perY, 0.24 * perX + 1, (top - foot) * perY);
      for (let leaf = 0; leaf < 7; leaf += 1) {
        dab(along + random(), top + (random() * 0.9 - 0.5), 0.1 + random() * 0.34, row.inks[0], 0.55 + random() * 0.4);
      }
      for (let leaf = 0; leaf < 14; leaf += 1) {
        const share = random();
        const ink = row.inks[Math.floor(random() * row.inks.length)];
        dab(along + random(), top - share * share * (top - foot) * 0.8, 0.05 + random() * 0.2, ink, (0.12 + random() * 0.3) * (1 - share * 0.6));
      }
      if (random() < 0.4) {
        brush.globalAlpha = 0.35 + random() * 0.4;
        brush.fillStyle = row.inks[1];
        brush.fillRect(along * perX, ground - (foot + 1.4) * perY, 1 + random() * 2.5, (1 + random() * 2) * perY);
      }
      // Twigs that break the edge.
      if (random() < 0.22) {
        brush.globalAlpha = 0.6;
        brush.strokeStyle = row.inks[0];
        brush.lineWidth = 0.8 + random() * 1.6;
        brush.beginPath();
        brush.moveTo(along * perX, ground - top * perY);
        const reach = (random() - 0.5) * 1.4;
        const rise = 0.4 + random() * 1.0;
        brush.quadraticCurveTo((along + reach * 0.2) * perX, ground - (top + rise * 0.7) * perY, (along + reach) * perX, ground - (top + rise) * perY);
        brush.stroke();
        for (let leaf = 0; leaf < 9; leaf += 1) {
          dab(along + reach * 0.7 + (random() - 0.5) * 1.4, top + rise * (0.35 + random() * 0.6), 0.05 + random() * 0.12, row.inks[0], 0.6);
        }
      }
    }
    for (const crown of row.crowns) {
      const base = topAt(crown[0]);
      brush.globalAlpha = 0.95;
      brush.strokeStyle = row.inks[0];
      brush.lineWidth = 0.22 * perX;
      brush.beginPath();
      brush.moveTo(crown[0] * perX, ground - (base - 1) * perY);
      brush.quadraticCurveTo((crown[0] - 0.4) * perX, ground - (base + crown[1] * 0.5) * perY, (crown[0] + 0.5) * perX, ground - (base + crown[1]) * perY);
      brush.stroke();
      for (let leaf = 0; leaf < 190; leaf += 1) {
        const out = (random() + random() - 1) * 2.6;
        const shelf = Math.floor(random() * 3) * 0.42;
        dab(crown[0] + 0.4 + out * (0.7 + shelf * 0.4), base + crown[1] - shelf + (random() - 0.5) * 0.22 - Math.abs(out) * 0.12, 0.1 + random() * 0.24, row.inks[0], 0.5 + random() * 0.4);
      }
    }
    brush.restore();
  }
  brush.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Plants                                                               */
/* ------------------------------------------------------------------ */

// A handful of lily pads lying on the water: round leaves with a notch, some
// over others, a few with an edge turned up. White; each mat is tinted, and the
// leaves differ in brightness and in how brown they are.
export function lilyMat(THREE, random, padCount, sides) {
  const positions = [];
  const colours = [];
  const indices = [];
  for (let pad = 0; pad < padCount; pad += 1) {
    const away = Math.sqrt(random()) * 1.15;
    const around = random() * FULL_TURN;
    const middleX = Math.cos(around) * away;
    const middleZ = Math.sin(around) * away;
    const radius = 0.15 + random() * 0.17;
    const turn = random() * FULL_TURN;
    const tiltX = (random() - 0.5) * 0.12;
    const tiltZ = (random() - 0.5) * 0.12;
    const height = 0.02 + pad * 0.004;
    let tint = [0.85 + random() * 0.3, 0.87 + random() * 0.3, 0.8 + random() * 0.3];
    if (random() < 0.12) {
      tint = [0.95, 0.68, 0.5];
    }
    const isCurled = random() < 0.22;
    const first = positions.length / 3;
    positions.push(middleX, height, middleZ);
    colours.push(tint[0] * 0.75, tint[1] * 0.75, tint[2] * 0.75);
    for (let side = 0; side <= sides; side += 1) {
      const angle = turn + 0.2 + (side / sides) * (FULL_TURN - 0.4);
      const offsetX = Math.cos(angle) * radius;
      const offsetZ = Math.sin(angle) * radius;
      let lift = offsetX * tiltX + offsetZ * tiltZ;
      if (isCurled && side < sides * 0.4) {
        lift += 0.06;
      }
      positions.push(middleX + offsetX, height + lift, middleZ + offsetZ);
      colours.push(tint[0], tint[1], tint[2]);
      if (side < sides) {
        indices.push(first, first + side + 2, first + side + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The raft's own shape here                                            */
/* ------------------------------------------------------------------ */

// The planks fan out from here (z, x being 0), and how far out the raft's inner
// edge lies at each angle from straight back: one C whose arms sweep forward.
const FAN_MIDDLE = -10.4;
const INNER_EDGE = [[0, 6.12], [8, 6.12], [15, 6.02], [22, 5.75], [31, 5.3], [43, 4.85], [56, 4.75]];
const ARM_ANGLE = 56;
const PLANK_STRIPS = 8;

// The point `reach` metres from the fan's middle at `degrees`, as [x, z].
function onFan(degrees, reach) {
  const angle = degrees / 360 * FULL_TURN;
  return [Math.sin(angle) * reach, FAN_MIDDLE + Math.cos(angle) * reach];
}

// Eight weathered boards side by side, the grain running up the picture: silver
// grey, each of its own brightness, with broken, wandering grain, knots, long
// splits, dirt and yellow-green moss. Repeats up and down.
export function paintGreyPlanks(brush, width, height) {
  const random = seededRandom(619);
  const strip = width / PLANK_STRIPS;
  const colours = ["#a3a896", "#8a8d7a", "#b2b8a8", "#7d7f6c", "#999b84", "#aab19f", "#8f8b74", "#a0a593"];
  // Draws at a height and at its copies over the ends, so the picture repeats.
  function twice(y, reach, draw) {
    draw(y);
    if (y + reach > height) {
      draw(y - height);
    }
    if (y - reach < 0) {
      draw(y + height);
    }
  }
  for (let plank = 0; plank < PLANK_STRIPS; plank += 1) {
    const left = plank * strip;
    brush.save();
    brush.beginPath();
    brush.rect(left, 0, strip, height);
    brush.clip();
    brush.fillStyle = colours[plank];
    brush.fillRect(left, 0, strip, height);
    // Broad worn and dirty places.
    for (let patch = 0; patch < 40; patch += 1) {
      const reach = strip * (0.25 + random() * 0.8);
      const x = left + random() * strip;
      const ink = ["58,54,40,", "206,212,198,", "84,80,58,", "70,74,52,"][patch % 4];
      const strength = 0.08 + random() * 0.24;
      const stretch = 1.5 + random() * 3;
      twice(random() * height, reach * stretch, function wash(y) {
        brush.save();
        brush.translate(x, y);
        brush.scale(1, stretch);
        const blend = brush.createRadialGradient(0, 0, 0, 0, 0, reach);
        blend.addColorStop(0, "rgba(" + ink + strength + ")");
        blend.addColorStop(1, "rgba(" + ink + "0)");
        brush.fillStyle = blend;
        brush.fillRect(-reach, -reach, reach * 2, reach * 2);
        brush.restore();
      });
    }
    // Grain: short, bent, broken lines, faint.
    const sway = 5 + random() * 9;
    const turn = random() * FULL_TURN;
    for (let grain = 0; grain < 1300; grain += 1) {
      const x = left + random() * strip;
      const length = height * (0.015 + random() * random() * 0.16);
      let ink = "rgba(48,42,28," + (0.1 + random() * 0.36) + ")";
      if (random() < 0.4) {
        ink = "rgba(220,224,206," + (0.05 + random() * 0.2) + ")";
      }
      const thickness = 0.5 + random() * random() * 2.2;
      const wander = (random() - 0.5) * 7;
      twice(random() * height, length, function line(y) {
        brush.strokeStyle = ink;
        brush.lineWidth = thickness;
        brush.beginPath();
        for (let step = 0; step <= 6; step += 1) {
          const lineY = y + length * step / 6;
          const bend = Math.sin(lineY / height * FULL_TURN * 2 + turn) * sway + Math.sin(step * 1.3 + wander) * 1.6;
          brush.lineTo(x + bend + wander * step / 6, lineY);
        }
        brush.stroke();
      });
    }
    // Long splits.
    for (let split = 0; split < 5; split += 1) {
      const x = left + strip * (0.12 + random() * 0.76);
      const length = height * (0.05 + random() * 0.2);
      const thickness = 1 + random() * 2;
      twice(random() * height, length, function crack(y) {
        brush.fillStyle = "rgba(24,22,14,0.72)";
        brush.beginPath();
        brush.moveTo(x, y);
        brush.quadraticCurveTo(x + thickness * 2, y + length * 0.4, x + (random() - 0.5) * 9, y + length);
        brush.quadraticCurveTo(x - thickness, y + length * 0.5, x, y);
        brush.fill();
      });
    }
    for (let knot = 0; knot < 1; knot += 1) {
      const x = left + strip * (0.2 + random() * 0.6);
      const y = height * (0.1 + random() * 0.8);
      const size = 3 + random() * 6;
      brush.fillStyle = "rgba(44,36,22,0.4)";
      brush.beginPath();
      brush.ellipse(x, y, size * 0.8, size * 1.5, 0, 0, FULL_TURN);
      brush.fill();
    }
    // Moss, in specks that gather in patches.
    for (let patch = 0; patch < 7; patch += 1) {
      const middleX = left + random() * strip;
      const middleY = height * (0.08 + random() * 0.84);
      const reach = strip * (0.15 + random() * 0.55);
      for (let speck = 0; speck < 150; speck += 1) {
        const angle = random() * FULL_TURN;
        const out = random() * reach;
        brush.fillStyle = ["rgba(112,116,46,", "rgba(134,132,58,", "rgba(76,86,38,"][speck % 3] + (0.1 + random() * 0.34) + ")";
        brush.beginPath();
        brush.ellipse(middleX + Math.cos(angle) * out, middleY + Math.sin(angle) * out * 2.6, 1 + random() * 3.5, 2 + random() * 7, 0, 0, FULL_TURN);
        brush.fill();
      }
    }
    // Worn dark edges, uneven.
    for (let y = 0; y < height; y += 6) {
      brush.fillStyle = "rgba(20,18,11,0.6)";
      const bite = 1.5 + fractalNoise(plank * 9 + 3, y * 0.03, 77, 2) * 5;
      brush.fillRect(left, y, bite, 6);
      brush.fillRect(left + strip - bite, y, bite, 6);
    }
    brush.restore();
  }
}

// The raft's boards as one shape: each runs out from the fan's middle, ragged
// and split at its inner end, no two of one brightness.
export function raftBoards(THREE) {
  const random = seededRandom(431);
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  const acrossCount = 4;
  const alongCount = 7;
  // One board: a bent strip of small squares with sides hanging from it.
  function addBoard(degrees, turn, inner, outer, innerWidth, outerWidth, lift) {
    const start = onFan(degrees, inner);
    const direction = [Math.sin((degrees + turn) / 360 * FULL_TURN), Math.cos((degrees + turn) / 360 * FULL_TURN)];
    const side = [direction[1], -direction[0]];
    const strip = Math.floor(random() * PLANK_STRIPS);
    const isFlipped = random() < 0.5;
    const from = random();
    const length = outer - inner;
    const bright = 0.62 + random() * 0.66;
    const isLeft = degrees < -6;
    const tilt = (random() - 0.5) * 0.014;
    const bites = [];
    for (let across = 0; across <= acrossCount; across += 1) {
      bites.push((random() - 0.5) * 0.12);
    }
    const first = positions.length / 3;
    // Rows of top points, then the same rows let down for the sides.
    for (const isSide of [false, true]) {
      for (let along = 0; along <= alongCount; along += 1) {
        for (let across = 0; across <= acrossCount; across += 1) {
          const share = along / alongCount;
          let reach = share * length;
          if (along === 0) {
            reach += bites[across];
          }
          if (along === alongCount) {
            reach -= bites[across];
          }
          const width = innerWidth + (outerWidth - innerWidth) * share;
          const wobble = (fractalNoise(share * 5 + degrees, across, 47, 2) - 0.5) * 0.014;
          const out = (across / acrossCount - 0.5) * width + wobble;
          const x = start[0] + direction[0] * reach + side[0] * out;
          const z = start[1] + direction[1] * reach + side[1] * out;
          let y = lift + tilt * (across - acrossCount / 2);
          let shade = bright;
          if (isSide) {
            y -= 0.07;
            shade *= 0.3;
          }
          // Damp, mossy places run across several boards; the left is mossier.
          const moss = fractalNoise(x * 0.5 + 40, z * 0.5 + 40, 53, 3);
          let green = smoothStep(0.5, 0.75, moss) * 0.5;
          if (isLeft) {
            green = 0.25 + smoothStep(0.36, 0.7, moss) * 0.65;
            shade *= 0.88;
          }
          shade *= 0.72 + 0.56 * fractalNoise(x * 0.9 + 70, z * 0.9 + 70, 57, 2);
          if (Math.abs(degrees) > 44) {
            green = Math.max(green, 0.55);
            shade *= 0.86;
          }
          positions.push(x, y, z);
          colours.push(shade * (1 - 0.14 * green), shade * (1 - 0.2 * green), shade * (1 - 0.56 * green));
          let place = across / acrossCount;
          if (isFlipped) {
            place = 1 - place;
          }
          uvs.push((strip + 0.02 + place * 0.96) / PLANK_STRIPS, from + reach / 6);
        }
      }
    }
    const row = acrossCount + 1;
    const low = row * (alongCount + 1);
    for (let along = 0; along < alongCount; along += 1) {
      for (let across = 0; across < acrossCount; across += 1) {
        const corner = first + along * row + across;
        indices.push(corner, corner + row, corner + 1, corner + 1, corner + row, corner + row + 1);
      }
      for (const edge of [0, acrossCount]) {
        const corner = first + along * row + edge;
        indices.push(corner, corner + low, corner + row, corner + row, corner + low, corner + row + low);
      }
    }
    for (let across = 0; across < acrossCount; across += 1) {
      const corner = first + across;
      indices.push(corner, corner + 1, corner + low, corner + 1, corner + low + 1, corner + low);
    }
  }
  let degrees = -ARM_ANGLE;
  while (degrees < ARM_ANGLE) {
    const step = 1.9 + random() * 1.5;
    const middle = degrees + step / 2;
    const inner = heightOn(INNER_EDGE, Math.abs(middle));
    const arm = smoothStep(36, 52, Math.abs(middle));
    // The arms' boards are long and ragged, the middle ones run on behind us.
    const outer = 13 + (inner + 3.7 - 13) * arm + (random() - 0.5) * (0.3 + arm * 1.1);
    const wide = step / 360 * FULL_TURN * (0.93 + random() * 0.1);
    addBoard(middle, (random() - 0.5) * 1.6, inner + (random() - 0.5) * 0.24, outer, wide * inner * 1.02, wide * outer * 0.95, -0.045 + random() * 0.03);
    degrees += step;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Pale blue-grey metal with rust and dirt, for the corrugated sheets.
export function paintSheetMetal(brush, width, height) {
  const random = seededRandom(83);
  brush.fillStyle = "#b4c1b9";
  brush.fillRect(0, 0, width, height);
  for (let patch = 0; patch < 260; patch += 1) {
    const reach = 3 + random() * random() * 40;
    const x = random() * width;
    const y = random() * height;
    const ink = ["112,122,112,", "222,232,224,", "88,90,74,", "148,98,58,"][Math.floor(random() * 3.35)];
    const blend = brush.createRadialGradient(x, y, 0, x, y, reach);
    blend.addColorStop(0, "rgba(" + ink + (0.12 + random() * 0.3) + ")");
    blend.addColorStop(1, "rgba(" + ink + "0)");
    brush.fillStyle = blend;
    brush.fillRect(x - reach, y - reach, reach * 2, reach * 2);
  }
  for (let scratch = 0; scratch < 160; scratch += 1) {
    brush.fillStyle = "rgba(60,62,50," + (0.08 + random() * 0.25) + ")";
    brush.fillRect(random() * width, random() * height, 0.8 + random() * 1.4, 6 + random() * 50);
  }
}

// Corrugated metal sheets lying on the boards, their ridges running along them.
// Each of `sheets`: { x, z (its middle), wide, long, turn (degrees), ridges }.
export function metalSheets(THREE, sheets) {
  const random = seededRandom(87);
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  const alongCount = 5;
  for (const sheet of sheets) {
    const angle = sheet.turn / 360 * FULL_TURN;
    const acrossCount = sheet.ridges * 4;
    const first = positions.length / 3;
    const bites = [];
    for (let across = 0; across <= acrossCount; across += 1) {
      bites.push((fractalNoise(across * 0.4, sheet.x, 61, 2) - 0.5) * 0.3);
    }
    for (let along = 0; along <= alongCount; along += 1) {
      for (let across = 0; across <= acrossCount; across += 1) {
        const out = (across / acrossCount - 0.5) * sheet.wide;
        let reach = (along / alongCount - 0.5) * sheet.long;
        // One end is torn.
        if (along === alongCount) {
          reach += bites[across];
        }
        const wave = Math.sin(across / 4 * FULL_TURN);
        positions.push(sheet.x + Math.cos(angle) * out + Math.sin(angle) * reach, 0.012 + wave * 0.014 + along * 0.003, sheet.z - Math.sin(angle) * out + Math.cos(angle) * reach);
        const shade = (0.8 + wave * 0.24) * (0.9 + random() * 0.14);
        colours.push(shade, shade, shade);
        uvs.push(0.5 + out * 0.5, 0.5 + reach * 0.4);
        if (along < alongCount && across < acrossCount) {
          const corner = first + along * (acrossCount + 1) + across;
          indices.push(corner, corner + acrossCount + 1, corner + 1, corner + 1, corner + acrossCount + 1, corner + acrossCount + 2);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Gives every corner of `geometry` the colour `paintAt(x, y, z)` returns (a
// THREE.Color), in its own space.
function colourCorners(THREE, geometry, paintAt) {
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const paint = paintAt(position.getX(index), position.getY(index), position.getZ(index));
    colours.set([paint.r, paint.g, paint.b], index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// What carries the raft and lies on it here: long grey drums bound with rope,
// logs whose ends show under the edge, and two low tan chairs on the arms.
export function raftFittings(THREE, segments) {
  const parts = [];
  const metal = new THREE.Color("#d2d0c6");
  const rope = new THREE.Color("#3b3a2a");
  const wood = new THREE.Color("#5b4d34");
  const cut = new THREE.Color("#a3916a");
  const cloth = new THREE.Color("#e6c39a");
  const frame = new THREE.Color("#55503f");
  // Lays a cylinder made round the y axis down at a place, `degrees` round.
  function lay(shape, x, y, z, degrees) {
    shape.rotateX(Math.PI / 2);
    shape.rotateY(degrees / 360 * FULL_TURN);
    shape.translate(x, y, z);
    parts.push(shape);
  }
  // Drums: x, z, degrees (0 points at the lake), length.
  for (const place of [[-6.2, -7.1, 78, 1.7], [-4.35, -7.45, 74, 1.5], [-3.75, -6.95, 20, 1.2], [-3.2, -5.9, 35, 1.2], [4.0, -7.0, -20, 1.2], [4.9, -7.75, -76, 1.5], [6.6, -7.0, -66, 1.6]]) {
    const length = place[3];
    const drum = new THREE.CylinderGeometry(0.27, 0.27, length, segments, 14);
    const position = drum.getAttribute("position");
    for (let index = 0; index < position.count; index += 1) {
      // Rounded shoulders.
      const end = Math.abs(position.getY(index)) / (length / 2);
      const thin = 1 - 0.4 * smoothStep(0.8, 1, end);
      position.setX(index, position.getX(index) * thin);
      position.setZ(index, position.getZ(index) * thin);
    }
    drum.computeVertexNormals();
    colourCorners(THREE, drum, function paintAt(x, y) {
      if (Math.abs(Math.abs(y) / length - 0.29) < 0.03) {
        return rope;
      }
      return metal;
    });
    lay(drum, place[0], -0.2, place[1], place[2]);
  }
  for (const place of [[-14, 6.0], [-1, 6.0], [9, 6.0], [26, 5.5], [-27, 5.4], [38, 5.0], [-46, 4.7]]) {
    const spot = onFan(place[0], place[1] + 0.35);
    const log = colourCorners(THREE, new THREE.CylinderGeometry(0.13, 0.14, 1.1, segments, 1), function paintAt(x, y) {
      if (y < 0) {
        return cut;
      }
      return wood;
    });
    lay(log, spot[0], -0.22, spot[1], place[0]);
  }
  // A box of one colour: middle, size and tilt round x.
  function box(middle, size, tilt, paint) {
    const piece = new THREE.BoxGeometry(size[0], size[1], size[2]);
    piece.rotateX(tilt);
    piece.translate(middle[0], middle[1], middle[2]);
    return colourCorners(THREE, piece, function paintAt() {
      return paint;
    });
  }
  for (const chair of [[-5.1, -4.7, 60], [5.3, -4.6, -62]]) {
    const pieces = [box([0, 0.25, 0.05], [0.5, 0.025, 0.55], 0.1, cloth), box([0, 0.38, -0.36], [0.5, 0.025, 0.46], 0.75, cloth)];
    for (const side of [-0.25, 0.25]) {
      pieces.push(box([side, 0.14, 0.05], [0.025, 0.025, 0.62], 0.42, frame), box([side, 0.14, 0], [0.025, 0.025, 0.62], -0.42, frame));
    }
    for (const piece of pieces) {
      piece.rotateY(chair[2] / 360 * FULL_TURN);
      piece.translate(chair[0], 0, chair[1]);
      parts.push(piece);
    }
  }
  return parts;
}

// Scales for the carp streamers (uv.x is metres from the pole, uv.y round the
// body): rows of dark arcs on white. The ribbons' own strip stays nearly plain.
export function paintScales(brush, width, height) {
  brush.fillStyle = "#ffffff";
  brush.fillRect(0, 0, width, height);
  const step = width / 14;
  for (let row = 0; row < 8; row += 1) {
    for (let column = -1; column < 15; column += 1) {
      const x = (column + (row % 2) * 0.5) * step;
      const y = (row + 0.5) * height / 8;
      brush.strokeStyle = "rgba(20,20,26,0.5)";
      brush.lineWidth = step * 0.2;
      brush.beginPath();
      brush.ellipse(x, y, step * 0.55, height / 13, 0, -1.4, 1.4);
      brush.stroke();
    }
  }
}

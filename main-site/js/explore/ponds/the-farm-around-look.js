// Explore: what everything round the Farm's lake is painted with: the tiling
// surfaces, the leaves and boughs, the air between here and the mountains, and
// the materials that put them together.
//
// Far off, colours are written as they should look on the screen, in the same
// way as the pond's own pictures (js/fishing/scene-paintings.js).

import { shownCode } from "../../fishing/scene-paintings.js";
import { countFor } from "../../fishing/scene-parts.js";
import { makeNoiseTile, noiseAt } from "../../fishing/scene-rock-paint.js";
import { smoothStep } from "../../fishing/scene-terrain.js";

// The farmhouse's roof, which bearings and distances are measured from.
export const HOUSE = { x: -27, z: 32 };
// Where the barn stands.
export const BARN = { x: -73.5, z: 36.5 };

// Its hall, and the lean-to beside it with its open deck at the front end.
export const HALL = { halfLong: 12.5, halfWide: 8.5, eave: 9, ridge: 14 };
export const DECK = { fromX: 3.5, toX: 12.5, nearZ: 8.5, farZ: 15.5, first: 3.7, second: 6.6 };
// Where the sun stands, as the pond's own light has it: high up, inland and on the
// farmhouse's side, so that the faces toward the lake lie in shade.
export const SUN_WAY = [0.45, 0.77, 0.45];

// The surfaces of the two kinds of made things. The first kind is wood, sheet
// iron, bricks under old plaster, roof tiles and grey plaster, the second rock,
// painted steel, brick, rust and cloth. GLOW is in both: a look with it shines in
// its own colour.
export const PLANK = 0;
export const SHEET = 1;
export const STONE = 2;
export const SHINGLE = 3;
export const PLASTER = 4;
export const ROCK = 0;
export const STEEL = 1;
export const BRICK = 2;
export const RUST = 3;
export const CLOTH = 4;
export const GLOW = 5;

// A look for makePile: which surface, metres one picture covers, colour shares,
// and how much moss grows on what faces up, 0 to 1.
export function lookOf(surface, tile, colour, moss = 0, isTurned = false) {
  return { surface: surface + moss * 0.4, tile, colour, isTurned };
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */

// Fills a square canvas point by point. colourAt(across, down) gets places from
// 0 to 256 and gives [red, green, blue], 0 to 255.
function fillPoints(pen, size, colourAt) {
  const image = pen.createImageData(size, size);
  const step = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const colour = colourAt(column * step, row * step);
      const spot = (row * size + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
}

// Mixes two colours of three parts.
function mixed(first, second, share) {
  return [first[0] + (second[0] - first[0]) * share, first[1] + (second[1] - first[1]) * share, first[2] + (second[2] - first[2]) * share];
}

// The same colour, lighter or darker.
function lit(colour, light) {
  return [colour[0] * light, colour[1] * light, colour[2] * light];
}

// Old grey boards that run up the picture, eight side by side.
function paintPlanks(pen, size, tile) {
  fillPoints(pen, size, function boardAt(across, down) {
    const board = Math.floor(across / 32);
    const inside = (across % 32) / 32;
    const grain = noiseAt(tile, across * 11 + board * 37, down * 1);
    const broad = noiseAt(tile, across * 2 + board * 61, down + board * 90);
    let light = (0.6 + 0.42 * grain + 0.3 * (broad - 0.5)) * (0.86 + 0.28 * noiseAt(tile, board * 47 + 3, 11));
    const edge = Math.min(inside, 1 - inside);
    light = light * (0.24 + 0.76 * smoothStep(0.008, 0.055, edge));
    const jointed = Math.abs(((down + board * 97) % 256) - 128);
    light = light * (0.4 + 0.6 * smoothStep(0.5, 2.4, jointed));
    return lit(mixed([164, 146, 124], [126, 112, 88], broad), light);
  });
}

// Corrugated iron, its waves running up the picture, eaten by rust.
function paintSheetIron(pen, size, tile) {
  fillPoints(pen, size, function sheetAt(across, down) {
    const wave = 0.5 + 0.5 * Math.cos((across / 256) * Math.PI * 2 * 14);
    const eaten = noiseAt(tile, across + 30, down * 1 + 10);
    const fine = noiseAt(tile, across * 9 + 7, down * 4 + 80);
    const run = noiseAt(tile, across * 6 + 120, down * 1 + 60);
    const old = smoothStep(0.3, 0.66, eaten * 0.62 + run * 0.38);
    let colour = mixed([184, 128, 92], [124, 84, 64], old);
    colour = mixed(colour, [150, 140, 128], 0.6 * smoothStep(0.64, 0.8, noiseAt(tile, across + 150, down + 200) * 0.7 + fine * 0.3));
    let light = (0.52 + 0.54 * wave) * (0.76 + 0.44 * fine);
    if (down % 128 < 3) {
      light = light * 0.55;
    }
    return lit(colour, light);
  });
}

// Old walls of small bricks, red and grey brown, with remains of pale plaster.
function paintMasonry(pen, size, tile) {
  fillPoints(pen, size, function wallAt(across, down) {
    const row = Math.floor(down / 5.12);
    const shift = (row % 2) * 6.4;
    const along = (across + shift) % 12.8;
    const upright = down % 5.12;
    const joint = Math.min(along, 12.8 - along, upright, 5.12 - upright);
    const block = noiseAt(tile, Math.floor(((across + shift) % 256) / 12.8) * 53 + row * 31, row * 71);
    const fine = noiseAt(tile, across * 3 + 70, down * 3 + 40);
    const brick = lit(mixed([142, 100, 84], [112, 98, 88], block), (0.62 + 0.5 * fine) * (0.55 + 0.45 * smoothStep(0.2, 0.9, joint)));
    const plaster = lit(mixed([130, 125, 108], [108, 106, 92], noiseAt(tile, across + 90, down + 20)), 0.76 + 0.36 * fine);
    const covered = smoothStep(0.47, 0.52, noiseAt(tile, across + 11, down + 77) + 0.2 * (fine - 0.5));
    return lit(mixed(brick, plaster, covered), 0.7 + 0.5 * noiseAt(tile, across * 2 + 200, down + 9));
  });
}

// Grey plaster with long cracks, damp that has run down it and a few places where
// it came off the bricks.
function paintPlaster(pen, size, tile) {
  fillPoints(pen, size, function wallAt(across, down) {
    const row = Math.floor(down / 8);
    const along = (across + (row % 2) * 8) % 16;
    const joint = Math.min(along, 16 - along, down % 8, 8 - (down % 8));
    const fine = noiseAt(tile, across * 5 + 20, down * 5 + 90);
    const broad = noiseAt(tile, across + 130, down + 60);
    const run = noiseAt(tile, across * 5 + 11, down * 1 + 140);
    let colour = mixed([176, 172, 160], [134, 136, 126], broad);
    colour = mixed(colour, [98, 102, 88], 0.55 * smoothStep(0.5, 0.78, run));
    let light = 0.8 + 0.3 * fine;
    const crack = Math.abs(noiseAt(tile, across + 31 + 20 * broad, down + 9) - 0.5);
    const small = Math.abs(noiseAt(tile, across * 3 + 77, down * 3 + 5) - 0.5);
    light = light * (0.46 + 0.54 * smoothStep(0, 0.006, crack)) * (0.8 + 0.2 * smoothStep(0, 0.02, small));
    const bare = noiseAt(tile, across + 60, down + 190) + 0.12 * (fine - 0.5);
    const isBare = smoothStep(0.665, 0.68, bare);
    // The plaster's broken edge is pale.
    light = light * (1 + 0.24 * smoothStep(0.63, 0.66, bare));
    const brick = lit(mixed([150, 102, 84], [112, 88, 78], noiseAt(tile, row * 37, Math.floor((across + (row % 2) * 8) / 16) * 59)), (0.5 + 0.5 * smoothStep(0.3, 1.4, joint)) * (0.66 + 0.5 * fine));
    return mixed(lit(colour, light), brick, isBare);
  });
}

// Curved clay tiles in rows: red, brown and faded ones, each hanging over the next.
function paintShingles(pen, size, tile) {
  fillPoints(pen, size, function tileAt(across, down) {
    const row = Math.floor(down / 32);
    const piece = Math.floor(across / 16);
    const inside = (across % 16) / 16;
    const drop = (down % 32) / 32;
    const tone = noiseAt(tile, piece * 67 + row * 29, row * 83 + piece * 13);
    const fine = noiseAt(tile, across * 6, down * 6);
    // Round over the middle, dark in the gutter between two.
    const round = Math.sin(inside * Math.PI);
    let light = (0.34 + 0.72 * Math.pow(Math.max(round, 0), 0.7)) * (0.72 + 0.5 * tone) * (0.82 + 0.32 * fine);
    const lip = 0.8 + 0.16 * round + 0.05 * (tone - 0.5);
    light = light * (0.36 + 0.64 * smoothStep(0.03, 0, drop - lip)) * (0.86 + 0.2 * drop);
    let colour = mixed([174, 116, 94], [126, 92, 80], tone);
    colour = mixed(colour, [150, 140, 126], 0.7 * smoothStep(0.52, 0.74, noiseAt(tile, across * 2 + 30, down * 2 + 170)));
    return lit(colour, light);
  });
}

// Coarse woven cloth, worn thin and stained in places.
function paintCloth(pen, size, tile) {
  fillPoints(pen, size, function threadAt(across, down) {
    const weave = 0.5 + 0.25 * Math.sin((across / 256) * Math.PI * 2 * 64) + 0.25 * Math.sin((down / 256) * Math.PI * 2 * 64);
    const crease = noiseAt(tile, across + 40, down * 1 + 100);
    const fold = noiseAt(tile, across * 3 + 10, down * 1 + 30);
    const stain = smoothStep(0.56, 0.8, noiseAt(tile, across * 2 + 160, down * 2 + 60));
    return lit(mixed([208, 206, 200], [150, 142, 128], stain * 0.6), (0.7 + 0.2 * weave) * (0.72 + 0.3 * crease + 0.26 * fold));
  });
}

// Pale rock worn smooth, in broad planes with a few long cracks, and patches of
// lichen and ochre.
function paintCliff(pen, size, tile) {
  fillPoints(pen, size, function rockAt(across, down) {
    const bend = noiseAt(tile, across + 5, down + 9) * 60;
    const lumps = noiseAt(tile, across + 60 + bend * 0.4, down + bend * 0.5);
    const fine = noiseAt(tile, across * 3 + 17, down * 3 + 70);
    const long = Math.abs(noiseAt(tile, across + bend * 0.5, down + 140) - 0.5);
    const short = Math.abs(noiseAt(tile, across * 2 + 140, down * 2 + bend) - 0.5);
    const isCracked = smoothStep(0.42, 0.6, noiseAt(tile, across + 100, down + 33));
    let colour = mixed([176, 168, 146], [128, 122, 108], lumps);
    colour = mixed(colour, [168, 132, 78], 0.5 * smoothStep(0.52, 0.78, noiseAt(tile, across + 180, down + 210)));
    colour = mixed(colour, [122, 122, 78], 0.4 * smoothStep(0.55, 0.75, noiseAt(tile, across * 2 + 9, down * 2 + 60)));
    let light = 0.62 + 0.34 * lumps + 0.26 * fine;
    light = light * (0.55 + 0.45 * smoothStep(0.0, 0.012, long)) * (0.86 + 0.28 * noiseAt(tile, across * 6 + 40, down * 6)) * (1 - 0.32 * isCracked * smoothStep(0.012, 0.002, short));
    return lit(colour, light);
  });
}

// Pale painted steel in plates, chipped along its seams.
function paintSteel(pen, size, tile) {
  fillPoints(pen, size, function plateAt(across, down) {
    const seam = Math.min(across % 64, 64 - (across % 64), down % 128, 128 - (down % 128));
    const chips = noiseAt(tile, across + 20, down) * 0.62 + noiseAt(tile, across * 3 + 8, down * 3) * 0.32 + 0.16 * smoothStep(7, 0, seam);
    const run = noiseAt(tile, across * 3 + 90, down * 1);
    let colour = mixed([206, 200, 186], [170, 164, 150], noiseAt(tile, across * 2, down * 2 + 50));
    colour = mixed(colour, [132, 78, 48], 0.7 * smoothStep(0.66, 0.74, chips));
    colour = mixed(colour, [150, 118, 90], 0.3 * smoothStep(0.56, 0.85, run));
    return lit(colour, (0.72 + 0.28 * smoothStep(0.4, 1.7, seam)) * (0.88 + 0.2 * noiseAt(tile, across * 11, down * 11)));
  });
}

// Red brown bricks.
function paintBricks(pen, size, tile) {
  fillPoints(pen, size, function brickAt(across, down) {
    const row = Math.floor(down / 16);
    const shift = (row % 2) * 16;
    const along = (across + shift) % 32;
    const upright = down % 16;
    const joint = Math.min(along, 32 - along, upright, 16 - upright) + 1.2 * (noiseAt(tile, across * 9, down * 9) - 0.5);
    const tone = noiseAt(tile, Math.floor(((across + shift) % 256) / 32) * 59 + row * 37, row * 91);
    const brick = lit(mixed([166, 108, 86], [122, 90, 78], tone), 0.66 + 0.5 * noiseAt(tile, across * 7 + 9, down * 7));
    const mortar = lit([150, 140, 124], 0.62 + 0.4 * noiseAt(tile, across * 8 + 50, down * 8));
    return mixed(mortar, brick, smoothStep(0.6, 1.8, joint));
  });
}

// Thick plate iron, orange where the old paint holds and dark where it's gone.
function paintRust(pen, size, tile) {
  fillPoints(pen, size, function rustAt(across, down) {
    const eaten = noiseAt(tile, across + 60, down + 150) * 0.65 + noiseAt(tile, across * 3, down * 3) * 0.35;
    const run = noiseAt(tile, across * 3 + 30, down * 1 + 80);
    const seam = Math.min(down % 85.34, 85.34 - (down % 85.34), across % 128, 128 - (across % 128));
    let colour = mixed([184, 126, 90], [116, 80, 64], smoothStep(0.36, 0.68, eaten));
    colour = mixed(colour, [124, 74, 50], 0.6 * smoothStep(0.52, 0.72, run));
    return lit(colour, (0.72 + 0.4 * noiseAt(tile, across * 10, down * 10 + 9)) * (0.55 + 0.45 * smoothStep(0.4, 2.2, seam)));
  });
}

// A tile of noise for the shaders: red is broad and soft, green is a sky of
// small rippled clouds, blue is heaps, all from 0 to 255.
function paintNoise(pen, size, tile) {
  fillPoints(pen, size, function cloudAt(across, down) {
    const bend = noiseAt(tile, across + 20, down + 90) * 46;
    const cells = noiseAt(tile, across * 5 + bend, down * 3 + bend * 0.6);
    const rows = 0.5 + 0.5 * Math.sin((down / 256) * Math.PI * 2 * 13 + bend * 0.3);
    const heaps = 1 - Math.abs(noiseAt(tile, across * 2 + 9, down * 2 + 130) * 2 - 1);
    return [255 * noiseAt(tile, across, down), 255 * (cells * 0.72 + rows * 0.28), 255 * (heaps * 0.6 + 0.4 * noiseAt(tile, across * 5 + 60, down * 5))];
  });
}

/* ------------------------------------------------------------------ */
/* The surfaces                                                         */
/* ------------------------------------------------------------------ */

// Paints one square picture and makes a texture of it. `isColour` is false for
// one that only shaders read.
function makeTexture(THREE, size, paint, tile, isColour, anisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext("2d"), size, tile);
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

// Paints everything. Resolves to { tile (a noise tile for the builders), noise,
// farm: [5 textures], ground: [5 textures], dispose() }.
export async function paintSurfaces(THREE, quality, random, breathe) {
  const tile = makeNoiseTile(random);
  const large = countFor(quality, 1024, 512, 256);
  const small = countFor(quality, 512, 256, 256);
  const anisotropy = countFor(quality, 8, 4, 2);
  const farm = [];
  const ground = [];
  for (const [paint, size] of [[paintPlanks, small], [paintSheetIron, large], [paintMasonry, large], [paintShingles, small], [paintPlaster, large]]) {
    farm.push(makeTexture(THREE, size, paint, tile, true, anisotropy));
    await breathe();
  }
  for (const [paint, size] of [[paintCliff, large], [paintSteel, small], [paintBricks, small], [paintRust, small], [paintCloth, small]]) {
    ground.push(makeTexture(THREE, size, paint, tile, true, anisotropy));
    await breathe();
  }
  const noise = makeTexture(THREE, 256, paintNoise, tile, false, 1);
  await breathe();
  return {
    tile,
    noise,
    farm,
    ground,
    dispose() {
      for (const texture of farm.concat(ground, [noise])) {
        texture.dispose();
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

// Where each thing is on the picture of plants: [left, foot, right, top], 0 to 1.
// The upper half holds the larger plants, the lower one eight small squares: nets,
// flowers and signs, which are cut out the same way.
export const CELL = {
  bough: [0.004, 0.754, 0.496, 0.996],
  spruce: [0.506, 0.504, 0.744, 0.996],
  leaves: [0.004, 0.504, 0.246, 0.746],
  grass: [0.254, 0.504, 0.496, 0.746],
  bark: [0.76, 0.76, 0.99, 0.99],
  amber: [0.754, 0.504, 0.996, 0.746],
  net: [0.004, 0.254, 0.246, 0.496],
  camouflage: [0.254, 0.254, 0.496, 0.496],
  flowers: [0.504, 0.254, 0.746, 0.496],
  clover: [0.754, 0.254, 0.996, 0.496],
  emblem: [0.004, 0.004, 0.246, 0.246],
  sign: [0.254, 0.004, 0.496, 0.246],
  crown: [0.504, 0.004, 0.746, 0.246],
  ivy: [0.754, 0.004, 0.996, 0.246],
};

// The colour of one blade or leaf, `light` as bright as it is written.
function inkOf(colour, light) {
  return "rgb(" + Math.min(255, Math.round(colour[0] * light)) + ", " + Math.min(255, Math.round(colour[1] * light)) + ", " + Math.min(255, Math.round(colour[2] * light)) + ")";
}

// Draws one tuft of grass into a square, green at its foot and pale and dry at its
// tips. With `flowers` over 0 that many white dandelion heads stand in it.
function drawGrass(pen, left, top, size, random, flowers) {
  for (let blade = 0; blade < 170; blade += 1) {
    // Closest together in the middle. The outer blades begin higher up and are shorter,
    // so that the tuft has no straight lower edge.
    const aside = (random() + random() + random()) / 1.5 - 1;
    const root = left + size * (0.5 + aside * 0.44);
    const lean = (random() - 0.5 + aside * 0.7) * size * 0.4;
    const foot = top + size * (1 - (0.03 + 0.12 * random()) * Math.abs(aside));
    const tall = size * (0.24 + random() * 0.72) * (1 - 0.42 * Math.abs(aside));
    const light = 0.7 + random() * 0.5;
    const isDry = random() < 0.45;
    const tipX = Math.min(left + size * 0.97, Math.max(left + size * 0.03, root + lean));
    const middleX = root + lean * 0.3;
    const middleY = foot - tall * 0.6;
    pen.lineCap = "round";
    pen.lineWidth = size * (0.008 + random() * 0.009);
    pen.strokeStyle = inkOf([98, 116, 54], light);
    pen.beginPath();
    pen.moveTo(root, foot);
    pen.lineTo(middleX, middleY);
    pen.stroke();
    let tip = [142, 156, 78];
    if (isDry) {
      tip = [196, 186, 122];
    }
    pen.strokeStyle = inkOf(tip, light);
    pen.beginPath();
    pen.moveTo(middleX, middleY);
    pen.quadraticCurveTo(middleX + lean * 0.2, middleY - tall * 0.25, tipX, Math.max(top + size * 0.02, foot - tall));
    pen.stroke();
  }
  for (let flower = 0; flower < flowers; flower += 1) {
    const across = left + size * (0.12 + random() * 0.76);
    const down = top + size * (0.06 + random() * 0.34);
    pen.strokeStyle = "rgb(150, 160, 90)";
    pen.lineWidth = size * 0.01;
    pen.beginPath();
    pen.moveTo(across, down);
    pen.lineTo(left + size * 0.5 + (across - left - size * 0.5) * 0.6, top + size);
    pen.stroke();
    pen.fillStyle = "rgb(246, 248, 240)";
    pen.beginPath();
    pen.arc(across, down, size * 0.032, 0, Math.PI * 2);
    pen.fill();
  }
}

// Fills a square with small leaves: one card laid down seven times at half its
// size, turned each time, so that a bush is made of many leaves and not of few.
function drawLeaves(pen, card, left, top, size) {
  const small = size * 0.48;
  for (let piece = 0; piece < 7; piece += 1) {
    const angle = piece * 1.05;
    let out = size * 0.255;
    if (piece === 6) {
      out = 0;
    }
    pen.save();
    pen.translate(left + size / 2 + Math.cos(angle) * out, top + size / 2 + Math.sin(angle) * out);
    pen.rotate(piece * 2.4);
    pen.drawImage(card, -small / 2, -small / 2, small, small);
    pen.restore();
  }
}

// A knotted net of straps, for the goals.
function drawNet(pen, left, top, size) {
  pen.strokeStyle = "rgb(160, 142, 108)";
  pen.lineWidth = size * 0.021;
  const lines = 13;
  for (let line = -lines; line <= lines; line += 1) {
    const start = (line / lines) * size;
    pen.beginPath();
    pen.moveTo(left + Math.max(0, start), top + Math.max(0, -start));
    pen.lineTo(left + Math.min(size, start + size), top + Math.min(size, size - start));
    pen.stroke();
    pen.beginPath();
    pen.moveTo(left + size - Math.max(0, start), top + Math.max(0, -start));
    pen.lineTo(left + size - Math.min(size, start + size), top + Math.min(size, size - start));
    pen.stroke();
  }
}

// A camouflage net: rags of dark cloth with ragged gaps between them.
function drawCamouflage(pen, left, top, size, random) {
  const rows = 15;
  for (let rag = 0; rag < rows * rows; rag += 1) {
    if (random() < 0.86) {
      const across = left + ((rag % rows) + 0.5 + (random() - 0.5) * 0.7) * (size / rows);
      const down = top + (Math.floor(rag / rows) + 0.5 + (random() - 0.5) * 0.7) * (size / rows);
      pen.save();
      pen.translate(across, down);
      pen.rotate(random() * 6.283);
      pen.fillStyle = inkOf([92, 104, 122], 0.6 + random() * 0.6);
      const long = size * (0.03 + random() * 0.022);
      pen.beginPath();
      pen.moveTo(-long, -long * 0.3);
      pen.quadraticCurveTo(0, -long * 0.9, long, -long * 0.5);
      pen.lineTo(long * 0.5, long * 0.2);
      pen.quadraticCurveTo(0, long * 1.1, -long * 0.8, long * 0.7);
      pen.closePath();
      pen.fill();
      pen.restore();
    }
  }
}

// A low bush of clover from the side: thin stems with three round leaves on each, higher
// in the middle than at its sides.
function drawCloverTuft(pen, left, top, size, random) {
  const stems = 64;
  for (let stem = 0; stem < stems; stem += 1) {
    const depth = stem / stems;
    const aside = random() * 2 - 1;
    const across = left + size * (0.5 + aside * 0.4);
    const down = top + size * (0.1 + 0.5 * aside * aside + random() * 0.36);
    pen.strokeStyle = inkOf([92, 112, 52], 0.7 + 0.3 * depth);
    pen.lineWidth = size * 0.011;
    pen.beginPath();
    pen.moveTo(left + size * (0.5 + aside * 0.3), top + size * (1 - 0.08 * Math.abs(aside)));
    pen.lineTo(across, down);
    pen.stroke();
    const large = size * (0.034 + random() * 0.016);
    pen.fillStyle = inkOf(mixed([84, 96, 46], [164, 172, 88], depth * 0.7 + random() * 0.3), 1);
    for (const [partX, partY] of [[-1, 0.25], [1, 0.25], [0, -0.55]]) {
      pen.beginPath();
      pen.ellipse(across + partX * large, down + partY * large, large, large * 0.72, partX * 0.4, 0, 6.283);
      pen.fill();
    }
  }
}

// Pointed leaves of ivy lying over each other, dark ones first.
function drawLeafCarpet(pen, left, top, size, random, { count, dark, light }) {
  for (let leaf = 0; leaf < count; leaf += 1) {
    const across = left + size * (0.07 + random() * 0.86);
    const down = top + size * (0.07 + random() * 0.86);
    const large = size * (0.034 + random() * 0.026);
    const tone = (leaf / count) * 0.75 + random() * 0.25;
    pen.fillStyle = inkOf(mixed(dark, light, tone), 1);
    pen.save();
    pen.translate(across, down);
    pen.rotate(random() * 6.283);
    pen.beginPath();
    pen.moveTo(0, -large * 1.5);
    pen.lineTo(large * 0.5, -large * 0.4);
    pen.lineTo(large * 1.3, -large * 0.2);
    pen.lineTo(large * 0.6, large * 0.7);
    pen.lineTo(0, large * 0.55);
    pen.lineTo(-large * 0.6, large * 0.7);
    pen.lineTo(-large * 1.3, -large * 0.2);
    pen.lineTo(-large * 0.5, -large * 0.4);
    pen.closePath();
    pen.fill();
    pen.restore();
  }
}

// The badge on the barn's banner, in white: a wreath of leaves round a disc that is
// cut in three, with a small mark in each part.
function drawEmblem(pen, left, top, size) {
  const middleX = left + size / 2;
  const middleY = top + size * 0.48;
  const white = "rgb(236, 238, 244)";
  pen.strokeStyle = white;
  pen.fillStyle = white;
  pen.lineWidth = size * 0.022;
  pen.beginPath();
  pen.arc(middleX, middleY, size * 0.27, 0, Math.PI * 2);
  pen.fill();
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.arc(middleX, middleY, size * 0.375, Math.PI / 2 - side * 0.16, Math.PI / 2 - side * 2.75, side > 0);
    pen.stroke();
    for (let leaf = 0; leaf < 13; leaf += 1) {
      const angle = Math.PI / 2 - side * (0.24 + leaf * 0.2);
      for (const lean of [-1, 1]) {
        pen.save();
        pen.translate(middleX + Math.cos(angle) * size * 0.375, middleY + Math.sin(angle) * size * 0.375);
        pen.rotate(angle - side * (Math.PI / 2 - lean * 0.75));
        pen.beginPath();
        pen.ellipse(size * 0.042, 0, size * 0.046, size * 0.017, 0, 0, Math.PI * 2);
        pen.fill();
        pen.restore();
      }
    }
  }
  // Three cuts from the middle, and the marks, let the banner show through.
  pen.globalCompositeOperation = "destination-out";
  pen.lineWidth = size * 0.02;
  for (let cut = 0; cut < 3; cut += 1) {
    const angle = Math.PI / 6 + (cut / 3) * Math.PI * 2;
    pen.beginPath();
    pen.moveTo(middleX, middleY);
    pen.lineTo(middleX + Math.cos(angle) * size * 0.28, middleY + Math.sin(angle) * size * 0.28);
    pen.stroke();
  }
  // A crossed diamond, a small tree, and three peaks.
  pen.beginPath();
  for (const [across, down] of [[-0.19, -0.06], [-0.12, -0.13], [-0.05, -0.06], [-0.12, 0.01]]) {
    pen.lineTo(middleX + across * size, middleY + down * size);
  }
  pen.fill();
  for (const [across, down, wide] of [[0.12, -0.15, 0.03], [0.12, -0.105, 0.045], [0.12, -0.05, 0.06]]) {
    pen.beginPath();
    pen.moveTo(middleX + across * size, middleY + (down - 0.03) * size);
    pen.lineTo(middleX + (across + wide) * size, middleY + (down + 0.035) * size);
    pen.lineTo(middleX + (across - wide) * size, middleY + (down + 0.035) * size);
    pen.fill();
  }
  for (const across of [-0.09, 0, 0.09]) {
    pen.beginPath();
    pen.moveTo(middleX + across * size, middleY + 0.1 * size);
    pen.lineTo(middleX + (across + 0.05) * size, middleY + 0.2 * size);
    pen.lineTo(middleX + (across - 0.05) * size, middleY + 0.2 * size);
    pen.fill();
  }
  pen.globalCompositeOperation = "source-over";
}

// The pale sign on the big cloth in the shack: a diamond with rising arrows.
function drawSign(pen, left, top, size) {
  pen.strokeStyle = "rgb(222, 176, 110)";
  pen.lineWidth = size * 0.02;
  const middleX = left + size / 2;
  const middleY = top + size / 2;
  pen.beginPath();
  pen.moveTo(middleX, middleY - size * 0.46);
  pen.lineTo(middleX + size * 0.46, middleY);
  pen.lineTo(middleX, middleY + size * 0.46);
  pen.lineTo(middleX - size * 0.46, middleY);
  pen.closePath();
  pen.stroke();
  for (const across of [-0.11, 0, 0.11]) {
    pen.beginPath();
    pen.moveTo(middleX + across * size, middleY + size * 0.2);
    pen.lineTo(middleX + across * size, middleY - size * 0.18);
    pen.moveTo(middleX + (across - 0.035) * size, middleY - size * 0.12);
    pen.lineTo(middleX + across * size, middleY - size * 0.19);
    pen.lineTo(middleX + (across + 0.035) * size, middleY - size * 0.12);
    pen.stroke();
  }
  for (const side of [-1, 1]) {
    for (const reach of [0.1, 0.16]) {
      pen.beginPath();
      pen.arc(middleX + side * size * 0.2, middleY + size * 0.12, size * reach, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9);
      pen.stroke();
    }
  }
}

// A young tree with thin boughs and leaves going yellow, with gaps between.
function drawCrown(pen, left, top, size, random) {
  pen.strokeStyle = "rgb(112, 96, 74)";
  pen.lineWidth = size * 0.02;
  pen.beginPath();
  pen.moveTo(left + size * 0.5, top + size);
  pen.lineTo(left + size * 0.51, top + size * 0.12);
  pen.stroke();
  for (let bough = 0; bough < 17; bough += 1) {
    const height = 0.16 + bough * 0.042;
    let side = 1;
    if (bough % 2 === 0) {
      side = -1;
    }
    const reach = (0.14 + 0.3 * Math.sin((height - 0.05) * 3)) * (0.6 + random() * 0.45);
    const endX = left + size * (0.5 + side * reach);
    const endY = top + size * (height - reach * 0.3);
    pen.lineWidth = size * 0.009;
    pen.strokeStyle = "rgb(112, 96, 74)";
    pen.beginPath();
    pen.moveTo(left + size * 0.505, top + size * height);
    pen.lineTo(endX, endY);
    pen.stroke();
    for (let leaf = 0; leaf < 14; leaf += 1) {
      const share = 0.25 + random() * 0.8;
      const across = left + size * 0.505 + (endX - left - size * 0.505) * share + (random() - 0.5) * size * 0.11;
      const down = top + size * height + (endY - top - size * height) * share + (random() - 0.5) * size * 0.1;
      pen.fillStyle = inkOf(mixed([78, 92, 44], [142, 104, 50], Math.pow(random(), 1.6)), 0.7 + random() * 0.45);
      pen.beginPath();
      pen.ellipse(Math.min(left + size * 0.97, Math.max(left + size * 0.03, across)), Math.max(top + size * 0.03, down), size * 0.016, size * 0.011, random() * 3, 0, 6.283);
      pen.fill();
    }
  }
}

// The picture of all plants, nets and signs (see CELL).
export function paintPlants(THREE, quality, kit, random, tile) {
  const wide = countFor(quality, 1024, 1024, 512);
  const half = wide / 2;
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = wide;
  const pen = canvas.getContext("2d");
  const quarter = half / 2;
  pen.drawImage(kit.needleCard(["#24361f", "#7c9058"], 21).image, 0, 0, half, quarter);
  // Twice, a little lower, so that the boughs are thick.
  pen.drawImage(kit.needleCard(["#2a3c1e", "#6d824a"], 22).image, 0, quarter * 0.12, half, quarter * 0.86);
  pen.drawImage(kit.spruceSilhouette(["#22342a", "#647c4e"], 23).image, half, 0, quarter, half);
  drawLeaves(pen, kit.foliageCard(["#4c5e2a", "#74863e", "#425424"], 24).image, 0, quarter, quarter);
  drawLeaves(pen, kit.foliageCard(["#9a6a26", "#b98a34", "#6f5a28"], 25).image, half + quarter, quarter, quarter);
  drawGrass(pen, quarter, quarter, quarter, random, 0);
  const bark = document.createElement("canvas");
  bark.width = quarter;
  bark.height = quarter;
  fillPoints(bark.getContext("2d"), quarter, function barkAt(across, down) {
    const plates = noiseAt(tile, across * 5, down * 1 + 40);
    const crack = Math.abs(noiseAt(tile, across * 4 + 90, down * 1 + 10) - 0.5);
    return lit(mixed([150, 112, 84], [96, 78, 62], plates), (0.5 + 0.7 * plates) * (0.4 + 0.6 * smoothStep(0.01, 0.09, crack)));
  });
  pen.drawImage(bark, half + quarter, 0);
  // The small squares, each drawn a little inside its own.
  const inset = quarter * 0.02;
  const small = quarter - inset * 2;
  const lower = half + inset;
  const lowest = half + quarter + inset;
  pen.lineJoin = "round";
  drawNet(pen, inset, lower, small);
  drawCamouflage(pen, quarter + inset, lower, small, random);
  drawGrass(pen, half + inset, lower, small, random, 9);
  drawCloverTuft(pen, half + quarter + inset, lower, small, random);
  drawEmblem(pen, inset, lowest, small);
  drawSign(pen, quarter + inset, lowest, small);
  drawCrown(pen, half + inset, lowest, small, random);
  drawLeafCarpet(pen, half + quarter + inset, lowest, small, random, { count: 420, dark: [30, 46, 22], light: [112, 132, 58] });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = countFor(quality, 4, 2, 1);
  return texture;
}

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// Shader code for the air: the colour of the haze by the way you look (blue green
// over the lake, near white where the sun stands), and how much of it lies between
// the eye and a place. Low ground far off lies in mist.
const AIR_CODE = [
  "uniform sampler2D noiseMap;",
  "uniform float airTime;",
  "vec3 airAt(vec3 way) {",
  "  vec2 flatWay = normalize(way.xz + vec2(0.00001));",
  "  float sunny = 0.5 + 0.5 * dot(flatWay, normalize(vec2(" + SUN_WAY[0].toFixed(3) + ", " + SUN_WAY[2].toFixed(3) + ")));",
  "  float level = smoothstep(0.08, 0.5, length(way.xz) / length(way));",
  "  vec3 air = mix(vec3(0.7, 0.83, 0.86), vec3(0.76, 0.86, 0.87), mix(0.4, sunny, level));",
  "  float dark = level * smoothstep(0.9, 0.99, dot(flatWay, vec2(-0.28, 0.96)));",
  "  air = mix(air, vec3(0.5, 0.71, 0.74), dark * 0.6);",
  "  return mix(air, vec3(0.86, 0.91, 0.89), pow(max(sunny, 0.0), 9.0) * level * 0.7);",
  "}",
  "float hazeBefore(vec3 place) {",
  "  vec3 ray = place - cameraPosition;",
  "  float gap = max(0.0, length(cameraPosition - vec3(-40.0, 10.0, 50.0)) - 190.0);",
  "  float away = length(ray) * 190.0 / (190.0 + gap);",
  "  float far = 1.0 - exp(-pow(max(away - 24.0, 0.0) / 660.0, 1.16));",
  "  float drift = texture2D(noiseMap, place.xz * 0.0011 + airTime * vec2(0.0006, 0.0003)).r;",
  "  float low = exp(-max(0.0, place.y - 1.0) / (6.0 + 26.0 * drift * drift + 0.045 * max(0.0, away - 300.0))) * smoothstep(110.0, 380.0, away) * max(smoothstep(0.18, 0.62, drift), smoothstep(500.0, 900.0, away));",
  // Peaks stand out above the mist.
  "  far *= 1.0 - 0.36 * smoothstep(14.0, 80.0, place.y) * smoothstep(400.0, 800.0, away);",
  "  far = max(far, 0.62 * smoothstep(300.0, 1500.0, gap));",
  "  return clamp(max(far, 0.86 * low + far * 0.4), 0.0, 0.94);",
  "}",
  "vec3 throughAir(vec3 colour, vec3 place) {",
  "  return mix(colour, showInWeather(airAt(place - cameraPosition), 0.9), hazeBefore(place));",
  "}",
  "",
].join("\n");

// What shaders of far things need in front of them. `exposure` is the pond's.
export function airCode(exposure) {
  return shownCode({ exposure }) + AIR_CODE;
}

// Puts the air in front of one of the renderer's own materials, and lets
// `change(shader)` add to it. `name` tells the finished shader from others.
export function addAir(material, air, name, change) {
  material.fog = false;
  material.onBeforeCompile = function addTheAir(shader) {
    Object.assign(shader.uniforms, air.uniforms);
    shader.vertexShader = "varying vec3 farmPlace;\nvarying vec3 farmFacing;\n" + shader.vertexShader.replace("#include <project_vertex>", [
      "#include <project_vertex>",
      "vec4 farmSpot = vec4(transformed, 1.0);",
      "vec3 farmTurned = objectNormal;",
      "#ifdef USE_INSTANCING",
      "farmSpot = instanceMatrix * farmSpot;",
      "farmTurned = mat3(instanceMatrix) * farmTurned;",
      "#endif",
      "farmPlace = (modelMatrix * farmSpot).xyz;",
      "farmFacing = farmTurned;",
    ].join("\n"));
    shader.fragmentShader = "varying vec3 farmPlace;\nvarying vec3 farmFacing;\n" + air.code + shader.fragmentShader
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, farmPlace);");
    if (change !== undefined) {
      change(shader);
    }
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-farm-" + name;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

// The material of a pile (around-kit.js) with five of the surfaces. Dirt runs
// down it, broad stains cross from one piece to the next, and moss lies on what
// faces up, as much of it as the piece's look says.
export function makeFarmMaterial(THREE, { surfaces, quality, wetness, air, name }) {
  let material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (quality === "high") {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  }
  return addAir(material, air, "made-" + quality + "-" + name, function addSurfaces(shader) {
    for (let index = 0; index < 5; index += 1) {
      shader.uniforms["surfaceMap" + index] = { value: surfaces[index] };
    }
    shader.uniforms.surfaceWetness = wetness;
    shader.vertexShader = "attribute vec3 surface;\nvarying vec3 surfacePlace;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nsurfacePlace = surface;");
    shader.fragmentShader = [
      "varying vec3 surfacePlace;",
      "uniform sampler2D surfaceMap0;",
      "uniform sampler2D surfaceMap1;",
      "uniform sampler2D surfaceMap2;",
      "uniform sampler2D surfaceMap3;",
      "uniform sampler2D surfaceMap4;",
      "uniform float surfaceWetness;",
    ].join("\n") + "\n" + shader.fragmentShader.replace("#include <map_fragment>", [
      "vec2 slopeX = dFdx(surfacePlace.xy);",
      "vec2 slopeY = dFdy(surfacePlace.xy);",
      "vec3 surfaceColour;",
      "if (surfacePlace.z < 0.5) { surfaceColour = textureGrad(surfaceMap0, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else if (surfacePlace.z < 1.5) { surfaceColour = textureGrad(surfaceMap1, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else if (surfacePlace.z < 2.5) { surfaceColour = textureGrad(surfaceMap2, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else if (surfacePlace.z < 3.5) { surfaceColour = textureGrad(surfaceMap3, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else { surfaceColour = textureGrad(surfaceMap4, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "float broad = texture2D(noiseMap, farmPlace.xz * 0.031 + farmPlace.y * vec2(0.023, 0.041)).r;",
      "float fine = texture2D(noiseMap, farmPlace.xz * 0.27 + farmPlace.y * vec2(0.19, 0.31)).b;",
      "float run = texture2D(noiseMap, vec2((farmPlace.x + farmPlace.z) * 0.19, farmPlace.y * 0.017)).r;",
      "vec3 upward = normalize(farmFacing);",
      "surfaceColour *= mix(0.62, 1.3, broad) * mix(0.72, 1.14, mix(run, 0.6, abs(upward.y)));",
      "float mossy = fract(surfacePlace.z + 0.001) * 2.5;",
      "float cover = smoothstep(0.5, 0.72, broad * 0.62 + fine * 0.3 + upward.y * 0.36 - 0.16) * smoothstep(-0.1, 0.5, upward.y + 0.5 * mossy - 0.3) * mossy;",
      "surfaceColour = mix(surfaceColour, mix(vec3(0.075, 0.1, 0.022), vec3(0.27, 0.32, 0.07), fine), clamp(cover, 0.0, 1.0));",
      "diffuseColor.rgb *= 1.45 * surfaceColour * (1.0 - 0.34 * surfaceWetness);",
      // Lamps shine in the colour they were given, whatever light falls on them.
      "if (surfacePlace.z > 4.6) {",
      "  totalEmissiveRadiance += vColor.rgb;",
      "  diffuseColor.rgb = vec3(0.0);",
      "}",
    ].join("\n"));
  });
}

// The material of everything that grows: cut out of the picture of plants, and
// moving with the wind by how high above its root a thing is. `light` lifts the
// side turned from the sun a little, as leaves let light through. With `isMeadow` it is for
// the grass that goes along with you (the-farm-around-grass.js): each plant takes its own
// kind from the picture, and shrinks into the ground where it is as far away as it's drawn.
export function makePlantMaterial(THREE, { picture, sway, air, isMeadow = false }) {
  const material = new THREE.MeshLambertMaterial({ map: picture, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  let name = "plants";
  if (isMeadow) {
    name = "meadow";
  }
  return addAir(material, air, name, function addWind(shader) {
    Object.assign(shader.uniforms, sway);
    if (isMeadow) {
      shader.vertexShader = "attribute vec3 tuftKind;\n" + shader.vertexShader
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv += tuftKind.xy;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed *= 1.0 - smoothstep(0.72, 1.0, distance(instanceMatrix[3].xyz, cameraPosition) / tuftKind.z);");
    }
    shader.vertexShader = "uniform float swayTime;\nuniform float swayGust;\nuniform float swayRain;\nattribute float give;\n" + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "vec2 plantRoot = instanceMatrix[3].xz;",
      "float bend = give * (1.0 + 2.5 * swayGust + 0.6 * swayRain) * sin(swayTime * 1.3 + plantRoot.x * 3.1 + plantRoot.y * 2.3 + position.y * 2.0);",
      "transformed.x += bend;",
      "transformed.z += bend * 0.6;",
    ].join("\n"));
    // A leaf is lit the same from both sides, as light comes through it.
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);").replace("#include <map_fragment>", [
      "#include <map_fragment>",
      "diffuseColor.rgb *= 1.05 + 0.7 * texture2D(noiseMap, farmPlace.xz * 0.013).r;",
    ].join("\n"));
  });
}

/* ------------------------------------------------------------------ */
/* The cloud under the map                                              */
/* ------------------------------------------------------------------ */

// Paints the tiling heaps of the cloud that the whole valley floats on
// (mist-sea.js): red is how high it stands, green the light on it.
export function paintCloudCover(THREE, quality) {
  let seed = 7;
  const tile = makeNoiseTile(function next() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
  const size = countFor(quality, 256, 256, 128);
  const texture = makeTexture(THREE, size, function paint(pen) {
    fillPoints(pen, size, function heapAt(across, down) {
      const high = noiseAt(tile, across, down) * 0.85 + noiseAt(tile, across * 2 + 40, down * 2) * 0.15;
      const beside = noiseAt(tile, across + 5, down - 6) * 0.85 + noiseAt(tile, across * 2 + 50, down * 2 - 12) * 0.15;
      return [255 * high, 255 * Math.min(1, Math.max(0, 0.5 + (high - beside) * 0.9)), 0];
    });
  }, tile, false, 1);
  return texture;
}

// Fishing: the grassy banks across the pond at the Landing and what grows there (see
// ponds/the-landing.js): brown earth under moss and grass, knee-high teal plants, lily pads
// with red flowers, stones, and the strings of little flags. All of it is solid. Colours are
// written as they should look on the screen (see scene-paintings.js).

import { dressStone } from "../scene-banks.js";
import { paintStone, rockGeometry } from "../scene-cave.js";
import { makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { blend, mossColour } from "./the-landing-brush.js";
import { addPicturedReflection, linearOf, shapeOf, sheetGeometry, swayInWind } from "./the-landing-shapes.js";

/* ------------------------------------------------------------------ */
/* The banks                                                            */
/* ------------------------------------------------------------------ */

// The bank on the left, from the wall away to the left: where its foot is in the water (z),
// how far back it goes (metres) and how high it gets, by x.
const LEFT_BANK = {
  from: -21, to: -3.1,
  foot: [[-21, -5.6], [-17, -7.4], [-13.5, -9.6], [-10.5, -11.2], [-8, -12.1], [-5.6, -12.75], [-4.2, -13.05], [-3.1, -13.3]],
  deep: [[-21, 6], [-13, 5.6], [-9, 5.2], [-6, 3.6], [-4.4, 1.6], [-3.1, 0.5]],
  top: [[-21, 3.6], [-15, 3.35], [-12, 3.05], [-10, 2.75], [-8.6, 1.95], [-7, 1.5], [-5.6, 1.12], [-4.4, 0.6], [-3.1, 0.0]],
};
// The mound on the right, between the wall and the planter.
const RIGHT_BANK = {
  from: 1.7, to: 12.4,
  foot: [[1.7, -14.9], [2.5, -14.5], [3.7, -14.2], [4.6, -14.4], [5.6, -14.9], [7, -16.2], [9, -17.6], [10.6, -18.2], [12.4, -18.4]],
  deep: [[1.7, 1.2], [2.9, 1.8], [4.4, 2.8], [7, 3], [12.4, 4]],
  top: [[1.7, 0.2], [2.6, 0.6], [3.8, 1.1], [4.8, 1.3], [6, 1.3], [8, 1.2], [10.5, 0.9], [12.4, 0.5]],
};

// The place on a bank at `along` (0 to 1 from its left end) and `over` (0 at its foot).
function placeOnBank(tile, bank, along, over) {
  const x = bank.from + (bank.to - bank.from) * along;
  const wander = (noiseAt(tile, x * 14 + 30, 50) - 0.5) * 0.55;
  const foot = stepBetween(bank.foot, x) + wander;
  const deep = stepBetween(bank.deep, x);
  const top = stepBetween(bank.top, x);
  const lumps = (noiseAt(tile, x * 13, over * 60 + 20) - 0.5) * 0.36 + (noiseAt(tile, x * 37, over * 150 + 80) - 0.5) * 0.12;
  // A low sandy lip, then a rise that rounds off at the top.
  const rise = 0.14 * smoothStep(0.02, 0.16, over) + 0.86 * smoothStep(0.05, 0.92, over);
  const high = WATER_LEVEL - 0.3 + 0.36 * smoothStep(0, 0.12, over) + (top - WATER_LEVEL) * rise + lumps * smoothStep(0.05, 0.3, over);
  return [x, high, foot - deep * over];
}

// How grassy a bank is at a place, 0 (bare earth) to 1.
function grassAt(tile, bank, along, over) {
  const x = bank.from + (bank.to - bank.from) * along;
  const patch = noiseAt(tile, x * 9 + over * 24, over * 46 + 10) * 0.8 + noiseAt(tile, x * 29, over * 120 + 70) * 0.3;
  // Diagonal swathes up the slope, and most of it along the top.
  const swathe = 0.5 + 0.5 * Math.sin(x * 1.35 + over * 4.4);
  return smoothStep(0.62, 0.86, patch + 0.26 * smoothStep(0.5, 0.95, over) + 0.62 * swathe * smoothStep(0.14, 0.4, over) - 0.4 * smoothStep(0.16, 0.04, over));
}

// The picture of a bank as seen from the pond: earth, sand by the water, moss and grass.
// `shadeAt(x, over)` is how much shade lies on it, 0 to 1.
function paintBank(random, tile, bank, width, shadeAt) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(width * 0.34);
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(canvas.width, canvas.height);
  const long = bank.to - bank.from;
  for (let row = 0; row < canvas.height; row += 1) {
    const over = 1 - row / canvas.height;
    for (let column = 0; column < width; column += 1) {
      const along = column / width;
      const x = bank.from + long * along;
      const fine = noiseAt(tile, x * 92, over * 420);
      const crumbs = noiseAt(tile, x * 210 + 40, over * 900);
      const broad = noiseAt(tile, x * 11 + 90, over * 40);
      const runs = noiseAt(tile, x * 46 + over * 30, over * 60 + 130);
      const light = 0.12 + 0.4 * fine + 0.42 * crumbs + 0.3 * (broad - 0.3) + 0.2 * (runs - 0.5);
      let colour = blend([44, 33, 23], [158, 126, 84], Math.min(1, Math.max(0, light)));
      // Dry earth, cracked, with old roots just under it.
      const crack = Math.abs(noiseAt(tile, x * 31 + runs * 6, over * 130 + 40) - 0.5);
      colour = blend(colour, [38, 28, 20], 0.7 * smoothStep(0.035, 0.008, crack) * smoothStep(0.36, 0.6, broad));
      const root = Math.abs(noiseAt(tile, x * 9 + over * 40, over * 26 - x * 5 + 170) - 0.5);
      colour = blend(colour, [128, 104, 74], 0.7 * smoothStep(0.022, 0.006, root) * smoothStep(0.55, 0.3, broad));
      // Sand near the water, wet at its very edge.
      colour = blend(colour, blend([100, 78, 50], [190, 156, 104], fine), 0.7 * smoothStep(0.34, 0.12, over) * smoothStep(0.3, 0.6, broad));
      colour = blend(colour, [36, 32, 26], 0.75 * smoothStep(0.13, 0.07, over));
      const grass = grassAt(tile, bank, along, over);
      const moss = mossColour(tile, x * 38, over * 190, 0.3 + 1.1 * fine);
      colour = blend(colour, blend(blend(moss, [66, 88, 34], 0.5), [146, 160, 72], smoothStep(0.3, 0.75, 0.6 * crumbs + 0.4 * fine)), grass * 0.94);
      const shade = shadeAt(x, over);
      colour = blend(colour, [colour[0] * 0.24, colour[1] * 0.28, colour[2] * 0.4], shade);
      const spot = (row * width + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  // Grit, small stones and clover.
  for (let speck = 0; speck < width * 3; speck += 1) {
    const tone = [[204, 176, 130], [40, 30, 22], [150, 160, 142], [120, 140, 60]][Math.floor(random() * 4)];
    const size = 0.6 + random() * random() * 3.4;
    const across = random() * width;
    const down = canvas.height * random() * 0.9;
    const shade = shadeAt(bank.from + long * (across / width), 1 - down / canvas.height);
    pen.fillStyle = "rgba(" + tone.join(", ") + ", " + ((0.16 + random() * 0.4) * (1 - 0.8 * shade)).toFixed(2) + ")";
    pen.fillRect(across, down, size * 1.5, size);
  }
  // Pebbles, each with its shadow to the right.
  for (let pebble = 0; pebble < 260; pebble += 1) {
    const place = [random() * width, canvas.height * (0.12 + random() * 0.8)];
    const size = width * (0.0009 + random() * random() * 0.0034);
    const shade = shadeAt(bank.from + long * (place[0] / width), 1 - place[1] / canvas.height);
    const light = (0.6 + random() * 0.6) * (1 - 0.76 * shade);
    for (const [shift, colour] of [[size * 0.5, "rgba(20, 18, 16, 0.55)"], [0, "rgb(" + Math.round(118 * light) + ", " + Math.round(120 * light) + ", " + Math.round(104 * light) + ")"], [-size * 0.24, "rgba(214, 208, 182, " + (0.4 * (1 - shade)).toFixed(2) + ")"]]) {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.ellipse(place[0] + shift, place[1] + shift * 0.6, size * (1 - Math.abs(shift / size) * 0.4), size * 0.8 * (1 - Math.abs(shift / size) * 0.4), pebble, 0, Math.PI * 2);
      pen.fill();
    }
  }
  // The shadows of the plants, thrown to the right.
  for (let shadow = 0; shadow < 26; shadow += 1) {
    const across = random() * width;
    const down = canvas.height * (0.3 + random() * 0.55);
    pen.fillStyle = "rgba(22, 22, 26, 0.3)";
    for (let leaf = 0; leaf < 11; leaf += 1) {
      const turn = (random() - 0.5) * 1.6;
      const size = width * 0.012;
      pen.beginPath();
      pen.ellipse(across + size * (0.6 + leaf * 0.2) + (random() - 0.5) * size, down + (random() - 0.5) * size * 1.6, size * 0.75, size * 0.16, turn, 0, Math.PI * 2);
      pen.fill();
    }
  }
  return canvas;
}

// One bank as a shape, lit by the way its slope faces.
function bankGeometry(THREE, tile, bank, columns, rows) {
  const geometry = sheetGeometry(THREE, columns, rows, (along, over) => {
    return placeOnBank(tile, bank, along, over);
  }, (along, over) => {
    return [along, over];
  }, () => {
    return [1, 1, 1];
  });
  const normal = geometry.getAttribute("normal");
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < normal.count; index += 1) {
    const sun = normal.getX(index) * -0.5 + normal.getY(index) * 0.7 + normal.getZ(index) * 0.5;
    const light = 0.46 + 0.74 * Math.max(0, sun);
    colours.setXYZ(index, light, light, light * 0.98);
  }
  return geometry;
}

// Grass on the banks, blade by blade, in tufts where the picture shows it.
function grassGeometry(THREE, random, tile, tufts) {
  const shape = shapeOf();
  const foot = linearOf([40, 58, 24]);
  const tips = [linearOf([98, 126, 52]), linearOf([128, 152, 70]), linearOf([78, 106, 44])];
  for (let tuft = 0; tuft < tufts; tuft += 1) {
    let bank = LEFT_BANK;
    if (tuft % 7 === 0) {
      bank = RIGHT_BANK;
    }
    const along = 0.1 + random() * 0.9;
    // More of it along the top, where it stands against what is behind.
    let over = 0.12 + random() * 0.88;
    if (random() < 0.4) {
      over = 0.82 + random() * 0.2;
    }
    let root = placeOnBank(tile, bank, along, over);
    if (tuft % 9 === 1) {
      // Some of it hangs over the rim of the ledge.
      root = placeOnLedge(tile, 0.03 + random() * 0.94, 0.47 + random() * 0.4);
    } else if (random() > grassAt(tile, bank, along, Math.min(1, over))) {
      continue;
    }
    const tall = 0.05 + random() * 0.08 + 0.05 * smoothStep(0.8, 1, over);
    for (let blade = 0; blade < 5; blade += 1) {
      const x = root[0] + (random() - 0.5) * 0.22;
      const z = root[2] + (random() - 0.5) * 0.14;
      const lean = (random() - 0.5) * tall;
      const wide = 0.012 + random() * 0.01;
      shape.positions.push(x - wide, root[1] - 0.03, z, x + wide, root[1] - 0.03, z, x + lean, root[1] + tall * (0.6 + random() * 0.7), z + (random() - 0.3) * tall * 0.4);
      shape.colours.push(...foot, ...foot, ...tips[Math.floor(random() * 3)]);
    }
  }
  return shape.finish(THREE);
}

// The place on the mossy ledge that sticks out over the left bank, `along` it (0 to 1 from
// its left end) and `over` it (0 deep under it, about 0.5 at its rim, 1 far back on top).
function placeOnLedge(tile, along, over) {
  const x = -15.8 + along * 8.4;
  // Both ends run out into the slope behind.
  const ends = smoothStep(0, 0.2, along + (noiseAt(tile, over * 60, 11) - 0.5) * 0.06) * smoothStep(1, 0.78, along + (noiseAt(tile, over * 70, 41) - 0.5) * 0.08);
  const broad = noiseAt(tile, x * 11, 20 + over * 14) - 0.5;
  const rough = noiseAt(tile, x * 34, over * 110 + 30) - 0.5;
  const turn = (over - 0.44) * 3.3;
  // The rim is uneven: the moss hangs over it in lobes.
  const lobe = noiseAt(tile, x * 19, 77) - 0.5;
  let out = Math.cos(turn) * (1.1 + broad * 1.3 + rough * 0.3 + lobe * 0.7) * ends;
  let up = Math.sin(turn) * (0.2 + broad * 0.16) + rough * 0.12;
  if (turn < 0) {
    // Below hangs the rock, half a metre and more thick, in steps.
    const step = Math.floor(over * 13 + noiseAt(tile, x * 16, 140) * 1.4) / 13;
    up = -(0.78 + broad * 0.7) * smoothStep(0.46, 0.06, step * 0.7 + over * 0.3) * (0.25 + 0.75 * ends) + rough * 0.16;
    out += (step - over) * 1.5 * ends;
  }
  up -= 0.12 * lobe * smoothStep(0.2, 0, Math.abs(over - 0.46));
  // The right end thins out and sinks into the slope.
  const tip = smoothStep(0.76, 1, along);
  up = up * (1 - tip) - 0.75 * tip * tip;
  return [x, 2.68 - along * 0.5 + broad * 0.3 + up - 0.34 * (1 - ends), -15.6 + along * 0.95 + out];
}

// That ledge as a shape: stepped grey rock below, thick moss on top that hangs over the rim.
function ledgeGeometry(THREE, tile, columns, rows) {
  const geometry = sheetGeometry(THREE, columns, rows, (along, over) => {
    return placeOnLedge(tile, along, over);
  }, (along, over) => {
    return [along * 3, over];
  }, () => {
    return [1, 1, 1];
  });
  const normal = geometry.getAttribute("normal");
  const position = geometry.getAttribute("position");
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < normal.count; index += 1) {
    const over = Math.floor(index / (columns + 1)) / rows;
    const up = normal.getY(index);
    const patch = noiseAt(tile, position.getX(index) * 52, over * 170 + 10);
    const rim = over + (noiseAt(tile, position.getX(index) * 24, 200) - 0.5) * 0.3;
    // Beds of rock, each with a dark crack under its lip.
    const bed = (over * 13 + noiseAt(tile, position.getX(index) * 16, 140) * 1.4) % 1;
    let tone = blend([20, 26, 28], [132, 136, 120], Math.max(0, patch * 0.9 - 0.1 + 0.4 * smoothStep(0.5, 1, bed) - 0.4 * smoothStep(0.3, 0, bed)));
    tone = blend(tone, blend([34, 54, 22], [126, 150, 66], patch * 0.7 + 0.5 * smoothStep(0.4, 0.75, rim)), smoothStep(0.26, 0.42, rim));
    const light = 0.62 + 0.44 * smoothStep(0, 0.9, up);
    const shown = linearOf([tone[0] * light, tone[1] * light, tone[2] * light]);
    colours.setXYZ(index, shown[0], shown[1], shown[2]);
  }
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Plants                                                               */
/* ------------------------------------------------------------------ */

// Where the teal plants stand: [x, z, how tall], in the water where no bank is under them.
const TEAL_SPOTS = [
  // Along the left bank.
  [-3.3, -12.7, 0.85], [-3.75, -12.75, 0.7], [-4.7, -12.5, 0.95], [-5.0, -12.62, 0.8], [-6.2, -12.1, 1.0], [-6.5, -12.2, 0.85], [-7.0, -12.0, 0.7], [-8.6, -11.3, 1.0], [-8.95, -11.45, 0.8], [-9.3, -11.3, 0.9], [-11.0, -10.3, 1.0], [-11.4, -10.5, 0.8],
  [-12.6, -9.7, 1.0], [-13.6, -9.2, 0.9], [-15.2, -8.3, 1.0], [-15.8, -8.0, 0.8], [-17.8, -6.9, 1.0],
  // Up its slope.
  [-6.3, -13.9, 0.7], [-7.6, -13.8, 0.8], [-7.95, -14.1, 0.95], [-9.0, -14.4, 0.95], [-9.3, -13.4, 0.8], [-8.8, -15.5, 0.8], [-10.8, -12.9, 0.7], [-4.4, -13.9, 0.6],
  // At the foot of the platform.
  [-2.3, -12.55, 0.62], [-1.0, -12.5, 0.92], [-0.7, -12.62, 0.6], [-0.35, -12.52, 0.72], [1.75, -12.9, 0.66],
  // Between the wall and the planter.
  [2.5, -14.0, 0.7], [2.9, -14.3, 0.8], [3.3, -13.9, 0.95], [3.65, -14.2, 1.0], [3.95, -13.8, 0.8], [4.3, -14.3, 0.7], [3.3, -15.2, 0.9], [3.7, -15.6, 0.95], [4.0, -15.2, 0.8], [4.6, -13.2, 1.05], [2.7, -14.9, 0.85], [4.5, -16.0, 0.9],
  // Beyond the planter, and at the near ends of the pond.
  [9.8, -11.4, 0.9], [10.2, -11.7, 0.8], [11.4, -17.4, 0.9], [9.4, -16.6, 0.9], [12.0, -9.0, 0.9], [-7.4, -5.6, 0.85], [-7.9, -6.0, 1.0], [-8.6, -5.5, 0.8], [7.7, -5.6, 0.9], [8.2, -6.1, 0.75], [9.0, -5.6, 1.0],
];

// How high the ground is at a place across the pond: a bank's, or a little under water.
function groundAt(tile, x, z) {
  for (const bank of [LEFT_BANK, RIGHT_BANK]) {
    if (x < bank.from || x > bank.to) {
      continue;
    }
    const along = (x - bank.from) / (bank.to - bank.from);
    const over = (stepBetween(bank.foot, x) - z) / stepBetween(bank.deep, x);
    if (over > 0 && over < 1) {
      return placeOnBank(tile, bank, along, over)[1];
    }
  }
  return WATER_LEVEL - 0.12;
}

// One teal plant: an orange stalk with broad pointed leaves all the way up it, that bend
// over at their tips. It has at least `leafCount` of them.
function pushTealPlant(shape, random, root, tall, leafCount) {
  const lean = [(random() - 0.5) * 0.24, (random() - 0.5) * 0.2];
  const stalk = [linearOf([146, 92, 40]), linearOf([206, 156, 72])];
  const dark = linearOf([22, 58, 52]);
  const middle = [linearOf([36, 104, 86]), linearOf([48, 124, 106]), linearOf([30, 92, 84])];
  const light = [linearOf([82, 164, 138]), linearOf([106, 184, 156]), linearOf([64, 146, 126])];
  // Puts a corner in, that sways the more the higher it is.
  function pushCorner(place, colour) {
    shape.positions.push(place[0], place[1], place[2]);
    shape.colours.push(colour[0], colour[1], colour[2]);
    shape.sways.push(Math.max(0, place[1] - root[1]));
  }
  const top = [root[0] + lean[0] * tall, root[1] + tall * 0.86, root[2] + lean[1] * tall];
  const wide = 0.016;
  pushCorner([root[0] - wide, root[1], root[2]], stalk[0]);
  pushCorner([root[0] + wide, root[1], root[2]], stalk[0]);
  pushCorner(top, stalk[1]);
  const leaves = leafCount + Math.floor(random() * 6);
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const share = 0.2 + (leaf / leaves) * 0.8;
    const turn = leaf * 2.4 + random() * 0.5;
    const from = [root[0] + (top[0] - root[0]) * share, root[1] + (top[1] - root[1]) * share, root[2] + (top[2] - root[2]) * share];
    const long = tall * (0.4 - 0.2 * Math.abs(share - 0.5)) * (0.75 + random() * 0.4);
    const rise = 0.35 + 0.9 * share * share;
    const way = [Math.cos(turn), Math.sin(turn)];
    const bend = [from[0] + way[0] * long * 0.5, from[1] + long * rise * 0.52, from[2] + way[1] * long * 0.5];
    const tip = [from[0] + way[0] * long, from[1] + long * rise * 0.6 - long * 0.18, from[2] + way[1] * long];
    const half = long * (0.17 + random() * 0.04);
    const aside = [-way[1] * half, way[0] * half];
    const left = [bend[0] + aside[0], bend[1] + half * 0.4, bend[2] + aside[1]];
    const right = [bend[0] - aside[0], bend[1] + half * 0.4, bend[2] - aside[1]];
    const tone = Math.floor(random() * 3);
    // The half that faces the sun is lighter.
    const lit = -aside[0] * 0.6 + aside[1] * 0.4 > 0;
    let one = light[tone];
    let other = middle[tone];
    if (!lit) {
      one = middle[tone];
      other = light[tone];
    }
    pushCorner(from, dark);
    pushCorner(left, one);
    pushCorner(bend, middle[tone]);
    pushCorner(from, dark);
    pushCorner(bend, middle[tone]);
    pushCorner(right, other);
    pushCorner(left, one);
    pushCorner(tip, one);
    pushCorner(bend, middle[tone]);
    pushCorner(bend, middle[tone]);
    pushCorner(tip, other);
    pushCorner(right, other);
  }
}

// Where lilies float: [x, z, how many pads, how many flowers].
const LILY_SPOTS = [
  [-2.6, -12.0, 9, 3], [-4.0, -11.5, 7, 2], [2.6, -12.7, 9, 3], [3.4, -11.9, 6, 1], [5.6, -9.2, 11, 3], [6.6, -8.4, 7, 1], [8.7, -9.8, 10, 3], [10.6, -8.0, 9, 2], [-6.6, -9.6, 11, 3], [-7.9, -8.6, 8, 1], [-9.6, -9.4, 9, 2], [-10.8, -7.6, 9, 2], [-6.3, -6.9, 7, 1],
  [12.4, -13.2, 11, 3], [14.8, -16.2, 11, 3], [10.8, -15.0, 8, 1], [16.5, -11.6, 10, 2], [6.7, -6.6, 6, 1],
];

// Adds one flat lily pad with a notch in it and so many `sides`, its rim turned up here and
// there.
function pushPad(shape, random, x, z, radius, high, sides) {
  const start = random() * 6.283;
  const tone = 0.7 + random() * 0.5;
  const heart = linearOf([112 * tone, 140 * tone, 62 * tone]);
  const rim = linearOf([50 * tone, 92 * tone, 34 * tone]);
  const corners = [];
  for (let side = 0; side <= sides; side += 1) {
    const turn = start + 0.16 + (side / sides) * 5.96;
    const reach = radius * (0.94 + random() * 0.1);
    corners.push([x + Math.cos(turn) * reach, high + Math.max(0, random() - 0.6) * 0.03, z + Math.sin(turn) * reach]);
  }
  for (let side = 0; side < sides; side += 1) {
    shape.positions.push(x, high + 0.004, z, ...corners[side + 1], ...corners[side]);
    const vein = 0.86 + 0.24 * (side % 2);
    shape.colours.push(...heart, rim[0] * vein, rim[1] * vein, rim[2] * vein, rim[0] * vein, rim[1] * vein, rim[2] * vein);
  }
}

// Adds one red water lily: two rings of pointed petals round a gold heart.
function pushLily(shape, random, x, z, size) {
  const high = WATER_LEVEL + 0.07;
  const deep = linearOf([146, 14, 44]);
  for (const [petals, reach, rise, bright] of [[9, 1, 0.34, 0.84], [8, 0.78, 0.72, 1], [6, 0.42, 0.9, 1.1]]) {
    const start = random() * 6.283;
    for (let petal = 0; petal < petals; petal += 1) {
      const turn = start + (petal / petals) * Math.PI * 2 + (random() - 0.5) * 0.2;
      const tip = [x + Math.cos(turn) * size * reach, high + size * rise, z + Math.sin(turn) * size * reach];
      const bend = [x + Math.cos(turn) * size * reach * 0.55, high + size * rise * 0.36, z + Math.sin(turn) * size * reach * 0.55];
      const half = size * 0.17;
      const left = [bend[0] - Math.sin(turn) * half, bend[1] + half * 0.3, bend[2] + Math.cos(turn) * half];
      const right = [bend[0] + Math.sin(turn) * half, bend[1] + half * 0.3, bend[2] - Math.cos(turn) * half];
      const light = linearOf([Math.min(255, 220 * bright), 48 * bright, 72 * bright]);
      const shade = linearOf([206 * bright, 24 * bright, 54 * bright]);
      shape.positions.push(x, high, z, ...left, ...tip, x, high, z, ...tip, ...right);
      shape.colours.push(...deep, ...light, ...light, ...deep, ...light, ...shade);
    }
  }
  for (let grain = 0; grain < 5; grain += 1) {
    const turn = grain * 1.26;
    shape.positions.push(x, high + size * 0.5, z, x + Math.cos(turn) * size * 0.16, high + size * 0.62, z + Math.sin(turn) * size * 0.16, x + Math.cos(turn + 1) * size * 0.16, high + size * 0.62, z + Math.sin(turn + 1) * size * 0.16);
    shape.colours.push(...linearOf([200, 120, 40]), ...linearOf([255, 212, 90]), ...linearOf([255, 212, 90]));
  }
}

// All the lily pads and their flowers, fewer at a lower `quality`.
function lilyGeometry(THREE, random, quality) {
  const sides = countFor(quality, 12, 10, 8);
  const share = countFor(quality, 1, 0.9, 0.65);
  const shape = shapeOf();
  let level = 0;
  for (const [x, z, pads, flowers] of LILY_SPOTS) {
    for (let pad = 0; pad < pads * share; pad += 1) {
      const turn = random() * 6.283;
      const away = Math.sqrt(random()) * 0.95;
      level = (level + 1) % 9;
      pushPad(shape, random, x + Math.cos(turn) * away * 1.3, z + Math.sin(turn) * away, 0.14 + random() * 0.2, WATER_LEVEL + 0.045 + level * 0.003, sides);
    }
    for (let flower = 0; flower < flowers; flower += 1) {
      pushLily(shape, random, x + (random() - 0.5) * 1.5, z + (random() - 0.5) * 0.9, 0.13 + random() * 0.06);
    }
  }
  return shape.finish(THREE);
}

/* ------------------------------------------------------------------ */
/* Flags                                                                */
/* ------------------------------------------------------------------ */

// The strings of flags: the two ends, [across, down, metres out] in the drawing each, how
// far (in its points) the string sags, and how many flags are on it.
const STRINGS = [
  { from: [492, 184, 29.5], to: [1890, 394, 20.6], sag: 122, flags: 58 },
  { from: [2368, 498, 20.6], to: [3500, 300, 25], sag: 60, flags: 46 },
];

// The little flags of red, teal and cream, each a cloth in four pieces with a notch cut out
// of its foot, and the cord they hang from.
function flagGeometry(THREE, random, placeInShot) {
  const shape = shapeOf();
  const cloths = [[[150, 38, 44], [204, 76, 74]], [[30, 96, 88], [90, 158, 140]], [[134, 144, 126], [186, 192, 174]], [[30, 96, 88], [100, 166, 148]]];
  // The place along a string, 0 to 1.
  function onString(string, share) {
    const down = string.from[1] + (string.to[1] - string.from[1]) * share + string.sag * 4 * share * (1 - share);
    const away = 1 / (1 / string.from[2] + (1 / string.to[2] - 1 / string.from[2]) * share);
    return placeInShot(string.from[0] + (string.to[0] - string.from[0]) * share, down, away);
  }
  for (const string of STRINGS) {
    const cord = linearOf([96, 92, 84]);
    for (let part = 0; part < 60; part += 1) {
      const from = onString(string, part / 60);
      const to = onString(string, (part + 1) / 60);
      const thick = 0.014;
      shape.positions.push(...from, ...to, to[0], to[1] - thick, to[2], ...from, to[0], to[1] - thick, to[2], from[0], from[1] - thick, from[2]);
      for (let corner = 0; corner < 6; corner += 1) {
        shape.colours.push(...cord);
        shape.sways.push(0);
      }
    }
    let kind = 0;
    for (let flag = 0; flag < string.flags; flag += 1) {
      const share = (flag + 0.4 + random() * 0.3) / string.flags;
      const half = 0.0035 + random() * 0.0012;
      const left = onString(string, Math.max(0, share - half));
      const right = onString(string, Math.min(1, share + half));
      kind = (kind + 1 + Math.floor(random() * 2)) % cloths.length;
      const [dark, light] = cloths[kind];
      const tall = 0.26 + random() * 0.09;
      const turn = (random() - 0.5) * 0.18;
      const blow = 0.03 + random() * 0.1;
      const middle = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2, (left[2] + right[2]) / 2];
      // The corners of the foot, and the notch between them.
      const foot = [[left[0] + blow, left[1] - tall, left[2] + turn], [middle[0] + blow, middle[1] - tall * 0.8, middle[2] + 0.05], [right[0] + blow, right[1] - tall * (0.94 + random() * 0.1), right[2] - turn]];
      const tones = [linearOf(dark), linearOf(light), linearOf(blend(dark, light, 0.5))];
      for (const [corners, colours, sways] of [
        [[left, foot[0], foot[1]], [2, 0, 1], [0, 1, 1]], [[left, foot[1], middle], [2, 1, 1], [0, 1, 0]], [[middle, foot[1], right], [1, 1, 0], [0, 1, 0]], [[right, foot[1], foot[2]], [0, 1, 2], [0, 1, 1]],
      ]) {
        for (let corner = 0; corner < 3; corner += 1) {
          shape.positions.push(...corners[corner]);
          shape.colours.push(...tones[colours[corner]]);
          shape.sways.push(sways[corner]);
        }
      }
    }
  }
  return shape.finish(THREE);
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Whether a place is on one of the two banks, or just before its foot.
export function isOnBank(x, z) {
  for (const bank of [LEFT_BANK, RIGHT_BANK]) {
    if (x > bank.from && x < bank.to && z < stepBetween(bank.foot, x) + 0.4) {
      return true;
    }
  }
  return false;
}

// Builds the banks, their plants and stones, the lilies and the flags. `placeInShot` is the
// drawing's, `time` the mirror's and `plainShapes` are shapes of others that have only plain
// colours, to be drawn with the grass. Returns the uniforms of what sways, whose `wind` goes from
// 0 to 1.
export function addBanks(THREE, context, day, tile, placeInShot, time, plainShapes) {
  const { group, settings, random, quality } = context;
  const sharp = countFor(quality, 8, 4, 2);
  const rows = [
    {
      bank: LEFT_BANK, columns: countFor(quality, 90, 64, 40), lines: countFor(quality, 24, 16, 12), width: countFor(quality, 2048, 1400, 900),
      // The cliff on the left throws its shadow over the far end of it, and the slab over
      // what lies under it.
      shadeAt(x, over) {
        const edge = -11.6 - over * 2.2 + (noiseAt(tile, x * 9, over * 60) - 0.5) * 1.6;
        const under = smoothStep(0.36, 0.72, over + (noiseAt(tile, x * 12, 60) - 0.5) * 0.16) * smoothStep(1, 0.9, over) * smoothStep(-7.2, -9, x);
        return Math.max(0.9 * smoothStep(edge + 0.5, edge - 0.3, x), 0.74 * under);
      },
    },
    {
      bank: RIGHT_BANK, columns: countFor(quality, 60, 40, 26), lines: countFor(quality, 24, 18, 12), width: countFor(quality, 1024, 768, 512),
      shadeAt(x, over) {
        return 0.6 * smoothStep(5.4, 6.2, x) * (0.7 + 0.3 * over);
      },
    },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, paintBank(random, tile, row.bank, row.width, row.shadeAt), false, sharp);
    const geometry = bankGeometry(THREE, tile, row.bank, row.columns, row.lines);
    const ground = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0.05, { map, vertexColors: true, side: THREE.DoubleSide }));
    ground.name = "bank across the pond";
    group.add(ground);
    // Broken by ripples as it is, its picture in the water needs fewer corners.
    addPicturedReflection(THREE, context, day, bankGeometry(THREE, tile, row.bank, Math.round(row.columns / 2), 10), map, [0.42, 0.52, 0.48], time, true);
  }
  const plain = makeShownMaterial(THREE, settings, day, 0.05, { vertexColors: true, side: THREE.DoubleSide });
  const grass = joinGeometries(THREE, [grassGeometry(THREE, random, tile, countFor(quality, 2700, 900, 220)), ledgeGeometry(THREE, tile, countFor(quality, 80, 56, 34), countFor(quality, 20, 14, 10)), lilyGeometry(THREE, random, quality)].concat(plainShapes));
  const green = new THREE.Mesh(grass, plain);
  green.name = "grass, lilies and ivy";
  // After the mirror, which lies just over the water.
  green.renderOrder = 1.8;
  group.add(green);
  addStones(THREE, context, day, tile);

  // What the wind moves.
  const shape = shapeOf();
  for (const [index, [x, z, tall]] of TEAL_SPOTS.entries()) {
    // A slow machine gets two of three.
    if (quality === "low" && index % 3 === 2) {
      continue;
    }
    pushTealPlant(shape, random, [x, groundAt(tile, x, z), z], tall * 0.95, countFor(quality, 24, 19, 11));
  }
  const swaying = makeShownMaterial(THREE, settings, day, 0.05, { vertexColors: true, side: THREE.DoubleSide });
  const plantWind = swayInWind(swaying, time, 0.02);
  const tealGeometry = shape.finish(THREE);
  const plants = new THREE.Mesh(tealGeometry, swaying);
  plants.name = "teal plants";
  group.add(plants);
  const flying = makeShownMaterial(THREE, settings, day, 0.14, { vertexColors: true, side: THREE.DoubleSide });
  const flagWind = swayInWind(flying, time, 0.05);
  const flags = new THREE.Mesh(flagGeometry(THREE, random, placeInShot), flying);
  flags.name = "flags";
  group.add(flags);
  return [plantWind, flagWind];
}

// Green-grey stones strewn on the banks, and the sandy boulder out in the water.
function addStones(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const pieces = [];
  const count = countFor(quality, 60, 32, 10);
  for (let stone = 0; stone < count; stone += 1) {
    let bank = LEFT_BANK;
    if (stone % 8 === 0) {
      bank = RIGHT_BANK;
    }
    // Most lie in a few loose heaps.
    const heap = Math.floor(stone / 9);
    const along = Math.min(1, Math.max(0, 0.32 + ((heap * 0.37) % 0.62) + (random() - 0.5) * 0.09));
    const over = Math.min(0.9, 0.1 + ((heap * 0.29) % 0.46) + random() * 0.12);
    const place = placeOnBank(tile, bank, along, over);
    const size = 0.09 + random() * random() * 0.3;
    pieces.push(dressStone(THREE, rockGeometry(THREE, random, tile, 1, [place[0], place[1] + size * 0.14, place[2]], [size * 1.5, size * 0.75, size]), { stone: "#8c9c8c", moss: "#6c8848", mossy: 0.3, bright: 1.7, tile: 3, sunWay: [-0.5, 0.7, 0.5] }));
  }
  const detail = countFor(quality, 3, 3, 2);
  for (const [place, size] of [[[14.2, 0.1, -19.6], [2.6, 1.9, 1.9]], [[15.6, -0.1, -19.9], [1.6, 1.0, 1.3]], [[-16.8, 0.6, -10.2], [4.2, 3.2, 3.2]], [[-14.2, 0.5, -11.4], [2.8, 2.2, 2.2]]]) {
    let stone = "#b09a78";
    let bright = 1.05;
    if (place[0] < 0) {
      stone = "#6c7468";
      bright = 0.62;
    }
    pieces.push(dressStone(THREE, rockGeometry(THREE, random, tile, detail, place, size), { stone, moss: "#6c8848", mossy: 0.34, bright, tile: 1.6, sunWay: [-0.5, 0.7, 0.5] }));
  }
  const map = textureFrom(THREE, paintStone(tile, countFor(quality, 512, 384, 256)), true, countFor(quality, 4, 2, 1));
  const stones = new THREE.Mesh(joinGeometries(THREE, pieces), makeShownMaterial(THREE, settings, day, 0.05, { map, vertexColors: true }));
  stones.name = "stones";
  group.add(stones);
}

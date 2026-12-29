// Fishing: the sky and the mountains painted for the Farm (see ponds/the-farm.js).
//
// Everything is in the places of a drawing 1680 wide and 945 high: the view over the lake
// on a bright day, with the horizon 642 down it and the peak 722 across. Colours are written as
// they should look on the screen (see scene-paintings.js).

import { fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the view across the drawing, its horizon, and how much of a metre one
// of its points is, one metre out.
export const SHOT = { middle: 730, seaLine: 642, pointShare: 0.00098 };

// The colour of the haze over the lake, under the edges of every picture.
const VEIL_COLOUR = "186, 212, 214";

// How far the pictures reach across the drawing.
const LEFT = -1900;
const RIGHT = 3500;

// How far up the ceiling of cloud is, as the drawing's points at one metre out over how
// high it hangs: with it, small clouds shrink toward the horizon as real ones do.
const CEILING = 1020;

// Banks of low cloud, furthest first: the top edge by how far across, the colour of the
// lit edge and of the body, how deep (points) it goes before it fades, how ragged it is,
// and how much it hides of what is behind it (`cover`, a share).
const CLOUD_BANKS = [
  {
    top: [[820, 500], [880, 468], [950, 438], [1010, 408], [1100, 396], [1240, 402], [1400, 380], [1600, 404], [2200, 366], [2800, 402], [3500, 380]],
    lit: [232, 242, 243], body: [176, 203, 210], deep: 190, ragged: 22, cover: 0.72,
  },
  {
    top: [[-1900, 372], [-900, 404], [-200, 366], [120, 346], [300, 326], [372, 348], [402, 404], [500, 398], [548, 374], [600, 382], [640, 404], [680, 470]],
    lit: [244, 249, 248], body: [190, 214, 219], deep: 110, ragged: 20, cover: 0.76,
  },
  {
    top: [[-1900, 452], [-700, 470], [-200, 446], [0, 470], [70, 456], [120, 460], [190, 494], [260, 540]],
    lit: [226, 238, 239], body: [184, 208, 213], deep: 60, ragged: 10, cover: 0.65,
  },
  {
    top: [[640, 470], [676, 420], [690, 396], [718, 388], [730, 356], [746, 334], [768, 330], [790, 352], [822, 350], [852, 366], [874, 384], [884, 420], [900, 470]],
    lit: [250, 253, 251], body: [200, 220, 223], deep: 92, ragged: 34, cover: 0.86,
  },
];

// The mountains, furthest first: their tops by how far across, their colour, and how much
// of the haze lies over them, how ragged their tops are, and how softly these begin.
const RIDGES = [
  {
    top: [
      [-1900, 470], [-1300, 500], [-700, 462], [-420, 440], [-260, 462], [-190, 446], [-150, 470], [-60, 454], [-16, 480], [40, 474], [92, 462], [116, 476], [180, 500], [300, 534], [440, 548], [480, 532], [516, 513], [560, 509],
      [600, 505], [625, 513], [646, 527], [700, 530], [820, 542], [1000, 562], [1200, 546], [1420, 530], [1640, 500], [1900, 462], [2300, 440], [2700, 470], [3500, 450],
    ],
    colour: [146, 180, 190], haze: 0.45, rough: 12, soft: 2.4,
  },
  {
    top: [
      [-1900, 590], [-900, 576], [-560, 548], [-300, 530], [-150, 556], [20, 594], [130, 584], [176, 555], [212, 531], [246, 517], [282, 523], [345, 519], [384, 533], [440, 544],
      [470, 560], [500, 578], [540, 592], [620, 610], [3500, 640],
    ],
    colour: [108, 142, 148], haze: 0.24, rough: 10, soft: 2.4,
  },
  {
    top: [
      [-1900, 640], [500, 612], [560, 603], [612, 580], [650, 552], [688, 531], [704, 513], [711, 500], [717, 493], [723, 494], [728, 499], [735, 500], [746, 509], [775, 520],
      [800, 535], [830, 552], [870, 560], [940, 561], [1000, 549], [1060, 537], [1100, 527], [1130, 522], [1172, 526], [1210, 541], [1262, 558], [1330, 578], [1450, 600], [3500, 620],
    ],
    colour: [96, 124, 130], haze: 0.12, rough: 4, soft: 2.4,
  },
  {
    top: [
      [-1900, 622], [-1100, 606], [-400, 616], [100, 622], [500, 622], [700, 618], [800, 606], [900, 594], [1100, 592], [1300, 587], [1480, 582], [1600, 571], [1760, 546], [2000, 508],
      [2400, 474], [2900, 450], [3500, 440],
    ],
    colour: [92, 120, 108], haze: 0.22, rough: 3, soft: 12,
  },
];

// Goes from one colour ([red, green, blue]) to another.
function blend(from, to, share) {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
}

// The colour of the open sky at a place: clear blue high up, nearly white over the
// mountains, a little greyer away to the right.
function openSkyAt(across, down) {
  let colour = blend([92, 152, 186], [150, 196, 212], smoothStep(-200, 330, down));
  colour = blend(colour, [198, 222, 224], smoothStep(330, 540, down));
  return blend(colour, [172, 202, 208], 0.4 * smoothStep(1000, 1800, across) * smoothStep(120, 460, down));
}

// How many rows and columns of small clouds there are before they repeat.
const PUFF_CELLS = 64;

// Where each of the small round clouds lies in its cell (across and out, -0.5 to 0.5), and
// how big it is: three numbers each.
function makePuffs(random) {
  const puffs = new Float32Array(PUFF_CELLS * PUFF_CELLS * 3);
  for (let index = 0; index < puffs.length; index += 3) {
    puffs[index] = (random() - 0.5) * 0.9;
    puffs[index + 1] = (random() - 0.5) * 0.9;
    puffs[index + 2] = 0.4 + random() * 0.8;
  }
  return puffs;
}

// The small round clouds round a place on the ceiling, run together where they meet: how
// thick they are there (0 to 1), and how far below the middle of them the place is.
function puffsAt(puffs, along, over) {
  const column = Math.floor(along);
  const row = Math.floor(over);
  let sum = 0;
  let under = 0;
  for (let index = 0; index < 9; index += 1) {
    const cellColumn = column - 1 + (index % 3);
    const cellRow = row - 1 + Math.floor(index / 3);
    const spot = ((cellRow & (PUFF_CELLS - 1)) * PUFF_CELLS + (cellColumn & (PUFF_CELLS - 1))) * 3;
    const aside = along - cellColumn - 0.5 - puffs[spot];
    const below = over - cellRow - 0.5 - puffs[spot + 1];
    const share = Math.exp(-(aside * aside + below * below) * 5) * puffs[spot + 2];
    sum += share;
    under += share * below;
  }
  return { inside: Math.min(1, sum), under: under / (sum + 0.05) };
}

// The colour of the high mackerel cloud at a place, laid over `behind`: rows of small
// lumps, white with blue between them.
function mackerelOver(puffs, tile, across, down, behind) {
  const rise = SHOT.seaLine - down;
  if (rise < 200) {
    return behind;
  }
  // The place on the ceiling of cloud, turned so that its rows run aslant.
  const aside = (across - SHOT.middle) / rise;
  const away = CEILING / rise;
  const along = aside * 0.94 + away * 0.24;
  const over = away * 0.97 - aside * 0.3;
  const broad = noiseAt(tile, along * 30 + 20, over * 24 + 70);
  const bend = (noiseAt(tile, along * 90 + 40, over * 90 + 9) - 0.5) * 3.4;
  const stretch = (noiseAt(tile, along * 70 + 150, over * 80 + 60) - 0.5) * 2.6;
  const large = puffsAt(puffs, along * 15 + bend, over * 13 + stretch);
  const small = puffsAt(puffs, along * 33 + bend * 1.6 + 20, over * 27 + stretch * 1.6);
  const wisps = noiseAt(tile, along * 330 + 70, over * 330 + 30);
  const thick = large.inside * 0.62 + small.inside * 0.4 + (wisps - 0.5) * 0.7;
  // The ceiling is seen from below, so the side toward the sun is the further one.
  const light = Math.min(1, Math.max(0, 0.1 + large.under * 0.8 + small.under * 0.7 + thick * 0.75 + (wisps - 0.5) * 0.5));
  const colour = blend([178, 206, 216], [240, 247, 247], light);
  const patches = smoothStep(0.42, 0.7, broad);
  const low = smoothStep(200 + 100 * broad, 290 + 100 * broad, rise);
  return blend(behind, colour, smoothStep(0.14, 0.95, thick) * (0.06 + 0.72 * patches) * low);
}

// The colour of the low banks of cloud at a place, laid over `behind`.
function banksOver(tile, across, down, behind) {
  let colour = behind;
  for (let index = 0; index < CLOUD_BANKS.length; index += 1) {
    const bank = CLOUD_BANKS[index];
    if (across < bank.top[0][0] || across > bank.top[bank.top.length - 1][0]) {
      continue;
    }
    const curl = (noiseAt(tile, across * 0.7 + index * 60, down * 0.9 + 30) - 0.5) * 1.3 + (noiseAt(tile, across * 2.4 + 11, down * 2.7 + index * 40) - 0.5) * 0.9;
    const deep = down - stepBetween(bank.top, across) - curl * bank.ragged * 1.6;
    if (deep < 0) {
      continue;
    }
    const folds = noiseAt(tile, across * 0.5 + 90, down * 0.8 + index * 70);
    const body = blend(bank.body, bank.lit, 0.55 * smoothStep(0.42, 0.72, folds));
    const cloud = blend(body, bank.lit, Math.exp(-deep / 9));
    const ends = smoothStep(bank.top[0][0], bank.top[0][0] + 90, across) * smoothStep(bank.top[bank.top.length - 1][0], bank.top[bank.top.length - 1][0] - 90, across);
    colour = blend(colour, cloud, bank.cover * smoothStep(0, 8, deep) * smoothStep(bank.deep, bank.deep * 0.25, deep) * ends);
  }
  return colour;
}

// The sky: loose white cloud over banks of low cloud, with blue between. `step` is
// how coarse (in the drawing's points) its soft colours are.
export function paintSky(random, tile, step) {
  const puffs = makePuffs(random);
  const picture = openPicture(LEFT, -330, RIGHT, 670, 0.72);
  const soft = paintSoftly(picture, step, (across, down) => {
    let colour = openSkyAt(across, down);
    colour = mackerelOver(puffs, tile, across, down, colour);
    colour = banksOver(tile, across, down, colour);
    return [colour[0], colour[1], colour[2], 255];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, LEFT, picture.top, RIGHT - LEFT, picture.bottom - picture.top);
  return picture;
}

// The colour of one row of mountains at a place, `deep` under its top.
function ridgeColour(tile, index, across, down, deep) {
  const { colour, haze } = RIDGES[index];
  // Soft gullies and shoulders.
  const fall = noiseAt(tile, across * 0.9 + deep * 0.7 + index * 30, deep * 1.2 + index * 90) - noiseAt(tile, across * 0.9 + deep * 0.7 + index * 30 + 6, deep * 1.2 + index * 90 + 3);
  let shown = blend(colour, [66, 98, 106], Math.min(0.3, Math.max(0, fall * 0.9)));
  shown = blend(shown, [178, 200, 198], Math.min(0.3, Math.max(0, -fall * 0.7)));
  // Wooded and greener low down, where the haze lets it through.
  shown = blend(shown, [88, 118, 98], 0.4 * smoothStep(10, 50, deep));
  // Pale haze that thickens toward their feet, and lies along the water.
  const mist = [178, 206, 209];
  const lying = noiseAt(tile, across * 0.18 + 40, down * 1.6 + 120);
  shown = blend(shown, mist, Math.min(0.95, haze + 0.75 * smoothStep(8, 66, deep) * smoothStep(530, 596, down) + 0.2 * (lying - 0.5)));
  return blend(shown, [150, 184, 188], 0.7 * smoothStep(604, 648, down));
}

// The colour of the mountains at a place, with how much of them there is.
function mountainAt(tile, across, down) {
  let shown = null;
  let cover = 0;
  for (let index = 0; index < RIDGES.length; index += 1) {
    const ridge = RIDGES[index];
    const ragged = (noiseAt(tile, across * 1.7 + index * 70, 30 + index * 50) - 0.5) * ridge.rough;
    const deep = down - stepBetween(ridge.top, across) - ragged;
    if (deep <= 0) {
      continue;
    }
    const colour = ridgeColour(tile, index, across, down, deep);
    let share = smoothStep(0, ridge.soft, deep);
    if (index === RIDGES.length - 1) {
      // The nearest is only the wooded slope on the right.
      share *= smoothStep(760, 1080, across);
    }
    if (shown === null) {
      shown = colour;
      cover = share;
    } else {
      shown = blend(shown, colour, share);
      cover = Math.max(cover, share);
    }
  }
  if (shown === null) {
    return [186, 212, 214, 0];
  }
  return [shown[0], shown[1], shown[2], 255 * cover];
}

// One tiny pointed tree on the far slopes.
function addFarTree(pen, random, across, foot, tall, colour) {
  const half = tall * (0.13 + random() * 0.09);
  fillShape(pen, [[across - half, foot], [across - half * 0.7, foot - tall * 0.5], [across, foot - tall], [across + half * 0.6, foot - tall * 0.55], [across + half, foot]], colour);
}

// The mountains across the lake, their feet lost in haze, with tiny trees and a few farm
// buildings on the slope to the right. `scale` is how many canvas points one of the
// drawing's is.
export function paintMountains(random, tile, scale) {
  const picture = openPicture(LEFT, 420, RIGHT, 656, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, 1.3 / scale, (across, down) => {
    return mountainAt(tile, across, down);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, LEFT, picture.top, RIGHT - LEFT, picture.bottom - picture.top);
  // Trees stand in loose groups along the right slope, a few alone.
  for (let group = 0; group < 34; group += 1) {
    const middle = 1180 + random() * 1900;
    const count = 2 + Math.floor(random() * 9);
    for (let tree = 0; tree < count; tree += 1) {
      const across = middle + (random() - 0.5) * 70;
      const foot = stepBetween(RIDGES[3].top, across) + 4 + random() * 14;
      addFarTree(pen, random, across, foot, 7 + random() * random() * 22, "rgba(66, 92, 84, " + (0.3 + random() * 0.35).toFixed(2) + ")");
    }
  }
  addFarTree(pen, random, 1012, 598, 24, "rgba(74, 102, 98, 0.6)");
  addFarTree(pen, random, 1562, 600, 40, "rgba(62, 88, 80, 0.6)");
  for (const house of [[1296, 9, 6], [1318, 14, 8], [1352, 8, 12], [1406, 18, 7]]) {
    const foot = stepBetween(RIDGES[3].top, house[0]) + 16;
    pen.fillStyle = "rgba(132, 128, 118, 0.55)";
    pen.fillRect(house[0], foot - house[2], house[1], house[2]);
    fillShape(pen, [[house[0] - 1.5, foot - house[2]], [house[0] + house[1] / 2, foot - house[2] - 5], [house[0] + house[1] + 1.5, foot - house[2]]], "rgba(120, 84, 74, 0.6)");
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

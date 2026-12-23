// Fishing: the painted parts of the Boundless Horizon (see
// ponds/boundless-horizon.js).
//
// The cliffs, the roots and the blossom trees are painted here on canvases, in
// the places of a drawing 2560 wide and 1080 high: the view over the milk from
// the stone rim of the pool (see scene-paintings.js). Colours are written as they
// should look on the screen.

import { drawLine, fillShape, finishPicture, makeShot, openPicture } from "../scene-paintings.js";
import { smoothStep } from "../scene-terrain.js";

// Turns a place in the drawing, and how far out it is, into one in the world.
// The pitch is the same as `cameraPitch` in the look file.
export const placeInShot = makeShot({ pitch: -0.072, width: 1920, height: 1080, scale: 0.62, middle: 1050, seaLine: 790, seaShare: 0.46 });

// The colour of the haze between the trees and the cliffs, under the edges of
// every picture.
const VEIL_COLOUR = "70, 112, 78";

/* ------------------------------------------------------------------ */
/* Rock                                                                 */
/* ------------------------------------------------------------------ */

const TILE_SIZE = 256;

// A square of soft noise (0 to 1) that repeats without a seam, with four lumps
// across it at its coarsest: quick to look up, unlike working noise out anew.
export function makeNoiseTile(random) {
  const tile = new Float32Array(TILE_SIZE * TILE_SIZE);
  let strength = 0.5;
  let total = 0;
  for (let cells = 4; cells <= 64; cells *= 2) {
    const grid = new Float32Array(cells * cells);
    for (let index = 0; index < grid.length; index += 1) {
      grid[index] = random();
    }
    for (let row = 0; row < TILE_SIZE; row += 1) {
      const down = (row / TILE_SIZE) * cells;
      const top = Math.floor(down);
      const blendDown = smoothStep(0, 1, down - top);
      for (let column = 0; column < TILE_SIZE; column += 1) {
        const across = (column / TILE_SIZE) * cells;
        const left = Math.floor(across);
        const blend = smoothStep(0, 1, across - left);
        const right = (left + 1) % cells;
        const below = (top + 1) % cells;
        const high = grid[top * cells + left] * (1 - blend) + grid[top * cells + right] * blend;
        const low = grid[below * cells + left] * (1 - blend) + grid[below * cells + right] * blend;
        tile[row * TILE_SIZE + column] += (high * (1 - blendDown) + low * blendDown) * strength;
      }
    }
    total += strength;
    strength *= 0.55;
  }
  for (let index = 0; index < tile.length; index += 1) {
    tile[index] = Math.min(1, Math.max(0, (tile[index] / total - 0.5) * 1.5 + 0.5));
  }
  return tile;
}

// Looks a noise tile up at a place, smoothly.
function noiseAt(tile, across, down) {
  const column = Math.floor(across);
  const row = Math.floor(down);
  const blend = across - column;
  const blendDown = down - row;
  const left = column & 255;
  const right = (column + 1) & 255;
  const top = (row & 255) * TILE_SIZE;
  const below = ((row + 1) & 255) * TILE_SIZE;
  return (tile[top + left] * (1 - blend) + tile[top + right] * blend) * (1 - blendDown) + (tile[below + left] * (1 - blend) + tile[below + right] * blend) * blendDown;
}

// Leaves: noise fine enough to read as a mat of them, made of two lookups at odd
// angles so the tile's repeat never shows.
function leafAt(tile, across, down) {
  const one = noiseAt(tile, across * 3.1 + down * 1.7 + 9, down * 2.9 - across * 1.3 + 50);
  const two = noiseAt(tile, across * 1.9 - down * 2.3 + 120, down * 1.8 + across * 2.1 + 14);
  return one * 0.5 + two * 0.5;
}

// A grey, `share` of the way from black to white.
function grey(share) {
  const level = Math.round(Math.min(1, Math.max(0, share)) * 255);
  return "rgb(" + level + "," + level + "," + level + ")";
}

// Paints one splinter of rock standing up from below, as how brightly it is lit
// (black to white): a dark side on the left, a broad face on the right split into
// planes, a bright edge between them, and a foot that sinks into shade.
function paintSplinter(pen, random, across, top, wide, tall) {
  const lean = (random() - 0.62) * wide * 0.7;
  const blunt = 0.36 + random() * 0.5;
  const ridgeShare = 0.18 + random() * 0.2;
  const left = [];
  const edge = [];
  const right = [];
  const steps = 5;
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const spread = blunt + (1 - blunt) * Math.min(1, share * 2.4);
    const middle = across + lean * (1 - share);
    const half = (wide / 2) * spread;
    left.push([middle - half + (random() - 0.5) * wide * 0.14, top + tall * share + (random() * 0.12 + 0.05) * tall * (1 - share) * 0.7]);
    edge.push([middle - half + wide * spread * ridgeShare + (random() - 0.5) * wide * 0.12, top + tall * share]);
    right.push([middle + half + (random() - 0.5) * wide * 0.14, top + tall * share + random() * 0.16 * tall * (1 - share)]);
  }
  const tone = 0.5 + random() * 0.24;
  const side = pen.createLinearGradient(0, top, 0, top + tall);
  side.addColorStop(0, grey(tone * 0.6));
  side.addColorStop(1, grey(0.05));
  fillShape(pen, left.concat(edge.slice().reverse()), side);
  const face = pen.createLinearGradient(across - wide * 0.3, top, across + wide * 0.5, top + tall);
  face.addColorStop(0, grey(tone + 0.2));
  face.addColorStop(0.3, grey(tone + 0.04));
  face.addColorStop(0.72, grey(tone * 0.72));
  face.addColorStop(1, grey(tone * 0.24));
  fillShape(pen, edge.concat(right.slice().reverse()), face);
  // Planes broken out of the face, and cracks down it.
  const planes = 2 + Math.floor(random() * 3);
  for (let plane = 0; plane < planes; plane += 1) {
    const from = random() * 0.62;
    const to = from + 0.12 + random() * 0.3;
    const start = 0.15 + random() * 0.5;
    const end = start + 0.2 + random() * 0.45;
    const points = [];
    for (const corner of [[from, start], [from + random() * 0.06, Math.min(1, end)], [to, Math.min(1, end) - random() * 0.12], [to + random() * 0.1, start + random() * 0.14]]) {
      const row = corner[0] * steps;
      const low = Math.min(steps - 1, Math.floor(row));
      const blend = Math.min(1, row - low);
      const lineLeft = edge[low][0] + (edge[low + 1][0] - edge[low][0]) * blend;
      const lineRight = right[low][0] + (right[low + 1][0] - right[low][0]) * blend;
      points.push([lineLeft + (lineRight - lineLeft) * corner[1], top + tall * corner[0]]);
    }
    if (random() < 0.5) {
      fillShape(pen, points, "rgba(255, 255, 255, " + (0.05 + random() * 0.1) + ")");
    } else {
      fillShape(pen, points, "rgba(0, 0, 0, " + (0.1 + random() * 0.2) + ")");
    }
  }
  drawLine(pen, edge, Math.max(0.8, wide * 0.022), "rgba(255, 255, 255, 0.2)");
  for (let crack = 0; crack < 3; crack += 1) {
    const start = 0.1 + random() * 0.8;
    const points = [];
    for (let step = 1; step < steps; step += 1) {
      points.push([edge[step][0] + (right[step][0] - edge[step][0]) * start + (random() - 0.5) * wide * 0.07, edge[step][1]]);
    }
    drawLine(pen, points, Math.max(0.7, wide * 0.016), "rgba(0, 0, 0, 0.4)");
  }
}

// Fills a wall with splinters, back to front. `rows` lists what to paint:
// `lineAt(across)` gives the wall's top edge, `foot` how far down it goes,
// `from` and `to` its ends, and `sizeAt(across)` the size of its splinters.
function paintWallLight(pen, random, rows) {
  for (const wall of rows) {
    const splinters = [];
    for (const kind of [[104, 330, 0.62, 0.42], [58, 180, 0.7, 0.6], [24, 90, 1.5, 1.5]]) {
      let across = wall.from;
      while (across < wall.to) {
        const size = wall.sizeAt(across);
        const wide = kind[0] * size;
        const tall = kind[1] * Math.sqrt(size) * wall.tall;
        const line = wall.lineAt(across);
        for (let down = line - tall * 0.03; down < wall.foot; down += tall * kind[3] * (0.7 + random() * 0.6)) {
          splinters.push([across + (random() - 0.5) * wide * 0.9, Math.max(line - 6, down + (random() - 0.5) * tall * 0.3), wide * (0.7 + random() * 0.8), tall * (0.7 + random() * 0.7)]);
        }
        across += wide * kind[2];
      }
    }
    splinters.sort((first, second) => {
      return first[1] + first[3] * 0.5 - second[1] - second[3] * 0.5;
    });
    for (const splinter of splinters) {
      // The same corners that paintCliffs() leaves clear.
      if (splinter[1] + splinter[3] < -110 && (splinter[0] < -400 || splinter[0] > 2500)) {
        continue;
      }
      paintSplinter(pen, random, splinter[0], splinter[1], splinter[2], splinter[3]);
    }
  }
}

// Paints rock and moss over a picture, over the splinters that `walls` lists (see
// paintWallLight). describe(across, down, place) fills `place` for each point and
// returns how much of it is rock (0 to 1): `moss` (how mossy, 0 to 1), `light` (1
// as lit by the sun), `haze` (0 to 1) of the colour `hazeRed`, `hazeGreen`,
// `hazeBlue`, and `pale` (how bare and bleached).
function paintRock(picture, scale, tile, random, walls, describe) {
  const canvas = document.createElement("canvas");
  canvas.width = picture.canvas.width;
  canvas.height = picture.canvas.height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = grey(0.12);
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.setTransform(scale, 0, 0, scale, -picture.left * scale, -picture.top * scale);
  paintWallLight(pen, random, walls);
  const image = pen.getImageData(0, 0, canvas.width, canvas.height);
  const place = { moss: 0, light: 1, haze: 0, hazeRed: 0, hazeGreen: 0, hazeBlue: 0, pale: 0 };
  const step = 1 / scale;
  for (let row = 0; row < canvas.height; row += 1) {
    const down = picture.top + row * step;
    for (let column = 0; column < canvas.width; column += 1) {
      const across = picture.left + column * step;
      const spot = (row * canvas.width + column) * 4;
      const cover = describe(across, down, place);
      if (cover <= 0) {
        image.data[spot + 3] = 0;
        continue;
      }
      // Grain runs down the rock.
      const streak = noiseAt(tile, across * 1.9 + down * 0.16, down * 0.24 + 40);
      const grain = noiseAt(tile, across * 4.3 + 11, down * 2.2 - across * 0.7);
      // Small upright folds, lit from the right like the splinters.
      const lean = across + down * 0.13 + 22 * noiseAt(tile, across * 0.2, down * 0.17 + 5);
      const fold = noiseAt(tile, lean * 0.86 + 60, down * 0.19 + 40) - noiseAt(tile, lean * 0.86 + 63.5, down * 0.19 + 39);
      const chip = noiseAt(tile, lean * 2.4 + 17, down * 0.7 + 90) - noiseAt(tile, lean * 2.4 + 20, down * 0.7 + 88);
      const lit = Math.max(0, (image.data[spot] / 255) * place.light * (0.62 + 0.4 * streak + 0.36 * grain + 1.5 * fold + 1.15 * chip));
      let red = 22 + 158 * lit;
      let green = 32 + 152 * lit;
      let blue = 16 + 98 * lit;
      red += (18 + 214 * lit - red) * place.pale;
      green += (22 + 206 * lit - green) * place.pale;
      blue += (14 + 148 * lit - blue) * place.pale;
      // Moss lies in patches with leafy edges.
      const patch = noiseAt(tile, across * 0.55 + down * 0.12 + 140, down * 0.42 + 25);
      const leafiness = patch + 0.16 * (lit - 0.4);
      let leaf = 0;
      let mossy = 0;
      if (leafiness > 0.77 - place.moss) {
        leaf = leafAt(tile, across, down);
        mossy = smoothStep(1.02 - place.moss, 1.1 - place.moss, leafiness + 0.5 * (leaf - 0.5));
      }
      if (mossy > 0) {
        const bright = (0.2 + 0.95 * lit) * (0.5 + leaf);
        red += (13 + 80 * bright - red) * mossy;
        green += (23 + 97 * bright - green) * mossy;
        blue += (9 + 30 * bright - blue) * mossy;
      }
      image.data[spot] = red + (place.hazeRed - red) * place.haze;
      image.data[spot + 1] = green + (place.hazeGreen - green) * place.haze;
      image.data[spot + 2] = blue + (place.hazeBlue - blue) * place.haze;
      image.data[spot + 3] = cover * 255;
    }
  }
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

// Straight steps between rows of [across, value].
function stepBetween(rows, across) {
  if (across <= rows[0][0]) {
    return rows[0][1];
  }
  for (let index = 1; index < rows.length; index += 1) {
    if (across <= rows[index][0]) {
      const share = (across - rows[index - 1][0]) / (rows[index][0] - rows[index - 1][0]);
      return rows[index - 1][1] + (rows[index][1] - rows[index - 1][1]) * share;
    }
  }
  return rows[rows.length - 1][1];
}

// Works a line out once for each column of a picture, so it needn't be worked out
// for every point. Returns a function that looks it up.
function lineOf(picture, scale, valueAt) {
  const values = new Float32Array(picture.canvas.width);
  for (let column = 0; column < values.length; column += 1) {
    values[column] = valueAt(picture.left + column / scale);
  }
  return function valueOn(across) {
    return values[Math.round((across - picture.left) * scale)];
  };
}

/* ------------------------------------------------------------------ */
/* The cliffs                                                           */
/* ------------------------------------------------------------------ */

// The cliffs' top edge against the sky, with its splinters and its one tall
// needle; the lip of the shelf the lowest falls drop from; and the steps the
// middle falls drop from.
const SKYLINE = [
  [-1750, -470], [-200, -440], [40, -452], [180, -410], [250, -424], [330, -350], [372, -362], [420, -286], [452, -300], [500, -214], [530, -226], [566, -150], [590, -160], [625, -90], [640, -8], [652, 22], [664, 2], [676, 40], [692, 26], [706, 62], [722, 44], [738, 78], [756, 60], [770, 92], [788, 84], [800, 122], [822, 118],
  [842, 104], [858, 112], [872, 82], [890, 48], [902, 92], [914, 108], [928, 96], [944, 122], [960, 112], [978, 128], [990, 100], [998, 150], [1004, 192], [1030, 200], [1052, 218],
  [1062, 178], [1070, 140], [1080, 196], [1092, 214], [1108, 226], [1130, 196], [1148, 176], [1164, 178], [1178, 148], [1190, 130], [1204, 152], [1222, 148], [1232, 60], [1241, -14],
  [1248, 74], [1260, 116], [1282, 124], [1310, 112], [1328, 118], [1344, 84], [1366, 66], [1384, 44], [1402, 58], [1418, 34], [1430, -10], [1444, -90], [1476, -160], [1500, -148], [1540, -250], [1572, -236], [1630, -340], [1680, -322], [1760, -420], [1900, -404], [2200, -470], [4150, -460],
];
const LOWER_LIP = [[-1750, 430], [-1400, 474], [-1100, 420], [-800, 462], [-520, 410], [-260, 470], [-60, 428], [100, 478], [250, 452], [400, 506], [560, 474], [640, 486], [700, 478], [760, 516], [810, 520], [880, 512], [940, 524], [1010, 528], [1060, 540], [1112, 542], [1170, 530], [1260, 536], [1330, 508], [1400, 480], [1480, 470], [1560, 500], [4150, 520]];
const MIDDLE_LIP = [[880, 470], [900, 418], [930, 414], [968, 430], [1010, 438], [1045, 432], [1090, 438], [1110, 452], [1146, 456], [1150, 480]];

// Where the great shadow over the right side starts, by how far down.
const SHADOW_EDGE = [[-480, 1600], [-90, 1580], [180, 1572], [250, 1566], [330, 1470], [420, 1400], [520, 1360], [640, 1400], [800, 1440]];

// The two walls behind the pool, with teal mist hanging where they meet the
// shadow, blue cracks in the dark rock and a glowing hollow far to the right.
export function paintCliffs(random, scale, tile) {
  const picture = openPicture(-1750, -480, 4150, 830, scale);
  const { pen } = picture;
  // The left cliff is made of far bigger, rounder rocks.
  function sizeAt(across) {
    return 1 + 1.3 * smoothStep(560, 200, across) + 0.5 * smoothStep(1500, 1900, across);
  }
  const walls = [
    { lineAt: (across) => { return stepBetween(SKYLINE, across); }, foot: 520, from: -1790, to: 4190, sizeAt, tall: 1 },
    { lineAt: (across) => { return stepBetween(MIDDLE_LIP, across); }, foot: 530, from: 884, to: 1150, sizeAt: () => { return 0.6; }, tall: 0.6 },
    { lineAt: (across) => { return stepBetween(LOWER_LIP, across); }, foot: 800, from: -1790, to: 4190, sizeAt: (across) => { return 0.8 * sizeAt(across); }, tall: 0.8 },
  ];
  const topOn = lineOf(picture, scale, (across) => {
    return stepBetween(SKYLINE, across) - 9 * noiseAt(tile, across * 2.4 + 3, 40) + 4;
  });
  const lipOn = lineOf(picture, scale, (across) => {
    return stepBetween(LOWER_LIP, across) + 9 * (noiseAt(tile, across * 1.4, 90) - 0.5);
  });
  let edgeRow = NaN;
  let edge = 0;
  paintRock(picture, scale, tile, random, walls, (across, down, place) => {
    const top = topOn(across);
    if (down < top - 2) {
      return 0;
    }
    // Only a tall narrow screen sees this high, and only near the middle.
    if (down < -110 && (across < -350 || across > 2450)) {
      return 0;
    }
    const lip = lipOn(across);
    place.light = 1;
    place.pale = 0.8 * smoothStep(130, 0, down - top) + 0.3 * smoothStep(460, 260, down);
    place.moss = 0.26 + 0.16 * smoothStep(200, 460, down);
    place.haze = 0;
    // The left cliff wears a thick coat of leaves.
    const left = smoothStep(620, 380, across);
    place.moss += left * (0.14 + 0.36 * smoothStep(40, 330, down));
    place.light *= 1 - 0.26 * left;
    if (down > lip) {
      place.moss = 0.46 + 0.3 * smoothStep(34, 0, down - lip) + 0.2 * left;
      place.light = 0.94 - 0.24 * smoothStep(620, 790, down) + 0.22 * smoothStep(20, 0, down - lip);
      place.pale = 0;
    } else {
      // The shelf's own dark foot of the wall above it.
      place.light *= 1 - 0.45 * smoothStep(40, 0, lip - down);
    }
    if (across > 880 && across < 1150) {
      const step = stepBetween(MIDDLE_LIP, across);
      if (down > step && down < lip) {
        place.light = 0.85 + 0.35 * smoothStep(12, 0, down - step);
        place.moss = 0.5;
      } else if (down <= step) {
        place.light *= 1 - 0.35 * smoothStep(26, 0, step - down);
      }
    }
    // Behind the water it is wet and dark.
    place.light *= 1 - 0.35 * smoothStep(90, 20, Math.abs(across - 1060)) * smoothStep(200, 260, down);
    // The great shadow over the right.
    if (down !== edgeRow) {
      edgeRow = down;
      edge = stepBetween(SHADOW_EDGE, down) + 26 * (noiseAt(tile, down * 0.8, 12) - 0.5);
    }
    const shadow = smoothStep(edge - 5, edge + 9, across);
    place.light *= 1 - 0.7 * shadow;
    place.pale *= 1 - shadow;
    // Mist: teal in the corner, thinner over the lower wall, dark to the right.
    const corner = Math.exp(-Math.pow((across - 1470) / 250, 2) - Math.pow((down - 440) / 175, 2));
    const low = 0.34 * smoothStep(330, 700, down) * smoothStep(500, 800, across) * smoothStep(2100, 1500, across);
    const deep = 0.42 * shadow * smoothStep(1500, 1750, across);
    place.haze = Math.min(0.9, 0.8 * corner + low + deep + 0.1);
    const dark = smoothStep(1540, 1800, across);
    place.hazeRed = 76 - 48 * dark;
    place.hazeGreen = 138 - 78 * dark - 18 * smoothStep(560, 760, down) * (1 - dark);
    place.hazeBlue = 110 - 60 * dark - 40 * smoothStep(520, 760, down) * (1 - dark);
    return smoothStep(top - 2, top + 1, down);
  });

  // Rusty leaves among the green, high on both sides.
  for (const patch of [[300, 60, 60, 80, 420], [215, 150, 60, 60, 240], [470, 190, 40, 70, 160], [2330, 60, 70, 90, 380], [2300, 160, 60, 60, 200], [-300, 160, 240, 160, 500], [100, 420, 140, 90, 260]]) {
    for (let leaf = 0; leaf < patch[4]; leaf += 1) {
      const turn = random() * 6.3;
      const away = Math.sqrt(random());
      const tone = random();
      pen.fillStyle = "rgba(" + Math.round(104 + 70 * tone) + ", " + Math.round(84 + 40 * tone) + ", 34, " + (0.15 + random() * 0.4) + ")";
      pen.fillRect(patch[0] + Math.cos(turn) * away * patch[2], patch[1] + Math.sin(turn) * away * patch[3], 2 + random() * 4, 2 + random() * 3);
    }
  }
  // Two old trunks in the shade, and the hollow behind them with its light.
  const glow = pen.createRadialGradient(2000, 400, 4, 2000, 400, 96);
  glow.addColorStop(0, "rgba(88, 158, 146, 0.75)");
  glow.addColorStop(0.5, "rgba(52, 112, 104, 0.5)");
  glow.addColorStop(1, "rgba(30, 70, 60, 0)");
  pen.fillStyle = glow;
  pen.save();
  pen.translate(0, -110);
  pen.scale(1, 1.28);
  pen.fillRect(1900, 300, 200, 200);
  pen.restore();
  for (let leaf = 0; leaf < 60; leaf += 1) {
    pen.fillStyle = "rgba(142, 196, 180, " + random() * 0.4 + ")";
    pen.beginPath();
    pen.ellipse(1965 + random() * 85, 330 + random() * 130, 3 + random() * 8, 1 + random() * 3, random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  for (const trunk of [[[1600, -480], [1720, -480], [1700, -90], [1760, 200], [1790, 520], [1610, 540], [1650, 220]], [[1950, -480], [2200, -480], [2140, -90], [2090, 160], [2060, 300], [2090, 520], [2020, 520], [2010, 260]], [[1800, -480], [1900, -480], [1900, -90], [1950, 260], [1985, 540], [1880, 540], [1890, 240]]]) {
    pen.globalAlpha = 0.5;
    fillShape(pen, trunk, "#142a1e");
    pen.globalAlpha = 1;
  }

  // Cracks that shine blue-white.
  pen.lineCap = "round";
  const cracks = [
    [[1880, 108], [1874, 150], [1866, 182], [1858, 238]], [[1836, 4], [1838, 18]], [[2130, 205], [2142, 198], [2148, 210]], [[2166, 272], [2184, 284], [2206, 294]], [[1930, 148], [1936, 158]],
    [[1960, 336], [1966, 356]], [[2144, 104], [2140, 130]], [[1700, 420], [1696, 450], [1688, 470]], [[1062, 262], [1066, 292], [1060, 320]], [[994, 286], [990, 306]], [[2420, 210], [2412, 262]], [[2700, 120], [2690, 210], [2702, 250]], [[2920, 300], [2930, 350]],
  ];
  for (const crack of cracks) {
    drawLine(pen, crack, 9, "rgba(60, 214, 186, 0.14)");
    drawLine(pen, crack, 4.5, "rgba(80, 230, 204, 0.4)");
    drawLine(pen, crack, 1.8, "rgba(214, 255, 246, 0.95)");
  }
  // Mist where the two lowest falls land.
  for (const foot of [[794, 744, 74], [1106, 740, 90], [1030, 424, 60], [1050, 530, 60]]) {
    const mist = pen.createRadialGradient(foot[0], foot[1], 2, foot[0], foot[1], foot[2]);
    mist.addColorStop(0, "rgba(196, 220, 206, 0.6)");
    mist.addColorStop(1, "rgba(150, 190, 164, 0)");
    pen.fillStyle = mist;
    pen.fillRect(foot[0] - foot[2], foot[1] - foot[2], foot[2] * 2, foot[2] * 2);
  }
  // Tufts of blossom on the falls' steps.
  for (const tuft of [[950, 410, 38, 16], [893, 505, 36, 25], [1006, 535, 42, 23], [911, 650, 40, 32], [986, 592, 13, 8], [868, 695, 12, 9], [1368, 490, 24, 14]]) {
    paintPuff(pen, random, tuft, 1);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The falls: each strand's top and foot in the drawing, as [left, right, how far
// down], and a number of its own.
export const FALL_STRANDS = [
  { top: [1002, 1032, 194], foot: [986, 1036, 432], lag: 0.1 },
  { top: [1036, 1059, 221], foot: [1028, 1062, 438], lag: 0.45 },
  { top: [1107, 1127, 231], foot: [1108, 1142, 456], lag: 0.8 },
  { top: [909, 928, 416], foot: [906, 926, 498], lag: 0.3 },
  { top: [945, 962, 428], foot: [946, 963, 504], lag: 0.65 },
  { top: [1014, 1042, 440], foot: [1014, 1044, 530], lag: 0.2 },
  { top: [1062, 1073, 438], foot: [1062, 1075, 534], lag: 0.9 },
  { top: [1077, 1091, 438], foot: [1077, 1094, 536], lag: 0.55 },
  { top: [787, 803, 519], foot: [762, 818, 772], lag: 0.35 },
  { top: [1068, 1109, 541], foot: [1078, 1130, 768], lag: 0.7 },
];

/* ------------------------------------------------------------------ */
/* Roots, trees and the low wall                                        */
/* ------------------------------------------------------------------ */

// Points along a smooth curve through `path` ([across, down, thickness] each).
function curveThrough(path, steps) {
  const points = [];
  for (let index = 0; index + 1 < path.length; index += 1) {
    const before = path[Math.max(0, index - 1)];
    const from = path[index];
    const to = path[index + 1];
    const after = path[Math.min(path.length - 1, index + 2)];
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      const point = [];
      for (let axis = 0; axis < 3; axis += 1) {
        point.push(0.5 * (2 * from[axis] + (to[axis] - before[axis]) * share + (2 * before[axis] - 5 * from[axis] + 4 * to[axis] - after[axis]) * share * share + (3 * from[axis] - before[axis] - 3 * to[axis] + after[axis]) * share * share * share));
      }
      points.push(point);
    }
  }
  points.push(path[path.length - 1]);
  return points;
}

// The colours round a root, from its mossy top to its dark underside.
const ROOT_COLOURS = [[112, 134, 48], [104, 128, 42], [92, 116, 38], [84, 104, 38], [84, 92, 46], [82, 82, 50], [66, 66, 42], [46, 50, 30], [28, 36, 18], [14, 22, 10]];

// Paints one smooth thick root along `path`, `light` bright, with moss on its
// back, bare grooved bark below and a fringe of moss hanging from it.
function paintRoot(pen, random, tile, path, light) {
  const points = curveThrough(path, 14);
  const strips = 22;
  pen.lineCap = "butt";
  for (let strip = 0; strip < strips; strip += 1) {
    const share = strip / (strips - 1);
    for (let index = 0; index + 1 < points.length; index += 1) {
      const from = points[index];
      const to = points[index + 1];
      const wide = (from[2] + to[2]) / 2;
      const offset = (share - 0.5) * wide;
      // Bark runs along the root in grooves; moss is mottled.
      const mottle = noiseAt(tile, index * 2.2 + path[0][0], share * 46 + path[0][1]);
      const spot = Math.min(ROOT_COLOURS.length - 1.001, Math.max(0, (share + (mottle - 0.5) * 0.34) * (ROOT_COLOURS.length - 1)));
      const low = ROOT_COLOURS[Math.floor(spot)];
      const high = ROOT_COLOURS[Math.floor(spot) + 1];
      const tone = light * (0.66 + 0.68 * noiseAt(tile, index * 9 + path[0][1], share * 120));
      const colour = [];
      for (let part = 0; part < 3; part += 1) {
        colour.push(Math.round((low[part] + (high[part] - low[part]) * (spot - Math.floor(spot))) * tone));
      }
      drawLine(pen, [[from[0], from[1] + offset], [to[0] + 0.6, to[1] + offset]], wide / strips + 1.2, "rgb(" + colour.join(",") + ")");
    }
  }
  // Moss hanging from the underside in threads.
  for (let index = 2; index < points.length - 2; index += 1) {
    const point = points[index];
    if (noiseAt(tile, index * 6 + path[0][0], 33) > 0.56) {
      for (let thread = 0; thread < 5; thread += 1) {
        const across = point[0] + (random() - 0.5) * 14;
        const from = point[1] + point[2] * (0.1 + random() * 0.35);
        const tone = light * (0.5 + random() * 0.6);
        drawLine(pen, [[across, from], [across + (random() - 0.5) * 3, from + (0.2 + random() * 0.6) * Math.min(40, point[2] * 0.6)]], 1.2 + random() * 1.6, "rgba(" + Math.round(100 * tone) + ", " + Math.round(122 * tone) + ", " + Math.round(34 * tone) + ", 0.8)");
      }
    }
  }
}

// One puff of blossom, [across, down, half width, half height]: small pale sprays
// with dark red twigs between them, shaded toward its foot.
function paintPuff(pen, random, puff, light) {
  const [middle, level, wide, high] = puff;
  const sprays = Math.round((wide * high) / 12) + 8;
  for (let twig = 0; twig < sprays / 7; twig += 1) {
    const turn = random() * 6.3;
    drawLine(pen, [[middle + Math.cos(turn) * wide * 0.2, level + Math.sin(turn) * high * 0.2 + high * 0.2], [middle + Math.cos(turn) * wide, level + Math.sin(turn) * high]], 0.8 + random() * 1.4, "rgba(92, 38, 36, 0.8)");
  }
  for (let spray = 0; spray < sprays; spray += 1) {
    const turn = random() * 6.3;
    const away = Math.pow(random(), 0.55) * (0.82 + 0.3 * random());
    const across = middle + Math.cos(turn) * away * wide;
    const down = level + Math.sin(turn) * away * high;
    const height = (level - down) / high;
    const tone = light * (0.62 + 0.24 * height + random() * 0.32);
    const lean = random() * 3.2;
    for (let petal = 0; petal < 6; petal += 1) {
      const shade = tone * (0.72 + random() * 0.42);
      pen.fillStyle = "rgb(" + Math.round(226 * shade) + ", " + Math.round(206 * shade) + ", " + Math.round(200 * shade) + ")";
      pen.beginPath();
      pen.ellipse(across + (petal - 3) * 1.5 * Math.cos(lean) + (random() - 0.5) * 4, down + (petal - 3) * 1.5 * Math.sin(lean) + (random() - 0.5) * 4, 1.2 + random() * 2.2, 0.8 + random() * 1.1, random() * 3, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// A blossom tree: red limbs (paths with thickness) and puffs at their ends.
function paintTree(pen, random, limbs, puffs, light) {
  pen.lineCap = "round";
  for (const limb of limbs) {
    const points = curveThrough(limb, 10);
    for (let index = 0; index + 1 < points.length; index += 1) {
      const from = points[index];
      const to = points[index + 1];
      drawLine(pen, [from, to], from[2], "#371c17");
      drawLine(pen, [[from[0] + from[2] * 0.16, from[1] - from[2] * 0.12], [to[0] + to[2] * 0.16, to[1] - to[2] * 0.12]], from[2] * 0.55, "rgba(" + Math.round(136 * light) + ", " + Math.round(66 * light) + ", " + Math.round(52 * light) + ", 0.9)");
    }
  }
  for (const puff of puffs) {
    paintPuff(pen, random, puff, light);
  }
}

// Goes over everything painted so far with leaves: green parts break up into a
// mat of them, bare parts get grain. Too fine to show at low quality.
function roughen(picture, scale, tile) {
  const { canvas, pen } = picture;
  const image = pen.getImageData(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < canvas.height; row += 1) {
    const down = picture.top + row / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const spot = (row * canvas.width + column) * 4;
      if (image.data[spot + 3] === 0) {
        continue;
      }
      const across = picture.left + column / scale;
      const green = smoothStep(8, 34, image.data[spot + 1] - image.data[spot + 2] * 1.3);
      const tone = 1 + (leafAt(tile, across * 1.2, down * 1.2) - 0.5) * (0.3 + 0.7 * green);
      image.data[spot] *= tone;
      image.data[spot + 1] *= tone;
      image.data[spot + 2] *= tone;
    }
  }
  pen.putImageData(image, 0, 0);
}

// The top of the green mound on the left, of the low wall on the right, and of
// the ground under the right-hand trees.
const LEFT_MOUND = [[-1750, 470], [-1400, 530], [-1050, 486], [-700, 524], [-480, 490], [-300, 520], [0, 545], [130, 518], [260, 540], [330, 574], [420, 606], [520, 650], [600, 700], [700, 740], [780, 780], [840, 806]];
const RIGHT_WALL = [[1210, 790], [1300, 752], [1390, 700], [1480, 640], [1560, 596], [1640, 566], [1700, 560], [1780, 566], [1850, 562], [1900, 584], [1990, 572], [2100, 580], [2200, 566], [2320, 580], [2500, 552], [2800, 566], [4150, 530]];

// Everything between the cliffs and the flowers: the mossy mound with its great
// roots and blossom tree on the left, and on the right the low dark wall, more
// roots and the trees that lean out of the shade.
export function paintBanks(random, scale, tile) {
  const picture = openPicture(-1750, 240, 4150, 850, scale);
  const { pen } = picture;
  const walls = [
    { lineAt: (across) => { return stepBetween(LEFT_MOUND, across); }, foot: 850, from: -1790, to: 850, sizeAt: () => { return 1.5; }, tall: 0.5 },
    { lineAt: (across) => { return stepBetween(RIGHT_WALL, across); }, foot: 850, from: 1200, to: 4190, sizeAt: () => { return 0.9; }, tall: 0.75 },
  ];
  const topOn = lineOf(picture, scale, (across) => {
    let top = 9999;
    if (across < 840) {
      top = stepBetween(LEFT_MOUND, across);
    } else if (across > 1210) {
      top = stepBetween(RIGHT_WALL, across);
    }
    return top + 8 * (noiseAt(tile, across * 1.7, 60) - 0.5);
  });
  paintRock(picture, scale, tile, random, walls, (across, down, place) => {
    const top = topOn(across);
    if (down < top - 2) {
      return 0;
    }
    place.haze = 0.06;
    place.hazeRed = 62;
    place.hazeGreen = 108;
    place.hazeBlue = 70;
    if (across < 840) {
      place.moss = 0.8;
      place.light = 1 - 0.78 * smoothStep(20, 190, down - top);
      place.pale = 0;
    } else if (across > 1210) {
      place.moss = 0.42 + 0.5 * smoothStep(46, 0, down - top) + 0.34 * smoothStep(1760, 1560, across);
      place.light = 0.6 + 0.4 * smoothStep(1760, 1500, across) - 0.22 * smoothStep(60, 220, down - top) + 0.4 * smoothStep(16, 0, down - top);
      place.pale = 0;
      place.haze = 0.05 + 0.16 * smoothStep(1500, 1300, across);
    }
    return smoothStep(top - 1.5, top + 1.5, down);
  });

  // Splintered dead spires in the mist, and a bare branch.
  for (const spire of [[1546, 326, 18, 250], [1590, 312, 13, 90], [1486, 470, 12, 130], [1342, 478, 12, 60]]) {
    const [middle, top, wide, tall] = spire;
    fillShape(pen, [[middle - wide, top + tall], [middle - wide * 0.7, top + tall * 0.4], [middle - 3, top], [middle + 4, top + 8], [middle + wide * 0.8, top + tall * 0.3], [middle + wide, top + tall]], "#38593f");
    fillShape(pen, [[middle + 1, top + 6], [middle + wide * 0.8, top + tall * 0.3], [middle + wide, top + tall], [middle + wide * 0.3, top + tall]], "#5d7a50");
  }
  drawLine(pen, [[1560, 266], [1576, 288], [1604, 306], [1624, 332]], 4, "#2c4a38");
  drawLine(pen, [[1600, 304], [1606, 280], [1600, 262]], 2.4, "#2c4a38");

  // The right-hand roots, back to front, and the tongue that runs out over the
  // far end of the milk.
  const right = [
    [[1640, 570, 20], [1600, 610, 38], [1520, 664, 46], [1420, 716, 40], [1330, 748, 26], [1262, 760, 10]],
    [[1660, 600, 24], [1640, 660, 44], [1560, 706, 56], [1450, 742, 50], [1360, 770, 30], [1280, 786, 10]],
    [[1596, 584, 22], [1634, 640, 34], [1644, 700, 38], [1630, 768, 26]],
    [[1600, 636, 20], [1530, 690, 28], [1470, 700, 22], [1400, 706, 14], [1320, 726, 8]],
    [[1860, 770, 22], [1760, 766, 52], [1650, 778, 48], [1560, 792, 26], [1490, 806, 8]],
    [[1300, 764, 18], [1200, 766, 30], [1080, 770, 28], [1010, 776, 18], [958, 794, 6]],
  ];
  for (let index = 0; index < right.length; index += 1) {
    paintRoot(pen, random, tile, right[index].map((point) => { return [point[0], point[1], point[2] * 1.2]; }), 0.8 + 0.05 * index);
  }
  // The left mound's roots.
  fillShape(pen, [[-420, 800], [-200, 752], [150, 744], [300, 700], [420, 682], [540, 710], [610, 768], [580, 812], [-300, 812]], "#0f1a0b");
  const left = [
    [[-1750, 600, 40], [-500, 580, 44], [-160, 612, 40], [60, 632, 34], [210, 616, 30], [330, 612, 18]],
    [[-1750, 700, 44], [-520, 690, 46], [-240, 706, 36], [-60, 740, 22]],
    [[204, 570, 18], [178, 626, 28], [150, 690, 24], [128, 742, 12]], [[262, 580, 14], [268, 640, 24], [248, 700, 20], [226, 736, 10]], [[96, 610, 14], [70, 670, 22], [40, 736, 14]],
    [[-420, 800, 26], [-160, 776, 40], [20, 752, 44], [160, 722, 50], [290, 676, 54], [420, 648, 54], [540, 680, 54], [622, 728, 46], [700, 768, 28], [756, 794, 12]],
    [[566, 800, 14], [640, 764, 34], [722, 740, 40], [788, 758, 28], [842, 804, 6]],
    [[770, 756, 14], [812, 782, 10], [826, 808, 4]], [[736, 764, 12], [764, 790, 10], [772, 810, 4]],
    [[290, 806, 10], [470, 798, 16], [650, 806, 9]],
  ];
  for (let index = 0; index < left.length; index += 1) {
    paintRoot(pen, random, tile, left[index].map((point) => { return [point[0], point[1], point[2] * 1.35]; }), 0.9 + 0.02 * index);
  }
  if (scale > 0.4) {
    roughen(picture, scale, tile);
  }
  paintTree(pen, random, [
    [[1784, 556, 12], [1790, 500, 9], [1770, 440, 7], [1740, 380, 5]], [[1788, 510, 7], [1840, 440, 5], [1826, 370, 3]], [[1800, 440, 5], [1870, 410, 4], [1906, 350, 2]], [[1770, 450, 4], [1700, 440, 3], [1664, 410, 2]],
  ], [[1700, 390, 34, 32], [1735, 330, 50, 36], [1790, 370, 58, 40], [1842, 352, 42, 34], [1764, 428, 40, 24], [1722, 298, 22, 14]], 0.82);
  paintTree(pen, random, [
    [[1650, 580, 12], [1620, 540, 9], [1596, 490, 6]], [[1640, 566, 8], [1560, 560, 6], [1500, 570, 3]], [[1630, 550, 6], [1690, 500, 3], [1650, 470, 2]], [[1654, 580, 6], [1700, 560, 3], [1730, 540, 2]],
  ], [[1586, 436, 58, 34], [1596, 484, 50, 36], [1546, 500, 28, 26], [1510, 548, 32, 22], [1512, 590, 34, 28], [1560, 552, 20, 14]], 0.9);

  // The great tree on the left.
  paintTree(pen, random, [
    [[330, 652, 26], [338, 600, 22], [364, 556, 18], [410, 500, 13], [440, 440, 8]], [[350, 580, 14], [300, 552, 9], [330, 520, 6], [290, 470, 4]], [[380, 536, 12], [470, 520, 9], [530, 470, 6], [560, 400, 4]],
    [[400, 510, 8], [350, 440, 6], [310, 400, 3]], [[420, 480, 7], [420, 400, 5], [410, 350, 3]], [[430, 530, 8], [500, 570, 6], [560, 600, 4], [630, 610, 2]], [[372, 560, 12], [420, 580, 9], [440, 620, 6], [420, 650, 4]], [[530, 470, 4], [610, 440, 3], [670, 420, 1.5]],
  ], [
    [318, 396, 66, 30], [252, 420, 40, 24], [226, 472, 32, 20], [414, 340, 40, 36], [400, 384, 62, 38], [470, 366, 44, 30], [540, 356, 46, 44], [566, 410, 48, 42], [500, 426, 48, 34], [436, 440, 42, 26],
    [342, 494, 36, 20], [330, 524, 28, 14], [404, 540, 26, 24], [478, 488, 44, 34], [540, 498, 52, 36], [570, 548, 38, 38], [504, 560, 40, 34], [516, 612, 38, 26], [636, 610, 44, 24], [598, 658, 18, 13],
  ], 1);
  drawLine(pen, [[210, 634], [206, 662], [202, 688]], 7, "rgba(80, 230, 204, 0.35)");
  drawLine(pen, [[210, 634], [206, 662], [202, 688]], 2.2, "rgba(214, 255, 246, 0.95)");
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* Ground, flowers and carved stone                                     */
/* ------------------------------------------------------------------ */

// Two clumps of flowers side by side, white and red, on a clear ground.
export function paintFlowers(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * 2;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  const kinds = [[[214, 208, 184], [178, 176, 140]], [[198, 58, 40], [150, 40, 32]]];
  for (let kind = 0; kind < 2; kind += 1) {
    const left = kind * 100;
    for (let blade = 0; blade < 110; blade += 1) {
      const across = left + 14 + random() * 72;
      const tone = 0.7 + random() * 0.4;
      drawLine(pen, [[across, 100], [across + (random() - 0.5) * 18, 16 + random() * 62]], 2 + random() * 3.4, "rgb(" + Math.round(104 * tone) + ", " + Math.round(122 * tone) + ", " + Math.round(46 * tone) + ")");
    }
    for (let flower = 0; flower < 17; flower += 1) {
      const across = left + 14 + random() * 72;
      const down = 14 + random() * 60;
      const tone = 1.08 - 0.45 * (down / 90) + random() * 0.14;
      const colour = kinds[kind][Math.floor(random() * 1.4)];
      pen.fillStyle = "rgb(" + Math.round(colour[0] * tone) + ", " + Math.round(colour[1] * tone) + ", " + Math.round(colour[2] * tone) + ")";
      for (let petal = 0; petal < 5; petal += 1) {
        const turn = (petal / 5) * Math.PI * 2 + flower;
        pen.beginPath();
        pen.ellipse(across + Math.cos(turn) * 3.6, down + Math.sin(turn) * 2.6, 3.4, 2.2, turn, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  return canvas;
}

// Mossy ground from above, tiling, with a few pale petals on it.
export function paintMossGround(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = TILE_SIZE / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share, row * share);
      const leaf = noiseAt(tile, column * share * 4 + 30, row * share * 4 + 60);
      const tone = 0.42 + 0.5 * broad + 0.55 * (leaf - 0.5);
      const spot = (row * size + column) * 4;
      image.data[spot] = 104 * tone + 12;
      image.data[spot + 1] = 122 * tone + 16;
      image.data[spot + 2] = 44 * tone + 10;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  for (let petal = 0; petal < 260; petal += 1) {
    pen.fillStyle = "rgba(206, 202, 172, " + (0.3 + random() * 0.6) + ")";
    pen.fillRect(random() * size, random() * size, size * 0.008, size * 0.006);
  }
  return canvas;
}

// Pale carved stone, `size` points square and tiling: broad stains, fine cracks,
// rows of cut signs that are half worn away, and moss creeping in.
export function paintCarvedStone(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = TILE_SIZE / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share + 50, row * share + 20);
      const pit = noiseAt(tile, column * share * 5, row * share * 5);
      const next = noiseAt(tile, column * share * 5 + 1.4, row * share * 5 + 1.4);
      const stain = 0.45 * smoothStep(0.45, 0.95, noiseAt(tile, column * share * 2 + 90, row * share * 2 + 140));
      const tone = 0.8 + 0.24 * broad + (pit - next) * 1.1;
      const spot = (row * size + column) * 4;
      image.data[spot] = 196 * tone * (1 - 0.34 * stain);
      image.data[spot + 1] = 198 * tone * (1 - 0.24 * stain);
      image.data[spot + 2] = 172 * tone * (1 - 0.36 * stain);
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const unit = size / 100;
  // Rows of cut signs: short strokes and hooks, light on one side.
  for (const block of [[8, 12, 5, 9], [56, 20, 4, 7], [30, 62, 6, 8], [74, 70, 4, 9]]) {
    for (let line = 0; line < block[2]; line += 1) {
      for (let sign = 0; sign < block[3]; sign += 1) {
        if (random() < 0.3) {
          continue;
        }
        const across = (block[0] + sign * 2.5) * unit;
        const down = (block[1] + line * 3.1) * unit;
        const long = (0.7 + random() * 1.5) * unit;
        const hook = (random() - 0.5) * 1.8 * unit;
        const fade = 0.2 + random() * 0.4;
        drawLine(pen, [[across + 0.2 * unit, down + 0.2 * unit], [across + 0.2 * unit, down + long], [across + hook, down + long]], 0.42 * unit, "rgba(250, 250, 226, " + fade * 0.7 + ")");
        drawLine(pen, [[across, down], [across, down + long], [across + hook, down + long]], 0.42 * unit, "rgba(58, 70, 50, " + fade + ")");
      }
    }
  }
  for (let crack = 0; crack < 9; crack += 1) {
    let across = random() * size;
    let down = random() * size;
    const points = [[across, down]];
    const turn = random() * 6.3;
    for (let step = 0; step < 9; step += 1) {
      across += Math.cos(turn + (random() - 0.5) * 1.6) * size * 0.022;
      down += Math.sin(turn + (random() - 0.5) * 1.6) * size * 0.022;
      points.push([across, down]);
    }
    drawLine(pen, points, 0.24 * unit, "rgba(46, 58, 40, 0.6)");
  }
  return canvas;
}

// Fishing: the dunes and the shore painted for the Simulant Past, and
// what the ground underfoot is made of (see ponds/simulant-past.js).
//
// Everything over the water is in the places of the drawing described in
// simulant-past-sky.js.

import { drawLine, finishPicture, openPicture, paintSoftly, waterDepthAt } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { SHOT, VEIL_COLOUR, blend, inkOf, warmBySun } from "./simulant-past-sky.js";
import { addRuins, addTemple } from "./simulant-past-ruins.js";
import { addRock } from "./simulant-past-stone.js";
import { addReeds, addSpike, addStalk, addTrees, addTuft } from "./simulant-past-trees.js";

/* ------------------------------------------------------------------ */
/* The dunes behind the lake                                            */
/* ------------------------------------------------------------------ */

// The tops of the dunes, furthest first, by how far across the drawing.
const DUNES = [
  [[-1900, 636], [-700, 628], [-200, 640], [420, 652], [700, 642], [820, 652], [960, 634], [1010, 628], [1100, 640], [1190, 626], [1262, 622], [1360, 638], [1480, 650], [1600, 636], [1690, 618], [1860, 610], [2100, 626], [2700, 616], [3500, 630]],
  [[-1900, 668], [-900, 672], [-300, 664], [0, 690], [420, 696], [560, 688], [700, 676], [800, 670], [960, 652], [1060, 664], [1150, 662], [1300, 658], [1420, 676], [1560, 694], [1700, 690], [2000, 668], [2440, 662], [3500, 680]],
  [[-1900, 712], [-600, 706], [0, 728], [420, 724], [640, 742], [800, 716], [960, 700], [1100, 692], [1300, 700], [1520, 716], [1700, 712], [3500, 716]],
];

// Lays the smaller crests that run across a dune over its `colour`: each is sharp along its
// top, with its near side in the shade, and they come and go. They lie closer together
// further out.
function rippleOver(tile, across, down, front, colour) {
  const far = Math.max(8, down - 598);
  const warp = 3.6 * noiseAt(tile, across * 0.2 + front * 60, down * 0.3 + 15) + 0.12 * noiseAt(tile, across * 1.1, down + 40);
  const place = 1.5 * Math.log(far / 8) + warp + across * 0.0011;
  const under = place - Math.floor(place);
  // The crest is about as wide as three of the drawing's points, or it would show as steps.
  const crest = Math.min(0.3, 5.5 / far);
  const strength = smoothStep(0.42, 0.68, noiseAt(tile, across * 0.3 + front * 33 + 9, down * 0.45 + 120));
  const shaded = blend(colour, [122, 84, 88], 0.62 * strength * Math.exp(-under * 3) * smoothStep(0, crest, under) * smoothStep(1, 0.7, under));
  return blend(shaded, [255, 216, 164], 0.45 * strength * smoothStep(0.66, 1 - crest * 0.5, under) * smoothStep(1, 1 - crest * 0.5, under));
}

// The colour of the dunes at a place, with how much of it there is. `foot` is how far
// down they go there.
function duneAt(tile, across, down, foot) {
  // Nothing below the shore: the lake is there.
  if (down > foot) {
    return [150, 106, 80, 0];
  }
  let front = -1;
  let depth = 0;
  for (let index = 0; index < DUNES.length; index += 1) {
    const ragged = (noiseAt(tile, across * 0.2 + index * 70, 30 + index * 50) - 0.5) * 11;
    const top = stepBetween(DUNES[index], across) + ragged;
    if (down > top) {
      front = index;
      depth = down - top;
    }
  }
  if (front < 0) {
    return [236, 204, 190, 0];
  }
  // Sand on the slopes, golden grass where it lies flatter.
  const slope = noiseAt(tile, across * 0.34 + down * 0.5 + front * 40, down * 1.1);
  const light = Math.min(1, Math.max(0, 0.62 + (slope - noiseAt(tile, across * 0.34 + 5 + down * 0.5 + front * 40, down * 1.1 + 5)) * 2.4));
  let colour = blend([146, 104, 92], [228, 170, 124], light);
  const grass = noiseAt(tile, across * 0.5 + 12 + front * 90, down * 2.3 + 50);
  const gold = blend([198, 146, 72], [240, 196, 112], noiseAt(tile, across * 2.6, down * 5));
  colour = blend(colour, gold, (0.25 + 0.3 * front) * smoothStep(0.34, 0.62, grass));
  colour = rippleOver(tile, across, down, front, colour);
  // The sun catches every crest; hollows are plum.
  colour = blend(colour, [255, 222, 176], 0.8 * Math.exp(-depth / 3.2));
  colour = blend(colour, [112, 90, 112], 0.42 * smoothStep(0.44, 0.24, slope) * smoothStep(4, 18, depth));
  // Further dunes are paler.
  colour = blend(colour, [226, 190, 186], [0.46, 0.22, 0.05][front]);
  return [colour[0], colour[1], colour[2], 255 * smoothStep(0, 2, depth)];
}

// How far down the land with the ruins and trees on it goes at a place. It stands further
// out than the shore, which passes before it as the player moves along the bank, so it
// ends above the shore's foot some way to both sides too.
function landFootAt(across) {
  return Math.min(shoreFootAt(across - 230), shoreFootAt(across), shoreFootAt(across + 230)) - 7;
}

// The dunes alone, coarse and wide: they go on past both ends of the picture under this
// one, for a wide window.
export function paintWideDunes(tile, scale, step) {
  const picture = openPicture(-2700, 600, 4500, 960, scale);
  const soft = paintSoftly(picture, step, (across, down) => {
    return duneAt(tile, across, down, shoreFootAt(across) - 7);
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, -2700, 600, 7200, 360);
  warmBySun(picture, 0.72, 480);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The land behind the lake, with its ruins and trees, from the horizon down to behind the
// shore. `step` is how coarse its soft colours are.
export function paintDunes(random, grime, scale, step) {
  const { tile } = grime;
  const picture = openPicture(-1300, 420, 2760, 880, scale);
  const { pen } = picture;
  const soft = paintSoftly({ left: -1300, top: 600, right: 2760, bottom: 880 }, step, (across, down) => {
    return duneAt(tile, across, down, landFootAt(across));
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, -1300, 600, 4060, 280);
  // Nothing on the land may hang over the far edge of the lake.
  pen.save();
  pen.beginPath();
  pen.moveTo(-1300, 420);
  pen.lineTo(2760, 420);
  for (let across = 2760; across >= -1300; across -= 20) {
    pen.lineTo(across, landFootAt(across));
  }
  pen.closePath();
  pen.clip();
  addTrees(pen, random, tile, scale, true);
  addTemple(pen, random, grime);
  addRuins(pen, random, grime);
  addTrees(pen, random, tile, scale, false);
  pen.restore();
  // Drifts of pink among the grass, and tufts of it.
  for (let drift = 0; drift < 11; drift += 1) {
    const middle = -1200 + random() * 3900;
    const level = 690 + random() * 36;
    for (let spike = 0; spike < 16; spike += 1) {
      const across = middle + (random() - 0.5) * 120;
      const down = level + random() * 8;
      // None on the walls of the building.
      if (across > -480 && across < 520 && down < 720) {
        continue;
      }
      addSpike(pen, random, across, down, 6 + random() * 7, 0.2);
    }
  }
  for (let tuft = 0; tuft < 260; tuft += 1) {
    const across = -1300 + random() * 4060;
    const down = 676 + random() * 80;
    const tall = 3 + random() * 5;
    // None on the walls, in the pit or out on the lake.
    if ((across > -480 && across < 520 && down < 720) || (across > 1284 && across < 1606 && down < 708) || down > landFootAt(across)) {
      continue;
    }
    addTuft(pen, random, across, down, tall);
  }
  warmBySun(picture, 0.72, 480);
  return finishPicture(picture, 60, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The shore                                                            */
/* ------------------------------------------------------------------ */

// Where the lake ends, by how far across the drawing: furthest straight ahead, coming
// round nearer on both sides.
const SHORE_FOOT = [
  [-1900, 1010], [-1200, 930], [-700, 860], [-374, 818], [-100, 784], [200, 756], [420, 744], [640, 738], [860, 740], [1040, 746], [1220, 752], [1400, 760], [1600, 778], [1800, 800], [2060, 836], [2500, 900], [3000, 966], [3500, 1010],
];
// How high (the drawing's points) its raised rim of bare earth stands over the water.
const RIM_TALL = [
  [-1900, 290], [-1000, 170], [-600, 84], [-374, 58], [-160, 40], [60, 46], [260, 30], [480, 18], [640, 13], [800, 15], [930, 26], [1010, 50], [1090, 68], [1170, 58], [1260, 38], [1400, 44], [1540, 36], [1700, 46], [1900, 74], [2100, 104], [2600, 190], [3500, 310],
];

// How far down the drawing the lake ends at a place across it.
export function shoreFootAt(across) {
  return stepBetween(SHORE_FOOT, across);
}

// How far out (metres) that is.
export function shoreDepthAt(across) {
  return waterDepthAt(SHOT, shoreFootAt(across));
}

// The colour of the shore at a place, with how much of it there is: grass on top, a
// worn ridge that catches the sun, and its shaded face going down to the water.
function shoreAt(tile, across, down) {
  const foot = shoreFootAt(across);
  const tall = stepBetween(RIM_TALL, across);
  const bumps = (noiseAt(tile, across * 0.3 + 40, 90) - 0.5) * tall * 0.9 + (noiseAt(tile, across * 1.3 + 7, 170) - 0.5) * tall * 0.22;
  const ridge = foot - tall - bumps;
  if (down < ridge) {
    return [150, 106, 80, 0];
  }
  const share = (down - ridge) / Math.max(4, foot - ridge);
  // Rills run down its face.
  const rill = noiseAt(tile, across * 1.9 + down * 0.8, share * 16 + 30) * 0.55 + noiseAt(tile, across * 0.6 + down * 0.4 + 90, share * 9) * 0.45;
  const lumps = noiseAt(tile, across * 1.4 + 60, down * 2.2) * 0.6 + noiseAt(tile, across * 4.6, down * 6 + 30) * 0.4;
  const lit = Math.min(1, Math.max(0, 0.5 + (rill - 0.5) * 0.9 + (lumps - 0.5) * 1.7));
  let colour = blend([94, 64, 58], [176, 122, 88], lit);
  colour = blend(colour, [232, 180, 126], 0.85 * Math.exp(-share * 7) * (0.5 + lit * 0.5));
  // Patches of grass and grey mud on it.
  const patch = noiseAt(tile, across * 0.42 + 130, down * 1.4 + 20);
  colour = blend(colour, blend([190, 138, 60], [242, 196, 100], noiseAt(tile, across * 3, down * 4)), 0.8 * smoothStep(0.54, 0.7, patch) * smoothStep(0.75, 0.3, share));
  colour = blend(colour, [104, 90, 80], 0.6 * smoothStep(0.45, 0.25, patch) * smoothStep(0.3, 0.8, share));
  // Wet and dark at the water's edge.
  colour = blend(colour, [66, 50, 50], 0.72 * smoothStep(0.86, 0.99, share));
  return [colour[0], colour[1], colour[2], 255 * smoothStep(0, 2.4, down - ridge)];
}

// The shore from `left` to `right` across the drawing, with what grows on it. `fade` lets
// its ends melt into a wider, coarser picture of the same shore behind it.
export function paintShore(random, grime, left, right, scale, step, fade) {
  const { tile } = grime;
  const top = 530;
  let bottom = 0;
  for (const across of [left, right, 840]) {
    bottom = Math.max(bottom, shoreFootAt(across));
  }
  const picture = openPicture(left, top, right, bottom + 2, scale);
  const { pen } = picture;
  const soft = paintSoftly(picture, step, (across, down) => {
    if (down > shoreFootAt(across) + 1.5) {
      return [66, 50, 50, 0];
    }
    return shoreAt(tile, across, down);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, left, top, right - left, bottom + 2 - top);
  const plants = Math.round((right - left) * 0.42);
  for (let plant = 0; plant < plants; plant += 1) {
    const across = left + random() * (right - left);
    const foot = shoreFootAt(across);
    const tall = stepBetween(RIM_TALL, across);
    // How many points a metre is there.
    const metre = 1 / (SHOT.pointShare * shoreDepthAt(across));
    const bumps = (noiseAt(tile, across * 0.3 + 40, 90) - 0.5) * tall * 0.9;
    const down = foot - tall - bumps + 2 + random() * random() * tall * 0.6;
    const clump = noiseAt(tile, across * 0.36 + 60, 40);
    // The steep dunes are bare sand.
    if (tall > 34 && across > 960 && random() < 0.8) {
      continue;
    }
    const kind = random();
    if (kind < 0.1 && clump > 0.55) {
      addStalk(pen, random, across, down, metre * (0.4 + random() * 0.5));
    } else if (kind < 0.42 && clump < 0.44) {
      addSpike(pen, random, across, down, metre * (0.26 + random() * 0.24), random() * 0.7);
    } else {
      addTuft(pen, random, across, down + 1, metre * (0.1 + random() * 0.14));
    }
  }
  // Reeds where the ground is wet, and a black rock with its foot in the lake.
  for (const reeds of [[930, 0.45], [980, 0.5], [170, 0.4], [1690, 0.5], [1740, 0.55], [-220, 0.5], [2160, 0.6], [-560, 0.6]]) {
    if (reeds[0] > left && reeds[0] < right) {
      const metre = 1 / (SHOT.pointShare * shoreDepthAt(reeds[0]));
      addReeds(pen, random, reeds[0], shoreFootAt(reeds[0]) - 3, metre * reeds[1] * 1.5, -0.62);
    }
  }
  if (left < 1500 && right > 1700) {
    addRock(pen, random, tile, [1625, shoreFootAt(1625), 104, 27], [[34, 28, 38], [62, 52, 62], [150, 122, 124]], [[92, 66, 60], [130, 92, 76]]);
  }
  warmBySun(picture, 0.34, 420);
  return finishPicture(picture, fade, "150, 106, 80");
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

// The bare earth you stand on: dark ground with roots over it and fallen pink petals,
// which fades away toward its edges.
export function paintRoots(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 2;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size / 2);
  const share = 256 / size;
  for (let row = 0; row < size / 2; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const aside = (column / size - 0.5) * 2;
      const along = (row / size - 0.25) * 4;
      const ragged = (noiseAt(tile, column * share * 1.4, row * share * 1.4 + 30) - 0.5) * 0.7;
      const cover = smoothStep(1, 0.72, Math.sqrt(aside * aside + along * along) + ragged);
      const lumps = noiseAt(tile, column * share * 3 + 40, row * share * 3 + 90);
      const grain = noiseAt(tile, column * share * 9 + 9, row * share * 9);
      const tone = 0.5 + 0.7 * lumps + 0.5 * (grain - 0.5);
      const spot = (row * size + column) * 4;
      image.data[spot] = 104 * tone;
      image.data[spot + 1] = 78 * tone;
      image.data[spot + 2] = 72 * tone;
      image.data[spot + 3] = 255 * Math.max(0.08, cover);
    }
  }
  pen.putImageData(image, 0, 0);
  const scale = size / 100;
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.globalCompositeOperation = "source-atop";
  pen.lineCap = "round";
  for (let root = 0; root < 34; root += 1) {
    const points = [[50 + (random() - 0.5) * 84, random() * 50]];
    let heading = random() * 6.283;
    for (let step = 0; step < 12; step += 1) {
      const last = points[points.length - 1];
      heading += (random() - 0.5) * 0.9;
      points.push([last[0] + Math.cos(heading) * 2.2, last[1] + Math.sin(heading) * 2.2]);
    }
    const wide = 0.18 + random() * 0.4;
    drawLine(pen, points.map((point) => { return [point[0] + 0.12, point[1] - 0.16]; }), wide * 1.3, "rgba(38, 24, 28, 0.6)");
    drawLine(pen, points, wide, "rgba(132, 82, 70, 0.95)");
    drawLine(pen, points.map((point) => { return [point[0] - wide * 0.1, point[1] + wide * 0.2]; }), wide * 0.3, "rgba(214, 154, 124, 0.7)");
  }
  // Petals lie in drifts.
  for (let petal = 0; petal < 1500; petal += 1) {
    const across = random() * 100;
    const along = random() * 50;
    if (noiseAt(tile, across * 5 + 11, along * 5 + 60) < 0.42 + random() * 0.24) {
      continue;
    }
    const turn = random() * 3.1;
    const long = 0.24 + random() * 0.26;
    pen.fillStyle = "rgba(40, 24, 30, 0.45)";
    pen.beginPath();
    pen.ellipse(across + 0.1, along - 0.12, long, long * 0.5, turn, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = inkOf(blend([196, 128, 140], [248, 212, 206], random()), 1);
    pen.beginPath();
    pen.ellipse(across, along, long, long * 0.45, turn, 0, Math.PI * 2);
    pen.fill();
  }
  return canvas;
}

// How many kinds of plant the cards show.
export const PLANT_KINDS = 2;

// The pictures on the cards of plants near to, side by side: pink spikes and dry stalks.
export function paintPlants(random, size) {
  const picture = openPicture(0, 0, 100 * PLANT_KINDS, 100, size / 100);
  const { pen, canvas } = picture;
  pen.lineCap = "round";
  for (let spike = 0; spike < 5; spike += 1) {
    addSpike(pen, random, 16 + spike * 17 + (random() - 0.5) * 8, 100, 48 + random() * 48, random() * 0.35);
  }
  for (let stalk = 0; stalk < 6; stalk += 1) {
    addStalk(pen, random, 150 + (random() - 0.5) * 56, 100, 46 + random() * 46);
  }
  // Under the edges, so that they do not blend into black.
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(196, 138, 62, 0.1)";
  pen.fillRect(0, 0, 100 * PLANT_KINDS, 100);
  return canvas;
}

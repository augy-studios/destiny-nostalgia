// Fishing: the sky and the far plain painted for the Simulant Past (see
// ponds/simulant-past.js).
//
// Everything is in the places of a drawing 1680 wide and 945 high: the view over the
// golden dunes into the low sun, with the horizon 606 down it. Colours are written as
// they should look on the screen (see scene-paintings.js).

import { drawLine, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the view across the drawing, its horizon, and how much of a metre one
// of its points is, one metre out.
export const SHOT = { middle: 840, seaLine: 606, pointShare: 0.00088 };

// The colour of the warm haze, under the edges of every picture.
export const VEIL_COLOUR = "236, 204, 190";

// Where the sun stands, and the Traveler behind the cloud, and how big that is.
const SUN = [786, 562];
const TRAVELER = [1068, 474];
const TRAVELER_SIZE = 121;

// The top of the great heap of cloud, by how far across the drawing.
const HEAP_TOP = [
  [780, 500], [840, 446], [900, 418], [944, 398], [950, 366], [972, 344], [968, 312], [984, 286], [1010, 268], [1044, 260], [1062, 274], [1070, 292],
  [1098, 278], [1116, 246], [1122, 222], [1150, 204], [1190, 196], [1238, 190], [1262, 206], [1300, 220], [1340, 212], [1390, 222], [1440, 204],
  [1500, 208], [1560, 192], [1620, 182], [1680, 166], [1820, 150], [2000, 176], [2300, 168], [2700, 220], [3400, 250],
];

// Goes from one colour ([red, green, blue]) to another.
export function blend(from, to, share) {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];
}

// A colour as a canvas takes it.
export function inkOf(colour, cover) {
  return "rgba(" + Math.round(colour[0]) + ", " + Math.round(colour[1]) + ", " + Math.round(colour[2]) + ", " + cover + ")";
}

// Lays the light of the low sun over what is painted, so that whatever stands near it
// is lost in the glare: `strength` (0 to 1) at the sun, none `reach` points away.
export function warmBySun(picture, strength, reach) {
  const { pen, left, top, right, bottom } = picture;
  const glare = pen.createRadialGradient(SUN[0], SUN[1], 20, SUN[0], SUN[1], reach);
  glare.addColorStop(0, "rgba(255, 246, 230, " + strength + ")");
  glare.addColorStop(0.3, "rgba(255, 234, 208, " + strength * 0.6 + ")");
  glare.addColorStop(0.65, "rgba(250, 214, 190, " + strength * 0.24 + ")");
  glare.addColorStop(1, "rgba(240, 200, 186, 0)");
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = glare;
  pen.fillRect(left, top, right - left, bottom - top);
  pen.restore();
}

// The puffs the heap of cloud is made of: [across, down, size, how far forward] each,
// big ones low down and small ones along its top.
function makePuffs(random) {
  const puffs = [];
  for (let across = 800; across < 3500; across += 15) {
    const top = stepBetween(HEAP_TOP, across);
    const far = 1 + smoothStep(1600, 2600, across) * 0.6;
    const small = (13 + random() * 22) * far;
    puffs.push([across + random() * 12, top + small * (0.8 + random() * 0.3), small, 0]);
    for (let deep = 0; deep < 2; deep += 1) {
      const size = (30 + random() * 46) * far;
      puffs.push([across + (random() - 0.5) * 40, top + size * 1.1 + random() * 190, size, 10 + random() * 40]);
    }
  }
  return puffs;
}

// The front of the heap of cloud at a place: { edge, light }, `edge` over 0 inside it and
// `light` how much of the sun its surface there catches. null where there is no cloud.
function heapAt(puffs, tile, across, down) {
  // The place is shifted about, so the puffs have ragged, curling edges.
  const shiftedAcross = across + (noiseAt(tile, across * 0.8 + 20, down * 0.8 + 60) - 0.5) * 34 + (noiseAt(tile, across * 2.4, down * 2.4 + 9) - 0.5) * 13;
  const shiftedDown = down + (noiseAt(tile, across * 0.8 + 130, down * 0.8 + 10) - 0.5) * 30 + (noiseAt(tile, across * 2.4 + 70, down * 2.4) - 0.5) * 12;
  let nearest = -Infinity;
  let edge = 0;
  let sum = 0;
  let total = 0;
  for (const puff of puffs) {
    const aside = (shiftedAcross - puff[0]) / puff[2];
    if (aside > 1 || aside < -1) {
      continue;
    }
    const under = (shiftedDown - puff[1]) / puff[2];
    const inside = 1 - aside * aside - under * under;
    if (inside <= 0) {
      continue;
    }
    const front = Math.sqrt(inside);
    edge = Math.max(edge, inside * puff[2]);
    const reach = front * puff[2] + puff[3];
    nearest = Math.max(nearest, reach);
    // The puffs furthest forward count most.
    const weight = Math.exp(reach * 0.12);
    sum += weight * (0.5 - aside * 0.42 + under * 0.12 + front * 0.12);
    total += weight;
  }
  if (nearest === -Infinity) {
    return null;
  }
  return { edge, light: sum / total };
}

// The colour of the clear sky at a place, with its thin streaks of cloud.
function clearSkyAt(tile, across, down) {
  const warm = Math.exp(-Math.pow((across - 700) / 900, 2));
  let colour = blend([186, 168, 190], [246, 218, 200], warm);
  // Mauve and brown high up, bluer far from the sun.
  colour = blend(colour, blend([140, 130, 160], [188, 156, 144], warm), smoothStep(330, 20, down));
  colour = blend(colour, blend([184, 192, 224], [240, 210, 214], warm), smoothStep(360, 560, down));
  colour = blend(colour, [118, 142, 200], 0.55 * smoothStep(1800, 2900, across) + 0.5 * smoothStep(-300, -1500, across));
  const slant = down + across * 0.16;
  const streak = noiseAt(tile, across * 0.09 + 30, slant * 0.34) * 0.62 + noiseAt(tile, across * 0.27 + 5, slant * 0.95 + 80) * 0.38;
  colour = blend(colour, [255, 236, 212], (0.2 + 0.62 * warm) * smoothStep(0.44, 0.72, streak) * smoothStep(470, 250, down));
  colour = blend(colour, [160, 134, 150], 0.42 * smoothStep(0.52, 0.28, streak) * smoothStep(300, 40, down));
  return colour;
}

// The colour of the great cloud at a place, laid over `behind`.
function cloudOver(puffs, tile, across, down, behind) {
  if (across < 780) {
    return behind;
  }
  const heap = heapAt(puffs, tile, across, down);
  if (heap === null) {
    return behind;
  }
  const deep = down - stepBetween(HEAP_TOP, across);
  const far = smoothStep(1350, 2100, across);
  const lit = blend([255, 238, 212], [240, 224, 214], far);
  const shade = blend([224, 194, 184], [172, 156, 184], Math.max(far, 0.6 * smoothStep(60, 200, deep)));
  let colour = blend(shade, lit, Math.min(1, Math.max(0, heap.light * 1.3 - 0.12)));
  // The burning edge, all along the top.
  colour = blend(colour, [255, 251, 238], Math.exp(-heap.edge / 9) * smoothStep(70, 20, deep) * (1 - 0.5 * far));
  // Long mauve banks lie across it lower down.
  const bank = noiseAt(tile, across * 0.2 + 70, down * 1.3 + 14);
  colour = blend(colour, [160, 148, 182], 0.8 * smoothStep(0.48, 0.66, bank) * smoothStep(330, 390, down) * smoothStep(1120, 1240, across));
  const cover = smoothStep(0, 5, heap.edge) * (1 - 0.86 * smoothStep(400, 540, down));
  return blend(behind, colour, cover);
}

// The colour of the Traveler at a place, laid over `behind`: a smooth pale ball, brightest
// round its upper left edge, whose foot is lost in the haze.
function travelerOver(across, down, behind) {
  const aside = across - TRAVELER[0];
  const under = down - TRAVELER[1];
  const away = Math.sqrt(aside * aside + under * under) / TRAVELER_SIZE;
  if (away > 1.02) {
    return behind;
  }
  const rim = Math.exp(-Math.pow((away - 0.985) / 0.028, 2)) * smoothStep(0.55, -0.4, (aside + under) / TRAVELER_SIZE);
  const colour = blend(blend([248, 236, 232], [255, 246, 236], smoothStep(90, -90, aside)), [255, 254, 250], rim);
  const cover = smoothStep(1.02, 0.985, away) * 0.86 * smoothStep(TRAVELER[1] + 14, TRAVELER[1] - 74, down);
  return blend(behind, colour, Math.max(cover, rim * 0.95 * smoothStep(TRAVELER[1] + 60, TRAVELER[1] - 40, down)));
}

// The sky: mauve and cream over the low sun, a heap of cloud with a
// burning edge, and the Traveler half lost in it. `step` is how coarse (in the drawing's
// points) its soft colours are.
export function paintSky(random, tile, step) {
  const puffs = makePuffs(random);
  const picture = openPicture(-1900, -440, 3500, 660, 0.72);
  const soft = paintSoftly(picture, step, (across, down) => {
    let colour = clearSkyAt(tile, across, down);
    colour = cloudOver(puffs, tile, across, down, colour);
    colour = travelerOver(across, down, colour);
    // The glare of the sun, wide along the horizon.
    const aside = (across - SUN[0]) / 1.5;
    const up = down - SUN[1];
    const near = Math.sqrt(aside * aside + up * up);
    colour = blend(colour, [255, 232, 206], 0.75 * Math.exp(-near / 170));
    colour = blend(colour, [255, 253, 246], Math.min(1, 1.5 * Math.exp(-near / 78)));
    return [colour[0], colour[1], colour[2], 255];
  });
  const { pen } = picture;
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  // Thin white arcs on the Traveler.
  pen.lineCap = "round";
  for (const arc of [[0.62, 3.5, 4.4, 0.4], [0.8, 4.5, 5.3, 0.34], [0.36, 4.1, 5.0, 0.26]]) {
    pen.strokeStyle = "rgba(255, 255, 255, " + arc[3] + ")";
    pen.lineWidth = 1.6;
    pen.beginPath();
    pen.arc(TRAVELER[0] + 16, TRAVELER[1] + 10, TRAVELER_SIZE * arc[0], arc[1], arc[2]);
    pen.stroke();
  }
  return picture;
}

// Small stars in the daytime sky, more of them away from the sun.
export function addStars(pen, random, count) {
  for (let star = 0; star < count; star += 1) {
    const across = -1900 + random() * 5400;
    const down = -430 + Math.pow(random(), 1.4) * 700;
    if (across > 900 && down > stepBetween(HEAP_TOP, across) - 12) {
      continue;
    }
    const size = 0.7 + random() * random() * 2;
    pen.fillStyle = "rgba(255, 250, 246, " + (0.35 + random() * 0.55).toFixed(2) + ")";
    pen.fillRect(across, down, size, size);
  }
}

// One tiny flat-topped tree far out on the plain: a bent stem that forks, and three
// ragged shelves.
function addFarTree(pen, random, chance, across, foot, tall, colour) {
  drawLine(pen, [[across, foot], [across + tall * 0.05, foot - tall * 0.4], [across + tall * 0.12, foot - tall * 0.8]], tall * 0.11, colour);
  drawLine(pen, [[across, foot - tall * 0.3], [across - tall * 0.22, foot - tall * 0.62], [across - tall * 0.5, foot - tall * 0.82]], tall * 0.06, colour);
  for (let plate = 0; plate < 3; plate += 1) {
    const middle = across + (random() - 0.5) * tall * 0.9;
    const half = tall * (0.5 + random() * 0.6);
    const high = foot - tall * (0.8 + plate * 0.12);
    for (let bit = 0; bit < 16; bit += 1) {
      const share = chance() + chance() - 1;
      const long = half * (0.1 + chance() * 0.24);
      const level = high + (chance() - 0.6) * tall * 0.13 * (1 - Math.abs(share));
      pen.fillStyle = colour;
      pen.beginPath();
      pen.ellipse(middle + share * half, level, long, tall * (0.02 + chance() * 0.045), (chance() - 0.5) * 0.16, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// The far plain: lavender hills, mist, and dunes going off to the horizon with tiny
// trees on them. `scale` is how many canvas points one of the drawing's is; `chance` gives
// the random numbers for the trees' ragged leaves.
export function paintPlain(random, chance, tile, scale) {
  const picture = openPicture(-1900, 520, 3500, 740, scale);
  const { pen } = picture;
  const step = 2.4 / Math.max(0.6, scale);
  const soft = paintSoftly(picture, step, (across, down) => {
    const near = Math.exp(-Math.pow((across - 760) / 620, 2));
    // Two rows of hills behind the plain; taller ones far to the sides.
    const aside = smoothStep(700, 1700, Math.abs(across - 800));
    const far = 598 - (noiseAt(tile, across * 0.16 + 40, 10) - 0.36) * (26 + 78 * aside);
    const closer = 606 - (noiseAt(tile, across * 0.3 + 150, 60) - 0.42) * (24 + 40 * aside) - (noiseAt(tile, across * 1.3 + 20, 140) - 0.4) * 7;
    if (down < far) {
      return [236, 204, 190, 0];
    }
    let colour = blend([176, 178, 212], [252, 226, 204], near);
    // Its top is soft, or its long level parts would show as steps.
    const hill = blend(blend([158, 156, 190], [246, 208, 178], near), [198, 176, 190], smoothStep(closer, closer + 13, down));
    colour = blend(colour, hill, smoothStep(closer - 2, closer + 4, down));
    if (down > 607) {
      // The plain: long flat streaks, gold and pink, warmer as it comes nearer.
      const streak = noiseAt(tile, across * 0.12 + 8, down * 2.6) * 0.6 + noiseAt(tile, across * 0.5, down * 5 + 90) * 0.4;
      let ground = blend([202, 172, 178], [226, 182, 128], smoothStep(610, 668, down));
      ground = blend(ground, [150, 130, 152], 0.65 * smoothStep(0.55, 0.32, streak));
      ground = blend(ground, [246, 214, 168], 0.5 * smoothStep(0.56, 0.76, streak));
      colour = blend(colour, blend(ground, [255, 226, 190], 0.7 * near), smoothStep(607, 612, down));
    }
    // White mist lying along the foot of the hills.
    const mist = noiseAt(tile, across * 0.2 + 200, down * 0.9 + 30);
    colour = blend(colour, [238, 226, 238], 0.6 * smoothStep(0.45, 0.75, mist) * smoothStep(582, 600, down) * smoothStep(640, 612, down));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(far, far + 3, down)];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  for (let tree = 0; tree < 60; tree += 1) {
    const across = -1850 + random() * 5300;
    const near = random() * random();
    const foot = 611 + near * 13;
    const glare = Math.exp(-Math.pow((across - 780) / 420, 2));
    addFarTree(pen, random, chance, across, foot, 12.5 + near * 23, inkOf(blend([172, 124, 152], [248, 206, 176], glare), 0.75));
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

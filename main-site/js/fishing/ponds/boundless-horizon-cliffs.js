// Fishing: the cliffs behind the pool of the Boundless Horizon (see
// ponds/boundless-horizon.js).
//
// Tall splintered rock, built up slab by slab and lit by the sun
// (boundless-horizon-relief.js), with moss, hanging leaves, teal mist and the great
// shadow over its right side. Places are those of the drawing in
// boundless-horizon-parts.js.

import { drawLine, finishPicture, openPicture } from "../scene-paintings.js";
import { lineOf, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { addCrest, addSlab, addWall, openRelief, paintRelief } from "./boundless-horizon-relief.js";
import { paintPuff } from "./boundless-horizon-trees.js";

// The colour of the haze between the trees and the cliffs, under the edges of
// every picture.
export const VEIL_COLOUR = "70, 112, 78";

// The rock, the moss and the bark (see lightRelief).
export const RELIEF_COLOURS = {
  rock: [[17, 27, 14], [142, 146, 84]], pale: [[20, 28, 14], [182, 178, 114]],
  moss: [[14, 26, 8], [98, 116, 34]], bark: [[18, 28, 12], [134, 142, 84]],
};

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

// The huge trunks that stand in the shade on the right: where each one's top is
// across, how wide it is, how it leans, and how far out it stands.
const TRUNKS = [[2020, 340, 0, 6], [1745, 330, 0.05, 40], [2240, 300, -0.03, 60], [2560, 380, 0.02, 44], [2900, 330, -0.04, 66], [3260, 400, 0.02, 48], [3640, 360, 0.03, 64], [4020, 380, -0.02, 50]];

// How brightly the shaded side is lit across it: the gaps between the trunks are black.
const TRUNK_LIGHT = [[1560, 1], [1596, 0.5], [1640, 0.8], [1700, 1.3], [1850, 1.05], [1925, 0.5], [2050, 0.36], [2100, 0.7], [2170, 1.25], [2300, 0.9], [2374, 0.36], [2420, 0.6], [2520, 1.2], [2700, 0.8], [2752, 0.36], [2900, 1.1], [3060, 0.4], [3260, 1.1], [3480, 0.4], [3650, 1.1], [3850, 0.4], [4050, 1]];

// Where leaves hang down the rock: the middle and the top of each curtain, half how
// wide it is, how long, and how thick.
const CURTAINS = [
  [478, 66, 56, 270, 0.62], [240, 70, 90, 190, 0.6], [90, 210, 170, 260, 0.7], [-120, 330, 260, 240, 0.72], [745, 500, 42, 120, 0.62], [590, 470, 50, 150, 0.5], [905, 540, 60, 190, 0.56],
  [1010, 556, 48, 170, 0.6], [1180, 536, 60, 120, 0.44], [1300, 520, 40, 150, 0.4], [700, 150, 40, 70, 0.42], [790, 156, 46, 60, 0.46], [2350, -40, 90, 250, 0.6], [2140, 0, 40, 210, 0.42], [2700, 60, 130, 260, 0.6], [-600, 200, 260, 330, 0.66], [-1200, 260, 260, 320, 0.66], [3500, 60, 200, 260, 0.56],
];

// How thickly leaves hang at a place, from the curtains that reach that far down:
// thinner toward the sides and ragged below.
function curtainAt(tile, curtains, across, down) {
  let most = 0;
  for (const curtain of curtains) {
    const aside = Math.abs(across - curtain[0]) / curtain[2];
    if (aside >= 1.2) {
      continue;
    }
    const under = down - curtain[1] + 90 * (noiseAt(tile, across * 1.1 + 50, curtain[0]) - 0.4);
    if (under > 0 && under < curtain[3] * 1.3) {
      const length = curtain[3] * (0.5 + 0.8 * noiseAt(tile, across * 1.7, curtain[0]));
      most = Math.max(most, curtain[4] * smoothStep(1.2, 0.6, aside) * smoothStep(length, length * 0.55, under) * smoothStep(0, 24, under));
    }
  }
  return most;
}

// Builds the cliffs' rock up.
function raiseCliffs(relief, tile, random) {
  // The left cliff is made of far bigger rocks.
  function sizeAt(across) {
    return 1 + 0.9 * smoothStep(560, 200, across) + 0.4 * smoothStep(1500, 1900, across);
  }
  // The corners that only a tall screen could show are left clear.
  function isHidden(across, foot) {
    return foot < -110 && (across < -400 || across > 2500);
  }
  // The upper wall's top edge; it stops lower in those corners.
  function lineAt(across) {
    const line = stepBetween(SKYLINE, across);
    if (across < -400 || across > 2500) {
      return Math.max(-150, line);
    }
    return line;
  }
  const upper = { lineAt, foot: 480, from: -1790, to: 4190, sizeAt, tall: 1, out: 0, isHidden };
  const middle = { lineAt: (across) => { return stepBetween(MIDDLE_LIP, across); }, foot: 540, from: 890, to: 1146, sizeAt: () => { return 0.55; }, tall: 0.6, out: 50 };
  const lower = { lineAt: (across) => { return stepBetween(LOWER_LIP, across); }, foot: 800, from: -1790, to: 4190, sizeAt: (across) => { return 0.8 * sizeAt(across); }, tall: 0.8, out: 84 };
  // From the front to the back.
  addWall(relief, tile, random, middle);
  addCrest(relief, tile, random, middle, MIDDLE_LIP);
  addWall(relief, tile, random, lower);
  addCrest(relief, tile, random, lower, LOWER_LIP);
  // Spikes along the ridge that stands dark in the mist.
  for (let across = 1290; across < 1540; across += 11 + random() * 16) {
    const wide = 16 + random() * 22;
    addSlab(relief, tile, { across, top: stepBetween(LOWER_LIP, across) - 8 - random() * random() * 52, wide, tall: wide * (4 + random() * 3), lean: (random() - 0.6) * 0.16, blunt: 0.14 + random() * 0.2, slant: (random() - 0.5) * 0.8, out: 104 + random() * 14, seed: Math.floor(random() * 256) });
  }
  // The needle, and the smaller one between the falls.
  addSlab(relief, tile, { across: 1240, top: -26, wide: 17, tall: 210, lean: 0.03, blunt: 0.3, slant: 0.4, out: 44, seed: 77 });
  addSlab(relief, tile, { across: 1236, top: 62, wide: 44, tall: 260, lean: 0.05, blunt: 0.46, slant: 1.2, out: 32, seed: 91 });
  addSlab(relief, tile, { across: 1070, top: 138, wide: 30, tall: 130, lean: 0.02, blunt: 0.14, slant: 0.2, out: 34, seed: 30 });
  for (let index = 0; index < TRUNKS.length; index += 1) {
    const trunk = TRUNKS[index];
    let top = -520;
    if (trunk[0] > 2600) {
      top = -170;
    }
    addSlab(relief, tile, { across: trunk[0], top, wide: trunk[1], tall: 980 - top, lean: trunk[2], blunt: 0.95, slant: 0, out: trunk[3], seed: 40 + index * 23 });
  }
  addWall(relief, tile, random, upper);
  addCrest(relief, tile, random, upper, SKYLINE);
}

// The two walls behind the pool, with teal mist hanging where they meet the
// shadow, blue cracks in the dark rock and a glowing hollow far to the right.
export function paintCliffs(random, scale, tile) {
  const picture = openPicture(-1750, -480, 4150, 830, scale);
  const { pen } = picture;
  const relief = openRelief(picture, scale);
  raiseCliffs(relief, tile, random);
  const topOn = lineOf(picture, scale, (across) => { return stepBetween(SKYLINE, across); });
  const lipOn = lineOf(picture, scale, (across) => { return stepBetween(LOWER_LIP, across); });
  let edgeRow = NaN;
  let edge = 0;
  let curtains = [];
  paintRelief(picture, relief, tile, RELIEF_COLOURS, (across, down, place) => {
    const top = topOn(across);
    const lip = lipOn(across);
    // What is the same all along a row is worked out once.
    if (down !== edgeRow) {
      edgeRow = down;
      edge = stepBetween(SHADOW_EDGE, down) + 60 * (noiseAt(tile, down * 0.8, 12) - 0.5) + 14 * (noiseAt(tile, down * 4, 12) - 0.5);
      curtains = CURTAINS.filter((curtain) => { return down > curtain[1] - 54 && down < curtain[1] + curtain[3] * 1.3 + 36; });
    }
    place.light = 0.92;
    place.pale = 0.5 * smoothStep(150, 0, down - top) + 0.2 * smoothStep(460, 200, down);
    place.moss = 0.06 + 0.14 * smoothStep(200, 460, down);
    place.ivy = curtainAt(tile, curtains, across, down);
    // The left cliff wears a thick coat of leaves further down.
    const left = smoothStep(560, 260, across);
    place.moss += left * 0.4 * smoothStep(150, 420, down);
    if (down > lip) {
      place.moss = 0.26 + 0.24 * smoothStep(40, 0, down - lip) + 0.16 * left;
      place.light = 0.96 - 0.3 * smoothStep(600, 790, down);
      place.pale = 0;
    } else {
      // The foot of the wall above the shelf is dark.
      place.light *= 1 - 0.3 * smoothStep(60, 0, lip - down);
    }
    // Behind the water it is wet and dark.
    place.light *= 1 - 0.3 * smoothStep(90, 20, Math.abs(across - 1060)) * smoothStep(200, 260, down);
    // The great shadow over the right.
    const shadow = smoothStep(edge - 6, edge + 12, across);
    place.light *= 1 - 0.62 * shadow;
    if (across > 1560) {
      const wander = 70 * (noiseAt(tile, down * 0.12, 200) - 0.5) + 26 * (noiseAt(tile, down * 0.9, 90) - 0.5);
      place.light *= 1 + (stepBetween(TRUNK_LIGHT, across + wander) - 1) * shadow * smoothStep(620, 480, down);
    }
    place.pale *= 1 - shadow;
    // Mist: teal in the corner, thinner over the lower wall, dark to the right. It hangs
    // in uneven drifts.
    const drift = 0.75 + 0.5 * noiseAt(tile, across * 0.13, down * 0.2 + 30);
    const corner = Math.exp(-Math.pow((across - 1460) / 250, 2) - Math.pow((down - 430) / 165, 2)) * drift;
    const low = 0.36 * smoothStep(330, 720, down) * smoothStep(500, 800, across) * smoothStep(2100, 1500, across) * drift;
    const deep = 0.24 * shadow * smoothStep(1500, 1750, across);
    place.haze = Math.min(0.92, 0.74 * corner + low + deep + 0.07);
    const dark = smoothStep(1540, 1800, across);
    place.hazeRed = 74 - 46 * dark;
    place.hazeGreen = 128 - 70 * dark - 12 * smoothStep(560, 760, down) * (1 - dark);
    place.hazeBlue = 102 - 58 * dark - 34 * smoothStep(520, 760, down) * (1 - dark);
  });

  // Rusty leaves and red flowers among the hanging green.
  for (const patch of [[300, 60, 50, 80, 240], [240, 150, 70, 70, 200], [478, 190, 36, 90, 120], [2340, 60, 70, 90, 260], [2330, 160, 60, 60, 160], [-300, 260, 240, 160, 300], [80, 380, 140, 110, 220]]) {
    for (let leaf = 0; leaf < patch[4]; leaf += 1) {
      const turn = random() * 6.3;
      const away = Math.sqrt(random());
      const tone = random();
      pen.fillStyle = "rgba(" + Math.round(120 + 70 * tone) + ", " + Math.round(96 - 40 * tone) + ", 38, " + (0.2 + random() * 0.5) + ")";
      pen.fillRect(patch[0] + Math.cos(turn) * away * patch[2], patch[1] + Math.sin(turn) * away * patch[3], 1.4 + random() * 2.6, 1.4 + random() * 2);
    }
  }
  paintHollow(pen, random);

  // Cracks that shine blue-white.
  pen.lineCap = "round";
  const cracks = [
    [[1880, 108], [1874, 150], [1866, 182], [1858, 238]], [[1836, 4], [1838, 18]], [[2130, 205], [2142, 198], [2148, 210]], [[2166, 272], [2184, 284], [2206, 294]], [[1930, 148], [1936, 158]],
    [[1960, 336], [1966, 356]], [[2144, 104], [2140, 130]], [[1700, 420], [1696, 450], [1688, 470]], [[1062, 262], [1066, 292], [1060, 320]], [[994, 286], [990, 306]], [[2420, 210], [2412, 262]], [[2700, 120], [2690, 210], [2702, 250]], [[2920, 300], [2930, 350]],
  ];
  for (const crack of cracks) {
    drawLine(pen, crack, 8, "rgba(60, 214, 186, 0.1)");
    // Each breaks up into pieces of uneven brightness.
    for (let index = 0; index + 1 < crack.length; index += 1) {
      const from = crack[index];
      const to = crack[index + 1];
      let last = from;
      for (let share = 0.2; share < 1.01; share += 0.2) {
        const next = [from[0] + (to[0] - from[0]) * share + (random() - 0.5) * 3, from[1] + (to[1] - from[1]) * share];
        const strength = random();
        drawLine(pen, [last, next], 2.4 + 2 * strength, "rgba(80, 230, 204, " + 0.34 * strength + ")");
        drawLine(pen, [last, next], 0.8 + strength, "rgba(206, 255, 242, " + (0.25 + 0.7 * strength) + ")");
        last = next;
      }
    }
  }
  // Mist where the falls land.
  for (const foot of [[790, 752, 84], [1106, 750, 100], [1022, 428, 56], [1126, 452, 40], [1050, 530, 56]]) {
    for (let puff = 0; puff < 5; puff += 1) {
      const across = foot[0] + (random() - 0.5) * foot[2] * 0.9;
      const down = foot[1] - random() * foot[2] * 0.3;
      const reach = foot[2] * (0.4 + random() * 0.6);
      const mist = pen.createRadialGradient(across, down, 1, across, down, reach);
      mist.addColorStop(0, "rgba(196, 220, 206, 0.26)");
      mist.addColorStop(1, "rgba(150, 190, 164, 0)");
      pen.fillStyle = mist;
      pen.fillRect(across - reach, down - reach, reach * 2, reach * 2);
    }
  }
  // Tufts of blossom on the falls' steps.
  for (const tuft of [[950, 410, 34, 15], [886, 500, 32, 18], [912, 518, 24, 14], [1000, 532, 36, 18], [1022, 548, 22, 11], [911, 646, 34, 20], [926, 668, 24, 16], [986, 592, 13, 7], [868, 695, 12, 8], [1368, 490, 24, 12]]) {
    paintPuff(pen, random, tuft, 0.94);
  }
  // Very wide windows see the ends of the picture, which melt into the haze.
  return finishPicture(picture, 180, VEIL_COLOUR);
}

// The way into the lit cave between two of the trunks: blue-green light with pale
// leaves before it.
function paintHollow(pen, random) {
  const outline = [[1954, 300], [1972, 284], [1990, 262], [2006, 280], [2014, 316], [2024, 352], [2040, 392], [2056, 438], [2030, 446], [1996, 440], [1976, 446], [1966, 404], [1956, 356]];
  // Its edges are dark and soft where the light falls off the bark.
  for (let layer = 0; layer < 5; layer += 1) {
    const shrink = 1.3 - layer * 0.12;
    pen.fillStyle = "rgba(" + (22 + layer * 5) + ", " + (58 + layer * 9) + ", " + (54 + layer * 8) + ", 0.2)";
    pen.beginPath();
    for (const point of outline) {
      pen.lineTo(2002 + (point[0] - 2002) * shrink + (random() - 0.5) * 7, 370 + (point[1] - 370) * shrink + (random() - 0.5) * 7);
    }
    pen.closePath();
    pen.fill();
  }
  // Wet rock behind it, and leaves near the top of it.
  for (let streak = 0; streak < 60; streak += 1) {
    const across = 1968 + random() * 76;
    const down = 372 + random() * 62;
    drawLine(pen, [[across, down], [across + (random() - 0.5) * 5, down + 6 + random() * 16]], 0.8 + random() * 1.8, "rgba(128, 196, 178, " + (0.04 + random() * 0.2) + ")");
  }
  for (let leaf = 0; leaf < 22; leaf += 1) {
    pen.fillStyle = "rgba(142, 200, 184, " + (0.06 + random() * 0.26) + ")";
    pen.beginPath();
    pen.ellipse(1966 + random() * 46, 300 + random() * 56, 3 + random() * 8, 1 + random() * 2.4, random() * 0.9 - 0.6, 0, Math.PI * 2);
    pen.fill();
  }
}

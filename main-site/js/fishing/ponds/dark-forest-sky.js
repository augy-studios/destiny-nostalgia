// Fishing: the sky over the Dark Forest and the Shard of the Traveler that fills it (see
// ponds/dark-forest.js).
//
// Everything is in the places of a drawing whose eye level is 918 down it: about 1920 of
// its points are what the real picture shows, and ours goes on to both sides. Colours are
// written as they should look on the screen (see scene-paintings.js).

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { curveThrough, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// The middle of the view across the drawing, its horizon, and how much of a metre one of
// its points is, one metre out.
export const SHOT = { middle: 1130, seaLine: 918, pointShare: 0.00065 };

// How far the far pictures reach across the drawing.
export const FAR_LEFT = -2700;
export const FAR_RIGHT = 5000;

// The colours of the sky, from its top down to the horizon: [down, [red, green, blue]] each.
const SKY_RAMP = [
  [-420, [108, 124, 132]], [-120, [138, 156, 160]], [60, [184, 202, 203]], [230, [214, 231, 229]],
  [360, [208, 222, 226]], [450, [176, 187, 207]], [560, [151, 166, 190]], [680, [150, 172, 192]], [918, [140, 168, 184]],
];

// Bright places in the cloud: [across, down, how far across, how far down, how strong].
const BRIGHT_PLACES = [
  [430, 250, 620, 170, 0.3], [1130, 620, 300, 75, 0.8], [1680, 610, 230, 110, 1], [2060, 480, 250, 210, 1],
  [2600, 420, 420, 260, 0.6], [-700, 330, 500, 240, 0.35],
];

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// The colour of the sky's ramp at a height.
function rampAt(down) {
  for (let index = 1; index < SKY_RAMP.length; index += 1) {
    if (down <= SKY_RAMP[index][0]) {
      const from = SKY_RAMP[index - 1];
      const to = SKY_RAMP[index];
      return blend(from[1], to[1], smoothStep(0, 1, (down - from[0]) / (to[0] - from[0])));
    }
  }
  return SKY_RAMP[SKY_RAMP.length - 1][1];
}

// How bright the light behind the cloud is at a place, 0 to 1.
export function brightAt(across, down) {
  let bright = 0;
  for (const place of BRIGHT_PLACES) {
    const aside = (across - place[0]) / place[2];
    const under = (down - place[1]) / place[3];
    bright = Math.max(bright, place[4] * Math.exp(-(aside * aside + under * under) * 1.6));
  }
  return bright;
}

// The colour of the sky at a place: long streaks of thin cloud that sag to the right,
// green-white where the light comes through and violet grey between.
function skyAt(tile, across, down) {
  const bend = (noiseAt(tile, across * 0.05 + 60, down * 0.16 + 20) - 0.5) * 130;
  const sag = down - across * 0.14 + bend;
  const streaks = noiseAt(tile, across * 0.075 + 10, sag * 0.62 + 40);
  const threads = noiseAt(tile, across * 0.24 + 90, sag * 1.9 + 130);
  const billows = noiseAt(tile, across * 0.2 + 140, down * 0.34 + 60);
  let colour = rampAt(down + (streaks - 0.5) * 90);
  const shade = smoothStep(0.56, 0.3, streaks) * 0.5 + smoothStep(0.5, 0.25, billows) * 0.3;
  colour = blend(colour, [142, 150, 178], shade * smoothStep(-200, 260, down));
  const lit = smoothStep(0.5, 0.78, streaks * 0.62 + threads * 0.38);
  colour = blend(colour, [226, 239, 230], lit * 0.55);
  colour = blend(colour, [236, 248, 248], brightAt(across, down) * (0.7 + 0.5 * billows));
  // Darker far out to both sides, where the wood closes in.
  return blend(colour, [96, 116, 134], 0.45 * smoothStep(1500, 3300, Math.abs(across - SHOT.middle)));
}

// The whole sky. `step` is how coarse (in the drawing's points) its soft colours are.
export function paintSky(tile, step) {
  const picture = openPicture(FAR_LEFT, -420, FAR_RIGHT, 960, 0.5);
  const soft = paintSoftly(picture, step, (across, down) => {
    const colour = skyAt(tile, across, down);
    return [colour[0], colour[1], colour[2], 255];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  return picture;
}

/* ------------------------------------------------------------------ */
/* The Shard                                                            */
/* ------------------------------------------------------------------ */

// The Shard is drawn in its own places, 1500 across and 700 down, laid into the drawing
// at this corner and size.
const SHARD = { left: 583, top: 108, wide: 1.1, high: 0.85 };

// The two edges of its great arc: the inner one over the hollow, and the outer one.
const INNER_ARC = curveThrough([[455, 128, 0], [560, 168, 0], [680, 262, 0], [790, 368, 0], [880, 465, 0], [960, 560, 0], [1060, 690, 0]], 8);
const OUTER_ARC = curveThrough([[330, 44, 0], [590, 33, 0], [850, 86, 0], [1090, 190, 0], [1270, 285, 0], [1440, 400, 0], [1660, 590, 0]], 8);

// Its outline: torn down the left, smooth over the top.
const SHARD_OUTLINE = [
  [236, 30], [262, 38], [300, 46], [330, 42], [430, 40], [590, 33], [720, 52], [850, 86], [980, 142], [1090, 200], [1180, 238], [1260, 275], [1350, 332], [1440, 400], [1560, 500], [1700, 640],
  [1700, 720], [262, 720], [262, 610], [238, 560], [262, 520], [246, 470], [272, 440], [268, 398], [284, 350], [300, 344], [306, 300], [322, 282], [336, 270], [338, 214], [330, 168], [314, 150], [316, 104], [296, 78], [270, 58], [246, 46],
];

// The oval hole through it.
const HOLE = { across: 676, down: 446, wide: 138, high: 124 };

// The place `along` (0 to 1) one of the arcs.
function alongArc(arc, along) {
  const spot = Math.min(arc.length - 1.001, Math.max(0, along * (arc.length - 1)));
  const index = Math.floor(spot);
  const share = spot - index;
  return [arc[index][0] + (arc[index + 1][0] - arc[index][0]) * share, arc[index][1] + (arc[index + 1][1] - arc[index][1]) * share];
}

// A place on the arc: `along` it from its crest to its foot, and `over` from the inner
// edge (0) to the outer (1).
function arcPlace(along, over) {
  const inner = alongArc(INNER_ARC, along);
  const outer = alongArc(OUTER_ARC, along);
  return [inner[0] + (outer[0] - inner[0]) * over, inner[1] + (outer[1] - inner[1]) * over];
}

// Breaks the straight lines between `points` into steps and splinters, up to `rough` out.
function tearEdge(random, points, rough) {
  const torn = [points[0]];
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    const pieces = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 9));
    let aside = 0;
    for (let piece = 1; piece < pieces; piece += 1) {
      const share = piece / pieces;
      const before = aside;
      if (random() < 0.6) {
        aside = (random() - 0.5) * 2 * rough * random();
      }
      const down = from[1] + (to[1] - from[1]) * share;
      const across = from[0] + (to[0] - from[0]) * share;
      torn.push([across + before, down], [across + aside, down + (random() - 0.5) * 3]);
    }
    torn.push(to);
  }
  return torn;
}

// One long torn strip of the arc's skin. `rough` is how ragged its edges are.
function addStrip(pen, random, from, to, over, thick, rough, ink) {
  const upper = [];
  const lower = [];
  const steps = Math.max(8, Math.round((to - from) * 110));
  let tear = 0;
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const along = from + (to - from) * share;
    // Its edge breaks off in blocks, not in a wave.
    if (random() < 0.45) {
      tear = random() * random() * rough;
    }
    const narrow = Math.min(1, share * 7, (1 - share) * 5);
    upper.push(arcPlace(along, over + thick * 0.5 * narrow));
    lower.push(arcPlace(along + tear * 0.2, over - thick * 0.5 * narrow - tear));
  }
  lower.reverse();
  fillShape(pen, upper.concat(lower), ink);
}

// Loose flakes that have broken away along a line.
function addFlakes(pen, random, from, to, spread, count, size, colour) {
  for (let flake = 0; flake < count; flake += 1) {
    const share = random();
    const across = from[0] + (to[0] - from[0]) * share + (random() - 0.5) * spread;
    const down = from[1] + (to[1] - from[1]) * share + (random() - 0.5) * spread;
    const wide = size * (0.25 + random());
    const high = size * (0.25 + random()) * 0.7;
    fillShape(pen, [[across, down], [across + wide, down + high * (random() - 0.3)], [across + wide * (0.6 + random() * 0.4), down + high], [across + wide * random() * 0.4, down + high * (0.5 + random() * 0.5)]], inkOf(colour, 0.35 + random() * 0.6));
  }
}

// The broad bands of the arc's skin, from its inner edge out: [over, how thick, colour].
const BANDS = [
  [0.045, 0.1, [62, 82, 116]], [0.165, 0.13, [80, 102, 132]], [0.29, 0.13, [60, 80, 114]], [0.45, 0.19, [76, 98, 130]],
  [0.61, 0.15, [58, 78, 112]], [0.76, 0.17, [84, 107, 137]], [0.92, 0.17, [100, 121, 148]],
];
// The daylight between them, in long slits that widen toward the foot: [from, to, over, how thick, cover].
const SLITS = [[0.26, 1, 0.1, 0.05, 0.97], [0.36, 1, 0.215, 0.022, 0.9], [0.38, 1, 0.365, 0.044, 0.97], [0.52, 1, 0.42, 0.011, 0.8], [0.5, 0.93, 0.685, 0.012, 0.6]];

// The bundle of strips that makes the arc: solid dark ones, with hard slits of daylight
// between them, and a crest that is broken into steps.
function addArc(pen, random) {
  addStrip(pen, random, 0, 1, 0.5, 1, 0, "rgba(82, 105, 136, 0.98)");
  for (const [over, thick, tone] of BANDS) {
    addStrip(pen, random, random() * 0.05, 1, over, thick, 0.02, inkOf(tone, 0.94));
  }
  // Plates of the skin, a little lighter or darker, and the seams between them.
  for (let plate = 0; plate < 26; plate += 1) {
    const from = random() * 0.85;
    const over = random();
    const tone = blend([54, 72, 106], [118, 139, 162], random());
    addStrip(pen, random, from, Math.min(1, from + 0.03 + random() * 0.2), over, 0.02 + random() * 0.06, 0.02, inkOf(tone, 0.2 + random() * 0.3));
  }
  for (let seam = 0; seam < 20; seam += 1) {
    const from = random() * 0.7;
    addStrip(pen, random, from, Math.min(1, from + 0.15 + random() * 0.5), random(), 0.002 + random() * 0.006, 0.002, inkOf([42, 58, 90], 0.4 + random() * 0.45));
  }
  for (const [from, to, over, thick, cover] of SLITS) {
    addStrip(pen, random, from, to, over, thick, 0.008, inkOf([211, 223, 230], cover));
    // A dark edge under each, so that the band beyond it stands out.
    addStrip(pen, random, from, to, over - thick * 0.62, 0.012, 0.006, "rgba(46, 62, 94, 0.85)");
  }
  for (let thread = 0; thread < 12; thread += 1) {
    const from = 0.1 + random() * 0.7;
    addStrip(pen, random, from, Math.min(1, from + 0.05 + random() * 0.2), random(), 0.003, 0.003, inkOf([188, 204, 216], 0.3 + random() * 0.4));
  }
  addBrokenCrest(pen, random);
  // Splinters hang off the inner edge.
  for (let crumb = 0; crumb < 60; crumb += 1) {
    const under = arcPlace(0.08 + random() * 0.82, 0);
    addFlakes(pen, random, under, under, 9, 1, 12 * random(), [66, 86, 120]);
  }
}

// Breaks the arc's outer edge: bites taken out of it, and stepped pieces of its skin that
// still stand up beside them.
function addBrokenCrest(pen, random) {
  // A plate along the arc, between two places along it and two over it.
  function platePoints(from, to, low, high) {
    return [arcPlace(from, low), arcPlace(from + (to - from) * 0.1, high), arcPlace(from + (to - from) * 0.45, high + (random() - 0.5) * 0.02), arcPlace(from + (to - from) * 0.5, high * 0.985), arcPlace(to, high * 0.985), arcPlace(to, low)];
  }
  pen.save();
  pen.globalCompositeOperation = "destination-out";
  for (let bite = 0; bite < 20; bite += 1) {
    const from = random() * 0.92;
    fillShape(pen, platePoints(from, from + 0.008 + random() * random() * 0.09, 0.985 - random() * random() * 0.12, 1.06), "rgba(0, 0, 0, 0.95)");
  }
  pen.restore();
  for (let step = 0; step < 34; step += 1) {
    const from = random() * 0.94;
    const tone = blend([72, 92, 126], [122, 142, 164], random());
    fillShape(pen, platePoints(from, from + 0.006 + random() * random() * 0.07, 0.95, 1 + random() * random() * 0.09), inkOf(tone, 0.75 + random() * 0.25));
  }
  for (let crumb = 0; crumb < 26; crumb += 1) {
    const spot = arcPlace(random() * 0.7, 1.03);
    addFlakes(pen, random, spot, spot, 12, 1, 14 * random(), [84, 104, 138]);
  }
}

// Broken rings of dashes round `middle`, bent like fingerprints: part of the broken
// Traveler. `look` holds the `reach` of the first ring and the last, how many `rings`, the
// `turns` they go from and to (radians), their `colour`, how much they `cover`, and how
// `thick` the marks are.
function addRings(pen, random, middle, look) {
  const { reach, rings, turns, colour, cover, thick } = look;
  for (let ring = 0; ring < rings; ring += 1) {
    const share = ring / (rings - 1);
    const wide = reach[0] + (reach[1] - reach[0]) * (share + (random() - 0.5) * 0.05);
    const dash = 5 + random() * 9;
    let turn = turns[0] + random() * 0.25;
    while (turn < turns[1]) {
      if (random() < 0.09) {
        // A whole stretch of it is gone.
        turn += 0.12 + random() * 0.45;
        continue;
      }
      const end = turn + (dash * (0.6 + random() * 0.8)) / wide;
      pen.strokeStyle = inkOf(colour, cover * (0.45 + random() * 0.55) * (1 - 0.55 * share));
      pen.lineWidth = thick * (1.25 - 0.7 * share) * (0.8 + random() * 0.4);
      pen.beginPath();
      pen.ellipse(middle[0], middle[1], wide * 1.5, wide * 0.72, 0.42, turn, end);
      pen.stroke();
      turn = end + (dash * (0.35 + random() * 0.5)) / wide;
    }
  }
}

// The thin curved plate that trails from the pillar's torn side, pierced with rows of slots.
const WING = [[345, 96], [292, 104], [232, 112], [176, 124], [112, 134], [58, 142], [36, 158], [62, 178], [116, 184], [158, 200], [196, 232], [240, 276], [290, 318], [345, 352]];

// Paints that plate: a torn, see-through sheet with rings of pale marks in it, and flakes
// along its lower edge.
// Paints that plate: a torn, see-through sheet with rings of pale marks in it, and flakes
// along its lower edge.
function addWing(pen, random) {
  pen.save();
  pen.beginPath();
  for (const point of tearEdge(random, WING, 11)) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.clip();
  const plate = pen.createLinearGradient(40, 0, 330, 0);
  plate.addColorStop(0, "rgba(140, 144, 172, 0.5)");
  plate.addColorStop(0.45, "rgba(140, 144, 172, 0.3)");
  plate.addColorStop(1, "rgba(112, 122, 156, 0.6)");
  pen.fillStyle = plate;
  pen.fillRect(20, 80, 340, 290);
  addRings(pen, random, [322, 176], { reach: [26, 212], rings: 13, turns: [1.7, 4.2], colour: [212, 219, 228], cover: 0.85, thick: 7 });
  pen.restore();
  addFlakes(pen, random, [30, 150], [330, 350], 26, 40, 9, [140, 144, 172]);
}

// The tall pillar on the left, whose side is broken into blocks and bare ribs.
function addPillar(pen, random) {
  const dark = [62, 84, 118];
  for (const half of [[0, 0.34], [-22, 0.4], [-46, 0.4]]) {
    const inner = tearEdge(random, [[530, 110], [536, 160], [506, 214], [492, 262], [470, 322], [448, 376], [440, 440], [420, 520], [412, 720]], 22);
    const shape = [[300, 60], [430, 62], [520, 96]];
    for (const point of inner) {
      shape.push([point[0] + half[0], point[1]]);
    }
    fillShape(pen, shape.concat([[272, 720], [268, 600], [276, 440], [286, 352], [322, 290], [338, 214], [318, 140]]), inkOf(dark, half[1]));
  }
  fillShape(pen, [[300, 60], [430, 62], [470, 100], [440, 170], [420, 250], [400, 330], [370, 400], [360, 520], [350, 720], [272, 720], [268, 600], [276, 440], [286, 352], [322, 290], [338, 214], [318, 140]], inkOf(dark, 0.4));
  for (let block = 0; block < 130; block += 1) {
    const down = 90 + random() * 500;
    const edge = stepBetween([[60, 300], [150, 318], [214, 336], [290, 318], [350, 286], [440, 270], [600, 262]], down);
    const inward = random() * random() * 150;
    const tone = blend([54, 74, 108], [114, 134, 160], random());
    const wide = 6 + random() * 30;
    const high = 5 + random() * 40;
    const across = edge - 6 + inward;
    fillShape(pen, [[across, down], [across + wide, down + (random() - 0.5) * 8], [across + wide * (0.5 + random() * 0.5), down + high * (0.6 + random() * 0.4)], [across + random() * 6, down + high]], inkOf(tone, 0.16 + random() * 0.36));
  }
  // Blocks that stick out of the torn edge, with the sky between them.
  for (let block = 0; block < 46; block += 1) {
    const down = 120 + random() * 330;
    const edge = stepBetween([[60, 300], [150, 318], [214, 336], [290, 318], [350, 286], [440, 262], [600, 262]], down);
    const out = random() * random() * 22;
    const high = 3 + random() * 20;
    fillShape(pen, [[edge + 8, down - high * 0.2], [edge - out, down + (random() - 0.5) * 5], [edge - out + random() * 5, down + high], [edge + 10, down + high * 1.3]], inkOf(dark, 0.6 + random() * 0.4));
  }
  // Rags of bright sky seen through it, high up.
  for (let rag = 0; rag < 44; rag += 1) {
    const across = 372 + random() * 74;
    const down = 196 + random() * 70;
    const high = 8 + random() * 36;
    fillShape(pen, [[across, down], [across + 2 + random() * 5, down + high * 0.3], [across + random() * 5, down + high], [across - random() * 3, down + high * 0.5]], inkOf([196, 206, 220], 0.2 + random() * 0.5));
  }
}

// The horn at the crest's left end, and the bare struts beside it.
function addHorn(pen, random) {
  const ink = "rgba(66, 86, 120, 0.96)";
  fillShape(pen, [[232, 27], [252, 34], [270, 30], [282, 44], [304, 50], [322, 66], [318, 82], [290, 70], [268, 54], [246, 44]], ink);
  fillShape(pen, [[344, 38], [392, 34], [396, 26], [404, 36], [438, 38], [404, 44], [408, 66], [392, 64], [384, 46], [350, 44]], ink);
  fillShape(pen, [[320, 62], [360, 50], [430, 52], [520, 84], [440, 96], [370, 90]], ink);
  for (let strut = 0; strut < 12; strut += 1) {
    drawLine(pen, [[300 + random() * 60, 44 + random() * 20], [400 + random() * 120, 36 + random() * 16]], 1 + random() * 2.4, "rgba(96, 116, 150, 0.7)");
  }
  addFlakes(pen, random, [225, 26], [320, 160], 34, 34, 9, [92, 110, 144]);
  addFlakes(pen, random, [330, 230], [262, 420], 30, 46, 11, [92, 110, 144]);
}

// The bare ribs at the foot of the pillar: pale hooked pieces with holes in them.
function addRibs(pen, random) {
  for (const rib of [[238, 478, 26, 20], [226, 516, 24, 22], [262, 548, 22, 18], [300, 500, 20, 26], [284, 556, 16, 14]]) {
    pen.strokeStyle = "rgba(206, 220, 230, 0.75)";
    pen.lineWidth = 7 + random() * 5;
    pen.beginPath();
    pen.ellipse(rib[0], rib[1], rib[2], rib[3], random() * 3, 0.4, 3.6 + random() * 1.6);
    pen.stroke();
    pen.strokeStyle = "rgba(104, 124, 154, 0.6)";
    pen.lineWidth = 3;
    pen.beginPath();
    pen.ellipse(rib[0] + 3, rib[1] + 3, rib[2] * 0.72, rib[3] * 0.72, random() * 3, 0.2, 3.4);
    pen.stroke();
  }
  addFlakes(pen, random, [214, 466], [280, 580], 56, 90, 15, [204, 218, 228]);
  addFlakes(pen, random, [230, 450], [300, 590], 60, 70, 13, [98, 118, 150]);
}

// The oval hole with the comb of pale light in it, the great ring round it, and the small
// barred crescent below on its left.
function addHole(pen, random) {
  const { across, down, wide, high } = HOLE;
  // The hollow under the arc is paler and more violet than the rest.
  fillShape(pen, [[420, 150], [560, 178], [680, 276], [790, 382], [880, 480], [960, 575], [1050, 700], [380, 700], [380, 420], [400, 260]], "rgba(134, 150, 182, 0.62)");
  for (const ring of [[1.9, 1.75, 0.16], [1.62, 1.5, 0.14], [1.3, 1.26, 0.24]]) {
    pen.fillStyle = "rgba(112, 126, 168, " + ring[2] + ")";
    pen.beginPath();
    pen.ellipse(across + 22, down + 26, wide * ring[0], high * ring[1], 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.save();
  pen.beginPath();
  pen.ellipse(across, down, wide, high, 0.12, 0, Math.PI * 2);
  pen.clip();
  pen.globalCompositeOperation = "destination-out";
  pen.fillStyle = "rgba(0, 0, 0, 0.92)";
  pen.fillRect(across - 160, down - 140, 320, 280);
  pen.globalCompositeOperation = "source-over";
  const shade = pen.createLinearGradient(across - wide, down - high, across + wide, down + high * 0.6);
  shade.addColorStop(0, "rgba(214, 222, 230, 0.78)");
  shade.addColorStop(0.42, "rgba(170, 174, 204, 0.86)");
  shade.addColorStop(1, "rgba(138, 150, 184, 0.92)");
  pen.fillStyle = shade;
  pen.fillRect(across - 160, down - 140, 320, 280);
  // Combs of light hang from its upper edge, bent like fingerprints.
  for (let tooth = 0; tooth < 26; tooth += 1) {
    if (random() < 0.18) {
      continue;
    }
    const turn = -2.5 + tooth * 0.093;
    const start = [across + Math.cos(turn) * wide * 1.02, down + Math.sin(turn) * high * 1.02];
    const long = 8 + 34 * random() * (0.4 + 0.6 * Math.sin((tooth / 26) * 3.1));
    drawLine(pen, [start, [start[0] + 3 - tooth * 0.2, start[1] + long]], 1.6 + random() * 2.6, inkOf([240, 247, 244], 0.2 + random() * 0.35));
  }
  for (let ring = 0; ring < 9; ring += 1) {
    let turn = -0.2;
    while (turn < 1.5) {
      pen.strokeStyle = inkOf([242, 248, 246], 0.1 + 0.4 * random());
      pen.lineWidth = 2.2;
      pen.beginPath();
      pen.ellipse(across - 62 - ring * 3, down - 96, 30 + ring * 9, 34 + ring * 13, 0.1, turn, turn + 0.07);
      pen.stroke();
      turn += 0.115;
    }
  }
  pen.restore();
  pen.strokeStyle = "rgba(226, 236, 238, 0.7)";
  pen.lineWidth = 2;
  pen.beginPath();
  pen.ellipse(across, down, wide, high, 0.12, 2.7, 5.2);
  pen.stroke();
  // The crescent.
  const crescent = [[408, 520], [414, 478], [440, 468], [478, 466], [516, 476], [556, 500], [510, 496], [470, 500], [440, 508]];
  pen.save();
  pen.beginPath();
  for (const point of crescent) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.clip();
  pen.globalCompositeOperation = "destination-out";
  pen.fillStyle = "rgba(0, 0, 0, 0.92)";
  pen.fillRect(400, 460, 160, 70);
  pen.globalCompositeOperation = "source-over";
  pen.fillStyle = "rgba(226, 238, 238, 0.92)";
  pen.fillRect(400, 460, 160, 70);
  for (let bar = 0; bar < 11; bar += 1) {
    drawLine(pen, [[418 + bar * 11, 462], [446 + bar * 11, 516]], 4.4, "rgba(164, 178, 200, 0.75)");
  }
  pen.restore();
}

// The puffs of cloud before the Shard: [across, down, how far across, how far down].
const SHARD_PUFFS = [[390, 120, 90, 46], [610, 140, 105, 44], [850, 230, 90, 46], [1040, 330, 100, 52], [420, 420, 90, 60]];

// How thick the cloud in front of the Shard is at one of its places, and its colour.
function shardCloudAt(tile, across, down) {
  const curl = noiseAt(tile, across * 0.17 + 20, down * 0.24 + 90);
  const puff = noiseAt(tile, across * 0.42 + curl * 60, down * 0.62 + 30);
  const wisp = noiseAt(tile, across * 1.5 + 50 + puff * 40, down * 2.1 + puff * 30);
  const lumps = puff * 0.55 + curl * 0.35 + wisp * 0.2;
  let cover = 0.3 * smoothStep(0.55, 0.85, lumps);
  // A few clear puffs hang right in front of it.
  for (const [middle, height, wide, high] of SHARD_PUFFS) {
    const near = smoothStep(1, 0.2, Math.hypot((across - middle) / wide, (down - height) / high));
    cover = Math.max(cover, 0.88 * near * smoothStep(0.4, 0.66, puff * 0.5 + wisp * 0.5));
  }
  let colour = blend([166, 180, 194], [230, 240, 220], smoothStep(0.5, 0.86, puff * 0.6 + wisp * 0.45));
  // Brown smoke hangs round the broken foot.
  const smoke = smoothStep(260, 90, Math.abs(across - 330)) * smoothStep(210, 60, Math.abs(down - 520));
  cover = Math.max(cover, smoke * smoothStep(0.36, 0.62, lumps) * 0.8);
  colour = blend(colour, blend([112, 120, 140], [188, 186, 184], smoothStep(0.35, 0.7, wisp * 0.5 + puff * 0.5)), smoke * 0.8);
  return [colour[0], colour[1], colour[2], 255 * cover];
}

// The Shard, thinned by the mist it stands in. `scale` is how many canvas points one of
// the drawing's is, and `step` how coarse its cloud is.
export function paintShard(random, tile, scale, step) {
  const picture = openPicture(520, 20, 2520, 760, scale);
  const { pen } = picture;
  pen.save();
  pen.transform(SHARD.wide, 0, 0, SHARD.high, SHARD.left, SHARD.top);
  pen.lineJoin = "round";
  addWing(pen, random);
  addRings(pen, random, [1180, 60], { reach: [90, 250], rings: 7, turns: [0.3, 1.9], colour: [234, 242, 238], cover: 0.5, thick: 4 });
  fillShape(pen, tearEdge(random, SHARD_OUTLINE, 5), "rgba(86, 109, 140, 0.97)");
  addHole(pen, random);
  addPillar(pen, random);
  addArc(pen, random);
  addHorn(pen, random);
  addRibs(pen, random);
  pen.restore();
  // Its skin is stained and scarred, along the way each part runs.
  const stains = paintSoftly(picture, step, (across, down) => {
    const place = [(across - SHARD.left) / SHARD.wide, (down - SHARD.top) / SHARD.high];
    const onArc = smoothStep(400, 560, place[0]);
    const along = place[0] * (0.9 - 0.2 * onArc) + place[1] * 0.68 * onArc;
    const over = place[1] * (0.3 + 0.55 * onArc) - place[0] * 0.62 * onArc;
    const scars = noiseAt(tile, along * 0.8 + 70, over * 1.3 + 40);
    const patches = noiseAt(tile, place[0] * 0.55 + 130, place[1] * 0.7 + 20);
    const pits = noiseAt(tile, place[0] * 2.6, place[1] * 2.6 + 90);
    const tone = scars * 0.45 + patches * 0.35 + pits * 0.2;
    // The hollow under the arc is smooth.
    const inHollow = smoothStep(430, 500, place[0]) * smoothStep(-6, 10, place[1] - stepBetween(INNER_ARC, place[0]));
    const strength = 255 * (1 - 0.88 * inHollow);
    if (tone < 0.5) {
      return [40, 60, 96, strength * 0.42 * smoothStep(0.48, 0.3, tone)];
    }
    return [190, 206, 214, strength * 0.24 * smoothStep(0.56, 0.74, tone)];
  });
  pen.globalCompositeOperation = "source-atop";
  pen.drawImage(stains, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  pen.globalCompositeOperation = "source-over";
  // Cloud over it and round it.
  const cloud = paintSoftly(picture, step, (across, down) => {
    const place = [(across - SHARD.left) / SHARD.wide, (down - SHARD.top) / SHARD.high];
    const colour = shardCloudAt(tile, place[0], place[1]);
    const inside = smoothStep(170, 330, place[0]) * smoothStep(1640, 1480, place[0]) * smoothStep(0, 90, place[1]);
    const bright = brightAt(across, down);
    const shown = blend(colour, [236, 247, 248], bright * 0.9);
    return [shown[0], shown[1], shown[2], Math.max(colour[3] * inside, 170 * smoothStep(0.62, 1, bright))];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(cloud, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  // It is lost in the light over the wood.
  pen.globalCompositeOperation = "destination-out";
  const sink = pen.createLinearGradient(0, 610, 0, 750);
  sink.addColorStop(0, "rgba(0, 0, 0, 0)");
  sink.addColorStop(1, "rgba(0, 0, 0, 1)");
  pen.fillStyle = sink;
  pen.fillRect(picture.left, 610, picture.right - picture.left, 160);
  const aside = pen.createLinearGradient(2240, 0, 2500, 0);
  aside.addColorStop(0, "rgba(0, 0, 0, 0)");
  aside.addColorStop(1, "rgba(0, 0, 0, 1)");
  pen.fillStyle = aside;
  pen.fillRect(2240, picture.top, 300, 760);
  pen.globalCompositeOperation = "source-over";
  return finishPicture(picture, 60, "176, 190, 206");
}

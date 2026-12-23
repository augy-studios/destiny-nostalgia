// Fishing: the old tree of the Gardens of Esila on its white saucer, propped on thick roots
// over the rocks, and the slim carved bridge that comes down from it (see
// ponds/gardens-of-esila.js).
//
// Everything is in the places of the drawing described in gardens-of-esila-sky.js.

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { GOLD_LEAVES, OLIVE_LEAVES, RUST_LEAVES, addGrassTuft, addLimb, addPad, addTree } from "./gardens-of-esila-plants.js";
import { addRock } from "./gardens-of-esila-rocks.js";
import { addGlow, paintArea } from "./sunken-lair-things.js";

// The underside of the saucer as an oval: its middle, how far it reaches, and how much it
// leans down to the right.
const SAUCER = { across: 877, down: 589, half: 175, tall: 68, lean: 0.045 };

// White stone in the shade and in the light.
const STONE_SHADE = [66, 40, 54];
const STONE_LIGHT = [164, 134, 154];

const GRASS = { shade: [54, 38, 18], light: [186, 142, 70] };

// Leaves that the glare shines through.
const GLARE_LEAVES = { shade: [104, 66, 56], light: [232, 176, 124] };

/* ------------------------------------------------------------------ */
/* The tree                                                             */
/* ------------------------------------------------------------------ */

// A pad of leaves in few words.
function pad(across, down, half, tall, colours, isBehind) {
  return { across, down, half, tall, colours, isBehind };
}

// The tree as it stands in the real view: two leaning trunks, crooked limbs, and its pads
// of leaves.
const OLD_TREE = {
  sunSide: 1,
  limbs: [
    // The main trunk and what it splits into.
    [[880, 494, 46], [874, 474, 34], [866, 444, 28], [868, 420, 21]],
    [[868, 426, 15], [846, 398, 12], [838, 366, 9], [812, 338, 7], [784, 316, 5], [776, 284, 3], [790, 254, 2]],
    [[866, 430, 13], [856, 392, 10], [850, 356, 8], [832, 318, 6], [818, 286, 4], [806, 250, 2.4]],
    [[838, 366, 6], [846, 336, 5], [854, 312, 4], [842, 298, 3], [826, 296, 2]],
    [[892, 492, 17], [904, 456, 13], [902, 418, 11], [908, 380, 8], [926, 338, 6], [938, 296, 5], [940, 250, 3]],
    [[904, 440, 8], [932, 424, 6], [962, 402, 4], [990, 396, 3], [1012, 384, 1.6]],
    [[906, 400, 6], [934, 380, 5], [958, 350, 3.5], [984, 328, 2]],
    // The second trunk on the left.
    [[784, 498, 36], [772, 480, 29], [762, 466, 22]],
    [[768, 472, 12], [742, 440, 9], [716, 412, 7], [690, 396, 5.5], [662, 374, 4], [640, 350, 2.4]],
    [[764, 480, 10], [732, 464, 7], [696, 450, 5.5], [656, 436, 4], [622, 416, 3], [596, 396, 1.8]],
    [[800, 506, 16], [818, 474, 12], [812, 446, 9], [794, 422, 7], [776, 394, 5.5], [744, 374, 4], [712, 360, 2.4]],
    [[812, 452, 7], [832, 424, 5.5], [826, 396, 4], [838, 372, 3]],
    [[856, 470, 9], [836, 456, 6], [816, 442, 4], [800, 440, 2.6]],
    // Low ones that lean out over the rim.
    [[718, 556, 10], [700, 530, 7], [686, 512, 5], [680, 488, 2.4]],
    [[706, 586, 11], [672, 598, 7.5], [636, 610, 5], [600, 612, 3], [574, 606, 1.6]],
    [[676, 598, 5], [656, 584, 3.6], [640, 576, 2]],
  ],
  pads: [
    pad(804, 238, 48, 36, GOLD_LEAVES), pad(782, 268, 38, 26, GOLD_LEAVES), pad(766, 300, 40, 22, OLIVE_LEAVES), pad(832, 260, 28, 22, GOLD_LEAVES), pad(752, 324, 32, 14, RUST_LEAVES),
    pad(936, 242, 44, 32, OLIVE_LEAVES), pad(948, 272, 40, 30, GOLD_LEAVES), pad(924, 300, 32, 20, OLIVE_LEAVES), pad(948, 322, 38, 20, OLIVE_LEAVES), pad(990, 322, 28, 11, RUST_LEAVES), pad(912, 280, 20, 18, GOLD_LEAVES),
    pad(634, 326, 38, 15, RUST_LEAVES), pad(664, 342, 36, 17, RUST_LEAVES), pad(702, 350, 44, 21, RUST_LEAVES), pad(726, 376, 34, 15, RUST_LEAVES), pad(612, 380, 34, 10, OLIVE_LEAVES), pad(656, 398, 26, 8, OLIVE_LEAVES, true),
    pad(772, 362, 32, 17, OLIVE_LEAVES), pad(812, 344, 30, 14, OLIVE_LEAVES, true), pad(882, 368, 40, 19, GLARE_LEAVES, true), pad(904, 394, 34, 13, GLARE_LEAVES, true), pad(976, 384, 22, 7, GLARE_LEAVES, true),
    pad(842, 238, 24, 30, GOLD_LEAVES), pad(792, 218, 26, 20, GOLD_LEAVES), pad(772, 330, 40, 24, OLIVE_LEAVES, true), pad(824, 300, 30, 26, OLIVE_LEAVES, true), pad(962, 250, 28, 34, GOLD_LEAVES), pad(916, 312, 26, 26, OLIVE_LEAVES, true), pad(970, 300, 26, 22, OLIVE_LEAVES, true),
    pad(668, 322, 40, 20, RUST_LEAVES), pad(716, 338, 40, 24, RUST_LEAVES), pad(690, 384, 40, 16, RUST_LEAVES, true), pad(740, 398, 34, 18, OLIVE_LEAVES, true), pad(762, 446, 40, 22, GOLD_LEAVES, true), pad(730, 520, 34, 22, OLIVE_LEAVES, true), pad(706, 540, 36, 20, OLIVE_LEAVES, true), pad(752, 492, 36, 22, OLIVE_LEAVES, true), pad(990, 514, 44, 15, GLARE_LEAVES, true), pad(1028, 540, 34, 11, GLARE_LEAVES, true),
    pad(826, 224, 22, 20, GOLD_LEAVES), pad(796, 280, 46, 24, OLIVE_LEAVES, true), pad(952, 228, 26, 20, GOLD_LEAVES), pad(928, 262, 40, 30, OLIVE_LEAVES, true), pad(690, 366, 60, 16, RUST_LEAVES, true), pad(748, 346, 36, 18, RUST_LEAVES), pad(620, 340, 26, 9, OLIVE_LEAVES),
    pad(776, 430, 34, 20, GOLD_LEAVES, true), pad(808, 416, 26, 13, GOLD_LEAVES, true), pad(840, 440, 20, 10, GLARE_LEAVES, true),
    pad(686, 494, 26, 20, OLIVE_LEAVES), pad(684, 526, 24, 15, OLIVE_LEAVES), pad(728, 500, 34, 15, OLIVE_LEAVES), pad(652, 484, 24, 8, OLIVE_LEAVES), pad(654, 546, 26, 10, GOLD_LEAVES),
    pad(664, 572, 28, 10, GOLD_LEAVES), pad(622, 570, 22, 9, OLIVE_LEAVES), pad(602, 592, 30, 13, OLIVE_LEAVES), pad(640, 586, 24, 9, OLIVE_LEAVES), pad(598, 610, 34, 6, OLIVE_LEAVES),
  ],
};

/* ------------------------------------------------------------------ */
/* The saucer                                                           */
/* ------------------------------------------------------------------ */

// A place on the saucer's rim: `turn` round it (0 to the right, a quarter turn down), and
// `reach`, 1 on the rim itself.
function rimPlace(turn, reach) {
  const aside = Math.cos(turn) * SAUCER.half * reach;
  return [SAUCER.across + aside, SAUCER.down + aside * SAUCER.lean + Math.sin(turn) * SAUCER.tall * reach];
}

// The ribbed band over the rim, and the smooth underside with its fine seams, stains and
// the strip of light on its lowest edge.
function addSaucer(picture, tile, step) {
  const { pen } = picture;
  paintArea(picture, { left: 712, top: 486, right: 1060, bottom: 600 }, step, (across, down) => {
    const aside = (across - 890) / 166;
    const over = (down - 556 - aside * 14) / 54;
    const away = Math.sqrt(aside * aside + over * over);
    // Fine ribs that run out to the rim.
    const turn = Math.atan2(over, aside);
    const ribs = 0.5 + 0.5 * Math.sin(turn * 150);
    const rings = smoothStep(0.05, 0.012, Math.abs(away - 0.9)) + smoothStep(0.03, 0.008, Math.abs(away - 0.74));
    let lit = 0.46 + 0.3 * aside + 0.14 * ribs - 0.5 * rings + (noiseAt(tile, across * 1.3, down * 3) - 0.5) * 0.4;
    lit += 0.4 * smoothStep(0.94, 0.99, away);
    const colour = blend(STONE_SHADE, [214, 196, 214], Math.min(1, Math.max(0, lit)));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(1.006, 0.99, away)];
  });
  paintArea(picture, { left: 694, top: 508, right: 1062, bottom: 670 }, step, (across, down) => {
    const aside = (across - SAUCER.across) / SAUCER.half;
    const over = (down - SAUCER.down - aside * SAUCER.half * SAUCER.lean) / SAUCER.tall;
    const away = Math.sqrt(aside * aside + over * over);
    if (away > 1.02) {
      return [70, 50, 70, 0];
    }
    // Light comes up off the water on the left, and the far side lies in shade.
    let lit = 0.36 - 0.22 * aside + 0.24 * over;
    lit += (noiseAt(tile, across * 0.5 + 60, down * 0.9) - 0.5) * 0.36 + (noiseAt(tile, across * 2.2, down * 3.4 + 20) - 0.5) * 0.18;
    // Seams: two rings, and lines that run out from the middle.
    const middle = Math.sqrt(Math.pow(aside + 0.08, 2) + Math.pow(over - 0.3, 2) * 1.5);
    const turn = Math.atan2(over - 0.3, aside + 0.08) / (Math.PI / 6) + 0.3;
    const seam = Math.abs(turn - Math.round(turn)) * middle;
    let lines = smoothStep(0.012, 0.003, Math.abs(middle - 0.42)) + smoothStep(0.012, 0.003, Math.abs(middle - 0.83));
    lines += smoothStep(0.014, 0.004, seam) * smoothStep(0.36, 0.44, middle) * smoothStep(0.2, 0.7, 0.5 + 0.5 * Math.sin(Math.round(turn) * 2.7));
    lit -= 0.1 * Math.min(1, lines) * smoothStep(0.3, 0.6, noiseAt(tile, across * 0.9, down * 1.4 + 50));
    // Dirt gathers under the rim and runs in from it.
    const dirt = smoothStep(0.5, 1, away) * smoothStep(0.36, 0.7, noiseAt(tile, turn * 70, away * 16)) + 0.5 * smoothStep(0.58, 0.8, noiseAt(tile, across * 1.1 + 9, down * 2));
    let colour = blend(STONE_SHADE, STONE_LIGHT, Math.min(1, Math.max(0, lit)));
    colour = blend(colour, [62, 38, 42], Math.min(0.8, 0.6 * dirt) + 0.2 * smoothStep(0.9, 1, away) * smoothStep(0.3, -0.6, over));
    colour = blend(colour, [236, 224, 240], 0.5 * smoothStep(0.05, 0.02, Math.abs(away - 0.965)) * smoothStep(0, 0.7, over));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(1.01, 0.995, away)];
  });
  // The strip of white light.
  drawLine(pen, [[840, 656], [878, 658.5], [914, 657]], 4.2, "rgb(214, 226, 236)");
  drawLine(pen, [[841, 656], [878, 658.5], [913, 657]], 2.6, "rgb(255, 255, 255)");
  pen.save();
  pen.translate(877, 657);
  pen.scale(1, 0.3);
  addGlow(pen, 0, 0, 62, [240, 246, 255], 0.55);
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* The bridge                                                           */
/* ------------------------------------------------------------------ */

// The upper and lower edge of the bridge's side.
const BRIDGE_TOP = [[930, 606], [1040, 612], [1100, 628], [1190, 658], [1260, 686], [1306, 708]];
const BRIDGE_FOOT = [[930, 658], [1000, 672], [1060, 694], [1130, 722], [1190, 758], [1230, 790], [1262, 824], [1306, 832]];

// How dark the carving on the bridge is at a place (0 to 1): rows of overlapping scales,
// each of a few raised arcs. `along` and `under` are in the drawing's points.
function carvingAt(along, under) {
  const wide = 30;
  let shade = 0;
  let isCovered = false;
  // From the front row of scales to the back one, which the front covers.
  for (let row = 2; row >= -1 && !isCovered; row -= 1) {
    let start = along;
    if (row % 2 !== 0) {
      start += wide / 2;
    }
    const aside = start - (Math.floor(start / wide) + 0.5) * wide;
    const away = Math.hypot(aside, under - row * 10 - 6);
    if (away < wide * 0.62 && under < row * 10 + 6) {
      isCovered = true;
      const ring = away / 4.4;
      shade = 0.75 * smoothStep(0.2, 0.42, Math.abs(ring - Math.round(ring))) + 0.25 * smoothStep(wide * 0.5, wide * 0.62, away);
    }
  }
  return shade;
}

// The bridge: its deck's bright lip, a smooth panel, and the band of carved scales that
// widens toward its foot, which stands on a curved white leg.
function addBridge(picture, tile, step) {
  const { pen } = picture;
  // The leg it stands on, open in the middle.
  for (const leg of [
    { path: [[1200, 762], [1218, 792], [1214, 814], [1188, 836], [1184, 842], [1300, 842], [1296, 834], [1262, 818], [1256, 786], [1262, 770]], colour: "rgb(148, 124, 146)" },
    { path: [[1224, 786], [1230, 806], [1222, 826], [1236, 838], [1254, 838], [1258, 826], [1246, 808], [1244, 790]], colour: "rgb(52, 32, 46)" },
  ]) {
    pen.fillStyle = leg.colour;
    pen.beginPath();
    pen.moveTo(leg.path[0][0], leg.path[0][1]);
    for (let index = 1; index + 1 < leg.path.length; index += 1) {
      const here = leg.path[index];
      const next = leg.path[index + 1];
      pen.quadraticCurveTo(here[0], here[1], (here[0] + next[0]) / 2, (here[1] + next[1]) / 2);
    }
    pen.closePath();
    pen.fill();
  }
  paintArea(picture, { left: 930, top: 602, right: 1308, bottom: 836 }, step, (across, down) => {
    const top = stepBetween(BRIDGE_TOP, across);
    const foot = stepBetween(BRIDGE_FOOT, across);
    const share = (down - top) / (foot - top);
    const cover = smoothStep(top - 0.5, top + 0.8, down) * smoothStep(foot + 0.6, foot - 0.8, down) * smoothStep(1307, 1303, across + (down - 708) * 0.24);
    if (cover === 0) {
      return [90, 66, 86, 0];
    }
    // The deck's lip is bright, a groove runs under it, and the panel darkens downward.
    let lit = 0.56 - 0.26 * share;
    lit += 0.36 * smoothStep(0.12, 0.05, share) - 0.5 * smoothStep(0.03, 0.01, Math.abs(share - 0.15)) - 0.36 * smoothStep(0.02, 0.008, Math.abs(share - 0.24));
    const start = 0.52;
    lit -= 0.5 * smoothStep(0.018, 0.006, Math.abs(share - start));
    if (share > start && across > 1040) {
      const along = (across - 1040) * 1.12 + (down - top) * 0.3;
      const carving = carvingAt(along, (share - start) * 62 - 1);
      lit += 0.13 - 0.42 * carving * smoothStep(1040, 1084, across);
    }
    lit += 0.3 * smoothStep(0.955, 0.985, share);
    // Rain has left streaks and blotches on it.
    lit += (noiseAt(tile, across * 1.6, down * 0.5 + 30) - 0.5) * 0.24 + (noiseAt(tile, across * 0.5 + 40, down * 0.8) - 0.5) * 0.2;
    let colour = blend([48, 31, 44], [164, 142, 164], Math.min(1, Math.max(0, lit)));
    colour = blend(colour, [74, 48, 46], 0.4 * smoothStep(0.58, 0.8, noiseAt(tile, across * 1.1 + 110, down * 0.22)));
    return [colour[0], colour[1], colour[2], 255 * cover];
  });
}

/* ------------------------------------------------------------------ */
/* Roots and rocks                                                      */
/* ------------------------------------------------------------------ */

// Roots that wind round the rim, over the top of it, and along the bridge.
function addRimRoots(pen, random) {
  const windings = [
    // From, to (turns round the rim), how far out they lie at both ends, how thick.
    [2.95, 5.1, 1.0, 1.02, 15], [3.2, 5.9, 1.04, 1.0, 11], [2.7, 4.3, 1.03, 1.12, 11], [4.2, 6.5, 1.07, 1.0, 13], [3.4, 5.4, 1.13, 1.18, 10], [4.6, 6.2, 1.2, 1.05, 9], [3.3, 4.5, 1.22, 1.34, 9], [4.3, 5.9, 1.3, 1.12, 8], [2.35, 3.3, 0.99, 1.02, 6], [5.6, 7.1, 1.0, 0.97, 5],
  ];
  for (const winding of windings) {
    const [from, to, near, far, thick] = winding;
    const path = [];
    for (let place = 0; place <= 7; place += 1) {
      const share = place / 7;
      const spot = rimPlace(from + (to - from) * share, near + (far - near) * share + Math.sin(place * 2.1 + from * 5) * 0.03);
      path.push([spot[0], spot[1], thick * (1 - share * 0.55) * (0.85 + random() * 0.3)]);
    }
    addLimb(pen, random, path, 1);
  }
}

// Roots that spread from the trunks over the saucer's top.
function addMound(pen, random) {
  // The dark earth and moss heaped between them.
  pen.fillStyle = "rgb(50, 32, 32)";
  pen.beginPath();
  pen.moveTo(722, 548);
  for (const point of [[744, 520], [776, 494], [812, 500], [846, 488], [892, 486], [930, 506], [972, 524], [1010, 546], [960, 532], [880, 523], [800, 527]]) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.fill();
  for (let root = 0; root < 34; root += 1) {
    const from = [764 + random() * 142, 484 + random() * 12];
    const side = (from[0] - 838) / 64;
    const end = [866 + side * (110 + random() * 46), 513 + Math.abs(side) * 20 + random() * 5];
    addLimb(pen, random, [[from[0], from[1], 12 + random() * 9], [from[0] + (end[0] - from[0]) * 0.45, 503 + random() * 13, 9], [end[0], end[1], 3]], 1);
  }
  for (const heap of [[754, 528, 24, 8], [812, 508, 26, 10], [842, 500, 18, 8], [934, 518, 26, 8], [976, 534, 22, 6], [788, 518, 20, 8]]) {
    addPad(pen, random, pad(heap[0], heap[1], heap[2], heap[3], OLIVE_LEAVES), { colours: OLIVE_LEAVES, size: 2.6, count: 0.6 });
  }
  for (let tuft = 0; tuft < 26; tuft += 1) {
    addGrassTuft(pen, random, 736 + random() * 236, 516 + random() * 12, 8 + random() * 14, GRASS, 9);
  }
}

// The thick roots that prop the saucer up, down to the rocks.
function addLegs(pen, random) {
  const pale = { shade: [38, 22, 26], light: [142, 102, 88] };
  // The one on the left, with a second one round it.
  addLimb(pen, random, [[712, 604, 12], [726, 634, 13], [762, 664, 12], [800, 690, 12], [822, 716, 12], [818, 742, 11], [806, 768, 14]], -1);
  addLimb(pen, random, [[704, 596, 8], [716, 636, 8], [750, 668, 7], [790, 692, 6], [810, 716, 6], [808, 746, 6], [796, 780, 9]], -1);
  // The one on the right, that bends over the rim like an elbow.
  addLimb(pen, random, [[1050, 600, 8], [1036, 618, 12], [1014, 624, 16], [1010, 646, 17], [1022, 684, 17], [1034, 726, 18], [1030, 772, 19], [1012, 818, 21], [998, 856, 24], [1000, 902, 30]], -1, pale);
  addLimb(pen, random, [[1046, 616, 7], [1038, 650, 7], [1042, 700, 8], [1040, 750, 8], [1046, 800, 7], [1062, 852, 8], [1076, 898, 9]], 1);
  addLimb(pen, random, [[960, 658, 8], [1000, 652, 7], [1040, 666, 6], [1100, 690, 5], [1150, 706, 3]], 1);
  // Small ones that spread over the rock at its foot.
  for (let root = 0; root < 13; root += 1) {
    const start = [1044 + random() * 10, 790 + random() * 34];
    const side = random() * 2 - 0.8;
    addLimb(pen, random, [[start[0], start[1], 3.4], [start[0] + side * 18, start[1] + 28, 2.8], [start[0] + side * 30 + (random() - 0.5) * 16, start[1] + 54, 2], [start[0] + side * 36, start[1] + 76 + random() * 20, 1.2]], 1, pale);
  }
}

// The roots along the bridge, and the one that bends down before its foot.
function addBridgeRoots(pen, random) {
  addLimb(pen, random, [[1042, 636, 8], [1086, 660, 7], [1130, 664, 6], [1174, 660, 6], [1214, 654, 7], [1254, 660, 9], [1286, 684, 10], [1306, 712, 10], [1304, 742, 9], [1290, 776, 9], [1288, 834, 11]], -1);
  addLimb(pen, random, [[1050, 618, 5], [1110, 648, 5], [1170, 668, 4.5], [1220, 660, 5], [1270, 666, 5], [1296, 700, 5], [1290, 742, 5], [1276, 790, 5], [1270, 830, 6]], -1);
  addLimb(pen, random, [[1090, 640, 4], [1150, 654, 3.6], [1200, 670, 3], [1250, 688, 2]], 1);
  // The little bush that grows out of them.
  addLimb(pen, random, [[1212, 656, 4], [1218, 640, 3], [1230, 626, 2]], 1);
  for (const place of [[1206, 626, 16, 5], [1232, 618, 18, 6], [1254, 630, 16, 5], [1222, 638, 18, 4]]) {
    addPad(pen, random, pad(place[0], place[1], place[2], place[3], RUST_LEAVES), { colours: RUST_LEAVES, size: 2.6, count: 0.8 });
  }
}

// The rocks the roots stand on, from the back to the front.
function addRocks(picture, tile, crags, step) {
  const look = { broken: 0.72, grain: 0.7, shade: [30, 18, 23], light: [122, 88, 86], sunSide: 1, rough: 7, fall: 0.5 };
  const rocks = [
    { top: [[694, 940], [702, 880], [724, 834], [756, 800], [790, 770], [812, 750], [850, 752], [878, 758], [886, 790], [920, 812], [932, 940]], left: 694, right: 932, blocks: [62, 56], moss: 30, mossLit: 0.8 },
    { top: [[918, 940], [922, 860], [924, 770], [938, 724], [962, 702], [982, 697], [1002, 714], [1016, 754], [1030, 800], [1034, 940]], left: 918, right: 1034, blocks: [80, 110], broken: 0.5, moss: 42, mossLit: 0.8 },
    { top: [[1016, 940], [1024, 850], [1034, 790], [1048, 766], [1062, 772], [1080, 812], [1098, 854], [1112, 898], [1122, 940]], left: 1016, right: 1122, blocks: [50, 80], moss: 50, mossLit: 0.8 },
    { top: [[780, 940], [784, 850], [800, 822], [846, 816], [890, 822], [914, 850], [926, 940]], left: 780, right: 926, blocks: [56, 50], moss: 14, mossLit: 0.6 },
    { top: [[906, 940], [914, 884], [936, 862], [968, 866], [984, 890], [994, 940]], left: 906, right: 994, blocks: [50, 44], moss: 16, mossLit: 0.7 },
  ];
  for (const rock of rocks) {
    addRock(picture, tile, crags, step, Object.assign({ foot: 926 }, look, rock));
  }
}

/* ------------------------------------------------------------------ */
/* The picture                                                          */
/* ------------------------------------------------------------------ */

// The tree on its saucer, the bridge, the roots and the rocks. `scale` is how many canvas
// points one of the drawing's is, `step` how coarse its soft colours are, and `count` how many
// leaves it has (1 at the most).
export function paintSaucer(random, tile, crags, scale, step, count) {
  const picture = openPicture(540, 180, 1330, 940, scale);
  const { pen } = picture;
  addRocks(picture, tile, crags, step);
  addBridge(picture, tile, step);
  addSaucer(picture, tile, step);
  addMound(pen, random);
  addTree(pen, random, OLD_TREE, { size: 3.2, count });
  addRimRoots(pen, random);
  addLegs(pen, random);
  addBridgeRoots(pen, random);
  // Ferns and grass in the gaps between the rocks.
  for (const clump of [[840, 756, 16], [866, 760, 14], [1092, 906, 24], [1116, 912, 30], [900, 900, 22], [760, 806, 10], [932, 910, 18], [724, 910, 26]]) {
    addGrassTuft(pen, random, clump[0], clump[1], clump[2], GRASS, 26);
  }
  // The glare of the ring lies over what is nearest to it.
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  const glare = pen.createRadialGradient(1192, 282, 90, 1192, 282, 470);
  glare.addColorStop(0, inkOf([255, 238, 234], 0.5));
  glare.addColorStop(0.5, inkOf([226, 190, 196], 0.14));
  glare.addColorStop(1, inkOf([200, 160, 190], 0));
  pen.fillStyle = glare;
  pen.fillRect(540, 180, 800, 760);
  pen.restore();
  return finishPicture(picture, 0, "110, 84, 96");
}

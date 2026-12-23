// Fishing: the canal's walls, bridge, houses and garden painted for Midtown (see
// ponds/midtown.js), in the places of the same drawing as the city behind them
// (ponds/midtown-city.js).

import { drawLine, fillShape, finishPicture, openPicture, waterDepthAt } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { SHOT, VEIL_COLOUR, makeSide, paintSide, weatherPicture } from "./midtown-city.js";

// How far down the drawing the foot of the wall and the bridge is.
const WALL_FOOT = 750;

/* ------------------------------------------------------------------ */
/* Tools                                                                */
/* ------------------------------------------------------------------ */

const SUNLIT_LEAVES = ["#20241a", "#343a1e", "#4f5628", "#747634", "#a09c4c"];
const SHADED_LEAVES = ["#141a2c", "#1e2838", "#2a3640", "#38462f", "#4e5a3a"];

// Ivy hanging over an edge: strands from along `line` ([across, down] places) that
// hang up to `long` down, thickest in the middle of `clumps` ([across, half as wide]).
function paintIvy(pen, random, line, look) {
  const { clumps, long, strands, leaf, colours } = look;
  for (let strand = 0; strand < strands; strand += 1) {
    const clump = clumps[Math.floor(random() * clumps.length)];
    const aside = random() + random() - 1;
    let across = clump[0] + aside * clump[1];
    let down = stepBetween(line, across) - leaf * 0.8 + random() * leaf;
    const end = down + long * (0.12 + random() * random() * 0.95) * (1.15 - Math.abs(aside) * 0.8);
    while (down < end) {
      const deep = Math.min(4, Math.floor(Math.pow(random(), 1.6) * 5));
      pen.fillStyle = colours[deep];
      pen.beginPath();
      pen.ellipse(across, down, leaf * (0.45 + random() * 0.5), leaf * (0.3 + random() * 0.4), random() * 3.1, 0, 6.3);
      pen.fill();
      across += (random() - 0.5) * leaf * 1.3;
      down += leaf * (0.4 + random() * 0.6);
    }
  }
}

// A soft heap of leaves in an oval, for bushes and the heads of trees, lighter to the
// upper right.
function paintLeaves(pen, random, heap, count, leaf, colours) {
  const [middle, high, wide, tall] = heap;
  for (let index = 0; index < count; index += 1) {
    const turn = random() * 6.283;
    const out = Math.sqrt(random());
    const aside = Math.cos(turn) * out;
    const low = Math.sin(turn) * out;
    const light = 2 + aside * 1.1 - low * 1.7 + (random() - 0.5) * 2.4;
    pen.fillStyle = colours[Math.max(0, Math.min(colours.length - 1, Math.round(light)))];
    pen.beginPath();
    pen.ellipse(middle + aside * wide, high + low * tall, leaf * (0.5 + random() * 0.6), leaf * (0.3 + random() * 0.4), random() * 3.1, 0, 6.3);
    pen.fill();
  }
}

// Dark or coloured streaks that have run down from a line, each narrowing to a point.
function paintRuns(pen, random, line, runs) {
  const { from, to, count, long, wide, colour, strength } = runs;
  for (let run = 0; run < count; run += 1) {
    const across = from + random() * (to - from);
    const top = stepBetween(line, across);
    const reach = long * (0.2 + random() * random() * 0.9);
    const half = wide * (0.3 + random() * 0.7);
    const shade = pen.createLinearGradient(0, top, 0, top + reach);
    shade.addColorStop(0, "rgba(" + colour + ", " + strength + ")");
    shade.addColorStop(0.45, "rgba(" + colour + ", " + strength * 0.6 + ")");
    shade.addColorStop(1, "rgba(" + colour + ", 0)");
    fillShape(pen, [[across - half, top], [across + half, top], [across + half * 0.2, top + reach], [across - half * 0.2, top + reach]], shade);
  }
}

// Soft blotches of `colour` in a box: weather on plaster and concrete.
function paintWear(pen, random, box, count, size, colour) {
  for (let blotch = 0; blotch < count; blotch += 1) {
    const across = box[0] + random() * (box[2] - box[0]);
    const down = box[1] + random() * (box[3] - box[1]);
    const wide = size * (0.3 + random());
    const shade = pen.createRadialGradient(across, down, 0, across, down, wide);
    shade.addColorStop(0, colour);
    shade.addColorStop(1, colour.replace(/[\d.]+\)$/, "0)"));
    pen.fillStyle = shade;
    pen.fillRect(Math.max(box[0], across - wide), Math.max(box[1], down - wide), Math.min(box[2], across + wide) - Math.max(box[0], across - wide), Math.min(box[3], down + wide) - Math.max(box[1], down - wide));
  }
}

// Lays evening shade over what is painted, deepest at its left end.
function shadeLeft(picture, from, to, strength) {
  const { pen, left, top, right, bottom } = picture;
  const shade = pen.createLinearGradient(from, 0, to, 0);
  shade.addColorStop(0, "rgba(20, 20, 40, " + strength + ")");
  shade.addColorStop(1, "rgba(20, 20, 40, 0)");
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = shade;
  pen.fillRect(left, top, right - left, bottom - top);
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* The banner wall and the bridge                                       */
/* ------------------------------------------------------------------ */

// The path of an arch: its middle, its foot, half its width and its height.
function traceArch(pen, arch) {
  const [middle, foot, half, tall] = arch;
  pen.moveTo(middle - half, foot);
  pen.ellipse(middle, foot, half, tall, 0, Math.PI, Math.PI * 2);
  pen.lineTo(middle + half, foot + 20);
  pen.lineTo(middle - half, foot + 20);
  pen.closePath();
}

// The three arches: each one's near mouth, and its far mouth seen through it.
const ARCHES = [
  { near: [420, WALL_FOOT, 113, 138], far: [396, WALL_FOOT, 106, 112], isLeft: true },
  { near: [1045, WALL_FOOT, 100, 130], far: [1073, WALL_FOOT, 68, 116], isLeft: false },
  { near: [1297, WALL_FOOT, 107, 103], far: [1304, WALL_FOOT, 91, 88], isLeft: false },
];

// What is seen through an arch: the canal going on, a grass bank with a hedge along
// it, and a far white wall. The city shows over that.
function paintThroughArch(pen, random, arch) {
  const [middle, , half] = arch.far;
  const left = middle - half - 6;
  const right = middle + half + 6;
  pen.save();
  pen.beginPath();
  traceArch(pen, arch.far);
  pen.clip();
  if (arch.isLeft) {
    // The left one looks out on a sunlit wall close behind it.
    fillShape(pen, [[left, 699], [right, 696], [right, 760], [left, 760]], "#dcd8d4");
    paintWear(pen, random, [left, 700, right, 752], 26, 16, "rgba(150, 128, 104, 0.16)");
    paintWear(pen, random, [left + 100, 722, right, 752], 24, 10, "rgba(112, 100, 44, 0.4)");
    paintIvy(pen, random, [[left, 694], [right, 692]], { clumps: [[340, 40], [400, 60], [440, 34], [450, 20]], long: 42, strands: 130, leaf: 3, colours: SUNLIT_LEAVES });
    pen.restore();
    return;
  }
  const bank = pen.createLinearGradient(left, 0, right, 0);
  bank.addColorStop(0, "#8ea2cc");
  bank.addColorStop(1, "#c4c6da");
  fillShape(pen, [[left, 676], [right, 674], [right, 703], [left, 704]], bank);
  fillShape(pen, [[left, 673], [right, 671], [right, 677], [left, 679]], "#a9bfe0");
  fillShape(pen, [[left, 702], [right, 700], [right, 714], [left, 714]], "#6e7a5c");
  fillShape(pen, [[left, 711], [right, 711], [right, 760], [left, 760]], "#4a5f98");
  for (let across = left; across < right; across += 21) {
    drawLine(pen, [[across, 750], [across + 14, 722]], 0.8, "rgba(120, 146, 200, 0.3)");
    drawLine(pen, [[across + 14, 722], [across + 22, 734]], 0.8, "rgba(30, 42, 88, 0.3)");
  }
  paintIvy(pen, random, [[left, 713], [right, 713]], { clumps: [[middle - half * 0.5, half * 0.7], [middle, half], [middle + half * 0.6, half * 0.5]], long: 30, strands: Math.round(half * 3), leaf: 2.6, colours: SHADED_LEAVES });
  pen.restore();
}

// Fills the inside of an arch round its far mouth: its left side catches the low sun,
// its crown and right side are in shade.
function paintBarrel(pen, arch) {
  const [middle, foot, half, tall] = arch.near;
  pen.save();
  pen.beginPath();
  traceArch(pen, arch.near);
  traceArch(pen, arch.far);
  const shade = pen.createLinearGradient(middle - half, 0, middle + half, 0);
  if (arch.isLeft) {
    shade.addColorStop(0, "#3a4a80");
    shade.addColorStop(1, "#46568c");
  } else {
    shade.addColorStop(0, "#a48c98");
    shade.addColorStop(0.3, "#8e80a0");
    shade.addColorStop(0.62, "#46558c");
    shade.addColorStop(1, "#33437c");
  }
  pen.fillStyle = shade;
  pen.fill("evenodd");
  // The crown is darkest.
  const crown = pen.createLinearGradient(0, foot - tall, 0, foot - tall * 0.45);
  crown.addColorStop(0, "rgba(38, 50, 100, 0.92)");
  crown.addColorStop(1, "rgba(38, 50, 100, 0)");
  pen.fillStyle = crown;
  pen.fill("evenodd");
  pen.restore();
}

// The carved rings round the mouth of an arch.
function paintRings(pen, arch, pale, dark) {
  const [middle, foot, half, tall] = arch.near;
  for (const ring of [[7, 8, pale], [11.4, 1.3, dark], [2.6, 1.3, dark], [-0.6, 1.6, dark]]) {
    pen.strokeStyle = ring[2];
    pen.lineWidth = ring[1];
    pen.beginPath();
    pen.ellipse(middle, foot, half + ring[0], tall + ring[0], 0, Math.PI, Math.PI * 2);
    pen.lineTo(middle + half + ring[0], foot + 8);
    pen.stroke();
  }
}

// A banner with the white crest of the city on it.
function paintBanner(pen, left, top, wide, tall) {
  const right = left + wide;
  const low = top + tall;
  drawLine(pen, [[left - 5, top - 1], [right + 4, top + 1]], 1.8, "#3a2c44");
  const cloth = pen.createLinearGradient(left, 0, right, 0);
  cloth.addColorStop(0, "#8c1f3c");
  cloth.addColorStop(0.35, "#b52a48");
  cloth.addColorStop(0.55, "#8a1c38");
  cloth.addColorStop(0.8, "#ab2744");
  cloth.addColorStop(1, "#7c1a36");
  fillShape(pen, [[left, top], [right, top], [right - 0.5, low - 12], [left + wide / 2, low], [left - 0.5, low - 12]], "#e4dcdc");
  fillShape(pen, [[left, top], [right, top], [right - 0.5, low - 16], [left + wide / 2, low - 5], [left - 0.5, low - 16]], cloth);
  const middle = left + wide / 2;
  const crest = top + tall * 0.3;
  const size = wide * 0.27;
  pen.strokeStyle = "rgba(238, 230, 232, 0.92)";
  pen.lineWidth = wide * 0.085;
  pen.beginPath();
  pen.arc(middle, crest + 1, size * 1.55, -0.5, Math.PI + 0.5);
  pen.stroke();
  pen.fillStyle = "#f0eaea";
  pen.beginPath();
  pen.arc(middle, crest, size, 0, 6.3);
  pen.fill();
  for (const turn of [-1.57, 0.52, 2.62]) {
    drawLine(pen, [[middle, crest], [middle + Math.cos(turn) * size, crest + Math.sin(turn) * size]], wide * 0.06, "#8a1c38");
  }
  pen.fillStyle = "#e6dcde";
  pen.fillRect(middle - wide * 0.07, crest + size * 1.55, wide * 0.14, wide * 0.24);
}

// One of the wall's posts, wider at its foot.
function paintPost(pen, top, foot, colours) {
  fillShape(pen, [[top[0], top[1]], [top[0] + top[2], top[1]], [foot[0] + foot[2], WALL_FOOT + 8], [foot[0], WALL_FOOT + 8]], colours[0]);
  fillShape(pen, [[top[0] + top[2] * 0.62, top[1]], [top[0] + top[2], top[1]], [foot[0] + foot[2], WALL_FOOT + 8], [foot[0] + foot[2] * 0.62, WALL_FOOT + 8]], colours[1]);
}

// The pale wall that stands straight in the canal, with two red banners and rust that
// has run down it, and the low bridge on both sides of it.
export function paintBridge(random, grime, tile, scale) {
  const picture = openPicture(120, 566, 1500, 762, scale);
  const { pen } = picture;
  for (const arch of ARCHES) {
    paintThroughArch(pen, random, arch);
    paintBarrel(pen, arch);
  }
  // The left bridge, in soft light.
  const leftTop = [[120, 582], [375, 586], [440, 590], [500, 597], [570, 601]];
  let stone = pen.createLinearGradient(375, 0, 570, 0);
  stone.addColorStop(0, "#c2bac0");
  stone.addColorStop(1, "#a294a2");
  pen.fillStyle = stone;
  pen.beginPath();
  pen.moveTo(120, 762);
  for (const point of leftTop) {
    pen.lineTo(point[0], point[1]);
  }
  pen.lineTo(570, 762);
  pen.closePath();
  traceArch(pen, ARCHES[0].near);
  pen.fill("evenodd");
  paintRings(pen, ARCHES[0], "rgba(132, 122, 146, 0.95)", "rgba(58, 58, 96, 0.8)");
  paintWear(pen, random, [536, 604, 568, 750], 20, 14, "rgba(96, 82, 104, 0.2)");
  drawLine(pen, [[559, 602], [560, 760]], 1.4, "rgba(70, 60, 92, 0.6)");
  paintIvy(pen, random, leftTop, { clumps: [[470, 36], [450, 14], [480, 24], [510, 26], [556, 16]], long: 86, strands: 330, leaf: 3.2, colours: SUNLIT_LEAVES });
  paintIvy(pen, random, leftTop, { clumps: [[330, 90], [420, 60], [250, 90]], long: 14, strands: 170, leaf: 3, colours: SUNLIT_LEAVES });

  // The right bridge, in blue shade, falling away to the right.
  const rightTop = [[936, 602], [1000, 600], [1060, 598], [1130, 599], [1190, 602], [1245, 609], [1320, 622], [1400, 638], [1470, 651]];
  stone = pen.createLinearGradient(936, 0, 1470, 0);
  stone.addColorStop(0, "#3e4e88");
  stone.addColorStop(0.45, "#4c5f9a");
  stone.addColorStop(1, "#6076ae");
  pen.fillStyle = stone;
  pen.beginPath();
  pen.moveTo(936, 762);
  for (const point of rightTop) {
    pen.lineTo(point[0], point[1]);
  }
  pen.lineTo(1500, 654);
  pen.lineTo(1500, 762);
  pen.closePath();
  traceArch(pen, ARCHES[1].near);
  traceArch(pen, ARCHES[2].near);
  pen.fill("evenodd");
  pen.save();
  pen.clip("evenodd");
  // Its carved slanting lines, and the great V at its low end.
  for (let across = 940; across < 1480; across += 26) {
    drawLine(pen, [[across, 762], [across + 60, 590]], 0.8, "rgba(130, 156, 208, 0.2)");
    drawLine(pen, [[across, 590], [across + 90, 700]], 0.8, "rgba(34, 46, 94, 0.24)");
  }
  for (let line = 0; line < 4; line += 1) {
    const low = line * 9;
    drawLine(pen, [[1372, 690 + low], [1400, 658 + low], [1452, 716 + low]], 2.2, "rgba(142, 168, 216, 0.42)");
    drawLine(pen, [[1372, 693 + low], [1400, 661 + low], [1452, 719 + low]], 1, "rgba(34, 46, 94, 0.5)");
  }
  paintWear(pen, random, [936, 600, 1500, 760], 110, 30, "rgba(32, 44, 92, 0.13)");
  paintWear(pen, random, [1000, 600, 1500, 720], 60, 24, "rgba(150, 174, 218, 0.1)");
  pen.restore();
  for (const arch of [ARCHES[1], ARCHES[2]]) {
    paintRings(pen, arch, "rgba(98, 118, 168, 0.95)", "rgba(28, 38, 84, 0.8)");
  }
  drawLine(pen, rightTop, 3.4, "#7488b8");
  drawLine(pen, rightTop.map((point) => {
    return [point[0], point[1] + 4];
  }), 1.4, "rgba(26, 36, 80, 0.75)");
  paintIvy(pen, random, rightTop, { clumps: [[958, 24], [985, 26], [1030, 14], [1092, 24], [1130, 18]], long: 62, strands: 330, leaf: 3, colours: SHADED_LEAVES });
  paintIvy(pen, random, rightTop, { clumps: [[1210, 24], [1235, 26], [1258, 16]], long: 66, strands: 260, leaf: 3, colours: SHADED_LEAVES });

  // The pier between its arches: a pale column with a small yellow tree on it, a dark
  // niche and a narrow red banner.
  fillShape(pen, [[1150, 596], [1187, 596], [1187, 690], [1150, 690]], "#4c5a90");
  fillShape(pen, [[1160, 602], [1177, 602], [1177, 688], [1160, 688]], "#2c3768");
  fillShape(pen, [[1150, 592], [1187, 592], [1187, 598], [1150, 598]], "#8f95b4");
  fillShape(pen, [[1178, 608], [1184, 609], [1184, 672], [1178, 678]], "#96243f");
  fillShape(pen, [[1147, 688], [1186, 688], [1186, 762], [1146, 762]], "#a39cb2");
  paintWear(pen, random, [1147, 688, 1186, 758], 22, 12, "rgba(84, 78, 110, 0.18)");
  fillShape(pen, [[1146, 742], [1186, 742], [1186, 762], [1146, 762]], "rgba(70, 72, 110, 0.4)");
  drawLine(pen, [[1151, 690], [1150, 660], [1147, 636]], 1.6, "#4b3a3a");
  drawLine(pen, [[1150, 662], [1158, 640]], 1, "#4b3a3a");
  for (const heap of [[1150, 618, 10, 7], [1142, 632, 10, 7], [1158, 634, 11, 7], [1150, 648, 12, 7], [1138, 646, 6, 5]]) {
    paintLeaves(pen, random, heap, 44, 2.2, ["#5c4632", "#8c6c3c", "#b08c4a", "#c8a864", "#dcc48c"]);
  }

  // The wall's shaded side.
  const sideTop = [[566, 606], [650, 588]];
  stone = pen.createLinearGradient(0, 600, 0, WALL_FOOT);
  stone.addColorStop(0, "#6580b8");
  stone.addColorStop(1, "#4c64a0");
  fillShape(pen, [[566, 604], [650, 586], [650, 762], [566, 762]], stone);
  paintRuns(pen, random, sideTop, { from: 570, to: 646, count: 46, long: 74, wide: 2.4, colour: "44, 48, 74", strength: 0.5 });
  paintRuns(pen, random, sideTop, { from: 570, to: 646, count: 16, long: 40, wide: 2, colour: "140, 92, 84", strength: 0.35 });
  fillShape(pen, [[566, 716], [650, 716], [650, 762], [566, 762]], "rgba(36, 48, 92, 0.5)");
  paintWear(pen, random, [570, 720, 646, 752], 26, 8, "rgba(50, 60, 48, 0.42)");
  fillShape(pen, [[566, 600], [652, 580], [652, 587], [566, 607]], "#8fb0dc");
  paintPost(pen, [599, 592, 9], [590, 0, 12], ["#cfc8cc", "#b0a8b4"]);
  paintPost(pen, [646, 580, 10], [636, 0, 15], ["#d4cdd0", "#b9b1bc"]);

  // Its front, in full sun.
  const frontTop = [[652, 588], [905, 598]];
  stone = pen.createLinearGradient(652, 0, 900, 0);
  stone.addColorStop(0, "#e6e4e6");
  stone.addColorStop(0.5, "#e2e0e4");
  stone.addColorStop(1, "#dcdae0");
  fillShape(pen, [[652, 584], [900, 594], [900, 762], [652, 762]], stone);
  for (let row = 610; row < 712; row += 17) {
    drawLine(pen, [[654, row], [898, row + 3]], 0.7, "rgba(120, 124, 154, 0.2)");
  }
  paintWear(pen, random, [654, 596, 898, 750], 90, 26, "rgba(150, 146, 166, 0.09)");
  paintRuns(pen, random, frontTop, { from: 656, to: 898, count: 110, long: 46, wide: 3.4, colour: "192, 116, 74", strength: 0.36 });
  for (const run of [[668, 7, 46], [677, 5, 54], [708, 7, 40], [744, 9, 66], [757, 7, 78], [764, 5, 92], [772, 8, 62], [794, 7, 70], [806, 9, 74], [813, 5, 90], [822, 8, 52], [866, 9, 64], [872, 6, 84], [882, 7, 58]]) {
    paintRuns(pen, random, frontTop, { from: run[0] - run[1], to: run[0] + run[1], count: 26, long: run[2] * 1.7, wide: 3.6, colour: "184, 92, 46", strength: 0.42 });
  }
  // The ledge near the water, and the green below it.
  fillShape(pen, [[652, 714], [900, 715], [900, 717], [652, 717]], "#4c5480");
  fillShape(pen, [[652, 717], [900, 718], [900, 721], [652, 721]], "#f0eef0");
  for (let clump = 0; clump < 900; clump += 1) {
    const across = 684 + random() * 212;
    const thick = noiseAt(tile, across * 0.35, 60);
    const down = 749 - Math.pow(random(), 1.5) * 52 * thick;
    pen.fillStyle = "rgba(" + (70 + Math.round(random() * 48)) + ", " + (68 + Math.round(random() * 34)) + ", " + (34 + Math.round(random() * 20)) + ", " + (0.16 + random() * 0.4) + ")";
    pen.beginPath();
    pen.ellipse(across, down, 0.8 + random() * 2.4, 0.6 + random() * 1.4, random() * 3, 0, 6.3);
    pen.fill();
  }
  fillShape(pen, [[652, 746], [900, 746], [900, 762], [652, 762]], "rgba(86, 92, 122, 0.42)");
  // The cap along its top and the posts.
  fillShape(pen, [[650, 580], [906, 590], [906, 597], [650, 588]], "#eceaee");
  fillShape(pen, [[650, 588], [906, 597], [906, 599], [650, 590]], "rgba(70, 70, 112, 0.7)");
  fillShape(pen, [[652, 580], [657, 580], [656, 762], [652, 762]], "#8794bc");
  paintPost(pen, [782, 586, 9], [783, 0, 11], ["#55689f", "#a9b2d0"]);
  paintPost(pen, [896, 592, 8], [897, 0, 13], ["#9aa6cc", "#4e619c"]);
  paintBanner(pen, 712, 589, 22, 99);
  paintBanner(pen, 837, 594, 21, 95);
  // The dark niche between the wall and the bridge.
  fillShape(pen, [[907, 602], [938, 602], [938, 762], [907, 762]], "#a9a2b4");
  fillShape(pen, [[909, 608], [926, 608], [926, 684], [909, 684]], "#33407a");
  fillShape(pen, [[907, 601], [938, 601], [938, 607], [907, 607]], "#5a6690");
  drawLine(pen, [[936, 604], [937, 762]], 2, "#46537f");
  paintWear(pen, random, [908, 690, 936, 758], 14, 12, "rgba(80, 76, 108, 0.2)");
  weatherPicture(picture, grime, 230, 0.55, 0.05);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The long wall on the right                                           */
/* ------------------------------------------------------------------ */

// The long wall runs toward you on the right: where its lines meet far off, and how
// fast its top and its foot come apart from there.
const WALL_END = 1018;
const WALL_TOP_SLOPE = 0.0905;
const WALL_FOOT_SLOPE = 0.126;
// How far across the drawing it is painted: until it has passed the player.
const LONG_WALL_END = 5200;

// How far down the drawing the long wall meets the water, at a place across it.
export function longWallFootAt(across) {
  return SHOT.seaLine + Math.max(30, across - WALL_END) * WALL_FOOT_SLOPE;
}

// How far out (metres) it is there.
export function longWallDepthAt(across) {
  return waterDepthAt(SHOT, longWallFootAt(across));
}

// A place on the long wall: `share` of the way from its top to the water.
function onWall(across, share) {
  const top = SHOT.seaLine - (across - WALL_END) * WALL_TOP_SLOPE;
  return top + (longWallFootAt(across) - top) * share;
}

// The long canal wall on the right, in blue shade: a pale cap, posts, brown and green
// streaks, some ivy, and a tide mark along its foot.
export function paintLongWall(random, grime, scale) {
  const picture = openPicture(1462, 300, LONG_WALL_END, 1240, scale);
  const { pen } = picture;
  const shade = pen.createLinearGradient(1462, 0, 2600, 0);
  shade.addColorStop(0, "#7c90c2");
  shade.addColorStop(0.3, "#8a9cc8");
  shade.addColorStop(1, "#7f92bf");
  fillShape(pen, [[1462, onWall(1462, 0)], [LONG_WALL_END, onWall(LONG_WALL_END, 0)], [LONG_WALL_END, onWall(LONG_WALL_END, 1.06)], [1462, onWall(1462, 1.06)]], shade);
  // Streaks run down from under the cap: thick patches of brown and green, and thin
  // ones all along. They grow with the wall as it comes nearer.
  for (let run = 0; run < 1500; run += 1) {
    const near = Math.pow(random(), 2);
    const across = 1470 + near * (LONG_WALL_END - 1480);
    const size = (across - WALL_END) / 560;
    const patch = Math.sin(run * 0.37) * 0.5 + Math.sin((3100 / (across - WALL_END)) * 9 + 1) * 0.6 + 0.12;
    let colour = "70, 78, 116";
    let strength = 0.24;
    if (patch > 0.1) {
      colour = ["104, 70, 50", "84, 88, 50", "62, 58, 68"][run % 3];
      strength = 0.62;
    }
    const half = size * (0.8 + random() * 2.4);
    const reach = 0.1 + random() * random() * 0.9;
    const top = onWall(across, 0.12);
    const end = onWall(across, 0.12 + reach * 0.88);
    const stain = pen.createLinearGradient(0, top, 0, end);
    stain.addColorStop(0, "rgba(" + colour + ", " + strength + ")");
    stain.addColorStop(1, "rgba(" + colour + ", 0)");
    fillShape(pen, [[across - half, top], [across + half, top], [across + half * 0.3, end], [across - half * 0.3, end]], stain);
  }
  // Joints, the ledge, and green at the waterline.
  for (const share of [0.36, 0.6]) {
    drawLine(pen, [[1462, onWall(1462, share)], [LONG_WALL_END, onWall(LONG_WALL_END, share)]], 1.2, "rgba(48, 58, 104, 0.35)");
  }
  fillShape(pen, [[1462, onWall(1462, 0.8)], [LONG_WALL_END, onWall(LONG_WALL_END, 0.8)], [LONG_WALL_END, onWall(LONG_WALL_END, 0.83)], [1462, onWall(1462, 0.83)]], "#a4b4d8");
  fillShape(pen, [[1462, onWall(1462, 0.83)], [LONG_WALL_END, onWall(LONG_WALL_END, 0.83)], [LONG_WALL_END, onWall(LONG_WALL_END, 1.06)], [1462, onWall(1462, 1.06)]], "rgba(48, 58, 88, 0.45)");
  for (let clump = 0; clump < 1500; clump += 1) {
    const across = 1466 + Math.pow(random(), 1.9) * (LONG_WALL_END - 1480);
    const size = (across - WALL_END) / 560;
    pen.fillStyle = "rgba(" + (78 + Math.round(random() * 40)) + ", " + (84 + Math.round(random() * 34)) + ", 58, " + (0.2 + random() * 0.4) + ")";
    pen.beginPath();
    pen.ellipse(across, onWall(across, 1 - Math.pow(random(), 1.6) * 0.2), size * (1 + random() * 3), size * (0.8 + random() * 1.8), 0, 0, 6.3);
    pen.fill();
  }
  // Posts, evenly spaced along it, so further apart the nearer they are.
  for (let depth = 33.2; depth > 3.4; depth -= 5.4) {
    const across = WALL_END + 1900 / (depth * WALL_FOOT_SLOPE);
    const half = 230 / depth;
    fillShape(pen, [[across - half, onWall(across - half, 0)], [across + half, onWall(across + half, 0)], [across + half * 1.4, onWall(across + half * 1.4, 1.06)], [across - half * 1.4, onWall(across - half * 1.4, 1.06)]], "#8f93b8");
    fillShape(pen, [[across + half * 0.4, onWall(across + half * 0.4, 0)], [across + half, onWall(across + half, 0)], [across + half * 1.4, onWall(across + half * 1.4, 1.06)], [across + half * 0.6, onWall(across + half * 0.6, 1.06)]], "#5c6da4");
  }
  // The cap, bright on top.
  fillShape(pen, [[1462, onWall(1462, -0.02)], [LONG_WALL_END, onWall(LONG_WALL_END, -0.02)], [LONG_WALL_END, onWall(LONG_WALL_END, 0.1)], [1462, onWall(1462, 0.1)]], "#a8bce0");
  fillShape(pen, [[1462, onWall(1462, -0.02)], [LONG_WALL_END, onWall(LONG_WALL_END, -0.02)], [LONG_WALL_END, onWall(LONG_WALL_END, 0.03)], [1462, onWall(1462, 0.03)]], "#dbe2f0");
  fillShape(pen, [[1462, onWall(1462, 0.1)], [LONG_WALL_END, onWall(LONG_WALL_END, 0.1)], [LONG_WALL_END, onWall(LONG_WALL_END, 0.125)], [1462, onWall(1462, 0.125)]], "rgba(40, 50, 96, 0.7)");
  const edge = [[1462, onWall(1462, 0.02)], [LONG_WALL_END, onWall(LONG_WALL_END, 0.02)]];
  paintIvy(pen, random, edge, { clumps: [[1512, 16], [1530, 20], [1546, 8]], long: 96, strands: 150, leaf: 3, colours: SHADED_LEAVES });
  paintIvy(pen, random, edge, { clumps: [[1850, 60], [1800, 40]], long: 130, strands: 230, leaf: 4.4, colours: SHADED_LEAVES });
  paintIvy(pen, random, edge, { clumps: [[2260, 90], [2360, 60]], long: 210, strands: 300, leaf: 6.5, colours: SHADED_LEAVES });
  paintIvy(pen, random, edge, { clumps: [[2960, 160], [3300, 160], [4300, 240]], long: 320, strands: 460, leaf: 9, colours: SHADED_LEAVES });
  weatherPicture(picture, grime, 420, 0.7, 0.1);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The pink tree on the long wall, wide and bent, with its trunk leaning left.
export function paintPinkTree(random, scale) {
  const picture = openPicture(1440, 520, 1650, 668, scale);
  const { pen } = picture;
  drawLine(pen, [[1566, 660], [1552, 630], [1536, 606], [1526, 588]], 10, "#3a2f42");
  drawLine(pen, [[1540, 612], [1520, 600], [1496, 598], [1478, 588]], 4.4, "#3a2f42");
  drawLine(pen, [[1534, 602], [1552, 582], [1580, 570]], 4.4, "#40344a");
  drawLine(pen, [[1546, 620], [1572, 600], [1600, 588]], 3.4, "#40344a");
  drawLine(pen, [[1528, 592], [1518, 572], [1506, 562]], 3, "#3a2f42");
  const petals = ["#4c2240", "#7c3054", "#a84468", "#c65f7e", "#de8c9c"];
  for (const heap of [[1496, 584, 20, 9], [1514, 566, 22, 9], [1540, 556, 24, 9], [1572, 560, 24, 10], [1596, 576, 16, 9], [1482, 596, 12, 6], [1552, 578, 24, 8], [1586, 592, 17, 7], [1522, 590, 16, 6], [1558, 546, 14, 6], [1606, 588, 10, 6], [1502, 556, 11, 5]]) {
    paintLeaves(pen, random, heap, Math.round(heap[2] * 9), 2.4, petals);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The houses on the left                                               */
/* ------------------------------------------------------------------ */

// Heights of the billboard's building, a little lower than the real one's.
function lowered(down) {
  if (down >= 600) {
    return down;
  }
  return 600 - (600 - down) * 0.85;
}

// A shape whose heights are lowered with that building.
function fillLowered(pen, points, colour) {
  fillShape(pen, points.map((point) => {
    return [point[0], lowered(point[1])];
  }), colour);
}

// The tall white building with the great painted board on it: a round blue sign with
// a plant, over blue and sand-coloured bands.
export function paintBoard(random, grime, scale) {
  const picture = openPicture(60, 150, 430, 790, scale);
  const { pen } = picture;
  // The blue-white slabs behind.
  let side = makeSide(103, 124, 134, 119, 700);
  paintSide(pen, random, side, "#90a6cc", "#7d92bc");
  side = makeSide(132, 119, 162, 127, 700);
  paintSide(pen, random, side, "#aebdd8", "#98a8c8");
  fillLowered(pen, [[130, 152], [158, 155], [152, 330], [118, 330]], "#4d4c62");
  side = makeSide(162, 121, 269, 155, 700);
  paintSide(pen, random, side, "#a9c0de", "#96a9cb");
  fillLowered(pen, [[214, 170], [258, 180], [256, 200], [212, 192]], "#525a78");
  // The stack of dark balconies.
  fillLowered(pen, [[164, 196], [206, 190], [206, 350], [140, 350]], "#b9b9ca");
  for (const balcony of [[222, 0], [288, 1]]) {
    const top = balcony[0];
    fillLowered(pen, [[158, top], [190, top + 6], [192, top + 28], [150, top + 24]], "#3e4158");
    fillLowered(pen, [[148, top + 30], [206, top + 36], [206, top + 44], [146, top + 38]], "#d8d6de");
  }
  // The white building to its right, and the green one below.
  side = makeSide(320, 214, 376, 228, 560);
  paintSide(pen, random, side, "#dedce0", "#cfccd4");
  side = makeSide(375, 238, 399, 244, 560);
  paintSide(pen, random, side, "#d2cfd6", "#bfbcc8");
  fillLowered(pen, [[326, 244], [357, 250], [356, 280], [326, 274]], "#5a4850");
  for (const down of [268, 326]) {
    fillLowered(pen, [[376, down], [398, down + 3], [398, down + 26], [376, down + 22]], "#8f90a4");
  }
  for (const down of [296, 338, 374]) {
    fillLowered(pen, [[320, down], [399, down + 9], [399, down + 13], [320, down + 4]], "#a9a5b2");
  }
  fillLowered(pen, [[355, 212], [383, 186], [386, 188], [383, 238], [376, 236], [376, 216]], "#6b4a4c");
  side = makeSide(326, 374, 388, 390, 742);
  paintSide(pen, random, side, "#6f9ca4", "#5f8a94");
  for (const pane of [[352, 416, 14, 20], [352, 494, 14, 20], [350, 562, 14, 22], [350, 622, 12, 24]]) {
    pen.fillStyle = "#2f3c54";
    pen.beginPath();
    pen.ellipse(pane[0] + pane[2] / 2, lowered(pane[1] + pane[3] / 2), pane[2] / 2 + 1, pane[3] / 2, 0, 0, 6.3);
    pen.fill();
  }
  for (const box of [[376, 514, 398, 548], [374, 550, 398, 580], [348, 660, 372, 684]]) {
    fillLowered(pen, [[box[0], box[1]], [box[2], box[1] + 2], [box[2], box[3]], [box[0], box[3]]], "#a08f94");
    fillLowered(pen, [[box[0], box[3] - 4], [box[2], box[3] - 4], [box[2], box[3]], [box[0], box[3]]], "#5c505e");
  }
  fillShape(pen, [[340, 735], [376, 735], [376, 790], [340, 790]], "#c2b2a6");
  // The board, in a dark frame.
  fillLowered(pen, [[214, 180], [323, 204], [315, 364], [206, 348]], "#5c5a7c");
  const face = [[218, 184], [320, 207], [312, 360], [210, 344]];
  fillLowered(pen, face, "#ebeaf0");
  pen.save();
  pen.beginPath();
  for (const point of face) {
    pen.lineTo(point[0], lowered(point[1]));
  }
  pen.closePath();
  pen.clip();
  fillLowered(pen, [[216, 248], [262, 300], [316, 262], [314, 300], [276, 326], [312, 364], [300, 364], [214, 286]], "#93bbdc");
  fillLowered(pen, [[212, 286], [262, 344], [206, 350]], "#dcbf9e");
  fillLowered(pen, [[316, 298], [312, 364], [278, 326]], "#dcbf9e");
  fillLowered(pen, [[212, 286], [270, 350], [292, 362], [312, 364], [276, 326], [262, 312]], "#93bbdc");
  const middle = lowered(234);
  pen.fillStyle = "#84afd6";
  pen.beginPath();
  pen.ellipse(266, middle, 31, 25, 0.12, 0, 6.3);
  pen.fill();
  for (const leaf of [[266, -11, 4, 8, 0], [259, -4, 3.4, 7, -0.6], [273, -4, 3.4, 7, 0.6], [261, 4, 3, 6, -1], [272, 4, 3, 6, 1]]) {
    pen.fillStyle = "#e6c8a4";
    pen.beginPath();
    pen.ellipse(leaf[0], middle + leaf[1], leaf[2], leaf[3], leaf[4], 0, 6.3);
    pen.fill();
  }
  pen.fillRect(257, middle + 13, 19, 4);
  pen.restore();
  // The mast, wrapped in cables.
  drawLine(pen, [[209, 170], [205, lowered(196)]], 7, "#6d5a6c");
  for (let wrap = 0; wrap < 12; wrap += 1) {
    const down = 162 + wrap * 7.6;
    drawLine(pen, [[203, down], [213, down + 4]], 2, "#43384c");
  }
  weatherPicture(picture, grime, 240, 0.55, 0.08);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// A tall window in a sandy frame, with a sill.
function paintWindow(pen, left, top, wide, tall) {
  pen.fillStyle = "#a08c62";
  pen.fillRect(left, top, wide, tall);
  pen.fillStyle = "#2a2430";
  pen.fillRect(left + wide * 0.26, top + 3, wide * 0.44, tall - 7);
  pen.fillStyle = "rgba(120, 104, 90, 0.7)";
  pen.fillRect(left + wide * 0.45, top + 3, wide * 0.06, tall - 7);
  pen.fillStyle = "#cbbd9c";
  pen.fillRect(left - 2, top - 2, wide + 4, 3);
  pen.fillStyle = "#6c5c58";
  pen.fillRect(left - 5, top + tall, wide + 10, 5);
}

// The narrow blue house with its dark tiled roof, ivy down both its edges and a cream
// ground floor.
export function paintBlueHouse(random, grime, scale) {
  const picture = openPicture(-90, 316, 366, 800, scale);
  const { pen } = picture;
  // The upper floors.
  let wall = pen.createLinearGradient(0, 392, 0, 616);
  wall.addColorStop(0, "#5a639a");
  wall.addColorStop(0.3, "#7580b4");
  wall.addColorStop(1, "#7f8cbe");
  fillShape(pen, [[-90, 392], [314, 396], [308, 616], [-90, 610]], wall);
  fillShape(pen, [[314, 396], [350, 420], [342, 624], [308, 616]], "#4c5688");
  paintRuns(pen, random, [[-90, 396], [312, 400]], { from: 20, to: 308, count: 120, long: 210, wide: 3.4, colour: "58, 66, 116", strength: 0.24 });
  paintRuns(pen, random, [[-90, 440], [312, 440]], { from: 20, to: 308, count: 90, long: 170, wide: 3, colour: "178, 188, 220", strength: 0.2 });
  const eave = pen.createLinearGradient(0, 392, 0, 470);
  eave.addColorStop(0, "rgba(24, 22, 48, 0.75)");
  eave.addColorStop(1, "rgba(24, 22, 48, 0)");
  fillShape(pen, [[-90, 392], [350, 396], [350, 470], [-90, 470]], eave);
  // The ground floor.
  wall = pen.createLinearGradient(-90, 0, 310, 0);
  wall.addColorStop(0, "#c6b8b2");
  wall.addColorStop(1, "#dacdc2");
  fillShape(pen, [[-90, 612], [306, 618], [296, 772], [-90, 772]], wall);
  fillShape(pen, [[306, 618], [345, 626], [338, 780], [296, 772]], "#cdbcae");
  paintRuns(pen, random, [[-90, 616], [306, 622]], { from: -60, to: 300, count: 80, long: 120, wide: 3, colour: "128, 108, 104", strength: 0.2 });
  fillShape(pen, [[-90, 606], [310, 612], [348, 622], [348, 628], [310, 620], [-90, 614]], "#6d5a58");
  drawLine(pen, [[304, 620], [296, 772]], 5, "#4c3c3e");
  for (const arch of [[312, 664], [329, 668]]) {
    pen.fillStyle = "#a8794e";
    pen.beginPath();
    pen.ellipse(arch[0], arch[1], 5, 9, 0, Math.PI, 0);
    pen.fill();
    pen.fillRect(arch[0] - 5, arch[1], 10, 28);
  }
  for (const pane of [[166, 412, 28, 66], [240, 416, 28, 66], [160, 530, 27, 64], [235, 532, 27, 64], [20, 410, 22, 60]]) {
    paintWindow(pen, pane[0], pane[1], pane[2], pane[3]);
  }
  fillShape(pen, [[173, 487], [256, 489], [256, 498], [173, 496]], "#59624a");
  drawLine(pen, [[176, 492], [252, 494]], 1.6, "#8f8a62");
  // The corner pipe and the lamps on it.
  drawLine(pen, [[312, 420], [306, 614]], 5, "#3c3444");
  for (const lamp of [[326, 494], [318, 510]]) {
    pen.fillStyle = "#d9d4da";
    pen.beginPath();
    pen.arc(lamp[0], lamp[1], 8, 0, 6.3);
    pen.fill();
    pen.fillStyle = "#6c6478";
    pen.beginPath();
    pen.arc(lamp[0] - 1, lamp[1] + 2, 4.5, 0, 6.3);
    pen.fill();
  }
  // The roof, in two tiers of dark tiles.
  fillShape(pen, [[-90, 352], [30, 336], [270, 346], [332, 372], [330, 392], [60, 386], [-90, 392]], "#34282e");
  fillShape(pen, [[-90, 338], [24, 336], [275, 345], [330, 370], [326, 376], [260, 358], [-90, 350]], "#6e5c5e");
  fillShape(pen, [[-90, 376], [20, 376], [326, 390], [378, 446], [372, 452], [312, 408], [-90, 400]], "#2e242c");
  fillShape(pen, [[-90, 372], [14, 372], [324, 386], [334, 396], [318, 398], [-90, 386]], "#7d696a");
  for (let tile = 0; tile < 74; tile += 1) {
    const across = -86 + tile * 5.6;
    drawLine(pen, [[across, 374 + Math.max(0, across) * 0.044], [across + 1, 386 + Math.max(0, across) * 0.04]], 1.1, "rgba(38, 28, 36, 0.75)");
    drawLine(pen, [[across, 339 + Math.max(0, across) * 0.03], [across + 2, 350 + Math.max(0, across) * 0.036]], 1, "rgba(38, 28, 36, 0.6)");
  }
  // Ivy: a great fall of it on the left, the corner on the right, and a creeper with
  // two bent stems low down.
  const eaves = [[-90, 398], [312, 402], [350, 440]];
  paintIvy(pen, random, eaves, { clumps: [[96, 48], [80, 34], [112, 30], [90, 50]], long: 190, strands: 460, leaf: 4.6, colours: SUNLIT_LEAVES });
  paintIvy(pen, random, eaves, { clumps: [[160, 60], [220, 50]], long: 20, strands: 90, leaf: 4, colours: SUNLIT_LEAVES });
  paintIvy(pen, random, eaves, { clumps: [[332, 13], [338, 10]], long: 360, strands: 340, leaf: 4.4, colours: SUNLIT_LEAVES });
  paintIvy(pen, random, [[250, 520], [300, 520]], { clumps: [[284, 9], [274, 10]], long: 92, strands: 120, leaf: 3.6, colours: SUNLIT_LEAVES });
  const sill = [[-90, 612], [310, 618]];
  paintIvy(pen, random, sill, { clumps: [[100, 40], [130, 26], [170, 18], [255, 18]], long: 70, strands: 230, leaf: 3.8, colours: SUNLIT_LEAVES });
  drawLine(pen, [[196, 768], [204, 738], [226, 712], [214, 690], [190, 668]], 3, "#6a4e42");
  drawLine(pen, [[142, 768], [134, 738], [118, 712], [108, 690]], 2.6, "#6a4e42");
  paintLeaves(pen, random, [204, 694, 30, 18], 170, 4, SUNLIT_LEAVES);
  paintLeaves(pen, random, [160, 700, 14, 14], 60, 4, SUNLIT_LEAVES);
  paintLeaves(pen, random, [112, 690, 14, 18], 70, 4, SUNLIT_LEAVES);
  shadeLeft(picture, -90, 340, 0.42);
  weatherPicture(picture, grime, 230, 0.55, 0.16);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// The big house right behind the garden: white over blue, with a carved band between
// them, deep brown eaves on brackets and arched doors.
export function paintGreatHouse(random, grime, scale) {
  const picture = openPicture(-1750, -160, -96, 860, scale);
  const { pen } = picture;
  const wall = pen.createLinearGradient(0, 60, 0, 520);
  wall.addColorStop(0, "#8e93bd");
  wall.addColorStop(0.5, "#c3c2d6");
  wall.addColorStop(1, "#cfc8d2");
  fillShape(pen, [[-1750, -160], [-180, 40], [-180, 540], [-1750, 540]], wall);
  paintRuns(pen, random, [[-1750, 0], [-180, 90]], { from: -1740, to: -190, count: 170, long: 330, wide: 9, colour: "92, 96, 140", strength: 0.2 });
  const blue = pen.createLinearGradient(-1000, 0, -180, 0);
  blue.addColorStop(0, "#36517e");
  blue.addColorStop(1, "#46689a");
  fillShape(pen, [[-1750, 520], [-180, 536], [-180, 800], [-1750, 860]], blue);
  paintWear(pen, random, [-1740, 540, -190, 790], 190, 60, "rgba(24, 40, 78, 0.16)");
  paintWear(pen, random, [-1740, 540, -190, 790], 60, 26, "rgba(150, 178, 206, 0.14)");
  fillShape(pen, [[-1750, 508], [-180, 526], [-180, 538], [-1750, 522]], "#a98a78");
  // The carved band.
  fillShape(pen, [[-1750, 626], [-180, 622], [-180, 660], [-1750, 676]], "#8d7f8c");
  for (let across = -1740; across < -190; across += 34) {
    const down = 650 - (across + 1740) * 0.006;
    drawLine(pen, [[across, down], [across + 17, down - 15], [across + 34, down], [across + 17, down + 15], [across, down]], 2.6, "rgba(62, 54, 80, 0.75)");
    pen.strokeStyle = "rgba(196, 182, 186, 0.6)";
    pen.lineWidth = 1.8;
    pen.beginPath();
    pen.arc(across + 17, down, 7, 0, 6.3);
    pen.stroke();
  }
  // Windows with hoods, and arched doors.
  for (const across of [-250, -330, -420, -640, -760, -1000, -1160, -1420]) {
    paintWindow(pen, across, 556, 34, 62);
    paintWindow(pen, across, 300 + (across + 250) * -0.02, 34, 90);
    fillShape(pen, [[across - 10, 552], [across - 4, 540], [across + 38, 540], [across + 44, 552]], "#4c3834");
  }
  for (const door of [-520, -880, -1290]) {
    pen.fillStyle = "#b08c70";
    pen.beginPath();
    pen.ellipse(door, 742, 58, 62, 0, Math.PI, 0);
    pen.fill();
    pen.fillRect(door - 58, 742, 116, 90);
    pen.fillStyle = "#6b4230";
    pen.beginPath();
    pen.ellipse(door, 746, 44, 48, 0, Math.PI, 0);
    pen.fill();
    pen.fillRect(door - 44, 746, 88, 90);
    for (let bar = -36; bar < 40; bar += 12) {
      drawLine(pen, [[door + bar, 830], [door + bar + 8, 716]], 2, "rgba(34, 18, 18, 0.6)");
      drawLine(pen, [[door + bar + 8, 830], [door + bar, 716]], 2, "rgba(34, 18, 18, 0.6)");
    }
  }
  // The eaves: a dark underside on curved brackets, tiles along the edge.
  fillShape(pen, [[-1750, -160], [-104, 128], [-96, 142], [-190, 158], [-1750, 60]], "#2b2026");
  fillShape(pen, [[-1750, -160], [-470, 40], [-98, 122], [-96, 132], [-470, 56], [-1750, -130]], "#6d5757");
  for (let across = -230; across > -1740; across -= 92) {
    const high = 150 + (across + 190) * 0.063;
    pen.strokeStyle = "#3a2a2a";
    pen.lineWidth = 9;
    pen.beginPath();
    pen.moveTo(across, high + 92);
    pen.quadraticCurveTo(across + 6, high + 26, across + 58, high + 2);
    pen.stroke();
    fillShape(pen, [[across - 9, high - 6], [across + 7, high - 6], [across + 7, high + 100], [across - 9, high + 96]], "#46332f");
  }
  shadeLeft(picture, -1000, 300, 0.6);
  weatherPicture(picture, grime, 700, 0.7, 0.12);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The garden                                                           */
/* ------------------------------------------------------------------ */

// The garden's edge runs straight out along the left of the canal, 10 m aside, then
// curves back to a little landing. How far down the drawing its foot is.
const GARDEN_ASIDE = 10;
const GARDEN_FOOT = [[-2000, 1009], [-897, 1009], [-760, 983], [-600, 952], [-450, 924], [-300, 895], [-150, 867], [0, 838], [120, 816], [220, 797], [290, 784], [340, 775], [380, 768], [420, 764]];

// The garden's foot at a place across the drawing.
export function gardenFootAt(across) {
  return stepBetween(GARDEN_FOOT, across);
}

// How far out (metres) the garden's edge is there.
export function gardenDepthAt(across) {
  return waterDepthAt(SHOT, gardenFootAt(across));
}

// How far down the top of the garden's low wall is: 0.42 m over the water, where the
// eye is 1.9 m over it.
function gardenTopAt(across) {
  return SHOT.seaLine + (gardenFootAt(across) - SHOT.seaLine) * (1.48 / 1.9);
}

// The garden you fish beside, going on to the left: rough grass with square stepping
// stones, a great pot of purple flowers and a small bent tree, behind a low white wall.
export function paintGarden(random, grime, tile, scale) {
  const picture = openPicture(-1750, 560, 440, 1040, scale);
  const { pen } = picture;
  // The grass.
  const lawn = [[-1750, 764], [330, 758], [420, 757]];
  const front = [];
  for (let across = 420; across >= -1750; across -= 30) {
    front.push([across, gardenTopAt(across)]);
  }
  const grass = pen.createLinearGradient(0, 757, 0, 980);
  grass.addColorStop(0, "#77743c");
  grass.addColorStop(0.35, "#5f5c30");
  grass.addColorStop(1, "#4a4526");
  fillShape(pen, [...lawn, ...front], grass);
  pen.save();
  pen.beginPath();
  for (const point of [...lawn, ...front]) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.clip();
  // Square stepping stones, wandering along it.
  for (let stone = 0; stone < 22; stone += 1) {
    const away = 24 - stone * 0.85;
    const down = SHOT.seaLine + 1480 / away;
    const across = SHOT.middle - (13.4 + Math.sin(stone * 1.1) * 0.7) / (away * SHOT.pointShare);
    const wide = 420 / away;
    const tall = 520 / (away * away) * 2.4;
    fillShape(pen, [[across - wide, down - tall * 0.2], [across - wide * 0.1, down - tall], [across + wide, down - tall * 0.4], [across + wide * 0.2, down + tall * 0.5]], "#a9abb8");
    fillShape(pen, [[across - wide, down - tall * 0.2], [across + wide * 0.2, down + tall * 0.5], [across + wide * 0.2, down + tall * 0.5 + 2], [across - wide, down - tall * 0.2 + 2]], "#5c5a60");
  }
  // Blades.
  for (let blade = 0; blade < 5200; blade += 1) {
    const down = 758 + Math.pow(random(), 1.5) * 250;
    const across = -1750 + random() * 2170;
    const size = (down - 730) * 0.09;
    const light = noiseAt(tile, across * 0.5, down * 1.4) + random() * 0.4;
    let colour = "rgba(52, 48, 26, 0.6)";
    if (light > 0.85) {
      colour = "rgba(166, 150, 74, 0.6)";
    } else if (light > 0.6) {
      colour = "rgba(118, 116, 54, 0.6)";
    }
    drawLine(pen, [[across, down], [across + (random() - 0.4) * size, down - size * (0.6 + random())]], 0.8 + size * 0.05, colour);
  }
  pen.restore();
  // The wall between the two houses, with a hedge before it.
  fillShape(pen, [[-200, 672], [-60, 678], [-60, 770], [-200, 770]], "#8e8ea6");
  fillShape(pen, [[-200, 666], [-60, 672], [-60, 679], [-200, 674]], "#b9bccb");
  paintLeaves(pen, random, [-120, 744, 74, 22], 420, 5, ["#141a18", "#1e281e", "#2c3822", "#3f4a28", "#5a6032"]);
  // Bushes against the house.
  for (const bush of [[-330, 748, 90, 40], [-470, 764, 90, 46], [-240, 758, 46, 22], [-700, 790, 130, 60], [-1000, 800, 180, 80]]) {
    paintLeaves(pen, random, bush, 420, 7, ["#141a18", "#1e281e", "#2c3822", "#3f4a28", "#5a6032"]);
  }
  for (let flower = 0; flower < 70; flower += 1) {
    pen.fillStyle = "#8a78c4";
    pen.fillRect(-300 + random() * 80, 736 + random() * 32, 4, 3);
  }
  // The bent tree in its stone box, in front of the blue house.
  fillShape(pen, [[-52, 742], [40, 744], [40, 768], [-52, 768]], "#b9b2b0");
  fillShape(pen, [[-56, 736], [44, 738], [44, 745], [-56, 743]], "#d2ccc8");
  drawLine(pen, [[-2, 742], [4, 716], [-12, 694], [6, 672], [26, 654]], 11, "#54403a");
  drawLine(pen, [[-6, 700], [-34, 676], [-52, 660]], 6, "#54403a");
  for (const heap of [[30, 652, 40, 10], [-52, 662, 34, 9], [78, 668, 26, 8], [-20, 632, 40, 11], [48, 628, 32, 9], [8, 608, 34, 10], [28, 590, 20, 8], [-70, 640, 20, 7], [92, 648, 18, 6], [-8, 670, 26, 7]]) {
    paintLeaves(pen, random, heap, Math.round(heap[2] * 9), 3.4, ["#161c16", "#222c1c", "#334024", "#4a562c", "#6c743a"]);
  }
  // The pot of purple flowers.
  const shade = pen.createLinearGradient(-210, 0, -110, 0);
  shade.addColorStop(0, "#5c525c");
  shade.addColorStop(0.6, "#8f8086");
  shade.addColorStop(1, "#c0afac");
  fillShape(pen, [[-208, 852], [-112, 852], [-104, 862], [-216, 862]], "#4a4148");
  fillShape(pen, [[-210, 762], [-110, 762], [-116, 816], [-134, 850], [-186, 850], [-204, 816]], shade);
  fillShape(pen, [[-215, 756], [-105, 756], [-106, 768], [-214, 768]], "#a99a9c");
  for (let mark = 0; mark < 9; mark += 1) {
    drawLine(pen, [[-206 + mark * 11, 776], [-200 + mark * 11, 770], [-196 + mark * 11, 776]], 1.4, "rgba(56, 44, 54, 0.7)");
  }
  paintLeaves(pen, random, [-160, 732, 58, 34], 560, 6, ["#12161e", "#1a2222", "#263226", "#38462c", "#505e38"]);
  for (let flower = 0; flower < 110; flower += 1) {
    const turn = random() * 6.3;
    const out = Math.sqrt(random());
    pen.fillStyle = ["#7f69bc", "#9a86d4", "#b9a8e6"][flower % 3];
    pen.beginPath();
    pen.arc(-160 + Math.cos(turn) * out * 54, 730 + Math.sin(turn) * out * 30, 2.4 + random() * 1.6, 0, 6.3);
    pen.fill();
  }
  // The low white wall: a worn cap, and its bricks down to the water.
  const cap = [];
  const under = [];
  const foot = [];
  for (let across = 424; across >= -1750; across -= 12) {
    const near = gardenFootAt(across) - SHOT.seaLine;
    cap.push([across, gardenTopAt(across) - near * 0.035]);
    under.unshift([across, gardenTopAt(across) + near * 0.05]);
    foot.unshift([across, gardenFootAt(across) + near * 0.05]);
  }
  fillShape(pen, [...cap, ...foot], "#aeb2c4");
  for (let row = 1; row < 4; row += 1) {
    const line = [];
    for (let across = -1750; across <= 424; across += 24) {
      const top = gardenTopAt(across);
      line.push([across, top + (gardenFootAt(across) - top) * (0.1 + row * 0.24)]);
    }
    drawLine(pen, line, 1.1, "rgba(82, 86, 116, 0.5)");
  }
  for (let clump = 0; clump < 700; clump += 1) {
    const across = -1740 + random() * 2150;
    const top = gardenTopAt(across);
    pen.fillStyle = "rgba(" + (110 + Math.round(random() * 40)) + ", " + (100 + Math.round(random() * 24)) + ", 58, " + (0.16 + random() * 0.4) + ")";
    pen.fillRect(across, top + (gardenFootAt(across) - top) * (1 - Math.pow(random(), 2) * 0.55), 2 + random() * 7, 1 + random() * 3);
  }
  fillShape(pen, [...cap, ...under], "#dcdde6");
  drawLine(pen, under, 1.6, "rgba(62, 64, 98, 0.75)");
  for (let nick = 0; nick < 260; nick += 1) {
    const across = -1740 + random() * 2150;
    pen.fillStyle = "rgba(96, 96, 124, " + (0.12 + random() * 0.24) + ")";
    pen.fillRect(across, gardenTopAt(across) - 2 + random() * 8, 2 + random() * 9, 1 + random() * 1.5);
  }
  shadeLeft(picture, -500, 300, 0.5);
  weatherPicture(picture, grime, 420, 0.6, 0.14);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// True over the garden, `x` metres aside.
export function isInGarden(x) {
  return x < -GARDEN_ASIDE;
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

// Rough grass, seen from above: a tiling picture `size` points to a side.
export function paintLawn(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const unit = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      // Whole numbers of the noise's 256 points, so that it tiles.
      const broad = noiseAt(tile, column * unit, row * unit);
      const tuft = noiseAt(tile, column * unit * 3 + 30, row * unit * 2 + 90);
      const fine = noiseAt(tile, column * unit * 8, row * unit * 5 + 40);
      const light = 0.3 + 0.45 * tuft + 0.3 * fine + 0.25 * (broad - 0.5);
      const dry = Math.max(0, broad - 0.42) * 1.5;
      const spot = (row * size + column) * 4;
      image.data[spot] = 62 * light + 74 * light * light + dry * 50 * light;
      image.data[spot + 1] = 66 * light + 66 * light * light + dry * 30 * light;
      image.data[spot + 2] = 32 * light + 22 * light * light;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const share = size / 1024;
  for (let blade = 0; blade < 5200; blade += 1) {
    const across = random() * size;
    const down = random() * size;
    const long = (8 + random() * 22) * share;
    const turn = -1.57 + (random() - 0.5) * 1.6;
    const colour = ["rgba(150, 140, 72, 0.5)", "rgba(104, 110, 50, 0.55)", "rgba(44, 42, 22, 0.5)", "rgba(184, 164, 92, 0.4)"][blade % 4];
    drawLine(pen, [[across, down], [across + Math.cos(turn) * long, down + Math.sin(turn) * long]], (1 + random() * 1.6) * share, colour);
  }
  return canvas;
}

// Pale worn stone in long blocks: a tiling picture `size` points to a side.
export function paintPaleStone(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const unit = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * unit, row * unit + 60);
      const second = noiseAt(tile, column * unit * 3 + 11, row * unit * 3 + 7);
      const fine = noiseAt(tile, column * unit * 11, row * unit * 11);
      const worn = Math.max(0, second - 0.55) * 0.6;
      const light = 0.93 - 0.2 * Math.max(0, 0.6 - broad) - worn * 0.5 + 0.12 * (fine - 0.5);
      const spot = (row * size + column) * 4;
      image.data[spot] = 226 * light;
      image.data[spot + 1] = 222 * light;
      image.data[spot + 2] = 222 * light + 8 * (1 - light);
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const share = size / 1024;
  for (let chip = 0; chip < 420; chip += 1) {
    pen.fillStyle = "rgba(84, 86, 108, " + (0.08 + random() * 0.25) + ")";
    pen.fillRect(random() * size, random() * size, (2 + random() * 14) * share, (1 + random() * 4) * share);
  }
  return canvas;
}

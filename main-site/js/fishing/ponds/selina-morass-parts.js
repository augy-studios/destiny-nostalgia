// Fishing: the painted parts of Selina Morass (see ponds/selina-morass.js).
//
// The hut under its roots, the great root tree across the channel and the misty
// trees behind them are painted here on canvases, in the places of a drawing 1600
// wide and 900 high: the view up the channel (see scene-paintings.js). Colours
// are written as they should look on the screen.

import { drawLine, fillShape, finishPicture, makeShot, openPicture } from "../scene-paintings.js";
import { curveThrough, grey, lineOf, noiseAt, paintRock, paintRoot, paintWallLight, roughen, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

// Turns a place in the drawing, and how far out it is, into one in the world.
export const placeInShot = makeShot({ pitch: -0.072, width: 1600, height: 900, scale: 0.8, middle: 905, seaLine: 533, seaShare: 0.45 });

// The colour of the mist, under the edges of every picture.
const VEIL_COLOUR = "44, 92, 98";

// Mossy plates and wet rock (see paintRock), and bare wet wood under moss (see
// paintRoot).
const HULL_COLOURS = { rock: [[8, 22, 23], [62, 104, 88]], pale: [[14, 34, 36], [84, 140, 124]], moss: [[6, 23, 19], [66, 142, 84]] };
const CLIFF_COLOURS = { rock: [[10, 34, 40], [46, 96, 112]], pale: [[14, 40, 48], [60, 120, 146]], moss: [[8, 32, 28], [44, 122, 76]] };
const ROOT_LOOK = {
  colours: [[84, 146, 84], [70, 134, 78], [58, 120, 74], [56, 108, 76], [58, 98, 78], [48, 82, 70], [33, 60, 54], [20, 41, 39], [10, 26, 26], [5, 16, 17]],
  fringe: [48, 104, 66],
  towardLight: [-0.62, -0.78],
  grooves: 1,
  isLying: false,
};

/* ------------------------------------------------------------------ */
/* Plants                                                               */
/* ------------------------------------------------------------------ */

// "rgb(...)" for a colour, `tone` times as bright.
function shade(colour, tone) {
  return "rgb(" + Math.round(colour[0] * tone) + ", " + Math.round(colour[1] * tone) + ", " + Math.round(colour[2] * tone) + ")";
}

// One flat ragged crown of leaves, [across, down, half width, half height].
function paintCrown(pen, random, crown, colour, light) {
  const [middle, level, wide, high] = crown;
  const sprays = Math.round((wide * high) / 9) + 20;
  for (let spray = 0; spray < sprays; spray += 1) {
    const side = (random() + random() - 1) * 1.05;
    // Leaves lie in uneven shelves with gaps between them.
    const shelf = Math.floor(random() * 4) / 3;
    const dip = Math.sin(side * 5 + shelf * 9 + middle) * 0.2;
    const down = level + ((shelf - 0.5) * 1.5 + dip + (random() - 0.5) * 0.4) * high * (1 - Math.abs(side) * 0.45);
    const across = middle + side * wide;
    const tone = light * (1.15 - 0.5 * shelf + (random() - 0.5) * 0.5);
    pen.fillStyle = shade(colour, tone);
    for (let leaf = 0; leaf < 4; leaf += 1) {
      pen.beginPath();
      pen.ellipse(across + (random() - 0.5) * 13, down + (random() - 0.5) * 7, 1.4 + random() * 3.4, 0.8 + random() * 1.4, (random() - 0.5) * 1.6, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// A ropy vine hanging from [across, down], `long` long.
function paintVine(pen, random, from, long, colour, wide) {
  const points = [[from[0], from[1], wide]];
  const steps = Math.max(3, Math.round(long / 26));
  for (let step = 1; step <= steps; step += 1) {
    points.push([from[0] + Math.sin(step * 0.9 + from[0]) * 3.5 + (random() - 0.5) * 3, from[1] + (long * step) / steps, wide * (1.1 - (0.8 * step) / steps)]);
  }
  for (let step = 0; step < steps; step += 1) {
    drawLine(pen, [points[step], points[step + 1]], points[step][2], shade(colour, 0.72 + random() * 0.4));
    for (let leaf = 0; leaf < 3; leaf += 1) {
      pen.fillStyle = shade(colour, 0.8 + random() * 0.5);
      pen.beginPath();
      pen.ellipse(points[step][0] + (random() - 0.5) * wide * 3, points[step][1] + random() * 26, 0.6 + random() * wide * 0.3, 1.2 + random() * wide * 0.6, (random() - 0.5) * 1.4, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// A plant of long curved leaves from one foot: `reach` long, `leaves` of them,
// fanned from turn `from` to `to` (0 is up, positive to the right).
function paintBlades(pen, random, foot, reach, leaves, turns, colour) {
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const turn = turns[0] + ((turns[1] - turns[0]) * (leaf + random() * 0.6)) / leaves;
    const long = reach * (0.7 + random() * 0.45);
    const tip = [foot[0] + Math.sin(turn) * long, foot[1] - Math.cos(turn) * long + Math.abs(turn) * long * 0.28];
    const middle = [foot[0] + Math.sin(turn * 0.7) * long * 0.56, foot[1] - Math.cos(turn * 0.7) * long * 0.62];
    const wide = reach * (0.07 + random() * 0.05);
    const tone = 0.6 + random() * 0.6;
    pen.fillStyle = shade(colour, tone);
    pen.beginPath();
    pen.moveTo(foot[0], foot[1]);
    pen.quadraticCurveTo(middle[0] - wide, middle[1] - wide * 0.4, tip[0], tip[1]);
    pen.quadraticCurveTo(middle[0] + wide, middle[1] + wide * 0.6, foot[0], foot[1]);
    pen.fill();
    pen.strokeStyle = shade(colour, tone * 1.4);
    pen.lineWidth = Math.max(0.5, reach * 0.012);
    pen.beginPath();
    pen.moveTo(foot[0], foot[1]);
    pen.quadraticCurveTo(middle[0], middle[1], tip[0], tip[1]);
    pen.stroke();
  }
}

// A broad ribbed leaf like an open fan: [across, down, half width, half height],
// leaning by `turn`.
function paintFanLeaf(pen, leaf, turn, colour) {
  pen.save();
  pen.translate(leaf[0], leaf[1]);
  pen.rotate(turn);
  const outline = [];
  for (let step = 0; step <= 26; step += 1) {
    const angle = -2.5 + (5 * step) / 26;
    let reach = 1;
    if (step % 2 === 1) {
      reach = 0.86;
    }
    outline.push([Math.sin(angle) * leaf[2] * reach, -Math.cos(angle) * leaf[3] * reach]);
  }
  outline.push([0, leaf[3] * 0.35]);
  const tint = pen.createLinearGradient(-leaf[2], -leaf[3], leaf[2], leaf[3]);
  tint.addColorStop(0, shade(colour, 1.25));
  tint.addColorStop(1, shade(colour, 0.45));
  fillShape(pen, outline, tint);
  for (let rib = 0; rib < 13; rib += 1) {
    const angle = -2.4 + rib * 0.4;
    drawLine(pen, [[0, leaf[3] * 0.3], [Math.sin(angle) * leaf[2] * 0.92, -Math.cos(angle) * leaf[3] * 0.92]], 1, shade(colour, 0.4));
  }
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* The far mist                                                         */
/* ------------------------------------------------------------------ */

// The far slopes and trees, one behind another and nearly one colour.
export function paintFarMist(random, scale) {
  const picture = openPicture(-1100, 60, 2950, 560, scale);
  const { pen } = picture;
  const layers = [
    { line: 206, colour: [84, 146, 154], trees: 60, tall: 84, fade: 0.6 },
    { line: 282, colour: [70, 130, 139], trees: 46, tall: 96, fade: 0.8 },
    { line: 352, colour: [57, 114, 124], trees: 30, tall: 70, fade: 1 },
  ];
  for (const layer of layers) {
    const colour = "rgba(" + layer.colour.join(",") + "," + layer.fade + ")";
    const outline = [[-1100, 560]];
    for (let across = -1100; across <= 2950; across += 25) {
      outline.push([across, layer.line + 26 * Math.sin(across * 0.006 + layer.line) + 14 * Math.sin(across * 0.021 + layer.line * 2) + random() * 5]);
    }
    outline.push([2950, 560]);
    fillShape(pen, outline, colour);
    for (let tree = 0; tree < layer.trees; tree += 1) {
      const across = -1100 + ((tree + random()) / layer.trees) * 4050;
      const foot = layer.line + 26 * Math.sin(across * 0.006 + layer.line) + 14;
      const top = foot - layer.tall * (0.5 + random() * 0.8);
      drawLine(pen, [[across, foot], [across + (random() - 0.5) * 14, (foot + top) / 2], [across + (random() - 0.5) * 20, top]], 2 + random() * 3, colour);
      for (let clump = 0; clump < 60; clump += 1) {
        pen.fillStyle = "rgba(" + layer.colour.join(",") + "," + (0.12 + random() * 0.3) * layer.fade + ")";
        pen.beginPath();
        pen.ellipse(across + (random() - 0.5) * 96, top + (random() - 0.35) * 66, 3 + random() * 12, 2 + random() * 6, 0, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  // Paler toward the water, where the mist lies.
  const mist = pen.createLinearGradient(0, 330, 0, 560);
  mist.addColorStop(0, "rgba(72, 134, 146, 0)");
  mist.addColorStop(0.7, "rgba(70, 130, 142, 0.6)");
  mist.addColorStop(1, "rgba(58, 116, 128, 0.7)");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = mist;
  pen.fillRect(-1100, 330, 4050, 230);
  pen.globalCompositeOperation = "source-over";
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The ledge and the thin trees                                         */
/* ------------------------------------------------------------------ */

// The top of the ledge that hangs over the right bank, its left side by how far
// down it is (cut away under the lip), and the top of the blue rocks at its foot.
const LEDGE_TOP = [[700, 540], [905, 510], [912, 470], [940, 440], [975, 420], [986, 300], [1006, 276], [1050, 262], [1110, 250], [1160, 230], [1260, 214], [1400, 226], [1600, 180], [1900, 220], [2300, 160], [2950, 200]];
const LEDGE_SIDE = [[270, 990], [300, 984], [318, 1004], [345, 1040], [372, 1052], [398, 1022], [416, 976], [436, 938], [462, 914], [500, 880]];
const ROCKS_TOP = [[700, 560], [830, 536], [900, 500], [960, 492], [1010, 470], [1080, 440], [1150, 432], [1240, 420], [1340, 440], [2950, 430]];

// The dark ledge, the blue rocks under it, and the bare forked trees with their
// flat crowns and hanging vines.
export function paintLedge(random, scale, tile) {
  const picture = openPicture(690, -400, 3250, 580, scale);
  const { pen } = picture;
  // Only as much of the picture as has rock in it.
  const stone = openPicture(690, 150, 3250, 580, scale);
  const ledgeOn = lineOf(stone, scale, (across) => {
    return stepBetween(LEDGE_TOP, across) + 10 * (noiseAt(tile, across * 1.6, 20) - 0.5);
  });
  const rocksOn = lineOf(stone, scale, (across) => {
    return stepBetween(ROCKS_TOP, across) + 16 * (noiseAt(tile, across * 2.2, 70) - 0.5);
  });
  // The ledge's left side, ragged.
  function sideOn(down, across) {
    if (across > 1100) {
      return 0;
    }
    return stepBetween(LEDGE_SIDE, down) + 14 * (noiseAt(tile, down * 3, 130) - 0.5);
  }
  const walls = [
    { lineAt: (across) => { return stepBetween(LEDGE_TOP, across); }, foot: 520, from: 900, to: 3290, sizeAt: () => { return 0.9; }, tall: 0.4 },
    { lineAt: (across) => { return stepBetween(ROCKS_TOP, across); }, foot: 580, from: 820, to: 3290, sizeAt: () => { return 0.8; }, tall: 0.3 },
  ];
  paintRock(stone, scale, tile, CLIFF_COLOURS, (light) => { paintWallLight(light, random, walls); }, (across, down, place) => {
    const top = ledgeOn(across);
    const rocks = rocksOn(across);
    if (down < Math.min(top, rocks) - 2) {
      return 0;
    }
    place.hazeRed = 46;
    place.hazeGreen = 104;
    place.hazeBlue = 114;
    if (down > rocks) {
      place.light = 0.72 - 0.4 * smoothStep(1290, 1500, across) - 0.3 * smoothStep(530, 575, down);
      place.moss = 0.42 + 0.2 * smoothStep(20, 0, down - rocks);
      place.pale = 0.35;
      place.haze = 0.3 * smoothStep(1150, 860, across);
      return smoothStep(rocks - 2, rocks + 1, down);
    }
    const side = sideOn(down, across);
    if (across < side - 2) {
      return 0;
    }
    // The cliff hangs over: dark under its lip.
    place.light = 0.36 + 0.7 * smoothStep(20, 0, down - top) - 0.24 * smoothStep(24, 90, down - top);
    place.moss = 0.3 + 0.4 * smoothStep(16, 0, down - top);
    place.pale = 0;
    place.haze = 0.16 + 0.3 * smoothStep(1120, 960, across);
    return smoothStep(top - 2, top + 1, down) * smoothStep(side - 2, side + 1, across);
  });

  pen.drawImage(stone.canvas, stone.left, stone.top, stone.right - stone.left, stone.bottom - stone.top);

  // The mist beyond hides the cliff's foot.
  const veil = pen.createLinearGradient(0, 330, 0, 470);
  veil.addColorStop(0, "rgba(44, 100, 110, 0)");
  veil.addColorStop(1, "rgba(48, 106, 116, 0.42)");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = veil;
  pen.fillRect(690, 330, 600, 140);
  pen.globalCompositeOperation = "source-over";

  pen.lineCap = "round";
  const dark = [18, 50, 54];
  const pale = [62, 116, 112];
  const trees = [
    [[[1166, 446, 13], [1150, 372, 11], [1104, 296, 9], [1066, 250, 7], [1030, 206, 5], [980, 172, 4]], pale],
    [[[1160, 420, 9], [1196, 330, 8], [1202, 250, 7], [1240, 180, 5], [1262, 110, 4]], pale],
    [[[1104, 296, 6], [1120, 220, 5], [1100, 150, 4], [1116, 80, 3]], pale],
    [[[1262, 430, 15], [1276, 320, 12], [1262, 220, 10], [1290, 120, 8], [1280, 0, 6], [1300, -160, 4]], dark],
    [[[1276, 300, 8], [1330, 210, 7], [1352, 120, 5], [1400, 40, 4]], dark],
    [[[1196, 330, 6], [1170, 220, 5], [1190, 130, 4], [1170, 60, 3]], dark],
    [[[1880, 440, 22], [1860, 240, 18], [1900, 40, 14], [1870, -200, 9]], dark],
    [[[2380, 440, 26], [2400, 200, 20], [2360, -40, 14], [2390, -260, 9]], dark],
    [[[2700, 440, 18], [2690, 200, 14], [2730, 0, 9]], dark],
  ];
  for (const tree of trees) {
    const points = curveThrough(tree[0], 10);
    for (let index = 0; index + 1 < points.length; index += 1) {
      drawLine(pen, [points[index], points[index + 1]], points[index][2], shade(tree[1], 0.5));
    }
    for (let index = 0; index + 1 < points.length; index += 1) {
      const wide = points[index][2];
      drawLine(pen, [[points[index][0] - wide * 0.18, points[index][1]], [points[index + 1][0] - wide * 0.18, points[index + 1][1]]], wide * 0.45, shade(tree[1], 1));
    }
  }
  // Dark crowns behind, then the one that catches the light.
  const crowns = [
    [1080, 74, 118, 40], [1010, 42, 70, 24], [1190, 40, 120, 48], [1150, 118, 80, 28], [1300, 20, 130, 60], [1360, 104, 100, 40], [1250, 150, 70, 26], [1240, -70, 170, 54], [1420, -40, 150, 70],
    [1330, -180, 200, 60], [1860, 40, 230, 80], [1960, -90, 260, 90], [2380, 20, 260, 90], [2300, -150, 260, 90], [2720, 0, 220, 90], [1640, 90, 150, 60], [2080, 180, 130, 50],
  ];
  for (const crown of crowns) {
    paintCrown(pen, random, crown, [20, 58, 58], 0.9);
  }
  for (const crown of [[930, 128, 74, 34], [976, 168, 60, 26], [884, 164, 40, 18], [1040, 176, 40, 26], [920, 96, 40, 14]]) {
    paintCrown(pen, random, crown, [42, 118, 96], 0.95);
  }
  for (const vine of [[914, 176, 112], [928, 184, 60], [958, 190, 88], [968, 186, 60], [998, 190, 86], [1012, 196, 46], [1046, 196, 60]]) {
    paintVine(pen, random, [vine[0], vine[1]], vine[2], [38, 108, 94], 5);
  }
  for (const vine of [[1096, -300, 480], [1128, -40, 180], [1222, 60, 190], [1246, -200, 460], [1300, 40, 130], [1356, 120, 130], [1424, 0, 220], [1660, 120, 190], [1800, 60, 240], [1990, 0, 260], [2160, 200, 120], [2320, 60, 260], [2460, 60, 230], [2680, 40, 280]]) {
    paintVine(pen, random, [vine[0], vine[1]], vine[2], [24, 70, 68], 6);
  }
  // Broad leaves and ferns along the bank.
  for (let fern = 0; fern < 90; fern += 1) {
    const across = 850 + Math.pow(random(), 1.5) * 2050;
    const foot = stepBetween(ROCKS_TOP, across) + 20 + random() * 90;
    paintBlades(pen, random, [across, foot], 24 + random() * 26, 7, [-1.5, 1.5], [30 + random() * 16, 92 + random() * 30, 78 + random() * 14]);
  }
  paintBlades(pen, random, [950, 440], 34, 6, [-1.4, 1.2], [14, 40, 42]);
  drawLine(pen, [[1156, 600], [1150, 540], [1136, 500]], 4, "#1c5648");
  paintFanLeaf(pen, [1132, 482, 42, 48], 0.35, [52, 142, 100]);
  drawLine(pen, [[1090, 580], [1086, 520], [1072, 494]], 3, "#143e3c");
  paintFanLeaf(pen, [1072, 494, 20, 18], -0.4, [20, 60, 56]);
  paintFanLeaf(pen, [1084, 556, 56, 15], 0.1, [36, 106, 84]);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The hut                                                              */
/* ------------------------------------------------------------------ */

// The hut's outline: how far down its shell starts at each place across.
const HULL_TOP = [[60, 400], [110, 290], [150, 216], [200, 160], [260, 120], [330, 92], [420, 80], [500, 88], [570, 116], [630, 160], [680, 214], [712, 270], [732, 330], [742, 400], [756, 436], [790, 470], [806, 640]];

// Paints one plank or beam between two places, lit along its upper edge.
function paintBeam(pen, from, to, wide, colour) {
  pen.lineCap = "butt";
  drawLine(pen, [from, to], wide, shade(colour, 0.7));
  drawLine(pen, [[from[0], from[1] - wide * 0.28], [to[0], to[1] - wide * 0.28]], wide * 0.4, shade(colour, 1.3));
  pen.lineCap = "round";
}

// The lamp in its housing at the window's left end.
function paintLamp(pen) {
  const glow = pen.createRadialGradient(336, 204, 6, 336, 204, 120);
  glow.addColorStop(0, "rgba(255, 184, 116, 0.5)");
  glow.addColorStop(0.35, "rgba(214, 132, 78, 0.2)");
  glow.addColorStop(1, "rgba(150, 90, 60, 0)");
  pen.fillStyle = glow;
  pen.fillRect(210, 80, 250, 250);
  const housing = pen.createLinearGradient(306, 170, 340, 214);
  housing.addColorStop(0, "#1e4a42");
  housing.addColorStop(1, "#0a1c1c");
  fillShape(pen, [[306, 182], [312, 172], [334, 170], [352, 188], [354, 208], [342, 222], [326, 220], [310, 202]], housing);
  pen.fillStyle = "#a8603a";
  pen.beginPath();
  pen.ellipse(337, 204, 16, 18, 0.2, 0, Math.PI * 2);
  pen.fill();
  const bulb = pen.createRadialGradient(338, 204, 1, 337, 204, 15);
  bulb.addColorStop(0, "#fffaf0");
  bulb.addColorStop(0.55, "#ffe6c4");
  bulb.addColorStop(1, "#d98a54");
  pen.fillStyle = bulb;
  fillShape(pen, [[330, 190], [342, 188], [350, 198], [349, 210], [340, 219], [329, 216], [323, 204]], bulb);
}

// The crooked plank porch with the round lit door in it.
function paintPorch(pen, random) {
  fillShape(pen, [[566, 372], [590, 372], [606, 470], [610, 620], [588, 620], [574, 500]], "#0f2e30");
  fillShape(pen, [[566, 372], [574, 372], [592, 500], [594, 620], [588, 620], [574, 500]], "#1d4a48");
  fillShape(pen, [[612, 462], [690, 446], [800, 464], [792, 604], [690, 622], [634, 610]], "#07181a");
  for (let plank = 0; plank < 17; plank += 1) {
    const across = 616 + plank * 10.6 + random() * 3;
    const top = 454 + random() * 10;
    const tone = 0.5 + random() * 0.6;
    fillShape(pen, [[across, top], [across + 9, top + random() * 5], [across + 7 + random() * 5, 612 + random() * 8], [across + 2, 614]], shade([18, 44, 44], tone));
  }
  // Torn light between two planks.
  fillShape(pen, [[640, 484], [645, 482], [643, 508], [639, 526], [636, 508]], "rgba(150, 96, 66, 0.7)");
  // The room behind the door.
  pen.save();
  pen.beginPath();
  pen.ellipse(726, 556, 38, 50, 0.1, 0, Math.PI * 2);
  pen.clip();
  const room = pen.createLinearGradient(690, 510, 762, 610);
  room.addColorStop(0, "#1a1713");
  room.addColorStop(0.45, "#463828");
  room.addColorStop(1, "#2b2118");
  pen.fillStyle = room;
  pen.fillRect(680, 500, 90, 110);
  for (let board = 0; board < 8; board += 1) {
    drawLine(pen, [[694 + board * 8.4, 506], [692 + board * 8.8, 592]], 1.2, "rgba(20, 14, 11, 0.7)");
  }
  fillShape(pen, [[684, 596], [742, 588], [768, 600], [768, 612], [684, 612]], "#523a27");
  fillShape(pen, [[684, 500], [708, 500], [698, 560], [686, 606], [680, 606]], "#0a1a1a");
  pen.restore();
  const glow = pen.createRadialGradient(730, 560, 14, 730, 560, 92);
  glow.addColorStop(0, "rgba(196, 136, 88, 0.16)");
  glow.addColorStop(1, "rgba(150, 90, 60, 0)");
  pen.fillStyle = glow;
  pen.fillRect(630, 460, 190, 190);
  // The thick ring round it, brighter where the lamplight catches the far side.
  pen.strokeStyle = "#0d2628";
  pen.lineWidth = 9;
  pen.beginPath();
  pen.ellipse(726, 556, 42, 54, 0.1, 0, Math.PI * 2);
  pen.stroke();
  pen.strokeStyle = "rgba(206, 140, 92, 0.75)";
  pen.lineWidth = 2.6;
  pen.beginPath();
  pen.ellipse(726, 556, 38, 50, 0.1, -1.1, 1.3);
  pen.stroke();
  // Crooked posts and the broken roof boards.
  paintBeam(pen, [688, 452], [680, 624], 10, [16, 42, 44]);
  paintBeam(pen, [804, 466], [780, 606], 9, [16, 40, 42]);
  for (const board of [[[604, 456], [700, 442], 9], [[660, 448], [800, 458], 11], [[700, 442], [826, 470], 8], [[740, 446], [820, 462], 6]]) {
    paintBeam(pen, board[0], board[1], board[2], [20, 52, 52]);
  }
}

// The long vent low on the shell, with thin roots hanging under it, and the
// broken panel beside it.
function paintVent(pen, random) {
  fillShape(pen, [[322, 466], [440, 460], [440, 500], [380, 504], [330, 492]], "#061415");
  drawLine(pen, [[320, 464], [441, 459], [441, 500]], 3, "#1d4a44");
  const barrel = pen.createLinearGradient(0, 394, 0, 446);
  barrel.addColorStop(0, "#2c6a5a");
  barrel.addColorStop(0.4, "#1a4440");
  barrel.addColorStop(1, "#071719");
  pen.lineCap = "round";
  drawLine(pen, [[202, 420], [300, 424]], 46, barrel);
  drawLine(pen, [[204, 420], [246, 421]], 34, "#040f10");
  for (let slat = 0; slat < 8; slat += 1) {
    drawLine(pen, [[190 + slat * 9.4, 405], [189 + slat * 9.4, 436]], 2.6, "#24574e");
  }
  drawLine(pen, [[282, 400], [284, 447]], 3, "#0a2022");
  for (let root = 0; root < 26; root += 1) {
    const across = 206 + random() * 100;
    const long = 40 + random() * 110;
    drawLine(pen, [[across, 442], [across + (random() - 0.5) * 12, 442 + long * 0.5], [across + (random() - 0.5) * 26, 442 + long]], 0.8 + random(), "rgba(74, 130, 136, " + (0.25 + random() * 0.4) + ")");
  }
  for (let root = 0; root < 7; root += 1) {
    drawLine(pen, [[286 + root * 5, 440], [340, 462 + root * 5], [400 + root * 6, 470 + root * 6], [452 + random() * 16, 494 + random() * 20]], 0.8 + random(), "rgba(74, 130, 136, 0.4)");
  }
}

// The hut: a rusty, mossy shell like a beehive under a great tree, whose roots run
// down over it; its barred window and lamp, its vent, and the porch at its foot.
export function paintHut(random, scale, tile) {
  const picture = openPicture(-1300, -400, 850, 670, scale);
  const { pen } = picture;
  // The black wood behind.
  const wood = pen.createLinearGradient(0, -400, 0, 640);
  wood.addColorStop(0, "#16393c");
  wood.addColorStop(0.45, "#0f2c2f");
  wood.addColorStop(1, "#071719");
  const edge = [[-1300, 670], [-1300, -400], [360, -400], [392, -200], [420, -60], [470, 40], [500, 100], [400, 300], [300, 670]];
  fillShape(pen, edge, wood);
  for (let crown = 0; crown < 60; crown += 1) {
    paintCrown(pen, random, [-1300 + random() * 1560, -390 + random() * 760, 60 + random() * 80, 24 + random() * 30], [22, 62, 58], 0.35 + random() * 0.65);
  }
  for (const root of [[[-1240, -400, 90], [-1200, 0, 80], [-1240, 400, 110], [-1210, 670, 160]], [[-820, -400, 60], [-860, 0, 54], [-800, 360, 70], [-840, 670, 110]], [[-480, -400, 110], [-440, -40, 90], [-500, 330, 110], [-440, 670, 170]], [[-190, -400, 50], [-160, 0, 44], [-210, 340, 56], [-170, 670, 90]]]) {
    paintRoot(pen, random, tile, root, 0.46, ROOT_LOOK);
  }

  const shell = openPicture(56, 76, 810, 670, scale);
  const topOn = lineOf(shell, scale, (across) => {
    if (across < 60 || across > 806) {
      return 9999;
    }
    return stepBetween(HULL_TOP, across);
  });
  paintRock(shell, scale, tile, HULL_COLOURS, (light) => {
    light.fillStyle = grey(0.42);
    light.fillRect(-1300, -400, 2150, 1070);
    // Long plates, each a little out of line with the next.
    for (const plate of [[-60, 292, 0.6], [292, 366, 0.5], [366, 452, 0.44], [452, 670, 0.36]]) {
      let across = 40;
      while (across < 830) {
        const wide = 90 + random() * 150;
        light.fillStyle = grey(plate[2] + (random() - 0.5) * 0.1);
        light.fillRect(across, plate[0], wide, plate[1] - plate[0]);
        light.fillStyle = grey(0.1);
        light.fillRect(across, plate[0], 1.8, plate[1] - plate[0]);
        across += wide;
      }
      light.fillStyle = grey(0.95);
      light.fillRect(40, plate[0] - 3, 800, 4);
      light.fillStyle = grey(0.08);
      light.fillRect(40, plate[0] + 1, 800, 5);
    }
  }, (across, down, place) => {
    const top = topOn(across);
    if (down < top - 2) {
      return 0;
    }
    // Moonlight falls on the upper left; the far side and the foot are black.
    const pool = Math.exp(-Math.pow((across - 330) / 210, 2) - Math.pow((down - 262) / 125, 2));
    place.light = (0.34 + 1.15 * pool) * (1 - 0.55 * smoothStep(520, 700, across)) * (1 - 0.6 * smoothStep(410, 590, down)) * (0.55 + 0.45 * smoothStep(0, 60, down - top));
    place.moss = 0.8 + 0.2 * smoothStep(480, 250, down) - 0.3 * smoothStep(420, 620, across) * smoothStep(200, 320, down);
    place.pale = 0.1;
    // Rust, mostly on the bare plates to the right.
    place.haze = 0.34 * smoothStep(0.5, 0.75, noiseAt(tile, across * 0.8 + 30, down * 0.5 + 200)) * smoothStep(380, 520, across);
    place.hazeRed = 44;
    place.hazeGreen = 44;
    place.hazeBlue = 34;
    return smoothStep(top - 2, top + 1, down);
  });
  pen.drawImage(shell.canvas, shell.left, shell.top, shell.right - shell.left, shell.bottom - shell.top);

  // The window: a dark half-round band with bars and struts.
  fillShape(pen, [[338, 232], [350, 196], [384, 172], [430, 160], [480, 162], [528, 176], [572, 206], [606, 250], [612, 262], [470, 246]], "#06181b");
  fillShape(pen, [[330, 246], [446, 252], [394, 286], [348, 284], [330, 262]], "#081c1e");
  fillShape(pen, [[452, 254], [600, 268], [606, 296], [420, 288]], "#081a1c");
  const barColour = [28, 70, 66];
  for (const bar of [[[450, 160], [450, 246], 4], [[470, 162], [472, 288], 3], [[400, 168], [398, 236], 3], [[396, 206], [470, 212], 3], [[470, 186], [560, 200], 3], [[350, 218], [470, 176], 5]]) {
    paintBeam(pen, bar[0], bar[1], bar[2], barColour);
  }
  paintBeam(pen, [332, 246], [372, 288], 8, [64, 92, 66]);
  paintBeam(pen, [388, 288], [540, 182], 9, [40, 88, 74]);
  paintBeam(pen, [540, 178], [596, 268], 7, [26, 66, 62]);
  // The heavy rail under it, warm beneath the lamp.
  paintBeam(pen, [170, 228], [610, 262], 14, [46, 104, 82]);
  paintBeam(pen, [286, 238], [408, 247], 8, [148, 116, 66]);
  for (let tuft = 0; tuft < 150; tuft += 1) {
    const across = 172 + random() * 430;
    const down = 222 + ((across - 172) / 438) * 32;
    drawLine(pen, [[across, down + 2], [across + (random() - 0.5) * 6, down - 3 - random() * 9]], 1.2, shade([54, 128, 92], 0.5 + random() * 0.7));
  }
  paintLamp(pen);
  paintVent(pen, random);
  paintPorch(pen, random);

  // Ribs of the shell, then the tree's roots over everything.
  const roots = [
    [[[190, 224, 12], [224, 174, 15], [290, 132, 17], [380, 112, 17], [470, 118, 18], [550, 152, 19], [606, 214, 20], [634, 300, 20], [644, 380, 18]], 0.72],
    [[[250, 162, 14], [330, 96, 30], [430, 66, 40], [530, 84, 42], [610, 138, 38], [664, 204, 32], [698, 262, 22], [708, 296, 8]], 0.7],
    [[[560, 60, 20], [610, 82, 40], [646, 122, 40], [634, 158, 20], [600, 160, 8]], 0.66],
    [[[600, 190, 30], [650, 240, 44], [690, 320, 46], [716, 400, 40], [742, 452, 26]], 0.36],
    [[[640, 150, 5], [686, 160, 4], [722, 174, 2]], 0.6],
    [[[330, -400, 230], [352, -240, 210], [330, -100, 220], [300, 10, 260], [270, 70, 200]], 0.62],
    [[[440, -60, 70], [470, 10, 66], [520, 56, 50], [580, 84, 30]], 0.62],
    [[[180, 0, 90], [130, 70, 70], [150, 140, 50], [128, 210, 40], [92, 230, 20]], 0.5],
    [[[284, -30, 26], [272, 40, 20], [266, 100, 14], [250, 146, 5]], 1.05],
    [[[-20, -200, 110], [0, -20, 96], [24, 70, 84], [44, 170, 66], [66, 262, 70], [100, 340, 66], [112, 430, 52], [96, 520, 30]], 1.02],
    [[[90, 300, 40], [60, 390, 46], [80, 470, 40], [110, 540, 24]], 0.8],
    [[[-140, 300, 40], [-40, 340, 34], [40, 380, 30], [90, 450, 28], [128, 530, 26], [190, 580, 16]], 0.2],
  ];
  for (const root of roots) {
    paintRoot(pen, random, tile, root[0], root[1], ROOT_LOOK);
  }
  if (scale > 0.45) {
    roughen(picture, scale, tile, 1.08, 1.08);
  }
  // Plants that have taken hold.
  const leafy = [48, 124, 92];
  for (const plant of [[362, 386, 58, 7, -1.5, 1.4], [390, 398, 30, 5, -0.4, 1.6], [224, 274, 40, 6, -1.4, 1.4], [404, 206, 30, 6, 0.2, 1.7], [292, 326, 32, 5, -1.3, 1.2], [462, 566, 60, 6, -1.4, 1.5], [150, 470, 60, 7, 0, 1.7], [130, 520, 74, 6, 0.4, 1.8]]) {
    paintBlades(pen, random, [plant[0], plant[1]], plant[2], plant[3], [plant[4], plant[5]], leafy);
  }
  for (const plant of [[430, 66, 54, 9, -1.6, 1.6], [500, 58, 44, 8, -1.5, 1.6], [742, 316, 44, 8, -1.2, 1.9], [778, 432, 50, 9, -1.1, 1.8], [800, 560, 44, 7, -0.2, 1.9], [660, 150, 26, 6, -1.4, 1.4]]) {
    paintBlades(pen, random, [plant[0], plant[1]], plant[2], plant[3], [plant[4], plant[5]], [22, 62, 60]);
  }
  // It sinks into black shade and mist at its foot.
  const foot = pen.createLinearGradient(0, 560, 0, 668);
  foot.addColorStop(0, "rgba(6, 22, 26, 0)");
  foot.addColorStop(1, "rgba(16, 48, 56, 0.85)");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = foot;
  pen.fillRect(-1300, 560, 2150, 110);
  pen.globalCompositeOperation = "source-over";
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The root tree                                                        */
/* ------------------------------------------------------------------ */

// The top of the small shell under the root tree.
const SMALL_HULL_TOP = [[1236, 640], [1262, 560], [1300, 490], [1350, 440], [1420, 408], [1490, 404], [1560, 430], [1620, 480], [1660, 560], [1680, 660]];

// The great tree on the right, standing on thick bare roots over a second small
// mossy shell, with the dark wood behind it.
export function paintRootTree(random, scale, tile) {
  const picture = openPicture(1180, -400, 3400, 680, scale);
  const { pen } = picture;
  const wood = pen.createLinearGradient(1400, 0, 1760, 0);
  wood.addColorStop(0, "rgba(9, 30, 33, 0)");
  wood.addColorStop(0.45, "#0b2629");
  wood.addColorStop(1, "#0a2225");
  pen.fillStyle = wood;
  pen.fillRect(1400, -400, 2000, 1080);
  for (let crown = 0; crown < 54; crown += 1) {
    paintCrown(pen, random, [1660 + random() * 1740, -390 + random() * 800, 60 + random() * 80, 24 + random() * 30], [22, 62, 58], 0.35 + random() * 0.65);
  }
  for (const root of [[[1960, -400, 60], [2000, 0, 56], [1950, 340, 70], [2000, 680, 110]], [[2330, -400, 120], [2290, -40, 100], [2350, 330, 120], [2300, 680, 180]], [[2700, -400, 60], [2740, 0, 54], [2690, 360, 66], [2730, 680, 100]], [[3150, -400, 100], [3110, 0, 84], [3170, 340, 100], [3130, 680, 150]]]) {
    paintRoot(pen, random, tile, root, 0.46, ROOT_LOOK);
  }
  const shell = openPicture(1232, 400, 1684, 680, scale);
  const topOn = lineOf(shell, scale, (across) => {
    if (across < 1236 || across > 1680) {
      return 9999;
    }
    return stepBetween(SMALL_HULL_TOP, across);
  });
  paintRock(shell, scale, tile, HULL_COLOURS, (light) => {
    light.fillStyle = grey(0.5);
    light.fillRect(1180, -400, 1920, 1080);
    light.fillStyle = grey(0.1);
    light.fillRect(1180, 588, 1920, 5);
  }, (across, down, place) => {
    const top = topOn(across);
    if (down < top - 2) {
      return 0;
    }
    place.light = (0.72 - 0.4 * smoothStep(0, 150, down - top)) * (1 - 0.6 * smoothStep(1500, 1640, across));
    place.moss = 0.78;
    place.pale = 0;
    place.haze = 0;
    return smoothStep(top - 2, top + 1, down);
  });
  pen.drawImage(shell.canvas, shell.left, shell.top, shell.right - shell.left, shell.bottom - shell.top);
  // Its little window, with a last light far inside.
  fillShape(pen, [[1420, 588], [1432, 548], [1470, 526], [1512, 540], [1530, 588]], "#050f11");
  for (let spark = 0; spark < 26; spark += 1) {
    pen.fillStyle = "rgba(190, 196, 104, " + (0.2 + random() * 0.5) + ")";
    pen.fillRect(1426 + random() * 40, 568 + random() * 16, 1.6, 1.6);
  }
  for (const bar of [[[1452, 586], [1470, 528], 4], [[1470, 528], [1492, 588], 4], [[1424, 566], [1526, 566], 3]]) {
    paintBeam(pen, bar[0], bar[1], bar[2], [24, 62, 58]);
  }
  const rib = [[1462, 404, 16], [1420, 450, 18], [1392, 520, 18], [1380, 600, 16]];
  paintRoot(pen, random, tile, rib, 0.4, ROOT_LOOK);

  const roots = [
    [[[1760, 80, 70], [1800, 240, 64], [1780, 420, 60], [1840, 640, 70]], 0.5],
    [[[1560, 160, 90], [1588, 300, 66], [1560, 420, 54], [1572, 540, 46], [1590, 670, 40]], 0.86],
    [[[1470, 160, 90], [1490, 290, 58], [1524, 380, 46], [1530, 470, 36], [1540, 580, 30], [1530, 670, 22]], 0.72],
    [[[1470, 130, 110], [1424, 240, 78], [1380, 320, 62], [1336, 390, 52], [1300, 470, 44], [1276, 540, 38], [1236, 610, 26], [1206, 640, 12]], 1.0],
    [[[1410, 300, 40], [1396, 370, 30], [1350, 440, 26], [1330, 520, 22], [1296, 600, 16], [1280, 650, 8]], 0.78],
    [[[1300, 470, 20], [1300, 540, 22], [1330, 600, 18], [1350, 650, 10]], 0.6],
    [[[1450, 200, 40], [1390, 330, 34], [1330, 430, 26], [1306, 540, 20], [1262, 640, 10]], 0.95],
    [[[1530, 190, 44], [1540, 320, 34], [1504, 420, 26], [1500, 500, 18], [1470, 560, 8]], 0.7],
    [[[1600, 230, 50], [1640, 360, 44], [1620, 480, 38], [1650, 600, 36], [1640, 680, 30]], 0.7],
    [[[1490, -400, 260], [1470, -230, 230], [1500, -60, 230], [1510, 70, 240], [1500, 170, 170]], 0.72],
    [[[1390, -20, 40], [1384, 80, 46], [1404, 170, 44], [1440, 230, 30]], 0.8],
    [[[1430, -260, 40], [1452, -100, 46], [1430, 40, 50], [1462, 150, 44], [1440, 260, 26]], 0.95],
    [[[1540, -200, 44], [1520, -40, 50], [1552, 90, 54], [1530, 210, 40]], 0.8],
    [[[1600, -60, 40], [1590, 60, 46], [1560, 160, 40], [1600, 260, 30]], 0.62],
  ];
  for (const root of roots) {
    paintRoot(pen, random, tile, root[0], root[1], ROOT_LOOK);
  }
  if (scale > 0.45) {
    roughen(picture, scale, tile, 1.08, 1.08);
  }
  for (const crown of [[1560, 20, 130, 36], [1470, -10, 90, 22], [1640, 120, 110, 40], [1580, 170, 60, 16]]) {
    paintCrown(pen, random, crown, [30, 78, 62], 0.55);
  }
  for (const plant of [[1262, 440, 40, 8, -1.5, 1.4], [1360, 560, 80, 9, -0.9, 1.3], [1400, 440, 46, 7, -0.6, 1.4], [1250, 560, 60, 8, -1.6, 0.6], [1580, 640, 60, 8, -1.3, 1.3], [1210, 420, 40, 7, -1.4, 1.4]]) {
    paintBlades(pen, random, [plant[0], plant[1]], plant[2], plant[3], [plant[4], plant[5]], [40, 104, 78]);
  }
  for (const vine of [[1620, 60, 200], [1690, 100, 260], [1740, 0, 300], [1900, 80, 260], [2120, 60, 320], [2480, 90, 240], [2600, 0, 330], [2860, 60, 300]]) {
    paintVine(pen, random, [vine[0], vine[1]], vine[2], [26, 72, 66], 6);
  }
  const foot = pen.createLinearGradient(0, 590, 0, 680);
  foot.addColorStop(0, "rgba(6, 22, 26, 0)");
  foot.addColorStop(1, "rgba(8, 30, 32, 0.9)");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = foot;
  pen.fillRect(1180, 590, 2220, 90);
  pen.globalCompositeOperation = "source-over";
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The near left bank and the mist                                      */
/* ------------------------------------------------------------------ */

// The black bank on the left, with thin blue-green sprigs along its crest.
export function paintShadowBank(random, scale) {
  const picture = openPicture(-1300, 380, 640, 760, scale);
  const { pen } = picture;
  const crest = [[-1300, 420], [-900, 470], [-600, 430], [-300, 476], [-60, 450], [60, 480], [120, 520], [180, 570], [290, 588], [420, 610], [500, 640], [560, 672], [620, 716], [636, 758]];
  const dark = pen.createLinearGradient(0, 430, 0, 760);
  dark.addColorStop(0, "#0a2425");
  dark.addColorStop(0.3, "#071a1b");
  dark.addColorStop(1, "#040f10");
  fillShape(pen, crest.concat([[636, 760], [-1300, 760]]), dark);
  for (let blade = 0; blade < 2600; blade += 1) {
    const across = -1300 + random() * 1930;
    const line = stepBetween(crest, across);
    const down = line + Math.pow(random(), 2) * 90;
    const tone = (0.34 + random() * 0.5) * (1 - (down - line) / 150) * (0.6 + 0.9 * smoothStep(260, 520, across));
    drawLine(pen, [[across, down + 4], [across + (random() - 0.5) * 9, down - 4 - random() * 12]], 1 + random() * 1.4, shade([40, 104, 88], tone));
  }
  for (let sprig = 0; sprig < 34; sprig += 1) {
    const across = 380 + random() * 236;
    const line = stepBetween(crest, across) + random() * 24;
    paintBlades(pen, random, [across, line], 20 + random() * 24, 5, [-0.8, 0.8], [30 + random() * 14, 88 + random() * 20, 112 + random() * 26]);
  }
  for (const fern of [[560, 676, 46], [600, 706, 52], [470, 634, 34], [200, 588, 40], [-120, 470, 44]]) {
    paintBlades(pen, random, [fern[0], fern[1]], fern[2], 9, [-1.5, 1.5], [30, 88, 70]);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

// A long low bank of mist, soft at every edge.
export function paintMistBank(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * 4;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  for (let puff = 0; puff < 60; puff += 1) {
    const across = (0.12 + 0.76 * random()) * size * 4;
    const down = (0.42 + 0.24 * random()) * size;
    const reach = (0.14 + 0.18 * random()) * size;
    const mist = pen.createRadialGradient(0, 0, 0, 0, 0, reach);
    mist.addColorStop(0, "rgba(78, 146, 158, 0.13)");
    mist.addColorStop(1, "rgba(78, 146, 158, 0)");
    pen.save();
    pen.translate(across, down);
    pen.scale(2.4, 1);
    pen.fillStyle = mist;
    pen.fillRect(-reach, -reach, reach * 2, reach * 2);
    pen.restore();
  }
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Ground and small plants                                              */
/* ------------------------------------------------------------------ */

// Four plants side by side on a clear ground: grass, blue-green sprigs, a fern
// and a reed with its tall head.
export const PLANT_KINDS = 4;
export function paintPlants(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * PLANT_KINDS;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.setTransform(size / 100, 0, 0, size / 100, 0, 0);
  for (let blade = 0; blade < 46; blade += 1) {
    const across = 16 + random() * 68;
    drawLine(pen, [[across, 100], [across + (random() - 0.5) * 10, 70], [across + (random() - 0.5) * 34, 18 + random() * 56]], 1.6 + random() * 2, shade([52, 128, 92], 0.6 + random() * 0.7));
  }
  for (let blade = 0; blade < 9; blade += 1) {
    const across = 124 + random() * 52;
    const lean = (random() - 0.5) * 30;
    drawLine(pen, [[across, 100], [across + lean * 0.4, 56], [across + lean, 14 + random() * 30]], 3.4, shade([44, 96, 118], 0.8));
    for (let leaf = 0; leaf < 5; leaf += 1) {
      const share = 0.3 + leaf * 0.15;
      drawLine(pen, [[across + lean * share, 100 - share * 78], [across + lean * share + (random() - 0.5) * 26, 88 - share * 82]], 3, shade([54, 116, 146], 0.7 + random() * 0.5));
    }
  }
  paintBlades(pen, random, [250, 100], 78, 13, [-1.35, 1.35], [40, 112, 82]);
  for (let reed = 0; reed < 3; reed += 1) {
    const across = 334 + reed * 14;
    drawLine(pen, [[across, 100], [across + 3, 40], [across + 6, 4 + reed * 18]], 1.7, "#2c6a62");
  }
  fillShape(pen, [[339, 34], [343, 6], [347, 4], [349, 34], [345, 38]], "#0f2a2a");
  return canvas;
}

// Mossy ground from above, tiling, wet and dark in its hollows.
export function paintBankGround(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const broad = noiseAt(tile, column * share, row * share);
      const leaf = noiseAt(tile, column * share * 4 + 30, row * share * 4 + 60);
      const tone = Math.max(0.1, 0.25 + 0.7 * broad + 0.7 * (leaf - 0.5));
      const spot = (row * size + column) * 4;
      image.data[spot] = 46 * tone + 6;
      image.data[spot + 1] = 124 * tone + 14;
      image.data[spot + 2] = 88 * tone + 14;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

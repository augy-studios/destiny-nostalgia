// Fishing: what lies far up the channel of Selina Morass (see ponds/selina-morass.js):
// slopes and treetops that melt into the mist, and before them the dark ledge that hangs
// over the right bank, with blue rocks at its foot and thin forked trees full of vines.
//
// It is painted in the places of the same drawing as the rest (selina-morass-parts.js).

import { blend, layeredLight, makeCragTile, rockColour, spotShare } from "../scene-cave.js";
import { drawLine, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { leafAt, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { BARK, addRoot, closeSurface, openSurface, paintBlades, paintCrown, paintGreatLeaf, paintRosette, paintSpray, paintVine } from "./selina-morass-wood.js";

// The colour of the mist, under the edges of every picture.
const VEIL_COLOUR = "84, 138, 148";

// Lays pale mist over all that is painted so far, thicker the further down it is:
// `high` at the row `top` and `low` at `foot` (0 to 1).
function washWithMist(picture, top, foot, high, low) {
  const { pen } = picture;
  const wash = pen.createLinearGradient(0, top, 0, foot);
  wash.addColorStop(0, "rgba(134, 187, 201, " + high + ")");
  wash.addColorStop(1, "rgba(146, 190, 200, " + low + ")");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = wash;
  pen.fillRect(picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  pen.globalCompositeOperation = "source-over";
}

// Lays a soft picture over the part of a drawing it was made for.
function layOver(picture, soft) {
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

/* ------------------------------------------------------------------ */
/* The far mist                                                         */
/* ------------------------------------------------------------------ */

// The tops of the two far slopes where they show between the hut and the ledge. Past
// both ends they go on in low waves.
const FAR_SLOPE = [[640, 252], [720, 246], [790, 236], [860, 250], [940, 238], [1040, 226]];
const NEAR_SLOPE = [[640, 408], [742, 361], [790, 330], [828, 311], [862, 296], [900, 289], [983, 291], [1060, 300]];

// How far down the top of a slope is at a place across.
function slopeAt(tile, slope, across) {
  const aside = Math.max(0, slope[0][0] - across, across - slope[slope.length - 1][0]);
  const waves = (noiseAt(tile, across * 0.09 + slope[0][1], 30) - 0.5) * 120 * smoothStep(0, 300, aside);
  return stepBetween(slope, across) + waves + (noiseAt(tile, across * 0.9, slope[0][1]) - 0.5) * 12 + (noiseAt(tile, across * 4, slope[0][1] + 40) - 0.5) * 4;
}

// The colour of the far slopes at a place: worn ground with dips and rocks, nearly lost
// in the mist, which lies thicker lower down.
function farSlopeAt(tile, across, down) {
  const near = slopeAt(tile, NEAR_SLOPE, across);
  const far = slopeAt(tile, FAR_SLOPE, across);
  if (down < Math.min(near, far)) {
    return [72, 134, 146, 0];
  }
  const relief = noiseAt(tile, across * 0.9, down * 1.5) - noiseAt(tile, across * 0.9 + 3, down * 1.5 + 4);
  const lump = noiseAt(tile, across * 0.36 + 40, down * 0.8 + 90) - 0.5;
  const grain = noiseAt(tile, across * 3.6, down * 4.2) - 0.5;
  let colour = [76, 136, 148];
  let strength = 0.35;
  let top = far;
  if (down >= near) {
    colour = [60, 116, 128];
    strength = 1;
    top = near;
  }
  // Its crest catches a little light.
  const crest = smoothStep(16, 0, down - top) * 0.3;
  const lit = (relief * 1.9 + lump * 0.7 + grain * 0.34 + crest) * strength;
  // Banks of mist lie across it at uneven heights.
  const drift = noiseAt(tile, across * 0.22 + 120, down * 0.62 + 12);
  const mist = Math.min(0.94, 0.12 + 0.78 * smoothStep(330, 520, down) + 0.55 * smoothStep(0.5, 0.75, drift) * smoothStep(top, top + 60, down));
  colour = blend([colour[0] + 40 * lit, colour[1] + 50 * lit, colour[2] + 48 * lit], [71, 131, 144], mist);
  // The further slope comes out of the mist little by little.
  let soft = 1.5;
  if (top === far) {
    soft = 34;
  }
  return [colour[0], colour[1], colour[2], 255 * smoothStep(top - 1, top + soft, down)];
}

// One treetop far off, of many small pale sprays, taller than it is wide.
function addPaleTree(pen, random, across, foot, tall, colour) {
  const wide = tall * (0.3 + random() * 0.2);
  drawLine(pen, [[across, foot], [across + (random() - 0.5) * 5, foot - tall * 0.6]], 1.4 + random(), "rgb(" + colour.join(", ") + ")");
  for (let spray = 0; spray < 9; spray += 1) {
    const share = random();
    const reach = wide * (0.35 + 0.65 * Math.sin(Math.PI * (0.2 + 0.7 * share)));
    const lit = 0.96 + 0.13 * share;
    paintSpray(pen, random, [across + (random() - 0.5) * reach * 1.5, foot - tall * (0.25 + 0.72 * share)], [6 + reach * 0.5, 5 + tall * 0.12], 60, 4, [colour[0] * lit, colour[1] * lit, colour[2] * lit], 0.12);
  }
}

// One tree with a flat crown on the far slope, and threads of vine hanging from it.
function addFlatTree(pen, random, across, foot, tall, colour) {
  const ink = "rgb(" + colour.join(", ") + ")";
  const lean = (random() - 0.5) * 12;
  const top = foot - tall;
  for (let stem = 0; stem < 2; stem += 1) {
    const aside = (random() - 0.5) * 16;
    drawLine(pen, [[across + aside * 0.4, foot + 4], [across + aside, foot - tall * 0.5], [across + lean + aside * 2, top + 6]], 1.4 + random() * 2, ink);
  }
  for (let shelf = 0; shelf < 7; shelf += 1) {
    const middle = across + lean + (random() - 0.5) * tall * 1.3;
    const down = top + (random() - 0.4) * tall * 0.32;
    paintSpray(pen, random, [middle, down], [12 + random() * 16, 3 + random() * 4], 70, 4, [colour[0] * 1.06, colour[1] * 1.05, colour[2] * 1.04], 0.14);
    if (random() < 0.7) {
      drawLine(pen, [[middle, down], [middle + (random() - 0.5) * 3, down + 14 + random() * tall * 0.5]], 0.7 + random() * 0.8, ink);
    }
  }
}

// The far slopes and trees, one behind another and nearly one colour.
export function paintFarMist(random, scale, tile) {
  const picture = openPicture(-1100, 60, 2950, 560, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // Pale treetops over the far slope, then darker flat-topped trees on the near one.
  for (let across = -1080; across < 2940; across += 14 + random() * 44) {
    const foot = slopeAt(tile, FAR_SLOPE, across) + 26;
    const tone = random() * 7;
    addPaleTree(pen, random, across, foot, 54 + random() * 46, [82 + tone, 146 + tone, 156 + tone]);
  }
  const step = Math.max(1.1, 1 / scale);
  const mist = pen.createLinearGradient(0, 190, 0, 290);
  mist.addColorStop(0, "rgba(74, 138, 148, 0)");
  mist.addColorStop(1, "rgba(74, 138, 148, 0.7)");
  pen.globalCompositeOperation = "source-atop";
  pen.fillStyle = mist;
  pen.fillRect(-1100, 60, 4050, 500);
  pen.globalCompositeOperation = "source-over";
  layOver(picture, paintSoftly(picture, step, (across, down) => {
    return farSlopeAt(tile, across, down);
  }));
  for (const place of [834, 862, 884, 906, 948, 1010]) {
    addFlatTree(pen, random, place, slopeAt(tile, NEAR_SLOPE, place) + 3, 58 + random() * 26, [56, 113, 125]);
  }
  for (let across = -1060; across < 2900; across += 60 + random() * 90) {
    if (across < 700 || across > 1090) {
      addFlatTree(pen, random, across, slopeAt(tile, NEAR_SLOPE, across), 50 + random() * 40, [58, 115, 127]);
    }
  }
  // Bushes on the near slope, thinner in the mist lower down.
  for (let bush = 0; bush < 130; bush += 1) {
    const across = -1080 + random() * 4000;
    const under = 6 + random() * 70;
    const fade = under / 90;
    paintSpray(pen, random, [across, slopeAt(tile, NEAR_SLOPE, across) + under], [8 + random() * 14, 4 + random() * 7], 40, 3.6, [60 + 11 * fade, 119 + 12 * fade, 128 + 15 * fade], 0.12);
  }
  // The faint green tree at the edge of the ledge.
  for (let spray = 0; spray < 20; spray += 1) {
    paintSpray(pen, random, [924 + random() * 92, 272 + random() * 92], [8 + random() * 14, 4 + random() * 8], 50, 4, [62 + random() * 6, 128 + random() * 8, 132 + random() * 6], 0.12);
  }
  washWithMist(picture, 190, 470, 0.26, 0.66);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The ledge                                                            */
/* ------------------------------------------------------------------ */

// The top of the ledge that hangs over the right bank, its left side by how far down it
// is (cut away under the lip), the top of the blue rocks at its foot, and the top of the
// mossy ground before them.
const LEDGE_TOP = [[700, 540], [905, 510], [912, 470], [940, 440], [975, 420], [982, 298], [1000, 284], [1022, 272], [1060, 264], [1102, 257], [1160, 250], [1210, 236], [1272, 231], [1400, 222], [1600, 190], [1850, 210]];
const LEDGE_SIDE = [[280, 996], [290, 984], [300, 982], [311, 993], [330, 1008], [347, 1018], [364, 1031], [383, 1012], [402, 1000], [414, 976], [428, 956], [444, 936], [472, 910], [500, 880]];
const ROCKS_TOP = [[700, 560], [830, 536], [868, 500], [896, 462], [926, 440], [962, 424], [992, 430], [1020, 450], [1080, 440], [1150, 432], [1214, 420], [1246, 392], [1262, 336], [1286, 284], [1330, 266], [1400, 258], [1850, 250]];
const GROUND_TOP = [[700, 548], [830, 520], [880, 504], [1000, 508], [1080, 526], [1180, 548], [1850, 560]];

// The colour of the ledge and its rocks at a place.
function ledgeAt(tile, crags, across, down) {
  const top = stepBetween(LEDGE_TOP, across) + (noiseAt(tile, across * 1.6, 20) - 0.5) * 12 + (noiseAt(tile, across * 6, 140) - 0.5) * 4;
  // The foot of the rocks is in heaps, each with its own round top.
  const heap = Math.abs(noiseAt(tile, across * 0.8 + 14, 70) - 0.5) * 46;
  const rocks = stepBetween(ROCKS_TOP, across) + heap - 8 + (noiseAt(tile, across * 4.2, 170) - 0.5) * 8;
  const ground = stepBetween(GROUND_TOP, across) + (noiseAt(tile, across * 1.1, 230) - 0.5) * 18;
  if (down < Math.min(top, rocks, ground) - 2) {
    return [40, 92, 102, 0];
  }
  const leaf = leafAt(tile, across, down);
  const patch = noiseAt(tile, across * 1.1 + 70, down * 1.4 + 15);
  if (down > ground) {
    // Wet moss and low grass, lit in patches.
    const under = down - ground;
    const lit = (0.3 + 0.9 * patch + 0.8 * (leaf - 0.5)) * smoothStep(64, 8, under) * smoothStep(1560, 1200, across);
    let colour = blend([10, 40, 40], [48, 124, 100], Math.max(0, lit));
    colour = blend(colour, [104, 156, 166], 0.5 * smoothStep(1080, 850, across));
    let cover = smoothStep(ground, ground + 2, down);
    if (down > rocks + 2) {
      cover = 1;
    }
    return [colour[0], colour[1], colour[2], 255 * cover];
  }
  if (down > rocks) {
    const under = down - rocks;
    const light = layeredLight(tile, crags, across, down, 0.62, [0.5, -0.7], 0.6);
    const shadeShare = 0.7 + 0.3 * smoothStep(1300, 1120, across);
    let colour = rockColour([12, 42, 52], [74, 150, 168], light * shadeShare + 0.12 * smoothStep(20, 0, under));
    // Moss on the top of each heap and in its hollows.
    const green = smoothStep(0.5, 0.64, patch * 0.8 + 0.34 * smoothStep(34, 0, under) + 0.3 * (leaf - 0.5) + 0.2 * (light - 0.5));
    const mossLit = (0.32 + 0.8 * leaf + 0.6 * (light - 0.4)) * shadeShare * (1 - 0.5 * smoothStep(1210, 1280, across));
    colour = blend(colour, [10 + 58 * mossLit, 36 + 128 * mossLit, 36 + 96 * mossLit], green * (1 - 0.8 * smoothStep(1230, 1290, across)));
    // Dark where one heap stands behind the next.
    colour = blend(colour, [8, 32, 38], 0.5 * smoothStep(20, 60, under) * smoothStep(0.55, 0.4, noiseAt(tile, across * 0.8 + 14, 70)));
    colour = blend(colour, [96, 150, 162], 0.06 + 0.5 * smoothStep(1110, 880, across));
    let cover = smoothStep(rocks - 1, rocks + 1.5, down);
    if (across > 1050) {
      cover = 1;
    }
    return [colour[0], colour[1], colour[2], 255 * cover];
  }
  let side = -999;
  if (across < 1100) {
    side = stepBetween(LEDGE_SIDE, down) + (noiseAt(tile, down * 2.4, 130) - 0.5) * 16 + (noiseAt(tile, down * 7, 30) - 0.5) * 5;
    if (across < side - 2) {
      return [40, 92, 102, 0];
    }
  }
  // The ledge itself: layers of wet stone, lit along its lip and black where it is cut away.
  const under = down - top;
  const light = layeredLight(tile, crags, across + 60, down, 1.05, [0.16, 0.5], 0.62);
  const lip = smoothStep(26, 0, under) * smoothStep(1280, 1080, across);
  const hollow = smoothStep(40, 8, down - 306) * smoothStep(292, 312, down) * smoothStep(1100, 1010, across);
  const lit = Math.max(0, light * (0.62 + 0.5 * lip) + 0.24 * lip * (0.4 + leaf) - 0.4 * hollow - 0.1 * smoothStep(20, 90, under));
  // Wet cracks and pale chips keep the shaded side from looking flat.
  const chips = layeredLight(tile, crags, across * 1.3 + 400, down * 1.2 + 90, 0.5, [0.35, -0.2], 0.9) - 0.5;
  let colour = rockColour([7, 22, 29], [60, 112, 126], Math.max(0, Math.min(1, lit + 0.4 * chips)));
  const green = smoothStep(0.52, 0.68, patch * 0.7 + 0.42 * smoothStep(9, 0, under) + 0.3 * (leaf - 0.5));
  colour = blend(colour, [18 + 34 * leaf, 56 + 62 * leaf, 60 + 60 * leaf], green * 0.6);
  // Mist drifts before it, thicker toward its foot and its open end.
  const drift = noiseAt(tile, across * 0.3 + 33, down * 0.6 + 77);
  const mist = 0.2 + 0.3 * smoothStep(340, 450, down) + 0.2 * smoothStep(1120, 970, across) + 0.24 * (drift - 0.5);
  colour = blend(colour, [92, 148, 160], mist * 0.8);
  return [colour[0], colour[1], colour[2], 255 * smoothStep(top - 1, top + 1.5, down) * smoothStep(side - 1.5, side + 1.5, across)];
}

/* ------------------------------------------------------------------ */
/* The thin trees                                                       */
/* ------------------------------------------------------------------ */

const PALE_WOOD = Object.assign({}, BARK, { wood: [[10, 36, 38], [92, 160, 152]], moss: [[10, 40, 36], [56, 140, 106]], mossy: 0.22, grooves: 0.8, rough: 0.5, shadow: 0 });
const DARK_WOOD = Object.assign({}, PALE_WOOD, { haze: [30, 78, 84], hazeShare: 0.24 });

// The trunks and boughs, back to front: [path, how brightly it is lit, what it is made of].
const TREES = [
  [[[1262, 430, 15], [1276, 320, 12], [1262, 220, 11], [1290, 120, 9], [1280, 0, 7], [1300, -160, 5], [1310, -240, 2]], 0.44, DARK_WOOD],
  [[[1274, 300, 9], [1330, 210, 8], [1352, 120, 6], [1400, 40, 5], [1420, -40, 2]], 0.44, DARK_WOOD],
  [[[1264, 220, 6], [1216, 150, 5], [1200, 80, 4], [1164, 20, 2]], 0.44, DARK_WOOD],
  [[[1290, 120, 6], [1340, 60, 5], [1356, -10, 4], [1400, -90, 2]], 0.44, DARK_WOOD],
  [[[1352, 120, 5], [1420, 96, 4], [1470, 40, 2]], 0.44, DARK_WOOD],
  // The dark one that forks twice.
  [[[1160, 420, 12], [1172, 372, 11], [1180, 333, 11], [1166, 290, 9], [1150, 250, 7], [1128, 196, 5], [1118, 130, 4], [1096, 70, 2]], 0.6, DARK_WOOD],
  [[[1178, 342, 8], [1204, 300, 8], [1212, 262, 7], [1234, 212, 6], [1244, 140, 5], [1262, 90, 4], [1256, 30, 2]], 0.62, DARK_WOOD],
  [[[1150, 250, 5], [1156, 210, 4], [1170, 160, 4], [1160, 100, 2]], 0.55, DARK_WOOD],
  [[[1212, 262, 5], [1200, 216, 4], [1190, 170, 3], [1206, 110, 2]], 0.55, DARK_WOOD],
  // The pale one that leans out over the channel.
  [[[1164, 452, 15], [1158, 426, 12], [1148, 396, 10], [1128, 330, 10], [1108, 292, 9], [1078, 264, 8], [1056, 222, 7], [1018, 184, 5], [980, 164, 4], [940, 142, 2]], 1.1, PALE_WOOD],
  [[[1106, 292, 5], [1086, 252, 4], [1074, 206, 4], [1060, 150, 3], [1052, 110, 2]], 0.9, PALE_WOOD],
  [[[1040, 204, 4], [1010, 200, 3], [964, 190, 2]], 0.9, PALE_WOOD],
];

// Dark crowns behind: the crown, and the bough its twigs grow from.
const DARK_CROWNS = [
  [[1420, -40, 150, 70], [1410, 20]], [[1330, -180, 200, 60], [1304, -170]], [[1250, -70, 170, 54], [1290, -60]], [[1300, 14, 120, 56], [1284, 40]],
  [[1380, 84, 92, 46], [1352, 120]], [[1190, 28, 96, 44], [1160, 100]], [[1040, 46, 60, 28], [1096, 70]], [[1000, 92, 50, 30], [1060, 120]], [[1092, 92, 66, 46], [1118, 130]],
  [[1130, 158, 62, 36], [1128, 190]], [[1216, 128, 66, 48], [1240, 150]], [[1184, 190, 34, 26], [1194, 190]], [[1600, 60, 190, 90], [1500, 60]], [[1700, -160, 200, 120], [1600, -100]],
];
// The crowns that catch the light, on the tree that leans out.
const LIT_CROWNS = [
  [[1030, 172, 34, 30], [1050, 214]], [[1052, 208, 16, 28], [1056, 222]], [[984, 168, 44, 22], [1000, 176]], [[938, 158, 46, 26], [960, 156]], [[884, 164, 26, 16], [930, 144]],
  [[906, 118, 46, 32], [940, 142]], [[946, 112, 38, 28], [956, 146]], [[880, 92, 22, 14], [910, 124]], [[976, 136, 30, 18], [984, 162]],
];

// The dark ledge, the blue rocks under it, and the bare forked trees with their ragged
// crowns and hanging vines. What stands further right is hidden by the great root tree.
export function paintLedge(random, scale, tile) {
  const picture = openPicture(690, -400, 1850, 580, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // The wood behind the ledge, a soft dark mass with a few trunks in it.
  for (const spot of [[1400, 150, 330, 210], [1260, 180, 190, 100], [1620, 60, 420, 420]]) {
    layOver(picture, paintSoftly(picture, 12, (across, down) => {
      return [52, 104, 112, 255 * 0.72 * Math.min(1, 1.6 * spotShare(spot, across, down))];
    }));
  }
  for (let spray = 0; spray < 120; spray += 1) {
    const across = 1120 + random() * 700;
    paintSpray(pen, random, [across, 236 - random() * 150 * smoothStep(1100, 1400, across)], [12 + random() * 26, 6 + random() * 12], 50, 4.6, [52 + random() * 8, 106 + random() * 10, 112 + random() * 10], 0.22);
  }
  for (let trunk = 0; trunk < 16; trunk += 1) {
    const across = 1130 + random() * 520;
    drawLine(pen, [[across, 256], [across + (random() - 0.5) * 9, 200], [across + (random() - 0.5) * 16, 130 + random() * 50]], 1 + random() * 3, "rgba(24, 68, 76, 0.7)");
  }
  // Only as much of the picture as has rock in it.
  const stone = openPicture(690, 160, 1850, 580, scale);
  const crags = makeCragTile(random);
  layOver(stone, paintSoftly(stone, Math.max(0.9, 0.9 / scale), (across, down) => {
    return ledgeAt(tile, crags, across, down);
  }));
  pen.drawImage(stone.canvas, stone.left, stone.top, stone.right - stone.left, stone.bottom - stone.top);
  // Bushes along the ledge's back.
  for (let bush = 0; bush < 60; bush += 1) {
    const across = 1010 + Math.pow(random(), 0.6) * 700;
    paintSpray(pen, random, [across, stepBetween(LEDGE_TOP, across) - random() * 6], [5 + random() * 13, 3 + random() * 6], 36, 3.8, [36, 94, 94]);
  }

  for (const crown of DARK_CROWNS.slice(0, 9)) {
    paintCrown(pen, random, crown[0], crown[1], [24, 72, 72], 0.8);
  }
  const surface = openSurface(picture, scale);
  for (const tree of TREES) {
    addRoot(surface, tile, tree[0], tree[1], tree[2]);
  }
  closeSurface(picture, surface);
  for (const crown of DARK_CROWNS.slice(9)) {
    paintCrown(pen, random, crown[0], crown[1], [22, 70, 70], 0.8);
  }
  for (const crown of LIT_CROWNS) {
    paintCrown(pen, random, crown[0], crown[1], [48, 142, 108], 0.95);
  }
  for (const vine of [[910, 172, 116, 6], [921, 178, 128, 5], [899, 166, 60, 3], [956, 186, 96, 4], [968, 184, 50, 2.4], [994, 192, 88, 3], [1012, 190, 100, 1.8], [1022, 200, 60, 1.6], [1058, 230, 30, 3]]) {
    paintVine(pen, random, [vine[0], vine[1]], vine[2], [44, 124, 106], vine[3]);
  }
  for (const vine of [[1096, -300, 482, 11], [1106, -40, 140, 3], [1112, 150, 110, 3], [1222, 60, 100, 4], [1204, -60, 210, 5], [1247, -200, 480, 9], [1300, 40, 130, 4], [1356, 100, 130, 5], [1424, 0, 220, 6], [1660, 120, 190, 5]]) {
    paintVine(pen, random, [vine[0], vine[1]], vine[2], [30, 88, 84], vine[3]);
  }

  // Broad leaves and ferns among the rocks, fainter up the channel.
  for (let plant = 0; plant < 30; plant += 1) {
    const across = 850 + random() * 560;
    const foot = Math.max(stepBetween(ROCKS_TOP, across) + 10, stepBetween(GROUND_TOP, across) - 60) + random() * 80;
    const near = smoothStep(860, 1120, across);
    const colour = [46 - 14 * near, 112 - 8 * near + random() * 20, 108 - 30 * near];
    if (random() < 0.24) {
      paintRosette(pen, random, [across, foot], 10 + 12 * near + random() * 14, 5, [-1.4, 1.4], colour);
    } else {
      paintBlades(pen, random, [across, foot], 14 + 12 * near + random() * 18, 9, [-1.4, 1.4], colour);
    }
  }
  for (const plant of [[1236, 392, 44, [30, 98, 78]], [1262, 344, 36, [30, 92, 78]], [1206, 424, 44, [40, 108, 82]]]) {
    paintRosette(pen, random, [plant[0], plant[1]], plant[2], 6, [-1.3, 1.4], plant[3]);
  }
  paintRosette(pen, random, [966, 432], 36, 5, [-1.5, 0.6], [18, 56, 60]);
  // Moss and ferns round the feet of the thin trees.
  for (let tuft = 0; tuft < 26; tuft += 1) {
    paintBlades(pen, random, [1140 + random() * 60, 446 + random() * 16], 8 + random() * 18, 6, [-1.3, 1.3], [26 + random() * 16, 84 + random() * 34, 78 + random() * 16]);
  }
  // Grass along the water's edge.
  for (let tuft = 0; tuft < 150; tuft += 1) {
    const across = 840 + random() * 520;
    paintBlades(pen, random, [across, 540 + random() * 40], 8 + random() * 16, 5, [-0.7, 0.7], [16 + random() * 14, 60 + random() * 34, 58 + random() * 24]);
  }
  // The great ribbed leaves on their stalks.
  pen.lineCap = "round";
  drawLine(pen, [[1172, 606], [1164, 566], [1148, 534], [1124, 480]], 3.6, "#174a40");
  drawLine(pen, [[1171, 606], [1163, 566], [1147, 534]], 1, "#3f8268");
  drawLine(pen, [[1112, 590], [1104, 560], [1088, 524], [1078, 508]], 2.4, "#123c3a");
  paintGreatLeaf(pen, random, [1108, 456], [1166, 518], 33, [42, 124, 82]);
  paintGreatLeaf(pen, random, [1078, 510], [1066, 480], 12, [18, 58, 52]);
  paintGreatLeaf(pen, random, [1082, 546], [1140, 552], 12, [34, 104, 78]);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

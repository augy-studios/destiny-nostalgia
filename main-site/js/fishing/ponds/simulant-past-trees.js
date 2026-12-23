// Fishing: the flat-topped trees and the wild plants painted for the Simulant Past (see
// ponds/simulant-past.js).
//
// Everything is in the places of the drawing described in simulant-past-sky.js.

import { drawLine, fillShape } from "../scene-paintings.js";
import { blend, inkOf } from "./simulant-past-sky.js";

// What a tree is painted in, near to: the dark ribbed underside of its plates, the light
// on them, the pink fringe on top, and the two sides of its trunk.
const UNDERSIDE = [116, 34, 48];
const RIB = [176, 74, 84];
const FRINGE = [198, 98, 134];
const FRINGE_LIGHT = [240, 176, 192];
const BARK_DARK = [76, 56, 78];
const BARK_LIGHT = [148, 88, 86];

// A tapering limb through `points`, `from` wide at its foot and `to` at its end, in the
// shade on its right side.
function addLimb(pen, points, from, to, light, dark) {
  const left = [];
  const right = [];
  const steps = 14;
  for (let step = 0; step <= steps; step += 1) {
    const place = (step / steps) * (points.length - 1);
    const index = Math.min(points.length - 2, Math.floor(place));
    const share = place - index;
    const before = points[Math.max(0, index - 1)];
    const start = points[index];
    const end = points[index + 1];
    const after = points[Math.min(points.length - 1, index + 2)];
    const middle = [0, 1].map((axis) => {
      // A smooth curve through the points.
      const bend = 2 * start[axis] + (end[axis] - before[axis]) * share + (2 * before[axis] - 5 * start[axis] + 4 * end[axis] - after[axis]) * share * share;
      return 0.5 * (bend + (3 * start[axis] - before[axis] - 3 * end[axis] + after[axis]) * share * share * share);
    });
    const half = (from + (to - from) * Math.pow(step / steps, 0.7)) / 2;
    const alongX = end[0] - start[0];
    const alongY = end[1] - start[1];
    const long = Math.max(0.001, Math.hypot(alongX, alongY));
    left.push([middle[0] + (alongY / long) * half, middle[1] - (alongX / long) * half]);
    right.push([middle[0] - (alongY / long) * half, middle[1] + (alongX / long) * half]);
  }
  fillShape(pen, left.concat(right.slice().reverse()), inkOf(dark, 1));
  // Its lit side.
  const inner = left.map((point, index) => {
    return [point[0] + (right[index][0] - point[0]) * 0.42, point[1] + (right[index][1] - point[1]) * 0.42];
  });
  fillShape(pen, left.concat(inner.slice().reverse()), inkOf(light, 0.85));
  // Between the two, so that it looks round.
  const outer = left.map((point, index) => {
    return [point[0] + (right[index][0] - point[0]) * 0.66, point[1] + (right[index][1] - point[1]) * 0.66];
  });
  fillShape(pen, inner.concat(outer.reverse()), inkOf(blend(light, dark, 0.55), 0.85));
}

// One plate of a tree, seen from below: a wide flat fungus of ribs and holes with a
// ragged pink fringe on top. `plate` holds its `middle` across, how far down its rim is
// (`high`), how far it reaches each way (`half`), how deep its belly hangs (`thick`), how
// it leans (`lean`, points down per point across), and `root`, where its ribs meet.
function addPlate(pen, random, plate, tint) {
  const { middle, high, half, thick, lean, root } = plate;
  const rim = [];
  const belly = [];
  const steps = Math.max(12, Math.round(half / 4));
  for (let step = 0; step <= steps; step += 1) {
    const share = (step / steps) * 2 - 1;
    const across = middle + share * half;
    const level = high + share * half * lean;
    rim.push([across, level - (1 - share * share) * thick * 0.28 - random() * 2.2]);
    belly.push([across, level + Math.pow(1 - share * share, 0.6) * thick * (0.9 + random() * 0.5) + 1.5]);
  }
  const outline = rim.concat(belly.slice().reverse());
  pen.save();
  const shade = pen.createLinearGradient(0, high - thick * 0.3, 0, high + thick);
  shade.addColorStop(0, inkOf(tint(blend(UNDERSIDE, RIB, 0.55)), 1));
  shade.addColorStop(0.5, inkOf(tint(UNDERSIDE), 1));
  shade.addColorStop(1, inkOf(tint(blend(UNDERSIDE, [58, 20, 38], 0.5)), 1));
  fillShape(pen, outline, shade);
  pen.clip();
  // Ribs run out from the branch to the rim, with rings of them across.
  for (let rib = 0; rib < half * 0.55; rib += 1) {
    const share = random() * 2 - 1;
    const end = [middle + share * half, high + share * half * lean - thick * 0.2];
    const bend = [root[0] + (end[0] - root[0]) * 0.55, high + thick * (0.5 + random() * 0.4)];
    let colour = RIB;
    if (random() < 0.4) {
      colour = [70, 20, 36];
    }
    drawLine(pen, [root, bend, end], 0.6 + random() * 1.5, inkOf(tint(colour), 0.55 + random() * 0.4));
  }
  for (let ring = 1; ring < 4; ring += 1) {
    const reach = half * (0.3 + ring * 0.19);
    drawLine(pen, [[middle - reach, high + thick * 0.12], [middle - reach * 0.4, high + thick * (0.3 + ring * 0.08)], [middle + reach * 0.4, high + thick * (0.3 + ring * 0.08)], [middle + reach, high + thick * 0.12]], 1.1, inkOf(tint([84, 24, 40]), 0.7));
  }
  // Holes, where the sky shows through.
  for (let hole = 0; hole < half / 9; hole += 1) {
    const share = (random() * 2 - 1) * 0.8;
    pen.fillStyle = inkOf(tint([232, 176, 184]), 0.6);
    pen.beginPath();
    pen.ellipse(middle + share * half, high + thick * (0.05 + random() * 0.42), 1.5 + random() * half * 0.05, 0.6 + random() * 1.4, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.restore();
  // The fringe: short soft tufts all along the rim, longer on top.
  const size = Math.max(1.6, Math.min(5, half * 0.042));
  for (let tuft = 0; tuft < half * 8; tuft += 1) {
    const share = random() * 2 - 1;
    const across = middle + share * half * 1.01;
    // In clumps: some bits of the rim stand higher than others.
    const clump = Math.sin(across * 0.31 + high) * Math.sin(across * 0.127 + 2 * high);
    const level = high + share * half * lean - (1 - share * share) * thick * 0.28 * random() - clump * size * 0.5;
    let colour = blend(FRINGE, UNDERSIDE, random() * 0.5);
    if (random() < 0.36) {
      colour = blend(FRINGE, FRINGE_LIGHT, random());
    }
    const tall = size * (0.5 + random() * 1.1);
    drawLine(pen, [[across, level + random() * 2.6], [across + (random() - 0.5) * size * 1.3, level - tall]], 0.7 + size * 0.16, inkOf(tint(colour), 0.9));
  }
}

// Dark threads hanging under a plate.
function addVines(pen, random, plate, count, tint) {
  const { middle, high, half, thick } = plate;
  for (let vine = 0; vine < count; vine += 1) {
    const share = (random() * 2 - 1) * 0.86;
    let across = middle + share * half;
    const from = high + thick * 0.5 * (1 - share * share);
    const long = 6 + random() * random() * half * 0.34;
    for (let bead = 0; bead < long; bead += 1.9) {
      pen.fillStyle = inkOf(tint([92, 46, 62]), 0.9 - (bead / long) * 0.55);
      pen.fillRect(across - 0.6, from + bead, 0.9 + random() * 1.5, 1.9);
      across += (random() - 0.5) * 0.7;
    }
  }
}

// One tree: `limbs` ([points, how wide at its foot, how wide at its end]), `plates`
// from the back to the front, and `haze` (0 to 1): how far it has faded into `air`.
function addTree(pen, random, tree) {
  const { limbs, plates, haze, air } = tree;
  const tint = (colour) => {
    return blend(colour, air, haze);
  };
  pen.lineCap = "round";
  pen.lineJoin = "round";
  const behind = plates.slice(0, Math.floor(plates.length / 2));
  const before = plates.slice(behind.length);
  for (const plate of behind) {
    addPlate(pen, random, plate, tint);
    addVines(pen, random, plate, plate.half * 0.14, tint);
  }
  for (const limb of limbs) {
    addLimb(pen, limb[0], limb[1], limb[2], tint(BARK_LIGHT), tint(BARK_DARK));
  }
  // The sand drifts up against its foot.
  const foot = limbs[0][0][0];
  const wide = limbs[0][1];
  for (let grain = 0; grain < 40; grain += 1) {
    pen.fillStyle = inkOf(tint(blend([176, 128, 96], [240, 192, 132], random())), 0.8);
    pen.beginPath();
    pen.ellipse(foot[0] + (random() - 0.5) * wide * 1.7, foot[1] + 1 + random() * 3, wide * 0.16, 1 + random() * 2.4, 0, 0, Math.PI * 2);
    pen.fill();
  }
  for (const plate of before) {
    addPlate(pen, random, plate, tint);
    addVines(pen, random, plate, plate.half * 0.2, tint);
  }
}

// The trees of the real view, and a few more of the same kind for a wide window.
const TREES = [
  // Far off, under the great cylinder and behind the one straight ahead.
  { haze: 0.62, air: [206, 186, 220], limbs: [[[[262, 592], [268, 572], [250, 554], [238, 546]], 9, 4], [[[264, 580], [290, 562], [310, 552]], 6, 3], [[[266, 574], [272, 556], [276, 548]], 5, 3]],
    plates: [{ middle: 268, high: 548, half: 52, thick: 9, lean: 0.02, root: [266, 562] }, { middle: 352, high: 544, half: 70, thick: 10, lean: -0.03, root: [340, 560] }] },
  { haze: 0.44, air: [230, 178, 196], limbs: [[[[566, 634], [556, 598], [530, 566], [484, 546], [452, 536]], 19, 6], [[[540, 574], [528, 540], [520, 506]], 9, 5], [[[556, 598], [590, 560], [650, 534], [690, 528]], 8, 3], [[[500, 552], [478, 524], [470, 500]], 7, 4]],
    plates: [{ middle: 690, high: 526, half: 38, thick: 6, lean: 0, root: [668, 532] }, { middle: 486, high: 524, half: 48, thick: 11, lean: 0.03, root: [490, 540] }, { middle: 502, high: 484, half: 78, thick: 22, lean: 0.02, root: [512, 512] }] },
  // The one with many stems, behind the fat one.
  { haze: 0.3, air: [226, 182, 188], limbs: [[[[990, 642], [992, 618], [976, 596], [958, 584]], 15, 4], [[[994, 622], [1022, 602], [1056, 580], [1076, 556]], 11, 5], [[[992, 616], [1004, 592], [1012, 574]], 7, 3], [[[1040, 592], [1064, 586], [1084, 572]], 5, 3]],
    plates: [{ middle: 1022, high: 584, half: 40, thick: 7, lean: 0, root: [1010, 592] }, { middle: 986, high: 568, half: 42, thick: 8, lean: 0.02, root: [990, 580] }, { middle: 1090, high: 549, half: 84, thick: 13, lean: -0.03, root: [1074, 562] }] },
  // The fat one, in front of the sun.
  { haze: 0.12, air: [240, 190, 170], limbs: [[[[926, 640], [926, 600], [930, 560], [936, 528]], 82, 58], [[[930, 566], [896, 548], [866, 538]], 28, 9], [[[934, 560], [980, 536], [1024, 516]], 34, 12], [[[930, 552], [916, 528], [900, 514]], 36, 18]],
    plates: [{ middle: 886, high: 545, half: 62, thick: 13, lean: -0.02, root: [912, 552] }, { middle: 944, high: 508, half: 146, thick: 29, lean: -0.012, root: [938, 536] }] },
  // The great one on the right.
  { haze: 0.14, air: [214, 176, 190], limbs: [[[[1328, 668], [1330, 636], [1336, 604]], 46, 40], [[[1334, 616], [1300, 580], [1268, 548], [1240, 516]], 23, 8], [[[1338, 612], [1326, 572], [1312, 530], [1300, 496]], 17, 8], [[[1340, 610], [1366, 574], [1392, 536], [1410, 506]], 20, 9], [[[1344, 612], [1410, 586], [1466, 546], [1486, 500], [1492, 474]], 21, 9], [[[1382, 552], [1420, 540], [1450, 534]], 8, 4], [[[1268, 548], [1232, 528], [1190, 514]], 8, 4]],
    plates: [{ middle: 1434, high: 527, half: 78, thick: 18, lean: 0.02, root: [1412, 544] }, { middle: 1222, high: 504, half: 92, thick: 19, lean: 0.03, root: [1250, 524] }, { middle: 1212, high: 456, half: 102, thick: 23, lean: 0.01, root: [1262, 490] }, { middle: 1356, high: 487, half: 150, thick: 32, lean: -0.05, root: [1350, 524] }, { middle: 1532, high: 463, half: 126, thick: 17, lean: -0.012, root: [1490, 490] }] },
  // More of them, further to the sides.
  { haze: 0.34, air: [206, 184, 214], limbs: [[[[1946, 640], [1950, 616], [1942, 592], [1916, 572]], 21, 7], [[[1948, 610], [1980, 582], [2010, 562]], 14, 6], [[[1946, 600], [1954, 570], [1958, 552]], 11, 6]],
    plates: [{ middle: 1904, high: 564, half: 52, thick: 11, lean: 0.02, root: [1922, 576] }, { middle: 2032, high: 556, half: 60, thick: 11, lean: -0.02, root: [2008, 568] }, { middle: 1962, high: 542, half: 80, thick: 17, lean: 0, root: [1956, 562] }] },
  { haze: 0.2, air: [196, 180, 216], limbs: [[[[2450, 676], [2452, 630], [2446, 590]], 54, 40], [[[2448, 610], [2500, 570], [2552, 540]], 26, 9], [[[2446, 606], [2400, 566], [2360, 540]], 24, 9]],
    plates: [{ middle: 2560, high: 540, half: 96, thick: 18, lean: -0.02, root: [2536, 556] }, { middle: 2430, high: 506, half: 170, thick: 32, lean: 0.015, root: [2446, 566] }] },
  { haze: 0.36, air: [198, 182, 218], limbs: [[[[-300, 650], [-304, 620], [-320, 590], [-350, 566]], 22, 8], [[[-306, 616], [-276, 584], [-246, 562]], 15, 6]],
    plates: [{ middle: -372, high: 558, half: 66, thick: 13, lean: 0.02, root: [-346, 572] }, { middle: -238, high: 550, half: 72, thick: 13, lean: -0.02, root: [-250, 566] }, { middle: -308, high: 528, half: 88, thick: 17, lean: 0, root: [-306, 560] }] },
  { haze: 0.16, air: [186, 172, 212], limbs: [[[[-880, 690], [-876, 640], [-884, 588]], 58, 44], [[[-880, 610], [-940, 566], [-990, 536]], 28, 10], [[[-880, 604], [-820, 560], [-776, 530]], 26, 10]],
    plates: [{ middle: -1000, high: 536, half: 104, thick: 19, lean: 0.02, root: [-970, 554] }, { middle: -870, high: 494, half: 190, thick: 34, lean: -0.01, root: [-882, 560] }] },
];

// Every tree of the view.
export function addTrees(pen, random) {
  for (const tree of TREES) {
    addTree(pen, random, tree);
  }
}

/* ------------------------------------------------------------------ */
/* Wild plants                                                          */
/* ------------------------------------------------------------------ */

// One pink flower spike, `tall` points high from its foot.
export function addSpike(pen, random, across, foot, tall, shade) {
  const lean = (random() - 0.5) * tall * 0.22;
  const pink = blend([208, 72, 118], [150, 62, 128], shade);
  drawLine(pen, [[across, foot], [across + lean * 0.4, foot - tall * 0.4]], Math.max(0.6, tall * 0.035), inkOf([126, 110, 60], 1));
  for (let bud = 0; bud < 16; bud += 1) {
    const share = 0.26 + (bud / 16) * 0.74;
    const wide = tall * 0.085 * (1.12 - share * 0.86);
    const colour = blend(pink, [250, 164, 190], random() * 0.6 * (1 - shade * 0.6));
    pen.fillStyle = inkOf(colour, 1);
    pen.beginPath();
    pen.ellipse(across + lean * share + (random() - 0.5) * wide * 0.9, foot - tall * share, wide * (0.6 + random() * 0.5), tall * 0.036, random() - 0.5, 0, Math.PI * 2);
    pen.fill();
  }
}

// One dry stalk with a round seed head.
export function addStalk(pen, random, across, foot, tall) {
  const lean = (random() - 0.5) * tall * 0.12;
  drawLine(pen, [[across, foot], [across + lean * 0.3, foot - tall * 0.5], [across + lean, foot - tall]], Math.max(0.7, tall * 0.026), "rgba(84, 56, 50, 1)");
  pen.fillStyle = "rgba(150, 118, 100, 1)";
  pen.beginPath();
  pen.ellipse(across + lean, foot - tall, tall * 0.062, tall * 0.07, 0, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "rgba(226, 196, 168, 0.9)";
  pen.beginPath();
  pen.ellipse(across + lean - tall * 0.018, foot - tall * 1.016, tall * 0.03, tall * 0.036, 0, 0, Math.PI * 2);
  pen.fill();
}

// A clump of stiff red-bronze reeds, all leaning one way (`lean`, points across per point
// up).
export function addReeds(pen, random, across, foot, tall, lean) {
  for (let reed = 0; reed < 26; reed += 1) {
    const from = across + (random() - 0.5) * tall * 1.3;
    const long = tall * (0.5 + random() * 0.6);
    const colour = blend([156, 84, 56], [226, 150, 104], random());
    drawLine(pen, [[from, foot + random() * tall * 0.08], [from + lean * long * (0.8 + random() * 0.4), foot - long]], Math.max(0.6, tall * 0.018), inkOf(colour, 0.95));
  }
}

// A tuft of golden grass.
export function addTuft(pen, random, across, foot, tall) {
  for (let blade = 0; blade < 9; blade += 1) {
    const from = across + (random() - 0.5) * tall * 0.8;
    const long = tall * (0.45 + random() * 0.7);
    const bend = (random() - 0.4) * long * 0.9;
    const colour = blend([176, 120, 44], [248, 206, 110], random());
    drawLine(pen, [[from, foot], [from + bend * 0.3, foot - long * 0.7], [from + bend, foot - long]], Math.max(0.6, tall * 0.05), inkOf(colour, 0.95));
  }
}

// Fishing: the rock of the Gardens of Esila (see ponds/gardens-of-esila.js): the stack that
// stands in the cloud, the dark cliff with its waterfall, and the mossy boulders.
//
// Everything is in the places of the drawing described in gardens-of-esila-sky.js.

import { blend, inkOf, layeredLight } from "../scene-cave.js";
import { drawLine, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { leafAt, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { DARK_LEAVES, GOLD_LEAVES, OLIVE_LEAVES, RUST_LEAVES, addGrassTuft, addPad, addStrand, addTree, growTree, shadesOf } from "./gardens-of-esila-plants.js";
import { addGlow } from "./sunken-lair-things.js";

// Moss in the shade and in the light.
const MOSS = { shade: [34, 22, 13], light: [168, 120, 44] };
const GRASS = { shade: [62, 44, 16], light: [196, 150, 70] };

// A number from 0 to 1 that is always the same for the same two whole numbers.
function chanceOf(one, other) {
  const mixed = Math.sin(one * 127.1 + other * 311.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}

// How lit the rock is by the great blocks it is broken into, about -0.6 to 0.5: each block
// has a tone of its own, a light upper ledge and shade under it, and dark gaps lie between
// them. `wide` and `tall` are the size of a block (points).
function blocksAt(tile, across, down, wide, tall) {
  const bend = (noiseAt(tile, across * 0.5 + 60, down * 0.5 + 9) - 0.5) * 0.9;
  const fray = (noiseAt(tile, across * 2.1 + 30, down * 2.1) - 0.5) * 0.24;
  const column = across / wide + bend + fray;
  const row = down / tall + bend * 0.6 - fray + across * 0.0016;
  const left = Math.floor(column);
  const top = Math.floor(row);
  let nearest = 9;
  let next = 9;
  let tone = 0;
  let over = 0;
  for (let step = 0; step < 9; step += 1) {
    const cellColumn = left + (step % 3) - 1;
    const cellRow = top + Math.floor(step / 3) - 1;
    const aside = column - cellColumn - 0.12 - 0.76 * chanceOf(cellColumn, cellRow);
    const under = row - cellRow - 0.12 - 0.76 * chanceOf(cellRow + 57, cellColumn);
    // Squarer than round, as split rock is.
    const far = Math.max(Math.abs(aside), Math.abs(under)) * 0.72 + Math.hypot(aside, under) * 0.36;
    if (far < nearest) {
      next = nearest;
      nearest = far;
      const chance = chanceOf(cellColumn + 13, cellRow + 91);
      tone = chance - 0.5 + aside * (chance - 0.5) * 1.1;
      over = under;
    } else if (far < next) {
      next = far;
    }
  }
  // The gaps open and close, so that some blocks run together.
  const open = smoothStep(0.4, 0.62, noiseAt(tile, across * 0.7 + 180, down * 0.8 + 70));
  const gap = next - nearest;
  return tone * 0.62 - 0.36 * over + 0.2 * smoothStep(-0.24, -0.46, over) - (0.1 + 0.62 * open) * smoothStep(0.03 + 0.1 * open, 0.01, gap);
}

// How split a tall cliff is at a place: columns of great upright blocks, about `wide` by
// `tall` points, each with one face toward the light and one turned away from it. `sunSide` is
// the side the light is on. Returns [how lit it is, 0 to 1; how much of a lit rim it has].
function splitAt(tile, across, down, wide, tall, sunSide) {
  const sway = (noiseAt(tile, down * 0.34 + 40, across * 0.12) - 0.5) * 0.62 + (noiseAt(tile, across * 0.6 + 90, down * 0.6) - 0.5) * 0.2;
  const fray = (noiseAt(tile, across * 2.3, down * 1.4 + 70) - 0.5) * 0.09;
  // Counted from the side the light is on.
  let place = (across / wide) * -sunSide + sway + fray;
  // Columns differ in how wide they are.
  place += 0.27 * Math.sin(place * 2.3 + 1.1);
  const column = Math.floor(place);
  const along = place - column;
  const stagger = chanceOf(column, 7) * 3;
  const slope = (chanceOf(column, 3) - 0.5) * 0.5;
  const high = down / (tall * (0.62 + 0.76 * chanceOf(column, 21))) + stagger + slope * along + fray * 1.2;
  const row = Math.floor(high);
  const under = high - row;
  const chance = chanceOf(column + 31, row + 11);
  const other = chanceOf(row + 5, column + 77);
  const corner = 0.24 + 0.56 * other + (under - 0.5) * (chance - 0.5) * 0.5;
  const turned = smoothStep(corner - 0.022, corner + 0.022, along);
  let lit = (0.5 + 0.34 * chance) * (1 - turned) + (0.1 + 0.2 * other) * turned;
  // Each face is lighter toward its top, and some blocks lie deeper in the shade.
  lit *= (1.2 - 0.56 * under) * (0.56 + 0.44 * smoothStep(0.2, 0.6, chanceOf(row + 3, column + 9)));
  // A lit ledge on top, and the shade of the block above.
  const ledge = smoothStep(0.07, 0.035, under);
  lit += 0.24 * ledge * (0.4 + 0.6 * (1 - turned)) - 0.3 * smoothStep(0.93, 1, under);
  // Deep black clefts, wide here and closed there.
  const open = smoothStep(0.38, 0.62, noiseAt(tile, down * 0.5 + column * 40, 160));
  const cleft = Math.min(along, 1 - along);
  lit *= 1 - (0.35 + 0.65 * open) * smoothStep(0.024 + 0.06 * open, 0.008, cleft);
  // A thinner dark crack between one block and the next below.
  lit *= 1 - 0.8 * smoothStep(0.02 + 0.02 * other, 0.006, 1 - under);
  const broken = smoothStep(0.5, 0.66, noiseAt(tile, across * 1.1 + 30, down * 0.9 + 12));
  const edge = smoothStep(0.05, 0.075, along) * smoothStep(0.105, 0.08, along) + 0.8 * smoothStep(0.03, 0.012, Math.abs(under - 0.03)) * (1 - turned * 0.6);
  return [lit, Math.min(1, edge) * broken];
}

// Paints one mass of rock. `rock` holds:
//   top          its top edge, rows of [across, down]
//   left, right  its ends, and `foot`, how far down it goes
//   blocks       [wide, tall] of the blocks it is broken into (points)
//   broken       how strongly those show (0 to 1)
//   shade, light its colours, and `sunSide`, the side the light is on (1 right, -1 left)
//   moss         how far down (points) moss reaches from its top; `mossLit` how bright it is
//   grain        how much fine grain it has; 1 if left out
//   isSplit      true for a cliff of tall split blocks (see splitAt())
//   glow         [across, down, reach]: where the light falls from, dimmer beyond, if any
//   wet          how high (points) a dark wet band stands over its uneven foot, if any
//   rough        how ragged its outline is (points)
//   fall         how much darker it gets toward its foot (0 to 1)
//   air, airAt   the colour of the haze before it, and airAt(across, down), how much of it
export function addRock(picture, tile, crags, step, rock) {
  const { top, left, right, foot, blocks, broken, shade, light, sunSide, moss, mossLit, rough, fall, air, airAt, grain = 1, isSplit = false, glow, wet = 0 } = rock;
  let highest = foot;
  for (const row of top) {
    highest = Math.min(highest, row[1]);
  }
  const area = { left: left - rough, top: highest - rough * 1.4 - 2, right: right + rough, bottom: foot };
  // The top edge and its slope, worked out once for each column.
  const columns = Math.ceil((area.right - area.left) / step) + 1;
  const line = new Float32Array(columns);
  const slope = new Float32Array(columns);
  for (let column = 0; column < columns; column += 1) {
    const across = area.left + column * step;
    const large = noiseAt(tile, across * 0.8 + 31, highest) - 0.5;
    const small = noiseAt(tile, across * 3.1, 90 + highest) - 0.5;
    line[column] = stepBetween(top, across) + large * rough * 2 + small * rough * 0.8;
    slope[column] = (stepBetween(top, across + 9) - stepBetween(top, across - 9)) / 18;
  }
  const soft = paintSoftly(area, step, (across, down) => {
    // Its sides are ragged too.
    const wobble = (noiseAt(tile, down * 1.3 + 40, highest + across * 0.1) - 0.5) * rough * 1.8;
    const column = Math.min(columns - 1, Math.max(0, Math.floor((across + wobble - area.left) / step)));
    const deep = down - line[column];
    if (deep < 0) {
      return [shade[0], shade[1], shade[2], 0];
    }
    const lean = across + sunSide * -9;
    let lit = 0.5;
    let rim = 0;
    if (isSplit) {
      const split = splitAt(tile, across, down, blocks[0], blocks[1], sunSide);
      const small = splitAt(tile, across + 500, down + 210, blocks[0] * 0.44, blocks[1] * 0.36, sunSide);
      lit = split[0] * 0.66 + split[0] * small[0] * 0.95 + (noiseAt(tile, across * 0.32 + 12, down * 0.32 + 50) - 0.5) * 0.36;
      rim = Math.max(split[1], small[1] * 0.4 * smoothStep(0.3, 0.6, split[0]));
    } else {
      lit += broken * (blocksAt(tile, lean, down, blocks[0], blocks[1]) + 0.24 * blocksAt(tile, lean + down * 0.4 + 700, down + 300, blocks[0] * 0.42, blocks[1] * 0.3));
    }
    lit += (layeredLight(tile, crags, across, down, 0.7, [0.24, -0.5], 0.8) - 0.5) * 0.72 * grain;
    lit += (noiseAt(tile, across * 4.6, down * 4.6 + 33) - 0.5) * 0.16 * grain;
    lit += Math.max(-0.34, Math.min(0.36, slope[column] * sunSide * 0.32)) * Math.exp(-deep / 70);
    lit *= 1 - fall * smoothStep(0, foot - highest, down - highest);
    if (glow !== undefined) {
      const share = 0.5 + 0.62 * Math.exp(-Math.pow(Math.hypot(across - glow[0], down - glow[1]) / glow[2], 2));
      lit *= share;
      rim *= share;
    }
    let colour = blend(shade, light, Math.min(1.1, Math.max(0, lit)));
    // Stains that run down it.
    const stain = noiseAt(tile, across * 1.7 + 70, down * 0.16 + 20);
    colour = blend(colour, blend(shade, [104, 80, 58], 0.4), 0.42 * grain * smoothStep(0.56, 0.8, stain));
    if (rim > 0) {
      colour = blend(colour, [208, 160, 112], 0.62 * rim * (1 - 0.8 * fall * smoothStep(0, foot - highest, down - highest)));
    }
    if (moss > 0) {
      const patch = noiseAt(tile, across * 0.8 + 17, down * 0.9 + 130) - 0.5;
      const tuft = noiseAt(tile, across * 2.6 + 80, down * 2.3 + 60) - 0.5;
      const leaf = leafAt(tile, across * 1.5, down * 1.7);
      // It keeps to ledges, and hangs over them in tatters.
      const ledge = smoothStep(0.5, 0.85, lit) * 0.3 * smoothStep(moss * 5, moss, deep);
      const mossy = smoothStep(0.4, 0.62, 1 - deep / moss + patch * 1.9 + tuft * 0.7 + (leaf - 0.5) * 0.5 + ledge);
      if (mossy > 0) {
        const bright = mossLit * (0.02 + 0.5 * lit + 1.05 * (leaf - 0.35) + 0.9 * patch + 0.7 * tuft + 0.24 * Math.exp(-deep / 9));
        colour = blend(colour, blend(MOSS.shade, MOSS.light, Math.min(1, Math.max(0, bright))), mossy * 0.95);
      }
    }
    // A broken gold edge where the light comes over it.
    colour = blend(colour, [226, 180, 122], 0.5 * smoothStep(0.5, 0.8, noiseAt(tile, across * 1.3 + 77, 15)) * Math.exp(-deep / 1.6) * mossLit);
    if (airAt !== undefined) {
      colour = blend(colour, air, airAt(across, down));
    }
    let cover = 255 * smoothStep(0, 1.5, deep);
    if (wet > 0) {
      const end = foot - 9 * noiseAt(tile, across * 0.9 + 12, 210) - 3 * noiseAt(tile, across * 4 + 12, 30);
      colour = blend(colour, [24, 15, 16], 0.86 * smoothStep(end - wet - 2, end - wet + 2, down));
      cover *= smoothStep(end + 0.8, end - 0.6, down);
    }
    return [colour[0], colour[1], colour[2], cover];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, area.left, area.top, soft.width * step, soft.height * step);
}

/* ------------------------------------------------------------------ */
/* The stack in the cloud                                               */
/* ------------------------------------------------------------------ */

// A pad of leaves in the few words the lists below need.
function pad(across, down, half, tall, colours, isBehind) {
  return { across, down, half, tall, colours, isBehind };
}

// How many times larger than painted the stack is shown, and where its foot is (across, down)
// and how far it is moved to the left.
const STACK_SIZE = 1.38;
const STACK_PLACE = [500, 905, 45];

// The trees that lean from the stack, as the real view has them.
const STACK_TREES = [
  {
    sunSide: 1,
    limbs: [
      [[230, 976, 13], [246, 890, 10], [262, 812, 8], [284, 758, 6], [318, 736, 4]],
      [[262, 806, 4], [232, 818, 3], [186, 822, 1.5]],
      [[284, 758, 4], [262, 746, 3], [230, 738, 1.4]],
      [[250, 866, 4], [214, 876, 2.6], [170, 884, 1.2]],
      [[238, 920, 4], [200, 934, 2.6], [136, 930, 1.2]],
    ],
    pads: [
      pad(222, 748, 30, 10, GOLD_LEAVES), pad(256, 726, 26, 12, GOLD_LEAVES, true), pad(214, 794, 46, 11, DARK_LEAVES), pad(170, 826, 40, 9, DARK_LEAVES), pad(198, 780, 26, 7, GOLD_LEAVES, true),
      pad(206, 856, 34, 9, DARK_LEAVES), pad(160, 916, 62, 17, DARK_LEAVES), pad(196, 900, 38, 9, DARK_LEAVES, true),
    ],
  },
  {
    sunSide: 1,
    limbs: [
      [[424, 668, 9], [430, 640, 7], [436, 616, 5], [448, 600, 3]],
      [[430, 640, 5], [404, 622, 3], [384, 604, 2]],
      [[420, 660, 5], [380, 650, 3], [330, 652, 1.6]],
    ],
    pads: [pad(392, 588, 52, 11, GOLD_LEAVES), pad(440, 596, 34, 14, GOLD_LEAVES), pad(350, 642, 56, 11, OLIVE_LEAVES), pad(386, 622, 34, 10, OLIVE_LEAVES), pad(424, 648, 30, 12, OLIVE_LEAVES)],
  },
  {
    sunSide: 1,
    limbs: [
      [[504, 772, 7], [512, 720, 6], [522, 678, 5], [530, 640, 3]],
      [[516, 714, 4], [548, 690, 3], [590, 660, 1.6]],
      [[522, 680, 4], [492, 660, 2.4], [474, 640, 1.4]],
    ],
    pads: [pad(524, 616, 48, 15, GOLD_LEAVES), pad(556, 636, 34, 9, RUST_LEAVES, true), pad(484, 648, 40, 15, OLIVE_LEAVES), pad(540, 664, 42, 12, OLIVE_LEAVES)],
  },
  {
    sunSide: 1,
    limbs: [
      [[600, 868, 8], [606, 824, 6], [620, 780, 5], [636, 742, 3]],
      [[612, 806, 4], [650, 782, 3], [704, 758, 1.6]],
      [[604, 830, 4], [570, 800, 2.6], [548, 782, 1.5]],
      [[610, 820, 4], [652, 814, 2.6], [690, 798, 1.4]],
    ],
    pads: [pad(612, 696, 44, 13, OLIVE_LEAVES), pad(640, 714, 34, 10, GOLD_LEAVES), pad(604, 740, 40, 15, OLIVE_LEAVES), pad(708, 744, 32, 9, DARK_LEAVES), pad(552, 776, 34, 9, OLIVE_LEAVES), pad(664, 790, 36, 8, OLIVE_LEAVES), pad(686, 806, 26, 7, GOLD_LEAVES, true)],
  },
];

// The rock stack over the sea of cloud, with its leaning trees and a lit lawn at its foot.
export function paintStack(random, tile, crags, scale, step, count) {
  const picture = openPicture(70, 550, 800, 1000, scale);
  const { pen } = picture;
  const mist = [142, 140, 158];
  const haze = (across, down) => {
    return Math.min(0.9, 0.05 + 0.8 * smoothStep(790, 925, down + (noiseAt(tile, across * 0.3, down * 0.5) - 0.5) * 120));
  };
  addTree(pen, random, STACK_TREES[0], { size: 2.7, count });
  addRock(picture, tile, crags, step, {
    top: [[220, 1000], [236, 930], [250, 898], [262, 850], [286, 764], [318, 752], [324, 716], [356, 704], [374, 664], [430, 648], [470, 652], [516, 654], [544, 690], [556, 744], [592, 780], [606, 830], [660, 842], [718, 856], [800, 880]],
    left: 220, right: 800, foot: 1000, blocks: [92, 150], isSplit: true, grain: 0.55, broken: 1, shade: [36, 27, 36], light: [146, 130, 134], sunSide: 1, moss: 13, mossLit: 0.8, rough: 7, fall: 0.1, air: mist, airAt: haze,
  });
  // The lawn in front of the steps.
  addRock(picture, tile, crags, step, {
    top: [[560, 900], [606, 852], [640, 842], [690, 852], [740, 864], [800, 880]],
    left: 560, right: 800, foot: 990, blocks: [60, 40], broken: 0.3, shade: [70, 62, 40], light: [190, 176, 104], sunSide: -1, moss: 60, mossLit: 1, rough: 4, fall: 0.2, air: mist, airAt: (across, down) => {
      return 0.1 + 0.6 * smoothStep(850, 930, down);
    },
  });
  // Ivy on its shoulders.
  for (const spot of [[470, 668, 44, 14], [520, 700, 26, 26], [360, 716, 26, 10], [430, 690, 30, 12], [504, 776, 26, 12], [600, 868, 24, 9]]) {
    addPad(pen, random, pad(spot[0], spot[1], spot[2], spot[3], OLIVE_LEAVES), { colours: OLIVE_LEAVES, size: 2.6, count: count * 0.7 });
  }
  for (const tree of STACK_TREES.slice(1)) {
    addTree(pen, random, tree, { size: 2.7, count });
  }
  // Thin mist before its foot.
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  const veil = pen.createLinearGradient(0, 800, 0, 930);
  veil.addColorStop(0, inkOf(mist, 0));
  veil.addColorStop(1, inkOf(mist, 0.34));
  pen.fillStyle = veil;
  pen.fillRect(100, 790, 730, 220);
  pen.restore();
  finishPicture(picture, 0, "120, 120, 150");
  // Shown larger than it is painted, about its foot, and further to the left.
  return Object.assign({}, picture, {
    left: STACK_PLACE[0] + (picture.left - STACK_PLACE[0]) * STACK_SIZE - STACK_PLACE[2], right: STACK_PLACE[0] + (picture.right - STACK_PLACE[0]) * STACK_SIZE - STACK_PLACE[2],
    top: STACK_PLACE[1] + (picture.top - STACK_PLACE[1]) * STACK_SIZE, bottom: STACK_PLACE[1] + (picture.bottom - STACK_PLACE[1]) * STACK_SIZE,
  });
}

/* ------------------------------------------------------------------ */
/* The cliff                                                            */
/* ------------------------------------------------------------------ */

// The top of the dark cliff, on to the right as far as a wide window sees.
const CLIFF_TOP = [
  [1286, 960], [1292, 742], [1312, 716], [1350, 706], [1382, 690], [1398, 678], [1470, 674], [1500, 678], [1508, 640], [1520, 560], [1528, 470], [1540, 410], [1566, 384], [1590, 372], [1606, 330], [1620, 288], [1652, 270], [1694, 282], [1728, 296], [1748, 330],
  [1790, 334], [1822, 300], [1866, 276], [1920, 246], [1946, 250], [1962, 226], [2052, 214], [2070, 236], [2118, 240], [2140, 300], [2176, 318], [2186, 412], [2204, 436], [2256, 438], [2266, 356], [2300, 336], [2318, 262], [2376, 244], [2396, 206], [2480, 190], [2560, 204], [2600, 160], [2700, 150], [2820, 176],
  [2860, 110], [2960, 100], [3160, 130], [3200, 60], [3400, 40], [3700, 76], [3760, 10], [4100, -10], [4700, -40],
];

// Long curtains of ivy that hang from the cliff's ledges: from and to across, the ledge at
// both ends, and how far they hang.
const CLIFF_IVY = [
  [1562, 1640, 470, 446, 210], [1742, 1872, 352, 372, 330], [1900, 1936, 520, 540, 150], [2020, 2112, 430, 470, 250], [2300, 2440, 392, 350, 300],
];

// The cliff behind the bridge, the dark one right of the dome with its trees and ivy, and the
// thin waterfall on it. The picture goes from `left` to `right`; `isFar` is for the plain
// part that only a wide window sees.
export function paintCliff(random, tile, crags, left, right, scale, step, count, isFar) {
  const picture = openPicture(left, -110, right, 960, scale);
  const { pen } = picture;
  const air = [128, 112, 146];
  if (!isFar) {
    addRock(picture, tile, crags, step, {
      top: [[846, 960], [854, 668], [900, 662], [985, 668], [1012, 700], [1060, 716], [1120, 726], [1220, 734], [1310, 742]],
      left: 846, right: 1310, foot: 960, blocks: [78, 150], isSplit: true, grain: 0.5, broken: 1, shade: [44, 29, 40], light: [160, 128, 134], sunSide: 1, moss: 9, mossLit: 0.8, rough: 7, fall: 0.55, air: [150, 138, 176], airAt: (across, down) => {
        return 0.3 * smoothStep(860, 680, down) * smoothStep(1300, 1000, across);
      },
    });
  }
  addRock(picture, tile, crags, step, {
    top: CLIFF_TOP, left: Math.max(left, 1286), right, foot: 960, blocks: [136, 225], isSplit: true, grain: 0.4, broken: 1, glow: [1420, 330, 620], shade: [12, 7, 10], light: [146, 102, 88], sunSide: -1, moss: 26, mossLit: 0.7, rough: 13, fall: 0.5, air,
    // Light spills from the ring over its upper edge.
    airAt: (across, down) => {
      return 0.34 * Math.exp(-Math.hypot(across - 1500, down - 330) / 190) + 0.14 * smoothStep(1900, 3000, across);
    },
  });
  if (isFar) {
    for (let tree = 0; tree < 9; tree += 1) {
      const across = 2620 + tree * 215 + random() * 80;
      addTree(pen, random, growTree(random, across, stepBetween(CLIFF_TOP, across) + 6, 90 + random() * 70, (random() - 0.6) * 0.6, [GOLD_LEAVES, OLIVE_LEAVES, RUST_LEAVES], -1), { size: 5, count });
    }
    return finishPicture(picture, 0, "58, 44, 56");
  }
  const inks = shadesOf([18, 11, 12], [124, 88, 44], 1);
  for (const [from, to, start, end, long] of CLIFF_IVY) {
    for (let strand = 0; strand < (to - from) * 2.6 * count; strand += 1) {
      const share = random();
      const across = from + (to - from) * share;
      const lit = 0.08 + random() * 0.32;
      const ledge = start + (end - start) * share + (noiseAt(tile, across * 1.6, start) - 0.5) * 34;
      // Longest in the middle, in uneven tongues.
      const tongue = 0.12 + 1.3 * Math.pow(noiseAt(tile, across * 1.7, 20 + start), 1.6);
      addStrand(pen, random, across, ledge, long * tongue * (0.5 + 0.5 * Math.sin(share * Math.PI)), 3.6, inks, (place) => {
        return lit * (1.35 - 0.8 * place);
      });
    }
  }
  addWaterfall(pen, random, tile);
  addCliffTrees(pen, random, count);
  // Grass along the ledges.
  for (let tuft = 0; tuft < 46; tuft += 1) {
    const across = 1310 + random() * 210;
    addGrassTuft(pen, random, across, stepBetween(CLIFF_TOP, across) + 4, 7 + random() * 9, GRASS, 7);
  }
  return finishPicture(picture, 0, "70, 50, 60");
}

// The thin waterfall in its cleft, with spray at its foot.
function addWaterfall(pen, random, tile) {
  for (let thread = 0; thread < 150; thread += 1) {
    const aside = random() + random() - 1;
    let across = 2230 + aside * 10;
    let down = 432 + random() * random() * 60;
    const until = 640 + random() * 250;
    const cover = 0.1 + random() * 0.28;
    const colour = blend([140, 146, 184], [232, 236, 250], random());
    while (down < until) {
      const next = down + 12 + random() * 34;
      const sway = (noiseAt(tile, down * 0.6, 40 + aside * 20) - 0.5) * 3;
      drawLine(pen, [[across, down], [across + sway * 0.3, next]], 0.8 + random() * 1.4, inkOf(colour, cover));
      across += sway * 0.3 + aside * 0.5;
      down = next + random() * 5;
    }
  }
  for (let puff = 0; puff < 26; puff += 1) {
    addGlow(pen, 2230 + (random() - 0.5) * 130, 860 + (random() - 0.6) * 90, 26 + random() * 46, [178, 178, 208], 0.14);
  }
}

// The trees on top of the cliff and out from its side.
function addCliffTrees(pen, random, count) {
  const trees = [
    {
      sunSide: -1,
      limbs: [
        [[1560, 392, 8], [1572, 350, 6], [1566, 306, 4], [1552, 272, 2]],
        [[1571, 344, 4], [1604, 316, 3], [1642, 290, 1.8]],
        [[1568, 330, 4], [1544, 326, 2.6], [1518, 340, 1.4]],
        [[1590, 380, 5], [1650, 356, 3], [1716, 350, 1.6]],
      ],
      pads: [pad(1552, 240, 46, 13, GOLD_LEAVES), pad(1606, 230, 42, 10, GOLD_LEAVES), pad(1580, 262, 38, 11, OLIVE_LEAVES, true), pad(1660, 256, 52, 12, GOLD_LEAVES), pad(1722, 256, 26, 7, RUST_LEAVES), pad(1530, 334, 26, 11, GOLD_LEAVES), pad(1590, 312, 40, 10, GOLD_LEAVES), pad(1660, 336, 60, 15, GOLD_LEAVES), pad(1720, 354, 44, 12, RUST_LEAVES)],
    },
    {
      sunSide: -1,
      limbs: [
        [[1500, 470, 8], [1540, 440, 6], [1590, 420, 4], [1650, 408, 2]],
        [[1520, 480, 5], [1570, 480, 3], [1620, 470, 1.6]],
      ],
      pads: [pad(1560, 416, 58, 14, GOLD_LEAVES), pad(1626, 396, 54, 13, GOLD_LEAVES), pad(1530, 452, 44, 12, RUST_LEAVES), pad(1590, 462, 48, 13, OLIVE_LEAVES), pad(1506, 440, 24, 9, GOLD_LEAVES)],
    },
    {
      sunSide: -1,
      limbs: [
        [[1836, 320, 9], [1846, 300, 7], [1872, 278, 5], [1900, 256, 3]],
        [[1846, 300, 5], [1812, 290, 3], [1786, 292, 1.6]],
        [[1872, 278, 4], [1862, 256, 3], [1880, 240, 1.6]],
      ],
      pads: [pad(1796, 282, 48, 13, RUST_LEAVES), pad(1850, 262, 46, 14, GOLD_LEAVES), pad(1902, 238, 54, 15, RUST_LEAVES), pad(1958, 230, 42, 12, GOLD_LEAVES)],
    },
    growTree(random, 2020, 222, 130, 0.2, [GOLD_LEAVES, RUST_LEAVES, OLIVE_LEAVES], -1),
    growTree(random, 2350, 256, 110, -0.4, [RUST_LEAVES, GOLD_LEAVES], -1),
    growTree(random, 2450, 198, 140, 0.1, [GOLD_LEAVES, OLIVE_LEAVES], -1),
    growTree(random, 1990, 470, 120, -0.6, [OLIVE_LEAVES, RUST_LEAVES], -1),
    growTree(random, 2330, 600, 130, -0.5, [GOLD_LEAVES, OLIVE_LEAVES], -1),
  ];
  for (const tree of trees) {
    addTree(pen, random, tree, { size: 3.3, count });
  }
  // Bushes where the two on the cliff's face take root.
  for (const spot of [[1990, 474], [2330, 604]]) {
    addPad(pen, random, pad(spot[0], spot[1], 34, 13, OLIVE_LEAVES), { colours: OLIVE_LEAVES, size: 3.3, count });
  }
}

/* ------------------------------------------------------------------ */
/* Boulders by the water                                                */
/* ------------------------------------------------------------------ */

// The mossy shore under the bridge with its boulders. How far down its foot is belongs to
// how far out it stands.
export function paintShore(random, tile, crags, scale, step) {
  const picture = openPicture(800, 780, 2500, 940, scale);
  const { pen } = picture;
  const look = { broken: 0.6, grain: 0.6, shade: [28, 16, 19], light: [128, 88, 86], sunSide: -1, rough: 5 };
  addRock(picture, tile, crags, step, Object.assign({}, look, {
    top: [[1262, 940], [1272, 862], [1290, 828], [1336, 810], [1410, 797], [1476, 799], [1526, 820], [1552, 846], [1572, 880], [1590, 940]], left: 1262, right: 1590, foot: 936, blocks: [110, 60], moss: 150, mossLit: 0.9, fall: 0.5,
  }));
  addRock(picture, tile, crags, step, Object.assign({}, look, {
    top: [[1560, 940], [1590, 866], [1680, 842], [1790, 850], [1880, 836], [2010, 852], [2120, 846], [2240, 866], [2360, 852], [2500, 866]], left: 1560, right: 2500, foot: 936, blocks: [80, 40], moss: 62, mossLit: 0.8, fall: 0.5,
  }));
  // The low, grassy shore.
  addRock(picture, tile, crags, step, {
    top: [[800, 924], [880, 915], [980, 910], [1090, 904], [1200, 900], [1330, 904], [1500, 902], [1600, 892], [1690, 906], [1790, 890], [1900, 904], [2030, 886], [2130, 902], [2260, 884], [2380, 900], [2500, 886]],
    left: 800, right: 2500, foot: 936, blocks: [40, 16], broken: 0.7, shade: [54, 36, 24], light: [168, 124, 84], sunSide: 1, moss: 20, mossLit: 0.85, rough: 7, fall: 0.6,
  });
  // The dark, split one that stands in the water.
  addRock(picture, tile, crags, step, Object.assign({}, look, {
    top: [[1198, 940], [1202, 884], [1208, 846], [1224, 834], [1238, 840], [1262, 834], [1284, 836], [1306, 852], [1330, 882], [1352, 912], [1362, 940]], left: 1198, right: 1362, foot: 936, blocks: [40, 90], broken: 1, moss: 30, mossLit: 0.8, fall: 0.5,
  }));
  for (let tuft = 0; tuft < 230; tuft += 1) {
    const across = 860 + random() * 1600;
    if (across > 1196 && across < 1360) {
      continue;
    }
    addGrassTuft(pen, random, across, 905 + random() * 16, 5 + random() * random() * 22, GRASS, 8);
  }
  for (const clump of [[1130, 912, 30], [1160, 910, 24], [1560, 906, 34], [1100, 906, 22], [1380, 916, 18]]) {
    addGrassTuft(pen, random, clump[0], clump[1], clump[2], GRASS, 34);
  }
  // Small stones along the water.
  for (let stone = 0; stone < 90; stone += 1) {
    const across = 850 + random() * 1600;
    const wide = 2 + random() * random() * 9;
    const down = 927 + random() * 7;
    pen.fillStyle = inkOf(blend([48, 32, 34], [92, 68, 60], random()), 1);
    pen.beginPath();
    pen.ellipse(across, down, wide, wide * 0.5, 0, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = inkOf([190, 154, 110], 0.5);
    pen.beginPath();
    pen.ellipse(across - wide * 0.1, down - wide * 0.24, wide * 0.6, wide * 0.18, 0, 0, Math.PI * 2);
    pen.fill();
  }
  return finishPicture(picture, 0, "60, 42, 34");
}

// The great mossy boulder on the right, near to.
export function paintGreatBoulder(random, tile, crags, scale, step) {
  const picture = openPicture(1440, 800, 1990, 1010, scale);
  addRock(picture, tile, crags, step, {
    top: [[1476, 1010], [1486, 966], [1508, 930], [1526, 908], [1560, 872], [1592, 860], [1616, 838], [1662, 826], [1720, 822], [1780, 830], [1836, 846], [1876, 872], [1908, 908], [1934, 950], [1954, 990], [1960, 1010]],
    left: 1476, right: 1960, foot: 980, blocks: [190, 120], broken: 0.62, grain: 0.55, wet: 8, shade: [30, 18, 23], light: [134, 96, 96], sunSide: -1, moss: 172, mossLit: 1.1, rough: 5, fall: 0.62,
  });
  // Grass at its foot.
  for (let tuft = 0; tuft < 60; tuft += 1) {
    addGrassTuft(picture.pen, random, 1484 + random() * 464, 974 + random() * 6, 5 + random() * random() * 22, GRASS, 8, 0.8);
  }
  // Long cracks down its smooth lower face.
  for (const crack of [[1560, 906, 1546, 940, 1556, 972], [1668, 890, 1690, 928, 1682, 974], [1810, 896, 1800, 936, 1822, 972], [1690, 930, 1730, 944, 1752, 940]]) {
    drawLine(picture.pen, [[crack[0], crack[1]], [crack[2], crack[3]], [crack[4], crack[5]]], 1.5, "rgba(26, 14, 18, 0.75)");
    drawLine(picture.pen, [[crack[0] - 1.6, crack[1]], [crack[2] - 1.6, crack[3]], [crack[4] - 1.6, crack[5]]], 0.7, "rgba(178, 134, 126, 0.4)");
  }
  return finishPicture(picture, 0, "54, 36, 26");
}

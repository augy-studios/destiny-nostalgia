// Fishing: the white fragment of the Traveler on its low islet in the Dark Forest, with the
// hollow stump, the dead bushes and the sedge round it, the sparks that crawl on it, and
// the marsh's far shores (see ponds/dark-forest.js).
//
// Everything is in the places of the drawing described in dark-forest-sky.js.

import { cardGeometry } from "../scene-banks.js";
import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, makeShownMaterial, openPicture, paintSoftly, textureFrom, waterDepthAt, waterLineAt } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { SHOT } from "./dark-forest-sky.js";
import { colourOver, growBranch } from "./dark-forest-trees.js";
import { VEIL_COLOUR } from "./dark-forest-wood.js";

// How far out (metres) the fragment stands, and how far down its foot is there.
export const FRAGMENT_DEPTH = 30;
const FOOT = waterLineAt(SHOT, FRAGMENT_DEPTH);

/* ------------------------------------------------------------------ */
/* The fragment                                                         */
/* ------------------------------------------------------------------ */

// The fragment is drawn in its own places, about 640 across and 860 down, laid into the
// drawing at this corner and size.
const FRAGMENT = { left: 948, top: FOOT - 519, size: 0.56 };

const FRAGMENT_OUTLINE = [
  [648, 77], [668, 82], [690, 91], [712, 126], [728, 158], [742, 194], [758, 236], [776, 284], [792, 330], [808, 372], [830, 422], [853, 484], [859, 502], [860, 545], [876, 574], [892, 604], [906, 648],
  [922, 690], [943, 744], [958, 780], [982, 828], [1003, 876], [1012, 912], [960, 940], [700, 950], [470, 940], [446, 896], [424, 858], [424, 822], [416, 790], [422, 748], [413, 712], [424, 688],
  [414, 650], [398, 616], [386, 578], [376, 548], [380, 512], [396, 486], [410, 464], [414, 424], [430, 384], [450, 352], [468, 316], [492, 280], [520, 236], [544, 206], [558, 178], [556, 146], [574, 120], [600, 104], [628, 92],
];

// Where the smooth face begins, right of the hollowed side: [down, across].
const FACE_EDGE = [[70, 610], [115, 566], [170, 604], [215, 640], [264, 612], [310, 600], [350, 646], [400, 624], [440, 586], [500, 566], [552, 584], [610, 562], [667, 574], [710, 610], [736, 596], [790, 566], [840, 610], [874, 626], [950, 650]];
// Its right edge, where it turns away from the light: [down, across].
const RIGHT_EDGE = [[77, 660], [126, 712], [236, 758], [330, 792], [422, 830], [502, 859], [545, 860], [604, 892], [690, 922], [780, 958], [876, 1003], [950, 1020]];

// And the furthest left it goes.
const LEFT_EDGE = [[77, 620], [146, 540], [236, 510], [316, 460], [384, 424], [464, 395], [548, 370], [650, 396], [748, 408], [896, 424], [950, 440]];

// The hollows broken out of its left side: [across, down, how far across, how far down, turn,
// how deep (0 to 1)].
const HOLLOWS = [
  [590, 276, 62, 30, -0.45, 1], [556, 206, 24, 40, 0.5, 0.8], [534, 344, 34, 20, -0.5, 0.75], [616, 372, 22, 46, 0.35, 0.9], [512, 520, 44, 118, 0.12, 0.8], [562, 456, 20, 54, 0.1, 0.85],
  [452, 404, 26, 28, 0, 1], [488, 322, 26, 16, -0.7, 0.6], [556, 690, 26, 44, 0.3, 0.8], [508, 742, 52, 40, -0.2, 0.9], [578, 806, 34, 50, 0.4, 0.95], [452, 690, 22, 30, 0.2, 0.55],
];

// How rough stone stands out at a place in the fragment: lumps with smaller lumps on them.
function lumpAt(tile, across, down) {
  const large = Math.abs(noiseAt(tile, across * 0.42 + 30, down * 0.42 + 160) - 0.5) * 2;
  const small = Math.abs(noiseAt(tile, across * 1.15 + 80, down * 1.15 + 14) - 0.5) * 2;
  return large * 0.68 + small * 0.32;
}

// How much of a soft oval spot there is at a place: 1 in its middle, 0 at its edge. `spot`
// is [across, down, how far it reaches across, how far down].
function ovalShare(spot, across, down) {
  return smoothStep(1, 0, Math.hypot((across - spot[0]) / spot[2], (down - spot[1]) / spot[3]));
}

// What the hollows do to the light at a place: `dark`, how far inside one it is, most under
// its upper edge, and `lip`, how much of the lit edge below one.
function hollowsAt(tile, across, down) {
  const ragged = (noiseAt(tile, across * 0.9 + 50, down * 0.9) - 0.5) * 0.8 + (noiseAt(tile, across * 2.4, down * 2.4 + 80) - 0.5) * 0.4;
  let dark = 0;
  let lip = 0;
  for (const [middle, height, wide, high, turn, deep] of HOLLOWS) {
    const aside = across - middle;
    const under = down - height;
    if (Math.abs(aside) > wide + high || Math.abs(under) > wide + high) {
      continue;
    }
    const right = (aside * Math.cos(turn) + under * Math.sin(turn)) / wide;
    const below = (under * Math.cos(turn) - aside * Math.sin(turn)) / high;
    const far = Math.hypot(right, below) + ragged;
    dark = Math.max(dark, deep * smoothStep(1.02, 0.84, far) * (1 - 0.5 * smoothStep(-0.5, 0.95, below - right * 0.3)));
    lip = Math.max(lip, deep * smoothStep(0.96, 1.04, far) * smoothStep(1.3, 1.06, far) * smoothStep(-0.1, 0.5, below + right * 0.25));
  }
  return { dark, lip };
}

// The colour of the fragment's stone at one of its places.
function stoneColour(tile, across, down) {
  if (across > stepBetween(RIGHT_EDGE, down) + 16 || across < stepBetween(LEFT_EDGE, down) - 14) {
    // Outside its outline, where nothing shows.
    return [94, 124, 145];
  }
  const wobble = (noiseAt(tile, across * 0.8, down * 0.8 + 40) - 0.5) * 60 + (noiseAt(tile, across * 2.6 + 90, down * 2.6) - 0.5) * 26;
  const past = across - stepBetween(FACE_EDGE, down) - wobble;
  const onFace = smoothStep(-6, 8, past);
  const slope = lumpAt(tile, across - 6, down + 5) - lumpAt(tile, across + 6, down - 5);
  const broad = noiseAt(tile, across * 0.24 + 20, down * 0.2 + 70) - 0.5;
  const grain = noiseAt(tile, across * 3.4, down * 3.4 + 60) - 0.5;
  const chips = noiseAt(tile, across * 1.6 + 60, down * 1.6) - noiseAt(tile, across * 1.6 + 68, down * 1.6 - 7);
  // The smooth face: nearly flat, and round, so darker toward its right edge and its foot.
  let lit = 0.66 + 0.07 * broad + 0.05 * grain + 0.5 * slope * smoothStep(50, 0, past);
  lit -= 0.17 * smoothStep(120, 380, past) * smoothStep(420, 800, down);
  lit -= 0.24 * smoothStep(74, 0, stepBetween(RIGHT_EDGE, down) - across);
  lit += 0.14 * ovalShare([650, 420, 130, 420], across, down) + 0.08 * ovalShare([660, 160, 90, 130], across, down);
  if (onFace < 1) {
    // The broken side: lumps lit from the upper left, with hollows between them, and a smooth
    // round bulge low on its left.
    const bulge = ovalShare([424, 542, 62, 138], across, down);
    const smooth = smoothStep(0, 0.4, bulge);
    let broken = 0.43 + 0.3 * broad + (slope * 2.3 + chips * 1.1) * (1 - 0.8 * smooth) + 0.1 * smoothStep(420, 200, down);
    broken += 0.3 * bulge - 0.3 * smooth * smoothStep(424, 474, across);
    const { dark, lip } = hollowsAt(tile, across, down);
    broken = broken * (1 - 0.8 * dark) + 0.05 * dark + lip * 0.16;
    // Never as bright as the smooth face.
    broken = Math.min(0.6 + 0.12 * bulge, broken);
    // The crack that goes round the bulge.
    const crack = Math.abs(across - stepBetween([[360, 464], [420, 476], [500, 474], [560, 454], [610, 416]], down) - wobble * 0.15);
    broken -= 0.4 * smoothStep(8, 0, crack) * smoothStep(350, 380, down) * smoothStep(630, 590, down);
    // Its edge drops away from the face in a dark step here and there.
    broken -= 0.3 * smoothStep(-26, -8, past) * smoothStep(0.45, 0.6, noiseAt(tile, 77, down * 0.5));
    lit = broken * (1 - onFace) + lit * onFace;
  }
  // A dent that runs down the face.
  lit -= 0.07 * onFace * smoothStep(34, 0, Math.abs(across - stepBetween([[90, 650], [260, 690], [640, 800], [930, 900]], down)));
  lit = Math.min(1, Math.max(0, lit + grain * 0.035));
  let colour = blend([28, 78, 98], [94, 124, 145], smoothStep(0, 0.5, lit));
  colour = blend(colour, [194, 202, 214], smoothStep(0.42, 1.05, lit));
  // A little green on the lower right, and blue light from the sparks low on the left.
  colour = blend(colour, [96, 138, 142], 0.4 * smoothStep(200, 380, past) * smoothStep(420, 760, down));
  colour = blend(colour, [58, 112, 214], 0.85 * ovalShare([486, 850, 124, 110], across, down) * smoothStep(0.25, 0.75, lit + noiseAt(tile, across * 1.4, down * 1.4 + 33) * 0.5));
  return blend(colour, [36, 92, 108], 0.24 * smoothStep(860, 950, down));
}

// The ragged dark patches where small pits have run together, high on the right of its face:
// the corners of each.
const PIT_PATCHES = [
  [[738, 330], [756, 322], [764, 344], [786, 356], [790, 380], [768, 392], [752, 376], [740, 356]],
  [[746, 398], [770, 392], [792, 400], [808, 428], [812, 462], [790, 470], [778, 452], [758, 448], [748, 424]],
  [[768, 470], [792, 476], [806, 470], [818, 500], [806, 524], [786, 530], [770, 506]],
  [[734, 522], [752, 500], [772, 512], [790, 536], [812, 530], [824, 556], [816, 590], [796, 606], [772, 596], [752, 580], [736, 552]],
  [[782, 612], [806, 600], [826, 606], [838, 636], [848, 668], [830, 662], [812, 640], [794, 634]],
  [[832, 452], [846, 462], [856, 494], [850, 512], [838, 492]],
];
// Pits that stand by themselves round them: [across, down, size] each.
const LONE_PITS = [
  [736, 252, 6], [748, 266, 7], [738, 282, 7], [754, 290, 6], [742, 304, 9], [760, 308, 8], [734, 318, 6], [736, 372, 7], [736, 398, 6], [732, 440, 6], [738, 470, 9], [752, 484, 7], [728, 500, 6],
  [826, 520, 9], [838, 548, 8], [832, 582, 7], [852, 540, 5], [852, 620, 5], [700, 508, 3], [690, 470, 3], [722, 580, 5], [760, 618, 5], [868, 690, 4],
];

// Paints one small pit: a dark hole with broken corners and a thin lit rim under it. `cover`
// is how strongly the rim shows.
function addPit(pen, random, across, down, size, cover) {
  const corners = [];
  const turn = random() * 6.283;
  for (let corner = 0; corner < 5; corner += 1) {
    const way = turn + (corner / 5) * 6.283;
    const reach = size * (0.65 + random() * 0.6);
    corners.push([across + Math.cos(way) * reach * 1.15, down + Math.sin(way) * reach * 0.85]);
  }
  fillShape(pen, corners.map((point) => {
    return [point[0] + size * 0.14, point[1] + size * 0.3];
  }), "rgba(186, 200, 212, " + cover + ")");
  fillShape(pen, corners, inkOf(blend([22, 64, 84], [42, 92, 112], random()), 0.95));
}

// Whether a place lies inside the outline through `corners`.
function isInside(corners, across, down) {
  let inside = false;
  for (let index = 0; index < corners.length; index += 1) {
    const from = corners[index];
    const to = corners[(index + 1) % corners.length];
    if (from[1] > down !== to[1] > down && across < from[0] + ((to[0] - from[0]) * (down - from[1])) / (to[1] - from[1])) {
      inside = !inside;
    }
  }
  return inside;
}

// Paints all the pits: crowded into the patches until they run together, and loose ones round
// them.
function addPits(pen, random) {
  for (const patch of PIT_PATCHES) {
    // The stone between them is worn down and in shade.
    for (const [size, cover] of [[1.16, 0.3], [1, 0.55]]) {
      let middle = [0, 0];
      for (const point of patch) {
        middle = [middle[0] + point[0] / patch.length, middle[1] + point[1] / patch.length];
      }
      fillShape(pen, patch.map((point) => {
        return [middle[0] + (point[0] - middle[0]) * size + (random() - 0.5) * 8, middle[1] + (point[1] - middle[1]) * size + (random() - 0.5) * 8];
      }), "rgba(44, 92, 112, " + cover + ")");
    }
    for (let pit = 0; pit < 90; pit += 1) {
      const from = patch[Math.floor(random() * patch.length)];
      const to = patch[Math.floor(random() * patch.length)];
      const share = random();
      const across = from[0] + (to[0] - from[0]) * share + (random() - 0.5) * 16;
      const down = from[1] + (to[1] - from[1]) * share + (random() - 0.5) * 16;
      if (pit < 34 && isInside(patch, across, down)) {
        addPit(pen, random, across, down, 5 + random() * 7, 0.22);
      } else if (pit > 82) {
        addPit(pen, random, across, down, 2 + random() * 3, 0.3);
      }
    }
  }
  for (const [across, down, size] of LONE_PITS) {
    addPit(pen, random, across, down, size, 0.42);
  }
}

// Paints one crack in the stone, dark with a lit lip under it.
function addCrack(pen, random, path, wide) {
  const jagged = [];
  for (let index = 1; index < path.length; index += 1) {
    for (let step = 0; step < 7; step += 1) {
      const share = step / 7;
      jagged.push([path[index - 1][0] + (path[index][0] - path[index - 1][0]) * share + (random() - 0.5) * 9, path[index - 1][1] + (path[index][1] - path[index - 1][1]) * share + (random() - 0.5) * 9]);
    }
  }
  const lip = jagged.map((point) => {
    return [point[0] + wide * 0.5, point[1] + wide * 0.7];
  });
  drawLine(pen, lip, wide * 0.8, "rgba(196, 212, 220, 0.4)");
  drawLine(pen, jagged, wide, "rgba(42, 92, 110, 0.72)");
}

// Paints the fragment itself.
function addFragment(picture, random, tile, scale) {
  const { pen } = picture;
  const { left, top, size } = FRAGMENT;
  const area = { left: 366, top: 66, right: 1022, bottom: 954 };
  const soft = paintSoftly(area, Math.max(1.6, 1.15 / (scale * size)), (across, down) => {
    const colour = stoneColour(tile, across, down);
    return [colour[0], colour[1], colour[2], 255];
  });
  pen.save();
  pen.transform(size, 0, 0, size, left, top);
  // Its own outline is worn, not smooth.
  const worn = [];
  for (let index = 0; index < FRAGMENT_OUTLINE.length; index += 1) {
    const from = FRAGMENT_OUTLINE[index];
    const to = FRAGMENT_OUTLINE[(index + 1) % FRAGMENT_OUTLINE.length];
    for (let step = 0; step < 4; step += 1) {
      const share = step / 4;
      let rough = 3;
      if (from[0] < 640) {
        rough = 6;
      }
      worn.push([from[0] + (to[0] - from[0]) * share + (random() - 0.5) * rough, from[1] + (to[1] - from[1]) * share + (random() - 0.5) * rough]);
    }
  }
  pen.beginPath();
  for (const point of worn) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  pen.save();
  pen.clip();
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, area.left, area.top, area.right - area.left, area.bottom - area.top);
  addPits(pen, random);
  addCrack(pen, random, [[858, 806], [876, 846], [908, 880], [944, 892]], 4);
  addCrack(pen, random, [[902, 768], [926, 750], [944, 752]], 2.4);
  addCrack(pen, random, [[806, 660], [822, 700], [830, 720]], 3);
  addCrack(pen, random, [[640, 90], [668, 130], [676, 170]], 1.6);
  pen.restore();
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* The islet                                                            */
/* ------------------------------------------------------------------ */

// How far down the islet's near edge is, across the drawing.
const ISLET_EDGE = [[836, FOOT - 2], [900, FOOT + 8], [1000, FOOT + 20], [1120, FOOT + 34], [1260, FOOT + 42], [1400, FOOT + 40], [1520, FOOT + 34], [1660, FOOT + 30], [1800, FOOT + 16], [1920, FOOT + 5], [1990, FOOT - 2]];

// How far out (metres) a place in the islet's picture is: its things stand upright, and the
// ground in front of them lies just over the water.
export function isletDepthAt(down) {
  if (down <= FOOT) {
    return FRAGMENT_DEPTH;
  }
  return Math.min(FRAGMENT_DEPTH, waterDepthAt(SHOT, down) * 0.96);
}

// Paints a tuft of sedge or grass: thin blades that fan out, `tall` points high.
function addTuft(pen, random, across, foot, tall, low, high) {
  const blades = 8 + Math.floor(random() * 8);
  for (let blade = 0; blade < blades; blade += 1) {
    const lean = (random() - 0.5) * tall * 1.1;
    const reach = tall * (0.5 + random() * 0.6);
    const start = across + (random() - 0.5) * tall * 0.6;
    drawLine(pen, [[start, foot], [start + lean * 0.35, foot - reach * 0.62], [start + lean, foot - reach]], 0.42 + tall * 0.016, inkOf(blend(low, high, random()), 0.9));
  }
}

// Paints a bulb reed: a thin dark stalk with a pale egg on top that shines on one side.
function addBulbReed(pen, random, across, foot, tall) {
  const lean = (random() - 0.5) * tall * 0.4;
  drawLine(pen, [[across, foot], [across + lean * 0.4, foot - tall * 0.6], [across + lean, foot - tall]], Math.max(0.7, tall * 0.045), "rgba(26, 48, 68, 0.95)");
  const wide = tall * (0.07 + random() * 0.03);
  pen.fillStyle = "rgba(70, 102, 136, 1)";
  pen.beginPath();
  pen.ellipse(across + lean, foot - tall - wide, wide, wide * 1.6, lean * 0.02, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "rgba(210, 222, 245, 0.95)";
  pen.beginPath();
  pen.ellipse(across + lean - wide * 0.24, foot - tall - wide * 1.4, wide * 0.5, wide * 0.84, lean * 0.02, 0, Math.PI * 2);
  pen.fill();
}

// The black hollow stump left of the fragment, in the fragment's own places: torn walls
// with a hole between, and pale splintered grain down its side.
function addStump(pen, random) {
  fillShape(pen, [[74, 690], [98, 684], [150, 690], [204, 706], [260, 706], [318, 712], [332, 734], [342, 772], [366, 812], [410, 846], [438, 880], [476, 926], [500, 960], [120, 975], [126, 926], [160, 880], [180, 830], [176, 780], [160, 740], [122, 712]], "rgb(10, 28, 44)");
  fillShape(pen, [[208, 716], [270, 732], [262, 770], [244, 752], [224, 738]], "rgb(40, 94, 110)");
  for (let grain = 0; grain < 150; grain += 1) {
    const share = random();
    const start = [300 + share * 60 + random() * 20, 730 + share * 110 + random() * 60];
    const long = 14 + random() * 50;
    const ink = inkOf(blend([24, 52, 78], [104, 128, 154], random() * random()), 0.25 + random() * 0.5);
    drawLine(pen, [start, [start[0] + long * 0.35 + random() * 6, start[1] + long]], 1 + random() * 4, ink);
  }
  for (let grain = 0; grain < 60; grain += 1) {
    const start = [170 + random() * 130, 760 + random() * 130];
    drawLine(pen, [start, [start[0] + 4, start[1] + 20 + random() * 40]], 1 + random() * 3, inkOf([28, 58, 84], 0.2 + random() * 0.4));
  }
}

// The low blue mound that the fragment leans on, in the fragment's own places.
function addMound(pen, random, tile, scale) {
  const shape = [[470, 962], [540, 934], [630, 930], [700, 912], [780, 896], [880, 888], [980, 890], [1070, 908], [1140, 930], [1180, 958], [1100, 968], [760, 972]];
  pen.save();
  pen.beginPath();
  for (const point of shape) {
    pen.lineTo(point[0] + (random() - 0.5) * 6, point[1]);
  }
  pen.closePath();
  pen.clip();
  const area = { left: 460, top: 880, right: 1200, bottom: 976 };
  const soft = paintSoftly(area, 1 / (scale * FRAGMENT.size), (across, down) => {
    const slope = lumpAt(tile, across * 0.8 - 3, down * 1.6 + 3) - lumpAt(tile, across * 0.8 + 3, down * 1.6 - 3);
    const lit = Math.min(1, Math.max(0, 0.45 + slope * 1.9 + 0.35 * smoothStep(945, 895, down)));
    const colour = blend([14, 46, 84], [64, 104, 156], lit);
    return [colour[0], colour[1], colour[2], 255];
  });
  pen.drawImage(soft, area.left, area.top, area.right - area.left, area.bottom - area.top);
  pen.restore();
}

// The ground of the islet: black peat and wet sedge, with a ragged edge on the water.
function addIsletGround(picture, tile, step) {
  const area = { left: 830, top: FOOT - 10, right: 2000, bottom: picture.bottom };
  const soft = paintSoftly(area, step, (across, down) => {
    const ragged = (noiseAt(tile, across * 1.1, 40) - 0.5) * 16 + (noiseAt(tile, across * 4, 90) - 0.5) * 7;
    const deep = stepBetween(ISLET_EDGE, across) + ragged - down;
    const up = down - (FOOT - 5 + (noiseAt(tile, across * 0.9, 140) - 0.5) * 9);
    const wet = noiseAt(tile, across * 0.55 + 20, down * 3.6 + 60);
    const crumbs = noiseAt(tile, across * 2.6 + 90, down * 7);
    let colour = blend([7, 26, 38], [30, 74, 100], smoothStep(0.4, 0.8, wet * 0.6 + crumbs * 0.4));
    colour = blend(colour, [92, 128, 160], 0.6 * smoothStep(0.62, 0.8, wet * 0.5 + crumbs * 0.5) * ovalShare([1400, FOOT + 14, 300, 34], across, down));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(0, 2, deep) * smoothStep(0, 3, up)];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, area.left, area.top, area.right - area.left, area.bottom - area.top);
}

// The four kinds of tuft on the islet: black sedge twice, yellow-green, and pale and frosted:
// the colours of their blades, from the darkest to the lightest.
const TUFT_KINDS = [[[5, 20, 30], [40, 84, 104]], [[5, 20, 30], [30, 68, 88]], [[22, 48, 56], [98, 118, 100]], [[88, 108, 136], [184, 188, 204]]];

// Grows a fringe of sedge along the back of the islet, where the fragment stands, and bulb
// reeds at its left end. What grows further forward stands by itself (addIsletTufts()), or it
// would lie flat on the ground from the side.
function addIsletPlants(pen, random, tile, tufts) {
  for (let tuft = 0; tuft < tufts; tuft += 1) {
    const across = 850 + random() * 1130;
    const patch = noiseAt(tile, across * 0.9 + 60, 40);
    let kind = 0;
    if (patch > 0.62 && random() < 0.55) {
      kind = 2;
    } else if (patch < 0.4 && across > 1440 && random() < 0.6) {
      kind = 3;
    }
    addTuft(pen, random, across, FOOT - 1 + random() * 3, 5 + random() * random() * 20, TUFT_KINDS[kind][0], TUFT_KINDS[kind][1]);
  }
  for (let reed = 0; reed < 20; reed += 1) {
    addBulbReed(pen, random, 856 + random() * 150, FOOT + random() * 2, 12 + random() * 12);
  }
}

// Stands tufts of sedge on the front of the islet, each on its own upright card.
export function addIsletTufts(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  // A picture of each kind, side by side.
  const picture = openPicture(0, 0, 100 * TUFT_KINDS.length, 60, countFor(quality, 2.4, 1.8, 1.2));
  picture.pen.lineCap = "round";
  for (let kind = 0; kind < TUFT_KINDS.length; kind += 1) {
    for (let tuft = 0; tuft < 6; tuft += 1) {
      addTuft(picture.pen, random, kind * 100 + 26 + random() * 48, 61, 18 + random() * 34, TUFT_KINDS[kind][0], TUFT_KINDS[kind][1]);
    }
  }
  const clumps = [];
  for (let clump = 0; clump < countFor(quality, 330, 230, 150); clump += 1) {
    const across = 850 + random() * 1130;
    const near = stepBetween(ISLET_EDGE, across) - 3;
    const down = FOOT + 2 + Math.pow(random(), 0.8) * Math.max(0, near - FOOT - 2);
    const away = isletDepthAt(down);
    const patch = noiseAt(tile, across * 0.9 + 60, down * 2.4);
    let kind = Math.floor(random() * 2);
    if (patch > 0.64 && random() < 0.35) {
      kind = 2;
    } else if (patch < 0.42 && across > 1400 && random() < 0.6) {
      kind = 3;
    }
    const tall = 0.2 + random() * random() * 0.42;
    clumps.push({ x: (across - SHOT.middle) * SHOT.pointShare * away, y: 1.7 - (down - SHOT.seaLine) * SHOT.pointShare * away - 0.03, z: 0.2 - away, half: tall * (0.7 + random() * 0.4), tall, kind, tone: 0.75 + random() * 0.4 });
  }
  const map = textureFrom(THREE, picture.canvas, false, countFor(quality, 4, 2, 1));
  const tufts = new THREE.Mesh(cardGeometry(THREE, random, clumps, TUFT_KINDS.length), makeShownMaterial(THREE, settings, day, 0.14, { map, vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  tufts.name = "islet tufts";
  group.add(tufts);
}

// The islet with everything on it. `share` is how much grows on it, against high quality.
export function paintIslet(random, tile, scale, share) {
  const picture = openPicture(720, FOOT - 490, 2060, FOOT + 60, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  addFragment(picture, random, tile, scale);
  addIsletGround(picture, tile, 1.1 / scale);
  const thorny = { kinks: 0.42, up: 0.2, twigs: 0.62, smallest: 21 };
  pen.save();
  pen.transform(FRAGMENT.size, 0, 0, FRAGMENT.size, FRAGMENT.left, FRAGMENT.top);
  addMound(pen, random, tile, scale);
  addStump(pen, random);
  pen.restore();
  // Dead bushes: a great one left of the stump, one across the fragment's foot, and one
  // alone on the right.
  for (const bush of [
    [1052, FOOT + 6, -2.5, 170, 9], [1042, FOOT + 6, -2.1, 180, 8], [1030, FOOT + 4, -2.8, 150, 8], [1060, FOOT + 8, -1.7, 130, 7], [1010, FOOT + 4, -2.3, 130, 6], [1058, FOOT + 4, -1.2, 110, 6],
    [1378, FOOT + 1, -2.35, 118, 8], [1372, FOOT + 2, -2.62, 128, 7], [1356, FOOT + 1, -2.0, 104, 6], [1330, FOOT + 2, -2.75, 84, 5], [1376, FOOT + 1, -1.85, 70, 4], [1300, FOOT + 2, -2.2, 70, 4],
    [1800, FOOT + 4, -2.2, 190, 11], [1806, FOOT + 4, -1.7, 150, 8], [1790, FOOT + 5, -2.8, 150, 8], [1812, FOOT + 4, -1.1, 120, 7],
  ]) {
    growBranch(pen, random, [bush[0], bush[1]], bush[2], bush[3] * 1.12, bush[4] * 0.9, thorny);
  }
  // A trunk lies across the foot of the middle one.
  fillShape(pen, [[1180, FOOT + 2], [1240, FOOT - 5], [1310, FOOT - 10], [1384, FOOT - 3], [1392, FOOT + 6], [1300, FOOT + 5], [1220, FOOT + 10]], "rgb(10, 28, 42)");
  addIsletPlants(pen, random, tile, Math.round(420 * share));
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The far shores                                                       */
/* ------------------------------------------------------------------ */

// The marsh's edge runs straight away on both sides, this far (metres) to the left and to
// the right of the middle.
const SHORE_LEFT = 13.4;
const SHORE_RIGHT = 15.2;

// How far the shores reach across the drawing.
const FAR_SHORE_LEFT = -2700;
const FAR_SHORE_RIGHT = 5000;

// How far out (metres) the water's edge is at a place across the drawing.
export function shoreDepthAt(across) {
  const aside = (across - SHOT.middle) * SHOT.pointShare;
  let away = 44;
  if (aside < -0.01) {
    away = -SHORE_LEFT / aside;
  } else if (aside > 0.01) {
    away = SHORE_RIGHT / aside;
  }
  const coves = 1 + 0.06 * Math.sin(across * 0.011) + 0.012 * Math.sin(across * 0.037 + 1);
  return Math.min(42, Math.max(8.6, away * coves));
}

// How far down the drawing that is.
export function shoreFootAt(across) {
  return waterLineAt(SHOT, shoreDepthAt(across));
}

// One side's shore: low black sedge with bulb reeds, thorn bushes, fallen trunks and a few
// odd yellow-green tufts.
export function paintShore(random, tile, scale, side, share) {
  let left = FAR_SHORE_LEFT;
  let right = 520;
  if (side > 0) {
    left = 1960;
    right = FAR_SHORE_RIGHT;
  }
  const picture = openPicture(left, 660, right, 1290, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // How large things on the shore look, for one near the player.
  function sizeAt(across) {
    return (shoreFootAt(across) - SHOT.seaLine) / 150;
  }
  // Its end toward the open water runs down to nothing.
  function heightAt(across) {
    let end = smoothStep(520, 330, across);
    if (side > 0) {
      end = smoothStep(1960, 2160, across);
    }
    return end * sizeAt(across) * (34 + 60 * noiseAt(tile, across * 0.32 + 40, 20));
  }
  const ground = paintSoftly(picture, 2 / scale, (across, down) => {
    const foot = shoreFootAt(across);
    const deep = down - (foot - heightAt(across)) - (noiseAt(tile, across * 1.4, 60) - 0.5) * 18 * sizeAt(across);
    const wet = noiseAt(tile, across * 0.7 + 10, down * 2.2);
    const colour = blend([5, 17, 24], [18, 48, 64], smoothStep(0.5, 0.85, wet));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(0, 3, deep) * smoothStep(foot + 1, foot - 2, down)];
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(ground, left, picture.top, right - left, picture.bottom - picture.top);
  // Fallen trunks and thorn bushes.
  for (let bush = 0; bush < 26; bush += 1) {
    const across = left + 190 + random() * (right - left - 380);
    const size = sizeAt(across);
    const foot = shoreFootAt(across) - heightAt(across) * random() * 0.8;
    for (let stem = 0; stem < 4; stem += 1) {
      growBranch(pen, random, [across + (random() - 0.5) * 20 * size, foot], -Math.PI / 2 + (random() - 0.5) * 2.3, (110 + random() * 130) * size, 7 * size, { kinks: 0.42, up: 0.2, twigs: 0.62, smallest: 26 * size });
    }
  }
  colourOver(picture, 12, (across, down) => {
    return [6, 24, 36, 255 * (0.5 + 0.3 * noiseAt(tile, across * 0.3, down * 0.3))];
  });
  const tufts = Math.round(1500 * share);
  for (let tuft = 0; tuft < tufts; tuft += 1) {
    const across = left + random() * (right - left);
    const size = sizeAt(across);
    const high = heightAt(across);
    if (high < 4) {
      continue;
    }
    const foot = shoreFootAt(across) - high * random();
    const patch = noiseAt(tile, across * 0.5 + 60, foot * 0.9);
    if (patch > 0.66 && random() < 0.5) {
      addTuft(pen, random, across, foot, 26 * size, [16, 38, 44], [84, 104, 80]);
    } else {
      addTuft(pen, random, across, foot, (22 + random() * 16) * size, [4, 14, 20], [26, 62, 78]);
    }
  }
  for (let clump = 0; clump < 15; clump += 1) {
    const middle = left + random() * (right - left);
    for (let reed = 0; reed < 9; reed += 1) {
      const across = middle + (random() - 0.5) * 90 * sizeAt(middle);
      if (heightAt(across) > 6) {
        addBulbReed(pen, random, across, shoreFootAt(across) - random() * heightAt(across) * 0.6, (22 + random() * 26) * sizeAt(across));
      }
    }
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* Smoke and lightning                                                  */
/* ------------------------------------------------------------------ */

// Low smoke that hangs over the water: billows lit white from inside in places
// (`lights`: [across, down, reach, how strong] each), soft mist elsewhere. `bank` makes it
// a level bank of mist instead, that hides where the water ends: how far down that `line` is,
// its `colour`, how much of it is `pale`, and a nearer bank at its `sides`, with a `gap` in
// the middle, from and to.
export function paintSmoke(tile, look) {
  const { left, right, top, foot, lights, step, bank } = look;
  const picture = openPicture(left, top, right, foot, 1 / step);
  const soft = paintSoftly(picture, step, (across, down) => {
    const curl = noiseAt(tile, across * 0.3 + 20, down * 0.5 + 70);
    // The colour and the cover of a level bank here, thickest along the line where the water
    // ends.
    function bankAt(level, most) {
      const cover = most * smoothStep(level.line - 78, level.line - 5, down + (curl - 0.5) * 30) * smoothStep(level.line + 22, level.line + 1, down);
      const pale = level.pale * smoothStep(16, 0, Math.abs(down - level.line - 2)) * smoothStep(0.35, 0.7, curl);
      return { cover, tone: blend(level.colour, [128, 164, 182], pale) };
    }
    if (bank !== undefined) {
      const ends = smoothStep(left, left + 220, across) * smoothStep(right, right - 220, across);
      const far = bankAt(bank, 1);
      // The nearer bank leaves the open water in the middle clear.
      const { gap } = bank.sides;
      const near = bankAt(bank.sides, Math.max(smoothStep(gap[0] + 160, gap[0], across), smoothStep(gap[1] - 160, gap[1], across)));
      const cover = near.cover + far.cover * (1 - near.cover);
      const tone = blend(far.tone, near.tone, near.cover / Math.max(0.001, cover));
      return [tone[0], tone[1], tone[2], 250 * cover * ends];
    }
    const puff = Math.abs(noiseAt(tile, across * 0.75 + curl * 60, down * 1.05 + 20) - 0.5) * 2;
    const fine = noiseAt(tile, across * 2.4 + 60, down * 2.8);
    const thick = (1 - puff) * 0.62 + curl * 0.36 + fine * 0.16;
    let lit = 0;
    for (const light of lights) {
      lit = Math.max(lit, light[3] * ovalShare([light[0], light[1], light[2], light[2] * 0.5], across, down));
    }
    const rise = smoothStep(top, foot - (foot - top) * 0.4, down) * smoothStep(foot, foot - 34, down);
    const ends = smoothStep(left, left + 220, across) * smoothStep(right, right - 220, across);
    const colour = blend([66, 120, 138], [206, 222, 226], lit * smoothStep(0.46, 0.84, thick));
    const cover = rise * ends * (0.34 * smoothStep(0.3, 0.8, curl) + 1.1 * lit * smoothStep(0.44, 0.72, thick));
    return [colour[0], colour[1], colour[2], 255 * Math.min(0.94, cover)];
  });
  picture.pen.drawImage(soft, 0, 0, soft.width, soft.height, left, top, right - left, foot - top);
  return finishPicture(picture, 0, "96, 146, 162");
}

// Breaks a line up into the zigzag of a spark.
function zigzag(random, from, to, jag) {
  let points = [from, to];
  let reach = jag;
  for (let round = 0; round < 5; round += 1) {
    const finer = [points[0]];
    for (let index = 1; index < points.length; index += 1) {
      const before = points[index - 1];
      const after = points[index];
      finer.push([(before[0] + after[0]) / 2 + (random() - 0.5) * reach, (before[1] + after[1]) / 2 + (random() - 0.5) * reach], after);
    }
    points = finer;
    reach *= 0.56;
  }
  return points;
}

// Paints `sets` of sparks, one above another in the same picture, of which only one is shown
// at a time (see addSparks() in dark-forest.js). A set is lines: [from across, from down, to
// across, to down, thickness] each, in `area` ([left, top, right, bottom]). Each has a white
// core, a faint glow and a few short side forks.
export function paintSparks(random, area, scale, sets) {
  const [left, top, right, bottom] = area;
  const tall = bottom - top;
  const picture = openPicture(left, top, right, top + tall * sets.length, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  for (let index = 0; index < sets.length; index += 1) {
    pen.save();
    pen.translate(0, index * tall);
    for (const spark of sets[index]) {
      const long = Math.hypot(spark[2] - spark[0], spark[3] - spark[1]);
      const lines = [zigzag(random, [spark[0], spark[1]], [spark[2], spark[3]], long * 0.3)];
      for (let fork = 0; fork < 2; fork += 1) {
        const start = lines[0][Math.floor(random() * lines[0].length)];
        lines.push(zigzag(random, start, [start[0] + (random() - 0.5) * long * 0.5, start[1] + (random() - 0.3) * long * 0.4], long * 0.12));
      }
      let wide = spark[4];
      for (const line of lines) {
        drawLine(pen, line, wide * 4, "rgba(201, 216, 250, 0.09)");
        drawLine(pen, line, wide * 1.9, "rgba(201, 216, 250, 0.16)");
        drawLine(pen, line, wide, "rgba(246, 249, 255, 1)");
        // The forks are thinner.
        wide = spark[4] * 0.6;
      }
    }
    pen.restore();
  }
  return finishPicture(picture, 0, "238, 243, 255");
}

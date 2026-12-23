// Fishing: the terraces across the pond at the Landing (see ponds/the-landing.js): green
// domes, houses under ivy, blossom trees, a long balustrade with a wall in blue shade under
// it, and one clear waterfall. Everything is in the places of the drawing described in
// the-landing-brush.js.

import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { AIR, IVY, PEACH, PINE, PINK, SHADE_IVY, TEAL, addBush, addFlatPine, addFlowers, addIvy, addLeafTree, addTaper, blend, fadeTones, inkOf, paintArea } from "./the-landing-brush.js";

// The air over the terraces, and the blue of the shade they lie in.
const HAZE = [140, 162, 192];
const SHADE = [48, 66, 96];
// The air's colour under the edges of this picture.
const VEIL = Math.round((AIR[0] + SHADE[0]) / 2) + ", " + Math.round((AIR[1] + SHADE[1]) / 2) + ", " + Math.round((AIR[2] + SHADE[2]) / 2);

// The top of the great wall, where the balustrade stands, by how far across.
const WALL_TOP = [[300, 690], [530, 732], [700, 762], [850, 790], [1000, 822], [1060, 834], [1150, 852], [1240, 872]];

// Leaves as they look over there.
const FAR_IVY = fadeTones(IVY, HAZE, 0.26);
const FAR_SHADE = fadeTones(SHADE_IVY, SHADE, 0.36);
const FAR_PINK = fadeTones(PINK, HAZE, 0.26);
const FAR_PEACH = fadeTones(PEACH, HAZE, 0.1);
const FAR_TEAL = fadeTones(TEAL, HAZE, 0.22);

/* ------------------------------------------------------------------ */
/* Buildings                                                            */
/* ------------------------------------------------------------------ */

// A green copper dome on a round tower. `look` holds its middle `across`, the `top` of the
// dome and its `foot`, half its width (`half`), how deep the round wall under it goes
// (`wall`), and whether it has a band of windows.
function addDome(picture, tile, step, look) {
  const { across, top, foot, half, wall, hasWindows } = look;
  const { pen } = picture;
  const area = { left: across - half - 6, top: top - 2, right: across + half + 6, bottom: wall };
  paintArea(picture, area, step, (place, down) => {
    const aside = (place - across) / half;
    const round = Math.sqrt(Math.max(0, 1 - aside * aside));
    if (down < foot) {
      const up = (foot - down) / (foot - top);
      const reach = Math.sqrt(Math.max(0, 1 - Math.pow(up, 2.3)));
      if (Math.abs(aside) > reach || reach === 0) {
        return [120, 150, 150, 0];
      }
      // Seams run up the copper to its tip, and old rain has streaked it.
      const seam = Math.abs(Math.sin(Math.asin(Math.min(1, Math.max(-1, aside / reach))) * 9));
      const stain = noiseAt(tile, place * 1.4, down * 0.4 + 60) - 0.5;
      const light = 0.5 - (aside / reach) * 0.42 + up * 0.2 + stain * 0.5 - 0.22 * smoothStep(0.24, 0, seam);
      const colour = blend([72, 98, 108], [172, 192, 172], Math.min(1, Math.max(0, light)));
      return [colour[0], colour[1], colour[2], 255];
    }
    if (Math.abs(aside) > 0.97) {
      return [120, 150, 150, 0];
    }
    const deep = (down - foot) / (wall - foot);
    const stain = noiseAt(tile, place * 1.3, down * 0.5 + 10) - 0.5;
    const curve = (1 - round) * half * 0.12;
    const course = ((down + curve) / 9) % 1;
    let light = 0.62 - aside * 0.4 + stain * 0.4 - 0.16 * smoothStep(0.84, 0.98, course);
    light -= 0.3 * smoothStep(0.05, 0, deep);
    let colour = blend([78, 92, 120], [196, 198, 200], Math.min(1, Math.max(0, light)));
    if (hasWindows && ((deep > 0.13 && deep < 0.46) || deep > 0.84)) {
      const turn = Math.asin(Math.min(1, Math.max(-1, aside)));
      const pane = Math.abs(Math.sin(turn * 11));
      const bar = Math.abs(Math.sin(deep * 40));
      colour = blend([44, 74, 116], [112, 154, 190], Math.min(1, Math.max(0, 0.3 - aside * 0.4 + stain)));
      if (pane < 0.24 || bar < 0.16) {
        colour = [48, 60, 84];
      }
    }
    return [colour[0], colour[1], colour[2], 255];
  });
  // The rim under the dome, and the spike with its ball.
  drawLine(pen, [[across - half, foot + 1], [across - half * 0.5, foot + half * 0.1], [across, foot + half * 0.13], [across + half * 0.5, foot + half * 0.1], [across + half, foot + 1]], half * 0.09, "rgb(118, 132, 142)");
  fillShape(pen, [[across - half * 0.13, top + 3], [across - half * 0.05, top - half * 0.16], [across + half * 0.05, top - half * 0.16], [across + half * 0.13, top + 3]], "rgb(62, 88, 96)");
  pen.fillStyle = "rgb(48, 72, 84)";
  pen.beginPath();
  pen.ellipse(across, top - half * 0.25, half * 0.16, half * 0.12, 0, 0, Math.PI * 2);
  pen.fill();
  drawLine(pen, [[across, top - half * 0.3], [across, top - half * 0.82]], half * 0.045, "rgb(52, 76, 88)");
}

// A wall of a house in the shade, `corners` clockwise from its upper left, with rows of
// windows ([share across, share down, wide, tall] each).
function addHouseWall(pen, tile, random, corners, dark, light, windows) {
  fillShape(pen, corners, inkOf(blend(dark, light, 0.5), 1));
  pen.save();
  pen.beginPath();
  for (const corner of corners) {
    pen.lineTo(corner[0], corner[1]);
  }
  pen.closePath();
  pen.clip();
  const [first, second, third, fourth] = corners;
  const wide = second[0] - first[0];
  const tall = Math.max(fourth[1], third[1]) - Math.min(first[1], second[1]);
  // Stains that run down, and patches where the plaster has come off.
  for (let stain = 0; stain < Math.abs(wide) * 1.3; stain += 1) {
    const across = first[0] + random() * wide;
    const from = Math.min(first[1], second[1]) + random() * random() * tall;
    const shade = noiseAt(tile, across * 2.1, from * 0.4);
    drawLine(pen, [[across, from], [across + (random() - 0.5) * 2, from + 6 + random() * tall * 0.5]], 1 + random() * 4, inkOf(blend(dark, light, shade * 1.3 - 0.1), 0.4));
  }
  for (const [share, under, half, high] of windows) {
    const across = first[0] + wide * share;
    const down = first[1] + (second[1] - first[1]) * share + tall * under;
    fillShape(pen, [[across - half - 2, down - 2], [across + half + 2, down - 2], [across + half + 2, down + high + 2], [across - half - 2, down + high + 2]], inkOf(blend(light, [255, 255, 255], 0.1), 0.8));
    fillShape(pen, [[across - half, down], [across + half, down], [across + half, down + high], [across - half, down + high]], inkOf(blend(dark, [10, 16, 30], 0.55), 1));
    drawLine(pen, [[across, down], [across, down + high]], 1.2, inkOf(light, 0.6));
    drawLine(pen, [[across - half, down + high * 0.5], [across + half, down + high * 0.5]], 1, inkOf(light, 0.5));
  }
  pen.restore();
}

// A tiled roof with wide eaves, seen from below: `eaves` is its lower edge from left to
// right ([across, down] each) and `ridge` the line along its top.
function addRoof(pen, eaves, ridge, dark, light) {
  fillShape(pen, eaves.concat(ridge.slice().reverse()), inkOf(dark, 1));
  const steps = 26;
  for (let row = 0; row <= steps; row += 1) {
    const share = row / steps;
    const low = [eaves[0][0] + (eaves[eaves.length - 1][0] - eaves[0][0]) * share, eaves[0][1] + (eaves[eaves.length - 1][1] - eaves[0][1]) * share];
    const high = [ridge[0][0] + (ridge[ridge.length - 1][0] - ridge[0][0]) * share, ridge[0][1] + (ridge[ridge.length - 1][1] - ridge[0][1]) * share];
    drawLine(pen, [low, high], 1.6, inkOf(blend(dark, light, 0.25 + ((row * 7) % 5) * 0.12), 0.8));
  }
  drawLine(pen, eaves, 4, inkOf(blend(dark, [20, 26, 40], 0.5), 1));
  drawLine(pen, eaves.map((point) => {
    return [point[0], point[1] - 2.5];
  }), 1.8, inkOf(light, 0.9));
  drawLine(pen, ridge, 2, inkOf(light, 0.9));
}

// The house in the middle of the terraces, two roofs over each other, with the red lantern
// that hangs from its corner.
function addMiddleHouse(pen, tile, random, share) {
  const dark = [52, 70, 98];
  const light = [148, 164, 184];
  addHouseWall(pen, tile, random, [[762, 690], [886, 700], [890, 800], [760, 780]], dark, light, [[0.24, 0.2, 7, 18], [0.5, 0.24, 7, 18], [0.78, 0.25, 7, 18], [0.36, 0.62, 8, 20]]);
  addHouseWall(pen, tile, random, [[776, 632], [872, 636], [872, 700], [776, 694]], dark, blend(light, dark, 0.2), [[0.28, 0.24, 7, 20], [0.6, 0.24, 7, 20]]);
  addHouseWall(pen, tile, random, [[872, 636], [904, 646], [900, 700], [872, 700]], [38, 52, 78], [86, 104, 132], []);
  // Slender posts under the lower eaves.
  for (const across of [742, 770, 838, 902, 914]) {
    addTaper(pen, [[across, 742], [across + 2, 700]], 4, 4, [44, 52, 76], [120, 128, 146]);
  }
  addRoof(pen, [[712, 706], [760, 694], [900, 706], [926, 714]], [[754, 664], [786, 668], [880, 676], [908, 690]], [62, 78, 104], [150, 164, 184]);
  addRoof(pen, [[744, 640], [762, 632], [890, 632], [920, 640]], [[808, 598], [822, 594], [840, 598], [856, 606]], [70, 84, 108], [186, 196, 208]);
  drawLine(pen, [[744, 640], [816, 596], [920, 638]], 3, "rgb(196, 204, 214)");
  // Teal plants on the roofs, and ivy down the walls.
  for (const [across, down, wide, tall, tones] of [[842, 634, 90, 22, FAR_TEAL], [860, 604, 60, 18, FAR_TEAL], [880, 616, 50, 18, FAR_IVY], [800, 700, 70, 30, FAR_IVY], [806, 668, 100, 32, FAR_IVY]]) {
    addBush(pen, random, [across, down], wide, tall, tones, 560 * share, 5);
  }
  addIvy(pen, random, tile, { left: 764, right: 884, topAt() {
    return 646;
  }, longest: 62, tones: FAR_IVY, size: 5, thin: 0.3 });
  addIvy(pen, random, tile, { left: 760, right: 890, topAt() {
    return 712;
  }, longest: 80, tones: FAR_SHADE, size: 5, thin: 0.42 });
  // The lantern: a tall red sign that glows.
  const glow = pen.createRadialGradient(925, 746, 4, 925, 746, 52);
  glow.addColorStop(0, "rgba(255, 96, 104, 0.6)");
  glow.addColorStop(1, "rgba(255, 96, 104, 0)");
  pen.fillStyle = glow;
  pen.fillRect(870, 690, 110, 110);
  fillShape(pen, [[916, 716], [933, 712], [938, 720], [937, 772], [930, 784], [919, 780], [914, 768]], "rgb(140, 44, 58)");
  fillShape(pen, [[918, 720], [931, 716], [934, 722], [933, 768], [928, 776], [920, 774]], "rgb(178, 54, 66)");
  pen.lineCap = "round";
  for (const stroke of [[[922, 726], [929, 728], [927, 736], [921, 738]], [[921, 744], [930, 742], [930, 752], [923, 756]], [[926, 756], [927, 768]], [[921, 762], [931, 764]]]) {
    drawLine(pen, stroke, 2, "rgb(255, 214, 210)");
  }
}

// The pink houses under the right dome.
function addPinkHouses(pen, tile, random, share) {
  const dark = [82, 76, 104];
  const light = [178, 142, 152];
  addHouseWall(pen, tile, random, [[1068, 748], [1132, 742], [1134, 832], [1068, 826]], dark, light, [[0.3, 0.2, 6, 18], [0.72, 0.2, 6, 18]]);
  addHouseWall(pen, tile, random, [[1126, 762], [1228, 770], [1228, 872], [1126, 862]], blend(dark, SHADE, 0.3), blend(light, SHADE, 0.12), [[0.3, 0.2, 7, 22], [0.62, 0.22, 7, 22], [0.5, 0.62, 7, 20]]);
  addHouseWall(pen, tile, random, [[1210, 764], [1242, 776], [1240, 872], [1210, 872]], [66, 62, 88], [132, 108, 126], [[0.5, 0.26, 5, 20]]);
  addRoof(pen, [[1116, 768], [1160, 762], [1230, 770], [1248, 780]], [[1126, 752], [1160, 750], [1226, 758], [1240, 768]], [98, 82, 104], [196, 164, 170]);
  addRoof(pen, [[1062, 750], [1138, 744]], [[1066, 738], [1134, 734]], [98, 82, 104], [186, 156, 166]);
  for (const [across, down, wide, tall, tones] of [[1180, 750, 100, 24, FAR_TEAL], [1160, 760, 80, 26, FAR_IVY], [1222, 760, 50, 24, FAR_IVY], [1140, 830, 60, 80, FAR_SHADE], [1230, 850, 60, 70, FAR_IVY], [1090, 836, 70, 40, FAR_IVY]]) {
    addBush(pen, random, [across, down], wide, tall, tones, 560 * share, 5);
  }
}

/* ------------------------------------------------------------------ */
/* The great wall                                                       */
/* ------------------------------------------------------------------ */

// Whether a place is inside an arch: `across` is its middle, `half` half its width and `top`
// where it starts to bend.
function isInArch(place, down, across, half, top) {
  const aside = Math.abs(place - across);
  if (aside > half) {
    return false;
  }
  if (down > top) {
    return true;
  }
  return Math.hypot(aside, (top - down) * 0.9) < half;
}

// The wall under the balustrade: dark blue stone with deep arches, and columns of red and
// cream zigzags beside the great door.
function addGreatWall(picture, tile, step) {
  const area = { left: 300, top: 690, right: 1250, bottom: 1240 };
  paintArea(picture, area, step, (across, down) => {
    const top = stepBetween(WALL_TOP, across);
    if (down < top) {
      return [SHADE[0], SHADE[1], SHADE[2], 0];
    }
    const deep = down - top;
    const stone = noiseAt(tile, across * 1.5, down * 0.8 + 20);
    const broad = noiseAt(tile, across * 0.3 + 50, down * 0.3);
    // Rain has drawn long dark stains down it.
    const stain = noiseAt(tile, across * 1.1 + 70, down * 0.045 + 30);
    let light = 0.3 + stone * 0.3 + broad * 0.3 - 0.42 * smoothStep(0.52, 0.76, stain) * smoothStep(200, 20, deep);
    // Cornices run along under its top.
    for (const [from, thick] of [[4, 9], [30, 6], [196, 8]]) {
      light += 0.4 * smoothStep(from - 2, from, deep) * smoothStep(from + thick, from + thick * 0.4, deep);
      light -= 0.3 * smoothStep(from + thick, from + thick + 2, deep) * smoothStep(from + thick + 16, from + thick + 2, deep);
    }
    let colour = blend([28, 42, 68], [94, 116, 150], Math.min(1, Math.max(0, light)));
    // Ivy grown flat against the stone.
    const green = smoothStep(0.46, 0.62, noiseAt(tile, across * 0.62 + 90, down * 0.3 + 40) + 0.16 * smoothStep(700, 860, across));
    const leaf = noiseAt(tile, across * 5.1, down * 5.3);
    colour = blend(colour, blend([20, 42, 50], [74, 108, 98], leaf), 0.86 * green);
    // The great door, lit pink from inside, and the arches with old statues in them.
    if (isInArch(across, down, 616, 66, 900)) {
      const inner = isInArch(across, down, 612, 42, 908);
      const ring = (Math.hypot(Math.min(0, down - 900) * 0.9, across - 616) / 9) % 1;
      colour = blend([42, 52, 80], [96, 108, 138], ring * (0.3 + stone * 0.8));
      if (inner) {
        colour = blend([104, 62, 82], [44, 42, 68], smoothStep(850, 1010, down) * 0.8 + (stone - 0.4) * 0.8);
        if (Math.abs(across - 612) < 2) {
          colour = [54, 44, 70];
        }
      }
    }
    if (isInArch(across, down, 874, 52, 996)) {
      const ring = Math.hypot(Math.min(0, down - 996) * 0.9, across - 874);
      colour = blend([14, 21, 40], [40, 54, 78], stone * smoothStep(960, 1090, down) + 0.14);
      if (ring > 38) {
        colour = blend([84, 98, 130], [142, 154, 178], stone * 0.8 + 0.2 * Math.sin(across * 0.7));
      }
    }
    // A lighter blue haze lies at its foot.
    colour = blend(colour, HAZE, 0.08 + 0.12 * smoothStep(960, 1150, down) + 0.12 * smoothStep(900, 1200, across));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(top, top + 1.5, down)];
  });
  const { pen } = picture;
  // The bust of an old hero in its arch, lit from the left, dark on its other side.
  const headline = [[968, 2], [974, 8], [984, 11], [994, 10], [1002, 6], [1007, 6], [1011, 15], [1018, 23], [1030, 26], [1042, 22], [1048, 13], [1062, 14]];
  paintArea(picture, { left: 844, top: 966, right: 906, bottom: 1062 }, step, (across, down) => {
    const half = stepBetween(headline, down);
    const aside = (across - 874 - (noiseAt(tile, across, down * 1.4) - 0.5) * 3) / half;
    if (down < 968 || Math.abs(aside) > 1) {
      return [40, 52, 78, 0];
    }
    const carved = noiseAt(tile, across * 2.3 + 40, down * 2.1) - 0.5;
    // Its face: a brow, hollows for the eyes, and a beard.
    const eyes = smoothStep(4, 1, Math.abs(down - 983)) * smoothStep(0.9, 0.3, Math.abs(aside));
    const light = 0.6 - aside * 0.5 + carved * 0.6 - 0.4 * eyes - 0.3 * smoothStep(1026, 1050, down);
    const colour = blend([30, 42, 66], [146, 160, 180], Math.min(1, Math.max(0, light)));
    return [colour[0], colour[1], colour[2], 255];
  });
  // Columns with a red and cream zigzag up them. Tiles have gone, and the rest have faded.
  for (const [across, wide, top] of [[700, 20, 790], [724, 9, 792], [540, 13, 766], [795, 11, 850]]) {
    fillShape(pen, [[across - wide * 0.8, top], [across + wide * 0.8, top + 3], [across + wide * 0.62, 1092], [across - wide * 0.72, 1088]], "rgb(82, 96, 126)");
    fillShape(pen, [[across - wide * 0.5, top + 8], [across + wide * 0.5, top + 10], [across + wide * 0.4, 1086], [across - wide * 0.46, 1084]], "rgb(146, 144, 158)");
    for (let row = 0; row < 52; row += 1) {
      const down = top + 14 + row * 5.75;
      if (down > 1078) {
        break;
      }
      const half = wide * 0.44;
      const worn = noiseAt(tile, across * 3, row * 1.3);
      for (const side of [-1, 1]) {
        if (noiseAt(tile, across + side * 40, row * 7.7) < 0.24) {
          continue;
        }
        const colour = blend([138, 66, 76], [92, 92, 118], smoothStep(0.3, 0.66, worn));
        drawLine(pen, [[across + side * half, down + worn * 1.4], [across, down + 5.4]], 1.8 + worn, inkOf(colour, 0.5 + worn * 0.5));
      }
    }
    for (let stain = 0; stain < 16; stain += 1) {
      const from = top + noiseAt(tile, stain * 31, across) * 230;
      drawLine(pen, [[across + (stain / 15 - 0.5) * wide, from], [across + (stain / 15 - 0.5) * wide * 0.94, from + 50]], 2.4, "rgba(30, 42, 64, 0.34)");
    }
    drawLine(pen, [[across + wide * 0.84, top + 4], [across + wide * 0.7, 1090]], 2.4, "rgba(34, 46, 76, 0.8)");
  }
}

// Iron railings along `lineAt(across)`, `tall` high, with rings between the rails.
function addRailing(pen, left, right, lineAt, tall, colour) {
  const top = [];
  const foot = [];
  for (let across = left; across <= right; across += 10) {
    top.push([across, lineAt(across) - tall]);
    foot.push([across, lineAt(across)]);
  }
  for (let across = left; across <= right; across += 5) {
    drawLine(pen, [[across, lineAt(across)], [across, lineAt(across) - tall]], 1, inkOf(colour, 0.85));
  }
  for (let across = left; across <= right; across += 20) {
    pen.strokeStyle = inkOf(blend(colour, [220, 226, 236], 0.2), 0.9);
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.ellipse(across + 10, lineAt(across + 10) - tall * 0.5, 6, tall * 0.34, 0, 0, Math.PI * 2);
    pen.stroke();
    drawLine(pen, [[across, lineAt(across) + 1], [across, lineAt(across) - tall * 1.16]], 2.4, inkOf(colour, 1));
  }
  drawLine(pen, top, 2.6, inkOf(blend(colour, [220, 226, 236], 0.34), 1));
  drawLine(pen, foot, 2.4, inkOf(colour, 1));
}

/* ------------------------------------------------------------------ */
/* Water, trees and rocks                                               */
/* ------------------------------------------------------------------ */

// The clear waterfall that leaps over the edge of the terrace: a few uneven strands with gaps
// between, torn at their sides, with spray where they land.
function addWaterfall(pen, random) {
  const top = 832;
  // The mouth it runs from.
  fillShape(pen, [[1040, 822], [1132, 838], [1132, 852], [1040, 836]], "rgb(142, 158, 182)");
  const strands = [[-22, 5, 0.5], [-12, 8, 1], [0, 6, 0.8], [9, 9, 1], [21, 5, 0.6], [28, 3, 0.3]];
  for (let thread = 0; thread < 560; thread += 1) {
    const [aside, wide, strength] = strands[Math.floor(random() * strands.length)];
    const fall = random() * random();
    // They spread and wander as they fall.
    const spot = aside * (1 + fall * 0.24) + (random() + random() - 1) * wide * (0.8 + fall * 1.6) + Math.sin(fall * 6 + aside) * 3;
    const from = top + 4 + Math.abs(aside) * 0.2 + fall * 236;
    const long = 12 + random() * random() * 100;
    const light = 0.3 + strength * 0.5 + (random() - 0.5) * 0.5;
    drawLine(pen, [[1086 + spot, from], [1086 + spot + (random() - 0.5) * 3, from + long]], 0.7 + random() * random() * 3, inkOf(blend([128, 156, 190], [240, 244, 248], Math.min(1, Math.max(0, light))), (0.16 + random() * 0.5) * strength));
  }
  // Drops that fly off to the sides.
  for (let drop = 0; drop < 150; drop += 1) {
    const fall = random();
    pen.fillStyle = "rgba(222, 232, 242, " + (0.2 + random() * 0.4).toFixed(2) + ")";
    pen.fillRect(1088 + (random() - 0.5) * (56 + fall * 60), 850 + fall * 240, 1 + random() * 1.6, 1.4 + random() * 3);
  }
  for (let puff = 0; puff < 90; puff += 1) {
    addPuff(pen, 1088 + (random() + random() - 1) * 90, 1092 - random() * random() * 110, 14 + random() * 40, "206, 220, 236", 0.17);
  }
}

// A soft round puff of mist, `wide` from its middle to its edge.
function addPuff(pen, across, down, wide, colour, cover) {
  const mist = pen.createRadialGradient(across, down, 1, across, down, wide);
  mist.addColorStop(0, "rgba(" + colour + ", " + cover + ")");
  mist.addColorStop(1, "rgba(" + colour + ", 0)");
  pen.fillStyle = mist;
  pen.fillRect(across - wide, down - wide, wide * 2, wide * 2);
}

// The light that falls slanting past the houses in soft shafts, and the pale blue mist that
// lies in the lower third of the terraces.
function addShaftsAndMist(pen, random) {
  pen.save();
  // Only over what is painted already.
  pen.globalCompositeOperation = "source-atop";
  for (const [across, wide, cover] of [[560, 60, 0.13], [690, 36, 0.1], [760, 90, 0.12], [900, 44, 0.12], [985, 80, 0.1], [1140, 50, 0.08]]) {
    const shade = pen.createLinearGradient(across, 760, across + wide, 760 - wide * 0.3);
    shade.addColorStop(0, "rgba(186, 204, 224, 0)");
    shade.addColorStop(0.5, "rgba(186, 204, 224, " + cover + ")");
    shade.addColorStop(1, "rgba(186, 204, 224, 0)");
      fillShape(pen, [[across - 60, 560], [across + wide + 60, 560], [across + wide + 260, 1240], [across + 60, 1240]], shade);
  }
  const mist = pen.createLinearGradient(0, 880, 0, 1130);
  mist.addColorStop(0, "rgba(156, 176, 194, 0)");
  mist.addColorStop(1, "rgba(156, 176, 194, 0.32)");
  pen.fillStyle = mist;
  pen.fillRect(300, 880, 1130, 360);
  for (let puff = 0; puff < 46; puff += 1) {
    addPuff(pen, 420 + random() * 860, 960 + random() * 150, 50 + random() * 90, "156, 176, 194", 0.1);
  }
  pen.restore();
}

// The split trunk of a giant tree and the rocks at the right end of the terraces, with pale
// trees and a far hill behind.
function addStump(picture, tile, random, step, share) {
  const { pen } = picture;
  // The far hill, flat blue.
  paintArea(picture, { left: 1280, top: 850, right: 1660, bottom: 1240 }, step * 1.6, (across, down) => {
    const line = stepBetween([[1280, 906], [1380, 884], [1448, 876], [1500, 884], [1552, 902], [1612, 926], [1660, 930]], across) + (noiseAt(tile, across * 0.9, 20) - 0.5) * 12;
    const shade = noiseAt(tile, across * 0.8, down * 1.1);
    const colour = blend([134, 152, 180], [168, 182, 202], shade + 0.3 * smoothStep(line, line + 60, down));
    return [colour[0], colour[1], colour[2], 235 * smoothStep(line, line + 3, down)];
  });
  const paleBark = [198, 158, 132];
  const darkBark = [128, 104, 104];
  const pale = [[104, 122, 96], [134, 152, 110], [162, 176, 126], [188, 198, 148]];
  addFlatPine(pen, random, { trunk: [[1384, 962], [1372, 900], [1376, 846], [1366, 806]], wide: 20, plates: [[1330, 800, 52, 24], [1394, 794, 48, 20], [1310, 826, 40, 18]], tones: pale, dark: darkBark, light: paleBark, count: 9 * share });
  addFlatPine(pen, random, { trunk: [[1436, 962], [1440, 906], [1424, 860], [1432, 826]], wide: 18, plates: [[1414, 818, 46, 20], [1452, 842, 36, 16], [1470, 860, 24, 12]], tones: pale, dark: darkBark, light: paleBark, count: 9 * share });
  for (const [across, down, wide, tall] of [[1420, 920, 120, 60], [1380, 950, 140, 50], [1470, 930, 70, 44], [1320, 940, 80, 60]]) {
    addBush(pen, random, [across, down], wide, tall, pale, 620 * share, 6);
  }
  // The rock it stands on.
  paintArea(picture, { left: 1160, top: 860, right: 1420, bottom: 1240 }, step, (across, down) => {
    const line = stepBetween([[1160, 930], [1186, 896], [1220, 884], [1262, 898], [1300, 930], [1360, 946], [1420, 960]], across) + (noiseAt(tile, across * 1.6, 90) - 0.5) * 18;
    const lump = noiseAt(tile, across * 0.8, down * 0.9) - noiseAt(tile, across * 0.8 - 7, down * 0.9 - 9);
    const lit = 0.42 + lump * 1.3 + (noiseAt(tile, across * 3, down * 3.3) - 0.5) * 0.3 - 0.24 * smoothStep(20, 160, down - line);
    let colour = blend([58, 70, 96], [156, 164, 172], Math.min(1, Math.max(0, lit)));
    const green = smoothStep(0.5, 0.64, noiseAt(tile, across * 0.7 + 30, down * 0.8 + 70) + 0.3 * smoothStep(24, 0, down - line));
    colour = blend(colour, blend([48, 72, 74], [124, 146, 108], Math.min(1, Math.max(0, lit + 0.1))), green * 0.8);
    return [colour[0], colour[1], colour[2], 255 * smoothStep(line, line + 2, down) * smoothStep(1420, 1380, across)];
  });
  // The trunk: a jagged spike that leans to the right, split down its length.
  paintArea(picture, { left: 1230, top: 770, right: 1380, bottom: 1010 }, step, (across, down) => {
    const along = (down - 776) / 224;
    if (along < 0) {
      return [90, 72, 84, 0];
    }
    const middle = 1358 - 78 * Math.pow(along, 0.72);
    const half = 3 + 50 * Math.pow(along, 0.8) + (noiseAt(tile, 40, down * 2.6) - 0.5) * 12;
    const aside = (across - middle) / half;
    const notch = (noiseAt(tile, across * 2.4, 130) - 0.5) * 40 * (1 - along);
    if (Math.abs(aside) > 1 || down < 776 + notch + Math.max(0, -aside) * 26) {
      return [90, 72, 84, 0];
    }
    const groove = noiseAt(tile, aside * 40 + 60, down * 0.34 + 10) - noiseAt(tile, aside * 40 + 63, down * 0.34 + 10);
    const lit = 0.46 - aside * 0.3 + groove * 1.7 + (noiseAt(tile, across * 3, down * 2) - 0.5) * 0.24;
    let colour = blend([66, 54, 78], [166, 128, 122], Math.min(1, Math.max(0, lit)));
    colour = blend(colour, [96, 124, 96], 0.7 * smoothStep(0.58, 0.7, noiseAt(tile, across * 1.1, down * 0.8 + 50)));
    return [colour[0], colour[1], colour[2], 255];
  });
  addTaper(pen, [[1270, 884], [1252, 850], [1262, 822], [1244, 800]], 9, 2, [74, 62, 86], [150, 122, 122]);
  for (const [across, down, wide, tall] of [[1262, 900, 90, 50], [1208, 890, 70, 30], [1300, 960, 110, 60], [1230, 950, 100, 60]]) {
    addBush(pen, random, [across, down], wide, tall, FAR_IVY, 560 * share, 6);
  }
}

// The blossom trees on the terraces.
function addBlossoms(pen, random, share) {
  const bark = { dark: [92, 74, 92], light: [172, 142, 146] };
  const trees = [
    [[606, 758], 192, FAR_PINK, 4200, -0.02, 0.6], [[690, 720], 96, FAR_PINK, 1100, 0.24, 0.4], [[1062, 836], 292, FAR_PINK, 6400, 0.02, 0.36], [[770, 780], 80, FAR_PEACH, 1200, 0, 0.4],
    [[1194, 902], 82, fadeTones(PEACH, [214, 150, 148], 0.4), 1100, 0, 0.4], [[980, 800], 60, FAR_PINK, 600, 0.2, 0.5], [[1120, 800], 66, FAR_PINK, 700, 0.2, 0.5],
  ];
  for (const [foot, tall, tones, count, lean, spread] of trees) {
    addLeafTree(pen, random, { foot, tall, dark: bark.dark, light: bark.light, tones, count: count * share, long: 5.2, lean, spread });
  }
  // A bare bough of an old tree beside the tallest.
  for (const bough of [[[1010, 800], [1002, 730], [984, 680], [946, 640]], [[994, 690], [1000, 650], [990, 622]], [[968, 664], [950, 676], [936, 670]], [[990, 700], [966, 716], [956, 748]]]) {
    addTaper(pen, bough, 14, 2, [82, 68, 86], [170, 142, 140]);
  }
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// A string of tiny flags far off, from one place to another, `sag` deep.
function addFarFlags(pen, random, from, to, sag) {
  const count = 26;
  for (let flag = 0; flag < count; flag += 1) {
    const share = (flag + 0.5) / count;
    const across = from[0] + (to[0] - from[0]) * share;
    const down = from[1] + (to[1] - from[1]) * share + sag * 4 * share * (1 - share);
    const colour = [[196, 92, 96], [104, 164, 160], [210, 212, 204]][Math.floor(random() * 3)];
    fillShape(pen, [[across - 2.4, down], [across + 2.4, down], [across + 1.8, down + 6], [across - 1.8, down + 7]], inkOf(colour, 0.9));
  }
}

// The terraces across the pond, from the round tower on the left to the split trunk.
export function paintTerraces(random, tile, scale, step, share) {
  const picture = openPicture(300, 370, 1670, 1240, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  // The green hill and gardens behind the houses.
  for (const [across, down, wide, tall, tones] of [[420, 660, 300, 200, FAR_SHADE], [640, 680, 260, 90, FAR_SHADE], [720, 690, 120, 70, FAR_IVY], [960, 740, 200, 90, FAR_SHADE], [1030, 780, 180, 80, FAR_IVY]]) {
    addBush(pen, random, [across, down], wide, tall, tones, 1600 * share, 7);
  }
  addDome(picture, tile, step, { across: 548, top: 420, foot: 470, half: 41, wall: 640, hasWindows: true });
  addHouseWall(pen, tile, random, [[584, 474], [608, 470], [614, 610], [584, 610]], [78, 78, 100], [150, 148, 160], []);
  addHouseWall(pen, tile, random, [[608, 532], [632, 536], [632, 620], [608, 620]], [64, 66, 92], [116, 118, 138], []);
  // The small guard on top of the pier.
  fillShape(pen, [[594, 470], [592, 446], [597, 434], [603, 434], [607, 446], [606, 470]], "rgb(66, 78, 98)");
  pen.fillStyle = "rgb(78, 92, 112)";
  pen.beginPath();
  pen.arc(600, 429, 5, 0, Math.PI * 2);
  pen.fill();
  addDome(picture, tile, step, { across: 712, top: 640, foot: 668, half: 36, wall: 690, hasWindows: false });
  addDome(picture, tile, step, { across: 1166, top: 678, foot: 728, half: 47, wall: 772, hasWindows: false });
  addRailing(pen, 524, 750, (across) => {
    return 620 + (across - 524) * 0.17;
  }, 16, [84, 98, 124]);
  addRailing(pen, 900, 1080, (across) => {
    return 700 + (across - 900) * 0.16;
  }, 18, [84, 98, 124]);
  addFarFlags(pen, random, [602, 440], [800, 592], 26);
  addFarFlags(pen, random, [548, 404], [470, 620], 10);
  addMiddleHouse(pen, tile, random, share);
  addPinkHouses(pen, tile, random, share);
  for (const [across, down, wide, tall, tones] of [[520, 740, 160, 60, FAR_SHADE], [640, 760, 160, 40, FAR_SHADE], [900, 786, 120, 50, FAR_IVY], [980, 806, 120, 44, FAR_IVY], [860, 780, 80, 40, FAR_SHADE], [1110, 846, 90, 26, FAR_IVY]]) {
    addBush(pen, random, [across, down], wide, tall, tones, 760 * share, 6);
  }
  addFlowers(pen, random, [960, 796], 160, 50, [214, 206, 224], 46, 2.2);
  addBlossoms(pen, random, share);
  addGreatWall(picture, tile, step);
  // Ivy that pours over the edge of the terrace in long bunches.
  const lineAt = (across) => {
    return stepBetween(WALL_TOP, across) + 4;
  };
  addIvy(pen, random, tile, { left: 320, right: 1240, topAt: lineAt, longest: 56, tones: FAR_SHADE, size: 6, thin: 0.12 });
  for (const [left, right, longest] of [[556, 640, 110], [768, 862, 140], [640, 740, 60], [960, 1040, 70], [1130, 1230, 90], [690, 722, 40], [480, 560, 70], [862, 960, 120]]) {
    addIvy(pen, random, tile, { left, right, topAt: lineAt, longest, tones: FAR_IVY, size: 6, thin: 0.2 });
  }
  addRailing(pen, 500, 1160, (across) => {
    return stepBetween(WALL_TOP, across);
  }, 30, [66, 80, 110]);
  // The low ledges in front of it, and the garden at its foot.
  for (const [left, right, top, foot] of [[640, 910, 1032, 1064], [500, 1000, 1104, 1240]]) {
    paintArea(picture, { left, top, right, bottom: foot }, step, (across, down) => {
      const light = 0.4 + noiseAt(tile, across * 1.4, down * 1.1) * 0.5 + 0.4 * smoothStep(top + 9, top + 2, down) - 0.4 * smoothStep(top + 9, top + 14, down) * smoothStep(top + 30, top + 14, down);
      const colour = blend([56, 74, 104], [156, 172, 194], Math.min(1, Math.max(0, light)));
      return [colour[0], colour[1], colour[2], 255];
    });
  }
  addIvy(pen, random, tile, { left: 640, right: 910, topAt() {
    return 1034;
  }, longest: 40, tones: FAR_SHADE, size: 6, thin: 0.3 });
  for (let bush = 0; bush < 16; bush += 1) {
    const across = 480 + bush * 48 + random() * 30;
    const tones = [FAR_SHADE, FAR_SHADE, FAR_IVY, FAR_TEAL][Math.floor(random() * 4)];
    addBush(pen, random, [across, 1120 + random() * 30], 90, 60 + random() * 30, tones, 360 * share, 7);
  }
  addWaterfall(pen, random);
  addShaftsAndMist(pen, random);
  addStump(picture, tile, random, step, share);
  // The great peach tree in its stone planter, and a soft green pine by the falls.
  addFlatPine(pen, random, { trunk: [[1110, 1100], [1100, 1050], [1112, 1010], [1104, 984]], wide: 12, plates: [[1070, 990, 44, 18], [1126, 976, 42, 18], [1146, 1002, 34, 14], [1054, 1012, 30, 12]], tones: fadeTones(PINE, HAZE, 0.36), dark: [72, 76, 88], light: [140, 132, 130], count: 9 * share });
  addHouseWall(pen, tile, random, [[914, 1040], [980, 1036], [982, 1130], [914, 1130]], [104, 112, 122], [186, 188, 188], []);
  addHouseWall(pen, tile, random, [[980, 1036], [1004, 1042], [1004, 1130], [982, 1130]], [66, 78, 100], [112, 122, 140], []);
  addIvy(pen, random, tile, { left: 916, right: 962, topAt() {
    return 1040;
  }, longest: 50, tones: FAR_IVY, size: 6, thin: 0.2 });
  addLeafTree(pen, random, { foot: [966, 1040], tall: 206, dark: [92, 62, 56], light: [176, 122, 100], tones: PEACH, count: 6400 * share, long: 6, lean: 0.01, spread: 0.4 });
  return finishPicture(picture, 26, VEIL);
}

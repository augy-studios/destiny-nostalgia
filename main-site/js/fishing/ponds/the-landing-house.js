// Fishing: the house in the trees on the left of the Landing, and the dark mossy cliffs
// round both ends of the pond (see ponds/the-landing.js). Everything is in the places of the
// drawing described in the-landing-brush.js.

import { layeredLight } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture, waterLineAt } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { IVY, PEACH, PINE, SHADE_IVY, SHOT, TEAL, VEIL_COLOUR, addBarkTrunk, addBush, addFlatPine, addFlowers, addIvy, addLeafTree, addNeedles, addSpray, addTaper, blend, concreteLight, fadeTones, gatherLeaves, mossColour, mossShare, paintArea } from "./the-landing-brush.js";

// Leaves in the deep shade of the cliff.
const DEEP = [[6, 14, 14], [12, 26, 22], [22, 42, 32], [36, 60, 40], [58, 84, 52]];
const DEEP_PINE = fadeTones(PINE, [14, 26, 28], 0.4);

/* ------------------------------------------------------------------ */
/* Cliffs                                                               */
/* ------------------------------------------------------------------ */

// The top of the cliff on the left, and that of the one on the right behind the bridge.
const LEFT_TOP = [[-4200, -240], [-3000, -330], [-2200, -120], [-1600, 40], [-1100, 130], [-700, 120], [-420, 170], [-160, 130], [20, 170], [130, 176], [220, 240], [300, 330], [360, 420], [400, 700]];
const RIGHT_TOP = [
  [3040, 1330], [3300, 1290], [3390, 1230], [3440, 1080], [3490, 860], [3560, 700], [3900, 640], [4000, 590], [4100, 600], [4220, 630], [4340, 520], [4500, 420], [4900, 300], [5600, 60],
  [6400, -160], [7400, -300],
];
// How far out (metres) the cliff on the right stands.
export const RIGHT_REACH = 33;

// How far down the drawing the water meets that cliff, which bends round the player.
function rightWaterLine(across) {
  const aside = (across - SHOT.middle) * SHOT.pointShare;
  return waterLineAt(SHOT, RIGHT_REACH / Math.sqrt(1 + aside * aside));
}

// The colour of a mossy cliff at a place: tilted beds of broken rock with a dark crack under
// each lip, moss on the ledges, and long green stains. `under` is how deep it lies under the
// cliff's top, `lit` how much sun reaches it, and `dark` and `light` are the rock's colours.
function cliffColour(tile, crags, across, down, under, lit, dark, light) {
  const rock = layeredLight(tile, crags, across, down, 1.5, [0.22, -0.16], 0.9);
  // The beds: each stands out over the one below.
  const place = (down - across * 0.16 + noiseAt(tile, across * 0.09, down * 0.05) * 150 + noiseAt(tile, across * 0.5, down * 0.4) * 26) / 104;
  const bed = place - Math.floor(place);
  const wide = noiseAt(tile, across * 0.13 + Math.floor(place) * 37, 200);
  const lip = smoothStep(0.34, 0.6, wide) * (0.5 * smoothStep(0.26, 0, bed) - 0.62 * smoothStep(0.78, 0.98, bed));
  // Upright cracks that split them into blocks.
  const crack = smoothStep(0.05, 0.01, Math.abs(noiseAt(tile, across * 0.31 + Math.floor(place) * 53, down * 0.05) - 0.5));
  const level = Math.min(1, Math.max(0, rock * 0.92 + lip - 0.34 * crack - 0.06)) * lit;
  let colour = blend([dark[0] * 0.5, dark[1] * 0.5, dark[2] * 0.56], dark, Math.min(1, level * 2.6));
  colour = blend(colour, light, smoothStep(0.24, 1, level));
  const wish = noiseAt(tile, across * 0.42 + 20, down * 0.17 + 70) * 0.7 + noiseAt(tile, across * 1.7, down * 1.1) * 0.22 + 0.4 * lip + 0.24 * smoothStep(90, 0, under);
  return blend(colour, mossColour(tile, across * 0.6, down * 0.6, level * 1.5), 0.86 * smoothStep(0.56, 0.72, wish));
}

// Paints cliff into a picture from its line `top` down, inside `area`, whose left edge fades
// out over `fade`.
function addCliff(picture, tile, crags, step, area, top, litAt, dark, light, fade = 1) {
  paintArea(picture, area, step, (across, down) => {
    const line = stepBetween(top, across) + (noiseAt(tile, across * 0.5, 30) - 0.5) * 60 + (noiseAt(tile, across * 1.9, 80) - 0.5) * 26;
    if (down < line) {
      return [20, 32, 34, 0];
    }
    const colour = cliffColour(tile, crags, across, down, down - line, litAt(across, down), dark, light);
    return [colour[0], colour[1], colour[2], 255 * smoothStep(line, line + 3, down) * smoothStep(0, fade, across - area.left - 0.5 * fade * noiseAt(tile, across * 0.8, down * 0.8))];
  });
}

// One fern: fronds that arch out and hang down from a root at `place`, each about `long`.
function addFern(pen, random, place, long, tones, lit) {
  const leaves = gatherLeaves(pen, tones, 0.17);
  const fronds = 5 + Math.floor(random() * 5);
  for (let frond = 0; frond < fronds; frond += 1) {
    const turn = 1.5 + ((frond + random()) / fronds - 0.5) * 4.6;
    addSpray(random, leaves, place, turn, long * (0.6 + random() * 0.7), long * 0.2, lit + (random() - 0.5) * 0.3 - Math.sin(turn) * 0.1, 17);
  }
  leaves.paint();
}

// A few strands of ivy that hang from one spot, all of different lengths.
function addStrands(pen, random, place, longest, tones, size, share) {
  const leaves = gatherLeaves(pen, tones);
  const strands = 4 + Math.floor(random() * 7);
  for (let strand = 0; strand < strands; strand += 1) {
    let across = place[0] + (random() - 0.5) * size * 12;
    const long = longest * (0.2 + random() * random() * 0.8);
    const light = 0.2 + random() * 0.6;
    for (let down = 0; down < long; down += (size * 0.6) / Math.sqrt(share)) {
      across += (random() - 0.5) * size * 0.5;
      leaves.add(across + (random() - 0.5) * size, place[1] + down, size * (0.6 + random() * 0.9), 0.6 + random() * 2, light + (random() - 0.5) * 0.5 - 0.2 * (down / long));
    }
  }
  leaves.paint();
}

// The cliff on the left, in shade: a dark mass of ferns, hanging vines and old mossy trunks,
// with warm light on their edges.
export function paintLeftCliff(random, tile, crags, scale, step, share) {
  const picture = openPicture(-4000, -520, 160, 1420, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  addCliff(picture, tile, crags, step, { left: -4000, top: -480, right: 160, bottom: 1300 }, LEFT_TOP, (across, down) => {
    return 0.86 - 0.36 * smoothStep(500, 1000, down) + 0.2 * smoothStep(-1500, -3000, across);
  }, [28, 38, 34], [92, 102, 84]);
  const fernTones = [[10, 22, 18], [20, 40, 28], [34, 62, 38], [54, 88, 50], [86, 118, 66]];
  const strandTones = fadeTones(IVY, [20, 40, 34], 0.3);
  for (let fern = 0; fern < 150; fern += 1) {
    const across = -3950 + random() * 4060;
    const down = stepBetween(LEFT_TOP, across) + random() * 780;
    addFern(pen, random, [across, down], 60 + random() * 90, fernTones, 0.3 + 0.2 * random());
  }
  // Old trunks, no two alike, with roots, broken stubs and vines.
  const bark = { dark: [22, 20, 23], light: [92, 76, 64], rim: [146, 100, 76] };
  for (const [spine, mossy] of [
    [[[-420, -10, 40], [-40, -34, 46], [300, -20, 50], [620, -76, 62], [900, -66, 78], [1060, -90, 120], [1200, -100, 190]], 0.5],
    [[[60, -520, 12], [260, -574, 24], [560, -662, 32], [860, -690, 40], [1040, -720, 66], [1160, -740, 120]], 0.64],
    [[[-20, -1420, 44], [300, -1330, 54], [640, -1316, 62], [900, -1370, 74], [1160, -1400, 150]], 0.4],
    [[[70, -1700, 10], [420, -1790, 18], [820, -1930, 26], [1160, -2010, 52]], 0.7],
    [[[-440, -2700, 56], [0, -2590, 66], [420, -2560, 80], [820, -2640, 92], [1160, -2650, 200]], 0.5],
    [[[-420, -3500, 30], [200, -3420, 40], [700, -3330, 56], [1160, -3300, 120]], 0.6],
  ]) {
    addBarkTrunk(picture, tile, step * 0.7, Object.assign({ spine, mossy }, bark));
    for (let stub = 0; stub < 3; stub += 1) {
      const row = spine[1 + Math.floor(random() * (spine.length - 3))];
      let side = 1;
      if (random() < 0.5) {
        side = -1;
      }
      const from = [row[1] + side * row[2] * 0.6, row[0] + random() * 90];
      const long = 40 + random() * 110;
      const tip = [from[0] + side * long, from[1] - long * (0.2 + random() * 0.6)];
      addTaper(pen, [from, [from[0] + side * long * 0.5, from[1] - long * 0.06], tip], row[2] * 0.4 + 6, 5, bark.dark, bark.light);
      addStrands(pen, random, [from[0] + side * long * 0.6, from[1] - long * 0.2], 260, strandTones, 14, share);
    }
  }
  for (let hang = 0; hang < 60; hang += 1) {
    const across = -3900 + random() * 4000;
    addStrands(pen, random, [across, stepBetween(LEFT_TOP, across) + random() * random() * 560], 380, strandTones, 13, share);
  }
  // Bushes and more ferns in heaps, some on the edge against the sky.
  for (let heap = 0; heap < 26; heap += 1) {
    const across = -3900 + random() * 4000;
    const top = stepBetween(LEFT_TOP, across);
    let down = top + 40 + random() * 700;
    let tones = DEEP;
    if (heap % 2 === 0) {
      down = top + 10 + random() * 40;
      tones = fadeTones(IVY, [20, 40, 40], 0.34);
    }
    addBush(pen, random, [across, down], 130 + random() * random() * 380, 70 + random() * 120, tones, 700 * share, 15);
    for (let fern = 0; fern < 4; fern += 1) {
      addFern(pen, random, [across + (random() - 0.5) * 260, down + (random() - 0.3) * 110], 50 + random() * 90, fernTones, 0.44 + 0.2 * random());
    }
  }
  for (let pine = 0; pine < 13; pine += 1) {
    const across = -3700 + pine * 300 + random() * 170;
    addLeaningPine(pen, random, [across, stepBetween(LEFT_TOP, across) + 50], 150 + random() * 190, DEEP_PINE, [[20, 18, 22], [96, 72, 60]], share);
  }
  return finishPicture(picture, 0, "24, 36, 38");
}

// A flat-topped pine of its own shape on a cliff's edge: `foot` is where it stands and `bark`
// its two colours.
function addLeaningPine(pen, random, foot, tall, tones, bark, share) {
  const lean = (random() - 0.5) * tall;
  const plates = [];
  const count = 3 + Math.floor(random() * 4);
  for (let plate = 0; plate < count; plate += 1) {
    plates.push([foot[0] + lean + (random() - 0.5) * tall * 1.5, foot[1] - tall * (0.55 + random() * 0.55), tall * (0.24 + random() * 0.3), tall * (0.12 + random() * 0.1)]);
  }
  const trunk = [foot, [foot[0] + lean * (random() - 0.2) * 0.8, foot[1] - tall * 0.4], [foot[0] + lean, foot[1] - tall * 0.84]];
  addFlatPine(pen, random, { trunk, wide: tall * (0.07 + random() * 0.05), plates, tones, dark: bark[0], light: bark[1], count: 6 * share });
}

// A boulder at the water's edge, `place` the middle of its foot: worn rock, mossy on top.
function addBoulder(picture, tile, crags, step, place, wide, tall) {
  const area = { left: place[0] - wide * 0.6, top: place[1] - tall * 1.2, right: place[0] + wide * 0.6, bottom: place[1] };
  paintArea(picture, area, step, (across, down) => {
    const aside = (across - place[0]) / (wide * 0.5);
    const line = place[1] - tall * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(aside), 2.6)), 0.6) * (0.7 + 0.6 * noiseAt(tile, across * 0.5 + place[0], 60)) - (noiseAt(tile, across * 1.7, 20) - 0.5) * tall * 0.16;
    if (Math.abs(aside) > 1 || down < line) {
      return [50, 60, 52, 0];
    }
    const deep = (down - line) / tall;
    const rock = layeredLight(tile, crags, across, down, 1, [0.3, 0.1], 0.9);
    const level = Math.min(1, Math.max(0, 0.24 + rock * 0.7 - aside * 0.2 - deep * 0.5));
    let colour = blend([30, 38, 36], [140, 144, 124], level);
    const moss = smoothStep(0.44, 0.62, noiseAt(tile, across * 0.8 + 20, down * 0.8) * 0.8 + 0.5 * smoothStep(0.4, 0, deep) - 0.06);
    colour = blend(colour, mossColour(tile, across, down, 0.3 + level), moss * 0.9);
    // Dark and wet at its foot.
    colour = blend(colour, [24, 34, 32], 0.6 * smoothStep(0.7, 1, deep));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(line, line + 3, down)];
  });
}

// The cliff on the right, that rises behind the bridge to one huge mossy trunk and goes on
// round the player.
export function paintRightCliff(random, tile, crags, scale, step, share) {
  const picture = openPicture(3040, -520, 7700, 1500, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  addCliff(picture, tile, crags, step, { left: 3040, top: -480, right: 7700, bottom: 1500 }, RIGHT_TOP, (across, down) => {
    return 1.04 - 0.3 * smoothStep(700, 1200, down);
  }, [43, 53, 50], [126, 132, 114]);
  for (let hang = 0; hang < 40; hang += 1) {
    const across = 4060 + random() * 3500;
    addStrands(pen, random, [across, stepBetween(RIGHT_TOP, across) + random() * 620], 380, fadeTones(IVY, [30, 60, 50], 0.2), 13, share);
  }
  // What grows on it, in a few great heaps with bare rock between.
  for (const [across, down, wide, tall, count] of [[4170, 760, 260, 420, 7], [4420, 560, 340, 160, 5], [4640, 1010, 420, 300, 8], [5180, 560, 380, 460, 8], [5430, 1130, 420, 220, 6], [5960, 300, 460, 420, 7], [6240, 1000, 500, 420, 8], [6900, 300, 600, 700, 9], [7300, 1100, 500, 400, 7]]) {
    for (let bush = 0; bush < count; bush += 1) {
      const place = [across + (random() + random() - 1) * wide * 0.6, down + (random() + random() - 1) * tall * 0.6];
      const tones = [SHADE_IVY, fadeTones(IVY, [30, 60, 50], 0.24), DEEP][Math.floor(random() * 3)];
      addBush(pen, random, place, 110 + random() * random() * 330, 70 + random() * 150, tones, 640 * share, 14);
      addFern(pen, random, [place[0] + (random() - 0.5) * 200, place[1] + random() * 60], 60 + random() * 90, SHADE_IVY, 0.5);
    }
  }
  // The great trunk: roots like buttresses, knots, and bark that winds up it.
  const bark = { dark: [22, 27, 22], light: [118, 112, 84], rim: [156, 140, 104] };
  for (const [spine, mossy] of [
    [[[-520, 3700, 150], [0, 3724, 160], [420, 3706, 168], [700, 3712, 196], [900, 3722, 250], [1080, 3734, 340], [1300, 3740, 420], [1420, 3740, 440]], 0.66],
    [[[560, 3860, 20], [800, 3890, 46], [1020, 3960, 62], [1200, 4060, 80], [1420, 4130, 130]], 0.6],
    [[[420, 3610, 16], [720, 3600, 44], [960, 3550, 58], [1140, 3480, 66], [1330, 3420, 96]], 0.8],
    [[[640, 3740, 16], [880, 3750, 48], [1100, 3700, 66], [1420, 3660, 110]], 0.56],
  ]) {
    addBarkTrunk(picture, tile, step * 0.7, Object.assign({ spine, mossy }, bark));
  }
  for (const stub of [[[3590, 330], [3520, 300], [3470, 240], [3440, 236]], [[3830, 200], [3920, 160], [3980, 176], [4060, 120]], [[3580, 40], [3510, 60], [3474, 34]], [[3840, 560], [3930, 530], [3960, 560]]]) {
    addTaper(pen, stub, 44, 9, bark.dark, bark.light);
    for (const place of stub.slice(1)) {
      addStrands(pen, random, [place[0], place[1] + 6], 330, IVY, 12, share);
    }
  }
  for (let hang = 0; hang < 12; hang += 1) {
    addStrands(pen, random, [3580 + random() * 260, -100 + random() * 800], 300, IVY, 11, share);
  }
  // Boulders, moss and plants hide where it meets the water.
  for (let stone = 0; stone < 34; stone += 1) {
    const across = 3400 + stone * 126 + (random() - 0.5) * 130;
    const wide = 90 + random() * random() * 330;
    addBoulder(picture, tile, crags, step * 0.6, [across, rightWaterLine(across) + 12], wide, wide * (0.3 + random() * 0.4));
    if (stone % 3 !== 0) {
      addFern(pen, random, [across + 60, rightWaterLine(across) - 30 - random() * 60], 50 + random() * 80, [SHADE_IVY, IVY][stone % 2], 0.5);
    }
    if (stone % 4 === 1) {
      addBush(pen, random, [across + 70, rightWaterLine(across) - 20], 150 + random() * 130, 80, SHADE_IVY, 420 * share, 14);
    }
  }
  for (const across of [4230, 5320, 6480]) {
    addBush(pen, random, [across, rightWaterLine(across) - 34], 150, 80, TEAL, 420 * share, 15);
  }
  for (const [across, tall] of [[4230, 280], [4560, 200], [4980, 330], [5380, 190], [5900, 300], [6700, 260]]) {
    addLeaningPine(pen, random, [across, stepBetween(RIGHT_TOP, across) + 40], tall, PINE, [[54, 44, 42], [158, 122, 100]], share);
  }
  return finishPicture(picture, 0, "40, 56, 50");
}

/* ------------------------------------------------------------------ */
/* The house                                                            */
/* ------------------------------------------------------------------ */

// The house's walls: worn plaster in the shade of the trees, `corners` clockwise from the
// upper left.
function addPlaster(picture, tile, step, corners, dark, light) {
  const downs = corners.map((corner) => {
    return corner[1];
  });
  const [first, second, third, fourth] = corners;
  const area = { left: Math.min(first[0], fourth[0]), top: Math.min(...downs), right: Math.max(second[0], third[0]), bottom: Math.max(...downs) };
  paintArea(picture, area, step, (across, down) => {
    const share = (across - first[0]) / (second[0] - first[0]);
    const top = first[1] + (second[1] - first[1]) * share;
    const foot = fourth[1] + (third[1] - fourth[1]) * share;
    if (share < 0 || share > 1 || down < top || down > foot) {
      return [40, 48, 60, 0];
    }
    const worn = concreteLight(tile, across * 1.4, down * 1.4) - 0.94;
    const eaves = smoothStep(34, 0, down - top);
    const patch = smoothStep(0.62, 0.7, noiseAt(tile, across * 0.9 + 30, down * 0.9 + 110));
    let colour = blend(dark, light, Math.min(1, Math.max(0, 0.62 + worn * 1.5 - 0.5 * eaves - 0.3 * patch)));
    colour = blend(colour, mossColour(tile, across, down, 0.4), 0.8 * mossShare(tile, across, down, 0.1 + 0.4 * smoothStep(foot - 80, foot, down)));
    return [colour[0], colour[1], colour[2], 255];
  });
}

// A shuttered window with a warm frame and a sill.
function addWindow(pen, across, down, wide, tall, lit) {
  const lean = tall * 0.03;
  fillShape(pen, [[across - wide * 0.62, down - 5], [across + wide * 0.66, down - 3], [across + wide * 0.6 + lean, down + tall + 5], [across - wide * 0.6 + lean, down + tall + 3]], "rgb(96, 92, 90)");
  fillShape(pen, [[across - wide * 0.5, down], [across + wide * 0.5, down + 1], [across + wide * 0.48 + lean, down + tall], [across - wide * 0.5 + lean, down + tall - 1]], "rgb(20, 24, 34)");
  if (lit) {
    fillShape(pen, [[across - wide * 0.12, down + 3], [across + wide * 0.16, down + 3], [across + wide * 0.14, down + tall * 0.42], [across - wide * 0.1, down + tall * 0.42]], "rgb(196, 104, 66)");
  }
  drawLine(pen, [[across - wide * 0.14, down], [across - wide * 0.14 + lean, down + tall]], 2, "rgb(122, 112, 100)");
  drawLine(pen, [[across + wide * 0.18, down], [across + wide * 0.18 + lean, down + tall]], 2, "rgb(122, 112, 100)");
  for (let bar = 0; bar < 5; bar += 1) {
    drawLine(pen, [[across - wide * 0.56 + (bar * wide * 1.12) / 4, down + tall * 0.7], [across - wide * 0.56 + (bar * wide * 1.12) / 4 + 1, down + tall + 8]], 1.4, "rgb(58, 74, 80)");
  }
  drawLine(pen, [[across - wide * 0.7, down + tall + 6], [across + wide * 0.76, down + tall + 9]], 4, "rgb(150, 148, 144)");
}

// The massive old trunk that holds up the corner of the house, with moss on its sunny side.
function addGreatTrunk(picture, tile, step) {
  const left = [[430, 452], [470, 445], [520, 416], [600, 418], [700, 420], [800, 424], [880, 436], [950, 430], [1240, 400]];
  const right = [[430, 512], [470, 516], [520, 526], [580, 530], [650, 524], [720, 522], [800, 504], [880, 496], [950, 500], [1240, 540]];
  paintArea(picture, { left: 390, top: 420, right: 550, bottom: 1240 }, step, (across, down) => {
    const from = stepBetween(left, down) + (noiseAt(tile, 20, down * 1.3) - 0.5) * 14;
    const to = stepBetween(right, down) + (noiseAt(tile, 90, down * 1.5) - 0.5) * 16;
    if (across < from || across > to || down < 430 + (noiseAt(tile, across * 2, 10) - 0.5) * 20) {
      return [50, 40, 40, 0];
    }
    const share = (across - from) / (to - from);
    // Deep grooves run down it, and wind.
    const wind = noiseAt(tile, down * 0.3, 60) * 26;
    const groove = noiseAt(tile, share * 62 + wind, down * 0.42) - noiseAt(tile, share * 62 + wind + 3, down * 0.42 + 1);
    const chip = noiseAt(tile, across * 2.4, down * 0.8 + 40) - 0.5;
    // Its left side is in the dark of the house, the right face in the sun.
    const lit = 0.12 + 0.62 * smoothStep(0.24, 0.5, share) - 0.22 * smoothStep(0.86, 1, share) + groove * 1.9 + chip * 0.5;
    let colour = blend([24, 19, 26], [150, 106, 86], Math.min(1, Math.max(0, lit * (1 - 0.34 * smoothStep(700, 980, down)))));
    const moss = mossShare(tile, across, down, 0.26 + 0.4 * smoothStep(700, 440, down) + 0.16 * smoothStep(0.6, 0.3, share));
    colour = blend(colour, mossColour(tile, across, down, 0.2 + lit), moss * 0.92);
    return [colour[0], colour[1], colour[2], 255];
  });
}

// The pine that grows out of the trunk's top, over the bunting's mast.
function addTrunkPine(pen, random, share) {
  addTaper(pen, [[478, 480], [492, 420], [520, 372], [508, 334], [480, 306]], 44, 16, [44, 32, 34], [150, 106, 86]);
  addTaper(pen, [[516, 380], [560, 350], [604, 344], [640, 336]], 20, 5, [44, 32, 34], [150, 106, 86]);
  addTaper(pen, [[504, 336], [486, 310], [472, 290]], 13, 4, [44, 32, 34], [150, 106, 86]);
  for (const plate of [[610, 336, 78, 34], [560, 330, 44, 24], [650, 344, 40, 20], [500, 292, 60, 26], [476, 312, 40, 20], [528, 316, 34, 18]]) {
    for (let twig = 0; twig < 12; twig += 1) {
      drawLine(pen, [[plate[0] - plate[2] * 0.3, plate[1] + plate[3] * 0.3], [plate[0] + (random() - 0.4) * plate[2] * 1.5, plate[1] - random() * plate[3] * 0.3]], 2, "rgb(48, 38, 38)");
    }
  }
  for (const [across, down, half, thick] of [[610, 340, 80, 32], [566, 330, 50, 24], [652, 346, 40, 18], [500, 296, 62, 26], [470, 314, 40, 18], [534, 318, 36, 16]]) {
    addNeedlesOver(pen, random, across, down, half, thick, share);
  }
}

// One plate of dark needles, lit a little on top.
function addNeedlesOver(pen, random, across, down, half, thick, share) {
  addNeedles(pen, random, [across, down], half * 1.05, thick * 1.5, PINE.slice(0, 5), 13 * half * share);
}

// The stone planter at the foot of the house, with ivy pouring down it.
function addPlanter(picture, tile, random, step, share) {
  const { pen } = picture;
  const walls = [
    { corners: [[160, 742], [302, 772], [296, 1240], [128, 1240]], light: 0.62 },
    { corners: [[302, 772], [428, 782], [436, 1240], [296, 1240]], light: 0.34 },
    { corners: [[198, 716], [330, 738], [334, 774], [196, 748]], light: 0.7 },
    { corners: [[330, 738], [428, 756], [430, 786], [334, 774]], light: 0.4 },
  ];
  for (const { corners, light } of walls) {
    const [first, second, third, fourth] = corners;
    paintArea(picture, { left: Math.min(first[0], fourth[0]), top: first[1] - 2, right: Math.max(second[0], third[0]), bottom: 1240 }, step, (across, down) => {
      const along = (down - first[1]) / (fourth[1] - first[1]);
      const from = first[0] + (fourth[0] - first[0]) * along;
      const to = second[0] + (third[0] - second[0]) * along;
      const beside = (across - from) / (to - from);
      const top = first[1] + (second[1] - first[1]) * beside;
      const foot = fourth[1] + (third[1] - fourth[1]) * beside;
      if (beside < 0 || beside > 1 || down < top || down > foot) {
        return [60, 66, 72, 0];
      }
      const stone = concreteLight(tile, across, down) - 0.2 * smoothStep(0.72, 0.8, noiseAt(tile, across * 1.6 + 20, down * 1.9));
      let level = light * stone + 0.3 * smoothStep(6, 1, down - top) - 0.12 * smoothStep(780, 920, down);
      level += (noiseAt(tile, across * 1.2, down * 1.5) - 0.5) * 0.12;
      const colour = blend([26, 32, 42], [170, 174, 176], Math.min(1, Math.max(0, level)));
      return [colour[0], colour[1], colour[2], 255];
    });
  }
  addBush(pen, random, [250, 722], 190, 50, SHADE_IVY, 1300 * share, 8);
  addBush(pen, random, [380, 746], 120, 40, SHADE_IVY, 700 * share, 8);
  addFlowers(pen, random, [240, 712], 190, 30, [206, 178, 214], 46, 2.6);
  const tones = fadeTones(IVY, [40, 70, 60], 0.16);
  addIvy(pen, random, tile, { left: 160, right: 300, topAt(across) {
    return 742 + (across - 160) * 0.21;
  }, longest: 130, tones, size: 8, thin: 0.12 });
  addIvy(pen, random, tile, { left: 196, right: 300, topAt() {
    return 734;
  }, longest: 90, tones, size: 8, thin: 0.2 });
  addIvy(pen, random, tile, { left: 322, right: 434, topAt() {
    return 768;
  }, longest: 140, tones: SHADE_IVY, size: 8, thin: 0.36 });
}

// The house under the trees: grey walls three floors high behind ivy, white sun panels and
// brown beams on its roof, two peach trees, a planter and a great trunk.
export function paintHouse(random, tile, crags, scale, step, share) {
  const picture = openPicture(-180, 120, 720, 1240, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  // The dark behind it all.
  addCliff(picture, tile, crags, step * 1.6, { left: -180, top: 130, right: 470, bottom: 1240 }, [[-180, 190], [60, 180], [200, 210], [300, 250], [400, 300], [440, 330], [470, 420]], () => {
    return 0.62;
  }, [28, 38, 34], [92, 102, 84], 150);
  for (const [across, down, wide, tall] of [[100, 200, 300, 110], [220, 230, 200, 90], [-60, 220, 260, 120], [60, 300, 260, 140]]) {
    addBush(pen, random, [across, down], wide, tall, DEEP, 1500 * share, 11);
  }
  // Walls: the wing on the left, the front, and the side toward the trunk.
  addPlaster(picture, tile, step, [[150, 330], [286, 346], [286, 500], [146, 486]], [34, 36, 44], [172, 166, 160]);
  addPlaster(picture, tile, step, [[286, 292], [440, 322], [434, 700], [286, 700]], [22, 28, 40], [122, 126, 132]);
  addPlaster(picture, tile, step, [[190, 478], [300, 484], [300, 716], [190, 706]], [12, 20, 22], [54, 66, 70]);
  // The eaves of the wing, with their shadow.
  fillShape(pen, [[176, 326], [282, 340], [284, 352], [174, 338]], "rgb(178, 176, 174)");
  fillShape(pen, [[174, 338], [284, 352], [284, 364], [176, 350]], "rgb(26, 26, 34)");
  fillShape(pen, [[338, 566], [430, 592], [430, 604], [338, 580]], "rgb(136, 128, 118)");
  fillShape(pen, [[326, 440], [434, 470], [434, 478], [326, 450]], "rgb(120, 118, 116)");
  addWindow(pen, 218, 376, 30, 56, true);
  addWindow(pen, 374, 392, 26, 44, false);
  addWindow(pen, 412, 404, 24, 44, false);
  addWindow(pen, 398, 508, 28, 46, false);
  addWindow(pen, 344, 500, 24, 44, false);
  // Dark leaves over the walls.
  for (const [across, down, wide, tall, tones] of [
    [300, 330, 150, 90, DEEP], [320, 430, 90, 160, SHADE_IVY], [260, 300, 140, 60, SHADE_IVY], [420, 320, 90, 70, SHADE_IVY], [360, 560, 110, 90, SHADE_IVY], [340, 640, 180, 120, DEEP], [120, 560, 220, 260, DEEP], [20, 500, 260, 300, DEEP], [40, 700, 300, 260, DEEP], [-100, 640, 220, 400, DEEP],
    [170, 640, 120, 160, DEEP], [430, 640, 60, 200, DEEP],
  ]) {
    addBush(pen, random, [across, down], wide, tall, tones, 1100 * share, 10);
  }
  addIvy(pen, random, tile, { left: 290, right: 436, topAt() {
    return 340;
  }, longest: 330, tones: SHADE_IVY, size: 8, thin: 0.34 });
  addFlowers(pen, random, [300, 420], 100, 110, [180, 160, 206], 70, 2.6);
  addFlowers(pen, random, [232, 330], 110, 26, [190, 170, 210], 40, 2.6);
  // White panels that lean on the roof, and the ends of its brown beams.
  for (const [across, down] of [[244, 170], [298, 196], [342, 208], [384, 236]]) {
    fillShape(pen, [[across, down], [across + 22, down + 8], [across + 54, down + 46], [across + 28, down + 40]], "rgb(196, 200, 206)");
    fillShape(pen, [[across + 3, down + 3], [across + 20, down + 9], [across + 46, down + 40], [across + 28, down + 36]], "rgb(222, 224, 228)");
    drawLine(pen, [[across + 12, down + 6], [across + 40, down + 42]], 1.6, "rgb(150, 158, 170)");
    drawLine(pen, [[across + 28, down + 41], [across + 55, down + 47]], 3, "rgb(92, 96, 108)");
  }
  addTaper(pen, [[270, 208], [360, 262], [470, 306]], 10, 8, [46, 30, 28], [148, 98, 74]);
  for (let beam = 0; beam < 9; beam += 1) {
    const across = 292 + beam * 21;
    const down = 214 + beam * 10.5;
    addTaper(pen, [[across + 8, down + 2], [across - 12, down + 26]], 9, 10, [44, 28, 26], [158, 104, 78]);
    fillShape(pen, [[across - 19, down + 20], [across - 6, down + 22], [across - 7, down + 33], [across - 20, down + 31]], "rgb(110, 68, 52)");
  }
  for (const [across, down, wide, tall, tones] of [[360, 290, 130, 60, fadeTones(TEAL, [20, 40, 60], 0.4)], [300, 250, 120, 60, DEEP], [440, 330, 80, 50, fadeTones(TEAL, [20, 40, 60], 0.4)], [330, 330, 100, 50, DEEP]]) {
    addBush(pen, random, [across, down], wide, tall, tones, 760 * share, 9);
  }
  // A crooked bough up the front of the house, and the dark trunk at the edge.
  addTaper(pen, [[208, 512], [252, 460], [282, 400], [312, 330], [320, 280]], 26, 9, [42, 32, 34], [124, 92, 78]);
  addBarkTrunk(picture, tile, step, { spine: [[126, 66, 7], [180, 34, 15], [240, 14, 24], [330, -14, 32], [450, 0, 38], [560, -24, 46], [760, -40, 54], [1000, -46, 70]], dark: [20, 17, 20], light: [84, 66, 56], rim: [138, 95, 72], mossy: 0.42 });
  // The mast that the bunting is tied to.
  drawLine(pen, [[424, 268], [492, 184]], 4, "rgb(70, 60, 64)");
  drawLine(pen, [[424, 266], [491, 183]], 1.4, "rgb(170, 150, 140)");
  // Two peach trees that catch the sun.
  const bark = { dark: [58, 34, 30], light: [140, 88, 64] };
  addLeafTree(pen, random, { foot: [128, 432], tall: 218, dark: bark.dark, light: bark.light, tones: PEACH, count: 9000 * share, long: 7, lean: 0, spread: 0.55 });
  addPlanter(picture, tile, random, step, share);
  addLeafTree(pen, random, { foot: [258, 704], tall: 236, dark: bark.dark, light: bark.light, tones: PEACH, count: 10000 * share, long: 7, lean: 0.06, spread: 0.42 });
  addGreatTrunk(picture, tile, step);
  addTrunkPine(pen, random, share);
  // The balcony of dark iron beside the trunk.
  fillShape(pen, [[498, 830], [548, 822], [548, 832], [500, 842]], "rgb(40, 38, 48)");
  for (let post = 0; post < 7; post += 1) {
    drawLine(pen, [[502 + post * 7.4, 836 - post * 1.2], [502 + post * 7.4, 800 - post * 1.2]], 1.8, "rgb(46, 46, 58)");
  }
  drawLine(pen, [[500, 802], [548, 793]], 3, "rgb(64, 62, 74)");
  return finishPicture(picture, 0, VEIL_COLOUR);
}

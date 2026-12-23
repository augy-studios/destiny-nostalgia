// Fishing: the Fallen camp painted for the Sunken Lair (see ponds/sunken-lair.js): the
// rock shelf with its dark sails on the left, the hut on stilts and the rock island in the
// lake, and the round dock with its cranes on the right.
//
// Everything is in the places of the drawing described in sunken-lair-cave.js.

import { blend, inkOf, layeredLight, spotShare } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { VEIL_COLOUR } from "./sunken-lair-cave.js";
import { addCable, addLamp } from "./sunken-lair-sphere.js";
import {
  addCage, addCannon, addChest, addCrane, addDrum, addFloats, addGlow, addHatch, addHut, addPipe, addPole, addRail, addSacks, addSail, paintArea,
} from "./sunken-lair-things.js";

/* ------------------------------------------------------------------ */
/* Things only the camp has                                             */
/* ------------------------------------------------------------------ */

// A long banner of worn cloth with the crew's pale sign brushed on it.
function addBanner(pen, tile, random, across, top, foot, half) {
  const tears = [];
  for (let tear = 0; tear <= 9; tear += 1) {
    tears.push([across + half * (1 - (tear / 9) * 2) * 0.92, foot - random() * half * 0.55]);
  }
  fillShape(pen, [[across - half, top], [across + half, top + 1]].concat(tears), "rgb(48, 36, 70)");
  // Its folds hang straight down.
  for (let fold = 0; fold < 16; fold += 1) {
    const share = (fold + 0.5) / 16;
    const light = noiseAt(tile, across + fold * 23, 70);
    const place = across + half * (share * 2 - 1);
    drawLine(pen, [[place, top + 1], [place * 0.94 + across * 0.06, foot - half * 0.6]], (half * 2.2) / 16, inkOf(blend([26, 20, 44], [112, 76, 124], light), 0.75));
  }
  addPole(pen, [across - half * 1.25, top], [across + half * 1.25, top], 1.8, [26, 22, 30], [150, 110, 104]);
  const middle = (top + foot) / 2 - half * 0.2;
  addGlow(pen, across, middle, half * 2, [186, 168, 250], 0.5);
  // A thick rough ring, with two bars over it and three under it, all brushed on askew.
  const ink = "rgb(190, 192, 238)";
  pen.save();
  pen.translate(across, middle);
  pen.rotate(0.16);
  for (let dab = 0; dab < 44; dab += 1) {
    const turn = (dab / 44) * Math.PI * 2;
    pen.beginPath();
    pen.arc(Math.cos(turn) * half * 0.46, Math.sin(turn) * half * 0.5, half * (0.07 + random() * 0.12), 0, Math.PI * 2);
    pen.fillStyle = ink;
    pen.fill();
  }
  for (const bar of [[-1.16, 0.26], [-0.88, 0.4], [0.9, 0.44], [1.18, 0.28], [1.44, 0.16]]) {
    const aside = (random() - 0.5) * half * 0.16;
    drawLine(pen, [[aside - half * bar[1], half * (bar[0] + random() * 0.08)], [aside + half * bar[1] * (0.7 + random() * 0.3), half * (bar[0] + random() * 0.08)]], half * (0.11 + random() * 0.08), ink);
  }
  pen.restore();
}

// Paints rock inside the drawing where `topAt(across)` to `footAt(across)` is, coloured by
// colourAt(across, down, lit), onto `picture`.
function addRockBand(picture, tile, crags, step, topAt, footAt, size, colourAt) {
  paintArea(picture, picture, step, (across, down) => {
    // Its ends break off in slabs that hang over one another.
    const slab = across + (noiseAt(tile, 7, down * 3) - 0.5) * 24 + (noiseAt(tile, 90, Math.floor(down / 11) * 37) - 0.5) * 26;
    const top = topAt(slab);
    if (down < top || down > footAt(slab)) {
      return [40, 38, 56, 0];
    }
    const colour = colourAt(across, down, layeredLight(tile, crags, across, down, size, [0.02, -0.06], 0.5));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(top, top + 1.5, down)];
  });
}

// Stores in loose heaps. Each is [kind, across, foot, wide, tall]: `across` is the middle of
// a drum or a heap of sacks but the left edge of a cage or a chest, and for sacks the last
// number is how many there are.
function addStores(pen, random, stores, dark, light) {
  for (const [kind, across, foot, wide, tall] of stores) {
    const tone = blend(dark, light, 0.75 + random() * 0.25);
    if (kind === "drum") {
      addDrum(pen, random, across, foot, wide, tall, dark, tone);
    } else if (kind === "sacks") {
      addSacks(pen, random, across, foot, wide, Math.round(tall), dark, tone);
    } else if (kind === "cage") {
      addCage(pen, random, across, foot, wide, tall, dark, tone);
    } else {
      addChest(pen, random, across, foot, wide, tall, dark, tone);
    }
  }
}

/* ------------------------------------------------------------------ */
/* The camp on the left                                                 */
/* ------------------------------------------------------------------ */

// The top of the shelf the camp stands on, and its foot in the water, by how far across.
const SHELF_TOP = [[-420, 868], [-360, 816], [-240, 802], [-60, 796], [120, 788], [330, 781], [470, 778], [560, 782], [584, 792], [590, 836], [582, 900]];

// Colours in the camp: steel and wood in the shade, and in the light of its lamps.
const CAMP_DARK = [34, 25, 34];
const CAMP_LIGHT = [172, 104, 84];
const LAMP_LIGHT = [250, 186, 122];

// The big cream hut of the camp, lit warm from the front, with round doorways, a smaller
// hut on each side and a long table of pots before it.
function addLitHut(picture, tile, random, step) {
  const { pen } = picture;
  const steel = { dark: [66, 32, 38], light: [204, 144, 100], seams: 0.4 };
  addHut(picture, tile, step, Object.assign({ across: 262, foot: 788, wide: 46, tall: 56, wall: 0.3, panels: 3, bands: [0.02], sun: [0.55, 0.3, 0.42] }, steel));
  addHut(picture, tile, step, Object.assign({ across: 428, foot: 786, wide: 36, tall: 60, wall: 0.42, panels: 3, bands: [0.02], sun: [-0.62, 0.24, 0.4] }, steel));
  addHut(picture, tile, step, Object.assign({ across: 342, foot: 787, wide: 74, tall: 112, wall: 0.34, panels: 4, bands: [0.03, 0.62], sun: [-0.4, 0.2, 0.62] }, steel));
  addHut(picture, tile, step, Object.assign({ across: 372, foot: 712, wide: 26, tall: 38, wall: 0.4, panels: 4, bands: [0.05, 0.6], sun: [-0.3, 0.3, 0.7] }, steel));
  // Doorways, one large and one half behind the stores, and round windows.
  addHatch(pen, 318, 762, 23, [92, 42, 40], LAMP_LIGHT);
  addGlow(pen, 318, 770, 24, [255, 150, 96], 0.5);
  addHatch(pen, 388, 768, 16, [70, 34, 38], LAMP_LIGHT);
  addHatch(pen, 372, 696, 7, [48, 30, 36], LAMP_LIGHT);
  addHatch(pen, 296, 716, 5.4, [60, 34, 40], LAMP_LIGHT);
  addHatch(pen, 262, 754, 6, [54, 30, 38], LAMP_LIGHT);
  // Pipes up its side and over its top, and masts.
  addPipe(pen, [[352, 784], [354, 742], [346, 716], [350, 690]], 3.4, [104, 58, 52], LAMP_LIGHT);
  addPipe(pen, [[284, 740], [300, 730], [330, 726], [352, 730]], 2.4, [96, 52, 50], LAMP_LIGHT);
  drawLine(pen, [[336, 676], [336, 650]], 1.3, "rgb(70, 46, 50)");
  drawLine(pen, [[330, 658], [342, 656]], 0.9, "rgb(150, 100, 84)");
  // A long table with pots on it.
  addPole(pen, [240, 774], [312, 772], 2.4, [70, 38, 38], LAMP_LIGHT);
  for (const leg of [246, 276, 306]) {
    addPole(pen, [leg, 789], [leg, 774], 1.6, [58, 32, 36], LAMP_LIGHT);
  }
  for (const pot of [[250, 9, 10], [264, 12, 14], [281, 8, 8], [296, 11, 12]]) {
    addDrum(pen, random, pot[0], 773, pot[1], pot[2], [92, 50, 42], [255, 204, 132]);
  }
}

// How the camp's sails look (see addSail()).
const NAVY = { dark: [11, 11, 22], light: [40, 40, 68], under: [92, 44, 66], through: 0.36, sag: 0.2 };
const BLUE = { dark: [18, 19, 36], light: [50, 50, 84], under: [92, 48, 78], through: 0.34, sag: 0.2 };
const PLUM = { dark: [30, 21, 42], light: [82, 56, 100], under: [152, 74, 98], through: 0.5, sag: 0.16 };
const ROSE = { dark: [54, 27, 50], light: [134, 70, 98], under: [214, 118, 104], through: 0.8, sag: 0.16 };

// The sails behind the huts and those before them, furthest first: [its peak, the corners of
// its hem, how it looks].
const SAILS_BEHIND = [
  [[-112, 612], [[-262, 768], [-108, 744], [44, 754]], NAVY],
  [[20, 570], [[-100, 742], [8, 722], [128, 730]], PLUM],
  [[112, 590], [[4, 722], [96, 706], [208, 702]], BLUE],
];
const SAILS_BEFORE = [
  [[330, 646], [[250, 710], [372, 712], [518, 722]], ROSE],
  [[214, 664], [[118, 738], [214, 726], [320, 712]], ROSE],
  [[186, 536], [[196, 676], [250, 698], [304, 706]], PLUM],
  [[304, 500], [[284, 648], [366, 650], [462, 676]], NAVY],
];

// The camp: dark sails over a rock shelf, in the warm light of its own lamps.
export function paintCamp(random, tile, crags, scale, step) {
  const picture = openPicture(-440, 484, 620, 884, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // Everything behind the sails is a warm haze.
  addGlow(pen, 360, 716, 170, [214, 118, 104], 0.8);
  addGlow(pen, 170, 730, 200, [150, 78, 104], 0.7);
  addGlow(pen, -120, 752, 190, [130, 72, 90], 0.6);
  for (const pole of [[304, 496, 782], [187, 532, 786], [111, 586, 790], [19, 566, 795], [-113, 608, 800]]) {
    addPole(pen, [pole[0] + 4, pole[2]], [pole[0], pole[1]], 4, [22, 18, 27], [150, 92, 92]);
  }
  for (const sail of SAILS_BEHIND) {
    addSail(pen, tile, random, sail[0], sail[1], sail[2]);
  }
  // Dim huts and tanks at the back of the shelf.
  addHut(picture, tile, step, { across: 120, foot: 792, wide: 54, tall: 52, wall: 0.36, panels: 3, bands: [0.02], seams: 0.4, dark: [40, 27, 38], light: [150, 88, 84], sun: [0.7, 0.24, 0.3] });
  addHatch(pen, 138, 772, 8, [120, 54, 48], [190, 116, 96]);
  addHut(picture, tile, step, { across: -92, foot: 799, wide: 50, tall: 46, wall: 0.4, panels: 3, bands: [0.02], seams: 0.4, dark: [34, 25, 36], light: [120, 74, 78], sun: [0.66, 0.24, 0.3] });
  // The great lit hut behind the front sails.
  addLitHut(picture, tile, random, step);
  for (const sail of SAILS_BEFORE) {
    addSail(pen, tile, random, sail[0], sail[1], sail[2]);
  }
  // Nets of floats under the sails, and leaning poles that hold the cloth out.
  for (const net of [[236, 712, 18, 9], [426, 676, 44, 12], [40, 712, 18, 9], [394, 700, 16, 9], [452, 690, 14, 8]]) {
    addFloats(pen, random, net[0], net[1], net[2], net[3], [158, 136, 100]);
  }
  for (const pole of [[[176, 789], [206, 690]], [[402, 783], [440, 668]], [[466, 780], [512, 710]], [[-286, 806], [-256, 764]], [[78, 794], [56, 748]], [[128, 791], [122, 720]]]) {
    addPole(pen, pole[0], pole[1], 2.8, [30, 22, 28], [196, 118, 92]);
  }
  // Stores all along the shelf.
  addStores(pen, random, [
    ["drum", -262, 805, 18, 30], ["drum", -242, 804, 18, 34], ["chest", -226, 804, 30, 18], ["sacks", -180, 803, 34, 8], ["drum", -150, 802, 15, 26], ["cage", -36, 798, 34, 30], ["sacks", 22, 796, 34, 9],
    ["drum", 46, 794, 19, 36], ["drum", 66, 793, 17, 28], ["chest", 80, 794, 28, 18], ["sacks", 176, 791, 30, 8], ["drum", 196, 789, 16, 26], ["chest", 208, 790, 22, 16],
  ], CAMP_DARK, CAMP_LIGHT);
  addStores(pen, random, [
    ["sacks", 336, 789, 34, 9], ["chest", 354, 789, 26, 15], ["sacks", 412, 786, 32, 9], ["drum", 440, 783, 17, 26], ["chest", 452, 783, 28, 17], ["sacks", 482, 781, 26, 7],
  ], [52, 28, 32], [238, 158, 104]);
  // The rock of the shelf, over the feet of the stores, and a lump of it by the hut.
  addShelf(picture, tile, crags, step);
  paintArea(picture, { left: 398, top: 750, right: 468, bottom: 786 }, step, (across, down) => {
    const top = 784 - 32 * Math.sqrt(Math.max(0, 1 - ((across - 432) / 34) ** 2)) * (0.7 + 0.5 * noiseAt(tile, across * 2.4, 300));
    const lit = layeredLight(tile, crags, across, down, 0.4, [0.04, 0.3], 0.6);
    const colour = blend([40, 26, 34], blend([206, 128, 92], [120, 74, 74], (across - 398) / 70), lit);
    return [colour[0], colour[1], colour[2], 255 * smoothStep(top, top + 1.2, down) * smoothStep(34, 32, Math.abs(across - 432))];
  });
  // The light of the lamps hidden among the stores.
  addGlow(pen, 330, 764, 110, [255, 140, 90], 0.42);
  addGlow(pen, 120, 780, 90, [220, 100, 92], 0.36);
  addGlow(pen, 470, 772, 60, [255, 96, 76], 0.34);
  addCannon(pen, tile, 540, 744, 25, 784, 0.4, [206, 152, 116]);
  addRail(pen, [-250, -216, -182, -148, -114, -80, -46, -12, 22, 56, 90, 124, 158, 192, 226].map((across) => {
    return [across, stepBetween(SHELF_TOP, across) + 3];
  }), 9, [28, 21, 28], [180, 106, 88]);
  addRail(pen, [496, 512, 528, 544, 560, 572].map((across) => {
    return [across, stepBetween(SHELF_TOP, across) + 2];
  }), 11, [30, 22, 28], [214, 128, 100]);
  addBanner(pen, tile, random, 288, 796, 880, 21);
  addBanner(pen, tile, random, 562, 786, 860, 16);
  // A line from the front pole down to the cannon, and others between the poles.
  for (const line of [[[304, 499], [560, 766], 8], [[304, 499], [566, 778], 18], [[187, 535], [304, 499], 14], [[20, 569], [187, 535], 14], [[-112, 611], [20, 569], 12]]) {
    addCable(pen, line[0], line[1], line[2], 1, "rgba(18, 16, 25, 0.92)");
  }
  // Small red lamps, on that line and along the edge of the shelf.
  for (const lamp of [[366, 572], [404, 612], [433, 642], [473, 682], [508, 716], [304, 497]]) {
    addLamp(pen, lamp[0], lamp[1], 1.4);
  }
  addGlow(pen, 505, 772, 26, [255, 176, 133], 0.7);
  for (const across of [-120, 60, 402, 505, 556]) {
    addLamp(pen, across, stepBetween(SHELF_TOP, across) + 1, 1.4);
  }
  return finishPicture(picture, 0, "84, 62, 84");
}

// The rock shelf under the camp: a deck of worn planks on a lip of layered rock, which
// hangs over a dark hollow at the water.
function addShelf(picture, tile, crags, step) {
  addRockBand(picture, tile, crags, step, (across) => {
    return stepBetween(SHELF_TOP, across) + (noiseAt(tile, across * 2.2, 12) - 0.5) * 9;
  }, () => {
    return 882;
  }, 0.6, (across, down, lit) => {
    const under = down - stepBetween(SHELF_TOP, across);
    const warm = 0.9 * spotShare([330, 786, 300, 60], across, down) + 0.5 * spotShare([-60, 800, 340, 50], across, down) + 0.4 * spotShare([530, 786, 120, 60], across, down);
    // The lip is three thick layers, each with a lit edge and shade under it.
    const layer = (under + (noiseAt(tile, across * 1.3, 200) - 0.5) * 12) / 13;
    const share = layer - Math.floor(layer);
    const lipShare = smoothStep(42, 32, under);
    let shown = lit * (1 - 0.6 * lipShare) + lipShare * 0.6 * (0.95 - share * 0.8);
    shown *= 1 - 0.42 * smoothStep(34, 50, under) * smoothStep(92, 60, under);
    const light = blend([92, 72, 84], [232, 146, 108], Math.min(1, warm * smoothStep(56, 4, under)));
    let colour = blend([22, 19, 29], light, Math.min(1, Math.max(0, shown)));
    // Planks along its top.
    if (under > 0 && under < 5) {
      const plank = (across * 0.17) % 1;
      colour = blend(colour, blend([48, 32, 36], light, 0.75 - under * 0.1), 0.7);
      if (Math.abs(plank) < 0.14) {
        colour = [26, 18, 24];
      }
    }
    return blend(colour, [52, 60, 90], 0.55 * smoothStep(828, 880, down));
  });
}

/* ------------------------------------------------------------------ */
/* The hut and the island                                               */
/* ------------------------------------------------------------------ */

// The top of the rock island, by how far across.
const ISLAND_TOP = [[500, 880], [508, 838], [528, 804], [548, 790], [590, 782], [634, 778], [668, 768], [700, 776], [726, 790], [752, 812], [775, 852], [780, 880]];

// Paints a round deck seen nearly from the side: planks on its top and a rim of steel
// plates under it. `deck` holds its middle `across` and `down`, how far it reaches to each
// side (`wide`) and towards you (`near`), how `deep` its rim is, its `dark` and `light`
// colours, and `day`: how much more the light falls on its right.
function addDeck(picture, tile, step, deck) {
  const area = { left: deck.across - deck.wide - 1, top: deck.down - deck.near - 1, right: deck.across + deck.wide + 1, bottom: deck.down + deck.near + deck.deep + 1 };
  paintArea(picture, area, step, (across, down) => {
    const aside = (across - deck.across) / deck.wide;
    const reach = Math.sqrt(Math.max(0, 1 - aside * aside));
    const front = deck.down + reach * deck.near;
    const day = 0.5 + deck.day * aside;
    if (Math.abs(aside) >= 1 || down < deck.down - reach * deck.near || down > front + deck.deep * (0.4 + 0.6 * reach)) {
      return [60, 50, 58, 0];
    }
    if (down <= front) {
      // Planks run across it, worn and stained.
      const back = (down - deck.down) / deck.near;
      const plank = back * 7 + 20;
      const gap = Math.abs(plank - Math.round(plank));
      let lit = day + 0.34 * (noiseAt(tile, across * 0.7 + Math.round(plank) * 31, 40) - 0.5);
      lit += 0.3 * (noiseAt(tile, across * 1.7, down * 9) - 0.5) + 0.1 * back;
      // The sun gets through to it in patches.
      const sunny = 0.6 * deck.day * smoothStep(0.52, 0.66, noiseAt(tile, across * 0.5 + 20, down * 2 + 160)) * smoothStep(-0.4, 0.2, aside);
      const colour = blend(blend(blend(deck.dark, deck.light, Math.min(1, Math.max(0, lit))), [236, 198, 176], sunny), deck.dark, 0.6 * smoothStep(0.12, 0.04, gap));
      return [colour[0], colour[1], colour[2], 255];
    }
    const under = (down - front) / deck.deep;
    const turn = Math.asin(aside) * 14 + 40;
    const gap = Math.abs(turn - Math.round(turn));
    let lit = 0.28 * day + 0.5 * smoothStep(0.12, 0, under) + 0.36 * Math.max(smoothStep(0.06, 0.02, Math.abs(under - 0.3)), smoothStep(0.06, 0.02, Math.abs(under - 0.62)), smoothStep(0.06, 0.02, Math.abs(under - 0.94)));
    lit += 0.2 * (noiseAt(tile, across * 1.8, down * 2.4) - 0.5) + 0.12 * (noiseAt(tile, Math.round(turn) * 47, 9) - 0.5);
    lit -= 0.24 * smoothStep(0.1, 0.03, gap) + 0.26 * (smoothStep(0.32, 0.42, under) * smoothStep(0.58, 0.46, under) + smoothStep(0.64, 0.74, under) * smoothStep(0.9, 0.78, under));
    const colour = blend(blend(deck.dark, [14, 13, 22], 0.4), deck.light, Math.min(1, Math.max(0, lit)));
    return [colour[0], colour[1], colour[2], 255];
  });
}

// The points along the near edge of a deck, from one turn to another (a quarter turn is the
// place nearest you).
function deckEdge(deck, from, to, count) {
  const points = [];
  for (let place = 0; place <= count; place += 1) {
    const turn = from + ((to - from) * place) / count;
    points.push([deck.across + Math.cos(turn) * deck.wide * 0.985, deck.down + Math.sin(turn) * deck.near * 0.94]);
  }
  return points;
}

// The cream hut on its round deck on stilts, and the rock island with a cannon on it.
export function paintHut(random, tile, crags, scale, step) {
  const picture = openPicture(490, 640, 800, 858, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  const steel = { dark: [76, 70, 94], light: [180, 146, 138], seams: 0.4 };
  // One island of layered rock carries both decks.
  addRockBand(picture, tile, crags, step, (across) => {
    return stepBetween(ISLAND_TOP, across) + (noiseAt(tile, across * 3, 50) - 0.5) * 12;
  }, () => {
    return 856;
  }, 0.42, (across, down, lit) => {
    const sunny = smoothStep(640, 760, across) * smoothStep(850, 780, down);
    return blend(blend([34, 32, 48], blend([104, 86, 98], [216, 162, 134], sunny), lit), [68, 78, 112], 0.5 * smoothStep(804, 854, down));
  });
  // Short stilts on it, crossed with braces.
  for (let post = 0; post < 6; post += 1) {
    const across = 542 + post * 24;
    if (post < 5) {
      drawLine(pen, [[across, 772], [across + 24, 806]], 1, "rgba(62, 58, 82, 0.95)");
      drawLine(pen, [[across + 24, 772], [across, 806]], 1, "rgba(62, 58, 82, 0.95)");
    }
    addPole(pen, [across + (post - 2.5) * 2, 800], [across, 762], 3.6, [40, 38, 58], [128, 110, 124]);
  }
  const lower = { across: 604, down: 768, wide: 62, near: 5, deep: 9, dark: [40, 36, 52], light: [140, 114, 116], day: 0.2 };
  const upper = { across: 602, down: 750, wide: 78, near: 6, deep: 11, dark: [44, 39, 54], light: [178, 142, 134], day: 0.24 };
  addDeck(picture, tile, step, lower);
  addDeck(picture, tile, step, upper);
  // The hut: a tall dome with smaller ones grown on it.
  const parts = [
    { across: 566, foot: 748, wide: 21, tall: 88, wall: 0.66, panels: 3, bands: [-0.9, 0.02] }, { across: 610, foot: 750, wide: 54, tall: 66, wall: 0.3, panels: 5, bands: [0.02, 0.62] },
    { across: 606, foot: 694, wide: 23, tall: 19, wall: 0.3, panels: 4, bands: [0.02] }, { across: 546, foot: 751, wide: 21, tall: 32, wall: 0.36, panels: 3, bands: [0.02] },
    { across: 652, foot: 751, wide: 23, tall: 38, wall: 0.4, panels: 3, bands: [0.02] }, { across: 620, foot: 752, wide: 24, tall: 42, wall: 0.5, panels: 4, bands: [0.02] },
  ];
  for (const part of parts) {
    addHut(picture, tile, step, Object.assign({ sun: [0.5, 0.52, 0.42] }, steel, part));
  }
  addHatch(pen, 622, 735, 10, [66, 92, 128], [236, 200, 172]);
  addHatch(pen, 592, 716, 5, [40, 32, 44], [236, 200, 172]);
  addHatch(pen, 638, 706, 6, [52, 40, 50], [236, 200, 172]);
  addHatch(pen, 566, 690, 2.6, [255, 120, 90], [220, 180, 156]);
  addHatch(pen, 546, 739, 5, [44, 34, 44], [210, 176, 156]);
  addPipe(pen, [[598, 748], [600, 730], [606, 720], [604, 704]], 2, [96, 80, 86], [220, 184, 164]);
  addPole(pen, [606, 676], [606, 656], 1.6, [50, 44, 58], [170, 144, 138]);
  addLamp(pen, 606, 655, 1.4);
  addSail(pen, tile, random, [632, 690], [[646, 716], [680, 726], [722, 730]], { dark: [22, 20, 38], light: [70, 62, 100], under: [92, 70, 104], through: 0.3, sag: 0.3 });
  addRail(pen, deckEdge(upper, 2.9, 0.24, 15), 8, [44, 38, 52], [196, 160, 148]);
  for (const place of [[540, 752, 13, 6], [668, 753, 15, 7]]) {
    addSacks(pen, random, place[0], place[1], place[2], place[3], [46, 38, 50], [176, 138, 126]);
  }
  for (const across of [612, 628]) {
    addBanner(pen, tile, random, across, 772, 806, 6);
  }
  // A low landing on the island, with a cannon, an awning and stores.
  const landing = { across: 694, down: 800, wide: 82, near: 4.4, deep: 8, dark: [38, 32, 44], light: [168, 126, 112], day: 0.3 };
  for (const post of [628, 660, 704, 748]) {
    addPole(pen, [post, 850], [post, 806], 3, [34, 30, 44], [128, 104, 110]);
  }
  addDeck(picture, tile, step, landing);
  for (const post of [[716, 764], [748, 766]]) {
    addPole(pen, [post[0], 800], post, 1.7, [38, 32, 42], [170, 130, 120]);
  }
  // Stairs up to the hut's deck.
  for (const aside of [0, 9]) {
    addPole(pen, [694 + aside, 798], [662 + aside, 758], 1.6, [36, 31, 42], [176, 136, 124]);
  }
  for (let tread = 1; tread < 9; tread += 1) {
    drawLine(pen, [[694 - tread * 3.6, 798 - tread * 4.5], [703 - tread * 3.6, 798 - tread * 4.5]], 1.5, "rgb(112, 90, 96)");
  }
  addSail(pen, tile, random, [732, 748], [[700, 770], [732, 764], [764, 772]], { dark: [30, 24, 36], light: [96, 76, 92], under: [120, 84, 88], through: 0.3, sag: 0.42 });
  addStores(pen, random, [["sacks", 700, 802, 18, 6], ["drum", 726, 801, 10, 16], ["chest", 736, 802, 15, 10], ["drum", 762, 801, 9, 13]], [42, 34, 44], [186, 140, 120]);
  addCannon(pen, tile, 662, 782, 15, 802, 0.35, [190, 150, 128]);
  addRail(pen, deckEdge(landing, 2.8, 0.34, 11), 7, [36, 31, 42], [186, 144, 128]);
  for (const lamp of [[640, 804], [690, 806], [744, 804], [544, 756], [650, 757]]) {
    addLamp(pen, lamp[0], lamp[1], 1.1);
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The dock on the right                                                */
/* ------------------------------------------------------------------ */

const DOCK_DARK = [34, 35, 52];
const DOCK_LIGHT = [184, 148, 128];

// The low round dock with its white hut, stores, two cranes, a cannon and a sail.
export function paintDock(random, tile, scale, step) {
  const picture = openPicture(880, 540, 1390, 912, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // A purple sail in the sun, on two poles, behind everything.
  addPole(pen, [1210, 846], [1206, 684], 3.2, DOCK_DARK, DOCK_LIGHT);
  addPole(pen, [1308, 846], [1306, 672], 3.2, DOCK_DARK, DOCK_LIGHT);
  addSail(pen, tile, random, [1252, 632], [[1186, 694], [1250, 690], [1338, 688]], { dark: [92, 66, 118], light: [216, 178, 226], under: [240, 204, 232], through: 0.5, sag: 0.3 });
  const deck = { across: 1130, down: 866, wide: 232, near: 21, deep: 26, dark: [33, 34, 52], light: [160, 124, 112], day: 0.3 };
  // Loose rails and legs round its foot, under the water's edge.
  for (let post = 0; post < 9; post += 1) {
    const place = deckEdge(deck, 2.7 - post * 0.29, 2.7 - post * 0.29, 1)[0];
    addPole(pen, [place[0], 911], [place[0], place[1] + 12], 3.4, [30, 26, 36], [128, 98, 92]);
  }
  addDeck(picture, tile, step, deck);
  addPipe(pen, deckEdge({ across: 1130, down: 884, wide: 246, near: 22 }, 3.05, 0.1, 40), 2.4, [54, 44, 54], [196, 154, 134]);
  for (const vent of [2.5, 2.2, 1.9, 1.6, 1.3, 1.0, 0.7]) {
    const place = deckEdge(deck, vent, vent, 1)[0];
    addHatch(pen, place[0], place[1] + 13, 3.4, [24, 20, 28], [190, 146, 124], 1.5);
  }
  addCrane(pen, [1104, 864], [1104, 656], [971, 571], DOCK_DARK, DOCK_LIGHT);
  // The white hut: a broad low dome, with rounder parts behind it on the right.
  const white = { dark: [98, 84, 96], light: [244, 226, 208], seams: 0.22, sun: [0.52, 0.56, 0.36] };
  addHut(picture, tile, step, Object.assign({ across: 1292, foot: 864, wide: 44, tall: 44, wall: 0.4, panels: 3, bands: [0.02] }, white));
  addHut(picture, tile, step, Object.assign({ across: 1320, foot: 868, wide: 30, tall: 30, wall: 0.4, panels: 4, bands: [0.02] }, white));
  addHut(picture, tile, step, Object.assign({ across: 1212, foot: 866, wide: 78, tall: 84, wall: 0.42, panels: 4, bands: [0.16], cut: 0.84 }, white));
  // Its top is cut off flat, with a low rim.
  pen.beginPath();
  pen.ellipse(1212, 790, 42, 3.6, 0, 0, Math.PI * 2);
  pen.fillStyle = "rgb(120, 104, 110)";
  pen.fill();
  pen.beginPath();
  pen.ellipse(1212, 788, 42, 3.4, 0, 0, Math.PI * 2);
  pen.fillStyle = "rgb(236, 218, 200)";
  pen.fill();
  addHatch(pen, 1188, 838, 19, [62, 44, 50], [255, 236, 214]);
  addHatch(pen, 1288, 842, 9, [186, 92, 60], [255, 230, 206]);
  addPipe(pen, [[1240, 862], [1242, 832], [1234, 814], [1236, 796]], 3, [132, 112, 112], [255, 236, 216]);
  addPole(pen, [1214, 787], [1214, 756], 2, DOCK_DARK, DOCK_LIGHT);
  addPole(pen, [1204, 762], [1224, 761], 1.8, DOCK_DARK, DOCK_LIGHT);
  addCrane(pen, [1252, 868], [1252, 704], [1125, 633], DOCK_DARK, [232, 190, 158]);
  addFloats(pen, random, 973, 576, 74, 12, [200, 156, 132]);
  addFloats(pen, random, 980, 576, 150, 13, [200, 156, 132]);
  drawLine(pen, [[1126, 636], [1132, 690], [1150, 792], [1158, 838]], 1, "rgba(44, 36, 44, 0.95)");
  drawLine(pen, [[1125, 636], [1122, 720], [1120, 802]], 0.9, "rgba(44, 36, 44, 0.95)");
  // A lone post with a net on its short arm.
  addPole(pen, [1000, 866], [1000, 694], 6.4, DOCK_DARK, DOCK_LIGHT);
  addPole(pen, [1000, 866], [1000, 836], 12, DOCK_DARK, DOCK_LIGHT);
  addPipe(pen, [[966, 708], [1000, 698], [1048, 688]], 6, [92, 74, 74], DOCK_LIGHT);
  fillShape(pen, [[1018, 696], [1052, 688], [1046, 740], [1030, 716]], "rgba(120, 98, 90, 0.5)");
  for (let cord = 0; cord < 9; cord += 1) {
    drawLine(pen, [[1018 + cord * 4, 695 - cord], [1046, 740 - cord * 6]], 0.5, "rgba(204, 172, 148, 0.7)");
    drawLine(pen, [[1052 - cord, 688 + cord * 6], [1018 + cord * 3, 696 + cord * 4]], 0.5, "rgba(204, 172, 148, 0.6)");
  }
  addDockStores(picture, tile, random, step);
  addCannon(pen, tile, 958, 822, 25, 868, 0.35, [196, 152, 126]);
  addRail(pen, deckEdge(deck, 2.96, 0.2, 30), 11, DOCK_DARK, DOCK_LIGHT);
  addGlow(pen, 1066, 850, 34, [255, 138, 100], 0.4);
  for (const lamp of [[1066, 846], [971, 570], [984, 884], [1190, 890], [1302, 880]]) {
    addLamp(pen, lamp[0], lamp[1], 1.5);
  }
  return finishPicture(picture, 0, "96, 78, 86");
}

// What the crew keeps on the dock: a dark round tank with an orange stripe, cages, drums,
// sacks, and a machine with a small blue screen.
function addDockStores(picture, tile, random, step) {
  const { pen } = picture;
  addDrum(pen, random, 1026, 862, 16, 26, DOCK_DARK, DOCK_LIGHT);
  addDrum(pen, random, 1044, 860, 14, 34, DOCK_DARK, DOCK_LIGHT);
  addHut(picture, tile, step, { across: 1068, foot: 864, wide: 24, tall: 46, wall: 0.42, panels: 3, bands: [0.02], seams: 0.4, dark: [24, 30, 48], light: [98, 106, 132], sun: [0.62, 0.5, 0.3] });
  fillShape(pen, [[1070, 823], [1075, 823], [1077, 862], [1071, 862]], "rgba(224, 104, 58, 0.9)");
  addPole(pen, [1068, 818], [1068, 810], 7, DOCK_DARK, DOCK_LIGHT);
  addChest(pen, random, 1082, 874, 30, 26, [70, 58, 66], [220, 184, 160]);
  fillShape(pen, [[1092, 853], [1101, 853], [1101, 859], [1092, 859]], "rgb(56, 112, 156)");
  addGlow(pen, 1096, 856, 10, [90, 170, 220], 0.35);
  addStores(pen, random, [
    ["sacks", 1026, 874, 30, 9], ["drum", 1126, 872, 15, 22], ["drum", 1141, 875, 14, 18], ["sacks", 1268, 874, 30, 8], ["drum", 1290, 876, 16, 22], ["chest", 1302, 874, 26, 17], ["sacks", 1060, 882, 22, 7],
  ], DOCK_DARK, DOCK_LIGHT);
  addStores(pen, random, [["cage", 1160, 870, 32, 30], ["cage", 1206, 872, 40, 36], ["cage", 1126, 897, 66, 42]], [26, 21, 30], [150, 112, 104]);
  // Purple cloth thrown over the rail between the cages.
  addSail(pen, tile, random, [1212, 866], [[1196, 896], [1212, 900], [1236, 894]], { dark: [36, 25, 50], light: [118, 84, 140], under: [120, 84, 130], through: 0.1, sag: 0.1 });
}

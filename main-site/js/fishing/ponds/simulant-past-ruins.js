// Fishing: the Vex ruins painted for the Simulant Past (see ponds/simulant-past.js): the
// low stepped building under the great cylinder, and the blocks, pits and rocks among the
// dunes.
//
// Everything is in the places of the drawing described in simulant-past-sky.js.

import { drawLine, fillShape } from "../scene-paintings.js";
import { blend, inkOf } from "./simulant-past-sky.js";
import { addDrift, addPit, addRock, addStoneFace, addTopEarth, wornEdge } from "./simulant-past-stone.js";

// The sand on the ruins and round them, from its shade to its light.
const SAND = [[196, 132, 98], [240, 184, 124]];
// Dry red earth lying on old stone, shade and light.
const EARTH = [[138, 98, 98], [204, 146, 122]];
// What lies on the building, which is further off.
const DUST = [[140, 122, 146], [190, 168, 176]];
// The dark rocks: shade, middle and light.
const ROCK = [[70, 64, 82], [96, 88, 102], [176, 150, 150]];

/* ------------------------------------------------------------------ */
/* Walls                                                                */
/* ------------------------------------------------------------------ */

// A wall of Vex stone through `corners` (top left, top right, foot right, foot left), in
// pieces of uneven length whose joints have opened a little. `look` is as addStoneFace()
// takes it, with how long its `pieces` are, how high the `earth` on its top is, and
// whether sand has `drifted` against its foot.
function addWall(pen, random, grime, corners, look) {
  const [leftTop, rightTop, rightFoot, leftFoot] = corners;
  const wide = rightTop[0] - leftTop[0];
  const face = Object.assign({ dirt: 0.55, drips: (leftFoot[1] - leftTop[1]) * 0.55, worn: 0.8, size: 0.62, lights: 0 }, look);
  fillShape(pen, corners, inkOf([look.colour[0] * 0.62, look.colour[1] * 0.6, look.colour[2] * 0.7], 1));
  const placeAt = (share, from, to, shift) => {
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share + shift];
  };
  const edge = [];
  let start = 0;
  while (start < 1) {
    let end = start + (look.pieces * (0.5 + random() * 1.1)) / wide;
    if (end > 1 - (look.pieces * 0.4) / wide) {
      end = 1;
    }
    // Some pieces have sunk or lost their tops.
    let sunk = (random() - 0.5) * 0.9;
    if (random() < 0.12) {
      sunk = 1 + random() * 1.8;
    }
    const gap = 0.7 / wide;
    const tone = 0.93 + random() * 0.14;
    const piece = [placeAt(start, leftTop, rightTop, sunk), placeAt(end - gap, leftTop, rightTop, sunk + (random() - 0.5) * 0.8), placeAt(end - gap, leftFoot, rightFoot, 0), placeAt(start, leftFoot, rightFoot, 0)];
    let lights = 0;
    if (random() < 0.3) {
      lights = face.lights;
    }
    addStoneFace(pen, random, grime, piece, Object.assign({}, face, { light: [face.light[0] * tone, face.light[1] * tone], lights }));
    edge.push(piece[0], piece[1]);
    // The light on its upper edge, worn away in places.
    const line = wornEdge(random, piece[0], piece[1], 0.5);
    for (let index = 1; index < line.length; index += 1) {
      drawLine(pen, [line[index - 1], line[index]], 0.6 + random() * 1.2, "rgba(250, 230, 226, " + (random() * 0.75).toFixed(3) + ")");
    }
    start = end;
  }
  if (look.earth > 0) {
    addTopEarth(pen, random, grime.tile, edge, look.earth, DUST);
  }
  if (look.drifted) {
    addDrift(pen, random, leftFoot[0], rightFoot[0], leftFoot[1] + 1, 4, SAND);
  }
}

// A block seen past its corner: its left face, its right face and the sand on its back.
// `block` holds the places across of its `left`, `corner` and `right`, their tops and
// their feet.
function addCornerBlock(pen, random, grime, block, look) {
  const { left, corner, right, tops, feet } = block;
  const [leftColour, rightColour] = look.colours;
  addWall(pen, random, grime, [[left, tops[0]], [corner, tops[1]], [corner, feet[1]], [left, feet[0]]], Object.assign({}, look, { colour: leftColour, earth: 0 }));
  addWall(pen, random, grime, [[corner, tops[1]], [right, tops[2]], [right, feet[2]], [corner, feet[1]]], Object.assign({}, look, { colour: rightColour, earth: 0 }));
  if (look.earth > 0) {
    addTopEarth(pen, random, grime.tile, [[left - 1, tops[0]], [corner, tops[1]], [right + 1, tops[2]]], look.earth, look.back);
  }
}

// Thin broken lines of light on a wall: right-angled steps from a place.
function addSteps(pen, random, across, down, count) {
  let place = [across, down];
  for (let step = 0; step < count; step += 1) {
    const next = [place[0] + (2 + random() * 7), place[1]];
    if (step % 2 === 1) {
      next[0] = place[0];
      next[1] = Math.max(down - 6, Math.min(down + 7, place[1] + (random() - 0.5) * 12));
    }
    if (random() < 0.8) {
      drawLine(pen, [place, next], 0.9, "rgba(244, 250, 255, " + (0.5 + random() * 0.45).toFixed(2) + ")");
    }
    place = next;
  }
}

/* ------------------------------------------------------------------ */
/* The building                                                         */
/* ------------------------------------------------------------------ */

// The dark hall under the roof: its back wall, its pillars, and the teal light in its door.
function addHall(pen, random, grime) {
  addWall(pen, random, grime, [[-330, 612], [365, 612], [365, 668], [-330, 668]], { colour: [92, 112, 146], light: [0.66, 1.04], pieces: 110, dirt: 0.36, earth: 0, lights: 1 });
  // The lower part of its wall is paler, in broad panels.
  for (const panel of [[196, 230], [257, 302], [305, 360], [-60, -12], [-128, -66], [-300, -214]]) {
    addWall(pen, random, grime, [[panel[0], 643], [panel[1], 643], [panel[1], 665], [panel[0], 665]], { colour: [126, 140, 168], light: [1, 0.84], pieces: 90, dirt: 0.4, earth: 0 });
  }
  const door = pen.createLinearGradient(118, 0, 186, 0);
  door.addColorStop(0, "rgb(52, 82, 104)");
  door.addColorStop(0.45, "rgb(84, 146, 162)");
  door.addColorStop(1, "rgb(48, 74, 98)");
  pen.fillStyle = door;
  pen.fillRect(119, 623, 65, 44);
  for (let bar = 0; bar < 26; bar += 1) {
    pen.fillStyle = "rgba(30, 48, 72, " + (0.2 + random() * 0.5).toFixed(2) + ")";
    pen.fillRect(119 + random() * 62, 623, 0.8 + random() * 3, 20 + random() * 24);
    pen.fillStyle = "rgba(170, 236, 240, " + (random() * 0.5).toFixed(2) + ")";
    pen.fillRect(121 + random() * 60, 626 + random() * 34, 0.7 + random() * 5, 0.8);
  }
  const glow = pen.createRadialGradient(150, 646, 3, 150, 646, 50);
  glow.addColorStop(0, "rgba(150, 226, 232, 0.5)");
  glow.addColorStop(1, "rgba(90, 170, 190, 0)");
  pen.fillStyle = glow;
  pen.fillRect(100, 614, 104, 58);
  for (const pillar of [[112, 7], [184, 6], [56, 9], [358, 8], [-22, 8], [-140, 10], [-262, 8]]) {
    addWall(pen, random, grime, [[pillar[0], 613], [pillar[0] + pillar[1], 613], [pillar[0] + pillar[1], 668], [pillar[0], 668]], { colour: [108, 122, 152], light: [0.74, 1.05], pieces: 40, dirt: 0.4, earth: 0 });
  }
  // The shade of the roof.
  const shade = pen.createLinearGradient(0, 612, 0, 634);
  shade.addColorStop(0, "rgba(46, 48, 78, 0.75)");
  shade.addColorStop(1, "rgba(46, 48, 78, 0)");
  pen.fillStyle = shade;
  pen.fillRect(-330, 612, 696, 24);
}

// The low stepped building under the great cylinder.
export function addTemple(pen, random, grime) {
  const far = [168, 164, 186];
  for (const block of [[62, 570, 103, 586], [119, 566, 171, 586], [266, 574, 306, 586], [312, 564, 351, 586], [349, 571, 380, 586], [-172, 568, -104, 586]]) {
    addWall(pen, random, grime, [[block[0], block[1]], [block[2], block[1] + 0.6], [block[2], block[3]], [block[0], block[3]]], { colour: far, light: [1.03, 0.84], pieces: 90, dirt: 0.36, earth: 1.6 });
  }
  addHall(pen, random, grime);
  // The roof: a heavy slab, broken off at its left end.
  addWall(pen, random, grime, [[-392, 584], [425, 582], [424, 613], [-384, 614]], { colour: [164, 164, 184], light: [1.05, 0.84], pieces: 230, dirt: 0.38, earth: 2.4, lights: 1 });
  drawLine(pen, wornEdge(random, [-384, 615], [424, 614], 0.6), 2, "rgba(66, 66, 96, 0.8)");
  for (const place of [[92, 602], [196, 603], [240, 599], [274, 606], [-90, 600], [-240, 604], [370, 596]]) {
    addSteps(pen, random, place[0], place[1], 9);
  }
  // The round platform to its right, and what stands on it.
  addWall(pen, random, grime, [[340, 650], [520, 652], [512, 674], [340, 676]], { colour: [134, 142, 166], light: [1.05, 0.88], pieces: 120, dirt: 0.38, earth: 0 });
  addWall(pen, random, grime, [[350, 672], [517, 669], [486, 688], [396, 706]], { colour: [126, 134, 162], light: [1.1, 0.8], pieces: 120, dirt: 0.38, earth: 0 });
  addWall(pen, random, grime, [[405, 645], [456, 641], [456, 658], [405, 661]], { colour: [144, 148, 166], light: [1.02, 0.9], pieces: 60, dirt: 0.38, earth: 0 });
  // Low walls before the hall.
  addWall(pen, random, grime, [[-226, 646], [-92, 648], [-92, 670], [-226, 670]], { colour: [142, 144, 162], light: [1.08, 0.86], pieces: 150, dirt: 0.4, earth: 1.6 });
  addWall(pen, random, grime, [[8, 648], [159, 649], [159, 671], [8, 671]], { colour: [142, 144, 160], light: [1.1, 0.86], pieces: 180, dirt: 0.4, earth: 1.2 });
  addWall(pen, random, grime, [[-430, 668], [262, 668], [262, 688], [-430, 688]], { colour: [124, 134, 162], light: [1.1, 0.8], pieces: 190, dirt: 0.36, earth: 0 });
  // The broad stair up to it, worn in the middle.
  addWall(pen, random, grime, [[250, 668], [356, 668], [398, 712], [226, 712]], { colour: [108, 122, 152], light: [1, 0.94], pieces: 300, dirt: 0.4, earth: 0, size: 0.4 });
  for (let step = 0; step < 15; step += 1) {
    const share = step / 15;
    const down = 669 + share * 42 + share * share * 1.4;
    const line = wornEdge(random, [250 - share * 22, down], [356 + share * 40, down], 0.5);
    for (let index = 1; index < line.length; index += 1) {
      drawLine(pen, [line[index - 1], line[index]], 0.9, "rgba(206, 208, 226, " + (random() * 0.62).toFixed(3) + ")");
      drawLine(pen, [[line[index - 1][0], line[index - 1][1] + 1.3], [line[index][0], line[index][1] + 1.3]], 1, "rgba(70, 74, 106, " + (0.2 + random() * 0.5).toFixed(3) + ")");
    }
  }
  addWall(pen, random, grime, [[-470, 684], [291, 685], [291, 718], [-470, 718]], { colour: [154, 150, 162], light: [1.06, 0.82], pieces: 170, dirt: 0.42, earth: 2, drifted: true });
  addWall(pen, random, grime, [[402, 694], [470, 690], [512, 696], [402, 716]], { colour: [142, 140, 158], light: [1.05, 0.86], pieces: 90, dirt: 0.42, earth: 2.4, drifted: true });
  // Rust-red stones beside the door.
  for (const stone of [[233, 635, 255, 668, 3], [368, 631, 384, 665, 4], [398, 634, 408, 652, 2]]) {
    const [left, top, right, stoneFoot, lean] = stone;
    addStoneFace(pen, random, grime, [[left + lean, top], [right - 1, top + 2], [right, stoneFoot], [left, stoneFoot]], { colour: [148, 106, 118], light: [1.08, 0.78], dirt: 0.8, drips: 12, worn: 1, size: 0.5, lights: 0 });
  }
  // Fallen blocks before it, rusty on top, with sand against them.
  addCornerBlock(pen, random, grime, { left: 20, corner: 153, right: 194, tops: [716, 711, 709], feet: [750, 752, 744] }, { colours: [[104, 96, 116], [88, 84, 106]], light: [1.05, 0.84], pieces: 52, earth: 5, back: EARTH, drifted: true });
  addCornerBlock(pen, random, grime, { left: 188, corner: 230, right: 246, tops: [706, 704, 704], feet: [730, 731, 727] }, { colours: [[112, 100, 118], [94, 88, 108]], light: [1.05, 0.86], pieces: 46, earth: 4, back: EARTH, drifted: true });
  // The air before it.
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  const air = pen.createLinearGradient(-60, 0, 560, 0);
  air.addColorStop(0, "rgba(168, 170, 200, 0.24)");
  air.addColorStop(0.7, "rgba(184, 178, 202, 0.24)");
  air.addColorStop(1, "rgba(200, 186, 200, 0)");
  pen.fillStyle = air;
  pen.fillRect(-480, 560, 1040, 162);
  pen.restore();
  // Mist along its foot.
  for (const mist of [[60, 690, 190], [330, 676, 130], [-250, 690, 180]]) {
    pen.save();
    pen.globalCompositeOperation = "source-atop";
    pen.translate(mist[0], mist[1]);
    pen.scale(1, 0.14);
    const haze = pen.createRadialGradient(0, 0, 4, 0, 0, mist[2]);
    haze.addColorStop(0, "rgba(206, 218, 240, 0.52)");
    haze.addColorStop(1, "rgba(206, 218, 240, 0)");
    pen.fillStyle = haze;
    pen.fillRect(-mist[2], -mist[2], mist[2] * 2, mist[2] * 2);
    pen.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Among the dunes                                                      */
/* ------------------------------------------------------------------ */

// The stone blocks among the dunes on the right, the pits' dark walls, and the rocks.
export function addRuins(pen, random, grime) {
  const { tile } = grime;
  const back = [[188, 128, 100], [246, 192, 138]];
  addWall(pen, random, grime, [[486, 630], [676, 625], [676, 648], [486, 651]], { colour: [168, 150, 164], light: [1.04, 0.9], pieces: 44, earth: 3 });
  addCornerBlock(pen, random, grime, { left: 672, corner: 744, right: 790, tops: [621, 621, 616], feet: [650, 650, 640] }, { colours: [[186, 160, 158], [168, 146, 152]], light: [1.05, 0.88], pieces: 40, earth: 4, back, lights: 1, drifted: true });
  addCornerBlock(pen, random, grime, { left: 706, corner: 738, right: 757, tops: [607, 607, 609], feet: [623, 623, 621] }, { colours: [[190, 144, 136], [170, 128, 126]], light: [1.1, 0.9], pieces: 40, earth: 5, back: EARTH });
  addCornerBlock(pen, random, grime, { left: 796, corner: 834, right: 847, tops: [622, 622, 618], feet: [638, 638, 632] }, { colours: [[182, 150, 146], [158, 132, 138]], light: [1.05, 0.92], pieces: 40, earth: 3, back: EARTH });
  addCornerBlock(pen, random, grime, { left: 800, corner: 832, right: 844, tops: [611, 611, 610], feet: [622, 622, 619] }, { colours: [[178, 128, 122], [156, 114, 116]], light: [1.08, 0.9], pieces: 40, earth: 4.4, back: EARTH });
  addCornerBlock(pen, random, grime, { left: 755, corner: 851, right: 944, tops: [641, 642, 637], feet: [675, 683, 669] }, { colours: [[164, 154, 158], [140, 132, 144]], light: [1.06, 0.88], pieces: 52, earth: 4.4, back, lights: 2, drifted: true });
  // A pit in the sand under the middle cylinder, and one on the right.
  addPit(pen, random, grime, [[432, 722], [500, 709], [560, 702], [620, 710], [676, 716], [736, 706], [806, 698], [824, 704]], [[450, 746], [560, 750], [700, 744], [784, 729], [824, 706]], [122, 116, 132], SAND);
  addPit(pen, random, grime, [[1286, 685], [1340, 672], [1410, 667], [1470, 671], [1478, 675], [1530, 675], [1604, 689]], [[1300, 690], [1350, 694], [1400, 704], [1460, 709], [1500, 703], [1560, 700], [1604, 691]], [104, 101, 120], SAND);
  addPit(pen, random, grime, [[1492, 701], [1538, 694], [1596, 699], [1652, 713]], [[1500, 713], [1560, 722], [1652, 715]], [92, 88, 108], SAND);
  // White lines of light on a block in the pit.
  addWall(pen, random, grime, [[440, 722], [540, 721], [540, 748], [440, 748]], { colour: [154, 148, 162], light: [1.08, 0.88], pieces: 40, earth: 2 });
  drawLine(pen, [[460, 746], [460, 730], [482, 730], [482, 746]], 3.4, "rgba(222, 232, 255, 0.3)");
  drawLine(pen, [[460, 746], [460, 730], [482, 730], [482, 746]], 1.4, "rgba(242, 250, 255, 0.95)");
  // Low hills of rock and sand further off, as [middle, foot, half, tall].
  addRock(pen, random, tile, [1052, 634, 74, 17], [[122, 108, 130], [170, 142, 146], [236, 194, 160]], [[206, 160, 138], [236, 192, 150]]);
  addRock(pen, random, tile, [1176, 633, 64, 13], [[126, 114, 138], [176, 150, 152], [236, 196, 166]], [[206, 160, 138], [236, 192, 150]]);
  for (const rock of [[1194, 688, 44, 26], [1238, 690, 20, 17], [1150, 657, 17, 12], [1166, 658, 14, 8], [1054, 682, 13, 8], [1212, 702, 32, 7], [430, 750, 32, 13], [1760, 681, 38, 19], [1802, 684, 20, 9], [-150, 722, 46, 17], [-206, 724, 24, 12], [-108, 722, 14, 8], [2230, 690, 44, 20], [-620, 716, 50, 22]]) {
    const near = Math.min(1, Math.max(0, (rock[1] - 650) / 60));
    addRock(pen, random, tile, rock, ROCK.map((colour) => {
      return blend([196, 172, 180], colour, 0.7 + 0.3 * near);
    }), SAND);
  }
}

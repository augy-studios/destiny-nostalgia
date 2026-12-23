// Fishing: the Fallen camp painted for the Sunken Lair (see ponds/sunken-lair.js): the
// rock shelf with its dark sails on the left, the hut on stilts and the rock island in the
// lake, and the round dock with its cranes on the right.
//
// Everything is in the places of the drawing described in sunken-lair-cave.js.

import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { VEIL_COLOUR, blend, inkOf, rockLight, spotShare } from "./sunken-lair-cave.js";
import { addCable, addLamp } from "./sunken-lair-sphere.js";

/* ------------------------------------------------------------------ */
/* Things there are several of                                          */
/* ------------------------------------------------------------------ */

// A soft round glow of one colour.
function addGlow(pen, across, down, reach, colour, cover) {
  const glow = pen.createRadialGradient(across, down, 0, across, down, reach);
  glow.addColorStop(0, inkOf(colour, cover));
  glow.addColorStop(1, inkOf(colour, 0));
  pen.fillStyle = glow;
  pen.fillRect(across - reach, down - reach, reach * 2, reach * 2);
}

// A ring cannon: an open tan drum on an arm, with bars of red light along the inside of
// its lower wall. `foot` is how far down its arm stands, and `tilt` how far the drum is
// turned over (in radians).
function addCannon(pen, across, down, size, foot, tilt) {
  drawLine(pen, [[across + size * 0.2, down + size * 0.6], [across + size * 0.5, (down + foot) / 2], [across + size * 0.1, foot]], size * 0.32, "rgb(38, 34, 44)");
  drawLine(pen, [[across - size * 0.9, foot], [across + size * 0.1, foot - size * 0.5], [across + size, foot]], size * 0.26, "rgb(48, 42, 50)");
  // Its back end, its rim and the dark inside: [aside, up, reach, colour].
  for (const ring of [[0.5, -0.22, 0.98, "rgb(74, 58, 60)"], [0.28, -0.12, 1, "rgb(104, 80, 72)"], [0, 0, 1, "rgb(158, 126, 104)"], [0.03, 0, 0.8, "rgb(42, 30, 40)"]]) {
    pen.beginPath();
    pen.ellipse(across + size * ring[0], down + size * ring[1], size * ring[2], size * 0.84 * ring[2], tilt, 0, Math.PI * 2);
    pen.fillStyle = ring[3];
    pen.fill();
  }
  addGlow(pen, across, down + size * 0.2, size, [255, 70, 60], 0.4);
  for (const reach of [0.34, 0.5, 0.66]) {
    for (const span of [[0.35, 1.25], [1.5, 2.5]]) {
      pen.beginPath();
      pen.ellipse(across, down, size * reach, size * 0.84 * reach, tilt, span[0], span[1]);
      pen.lineWidth = size * 0.09;
      pen.strokeStyle = "rgb(255, 136, 112)";
      pen.stroke();
    }
  }
}

// A sail of dark cloth hung between places, with its folds and a paler edge.
function addSail(pen, random, outline, colour, rim) {
  fillShape(pen, outline, inkOf(colour, 1));
  let top = outline[0];
  for (const point of outline) {
    if (point[1] < top[1]) {
      top = point;
    }
  }
  for (const point of outline) {
    for (let fold = 0; fold < 3; fold += 1) {
      const aside = point[0] + (random() - 0.5) * 16;
      drawLine(pen, [top, [(top[0] + aside) / 2 + (random() - 0.5) * 8, (top[1] + point[1]) / 2 + 6], [aside, point[1] - 2]], 1 + random() * 1.6, inkOf(blend(colour, rim, random() * 0.5), 0.6));
    }
  }
  drawLine(pen, outline, 1.5, inkOf(rim, 0.75));
}

// A long banner with the crew's pale sign on it.
function addBanner(pen, across, top, foot, half) {
  fillShape(pen, [[across - half, top], [across + half, top + 1], [across + half * 0.9, foot - half * 0.5], [across, foot], [across - half * 0.9, foot - half * 0.6]], "rgb(50, 38, 74)");
  drawLine(pen, [[across - half * 1.2, top], [across + half * 1.2, top]], 2, "rgb(28, 24, 34)");
  const middle = (top + foot) / 2 - half * 0.2;
  addGlow(pen, across, middle, half * 1.6, [196, 180, 246], 0.45);
  // A thick ring, with bars over and under it that get shorter.
  pen.strokeStyle = "rgb(217, 206, 238)";
  pen.lineWidth = half * 0.26;
  pen.beginPath();
  pen.arc(across, middle, half * 0.44, 0, Math.PI * 2);
  pen.stroke();
  for (const bar of [[0.8, 0.42], [1.08, 0.28], [1.34, 0.14]]) {
    for (const side of [-1, 1]) {
      const down = middle + side * half * bar[0];
      drawLine(pen, [[across - half * bar[1], down], [across + half * bar[1], down]], half * 0.15, "rgb(217, 206, 238)");
    }
  }
}

// A crate with a lit top.
function addCrate(pen, across, foot, wide, tall, colour) {
  fillShape(pen, [[across, foot], [across, foot - tall], [across + wide, foot - tall], [across + wide, foot]], inkOf(colour, 1));
  fillShape(pen, [[across, foot - tall], [across + wide * 0.16, foot - tall * 1.2], [across + wide * 1.12, foot - tall * 1.2], [across + wide, foot - tall]], inkOf(blend(colour, [255, 226, 200], 0.45), 1));
  drawLine(pen, [[across, foot - tall * 0.5], [across + wide, foot - tall * 0.5]], 1, "rgba(16, 14, 22, 0.7)");
  drawLine(pen, [[across + wide * 0.5, foot], [across + wide * 0.5, foot - tall]], 1, "rgba(16, 14, 22, 0.6)");
}

// A round drum of the crew's stores.
function addBarrel(pen, across, foot, wide, tall, colour) {
  const light = pen.createLinearGradient(across, 0, across + wide, 0);
  light.addColorStop(0, inkOf(blend(colour, [20, 18, 28], 0.5), 1));
  light.addColorStop(0.7, inkOf(blend(colour, [230, 170, 140], 0.3), 1));
  light.addColorStop(1, inkOf(blend(colour, [20, 18, 28], 0.3), 1));
  pen.fillStyle = light;
  pen.fillRect(across, foot - tall, wide, tall);
  pen.beginPath();
  pen.ellipse(across + wide / 2, foot - tall, wide / 2, wide * 0.17, 0, 0, Math.PI * 2);
  pen.fillStyle = inkOf(blend(colour, [255, 214, 184], 0.35), 1);
  pen.fill();
  for (const band of [0.3, 0.7]) {
    drawLine(pen, [[across, foot - tall * band], [across + wide, foot - tall * band]], 1.4, "rgba(18, 15, 24, 0.7)");
  }
}

// Stores in a loose heap: every third one a drum, the rest crates, from `low` to `high` in
// colour. Each is [across, foot, wide, tall].
function addStores(pen, random, stores, low, high) {
  for (let index = 0; index < stores.length; index += 1) {
    const store = stores[index];
    const colour = blend(low, high, random());
    if (index % 3 === 1) {
      addBarrel(pen, store[0], store[1], store[2] * 0.8, store[3], colour);
    } else {
      addCrate(pen, store[0], store[1], store[2], store[3], colour);
    }
  }
}

// Paints rock inside the drawing where `topAt(across)` to `footAt(across)` is, coloured by
// colourAt(across, down, lit), onto `picture`.
function addRockBand(picture, tile, step, topAt, footAt, size, colourAt) {
  const soft = paintSoftly(picture, step, (across, down) => {
    const top = topAt(across);
    if (down < top || down > footAt(across)) {
      return [40, 38, 56, 0];
    }
    const colour = colourAt(across, down, rockLight(tile, across, down, size));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(top, top + 2, down)];
  });
  picture.pen.imageSmoothingEnabled = true;
  picture.pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
}

/* ------------------------------------------------------------------ */
/* The camp on the left                                                 */
/* ------------------------------------------------------------------ */

// The top of the shelf the camp stands on, and its foot in the water, by how far across.
const SHELF_TOP = [[-420, 868], [-360, 816], [-240, 802], [-60, 796], [120, 788], [330, 781], [470, 778], [548, 782], [580, 806], [592, 850], [600, 900]];

// The big cream dome of the camp, lit warm from the front, with dark round doorways and
// stores before it.
function addLitHut(pen) {
  const dome = [];
  for (let point = 0; point <= 30; point += 1) {
    const turn = Math.PI + (point / 30) * Math.PI;
    dome.push([342 + Math.cos(turn) * 84, 786 + Math.sin(turn) * 112 * (1 - 0.08 * Math.abs(Math.cos(turn)))]);
  }
  const light = pen.createRadialGradient(340, 760, 8, 340, 748, 104);
  light.addColorStop(0, "rgb(236, 180, 114)");
  light.addColorStop(0.36, "rgb(192, 120, 96)");
  light.addColorStop(1, "rgb(92, 56, 78)");
  fillShape(pen, dome, light);
  // Its panels: bands round it, with seams that don't line up.
  for (const band of [[738, 266, 418, 7], [708, 286, 398, 5]]) {
    drawLine(pen, [[band[1], band[0]], [342, band[0] + band[3]], [band[2], band[0]]], 1.8, "rgba(104, 56, 60, 0.7)");
  }
  for (const seam of [[294, 742, 288, 786], [362, 744, 366, 786], [324, 712, 318, 744], [376, 710, 386, 742], [342, 676, 344, 712]]) {
    drawLine(pen, [[seam[0], seam[1]], [seam[2], seam[3]]], 1.4, "rgba(104, 56, 60, 0.6)");
  }
  for (const door of [[322, 19, 34], [388, 14, 26]]) {
    pen.beginPath();
    pen.ellipse(door[0], 788, door[1], door[2], 0, Math.PI, Math.PI * 2);
    pen.fillStyle = "rgb(84, 40, 44)";
    pen.fill();
    pen.lineWidth = 3;
    pen.strokeStyle = "rgb(236, 176, 126)";
    pen.stroke();
  }
  for (const thing of [[272, 26, 10], [292, 14, 16], [340, 24, 9], [360, 12, 14], [408, 20, 12]]) {
    fillShape(pen, [[thing[0], 788], [thing[0] + 2, 788 - thing[2]], [thing[0] + thing[1] * 0.7, 786 - thing[2]], [thing[0] + thing[1], 788]], "rgb(116, 70, 58)");
    drawLine(pen, [[thing[0] + 2, 788 - thing[2]], [thing[0] + thing[1] * 0.7, 786 - thing[2]]], 1.4, "rgb(240, 186, 122)");
  }
}

// The camp: dark sails over a rock shelf, in the warm light of its own lamps.
export function paintCamp(random, tile, scale, step) {
  const picture = openPicture(-430, 520, 620, 884, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // Everything behind the sails is a warm haze.
  addGlow(pen, 360, 716, 160, [206, 118, 104], 0.62);
  addGlow(pen, 170, 730, 190, [142, 78, 104], 0.5);
  addGlow(pen, -120, 752, 180, [130, 72, 90], 0.42);
  // Poles, and the great dark sails on them: each hangs from one corner and is drawn
  // out to the others.
  for (const pole of [[312, 520, 782], [200, 550, 786], [110, 604, 790], [-150, 660, 800]]) {
    drawLine(pen, [[pole[0], pole[1]], [pole[0] + 4, pole[2]]], 4, "rgb(26, 22, 32)");
    drawLine(pen, [[pole[0] + 1, pole[1]], [pole[0] + 5, pole[2]]], 1, "rgba(190, 112, 100, 0.6)");
  }
  addSail(pen, random, [[-150, 662], [-96, 712], [-20, 738], [-140, 732], [-290, 750], [-220, 706]], [20, 19, 34], [48, 40, 60]);
  addSail(pen, random, [[110, 606], [146, 650], [200, 696], [120, 694], [38, 704], [76, 658]], [38, 35, 70], [84, 66, 110]);
  // The great lit dome behind the front sails.
  addLitHut(pen);
  addSail(pen, random, [[330, 640], [398, 664], [486, 706], [430, 700], [352, 690], [300, 694]], [96, 48, 88], [176, 86, 110]);
  addSail(pen, random, [[196, 551], [226, 612], [262, 664], [292, 696], [240, 694], [206, 684], [200, 620]], [62, 42, 88], [140, 88, 150]);
  addSail(pen, random, [[312, 520], [346, 582], [388, 628], [436, 662], [372, 650], [292, 652], [300, 586]], [26, 25, 48], [78, 66, 106]);
  // Racks, bundles and hanging cloth in the dark behind the stores.
  for (let thing = 0; thing < 80; thing += 1) {
    const across = -330 + random() * 590;
    const foot = stepBetween(SHELF_TOP, across) + 4;
    const tall = 14 + random() * random() * 70;
    const wide = 3 + random() * 16;
    const colour = blend([34, 25, 38], [116, 64, 66], random() * random());
    fillShape(pen, [[across, foot], [across + (random() - 0.5) * 8, foot - tall], [across + wide * 0.6, foot - tall * (0.8 + random() * 0.3)], [across + wide, foot]], inkOf(colour, 0.92));
  }
  addStores(pen, random, [[-236, 804, 34, 20], [-206, 804, 24, 34], [-186, 804, 30, 16], [-20, 797, 26, 18], [58, 794, 26, 40], [82, 793, 22, 30], [128, 791, 34, 20], [150, 790, 26, 36], [176, 789, 20, 14], [434, 782, 24, 18], [452, 781, 22, 30]], [44, 32, 44], [112, 70, 66]);
  // The light of the lamps hidden among the stores.
  addGlow(pen, 346, 752, 100, [255, 170, 106], 0.5);
  addGlow(pen, 120, 780, 90, [220, 110, 100], 0.35);
  addCannon(pen, 512, 742, 19, 784, 0.45);
  addRockBand(picture, tile, step, (across) => {
    return stepBetween(SHELF_TOP, across) + (noiseAt(tile, across * 2.2, 12) - 0.5) * 12;
  }, () => {
    return 882;
  }, 0.55, (across, down, lit) => {
    const near = smoothStep(806, 776, down);
    const warm = 0.8 * spotShare([330, 786, 340, 60], across, down) + 0.5 * spotShare([-60, 800, 340, 50], across, down);
    const light = blend(blend([84, 74, 96], [116, 92, 100], near), [214, 138, 110], Math.min(1, warm));
    return blend(blend([26, 25, 40], light, lit), [52, 60, 90], 0.5 * smoothStep(822, 876, down));
  });
  addBanner(pen, 288, 796, 876, 21);
  addBanner(pen, 562, 784, 856, 16);
  // A line from the front pole down to the cannon, and others between the poles.
  for (const line of [[[312, 520], [556, 762], 8], [[200, 550], [312, 520], 14], [[-150, 660], [110, 604], 18], [[110, 604], [200, 550], 12]]) {
    addCable(pen, line[0], line[1], line[2], 1.2, "rgba(20, 18, 28, 0.9)");
  }
  // Small red lamps, on that line and along the edge of the shelf.
  for (const lamp of [[404, 617], [429, 641], [473, 684], [498, 709], [312, 518]]) {
    addLamp(pen, lamp[0], lamp[1], 1.4);
  }
  for (const across of [-280, -120, 60, 128, 178, 402, 456, 518]) {
    addLamp(pen, across, stepBetween(SHELF_TOP, across) + 1, 1.5);
  }
  return finishPicture(picture, 0, "84, 62, 84");
}

/* ------------------------------------------------------------------ */
/* The hut and the island                                               */
/* ------------------------------------------------------------------ */

// The top of the rock island, by how far across.
const ISLAND_TOP = [[572, 880], [577, 852], [590, 822], [612, 800], [634, 786], [668, 770], [700, 776], [726, 790], [752, 812], [775, 852], [780, 880]];

// The cream hut on its round deck on stilts, and the rock island with a cannon on it.
export function paintHut(tile, scale, step) {
  const picture = openPicture(510, 648, 800, 858, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  // Stilts, crossed with braces.
  for (let post = 0; post < 7; post += 1) {
    const across = 548 + post * 17.4;
    drawLine(pen, [[across, 756], [across + (post - 3) * 1.6, 852]], 2.8, "rgb(48, 46, 66)");
    if (post < 6) {
      drawLine(pen, [[across, 772], [across + 17, 812], [across + 1, 842]], 1.2, "rgba(58, 54, 76, 0.9)");
    }
  }
  // The deck, seen from a little below.
  fillShape(pen, [[532, 756], [540, 748], [600, 744], [660, 748], [670, 756], [656, 766], [600, 770], [546, 766]], "rgb(62, 54, 68)");
  drawLine(pen, [[532, 756], [546, 765], [600, 769], [656, 765], [670, 756]], 2, "rgb(136, 110, 112)");
  // The dome, with ribs, a dark door and a lit side.
  const dome = [];
  for (let point = 0; point <= 24; point += 1) {
    const turn = Math.PI + (point / 24) * Math.PI;
    dome.push([600 + Math.cos(turn) * 48, 748 + Math.sin(turn) * 72 * (1 - 0.1 * Math.abs(Math.cos(turn)))]);
  }
  fillShape(pen, dome, "rgb(150, 126, 124)");
  const shade = pen.createLinearGradient(552, 0, 648, 0);
  shade.addColorStop(0, "rgba(64, 62, 92, 0.75)");
  shade.addColorStop(0.5, "rgba(120, 100, 108, 0.3)");
  shade.addColorStop(0.85, "rgba(240, 212, 190, 0.85)");
  shade.addColorStop(1, "rgba(206, 164, 148, 0.8)");
  fillShape(pen, dome, shade);
  for (const rib of [-0.75, -0.4, 0, 0.4, 0.75]) {
    const points = [];
    for (let point = 0; point <= 10; point += 1) {
      const rise = (point / 10) * Math.PI * 0.5;
      points.push([600 + rib * 48 * Math.cos(rise), 748 - Math.sin(rise) * 72]);
    }
    drawLine(pen, points, 1.6, "rgba(66, 54, 66, 0.75)");
  }
  drawLine(pen, [[554, 722], [600, 727], [646, 722]], 1.6, "rgba(66, 54, 66, 0.7)");
  fillShape(pen, [[588, 748], [588, 722], [600, 713], [612, 722], [612, 748]], "rgb(38, 28, 38)");
  addGlow(pen, 600, 738, 20, [255, 150, 110], 0.8);
  drawLine(pen, [[600, 676], [600, 654]], 1.8, "rgb(60, 52, 64)");
  addLamp(pen, 600, 653, 1.6);
  addRockBand(picture, tile, step, (across) => {
    return stepBetween(ISLAND_TOP, across) + (noiseAt(tile, across * 3, 50) - 0.5) * 12;
  }, () => {
    return 856;
  }, 0.4, (across, down, lit) => {
    const sunny = smoothStep(640, 760, across) * smoothStep(850, 780, down);
    return blend(blend([34, 34, 54], blend([92, 82, 102], [196, 152, 134], sunny), lit), [68, 78, 112], 0.55 * smoothStep(800, 852, down));
  });
  addCannon(pen, 662, 776, 12, 792, 0.3);
  return finishPicture(picture, 0, VEIL_COLOUR);
}

/* ------------------------------------------------------------------ */
/* The dock on the right                                                */
/* ------------------------------------------------------------------ */

// A thin crane: its post, and a long arm that leans over the water on stays and sticks
// out behind the post.
function addCrane(pen, foot, top, end, colour) {
  drawLine(pen, [foot, top], 5, "rgb(40, 34, 44)");
  drawLine(pen, [[foot[0] + 1.4, foot[1]], [top[0] + 1.4, top[1]]], 1.4, inkOf(colour, 0.9));
  const tail = [top[0] - (end[0] - top[0]) * 0.26, top[1] - (end[1] - top[1]) * 0.26];
  drawLine(pen, [foot, [(foot[0] + top[0]) / 2, foot[1] + (top[1] - foot[1]) * 0.35]], 9, "rgb(46, 40, 50)");
  drawLine(pen, [tail, end], 4.4, "rgb(54, 46, 54)");
  drawLine(pen, [tail, end], 1.5, inkOf(colour, 0.9));
  drawLine(pen, [tail, [top[0] + (tail[0] - top[0]) * 0.2, top[1] + (tail[1] - top[1]) * 0.2]], 9, "rgb(62, 52, 58)");
  const peak = [top[0] + 4, top[1] - 26];
  drawLine(pen, [[top[0], top[1]], peak], 2.6, "rgb(46, 40, 50)");
  for (const share of [0.45, 0.72, 1]) {
    drawLine(pen, [peak, [top[0] + (end[0] - top[0]) * share, top[1] + (end[1] - top[1]) * share]], 0.9, "rgba(70, 60, 70, 0.95)");
  }
  addLamp(pen, end[0], end[1] - 2, 1.8);
}

// A net of dark round floats hung from a place on a line `long` points long.
function addFloats(pen, random, across, top, long) {
  drawLine(pen, [[across, top], [across, top + long]], 1.2, "rgb(44, 38, 48)");
  for (let float = 0; float < 16; float += 1) {
    const place = [across + (random() - 0.5) * 20, top + long + (random() - 0.5) * 24];
    pen.beginPath();
    pen.arc(place[0], place[1], 5.4, 0, Math.PI * 2);
    pen.fillStyle = "rgb(36, 32, 44)";
    pen.fill();
    pen.beginPath();
    pen.arc(place[0] + 1.4, place[1] - 1.6, 1.7, 0, Math.PI * 2);
    pen.fillStyle = "rgba(188, 150, 136, 0.8)";
    pen.fill();
  }
}

// The low round dock with its white dome, stores, two cranes, a cannon and a sail.
export function paintDock(random, scale) {
  const picture = openPicture(890, 540, 1390, 912, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  addCrane(pen, [1104, 866], [1104, 656], [971, 571], [206, 164, 140]);
  addCrane(pen, [1240, 850], [1240, 702], [1125, 633], [226, 184, 154]);
  addFloats(pen, random, 980, 577, 178);
  addFloats(pen, random, 976, 577, 112);
  // A lone post with a net on its short arm.
  drawLine(pen, [[998, 866], [998, 698]], 6, "rgb(52, 44, 52)");
  drawLine(pen, [[999, 866], [999, 698]], 1.6, "rgba(196, 156, 136, 0.9)");
  drawLine(pen, [[972, 706], [1046, 690]], 4, "rgb(92, 76, 74)");
  fillShape(pen, [[1022, 696], [1050, 688], [1040, 732]], "rgba(150, 122, 108, 0.6)");
  // A purple sail in the sun, on two poles.
  for (const pole of [[1206, 676], [1306, 656]]) {
    drawLine(pen, [[pole[0], pole[1]], [pole[0] + 2, 846]], 3.4, "rgb(52, 42, 52)");
  }
  addSail(pen, random, [[1196, 692], [1226, 654], [1266, 636], [1316, 652], [1330, 684], [1270, 676]], [136, 100, 150], [232, 196, 230]);
  // The deck: a round drum of plates on the water.
  const deck = [];
  for (let point = 0; point <= 40; point += 1) {
    const turn = (point / 40) * Math.PI * 2;
    deck.push([1130 + Math.cos(turn) * 226, 864 + Math.sin(turn) * 21]);
  }
  fillShape(pen, [[904, 864], [904, 906], [1356, 906], [1356, 864]], "rgb(36, 33, 46)");
  for (let plate = 0; plate < 26; plate += 1) {
    const across = 1130 - Math.cos((plate / 26) * Math.PI) * 226;
    drawLine(pen, [[across, 866], [across, 904]], 1.4, "rgba(116, 92, 92, 0.6)");
  }
  drawLine(pen, [[904, 880], [980, 893], [1130, 899], [1280, 893], [1356, 880]], 2.4, "rgba(150, 114, 104, 0.8)");
  fillShape(pen, deck, "rgb(110, 88, 88)");
  const light = pen.createLinearGradient(904, 0, 1356, 0);
  light.addColorStop(0, "rgba(56, 54, 78, 0.8)");
  light.addColorStop(0.55, "rgba(150, 116, 106, 0.4)");
  light.addColorStop(1, "rgba(232, 188, 156, 0.75)");
  fillShape(pen, deck, light);
  drawLine(pen, deck.slice(0, 21), 2, "rgba(216, 176, 152, 0.8)");
  // The white dome.
  const dome = [];
  for (let point = 0; point <= 22; point += 1) {
    const turn = Math.PI + (point / 22) * Math.PI;
    dome.push([1196 + Math.cos(turn) * 58, 852 + Math.sin(turn) * 98]);
  }
  fillShape(pen, dome, "rgb(208, 192, 182)");
  const shade = pen.createLinearGradient(1138, 0, 1254, 0);
  shade.addColorStop(0, "rgba(96, 88, 114, 0.8)");
  shade.addColorStop(0.55, "rgba(200, 180, 172, 0.1)");
  shade.addColorStop(1, "rgba(255, 244, 226, 0.75)");
  fillShape(pen, dome, shade);
  for (const seam of [1164, 1196, 1226]) {
    drawLine(pen, [[1196, 755], [(seam + 1196) / 2 + (seam - 1196) * 0.32, 784], [seam, 852]], 1.3, "rgba(104, 86, 92, 0.75)");
  }
  drawLine(pen, [[1141, 826], [1196, 832], [1251, 826]], 2.2, "rgba(120, 66, 70, 0.8)");
  addStores(pen, random, [[1070, 848, 26, 20], [1040, 866, 44, 58], [1100, 872, 30, 24], [1126, 880, 60, 40], [1018, 872, 22, 26], [1212, 878, 46, 50], [1262, 872, 40, 26], [1300, 868, 30, 40]], [50, 42, 54], [122, 94, 88]);
  addCannon(pen, 955, 798, 17, 868, 0.4);
  addGlow(pen, 1066, 850, 40, [255, 168, 120], 0.45);
  addLamp(pen, 1066, 846, 2);
  return finishPicture(picture, 0, "96, 78, 86");
}

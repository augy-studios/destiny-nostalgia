// Fishing: the rusted ship that lies beached at the Forgotten Shore, the dunes round it
// and the rocks at the point (see ponds/forgotten-shore.js).
//
// Its deck and what stands on it are laid out in a close-up of the drawing (see
// closeUp()).

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture } from "../scene-paintings.js";
import { lineOf, noiseAt, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { closeUp, hangCable, paintBush, paintDune, paintPole, paintStack, paintTuft, skinShape, steelOf } from "./forgotten-shore-stuff.js";

// The close-up that the ship's deck is laid out in.
const near = closeUp(1041.7, 237, 3.12);

// The colours of scrub: olive, dry and rusty red.
const SCRUB_COLOURS = [[104, 98, 58], [124, 106, 66], [128, 88, 58]];

/* ------------------------------------------------------------------ */
/* The hull                                                             */
/* ------------------------------------------------------------------ */

// The ship's lines, by place across: the top of its rail, the top and foot of the
// heavy strake below that, and its foot in the sand.
const RAIL_TOP = [[1172, 366], [1193, 354], [1276, 344], [1373, 337], [1460, 332], [1538, 329]];
const STRAKE_TOP = [[1057, 434], [1101, 417], [1154, 398], [1237, 388], [1324, 382], [1421, 379], [1530, 382]];
const HULL_FOOT = [[1057, 445], [1092, 500], [1169, 520], [1324, 532], [1470, 534]];

// The top of the sand that has drifted against it.
const DRIFT_CREST = [[950, 508], [1000, 484], [1036, 456], [1058, 444], [1072, 456], [1090, 484], [1110, 499], [1169, 510], [1227, 520], [1324, 526], [1400, 528], [1462, 531], [1540, 521], [1620, 514], [1800, 517], [2000, 506], [2300, 512], [2800, 490]];

// The ship's plates between the strake and the sand: lilac-blue paint, speckled and
// flaking, with rust running down it.
function paintPlates(picture, scale, tile) {
  const plates = openPicture(1050, 376, 1520, 540, scale);
  const { canvas, pen } = plates;
  const image = pen.createImageData(canvas.width, canvas.height);
  const topOn = lineOf(plates, scale, (across) => { return stepBetween(STRAKE_TOP, across) + 8; });
  const footOn = lineOf(plates, scale, (across) => { return stepBetween(HULL_FOOT, across); });
  // Where rust has broken through, [across, down, reach across, reach down], and
  // how far it runs down from there.
  const wounds = [[1262, 436, 30, 9, 30], [1256, 457, 9, 9, 62], [1188, 479, 15, 9, 22], [1282, 430, 20, 8, 18], [1404, 436, 26, 14, 26], [1140, 480, 12, 8, 14], [1350, 500, 24, 12, 10]];
  for (let row = 0; row < canvas.height; row += 1) {
    const down = 376 + row / scale;
    for (let column = 0; column < canvas.width; column += 1) {
      const across = 1050 + column / scale;
      // The stem leans forward.
      const front = 1504 - (down - 384) * 0.4;
      const top = topOn(across);
      if (down < top || down > footOn(across) || across > front) {
        continue;
      }
      const broad = noiseAt(tile, across * 0.5, down * 0.5 + 30);
      const fine = noiseAt(tile, across * 5.1 + 40, down * 4.1);
      const streak = noiseAt(tile, across * 1.9 + 90, down * 0.12 + 60);
      const speck = noiseAt(tile, across * 2.2 + 7, down * 2.2 + 150);
      let rust = 0.95 * smoothStep(0.52, 0.82, streak) * smoothStep(66, 0, down - top) + 0.34 * smoothStep(0.58, 0.8, broad) + 0.4 * smoothStep(30, 0, footOn(across) - down) * smoothStep(0.3, 0.7, streak);
      for (const wound of wounds) {
        const side = (across - wound[0] + (broad - 0.5) * 40 + (speck - 0.5) * 16) / wound[2];
        const below = down - wound[1] + (speck - 0.5) * 14;
        rust += 1.5 * Math.exp(-side * side - Math.pow(below / wound[3], 2)) * (0.5 + fine);
        if (below > 0 && below < wound[4]) {
          rust += 1.1 * Math.exp(-side * side * 5) * (1 - below / wound[4]) * (0.4 + streak);
        }
      }
      rust = Math.min(1, rust * (0.55 + 0.9 * fine));
      const light = (0.62 + 0.26 * fine + 0.42 * noiseAt(tile, across * 5.3 + down * 3.1, down * 7.7 - across * 2.9)) * (0.72 + 0.28 * smoothStep(1060, 1150, across)) * (1 - 0.38 * smoothStep(1400, 1500, across)) * (0.62 + 0.38 * smoothStep(0, 14, down - top));
      let red = 106;
      let green = 112;
      let blue = 130;
      // Undercoat and pale flakes.
      const flake = smoothStep(0.7, 0.8, speck);
      red += (176 - red) * flake * 0.7;
      green += (150 - green) * flake * 0.7;
      blue += (128 - blue) * flake * 0.7;
      const warm = smoothStep(0.36, 0.62, broad) * 0.28;
      red += (132 - red) * warm;
      green += (102 - green) * warm;
      blue += (100 - blue) * warm;
      red += (112 - 44 * smoothStep(0.6, 1, rust) - red) * rust;
      green += (56 - 22 * smoothStep(0.6, 1, rust) - green) * rust;
      blue += (42 - 16 * smoothStep(0.6, 1, rust) - blue) * rust;
      const spot = (row * canvas.width + column) * 4;
      image.data[spot] = red * light;
      image.data[spot + 1] = green * light;
      image.data[spot + 2] = blue * light;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  picture.pen.drawImage(canvas, plates.left, plates.top, plates.right - plates.left, plates.bottom - plates.top);
}

// The points along one of the ship's lines between two places across, moved down.
function alongLine(line, from, to, drop) {
  const points = [];
  for (let step = 0; step <= 16; step += 1) {
    const across = from + ((to - from) * step) / 16;
    points.push([across, stepBetween(line, across) + drop]);
  }
  return points;
}

/* ------------------------------------------------------------------ */
/* The deck                                                             */
/* ------------------------------------------------------------------ */

// A heavy beam along one of the ship's lines, `thick` points deep: a worn bright lip
// along its top, scraped rust on its face, and shade under it.
function paintBeam(picture, scale, tile, line, from, to, thick, seed) {
  const outline = alongLine(line, from, to, 0).concat(alongLine(line, to, from, thick));
  const steel = steelOf(tile, { paint: [66, 48, 45], rust: [84, 54, 44], rusty: 0.3, top: 300, seams: 46, light: 1, haze: 0, seed });
  skinShape(picture, scale, tile, outline, 0.7, (across, down) => {
    const share = (down - stepBetween(line, across)) / thick;
    const colour = steel(across, down);
    const scrape = noiseAt(tile, across * 2.6 + seed, share * 11);
    // A flat face, with a lip along its top that is worn to bare steel in places.
    let light = 0.95 - 0.5 * smoothStep(0.72, 0.96, share);
    light += (0.3 + 1.1 * smoothStep(0.45, 0.7, scrape)) * smoothStep(0.24, 0.12, share);
    light *= 1 - 0.5 * smoothStep(0.06, 0, Math.abs(share - 0.3));
    light += 0.8 * smoothStep(0.6, 0.74, scrape);
    return [colour[0] * light, colour[1] * light, colour[2] * light];
  });
}

// The high bulwark along the deck: dark rusted panels between frames, rows of rivets,
// and the long slot that the sky shows through.
function paintBulwark(picture, scale, tile, random) {
  const { pen } = picture;
  const steel = steelOf(tile, { paint: [50, 35, 33], rust: [104, 60, 42], rusty: 0.42, top: 336, seams: 58, light: 0.95, haze: 0, seed: 6 });
  skinShape(picture, scale, tile, alongLine(RAIL_TOP, 1172, 1538, 0).concat([[1530, 384]], alongLine(STRAKE_TOP, 1526, 1170, 2)), 0.6, (across, down) => {
    const top = stepBetween(RAIL_TOP, across);
    const share = (down - top) / (stepBetween(STRAKE_TOP, across) - top);
    const colour = steel(across, down);
    // Scabs of rust, thicker along the foot, where the wet stands.
    const scab = noiseAt(tile, across * 2.4 + 30, down * 2.1);
    const run = noiseAt(tile, across * 3.1 + 12, down * 0.3);
    let light = 0.74 + 0.5 * smoothStep(0.56, 0.7, scab) - 0.34 * smoothStep(0.44, 0.2, scab);
    light += 0.4 * smoothStep(0.55, 0.8, run) * smoothStep(0.1, 0.4, share) * smoothStep(1, 0.6, share);
    light *= 1 - 0.55 * smoothStep(0.34, 0.12, share);
    return blend([colour[0] * light, colour[1] * light, colour[2] * light], [20, 14, 15], 0.12);
  });
  // The frames between its panels, each a raised strip with a shadow on its right.
  for (const frame of [612, 792, 1082, 1240, 1444]) {
    const across = near([[frame, 0]])[0][0];
    const top = stepBetween(RAIL_TOP, across) + 7;
    const foot = stepBetween(STRAKE_TOP, across) - 2;
    drawLine(pen, [[across + 1.6, top], [across + 1, foot]], 1.6, "rgba(14, 9, 10, 0.85)");
    drawLine(pen, [[across, top], [across - 0.5, foot]], 1.5, "#4c3530");
    drawLine(pen, [[across - 0.6, top + random() * 3], [across - 1, foot - random() * 5]], 0.5, "rgba(140, 98, 82, 0.75)");
  }
  // A ledge along its foot, and two rows of rivets, some of them gone.
  for (const row of [[0.2, 0.55], [0.86, 0.85]]) {
    const places = [];
    for (let across = 1180; across <= 1504; across += 9) {
      const top = stepBetween(RAIL_TOP, across);
      places.push([across, top + (stepBetween(STRAKE_TOP, across) - top) * row[0] + (random() - 0.5) * 0.5]);
    }
    drawLine(pen, places.map((place) => { return [place[0], place[1] + 1.2]; }), 1.2, "rgba(12, 8, 9, 0.75)");
    drawLine(pen, places, 0.8, "rgba(112, 78, 66, " + row[1] + ")");
  }
  for (let across = 1182; across < 1502; across += 2.7) {
    if (random() < 0.8) {
      const top = stepBetween(RAIL_TOP, across);
      const down = top + (stepBetween(STRAKE_TOP, across) - top) * 0.8;
      pen.fillStyle = inkOf([120, 84, 70], 0.35 + random() * 0.5);
      pen.fillRect(across, down, 0.9, 0.9);
    }
  }
  // The slot: a rounded frame, its thickness in the dark, and the sky beyond.
  const slot = [[800, 420], [812, 402], [826, 388], [850, 380], [940, 376], [1050, 373], [1074, 377], [1078, 392], [1076, 414], [1040, 417], [900, 419]];
  drawLine(pen, near(slot.concat([slot[0]])), 2.4, "#43302b");
  fillShape(pen, near(slot), "#120c0d");
  fillShape(pen, near([[882, 386], [940, 382], [1042, 379], [1046, 408], [960, 411], [888, 412]]), "#a9b8bf");
  drawLine(pen, near([[812, 402], [826, 388], [850, 380], [940, 376], [1050, 373]]), 0.8, "#93705f");
  drawLine(pen, near([[830, 414], [866, 392], [884, 388]]), 1, "#4a5055");
}

// The bow: the frame that closes the bulwark, the flare behind it in shade, and the
// heavy stem down to the sand.
function paintStem(picture, scale, tile, random) {
  const { pen } = picture;
  const dark = steelOf(tile, { paint: [30, 23, 24], rust: [62, 36, 30], rusty: 0.3, top: 330, seams: 40, light: 1, haze: 0, seed: 81 });
  const flare = near([[1554, 292], [1538, 430], [1534, 466], [1520, 490], [1528, 520], [1524, 566], [1510, 606], [1484, 640], [1440, 684], [1410, 730], [1386, 780], [1350, 850], [1320, 908], [1276, 908], [1410, 500], [1436, 440]]);
  skinShape(picture, scale, tile, flare, 0.8, dark);
  drawLine(pen, near([[1552, 300], [1538, 430], [1534, 466], [1521, 488], [1528, 520], [1524, 566], [1511, 604], [1484, 640]]), 1, "rgba(124, 76, 62, 0.8)");
  drawLine(pen, near([[1534, 340], [1530, 400], [1537, 440]]), 0.8, "rgba(96, 72, 66, 0.7)");
  const stem = near([[1444, 498], [1406, 516], [1386, 580], [1340, 708], [1296, 830], [1264, 910], [1306, 912], [1340, 822], [1392, 690], [1438, 566]]);
  const bar = steelOf(tile, { paint: [54, 38, 36], rust: [92, 56, 44], rusty: 0.4, top: 394, seams: 30, light: 1.05, haze: 0, seed: 84 });
  skinShape(picture, scale, tile, stem, 0.9, (across, down) => {
    const colour = bar(across, down);
    const notch = noiseAt(tile, across * 1.4, down * 3.4 + across * 1.2);
    const light = 0.6 + 0.9 * smoothStep(0.4, 0.75, notch);
    return [colour[0] * light, colour[1] * light, colour[2] * light];
  });
  drawLine(pen, near([[1406, 516], [1386, 580], [1340, 708], [1296, 830], [1266, 906]]), 1, "rgba(134, 98, 84, 0.72)");
  const post = near([[1524, 316], [1536, 322], [1466, 452], [1444, 456]]);
  skinShape(picture, scale, tile, post, 0.6, steelOf(tile, { paint: [118, 82, 70], rust: [92, 54, 42], rusty: 0.5, top: 336, seams: 40, light: 1, haze: 0, seed: 87 }));
  for (let drip = 0; drip < 26; drip += 1) {
    // They keep to the flare, which narrows toward the sand.
    const down = 560 + random() * 200;
    const place = near([[1408 - (down - 560) * 0.32 + random() * (96 - (down - 560) * 0.28), down]])[0];
    drawLine(pen, [place, [place[0] - 1 - random() * 2, place[1] + 3 + random() * 7]], 0.5 + random() * 0.6, "rgba(74, 48, 42, 0.4)");
  }
}

// What is left of the cabin at the stern: an open box of orange plate on its side, its
// torn inner walls, and the tray it stood in.
function paintCabin(picture, scale, tile, random) {
  const { pen } = picture;
  const black = { paint: [32, 26, 30], rust: [74, 44, 36], rusty: 0.36, top: 312, seams: 9, light: 1, haze: 0, seed: 91 };
  skinShape(picture, scale, tile, near([[366, 270], [392, 264], [396, 252], [404, 254], [402, 304], [412, 306], [414, 324], [426, 322], [430, 336], [440, 334], [441, 362], [454, 378], [438, 402], [426, 424], [398, 436], [376, 488], [300, 520], [236, 530], [194, 520], [206, 486], [276, 462], [330, 420], [352, 410]]), 1.3, steelOf(tile, black));
  // Edges in it that still catch the light.
  for (const edge of [[[372, 284], [380, 340], [398, 392], [412, 420]], [[366, 330], [372, 384], [390, 424]], [[402, 304], [404, 360]], [[426, 324], [424, 372]], [[330, 424], [326, 516]], [[338, 420], [336, 512]], [[240, 512], [320, 486], [372, 470]]]) {
    drawLine(pen, near(edge), 0.7 + random() * 0.5, inkOf([104, 80, 74], 0.35 + random() * 0.4));
  }
  skinShape(picture, scale, tile, near([[284, 338], [298, 330], [296, 402], [272, 408]]), 0.5, steelOf(tile, { paint: [70, 74, 80], rust: [66, 52, 50], rusty: 0.3, top: 342, seams: 20, light: 1, haze: 0.1, seed: 95 }));
  // The bar that sticks out of it to the left.
  skinShape(picture, scale, tile, near([[212, 350], [262, 338], [292, 312], [294, 334], [264, 358], [218, 374]]), 0.7, steelOf(tile, Object.assign({}, black, { seed: 97 })));
  drawLine(pen, near([[214, 350], [262, 337], [292, 312]]), 0.8, "rgba(120, 92, 82, 0.8)");
  // The orange plate, streaked down its grain, with two bolts left in it.
  const plate = near([[286, 312], [326, 288], [368, 266], [358, 340], [349, 420], [316, 418], [281, 412]]);
  const orange = steelOf(tile, { paint: [174, 112, 80], rust: [112, 60, 42], rusty: 0.44, top: 322, seams: 40, light: 1.04, haze: 0, seed: 99 });
  skinShape(picture, scale, tile, plate, 0.8, (across, down) => {
    const colour = orange(across, down);
    const grain = noiseAt(tile, (across + (down - 302) * 0.13) * 5, down * 0.4 + 60);
    const light = 0.68 + 0.68 * grain;
    return [colour[0] * light, colour[1] * light, colour[2] * light];
  });
  drawLine(pen, near([[286, 314], [326, 290], [368, 268]]), 0.8, "rgba(214, 160, 118, 0.8)");
  drawLine(pen, near([[368, 270], [358, 340], [350, 418]]), 1, "rgba(48, 26, 20, 0.8)");
  for (const bolt of [[340, 322], [336, 350], [300, 326], [306, 400]]) {
    const place = near([bolt])[0];
    pen.fillStyle = "#2a1712";
    pen.fillRect(place[0], place[1], 1.5, 1.5);
  }
  skinShape(picture, scale, tile, near([[208, 438], [280, 410], [282, 444], [246, 462], [204, 480]]), 0.6, steelOf(tile, { paint: [170, 112, 76], rust: [104, 60, 42], rusty: 0.5, top: 368, seams: 12, light: 0.92, haze: 0, seed: 102 }));
  drawLine(pen, near([[204, 482], [246, 464], [282, 446], [330, 424]]), 1.2, "rgba(20, 13, 14, 0.85)");
  // Loose wires.
  for (const wire of [[[366, 330], [370, 380], [392, 416], [410, 424]], [[330, 424], [320, 470], [330, 520]], [[372, 300], [364, 360], [378, 400], [398, 428]]]) {
    hangCable(pen, near(wire), 0.8, "rgba(24, 17, 20, 0.9)");
  }
}

// Everything that is bolted to the plates or stands on deck.
function paintShipWorks(picture, scale, tile, random) {
  const { pen } = picture;
  // The mast stands behind the bulwark and shows through its slot.
  const mast = near([[950, 420], [962, 250], [982, 66]]);
  paintBulwark(picture, scale, tile, random);
  paintPole(pen, random, mast[0], near([[952, 380]])[0], 5.6, [110, 88, 80], 0.05);
  paintPole(pen, random, near([[956, 324]])[0], mast[1], 5.6, [104, 82, 76], 0);
  paintPole(pen, random, mast[1], mast[2], 4.4, [104, 82, 76], 0);
  paintPole(pen, random, near([[976, 212]])[0], near([[992, 46]])[0], 2.2, [74, 60, 60], 0);
  for (const peg of [[956, 134, 1000, 128, 5], [964, 96, 1002, 104, 5], [978, 40, 988, 62, 4], [990, 150, 996, 212, 13], [996, 164, 1004, 192, 12], [958, 200, 972, 204, 8]]) {
    drawLine(pen, near([[peg[0], peg[1]], [peg[2], peg[3]]]), peg[4] / 3.12, "#2b2326");
  }
  for (const seam of [[1284, 392, 1286, 526], [1366, 390, 1368, 470], [1200, 402, 1202, 516]]) {
    drawLine(pen, [[seam[0], seam[1]], [seam[2], seam[3]]], 1, "rgba(48, 38, 42, 0.7)");
  }
  paintStem(picture, scale, tile, random);
  paintBeam(picture, scale, tile, STRAKE_TOP, 1055, 1512, 13, 40);
  paintBeam(picture, scale, tile, RAIL_TOP, 1172, 1539, 7.5, 62);
  // The strake's shadow on the plates below it.
  drawLine(pen, alongLine(STRAKE_TOP, 1060, 1498, 14.4), 3, "rgba(18, 12, 16, 0.5)");
  // The porthole, the hawse hole and its chain with the shadow it throws.
  pen.fillStyle = "#3d3133";
  pen.beginPath();
  pen.ellipse(1170, 452, 6.4, 10, 0, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#171214";
  pen.beginPath();
  pen.ellipse(1171, 452, 3.6, 7, 0, 0, Math.PI * 2);
  pen.fill();
  drawLine(pen, [[1171, 462], [1172, 494]], 2.4, "rgba(40, 28, 28, 0.7)");
  pen.fillStyle = "#241a1b";
  pen.beginPath();
  pen.ellipse(1413, 434, 20, 18, 0, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = "#4b3a38";
  pen.lineWidth = 3;
  pen.stroke();
  drawLine(pen, [[1422, 446], [1440, 470], [1442, 500], [1432, 528]], 13, "rgba(24, 17, 18, 0.72)");
  const chain = [[1414, 430], [1417, 444], [1413, 458], [1408, 472], [1403, 486], [1398, 498], [1389, 509], [1378, 518]];
  for (let link = 0; link < chain.length; link += 1) {
    const place = chain[link];
    let turn = 0.35;
    let slim = 4;
    if (link % 2 === 1) {
      turn = 0.1;
      slim = 7;
    }
    pen.strokeStyle = "#4a2c1e";
    pen.lineWidth = 5;
    pen.beginPath();
    pen.ellipse(place[0], place[1], slim, 10, turn, 0, Math.PI * 2);
    pen.stroke();
    pen.strokeStyle = "#a3623a";
    pen.lineWidth = 2;
    pen.beginPath();
    pen.ellipse(place[0] - 1, place[1] - 1, slim, 10, turn, 2.2, 5.2);
    pen.stroke();
  }
  drawLine(pen, [[1342, 524], [1366, 502]], 19, "#4d3120");
  drawLine(pen, [[1340, 520], [1362, 499]], 8, "#a06c42");
  pen.fillStyle = "#231712";
  pen.beginPath();
  pen.ellipse(1340, 524, 6, 10, -0.8, 0, Math.PI * 2);
  pen.fill();
  // A strip of the hull that has sprung loose under the strake.
  drawLine(pen, near([[776, 512], [820, 526], [872, 556]]), 1.6, "#2a1f22");
  drawLine(pen, near([[776, 510], [820, 523], [870, 552]]), 0.6, "#a99a98");
  // The struts at the stern, one with a ring on it.
  for (const strut of [[[204, 556], [190, 640], [152, 812], 7.6], [[212, 560], [212, 690], [204, 806], 4.6]]) {
    const ends = near(strut.slice(0, 3));
    paintPole(pen, random, ends[0], ends[1], strut[3], [74, 48, 42], 0);
    paintPole(pen, random, ends[1], ends[2], strut[3] * 0.94, [74, 48, 42], 0);
  }
  const ring = near([[211, 700]])[0];
  pen.strokeStyle = "#241a1b";
  pen.lineWidth = 2.2;
  pen.beginPath();
  pen.ellipse(ring[0], ring[1], 3, 7.6, 0, 0, Math.PI * 2);
  pen.stroke();
  // The davits, their pale caps and the wires that hang from them.
  for (const post of [[98, 384, 112, 446, 15], [120, 424, 84, 604, 20], [192, 378, 168, 578, 25], [128, 326, 184, 440, 9], [146, 322, 192, 400, 9]]) {
    const ends = near([[post[0], post[1]], [post[2], post[3]]]);
    paintPole(pen, random, ends[1], ends[0], post[4] / 3.12, [78, 66, 66], 0.03);
  }
  for (const cap of [[96, 380, 15], [122, 428, 12], [136, 322, 18], [192, 378, 18]]) {
    const place = near([[cap[0], cap[1]]])[0];
    const size = cap[2] / 3.12;
    fillShape(pen, [[place[0] - size, place[1] + size * 0.4], [place[0] - size * 0.8, place[1] - size * 0.5], [place[0], place[1] - size * 0.8], [place[0] + size, place[1] - size * 0.2], [place[0] + size * 0.8, place[1] + size * 0.6]], "#8a817c");
    fillShape(pen, [[place[0] - size, place[1] + size * 0.4], [place[0] + size * 0.8, place[1] + size * 0.6], [place[0] + size * 0.4, place[1] + size * 1.3], [place[0] - size * 0.6, place[1] + size * 1.1]], "#302729");
  }
  for (const wire of [[[126, 340], [122, 390], [146, 430], [176, 418]], [[132, 440], [140, 490], [168, 510]], [[104, 400], [120, 470], [160, 500]]]) {
    hangCable(pen, near(wire), 0.9, "rgba(40, 33, 37, 0.9)");
  }
  paintCabin(picture, scale, tile, random);
  // A lamp and scraps along the strake.
  for (const scrap of [[238, 520, 34, 14], [320, 506, 20, 9], [404, 474, 26, 10]]) {
    fillShape(pen, near([[scrap[0], scrap[1] + scrap[3]], [scrap[0] + 4, scrap[1]], [scrap[0] + scrap[2] * 0.8, scrap[1] - 3], [scrap[0] + scrap[2], scrap[1] + scrap[3]]]), "#2a2022");
  }
  // The bow post, and the cables that hang between them all.
  const post = near([[1482, 292], [1504, 172]]);
  paintPole(pen, random, post[0], post[1], 4.4, [92, 62, 56], 0);
  for (const cable of [[[968, 110], [860, 196], [740, 252], [560, 286], [402, 284]], [[966, 118], [880, 212], [740, 276], [570, 306], [400, 292]], [[992, 48], [1030, 150], [1100, 240], [1200, 306]], [[1360, 298], [1430, 262], [1492, 206]], [[214, 356], [150, 370], [96, 372]]]) {
    hangCable(pen, near(cable), 1.25, "#39313a");
  }
  // Weeds that have taken root in the dirt on the rail.
  for (const weed of [[1128, 324, 9], [1100, 332, 5], [1150, 322, 5], [1036, 410, 10], [1050, 404, 7], [430, 384, 6], [990, 336, 4]]) {
    const place = near([[weed[0], weed[1]]])[0];
    paintTuft(pen, random, place[0], place[1], weed[2] * 0.7, [120, 104, 66], 0.8);
  }
}

/* ------------------------------------------------------------------ */
/* The ship in its dunes                                                */
/* ------------------------------------------------------------------ */

// The ship lying in the dunes, with the rocks at the point on the left.
export function paintBeachedShip(random, scale, tile) {
  const picture = openPicture(500, 230, 2800, 620, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  const sand = { lit: [188, 134, 98], shade: [78, 56, 42], green: 0.3, haze: 0.04, clear: 0, seed: 8 };
  // The dunes behind.
  paintDune(picture, scale, tile, [[540, 545], [620, 512], [690, 488], [760, 482], [860, 484], [950, 474], [1010, 458], [1036, 440], [1056, 436], [1100, 470], [1300, 474], [1470, 474]], 560, sand);
  // High enough at the bow that no sea shows under the far meadow.
  paintDune(picture, scale, tile, [[1440, 482], [1500, 477], [1560, 471], [1620, 478], [1700, 482], [1800, 470], [1900, 452], [2050, 464], [2200, 458], [2350, 470], [2550, 444], [2800, 436]], 560, Object.assign({}, sand, { seed: 131 }));
  paintStack(picture, scale, tile, random, [1524, 460, 1640, 496], 4, [206, 156, 118], 0.94);
  paintStack(picture, scale, tile, random, [1600, 470, 1760, 506], 4, [190, 140, 104], 0.86);
  paintStack(picture, scale, tile, random, [1800, 452, 2060, 500], 5, [190, 140, 104], 0.9);
  paintStack(picture, scale, tile, random, [2200, 436, 2700, 496], 6, [184, 136, 102], 0.84);
  // Shadow under the bow.
  pen.save();
  pen.translate(1520, 526);
  pen.scale(1, 0.4);
  const gloom = pen.createRadialGradient(0, 0, 20, 0, 0, 150);
  gloom.addColorStop(0, "rgba(28, 20, 20, 0.82)");
  gloom.addColorStop(0.55, "rgba(28, 20, 20, 0.56)");
  gloom.addColorStop(1, "rgba(28, 20, 20, 0)");
  pen.fillStyle = gloom;
  pen.fillRect(-150, -150, 300, 300);
  pen.restore();
  paintPlates(picture, scale, tile);
  paintShipWorks(picture, scale, tile, random);
  // Sand drifted against it, and two more dunes in front.
  const drift = { lit: [196, 138, 100], shade: [84, 59, 44], green: 0.42, haze: 0, clear: 0, seed: 19 };
  paintDune(picture, scale, tile, DRIFT_CREST, 580, Object.assign({}, drift, { peak: [1058, 446] }));
  paintDune(picture, scale, tile, [[610, 556], [700, 542], [790, 530], [880, 512], [960, 508], [1040, 522], [1110, 517], [1190, 531], [1280, 526], [1390, 541], [1500, 534], [1620, 541], [1780, 531], [2000, 528], [2300, 520], [2800, 522]], 620, Object.assign({}, drift, { seed: 47, green: 0.6 }));
  // The point: broken sandstone running out into the creek.
  const ledges = [
    [656, 458, 738, 506, 4, 0.94], [716, 470, 780, 508, 4, 0.8], [572, 474, 708, 520, 4, 1], [524, 506, 640, 531, 2, 0.8], [670, 494, 748, 526, 3, 0.94], [708, 502, 806, 541, 3, 0.96], [596, 528, 672, 547, 2, 0.66], [636, 540, 720, 561, 2, 0.7], [800, 526, 846, 541, 2, 0.8],
  ];
  for (const ledge of ledges) {
    paintStack(picture, scale, tile, random, ledge.slice(0, 4), ledge[4], [202, 154, 122], ledge[5]);
  }
  for (let tuft = 0; tuft < 1250; tuft += 1) {
    const across = 660 + Math.pow(random(), 1.2) * 2100;
    const down = 498 + random() * 72;
    // Nothing grows on the ship's plates.
    if (across > 950 && down < stepBetween(DRIFT_CREST, across) + 1) {
      continue;
    }
    // It grows in patches, and along the ship's foot.
    let patch = noiseAt(tile, across * 0.32, down * 0.9 + 80);
    if (across > 1090 && across < 1460 && Math.abs(down - stepBetween(HULL_FOOT, across)) < 6) {
      patch += 0.2;
    }
    if (patch > 0.54) {
      const kind = Math.min(2, Math.floor(random() * 2.5));
      paintTuft(pen, random, across, down, 3 + random() * 6, SCRUB_COLOURS[kind], 0.75 + random() * 0.5);
    }
  }
  for (const bush of [[1432, 530, 40, 21], [1404, 533, 34, 17], [1368, 536, 28, 13], [1274, 529, 32, 15], [1186, 523, 34, 16], [1120, 512, 30, 13], [712, 494, 26, 14], [736, 498, 22, 11]]) {
    paintBush(pen, random, bush[0], bush[1], bush[2], bush[3], [118, 118, 66], 0.9, 0);
    paintTuft(pen, random, bush[0] + bush[2] * 0.3, bush[1] + 2, bush[3] * 0.6, [112, 104, 62], 0.9);
  }
  return finishPicture(picture, 0, "152, 158, 158");
}

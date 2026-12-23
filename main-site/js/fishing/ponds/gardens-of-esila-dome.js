// Fishing: the great dome of ribs over the Gardens of Esila, under its curtains of vines,
// with the white wall and the tall lit door in it (see ponds/gardens-of-esila.js).
//
// Everything is in the places of the drawing described in gardens-of-esila-sky.js.

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, finishPicture, openPicture } from "../scene-paintings.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { addPad, addStrand, addVineRope, shadesOf } from "./gardens-of-esila-plants.js";
import { RING } from "./gardens-of-esila-sky.js";
import { addGlow, paintArea } from "./sunken-lair-things.js";

// The dome as a ball: its middle, its size, and how far it leans back, as we look up at it.
const BALL = { across: 1291, down: 565, size: 236, lean: 0.24 };

// Which way the ribs run down from the top (radians from straight ahead).
const RIBS = [-1.52, -1.03, -0.57, -0.12, 0.34, 0.8, 1.26];

const TEAL = [150, 236, 226];

// A place on the dome: `drop` from its top and `turn` from straight ahead (radians). Returns
// where it is in the drawing, and how near to us (over 0 on the front).
function domePlace(drop, turn) {
  const aside = Math.sin(drop) * Math.sin(turn);
  const high = Math.cos(drop);
  const near = Math.sin(drop) * Math.cos(turn);
  const up = high * Math.cos(BALL.lean) + near * Math.sin(BALL.lean);
  return [BALL.across + aside * BALL.size, BALL.down - up * BALL.size, near * Math.cos(BALL.lean) - high * Math.sin(BALL.lean)];
}

// The way down one rib, from `from` to `to` (radians from the top).
function ribPath(turn, from, to) {
  const points = [];
  for (let step = 0; step <= 16; step += 1) {
    points.push(domePlace(from + ((to - from) * step) / 16, turn));
  }
  return points;
}

// The pointed arch between two ribs: up from the first at `low`, over at `high`, and down.
function archPath(first, second, low, high) {
  const points = [];
  for (let step = 0; step <= 18; step += 1) {
    const share = step / 18;
    const rise = Math.pow(Math.sin(share * Math.PI), 0.62);
    points.push(domePlace(low + (high - low) * rise, first + (second - first) * share));
  }
  return points;
}

/* ------------------------------------------------------------------ */
/* What stands inside                                                   */
/* ------------------------------------------------------------------ */

// Goes along a closed outline in soft curves.
function traceSoftly(pen, points) {
  pen.beginPath();
  const last = points[points.length - 1];
  pen.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
  for (let index = 0; index < points.length; index += 1) {
    const here = points[index];
    const next = points[(index + 1) % points.length];
    pen.quadraticCurveTo(here[0], here[1], (here[0] + next[0]) / 2, (here[1] + next[1]) / 2);
  }
  pen.closePath();
}

// The white wall that sweeps up on the right round a wide opening.
const WALL = [[1276, 528], [1280, 528], [1284, 590], [1300, 632], [1336, 650], [1426, 650], [1474, 632], [1494, 590], [1496, 520], [1474, 446], [1466, 432], [1474, 430], [1510, 470], [1524, 540], [1518, 610], [1508, 690], [1430, 704], [1350, 720], [1296, 742], [1288, 742], [1280, 660], [1268, 560]];
// The opening in it.
const OPENING = [[1282, 540], [1288, 596], [1304, 630], [1338, 647], [1424, 647], [1470, 630], [1490, 590], [1493, 522], [1472, 446], [1440, 420], [1330, 420], [1284, 500]];

// The light air inside the dome, brightest under the ring.
function addInside(picture, tile, step) {
  paintArea(picture, { left: 1050, top: 324, right: 1532, bottom: 742 }, step, (across, down) => {
    const aside = (across - BALL.across) / BALL.size;
    const over = Math.min(0, (down - BALL.down) / BALL.size);
    const away = Math.sqrt(aside * aside + over * over);
    const glare = Math.exp(-Math.pow(Math.hypot(across - 1230, down - 400) / 170, 2));
    const depth = smoothStep(520, 700, down);
    let colour = blend([232, 236, 220], [128, 118, 116], depth);
    colour = blend(colour, [255, 252, 236], 0.9 * glare);
    colour = blend(colour, [126, 114, 88], 0.2 * smoothStep(0.5, 0.75, noiseAt(tile, across * 1.4, down * 0.5)) * (1 - glare));
    return [colour[0], colour[1], colour[2], 235 * smoothStep(1, 0.98, away) * (0.62 + 0.38 * depth)];
  });
}

// The white wall, stained, with a fine drawing cut into it and lines of teal light.
function addWall(picture, tile, step) {
  const { pen } = picture;
  pen.save();
  traceSoftly(pen, OPENING);
  pen.clip();
  // The back of the hall, in shade above and lit from its floor.
  paintArea(picture, { left: 1280, top: 420, right: 1500, bottom: 650 }, step, (across, down) => {
    const lit = smoothStep(500, 610, down) * 0.72 - 0.4 * smoothStep(1420, 1492, across) + (noiseAt(tile, across * 0.8, down * 0.9) - 0.5) * 0.36 + 0.16;
    let colour = blend([46, 32, 26], [190, 170, 180], Math.min(1, Math.max(0, lit)));
    // The sky shows through the ribs over it.
    colour = blend(colour, [226, 228, 214], 0.92 * smoothStep(530, 478, down + (noiseAt(tile, across * 1.2, 40) - 0.5) * 40));
    return [colour[0], colour[1], colour[2], 235];
  });
  pen.strokeStyle = "rgba(214, 204, 210, 0.16)";
  pen.lineWidth = 0.9;
  for (let arc = 0; arc < 7; arc += 1) {
    pen.beginPath();
    pen.ellipse(1400 + arc * 6, 690, 46 + arc * 15, 96 + arc * 17, 0, -2.7, -0.5);
    pen.stroke();
  }
  for (let layer = 0; layer < 5; layer += 1) {
    drawLine(pen, [[1296, 644 - layer * 3], [1480, 642 - layer * 3]], 4, inkOf(TEAL, 0.24 - layer * 0.04));
  }
  drawLine(pen, [[1310, 645], [1470, 645]], 1.8, inkOf([226, 255, 250], 0.95));
  for (const post of [[1304, 570, 632], [1421, 612, 646], [1446, 600, 640]]) {
    for (let bead = post[1]; bead < post[2]; bead += 4) {
      pen.fillStyle = inkOf(TEAL, 0.8);
      pen.fillRect(post[0] + (bead - post[1]) * 0.08, bead, 1.6, 2.6);
    }
  }
  pen.restore();
  pen.save();
  traceSoftly(pen, WALL);
  pen.clip();
  paintArea(picture, { left: 1264, top: 426, right: 1530, bottom: 744 }, step, (across, down) => {
    let lit = 0.62 + 0.22 * smoothStep(720, 640, down) - 0.36 * smoothStep(1440, 1530, across) + (noiseAt(tile, across * 0.7 + 30, down * 0.8) - 0.5) * 0.3;
    // Dirt runs down it in streaks.
    lit -= 0.34 * smoothStep(0.56, 0.8, noiseAt(tile, across * 1.8 + 9, down * 0.24 + 100));
    const colour = blend([88, 62, 74], [226, 206, 212], Math.min(1, Math.max(0, lit)));
    return [colour[0], colour[1], colour[2], 255];
  });
  // Cracks, and the seams between its panels.
  for (let seam = 0; seam < 7; seam += 1) {
    const across = 1302 + seam * 32;
    drawLine(pen, [[across, 742], [across + 12, 690], [across + 30, 640]], 0.8, "rgba(84, 58, 72, 0.5)");
  }
  pen.restore();
  // The light along the opening's lower edge.
  drawLine(pen, [[1296, 622], [1312, 639], [1338, 648], [1424, 648], [1462, 638], [1482, 612]], 1.5, "rgba(244, 232, 238, 0.7)");
  for (const lamp of [[1315, 651, 5], [1322, 642, 2.4], [1497, 474, 2], [1498, 486, 1.6]]) {
    addGlow(pen, lamp[0], lamp[1], lamp[2] * 3.4, [190, 255, 240], 0.7);
    pen.fillStyle = "rgb(236, 255, 248)";
    pen.beginPath();
    pen.arc(lamp[0], lamp[1], lamp[2], 0, Math.PI * 2);
    pen.fill();
  }
}

// The tall door: two lit posts with the sky between them, and a ring on top.
function addDoor(pen, random) {
  // White fins beside it.
  for (const fin of [[[1170, 700], [1169, 572], [1181, 584], [1184, 700]], [[1262, 700], [1266, 548], [1280, 528], [1290, 700]]]) {
    pen.fillStyle = "rgb(196, 178, 190)";
    pen.beginPath();
    for (const point of fin) {
      pen.lineTo(point[0], point[1]);
    }
    pen.fill();
  }
  const light = pen.createLinearGradient(0, 540, 0, 700);
  light.addColorStop(0, "rgba(232, 232, 224, 0.95)");
  light.addColorStop(0.55, "rgba(184, 196, 232, 0.95)");
  light.addColorStop(1, "rgba(206, 180, 164, 0.95)");
  pen.fillStyle = light;
  pen.fillRect(1206, 548, 50, 152);
  // The glint of something gold beyond it.
  for (let step = 0; step < 6; step += 1) {
    drawLine(pen, [[1210 + step, 690 - step * 7], [1250 - step, 690 - step * 7]], 3, inkOf([176, 138, 122], 0.7 - step * 0.08));
  }
  // The posts: slim pale stone with a thin line of cool light that comes and goes.
  for (const post of [[1199, 1207], [1253, 1261]]) {
    pen.fillStyle = "rgb(82, 72, 88)";
    pen.fillRect(post[0] - 1, 544, post[1] - post[0] + 3, 158);
    const stone = pen.createLinearGradient(post[0], 0, post[1], 0);
    stone.addColorStop(0, "rgb(206, 192, 206)");
    stone.addColorStop(1, "rgb(142, 126, 146)");
    pen.fillStyle = stone;
    pen.fillRect(post[0], 545, post[1] - post[0], 156);
    for (let down = 552; down < 696; down += 4 + random() * 12) {
      const long = 3 + random() * 14;
      drawLine(pen, [[post[0] + 4, down], [post[0] + 4, Math.min(698, down + long)]], 1.5, inkOf([168, 220, 216], 0.25 + random() * 0.45));
      down += long;
    }
  }
  // The ring: a dark band, set with fine white lights.
  for (const [size, wide, colour] of [[31, 10, "rgb(74, 90, 104)"], [31, 5, "rgb(52, 60, 76)"], [26.4, 1.3, "rgb(206, 226, 228)"], [35.6, 1.1, "rgb(170, 184, 192)"]]) {
    pen.beginPath();
    pen.arc(1230, 528, size, 0, Math.PI * 2);
    pen.lineWidth = wide;
    pen.strokeStyle = colour;
    pen.stroke();
  }
  for (let lamp = 0; lamp < 46; lamp += 1) {
    const turn = random() * Math.PI * 2;
    const away = 28.6 + random() * 5;
    pen.fillStyle = inkOf([240, 250, 250], 0.3 + random() * 0.7);
    pen.fillRect(1230 + Math.cos(turn) * away - 0.6, 528 + Math.sin(turn) * away - 0.6, 1.2, 1.2);
  }
  addGlow(pen, 1230, 528, 44, [214, 236, 236], 0.16);
}

/* ------------------------------------------------------------------ */
/* Ribs and vines                                                       */
/* ------------------------------------------------------------------ */

// How near a place is to the glare, 0 to 1: leaves there have the light in them.
function glareAt(across, down) {
  return Math.exp(-Math.pow(Math.hypot(across - RING[0] - 30, down - RING[1] - 50) / 190, 2));
}

// The ribs, their arches and the vines on them. The far side of the dome is thin and pale
// with the light coming through it; the near one is thick and dark.
function addRibs(pen, random, isFar, count) {
  let inks = shadesOf([26, 17, 13], [138, 100, 48], 1);
  let thick = 16;
  let turned = 0;
  if (isFar) {
    inks = shadesOf([122, 104, 62], [206, 184, 118], 0.9);
    thick = 8;
    turned = Math.PI;
  }
  // How light the leaves are at a place.
  function litNear(points) {
    return (share) => {
      const point = points[Math.min(points.length - 1, Math.floor(share * points.length))];
      return 0.13 + 0.3 * glareAt(point[0], point[1]) + 0.16 * smoothStep(420, 330, point[1]);
    };
  }
  for (let index = 0; index < RIBS.length; index += 1) {
    const points = ribPath(RIBS[index] + turned, 0.04, 1.62);
    if (!isFar) {
      // The bare rib shows under them here and there.
      drawLine(pen, points, 13, "rgb(42, 28, 20)");
      drawLine(pen, points, 2, "rgba(110, 84, 62, 0.6)");
    }
    addVineRope(pen, random, points, thick * (1 + random() * 0.35), 3.4, inks, litNear(points), 1.25 * count);
    if (index + 1 < RIBS.length) {
      for (const [low, high, share] of [[1.0, 0.36, 1], [1.5, 0.98, 0.8]]) {
        const arch = archPath(RIBS[index] + turned, RIBS[index + 1] + turned, low, high + random() * 0.05);
        if (!isFar) {
          drawLine(pen, arch, 8, "rgb(46, 31, 22)");
        }
        addVineRope(pen, random, arch, thick * 0.8 * share * (0.75 + random() * 0.6), 3.2, inks, litNear(arch), 1.05 * count);
      }
    }
  }
}

// Curtains of vines that hang from the ribs and arches inside and out, in uneven bunches.
function addCurtains(pen, random, tile, count) {
  const inks = shadesOf([28, 18, 14], [146, 106, 50], 1);
  const strands = Math.round(1300 * count);
  for (let strand = 0; strand < strands; strand += 1) {
    const turn = -1.5 + random() * 3;
    const near = Math.min(...RIBS.map((rib) => {
      return Math.abs(rib - turn);
    }));
    // They bunch under the ribs, and leave the middle of each arch open.
    const bunch = noiseAt(tile, turn * 60 + 90, 30);
    if (random() > smoothStep(0.24, 0.02, near) * 0.8 + smoothStep(0.46, 0.68, bunch) * 0.9) {
      continue;
    }
    const place = domePlace(1.08 + random() * 0.4, turn);
    let long = 12 + Math.pow(random(), 2.6) * 270 * (0.4 + bunch);
    // Clear of the door, so that it can be seen.
    if (place[0] > 1190 && place[0] < 1268) {
      // A few cross its posts.
      if (random() > 0.05) {
        long = Math.min(long, 494 - place[1] + random() * 26);
      }
    }
    long = Math.min(long, 700 - place[1]);
    if (long < 6) {
      continue;
    }
    const glare = glareAt(place[0], place[1]);
    const lit = 0.1 + random() * 0.4 + 0.24 * glare;
    addStrand(pen, random, place[0], place[1], long, 3.1, inks, (share) => {
      return lit + 0.12 * share;
    });
  }
}

// The white horn of the wall that sweeps up round the right of the opening, before the vines.
function addHorn(picture, tile, step) {
  const { pen } = picture;
  pen.save();
  traceSoftly(pen, [[1462, 640], [1482, 604], [1493, 556], [1492, 506], [1480, 462], [1468, 436], [1492, 456], [1512, 494], [1524, 546], [1526, 610], [1522, 700], [1470, 700]]);
  pen.clip();
  paintArea(picture, { left: 1456, top: 430, right: 1532, bottom: 704 }, step, (across, down) => {
    const inner = 1478 + 16 * Math.sin(smoothStep(436, 640, down) * Math.PI);
    let lit = 0.78 - 0.5 * smoothStep(inner, inner + 44, across) + (noiseAt(tile, across * 0.9 + 30, down * 0.8) - 0.5) * 0.3;
    lit -= 0.34 * smoothStep(0.56, 0.8, noiseAt(tile, across * 1.8 + 9, down * 0.24 + 100));
    const colour = blend([88, 62, 74], [222, 202, 210], Math.min(1, Math.max(0, lit)));
    return [colour[0], colour[1], colour[2], 255 * smoothStep(704, 650, down)];
  });
  pen.restore();
}

// The upper edge of the opening, which is lost in leaves.
const OPENING_TOP = [[1286, 540], [1290, 500], [1306, 462], [1334, 436], [1370, 424], [1420, 422], [1452, 432], [1474, 456], [1490, 510]];

// Heavy clumps of leaves that break up the opening's upper and right edge, and what hangs from
// them: where each is, how far it reaches, how thick it is, and how far its vines hang.
const CLUMPS = [
  [1296, 486, 30, 40, 74], [1336, 442, 42, 26, 130], [1376, 432, 24, 34, 60], [1412, 428, 45, 32, 168], [1452, 446, 25, 40, 84], [1482, 488, 24, 46, 150], [1488, 560, 14, 34, 60],
];
const CLUMP_LEAVES = { shade: [26, 17, 13], light: [120, 88, 40] };

// Thick masses of vines that hang in front of the opening in the wall and beside the door.
function addMasses(pen, random, tile, count) {
  const inks = shadesOf(CLUMP_LEAVES.shade, [140, 100, 46], 1);
  addVineRope(pen, random, OPENING_TOP, 13, 3.4, inks, () => {
    return 0.26;
  }, 1.5 * count);
  const rows = [[1066, 1130, 540, 120], [1110, 1160, 520, 160], [1160, 1192, 470, 120]];
  for (const [across, down, half, tall, long] of CLUMPS) {
    addPad(pen, random, { across, down, half: half * 1.2, tall: tall * 0.8 }, { colours: CLUMP_LEAVES, size: 3.4, count });
    rows.push([across - half, across + half * 0.9, down, long]);
  }
  for (const [from, to, top, long] of rows) {
    const strands = (to - from) * 1.5 * count;
    for (let strand = 0; strand < strands; strand += 1) {
      const across = from + random() * (to - from);
      const ragged = noiseAt(tile, across * 3.4, 200 + top);
      const lit = 0.06 + random() * 0.34;
      const hang = Math.min(642 - top, long * (0.12 + 1.25 * Math.pow(ragged, 1.5)) * (0.6 + 0.6 * random()));
      addStrand(pen, random, across, top + (random() - 0.5) * 34, hang, 3.3, inks, (share) => {
        return lit + 0.1 * share;
      });
    }
  }
}

// The dome, seen from below with the ring behind it. `scale` is how many canvas points one of
// the drawing's is, `step` how coarse its soft colours are, and `count` how many leaves it has
// (1 at the most).
export function paintDome(random, tile, scale, step, count) {
  const picture = openPicture(1030, 300, 1552, 760, scale);
  const { pen } = picture;
  addInside(picture, tile, step);
  addRibs(pen, random, true, count);
  addDoor(pen, random);
  addWall(picture, tile, step);
  addCurtains(pen, random, tile, count);
  addMasses(pen, random, tile, count);
  addRibs(pen, random, false, count);
  addHorn(picture, tile, step);
  // A mat of leaves over the crown and the edge.
  const rim = [];
  for (let rimPlace = 0; rimPlace <= 40; rimPlace += 1) {
    const turn = Math.PI * (1.02 + (0.96 * rimPlace) / 40);
    rim.push([BALL.across + Math.cos(turn) * BALL.size, BALL.down + Math.sin(turn) * BALL.size]);
  }
  addVineRope(pen, random, rim, 12, 3.4, shadesOf([48, 30, 26], [196, 144, 84], 1), (share) => {
    return 0.34 + 0.6 * Math.exp(-Math.pow((share - 0.34) / 0.26, 2));
  }, 1.4 * count);
  // Down on the left it goes on straight.
  const side = [[1056, 556], [1054, 600], [1058, 650], [1066, 690]];
  addVineRope(pen, random, side, 9, 3.4, shadesOf([34, 22, 19], [150, 106, 54], 1), () => {
    return 0.4;
  }, 1.2 * count);
  // The glare comes over its upper left edge.
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  const glare = pen.createRadialGradient(RING[0] + 8, RING[1] + 40, 30, RING[0] - 10, RING[1] + 40, 250);
  glare.addColorStop(0, "rgba(255, 248, 244, 0.72)");
  glare.addColorStop(0.3, "rgba(250, 234, 226, 0.2)");
  glare.addColorStop(0.7, "rgba(214, 196, 184, 0.03)");
  glare.addColorStop(1, "rgba(190, 170, 170, 0)");
  pen.fillStyle = glare;
  pen.fillRect(1030, 300, 530, 470);
  pen.restore();
  return finishPicture(picture, 0, "150, 130, 116");
}

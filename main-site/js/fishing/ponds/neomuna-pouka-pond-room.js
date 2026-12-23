// Fishing: the room round the Pouka Pond (see ponds/neomuna-pouka-pond.js): the tall lilac
// panel that the waterfall comes out of, the amber alcoves, the painted ceiling, the side
// walls, the grooved ledges behind the water and the two great lamps.
//
// The panel, walls and ceiling are painted on canvases and hung on flat sheets at their
// true places; what stands out from them is solid. Metres throughout, but for the panel,
// which is painted in the points of a drawing of the real one.

import { drawLine, openPicture, textureFrom, makeShownMaterial } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { TILE_SIZE, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { addBox, addRun, addSheet, addTurned, blend, dimmed, geometryOf, inkOf, lightInRoom, makePile, noLight, smoothPath } from "./neomuna-pouka-pond-shapes.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The room: its back and side walls, its painted ceiling and how wide that is.
export const ROOM = { backZ: -27.2, frontZ: 2, sideX: 16, top: 10, ceilingX: 10.2 };
// The panel: its front, half its width, its foot and its top.
export const PANEL = { z: -26.4, halfWide: 7, foot: 1.75, top: 9.75 };
// The panel's drawing: how wide and tall it is, and the middle of its pills.
const DRAWING = { wide: 1305, tall: 865, middle: 652 };
// The pills down the panel: how far down each is, and half its width and height.
const PILLS = [
  { down: 130, wide: 152, tall: 60, isPlain: true }, { down: 418, wide: 158, tall: 66 }, { down: 672, wide: 163, tall: 69 },
];

const LINE_DARK = [58, 54, 68];
const AMBER_LIT = [132, 102, 78];
const AMBER_DEEP = [70, 57, 54];
const SOFFIT = [40, 49, 50];
const STRIP_LIGHT = [255, 236, 196];
export const LEDGE_TOP = 1.62;
// The pots of the two trees on the ledges: the middle of each and how wide it is.
export const TREE_POTS = [{ x: -11.1, z: -24.7, radius: 1.86 }, { x: 11.6, z: -24.9, radius: 2.06 }];

// How high up the wall a place in the panel's drawing is, and how far across.
function panelPlace(across, down) {
  return [((across - DRAWING.middle) / DRAWING.wide) * PANEL.halfWide * 2, PANEL.top - (down / DRAWING.tall) * (PANEL.top - PANEL.foot)];
}

// How high up the middle of the pill is that the waterfall comes out of.
export const SPOUT_HEIGHT = panelPlace(0, PILLS[1].down + 4)[1];

/* ------------------------------------------------------------------ */
/* Dirt                                                                 */
/* ------------------------------------------------------------------ */

// Lays grime over what is painted in `box`, in soft blotches with fine grain in them:
// `strength` of black where the noise is low. It comes in little pictures drawn large.
export function layGrime(pen, tile, box, strength, size, offset) {
  const canvas = document.createElement("canvas");
  canvas.width = TILE_SIZE;
  canvas.height = TILE_SIZE;
  const small = canvas.getContext("2d");
  const image = small.createImageData(TILE_SIZE, TILE_SIZE);
  for (let index = 0; index < tile.length; index += 1) {
    const across = index % TILE_SIZE;
    const down = Math.floor(index / TILE_SIZE);
    const broad = noiseAt(tile, across * 0.5 + offset, down * 0.5 + offset * 2);
    const level = broad * 0.62 + tile[index] * 0.38;
    image.data[index * 4] = 26;
    image.data[index * 4 + 1] = 20;
    image.data[index * 4 + 2] = 30;
    image.data[index * 4 + 3] = 255 * strength * smoothStep(0.62, 0.2, level);
  }
  small.putImageData(image, 0, 0);
  for (let down = box[1]; down < box[3]; down += size) {
    for (let across = box[0]; across < box[2]; across += size) {
      const wide = Math.min(size, box[2] - across);
      const tall = Math.min(size, box[3] - down);
      pen.drawImage(canvas, 0, 0, (TILE_SIZE * wide) / size, (TILE_SIZE * tall) / size, across, down, wide, tall);
    }
  }
}

// Thin runs of damp or dust down a wall from a level line, each fading out.
function layRuns(pen, random, box, count, wide, colour, strength) {
  for (let run = 0; run < count; run += 1) {
    const across = box[0] + random() * (box[2] - box[0]);
    const long = (box[3] - box[1]) * (0.15 + random() * random() * 0.85);
    const shade = pen.createLinearGradient(0, box[1], 0, box[1] + long);
    shade.addColorStop(0, inkOf(colour, strength * (0.4 + random() * 0.6)));
    shade.addColorStop(1, inkOf(colour, 0));
    pen.fillStyle = shade;
    pen.fillRect(across, box[1], wide * (0.3 + random()), long);
  }
}

/* ------------------------------------------------------------------ */
/* The panel                                                            */
/* ------------------------------------------------------------------ */

// Traces a flat pill: a rectangle with round ends, and little steps where they join.
function tracePill(pen, across, down, wide, tall) {
  pen.beginPath();
  pen.moveTo(across - wide + tall, down - tall);
  pen.lineTo(across + wide - tall, down - tall);
  pen.arc(across + wide - tall, down, tall, -Math.PI / 2, Math.PI / 2);
  pen.lineTo(across - wide + tall, down + tall);
  pen.arc(across - wide + tall, down, tall, Math.PI / 2, Math.PI * 1.5);
  pen.closePath();
}

// Rubs a groove round a pill: dark on its upper side, with a lit lip under it.
function cutPill(pen, across, down, wide, tall, width) {
  tracePill(pen, across, down + width * 0.55, wide, tall);
  pen.lineWidth = width;
  pen.strokeStyle = "rgba(226, 214, 232, 0.55)";
  pen.stroke();
  tracePill(pen, across, down, wide, tall);
  pen.strokeStyle = "rgba(52, 47, 62, 0.85)";
  pen.stroke();
}

// One pill: grooves round it, a pale border cut in zigzags, and its dark inside.
function paintPill(pen, random, pill) {
  const across = DRAWING.middle;
  const { down, wide, tall } = pill;
  const shade = pen.createLinearGradient(0, down - tall, 0, down + tall);
  shade.addColorStop(0, "rgb(74, 69, 84)");
  shade.addColorStop(1, "rgb(128, 117, 134)");
  tracePill(pen, across, down, wide, tall);
  pen.fillStyle = shade;
  pen.fill();
  cutPill(pen, across, down, wide, tall, 3.4);
  cutPill(pen, across, down, wide - 9, tall - 9, 2.6);
  if (pill.isPlain) {
    // The top one is only a hollow, with a sill across it.
    const hollow = pen.createLinearGradient(0, down - tall, 0, down + tall);
    hollow.addColorStop(0, "rgb(44, 43, 54)");
    hollow.addColorStop(0.62, "rgb(70, 66, 80)");
    hollow.addColorStop(0.66, "rgb(120, 111, 128)");
    hollow.addColorStop(1, "rgb(84, 79, 94)");
    tracePill(pen, across, down, wide - 16, tall - 16);
    pen.fillStyle = hollow;
    pen.fill();
    return;
  }
  tracePill(pen, across, down, wide - 17, tall - 17);
  pen.fillStyle = "rgb(196, 185, 202)";
  pen.fill();
  // The zigzags: little dark triangles all round the border, no two quite alike.
  pen.save();
  tracePill(pen, across, down, wide - 17, tall - 17);
  pen.clip();
  const half = tall - 17;
  const straight = wide - 17 - half;
  const round = straight * 4 + Math.PI * 2 * half;
  const teeth = 54;
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    let along = (tooth / teeth) * round;
    let spot = null;
    let way = 0;
    if (along < straight * 2) {
      spot = [across - straight + along, down - half];
      way = -Math.PI / 2;
    } else if (along < straight * 2 + Math.PI * half) {
      along -= straight * 2;
      way = -Math.PI / 2 + along / half;
      spot = [across + straight + Math.cos(way) * half, down + Math.sin(way) * half];
    } else if (along < straight * 4 + Math.PI * half) {
      along -= straight * 2 + Math.PI * half;
      spot = [across + straight - along, down + half];
      way = Math.PI / 2;
    } else {
      along -= straight * 4 + Math.PI * half;
      way = Math.PI / 2 + along / half;
      spot = [across - straight + Math.cos(way) * half, down + Math.sin(way) * half];
    }
    const deep = 9 + random() * 3;
    pen.fillStyle = "rgba(84, 76, 96, " + (0.7 + random() * 0.3) + ")";
    pen.beginPath();
    pen.moveTo(spot[0] - Math.sin(way) * 5.4, spot[1] + Math.cos(way) * 5.4);
    pen.lineTo(spot[0] - Math.cos(way) * deep, spot[1] - Math.sin(way) * deep);
    pen.lineTo(spot[0] + Math.sin(way) * 5.4, spot[1] - Math.cos(way) * 5.4);
    pen.fill();
  }
  pen.restore();
  // Its inside: a ledge of pale stone round a dark mouth.
  tracePill(pen, across, down + 2, wide - 38, tall - 34);
  pen.fillStyle = "rgb(150, 139, 158)";
  pen.fill();
  cutPill(pen, across, down + 2, wide - 38, tall - 34, 2);
  const mouth = pen.createLinearGradient(0, down - 20, 0, down + 26);
  mouth.addColorStop(0, "rgb(62, 58, 72)");
  mouth.addColorStop(1, "rgb(112, 102, 120)");
  pen.fillStyle = mouth;
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(across + side * (wide - 72), down + 3, 30, 22, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillRect(across - wide + 72, down - 15, (wide - 72) * 2, 36);
}

// The pipe that joins two pills, with a flare where it meets each.
function paintPipe(pen, from, to) {
  const across = DRAWING.middle;
  pen.beginPath();
  pen.moveTo(across - 30, from - 4);
  pen.quadraticCurveTo(across - 8, from, across - 8, from + 20);
  pen.lineTo(across - 8, to - 20);
  pen.quadraticCurveTo(across - 8, to, across - 34, to + 6);
  pen.lineTo(across + 34, to + 6);
  pen.quadraticCurveTo(across + 8, to, across + 8, to - 20);
  pen.lineTo(across + 8, from + 20);
  pen.quadraticCurveTo(across + 8, from, across + 30, from - 4);
  pen.closePath();
  const round = pen.createLinearGradient(across - 9, 0, across + 9, 0);
  round.addColorStop(0, "rgb(70, 65, 80)");
  round.addColorStop(0.42, "rgb(154, 143, 162)");
  round.addColorStop(1, "rgb(66, 61, 76)");
  pen.fillStyle = round;
  pen.fill();
}

// A tall slot down the panel with pipes in it: `left` to `right` in the drawing.
function paintPipeColumn(pen, left, right) {
  const wide = right - left;
  const top = 8;
  const slot = pen.createLinearGradient(left, 0, right, 0);
  slot.addColorStop(0, "rgb(82, 77, 92)");
  slot.addColorStop(0.1, "rgb(120, 111, 128)");
  slot.addColorStop(0.16, "rgb(48, 46, 58)");
  slot.addColorStop(0.26, "rgb(94, 87, 103)");
  slot.addColorStop(0.32, "rgb(38, 37, 48)");
  slot.addColorStop(0.7, "rgb(44, 42, 54)");
  slot.addColorStop(0.78, "rgb(98, 90, 107)");
  slot.addColorStop(0.86, "rgb(44, 42, 54)");
  slot.addColorStop(0.93, "rgb(132, 122, 140)");
  slot.addColorStop(1, "rgb(70, 66, 80)");
  pen.fillStyle = slot;
  pen.beginPath();
  pen.roundRect(left, top, wide, DRAWING.tall - top, [16, 16, 0, 0]);
  pen.fill();
  // The two pipes, joined by a small bar.
  for (const share of [0.41, 0.6]) {
    const across = left + wide * share;
    const round = pen.createLinearGradient(across - 9, 0, across + 9, 0);
    round.addColorStop(0, "rgb(60, 56, 70)");
    round.addColorStop(0.45, "rgb(172, 160, 178)");
    round.addColorStop(1, "rgb(58, 54, 68)");
    pen.fillStyle = round;
    pen.fillRect(across - 9, 84, 18, DRAWING.tall);
  }
  pen.fillStyle = "rgb(146, 135, 153)";
  pen.fillRect(left + wide * 0.28, 446, wide * 0.46, 17);
  drawLine(pen, [[left + wide * 0.28, 464], [left + wide * 0.74, 464]], 3, "rgb(44, 41, 52)");
  // The round head that the pipes go up into.
  const head = pen.createLinearGradient(0, 14, 0, 84);
  head.addColorStop(0, "rgb(52, 50, 62)");
  head.addColorStop(0.55, "rgb(128, 119, 136)");
  head.addColorStop(0.8, "rgb(80, 75, 90)");
  head.addColorStop(1, "rgb(36, 34, 45)");
  pen.fillStyle = head;
  pen.beginPath();
  pen.roundRect(left + wide * 0.1, 20, wide * 0.8, 64, [30, 30, 10, 10]);
  pen.fill();
}

// Paints the panel, `scale` canvas points to each of the drawing's.
function paintPanel(random, tile, scale) {
  const picture = openPicture(0, 0, DRAWING.wide, DRAWING.tall, scale);
  const { pen } = picture;
  const stone = pen.createLinearGradient(0, 0, 0, DRAWING.tall);
  stone.addColorStop(0, "rgb(66, 68, 78)");
  stone.addColorStop(0.35, "rgb(98, 92, 106)");
  stone.addColorStop(1, "rgb(164, 150, 170)");
  pen.fillStyle = stone;
  pen.fillRect(0, 0, DRAWING.wide, DRAWING.tall);
  // The middle slab catches the most light.
  const slab = pen.createLinearGradient(0, 0, 0, DRAWING.tall);
  slab.addColorStop(0, "rgba(150, 139, 157, 0.16)");
  slab.addColorStop(1, "rgba(220, 206, 226, 0.62)");
  pen.fillStyle = slab;
  pen.fillRect(440, 0, 424, DRAWING.tall);
  layGrime(pen, tile, [0, 0, DRAWING.wide, DRAWING.tall], 0.14, 760, 13);
  layGrime(pen, tile, [0, 0, DRAWING.wide, DRAWING.tall], 0.09, 170, 77);
  layRuns(pen, random, [6, 4, DRAWING.wide - 6, DRAWING.tall], 90, 7, [40, 34, 50], 0.13);
  layRuns(pen, random, [6, 4, DRAWING.wide - 6, DRAWING.tall], 40, 3, [214, 204, 222], 0.1);
  // Joints: the edge of the panel, and the thin line with studs round the slab.
  drawLine(pen, [[7, DRAWING.tall], [7, 7], [DRAWING.wide - 7, 7], [DRAWING.wide - 7, DRAWING.tall]], 3, inkOf(LINE_DARK, 0.8));
  drawLine(pen, [[11, DRAWING.tall], [11, 11], [DRAWING.wide - 11, 11], [DRAWING.wide - 11, DRAWING.tall]], 2, "rgba(208, 196, 214, 0.35)");
  for (const across of [438, 866]) {
    drawLine(pen, [[across, 0], [across, DRAWING.tall]], 4, inkOf(LINE_DARK, 0.75));
    drawLine(pen, [[across + 4, 0], [across + 4, DRAWING.tall]], 2, "rgba(214, 202, 220, 0.4)");
  }
  drawLine(pen, [[438, DRAWING.tall - 40], [866, DRAWING.tall - 40]], 4, inkOf(LINE_DARK, 0.8));
  drawLine(pen, [[438, DRAWING.tall - 36], [866, DRAWING.tall - 36]], 2, "rgba(224, 212, 230, 0.6)");
  for (let stud = 0; stud < 9; stud += 1) {
    for (const across of [449, 855]) {
      pen.fillStyle = "rgba(48, 43, 56, 0.7)";
      pen.fillRect(across - 2, 66 + stud * 94 + random() * 6, 4, 7);
    }
  }
  paintPipeColumn(pen, 262, 418);
  paintPipeColumn(pen, 886, 1042);
  paintPipe(pen, PILLS[0].down + PILLS[0].tall, PILLS[1].down - PILLS[1].tall);
  paintPipe(pen, PILLS[1].down + PILLS[1].tall, PILLS[2].down - PILLS[2].tall);
  for (const pill of PILLS) {
    paintPill(pen, random, pill);
  }
  // A point on the first pill's back, as a leaf has.
  pen.fillStyle = "rgb(112, 104, 120)";
  pen.beginPath();
  pen.moveTo(DRAWING.middle - 26, PILLS[0].down - PILLS[0].tall + 3);
  pen.quadraticCurveTo(DRAWING.middle, PILLS[0].down - PILLS[0].tall - 2, DRAWING.middle, PILLS[0].down - PILLS[0].tall - 16);
  pen.quadraticCurveTo(DRAWING.middle, PILLS[0].down - PILLS[0].tall - 2, DRAWING.middle + 26, PILLS[0].down - PILLS[0].tall + 3);
  pen.fill();
  // The wall is wet and streaked behind the water.
  layRuns(pen, random, [560, PILLS[1].down + 40, 744, DRAWING.tall], 60, 6, [62, 54, 76], 0.2);
  layGrime(pen, tile, [0, 0, DRAWING.wide, DRAWING.tall], 0.07, 610, 200);
  return picture;
}

/* ------------------------------------------------------------------ */
/* The back wall and the side walls                                     */
/* ------------------------------------------------------------------ */

// Paints amber plaster in a box: brightest under the strip light at its top, with seams,
// stains and a darker foot.
function paintAmber(pen, random, tile, box, seams) {
  const [left, top, right, bottom] = box;
  const plaster = pen.createLinearGradient(0, top, 0, bottom);
  plaster.addColorStop(0, "rgb(214, 164, 92)");
  plaster.addColorStop(0.05, "rgb(166, 122, 76)");
  plaster.addColorStop(0.3, inkOf(AMBER_LIT));
  plaster.addColorStop(0.68, "rgb(98, 77, 66)");
  plaster.addColorStop(1, inkOf(AMBER_DEEP));
  pen.fillStyle = plaster;
  pen.fillRect(left, top, right - left, bottom - top);
  for (let seam = 0; seam < seams; seam += 1) {
    const across = left + ((seam + 0.4 + random() * 0.2) / seams) * (right - left);
    drawLine(pen, [[across, top], [across, bottom]], 0.035, "rgba(60, 42, 36, 0.5)");
    drawLine(pen, [[across + 0.04, top], [across + 0.04, bottom]], 0.025, "rgba(236, 190, 130, 0.25)");
  }
  layGrime(pen, tile, box, 0.17, 7.5, 31);
  layGrime(pen, tile, box, 0.08, 1.7, 90);
  layRuns(pen, random, box, 26, 0.12, [52, 36, 34], 0.22);
}

// The wall behind everything, with the alcoves on both sides. Painted in metres from the
// ceiling down.
function paintBackWall(random, tile, scale) {
  const { sideX, top } = ROOM;
  const picture = openPicture(-sideX, 0, sideX, top + 0.4, scale);
  const { pen } = picture;
  pen.fillStyle = inkOf(SOFFIT);
  pen.fillRect(-sideX, 0, sideX * 2, top + 0.4);
  paintAmber(pen, random, tile, [-sideX, 3.0, -5.8, top], 3);
  paintAmber(pen, random, tile, [5.8, 3.0, sideX, top], 3);
  return picture;
}

// What frames the back wall, on a see-through sheet of its own as it does not turn teal
// with the alcoves in a storm: the dark lintel over them and the lilac base under the panel.
function paintFrame(random, tile, scale) {
  const { sideX, top } = ROOM;
  const picture = openPicture(-sideX, 0, sideX, top + 0.4, scale);
  const { pen } = picture;
  const lintel = pen.createLinearGradient(0, 0, 0, 3.0);
  lintel.addColorStop(0, "rgb(52, 62, 62)");
  lintel.addColorStop(0.55, "rgb(38, 46, 48)");
  lintel.addColorStop(1, "rgb(56, 54, 56)");
  pen.fillStyle = lintel;
  pen.fillRect(-sideX, 0, sideX * 2, 3.0);
  for (const down of [0.9, 1.6, 2.3]) {
    drawLine(pen, [[-sideX, down], [sideX, down]], 0.06, "rgba(18, 22, 26, 0.8)");
    drawLine(pen, [[-sideX, down + 0.06], [sideX, down + 0.06]], 0.03, "rgba(126, 138, 138, 0.35)");
  }
  layGrime(pen, tile, [-sideX, 0, sideX, 3.0], 0.3, 4.1, 21);
  layRuns(pen, random, [-sideX, 0.9, sideX, 3.0], 46, 0.16, [16, 20, 24], 0.3);
  // The base under the panel, with a level joint.
  const base = pen.createLinearGradient(0, 7.2, 0, top);
  base.addColorStop(0, "rgb(128, 118, 134)");
  base.addColorStop(1, "rgb(150, 138, 156)");
  pen.fillStyle = base;
  pen.fillRect(-6.6, 7.2, 13.2, 3.4);
  drawLine(pen, [[-6.6, 8.5], [6.6, 8.5]], 0.07, "rgba(62, 56, 72, 0.8)");
  drawLine(pen, [[-6.6, 8.57], [6.6, 8.57]], 0.04, "rgba(214, 202, 220, 0.5)");
  layGrime(pen, tile, [-6.6, 7.2, 6.6, top], 0.4, 3.4, 60);
  layRuns(pen, random, [-6.6, 7.7, 6.6, top], 40, 0.09, [46, 40, 56], 0.24);
  return picture;
}

// The dark ragged band along the foot of the wall, like low hills in ink, on its own
// see-through sheet, on both sides of the panel. Its painting is in metres.
function paintHills(random, tile, scale) {
  const { sideX, top } = ROOM;
  const picture = openPicture(-sideX, 5.4, sideX, top, scale);
  const { pen } = picture;
  // How far down the edge of the band is.
  function edgeAt(across) {
    const beside = Math.abs(across);
    const rise = 2.4 * smoothStep(3.0, 8.5, beside) + 0.35 * smoothStep(9, 14, beside);
    const rough = (noiseAt(tile, across * 9 + 300, 20) - 0.5) * 0.9 + (noiseAt(tile, across * 46 + 90, 71) - 0.5) * 0.24;
    return 8.75 - rise + rough * smoothStep(2.4, 5, beside);
  }
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 5; layer += 1) {
      pen.beginPath();
      pen.moveTo(side * (2.7 + layer * 0.35), top);
      for (let step = 0; step <= 260; step += 1) {
        const across = side * (2.7 + layer * 0.35 + (step / 260) * (sideX - 2.7));
        pen.lineTo(across, edgeAt(across + layer * 7) + layer * 0.32 + Math.max(0, 1 - step / 24) * 0.8);
      }
      pen.lineTo(side * sideX, top);
      pen.closePath();
      const tone = [[60, 63, 75], [48, 51, 63], [55, 58, 70], [42, 45, 56], [36, 39, 49]][layer];
      pen.fillStyle = inkOf(tone, 0.96);
      pen.fill();
      // Dry strokes along each hill, as from a wide brush.
      pen.lineCap = "round";
      for (let stroke = 0; stroke < 46; stroke += 1) {
        const start = 3.4 + random() * (sideX - 3.6);
        const long = 0.4 + random() * 1.9;
        const points = [];
        const low = 0.12 + random() * 0.8;
        for (let step = 0; step <= 6; step += 1) {
          const across = side * (start + (step / 6) * long);
          points.push([across, edgeAt(across + layer * 7) + layer * 0.32 + low]);
        }
        let ink = inkOf([104, 104, 120], 0.05 + random() * 0.2);
        if (random() < 0.5) {
          ink = inkOf([22, 23, 33], 0.1 + random() * 0.26);
        }
        drawLine(pen, points, 0.02 + random() * 0.07, ink);
      }
    }
  }
  // Loose strokes that slip off the band toward the middle.
  for (let stroke = 0; stroke < 26; stroke += 1) {
    let side = -1;
    if (random() < 0.5) {
      side = 1;
    }
    const start = 1.7 + random() * 3.4;
    const down = 8.2 + random() * 1.1;
    drawLine(pen, [[side * start, down], [side * (start + 0.5 + random() * 1.4), down - 0.1 + random() * 0.16]], 0.03 + random() * 0.08, inkOf([62, 62, 76], 0.5 + random() * 0.4));
  }
  pen.globalCompositeOperation = "destination-over";
  pen.fillStyle = "rgba(62, 62, 76, 0.08)";
  pen.fillRect(-sideX, 5.4, sideX * 2, top);
  return picture;
}

// The bright room beyond the doorway, painted small and drawn large, so that it is as soft
// as a far room looks: a white wall of ledges, a leaning ceiling with a strip light, rows of
// brown seats, and green steps down to a shining floor. It is 4.4 m wide and 4.3 m high.
function paintRoomBeyond(random) {
  const picture = openPicture(0, 0, 4.4, 4.3, 46);
  const { pen } = picture;
  // Fills a shape with corners at `points`, running from one colour to another.
  function fillShape(points, from, to, ink, inkBelow) {
    const shade = pen.createLinearGradient(from[0], from[1], to[0], to[1]);
    shade.addColorStop(0, inkOf(ink));
    shade.addColorStop(1, inkOf(inkBelow));
    pen.fillStyle = shade;
    pen.beginPath();
    for (const point of points) {
      pen.lineTo(point[0], point[1]);
    }
    pen.closePath();
    pen.fill();
  }
  fillShape([[0, 0], [4.4, 0], [4.4, 4.3], [0, 4.3]], [0, 0.8], [4.4, 3], [150, 160, 162], [212, 214, 218]);
  // The far wall's ledges: columns of short shelves, each with its shadow, that grow toward
  // you, some worn away or hidden by the glare.
  for (let column = 0; column < 11; column += 1) {
    const near = column / 11;
    const across = 0.1 + column * 0.27 + near * near * 1.4;
    const wide = 0.09 + near * 0.12;
    for (let row = 0; row < 8; row += 1) {
      const down = 1.0 - near * 0.3 + row * (0.2 + near * 0.06) + (column % 2) * 0.06;
      if (random() < 0.14) {
        continue;
      }
      pen.fillStyle = inkOf([92, 100, 108], 0.16 + random() * 0.26);
      pen.fillRect(across, down + 0.03, wide, 0.06 + random() * 0.04);
      pen.fillStyle = inkOf([246, 246, 248], 0.4 + random() * 0.4);
      pen.fillRect(across - 0.02, down, wide + 0.04, 0.03);
    }
    pen.fillStyle = inkOf([120, 126, 134], 0.12 + random() * 0.14);
    pen.fillRect(across - 0.06, 0.6, 0.03, 2.4);
  }
  // The leaning ceiling, its dark beam and the light along it.
  fillShape([[0, 0], [1.9, 0], [2.2, 1.0], [0, 1.25]], [0, 0], [2, 1.2], [58, 92, 88], [122, 146, 144]);
  fillShape([[1.7, 0], [4.4, 0], [4.4, 0.62], [2.5, 1.0]], [1.7, 0], [4.4, 0.8], [148, 170, 166], [206, 212, 210]);
  fillShape([[1.35, 0], [1.9, 0], [2.6, 1.02], [2.35, 1.08]], [1.4, 0], [2.6, 1], [22, 48, 48], [70, 104, 100]);
  drawLine(pen, [[1.36, 0.1], [2.02, 0.98]], 0.06, "rgb(226, 255, 250)");
  drawLine(pen, [[1.36, 0.1], [2.02, 0.98]], 0.2, "rgba(190, 255, 240, 0.3)");
  // The seats rise away to the left; the pale side of a stair shuts them off.
  fillShape([[0.7, 2.32], [2.6, 2.18], [2.35, 3.2], [0.55, 3.1]], [1.6, 2.2], [1.4, 3.2], [92, 74, 84], [58, 46, 56]);
  for (let row = 0; row < 9; row += 1) {
    const down = 2.36 + row * 0.095;
    drawLine(pen, [[0.7 - row * 0.015, down], [2.58 - row * 0.026, down - 0.12 + row * 0.022]], 0.022, "rgba(28, 20, 30, " + (0.4 + random() * 0.4) + ")");
    drawLine(pen, [[0.7 - row * 0.015, down + 0.03], [2.58 - row * 0.026, down - 0.09 + row * 0.022]], 0.014, "rgba(168, 146, 156, " + (0.2 + random() * 0.4) + ")");
  }
  fillShape([[2.62, 2.12], [4.4, 2.02], [4.4, 3.5], [2.3, 3.36]], [2.4, 3.4], [4.2, 2.1], [176, 178, 188], [232, 230, 236]);
  drawLine(pen, [[2.62, 2.12], [2.3, 3.36]], 0.03, "rgba(70, 72, 84, 0.6)");
  // The floor, green with the light of the room, and long pale gleams on it.
  fillShape([[0, 3.1], [2.3, 3.2], [4.4, 3.4], [4.4, 4.3], [0, 4.3]], [0, 3.1], [0.6, 4.3], [112, 178, 158], [30, 74, 68]);
  for (let gleam = 0; gleam < 26; gleam += 1) {
    const across = random() * 4.4;
    pen.fillStyle = inkOf([206, 240, 226], 0.04 + random() * 0.12);
    pen.beginPath();
    pen.ellipse(across, 3.4 + random() * 0.8, 0.1 + random() * 0.6, 0.012 + random() * 0.04, 0, 0, 6.3);
    pen.fill();
  }
  // Broad steps come down from the left.
  for (let step = 0; step < 6; step += 1) {
    const down = 2.72 + step * 0.17;
    const reach = 0.72 + step * 0.17;
    fillShape([[0, down], [reach, down + 0.05], [reach + 0.06, down + 0.2], [0, down + 0.17]], [0, down], [0, down + 0.18], [102, 168, 146], [34, 78, 70]);
  }
  // Glowing jars, and the thin dark shapes of chairs.
  for (const jar of [[2.0, 3.22], [2.28, 3.26], [2.62, 3.3]]) {
    pen.fillStyle = "rgba(214, 214, 110, 0.35)";
    pen.beginPath();
    pen.ellipse(jar[0], jar[1], 0.09, 0.11, 0, 0, 6.3);
    pen.fill();
    pen.fillStyle = "rgb(240, 236, 150)";
    pen.beginPath();
    pen.ellipse(jar[0], jar[1], 0.035, 0.055, 0, 0, 6.3);
    pen.fill();
  }
  for (const chair of [[3.2, 3.62, 0.4], [3.36, 3.6, 0.34], [3.86, 3.62, 0.62]]) {
    const [across, down, high] = chair;
    drawLine(pen, [[across, down], [across + 0.02, down - high], [across + 0.12, down - high * 0.96]], 0.03, "rgba(20, 30, 34, 0.85)");
    drawLine(pen, [[across + 0.12, down], [across, down - high * 0.45], [across + 0.13, down - high * 0.42]], 0.024, "rgba(20, 30, 34, 0.8)");
  }
  // A ragged little tree on the landing, with its shadow.
  pen.fillStyle = "rgba(20, 44, 42, 0.4)";
  pen.beginPath();
  pen.ellipse(0.5, 2.76, 0.5, 0.05, 0.05, 0, 6.3);
  pen.fill();
  drawLine(pen, [[0.34, 2.74], [0.38, 2.4], [0.3, 2.1], [0.44, 1.76]], 0.05, "rgb(74, 58, 54)");
  drawLine(pen, [[0.36, 2.3], [0.6, 2.06], [0.72, 1.9]], 0.03, "rgb(74, 58, 54)");
  for (const clump of [[0.24, 1.98, 0.26], [0.48, 1.7, 0.2], [0.74, 1.88, 0.2], [0.1, 2.24, 0.16], [0.6, 2.16, 0.12]]) {
    for (let leaf = 0; leaf < 46; leaf += 1) {
      const turn = random() * 6.3;
      const out = Math.sqrt(random()) * clump[2];
      let ink = inkOf(dimmed([58, 98, 66], 0.5 + random() * 0.8), 0.85);
      if (random() < 0.12) {
        ink = "rgba(178, 48, 70, 0.8)";
      }
      pen.fillStyle = ink;
      pen.beginPath();
      pen.ellipse(clump[0] + Math.cos(turn) * out * 1.2, clump[1] + Math.sin(turn) * out * 0.6, 0.025 + random() * 0.05, 0.012 + random() * 0.025, random() * 3, 0, 6.3);
      pen.fill();
    }
  }
  // The light comes from high on the right, and the near left corner lies in shade.
  const beam = pen.createLinearGradient(4.2, 0.4, 0, 4.3);
  beam.addColorStop(0, "rgba(244, 252, 250, 0.36)");
  beam.addColorStop(0.45, "rgba(200, 236, 226, 0.06)");
  beam.addColorStop(1, "rgba(8, 30, 32, 0.62)");
  pen.fillStyle = beam;
  pen.fillRect(0, 0, 4.4, 4.3);
  return picture;
}

// The wide way out of the hall, far to the right: a teal frame with cut corners round the
// bright room behind it, its middle at `across`.
function paintDoorway(pen, random, across, foot) {
  // Light from the room beyond spills over the wall round the frame.
  const spill = pen.createRadialGradient(across, foot - 2.4, 2, across, foot - 2.4, 5.4);
  spill.addColorStop(0, "rgba(96, 178, 160, 0.4)");
  spill.addColorStop(1, "rgba(96, 178, 160, 0)");
  pen.fillStyle = spill;
  pen.fillRect(across - 5.4, foot - 7.8, 10.8, 7.8);
  for (const layer of [[2.9, 5.0, "rgb(20, 27, 32)"], [2.7, 4.8, "rgb(48, 88, 84)"], [2.45, 4.55, "rgb(26, 54, 54)"], [2.3, 4.4, "rgb(84, 142, 132)"], [2.2, 4.3, "rgb(190, 206, 206)"]]) {
    const [half, high, ink] = layer;
    pen.fillStyle = ink;
    pen.beginPath();
    for (const point of [[-half, foot], [-half, foot - high * 0.62], [-half * 0.56, foot - high], [half * 0.56, foot - high], [half, foot - high * 0.62], [half, foot]]) {
      pen.lineTo(across + point[0], point[1]);
    }
    pen.closePath();
    pen.fill();
  }
  // The last outline is still set: nothing beyond may spill over the frame.
  pen.save();
  pen.clip();
  pen.drawImage(paintRoomBeyond(random).canvas, across - 2.2, foot - 4.3, 4.4, 4.3);
  // The thickness of the frame throws a soft edge of shade inward.
  const shade = pen.createLinearGradient(across - 2.2, 0, across - 1.7, 0);
  shade.addColorStop(0, "rgba(10, 34, 34, 0.7)");
  shade.addColorStop(1, "rgba(10, 34, 34, 0)");
  pen.fillStyle = shade;
  pen.fillRect(across - 2.2, foot - 4.3, 0.5, 4.3);
  pen.restore();
}

// Wear on a plain wall between `from` and `to`: panels that are not all one shade, damp
// that climbs from the floor, chipped joints and long scratches.
function wearWall(pen, random, from, to, tall, joints) {
  let left = from;
  while (left < to) {
    const wide = Math.min(to - left, 1.6 + random() * 1.6);
    let above = 0;
    for (const below of joints.concat([tall])) {
      let ink = [18, 18, 28];
      if (random() < 0.45) {
        ink = [178, 172, 188];
      }
      pen.fillStyle = inkOf(ink, 0.03 + random() * 0.13);
      pen.fillRect(left, above, wide, below - above);
      above = below;
    }
    drawLine(pen, [[left, 0], [left, tall]], 0.025, "rgba(14, 16, 22, 0.5)");
    drawLine(pen, [[left + 0.03, 0], [left + 0.03, tall]], 0.015, "rgba(170, 170, 186, 0.16)");
    left += wide;
  }
  for (let patch = 0; patch < 46; patch += 1) {
    const across = from + random() * (to - from);
    const high = 0.4 + random() * random() * 3.4;
    const wide = 0.2 + random() * 0.8;
    pen.save();
    pen.translate(across, tall);
    pen.scale(wide, high);
    const damp = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    damp.addColorStop(0, "rgba(16, 16, 24, " + (0.14 + random() * 0.2) + ")");
    damp.addColorStop(1, "rgba(16, 16, 24, 0)");
    pen.fillStyle = damp;
    pen.fillRect(-1, -1, 2, 1);
    pen.restore();
  }
  for (const down of joints) {
    for (let chip = 0; chip < 34; chip += 1) {
      const across = from + random() * (to - from);
      pen.fillStyle = inkOf([150, 146, 160], 0.12 + random() * 0.36);
      pen.beginPath();
      pen.ellipse(across, down + 0.05 + random() * 0.03, 0.02 + random() * 0.09, 0.01 + random() * 0.04, random(), 0, 6.3);
      pen.fill();
    }
  }
  for (let scratch = 0; scratch < 60; scratch += 1) {
    const across = from + random() * (to - from);
    const down = random() * tall;
    drawLine(pen, [[across, down], [across + (random() - 0.5) * 0.9, down + (random() - 0.5) * 0.5]], 0.008 + random() * 0.016, inkOf([190, 186, 200], 0.06 + random() * 0.16));
  }
}

// Paints a side wall in metres, `across` being how far it is from the back wall. The left
// one (`isLeft`) is lilac past its alcove, the right one dark blue-grey.
function paintSideWall(random, tile, scale, isLeft) {
  const long = 24;
  const tall = 8.3;
  const picture = openPicture(0, 0, long, tall, scale);
  const { pen } = picture;
  let alcoveEnd = 10;
  let wallTop = "rgb(58, 56, 62)";
  let wallFoot = "rgb(84, 78, 88)";
  if (!isLeft) {
    alcoveEnd = 7.8;
    wallTop = "rgb(36, 43, 50)";
    wallFoot = "rgb(56, 66, 75)";
  }
  const wall = pen.createLinearGradient(0, 0, 0, tall);
  wall.addColorStop(0, wallTop);
  wall.addColorStop(1, wallFoot);
  pen.fillStyle = wall;
  pen.fillRect(0, 0, long, tall);
  layGrime(pen, tile, [0, 0, long, tall], 0.2, 6.2, 140);
  layRuns(pen, random, [alcoveEnd, 0, long, tall], 40, 0.14, [24, 24, 34], 0.2);
  paintAmber(pen, random, tile, [0, 1.1, alcoveEnd, tall], 5);
  // The light does not reach the near end so well.
  const dusk = pen.createLinearGradient(alcoveEnd * 0.2, 0, alcoveEnd, 0);
  dusk.addColorStop(0, "rgba(36, 32, 38, 0)");
  dusk.addColorStop(1, "rgba(36, 32, 38, 0.42)");
  pen.fillStyle = dusk;
  pen.fillRect(0, 1.1, alcoveEnd, tall);
  pen.fillStyle = "rgb(50, 47, 50)";
  pen.fillRect(0, 0, alcoveEnd, 1.1);
  // Joints in the plain wall.
  for (const down of [2.3, 5.2]) {
    drawLine(pen, [[alcoveEnd, down], [long, down]], 0.05, "rgba(16, 18, 24, 0.75)");
    drawLine(pen, [[alcoveEnd, down + 0.05], [long, down + 0.05]], 0.03, "rgba(150, 156, 168, 0.3)");
  }
  wearWall(pen, random, alcoveEnd, long, tall, [2.3, 5.2]);
  if (isLeft) {
    // Broad upright panels, with a narrow recess between each two.
    for (let across = 12.4; across < long; across += 3.7) {
      const recess = pen.createLinearGradient(across, 0, across + 0.5, 0);
      recess.addColorStop(0, "rgb(30, 29, 35)");
      recess.addColorStop(0.7, "rgb(48, 46, 54)");
      recess.addColorStop(1, "rgb(122, 114, 128)");
      pen.fillStyle = recess;
      pen.fillRect(across, 0, 0.5, tall);
    }
    return picture;
  }
  paintDoorway(pen, random, 19.7, tall);
  // The slot like a T lying down, with its pale frame.
  const slot = [13.4, 4.0];
  for (const layer of [[0.8, "rgb(22, 26, 32)"], [0.7, "rgb(70, 78, 86)"], [0.63, "rgb(26, 30, 37)"], [0.42, "rgb(92, 86, 84)"], [0.35, "rgb(17, 22, 27)"]]) {
    pen.strokeStyle = layer[1];
    pen.lineWidth = layer[0] * 1.4;
    pen.lineCap = "round";
    pen.lineJoin = "round";
    pen.beginPath();
    pen.moveTo(slot[0], slot[1] - 1.5);
    pen.lineTo(slot[0], slot[1] + 1.5);
    pen.moveTo(slot[0], slot[1]);
    pen.lineTo(slot[0] + 1.5, slot[1]);
    pen.stroke();
  }
  // Pale wood in the room behind shows through the slot's panes.
  for (const pane of [[-0.21, -1.6, 0.2, 3.2], [0.03, -0.2, 1.36, 0.18], [0.03, 0.02, 1.4, 0.18]]) {
    const wood = pen.createLinearGradient(0, slot[1] + pane[1], 0, slot[1] + pane[1] + pane[3]);
    wood.addColorStop(0, "rgba(58, 58, 64, 0.8)");
    wood.addColorStop(1, "rgba(140, 126, 116, 0.7)");
    pen.fillStyle = wood;
    pen.fillRect(slot[0] + pane[0], slot[1] + pane[1], pane[2], pane[3]);
  }
  return picture;
}

/* ------------------------------------------------------------------ */
/* The ceiling                                                          */
/* ------------------------------------------------------------------ */

const DUSTY_PINK = [156, 138, 137];
const DEEP_PINK = [140, 117, 115];
const CEILING_TEAL = [104, 150, 146];
const PALE_TEAL = [140, 178, 170];
const MAROON = [119, 98, 98];
const LINE_PINK = [170, 152, 149];

// Draws the outline of a shape many times, thick to thin, so that thin lines run round it
// inside one another like the rings of a tree.
function ringShape(pen, trace, rings, step, inks) {
  for (let ring = rings; ring > 0; ring -= 1) {
    trace();
    pen.lineWidth = ring * step * 2;
    pen.strokeStyle = inks[ring % inks.length];
    pen.stroke();
  }
}

// One great medallion of the ceiling's pattern, about 6 m wide and 7 m long, its middle at
// (across, along): a hide with horns at its waist, mazes in its two halves and a chain of
// rings through its heart. Nothing in it is quite straight: it was painted by hand.
function paintMedallion(pen, random, across, along) {
  pen.save();
  pen.translate(across, along);
  pen.rotate((random() - 0.5) * 0.016);
  function traceHide() {
    pen.beginPath();
    for (const half of [1, -1]) {
      const points = [[-0.9, -2.75], [0.9, -2.75], [1.7, -3.3], [2.5, -2.4], [2.15, -1.3], [3.05, -0.35], [3.05, 0.35], [2.15, 1.3], [2.5, 2.4], [1.7, 3.3], [0.9, 2.75], [-0.9, 2.75]];
      if (half === 1) {
        pen.moveTo(points[0][0], points[0][1]);
        for (let index = 1; index < points.length; index += 1) {
          const point = points[index];
          const before = points[index - 1];
          pen.quadraticCurveTo((point[0] + before[0]) / 2 - Math.sign(point[1]) * 0.05 + 0.1, (point[1] + before[1]) / 2, point[0], point[1]);
        }
      } else {
        for (let index = points.length - 2; index > 0; index -= 1) {
          pen.lineTo(-points[index][0], points[index][1]);
        }
      }
    }
    pen.closePath();
  }
  traceHide();
  pen.fillStyle = inkOf(DEEP_PINK);
  pen.fill();
  ringShape(pen, traceHide, 6, 0.05, [inkOf(PALE_TEAL), inkOf(DEEP_PINK)]);
  pen.save();
  traceHide();
  pen.clip();
  const lines = [inkOf(DEEP_PINK), inkOf(LINE_PINK), inkOf(MAROON)];
  for (const side of [-1, 1]) {
    // The maze over and under the waist: a bent bar with rings round it.
    for (const end of [-1, 1]) {
      ringShape(pen, function traceBar() {
        pen.beginPath();
        pen.moveTo(side * 0.34, end * 1.5);
        pen.lineTo(side * 0.34, end * 2.5);
        pen.lineTo(side * 1.45, end * 2.5);
        pen.lineTo(side * 1.5, end * 1.9);
        pen.lineTo(side * 0.85, end * 1.45);
      }, 11, 0.036, lines);
    }
    // The horns at the waist.
    ringShape(pen, function traceHorn() {
      pen.beginPath();
      pen.moveTo(side * 0.95, -0.55);
      pen.lineTo(side * 2.3, 0);
      pen.lineTo(side * 0.95, 0.55);
      pen.closePath();
    }, 13, 0.034, lines);
  }
  pen.restore();
  // The teal stem that comes in from each end, and the rings through the heart.
  for (const end of [-1, 1]) {
    drawLine(pen, [[0, end * 1.6], [0, end * 2.9]], 0.24, inkOf(MAROON));
    drawLine(pen, [[0, end * 1.7], [0, end * 2.9]], 0.13, inkOf(PALE_TEAL));
  }
  for (const down of [-0.95, -0.32, 0.32, 0.95]) {
    for (const ring of [[0.34, DEEP_PINK], [0.29, PALE_TEAL], [0.22, MAROON], [0.13, PALE_TEAL], [0.07, DEEP_PINK]]) {
      pen.fillStyle = inkOf(ring[1]);
      pen.beginPath();
      pen.ellipse(0, down, ring[0], ring[0] * 0.92, 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.restore();
}

// The straight band down between the medallions: long boxes, crosses and links in a row.
function paintBand(pen, across, long) {
  pen.fillStyle = inkOf([122, 98, 97]);
  pen.fillRect(across - 0.42, 0, 0.84, long);
  for (const side of [-0.44, -0.36, 0.36, 0.44]) {
    drawLine(pen, [[across + side, 0], [across + side, long]], 0.035, inkOf(LINE_PINK));
  }
  let along = 0.4;
  let kind = 0;
  while (along < long) {
    const size = [1.7, 0.7, 0.7, 1.7, 1.0][kind % 5];
    pen.lineWidth = 0.05;
    for (const inset of [0, 0.09]) {
      pen.strokeStyle = inkOf([166, 146, 138]);
      pen.beginPath();
      pen.roundRect(across - 0.24 + inset, along + inset, 0.48 - inset * 2, size - inset * 2, 0.2 - inset);
      pen.stroke();
    }
    if (kind % 5 === 4) {
      drawLine(pen, [[across - 0.18, along + 0.1], [across + 0.18, along + size - 0.1]], 0.05, inkOf(PALE_TEAL));
      drawLine(pen, [[across + 0.18, along + 0.1], [across - 0.18, along + size - 0.1]], 0.05, inkOf(PALE_TEAL));
    }
    along += size + 0.18;
    kind += 1;
  }
}

// Paints the ceiling in metres: `across` from its left edge, `along` from the back wall.
function paintCeiling(random, tile, scale) {
  const wide = ROOM.ceilingX * 2;
  const long = 21;
  const picture = openPicture(0, 0, wide, long, scale);
  const { pen } = picture;
  pen.lineJoin = "round";
  pen.fillStyle = inkOf(DUSTY_PINK);
  pen.fillRect(0, 0, wide, long);
  // Teal fields where the medallions meet, with points toward the bands.
  for (const across of [-0.6, wide / 2 - 6.6, wide / 2, wide / 2 + 6.6, wide + 0.6]) {
    for (let along = -0.2; along < long + 4; along += 7.1) {
      const lean = (random() - 0.5) * 0.3;
      pen.fillStyle = inkOf(blend(CEILING_TEAL, DUSTY_PINK, random() * 0.14));
      pen.beginPath();
      for (const point of [[0, -1.9], [1.5, -1.15], [2.6 + lean, 0], [1.5, 1.15], [0, 1.9], [-1.5, 1.15], [-2.6 + lean, 0], [-1.5, -1.15]]) {
        pen.lineTo(across + point[0], along + point[1]);
      }
      pen.closePath();
      pen.fill();
      pen.strokeStyle = inkOf([92, 116, 112]);
      pen.lineWidth = 0.05;
      pen.stroke();
    }
  }
  for (let along = 3.4; along < long + 3; along += 7.1) {
    for (const across of [wide / 2 - 9.9, wide / 2 - 3.3, wide / 2 + 3.3, wide / 2 + 9.9]) {
      paintMedallion(pen, random, across, along);
    }
  }
  for (const across of [wide / 2 - 6.6, wide / 2, wide / 2 + 6.6]) {
    paintBand(pen, across, long);
  }
  // Age: old damp, dust, rubbed paint, and shade that gathers at the edges.
  layGrime(pen, tile, [0, 0, wide, long], 0.2, 8.4, 11);
  layGrime(pen, tile, [0, 0, wide, long], 0.12, 1.7, 48);
  for (let rub = 0; rub < 90; rub += 1) {
    const spot = [random() * wide, random() * long];
    const size = 0.2 + random() * 1.3;
    const fade = pen.createRadialGradient(spot[0], spot[1], 0, spot[0], spot[1], size);
    fade.addColorStop(0, inkOf([170, 150, 146], 0.22));
    fade.addColorStop(1, inkOf([170, 150, 146], 0));
    pen.fillStyle = fade;
    pen.fillRect(spot[0] - size, spot[1] - size, size * 2, size * 2);
  }
  // Dust and haze soften the whole of it.
  pen.fillStyle = "rgba(128, 122, 128, 0.17)";
  pen.fillRect(0, 0, wide, long);
  for (const side of [[0, 3.2], [wide, wide - 3.2]]) {
    const shade = pen.createLinearGradient(side[0], 0, side[1], 0);
    shade.addColorStop(0, "rgba(22, 32, 34, 0.62)");
    shade.addColorStop(1, "rgba(22, 32, 34, 0)");
    pen.fillStyle = shade;
    pen.fillRect(Math.min(side[0], side[1]), 0, 3.2, long);
  }
  const back = pen.createLinearGradient(0, 0, 0, 7);
  back.addColorStop(0, "rgba(38, 48, 50, 0.72)");
  back.addColorStop(0.3, "rgba(38, 48, 50, 0.4)");
  back.addColorStop(1, "rgba(38, 48, 50, 0)");
  pen.fillStyle = back;
  pen.fillRect(0, 0, wide, 7);
  return picture;
}

/* ------------------------------------------------------------------ */
/* What the painted sheets hang on                                      */
/* ------------------------------------------------------------------ */

// Hangs a painted picture on a flat sheet: `corner` is its top left place, `right` and
// `below` the ways to its other corners ([x, y, z]).
function hangPicture(THREE, context, picture, corner, right, below, day, haze, order) {
  const { group, settings, quality } = context;
  const pile = makePile();
  addSheet(pile, 1, 1, function onSheet(columnShare, rowShare) {
    const place = [];
    for (let part = 0; part < 3; part += 1) {
      place.push(corner[part] + right[part] * columnShare + below[part] * rowShare);
    }
    return { place, spot: [columnShare, 1 - rowShare], colour: [255, 255, 255] };
  }, noLight);
  const map = textureFrom(THREE, picture.canvas, false, countFor(quality, 8, 4, 2));
  const material = makeShownMaterial(THREE, settings, day, haze, { map, side: THREE.DoubleSide, transparent: order !== undefined, depthWrite: order === undefined });
  const sheet = new THREE.Mesh(geometryOf(THREE, pile), material);
  if (order !== undefined) {
    sheet.renderOrder = order;
  }
  group.add(sheet);
}

// Hangs all the painted parts of the room. `days` holds the weather of the room (`room`)
// and of the alcoves (`alcove`), which turn teal in a storm. Returns the pictures of the
// wall, its frame and the panel, for the water to mirror.
export function addPaintedRoom(THREE, context, days, tile) {
  const { random, quality } = context;
  const { sideX, top, backZ, ceilingX } = ROOM;
  const share = countFor(quality, 1, 0.68, 0.42);
  const wall = paintBackWall(random, tile, 72 * share);
  const panel = paintPanel(random, tile, 1.25 * share);
  hangPicture(THREE, context, wall, [-sideX, top, backZ], [sideX * 2, 0, 0], [0, -top - 0.4, 0], days.alcove, 0.3);
  const frame = paintFrame(random, tile, 48 * share);
  hangPicture(THREE, context, frame, [-sideX, top, backZ + 0.04], [sideX * 2, 0, 0], [0, -top - 0.4, 0], days.room, 0.2, 0.6);
  hangPicture(THREE, context, panel, [-PANEL.halfWide, PANEL.top, PANEL.z], [PANEL.halfWide * 2, 0, 0], [0, PANEL.foot - PANEL.top, 0], days.room, 0.2);
  hangPicture(THREE, context, paintHills(random, tile, 80 * share), [-sideX, top - 5.4, PANEL.z + 0.08], [sideX * 2, 0, 0], [0, 5.4 - top, 0], days.room, 0.2, 0.7);
  hangPicture(THREE, context, paintSideWall(random, tile, 50 * share, true), [-sideX, 8.3, backZ], [0, 0, 24], [0, -8.3, 0], days.alcove, 0.3);
  hangPicture(THREE, context, paintSideWall(random, tile, 50 * share, false), [sideX, 8.3, backZ], [0, 0, 24], [0, -8.3, 0], days.alcove, 0.3);
  hangPicture(THREE, context, paintCeiling(random, tile, 104 * share), [-ceilingX, top, backZ], [ceilingX * 2, 0, 0], [0, 0, 21], days.room, 0.25);
  return { wall, frame, panel };
}

/* ------------------------------------------------------------------ */
/* Solid parts                                                          */
/* ------------------------------------------------------------------ */

// How wide a soffit is, measured along its bends, in metres.
const SOFFIT_WIDE = 6.6;

// Paints the wear of the soffits, a pale picture that their colours are multiplied by:
// uneven panels with open joints, dust, old water marks, and light from the strips. `across`
// runs from the painted ceiling to the wall, `along` from the back of the room.
export function paintSoffits(random, tile, scale) {
  const long = ROOM.frontZ - ROOM.backZ;
  const picture = openPicture(0, 0, SOFFIT_WIDE, long, scale);
  const { pen } = picture;
  pen.fillStyle = "rgb(236, 236, 238)";
  pen.fillRect(0, 0, SOFFIT_WIDE, long);
  for (const strip of [[0, 1.3], [1.3, 2.4], [2.4, 4.4], [4.4, SOFFIT_WIDE]]) {
    let along = -random() * 2;
    while (along < long) {
      const size = 1.8 + random() * 2.8;
      let ink = [40, 42, 50];
      if (random() < 0.5) {
        ink = [250, 250, 246];
      }
      pen.fillStyle = inkOf(ink, 0.04 + random() * 0.2);
      pen.fillRect(strip[0], along, strip[1] - strip[0], size);
      drawLine(pen, [[strip[0], along], [strip[1], along]], 0.05, "rgba(20, 20, 26, 0.75)");
      drawLine(pen, [[strip[0], along + 0.05], [strip[1], along + 0.05]], 0.03, "rgba(255, 255, 255, 0.4)");
      along += size;
    }
  }
  // Rings that old leaks left, dark at their rims.
  for (let leak = 0; leak < 26; leak += 1) {
    const middle = [random() * SOFFIT_WIDE, random() * long];
    const stretch = 0.8 + random() * 1.8;
    const size = 0.2 + random() * 0.8;
    for (let ring = 0; ring < 2; ring += 1) {
      pen.strokeStyle = "rgba(58, 48, 44, " + (0.05 + random() * 0.12) + ")";
      pen.lineWidth = 0.04 + random() * 0.12;
      pen.beginPath();
      for (let step = 0; step <= 30; step += 1) {
        const turn = (step / 30) * Math.PI * 2;
        const reach = size * (0.8 + ring * 0.12) * (0.2 + 1.5 * noiseAt(tile, Math.cos(turn) * 2.4 + leak * 11, Math.sin(turn) * 2.4 + 60 + ring * 0.6));
        pen.lineTo(middle[0] + Math.cos(turn) * reach, middle[1] + Math.sin(turn) * reach * stretch);
      }
      pen.stroke();
    }
  }
  layGrime(pen, tile, [0, 0, SOFFIT_WIDE, long], 0.42, 5.3, 71);
  layGrime(pen, tile, [0, 0, SOFFIT_WIDE, long], 0.18, 1.3, 14);
  // Warm light climbs from the strips, over the alcoves only.
  const glow = pen.createLinearGradient(SOFFIT_WIDE, 0, 3.4, 0);
  glow.addColorStop(0, "rgba(255, 214, 150, 0.6)");
  glow.addColorStop(1, "rgba(255, 214, 150, 0)");
  for (let piece = 0; piece < 20; piece += 1) {
    pen.globalAlpha = 1 - piece / 20;
    pen.fillStyle = glow;
    pen.fillRect(3.4, piece * 0.6, SOFFIT_WIDE - 3.4, 0.6);
  }
  pen.globalAlpha = 1;
  return picture;
}

// The dark sloping undersides on both sides of the ceiling, with their beams, which go on
// `soffits` (their picture is paintSoffits()), and the strip lights over the alcoves. What
// glows goes on `glowing`.
export function addSoffits(context, soffits, pile, glowing) {
  const { backZ, frontZ, sideX, ceilingX, top } = ROOM;
  for (const side of [-1, 1]) {
    // From the edge of the painted ceiling down to the wall.
    const section = [[ceilingX, top, [70, 80, 80]], [ceilingX, 9.35, [32, 39, 41]], [ceilingX + 0.5, 9.3, [58, 66, 66]], [ceilingX + 0.55, 9.14, [40, 48, 49]], [11.7, 8.98, [16, 19, 21]], [11.76, 8.93, [60, 70, 69]], [12, 8.9, [46, 54, 54]], [13.8, 8.52, [16, 19, 21]], [13.86, 8.47, [66, 74, 72]], [14.2, 8.4, [54, 58, 55]], [sideX, 8.0]];
    let across = 0;
    for (let strip = 0; strip < section.length - 1; strip += 1) {
      const from = section[strip];
      const to = section[strip + 1];
      const start = across / SOFFIT_WIDE;
      across += Math.hypot(to[0] - from[0], to[1] - from[1]);
      const end = across / SOFFIT_WIDE;
      addSheet(soffits, 1, countFor(context.quality, 8, 6, 4), function onSoffit(columnShare, rowShare) {
        const z = backZ + (frontZ - backZ) * rowShare;
        const place = [side * (from[0] + (to[0] - from[0]) * columnShare), from[1] + (to[1] - from[1]) * columnShare, z];
        return { place, spot: [start + (end - start) * columnShare, 1 - rowShare], colour: dimmed(from[2], 2) };
      });
    }
    let sideEnd = -17.4;
    if (side === 1) {
      sideEnd = -19.7;
    }
    addBox(glowing, [side * sideX - side * 0.02, 7.0, backZ + 0.3], [side * sideX - side * 0.2, 7.1, sideEnd], STRIP_LIGHT, noLight);
    addBox(glowing, [side * 7.2, 6.85, backZ + 0.06], [side * (sideX - 0.2), 6.95, backZ + 0.2], STRIP_LIGHT, noLight);
    addBox(pile, [side * sideX, 7.1, backZ], [side * (sideX - 0.35), 7.42, sideEnd], [96, 76, 60]);
    addBox(pile, [side * 7, 6.96, backZ], [side * sideX, 7.22, backZ + 0.32], [104, 82, 64]);
  }
}

// The columns where the alcoves end, and the pale round one before the dark wall, which
// hangs from the ceiling and ends in the air with a round foot, as the real one does.
export function addColumns(pile) {
  addBox(pile, [-16, 0, -17.3], [-15.35, 8.3, -16.2], [70, 62, 68]);
  addBox(pile, [-15.35, 0, -17.0], [-15.2, 8.3, -16.5], [44, 40, 48]);
  // The right one is slatted, and glows orange on the side toward the alcove.
  for (let slat = 0; slat < 7; slat += 1) {
    addBox(pile, [15.3 + slat * 0.02, 0, -19.55 + slat * 0.17], [16, 8.3, -19.45 + slat * 0.17], blend([186, 108, 54], [70, 60, 62], slat / 6));
  }
  addTurned(pile, [15.35, 0, -16.6], [[0.01, 1.6, [96, 86, 98]], [0.14, 1.62, [112, 101, 114]], [0.25, 1.7, [136, 123, 137]], [0.31, 1.82, [160, 146, 160]], [0.33, 1.98, [178, 162, 178]], [0.33, 4.2, [188, 172, 188]], [0.33, 8.3]], 18, lightInRoom, function gleamAt(turn) {
    // A long gleam runs down its left side.
    return 0.78 + 0.5 * Math.pow(Math.max(0, Math.cos(turn - 2.5)), 6);
  });
}

// The way one of the ledges runs: from the side wall along the back of the pond, then round
// into the wall beside the waterfall. `side` -1 is the left one.
function ledgePath(THREE, side, count) {
  const corners = [[side * 17, -20.2], [side * 14.6, -22.4], [side * 11.8, -23.5], [side * 8, -23.1], [side * 5.7, -23.5], [side * 4.5, -24.8], [side * 4.3, -25.9], [side * 4.3, -27]];
  if (side === 1) {
    // Walked so that its outer side is toward the water.
    corners.reverse();
  }
  return smoothPath(THREE, corners, count, false);
}

// The grooved ledges behind the pond, that the trees stand on.
export function addLedges(THREE, context, pile, tile) {
  const count = countFor(context.quality, 90, 50, 22);
  const pale = [122, 113, 127];
  const groove = [44, 41, 52];
  const section = [
    { out: 0, up: -0.4, colour: [92, 86, 100] }, { out: 0, up: 0.42, colour: groove }, { out: -0.12, up: 0.44, colour: groove }, { out: -0.12, up: 0.52, colour: pale },
    { out: 0.02, up: 0.56, colour: [112, 104, 118] }, { out: 0.02, up: 0.92, colour: [96, 89, 102] }, { out: -0.03, up: 1.0, colour: groove }, { out: -0.13, up: 1.02, colour: groove }, { out: -0.13, up: 1.1, colour: [190, 178, 194] },
    { out: 0.06, up: 1.13, colour: [128, 119, 134] }, { out: 0.08, up: 1.4, colour: [176, 165, 180] }, { out: 0.02, up: 1.5, colour: [200, 188, 204] }, { out: -0.06, up: 1.54, colour: [74, 68, 80] }, { out: -0.5, up: 1.54, colour: [52, 50, 60] }, { out: -3.2, up: 1.54 },
  ];
  for (const side of [-1, 1]) {
    addRun(pile, ledgePath(THREE, side, count), section, function wearAt(along, out) {
      const stain = noiseAt(tile, along * 13 + side * 50, out * 60 + 30);
      return 0.72 + 0.4 * stain;
    });
    // The round pots of the trees.
    const pot = TREE_POTS[(side + 1) / 2];
    const wide = pot.radius;
    addTurned(pile, [pot.x, LEDGE_TOP - 0.1, pot.z], [[wide - 0.06, 0, [70, 68, 80]], [wide, 0.1, [92, 88, 102]], [wide, 0.62, [150, 142, 160]], [wide - 0.06, 0.7, [120, 112, 128]], [wide - 0.21, 0.7, [40, 34, 36]], [wide - 0.24, 0.6, [48, 38, 36]], [0.02, 0.72]], countFor(context.quality, 44, 32, 20));
  }
}

// Worn grey stones stacked at the ends of the ledges, like small seated figures: a lap, a
// body and a head.
export function addStacks(context, pile) {
  const { random, quality } = context;
  for (const stack of [[-3.5, -24.2, 1], [3.45, -24.3, 0.94], [-4.1, -23.4, 0.6], [2.6, -24.9, 0.55], [15.2, -12.4, 0.95], [15.5, -11.3, 0.7]]) {
    let up = -0.25;
    const lumps = [[0.52, 0.56], [0.4, 0.62], [0.23, 0.44]];
    for (const lump of lumps) {
      const wide = lump[0] * stack[2] * (0.9 + random() * 0.2);
      const tall = lump[1] * stack[2];
      const lean = [(random() - 0.5) * 0.16, (random() - 0.5) * 0.1];
      const seeds = [random() * 6, random() * 6, random() * 6];
      const tone = 0.8 + random() * 0.3;
      addSheet(pile, countFor(quality, 12, 10, 7), countFor(quality, 7, 6, 4), function onLump(columnShare, rowShare) {
        const turn = columnShare * Math.PI * 2;
        const rise = (rowShare - 0.5) * Math.PI;
        const rough = 1 + 0.14 * Math.sin(turn * 3 + seeds[0]) + 0.1 * Math.sin(turn * 5 + rise * 3 + seeds[1]) + 0.06 * Math.sin(rise * 6 + seeds[2]);
        const reach = Math.pow(Math.max(0, Math.cos(rise)), 0.34) * wide * rough;
        const colour = dimmed([112, 104, 118], tone * (0.62 + 0.5 * rowShare));
        return { place: [stack[0] + lean[0] + Math.cos(turn) * reach, up + rowShare * tall * 1.12, stack[1] + lean[1] + Math.sin(turn) * reach], spot: [columnShare * 2, rowShare], colour };
      });
      up += tall;
    }
  }
}

// The two great dark lamps under the ceiling, and the edge of a third one overhead.
export function addLamps(context, pile, tile) {
  // Brushed metal: fine rubbed streaks round it, dull patches, and one side in soft light.
  function wearAt(turn, radius, up) {
    const across = turn * 40.74;
    const rubbed = noiseAt(tile, across, radius * 31 + up * 17) * 0.26 + noiseAt(tile, across * 0.16 + 40, radius * 5 + 90) * 0.3;
    return 0.6 + rubbed + 0.3 * Math.max(0, Math.cos(turn - 2.3));
  }
  const sides = countFor(context.quality, 64, 44, 24);
  const steel = [92, 90, 102];
  const under = [104, 101, 113];
  // The left one: a wide disc with a round machine under it.
  const left = [-5.4, 0, -14.8];
  addTurned(pile, left, [[1.3, 10, steel], [2.45, 8.95, steel], [2.5, 8.86, [112, 110, 124]], [2.52, 8.82, [58, 57, 68]], [2.5, 8.7, [36, 36, 44]], [2.42, 8.66, under], [1.9, 8.64, [92, 90, 102]], [1.36, 8.62, [36, 36, 44]], [1.33, 8.56, [150, 146, 160]], [1.33, 8.3, [120, 117, 130]], [1.2, 8.18, [40, 40, 48]], [1.16, 8.16, [134, 130, 144]], [0.92, 8.1, [44, 44, 52]], [0.88, 8.12, [112, 109, 121]], [0.55, 8.1, [30, 30, 38]], [0.5, 8.08, [138, 134, 148]], [0.24, 8.05, [38, 38, 46]], [0.2, 8.04, [160, 156, 170]], [0.01, 8.02]], sides, lightInRoom, wearAt);
  for (let part = 0; part < 7; part += 1) {
    const turn = 0.4 + part * 0.9;
    const spot = [left[0] + Math.cos(turn) * 0.72, left[2] + Math.sin(turn) * 0.72];
    addBox(pile, [spot[0] - 0.09, 8.02, spot[1] - 0.07], [spot[0] + 0.09, 8.12, spot[1] + 0.07], [84, 82, 94]);
  }
  // The right one: a disc close to the ceiling, with a deep drum hanging from it.
  const right = [5.6, 0, -14.4];
  addTurned(pile, right, [[2.42, 9.9, steel], [2.46, 9.6, [110, 108, 120]], [2.48, 9.56, [50, 50, 59]], [2.4, 9.5, [78, 77, 88]], [1.9, 9.48, [66, 65, 75]], [1.24, 9.46, [52, 51, 60]], [1.22, 8.9, [98, 95, 107]], [1.22, 8.8, [44, 41, 48]], [1.2, 8.78, [74, 58, 58]], [1.2, 8.05, [40, 38, 46]], [1.23, 8.02, [134, 129, 143]], [1.23, 7.86, [44, 42, 50]], [1.2, 7.84, [186, 178, 194]], [1.26, 7.8, [190, 182, 198]], [1.26, 7.56, [150, 143, 157]], [1.2, 7.5, [168, 160, 176]], [0.44, 7.48, [60, 58, 68]], [0.4, 7.5, [142, 136, 150]], [0.26, 7.5, [40, 40, 48]], [0.2, 7.52, [150, 144, 158]], [0.01, 7.5]], sides, lightInRoom, wearAt);
  // Threads round the woven part, and what it mirrors of the windows.
  for (let thread = 0; thread < 9; thread += 1) {
    addTurned(pile, right, [[1.212, 8.1 + thread * 0.075, blend([50, 44, 52], [112, 80, 72], (thread % 3) / 2)], [1.212, 8.13 + thread * 0.075]], sides, lightInRoom, wearAt);
  }
  addSheet(pile, 12, 5, function onGleam(columnShare, rowShare) {
    // A dim curved window of light on the drum, brightest in its middle.
    const turn = 1.45 + columnShare * 0.62;
    const strong = Math.pow(Math.sin(Math.PI * columnShare) * Math.sin(Math.PI * rowShare), 1.6);
    const bars = 0.75 + 0.25 * Math.cos(columnShare * 38);
    return { place: [right[0] + Math.cos(turn) * 1.222, 8.14 + rowShare * 0.56, right[2] + Math.sin(turn) * 1.222], spot: [columnShare, rowShare], colour: blend([64, 52, 56], [128, 176, 180], strong * bars) };
  }, noLight);
  addTurned(pile, [0.2, 0, -11.5], [[1.9, 9.98, steel], [1.95, 9.8, [96, 92, 102]], [1.88, 9.74, [216, 206, 222]], [1.5, 9.735, [120, 114, 126]], [1.46, 9.735, [204, 195, 211]], [0.02, 9.72]], sides, lightInRoom, wearAt);
}

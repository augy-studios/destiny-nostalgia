// Fishing: the great cloth sphere that hangs over the lake in the Sunken Lair, with the
// steel collar and the glowing shield under it and the cables that hold it (see
// ponds/sunken-lair.js).
//
// Everything is in the places of the drawing described in sunken-lair-cave.js.

import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { VEIL_COLOUR, blend, inkOf } from "./sunken-lair-cave.js";

// The sphere: its middle, and how far it reaches across and down.
const BALL = { across: 683, down: 332, wide: 266, tall: 252 };
// Which way its top leans: away from you, since you look up at it.
const TOP_WAY = [0.03, 0.87, -0.49];
// The middle of the round panel on its upper front, as a way out from the middle.
const PANEL_WAY = [-0.13, 0.62, 0.773];

// How much alike two ways are, -1 to 1.
function likeness(one, other) {
  return one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
}

/* ------------------------------------------------------------------ */
/* The cloth                                                            */
/* ------------------------------------------------------------------ */

// How the red cloth and the cream cloth look from the shaded side round to the sun.
const RED_CLOTH = [[-1, [52, 34, 56]], [-0.7, [78, 36, 52]], [-0.2, [104, 38, 44]], [0.12, [122, 42, 42]], [0.42, [152, 60, 50]], [0.6, [202, 94, 70]], [0.76, [246, 168, 116]], [0.92, [255, 232, 190]], [1.2, [255, 246, 226]]];
const CREAM_CLOTH = [[-1, [62, 60, 84]], [-0.5, [96, 86, 98]], [0, [160, 134, 124]], [0.35, [188, 160, 148]], [0.6, [230, 212, 200]], [0.9, [255, 246, 236]], [1.2, [255, 250, 244]]];

// The colour in one of those rows at a place along it.
function clothColour(rows, place) {
  for (let index = 1; index < rows.length; index += 1) {
    if (place <= rows[index][0]) {
      const from = rows[index - 1];
      return blend(from[1], rows[index][1], Math.min(1, Math.max(0, (place - from[0]) / (rows[index][0] - from[0]))));
    }
  }
  return rows[rows.length - 1][1];
}

// The colour of the sphere at a place in the drawing, with how much of it there is.
function ballAt(tile, across, down) {
  const aside = (across - BALL.across) / BALL.wide;
  const up = (BALL.down - down) / BALL.tall;
  const away = Math.sqrt(aside * aside + up * up);
  if (away > 1.01) {
    return [70, 36, 46, 0];
  }
  const way = [aside, up, Math.sqrt(Math.max(0, 1 - away * away))];
  // The cloth has two broad soft folds round the panel, and bulges before each.
  const turn = Math.acos(Math.min(1, Math.max(-1, likeness(way, PANEL_WAY))));
  let bulge = 0;
  let fold = 0;
  for (const place of [0.69, 0.98]) {
    bulge += 0.1 * smoothStep(place - 0.24, place - 0.04, turn) * smoothStep(place + 0.01, place - 0.03, turn);
    fold = Math.max(fold, smoothStep(place - 0.02, place + 0.01, turn) * smoothStep(place + 0.16, place + 0.01, turn));
  }
  let sun = way[0] * 0.95 + way[1] * 0.2 + bulge * (way[0] + 0.45);
  sun += (noiseAt(tile, across * 0.9, down * 0.9) - 0.5) * 0.12;
  const isCream = likeness(way, TOP_WAY) + (noiseAt(tile, across * 0.5 + 60, 12) - 0.5) * 0.05 > 0.36;
  let colour = clothColour(RED_CLOTH, sun);
  if (isCream) {
    colour = clothColour(CREAM_CLOTH, sun);
  }
  colour = blend(colour, [50, 26, 38], 0.42 * fold);
  // The weave, and dirt that runs down it.
  const weave = noiseAt(tile, across * 6, down * 6);
  const dirt = noiseAt(tile, across * 1.6 + 30, down * 0.4 + 90);
  const tone = (0.88 + 0.24 * weave) * (0.84 + 0.26 * dirt);
  colour = [colour[0] * tone, colour[1] * tone, colour[2] * tone];
  // Low down a red glow comes up off the lamps; the left side fades into blue mist.
  colour = blend(colour, [150, 40, 44], 0.3 * smoothStep(-0.15, -0.6, up) * smoothStep(0.7, 0.1, Math.abs(aside)));
  colour = blend(colour, [58, 62, 92], 0.42 * smoothStep(-0.55, -1, aside));
  // The dark ring of girders round the panel.
  const girder = smoothStep(0.345, 0.355, turn) * smoothStep(0.445, 0.435, turn);
  if (girder > 0) {
    const around = Math.atan2(way[1] - PANEL_WAY[1], way[0] - PANEL_WAY[0]);
    let steel = [30, 33, 52];
    if (Math.abs(turn - 0.36) < 0.007 || Math.abs(turn - 0.43) < 0.006 || Math.abs(Math.sin(around * 15)) < 0.12) {
      steel = [98, 88, 100];
    }
    colour = blend(colour, blend(steel, [250, 220, 180], 0.5 * smoothStep(0.55, 0.9, sun)), girder);
  }
  return [colour[0], colour[1], colour[2], 255 * smoothStep(1.006, 0.994, away)];
}

// The edges of a ball made of triangles: an icosahedron with each of its faces split into
// `split` rows. Each edge is [from, to], two ways out from the ball's middle.
function latticeEdges(split) {
  const golden = (1 + Math.sqrt(5)) / 2;
  const corners = [[-1, golden, 0], [1, golden, 0], [-1, -golden, 0], [1, -golden, 0], [0, -1, golden], [0, 1, golden], [0, -1, -golden], [0, 1, -golden], [golden, 0, -1], [golden, 0, 1], [-golden, 0, -1], [-golden, 0, 1]];
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const edges = [];
  for (const face of faces) {
    const [first, second, third] = face.map((corner) => {
      return corners[corner];
    });
    // A place inside the face, pushed out to the ball.
    const placeAt = (along, up) => {
      const place = [0, 1, 2].map((axis) => {
        return first[axis] + ((second[axis] - first[axis]) * along + (third[axis] - first[axis]) * up) / split;
      });
      const long = Math.hypot(place[0], place[1], place[2]);
      // Turned a little, so that no line stands upright.
      const spin = [place[0] * 0.92 + place[2] * 0.39, place[1], place[2] * 0.92 - place[0] * 0.39];
      return [spin[0] / long, (spin[1] * 0.95 - spin[2] * 0.31) / long, (spin[2] * 0.95 + spin[1] * 0.31) / long];
    };
    for (let up = 0; up < split; up += 1) {
      for (let along = 0; along < split - up; along += 1) {
        edges.push([placeAt(along, up), placeAt(along + 1, up)], [placeAt(along, up), placeAt(along, up + 1)], [placeAt(along + 1, up), placeAt(along, up + 1)]);
      }
    }
  }
  return edges;
}

// The thin cords laid over the cloth, with a dark knot where they meet.
function addLattice(pen, random) {
  // Where a way out from the sphere's middle is in the drawing.
  const placeOf = (way) => {
    return [BALL.across + way[0] * BALL.wide, BALL.down - way[1] * BALL.tall];
  };
  for (const edge of latticeEdges(3)) {
    if (edge[0][2] < 0.04 || edge[1][2] < 0.04) {
      continue;
    }
    const middle = [0, 1, 2].map((axis) => {
      return ((edge[0][axis] + edge[1][axis]) / 2) * 1.02;
    });
    const sun = smoothStep(0.2, 0.8, middle[0]);
    drawLine(pen, [placeOf(edge[0]), placeOf(middle), placeOf(edge[1])], 1.1, inkOf(blend([186, 150, 140], [255, 240, 214], sun), 0.24 + 0.22 * random()));
    const knot = placeOf(edge[0]);
    pen.fillStyle = "rgba(24, 20, 30, 0.9)";
    pen.beginPath();
    pen.arc(knot[0], knot[1], 2.1, 0, Math.PI * 2);
    pen.fill();
  }
}

/* ------------------------------------------------------------------ */
/* The collar                                                           */
/* ------------------------------------------------------------------ */

// The points round an ellipse ([across, down, reach across, reach down]) from one turn
// to another, 0 on its right and a quarter turn at its foot.
function arcOf(ellipse, from, to) {
  const points = [];
  const steps = 40;
  for (let step = 0; step <= steps; step += 1) {
    const turn = from + ((to - from) * step) / steps;
    points.push([ellipse[0] + Math.cos(turn) * ellipse[2], ellipse[1] + Math.sin(turn) * ellipse[3]]);
  }
  return points;
}

// An ellipse `share` of the way from one to another.
function between(from, to, share) {
  return from.map((value, index) => {
    return value + (to[index] - value) * share;
  });
}

// The steel collar under the sphere, seen from below: a broad worn band, a lip, a row of
// lit window panes, and the blue-violet shield in its mouth.
function addCollar(pen, random) {
  const full = Math.PI * 2;
  const band = [668, 516, 186, 72];
  const lip = [660, 574, 160, 88];
  const inner = [661, 566, 128, 62];
  const mouth = [662, 558, 104, 44];
  // The band's upper edge is worn plates.
  fillShape(pen, arcOf(band, Math.PI, full).concat(arcOf(lip, 0, Math.PI)), "rgb(38, 37, 56)");
  const shade = pen.createLinearGradient(480, 0, 860, 0);
  shade.addColorStop(0, "rgba(40, 44, 70, 0.9)");
  shade.addColorStop(0.4, "rgba(52, 48, 66, 0.5)");
  shade.addColorStop(0.8, "rgba(104, 74, 76, 0.55)");
  shade.addColorStop(1, "rgba(222, 164, 126, 0.85)");
  fillShape(pen, arcOf(band, Math.PI, full).concat(arcOf(between(band, lip, 0.34), full, Math.PI)), shade);
  for (let plate = 0; plate < 30; plate += 1) {
    const turn = Math.PI + (plate / 30) * Math.PI;
    const low = between(band, lip, 0.32);
    const tone = random();
    const outline = arcOf(band, turn, turn + 0.09).concat(arcOf(low, turn + 0.09, turn));
    fillShape(pen, outline, inkOf(blend([26, 26, 40], [150, 122, 116], tone), 0.24));
  }
  drawLine(pen, arcOf(band, Math.PI, full), 3, "rgba(120, 100, 104, 0.95)");
  drawLine(pen, arcOf(between(band, lip, 0.34), Math.PI, full), 2.6, "rgba(16, 17, 28, 0.95)");
  drawLine(pen, arcOf(between(band, lip, 0.42), Math.PI, full), 1.4, "rgba(96, 88, 106, 0.8)");
  // Two round vents with spokes on the lower half of the band.
  for (const vent of [[-1.98, 9], [-0.98, 9]]) {
    const place = arcOf(between(band, lip, 0.7), vent[0], vent[0])[0];
    pen.fillStyle = "rgba(14, 15, 26, 1)";
    pen.beginPath();
    pen.ellipse(place[0], place[1], vent[1], vent[1] * 0.92, 0, 0, full);
    pen.fill();
    for (let spoke = 0; spoke < 6; spoke += 1) {
      drawLine(pen, [place, [place[0] + Math.cos(spoke * 1.05) * vent[1], place[1] + Math.sin(spoke * 1.05) * vent[1]]], 1.2, "rgba(88, 80, 96, 0.9)");
    }
  }
  // Underneath: the lip and the slope up to the mouth.
  fillShape(pen, arcOf(lip, 0, full), "rgb(33, 33, 52)");
  drawLine(pen, arcOf(lip, 0, Math.PI), 4, "rgba(84, 80, 106, 1)");
  drawLine(pen, arcOf(lip, Math.PI, full), 2, "rgba(66, 62, 84, 0.9)");
  fillShape(pen, arcOf(inner, 0, full), "rgb(24, 25, 42)");
  drawLine(pen, arcOf(inner, 0, full), 2.2, "rgba(76, 74, 104, 0.95)");
  // Panes in groups of four round the near side, and spars between the groups.
  const pane = between(lip, inner, 0.24);
  const paneTop = between(lip, inner, 0.9);
  for (let group = 0; group < 9; group += 1) {
    const start = 0.22 + group * 0.305;
    drawLine(pen, [arcOf(lip, start - 0.045, start - 0.045)[0], arcOf(inner, start - 0.045, start - 0.045)[0]], 3, "rgba(70, 66, 90, 1)");
    for (let glass = 0; glass < 4; glass += 1) {
      const from = start + glass * 0.055;
      const outline = arcOf(paneTop, from, from + 0.043).concat(arcOf(pane, from + 0.043, from));
      fillShape(pen, outline, inkOf(blend([74, 62, 78], [150, 118, 112], random()), 0.95));
    }
  }
  // The shield: rings and spokes of pale light on blue-violet.
  fillShape(pen, arcOf(mouth, 0, full), "rgb(38, 41, 84)");
  const glow = pen.createRadialGradient(662, 558, 4, 662, 558, 104);
  glow.addColorStop(0, "rgba(104, 112, 196, 0.9)");
  glow.addColorStop(0.35, "rgba(70, 76, 152, 0.6)");
  glow.addColorStop(1, "rgba(58, 60, 140, 0.1)");
  fillShape(pen, arcOf(mouth, 0, full), glow);
  for (const share of [0.2, 0.42, 0.7, 0.9]) {
    drawLine(pen, arcOf([mouth[0], mouth[1], mouth[2] * share, mouth[3] * share], 0, full), 1, "rgba(128, 136, 206, 0.4)");
  }
  for (let spoke = 0; spoke < 14; spoke += 1) {
    const turn = spoke * 0.4488;
    drawLine(pen, [arcOf([mouth[0], mouth[1], mouth[2] * 0.42, mouth[3] * 0.42], turn, turn)[0], arcOf(mouth, turn, turn)[0]], 0.9, "rgba(118, 126, 196, 0.3)");
  }
  drawLine(pen, arcOf(mouth, 0, full), 4, "rgba(19, 20, 34, 1)");
  // Red hoses: along the band, and hanging over the lip in long loops. Each is where it
  // starts, two places that pull it aside, and where it ends.
  for (const hose of [[[590, 506], [640, 498], [690, 502], [738, 512]], [[556, 524], [540, 566], [552, 604], [562, 632]], [[660, 504], [650, 520], [652, 550], [660, 566]], [[838, 556], [836, 590], [826, 612], [806, 630]], [[704, 640], [698, 650], [700, 656], [706, 660]]]) {
    pen.beginPath();
    pen.moveTo(hose[0][0], hose[0][1]);
    pen.bezierCurveTo(hose[1][0], hose[1][1], hose[2][0], hose[2][1], hose[3][0], hose[3][1]);
    pen.lineWidth = 3;
    pen.strokeStyle = "rgba(150, 62, 50, 0.95)";
    pen.stroke();
  }
}

/* ------------------------------------------------------------------ */
/* Cables                                                               */
/* ------------------------------------------------------------------ */

// A cable that hangs a little between two places.
export function addCable(pen, from, to, sag, wide, colour) {
  const points = [];
  for (let step = 0; step <= 12; step += 1) {
    const share = step / 12;
    points.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share + Math.sin(share * Math.PI) * sag]);
  }
  drawLine(pen, points, wide, colour);
}

// A tiny red lamp with its glow.
export function addLamp(pen, across, down, size) {
  const glow = pen.createRadialGradient(across, down, 0, across, down, size * 4);
  glow.addColorStop(0, "rgba(255, 90, 70, 0.85)");
  glow.addColorStop(1, "rgba(255, 60, 60, 0)");
  pen.fillStyle = glow;
  pen.fillRect(across - size * 4, down - size * 4, size * 8, size * 8);
  pen.fillStyle = "rgba(255, 196, 170, 1)";
  pen.beginPath();
  pen.arc(across, down, size * 0.7, 0, Math.PI * 2);
  pen.fill();
}

// The cables: [from, to, how far it hangs].
const CABLES = [
  [[442, 150], [560, 470], 6], [[486, 148], [536, 372], 4], [[576, 110], [620, 392], 6], [[590, 108], [652, 470], 8], [[655, 94], [640, 180], 0], [[712, 90], [708, 480], 10], [[752, 74], [730, 210], 4], [[852, 128], [752, 440], 6], [[866, 140], [786, 372], 6], [[884, 148], [806, 306], 4], [[900, 180], [820, 470], 10],
  [[386, 206], [470, 300], 14], [[368, 222], [450, 330], 18], [[318, 330], [520, 480], 20], [[316, 352], [500, 540], 26], [[322, 424], [500, 556], 14], [[318, 440], [540, 500], 22], [[330, 300], [474, 440], 16], [[322, 486], [490, 520], 12],
  [[1080, 250], [900, 420], 6], [[1076, 270], [880, 470], 8], [[1100, 256], [850, 530], 10], [[1030, 300], [920, 396], 4], [[1090, 400], [840, 556], 14], [[1096, 420], [830, 574], 10], [[1064, 380], [900, 470], 8],
];

// Cables from the sphere to the rock, tangles of loose wire on them, and lamps.
function addCables(pen, random) {
  for (const cable of CABLES) {
    // Those on the right catch the light.
    let colour = "rgba(20, 18, 28, 0.95)";
    if (cable[0][0] > 1000) {
      colour = "rgba(150, 118, 112, 0.7)";
    }
    addCable(pen, cable[0], cable[1], cable[2], 1.2 + random() * 1.5, colour);
  }
  for (const tangle of [[[372, 214], [440, 250]], [[330, 330], [500, 470]], [[320, 440], [480, 510]], [[600, 150], [630, 390]], [[860, 140], [760, 420]], [[400, 430], [506, 552]]]) {
    for (let wire = 0; wire < 9; wire += 1) {
      const start = random() * 0.8;
      const end = start + 0.1 + random() * 0.24;
      const from = [tangle[0][0] + (tangle[1][0] - tangle[0][0]) * start, tangle[0][1] + (tangle[1][1] - tangle[0][1]) * start];
      const to = [tangle[0][0] + (tangle[1][0] - tangle[0][0]) * end, tangle[0][1] + (tangle[1][1] - tangle[0][1]) * end];
      addCable(pen, [from[0] + (random() - 0.5) * 10, from[1]], [to[0] + (random() - 0.5) * 10, to[1]], 8 + random() * 26, 0.9, "rgba(18, 17, 26, 0.9)");
    }
  }
  for (const lamp of [[510, 341], [647, 443], [756, 437], [782, 354], [620, 389], [820, 470], [540, 500], [533, 359], [958, 510], [1003, 483]]) {
    addLamp(pen, lamp[0], lamp[1], 1.3);
  }
}

/* ------------------------------------------------------------------ */
/* The picture                                                          */
/* ------------------------------------------------------------------ */

// The sphere with everything on it. `step` is how coarse its cloth is painted.
export function paintSphere(random, tile, scale, step) {
  const picture = openPicture(300, 60, 1110, 690, scale);
  const { pen } = picture;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  const area = { left: 410, top: 70, right: 956, bottom: 590 };
  const soft = paintSoftly(area, step, (across, down) => {
    return ballAt(tile, across, down);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, area.left, area.top, area.right - area.left, area.bottom - area.top);
  addLattice(pen, random);
  addCollar(pen, random);
  addCables(pen, random);
  // Dark growth hanging from the roof in front of it, in clumps: [across, how far down it
  // hangs, how wide it is].
  for (const clump of [[504, 74, 9], [521, 196, 13], [543, 128, 14], [566, 84, 12], [584, 52, 9]]) {
    for (let strand = 0; strand < 17; strand += 1) {
      const aside = random() + random() - 1;
      const across = clump[0] + aside * clump[2];
      const top = 150 - (clump[0] - 500) * 0.42 - 8 - random() * 34;
      const long = clump[1] * (1.12 - Math.abs(aside) * 0.9) * (0.55 + random() * 0.5) + 20;
      for (let along = 0; along < long; along += 3.6) {
        const thin = 1.15 - along / long;
        pen.fillStyle = inkOf(blend([30, 25, 30], [17, 16, 23], smoothStep(0, 30, along)), 0.9);
        pen.beginPath();
        pen.ellipse(across - along * 0.05 + (random() - 0.5) * 12 * thin, top + along, 1 + random() * 2.2, 1.4 + random() * 1.8, random() * 3, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  // Weeds that have grown on its sunny side, and dark ones under them.
  for (let weed = 0; weed < 260; weed += 1) {
    const share = random();
    const across = 868 + share * 78;
    const top = 372 + Math.abs(share - 0.4) * 60 + random() * 90;
    const long = 20 + random() * 70;
    const light = 0.35 + 0.6 * share * random();
    for (let along = 0; along < long; along += 3.4) {
      pen.fillStyle = inkOf(blend([38, 48, 38], [150, 160, 84], light), 0.9);
      pen.beginPath();
      pen.ellipse(across + (random() - 0.5) * 5, top + along, 1 + random() * 1.8, 1.2 + random() * 1.6, random() * 3, 0, Math.PI * 2);
      pen.fill();
    }
  }
  for (const strand of [[876, 500, 588], [888, 500, 640], [892, 520, 668], [912, 500, 626], [918, 520, 610]]) {
    for (let along = strand[1]; along < strand[2]; along += 2.4) {
      const wide = 3.4 * (1 - (along - strand[1]) / (strand[2] - strand[1])) + 0.8;
      pen.fillStyle = "rgba(24, 28, 38, 0.92)";
      pen.fillRect(strand[0] - wide / 2 + (random() - 0.5) * 1.6, along, wide, 3);
    }
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

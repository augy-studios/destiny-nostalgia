// Fishing: the great cloth sphere that hangs over the lake in the Sunken Lair, with the
// steel collar under it and the cables that hold it (see ponds/sunken-lair.js).
//
// Everything is in the places of the drawing described in sunken-lair-cave.js.

import { blend, inkOf } from "../scene-cave.js";
import { drawLine, fillShape, finishPicture, openPicture, paintSoftly } from "../scene-paintings.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { VEIL_COLOUR } from "./sunken-lair-cave.js";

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
  // The body behind the second fold shows on the right, where the cream comes further down.
  const back = smoothStep(0.96, 1.12, turn) * smoothStep(0.05, 0.4, aside);
  const isCream = likeness(way, TOP_WAY) + (noiseAt(tile, across * 0.5 + 60, 12) - 0.5) * 0.05 > 0.36 - 0.17 * back;
  let colour = clothColour(RED_CLOTH, sun);
  if (isCream) {
    colour = clothColour(CREAM_CLOTH, sun);
  }
  colour = blend(colour, [50, 26, 38], (0.42 + 0.3 * smoothStep(0.1, 0.5, aside)) * fold);
  colour = blend(colour, [255, 203, 144], 0.5 * smoothStep(0.9, 0.95, turn) * smoothStep(0.975, 0.955, turn) * smoothStep(0.15, 0.5, aside));
  // The weave, and dirt that runs down it.
  const weave = noiseAt(tile, across * 6, down * 6);
  const dirt = noiseAt(tile, across * 1.6 + 30, down * 0.4 + 90);
  const tone = (0.88 + 0.24 * weave) * (0.84 + 0.26 * dirt);
  colour = [colour[0] * tone, colour[1] * tone, colour[2] * tone];
  // In patches the cloth shows how it is sewn, like small bricks.
  const patch = smoothStep(0.56, 0.68, noiseAt(tile, across * 0.8 + 140, down * 0.8 + 30)) * Math.max(smoothStep(0.36, 0.3, turn), smoothStep(-0.42, -0.6, up), smoothStep(0.66, 0.7, turn) * smoothStep(0.8, 0.76, turn));
  if (patch > 0 && !isCream) {
    const row = Math.floor(down / 2.6);
    const isJoint = (down / 2.6) % 1 < 0.28 || (across / 5.2 + (row % 2) * 0.5) % 1 < 0.16;
    if (isJoint) {
      colour = blend(colour, [196, 92, 84], 0.42 * patch);
    }
  }
  // A thin seam round the middle of the panel, and short ones from it to the ring.
  const around = Math.atan2(way[1] - PANEL_WAY[1], way[0] - PANEL_WAY[0]);
  if (turn < 0.4) {
    const spoke = Math.abs(((around / Math.PI) * 5 + 20) % 1 - 0.5) * turn * 1.2;
    const seam = Math.max(smoothStep(0.006, 0.002, Math.abs(turn - 0.2)), smoothStep(0.2, 0.21, turn) * smoothStep(0.006, 0.002, spoke));
    colour = blend(colour, [44, 24, 36], 0.5 * seam);
  }
  // Low down a red glow comes up off the lamps; the left side fades into blue mist.
  colour = blend(colour, [150, 40, 44], 0.3 * smoothStep(-0.15, -0.6, up) * smoothStep(0.7, 0.1, Math.abs(aside)));
  colour = blend(colour, [58, 62, 92], 0.42 * smoothStep(-0.55, -1, aside));
  // The dark ring of girders round the panel.
  const girder = smoothStep(0.39, 0.4, turn) * smoothStep(0.49, 0.48, turn);
  if (girder > 0) {
    // Two thin rims, with struts that go to and fro between them.
    const reach = (turn - 0.4) / 0.08;
    const strut = Math.abs((((around / Math.PI) * 15 + 30) % 1) * 2 - 1);
    let steel = [20, 28, 47];
    if (Math.abs(reach) < 0.09 || Math.abs(reach - 1) < 0.09 || Math.abs(strut - reach) < 0.12) {
      steel = [80, 74, 90];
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
  // Two faces share each line between them, so remember which are in already.
  const known = new Set();
  const addEdge = (from, to) => {
    const name = [from, to].map((place) => {
      return place.map((part) => {
        return Math.round(part * 1000) + 0;
      }).join(",");
    }).sort().join(" ");
    if (!known.has(name)) {
      known.add(name);
      edges.push([from, to]);
    }
  };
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
        addEdge(placeAt(along, up), placeAt(along + 1, up));
        addEdge(placeAt(along, up), placeAt(along, up + 1));
        addEdge(placeAt(along + 1, up), placeAt(along, up + 1));
      }
    }
  }
  return edges;
}

// The thin cords laid over the cloth, with a dark knot where they meet.
function addLattice(pen, random) {
  // Where a way out from the sphere's middle is in the drawing.
  const placeOf = (way) => {
    return [BALL.across + way[0] * BALL.wide * 1.012, BALL.down - way[1] * BALL.tall * 1.012];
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

// Worn steel plates between two ellipses, streaked with dirt and lit from the right.
function addPlates(pen, random, outer, inner) {
  const count = 22;
  for (let plate = 0; plate < count; plate += 1) {
    const start = (plate / count) * Math.PI * 2;
    const end = start + (Math.PI * 2) / count;
    const lit = 0.2 + 0.2 * Math.cos(start) + 0.1 * Math.sin(start) + (random() - 0.5) * 0.06;
    fillShape(pen, arcOf(outer, start, end).concat(arcOf(inner, end, start)), inkOf(blend([25, 27, 43], [122, 98, 102], Math.max(0, lit)), 1));
    for (let streak = 0; streak < 5; streak += 1) {
      const turn = start + random() * (end - start);
      const from = random() * 0.6;
      drawLine(pen, [arcOf(between(outer, inner, from), turn, turn)[0], arcOf(between(outer, inner, from + 0.4), turn, turn)[0]], 1.5 + random() * 4, "rgba(16, 12, 18, " + (0.05 + random() * 0.12).toFixed(2) + ")");
    }
    drawLine(pen, [arcOf(outer, start, start)[0], arcOf(inner, start, start)[0]], 0.8, "rgba(12, 10, 16, 0.75)");
  }
}

// The bare steel high up inside the collar: a dish of dark panels in rings, with thin ribs
// that run in to a round hub and one tiny lamp. `dish` is its outer edge, an ellipse as
// arcOf() takes them.
function addDish(pen, random, dish) {
  const full = Math.PI * 2;
  // The part of the dish `share` of the way out from its middle, which lies further in.
  function ringOf(share) {
    return [dish[0], dish[1] - 8 * (1 - share), dish[2] * share, dish[3] * share];
  }
  // Its rings: [outer edge, inner edge, how many panels, how pale].
  for (const ring of [[1, 0.9, 40, 0.2], [0.9, 0.62, 16, 0.5], [0.62, 0.54, 32, 0.24], [0.54, 0.34, 16, 0.42], [0.34, 0.27, 24, 0.7]]) {
    const [from, to, panels, pale] = ring;
    for (let panel = 0; panel < panels; panel += 1) {
      const start = (panel / panels) * full + from;
      const end = start + full / panels;
      // Light comes up off the lake, onto the far side of the dish.
      const lit = pale + 0.16 * Math.sin(start) + (random() - 0.5) * 0.12;
      fillShape(pen, arcOf(ringOf(from), start, end).concat(arcOf(ringOf(to), end, start)), inkOf(blend([22, 25, 40], [82, 82, 104], Math.max(0, lit)), 1));
      drawLine(pen, [arcOf(ringOf(from), start, start)[0], arcOf(ringOf(to), start, start)[0]], 0.7, "rgba(12, 13, 22, 0.85)");
    }
    drawLine(pen, arcOf(ringOf(from), 0, full), 1.4, "rgba(12, 13, 22, 0.95)");
    drawLine(pen, arcOf(ringOf(from - 0.02), 0, full), 0.6, "rgba(112, 108, 126, 0.5)");
  }
  for (let rib = 0; rib < 16; rib += 1) {
    const turn = rib * (full / 16) + 0.9;
    drawLine(pen, [arcOf(ringOf(0.88), turn, turn)[0], arcOf(ringOf(0.34), turn, turn)[0]], 0.9, "rgba(116, 110, 126, 0.6)");
  }
  fillShape(pen, arcOf(ringOf(0.27), 0, full), "rgb(30, 38, 58)");
  drawLine(pen, arcOf(ringOf(0.27), 0, full), 1, "rgba(150, 128, 128, 0.7)");
  pen.fillStyle = "rgba(196, 206, 220, 0.9)";
  pen.beginPath();
  pen.ellipse(dish[0], dish[1] - 8, 1.3, 0.9, 0, 0, full);
  pen.fill();
}

// The collar's shapes, each an ellipse as arcOf() takes them: the top of its skirt, its
// lower rim, and the hole in the ring of plates under it.
const SKIRT = [668, 516, 186, 72];
const RIM = [660, 574, 160, 88];
const HOLE = [661, 571, 131, 69];
// How tall the wall inside the hole is, on its far side.
const WALL_TALL = 33;

// What shows through the hole: the far wall with its lit window panes, and the ceiling
// over it with the dish of steel, part hidden by the near edge.
function addInside(pen, random) {
  const full = Math.PI * 2;
  const top = [HOLE[0], HOLE[1] - WALL_TALL, HOLE[2] * 0.97, HOLE[3] * 0.95];
  pen.save();
  pen.beginPath();
  for (const point of arcOf(HOLE, 0, full)) {
    pen.lineTo(point[0], point[1]);
  }
  pen.clip();
  fillShape(pen, arcOf(HOLE, 0, full), "rgb(20, 23, 37)");
  // Panes in groups of five and six, with a dark bracket after every group.
  let turn = 0.26;
  for (let group = 0; group < 6; group += 1) {
    const count = 5 + (group % 2);
    for (let pane = 0; pane < count; pane += 1) {
      const from = turn + pane * 0.062;
      const outline = arcOf(between(HOLE, top, 0.92), from, from + 0.05).concat(arcOf(between(HOLE, top, 0.16), from + 0.05, from));
      // They catch the light in the middle and on the right, and are dull at the ends.
      const lit = smoothStep(0.3, 0.8, from) * smoothStep(2.75, 1.9, from) * (0.55 + 0.45 * random());
      fillShape(pen, outline, inkOf(blend([70, 62, 82], [206, 160, 134], lit), 1));
      // Each is quilted in diamonds.
      for (const share of [0.16, 0.41, 0.66]) {
        for (const slant of [[0, 0.05], [0.05, 0]]) {
          drawLine(pen, [arcOf(between(HOLE, top, share), from + slant[0], from + slant[0])[0], arcOf(between(HOLE, top, share + 0.25), from + slant[1], from + slant[1])[0]], 0.6, "rgba(66, 44, 54, 0.6)");
        }
      }
      drawLine(pen, [arcOf(between(HOLE, top, 0.92), from, from)[0], arcOf(between(HOLE, top, 0.16), from, from)[0]], 0.6, inkOf([226, 190, 164], 0.5 * lit));
    }
    turn += count * 0.062 + 0.014;
    if (group < 5) {
      const spar = turn + 0.012;
      drawLine(pen, [arcOf(HOLE, spar, spar)[0], arcOf(top, spar, spar)[0]], 6, "rgba(18, 20, 33, 1)");
      drawLine(pen, [arcOf(HOLE, spar, spar)[0], arcOf(top, spar, spar)[0]], 2.6, "rgba(78, 72, 92, 1)");
      turn += 0.044;
    }
  }
  // The strip of girders over the panes, then the ceiling, in steps that go up and in.
  drawLine(pen, arcOf(between(HOLE, top, 0.08), 0, Math.PI), 2.4, "rgba(58, 56, 76, 1)");
  for (const step of [[0, 1, [30, 33, 50]], [4, 0.9, [42, 46, 66]], [7, 0.85, [27, 31, 48]], [11, 0.74, [36, 40, 60]]]) {
    const edge = [top[0], top[1] - step[0], top[2] * step[1], top[3] * step[1]];
    fillShape(pen, arcOf(edge, 0, full), inkOf(step[2], 1));
    drawLine(pen, arcOf(edge, 0, Math.PI), 1.2, "rgba(110, 100, 118, 0.75)");
    for (let bar = 0; bar < 34; bar += 1) {
      const place = (bar / 34) * full;
      drawLine(pen, [arcOf(edge, place, place)[0], arcOf([edge[0], edge[1] - 3, edge[2] * 0.93, edge[3] * 0.93], place, place)[0]], 0.7, "rgba(13, 15, 25, 0.7)");
    }
  }
  // Small square amber lamps on that strip.
  for (const place of [0.52, 1.05, 1.57, 2.09, 2.62]) {
    const [across, down] = arcOf(between(HOLE, top, 0.04), place, place)[0];
    const glow = pen.createRadialGradient(across, down, 0, across, down, 7);
    glow.addColorStop(0, "rgba(255, 156, 66, 0.75)");
    glow.addColorStop(1, "rgba(255, 130, 40, 0)");
    pen.fillStyle = glow;
    pen.fillRect(across - 7, down - 7, 14, 14);
    pen.fillStyle = "rgb(255, 206, 140)";
    pen.fillRect(across - 1.5, down - 1.7, 3, 3.4);
  }
  addDish(pen, random, [662, 524, 78, 33]);
  // Dark under the near edge.
  const shade = pen.createLinearGradient(0, HOLE[1] - HOLE[3], 0, HOLE[1] - HOLE[3] + 34);
  shade.addColorStop(0, "rgba(12, 14, 25, 0.9)");
  shade.addColorStop(1, "rgba(12, 14, 25, 0)");
  pen.fillStyle = shade;
  pen.fillRect(HOLE[0] - HOLE[2], HOLE[1] - HOLE[3], HOLE[2] * 2, 34);
  pen.restore();
}

// A ribbed red hose through `places`: where it starts, two places that pull it aside, and
// where it ends.
function addHose(pen, places) {
  const points = [];
  for (let step = 0; step <= 26; step += 1) {
    const share = step / 26;
    const rest = 1 - share;
    points.push([0, 1].map((axis) => {
      return rest ** 3 * places[0][axis] + 3 * rest * rest * share * places[1][axis] + 3 * rest * share * share * places[2][axis] + share ** 3 * places[3][axis];
    }));
  }
  drawLine(pen, points, 4, "rgb(46, 22, 34)");
  drawLine(pen, points, 2.9, "rgb(122, 50, 50)");
  drawLine(pen, points, 0.9, "rgb(178, 92, 86)");
  for (const point of points) {
    pen.fillStyle = "rgba(52, 22, 32, 0.5)";
    pen.beginPath();
    pen.arc(point[0], point[1], 0.8, 0, Math.PI * 2);
    pen.fill();
  }
}

// The steel collar under the sphere, seen from below: a flared skirt of worn plates, an
// upright wall with two ports, a ring of plates under them, and what shows through its hole.
function addCollar(pen, random) {
  const full = Math.PI * 2;
  // The skirt's peeling plates, sunlit on the right.
  fillShape(pen, arcOf(SKIRT, Math.PI, full).concat(arcOf(RIM, 0, Math.PI)), "rgb(33, 33, 49)");
  const low = between(SKIRT, RIM, 0.36);
  for (let plate = 0; plate < 26; plate += 1) {
    const start = Math.PI + (plate / 26) * Math.PI;
    const end = start + Math.PI / 26;
    const lit = 0.24 + 0.16 * random() + 0.5 * smoothStep(1.7 * Math.PI, 2 * Math.PI, start);
    // Its upper edge is broken: no two plates reach equally high.
    const high = between(SKIRT, RIM, -0.05 * random());
    fillShape(pen, arcOf(high, start, end).concat(arcOf(low, end, start)), inkOf(blend([38, 34, 48], [196, 146, 128], lit), 1));
    for (let flake = 0; flake < 3; flake += 1) {
      const turn = start + random() * (end - start);
      const from = 0.05 + random() * 0.25;
      drawLine(pen, [arcOf(between(SKIRT, RIM, from), turn, turn)[0], arcOf(between(SKIRT, RIM, from + 0.08), turn + 0.02, turn + 0.02)[0]], 1 + random() * 3, inkOf(blend([34, 30, 44], [150, 112, 110], random()), 0.4));
    }
    drawLine(pen, [arcOf(high, start, start)[0], arcOf(low, start, start)[0]], 0.8, "rgba(16, 16, 27, 0.8)");
    drawLine(pen, arcOf(high, start + 0.01, end - 0.01), 1.4, inkOf(blend([84, 68, 80], [214, 162, 140], lit), 0.9));
  }
  drawLine(pen, arcOf(low, Math.PI, full), 3, "rgba(13, 15, 26, 0.95)");
  // The upright wall, in tall plates.
  const wall = between(SKIRT, RIM, 0.42);
  const slot = between(SKIRT, RIM, 0.87);
  for (let plate = 0; plate < 11; plate += 1) {
    const start = Math.PI + (plate / 11) * Math.PI;
    const end = start + Math.PI / 11;
    const lit = 0.2 + 0.4 * smoothStep(1.6 * Math.PI, 2 * Math.PI, start) + (random() - 0.5) * 0.1;
    fillShape(pen, arcOf(wall, start, end).concat(arcOf(slot, end, start)), inkOf(blend([26, 28, 44], [122, 98, 100], lit), 1));
    drawLine(pen, [arcOf(wall, start, start)[0], arcOf(slot, start, start)[0]], 0.9, "rgba(13, 15, 26, 0.9)");
    drawLine(pen, [arcOf(wall, start + 0.012, start + 0.012)[0], arcOf(slot, start + 0.012, start + 0.012)[0]], 0.6, "rgba(104, 92, 106, 0.5)");
  }
  drawLine(pen, arcOf(wall, Math.PI, full), 1.3, "rgba(108, 94, 106, 0.8)");
  // Two ports in it, each with a clover of dark holes.
  const ports = [-1.98, -0.98].map((turn) => {
    return arcOf(between(SKIRT, RIM, 0.64), turn, turn)[0];
  });
  for (const port of ports) {
    for (const ring of [[9, "rgb(17, 19, 31)"], [8, "rgb(84, 78, 94)"], [6.6, "rgb(40, 42, 60)"]]) {
      pen.fillStyle = ring[1];
      pen.beginPath();
      pen.ellipse(port[0], port[1], ring[0], ring[0] * 0.92, 0, 0, full);
      pen.fill();
    }
    for (let leaf = 0; leaf < 4; leaf += 1) {
      pen.fillStyle = "rgb(12, 14, 25)";
      pen.beginPath();
      pen.arc(port[0] + Math.cos(leaf * 1.571 + 0.5) * 3.4, port[1] + Math.sin(leaf * 1.571 + 0.5) * 3.2, 2, 0, full);
      pen.fill();
    }
  }
  // Hoses along the wall, and a pair that drops down its middle.
  addHose(pen, [ports[0], [622, 470], [648, 469], [668, 472]]);
  addHose(pen, [ports[1], [728, 472], [700, 469], [672, 472]]);
  addHose(pen, [ports[0], [560, 480], [532, 520], [520, 566]]);
  addHose(pen, [[667, 472], [662, 480], [664, 492], [665, 505]]);
  addHose(pen, [[673, 472], [676, 482], [672, 492], [672, 505]]);
  // The dark slot under the wall, with a thin worn lip.
  drawLine(pen, arcOf(between(SKIRT, RIM, 0.91), Math.PI, full), 4, "rgba(11, 13, 23, 1)");
  for (let chip = 0; chip < 60; chip += 1) {
    const turn = Math.PI + random() * Math.PI;
    drawLine(pen, arcOf(between(SKIRT, RIM, 0.96), turn, turn + 0.02 + random() * 0.04), 0.9, "rgba(150, 116, 112, " + (0.3 + random() * 0.5).toFixed(2) + ")");
  }
  // Underneath: a ring of plates, with heavy brackets that stick out past it.
  fillShape(pen, arcOf(RIM, 0, full), "rgb(27, 29, 45)");
  addPlates(pen, random, RIM, HOLE);
  for (let bracket = 0; bracket < 9; bracket += 1) {
    const turn = 0.16 + bracket * 0.354;
    const out = arcOf(between(RIM, HOLE, -0.13), turn, turn)[0];
    const back = arcOf(between(RIM, HOLE, 0.8), turn, turn)[0];
    drawLine(pen, [out, back], 9, "rgb(17, 18, 30)");
    drawLine(pen, [out, back], 6, "rgb(52, 50, 68)");
    drawLine(pen, [[out[0] + 1.4, out[1]], [back[0] + 1.4, back[1]]], 1.2, "rgba(134, 114, 118, 0.8)");
  }
  drawLine(pen, arcOf(RIM, 0, Math.PI), 2.6, "rgba(92, 84, 100, 1)");
  drawLine(pen, arcOf(RIM, Math.PI, full), 1.4, "rgba(66, 60, 78, 0.9)");
  addInside(pen, random);
  drawLine(pen, arcOf(HOLE, 0, full), 3, "rgba(16, 18, 30, 1)");
  drawLine(pen, arcOf(HOLE, 0.1, Math.PI - 0.1), 1, "rgba(128, 110, 116, 0.8)");
  // Hoses that hang out over the rim and go back up inside.
  for (const turn of [2.62, 2.05, 1.3, 0.52]) {
    const from = arcOf(HOLE, turn + 0.05, turn + 0.05)[0];
    const to = arcOf(HOLE, turn - 0.05, turn - 0.05)[0];
    const hang = arcOf(between(RIM, HOLE, -0.24), turn, turn)[0];
    addHose(pen, [[from[0], from[1] - 24], [hang[0] - 6, hang[1] + 3], [hang[0] + 6, hang[1] + 3], [to[0], to[1] - 20]]);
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

// Where the ropes in front of the sphere meet in a dark knot.
const KNOTS = [[560, 400], [655, 330], [735, 345], [792, 362], [848, 420]];

// The cables: [from, to, how far it hangs]. The first come down from the roof to the knots,
// and go on from there to the collar.
const CABLES = [
  [[442, 150], KNOTS[0], 6], [[486, 148], KNOTS[0], 4], [[576, 110], KNOTS[1], 6], [[590, 108], KNOTS[1], 3], [[712, 90], KNOTS[2], 5], [[852, 128], KNOTS[2], 6], [[866, 140], KNOTS[3], 6], [[884, 148], KNOTS[4], 4], [[900, 180], KNOTS[4], 8],
  [KNOTS[0], [508, 482], 2], [KNOTS[0], [594, 456], 2], [KNOTS[1], [606, 452], 2], [KNOTS[1], [700, 446], 2], [KNOTS[2], [688, 446], 2], [KNOTS[2], [772, 456], 2], [KNOTS[3], [760, 452], 2], [KNOTS[3], [820, 476], 2], [KNOTS[4], [802, 466], 2], [KNOTS[4], [842, 492], 2],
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
  for (const tangle of [[[372, 214], [440, 250]], [[330, 330], [500, 470]], [[320, 440], [480, 510]], [[590, 160], [652, 322]], [[850, 140], [740, 338]], [[400, 430], [506, 552]]]) {
    for (let wire = 0; wire < 9; wire += 1) {
      const start = random() * 0.8;
      const end = start + 0.1 + random() * 0.24;
      const from = [tangle[0][0] + (tangle[1][0] - tangle[0][0]) * start, tangle[0][1] + (tangle[1][1] - tangle[0][1]) * start];
      const to = [tangle[0][0] + (tangle[1][0] - tangle[0][0]) * end, tangle[0][1] + (tangle[1][1] - tangle[0][1]) * end];
      addCable(pen, [from[0] + (random() - 0.5) * 10, from[1]], [to[0] + (random() - 0.5) * 10, to[1]], 8 + random() * 26, 0.9, "rgba(18, 17, 26, 0.9)");
    }
  }
  for (const knot of KNOTS) {
    pen.fillStyle = "rgb(20, 20, 32)";
    pen.beginPath();
    pen.ellipse(knot[0], knot[1], 2.4, 3.6, 0.3, 0, Math.PI * 2);
    pen.fill();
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
  // Ragged curtains of weeds on its sunny side, green at the top and nearly black at their
  // tips: [across, the top, how wide, how long].
  for (const curtain of [[874, 494, 6, 120], [892, 436, 9, 214], [911, 408, 7, 150], [926, 376, 9, 190], [942, 402, 5, 110]]) {
    for (let strand = 0; strand < 26; strand += 1) {
      const aside = random() + random() - 1;
      const top = curtain[1] + Math.abs(aside) * 20 + random() * 22;
      const long = curtain[3] * (0.35 + 0.65 * random()) * (1 - Math.abs(aside) * 0.4);
      const sunny = 0.3 + 0.7 * random();
      for (let along = 0; along < long; along += 3) {
        const share = along / long;
        const wide = 1.6 * (1.2 - share * 0.8);
        pen.fillStyle = inkOf(blend(blend([44, 56, 38], [146, 156, 82], sunny), [28, 38, 54], smoothStep(0.15, 0.8, share)), 0.88);
        pen.beginPath();
        pen.ellipse(curtain[0] + aside * curtain[2] * (1 - share * 0.4) + (random() - 0.5) * 3, top + along, wide * (0.5 + random() * 0.7), wide * (0.6 + random() * 0.6), random() * 3, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  return finishPicture(picture, 0, VEIL_COLOUR);
}

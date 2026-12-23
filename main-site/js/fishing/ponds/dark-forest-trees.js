// Fishing: brushes for the dead trees of the Dark Forest (see ponds/dark-forest-wood.js):
// crooked trunks that taper to horns, thorny branches, and thin ragged spruces.
//
// All but addBark() only paint dark shapes. A whole picture of them is coloured afterwards,
// by colourOver(), so that mist and light lie over all of it at once; addBark() goes over a
// picture that has its colours.

import { inkOf } from "../scene-cave.js";
import { drawLine, fillShape, paintSoftly } from "../scene-paintings.js";
import { curveThrough, stepBetween } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";

const INK = "#0a2230";

// A crooked trunk or thick branch through `path` ([across, down, thickness] each), whose
// edges are knotty: `rough` is how much, as a share of its thickness.
export function addLimb(pen, random, path, rough) {
  let long = 0;
  for (let index = 1; index < path.length; index += 1) {
    long += Math.hypot(path[index][0] - path[index - 1][0], path[index][1] - path[index - 1][1]);
  }
  const points = curveThrough(path, Math.min(26, Math.max(3, Math.round(long / path.length / 7))));
  const left = [];
  const right = [];
  let knotLeft = 0;
  let knotRight = 0;
  for (let index = 0; index < points.length; index += 1) {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const reach = Math.max(0.001, Math.hypot(after[0] - before[0], after[1] - before[1]));
    const aside = [(after[1] - before[1]) / reach, -(after[0] - before[0]) / reach];
    // Knots swell and shrink along the trunk rather than jump about.
    // They matter less on a thick one, whose sides are rounded.
    const half = Math.max(0.35, points[index][2] / 2);
    const lumpy = rough * Math.min(1, 16 / half);
    knotLeft = knotLeft * 0.72 + (random() - 0.5) * lumpy;
    knotRight = knotRight * 0.72 + (random() - 0.5) * lumpy;
    left.push([points[index][0] + aside[0] * half * (1 + knotLeft), points[index][1] + aside[1] * half * (1 + knotLeft)]);
    right.push([points[index][0] - aside[0] * half * (1 + knotRight), points[index][1] - aside[1] * half * (1 + knotRight)]);
  }
  right.reverse();
  fillShape(pen, left.concat(right), INK);
  // Stubs and thorns of broken twigs stand out of its edges, but not of thin twigs or of a
  // great trunk.
  for (const [edge, isTurned] of [[left, false], [right, true]]) {
    for (let index = 1; index < edge.length - 1; index += 1) {
      let thick = points[index][2];
      if (isTurned) {
        thick = points[points.length - 1 - index][2];
      }
      let chance = 0.2;
      if (thick > 22) {
        chance = 0.07;
      }
      if (random() > chance || thick < 9 || thick > 60) {
        continue;
      }
      const from = edge[index];
      const next = edge[index + 1];
      const reach = 1.5 + random() * random() * 13;
      const away = [next[1] - from[1], from[0] - next[0]];
      const gap = Math.max(0.5, Math.hypot(away[0], away[1]));
      const lift = random() * reach;
      fillShape(pen, [[from[0] - away[0] * 0.2, from[1] - away[1] * 0.2], [from[0] + (away[0] / gap) * reach, from[1] + (away[1] / gap) * reach - lift], next], INK);
    }
  }
}

// A thorny dead branch that grows from `from` toward `turn` (radians, 0 to the right and
// under 0 upward), `long` points long and `wide` thick at its start. `look` holds how
// sharply it `kinks`, how much it turns `up` as it grows, how many `twigs` it has, and the
// `smallest` twig worth painting.
export function growBranch(pen, random, from, turn, long, wide, look) {
  const pieces = 5 + Math.floor(random() * 3);
  const path = [[from[0], from[1], wide]];
  let way = turn;
  let spot = from;
  for (let piece = 1; piece <= pieces; piece += 1) {
    const share = piece / pieces;
    way += (random() - 0.5) * look.kinks;
    // Leans back toward straight up, like a horn.
    way += (-Math.PI / 2 - way) * look.up * 0.14;
    const reach = (long / pieces) * (0.7 + random() * 0.6);
    spot = [spot[0] + Math.cos(way) * reach, spot[1] + Math.sin(way) * reach];
    const thick = wide * (1 - share * 0.86);
    path.push([spot[0], spot[1], thick]);
    if (random() < look.twigs && long * 0.5 > look.smallest) {
      let side = 1;
      if (random() < 0.5) {
        side = -1;
      }
      growBranch(pen, random, spot, way + side * (0.45 + random() * 0.75), long * (0.3 + random() * 0.32) * (1.15 - share * 0.5), thick * 0.62, look);
    }
  }
  addLimb(pen, random, path, 0.3);
  // Short thorns all along it.
  pen.strokeStyle = INK;
  pen.lineWidth = Math.max(0.7, Math.min(2.2, wide * 0.24));
  pen.beginPath();
  for (let index = 1; index < path.length; index += 1) {
    for (let thorn = 0; thorn < 2; thorn += 1) {
      const share = random();
      const across = path[index - 1][0] + (path[index][0] - path[index - 1][0]) * share;
      const down = path[index - 1][1] + (path[index][1] - path[index - 1][1]) * share;
      const lean = random() * 6.283;
      const reach = look.smallest * (0.12 + random() * 0.4);
      pen.moveTo(across, down);
      pen.lineTo(across + Math.cos(lean) * reach, down + Math.sin(lean) * reach);
    }
  }
  pen.stroke();
}

// Puts one drooping bough into the path being drawn: it leaves the trunk at `from`, reaches
// `reach` points out to one `side` (-1 or 1), sags toward its tip, and ragged clumps of
// needles about `thick` long hang under it.
function addBough(pen, random, from, side, reach, thick) {
  const droop = reach * (0.22 + random() * 0.4);
  const clumps = Math.min(8, Math.max(2, Math.round(reach / (thick * 0.72))));
  pen.moveTo(from[0] - side * thick * 0.2, from[1] - thick * 0.4);
  pen.lineTo(from[0] + side * reach * 0.5, from[1] + droop * (0.26 + random() * 0.14) - thick * 0.12);
  pen.lineTo(from[0] + side * reach * (1 + random() * 0.08), from[1] + droop + thick * (random() - 0.3) * 0.5);
  for (let clump = clumps; clump > 0; clump -= 1) {
    const out = (clump - 0.3 - random() * 0.4) / clumps;
    const hang = thick * (0.45 + random() * 1.05) * (1.1 - 0.5 * out);
    const lean = side * thick * (random() - 0.25) * 0.5;
    const inner = (clump - 1) / clumps;
    pen.lineTo(from[0] + side * reach * out + lean, from[1] + droop * out * out + hang);
    // The notch before the next clump.
    pen.lineTo(from[0] + side * reach * (inner + 0.12 / clumps), from[1] + droop * inner * inner + thick * random() * 0.34);
  }
  pen.closePath();
}

// A ragged spruce that tapers to a bare spike: drooping boughs hung with clumps of needles,
// closer and shorter toward the top, with gaps where the sky shows through. `half` is how
// far it reaches to each side at its foot, `leaf` how large its clumps are, and `bare` how
// much of it has died (0 to 1).
export function addSpruce(pen, random, across, foot, tall, half, leaf, bare) {
  const lean = (random() - 0.5) * tall * 0.07;
  addLimb(pen, random, [[across, foot, Math.max(1.4, half * 0.26)], [across + lean * 0.4, foot - tall * 0.5, Math.max(1, half * 0.17)], [across + lean, foot - tall, 0.8]], 0.2);
  pen.fillStyle = INK;
  const fullness = [1, 1];
  // How deep its boughs begin to thicken out from the spike.
  const spike = 0.02 + random() * 0.05;
  let down = tall * spike;
  while (down < tall * 0.97) {
    const share = down / tall;
    const thick = leaf * (0.8 + 1.1 * Math.min(1, share * 2));
    const middle = across + lean * (1 - share) * (1 - share * 0.2);
    for (const index of [0, 1]) {
      const side = index * 2 - 1;
      // Some stretches have lost most of their needles, on one side or the other.
      fullness[index] = fullness[index] * 0.7 + 0.3 * (0.25 + random() * 1.4);
      const reach = half * (0.07 + 0.93 * Math.pow(share, 0.82)) * fullness[index] * (0.45 + random() * 0.85);
      const start = [middle, foot - tall + down + (random() - 0.5) * thick];
      if (random() < bare) {
        // A dead bough, with nothing on it.
        fillShape(pen, [[start[0], start[1] - 1], [start[0] + side * reach * 1.1, start[1] + reach * (random() * 0.5 - 0.1)], [start[0], start[1] + leaf * 0.24]], INK);
        continue;
      }
      pen.beginPath();
      addBough(pen, random, start, side, reach, thick);
      pen.fill();
    }
    down += thick * (0.3 + random() * 0.42);
  }
}

// Draws the bark of a trunk along `path`, over what is already painted: ridges and dark
// folds that follow it, twisting a little, and light on its right edge. `colours` holds the
// `fold`'s, the `ridge`'s and the `rim`'s ([red, green, blue] each).
export function addBark(pen, random, path, colours) {
  const points = curveThrough(path, 9);
  const ways = points.map((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const reach = Math.max(0.001, Math.hypot(after[0] - before[0], after[1] - before[1]));
    let way = [(after[1] - before[1]) / reach, -(after[0] - before[0]) / reach];
    if (way[0] < 0) {
      way = [-way[0], -way[1]];
    }
    return way;
  });
  // A line along the trunk, `over` from its left edge (-1) to its right one (1).
  function lineAlong(from, to, over, twist) {
    const line = [];
    for (let index = from; index <= to; index += 1) {
      const wave = over + twist * Math.sin(index * 0.55 + over * 9) + (random() - 0.5) * 0.05;
      const half = (points[index][2] / 2) * Math.max(-0.98, Math.min(0.98, wave));
      line.push([points[index][0] + ways[index][0] * half, points[index][1] + ways[index][1] * half]);
    }
    return line;
  }
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.lineJoin = "round";
  const lines = Math.round(path[Math.floor(path.length / 2)][2] * 0.55);
  for (let count = 0; count < lines; count += 1) {
    const from = Math.floor(random() * (points.length - 3));
    const to = Math.min(points.length - 1, from + 3 + Math.floor(random() * 14));
    const over = random() * 2 - 1;
    const line = lineAlong(from, to, over, 0.07);
    const wide = 1.4 + random() * random() * 6;
    drawLine(pen, line, wide, inkOf(colours.fold, 0.35 + random() * 0.5));
    // The ridge beside the fold is lit more toward the sky's side.
    const lit = 0.12 + 0.5 * smoothStep(-0.4, 0.95, over);
    drawLine(pen, line.map((point) => {
      return [point[0] - wide * 0.75, point[1]];
    }), wide * 0.6, inkOf(colours.ridge, lit * (0.4 + random() * 0.6)));
  }
  for (let piece = 0; piece < 7; piece += 1) {
    const from = Math.floor(random() * (points.length - 4));
    drawLine(pen, lineAlong(from, Math.min(points.length - 1, from + 4 + Math.floor(random() * 7)), 0.93, 0.02), 1 + random() * 1.8, inkOf(colours.rim, 0.15 + random() * 0.35));
  }
  pen.restore();
}

// A bare pole of a dead tree, with a few stubs.
export function addPole(pen, random, across, foot, tall, wide) {
  const bend = (random() - 0.5) * tall * 0.1;
  const path = [[across, foot, wide], [across + bend * 0.3, foot - tall * 0.35, wide * 0.8], [across + bend * 0.2, foot - tall * 0.7, wide * 0.6], [across + bend, foot - tall, wide * 0.24]];
  addLimb(pen, random, path, 0.2);
  pen.strokeStyle = INK;
  pen.lineWidth = Math.max(0.8, wide * 0.24);
  pen.beginPath();
  for (let stub = 0; stub < tall / 26; stub += 1) {
    const share = 0.2 + random() * 0.75;
    const down = foot - tall * share;
    const start = stepBetween([[path[3][1], path[3][0]], [path[2][1], path[2][0]], [path[1][1], path[1][0]], [foot, across]], down);
    let side = 1;
    if (random() < 0.5) {
      side = -1;
    }
    const reach = wide * (0.8 + random() * 2.4);
    pen.moveTo(start, down);
    pen.lineTo(start + side * reach, down - reach * (random() - 0.1));
  }
  pen.stroke();
}

// Colours everything painted so far with colourAt(across, down), worked out for one place
// in every `step` of the drawing's points.
export function colourOver(picture, step, colourAt) {
  const { pen } = picture;
  const soft = paintSoftly(picture, step, colourAt);
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.imageSmoothingEnabled = true;
  pen.drawImage(soft, picture.left, picture.top, picture.right - picture.left, picture.bottom - picture.top);
  pen.restore();
}

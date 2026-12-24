// Fishing: worn stone painted for the Simulant Past (see ponds/simulant-past.js): dirt,
// block courses and stains for the Vex stonework, the stones that float with earth on
// their backs and roots below, and the dark rocks in the sand.
//
// Everything is in the places of the drawing described in simulant-past-sky.js.

import { drawLine, fillShape, paintSoftly } from "../scene-paintings.js";
import { noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { blend, inkOf } from "./simulant-past-sky.js";

// How many canvas points wide and high a sheet of dirt is, and how many of them one of
// the drawing's points takes when the sheet is laid on stone.
const GRIME_SIZE = 512;
const GRIME_DETAIL = 2;

const LIGHT_INK = "rgba(244, 250, 255, ";

/* ------------------------------------------------------------------ */
/* Dirt                                                                 */
/* ------------------------------------------------------------------ */

// A sheet of dirt that repeats: blotches, streaks that ran down with the rain, grain and
// pits, as dark and pale marks with nothing between them, to lay over any colour.
function paintBlotches(tile) {
  const canvas = document.createElement("canvas");
  canvas.width = GRIME_SIZE;
  canvas.height = GRIME_SIZE;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(GRIME_SIZE, GRIME_SIZE);
  for (let row = 0; row < GRIME_SIZE; row += 1) {
    for (let column = 0; column < GRIME_SIZE; column += 1) {
      const blotch = noiseAt(tile, column * 0.5 + 20, row * 0.5 + 70);
      const streak = noiseAt(tile, column * 2 + 90, row * 0.5 + 10);
      const grain = noiseAt(tile, column * 3 + 7, row * 3 + 31);
      const pit = noiseAt(tile, column * 1.5 + 160, row * 1.5 + 200);
      let tone = (blotch - 0.5) * 1.1 + (streak - 0.5) * 0.8 + (grain - 0.5) * 0.7;
      tone -= 0.7 * smoothStep(0.7, 0.86, pit);
      const spot = (row * GRIME_SIZE + column) * 4;
      if (tone < 0) {
        image.data[spot] = 62;
        image.data[spot + 1] = 42;
        image.data[spot + 2] = 50;
        image.data[spot + 3] = Math.min(190, -tone * 330);
      } else {
        image.data[spot] = 250;
        image.data[spot + 1] = 226;
        image.data[spot + 2] = 208;
        image.data[spot + 3] = Math.min(110, tone * 190);
      }
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// A sheet of small uneven blocks that repeats: each its own shade, some sunk or missing,
// with worn joints that come and go.
function paintCourses(random) {
  const canvas = document.createElement("canvas");
  canvas.width = GRIME_SIZE;
  canvas.height = GRIME_SIZE;
  const pen = canvas.getContext("2d");
  let down = 0;
  while (down < GRIME_SIZE) {
    const tall = Math.min(GRIME_SIZE - down, 9 + Math.floor(random() * 11));
    const from = random() * 40;
    let across = from;
    while (across < GRIME_SIZE + from - 6) {
      const long = Math.min(GRIME_SIZE + from - across, 10 + random() * 34);
      const tone = random();
      let ink = "rgba(66, 44, 50, " + (tone * 0.24).toFixed(3) + ")";
      if (tone > 0.66) {
        ink = "rgba(248, 222, 206, " + ((tone - 0.66) * 0.5).toFixed(3) + ")";
      }
      if (tone > 0.6 && tone < 0.64) {
        ink = "rgba(48, 32, 42, 0.42)";
      }
      // The last one of a row goes on at its start.
      for (const start of [across, across - GRIME_SIZE]) {
        pen.fillStyle = ink;
        pen.fillRect(start, down, long - 1, tall - 1);
        if (random() < 0.7) {
          pen.fillStyle = "rgba(52, 34, 42, " + (0.15 + random() * 0.4).toFixed(3) + ")";
          pen.fillRect(start + long - 1.6, down + random() * tall * 0.3, 1.6, tall * (0.5 + random() * 0.5));
        }
        if (random() < 0.8) {
          pen.fillStyle = "rgba(52, 34, 42, " + (0.12 + random() * 0.36).toFixed(3) + ")";
          pen.fillRect(start + random() * long * 0.3, down + tall - 1.6, long * (0.4 + random() * 0.6), 1.6);
        }
        if (random() < 0.35) {
          pen.fillStyle = "rgba(255, 236, 220, " + (0.1 + random() * 0.2).toFixed(3) + ")";
          pen.fillRect(start, down, long * (0.3 + random() * 0.6), 1.2);
        }
      }
      across += long;
    }
    down += tall;
  }
  return canvas;
}

// The dirt for all the stone of the view: { blotches, courses, tile }.
export function makeGrime(random, tile) {
  return { blotches: paintBlotches(tile), courses: paintCourses(random), tile };
}

// Lays a sheet of dirt over what the pen may paint on (its clip). `corner`, `along` and
// `below` are three corners of the face it lies on, so that the dirt follows its slant;
// `size` is how large the marks are.
export function layGrime(pen, random, sheet, corner, along, below, size, cover) {
  const wide = Math.max(1, Math.hypot(along[0] - corner[0], along[1] - corner[1]));
  const tall = Math.max(1, Math.hypot(below[0] - corner[0], below[1] - corner[1]));
  pen.save();
  pen.globalAlpha = cover;
  pen.transform((along[0] - corner[0]) / wide, (along[1] - corner[1]) / wide, (below[0] - corner[0]) / tall, (below[1] - corner[1]) / tall, corner[0], corner[1]);
  const share = size / GRIME_DETAIL;
  pen.scale(share, share);
  const offset = [random() * GRIME_SIZE, random() * GRIME_SIZE];
  pen.translate(-offset[0], -offset[1]);
  pen.fillStyle = pen.createPattern(sheet, "repeat");
  pen.fillRect(offset[0] - 60, offset[1] - 60, wide / share + 120, tall / share + 120);
  pen.restore();
}

/* ------------------------------------------------------------------ */
/* Broken edges                                                         */
/* ------------------------------------------------------------------ */

// The points of a worn edge from one corner to the next: it wanders by about `size`, and
// here and there a piece has broken off it.
export function wornEdge(random, from, to, size) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const steps = Math.max(1, Math.round(long / 3.4));
  const out = [(to[1] - from[1]) / Math.max(0.01, long), -(to[0] - from[0]) / Math.max(0.01, long)];
  const points = [from];
  let drift = 0;
  let broken = 0;
  for (let step = 1; step < steps; step += 1) {
    drift = drift * 0.82 + (random() - 0.5) * size * 0.7;
    if (broken <= 0 && random() < 0.05) {
      broken = 1 + Math.floor(random() * 3);
    }
    let shift = drift;
    if (broken > 0) {
      shift -= size * (0.8 + random() * 0.5);
      broken -= 1;
    }
    const share = (step + (random() - 0.5) * 0.7) / steps;
    points.push([from[0] + (to[0] - from[0]) * share + out[0] * shift, from[1] + (to[1] - from[1]) * share + out[1] * shift]);
  }
  return points;
}

// The outline through `corners` with every edge worn.
export function wornOutline(random, corners, size) {
  let points = [];
  for (let index = 0; index < corners.length; index += 1) {
    points = points.concat(wornEdge(random, corners[index], corners[(index + 1) % corners.length], size));
  }
  return points;
}

// The box round an outline: { left, right, top, foot }.
function boxOf(points) {
  const box = { left: Infinity, right: -Infinity, top: Infinity, foot: -Infinity };
  for (const point of points) {
    box.left = Math.min(box.left, point[0]);
    box.right = Math.max(box.right, point[0]);
    box.top = Math.min(box.top, point[1]);
    box.foot = Math.max(box.foot, point[1]);
  }
  return box;
}

/* ------------------------------------------------------------------ */
/* Faces of stone                                                       */
/* ------------------------------------------------------------------ */

// A thin crack that wanders down from a place.
function addCrack(pen, random, across, down, long, cover) {
  const points = [[across, down]];
  let heading = 1.57 + (random() - 0.5) * 1.4;
  for (let step = 0; step < long / 2.4; step += 1) {
    heading += (random() - 0.5) * 1.1 + (1.57 - heading) * 0.12;
    const last = points[points.length - 1];
    points.push([last[0] + Math.cos(heading) * 2.4, last[1] + Math.sin(heading) * 2.4]);
  }
  drawLine(pen, points, 0.8, "rgba(46, 30, 38, " + cover + ")");
  drawLine(pen, points.map((point) => {
    return [point[0] + 0.8, point[1] + 0.3];
  }), 0.6, "rgba(255, 234, 218, " + (cover * 0.45).toFixed(3) + ")");
}

// Dark runs of wet and dirt down from an edge, long and short, in groups.
function addDrips(pen, random, tile, from, to, reach, cover) {
  const count = Math.abs(to[0] - from[0]) * 0.9;
  const seed = random() * 200;
  for (let drip = 0; drip < count; drip += 1) {
    const share = random();
    const across = from[0] + (to[0] - from[0]) * share;
    const down = from[1] + (to[1] - from[1]) * share;
    const group = smoothStep(0.42, 0.72, noiseAt(tile, across * 0.8 + seed, seed));
    const long = reach * (0.1 + 0.9 * random() * group);
    const wide = 0.7 + random() * 2.2;
    const shade = pen.createLinearGradient(0, down, 0, down + long);
    shade.addColorStop(0, "rgba(58, 38, 46, " + (cover * (0.25 + 0.75 * group)).toFixed(3) + ")");
    shade.addColorStop(1, "rgba(58, 38, 46, 0)");
    pen.fillStyle = shade;
    pen.fillRect(across, down - 1, wide, long + 1);
  }
}

// Small lights in rows, as if the stone were pierced, thickest at one place and thinning
// out from there. `along` and `below` are how the rows lie, as in layGrime().
function addLights(pen, random, corner, along, below, middle, rows, cover) {
  const [wide, tall] = [Math.hypot(along[0] - corner[0], along[1] - corner[1]), Math.hypot(below[0] - corner[0], below[1] - corner[1])];
  const cell = 3.7;
  for (let row = -rows; row <= rows; row += 1) {
    for (let column = -rows; column <= rows; column += 1) {
      const away = Math.hypot(row, column) / rows;
      if (random() < 0.2 + away * 0.85) {
        continue;
      }
      const shareAcross = middle[0] + (column * cell) / wide;
      const shareDown = middle[1] + (row * cell) / tall;
      if (shareAcross < 0.03 || shareAcross > 0.97 || shareDown < 0.05 || shareDown > 0.95) {
        continue;
      }
      const across = corner[0] + (along[0] - corner[0]) * shareAcross + (below[0] - corner[0]) * shareDown;
      const down = corner[1] + (along[1] - corner[1]) * shareAcross + (below[1] - corner[1]) * shareDown;
      const size = 0.8 + random() * 0.7;
      pen.fillStyle = LIGHT_INK + (cover * (0.35 + random() * 0.65)).toFixed(3) + ")";
      pen.fillRect(across - size / 2, down - size / 2, size, size);
    }
  }
}

// One face of old stone. `corners` go round it from its top left: top right, foot right,
// foot left. `look` holds its `colour`, `light` (how brightly it is lit at its top and at
// its foot), how much `dirt` lies on it, how long its `drips` are, how `worn` its edges
// are, how large its blocks are (`size`), and how many patches of `lights` it has.
export function addStoneFace(pen, random, grime, corners, look) {
  const { colour, light, dirt, drips, worn, size, lights } = look;
  const outline = wornOutline(random, corners, worn);
  const box = boxOf(outline);
  const shade = pen.createLinearGradient(0, box.top, 0, box.foot);
  shade.addColorStop(0, inkOf([colour[0] * light[0], colour[1] * light[0], colour[2] * light[0]], 1));
  shade.addColorStop(1, inkOf([colour[0] * light[1], colour[1] * light[1], colour[2] * light[1]], 1));
  pen.save();
  fillShape(pen, outline, shade);
  pen.clip();
  layGrime(pen, random, grime.courses, corners[0], corners[1], corners[3], size, dirt);
  layGrime(pen, random, grime.blotches, corners[0], corners[1], corners[3], 1.1, dirt);
  layGrime(pen, random, grime.blotches, corners[0], corners[1], corners[3], 2.6, dirt * 0.6);
  if (drips > 0) {
    addDrips(pen, random, grime.tile, corners[0], corners[1], drips, 0.5);
  }
  const wide = corners[1][0] - corners[0][0];
  for (let crack = 0; crack < wide / 80 - random(); crack += 1) {
    const share = random();
    addCrack(pen, random, corners[0][0] + wide * share, corners[0][1] + (corners[1][1] - corners[0][1]) * share, 4 + random() * (box.foot - box.top) * 0.45, 0.28);
  }
  for (let patch = 0; patch < lights; patch += 1) {
    addLights(pen, random, corners[0], corners[1], corners[3], [0.15 + random() * 0.7, 0.2 + random() * 0.6], 3 + Math.floor(random() * 4), 0.85);
  }
  // Its edges are rubbed pale in places and dark in others.
  for (let index = 1; index < outline.length; index += 1) {
    const chance = random();
    if (chance < 0.3) {
      drawLine(pen, [outline[index - 1], outline[index]], 1.5, "rgba(255, 236, 220, " + (0.25 + random() * 0.3).toFixed(3) + ")");
    } else if (chance < 0.6) {
      drawLine(pen, [outline[index - 1], outline[index]], 1.8, "rgba(60, 40, 48, " + (0.2 + random() * 0.3).toFixed(3) + ")");
    }
  }
  pen.restore();
  return outline;
}

// Earth and dry growth lying along the top edge through `edge`, humped and uneven, up to
// `tall` high, with threads of it hanging over. `colours` are its shade and its light.
export function addTopEarth(pen, random, tile, edge, tall, colours) {
  const seed = random() * 200;
  const back = [];
  const front = [];
  for (let index = 1; index < edge.length; index += 1) {
    const from = edge[index - 1];
    const to = edge[index];
    const long = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 2));
    for (let step = 0; step <= long; step += 1) {
      const across = from[0] + ((to[0] - from[0]) * step) / long;
      const down = from[1] + ((to[1] - from[1]) * step) / long;
      // Bare in places, heaped in others.
      const heap = smoothStep(0.3, 0.62, noiseAt(tile, across * 0.7 + seed, seed));
      const hump = heap * (0.45 + 0.6 * noiseAt(tile, across * 0.45 + seed, seed + 20)) + heap * 0.35 * noiseAt(tile, across * 3 + seed, seed + 60);
      back.push([across, down - tall * hump]);
      front.push([across, down + 0.3 + (0.3 + heap) * 1.8 * noiseAt(tile, across * 4 + seed, seed + 120)]);
    }
  }
  fillShape(pen, back.concat(front.slice().reverse()), inkOf(colours[0], 1));
  for (let index = 1; index < back.length; index += 1) {
    const share = random();
    if (front[index][1] - back[index][1] < 0.9) {
      continue;
    }
    drawLine(pen, [back[index - 1], back[index]], 0.8 + share * 0.8, inkOf(blend(colours[0], colours[1], share), 0.9));
    if (random() < 0.34) {
      const long = 1 + random() * random() * 3.4;
      drawLine(pen, [back[index], [back[index][0] + (random() - 0.5) * 2, back[index][1] - long]], 0.7, inkOf(blend(colours[0], colours[1], random()), 0.85));
    }
    // Threads hanging down over the stone.
    if (noiseAt(tile, back[index][0] * 1.4 + seed, seed + 30) > 0.5 && random() < 0.55) {
      let across = front[index][0];
      let down = front[index][1] - 1;
      const long = tall * (0.4 + random() * 1.9);
      for (let bead = 0; bead < long; bead += 1.6) {
        pen.fillStyle = "rgba(74, 46, 52, " + (0.62 * (1 - bead / long)).toFixed(3) + ")";
        pen.fillRect(across, down, 0.7 + random() * 1.1, 1.8);
        across += (random() - 0.5) * 1.1;
        down += 1.6;
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Floating stones                                                      */
/* ------------------------------------------------------------------ */

// Roots and dead leaves hanging in strands from round one place, longest in the middle.
function addRootClump(pen, random, across, down, count, reach, spread, colour) {
  for (let strand = 0; strand < count; strand += 1) {
    const aside = (random() + random() - 1) * spread;
    let place = across + aside;
    const long = reach * (0.25 + random() * 0.75) * (1 - Math.abs(aside / spread) * 0.6);
    let bead = 0;
    while (bead < long) {
      const size = (0.7 + random() * 1.5) * (1 - (bead / long) * 0.45);
      pen.fillStyle = inkOf(blend(colour, [150, 104, 104], random() * 0.35), (0.95 - (bead / long) * 0.3).toFixed(2));
      pen.beginPath();
      pen.ellipse(place, down + bead, size * 0.6, size, (random() - 0.5) * 1.6, 0, Math.PI * 2);
      pen.fill();
      if (random() < 0.3) {
        pen.fillRect(place, down + bead, (random() - 0.5) * 4.5, 0.9);
      }
      bead += size * (0.9 + random() * 0.9);
      if (random() < 0.1) {
        bead += 2.4;
      }
      place += (random() - 0.5) * 1.2;
    }
  }
}

// Bright bent lines let into the stone near its outer corners, with their glow.
function addInlay(pen, points, wide) {
  drawLine(pen, points, wide * 2.6, LIGHT_INK + "0.24)");
  drawLine(pen, points, wide, LIGHT_INK + "0.97)");
}

// One floating stone: two worn faces, a dusty underside with roots below it, earth on
// its back, and bent white lines at its corners. `stone` holds the corners of its `left`,
// `right` and `under` faces, its number of `roots` and its `colour`.
export function addFloating(pen, random, grime, stone) {
  const { left, right, under, roots, colour } = stone;
  const wide = right[1][0] - left[0][0];
  const size = Math.min(1, 0.5 + wide / 300);
  const worn = Math.min(1.5, 0.35 + wide / 150);
  const look = { colour, dirt: 0.66, worn, size };
  // Something behind the seams between its faces.
  for (const face of [left, right, under]) {
    fillShape(pen, face, inkOf([colour[0] * 0.9, colour[1] * 0.88, colour[2] * 0.9], 1));
  }
  const patches = Math.round(wide / 60);
  addStoneFace(pen, random, grime, [under[0], under[1], under[2], under[3]], Object.assign({}, look, { light: [0.82, 1.06], drips: 0, dirt: 0.55, lights: patches }));
  // The shade where the roots grow, soft at its edges.
  if (roots > 0) {
    pen.save();
    fillShape(pen, under, "rgba(0, 0, 0, 0)");
    pen.clip();
    const middle = [(under[1][0] + under[3][0]) / 2, (under[0][1] + under[2][1]) / 2];
    pen.translate(middle[0], middle[1]);
    pen.scale(1, Math.max(0.08, (under[3][1] - under[1][1]) / wide));
    const dark = pen.createRadialGradient(0, 0, 2, 0, 0, wide * 0.36);
    dark.addColorStop(0, "rgba(78, 48, 64, 0.62)");
    dark.addColorStop(0.5, "rgba(84, 52, 66, 0.34)");
    dark.addColorStop(1, "rgba(84, 52, 66, 0)");
    pen.fillStyle = dark;
    pen.fillRect(-wide, -wide, wide * 2, wide * 2);
    pen.restore();
  }
  const tall = Math.max(left[3][1] - left[0][1], left[2][1] - left[1][1]);
  addStoneFace(pen, random, grime, left, Object.assign({}, look, { light: [0.88, 0.98], drips: Math.min(26, tall * 0.6), lights: patches }));
  addStoneFace(pen, random, grime, right, Object.assign({}, look, { light: [1.04, 1.12], drips: Math.min(26, tall * 0.6), lights: patches + 1 }));
  // The corner between them, rubbed pale.
  const corner = wornEdge(random, left[1], left[2], worn * 0.5);
  for (let index = 1; index < corner.length; index += 1) {
    drawLine(pen, [corner[index - 1], corner[index]], 0.9, "rgba(255, 238, 222, " + (0.1 + random() * 0.5).toFixed(3) + ")");
  }
  addTopEarth(pen, random, grime.tile, [left[0], left[1], right[1]], Math.min(6.4, 1.6 + wide / 42), [[colour[0] * 0.7, colour[1] * 0.57, colour[2] * 0.57], [colour[0] * 0.98, colour[1] * 0.8, colour[2] * 0.74]]);
  if (roots >= 8) {
    const reach = wide * 0.17;
    const line = Math.min(1.9, 0.9 + wide / 260);
    const high = tall * 0.24;
    addInlay(pen, [[right[1][0] - reach, right[1][1] + high * 0.72], [right[1][0] - 1, right[1][1] + high]], line);
    if (tall > 40) {
      addInlay(pen, [[right[1][0] - reach * 0.5, right[1][1] + high * 0.86], [right[1][0] - reach * 0.5, right[1][1] + high * 0.3], [right[1][0] - reach * 0.3, right[1][1] + high * 0.36]], line * 0.8);
      addInlay(pen, [[left[0][0] + reach * 0.44, left[0][1] + tall * 0.12], [left[0][0] + reach * 0.44, left[3][1] - 5], [left[0][0] + reach * 0.9, left[3][1] - 2]], line);
      addInlay(pen, [[left[0][0] + 1, left[0][1] + tall * 0.42], [left[0][0] + reach * 0.44, left[0][1] + tall * 0.42]], line * 0.8);
    } else {
      addInlay(pen, [[left[0][0] + 1.5, left[3][1] - 4], [left[0][0] + reach, left[3][1] - 10]], line);
    }
  }
  // Clumps of roots, not evenly spaced, from the middle of the underside.
  const clumps = Math.round(roots / 3.4);
  for (let clump = 0; clump < clumps; clump += 1) {
    const place = 0.5 + (random() + random() - 1) * 0.36;
    const across = under[0][0] + (under[2][0] - under[0][0]) * place;
    const edge = 1 - Math.abs(place - 0.5) * 2;
    const middle = (under[0][1] + under[2][1]) / 2;
    const down = middle + (under[3][1] - middle) * edge * (0.2 + random() * 0.6);
    addRootClump(pen, random, across, down, 3 + Math.floor(random() * 6), (7 + random() * 24) * (0.55 + wide / 480), 1.5 + random() * 5, [74, 48, 64]);
  }
}

/* ------------------------------------------------------------------ */
/* Rocks and mounds                                                     */
/* ------------------------------------------------------------------ */

// The light on the folds and broken planes of rock at a place, to lay over it: [red,
// green, blue, cover]. `colours` are the rock's shade, its middle and its light.
function foldAt(tile, seed, across, down, colours) {
  const lean = across + down * 0.6 + 9 * noiseAt(tile, across * 0.5 + seed, down * 0.5);
  const fold = noiseAt(tile, lean + seed, down * 0.6 + seed) - noiseAt(tile, lean + seed + 3.4, down * 0.6 + seed + 3);
  const chip = noiseAt(tile, lean * 2.7 + seed, down * 1.9) - noiseAt(tile, lean * 2.7 + seed + 3, down * 1.9 + 3);
  const lit = fold * 3.6 + chip * 1.7;
  if (lit > 0) {
    return [colours[2][0], colours[2][1], colours[2][2], 255 * Math.min(0.8, lit)];
  }
  return [colours[0][0] * 0.62, colours[0][1] * 0.62, colours[0][2] * 0.7, 255 * Math.min(0.72, -lit)];
}

// A dark weathered rock standing in the sand, `half` wide each way and `tall`: an uneven
// back, broken planes, the sun on its upper edge and sand drifted against its foot.
// `colours` are its shade, its middle and its light, and `sand` what lies at its foot.
export function addRock(pen, random, tile, rock, colours, sand) {
  const [middle, foot, half, tall] = rock;
  const seed = random() * 200;
  const peak = -0.3 + random() * 0.6;
  const steps = Math.max(16, Math.round(half * 1.2));
  const heights = [];
  let highest = 0.1;
  for (let step = 0; step <= steps; step += 1) {
    const share = (step / steps) * 2 - 1;
    let slope = (share - peak) / (1 - peak);
    if (share < peak) {
      slope = (peak - share) / (1 + peak);
    }
    const lumps = noiseAt(tile, share * 19 + seed, seed) - 0.5;
    const chips = noiseAt(tile, share * 52 + seed, seed + 70) - 0.5;
    const high = Math.max(0, Math.pow(Math.max(0, 1 - Math.pow(slope, 1.9)), 0.56) * (0.9 + lumps * 2 + chips * 0.6));
    heights.push(high);
    highest = Math.max(highest, high);
  }
  // However its lumps fall, its highest one is as tall as asked.
  const back = heights.map((high, step) => {
    return [middle + ((step / steps) * 2 - 1) * half, foot - (tall * high) / highest];
  });
  pen.save();
  const outline = back.concat([[middle + half * 0.8, foot + tall * 0.08], [middle, foot + tall * 0.12], [middle - half * 0.8, foot + tall * 0.06]]);
  const shade = pen.createLinearGradient(0, foot - tall, 0, foot);
  shade.addColorStop(0, inkOf(colours[1], 1));
  shade.addColorStop(1, inkOf(colours[0], 1));
  fillShape(pen, outline, shade);
  pen.clip();
  // Planes and folds, lit on the side toward the sun's height.
  const box = { left: middle - half, right: middle + half, top: foot - tall * 1.5, bottom: foot + tall * 0.15 };
  const grain = Math.max(34, half * 0.62);
  const folds = paintSoftly(box, Math.max(0.8, half / 80), (across, down) => {
    return foldAt(tile, seed, (across / half) * grain, (down / half) * grain * 1.9, colours);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(folds, box.left, box.top, box.right - box.left, box.bottom - box.top);
  pen.restore();
  for (let index = 1; index < back.length; index += 1) {
    if (random() < 0.7) {
      drawLine(pen, [back[index - 1], back[index]], 0.6 + random() * 1.1, inkOf(blend(colours[2], [255, 226, 196], 0.45), (0.25 + random() * 0.6).toFixed(3)));
    }
  }
  addDrift(pen, random, middle - half * 1.1, middle + half * 1.1, foot + tall * 0.08, Math.min(5, tall * 0.2), sand);
}

// Sand blown up against the foot of something, from `left` to `right`, soft and uneven.
export function addDrift(pen, random, left, right, foot, tall, colours) {
  const count = Math.max(6, (right - left) / 5);
  for (let heap = 0; heap < count; heap += 1) {
    const across = left + random() * (right - left);
    const wide = 5 + random() * Math.min(26, (right - left) * 0.2);
    const high = tall * (0.3 + random() * 0.8);
    pen.fillStyle = inkOf(blend(colours[0], colours[1], random()), 0.42);
    pen.beginPath();
    pen.ellipse(across, foot, wide, high, (random() - 0.5) * 0.1, 0, Math.PI * 2);
    pen.fill();
  }
}

// A sunken place in the sand: its far wall of dark rock under a soft lip, from `left` to
// `right`, with `top` and `foot` ([across, down] each) running along it.
export function addPit(pen, random, grime, top, foot, colour, lip) {
  const { tile } = grime;
  const rough = [];
  for (let index = 1; index < top.length; index += 1) {
    const from = top[index - 1];
    const to = top[index];
    const steps = Math.max(2, Math.round((to[0] - from[0]) / 3));
    for (let step = 0; step < steps; step += 1) {
      const across = from[0] + ((to[0] - from[0]) * step) / steps;
      rough.push([across, from[1] + ((to[1] - from[1]) * step) / steps + (noiseAt(tile, across * 1.1 + 30, 77) - 0.5) * 7]);
    }
  }
  rough.push(top[top.length - 1]);
  pen.save();
  fillShape(pen, rough.concat(foot.slice().reverse()), inkOf(colour, 1));
  pen.clip();
  const left = rough[0][0];
  const right = rough[rough.length - 1][0];
  let high = Infinity;
  let low = -Infinity;
  for (const point of rough.concat(foot)) {
    high = Math.min(high, point[1]);
    low = Math.max(low, point[1]);
  }
  const seed = random() * 200;
  const rock = [[colour[0] * 0.62, colour[1] * 0.6, colour[2] * 0.7], colour, [colour[0] * 1.5, colour[1] * 1.42, colour[2] * 1.34]];
  const folds = paintSoftly({ left, right, top: high, bottom: low }, 1, (across, down) => {
    return foldAt(tile, seed, across * 0.9, down * 0.8, rock);
  });
  pen.imageSmoothingEnabled = true;
  pen.drawImage(folds, left, high, right - left, low - high);
  layGrime(pen, random, grime.blotches, [left, high], [right, high + 20], [left - 20, low], 2.4, 0.5);
  // Upright breaks in the rock, and darkness under the lip.
  for (let mark = 0; mark < (right - left) / 2.2; mark += 1) {
    const spot = rough[Math.floor(random() * rough.length)];
    const long = 3 + random() * 14;
    let ink = "rgba(48, 40, 60, " + (random() * 0.42).toFixed(3) + ")";
    if (random() < 0.4) {
      ink = "rgba(206, 184, 190, " + (random() * 0.36).toFixed(3) + ")";
    }
    drawLine(pen, [[spot[0], spot[1] + random() * 10], [spot[0] + (random() - 0.5) * 5, spot[1] + long]], 0.7 + random() * 1.8, ink);
  }
  drawLine(pen, rough.map((point) => {
    return [point[0], point[1] + 3];
  }), 4, "rgba(52, 42, 62, 0.4)");
  pen.restore();
  // The lip: sand that has slipped over the edge, thick here and thin there.
  const lipFoot = rough.map((point) => {
    return [point[0], point[1] + 0.6 + 3 * Math.pow(noiseAt(tile, point[0] * 1.7, 140), 2)];
  });
  const lipTop = rough.map((point) => {
    return [point[0], point[1] - 0.8];
  });
  fillShape(pen, lipTop.concat(lipFoot.slice().reverse()), inkOf(blend(lip[0], lip[1], 0.5), 1));
  drawLine(pen, lipFoot, 0.9, "rgba(120, 76, 74, 0.6)");
  // Sand has blown up along its foot, higher in some places than in others.
  for (let index = 1; index < foot.length; index += 1) {
    const from = foot[index - 1];
    const to = foot[index];
    for (let across = from[0]; across < to[0]; across += 3) {
      const level = from[1] + ((to[1] - from[1]) * (across - from[0])) / (to[0] - from[0]);
      const heap = 1 + 9 * smoothStep(0.36, 0.7, noiseAt(tile, across * 0.8 + 11, 210));
      pen.fillStyle = inkOf(blend(blend(lip[0], lip[1], 0.5 + 0.5 * random()), [226, 182, 150], 0.4), 0.4);
      pen.beginPath();
      pen.ellipse(across, level + 2, 4 + random() * 6, heap * 0.7, 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

// Explore: the rock and the banks round the Boundless Horizon's pool. In front
// the long splintered cliff with the three steps of the falls, on the left two
// tall horns and the roots that run down to the milk, on the right a mossy
// slope under a near-black wall with glowing cracks, and behind the root mound
// a second, hidden basin of milk (pictures 02, 03, 04, 07, 09 and 10).
//
// Everything goes into heaps (sanctified-mind-around-shapes.js) with the
// `surface` attribute. x is right, -z is the front, the milk lies at -0.2.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { ROCK, surfaceCode } from "./sanctified-mind-around-look.js";
import { addCliff, addShard, addSpike } from "./sanctified-mind-around-shapes.js";

const FULL_TURN = Math.PI * 2;
// How deep the rock goes down into the mist.
const DEEP = -34;
// The rock's colours: olive in the sun, dark where the garden's shade begins.
const OLIVE = [0.48, 0.52, 0.3];
const SHADED = [0.42, 0.5, 0.36];
const NEAR_BLACK = [0.25, 0.32, 0.25];
const EARTH = [0.5, 0.46, 0.27];

/* ------------------------------------------------------------------ */
/* What one can rest on                                                 */
/* ------------------------------------------------------------------ */

// How wide (metres) a square of a finder's map is.
const FINDER_CELL = 3;

// Gives back topAt(x, z, ceiling): the height of the highest of some drawn
// triangles over a place that isn't above `ceiling`, or null, so that nothing
// sinks into a root or a bank or hovers over it. `quads` holds four corners for
// each piece of skin, and placeOf(corner) says where one is, as [x, y, z].
export function makeFinder(placeOf, quads) {
  const cells = new Map();
  for (const quad of quads) {
    const places = quad.map((corner) => { return placeOf(corner); });
    for (const face of [[places[0], places[1], places[2]], [places[0], places[2], places[3]]]) {
      const across = face.map((place) => { return Math.floor(place[0] / FINDER_CELL); });
      const along = face.map((place) => { return Math.floor(place[2] / FINDER_CELL); });
      for (let column = Math.min(...across); column <= Math.max(...across); column += 1) {
        for (let row = Math.min(...along); row <= Math.max(...along); row += 1) {
          const cell = column * 1000 + row;
          if (!cells.has(cell)) {
            cells.set(cell, []);
          }
          cells.get(cell).push(face);
        }
      }
    }
  }
  return function topAt(x, z, ceiling) {
    const found = cells.get(Math.floor(x / FINDER_CELL) * 1000 + Math.floor(z / FINDER_CELL));
    let top = null;
    if (found === undefined) {
      return top;
    }
    for (const [first, second, third] of found) {
      const area = (second[2] - third[2]) * (first[0] - third[0]) + (third[0] - second[0]) * (first[2] - third[2]);
      if (Math.abs(area) < 0.000001) {
        continue;
      }
      const one = ((second[2] - third[2]) * (x - third[0]) + (third[0] - second[0]) * (z - third[2])) / area;
      const two = ((third[2] - first[2]) * (x - third[0]) + (first[0] - third[0]) * (z - third[2])) / area;
      if (one < -0.001 || two < -0.001 || one + two > 1.001) {
        continue;
      }
      const height = one * first[1] + two * second[1] + (1 - one - two) * third[1];
      if (height <= ceiling && (top === null || height > top)) {
        top = height;
      }
    }
    return top;
  };
}

/* ------------------------------------------------------------------ */
/* Ground                                                               */
/* ------------------------------------------------------------------ */

// Below this (metres) the banks lie under the lawn behind the terrace.
const LAWN_FOOT = -6;

// How far (metres) a bank has come down at a place beside the lawn, `inward`
// metres in from its edge: behind the terrace it runs down onto the grass.
function fallToLawn(inward, z) {
  return 5.4 * smoothStep(13, 17, z) * smoothStep(5, -4, inward);
}

// Lays a piece of ground as a net over a box. `options`: { box [left, right, far,
// near], gap (metres between corners), heightAt(x, z), mossAt(x, z), colourAt(x,
// z), tile, lowest (nothing is drawn where all corners lie lower), skirts (the
// sides that go down into the mist: "left", "right", "far", "near") }. The outer
// rows wander, so that no side is ruled. Returns topAt(x, z, ceiling).
export function addField(heap, options) {
  const { box, gap, heightAt, mossAt, colourAt, tile, lowest } = options;
  const columns = Math.round((box[1] - box[0]) / gap);
  const rows = Math.round((box[3] - box[2]) / gap);
  // How far a corner is moved from its even place.
  function wander(x, z) {
    return [(fractalNoise(x * 0.11, z * 0.11, 701, 2) - 0.5) * 7, (fractalNoise(x * 0.11 + 40, z * 0.11, 709, 2) - 0.5) * 7];
  }
  const net = [];
  const quads = [];
  for (let row = 0; row <= rows; row += 1) {
    const line = [];
    for (let column = 0; column <= columns; column += 1) {
      const evenX = box[0] + ((box[1] - box[0]) * column) / columns;
      const evenZ = box[2] + ((box[3] - box[2]) * row) / rows;
      const push = wander(evenX, evenZ);
      const x = evenX + push[0];
      const z = evenZ + push[1];
      const y = heightAt(x, z);
      const light = 0.62 + 0.66 * fractalNoise(x * 0.31, z * 0.31, 719, 2);
      line.push({ y, z, corner: heap.corner(x, y, z, colourAt(x, z).map((part) => { return part * light; }), [x / tile, z / tile, surfaceCode(ROCK, mossAt(x, z)), 0.15]) });
    }
    net.push(line);
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const spots = [net[row][column], net[row + 1][column], net[row + 1][column + 1], net[row][column + 1]];
      if (spots.some((spot) => { return spot.y > lowest || (spot.z > 13 && spot.y > LAWN_FOOT); })) {
        const corners = spots.map((spot) => { return spot.corner; });
        heap.quad(corners[0], corners[1], corners[2], corners[3]);
        quads.push(corners);
      }
    }
  }
  const sides = {
    left: () => { return net.map((line) => { return line[0]; }); },
    right: () => { return net.map((line) => { return line[columns]; }).reverse(); },
    far: () => { return net[0].slice().reverse(); },
    near: () => { return net[rows].slice(); },
  };
  for (const side of options.skirts) {
    addSkirt(heap, sides[side](), tile, side);
  }
  return makeFinder(heap.placeOf, quads);
}

// Lets a side of a field fall away into the mist as a rough wall of rock.
function addSkirt(heap, line, tile, side) {
  const out = { left: [-1, 0], right: [1, 0], far: [0, -1], near: [0, 1] }[side];
  let above = line.map((spot) => { return spot.corner; });
  const tops = above.map((corner) => { return heap.placeOf(corner); });
  for (const [depth, away] of [[1.4, 0.7], [4.5, 0.2], [11, 1.9], [20, 1.2], [36, 3.5]]) {
    const below = tops.map(function drop(top, index) {
      const ragged = (fractalNoise(index * 0.7, depth * 0.3, 733, 2) - 0.4) * Math.min(6, depth) * 0.8;
      const light = 0.34 + 0.5 * fractalNoise(index * 0.9, depth * 0.2, 739, 2);
      const step = away + ragged;
      return heap.corner(top[0] + out[0] * step, top[1] - depth, top[2] + out[1] * step, SHADED.map((part) => { return part * light * 1.2; }), [index * 0.31, (top[1] - depth) / tile, surfaceCode(ROCK, 0.62 * Math.exp(-depth / 9)), 0.5]);
    });
    for (let index = 0; index + 1 < below.length; index += 1) {
      heap.quad(above[index], below[index], below[index + 1], above[index + 1]);
    }
    above = below;
  }
}

/* ------------------------------------------------------------------ */
/* Roots                                                                */
/* ------------------------------------------------------------------ */

// A place on the smooth line through some [x, y, z, radius] points.
function alongRoot(points, share) {
  const reach = share * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(reach));
  const part = reach - index;
  const before = points[Math.max(0, index - 1)];
  const start = points[index];
  const end = points[index + 1];
  const after = points[Math.min(points.length - 1, index + 2)];
  return start.map((value, axis) => {
    return 0.5 * (2 * value + (end[axis] - before[axis]) * part + (2 * before[axis] - 5 * value + 4 * end[axis] - after[axis]) * part * part + (3 * value - before[axis] - 3 * end[axis] + after[axis]) * part * part * part);
  });
}

// A thick smooth root through [x, y, z, radius] points, knotted, with ridges
// that run along it and moss on its back. Returns topAt(x, z, ceiling).
export function addRoot(heap, points, options) {
  const { sides, segments, seed, colour, moss } = options;
  const quads = [];
  let below = [];
  let walked = 0;
  let last = alongRoot(points, 0);
  for (let segment = 0; segment <= segments; segment += 1) {
    const share = segment / segments;
    const place = alongRoot(points, share);
    const ahead = alongRoot(points, Math.min(1, share + 0.02));
    const behind = alongRoot(points, Math.max(0, share - 0.02));
    walked += Math.hypot(place[0] - last[0], place[1] - last[1], place[2] - last[2]);
    last = place;
    const wayX = ahead[0] - behind[0];
    const wayY = ahead[1] - behind[1];
    const wayZ = ahead[2] - behind[2];
    const flat = Math.max(0.001, Math.hypot(wayX, wayZ));
    const long = Math.hypot(flat, wayY);
    const sideX = -wayZ / flat;
    const sideZ = wayX / flat;
    const upX = (-wayY * wayX) / (flat * long);
    const upY = flat / long;
    const upZ = (-wayY * wayZ) / (flat * long);
    const radius = Math.max(0.03, place[3]);
    // It winds a little from side to side and up and down.
    const wind = radius * 3 * Math.sin(Math.PI * share);
    place[0] += sideX * wind * (fractalNoise(walked * 0.12, 3, seed + 21, 2) - 0.5) * 2;
    place[2] += sideZ * wind * (fractalNoise(walked * 0.12, 3, seed + 21, 2) - 0.5) * 2;
    place[1] += wind * (fractalNoise(walked * 0.16, 8, seed + 23, 2) - 0.5);
    const line = [];
    for (let side = 0; side <= sides; side += 1) {
      const turn = ((side % sides) / sides) * FULL_TURN;
      const ridge = fractalNoise(Math.cos(turn) * 1.7 + 9, Math.sin(turn) * 1.7 + walked * 0.09, seed, 2) - 0.5;
      const knot = fractalNoise(walked * 0.35 + 5, Math.cos(turn) * 0.8 + 3, seed + 5, 2) - 0.5;
      const reach = radius * (1 + ridge * 0.95 + knot * 0.5);
      const across = Math.cos(turn) * reach;
      const up = Math.sin(turn) * reach;
      const light = (0.5 + 0.9 * (ridge + 0.5)) * (0.72 + 0.28 * Math.sin(turn));
      line.push(heap.corner(place[0] + sideX * across + upX * up, place[1] + upY * up, place[2] + sideZ * across + upZ * up, colour.map((part) => { return part * light; }), [(side / sides) * Math.max(1, Math.round(radius * 1.6)), walked / 5, surfaceCode(ROCK, moss * smoothStep(-0.35, 0.75, Math.sin(turn) + ridge)), 0.1]));
    }
    if (segment > 0) {
      for (let side = 0; side < sides; side += 1) {
        heap.quad(below[side], line[side], line[side + 1], below[side + 1]);
        quads.push([below[side], line[side], line[side + 1], below[side + 1]]);
      }
    }
    below = line;
  }
  return makeFinder(heap.placeOf, quads);
}

/* ------------------------------------------------------------------ */
/* The splintered cliff in front                                        */
/* ------------------------------------------------------------------ */

// A cliff's options with this place's usual ones filled in.
function cliff(own) {
  return Object.assign({ foot: -1.4, columns: 40, rows: 10, rings: 2, groove: 3.4, depth: 1.5, lean: 0.07, rounding: 0.2, ragged: 3, teeth: 0.36, bays: 1.6, crags: 2.4, broken: 1.2, colour: OLIVE, tile: 11, seed: 11, mossTop: 0.62, mossSide: 0.22 }, own);
}

// Splinters along the skyline: `count` spikes on the line through [x, z, y]
// corners, `most` metres high.
function addSplinters(heap, random, line, count, most, colour, thick) {
  for (let index = 0; index < count; index += 1) {
    const reach = ((index + random() * 0.9) / count) * (line.length - 1);
    const from = Math.min(line.length - 2, Math.floor(reach));
    const share = reach - from;
    const spot = line[from].map((value, axis) => { return value + (line[from + 1][axis] - value) * share; });
    const high = most * (0.32 + 0.68 * random() * random() + 0.1);
    addSpike(heap, {
      x: spot[0] + (random() - 0.5) * 2, z: spot[1] + random() * 4 - 1.6, foot: spot[2] - 5 - high * 0.3, height: spot[2] + high, wide: thick * (0.7 + random() * 0.8) * (0.6 + high / most), thin: thick * (0.5 + random() * 0.4),
      turn: random() * 1.2 - 0.6, leanX: (random() - 0.5) * high * 0.34, leanZ: (random() - 0.5) * 1.4, blunt: 0.15 + random() * 0.7, columns: 6, rows: 4, seed: 100 + Math.floor(random() * 5000), colour, moss: 0.24, tile: 8,
    });
  }
}

// Slabs of rock that stand before a wall's face and against one another, broken
// off at every height: what makes the cliffs splintered instead of smooth.
// `line` holds [x, z, skyline] corners of the face; `own` holds { count, wide,
// colour, columns, rows, seed, isFree(x, foot, top, wide, z), isClose (true where
// they lean right against the wall) }.
function addSlabs(heap, random, line, own) {
  for (let index = 0; index < own.count; index += 1) {
    const reach = ((index + random()) / own.count) * (line.length - 1);
    const from = Math.min(line.length - 2, Math.floor(reach));
    const share = reach - from;
    const spot = line[from].map((value, axis) => { return value + (line[from + 1][axis] - value) * share; });
    const runX = line[from + 1][0] - line[from][0];
    const runZ = line[from + 1][1] - line[from][1];
    const long = Math.hypot(runX, runZ);
    // Out of the wall, toward the pool.
    let outX = -runZ / long;
    let outZ = runX / long;
    if (outX * -spot[0] + outZ * (-20 - spot[1]) < 0) {
      outX = -outX;
      outZ = -outZ;
    }
    // The first third reach over the skyline, the others end lower down.
    let top = spot[2] * (0.34 + 0.62 * random());
    let foot = -1.6;
    if (index % 3 === 0) {
      top = spot[2] * (1 + 0.2 * random() * random() + 0.03);
      foot = spot[2] * (0.2 + 0.4 * random());
    } else if (index % 3 === 1) {
      foot = top * 0.4 * random() - 1.6;
    }
    if (own.isClose === true) {
      // The low ones all stand in the milk.
      foot = -1.6;
    }
    const high = top - foot;
    const wide = own.wide * (0.45 + random() * random() * 1.5) * (0.6 + Math.min(1, high / 30) * 0.6);
    if (own.isFree !== undefined && !own.isFree(spot[0], foot, top, wide, spot[1])) {
      continue;
    }
    let out = 0.4 + (1 - top / (spot[2] * 1.2)) * 3.4 + random() * 0.8;
    if (own.isClose === true) {
      out = out * 0.3;
    }
    const shade = 0.74 + random() * 0.46;
    addSpike(heap, {
      x: spot[0] + outX * out, z: spot[1] + outZ * out, foot, height: top, wide, thin: wide * (0.42 + random() * 0.3), turn: Math.atan2(-runZ, runX) + (random() - 0.5) * 0.7,
      leanX: -outX * (0.6 + random() * high * 0.08) + (random() - 0.5) * high * 0.12, leanZ: -outZ * (0.6 + random() * high * 0.08), blunt: 0.25 + random() * 0.7, columns: own.columns, rows: own.rows, seed: own.seed + index * 3, colour: own.colour.map((part) => { return part * shade; }), moss: own.moss * (0.6 + random() * 0.9) * (1.5 - top / (spot[2] * 1.2)), tile: 6,
    });
  }
}

// The long cliff of the falls with its steps, and the horns at its left end.
// Returns topAt functions.
export function addFrontCliff(heap, random, quality) {
  const tops = [];
  const fine = countFor(quality, 1.35, 0.8, 0.22);
  const rows = countFor(quality, 20, 13, 6);
  // Behind everything: what carries the cliff, down into the mist.
  tops.push(addCliff(heap, cliff({ foot: DEEP, columns: Math.round(26 * fine) + 6, rows: 3, rings: 1, spine: [[53, -104, 14, 3], [36, -105, 14, 7], [20, -98, 12, 2], [8, -84, 11, 5], [-12, -84, 12, 9], [-30, -84, 13, 3], [-46, -80, 14, 7], [-57, -65, 14, 3], [-62, -40, 13, 6], [-68, -18, 10, 2]], depth: 3, ragged: 5, crags: 3, broken: 0, mossSide: 0.1, seed: 5 })));
  // The wall, from the right of the falls to where it ends in a slope.
  tops.push(addCliff(heap, cliff({
    columns: Math.round(84 * fine), rows, spine: [[15, -80, 6, 42], [9, -78.5, 6.5, 37], [4.6, -79, 7, 30.5], [-5.4, -79, 7, 30.5], [-10, -78, 6, 34], [-19, -78.5, 7, 38], [-29, -79, 8.5, 45], [-41, -76, 10, 46], [-51, -66, 10, 43], [-55, -53, 9, 37], [-56, -40, 9, 27], [-60, -28, 8, 15], [-68, -16, 7, 8]],
    ragged: 5, crags: 4.5, bays: 2.4, depth: 1.9, lean: 0.13, mossSide: 0.3, seed: 11,
  })));
  // The steps under the falls: the long ledge and the lower one (01, 08).
  tops.push(addCliff(heap, cliff({ columns: Math.round(44 * fine), rows: Math.round(rows * 0.7), spine: [[-15, -72.4, 2.6, 14], [-7, -71.6, 3.2, 16.2], [3, -71.6, 3.2, 16], [9, -72, 3.4, 16.6], [16, -73, 2.6, 13]], ragged: 1, crags: 1, broken: 0.6, bays: 0.8, depth: 0.9, lean: 0.03, seed: 23, mossTop: 0.9, mossSide: 0.4 })));
  tops.push(addCliff(heap, cliff({ columns: Math.round(50 * fine), rows: Math.round(rows * 0.6), spine: [[-24, -68, 2.6, 8.6], [-12, -67.6, 2.2, 11.8], [-4, -68.2, 2.4, 10.4], [3, -67.8, 2.2, 11.2], [9, -68.4, 2.6, 9], [15, -70, 2.4, 6.6]], ragged: 1.2, crags: 1, broken: 0.6, bays: 0.7, depth: 0.9, lean: 0.04, seed: 29, mossTop: 0.95, mossSide: 0.52 })));
  const slabs = { columns: countFor(quality, 8, 6, 5), rows: countFor(quality, 7, 4, 3), colour: OLIVE, moss: 0.86 };
  addSlabs(heap, random, [[17, -74, 43], [12, -72, 38], [5, -71.5, 31]], Object.assign({}, slabs, { count: countFor(quality, 16, 11, 6), wide: 3.4, seed: 1200, isFree: (x, foot, top, wide) => { return x - wide > 2.6 || foot > 14 || top < 5; } }));
  addSlabs(heap, random, [[-5.4, -71.5, 31], [-10, -72, 34], [-19, -71.4, 38], [-29, -70.4, 45], [-39, -66.5, 46], [-43, -60, 43], [-46.4, -52, 37], [-47.4, -40, 26], [-52, -29, 15]], Object.assign({}, slabs, { count: countFor(quality, 88, 52, 11), wide: 5, seed: 1400, isFree: (x, foot, top, wide) => { return x + wide < -3.4 || top > 33; } }));
  // The steps' own faces, all but where the water runs.
  addSlabs(heap, random, [[-15, -69, 13], [-6, -68.2, 15.6], [4, -68.2, 15.6], [10, -68.4, 15], [16, -70, 12]], Object.assign({}, slabs, { count: countFor(quality, 34, 20, 8), wide: 2.4, seed: 1700, moss: 1, isFree: (x, foot, top, wide) => { return x + wide < -6.6 || x - wide > 2.4; } }));
  addSlabs(heap, random, [[-26, -65, 8], [-12, -64.8, 11], [-4, -65.6, 9.6], [8, -65.6, 8.6], [15, -67.4, 6]], Object.assign({}, slabs, { count: countFor(quality, 44, 26, 10), wide: 2.4, seed: 1800, moss: 1.1, isFree: (x, foot, top, wide) => { return x + wide < -12.4 || x - wide > 4 || (x - wide > -8.4 && x + wide < 0.4); } }));
  // Skyline: many splinters, the needle right of the falls, the two horns.
  addSplinters(heap, random, [[16, -79, 41], [9, -78, 36], [5.6, -78, 31]], countFor(quality, 6, 4, 2), 6, OLIVE, 3);
  addSplinters(heap, random, [[-6.4, -78, 31], [-12, -77, 33], [-22, -78, 38], [-30, -78, 43]], countFor(quality, 12, 7, 4), 6, OLIVE, 3.6);
  addSplinters(heap, random, [[-30, -78, 43], [-44, -75, 44], [-52, -62, 40], [-55, -48, 32]], countFor(quality, 9, 5, 3), 7, OLIVE, 4.4);
  const needles = [
    { x: 10.4, z: -76.4, height: 45, wide: 2.6, thin: 2, leanX: 0.9, leanZ: 0, turn: 0.2, blunt: 0.1 },
    { x: -33, z: -76, height: 63, wide: 7, thin: 5.4, leanX: 1.6, leanZ: 0.8, turn: 0.4, blunt: 0.6 },
    { x: -45, z: -73, height: 65, wide: 9.4, thin: 6.4, leanX: -1.8, leanZ: 0.6, turn: 0.1, blunt: 0.75 },
    { x: -39, z: -75, height: 52, wide: 5, thin: 4.6, leanX: 0.4, leanZ: 0, turn: 0.8, blunt: 0.3 },
    { x: -52, z: -57, height: 51, wide: 7, thin: 5, leanX: -2, leanZ: 1, turn: 1, blunt: 0.4 },
  ];
  needles.forEach((needle, index) => {
    addSpike(heap, Object.assign({ foot: needle.height - 34 + 6 * Math.min(1, index), columns: countFor(quality, 11, 8, 6), rows: countFor(quality, 11, 8, 5), seed: 301 + index * 7, colour: OLIVE, moss: 0.3, tile: 9, splinters: 2 }, needle));
  });
  // Leaning slabs against the foot of the wall, half drowned.
  for (let index = 0; index < countFor(quality, 16, 9, 4); index += 1) {
    const x = -50 + index * (62 / countFor(quality, 16, 9, 4)) + random() * 3;
    if (x > -14 && x < 6) {
      continue;
    }
    addSpike(heap, { x, z: -67 + random() * 4 + Math.max(0, -28 - x) * 0.45, foot: -1.6, height: 4 + random() * 9, wide: 3 + random() * 3, thin: 1.6 + random(), turn: random() * 1.4 - 0.7, leanX: (random() - 0.5) * 3, leanZ: -1.4 - random(), blunt: 0.6, columns: 6, rows: 4, seed: 900 + index, colour: OLIVE, moss: 0.62, tile: 7 });
  }
  return tops;
}

/* ------------------------------------------------------------------ */
/* The left bank                                                        */
/* ------------------------------------------------------------------ */

// How far (metres) a place lies in from the milk on the left bank.
function inLeftBank(x, z) {
  const wave = 1.6 * Math.sin(z * 0.31) + 1.1 * Math.sin(z * 0.73 + 1);
  let edge = -20.6 + wave;
  // At the far end it draws back behind Fishing's flower bed.
  edge = edge - 13 * smoothStep(-25, -36, z) - 7 * smoothStep(-46, -58, z);
  // By the terrace it ends at the broken block.
  edge = edge - 1.2 * smoothStep(-9, -4, z);
  return edge - x;
}

// The height of the left bank: a flower bed by the milk, then a mossy slope.
export function leftHeightAt(x, z) {
  const inward = inLeftBank(x, z);
  if (inward < 0) {
    return -0.6 + Math.max(-0.9, inward * 0.4) - fallToLawn(inward, z);
  }
  const rough = fractalNoise(x * 0.16, z * 0.16, 811, 3) - 0.5;
  const bed = -0.6 + 0.72 * smoothStep(0, 1.1, inward);
  const slope = smoothStep(7, 34, inward) * (9 + 9 * smoothStep(2, -40, z)) + Math.max(0, inward - 12) * 0.1;
  const outer = smoothStep(4, 26, z) * 5 * smoothStep(3, 24, inward);
  return bed + rough * (0.34 + 3.4 * smoothStep(6, 20, inward)) + slope - outer - fallToLawn(inward, z);
}

// Roots, bank and stump on the left (03, 09). Returns topAt functions, the
// ground's own first.
export function addLeftBank(heap, random, quality) {
  const ground = addField(heap, {
    box: [-74, -17, -58, 22], gap: countFor(quality, 1.6, 2.6, 5.6), heightAt: leftHeightAt, tile: 9, lowest: -0.55, skirts: ["left", "near"],
    mossAt: () => { return 0.96; },
    colourAt: (x, z) => {
      const bed = smoothStep(9, 3, inLeftBank(x, z));
      return [0.66 - 0.1 * bed, 0.76 - 0.1 * bed, 0.42 - 0.06 * bed];
    },
  });
  const sides = countFor(quality, 12, 8, 6);
  const segments = countFor(quality, 30, 18, 11);
  const tops = [ground];
  // The great roots: out of the cliff's foot, over one another, down to the milk.
  const roots = [
    [[-58, 11, -50, 3], [-46, 9, -48, 2.7], [-37, 6, -44, 2.4], [-29, 4.6, -42, 2.1], [-22, 2.2, -41, 1.6], [-15.4, 0.9, -39.5, 1], [-11.4, -0.5, -37.4, 0.5]],
    [[-56, 9, -40, 2.6], [-46, 7, -36, 2.4], [-38, 5.2, -33, 2.2], [-31, 3, -32.6, 1.8], [-24, 1.5, -31.4, 1.3], [-17, 0.5, -30.2, 0.8], [-12, -0.5, -31.2, 0.4]],
    [[-60, 10, -30, 2.4], [-50, 7, -26, 2.3], [-42, 5.4, -21, 2.1], [-35, 3.2, -18.4, 1.8], [-29, 1.6, -19, 1.2], [-24.6, 0.5, -21, 0.7], [-21.4, -0.4, -23, 0.3]],
    [[-54, 9, -44, 1.7], [-42, 9.4, -40, 1.6], [-33, 7, -38.6, 1.4], [-26, 3.4, -37, 1.1], [-20, 1.2, -35.4, 0.8], [-15, -0.4, -34, 0.4]],
    [[-62, 9, -20, 2.2], [-50, 6.4, -13, 2], [-41, 4.4, -8, 1.8], [-33, 2.4, -4, 1.5], [-27, 1, -1.6, 1], [-22, 0.2, 0.8, 0.5]],
    [[-46, 8, -52, 2], [-34, 6.6, -53, 1.8], [-25, 5.2, -50.6, 1.6], [-18, 3, -49.6, 1.3], [-12.6, 1, -48.4, 0.9], [-8.6, -0.5, -46.6, 0.4]],
    [[-38, 5.6, -33, 1.1], [-33, 4.4, -28, 0.9], [-28, 2, -25.6, 0.7], [-23.6, 0.3, -25, 0.4]],
    [[-29, 4.4, -42, 0.9], [-24, 3.6, -45, 0.8], [-19, 1.4, -44, 0.55], [-14, -0.2, -43, 0.3]],
  ];
  roots.slice(0, countFor(quality, 8, 8, 6)).forEach((points, index) => {
    // They begin inside the hill.
    points[0][1] -= 4;
    tops.push(addRoot(heap, points, { sides, segments, seed: 400 + index * 9, colour: [0.56, 0.54, 0.34], moss: 0.98 }));
  });
  // The split hollow stump by the milk, about 4 m high (03, 09).
  addStump(heap, -23.8, -12.5, quality);
  for (let claw = 0; claw < 6; claw += 1) {
    const turn = claw * 1.05 + 0.3;
    addRoot(heap, [[-23.8 + Math.cos(turn) * 0.9, 0.6, -12.5 + Math.sin(turn) * 0.9, 0.4], [-23.8 + Math.cos(turn) * 1.9, 0.3, -12.5 + Math.sin(turn) * 1.9, 0.24], [-23.8 + Math.cos(turn + 0.2) * 2.8, 0, -12.5 + Math.sin(turn + 0.2) * 2.8, 0.1]], { sides: 5, segments: 5, seed: 560 + claw, colour: [0.4, 0.32, 0.19], moss: 0.86 });
  }
  // Loose rocks on the slope.
  tops.push(...addBoulders(heap, random, [[-31, -9, 1.4], [-40, -28, 2], [-29, -22, 0.8], [-48, 2, 2.4], [-36, 8, 1.8]], leftHeightAt, quality, OLIVE));
  return tops;
}

// Round mossy boulders, half sunk in: [x, z, size] each, sitting on heightAt.
// Returns topAt functions for those one can rest on.
export function addBoulders(heap, random, list, heightAt, quality, colour) {
  const tops = [];
  for (const [x, z, size] of list) {
    const sides = countFor(quality, 18, 12, 8);
    const rows = countFor(quality, 9, 6, 4);
    const y = heightAt(x, z);
    const seed = 3000 + Math.floor(random() * 4000);
    const turned = random() * FULL_TURN;
    const reach = [size * (0.95 + random() * 0.4), size * (0.72 + random() * 0.3), size * (0.8 + random() * 0.3)];
    let below = [];
    for (let row = 0; row <= rows; row += 1) {
      const pitch = -0.75 + (row / rows) * (Math.PI / 2 + 0.75);
      const line = [];
      for (let side = 0; side <= sides; side += 1) {
        const turn = ((side % sides) / sides) * FULL_TURN;
        // Under its middle it only spreads, so that no slope shows a hollow.
        const wide = Math.cos(Math.max(0, pitch)) + 0.16 * Math.max(0, -pitch);
        const wayX = Math.cos(turn) * wide;
        const wayZ = Math.sin(turn) * wide;
        const wayY = Math.sin(pitch);
        // Broad dents, and one or two flat broken sides.
        const dent = fractalNoise(wayX * 1.1 + wayY * 0.7 + 20, wayZ * 1.1 - wayY * 0.5 + 20, seed, 3) - 0.5;
        const flat = Math.min(1, 0.86 / Math.max(0.5, wayX * Math.cos(seed) + wayZ * Math.sin(seed) + wayY * 0.35));
        const swell = (0.92 + dent * 0.75) * flat;
        const outX = wayX * reach[0] * swell;
        const outZ = wayZ * reach[2] * swell;
        const light = (0.44 + 0.5 * smoothStep(-0.6, 0.9, wayY)) * (0.8 + dent * 0.9);
        const moss = smoothStep(-0.35, 0.65, wayY + dent * 1.6);
        line.push(heap.corner(x + outX * Math.cos(turned) - outZ * Math.sin(turned), y - size * 0.06 + wayY * reach[1] * swell, z + outX * Math.sin(turned) + outZ * Math.cos(turned), colour.map((part) => { return part * light * 1.25; }), [(side / sides) * Math.max(1, Math.round(size * 1.1)), (pitch * size) / 5, surfaceCode(ROCK, 0.18 + 0.76 * moss), 0.25]));
      }
      if (row > 0) {
        for (let side = 0; side < sides; side += 1) {
          heap.quad(below[side], line[side], line[side + 1], below[side + 1]);
        }
      }
      below = line;
    }
    if (size >= 1.4) {
      tops.push(function topAt(placeX, placeZ) {
        const away = Math.hypot(placeX - x, placeZ - z) / size;
        if (away > 0.78) {
          return null;
        }
        return y - size * 0.06 + reach[1] * 0.92 * Math.sqrt(1 - away * away * 0.9);
      });
    }
  }
  return tops;
}

// The hollow stump by the milk: a broken trunk, open at the top, highest on one
// side, that spreads into roots at its foot (03, 09).
function addStump(heap, middleX, middleZ, quality) {
  const sides = countFor(quality, 26, 18, 11);
  const rows = countFor(quality, 9, 6, 4);
  const rings = [];
  for (let side = 0; side <= sides; side += 1) {
    const turn = ((side % sides) / sides) * FULL_TURN;
    const jag = fractalNoise(Math.cos(turn) * 4 + 9, Math.sin(turn) * 4 + 9, 523, 2);
    const near = 0.5 + 0.5 * Math.cos(turn - 2.4);
    rings.push({ turn, top: 0.9 + 3.7 * Math.pow(near, 1.6) * (0.55 + 0.75 * jag) + jag * 0.5, lobe: Math.max(0, Math.cos(turn * 5 + 0.6)) });
  }
  // One skin of it: the outer one, or the dark one inside.
  function addSkin(isInside) {
    let below = [];
    for (let row = 0; row <= rows; row += 1) {
      const line = rings.map((ring, side) => {
        const high = -0.5 + (ring.top + 0.5) * (row / rows);
        const spread = Math.exp(-Math.max(0, high) * 1.7);
        const rib = fractalNoise(Math.cos(ring.turn) * 5 + 30, Math.sin(ring.turn) * 5 + high * 0.25, 541, 2) - 0.5;
        let reach = 0.78 + rib * 0.42 + spread * (0.62 + 0.8 * ring.lobe) - 0.03 * high;
        let light = 0.55 + rib * 1.1 + 0.12 * high;
        let moss = 0.95 * smoothStep(2.2, 0.2, high + rib * 2);
        if (isInside) {
          reach = (0.78 + rib * 0.42 - 0.03 * high) * (0.74 + 0.2 * (row / rows));
          light = 0.1 + 0.3 * (row / rows);
          moss = 0.05;
        }
        // It leans a little, away from the milk.
        return heap.corner(middleX - high * 0.09 + Math.cos(ring.turn) * reach, high, middleZ + high * 0.05 + Math.sin(ring.turn) * reach, [0.62 * light, 0.47 * light, 0.29 * light], [(side / sides) * 3, high / 2.6, surfaceCode(ROCK, moss), 0.2]);
      });
      if (row > 0) {
        for (let side = 0; side < sides; side += 1) {
          if (isInside) {
            heap.quad(below[side + 1], line[side + 1], line[side], below[side]);
          } else {
            heap.quad(below[side], line[side], line[side + 1], below[side + 1]);
          }
        }
      }
      below = line;
    }
    return below;
  }
  const outer = addSkin(false);
  const inner = addSkin(true);
  for (let side = 0; side < sides; side += 1) {
    heap.quad(outer[side], inner[side], inner[side + 1], outer[side + 1]);
  }
}

/* ------------------------------------------------------------------ */
/* The right side                                                       */
/* ------------------------------------------------------------------ */

// How far (metres) a place lies up the slope on the right.
function inRightSlope(x, z) {
  const foot = 25.5 + 8.4 * smoothStep(-6, -26, z) - 5 * smoothStep(-34, -46, z) - 4 * smoothStep(0, 9, z) + 2.4 * Math.sin(z * 0.23) + 1.1 * Math.sin(z * 0.61);
  return x - foot;
}

// The height of the slope on the right: grass by the terrace, then a dark mossy
// hill up to the wall.
export function rightHeightAt(x, z) {
  const inward = inRightSlope(x, z);
  const rough = fractalNoise(x * 0.15 + 30, z * 0.15, 821, 3) - 0.5;
  // Level grass between the terrace's end and the flower bed.
  let level = -1.4;
  if (z > -11) {
    level = -1.4 + 1.62 * smoothStep(17.4, 19.2, x + 0.5 * Math.sin(z)) * smoothStep(-10.4, -8.6, z + 0.5 * Math.sin(x * 0.7));
  }
  const hill = -0.7 + 0.95 * smoothStep(-3.4, -1, inward) + smoothStep(1, 23, inward) * 9.6 + Math.max(0, inward - 14) * 0.12 + rough * (0.2 + 4.4 * smoothStep(3, 15, inward)) - 5 * smoothStep(12, 34, z) * smoothStep(2, 20, inward) - fallToLawn(inward - 1, z);
  level -= fallToLawn(-9, z);
  return Math.max(level + rough * 0.5 * smoothStep(-1.2, 0.1, level), hill);
}

// Slope, root mound, dark wall, cave and ledges on the right (04, 05, 07, 09,
// 10). `shards` is the heap of glowing slivers. Returns topAt functions, the
// ground's own first.
export function addRightSide(THREE, heap, shards, random, quality) {
  const tops = [];
  const fine = countFor(quality, 1.35, 0.82, 0.22);
  tops.push(addField(heap, {
    box: [17, 73, -47, 30], gap: countFor(quality, 1.6, 2.6, 5.6), heightAt: rightHeightAt, tile: 9, lowest: -0.5, skirts: ["right", "near", "far"],
    mossAt: () => { return 0.97; },
    colourAt: (x, z) => {
      const dark = smoothStep(4, 22, inRightSlope(x, z));
      return [0.66 - 0.42 * dark, 0.76 - 0.42 * dark, 0.4 - 0.2 * dark];
    },
  }));
  tops.push(...addBoulders(heap, random, [[44, -31, 4.4], [17.2, -44.9, 1.9], [20.6, -46.4, 1.7], [9.6, -40.6, 1.3], [11.8, -42.2, 1.6], [31, 1, 1.4], [38, -8, 1.9], [27.5, 14, 2.2], [36, 20, 2.6], [51, -12, 2.4]], rightHeightAt, quality, SHADED));
  // Stones along the end of the flower bank round the corner.
  addBoulders(heap, random, [[21, -68.6, 1.9], [18.4, -67.2, 1.3], [23.6, -66, 1.5], [15.6, -66.6, 1.1], [26.4, -63.6, 1.3]], () => { return -0.3; }, quality, SHADED);
  // The root mound: a long rough back of earth between the pool and the basin.
  tops.push(addCliff(heap, cliff({ spine: [[16.5, -51.5, 3, 5.6], [22, -52, 4.4, 7], [31, -51.6, 4.6, 7.6], [40, -50.6, 4.6, 7.9], [49, -49, 4.4, 9]], columns: Math.round(46 * fine), rows: countFor(quality, 10, 6, 4), rings: 4, groove: 2.6, depth: 0.9, lean: 0.22, rounding: 0.5, ragged: 1.6, crags: 0.8, bays: 1, broken: 0.5, colour: EARTH, mossTop: 0.98, mossSide: 0.52, seed: 41, tile: 8 })));
  const mound = [
    [[26, 7.6, -49, 1.5], [21, 6.4, -46.6, 1.3], [16, 3.6, -45, 1], [11.6, 1.2, -44.4, 0.7], [8.4, -0.5, -43.6, 0.35]],
    [[33, 8, -48, 1.6], [28, 6, -45.6, 1.4], [23.4, 3, -43.6, 1], [19, 0.8, -42.6, 0.6], [15.6, -0.2, -41.6, 0.3]],
    [[41, 8.6, -47.6, 1.5], [36, 6.6, -44.6, 1.3], [31.4, 3, -42.4, 0.9], [27.4, 0.3, -40.6, 0.5]],
    [[21, 7, -54, 1.2], [15, 4.6, -56, 1.1], [10.6, 1.8, -57, 0.8], [7, -0.4, -57.6, 0.4]],
  ];
  mound.forEach((points, index) => {
    points[0][1] -= 2.4;
    tops.push(addRoot(heap, points, { sides: countFor(quality, 11, 8, 6), segments: countFor(quality, 22, 13, 8), seed: 610 + index * 7, colour: [0.7, 0.62, 0.38], moss: 0.86 }));
  });
  // Broken spikes of old wood along the milk (09 below right, 10 middle).
  const spikes = [[13.6, -52, 3.4], [16, -57, 5.2], [18.4, -57.6, 4.4], [24, -57.8, 3.4], [30.4, -57.6, 4.2], [11.8, -47, 2.6], [36, -57, 5.6], [44, -56, 6.4], [47, -53, 7.4], [50.6, -52, 10.4]];
  spikes.slice(0, countFor(quality, 10, 10, 6)).forEach((spike, index) => {
    addSpike(heap, { x: spike[0], z: spike[1], foot: -1, height: spike[2] + 1.2, wide: 1.7 + spike[2] * 0.16, thin: 0.9 + spike[2] * 0.06, turn: index * 1.3, leanX: Math.sin(index * 2.1) * 1.3, leanZ: Math.cos(index * 1.7) * 0.8, blunt: 0.12, columns: 7, rows: countFor(quality, 7, 5, 4), seed: 660 + index * 3, colour: [0.52, 0.4, 0.24], moss: 0.42, tile: 3, splinters: countFor(quality, 3, 2, 1) });
  });
  // The near-black wall: its foot stands out in thick trunks.
  const wallColumns = Math.round(70 * fine);
  const wallRows = countFor(quality, 18, 12, 6);
  const start = heap.corner(60, -40, -90, [0, 0, 0], [0, 0, 0, 0]) + 1;
  tops.push(addCliff(heap, cliff({
    foot: -1.4, columns: wallColumns, rows: wallRows, spine: [[14, -84, 5, 45], [23, -95, 7, 50], [37, -101, 9, 57], [52, -100, 10, 60], [66, -92, 10, 57], [75, -76, 10, 52], [79, -56, 9, 46], [80, -36, 8, 36], [80, -16, 7, 24], [78, 2, 6, 12]],
    groove: 5.4, depth: 3.1, lean: 0.12, ragged: 7, crags: 5, bays: 3.4, colour: NEAR_BLACK, mossSide: 0.16, mossTop: 0.5, seed: 53, tile: 13,
  })));
  tops.push(addCliff(heap, cliff({ foot: DEEP, columns: Math.round(20 * fine) + 6, rows: 3, rings: 1, spine: [[58, -102, 14, 4], [71, -94, 14, 8], [81, -78, 14, 3], [85, -56, 13, 7], [86, -30, 12, 3], [82, 4, 9, 2]], colour: NEAR_BLACK, depth: 3, ragged: 5, crags: 3, broken: 0, mossSide: 0.1, seed: 59, colour: SHADED })));
  // An arm of it comes forward beside the cave and closes the pool in on the
  // right, near-black from top to foot (01, 07; in 10 it frames the left side).
  tops.push(addCliff(heap, cliff({
    spine: [[70, -43.6, 7, 44], [61, -45.4, 6, 39], [54, -47, 5, 29], [49, -48.4, 3.8, 17]], columns: Math.round(40 * fine), rows: countFor(quality, 14, 9, 5),
    groove: 4.6, depth: 2.3, lean: 0.16, ragged: 5, crags: 4, bays: 2.2, colour: NEAR_BLACK, mossSide: 0.24, mossTop: 0.6, seed: 57, tile: 12,
  })));
  addSplinters(heap, random, [[16, -84, 43], [24, -94, 48], [38, -99, 55], [54, -98, 58], [68, -88, 53], [78, -60, 44], [79, -36, 33]], countFor(quality, 12, 7, 4), 9, SHADED, 6);
  addSlabs(heap, random, [[16, -78, 46], [24, -88, 50], [37, -92, 57], [52, -90, 60], [59, -84, 57], [66, -74, 52], [70, -56, 46], [72, -36, 35], [73, -17, 23], [72, -2, 12]], { count: countFor(quality, 60, 36, 9), wide: 8, seed: 2100, colour: [0.3, 0.38, 0.29], columns: countFor(quality, 8, 6, 5), rows: countFor(quality, 7, 4, 3), moss: 0.3, isFree: (x, foot, top, wide, z) => { return x < 60 || z < -71 || z > -43; } });
  // Mossy ledges to climb, and the jagged cave mouth over them (07, 10).
  tops.push(addCliff(heap, cliff({ spine: [[53, -86, 4.5, 6], [57, -77, 5, 7.6], [58, -67, 5, 9.4], [59, -56, 5, 10.2]], columns: Math.round(34 * fine), rows: countFor(quality, 9, 6, 4), ragged: 1, crags: 1.2, bays: 1.2, depth: 1.1, lean: 0.1, colour: SHADED, mossTop: 0.96, mossSide: 0.34, seed: 71 })));
  addCaveMouth(THREE, heap, random, quality);
  const mossy = { columns: countFor(quality, 8, 6, 5), rows: countFor(quality, 6, 4, 3), colour: [0.5, 0.52, 0.3], moss: 1.1, wide: 3, isClose: true };
  addSlabs(heap, random, [[16, -73.6, 8.6], [22, -79.4, 9.4], [32, -84.6, 9], [43, -86, 7]], Object.assign({}, mossy, { count: countFor(quality, 30, 18, 7), seed: 2400 }));
  addSlabs(heap, random, [[18, -73, 34], [21.6, -78, 36], [24, -86, 42]], Object.assign({}, mossy, { count: countFor(quality, 16, 10, 4), seed: 2500, wide: 4, colour: OLIVE }));
  // The ledge at the foot of the cliff, whence two small falls spring (10).
  tops.push(addCliff(heap, cliff({ spine: [[14, -77, 3.4, 9], [21, -84, 3.8, 9.6], [31, -89, 3.8, 9.2], [42, -90, 3.4, 7.6]], columns: Math.round(40 * fine), rows: countFor(quality, 9, 6, 4), ragged: 0.8, crags: 0.9, bays: 1.2, depth: 1.2, lean: 0.14, mossTop: 0.96, mossSide: 0.42, colour: [0.74, 0.74, 0.44], seed: 77 })));
  addCracks(THREE, heap, shards, random, { start, columns: wallColumns, rows: wallRows, count: countFor(quality, 34, 16, 8) });
  return tops;
}

// Where the way into the cave begins, and which way it looks out.
export const CAVE = { x: 55.5, z: -57, y: 10 };

// The mouth of the cave: dark trunks that lean together over a hollow, with
// teeth of rock hanging from its roof (07; the inside after the picture of the
// cave behind it).
function addCaveMouth(THREE, heap, random, quality) {
  const dark = [0.05, 0.075, 0.07];
  const columns = countFor(quality, 9, 7, 5);
  const rows = countFor(quality, 9, 6, 4);
  const trunks = [
    { x: CAVE.x + 3.6, z: CAVE.z - 10, height: 25, wide: 5.6, thin: 5, leanX: -1.4, leanZ: 3.6, turn: 0.3 },
    { x: CAVE.x + 3, z: CAVE.z + 10.6, height: 23, wide: 4.8, thin: 5, leanX: -0.8, leanZ: -3.4, turn: -0.4 },
    { x: CAVE.x + 7.4, z: CAVE.z - 14, height: 29, wide: 7, thin: 6, leanX: 0, leanZ: 3, turn: 0.9 },
    { x: CAVE.x + 7.6, z: CAVE.z + 13.4, height: 27, wide: 7, thin: 6, leanX: 0, leanZ: -3, turn: 1.7 },
    // The end of it, in a faint teal light.
    { x: CAVE.x + 8, z: CAVE.z, height: 24, wide: 4, thin: 18, leanX: -1, leanZ: 0, turn: 0, colour: [0.08, 0.42, 0.37], blunt: 1 },
  ];
  trunks.forEach((trunk, index) => {
    addSpike(heap, Object.assign({ foot: 4, blunt: 0.7, columns, rows, seed: 810 + index * 5, colour: dark, moss: 0.1, tile: 6 }, trunk));
  });
  for (let tooth = 0; tooth < countFor(quality, 15, 10, 5); tooth += 1) {
    const share = random();
    // Hanging: its foot is up in the roof and its tip points down.
    addSpike(heap, { x: CAVE.x + 1.6 + random() * 8, z: CAVE.z + (share - 0.5) * 13, foot: 25, height: 9.5 + 13 * Math.abs(share - 0.5) + random() * 4, wide: 2.2 + random() * 2.4, thin: 1.6 + random(), turn: random() * 3, leanX: -random() * 1.4, leanZ: random() - 0.5, blunt: 0, columns: 5, rows: 4, seed: 850 + tooth, colour: dark, moss: 0.08, tile: 5 });
  }
}

// Thin glowing cracks that run up the dark wall. `net` says where its corners
// are in the heap: { start, columns, rows, count }.
function addCracks(THREE, heap, shards, random, net) {
  const step = new THREE.Vector3();
  const upright = new THREE.Vector3(0, 1, 0);
  const turn = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  // A place on the wall's skin between four of its corners, a hand in front.
  function skinAt(across, up) {
    const column = Math.floor(across);
    const row = Math.floor(up);
    const partX = across - column;
    const partY = up - row;
    const corner = net.start + row * (net.columns + 1) + column;
    const places = [heap.placeOf(corner), heap.placeOf(corner + 1), heap.placeOf(corner + net.columns + 1), heap.placeOf(corner + net.columns + 2)];
    const spot = [0, 1, 2].map((axis) => { return (places[0][axis] * (1 - partX) + places[1][axis] * partX) * (1 - partY) + (places[2][axis] * (1 - partX) + places[3][axis] * partX) * partY; });
    const alongX = places[1][0] - places[0][0];
    const alongZ = places[1][2] - places[0][2];
    const long = Math.max(0.01, Math.hypot(alongX, alongZ));
    return new THREE.Vector3(spot[0] + (alongZ / long) * 0.3, spot[1], spot[2] - (alongX / long) * 0.3);
  }
  for (let crack = 0; crack < net.count; crack += 1) {
    let across = random() * (net.columns - 2);
    let up = random() * (net.rows - 4) * 0.6;
    const phase = random();
    const pieces = 5 + Math.floor(random() * 9);
    const light = 0.5 + random() * 0.9;
    let from = skinAt(across, up);
    // Only where the pool can see it.
    if (from.z < -99 || from.x > 84) {
      continue;
    }
    for (let piece = 0; piece < pieces; piece += 1) {
      across = Math.min(net.columns - 1.02, Math.max(0, across + (random() - 0.5) * 0.2));
      up += 0.1 + random() * 0.22;
      if (up > net.rows - 1.1) {
        break;
      }
      const to = skinAt(across, up);
      step.copy(to).sub(from);
      const long = step.length();
      if (long < 7) {
        turn.setFromUnitVectors(upright, step.clone().normalize());
        const middle = from.clone().add(to).multiplyScalar(0.5);
        addShard(THREE, shards, new THREE.Matrix4().compose(middle, turn, one), (0.04 + random() * 0.11) * (1 - piece / (pieces * 1.3)), long * 1.04, [0.5 * light, 1.15 * light, 0.9 * light], phase);
      }
      from = to;
    }
  }
}

// Bright veins of power that run over the milk: many in the hidden basin (10),
// a few in the pool (09).
export function addVeins(THREE, shards, random, count) {
  for (let vein = 0; vein < count; vein += 1) {
    let x = 20 + random() * 34;
    let z = -78 + random() * 16;
    if (vein % 4 === 3) {
      x = -9 + random() * 14;
      z = -36 + random() * 22;
    }
    let turn = random() * FULL_TURN;
    const phase = random();
    for (let piece = 0; piece < 9; piece += 1) {
      const long = 0.35 + random() * 0.9;
      const frame = new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(turn) * long * 0.5, -0.17, z + Math.sin(turn) * long * 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn))), new THREE.Vector3(1, 1, 1));
      addShard(THREE, shards, frame, 0.03 + random() * 0.04, long * 1.06, [1.7, 2, 1.95], phase);
      x += Math.cos(turn) * long;
      z += Math.sin(turn) * long;
      turn += (random() - 0.5) * 1.9;
    }
  }
}

// The drawn height at a place, not above `ceiling`.
function drawnHeightAt(tops, x, z, ceiling) {
  let highest = -99;
  for (const topAt of tops) {
    const top = topAt(x, z, ceiling);
    if (top !== null && top <= ceiling && top > highest) {
      highest = top;
    }
  }
  return highest;
}

// The nearest lip of drawn land round a place, whence something can hang: ground
// near `height` that falls away on one side. Returns { x, y, z, turn } or null.
function findEdge(tops, x, height, z) {
  const ways = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
  let edge = null;
  let nearest = 99;
  for (let across = -3; across <= 3; across += 0.75) {
    for (let along = -3; along <= 3; along += 0.75) {
      const top = drawnHeightAt(tops, x + across, z + along, height + 3);
      const away = Math.hypot(across, along) + Math.abs(top - height) * 0.5;
      if (away >= nearest || top < height - 3) {
        continue;
      }
      for (const way of ways) {
        const low = drawnHeightAt(tops, x + across + way[0] * 0.75, z + along + way[1] * 0.75, height + 3);
        if (top - low > 1.3) {
          nearest = away;
          edge = { x: x + across + way[0] * 0.5, y: top - 0.05, z: z + along + way[1] * 0.5, turn: Math.atan2(way[0], way[1]) };
          break;
        }
      }
    }
  }
  return edge;
}

// Curtains of hanging moss and vines over edges: calls hang(x, y, z, wide, high,
// turn) at places along the great roots and the ledges.
export function hangVines(random, count, hang, tops) {
  const lines = [
    [[-14, 16, -68.8], [14, 15.6, -69]], [[-22, 10.6, -65.2], [12, 10.2, -65.6]], [[17, 6.4, -46.6], [47, 8, -44.4]], [[16, 6.6, -57], [44, 8, -56.6]], [[-40, 5.4, -42], [-20, 2, -39.6]], [[-42, 6, -34.4], [-24, 1.6, -30]],
    [[16, 9.2, -73.4], [40, 8.6, -86.4]], [[51.6, 7, -78], [53.6, 9.6, -56]], [[-52, 24, -58], [-24, 26, -70]], [[-44, 5, -19.4], [-32, 2.6, -16.8]],
  ];
  for (let index = 0; index < count; index += 1) {
    const line = lines[index % lines.length];
    const share = random();
    const spot = line[0].map((value, axis) => { return value + (line[1][axis] - value) * share; });
    const wide = 1.8 + random() * 2.6;
    const edge = findEdge(tops, spot[0] + (random() - 0.5) * 1.6, spot[1], spot[2] + (random() - 0.5) * 1.6);
    if (edge !== null) {
      hang(edge.x, edge.y - random() * 0.2, edge.z, wide, wide * (0.9 + random() * 0.9), edge.turn + (random() - 0.5) * 0.5);
    }
  }
}

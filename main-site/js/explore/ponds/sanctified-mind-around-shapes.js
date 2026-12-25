// Explore: the shapes the Sanctified Mind's arena is built from: cliffs and
// islands, black rock spikes, worn blocks, slivers of light, trees and leaf
// cards. A heap gathers many of them into one mesh.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { DRIP_METRES, LEAF_CORNERS, ROCK, surfaceCode } from "./sanctified-mind-around-look.js";

const FULL_TURN = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Heaps                                                                */
/* ------------------------------------------------------------------ */

// Gathers corners and triangles. `extraName` and `extraSize` name the one
// attribute the heap's material needs besides position, normal and colour.
export function makeHeap(THREE, extraName, extraSize) {
  let positions = [];
  let normals = [];
  let colours = [];
  let extras = [];
  let indices = [];
  return {
    // Adds a corner and gives back its number. `extra` is a list.
    corner(x, y, z, colour, extra, normal) {
      positions.push(x, y, z);
      colours.push(colour[0], colour[1], colour[2]);
      for (let part = 0; part < extraSize; part += 1) {
        if (part < extra.length) {
          extras.push(extra[part]);
        } else {
          extras.push(0);
        }
      }
      if (normal !== undefined) {
        normals.push(normal[0], normal[1], normal[2]);
      }
      return positions.length / 3 - 1;
    },
    // Where a corner is, as [x, y, z], until the heap is built.
    placeOf(number) {
      return [positions[number * 3], positions[number * 3 + 1], positions[number * 3 + 2]];
    },
    triangle(first, second, third) {
      indices.push(first, second, third);
    },
    // Two triangles through four corners, in order round the edge.
    quad(first, second, third, fourth) {
      indices.push(first, second, third, first, third, fourth);
    },
    // The mesh of all that was added; the heap is empty afterwards.
    build(material, name) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
      geometry.setAttribute(extraName, new THREE.BufferAttribute(new Float32Array(extras), extraSize));
      geometry.setIndex(indices);
      if (normals.length === positions.length) {
        geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      } else {
        geometry.computeVertexNormals();
      }
      positions = [];
      normals = [];
      colours = [];
      extras = [];
      indices = [];
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      return mesh;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Cliffs, walls and islands                                            */
/* ------------------------------------------------------------------ */

// A line through [x, z, half thickness, height] corners, and what is where
// along it.
function makeSpine(corners) {
  const lengths = [0];
  for (let index = 1; index < corners.length; index += 1) {
    lengths.push(lengths[index - 1] + Math.hypot(corners[index][0] - corners[index - 1][0], corners[index][1] - corners[index - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  // [x, z, half thickness, height] at `along` metres.
  function at(along) {
    let index = 1;
    while (index < corners.length - 1 && lengths[index] < along) {
      index += 1;
    }
    const share = Math.min(1, Math.max(0, (along - lengths[index - 1]) / (lengths[index] - lengths[index - 1])));
    return corners[index].map((value, part) => { return corners[index - 1][part] + (value - corners[index - 1][part]) * share; });
  }
  // Which way the line runs there, rounded off at the bends.
  function headingAt(along) {
    const before = at(Math.max(0, along - 4));
    const after = at(Math.min(total, along + 4));
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]);
    return [(after[0] - before[0]) / length, (after[1] - before[1]) / length];
  }
  return { total, at, headingAt };
}

// How wide (metres) a square of makeTopFinder's map is, how flat a triangle has
// to lie to be ground (the upright part of its normal), and how low ground can
// be: what is lower lies under the milk.
const TOP_CELL = 3;
const TOP_FLATNESS = 0.36;
const TOP_LOWEST = -0.3;

// Gives back topAt(x, z): how high the triangles in `faces` (corner numbers in
// `heap`, three for each) lie there, or null beside them. It reads the drawn
// shape itself, so nothing sinks into it or hovers over it. Steep faces are
// walls and don't count.
function makeTopFinder(heap, faces) {
  const triangles = [];
  const box = { minimumX: Infinity, maximumX: -Infinity, minimumZ: Infinity, maximumZ: -Infinity };
  for (let index = 0; index < faces.length; index += 3) {
    const first = heap.placeOf(faces[index]);
    const second = heap.placeOf(faces[index + 1]);
    const third = heap.placeOf(faces[index + 2]);
    const acrossX = second[0] - first[0];
    const acrossY = second[1] - first[1];
    const acrossZ = second[2] - first[2];
    const alongX = third[0] - first[0];
    const alongY = third[1] - first[1];
    const alongZ = third[2] - first[2];
    const normalX = acrossY * alongZ - acrossZ * alongY;
    const normalY = acrossZ * alongX - acrossX * alongZ;
    const normalZ = acrossX * alongY - acrossY * alongX;
    const length = Math.hypot(normalX, normalY, normalZ);
    if (length < 0.000001 || Math.abs(normalY) < length * TOP_FLATNESS || Math.max(first[1], second[1], third[1]) < TOP_LOWEST) {
      continue;
    }
    // The height goes evenly up and down from the first corner.
    triangles.push({ first, second, third, slopeX: -normalX / normalY, slopeZ: -normalZ / normalY });
    for (const corner of [first, second, third]) {
      box.minimumX = Math.min(box.minimumX, corner[0]);
      box.maximumX = Math.max(box.maximumX, corner[0]);
      box.minimumZ = Math.min(box.minimumZ, corner[2]);
      box.maximumZ = Math.max(box.maximumZ, corner[2]);
    }
  }
  const columns = Math.max(1, Math.ceil((box.maximumX - box.minimumX) / TOP_CELL) + 1);
  const cells = new Map();
  for (const triangle of triangles) {
    const { first, second, third } = triangle;
    const left = Math.floor((Math.min(first[0], second[0], third[0]) - box.minimumX) / TOP_CELL);
    const right = Math.floor((Math.max(first[0], second[0], third[0]) - box.minimumX) / TOP_CELL);
    const far = Math.floor((Math.min(first[2], second[2], third[2]) - box.minimumZ) / TOP_CELL);
    const near = Math.floor((Math.max(first[2], second[2], third[2]) - box.minimumZ) / TOP_CELL);
    for (let row = far; row <= near; row += 1) {
      for (let column = left; column <= right; column += 1) {
        const cell = row * columns + column;
        if (!cells.has(cell)) {
          cells.set(cell, []);
        }
        cells.get(cell).push(triangle);
      }
    }
  }
  return function topAt(pointX, pointZ) {
    if (pointX < box.minimumX || pointX > box.maximumX || pointZ < box.minimumZ || pointZ > box.maximumZ) {
      return null;
    }
    const found = cells.get(Math.floor((pointZ - box.minimumZ) / TOP_CELL) * columns + Math.floor((pointX - box.minimumX) / TOP_CELL));
    if (found === undefined) {
      return null;
    }
    let top = null;
    for (const triangle of found) {
      const height = triangle.first[1] + (pointX - triangle.first[0]) * triangle.slopeX + (pointZ - triangle.first[2]) * triangle.slopeZ;
      if ((top === null || height > top) && isOverTriangle(triangle, pointX, pointZ)) {
        top = height;
      }
    }
    return top;
  };
}

// True when a place, seen from straight above, lies on a triangle: then it is
// on the same side of all three edges.
function isOverTriangle(triangle, pointX, pointZ) {
  const sideOne = sideOfEdge(triangle.first, triangle.second, pointX, pointZ);
  const sideTwo = sideOfEdge(triangle.second, triangle.third, pointX, pointZ);
  const sideThree = sideOfEdge(triangle.third, triangle.first, pointX, pointZ);
  // A hair's breadth of slack, so that no gap opens between two neighbours.
  const lowest = Math.min(sideOne, sideTwo, sideThree);
  const highest = Math.max(sideOne, sideTwo, sideThree);
  return lowest > -0.0001 || highest < 0.0001;
}

// On which side of the edge from `start` to `end` a place lies: over 0 on one,
// under 0 on the other.
function sideOfEdge(start, end, pointX, pointZ) {
  return (end[0] - start[0]) * (pointZ - start[2]) - (end[2] - start[2]) * (pointX - start[0]);
}

// Raises a cliff, a wall or an island of rock into `heap` and gives back
// topAt(x, z), the height of its top there, or null beside it. `options`: {
//   spine       [x, z, half thickness, height] corners along its middle
//   foot        the y it starts at, under the milk
//   columns, rows, rings   how finely its sides (round and up) and its top are cut
//   groove      metres from one groove to the next
//   depth       how deep they are cut
//   lean        how far its foot stands out, against its height
//   rounding    how much its lip is rounded, 0 to 1
//   ragged      metres its top goes up and down; `teeth` how short its steps are
//   bays        metres its outline swings in and out, in broad buttresses
//   crags       metres of the blocky steps in its skyline
//   broken      metres its lip has crumbled away in places
//   colour, tile, seed
//   mossTop, mossSide   how green, 0 to 1
// }
export function addCliff(heap, options) {
  const { foot, columns, rows, rings, groove, depth, seed, colour, tile } = options;
  const spine = makeSpine(options.spine);
  const middle = spine.at(spine.total / 2);
  const around = spine.total * 2 + FULL_TURN * middle[2];
  // The rock's picture goes round a whole number of times, so that it meets
  // itself where the last column is the first again.
  const turnsOfPicture = Math.max(1, Math.round(around / tile));
  let { bays, crags, broken } = options;
  if (bays === undefined) {
    bays = 0;
  }
  if (crags === undefined) {
    crags = 0;
  }
  if (broken === undefined) {
    broken = 0;
  }
  // How far (metres) the outline stands out where its even line would run.
  function bayAt(lineX, lineZ) {
    const broad = 1 - Math.abs(fractalNoise(lineX / (groove * 2.7), lineZ / (groove * 2.7), seed + 51, 2) * 2 - 1);
    return bays * (broad * 2.4 - 1.7);
  }
  // How many metres of the lip are missing near a place, 0 for most of it.
  function crumbleAt(pointX, pointZ) {
    return broken * smoothStep(0.44, 0.78, fractalNoise(pointX / (groove * 1.9), pointZ / (groove * 1.9), seed + 57, 2));
  }
  // Its height at a place whose nearest spot on the line is `along`.
  function heightOf(pointX, pointZ, along) {
    const broad = fractalNoise(pointX * 0.045, pointZ * 0.045, seed + 3, 2) - 0.5;
    const teeth = fractalNoise(pointX * options.teeth, pointZ * options.teeth, seed + 5, 3) - 0.5;
    const block = fractalNoise(pointX / (groove * 1.5), pointZ / (groove * 1.5), seed + 61, 2);
    const steps = smoothStep(0.4, 0.46, block) * 0.5 + smoothStep(0.56, 0.62, block) * 0.5 - 0.5;
    return spine.at(along)[3] + options.ragged * (broad * 1.4 + teeth * 1.2) + crags * steps;
  }
  // The spot on the line and the way out from it, `round` metres round.
  function edgeAt(round) {
    const cap = Math.PI * middle[2];
    let along = round;
    let turn = 0;
    if (round > spine.total && round <= spine.total + cap) {
      along = spine.total;
      turn = (round - spine.total) / middle[2];
    } else if (round > spine.total + cap && round <= spine.total * 2 + cap) {
      along = spine.total * 2 + cap - round;
      turn = Math.PI;
    } else if (round > spine.total * 2 + cap) {
      along = 0;
      turn = Math.PI + (round - spine.total * 2 - cap) / middle[2];
    }
    const heading = spine.headingAt(along);
    const sideX = heading[1];
    const sideZ = -heading[0];
    return { along, outX: sideX * Math.cos(turn) + heading[0] * Math.sin(turn), outZ: sideZ * Math.cos(turn) + heading[1] * Math.sin(turn) };
  }
  const lip = [];
  // The corners of every triangle, to find the ground on it.
  const faces = [];
  // Draws four corners and keeps them for the ground.
  function addSkin(first, second, third, fourth) {
    heap.quad(first, second, third, fourth);
    faces.push(first, second, third, first, third, fourth);
  }
  let below = [];
  for (let row = 0; row <= rows; row += 1) {
    const up = row / rows;
    const line = [];
    for (let column = 0; column <= columns; column += 1) {
      // Uneven columns; the last one is the first again.
      let round = ((column % columns) + 0.6 * (fractalNoise(column * 3.7, 1, seed, 1) - 0.5)) * (around / columns);
      if (column % columns === 0) {
        round = 0;
      }
      let pictureAcross = (round / around) * turnsOfPicture;
      if (column === columns) {
        pictureAcross = turnsOfPicture;
      }
      const edge = edgeAt(round);
      const base = spine.at(edge.along);
      const startX = base[0] + edge.outX * base[2];
      const startZ = base[1] + edge.outZ * base[2];
      const top = heightOf(startX, startZ, edge.along) - crumbleAt(startX, startZ);
      const pointY = foot + (top - foot) * up;
      // Grooves follow the place itself, so they close where the ends meet.
      const acrossX = startX / groove;
      const acrossZ = startZ / groove;
      const drift = pointY / (groove * 13);
      const rib = 1 - Math.abs(fractalNoise(acrossX + drift, acrossZ - drift, seed + 11, 2) * 2 - 1);
      const fine = 1 - Math.abs(fractalNoise(acrossX * 2.7 + drift * 3, acrossZ * 2.7, seed + 17, 1) * 2 - 1);
      const bulge = fractalNoise(startX / (groove * 5) + 9, startZ / (groove * 5) + pointY / (groove * 6), seed + 23, 2) - 0.5;
      const bay = bayAt(startX, startZ);
      let out = bay + depth * ((rib - 0.72) * 2.3 + (fine - 0.6) * 0.55 + bulge * 2.6) * (0.55 + 0.45 * Math.min(1, up * 4));
      out = out + options.lean * (1 - up) * (1 - up) * (top - foot);
      out = out - options.rounding * base[2] * Math.pow(up, 7) * 0.8;
      const shade = (0.42 + 0.62 * smoothStep(0.35, 0.95, rib)) * (1 + 0.45 * Math.min(0.5, Math.max(-1, bay / (bays + 0.001)))) * (0.62 + 0.38 * smoothStep(0, 0.5, up)) * (0.8 + 0.4 * fractalNoise(startX * 0.11, startZ * 0.11 + pointY * 0.07, seed + 31, 2));
      const damp = fractalNoise(startX * 0.13 + 4, startZ * 0.13 + pointY * 0.05, seed + 37, 2);
      const moss = options.mossSide * (0.45 + 1.1 * damp) + (options.mossTop - options.mossSide) * smoothStep(0.8, 1, up + (damp - 0.5) * 0.34) * 0.8;
      const placeX = startX + edge.outX * out;
      const placeZ = startZ + edge.outZ * out;
      line.push(heap.corner(placeX, pointY, placeZ, colour.map((part) => { return part * shade; }), [pictureAcross, pointY / tile, surfaceCode(ROCK, moss), 0.4]));
      if (row === rows) {
        lip.push({ x: placeX, y: pointY, z: placeZ, along: edge.along, shade });
      }
    }
    if (row > 0) {
      for (let column = 0; column < columns; column += 1) {
        addSkin(below[column + 1], below[column], line[column], line[column + 1]);
      }
    }
    below = line;
  }
  // The top closes in on the line. Both halves of it end at the same few places
  // there, or slits would show along the ridge.
  const stations = Math.max(1, Math.floor((columns * spine.total) / around / 1.7));
  let outer = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = ring / rings;
    const line = [];
    for (const edge of lip) {
      const along = (Math.round((edge.along / spine.total) * stations) / stations) * spine.total;
      const spot = spine.at(along);
      const pointX = edge.x + (spot[0] - edge.x) * share;
      const pointZ = edge.z + (spot[1] - edge.z) * share;
      const height = edge.y + (heightOf(pointX, pointZ, edge.along + (along - edge.along) * share) - edge.y) * smoothStep(0, 0.3, share);
      const patch = fractalNoise(pointX * 0.21, pointZ * 0.21, seed + 41, 2);
      const shade = 0.75 + 0.5 * patch;
      line.push(heap.corner(pointX, height, pointZ, colour.map((part) => { return part * shade; }), [pointX / tile, pointZ / tile, surfaceCode(ROCK, options.mossTop * (0.7 + 0.6 * patch))]));
    }
    if (ring > 0) {
      for (let column = 0; column < columns; column += 1) {
        addSkin(outer[column + 1], outer[column], line[column], line[column + 1]);
      }
    }
    outer = line;
  }
  return makeTopFinder(heap, faces);
}

/* ------------------------------------------------------------------ */
/* Spikes                                                               */
/* ------------------------------------------------------------------ */

// A pointed blade of black rock. `options`: { x, z, foot, height, wide, thin,
// turn, leanX, leanZ (metres its tip stands out), blunt (0 a point, 1 a slab),
// columns, rows, seed, colour, moss, tile, splinters (how many lean on it) }.
export function addSpike(heap, options) {
  const { columns, rows, seed, foot } = options;
  // Thinner splinters stand against a big one, broken off at other heights.
  if (options.splinters !== undefined) {
    for (let splinter = 0; splinter < options.splinters; splinter += 1) {
      const turn = options.turn + splinter * 2.4 + fractalNoise(splinter * 3.1, 7, seed, 1);
      const share = 0.4 + 0.5 * fractalNoise(splinter * 2.7, 3, seed + 41, 1);
      const out = options.wide * (0.3 + 0.24 * fractalNoise(splinter * 1.9, 5, seed + 43, 1));
      addSpike(heap, Object.assign({}, options, {
        splinters: undefined, x: options.x + Math.cos(turn) * out, z: options.z + Math.sin(turn) * out * 0.8, height: foot + (options.height - foot) * share, wide: options.wide * 0.46, thin: options.thin * 0.5, turn: options.turn + splinter,
        leanX: options.leanX * share + Math.cos(turn) * out * 0.5, leanZ: options.leanZ * share + Math.sin(turn) * out * 0.4, columns: Math.max(4, Math.round(columns * 0.6)), rows: Math.max(3, Math.round(rows * 0.6)), seed: seed + 61 + splinter,
      }));
    }
  }
  const high = options.height - foot;
  const corners = [];
  for (let column = 0; column < columns; column += 1) {
    corners.push({ turn: ((column + 0.7 * (fractalNoise(column * 2.3, 5, seed, 1) - 0.5)) / columns) * FULL_TURN, reach: 0.72 + 0.6 * fractalNoise(column * 1.9, 9, seed, 1) });
  }
  const cos = Math.cos(options.turn);
  const sin = Math.sin(options.turn);
  let below = [];
  for (let row = 0; row <= rows; row += 1) {
    const up = row / rows;
    // Wide at the foot, then nearly upright, then cut off on a slant.
    const shoulder = 0.5 + 0.34 * fractalNoise(1.3, 4, seed + 3, 1);
    const taper = (1.18 - 0.26 * smoothStep(0, 0.2, up)) * (1 - 0.34 * smoothStep(shoulder - 0.04, shoulder + 0.04, up)) * (1 - (0.46 - options.blunt * 0.4) * Math.pow(up, 7)) * (1 - 0.16 * up);
    const bendX = (fractalNoise(up * 3.1, 2, seed + 7, 2) - 0.5) * options.wide * 0.2;
    const bendZ = (fractalNoise(up * 3.1, 8, seed + 9, 2) - 0.5) * options.thin * 0.2;
    const line = [];
    for (let column = 0; column <= columns; column += 1) {
      const corner = corners[column % columns];
      const notch = 0.76 + 0.48 * fractalNoise((column % columns) * 1.3, up * options.height * 0.55, seed + 13, 2);
      let reach = corner.reach * taper * notch;
      if (row === rows) {
        reach = reach * 0.72;
      }
      const sideX = Math.cos(corner.turn) * options.wide * 0.5 * reach + bendX;
      const sideZ = Math.sin(corner.turn) * options.thin * 0.5 * reach + bendZ;
      const torn = (fractalNoise((column % columns) * 2.9, 1, seed + 71, 1) - 0.5) * Math.min(high * 0.16, options.wide * 0.9) * Math.pow(up, 5);
      const slant = torn + Math.cos(corner.turn + seed) * Math.min(high * 0.2, options.wide * 0.55) * Math.pow(up, 2);
      const pointY = foot + high * up + slant;
      const pointX = options.x + sideX * cos + sideZ * sin + options.leanX * up * up;
      const pointZ = options.z - sideX * sin + sideZ * cos + options.leanZ * up * up;
      const light = (0.55 + 0.75 * fractalNoise((column % columns) * 1.7, up * 3, seed + 19, 2)) * (0.6 + 0.4 * up);
      const moss = options.moss * (0.2 + 1.3 * fractalNoise((column % columns) * 0.8, up * 4, seed + 29, 2)) * (1.1 - 0.7 * up);
      line.push(heap.corner(pointX, pointY, pointZ, options.colour.map((part) => { return part * light; }), [(column / columns) * Math.max(1, Math.round((options.wide + options.thin) * 1.6 / options.tile)), pointY / options.tile, surfaceCode(ROCK, moss), 0.75]));
    }
    if (row > 0) {
      for (let column = 0; column < columns; column += 1) {
        heap.quad(below[column], below[column + 1], line[column + 1], line[column]);
      }
    }
    below = line;
  }
  for (let column = 1; column < columns - 1; column += 1) {
    heap.triangle(below[0], below[column + 1], below[column]);
  }
}

/* ------------------------------------------------------------------ */
/* Blocks                                                               */
/* ------------------------------------------------------------------ */

const FACES = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];

// How far two [x, y, z] places lie apart.
function distanceBetween(first, second) {
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

// A worn block. `frame` is a Matrix4 that stands it in place (its middle at 0).
// `options`: { size: [wide, high, deep], cuts (1 plain, 3 and more with worn
// edges and an uneven skin; or one number for each direction), wear (metres),
// taper (how wide its top is, 1 as its foot), surface, moss, colour, tile,
// random }. Two more are for broken stones: bend(spot) moves a corner [x, y, z]
// of the block to where it should be, and damage(spot) says how broken away the
// stone is there (0 whole, 0.5 its ragged edge, 1 gone).
export function addBlock(THREE, heap, frame, options) {
  const { size, wear, surface, colour, tile, random } = options;
  let cutList = options.cuts;
  if (!Array.isArray(cutList)) {
    cutList = [cutList, cutList, cutList];
  }
  const most = Math.max(cutList[0], cutList[1], cutList[2]);
  const seed = Math.floor(random() * 9000);
  const shift = [random(), random()];
  const point = new THREE.Vector3();
  const stops = [];
  for (let axis = 0; axis < 3; axis += 1) {
    const places = [];
    const cuts = cutList[axis];
    for (let cut = 0; cut <= cuts; cut += 1) {
      let place = cut / cuts;
      if (cuts > 2 && cut > 0 && cut < cuts) {
        // The outer cuts stay close to the edges, for a bevel.
        const bevel = Math.min(0.22, (wear * 1.6) / size[axis]);
        place = bevel + ((cut - 1) / (cuts - 2)) * (1 - 2 * bevel);
      }
      places.push(place - 0.5);
    }
    stops.push(places);
  }
  // Where a corner of the net lies after the wear: the same for every face
  // that shares it.
  function wornPlace(places) {
    let edges = 0;
    for (const place of places) {
      if (Math.abs(place) > 0.499) {
        edges += 1;
      }
    }
    const roughness = fractalNoise(places[0] * 5 + seed, places[2] * 5 + places[1] * 3.1, seed, 2);
    const chip = Math.pow(fractalNoise(places[1] * 6 + seed, places[0] * 6 - places[2] * 4.7, seed + 5, 2), 3) * 2.4;
    let inward = 0;
    if (most > 2 && edges > 1) {
      inward = wear * (0.35 + chip);
    } else if (most === 1) {
      inward = wear * roughness;
    }
    const narrow = 1 + (options.taper - 1) * (places[1] + 0.5);
    const spot = [places[0] * size[0] * narrow, places[1] * size[1], places[2] * size[2] * narrow];
    return spot.map((value, axis) => {
      let moved = value + (fractalNoise(places[0] * 4 + axis * 7 + seed, places[2] * 4 + places[1] * 5, seed + axis, 2) - 0.5) * wear;
      if (Math.abs(places[axis]) > 0.499) {
        moved = moved - Math.sign(places[axis]) * inward;
      }
      return moved;
    });
  }
  for (const [axis, across, along] of FACES) {
    for (const side of [-0.5, 0.5]) {
      const net = [];
      const spots = [];
      // How far along the skin each corner lies, so that the picture isn't
      // pulled out where the edge is worn away.
      const skin = [];
      const columns = cutList[across];
      const rows = cutList[along];
      for (let row = 0; row <= rows; row += 1) {
        for (let column = 0; column <= columns; column += 1) {
          const places = [0, 0, 0];
          places[axis] = side;
          places[across] = stops[across][column];
          places[along] = stops[along][row];
          const spot = wornPlace(places);
          const index = spots.length;
          spots.push(spot);
          skin.push([places[across] * size[across], places[along] * size[along]]);
          if (column > 0) {
            skin[index][0] = skin[index - 1][0] + distanceBetween(spots[index - 1], spot);
          }
          if (row > 0) {
            skin[index][1] = skin[index - columns - 1][1] + distanceBetween(spots[index - columns - 1], spot);
          }
          let damage = 0;
          if (options.damage !== undefined) {
            damage = Math.min(1, Math.max(0.001, options.damage(spot)));
          }
          let standing = spot;
          if (options.bend !== undefined) {
            standing = options.bend(spot);
          }
          point.set(standing[0], standing[1], standing[2]).applyMatrix4(frame);
          const mottle = 0.72 + 0.5 * fractalNoise(spot[0] * 0.8 + seed, spot[2] * 0.8 + spot[1] * 0.9, seed + 2, 2);
          const light = mottle * (0.78 + 0.22 * smoothStep(-0.5, 0.1, places[1]));
          let moss = options.moss * 0.5 * (1 - places[1]);
          let placeU = skin[index][0];
          let placeV = skin[index][1];
          if (axis === 1) {
            moss = options.moss * (0.5 + side);
          } else if (axis === 0) {
            placeU = skin[index][1];
            placeV = skin[index][0];
          }
          net.push(heap.corner(point.x, point.y, point.z, colour.map((part) => { return part * light; }), [placeU / tile + shift[0], placeV / tile + shift[1], surfaceCode(surface, moss), damage]));
        }
      }
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const first = row * (columns + 1) + column;
          if (side > 0) {
            heap.quad(net[first], net[first + 1], net[first + columns + 2], net[first + columns + 1]);
          } else {
            heap.quad(net[first], net[first + columns + 1], net[first + columns + 2], net[first + 1]);
          }
        }
      }
    }
  }
}

// Stands things in a place: a Matrix4 from where, how it is turned and how it
// leans (radians), inside `parent` where one is given.
export function frameAt(THREE, x, y, z, turn, leanX, leanZ, parent) {
  const frame = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(leanX, turn, leanZ, "YXZ")), new THREE.Vector3(1, 1, 1));
  if (parent !== undefined) {
    frame.premultiply(parent);
  }
  return frame;
}

// A flat piece of ground with rock sides, grown over on top: `options`: {
// outline (its corners [x, z] in order, clockwise from above), heightAt(x, z),
// foot, gap (metres between the corners of its net), rough (metres its sides go
// in and out), colour, side (the colour of its rock), tile, seed, moss }. Gives back topAt(x, z), as addCliff.
export function addTerrace(heap, options) {
  const { outline, heightAt, foot, gap, rough, colour, tile, seed } = options;
  const rim = [];
  let middleX = 0;
  let middleZ = 0;
  let walked = 0;
  for (let index = 0; index < outline.length; index += 1) {
    const start = outline[index];
    const end = outline[(index + 1) % outline.length];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const pieces = Math.max(1, Math.round(length / gap));
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = piece / pieces;
      rim.push({ x: start[0] + (end[0] - start[0]) * share, z: start[1] + (end[1] - start[1]) * share, outX: (end[1] - start[1]) / length, outZ: -(end[0] - start[0]) / length, walked: walked + length * share });
    }
    walked = walked + length;
    middleX = middleX + start[0] / outline.length;
    middleZ = middleZ + start[1] / outline.length;
  }
  const turns = Math.max(1, Math.round(walked / tile)) / walked;
  const faces = [];
  // A net between two rings of corners.
  function join(outer, inner) {
    for (let index = 0; index < rim.length; index += 1) {
      heap.quad(outer[index + 1], outer[index], inner[index], inner[index + 1]);
      faces.push(outer[index + 1], outer[index], inner[index], outer[index + 1], inner[index], inner[index + 1]);
    }
  }
  const rows = Math.max(3, Math.round(3.2 / gap) + 1);
  let below = [];
  for (let row = 0; row <= rows; row += 1) {
    const up = row / rows;
    const line = [];
    for (let index = 0; index <= rim.length; index += 1) {
      const place = rim[index % rim.length];
      const top = heightAt(place.x, place.z);
      const pointY = foot + (top - foot) * up;
      const rib = fractalNoise(place.x * 0.9 + pointY * 0.12, place.z * 0.9, seed, 3) - 0.5;
      const out = rough * (Math.max(-0.12, rib * 2.4) * (1 - 0.86 * Math.pow(up, 4)) + (1 - up) * 0.7 - Math.pow(up, 6) * 0.08);
      const light = 0.55 + 0.9 * fractalNoise(place.x * 0.8, place.z * 0.8 + pointY * 0.3, seed + 5, 2);
      let around = place.walked;
      if (index === rim.length) {
        around = walked;
      }
      line.push(heap.corner(place.x + place.outX * out, pointY, place.z + place.outZ * out, options.side.map((part) => { return part * light; }), [around * turns, pointY / tile, surfaceCode(ROCK, options.moss * (0.24 + 0.5 * Math.pow(up, 4))), 0.4]));
    }
    if (row > 0) {
      join(below, line);
    }
    below = line;
  }
  // The top closes in on the middle.
  const lip = below.slice();
  const rings = Math.max(2, Math.round(9 / gap));
  for (let ring = 1; ring <= rings; ring += 1) {
    const share = ring / rings;
    const line = [];
    for (let index = 0; index <= rim.length; index += 1) {
      const start = heap.placeOf(lip[index]);
      const pointX = start[0] + (middleX - start[0]) * share;
      const pointZ = start[2] + (middleZ - start[2]) * share;
      const light = 0.7 + 0.6 * fractalNoise(pointX * 0.6, pointZ * 0.6, seed + 9, 2);
      line.push(heap.corner(pointX, heightAt(pointX, pointZ), pointZ, colour.map((part) => { return part * light; }), [pointX / tile, pointZ / tile, surfaceCode(ROCK, options.moss)]));
    }
    join(below, line);
    below = line;
  }
  return makeTopFinder(heap, faces);
}

// A curtain of broken machine that hangs in a heap of drips: dark strips with
// crisp dashes of light, torn off along its foot. `frame` stands its upper edge
// in place. `options`: { wide, high (metres), isBurnt, light, random, folds, fine
// (how much smaller than life its picture is) }.
export function addDrip(THREE, heap, frame, options) {
  const { wide, high, random, light } = options;
  const point = new THREE.Vector3();
  const across = Math.min(0.48, (wide / DRIP_METRES) * 0.5 * options.fine);
  const up = Math.min(0.98, (high / DRIP_METRES) * options.fine);
  let left = 0.01 + random() * (0.48 - across);
  if (options.isBurnt) {
    left = left + 0.5;
  }
  let below = null;
  for (let fold = 0; fold <= options.folds; fold += 1) {
    const share = fold / options.folds;
    const out = (random() - 0.5) * 0.24;
    const line = [];
    for (const end of [0, 1]) {
      point.set((share - 0.5) * wide, -high * end, out).applyMatrix4(frame);
      line.push(heap.corner(point.x, point.y, point.z, [light, light, light], [left + across * share, 0.01 + up * (1 - end)]));
    }
    if (below !== null) {
      heap.quad(below[1], line[1], line[0], below[0]);
    }
    below = line;
  }
}

// A thin upright sliver of light in a heap of shards, cut square at both ends.
// `phase` sets its flicker.
export function addShard(THREE, heap, frame, width, height, colour, phase) {
  const point = new THREE.Vector3();
  const ring = [];
  for (const end of [-0.5, 0.5]) {
    for (let corner = 0; corner < 3; corner += 1) {
      const turn = (corner / 3) * FULL_TURN;
      point.set(Math.cos(turn) * width * 0.6, end * height, Math.sin(turn) * width * 0.6).applyMatrix4(frame);
      ring.push(heap.corner(point.x, point.y, point.z, colour, [phase]));
    }
  }
  for (let corner = 0; corner < 3; corner += 1) {
    const next = (corner + 1) % 3;
    heap.quad(ring[corner], ring[next], ring[next + 3], ring[corner + 3]);
  }
}

/* ------------------------------------------------------------------ */
/* Leaves and trees                                                     */
/* ------------------------------------------------------------------ */

// A card with one of the leaves' pictures on it, in a heap of leaves. `hangs`
// puts its upper edge at the frame's place instead of its foot. All of a card
// is lit from above, as the plant it belongs to would be.
export function addLeafCard(THREE, heap, frame, kind, width, height, colour, hangs) {
  const point = new THREE.Vector3();
  const picture = LEAF_CORNERS[kind];
  const net = [];
  let foot = 0;
  if (hangs) {
    foot = -height;
  }
  for (const [across, up] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    point.set((across - 0.5) * width, foot + up * height, 0).applyMatrix4(frame);
    net.push(heap.corner(point.x, point.y, point.z, colour, [picture[0] + 0.004 + across * 0.492, picture[1] + 0.004 + up * 0.492], [0, 0.8, 0.6]));
  }
  heap.quad(net[0], net[1], net[2], net[3]);
}

// One branch from `start` along `direction`, as a thin tapering tube, and the
// smaller ones that grow from it. Calls `onTip(point)` at every last end.
function growBranch(THREE, heap, start, direction, length, radius, level, options, onTip) {
  const { random, colour } = options;
  const pieces = 3;
  const sides = 3 + level;
  const heading = direction.clone();
  const spot = start.clone();
  const sideways = new THREE.Vector3();
  const upward = new THREE.Vector3();
  let below = [];
  for (let piece = 0; piece <= pieces; piece += 1) {
    const share = piece / pieces;
    const wide = radius * (1 - 0.55 * share);
    sideways.set(heading.y, -heading.x, heading.z * 0.3 + 0.01).cross(heading).normalize();
    upward.crossVectors(heading, sideways);
    const line = [];
    for (let side = 0; side <= sides; side += 1) {
      const turn = (side / sides) * FULL_TURN;
      const acrossX = Math.cos(turn) * wide;
      const acrossY = Math.sin(turn) * wide;
      line.push(heap.corner(spot.x + sideways.x * acrossX + upward.x * acrossY, spot.y + sideways.y * acrossX + upward.y * acrossY, spot.z + sideways.z * acrossX + upward.z * acrossY, colour, [side / sides, spot.y / 3, surfaceCode(ROCK, options.moss * level * 0.2)]));
    }
    if (piece > 0) {
      for (let side = 0; side < sides; side += 1) {
        heap.quad(below[side], below[side + 1], line[side + 1], line[side]);
      }
    }
    below = line;
    if (piece < pieces) {
      heading.x += (random() - 0.5) * options.twist;
      heading.y += (random() - 0.4) * options.twist * 0.6;
      heading.z += (random() - 0.5) * options.twist;
      heading.normalize();
      spot.addScaledVector(heading, length / pieces);
    }
  }
  if (level === 0) {
    onTip(spot);
    return;
  }
  const count = 2 + Math.floor(random() * 2);
  const first = random() * FULL_TURN;
  for (let branch = 0; branch < count; branch += 1) {
    const turn = first + (branch / count) * FULL_TURN + (random() - 0.5) * 0.9;
    const spread = 0.55 + random() * 0.6;
    const next = heading.clone().multiplyScalar(Math.cos(spread)).add(new THREE.Vector3(Math.cos(turn) * Math.sin(spread), 0.12, Math.sin(turn) * Math.sin(spread))).normalize();
    growBranch(THREE, heap, spot, next, length * (0.62 + random() * 0.24), radius * 0.5, level - 1, options, onTip);
  }
}

// A twisted tree with bare twigs. `options`: { x, y, z, height, levels, twist,
// random, colour, moss }. With `leaves` (a heap) it carries pale blossom.
export function addTree(THREE, heap, leaves, options) {
  const { random } = options;
  const lean = random() * FULL_TURN;
  const direction = new THREE.Vector3(Math.cos(lean) * 0.22, 1, Math.sin(lean) * 0.22).normalize();
  growBranch(THREE, heap, new THREE.Vector3(options.x, options.y - 0.3, options.z), direction, options.height * 0.36, options.height * 0.036, options.levels, options, function bloom(tip) {
    if (leaves === null) {
      return;
    }
    for (let card = 0; card < options.blossom; card += 1) {
      const wide = options.height * (0.17 + random() * 0.12);
      const light = 0.55 + random() * 0.4;
      const frame = frameAt(THREE, tip.x + (random() - 0.5) * wide, tip.y + (random() - 0.6) * wide, tip.z + (random() - 0.5) * wide, random() * FULL_TURN, (random() - 0.5) * 1.2, (random() - 0.5) * 2);
      addLeafCard(THREE, leaves, frame, "blossom", wide, wide, [light, light, light], false);
    }
  });
}

/* ------------------------------------------------------------------ */
/* What grows on the ledge and the floor                                */
/* ------------------------------------------------------------------ */

// A tuft of long grass, 1 m high: `blades` narrow blades that lean out every
// way from one root, dark at the foot. Lit from above, like the ground.
export function makeBladeTuft(THREE, random, blades) {
  const heap = makeHeap(THREE, "uv", 2);
  const facing = [0, 0.94, 0.34];
  const none = [0, 0];
  for (let blade = 0; blade < blades; blade += 1) {
    const heading = random() * FULL_TURN;
    const high = 0.5 + random() * 0.5;
    const lean = 0.1 + random() * random() * 0.62;
    const wide = 0.007 + random() * 0.008;
    const x = Math.cos(heading) * 0.09 * random();
    const z = Math.sin(heading) * 0.09 * random();
    const turn = heading + 1.1 + random();
    const sideX = Math.cos(turn) * wide;
    const sideZ = Math.sin(turn) * wide;
    const light = 0.7 + random() * 0.5;
    const foot = [0.035 * light, 0.06 * light, 0.024 * light];
    const waist = [0.15 * light, 0.21 * light, 0.06 * light];
    const tip = [0.3 * light, 0.37 * light, 0.13 * light];
    const outX = Math.cos(heading) * lean * high;
    const outZ = Math.sin(heading) * lean * high;
    const net = [
      heap.corner(x - sideX, 0, z - sideZ, foot, none, facing), heap.corner(x + sideX, 0, z + sideZ, foot, none, facing),
      heap.corner(x + outX * 0.34 + sideX * 0.9, high * 0.55, z + outZ * 0.34 + sideZ * 0.9, waist, none, facing), heap.corner(x + outX * 0.34 - sideX * 0.9, high * 0.55, z + outZ * 0.34 - sideZ * 0.9, waist, none, facing),
      heap.corner(x + outX, high * (1 - lean * 0.22), z + outZ, tip, none, facing),
    ];
    heap.quad(net[0], net[1], net[2], net[3]);
    heap.triangle(net[3], net[2], net[4]);
  }
  return heap.build(null, "tuft").geometry;
}

// One ivy leaf with five points, 2 across, folded along its middle rib. Its tip
// points forward (z), its stalk is at 0, and it faces up.
export function makeIvyLeaf(THREE) {
  const heap = makeHeap(THREE, "uv", 2);
  const none = [0, 0];
  const middle = heap.corner(0, 0, 0.7, [0.085, 0.15, 0.06], none);
  const line = [];
  for (const [x, z, y] of [[0, 0, 0], [0.42, -0.14, 0.1], [0.98, 0.26, 0.02], [0.64, 0.62, 0.16], [0.92, 1.2, 0.0], [0.34, 1.16, 0.12], [0, 2.0, -0.12], [-0.34, 1.16, 0.12], [-0.92, 1.2, 0.0], [-0.64, 0.62, 0.16], [-0.98, 0.26, 0.02], [-0.42, -0.14, 0.1]]) {
    const light = 0.62 + 0.38 * Math.abs(x);
    line.push(heap.corner(x, y, z, [0.045 * light, 0.092 * light, 0.036 * light], none));
  }
  for (let index = 0; index < line.length; index += 1) {
    heap.triangle(middle, line[(index + 1) % line.length], line[index]);
  }
  return heap.build(null, "ivy").geometry;
}

// A low plant of five broad pointed leaves round one stalk, 1 m across.
export function makeBroadPlant(THREE) {
  const heap = makeHeap(THREE, "uv", 2);
  const none = [0, 0];
  for (let leaf = 0; leaf < 6; leaf += 1) {
    const turn = leaf * 1.05 + (leaf % 2) * 0.2;
    const long = 0.3 + (leaf % 3) * 0.07;
    const outX = Math.cos(turn);
    const outZ = Math.sin(turn);
    const high = 0.26 + (leaf % 2) * 0.1;
    const root = heap.corner(outX * 0.05, high * 0.8, outZ * 0.05, [0.03, 0.06, 0.025], none);
    const left = heap.corner(outX * long * 0.5 - outZ * 0.07, high + 0.05, outZ * long * 0.5 + outX * 0.07, [0.085, 0.19, 0.06], none);
    const right = heap.corner(outX * long * 0.5 + outZ * 0.07, high + 0.05, outZ * long * 0.5 - outX * 0.07, [0.06, 0.14, 0.045], none);
    const rib = heap.corner(outX * long * 0.55, high, outZ * long * 0.55, [0.12, 0.24, 0.08], none);
    const tip = heap.corner(outX * long, high - 0.12, outZ * long, [0.12, 0.24, 0.08], none);
    heap.triangle(root, left, rib);
    heap.triangle(root, rib, right);
    heap.triangle(left, tip, rib);
    heap.triangle(rib, tip, right);
  }
  return heap.build(null, "broad-plant").geometry;
}

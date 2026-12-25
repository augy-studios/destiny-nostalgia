// The Dreadnaught, the ship of the Hive king Oryx, at Destinillion's Saturn
// stop: a long, dark slab carved from the body of a dead worm god, resting
// in the middle of the hole it has torn in Saturn's rings. Its proportions, its
// ribbed upper face, plain flank, prongs, round opening and long low block were
// modelled by eye after Destiny's own pictures; no game file is used.
//
// The slab's body is one mesh. Everything that stands on it (ribs, beams, teeth,
// prongs) and the small Hive ships round it are boxes that share a second
// draw call, each stretched, turned and narrowed to its place. Their edges are
// rounded in the shader. A few long pale rocks drift by.
//
// The hole itself is part of the ring shader in saturn.js, which reads the place
// and the size of the tear from here.

import { NOISE_GLSL, seededRandom } from "./noise.js";
import { createShapedRocks, shapeFile } from "./shaped-rocks.js";

// Where the ship lies, in Saturn radii from the planet's middle, in the plane of the
// rings (x and z of Saturn's tilt group). OUTWARD points from Saturn to the
// place where the player's ship waits, and RIGHT to the right as seen from there (measured in the
// journey, which turns the rings into that plane).
const OUTWARD = [-0.866746, 0.49875];
const RIGHT = [0.49875, 0.866746];
const SHIP_DISTANCE = 2.08;

// The hole in the rings: its middle and its radius in Saturn radii. It must stay well inside the
// rings, or their edge would curl round the ship like rings of its own.
export const TEAR = {
  centre: [OUTWARD[0] * SHIP_DISTANCE, OUTWARD[1] * SHIP_DISTANCE],
  radius: 0.5,
};

// Half the ship's length in Saturn radii. Below this point every size is counted in half
// lengths: the ship runs from -1 to 1 along x, y is up and z is toward the player.
const HALF_LENGTH = 0.31;

// How the ship lies: rolled so that its ribbed face shows, and with its left end nearer.
const SHIP_ROLL = 0.3;
const SHIP_YAW = 0.2;

// The rings slope down to the right in the view from the stop. The ship and all round it are
// turned back by this much, so that they lie level before them, and they float a little
// (in Saturn radii) above the plane.
const LEVEL_TURN = 0.2;
const LIFT = 0.1;

// The corners of the ship cut across, as [z, y], from the ridge at the back over the
// ribbed face down the flank and round the bottom.
const RIDGE = [-0.23, 0.24];
const BROW = [0.18, 0.11];
const KEEL = [0.1, -0.25];
const BACK_KEEL = [-0.15, -0.25];
const SECTION = [RIDGE, BROW, KEEL, BACK_KEEL, [-0.27, 0.11]];

// How far the corners are cut off.
const BEVEL = 0.012;

// How finely the ship is worked at each quality: ribs along its length and rows of them down
// its face, pieces in each beam, rail and round collar, loose blocks, teeth along each
// edge, ribs on an escort, and how finely the rocks are cut.
const SHIP_LEVELS = {
  ultra: { ribs: 190, rows: 12, beamPieces: 7, railPieces: 30, collarPieces: 30, blocks: 230, teeth: 84, escortRibs: 20, rockCuts: 16 },
  high: { ribs: 146, rows: 10, beamPieces: 7, railPieces: 30, collarPieces: 30, blocks: 150, teeth: 64, escortRibs: 16, rockCuts: 10 },
  medium: { ribs: 82, rows: 6, beamPieces: 5, railPieces: 20, collarPieces: 24, blocks: 90, teeth: 44, escortRibs: 11, rockCuts: 7 },
  low: { ribs: 34, rows: 4, beamPieces: 2, railPieces: 8, collarPieces: 12, blocks: 16, teeth: 10, escortRibs: 4, rockCuts: 3 },
};

// The round opening: its place along the ship and down the face (0 ridge, 1 brow), and
// its radius.
const OPENING = { along: -0.38, down: 0.86, radius: 0.096 };

// The long low block near the other end: where it starts and ends along the ship.
const LONG_BLOCK = { from: 0.17, to: 0.53 };

// The small Hive ships round the slab: place along the ship's right, up and toward the player,
// then size and turn. All lie above the plane of the rings, or the dust would cover them.
const ESCORTS = [
  [-1.95, 0.27, -0.5, 0.29, 0.02],
  [-1.42, 0.12, 1.1, 0.26, -0.05],
  [-1.2, 0.34, -0.1, 0.32, 0.05],
  [-0.28, 0.62, 0.1, 0.32, 0.03],
  [0.62, 0.5, -0.9, 0.2, -0.03],
  [1.42, 0.47, -0.2, 0.33, 0.07],
  [1.5, -0.2, 0.3, 0.3, -0.02],
  [2.15, 0, -0.5, 0.21, 0.05],
  [-0.5, -0.1, 1.05, 0.25, 0],
  [0.12, -0.16, 1.75, 0.19, 0.03],
];

// The long pale rocks: place as for the escorts, size, turn about x, y and z, and stretch.
const ROCKS = [
  [-1.75, 1.02, -0.6, 0.12, [0.5, 0.35, -0.22], [1.9, 0.6, 0.75]],
  [1.65, 1.05, 0.3, 0.06, [0.2, 0.2, -0.14], [2.0, 0.5, 0.6]],
  [2.2, -0.75, 1.0, 0.075, [1.1, 0.5, 0.6], [1.7, 0.6, 0.7]],
  [-2.2, -0.62, 0.8, 0.06, [0.4, 2.6, 0.5], [1.8, 0.6, 0.6]],
  [2.7, 0.62, -0.4, 0.04, [0.4, 0.3, 0.3], [1.8, 0.6, 0.6]],
];

const ROCK_KINDS = {
  pale: { shapes: ["reefSlab"], colour: 0x74786a, secondColour: 0x565a4e, sunStrength: 1.3 },
};

/* The shape. */

// The unit direction from one corner of SECTION to another, as [z, y].
function directionBetween(from, to) {
  const across = to[0] - from[0];
  const up = to[1] - from[1];
  const length = Math.hypot(across, up);
  return [across / length, up / length];
}

// The slab's body: SECTION with its corners cut off, drawn out along x and closed at
// both ends. Every surface has corners of its own, so that it stays flat.
function buildHullGeometry(THREE) {
  const positions = [];
  const normals = [];
  const indices = [];
  const first = new THREE.Vector3();
  const second = new THREE.Vector3();

  // Adds one flat surface through corners given in turn, seen from outside.
  function addFlat(corners) {
    const start = positions.length / 3;
    first.fromArray(corners[1]).sub(new THREE.Vector3().fromArray(corners[0]));
    second.fromArray(corners[2]).sub(new THREE.Vector3().fromArray(corners[0]));
    first.cross(second).normalize();
    for (const corner of corners) {
      positions.push(corner[0], corner[1], corner[2]);
      normals.push(first.x, first.y, first.z);
    }
    for (let index = 1; index < corners.length - 1; index += 1) {
      indices.push(start, start + index, start + index + 1);
    }
  }

  const outline = [];
  SECTION.forEach((corner, index) => {
    const before = SECTION[(index + SECTION.length - 1) % SECTION.length];
    const after = SECTION[(index + 1) % SECTION.length];
    for (const other of [before, after]) {
      const toward = directionBetween(corner, other);
      outline.push([corner[0] + toward[0] * BEVEL, corner[1] + toward[1] * BEVEL]);
    }
  });
  // A point of the outline at a place along the ship. The ends lean a little, and draw in by the bevel.
  function placeOf(point, side, isDrawnIn) {
    let shrink = 1;
    let along = side * (1 - BEVEL);
    if (isDrawnIn) {
      shrink = 1 - BEVEL * 4;
      along = side;
    }
    return [along - side * 0.05 * (RIDGE[1] - point[1]), point[1] * shrink, point[0] * shrink];
  }
  const rightCap = [];
  const leftCap = [];
  outline.forEach((point, index) => {
    const next = outline[(index + 1) % outline.length];
    addFlat([placeOf(point, -1, false), placeOf(next, -1, false), placeOf(next, 1, false), placeOf(point, 1, false)]);
    addFlat([placeOf(point, 1, false), placeOf(next, 1, false), placeOf(next, 1, true), placeOf(point, 1, true)]);
    addFlat([placeOf(next, -1, false), placeOf(point, -1, false), placeOf(point, -1, true), placeOf(next, -1, true)]);
    rightCap.push(placeOf(point, 1, true));
    leftCap.unshift(placeOf(point, -1, true));
  });
  addFlat(rightCap);
  addFlat(leftCap);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Collects boxes. A box stands on its base: x and z run across it, y from the base to
// its top, where it is narrowed to `narrowing` ([x, z], 1 is not at all).
function createBoxList(THREE) {
  const matrices = [];
  const makes = [];
  return {
    matrices,
    makes,
    // `base` is the middle of the base, `axes` the three directions, `sizes` the length along
    // each, `tone` 0 (black) to 1 (worn pale bone).
    add(base, axes, sizes, narrowing, tone) {
      const matrix = new THREE.Matrix4().makeBasis(
        axes[0].clone().multiplyScalar(sizes[0]),
        axes[1].clone().multiplyScalar(sizes[1]),
        axes[2].clone().multiplyScalar(sizes[2])
      );
      if (matrix.determinant() < 0) {
        // A mirrored box would show its inside; its x direction may point either way.
        matrix.scale(new THREE.Vector3(-1, 1, 1));
      }
      matrix.setPosition(base);
      matrices.push(matrix);
      makes.push(narrowing[0], narrowing[1], tone, matrices.length * 0.618);
    },
  };
}

// Covers the ribbed face, the edges and the ends of the slab with boxes.
function addShipBoxes(THREE, boxes, detail) {
  const random = seededRandom(77);
  const along = new THREE.Vector3(1, 0, 0);
  const slope = directionBetween(RIDGE, BROW);
  const down = new THREE.Vector3(0, slope[1], slope[0]);
  const out = new THREE.Vector3(0, slope[0], -slope[1]);
  const faceAxes = [along, out, down];
  const faceWidth = Math.hypot(BROW[0] - RIDGE[0], BROW[1] - RIDGE[1]);

  // A point of the ribbed face: `share` 0 is the ridge, 1 the brow.
  function facePoint(place, share) {
    return new THREE.Vector3(place, RIDGE[1], RIDGE[0]).addScaledVector(down, faceWidth * share);
  }

  // Whether something at this place of the face would stand in the round opening or the long block.
  function isTaken(place, share, reach) {
    const across = Math.hypot(place - OPENING.along, (share - OPENING.down) * faceWidth);
    if (across < OPENING.radius + 0.02 + reach) {
      return true;
    }
    return place > LONG_BLOCK.from - 0.01 && place < LONG_BLOCK.to + 0.01 && share > 0.72;
  }

  // The ribs: rows of upright fins, uneven in height and here and there broken off.
  const step = 1.96 / detail.ribs;
  for (let row = 0; row < detail.rows; row += 1) {
    const share = (row + 0.5) / detail.rows;
    for (let index = 0; index < detail.ribs; index += 1) {
      const place = -0.98 + step * (index + 0.5);
      const chance = random();
      const height = 0.007 + 0.011 * random() * random();
      const length = (faceWidth / detail.rows) * (0.62 + 0.3 * random());
      const tone = 0.34 + 0.24 * random() + 0.35 * random() * random() * random();
      if (chance > 0.09 && !isTaken(place, share, 0)) {
        boxes.add(facePoint(place, share), faceAxes, [step * (0.42 + 0.22 * random()), height, length], [0.7, 0.9], tone);
      }
    }
  }

  // Thin beams up the lower part of the face, denser toward both ends, and long low rails between
  // the rows, in pieces.
  const beams = [-0.985, -0.965, -0.93, -0.9, -0.79, -0.63, -0.47, -0.29, -0.13, 0.04, 0.2, 0.36, 0.53, 0.67, 0.82, 0.9, 0.93, 0.965, 0.985];
  for (const place of beams) {
    const isAtEnd = Math.abs(place) > 0.88;
    let tone = 1.25;
    if (isAtEnd) {
      tone = 0.35;
    }
    for (let piece = 0; piece < detail.beamPieces; piece += 1) {
      const share = (piece + 0.5) / detail.beamPieces;
      if ((isAtEnd || share > 0.3) && !isTaken(place, share, 0.01)) {
        boxes.add(facePoint(place, share), faceAxes, [0.0105, 0.031 + 0.008 * random(), (faceWidth * 0.95) / detail.beamPieces], [0.6, 0.96], tone + 0.12 * random());
      }
    }
  }
  for (const share of [0.01, 0.12, 0.34, 0.56, 0.78, 0.985]) {
    for (let index = 0; index < detail.railPieces; index += 1) {
      const place = -0.965 + (1.93 * (index + 0.5)) / detail.railPieces;
      if (random() > 0.18 && !isTaken(place, share, 0.02)) {
        boxes.add(facePoint(place, share), faceAxes, [1.75 / detail.railPieces, 0.008 + 0.018 * random(), 0.009], [0.96, 0.6], 0.5 + 0.2 * random());
      }
    }
  }

  // Loose blocks and stumps between them.
  for (let index = 0; index < detail.blocks; index += 1) {
    const place = -0.96 + 1.92 * random();
    const share = 0.08 + 0.88 * random();
    const size = 0.007 + 0.012 * random();
    const height = 0.012 + 0.026 * random() * random();
    const tone = 0.25 + 0.35 * random();
    if (!isTaken(place, share, 0.01)) {
      boxes.add(facePoint(place, share), faceAxes, [size, height, size * (0.7 + 1.5 * random())], [0.6, 0.6], tone);
    }
  }

  addOpening(THREE, boxes, facePoint(OPENING.along, OPENING.down), detail.collarPieces, random);

  // The long low block, in steps, reaching out over the brow.
  const blockMiddle = (LONG_BLOCK.from + LONG_BLOCK.to) / 2;
  const blockLength = LONG_BLOCK.to - LONG_BLOCK.from;
  boxes.add(facePoint(blockMiddle, 0.9), faceAxes, [blockLength, 0.05, 0.13], [0.97, 0.85], 0.08);
  boxes.add(facePoint(blockMiddle, 0.86).addScaledVector(out, 0.045), faceAxes, [blockLength * 0.94, 0.02, 0.03], [0.97, 0.7], 0.5);
  for (let index = 0; index < 12; index += 1) {
    const place = LONG_BLOCK.from + (blockLength * (index + 0.5)) / 12;
    boxes.add(facePoint(place, 0.97).addScaledVector(out, 0.02), faceAxes, [0.012, 0.03 + 0.02 * random(), 0.05], [0.6, 0.6], 0.03);
  }
  // Its top is ribbed like the face.
  for (let index = 0; index < detail.beamPieces * 7; index += 1) {
    const place = LONG_BLOCK.from + 0.01 + ((blockLength - 0.02) * (index + 0.5)) / (detail.beamPieces * 7);
    boxes.add(facePoint(place, 0.8).addScaledVector(out, 0.046), faceAxes, [0.0035, 0.007 + 0.008 * random(), 0.05], [0.7, 0.8], 0.4 + 0.35 * random());
  }

  addEdges(THREE, boxes, detail, random);
}

// The round opening: a collar of blocks round a dark mouth, leaning out over the brow.
// The mouth itself is a flat black box, which the collar hides at its corners.
function addOpening(THREE, boxes, middle, pieces, random) {
  const forward = new THREE.Vector3(0, 0.78, 0.62).normalize();
  const side = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3().crossVectors(forward, side).normalize().negate();
  const centre = middle.clone().addScaledVector(forward, -0.02);
  for (let index = 0; index < pieces; index += 1) {
    const angle = (index / pieces) * Math.PI * 2;
    const outward = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    const round = new THREE.Vector3().crossVectors(forward, outward);
    const width = (OPENING.radius * Math.PI * 2 * 1.1) / pieces;
    const height = 0.05 + 0.024 * random();
    boxes.add(centre.clone().addScaledVector(outward, OPENING.radius), [round, forward, outward.clone().negate()], [width, height, 0.02], [0.95, 0.5], 0.36 + 0.14 * random() + 0.5 * Math.max(Math.cos(angle + 0.7), 0));
    // Ribs down its throat.
    boxes.add(centre.clone().addScaledVector(outward, OPENING.radius * 0.82), [round, forward, outward.clone().negate()], [width * 0.4, 0.045, 0.03], [0.8, 0.5], 0.25);
  }
  boxes.add(centre, [side, forward, new THREE.Vector3().crossVectors(side, forward)], [OPENING.radius * 1.5, 0.028, OPENING.radius * 1.5], [1, 1], 0);
}

// Teeth and prongs along the long edges and at both ends.
function addEdges(THREE, boxes, detail, random) {
  const along = new THREE.Vector3(1, 0, 0);
  // The edges, with the way their teeth point as [y, z], their length, their tone and how
  // many of them still stand.
  const edges = [
    { corner: RIDGE, point: [0.95, -0.3], length: 0.022, tone: 0.45, share: 1 },
    { corner: BROW, point: [-0.25, 0.97], length: 0.014, tone: 0.6, share: 1 },
    { corner: KEEL, point: [-0.95, 0.3], length: 0.014, tone: 0.1, share: 0.4 },
  ];
  for (const edge of edges) {
    const outward = new THREE.Vector3(0, edge.point[0], edge.point[1]).normalize();
    const axes = [along, outward, new THREE.Vector3().crossVectors(along, outward)];
    for (let index = 0; index < detail.teeth; index += 1) {
      const place = -0.98 + (1.96 * (index + random())) / detail.teeth;
      const length = edge.length * (0.4 + 1.4 * random() * random()) + 0.006;
      const base = new THREE.Vector3(place, edge.corner[1], edge.corner[0]).addScaledVector(outward, -0.006);
      if (random() < edge.share) {
        boxes.add(base, axes, [0.009, length, 0.012], [0.35, 0.35], edge.tone);
      }
    }
  }
  // Low plates on the plain flank.
  const flank = directionBetween(BROW, KEEL);
  const downFlank = new THREE.Vector3(0, flank[1], flank[0]);
  const outFlank = new THREE.Vector3(0, flank[0], -flank[1]);
  for (let index = 0; index < 6; index += 1) {
    const place = -0.9 + 1.8 * random();
    const share = 0.1 + 0.5 * random();
    const base = new THREE.Vector3(place, BROW[1], BROW[0]).addScaledVector(downFlank, 0.4 * share);
    boxes.add(base, [along, outFlank, downFlank], [0.04 + 0.16 * random(), 0.003, 0.02 + 0.07 * random()], [0.97, 0.94], 0.06 + 0.08 * random());
  }
  // Both ends: short prongs down every upright edge, and a few very long ones.
  for (const side of [-1, 1]) {
    const outward = new THREE.Vector3(side, 0, 0);
    const axes = [new THREE.Vector3(0, side, 0), outward, new THREE.Vector3().crossVectors(new THREE.Vector3(0, side, 0), outward)];
    const lines = [[RIDGE, BROW, 7], [BROW, KEEL, 9], [RIDGE, BACK_KEEL, 7]];
    for (const line of lines) {
      for (let index = 0; index <= line[2]; index += 1) {
        const share = index / line[2];
        const height = line[0][1] + (line[1][1] - line[0][1]) * share;
        const depth = line[0][0] + (line[1][0] - line[0][0]) * share;
        const base = new THREE.Vector3(side * (0.985 - 0.05 * (RIDGE[1] - height)), height * 0.97, depth * 0.96);
        boxes.add(base, axes, [0.012, 0.03 + 0.05 * random(), 0.012], [0.25, 0.25], 0.4);
      }
    }
  }
  const prongs = [
    { side: 1, corner: RIDGE, length: 0.2 },
    { side: 1, corner: KEEL, length: 0.34 },
    { side: 1, corner: BROW, length: 0.11 },
    { side: -1, corner: RIDGE, length: 0.09 },
    { side: -1, corner: KEEL, length: 0.08 },
    { side: -1, corner: BROW, length: 0.07 },
  ];
  for (const prong of prongs) {
    const outward = new THREE.Vector3(prong.side, 0, 0);
    const up = new THREE.Vector3(0, prong.side, 0);
    const base = new THREE.Vector3(prong.side * 0.93, prong.corner[1] * 0.96, prong.corner[0] * 0.95);
    boxes.add(base, [up, outward, new THREE.Vector3().crossVectors(up, outward)], [0.026, prong.length + 0.05, 0.03], [0.12, 0.12], 0.35);
  }
}

// One small Hive ship: a dark wedge, deep at one end and drawing in to the other, with a pale
// comb of ribs along its upper face. `centre` and `size` are those of its entry in ESCORTS.
function addEscort(THREE, boxes, entry, detail, random) {
  const centre = new THREE.Vector3(entry[0], entry[1], entry[2]);
  const size = entry[3];
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.3, 0.16 + entry[4] * 3, entry[4] - 0.05));
  const along = new THREE.Vector3(1, 0, 0).transformDirection(turn);
  const up = new THREE.Vector3(0, 1, 0).transformDirection(turn);
  const front = new THREE.Vector3(0, 0, 1).transformDirection(turn);
  const downward = up.clone().negate();
  // The comb lies on a slope that faces up and forward.
  const slopeOut = new THREE.Vector3().addScaledVector(up, 0.8).addScaledVector(front, 0.6);
  const slopeDown = new THREE.Vector3().addScaledVector(up, -0.6).addScaledVector(front, 0.8);

  // A point of the escort in its own directions, counted in its length.
  function pointAt(place, height, depth) {
    return centre
      .clone()
      .addScaledVector(along, place * size)
      .addScaledVector(up, height * size)
      .addScaledVector(front, depth * size);
  }

  // The dark body, thick end first, and the plate that ends it.
  boxes.add(pointAt(-0.5, -0.08, 0), [downward, along, front], [size * 0.32, size, size * 0.26], [0.34, 0.5], 0.02);
  boxes.add(pointAt(-0.52, -0.04, 0), [downward, along, front], [size * 0.44, size * 0.035, size * 0.32], [0.92, 0.9], 0.3);
  // The slope below the comb, then the comb: two rows of ribs.
  boxes.add(pointAt(-0.5, 0.05, 0.02), [slopeOut, along, slopeDown], [size * 0.05, size * 0.98, size * 0.27], [0.6, 0.55], 0.55);
  const step = 0.96 / detail.escortRibs;
  for (const row of [-0.055, 0.06]) {
    for (let index = 0; index < detail.escortRibs; index += 1) {
      const share = (index + 0.5) / detail.escortRibs;
      const reach = 1 - 0.45 * share;
      const base = pointAt(-0.49 + 0.98 * share, 0.05, 0.02).addScaledVector(slopeDown, row * reach * size);
      const height = size * (0.035 + 0.055 * random() * random()) * reach;
      boxes.add(base, [along, slopeOut, slopeDown], [size * step * (0.4 + 0.35 * random()), height, size * 0.1 * reach], [0.75, 0.85], 0.55 + 0.45 * random());
    }
  }
  // Prongs at both ends.
  for (const height of [0.12, -0.2]) {
    boxes.add(pointAt(-0.48, height, 0.04), [up, along.clone().negate(), front], [size * 0.02, size * 0.1, size * 0.02], [0.2, 0.2], 0.4);
  }
  boxes.add(pointAt(0.44, 0.05, 0.03), [downward, along, front], [size * 0.03, size * 0.2, size * 0.03], [0.2, 0.2], 0.5);
}

/* The light. */

// Everything is lit in the slab's own space. BOXES is defined for the boxes, whose shape is worked
// out here from the unit box.
const SHIP_VERTEX_GLSL = `
uniform vec3 sunDirection;
varying vec3 vPoint;
varying vec3 vNormalLocal;
varying vec3 vCamera;
varying vec3 vSun;
varying vec3 vWorld;
#ifdef BOXES
attribute vec4 make;
varying vec3 vBox;
varying vec3 vSize;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec2 vTone;
#endif
void main() {
  vec3 point = position;
  vNormalLocal = normal;
  #ifdef BOXES
  vec2 narrow = mix(vec2(1.0), make.xy, position.y);
  point.xz *= narrow;
  vec3 along = instanceMatrix[0].xyz;
  vec3 up = instanceMatrix[1].xyz;
  vec3 front = instanceMatrix[2].xyz;
  vSize = vec3(length(along) * narrow.x, length(up), length(front) * narrow.y);
  vAxisX = normalize(along);
  vAxisY = normalize(up);
  vAxisZ = normalize(front);
  // The sides lean inward where the box narrows.
  vec3 leaning = normal;
  leaning.y += abs(normal.x) * (1.0 - make.x) * 0.5 + abs(normal.z) * (1.0 - make.y) * 0.5;
  vNormalLocal = normalize(along * leaning.x / dot(along, along) + up * leaning.y / dot(up, up) + front * leaning.z / dot(front, front));
  vBox = position;
  vTone = make.zw;
  point = (instanceMatrix * vec4(point, 1.0)).xyz;
  #endif
  vPoint = point;
  mat3 toLocal = transpose(mat3(modelMatrix));
  float scaleSquared = dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
  vec3 placed = (modelMatrix * vec4(point, 1.0)).xyz;
  vCamera = toLocal * (cameraPosition - placed) / scaleSquared;
  vSun = normalize(toLocal * sunDirection);
  gl_Position = projectionMatrix * viewMatrix * vec4(placed, 1.0);
}
`;

// How the ship is lit and what it is made of:
//   - bone gone black, with paler worn edges, and an olive cast. The flank is
//     almost black, so that the ship stands dark before the bright planet
//   - the Sun stands behind the player, which would light the flank as strongly as the
//     face; as in Destiny's pictures the light is taken from higher up, so that
//     the ribs stand out and the flank falls into shade
//   - gaps between the ribs see little of the sky and stay dark
//   - amber light thrown back by Saturn from behind and below, on edges that turn to it
//   - faint pale-green lights deep in the slots
const SHIP_FRAGMENT_GLSL = `
varying vec3 vPoint;
varying vec3 vNormalLocal;
varying vec3 vCamera;
varying vec3 vSun;
#ifdef BOXES
varying vec3 vBox;
varying vec3 vSize;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec2 vTone;
#endif

// A row of small lights in a grid of cells; share is how many of the cells hold one.
float slotLights(vec2 place, vec2 cells, float share, float pixel) {
  vec2 cell = floor(place * cells);
  vec3 random = hash33(vec3(cell, 8.3));
  vec2 away = (place * cells - cell - 0.3 - 0.4 * random.xy) / cells;
  float size = max(0.0022, pixel * 0.7);
  return step(1.0 - share, random.z) * (1.0 - smoothstep(size * 0.3, size, length(away))) * min(1.0, 0.0022 / size + 0.35);
}

void main() {
  vec3 level = normalize(vNormalLocal);
  vec3 normal = level;
  vec3 toEye = normalize(vCamera);
  vec3 sun = normalize(vSun);
  vec3 key = normalize(sun * vec3(1.0, 0.4, 0.62) + vec3(-0.42, 0.74, 0.0));
  float pixel = max(length(dFdx(vPoint)), length(dFdy(vPoint)));
  float grime = fbm(vPoint * vec3(5.0, 9.0, 9.0) + 3.0);
  float speckle = valueNoise(vPoint * 90.0);
  float open = 1.0;
  float wear = 0.0;
  float tone = 0.12;
  vec3 light = vec3(0.0);
  #ifdef BOXES
  tone = vTone.x;
  vec3 toEdge = (0.5 - abs(vec3(vBox.x, vBox.y - 0.5, vBox.z))) * vSize;
  // Where a box is thinner than a pixel or two, its own light and dark would only flicker: such
  // boxes draw together into one even tone.
  float fine = smoothstep(0.35, 1.1, pixel / max(min(vSize.x, vSize.z), 0.0001)) * step(0.15, tone);
  tone = mix(tone, 0.45, fine * 0.8);
  float bevel = max(0.0035, pixel * 0.8);
  vec3 near = (1.0 - smoothstep(vec3(0.0), min(vec3(bevel), vSize * 0.35), toEdge));
  vec3 turned = vAxisX * sign(vBox.x) * near.x + vAxisY * sign(vBox.y - 0.5) * near.y * step(0.5, vBox.y) + vAxisZ * sign(vBox.z) * near.z;
  // The near-black plates of the flank keep their edges to themselves.
  normal = normalize(level + turned * 0.8 * smoothstep(0.08, 0.3, tone));
  wear = clamp(near.x + near.y + near.z - 1.0, 0.0, 1.0) * step(0.2, vBox.y) * (1.0 - fine);
  // The foot of a box stands deep between its neighbours.
  // Low plates stand clear.
  open = mix(0.12, 1.0, max(smoothstep(0.0, 0.024, vBox.y * vSize.y), step(vSize.y, 0.0105)));
  open = mix(open, 0.55, 0.7 * fine * step(0.0105, vSize.y));
  if (vTone.x < 0.01) {
    open = 0.05;
  }
  #else
  float isFace = smoothstep(0.75, 0.9, level.y) * step(0.0, vPoint.y);
  vec2 place = vec2(vPoint.x, vPoint.z);
  // The floor between the ribs is black; the lights lie in it.
  open = mix(1.0, 0.16, isFace);
  light += vec3(0.3, 0.85, 0.42) * slotLights(place, vec2(34.0, 22.0), 0.25, pixel) * isFace * 1.2;
  float isFlank = smoothstep(0.75, 0.9, level.z);
  // Uneven panels on the flank, and a few lights along it.
  float row = floor((vPoint.y + 0.3) / 0.065);
  float shift = hash13(vec3(row, 3.0, 1.0));
  float column = floor(vPoint.x / 0.17 + shift * 3.0);
  vec2 within = vec2(fract(vPoint.x / 0.17 + shift * 3.0) * 0.17, fract((vPoint.y + 0.3) / 0.065) * 0.065);
  float seam = min(min(within.x, 0.17 - within.x), min(within.y, 0.065 - within.y));
  float seamWidth = max(0.0025, pixel);
  tone = mix(tone, 0.05 * hash13(vec3(row, column, 4.0)), isFlank);
  open *= 1.0 - 0.6 * isFlank * (1.0 - smoothstep(seamWidth * 0.4, seamWidth, seam)) * 0.0025 / seamWidth;
  // The ends: ribs that run to a dark four-cornered hangar mouth with a dull glow in it.
  // Fine upright grooves, and a few pale chips.
  float grooves = valueNoise(vec3(vPoint.x * 130.0, vPoint.y * 9.0, 2.0));
  tone += isFlank * 0.1 * (grooves - 0.4) * (1.0 - smoothstep(0.006, 0.014, pixel));
  tone += isFlank * 0.3 * smoothstep(0.87, 0.95, valueNoise(vec3(vPoint.x * 95.0, vPoint.y * 60.0, 5.0)));
  // The planet's light creeps up the lower edge of the flank from below.
  light += vec3(0.95, 0.62, 0.3) * 0.008 * isFlank * smoothstep(-0.05, -0.25, vPoint.y) * (0.4 + 1.2 * grime);
  float isEnd = smoothstep(0.75, 0.9, abs(level.x));
  vec2 fromMouth = abs(vPoint.zy - vec2(-0.03, -0.01));
  float mouth = fromMouth.x / 0.085 + fromMouth.y / 0.11;
  float ribs = abs(fract(atan(vPoint.y + 0.01, vPoint.z + 0.03) * 7.0) - 0.5) * 2.0;
  float isMouth = 1.0 - smoothstep(0.95, 1.05, mouth);
  tone = mix(tone, mix(0.12, 0.5, smoothstep(0.5, 0.75, ribs)), isEnd);
  open *= mix(1.0, mix(0.55 + 0.45 * smoothstep(0.3, 0.7, ribs), 0.03, isMouth), isEnd);
  open *= 1.0 + isEnd * (smoothstep(1.0, 1.05, mouth) - smoothstep(1.15, 1.25, mouth));
  light += vec3(0.3, 0.85, 0.42) * 0.045 * exp(-mouth * mouth * 9.0) * isEnd;
  light += vec3(0.3, 0.85, 0.42) * slotLights(vPoint.xy, vec2(26.0, 14.0), 0.06, pixel) * isFlank * 0.3;
  #endif
  vec3 albedo = mix(vec3(0.011, 0.0095, 0.0085), vec3(0.46, 0.44, 0.44), tone * tone);
  albedo = mix(albedo, albedo * vec3(0.86, 0.9, 0.8), smoothstep(0.45, 0.7, grime));
  albedo *= 0.55 + 0.75 * grime + 0.35 * (speckle - 0.5);
  albedo += wear * (0.17 * tone * smoothstep(0.1, 0.4, tone)) * (0.4 + 0.8 * speckle);
  float lit = max(dot(normal, key), 0.0) * open;
  vec3 halfway = normalize(key + toEye);
  float shine = pow(max(dot(normal, halfway), 0.0), 24.0) * lit;
  vec3 color = (albedo * 1.55 + (0.02 + 0.1 * tone) * shine) * lit * vec3(1.0, 0.965, 0.9);
  // Saturn lies behind the ship and fills half its sky with amber light.
  float backLean = max(dot(normal, normalize(vec3(0.0, -0.35, -1.0))) * 0.6 + 0.4, 0.0);
  color += (albedo + 0.006) * vec3(0.95, 0.68, 0.36) * backLean * 0.28 * open;
  float rim = pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 4.0);
  color += vec3(0.95, 0.68, 0.36) * rim * 0.05 * open;
  color += vec3(0.0068, 0.0054, 0.0038);
  color += light;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The ship's material, for the body or for the boxes.
function createShipMaterial(context, isForBoxes) {
  const defines = { OCTAVES: Math.min(context.quality.octaves, 4) };
  if (isForBoxes) {
    defines.BOXES = 1;
  }
  return new context.THREE.ShaderMaterial({
    uniforms: { sunDirection: context.shared.sunDirection },
    defines,
    vertexShader: SHIP_VERTEX_GLSL,
    fragmentShader: NOISE_GLSL + SHIP_FRAGMENT_GLSL,
  });
}

// All boxes as one draw call.
function createBoxMesh(context, boxes) {
  const THREE = context.THREE;
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.translate(0, 0.5, 0);
  geometry.deleteAttribute("uv");
  geometry.setAttribute("make", new THREE.InstancedBufferAttribute(new Float32Array(boxes.makes), 4));
  const mesh = new THREE.InstancedMesh(geometry, createShipMaterial(context, true), boxes.matrices.length);
  boxes.matrices.forEach((matrix, index) => {
    mesh.setMatrixAt(index, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

/* The ship. */

// The map files the rocks need, for the loader and for offline play.
export function dreadnaughtFiles(level) {
  return [shapeFile("reefSlab", level)];
}

// Builds the ship, its escorts and the rocks, and hangs them in Saturn's tilt group, which shares
// the plane of the rings but not the planet's spin.
export async function addDreadnaught(context) {
  const THREE = context.THREE;
  const detail = SHIP_LEVELS[context.quality.quality];
  // The frame in which x is to the right, y up and z toward the player.
  const frame = new THREE.Group();
  const right = new THREE.Vector3(RIGHT[0], 0, RIGHT[1]);
  const up = new THREE.Vector3(0, 1, 0);
  const outward = new THREE.Vector3(OUTWARD[0], 0, OUTWARD[1]);
  frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, outward).multiply(new THREE.Matrix4().makeRotationZ(LEVEL_TURN)));
  frame.position.set(TEAR.centre[0], LIFT, TEAR.centre[1]);
  frame.scale.setScalar(HALF_LENGTH);

  const slab = new THREE.Group();
  slab.name = "dreadnaught";
  slab.rotation.set(SHIP_ROLL, SHIP_YAW, 0);
  slab.add(new THREE.Mesh(buildHullGeometry(THREE), createShipMaterial(context, false)));
  const boxes = createBoxList(THREE);
  addShipBoxes(THREE, boxes, detail);
  // The escorts share the slab's draw call, so their places are turned back into its space.
  slab.updateMatrix();
  const intoSlab = slab.matrix.clone().invert();
  const escorts = createBoxList(THREE);
  const random = seededRandom(23);
  for (const entry of ESCORTS) {
    addEscort(THREE, escorts, entry, detail, random);
  }
  for (const matrix of escorts.matrices) {
    boxes.matrices.push(matrix.premultiply(intoSlab));
  }
  for (const value of escorts.makes) {
    boxes.makes.push(value);
  }
  slab.add(createBoxMesh(context, boxes));
  frame.add(slab);

  const rocks = ROCKS.map((entry) => {
    return {
      kind: "pale",
      position: new THREE.Vector3(entry[0], entry[1], entry[2]),
      size: entry[3],
      turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(entry[4][0], entry[4][1], entry[4][2])),
      tumble: [1, 0, 0, 0.012],
      stretch: entry[5],
      cuts: detail.rockCuts,
    };
  });
  frame.add(await createShapedRocks(context, { kinds: ROCK_KINDS, rocks }));
  context.tilt.add(frame);
}

// Explore: the floor of the Sanctified Mind's arena behind the part Fishing
// shows: the fan of slabs with its beds of grass, the leaning stones round its
// edge, the block that floats over its back right corner and the ledge you
// come in by.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { PALE, PLATING } from "./sanctified-mind-around-look.js";
import { addBlock, addCliff, addDrip, addShard, addSpike, addTerrace, frameAt } from "./sanctified-mind-around-shapes.js";

const FULL_TURN = Math.PI * 2;

// The slabs lie in rows that fan out from this place, where the Mind sleeps:
// its z, how wide a row is (metres) at `radius`, and the rows' length of slab.
export const FAN = { z: -62, radius: 62, width: 2.7, length: 4.3 };
// The outline: half as wide, and how far it reaches in front of and behind its
// widest place.
const FLOOR = { halfWidth: 29.5, middleZ: 2, front: 6.5, back: 14.5 };
// Fishing's own slabs: they end here.
const OLD_FLOOR = { halfWidth: 21, nearZ: 3.2, farZ: -3.3 };
// How far from the fan's middle each low step up lies, and how high it is.
const STEPS = [[74.2, 0.17], [79.4, 0.17]];

// Colours: the slivers of light, and the burnt ones.
const WHITE_SHARD = [0.42, 0.58, 0.78];
export const ORANGE_SHARD = [0.62, 0.17, 0.05];

// How far out a place is on the floor's outline: under 1 is on it.
function outlineShare(pointX, pointZ) {
  let depth = FLOOR.back;
  if (pointZ < FLOOR.middleZ) {
    depth = FLOOR.front;
  }
  return Math.hypot(pointX / FLOOR.halfWidth, (pointZ - FLOOR.middleZ) / depth);
}

// The floor's level at a place, without the slabs' own unevenness.
function levelAt(pointX, pointZ) {
  const away = Math.hypot(pointX, pointZ - FAN.z);
  let level = 0.03;
  for (const step of STEPS) {
    if (away > step[0]) {
      level = level + step[1];
    }
  }
  return level;
}

// How much of a grass bed there is at a place, 0 to 1: two broad beds, left
// and right of the bare lane, with ragged edges and bare spots.
function bedAt(pointX, pointZ) {
  const lane = smoothStep(3.4, 7, Math.abs(pointX + 0.6 * Math.sin(pointZ * 0.4)));
  const rim = 1 - smoothStep(0.72, 0.93, outlineShare(pointX, pointZ));
  const front = smoothStep(-1.6, 0.6, pointZ);
  const patches = fractalNoise(pointX * 0.17 + 5, pointZ * 0.17, 81, 3);
  return smoothStep(0.36, 0.52, lane * rim * front * (0.5 + patches) - 0.12);
}

// The slabs of the fan, in the attributes the pond's own slabs have: colour
// says how bright, whether joints are painted on (never here: these have real
// ones) and how mossy. `isPlain` leaves their bevels out.
export function makeSlabs(THREE, random, tile, isPlain) {
  const positions = [];
  const colours = [];
  const uvs = [];
  // A flat piece through `points`, a fan from the first.
  function addFace(points, shades, moss) {
    for (let index = 1; index < points.length - 1; index += 1) {
      for (const corner of [0, index, index + 1]) {
        const point = points[corner];
        positions.push(point[0], point[1], point[2]);
        colours.push(shades[corner], 0, moss);
        uvs.push(point[0] / tile + point[1] * 0.3, point[2] / tile + point[1] * 0.3);
      }
    }
  }
  // One slab between two turns and two distances from the fan's middle.
  function addSlab(turnLeft, turnRight, near, far, level) {
    const corners = [[turnLeft, far], [turnRight, far], [turnRight, near], [turnLeft, near]];
    const outline = [];
    const gap = 0.022 + random() * 0.03;
    const tiltX = (random() - 0.5) * 0.012;
    const tiltZ = (random() - 0.5) * 0.01;
    const middleX = Math.sin((turnLeft + turnRight) / 2) * (near + far) / 2;
    const middleZ = Math.cos((turnLeft + turnRight) / 2) * (near + far) / 2 + FAN.z;
    for (let corner = 0; corner < 4; corner += 1) {
      const place = corners[corner];
      const before = corners[(corner + 3) % 4];
      const after = corners[(corner + 1) % 4];
      const cut = 0.012 + Math.pow(random(), 9) * 0.2;
      for (const other of [before, after]) {
        const turn = place[0] + (other[0] - place[0]) * cut * (0.7 + random() * 0.6);
        const away = place[1] + (other[1] - place[1]) * cut * (0.7 + random() * 0.6);
        const pointX = Math.sin(turn) * away;
        const pointZ = Math.cos(turn) * away + FAN.z;
        const length = Math.hypot(pointX - middleX, pointZ - middleZ);
        const inward = 1 - gap / length;
        outline.push([middleX + (pointX - middleX) * inward, level + (pointX - middleX) * tiltX + (pointZ - middleZ) * tiltZ, middleZ + (pointZ - middleZ) * inward]);
      }
    }
    // Soil in the joints, so that no milk shows between the slabs.
    addFace(corners.map((place) => { return [Math.sin(place[0]) * place[1], level - 0.06, Math.cos(place[0]) * place[1] + FAN.z]; }), [0.22, 0.22, 0.22, 0.22], 0.75);
    const shade = 0.86 + random() * 0.26;
    let moss = 0.12 + 0.3 * random();
    if (Math.abs(middleX) > 4) {
      moss = moss + 0.3;
    }
    const inner = outline.map((point) => { return [point[0] + (middleX - point[0]) * 0.018, point[1] + 0.012, point[2] + (middleZ - point[2]) * 0.018]; });
    addFace(inner, inner.map(() => { return shade; }), moss);
    for (let index = 0; index < outline.length; index += 1) {
      const next = (index + 1) % outline.length;
      const lowLeft = [outline[index][0], level - 0.75, outline[index][2]];
      const lowRight = [outline[next][0], level - 0.75, outline[next][2]];
      if (!isPlain) {
        addFace([inner[index], outline[index], outline[next], inner[next]], [shade, shade * 1.35, shade * 1.35, shade], moss * 0.5);
      }
      addFace([outline[index], lowLeft, lowRight, outline[next]], [shade * 0.7, 0.3, 0.3, shade * 0.7], moss * 0.4);
    }
  }
  const rowTurn = FAN.width / FAN.radius;
  for (let row = -11; row < 11; row += 1) {
    const middle = (row + 0.5) * rowTurn;
    let near = 65 - random() * 0.5;
    if (Math.abs(Math.sin(middle) * 64) > OLD_FLOOR.halfWidth - 1) {
      near = 56.4;
    }
    while (near < 86) {
      let far = near + FAN.length * (0.62 + random() * 0.75);
      // A slab ends where a step up begins, so the steps run on from row to row.
      for (const step of STEPS) {
        if (near < step[0] - 0.01 && far > step[0] - 1.2) {
          far = step[0];
        }
      }
      const middleX = Math.sin(middle) * (near + far) / 2;
      const middleZ = Math.cos(middle) * (near + far) / 2 + FAN.z;
      const share = outlineShare(middleX, middleZ) + (random() - 0.5) * 0.07;
      if (share < 1) {
        addSlab(row * rowTurn, (row + 1) * rowTurn, near, far, levelAt(middleX, middleZ) + (random() - 0.5) * 0.018);
      } else if (share < 1.05 + 0.13 * fractalNoise(row * 0.45, 3, 61, 1) && middleZ > 0) {
        // The worn steps down into the milk.
        addSlab(row * rowTurn, (row + 1) * rowTurn, near, far, -0.02 - (share - 1) * 0.6);
      }
      near = far;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.computeVertexNormals();
  return geometry;
}

// The top of the floor and its beds at a place, or null beside them.
export function floorTopAt(pointX, pointZ) {
  const isOld = Math.abs(pointX) < OLD_FLOOR.halfWidth && pointZ < OLD_FLOOR.nearZ && pointZ > OLD_FLOOR.farZ;
  if (!isOld && outlineShare(pointX, pointZ) > 1) {
    return null;
  }
  return levelAt(pointX, pointZ) + bedAt(pointX, pointZ) * 0.2;
}

// The soil and moss of the beds, laid over the slabs. `gap` is how finely.
export function addBeds(heap, gap) {
  for (const side of [-1, 1]) {
    const columns = Math.round(25 / gap);
    const rows = Math.round(22 / gap);
    const net = [];
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const pointX = side * (3 + (column / columns) * 25) + (fractalNoise(column * 1.7, row * 1.7, 5, 1) - 0.5) * gap * 0.8;
        const pointZ = -2.4 + (row / rows) * 22 + (fractalNoise(column * 1.7, row * 1.7, 6, 1) - 0.5) * gap * 0.8;
        const amount = bedAt(pointX, pointZ);
        const lumps = fractalNoise(pointX * 0.9, pointZ * 0.9, 83, 2);
        const height = levelAt(pointX, pointZ) - 0.09 + amount * (0.22 + 0.16 * lumps);
        const light = 0.6 + 0.6 * lumps;
        net.push({ amount, number: heap.corner(pointX, height, pointZ, [1.05 * light, 1.12 * light, 0.95 * light], [pointX / 3, pointZ / 3, 0.55 + 0.42 * amount]) });
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const first = row * (columns + 1) + column;
        const corners = [net[first], net[first + columns + 1], net[first + columns + 2], net[first + 1]];
        if (corners.every((corner) => { return corner.amount < 0.02; })) {
          continue;
        }
        if (side > 0) {
          heap.quad(corners[0].number, corners[1].number, corners[2].number, corners[3].number);
        } else {
          heap.quad(corners[3].number, corners[2].number, corners[1].number, corners[0].number);
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* The leaning stones                                                   */
/* ------------------------------------------------------------------ */

// The stones round the floor's edge, in the milk: x, z, height, turn (which way
// its machine shows), how it leans, whether a pale cap floats over it (or a dark
// box), and how much of a leaning wreck it is.
const STONES = [
  // The two you look down on from the way in.
  { x: -6.6, z: 17.4, height: 6.2, turn: 0.42, leanX: 0, leanZ: 0.02, cap: 0 },
  { x: -24.4, z: 10.6, height: 6.9, turn: 0.72, leanX: 0.02, leanZ: -0.03, cap: 1 },
  { x: -30.4, z: -1.5, height: 5.4, turn: 0.9, leanX: 0.02, leanZ: 0.24, cap: 1 },
  { x: -32.8, z: -9.5, height: 4.0, turn: -0.9, leanX: 0.02, leanZ: -0.08, cap: 0 },
  { x: -27.4, z: 8.4, height: 5.6, turn: -1.1, leanX: -0.05, leanZ: 0.05, cap: 1 },
  { x: 29.8, z: 4.4, height: 5.2, turn: 1.4, leanX: -0.05, leanZ: -0.1, cap: 1, isBurnt: true },
  { x: 31.5, z: -3.2, height: 3.8, turn: 0.9, leanX: 0.07, leanZ: 0.05, cap: 0 },
  { x: 28.4, z: -9.2, height: 5.4, turn: 0.2, leanX: 0.02, leanZ: -0.08, cap: 1 },
  { x: 38.5, z: 18.5, height: 6.6, turn: -0.6, leanX: 0.04, leanZ: 0.08, cap: 1 },
  { x: -38.6, z: 17.6, height: 6.2, turn: 1.2, leanX: -0.04, leanZ: 0.05, cap: 0 },
];

// Pale stone and dark machine, in the light they stand in.
const PALE_STONE = [0.8, 0.94, 0.95];
// The same for the feet of the stones, which stand in the milk's light.
const FOOT_STONE = [1.08, 1.24, 1.24];
const DARK_MACHINE = [0.95, 1.08, 1.08];
// The floor's own stone, stained by the moss.
const SLAB_STONE = [0.62, 0.86, 0.82];

// One Vex stone: a pale foot like a tall cut pyramid, and leaning against one
// face of it a slab of dark machine full of light. The stone's skin is torn away
// round it. On top stands a dark box, or a pale cap floats. `foot` is the y it
// stands from; `drips` the heap for the curtains of light.
export function addVexStone(THREE, heap, drips, random, options) {
  const { height, detail } = options;
  const wide = height * (0.74 + random() * 0.1);
  const deep = wide * 0.86;
  const parent = frameAt(THREE, options.x, options.foot, options.z, options.turn, options.leanX, options.leanZ);
  const footHigh = height * 0.72;
  const taper = 0.42;
  // The machine's middle on the face, and half its width at the top.
  const core = { x: (random() - 0.5) * wide * 0.1, low: height * 0.3, half: wide * 0.2 };
  const slope = Math.atan((deep * (1 - taper)) / 2 / footHigh);
  addBlock(THREE, heap, frameAt(THREE, 0, footHigh / 2 - 0.5, 0, 0, 0, 0, parent), {
    size: [wide, footHigh + 1, deep], cuts: [detail * 2, detail * 2, detail], wear: 0.12, taper, surface: PALE, moss: 0.16, colour: FOOT_STONE, tile: 3, random,
    damage(spot) {
      const up = spot[1] + footHigh / 2 - 0.5;
      const aside = Math.abs(spot[0] - core.x) - core.half;
      const under = core.low - up;
      const away = Math.max(aside, under) / height;
      if (spot[2] < 0) {
        return 0.24 + 0.3 * smoothStep(0.55, 1, up / footHigh);
      }
      return 0.62 - 2.6 * Math.max(0, away + 0.04);
    },
  });
  // The slab of machine: strips side by side, some proud, some torn short.
  const lean = frameAt(THREE, core.x, core.low, (deep / 2) * (1 - (1 - taper) * (core.low / footHigh)) - 0.1, 0, -slope, 0, parent);
  const long = height * 0.96 - core.low;
  const strips = 3 + detail;
  for (let strip = 0; strip < strips; strip += 1) {
    const stripWide = (core.half * 2.1) / strips;
    const stripLong = long * (0.72 + random() * 0.28);
    addBlock(THREE, heap, frameAt(THREE, -core.half + (strip + 0.5) * stripWide, stripLong / 2 - random() * height * 0.05, random() * 0.16, 0, 0, 0, lean), { size: [stripWide * 0.94, stripLong, 0.4 + random() * 0.3], cuts: 1, wear: 0.03, taper: 1, surface: PLATING, moss: 0, colour: DARK_MACHINE, tile: 2.6, random });
  }
  for (const [out, share] of [[0.42, 1], [0.6, 0.72]]) {
    addDrip(THREE, drips, frameAt(THREE, (random() - 0.5) * 0.2, long * 0.98, out, 0, 0, 0, lean), { wide: core.half * 2.2, high: long * (0.86 + 0.2 * share), isBurnt: options.isBurnt === true, light: 0.95 * share + 0.1, random, folds: 2, fine: 1 });
  }
  // The other faces show a little of it too.
  for (const side of [-1, 1]) {
    addDrip(THREE, drips, frameAt(THREE, side * wide * 0.27, height * 0.78, -wide * 0.02, side * Math.PI / 2, 0, 0, parent), { wide: core.half * 1.5, high: height * 0.26, isBurnt: options.isBurnt === true, light: 0.8, random, folds: 1, fine: 1 });
  }
  addDrip(THREE, drips, frameAt(THREE, 0, height * 0.86, -deep * 0.26, Math.PI, 0.1, 0, parent), { wide: core.half * 2, high: height * 0.4, isBurnt: options.isBurnt === true, light: 0.8, random, folds: 1, fine: 1 });
  if (options.cap > 0) {
    // What is left of the machine's middle, and a pale slab that floats over it
    // with more of the machine under it.
    addBlock(THREE, heap, frameAt(THREE, core.x, height * 0.8, -deep * 0.02, 0.05, 0.03, 0, parent), { size: [wide * 0.34, height * 0.3, deep * 0.3], cuts: 1, wear: 0.06, taper: 0.9, surface: PLATING, moss: 0, colour: DARK_MACHINE, tile: 2.4, random });
    addBlock(THREE, heap, frameAt(THREE, core.x, height * 1.0, 0, 0.06, 0.03, 0.03, parent), { size: [wide * 0.52, height * 0.16, deep * 0.5], cuts: 1, wear: 0.05, taper: 1, surface: PLATING, moss: 0.3, colour: DARK_MACHINE, tile: 2.4, random });
    addBlock(THREE, heap, frameAt(THREE, core.x, height * 1.13, 0, 0.06, 0.03, 0.03, parent), { size: [wide * 0.6, height * 0.12, deep * 0.58], cuts: Math.max(2, detail), wear: 0.12, taper: 0.84, surface: PALE, moss: 0.3, colour: PALE_STONE, tile: 3, random });
  } else {
    addBlock(THREE, heap, frameAt(THREE, core.x - wide * 0.06, height * 0.88, -deep * 0.12, 0.1, 0, 0.02, parent), { size: [wide * 0.36, height * 0.26, deep * 0.36], cuts: 1, wear: 0.06, taper: 0.98, surface: PLATING, moss: 0.8, colour: DARK_MACHINE, tile: 2.4, random });
  }
}

// A plume of slivers that breaks off a stone's top and drifts to one side.
// `options`: { x, y, z, wide, high (metres), count, colour }.
export function addCrown(THREE, shards, random, options) {
  const heading = random() * FULL_TURN;
  for (let count = 0; count < options.count; count += 1) {
    const up = random();
    const across = (random() + random() - 1) * options.wide * (1 - 0.6 * up);
    const deep = (random() + random() - 1) * options.wide * (1 - 0.6 * up);
    const drift = up * up * options.wide * 0.9;
    const light = 0.4 + random() * random() * 1.4;
    const frame = frameAt(THREE, options.x + across + Math.cos(heading) * drift, options.y + up * options.high, options.z + deep + Math.sin(heading) * drift, random() * 3, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3);
    addShard(THREE, shards, frame, 0.03 + random() * 0.05, 0.1 + random() * 0.42, options.colour.map((part) => { return part * light; }), random());
  }
}

// All the leaning stones, a few of the machine's blocks on the floor, the round
// drum in the milk and the black markers that lie on it. `broken` is the heap
// for stone with ragged edges.
export function addStones(THREE, heap, broken, shards, drips, random, quality) {
  let detail = 4;
  if (quality === "medium") {
    detail = 3;
  } else if (quality === "low") {
    detail = 1;
  }
  for (const stone of STONES) {
    addVexStone(THREE, heap, drips, random, Object.assign({ foot: -0.4, detail }, stone));
  }
  // The one furthest left of the two you look down on has a plume behind it.
  addCrown(THREE, shards, random, { x: -25.4, y: 7.0, z: 9.4, wide: 0.7, high: 2.2, count: 14 * detail, colour: WHITE_SHARD });
  addTower(THREE, heap, broken, drips, random, quality);
  addSteps(THREE, heap, random, detail);
  // The tall squared stone, its dark side grown over.
  addBlock(THREE, heap, frameAt(THREE, -37.6, 2.4, 3.6, 0.3, 0.02, -0.02), { size: [2.0, 5.6, 2.4], cuts: detail, wear: 0.14, taper: 0.96, surface: PALE, moss: 0.3, colour: PALE_STONE, tile: 3, random });
  addBlock(THREE, heap, frameAt(THREE, -35.9, 2.0, 3.3, 0.34, 0.01, 0.02), { size: [1.5, 4.9, 2.1], cuts: Math.max(1, detail - 1), wear: 0.1, taper: 0.98, surface: PLATING, moss: 0.8, colour: DARK_MACHINE, tile: 2.6, random });
  // Small feet of pale stone with a stump of machine on them, about the slabs.
  const blocks = [[-13.5, 6.5, 1.9], [-20.5, 2.2, 1.6], [-7.6, 9.4, 2.0], [13.8, 3.2, 1.8], [22.4, 0.8, 2.3], [-3.6, 4.4, 1.5], [-24.4, 6.0, 1.7], [4.6, 6.6, 1.4], [25.2, 4.4, 1.7]];
  for (const [x, z, high] of blocks) {
    const turn = random() * 0.9 - 0.2;
    const base = levelAt(x, z);
    addBlock(THREE, heap, frameAt(THREE, x, base + high * 0.2, z, turn, 0.04, 0.03), { size: [high * 0.95, high * 0.5, high * 0.9], cuts: Math.min(detail, 3), wear: 0.09, taper: 0.8, surface: PALE, moss: 0.35, colour: PALE_STONE, tile: 3, random });
    addBlock(THREE, heap, frameAt(THREE, x, base + high * 0.66, z, turn + 0.1, (random() - 0.5) * 0.1, (random() - 0.5) * 0.24), { size: [high * 0.62, high * 0.6, high * 0.56], cuts: 1, wear: 0.05, taper: 0.96, surface: PLATING, moss: 0.3, colour: DARK_MACHINE, tile: 2.2, random });
    addDrip(THREE, drips, frameAt(THREE, x, base + high * 0.98, z, turn, -0.12, 0), { wide: high * 0.64, high: high * 0.55, isBurnt: x > 20, light: 0.9, random, folds: 1, fine: 1 });
  }
  // Broken pieces of slab, lying where they fell round the floor.
  const pieces = [54, 30, 8][["high", "medium", "low"].indexOf(quality)];
  for (let piece = 0; piece < pieces; piece += 1) {
    const turn = (piece / pieces) * FULL_TURN + random() * 0.2;
    const out = 1.0 + random() * 0.14;
    const x = Math.cos(turn) * FLOOR.halfWidth * out;
    const z = FLOOR.middleZ + Math.sin(turn) * (FLOOR.back + 0.8) * out;
    if (z < -5) {
      continue;
    }
    const wide = 0.5 + random() * random() * 1.9;
    addBlock(THREE, heap, frameAt(THREE, x, -0.16 + random() * 0.14, z, random() * 3, (random() - 0.5) * 0.4, (random() - 0.5) * 0.4), { size: [wide, 0.24 + random() * 0.3, wide * (0.5 + random() * 0.5)], cuts: Math.max(1, detail - 2), wear: 0.12, taper: 0.9, surface: PALE, moss: 0.35, colour: PALE_STONE, tile: 3, random });
  }
  addDrum(THREE, heap, random, quality);
  for (const [x, z] of [[-9.6, 27.5], [-21, 25], [-38, 28], [12, 34], [41, 30], [44, 6], [-46, 2], [39, -16]]) {
    addMarker(THREE, heap, random, x, z);
  }
}

// Two low worn steps along the floor's back edge, down into the milk, with
// pieces missing.
function addSteps(THREE, heap, random, detail) {
  for (const [out, top] of [[0.55, 0.24], [1.35, 0.04]]) {
    const count = 17;
    for (let piece = 0; piece < count; piece += 1) {
      const turn = 0.32 + ((piece + 0.5) / count) * (Math.PI - 0.64);
      if (random() < 0.12) {
        continue;
      }
      const wide = FLOOR.halfWidth - 1.4 + out;
      const deep = FLOOR.back - 1.1 + out;
      const heading = Math.atan2(-Math.sin(turn) * wide, Math.cos(turn) * deep);
      const long = Math.hypot(Math.sin(turn) * wide, Math.cos(turn) * deep) * ((Math.PI - 0.64) / count);
      addBlock(THREE, heap, frameAt(THREE, Math.cos(turn) * wide, top - 0.4, FLOOR.middleZ + Math.sin(turn) * deep, heading, 0, (random() - 0.5) * 0.02), { size: [0.98, 0.8, long * (0.94 + random() * 0.05)], cuts: [1, 1, Math.max(1, detail - 1)], wear: 0.05, taper: 0.98, surface: PALE, moss: 0.5, colour: SLAB_STONE, tile: 4, random });
    }
  }
}

// The broken tower beside the floating block. It leans to the right, and all
// its courses rise to the right too: a foot of great pale slabs, a band of bare
// burnt machine, and more slabs over it that hang on by nothing. At its feet lie
// a slab of machine, its rubble and a burnt one.
function addTower(THREE, heap, broken, drips, random, quality) {
  let cuts = 9;
  let bands = 16;
  if (quality === "medium") {
    cuts = 6;
    bands = 10;
  } else if (quality === "low") {
    cuts = 3;
    bands = 4;
  }
  const parent = frameAt(THREE, 21.8, -0.6, 16.4, -0.62, 0, 0);
  // Pushes the upright blocks over: everything leans right, every course rises.
  function lean(x, y, z) {
    return function bend(spot) {
      const acrossX = spot[0] + x;
      const upY = spot[1] + y;
      return [acrossX * (1 - 0.02 * upY) + upY * 0.24, upY + acrossX * 0.15 * smoothStep(0, 3, upY), spot[2] + z - upY * 0.05];
    };
  }
  // The band of bare machine runs between these two heights.
  const band = { low: 5.5, high: 7.5 };
  // A pale piece of it, torn along the band.
  function addPiece(x, y, z, size, share) {
    const shade = 0.82 + random() * 0.3;
    addBlock(THREE, broken, parent, {
      size, cuts: [cuts, cuts, Math.max(2, Math.round(cuts * share))], wear: 0.1, taper: 1, surface: PALE, moss: 0.2, colour: PALE_STONE.map((part) => { return part * shade; }), tile: 4, random, bend: lean(x, y, z),
      damage(spot) {
        const up = spot[1] + y;
        const wave = 0.5 * Math.sin((spot[0] + x) * 1.3 + 0.6) + 0.25 * Math.sin((spot[2] + z) * 2.1);
        const under = up - (band.low + wave);
        const over = band.high + wave * 0.8 - up;
        return 0.52 + 0.3 * Math.min(under, over);
      },
    });
  }
  addPiece(0, 3.1, 0, [4.6, 7.2, 3.8], 0.6);
  addPiece(-1.25, 2.6, 2.0, [2.0, 6.0, 0.7], 0.3);
  addPiece(1.2, 3.9, 1.95, [1.9, 3.0, 0.5], 0.3);
  addPiece(0.1, 9.4, 0, [4.8, 5.0, 4.0], 0.6);
  addPiece(1.1, 8.9, 2.1, [2.3, 3.4, 0.5], 0.3);
  addPiece(-1.3, 9.8, 2.05, [2.1, 2.6, 0.4], 0.3);
  addPiece(0.1, 12.0, 0, [5.1, 0.8, 4.3], 0.5);
  addPiece(-2.35, 2.3, -0.4, [0.5, 4.2, 2.6], 0.6);
  // The machine inside, and the plates that stand out of it.
  addBlock(THREE, heap, parent, { size: [4.2, 7.4, 3.5], cuts: [2, 3, 2], wear: 0.05, taper: 1, surface: PLATING, moss: 0, colour: [0.62, 0.56, 0.5], tile: 2.6, random, bend: lean(0, 6.4, 0) });
  for (let plate = 0; plate < bands; plate += 1) {
    addBlock(THREE, heap, parent, { size: [0.4 + random() * 1.2, 0.3 + random() * 0.9, 3.6 + random() * 0.6], cuts: 1, wear: 0.05, taper: 1, surface: PLATING, moss: 0, colour: [0.84, 0.66, 0.54], tile: 2.2, random, bend: lean((random() - 0.5) * 3.6, band.low + random() * 2, 0) });
  }
  // Burnt light, thickest on the band's left end and running down from it.
  for (const [x, y, z, turn, wide, high] of [[-1.4, 7.6, 2.15, 0, 2.0, 1.6], [0.6, 6.9, 2.2, 0, 1.6, 0.8], [1.7, 7.9, 2.15, 0, 1.1, 0.8], [-2.35, 7.4, 0, -Math.PI / 2, 3.0, 1.6], [2.35, 7.8, 0, Math.PI / 2, 3.0, 1.8], [0, 7.6, -2.1, Math.PI, 3.8, 1.9]]) {
    const at = lean(x, y, z)([0, 0, 0]);
    addDrip(THREE, drips, frameAt(THREE, at[0], at[1], at[2], turn, 0, 0.12 * Math.cos(turn), parent), { wide, high, isBurnt: true, light: 0.8, random, folds: 1, fine: 1.7 });
  }
  /* What lies at its feet. */
  const slab = frameAt(THREE, 15.0, 2.0, 16.8, -0.4, -0.42, -0.42);
  addBlock(THREE, heap, slab, { size: [3.5, 5.0, 0.9], cuts: 1, wear: 0.05, taper: 0.9, surface: PLATING, moss: 0, colour: DARK_MACHINE, tile: 2.8, random });
  addDrip(THREE, drips, frameAt(THREE, 0, 2.3, 0.6, 0, 0, 0, slab), { wide: 3.5, high: 4.7, isBurnt: false, light: 1, random, folds: 2, fine: 1 });
  addDrip(THREE, drips, frameAt(THREE, 0.2, 2.2, 0.8, 0, 0, 0, slab), { wide: 3.0, high: 3.4, isBurnt: false, light: 0.9, random, folds: 2, fine: 1 });
  for (const [x, y, z, wide, high, deep, turn, leanZ] of [[17.6, 1.6, 17.2, 2.4, 4.0, 2.6, 0.3, -0.34], [19.6, 0.3, 18.2, 1.7, 1.5, 1.6, 1.1, 0.3], [11.0, 0.3, 15.4, 1.6, 1.3, 1.4, 0.2, 0.2]]) {
    addBlock(THREE, heap, frameAt(THREE, x, y, z, turn, 0.1, leanZ), { size: [wide, high, deep], cuts: Math.max(2, Math.round(cuts * 0.7)), wear: 0.5, taper: 0.66, surface: PALE, moss: 0.15, colour: PALE_STONE, tile: 3, random, damage(spot) { return 0.3 + 0.5 * smoothStep(-0.2, 0.9, spot[0] + spot[1] * 0.4); } });
  }
  const burnt = frameAt(THREE, 20.2, 2.0, 14.4, -0.4, -0.3, -0.6);
  addBlock(THREE, heap, burnt, { size: [2.2, 4.4, 0.8], cuts: 1, wear: 0.05, taper: 0.9, surface: PLATING, moss: 0, colour: [1.3, 0.9, 0.7], tile: 2.6, random });
  addDrip(THREE, drips, frameAt(THREE, 0, 2.3, 0.5, 0, 0, 0, burnt), { wide: 2.3, high: 4.4, isBurnt: true, light: 0.75, random, folds: 1, fine: 1.15 });
}

// The round pale drum that stands in the milk front-right: two courses, the
// upper one half gone.
function addDrum(THREE, heap, random, quality) {
  let pieces = 14;
  let cuts = 3;
  if (quality === "medium") {
    pieces = 10;
  } else if (quality === "low") {
    pieces = 7;
    cuts = 1;
  }
  for (let course = 0; course < 2; course += 1) {
    for (let piece = 0; piece < pieces; piece += 1) {
      if (course === 1 && piece > pieces * 0.55) {
        continue;
      }
      const turn = ((piece + course * 0.5) / pieces) * FULL_TURN;
      addBlock(THREE, heap, frameAt(THREE, 24 + Math.sin(turn) * 1.9, 0.1 + course * 1.0, -15 + Math.cos(turn) * 1.9, turn, 0, 0), { size: [(FULL_TURN * 2.45) / pieces, 1.02 - course * 0.2, 1.1], cuts, wear: 0.05, taper: 0.99, surface: PALE, moss: 0.24, colour: PALE_STONE, tile: 3, random });
    }
  }
  addBlock(THREE, heap, frameAt(THREE, 24, 0.1, -15, 0.3, 0, 0), { size: [2.6, 0.8, 2.6], cuts: 1, wear: 0.05, taper: 1, surface: PALE, moss: 0.8, colour: PALE_STONE, tile: 3, random });
}

// A black marker like a plus with cut arms, flat over the milk.
function addMarker(THREE, heap, random, x, z) {
  const turn = random() * 3;
  for (let arm = 0; arm < 4; arm += 1) {
    const heading = turn + arm * (Math.PI / 2);
    for (const [out, wide, long] of [[0.42, 0.13, 0.62], [0.72, 0.42, 0.1]]) {
      addBlock(THREE, heap, frameAt(THREE, x + Math.sin(heading) * out, 0.03, z + Math.cos(heading) * out, heading, 0, 0), { size: [wide, 0.06, long], cuts: 1, wear: 0.02, taper: 0.9, surface: PLATING, moss: 0, colour: [0.1, 0.13, 0.14], tile: 2, random });
    }
  }
}

/* ------------------------------------------------------------------ */
/* The floating block                                                   */
/* ------------------------------------------------------------------ */

// Where it hangs: the middle under it, and which way its front looks.
const FLOATING = { x: 17.6, z: 10.4, turn: -0.4 };
// The ragged lower edge of its pale stone, from left to right: x across its
// front and the height (metres) it is broken away to. A wide arch on the right.
const BLOCK_EDGE = [[-7, 13.5], [-5.4, 13.0], [-3.1, 12.3], [-2.2, 11.8], [-0.6, 12.1], [1, 13.2], [2.8, 14.4], [4.3, 13.7], [5.8, 12.2], [7, 11.9]];

// The height the pale stone is broken away to, `across` metres along a face.
function blockEdgeAt(across) {
  let height = BLOCK_EDGE[BLOCK_EDGE.length - 1][1];
  for (let index = BLOCK_EDGE.length - 1; index > 0; index -= 1) {
    const left = BLOCK_EDGE[index - 1];
    const right = BLOCK_EDGE[index];
    if (across < right[0]) {
      height = left[1] + (right[1] - left[1]) * Math.max(0, (across - left[0]) / (right[0] - left[0]));
    }
  }
  return height;
}

// The slab as big as a house that floats: one huge piece of pale stone, its
// faces plates that don't quite lie level, its corners cut off, its underside
// broken open along a ragged arch. Out of it hangs the dark machine in long
// curtains full of light.
export function addFloatingBlock(THREE, heap, broken, drips, random, quality) {
  let detail = 14;
  let sheets = 5;
  if (quality === "medium") {
    detail = 9;
    sheets = 4;
  } else if (quality === "low") {
    detail = 5;
    sheets = 3;
  }
  const parent = frameAt(THREE, FLOATING.x, 0, FLOATING.z, FLOATING.turn, 0.02, 0.025);
  // How broken the stone is at a place on it, `x` across, `y` up and `z` toward
  // the front. Each side has its own stretch of the edge.
  function brokenAt(x, y, z) {
    const edge = blockEdgeAt(x * smoothStep(-3, 4, z) - z * 0.5 * smoothStep(5, 7, Math.abs(x)) + (1 - smoothStep(-3, 4, z)) * (2 - x));
    return 0.54 + 0.3 * (edge - y);
  }
  // One pale piece of it, its middle at x, y, z. `corner` metres are cut off its
  // right front corner; `shade` is how light it is.
  function addPiece(x, y, z, size, corner, share, shade) {
    addBlock(THREE, broken, parent, {
      size, cuts: [Math.max(2, Math.round((detail * size[0]) / 13)), Math.max(2, Math.round((detail * size[1]) / 9)), Math.max(1, Math.round(detail * share))], wear: 0.16, taper: 1, surface: PALE, moss: 0.24, colour: PALE_STONE.map((part) => { return part * shade; }), tile: 4, random,
      damage(spot) {
        return brokenAt(spot[0] + x, spot[1] + y, spot[2] + z);
      },
      bend(spot) {
        let acrossX = spot[0] + x;
        const upY = spot[1] + y;
        let deepZ = spot[2] + z;
        const over = Math.max(0, acrossX + deepZ - 10.6 - corner);
        acrossX = acrossX - over * 0.45;
        deepZ = deepZ - over * 0.55;
        // Its foot draws in a little on the right.
        return [acrossX - Math.max(0, acrossX) * 0.03 * Math.max(0, 15 - upY), upY, deepZ];
      },
    });
  }
  addPiece(0, 15.6, 0, [13.4, 8.4, 9.2], 0, 0.7, 1);
  // The plates of its front, its back and its sides.
  addPiece(-4.55, 14.9, 4.7, [4.3, 6.2, 0.6], 3, 0.1, 0.74);
  addPiece(0.1, 15.3, 4.95, [4.7, 8.2, 1.0], 3, 0.1, 1.12);
  addPiece(4.5, 15.9, 4.7, [3.9, 7.4, 0.5], 1.2, 0.1, 0.92);
  addPiece(3.2, 17.7, 4.9, [3.4, 2.6, 0.9], 1.5, 0.1, 1.06);
  addPiece(-3.4, 15.8, -4.8, [5.4, 6.6, 0.8], 0, 0.1, 0.9);
  addPiece(2.9, 14.9, -4.75, [5.2, 7.0, 0.6], 0, 0.1, 1);
  addPiece(-6.85, 15.8, 1.2, [0.7, 6.6, 4.6], 0, 0.4, 0.9);
  addPiece(6.7, 15.4, -1.6, [0.6, 6.4, 4.4], 0, 0.4, 0.86);
  // Stepped pieces on top.
  addPiece(-1.9, 20.5, -0.6, [7.4, 2.0, 6.2], 0, 0.4, 0.96);
  addPiece(3.7, 20.1, 0.4, [4.4, 1.2, 5.6], 0, 0.4, 0.9);
  addPiece(-0.8, 21.9, -1.4, [4.2, 1.2, 3.6], 0, 0.3, 1);
  // The machine inside it.
  addBlock(THREE, heap, frameAt(THREE, 0, 15.6, 0, 0, 0, 0, parent), { size: [12.2, 2.6, 8.2], cuts: [3, 1, 2], wear: 0.1, taper: 1, surface: PLATING, moss: 0, colour: [0.5, 0.62, 0.64], tile: 3, random });
  const plates = detail * 3;
  for (let plate = 0; plate < plates; plate += 1) {
    const long = 1.6 + random() * 3.0;
    addBlock(THREE, heap, frameAt(THREE, (random() - 0.5) * 11.4, 15 - long / 2, (random() - 0.5) * 7.4, 0, 0, 0, parent), { size: [0.4 + random() * 1.4, long, 0.2 + random() * 0.6], cuts: 1, wear: 0.03, taper: 1, surface: PLATING, moss: 0, colour: [0.55, 0.7, 0.72], tile: 2.6, random });
  }
  // The curtains: one behind the other, and across from side to side. They hang
  // lowest left of the middle.
  function hang(x, z, turn, wide, isDim) {
    const low = 7.9 + 1.7 * smoothStep(1, 5, Math.abs(x + 1.4)) + 0.6 * smoothStep(-1, 1, x) + 0.5 * Math.abs(z) * 0.4 + random() * 0.8;
    const top = Math.min(15, low + 4.95);
    let light = 1;
    if (isDim) {
      light = 0.72;
    }
    addDrip(THREE, drips, frameAt(THREE, x, top, z, turn, (random() - 0.5) * 0.05, 0, parent), { wide, high: top - low, isBurnt: false, light, random, folds: 2, fine: 1 });
  }
  for (let sheet = 0; sheet < sheets; sheet += 1) {
    const z = 4.1 - (sheet / (sheets - 1)) * 8.2;
    for (let panel = 0; panel < 4; panel += 1) {
      hang(-4.8 + panel * 3.1 + (random() - 0.5) * 0.8, z + (random() - 0.5) * 0.5, 0, 3.7, sheet > 0);
    }
    for (let panel = 0; panel < 2; panel += 1) {
      hang(-5.9 + (sheet / (sheets - 1)) * 11.6, -2 + panel * 4 + (random() - 0.5) * 0.6, Math.PI / 2, 4.2, sheet > 0 && sheet < sheets - 1);
    }
  }
}

/* ------------------------------------------------------------------ */
/* The ledge you come in by                                             */
/* ------------------------------------------------------------------ */

// The outline of its grassy top, clockwise from above: its left side drops
// straight into the milk, its front stands close to the slabs.
const LEDGE = [[4.4, 27.8], [11.5, 26.4], [19.5, 27.4], [27, 30.6], [33, 37], [34, 45], [24, 50], [8, 51], [-4, 48.6], [-7.4, 43.4], [-5.4, 39.4], [-0.6, 37.7], [2.9, 35.6], [3.9, 32]];

// How high its top lies: a little hollow in the middle, soft bumps, and a rim
// that rounds off.
function ledgeHeight(pointX, pointZ) {
  return 4.85 + 0.55 * (fractalNoise(pointX * 0.16, pointZ * 0.16, 313, 3) - 0.5) * 2 - 0.25 * smoothStep(33, 27, pointZ) + 0.3 * smoothStep(12, 26, pointX);
}

// The ledge, a stack of old stone to its left, and the rocks behind it. Returns
// their tops, as functions (x, z).
export function addLedge(THREE, heap, random, quality) {
  let finer = 0.74;
  let gap = 0.75;
  if (quality === "medium") {
    finer = 0.38;
    gap = 1.1;
  } else if (quality === "low") {
    finer = 0.16;
    gap = 2.2;
  }
  const tops = [];
  const rock = { foot: -2.5, groove: 2.1, depth: 0.62, lean: 0.06, rounding: 0.1, teeth: 0.3, colour: [0.3, 0.36, 0.32], tile: 5, bays: 1.9, broken: 1.9, crags: 0.5 };
  // The ledge itself, with a wide grassy top.
  tops.push(addTerrace(heap, { outline: LEDGE, heightAt: ledgeHeight, foot: -1.8, gap, rough: 1.1, colour: [0.11, 0.17, 0.085], side: [0.24, 0.28, 0.24], tile: 5, seed: 311, moss: 1 }));
  // The rocks the way in runs between.
  tops.push(addCliff(heap, Object.assign({}, rock, { spine: [[-9, 50, 4.4, 4.6], [-4, 58, 5, 6.6], [-9, 70, 6, 5]], columns: Math.round(76 * finer), rows: Math.round(13 * finer) + 2, rings: Math.round(5 * finer) + 1, ragged: 2.6, seed: 317, mossTop: 0.8, mossSide: 0.26 })));
  tops.push(addCliff(heap, Object.assign({}, rock, { spine: [[23, 48, 4.6, 5.4], [18, 60, 5, 7.6], [25, 72, 6, 5]], columns: Math.round(80 * finer), rows: Math.round(13 * finer) + 2, rings: Math.round(5 * finer) + 1, ragged: 2.8, seed: 331, mossTop: 0.8, mossSide: 0.26 })));
  tops.push(addCliff(heap, Object.assign({}, rock, { spine: [[3, 50, 7.5, 4.0], [6.5, 66, 7.5, 3.2], [8, 78, 6, 1.6]], columns: Math.round(76 * finer), rows: Math.round(6 * finer) + 1, rings: Math.round(6 * finer) + 1, ragged: 0.9, seed: 337, mossTop: 0.95, mossSide: 0.3 })));
  // The old stack left of it: steps, a mossy mound and pale stone piled on it.
  tops.push(addCliff(heap, Object.assign({}, rock, { spine: [[-15.5, 33, 3.4, 1.5], [-11.5, 34.4, 3.8, 1.9]], columns: Math.round(52 * finer), rows: Math.round(6 * finer) + 1, rings: Math.round(4 * finer) + 1, ragged: 0.5, seed: 347, mossTop: 0.9, mossSide: 0.4 })));
  let cuts = 4;
  if (quality !== "high") {
    cuts = 3;
  }
  for (const [y, wide, high, turn, moss] of [[2.3, 3.8, 1.3, 0.2, 0.6], [4.1, 2.0, 2.8, 0.34, 0.3], [6.2, 3.2, 1.6, 0.4, 0.45]]) {
    addBlock(THREE, heap, frameAt(THREE, -13.2 + (random() - 0.5) * 0.4, y, 33.8, turn, 0.03, 0.04), { size: [wide, high, wide * 0.8], cuts, wear: 0.16, taper: 0.94, surface: PALE, moss, colour: PALE_STONE, tile: 3, random, damage(spot) { return 0.56 - 0.5 * Math.abs(spot[1] / high); } });
  }
  // Black teeth at the ledge's foot.
  for (const [x, z, height, wide] of [[-9.6, 40.4, 2.6, 2.2], [-6.2, 35.6, 1.4, 1.6], [36.8, 38.0, 3.9, 2.6], [31.6, 31.6, 1.7, 1.8], [38.5, 44.5, 5.2, 3.0]]) {
    addSpike(heap, { x, z, foot: -1.6, height, wide, thin: wide * 0.6, turn: random() * 3, leanX: (random() - 0.5) * 0.8, leanZ: (random() - 0.5) * 0.8, blunt: 0.3, columns: Math.round(10 * finer) + 3, rows: Math.round(8 * finer) + 2, seed: Math.floor(x * 7 + 400), colour: [0.34, 0.42, 0.4], moss: 0.7, tile: 3 });
  }
  return tops;
}

// Picks where the big ivy leaves lie: overlapping like tiles over the ledge's rim
// and down its sides, thickest on the left. Returns placeMany's items.
export function pickIvy(random, count) {
  const leaves = [];
  // The sides that carry ivy, by the corner each starts at, and how often.
  const sides = [12, 13, 12, 13, 12, 13, 11, 11, 0, 0, 1, 2, 10];
  for (let leaf = 0; leaf < count; leaf += 1) {
    const side = sides[Math.floor(random() * sides.length)];
    const start = LEDGE[side];
    const end = LEDGE[(side + 1) % LEDGE.length];
    const share = random();
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const outX = (end[1] - start[1]) / length;
    const outZ = -(end[0] - start[0]) / length;
    const x = start[0] + (end[0] - start[0]) * share;
    const z = start[1] + (end[1] - start[1]) * share;
    // From a hand's breadth inside the rim to a metre and a half below it.
    const over = random() * random() * 2.1 - 0.62;
    const down = Math.max(0, over);
    const out = Math.min(0.42, over + 0.2) + 0.1 * random();
    const size = 0.09 + random() * 0.1;
    const light = 0.3 + random() * random() * 0.9;
    let tilt = 0.35 + random() * 0.5;
    if (over > 0) {
      tilt = 0.9 + random() * 0.4;
    }
    leaves.push({ x: x + outX * out, y: ledgeHeight(x, z) + 0.12 - down + random() * 0.08, z: z + outZ * out, sx: size, sy: size, sz: size, rotation: Math.atan2(outX, outZ) + (random() - 0.5) * 1.1, tiltX: tilt, tiltZ: (random() - 0.5) * 0.4, colour: [light * 1.15, light, light * 0.9] });
  }
  return leaves;
}

// Where grass may grow on the floor: how thick, 0 to 1.
export function grassAt(pointX, pointZ) {
  return bedAt(pointX, pointZ);
}

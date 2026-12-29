// Explore: the rock round the Farm: the sheer brown face right of the yard, the
// layered ledges of the headland, the mossy steps under the cliff and all the
// loose boulders. Every one of them is closed, with a top one can come down on.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { distanceToPath } from "./around-kit.js";
import { CLIFF, DITCH, bareShare, cliffTopAt, insideCliff } from "./the-farm-around-land.js";
import { ROCK, lookOf } from "./the-farm-around-look.js";

const SEED = 613;

// Adds one rock: a ball pressed toward a block, lumpy, split into layers, with a
// flattened top. `shape`: { x, y (its middle), z, wide, tall, deep (half sizes),
// turn, square (0 round to 1 a block), layers (how strongly it is split), detail
// (0 to 4), moss, tilt, tint (its colour) }.
export function addBoulder(THREE, pile, random, shape) {
  const { wide, tall, deep } = shape;
  let square = 0.55;
  if (shape.square !== undefined) {
    square = shape.square;
  }
  let layers = 0.4;
  if (shape.layers !== undefined) {
    layers = shape.layers;
  }
  let moss = 0.6;
  if (shape.moss !== undefined) {
    moss = shape.moss;
  }
  const own = random() * 90;
  const size = Math.min(wide, deep);
  const power = 1 - 0.62 * square;

  // The rock's skin in one direction.
  function skinAt(direction, into) {
    const cornerX = Math.sign(direction.x) * Math.pow(Math.abs(direction.x), power);
    const cornerY = Math.sign(direction.y) * Math.pow(Math.abs(direction.y), power * 0.86);
    const cornerZ = Math.sign(direction.z) * Math.pow(Math.abs(direction.z), power);
    const lumps = fractalNoise(direction.x * 1.5 + own + direction.y, direction.z * 1.5 + own - direction.y * 1.3, SEED, 3) - 0.5;
    const height = cornerY * tall;
    const band = height / Math.max(0.5, tall * 0.52) + own + lumps;
    const step = Math.abs(band - Math.floor(band) - 0.5) * 2;
    const cut = 1 + lumps * 0.62 - layers * 0.2 * smoothStep(0.72, 1, step) * (1 - Math.abs(direction.y));
    into.set(cornerX * wide * cut, height * (1 + lumps * 0.34) + lumps * size * 0.12, cornerZ * deep * cut);
    return into;
  }

  const geometry = new THREE.IcosahedronGeometry(1, shape.detail);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  const direction = new THREE.Vector3();
  const sideways = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const here = new THREE.Vector3();
  const beside = new THREE.Vector3();
  const above = new THREE.Vector3();
  const reach = 0.1;
  const turned = new THREE.Matrix4();
  for (let index = 0; index < position.count; index += 1) {
    direction.fromBufferAttribute(position, index).normalize();
    skinAt(direction, here);
    // Which way the skin faces, from two places close by.
    sideways.set(direction.z, 0, -direction.x);
    if (sideways.lengthSq() < 0.0001) {
      sideways.set(1, 0, 0);
    }
    sideways.normalize();
    upward.copy(direction).cross(sideways).normalize();
    skinAt(beside.copy(direction).addScaledVector(sideways, reach).normalize(), beside).sub(here);
    skinAt(above.copy(direction).addScaledVector(upward, reach).normalize(), above).sub(here);
    beside.cross(above).normalize();
    if (beside.dot(direction) < 0) {
      beside.negate();
    }
    position.setXYZ(index, here.x, here.y, here.z);
    normal.setXYZ(index, beside.x, beside.y, beside.z);
    if (Math.abs(beside.y) > 0.7) {
      uv.setXY(index, here.x + own, here.z);
    } else if (Math.abs(beside.x) > Math.abs(beside.z)) {
      uv.setXY(index, here.z + own, here.y);
    } else {
      uv.setXY(index, here.x + own, here.y);
    }
  }
  // One picture to each face, or it would smear across the joints.
  for (let first = 0; first < position.count; first += 3) {
    const faceX = normal.getX(first) + normal.getX(first + 1) + normal.getX(first + 2);
    const faceY = normal.getY(first) + normal.getY(first + 1) + normal.getY(first + 2);
    const faceZ = normal.getZ(first) + normal.getZ(first + 1) + normal.getZ(first + 2);
    for (let corner = first; corner < first + 3; corner += 1) {
      let across = position.getX(corner);
      let up = position.getY(corner);
      if (Math.abs(faceY) > Math.max(Math.abs(faceX), Math.abs(faceZ))) {
        up = position.getZ(corner);
      } else if (Math.abs(faceX) > Math.abs(faceZ)) {
        across = position.getZ(corner);
      }
      uv.setXY(corner, across + own, up);
    }
  }
  let tilt = 0;
  if (shape.tilt !== undefined) {
    tilt = shape.tilt;
  }
  geometry.applyMatrix4(turned.makeRotationFromEuler(new THREE.Euler(tilt, shape.turn, tilt * 0.6)));
  const light = 0.86 + random() * 0.24;
  pile.moveTo(shape.x, shape.y, shape.z);
  pile.setFootShade(0);
  let tint = [1.06, 1.02, 0.94];
  if (shape.tint !== undefined) {
    tint = shape.tint;
  }
  pile.add(geometry, lookOf(ROCK, 7, [tint[0] * light, tint[1] * light, tint[2] * light], moss), true);
}

// Joins a grid of places ([column][row] of Vector3) into the pile, with one
// smooth skin. `alongAt(column)` is how far along the wall a column stands.
function addSkin(THREE, pile, columns, look) {
  const rows = columns[0].length;
  const positions = [];
  const uvs = [];
  const indices = [];
  let along = 0;
  for (let column = 0; column < columns.length; column += 1) {
    if (column > 0) {
      along += Math.hypot(columns[column][0].x - columns[column - 1][0].x, columns[column][0].z - columns[column - 1][0].z);
    }
    let climbed = 0;
    for (let row = 0; row < rows; row += 1) {
      const place = columns[column][row];
      if (row > 0) {
        climbed += place.distanceTo(columns[column][row - 1]);
      }
      positions.push(place.x, place.y, place.z);
      uvs.push(along, climbed);
      if (column > 0 && row > 0) {
        const corner = column * rows + row;
        const before = corner - rows;
        indices.push(before - 1, corner - 1, corner, before - 1, corner, before);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  pile.add(geometry, look, true);
}

// The rock face all the way round the block with the wood on it: buttresses,
// clefts, a ragged lip that hangs over a little, and a rim that lies in on top.
export async function addCliff(THREE, pile, { quality, heightAt, breathe }) {
  const step = countFor(quality, 1.15, 1.9, 4.4);
  const ups = countFor(quality,
    [0, 0.06, 0.13, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.68, 0.76, 0.84, 0.91, 0.97, 1],
    [0, 0.1, 0.21, 0.33, 0.45, 0.57, 0.69, 0.81, 0.92, 1],
    [0, 0.3, 0.6, 0.88, 1]);
  const columns = [];
  const closed = CLIFF.concat([CLIFF[0], CLIFF[1]]);
  let along = 0;
  for (let side = 0; side < CLIFF.length; side += 1) {
    const from = closed[side];
    const to = closed[side + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    // What is out of sight behind is cut more simply.
    let wide = step;
    if (from[0] > 60 || from[1] > 96) {
      wide = step * 1.9;
    }
    const pieces = Math.max(1, Math.round(long / wide));
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = piece / pieces;
      const pointX = from[0] + (to[0] - from[0]) * share;
      const pointZ = from[1] + (to[1] - from[1]) * share;
      // Out of the block, turning gently from one side to the next.
      const before = closed[(side + CLIFF.length - 1) % CLIFF.length];
      const after = closed[side + 2 - CLIFF.length * Math.floor((side + 2) / CLIFF.length)];
      const wayX = (to[0] - from[0]) / long + (1 - share) * 0.5 * Math.sign(from[0] - before[0]) * 0.4 + share * 0.2 * Math.sign(after[0] - to[0]);
      const wayZ = (to[1] - from[1]) / long + (1 - share) * 0.5 * Math.sign(from[1] - before[1]) * 0.4 + share * 0.2 * Math.sign(after[1] - to[1]);
      const size = Math.hypot(wayX, wayZ);
      let outX = wayZ / size;
      let outZ = -wayX / size;
      if (insideCliff(pointX + outX * 0.6, pointZ + outZ * 0.6) > 0) {
        outX = -outX;
        outZ = -outZ;
      }
      const run = along + long * share;
      const foot = heightAt(pointX, pointZ) - 1.2;
      const top = cliffTopAt(pointX - outX * 3, pointZ - outZ * 3) + 0.55 * (fractalNoise(run * 0.4, 3, SEED + 3, 2) - 0.3);
      const column = [];
      for (const up of ups) {
        const height = foot + (top - foot) * up;
        const buttress = (fractalNoise(run * 0.085, height * 0.03, SEED + 1, 2) - 0.42) * 5.2;
        const cleft = -3 * smoothStep(0.075, 0, Math.abs(fractalNoise(run * 0.11 + height * 0.02, height * 0.05 + 9, SEED + 7, 2) - 0.5));
        const blocks = (fractalNoise(run * 0.3, height * 0.34, SEED + 2, 3) - 0.5) * 3.4;
        const ledge = 1.5 * smoothStep(0.52, 0.6, fractalNoise(run * 0.05 + 20, height * 0.33, SEED + 8, 2)) * (1 - up);
        const out = 0.3 + buttress * (1 - 0.35 * up) + cleft + blocks + ledge + 1.4 * (1 - up) + 0.7 * smoothStep(0.8, 0.94, up) - 0.7 * smoothStep(0.94, 1, up);
        column.push(new THREE.Vector3(pointX + outX * out, height, pointZ + outZ * out));
      }
      // The rim: in over the top, and down into the wood's own ground.
      const lip = column[column.length - 1];
      let rim = [[1.6, -0.24], [5, -0.1], [9.5, 1.6]];
      if (pointX > 24) {
        // Behind, the land is laid in wider steps.
        rim = [[1.6, -0.24], [8, -0.2], [16, 2]];
      }
      for (const [inward, drop] of rim) {
        const placeX = lip.x - outX * inward;
        const placeZ = lip.z - outZ * inward;
        column.push(new THREE.Vector3(placeX, top - drop + 0.35 * (fractalNoise(placeX * 0.5, placeZ * 0.5, SEED + 4, 2) - 0.5), placeZ));
      }
      columns.push(column);
    }
    along += long;
    await breathe();
  }
  columns.push(columns[0]);
  // Laid the other way round, so that the faces look out and up.
  columns.reverse();
  pile.moveTo(0, 0, 0);
  pile.setFootShade(0);
  addSkin(THREE, pile, columns, lookOf(ROCK, 8.5, [0.98, 1, 0.94], 0.6));
}

// The ledges of the headland, from its tip back along both sides:
// [x, z, height of the middle, half width, half height, half depth, turn].
const LEDGES = [
  [-52, -43.5, 0.2, 5.4, 1.9, 3.6, 0.1], [-45, -40, 0.9, 4.6, 2.1, 3.4, -0.5], [-58.5, -41.5, 0.7, 4.8, 2, 3.2, 0.3], [-50, -39.4, 2.6, 4.7, 1.6, 3.1, -0.1], [-56, -37.6, 3.1, 4.2, 1.5, 3, 0.4],
  [-41, -35.6, 0.5, 3.8, 2.1, 3.7, -0.8], [-44.5, -34.6, 2.4, 3.7, 1.7, 3.1, -0.5], [-38, -30.4, 0.4, 3.4, 1.8, 3.6, -1], [-40.6, -28.4, 2.3, 3.2, 1.5, 3.2, -0.9], [-34.4, -24, 0.3, 3.1, 1.4, 3, -0.8],
  [-65, -39, 0.4, 4.1, 2, 3.2, 0.5], [-70.6, -34.4, 0.2, 3.8, 1.8, 3.4, 0.7], [-66.8, -33.8, 2.4, 3.3, 1.6, 2.8, 0.6], [-77, -29, 0.1, 3.6, 1.5, 2.8, 0.6], [-37, -20.6, 1.5, 2.6, 1.2, 2.4, -0.4],
  [-47.6, -20, 4.3, 3.6, 1.1, 2.5, 0.3], [-51.8, -15.4, 3.5, 2.8, 1.1, 2.1, 0.9], [-61, -21.6, 4.4, 3, 1, 2.3, -0.3], [-61.4, -5, 2.5, 3.8, 1.3, 2.8, 0.25], [-65.4, -2.2, 2.6, 3.6, 1.2, 2.7, -0.2],
];

// The mossy steps at the foot of the cliff, and the shelf over the lake on the
// jetty's right.
const STEPS = [
  [13, -5.4, 0.3, 4, 1.7, 3.2, 0.2], [18.6, -8.4, 0.2, 4.4, 1.8, 3.4, -0.1], [15.6, -4, 2, 3.4, 1.3, 2.4, 0.4], [23.6, -5.4, 1.1, 4, 1.7, 3, -0.3],
  [5, 14.6, 1.3, 4.2, 1.2, 3, 0.5], [9.6, 9.4, 1.5, 4.6, 1.5, 3, 0.3], [8.6, 14, 2.9, 3.6, 1.2, 2.8, 0.5], [14.8, 4.8, 1.2, 4.2, 1.9, 3.4, 0.2], [15.6, 6.6, 3.7, 3.6, 1.5, 2.6, 0.4], [21.6, -0.6, 0.6, 4.4, 1.9, 3.2, -0.2], [23.6, 0.4, 3.1, 3.7, 1.5, 2.4, 0],
  [30, -4.4, 0.2, 4.8, 1.9, 3.4, 0.2], [39.4, -7.4, 0.2, 5, 1.8, 3.6, -0.1], [50, -7, 0.1, 4.6, 1.5, 3.2, 0.2], [0.4, 21, 1.8, 3.2, 0.9, 2.4, 1], [-4.6, 28.6, 2.1, 2.8, 0.9, 2.2, 1.2], [-8, 38, 2.2, 3.6, 0.9, 2.5, 1.35], [-10, 45.2, 2.3, 3.3, 1, 2.3, 1.1], [-7.4, 44.4, 3.7, 2.4, 0.9, 2, 1.3],
  [-17, 58.4, 2.2, 3.4, 0.9, 2.2, 0.9],
];

// The broad mossy shelves in the grass between the shore and the barn: the same,
// but the height is over the ground.
const SHELVES = [
  [-57, 8.4, 0.1, 3.8, 1.1, 2.6, 0.35],
  [-66.6, 10.6, 0.3, 4.8, 1.5, 3.4, -0.4], [-69.4, 8.4, 1.4, 3.8, 1.2, 2.7, -0.2], [-62.6, 13.4, -0.1, 3.2, 0.9, 2.2, -0.7], [-73.4, 12.6, 0.2, 3.4, 1.2, 2.8, 0.3],
];

// The pale ledges on both banks of the river and the broad shelf below the barn's
// open deck: like LEDGES, their heights over the sea.
const RIVER_LEDGES = [
  [-73.5, 75.4, 1.9, 4.6, 1.1, 2.6, 0.1], [-79.6, 75.8, 1.7, 3.6, 1, 2.2, -0.15], [-70.6, 77.4, 1.3, 2.6, 0.8, 1.6, 0.4], [-86.8, 77.4, 1.8, 3.8, 1.3, 2, -0.1], [-93.8, 79.6, 1.8, 3.4, 1.3, 1.9, 0.1], [-100, 82, 1.9, 3.2, 1.3, 1.9, 0.3],
  [-75.6, 90.6, 2, 3.4, 1.2, 1.8, 0.06], [-82.6, 91.6, 2, 3.8, 1.3, 1.9, 0.12], [-90.4, 93.6, 2, 3.4, 1.3, 1.9, 0.2], [-97.6, 96.4, 2, 3.4, 1.4, 2, 0.1], [-57, 87.4, 1.9, 3, 1.1, 1.8, -0.1], [-51, 85.6, 1.8, 2.6, 1, 1.7, -0.2],
  [-58.6, 75, 1.5, 2, 0.8, 1.3, 0.2],
];

// Stones along the ditch's far bank and in the hollows: [x, z, size].
const BANK_STONES = [
  [-30, 80.6, 1.4], [-36, 82, 1.9], [-42, 82.8, 1.3], [-46, 84, 1.1], [-79, 88.2, 0.9], [-87, 90, 1], [-94, 91.4, 1.1], [-29, 71.6, 1.2], [-55, 78.4, 0.9], [-76.6, 79.4, 0.8], [-83.6, 80.4, 1], [-90, 82, 1], [-49.6, 60.6, 0.9], [-55.6, 62.6, 1.1], [-34, 63.4, 0.8], [-57.6, 70.2, 1.2],
  [-92, 72, 1.9], [-89.6, 77, 1.2], [-96, 76.4, 1.5], [-101, 57, 1.4], [-98, 60.8, 0.9], [-55.4, 13.2, 0.75], [-29, -9.4, 1.4], [-40.4, -7, 0.9],
  [-111, 40, 2], [-100, 24, 1.4], [-91, 15, 1.7], [-88, 8, 1.1], [-112, 103, 1.6], [-29, 104, 1.9], [-31, 113, 1.3], [-28, 123, 1.7],
];

// Lays every loose rock.
export async function addRocks(THREE, pile, { quality, random, heightAt, breathe }) {
  const large = countFor(quality, 3, 2, 1);
  const small = countFor(quality, 2, 1, 0);
  for (const [x, z, y, wide, tall, deep, turn] of LEDGES.concat(STEPS)) {
    addBoulder(THREE, pile, random, { x, y: y - 0.2, z, wide: wide * 0.92, tall, deep: deep * 0.96, turn, square: 0.8, layers: 1, detail: large, moss: 0.72 });
  }
  for (const [x, z, rise, wide, tall, deep, turn] of SHELVES) {
    addBoulder(THREE, pile, random, { x, y: heightAt(x, z) + rise - 0.35, z, wide, tall: tall + 0.35, deep, turn, square: 0.75, layers: 1, detail: large, moss: 0.6 });
  }
  for (const [x, z, y, wide, tall, deep, turn] of RIVER_LEDGES) {
    addBoulder(THREE, pile, random, { x, y, z, wide, tall, deep, turn, square: 0.86, layers: 0.8, detail: large, moss: 0.3, tint: [1.24, 1.2, 1.08] });
  }
  await breathe();
  for (const [x, z, size] of BANK_STONES) {
    addBoulder(THREE, pile, random, { x, y: heightAt(x, z) + size * 0.12, z, wide: size, tall: size * 0.62, deep: size * 0.78, turn: random() * 6.283, square: 0.4, layers: 0.6, detail: small, moss: 0.7 });
  }
  await breathe();
  const count = countFor(quality, 112, 36, 14);
  for (let index = 0; index < count; index += 1) {
    const x = -118 + random() * 122;
    const z = -20 + random() * 150;
    const height = heightAt(x, z);
    const isClear = height > 0.3 && insideCliff(x, z) < -1 && fractalNoise(x * 0.08, z * 0.08, SEED + 20, 2) > 0.46;
    if (isClear && !(x > -58 && x < -12 && z > -10 && z < 62) && !(x > -90 && x < -56 && z > 22 && z < 58) && !(Math.abs(x + 66) < 32 && Math.abs(z - 116) < 18) && distanceToPath(DITCH, x, z) > 1 && bareShare(x, z) < 0.4) {
      const size = 0.22 + random() * random() * 0.9;
      addBoulder(THREE, pile, random, { x, y: height + size * 0.1, z, wide: size, tall: size * 0.6, deep: size * 0.8, turn: random() * 6.283, square: 0.35, layers: 0.4, detail: Math.min(small, 1), moss: 0.5 });
    }
  }
  // Rocks among the trees on the cliff.
  const above = countFor(quality, 34, 12, 5);
  for (let index = 0; index < above; index += 1) {
    const x = -8 + random() * 108;
    const z = 2 + random() * 100;
    const inside = insideCliff(x, z);
    if (inside > 6) {
      const size = 0.9 + random() * 2.6;
      addBoulder(THREE, pile, random, { x, y: heightAt(x, z) + size * 0.08, z, wide: size * 1.2, tall: size * 0.62, deep: size, turn: random() * 6.283, square: 0.5, layers: 0.7, detail: Math.min(small, 1), moss: 0.8 });
    }
  }
}

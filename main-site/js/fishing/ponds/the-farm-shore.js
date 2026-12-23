// Fishing: what grows and lies along the water at the Farm (see ponds/the-farm.js):
// reeds, lily pads, floating leaves, and the layered grey rocks to the right.

import { dressStone, slabGeometry } from "../scene-banks.js";
import { makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL } from "../scene-terrain.js";
import { leafGeometry } from "./the-farm-jetty.js";
import { lilyMat } from "./throne-world-parts.js";

// Where reeds grow: the middle of each bed, how far it reaches across and out, how many
// of the reeds it has (a share), and how tall they are (metres).
const REED_BEDS = [
  { x: -8.6, z: -12.2, wide: 2.7, deep: 1.7, share: 0.2, tall: 0.75 },
  { x: -13.4, z: -8.6, wide: 1.8, deep: 3.2, share: 0.13, tall: 0.9 },
  { x: -4.3, z: -18.4, wide: 2.0, deep: 1.0, share: 0.12, tall: 0.72 },
  { x: 1.4, z: -18.2, wide: 1.5, deep: 0.8, share: 0.07, tall: 0.6 },
  { x: 7.9, z: -7.0, wide: 1.0, deep: 1.6, share: 0.14, tall: 0.7 },
  { x: 7.1, z: -11.2, wide: 0.6, deep: 0.5, share: 0.035, tall: 0.75 },
  { x: 8.9, z: -12.4, wide: 0.7, deep: 0.6, share: 0.04, tall: 0.6 },
  { x: 9.7, z: -10.4, wide: 0.5, deep: 0.5, share: 0.025, tall: 0.8 },
  { x: 10.4, z: -15.2, wide: 0.8, deep: 0.6, share: 0.035, tall: 0.65 },
  { x: 12.9, z: -16.4, wide: 0.9, deep: 0.7, share: 0.04, tall: 0.85 },
  { x: -15.5, z: -16.5, wide: 3.4, deep: 2, share: 0.05, tall: 0.8 },
];

// Where lily pads float, and loose leaves with them.
const PAD_SPOTS = [
  [-7.4, -10.7], [-9.6, -11.0], [-6.6, -12.3], [-10.9, -13.2], [-5.9, -17.1], [-2.2, -17.6], [0.9, -17.3], [4.6, -17.5], [6.9, -6.4], [7.3, -8.2], [6.7, -10.8], [8.8, -9.2], [9.6, -13.4], [7.1, -13.9],
  [12.6, -13.2],
];

// The rocks: flat layered slabs that climb away to the right. [x, z, half width, half
// depth, top] each (metres).
const ROCKS = [
  [9.6, -3.4, 2.3, 1.5, 0.16], [10.3, -5.9, 2.1, 1.5, 0.05], [11.4, -8.3, 2.0, 1.4, 0.0], [12.9, -10.6, 1.9, 1.3, 0.04], [10.9, -3.0, 2.0, 1.6, 0.42], [11.6, -5.4, 1.9, 1.6, 0.36],
  [12.9, -7.7, 1.9, 1.5, 0.34], [14.6, -10.2, 2.0, 1.4, 0.36], [12.5, -2.5, 2.1, 1.9, 0.78], [13.3, -5.0, 2.0, 1.7, 0.74], [14.6, -7.3, 1.9, 1.6, 0.72], [14.9, -2.6, 2.4, 2.6, 1.25],
  [15.9, -5.6, 2.2, 2.0, 1.3], [17.4, -8.8, 2.4, 2.2, 1.05], [18.4, -4.2, 2.6, 3.0, 1.9], [20.6, -6.6, 2.4, 2.4, 2.6],
  [21.6, -3.4, 2.2, 2.6, 3.3],
];

// A reed or a long blade of grass: a thin leaf in three pieces that bends over as it
// rises, dark at its foot with the dawn on its tip.
function pushReed(random, root, tall, positions, colours) {
  const turn = random() * 6.283;
  const bend = tall * (0.05 + random() * random() * 0.7);
  const wide = 0.007 + random() * 0.008;
  const light = 0.55 + random() * 0.7;
  const rows = [];
  for (let step = 0; step <= 3; step += 1) {
    const share = step / 3;
    const out = bend * share * share;
    const height = tall * (share - 0.22 * (bend / tall) * share * share);
    const half = wide * (1 - share * 0.85);
    const x = root[0] + Math.cos(turn) * out;
    const z = root[2] + Math.sin(turn) * out;
    const tone = [(0.03 + 0.2 * share * share) * light, (0.022 + 0.115 * share * share) * light, (0.01 + 0.04 * share * share) * light];
    rows.push({ left: [x - half, root[1] + height, z], right: [x + half, root[1] + height, z], tone });
  }
  for (let step = 0; step < 3; step += 1) {
    const low = rows[step];
    const high = rows[step + 1];
    positions.push(...low.left, ...low.right, ...high.right, ...low.left, ...high.right, ...high.left);
    colours.push(...low.tone, ...low.tone, ...high.tone, ...low.tone, ...high.tone, ...high.tone);
  }
}

// All the reeds as one shape.
function reedGeometry(THREE, random, tile, count) {
  const positions = [];
  const colours = [];
  for (const bed of REED_BEDS) {
    for (let reed = 0; reed < count * bed.share; reed += 1) {
      const turn = random() * 6.283;
      const away = Math.sqrt(random());
      const x = bed.x + Math.cos(turn) * away * bed.wide;
      const z = bed.z + Math.sin(turn) * away * bed.deep;
      // They stand in tufts with gaps between.
      if (noiseAt(tile, x * 34 + 10, z * 34 + 160) < 0.54) {
        continue;
      }
      let tall = bed.tall * (0.35 + random() * random() * 1.3);
      if (random() < 0.06) {
        tall *= 1.7;
      }
      pushReed(random, [x, WATER_LEVEL - 0.04, z], tall, positions, colours);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  return geometry;
}

// A square of rock in light grey that tiles: pitted and blotched, split into long layers.
function paintRock(tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column * share;
      const down = row * share;
      const lumps = noiseAt(tile, across * 3 + 30, down * 4);
      const pits = noiseAt(tile, across * 9 + 80, down * 9 + 50);
      const broad = noiseAt(tile, across + 140, down + 20);
      const crack = Math.abs(noiseAt(tile, across + 60, down * 7 + 110) - 0.5);
      const level = (0.42 + 0.26 * lumps + 0.24 * pits + 0.3 * (broad - 0.5)) * (0.66 + 0.34 * Math.min(1, crack * 14));
      const shown = 255 * Math.min(1, Math.max(0, level));
      const spot = (row * size + column) * 4;
      image.data[spot] = shown;
      image.data[spot + 1] = shown;
      image.data[spot + 2] = shown;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// The rocks as one shape: each slab has its own ragged outline.
function rockGeometry(THREE, random) {
  const slabs = [];
  for (const rock of ROCKS) {
    const [x, z, wide, deep, top] = rock;
    const corners = 13;
    const points = [];
    for (let corner = 0; corner < corners; corner += 1) {
      const turn = (corner / corners) * Math.PI * 2;
      const reach = 0.74 + random() * 0.36;
      // Squarer than an oval, as split rock is.
      const square = 1 / Math.max(Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn)), 0.78);
      points.push([x + Math.cos(turn) * wide * reach * square * 0.86, z + Math.sin(turn) * deep * reach * square * 0.86]);
    }
    // Anticlockwise from above, so that the faces look outward.
    points.reverse();
    slabs.push(dressStone(THREE, slabGeometry(THREE, points, top, top + 0.55), { stone: "#8a8a86", moss: "#6a6236", mossy: 0.34, bright: 0.86, tile: 1.7, sunWay: [-0.3, 0.75, -0.2] }));
  }
  return joinGeometries(THREE, slabs);
}

// Lily pads, green gone brown, and yellow and red leaves floating among them.
function addPads(THREE, context, material, floor) {
  const { group, random, quality } = context;
  const parts = [];
  const spots = [];
  for (const spot of PAD_SPOTS) {
    const mat = lilyMat(THREE, random, 7, countFor(quality, 14, 10, 7));
    const colours = mat.getAttribute("color");
    for (let index = 0; index < colours.count; index += 1) {
      colours.setXYZ(index, colours.getX(index) * 0.13, colours.getY(index) * 0.075, colours.getZ(index) * 0.022);
    }
    mat.translate(spot[0], floor, spot[1]);
    parts.push(mat);
    for (let leaf = 0; leaf < 16; leaf += 1) {
      const turn = random() * 6.283;
      const away = 0.4 + random() * 1.5;
      spots.push([spot[0] + Math.cos(turn) * away * 1.3, floor + 0.012, spot[1] + Math.sin(turn) * away]);
    }
  }
  const pads = new THREE.Mesh(joinGeometries(THREE, parts), material);
  pads.name = "pads";
  pads.renderOrder = 1.8;
  group.add(pads);
  const leaves = new THREE.Mesh(leafGeometry(THREE, random, spots, 0.06), material);
  leaves.name = "floating leaves";
  leaves.renderOrder = 1.8;
  group.add(leaves);
}

// Whether a place is among the rocks.
export function isInRocks(x, z) {
  return ROCKS.some((rock) => {
    return Math.abs(x - rock[0]) < rock[2] && Math.abs(z - rock[1]) < rock[3];
  });
}

// Plants and rocks along the water.
export function addShoreThings(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const plant = makeShownMaterial(THREE, settings, day, 0.06, { vertexColors: true, side: THREE.DoubleSide });
  const reeds = new THREE.Mesh(reedGeometry(THREE, random, tile, countFor(quality, 5200, 3400, 1800)), plant);
  reeds.name = "reeds";
  group.add(reeds);
  addPads(THREE, context, plant, WATER_LEVEL + 0.03);
  const map = textureFrom(THREE, paintRock(tile, countFor(quality, 512, 384, 256)), true, countFor(quality, 8, 4, 2));
  const rocks = new THREE.Mesh(rockGeometry(THREE, random), makeShownMaterial(THREE, settings, day, 0.03, { map, vertexColors: true, side: THREE.DoubleSide }));
  rocks.name = "rocks";
  group.add(rocks);
}

// Fishing: a grassy bank underfoot, for ponds whose far scenery is painted
// (ponds/simulant-past.js, ponds/sunken-lair.js, ponds/the-farm.js).
//
// A `bank` is a low rim of ground along the water: `top` is how high it is, `innerZ`
// where it starts to rise and `outerZ` where it falls to the water, `sideTop` how high
// the ground is at both ends, `sideStartX` where that starts and `endX` where it stops
// (all in metres). With a `shoreSeed` (the pond's seed) there is no rim: the grass runs
// down to the water's own edge, where the waves come in (scene-shore.js), and `outerZ` is
// for the ends only.

import { drawLine, makeShownMaterial, textureFrom } from "./scene-paintings.js";
import { countFor } from "./scene-parts.js";
import { noiseAt } from "./scene-rock-paint.js";
import { nearLineAt } from "./scene-shore.js";
import { WATER_LEVEL, smoothStep } from "./scene-terrain.js";

// Metres one copy of the ground's picture covers.
const GROUND_TILE = 2.4;

// How high the ground of a bank with a `shoreSeed` is at a place: level, then down a short
// slope that meets the water where the waves turn.
function gentleTopAt(bank, x, z) {
  const aside = smoothStep(bank.sideStartX, bank.sideStartX + 2.4, Math.abs(x));
  const edge = edgeOf(bank, x);
  const top = bank.top + (bank.sideTop - bank.top) * aside;
  const bed = WATER_LEVEL - 0.35;
  return top + (bed - top) * smoothStep(edge + 0.5, edge - 0.55, z) - 0.7 * smoothStep(edge - 0.5, edge - 1.1, z);
}

// The z where the water meets a bank with a `shoreSeed`.
function edgeOf(bank, x) {
  const aside = smoothStep(bank.sideStartX, bank.sideStartX + 2.4, Math.abs(x));
  const line = nearLineAt(x, bank.shoreSeed);
  return line + (bank.outerZ - line) * aside;
}

// How high the ground of `bank` is at a place.
export function bankTopAt(bank, x, z) {
  if (bank.shoreSeed !== undefined) {
    return gentleTopAt(bank, x, z);
  }
  const rise = smoothStep(bank.innerZ, bank.innerZ - 0.55, z);
  const aside = smoothStep(bank.sideStartX, bank.sideStartX + 2.4, Math.abs(x));
  const top = bank.top + (bank.sideTop - bank.top) * aside;
  const inner = bank.sideTop * 0.8 * aside;
  const height = inner + (top - inner) * rise;
  return height - 1.1 * smoothStep(bank.outerZ, bank.outerZ - 0.3, z);
}

// A square of dry ground in light grey: grains, crumbs and short straws lying every way,
// to be coloured sand, straw or earth. It tiles. `look` is the ground's (see
// addBankGround).
function paintDryGround(random, tile, size, look) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const share = 256 / size;
  const { lumpScale, lumpStrength } = look;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const lumps = noiseAt(tile, column * share * lumpScale + 40, row * share * lumpScale + 90);
      const grain = noiseAt(tile, column * share * 8 + 9, row * share * 8);
      const level = 255 * Math.min(1, Math.max(0, 0.6 + lumpStrength * (lumps - 0.5) + 0.36 * (grain - 0.5)));
      const spot = (row * size + column) * 4;
      image.data[spot] = level;
      image.data[spot + 1] = level;
      image.data[spot + 2] = level;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const scale = size / 100;
  pen.lineCap = "round";
  for (let straw = 0; straw < 1500; straw += 1) {
    const across = random() * 100;
    const along = random() * 100;
    const turn = random() * 6.283;
    const long = 1 + random() * 3.4;
    let ink = "rgba(255, 255, 255, " + (0.2 + random() * 0.5).toFixed(2) + ")";
    if (random() < 0.45) {
      ink = "rgba(60, 60, 60, " + (0.2 + random() * 0.4).toFixed(2) + ")";
    }
    // Drawn again a tile away, so that it goes on over the edge.
    for (const aside of [-100, 0, 100]) {
      pen.setTransform(scale, 0, 0, scale, aside * scale, 0);
      drawLine(pen, [[across, along], [across + Math.cos(turn) * long, Math.min(99.5, Math.max(0.5, along + Math.sin(turn) * long))]], 0.26 + random() * 0.3, ink);
    }
  }
  return canvas;
}

// Lays the ground of `bank`: lumpy, with the light ahead on its far slopes and shade on
// the side that faces the player. `look` holds its colours as shares, `grassy` under the
// grass and `bare` where the ground shows, which it does along the rim and in patches, and
// how small and how dark its lumps are, `lumpScale` (a whole number, so that it tiles) and
// `lumpStrength`.
export function addBankGround(THREE, context, day, tile, bank, look) {
  const { group, settings, random, quality } = context;
  const { grassy, bare } = look;
  const columns = countFor(quality, 190, 130, 80);
  const lines = [];
  for (let line = 0; line <= 44; line += 1) {
    lines.push(1.4 - (6.42 * line) / 44);
  }
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  for (let row = 0; row < lines.length; row += 1) {
    const z = lines[row];
    for (let column = 0; column <= columns; column += 1) {
      const x = -bank.endX + (2 * bank.endX * column) / columns;
      const lumps = (noiseAt(tile, x * 26 + 300, z * 26 + 300) - 0.5) * 0.045;
      positions.push(x, bankTopAt(bank, x, z) + lumps * smoothStep(1.4, -1, z), z);
      places.push(x / GROUND_TILE, z / GROUND_TILE);
      const slope = bankTopAt(bank, x, z - 0.1) - bankTopAt(bank, x, z + 0.1);
      const patch = noiseAt(tile, x * 9 + 40, z * 13 + 80);
      const light = (1.02 + 0.5 * (patch - 0.5) + 0.12 * smoothStep(-3.2, -4.4, z)) * (1 - Math.max(0, Math.min(0.55, slope * 2.6)));
      let rim = smoothStep(-3.1, -3.9, z);
      if (bank.shoreSeed !== undefined) {
        const edge = edgeOf(bank, x);
        rim = smoothStep(edge + 0.34, edge + 0.06, z + 0.2 * (patch - 0.5));
      }
      const share = Math.max(rim, smoothStep(0.44, 0.26, patch)) * (1 - 0.6 * smoothStep(6, 9, Math.abs(x)));
      for (let channel = 0; channel < 3; channel += 1) {
        colours.push(light * (grassy[channel] + (bare[channel] - grassy[channel]) * share));
      }
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const above = corner - columns - 1;
        indices.push(above - 1, above, corner, above - 1, corner, corner - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  const map = textureFrom(THREE, paintDryGround(random, tile, countFor(quality, 1024, 768, 512), look), true, countFor(quality, 8, 4, 2));
  const ground = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, side: THREE.DoubleSide }));
  ground.name = "ground";
  group.add(ground);
}

// One leaning blade of grass from a root: three corners, dark at the foot.
function pushBlade(random, root, tall, look, positions, colours) {
  const turn = random() * 6.283;
  const lean = (random() - 0.5) * tall * 1.1;
  const wide = 0.004 + random() * 0.005 + tall * 0.012;
  positions.push(root[0] - Math.cos(turn) * wide, root[1], root[2] - Math.sin(turn) * wide);
  positions.push(root[0] + Math.cos(turn) * wide, root[1], root[2] + Math.sin(turn) * wide);
  positions.push(root[0] + lean, root[1] + tall, root[2] + (random() - 0.5) * tall * 0.7);
  const light = 0.62 + random() * 0.5;
  colours.push(...look.foot, ...look.foot, look.tip[0] * light, look.tip[1] * light, look.tip[2] * light);
}

// Grows grass on `bank`, blade by blade, long at the sides and short where fish land.
// `look` holds its colours at the `foot` and the `tip` of a blade, as shares, how many
// `tufts` there are at each quality ([high, medium, low]), and shareAt(x, z), how much
// grows at a place (0 to 1).
export function addBladeGrass(THREE, context, day, bank, look) {
  const { group, settings, random, quality } = context;
  const positions = [];
  const colours = [];
  const tufts = countFor(quality, look.tufts[0], look.tufts[1], look.tufts[2]);
  for (let tuft = 0; tuft < tufts; tuft += 1) {
    const x = (random() * 2 - 1) * 12;
    const z = -0.6 - random() * 4.1;
    if (random() > look.shareAt(x, z)) {
      continue;
    }
    const aside = smoothStep(4.6, 8, Math.abs(x));
    let tall = 0.07 + random() * 0.11 + aside * (0.08 + random() * 0.2);
    if (z < -3 && aside < 0.4) {
      tall *= 0.6;
    }
    const height = bankTopAt(bank, x, z) - 0.01;
    // Not out in the water.
    if (bank.shoreSeed !== undefined && height < WATER_LEVEL + 0.03) {
      continue;
    }
    for (let blade = 0; blade < 9; blade += 1) {
      pushBlade(random, [x + (random() - 0.5) * 0.13, height, z + (random() - 0.5) * 0.1], tall * (0.6 + random() * 0.7), look, positions, colours);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  const grass = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { vertexColors: true, side: THREE.DoubleSide }));
  grass.name = "grass";
  group.add(grass);
}

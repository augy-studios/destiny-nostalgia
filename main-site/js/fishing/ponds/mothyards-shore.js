// Fishing: the ground at the Mothyards (see ponds/mothyards.js): the smooth brown sandstone
// you stand on, the left bank where the planes lie, ledges of layered rock along the water,
// and bushy yellow-green shrubs like small pines.

import { cardGeometry, dressStone, slabGeometry } from "../scene-banks.js";
import { blend, inkOf } from "../scene-cave.js";
import { bankTopAt } from "../scene-meadow.js";
import { drawLine, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt, stepBetween } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { SUN_WAY } from "./mothyards-planes.js";

// The rock you stand on (see scene-meadow.js).
export const BANK = { top: 0.14, innerZ: -2.75, outerZ: -4.62, sideTop: 0.42, sideStartX: 5.4, endX: 19 };

// Metres that one copy of the rock's picture covers.
const ROCK_TILE = 3.4;

// How high (metres) the worn slabs of the rock underfoot stand at a place: broad curved
// steps, each with a rounded lip.
function slabStepAt(tile, x, z) {
  const across = noiseAt(tile, x * 5 + 20, z * 7 + 170) * 3.4 + z * 0.42 + x * 0.05;
  const step = across - Math.floor(across);
  return 0.095 * smoothStep(0, 0.1, step) * (1 - smoothStep(0.2, 1, step));
}

// The edge of the left bank: how far out it is ([z, x], nearest last).
const SHORE = [[-66, 3.5], [-58, 1.2], [-50, -1.2], [-44, -1.0], [-38, -2.4], [-32, -4.9], [-27, -5.6], [-22, -5.3], [-18, -6.9], [-14, -8.7], [-10, -10.6], [-6, -12.6], [-3, -14.5]];

// How far (metres) the edge of the rock underfoot runs in and out at a place along it, less
// where the line goes out.
function edgeShiftAt(tile, x) {
  const aside = 0.55 + 0.45 * smoothStep(3, 7, Math.abs(x));
  return ((noiseAt(tile, x * 13 + 60, 140) - 0.5) * 0.7 + (noiseAt(tile, x * 41 + 20, 90) - 0.5) * 0.3) * aside;
}

// The colour of the haze over far things, and how far off (metres) it starts.
const HAZE = [192, 201, 200];
const HAZE_START = 20;

/* ------------------------------------------------------------------ */
/* Heights                                                              */
/* ------------------------------------------------------------------ */

// How far a place is inside the left bank, in metres; under 0 over the water.
function insideShore(tile, x, z) {
  const coves = (noiseAt(tile, z * 11 + 40, 70) - 0.5) * 2.4 + (noiseAt(tile, z * 34 + 90, 20) - 0.5) * 0.7;
  return stepBetween(SHORE, z) + coves - x;
}

// How high the left bank is at a place: a ledge at the water, then ground that climbs
// slowly inland and further off.
export function leftBankAt(tile, x, z) {
  const inside = insideShore(tile, x, z);
  const ledge = 0.62 * smoothStep(0, 0.35, inside) + 0.3 * smoothStep(1.4, 2.0, inside);
  const climb = 0.034 * Math.max(0, inside) + 0.052 * Math.max(0, -z - 24) * smoothStep(0.5, 7, inside);
  const lumps = (noiseAt(tile, x * 6 + 60, z * 6 + 10) - 0.5) * 0.7 * smoothStep(1, 5, inside);
  return WATER_LEVEL - 0.35 * smoothStep(0.1, -0.6, inside) - 0.05 + ledge + climb + lumps;
}

// Whether a place is on the left bank.
export function isOnLeftBank(tile, x, z) {
  return insideShore(tile, x, z) > -0.5;
}

/* ------------------------------------------------------------------ */
/* Rock                                                                 */
/* ------------------------------------------------------------------ */

// A square of weathered sandstone in light grey that tiles: soft hollows, grit and pits,
// thin curving cracks with a lit lip, and dark lichen.
function paintSandstone(random, tile, size) {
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
      const hollows = noiseAt(tile, across * 2 + 20, down * 2 + 60) - noiseAt(tile, across * 2 + 26, down * 2 + 55);
      const lumps = noiseAt(tile, across * 5 + 90, down * 5) - noiseAt(tile, across * 5 + 95, down * 5 - 4);
      const grit = noiseAt(tile, across * 13 + 30, down * 13 + 70) - 0.5;
      const lichen = smoothStep(0.6, 0.74, noiseAt(tile, across * 3 + 150, down * 3 + 30) * 0.6 + noiseAt(tile, across * 9, down * 9 + 120) * 0.4);
      // Fine grains, and dark pits here and there.
      const grain = random() - 0.5;
      const pits = smoothStep(0.7, 0.82, noiseAt(tile, across * 19 + 70, down * 19 + 10));
      const level = 0.7 + hollows * 0.4 + lumps * 0.2 + grit * 0.16 + grain * 0.12 - 0.12 * lichen - 0.1 * pits;
      const spot = (row * size + column) * 4;
      image.data[spot] = 255 * level;
      image.data[spot + 1] = 255 * level;
      image.data[spot + 2] = 255 * level * (1 - 0.04 * lichen);
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  const scale = size / 100;
  for (let crack = 0; crack < 6; crack += 1) {
    const line = [[random() * 100, random() * 100]];
    let turn = random() * 6.283;
    const steps = 12 + Math.floor(random() * 22);
    for (let step = 0; step < steps; step += 1) {
      turn += (random() - 0.5) * 0.7;
      const last = line[line.length - 1];
      line.push([last[0] + Math.cos(turn) * 1.8, last[1] + Math.sin(turn) * 1.8]);
    }
    // Drawn again a tile away each way, so that it goes on over the edges.
    for (let copy = 0; copy < 9; copy += 1) {
      pen.setTransform(scale, 0, 0, scale, ((copy % 3) - 1) * size, (Math.floor(copy / 3) - 1) * size);
      drawLine(pen, line, 0.36, "rgba(40, 34, 32, 0.34)");
      pen.translate(0.24, 0.3);
      drawLine(pen, line, 0.2, "rgba(255, 250, 240, 0.16)");
    }
  }
  return canvas;
}

// The rock underfoot, from one end of the bank to the other: warm where the sun lies on it,
// darker with grit in its hollows, grey-green and wet at the water.
function footingGeometry(THREE, tile, quality) {
  const columns = countFor(quality, 260, 170, 90);
  const lines = countFor(quality, 84, 60, 40);
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  // How high it is, with its broad swells.
  function heightAt(x, z) {
    const aside = smoothStep(4.6, 8, Math.abs(x));
    const swell = (noiseAt(tile, x * 9 + 200, z * 9 + 30) - 0.5) * (0.07 + 0.34 * aside);
    // Its edge is worn round, so it falls away slowly at first.
    const out = z + edgeShiftAt(tile, x) * smoothStep(-3.7, -4.5, z);
    return bankTopAt(BANK, x, out) + (swell + slabStepAt(tile, x, z)) * smoothStep(1.4, 0, z) - 0.11 * smoothStep(-3.9, -4.6, out);
  }
  for (let row = 0; row <= lines; row += 1) {
    const z = 1.4 - (6.42 * row) / lines;
    for (let column = 0; column <= columns; column += 1) {
      const x = -BANK.endX + (2 * BANK.endX * column) / columns;
      const height = heightAt(x, z);
      positions.push(x, height, z);
      places.push(x / ROCK_TILE, z / ROCK_TILE);
      const slopeAcross = (heightAt(x - 0.12, z) - heightAt(x + 0.12, z)) / 0.24;
      const slopeOut = (heightAt(x, z - 0.12) - heightAt(x, z + 0.12)) / 0.24;
      const long = Math.hypot(slopeAcross, 1, slopeOut);
      const facing = (slopeAcross * SUN_WAY[0] + SUN_WAY[1] + slopeOut * SUN_WAY[2]) / long;
      const light = 0.52 + 0.72 * Math.max(0, facing);
      const grit = noiseAt(tile, x * 12 + 40, z * 15 + 80);
      const soil = smoothStep(0.52, 0.7, grit) * smoothStep(-4.3, -3.6, z);
      const wet = smoothStep(0.06, -0.14, height);
      // Dark dirt lies along the foot of each slab.
      const gap = 1 - smoothStep(0, 0.034, slabStepAt(tile, x, z));
      let colour = blend([176, 136, 106], [140, 112, 90], noiseAt(tile, x * 7 + 40, z * 9 + 60));
      colour = blend(colour, [112, 90, 72], soil * 0.6);
      colour = blend(colour, [122, 116, 74], 0.4 * smoothStep(0.6, 0.76, noiseAt(tile, x * 17 + 130, z * 19)));
      colour = blend(colour, [74, 58, 46], gap * 0.85);
      colour = blend(colour, [66, 72, 68], wet * 0.8);
      const shown = new THREE.Color(Math.min(1, (colour[0] / 255) * light * 1.45), Math.min(1, (colour[1] / 255) * light * 1.45), Math.min(1, (colour[2] / 255) * light * 1.45)).convertSRGBToLinear();
      colours.push(shown.r, shown.g, shown.b);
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
  return geometry;
}

// The left bank as one shape, finest at the water: bare rock at its edge, then brown earth
// and dry grass that pale with the distance.
function leftBankGeometry(THREE, tile, quality) {
  const rows = countFor(quality, 110, 76, 46);
  const columns = countFor(quality, 66, 46, 28);
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    const z = -3 - 65 * Math.pow(row / rows, 1.15);
    for (let column = 0; column <= columns; column += 1) {
      const share = column / columns;
      const inside = -0.6 + 1.6 * share + 88 * share * share * share;
      const x = stepBetween(SHORE, z) + (noiseAt(tile, z * 11 + 40, 70) - 0.5) * 2.4 + (noiseAt(tile, z * 34 + 90, 20) - 0.5) * 0.7 - inside;
      const height = leftBankAt(tile, x, z);
      positions.push(x, height, z);
      places.push(x / 4.6, z / 4.6);
      const slopeAcross = (leftBankAt(tile, x - 0.3, z) - leftBankAt(tile, x + 0.3, z)) / 0.6;
      const slopeOut = (leftBankAt(tile, x, z - 0.3) - leftBankAt(tile, x, z + 0.3)) / 0.6;
      const long = Math.hypot(slopeAcross, 1, slopeOut);
      const light = 0.46 + 0.86 * Math.max(0, (slopeAcross * SUN_WAY[0] + SUN_WAY[1] + slopeOut * SUN_WAY[2]) / long);
      const patch = noiseAt(tile, x * 5 + 20, z * 5 + 90) * 0.6 + noiseAt(tile, x * 19, z * 19 + 50) * 0.4;
      let colour = blend([158, 122, 92], [136, 124, 82], smoothStep(0.46, 0.66, patch));
      colour = blend(colour, [184, 142, 108], 0.8 * smoothStep(0.44, 0.3, patch));
      colour = blend(colour, [168, 122, 90], smoothStep(2.4, 0.5, inside));
      colour = blend(colour, [58, 66, 68], smoothStep(0.12, -0.16, height));
      const haze = 0.78 * smoothStep(HAZE_START, HAZE_START + 62, Math.hypot(x, z));
      colour = blend([colour[0] * light, colour[1] * light, colour[2] * light], HAZE, haze);
      const shown = new THREE.Color(Math.min(1, (colour[0] / 255) * 1.26), Math.min(1, (colour[1] / 255) * 1.26), Math.min(1, (colour[2] / 255) * 1.26)).convertSRGBToLinear();
      colours.push(shown.r, shown.g, shown.b);
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const above = corner - columns - 1;
        indices.push(above - 1, corner, above, above - 1, corner - 1, corner);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Draws a shape's colours toward the haze, by how far off it stands.
function fadeByDistance(THREE, geometry, most) {
  const haze = new THREE.Color(HAZE[0] / 255, HAZE[1] / 255, HAZE[2] / 255).convertSRGBToLinear();
  const position = geometry.getAttribute("position");
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < position.count; index += 1) {
    const share = most * smoothStep(HAZE_START, HAZE_START + 62, Math.hypot(position.getX(index), position.getZ(index)));
    colours.setXYZ(index, colours.getX(index) + (haze.r - colours.getX(index)) * share, colours.getY(index) + (haze.g - colours.getY(index)) * share, colours.getZ(index) + (haze.b - colours.getZ(index)) * share);
  }
  return geometry;
}

// One flat slab of rock with a ragged outline: `half` metres to each side, `top` high.
function raggedSlab(THREE, random, x, z, half, top, thick) {
  const points = [];
  const corners = 12;
  const long = 0.75 + random() * 0.6;
  for (let corner = 0; corner < corners; corner += 1) {
    // Anticlockwise from above, so that its faces look outward.
    const turn = -(corner / corners) * Math.PI * 2;
    const reach = half * (0.72 + random() * 0.42);
    points.push([x + Math.cos(turn) * reach * long, z + (Math.sin(turn) * reach) / long]);
  }
  return slabGeometry(THREE, points, top, thick);
}

// Ledges: heaps of flat slabs, each layer set in or out from the one under it.
// [x, z, how far it reaches, how many layers] each; the left bank's stand on it.
const LEFT_LEDGES = [
  [-12.2, -8.2, 1.7, 3], [-10.4, -11.4, 1.5, 3], [-9.2, -14.2, 1.6, 4], [-7.4, -17.4, 1.5, 3], [-6.2, -20.2, 1.4, 3], [-6.0, -25.6, 1.6, 4], [-6.6, -28.4, 1.9, 4], [-5.4, -32.6, 1.9, 4],
  [-3.6, -37.4, 1.7, 4], [-2.2, -43.6, 2.0, 5], [-1.8, -48.6, 2.2, 5], [0.2, -55, 2.6, 5], [-20.5, -17.6, 2.0, 4], [-24.5, -20.5, 2.6, 5], [-27.8, -25.6, 2.3, 4], [-20.4, -31.6, 2.0, 3],
  [-23, -40, 2.8, 5], [-31, -44, 3.0, 5], [-15.6, -53, 2.6, 5], [-40, -30, 3.2, 5], [-18.4, -13.2, 1.5, 3], [-29.4, -15.4, 2.2, 4],
];
const RIGHT_LEDGES = [[9.4, -5.4, 1.5, 3], [11.4, -6.8, 1.9, 4], [14.4, -8.2, 2.3, 5], [18, -9.8, 2.8, 6], [22.5, -11, 3.4, 7], [27, -14, 3.8, 8]];

// All the ledges, as one list of dressed shapes.
function ledgeShapes(THREE, random, tile) {
  const shapes = [];
  const look = { stone: "#bc9476", moss: "#8c8454", mossy: 0.26, bright: 1.3, tile: 2.6, sunWay: SUN_WAY };
  for (const ledge of LEFT_LEDGES.concat(RIGHT_LEDGES)) {
    const [x, z, half, layers] = ledge;
    let floor = WATER_LEVEL - 0.12;
    if (x < 0) {
      floor = leftBankAt(tile, x, z) - 0.24;
    }
    for (let layer = 0; layer < layers; layer += 1) {
      const thick = 0.16 + random() * 0.2;
      const reach = half * (1.05 - (0.5 * layer) / layers + (random() - 0.5) * 0.36);
      floor += thick;
      const shape = raggedSlab(THREE, random, x + (random() - 0.5) * half * 0.6, z + (random() - 0.5) * half * 0.4, reach, floor, thick * 1.5);
      shapes.push(fadeByDistance(THREE, dressStone(THREE, shape, look), 0.7));
    }
  }
  return shapes;
}

// A smooth rounded hump of sandstone, `size` metres along each way.
function humpGeometry(THREE, random, tile, detail, place, size) {
  const geometry = new THREE.IcosahedronGeometry(0.5, detail);
  const position = geometry.getAttribute("position");
  const start = random() * 200;
  for (let index = 0; index < position.count; index += 1) {
    const way = [position.getX(index), position.getY(index), position.getZ(index)];
    const reach = 0.82 + 0.36 * noiseAt(tile, way[0] * 46 + start, way[2] * 46 + way[1] * 30 + start);
    // Rounded over the top, steep at the sides.
    const high = Math.sign(way[1]) * Math.pow(Math.abs(way[1]) * 2, 0.72) * 0.5;
    position.setXYZ(index, place[0] + way[0] * reach * size[0], place[1] + high * reach * size[1], place[2] + way[2] * reach * size[2]);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Loose stones on the rock you stand on, most of them along its edge.
function looseStones(THREE, random, tile, count, look) {
  const shapes = [];
  for (let stone = 0; stone < count; stone += 1) {
    const x = (random() * 2 - 1) * 9;
    let z = -4.2 - random() * 0.75;
    let size = 0.1 + random() * random() * 0.42;
    if (stone % 3 === 0) {
      z = -1 - random() * 3.2;
      size = 0.03 + random() * random() * 0.12;
    }
    const out = z + edgeShiftAt(tile, x) * smoothStep(-3.7, -4.5, z);
    const floor = bankTopAt(BANK, x, out) - 0.11 * smoothStep(-3.9, -4.6, out);
    shapes.push(dressStone(THREE, humpGeometry(THREE, random, tile, 2, [x, floor + size * 0.06, z], [size * (1 + random()), size * (0.3 + random() * 0.24), size * (0.8 + random() * 0.5)]), look));
  }
  return shapes;
}

// Rubble by the planes: crates and torn plates, half sunk in the ground.
function rubbleShapes(THREE, random, tile) {
  const shapes = [];
  for (const spot of [[-10.4, -17.8], [-12.8, -18.6], [-17.4, -18.4], [-19.4, -20.2], [-8.6, -24.8], [-22.4, -24.4], [-12, -40], [-8, -38.6], [-14.5, -41.6], [-5.8, -36.6], [-18, -44], [-26, -31], [-30, -38]]) {
    for (let piece = 0; piece < 3; piece += 1) {
      const x = spot[0] + (random() - 0.5) * 2.4;
      const z = spot[1] + (random() - 0.5) * 1.8;
      const box = new THREE.BoxGeometry(0.3 + random() * 0.9, 0.12 + random() * 0.5, 0.3 + random() * 0.6);
      box.rotateZ((random() - 0.5) * 0.6);
      box.rotateY(random() * 3);
      box.translate(x, leftBankAt(tile, x, z) + 0.12, z);
      let paint = "#9c6a58";
      if (random() < 0.4) {
        paint = "#8c8078";
      }
      shapes.push(fadeByDistance(THREE, dressStone(THREE, box, { stone: paint, moss: paint, mossy: 0, bright: 1.2, tile: 5, sunWay: SUN_WAY }), 0.7));
    }
  }
  return shapes;
}

/* ------------------------------------------------------------------ */
/* Shrubs                                                               */
/* ------------------------------------------------------------------ */

// One bottle brush of short needles along a stem from `from` to `to`, lit from the right.
function paintNeedles(pen, random, from, to, reach, light) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  for (let along = 0; along < long; along += 0.55) {
    const share = along / long;
    // Short at the tip, where the needles close up.
    const needle = reach * (0.6 + 0.5 * random()) * (1 - 0.62 * share * share);
    for (const side of [-1, 1]) {
      const forward = 0.75 + random() * 0.5;
      const tip = [from[0] + way[0] * (along + needle * forward) - way[1] * side * needle * 0.7, from[1] + way[1] * (along + needle * forward) + way[0] * side * needle * 0.7];
      const lit = light * (0.62 + 0.5 * share + 0.22 * random()) * (1 + 0.16 * side * Math.sign(-way[1]));
      const colour = blend([38, 40, 26], [140, 126, 74], Math.min(1, Math.max(0, lit)));
      drawLine(pen, [[from[0] + way[0] * along, from[1] + way[1] * along], tip], 0.42, inkOf(colour, 0.95));
    }
  }
}

// Three shrubs side by side for the cards: many stems from one foot, each a tapering brush
// of needles with smaller ones growing from it.
function paintShrubs(random, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * 3;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  for (let kind = 0; kind < 3; kind += 1) {
    pen.setTransform(size / 100, 0, 0, size / 100, kind * size, 0);
    const stems = [];
    for (let stem = 0; stem < 17; stem += 1) {
      const aside = (random() + random() - 1) * (0.8 + kind * 0.12);
      stems.push({ aside, tall: (62 + random() * 30) * (1 - 0.42 * Math.abs(aside)), front: random() });
    }
    stems.sort((first, second) => {
      return first.front - second.front;
    });
    for (const stem of stems) {
      const from = [50 + stem.aside * 14, 100];
      const to = [50 + stem.aside * 44, 100 - stem.tall];
      const light = 0.24 + 0.62 * stem.front + 0.16 * stem.aside;
      drawLine(pen, [from, to], 0.9, "rgb(70, 54, 40)");
      for (let twig = 0; twig < 7; twig += 1) {
        const share = 0.16 + 0.11 * twig + random() * 0.06;
        const start = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
        let side = 1;
        if (random() < 0.5) {
          side = -1;
        }
        const long = 9 + random() * 11;
        paintNeedles(pen, random, start, [Math.min(97, Math.max(3, start[0] + side * long * 0.62)), start[1] - long * 0.86], 2.6, light * (0.8 + 0.3 * share));
      }
      paintNeedles(pen, random, [from[0] + (to[0] - from[0]) * 0.22, from[1] + (to[1] - from[1]) * 0.22], to, 3.3, light);
    }
  }
  return canvas;
}

// Where shrubs grow near the player: [x, z, how tall]. None stands where the line goes out
// or a fish lands.
const NEAR_SHRUBS = [
  [-4.5, -4.3, 0.46], [4.2, -4.3, 0.36], [-5.7, -4.2, 0.95], [-6.7, -3.9, 1.35], [-7.9, -4.1, 1.6], [-9.2, -3.8, 1.5], [-10.8, -4.0, 1.8], [-6.2, -3.0, 0.7], [-8.4, -2.7, 0.9], [-12.8, -4.0, 1.7],
  [6.3, -4.25, 0.7], [7.3, -3.9, 1.1], [10.4, -3.6, 1.3], [12.6, -4.1, 1.5], [6.7, -2.5, 0.5], [15, -4.0, 1.6],
];

// Those on the left bank.
const FAR_SHRUBS = [
  [-11.6, -10.4, 1.2], [-13.6, -11.8, 1.5], [-9.6, -16, 1.2], [-8.8, -18.8, 0.9], [-16.8, -15.4, 1.5], [-7.0, -23.8, 1.0], [-7.4, -30.2, 1.6], [-9.8, -31.4, 1.3], [-22.8, -17.2, 1.7],
  [-19.6, -28, 1.6], [-25.6, -28.6, 2], [-4.8, -36, 1.7], [-6.4, -47.8, 2.1], [-12.4, -36.2, 1.5], [-28.6, -33, 2.2], [-20.6, -47, 2.6], [-33.6, -40.6, 2.8], [-1.8, -52.4, 2.4],
  [-9, -57, 3.2], [-24.6, -55, 3.4], [-38.4, -46, 3.2], [-16.8, -34.8, 1.2], [-34, -24, 2.2], [-4.2, -58.6, 3],
];

// All the shrubs: crossed cards, several to each.
function addShrubs(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const copies = countFor(quality, 5, 4, 3);
  const clumps = [];
  for (const shrub of NEAR_SHRUBS.concat(FAR_SHRUBS)) {
    const [x, z, tall] = shrub;
    for (let copy = 0; copy < copies; copy += 1) {
      const clump = { x: x + (random() - 0.5) * tall * 0.7, z: z + (copy / copies - 0.5) * 0.4, half: tall * (0.5 + random() * 0.16), tall: tall * (0.72 + random() * 0.4), kind: Math.floor(random() * 3), tone: 0.7 + random() * 0.4 };
      if (z < -5) {
        clump.y = leftBankAt(tile, clump.x, clump.z) - 0.06;
      } else {
        clump.y = bankTopAt(BANK, clump.x, clump.z) - 0.05;
      }
      clumps.push(clump);
    }
  }
  const map = textureFrom(THREE, paintShrubs(random, countFor(quality, 768, 512, 320)), false, countFor(quality, 4, 2, 1));
  const geometry = fadeByDistance(THREE, cardGeometry(THREE, random, clumps, 3), 0.5);
  const shrubs = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0.05, { map, vertexColors: true, alphaTest: 0.32, side: THREE.DoubleSide }));
  shrubs.name = "shrubs";
  group.add(shrubs);
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Lays the ground, the rocks and the shrubs. Returns the materials that rain darkens.
export function addShore(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const map = textureFrom(THREE, paintSandstone(random, tile, countFor(quality, 1024, 768, 512)), true, countFor(quality, 8, 4, 2));
  const near = makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true });
  const far = makeShownMaterial(THREE, settings, day, 0.2, { map, vertexColors: true, side: THREE.DoubleSide });
  const footing = new THREE.Mesh(footingGeometry(THREE, tile, quality), near);
  footing.name = "footing";
  group.add(footing);
  const detail = countFor(quality, 12, 9, 6);
  const humpLook = { stone: "#c4946e", moss: "#8c7c4a", mossy: 0.12, bright: 1.4, tile: ROCK_TILE, sunWay: SUN_WAY };
  const humps = [];
  for (const hump of [[[8.6, 0.02, -4.3], [4.2, 1.5, 1.9]], [[11.6, 0.1, -4.0], [5.4, 2.3, 2.6]], [[15.6, 0.1, -3.6], [6, 3, 3.4]], [[-8.4, 0.0, -4.5], [4.4, 1.0, 1.7]], [[-13, 0.1, -4.2], [6.4, 1.8, 2.8]], [[-17, 0.1, -3.8], [6, 2.6, 3.4]]]) {
    humps.push(dressStone(THREE, humpGeometry(THREE, random, tile, detail, hump[0], hump[1]), humpLook));
  }
  humps.push(...looseStones(THREE, random, tile, countFor(quality, 80, 60, 40), humpLook));
  const rocks = new THREE.Mesh(joinGeometries(THREE, humps), near);
  rocks.name = "rocks";
  group.add(rocks);
  const bank = new THREE.Mesh(joinGeometries(THREE, [leftBankGeometry(THREE, tile, quality)].concat(ledgeShapes(THREE, random, tile), rubbleShapes(THREE, random, tile))), far);
  bank.name = "left bank";
  group.add(bank);
  addShrubs(THREE, context, day, tile);
  return [near, far];
}

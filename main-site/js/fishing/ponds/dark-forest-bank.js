// Fishing: the bank underfoot in the Dark Forest (see ponds/dark-forest.js): black peat and
// flattened sedge, flat dark boulders, bulb reeds and thorny dead branches at both sides,
// and the black rocks that hang in the air over the marsh.

import { cardGeometry } from "../scene-banks.js";
import { makeCragTile } from "../scene-cave.js";
import { addBankGround, addBladeGrass, bankTopAt } from "../scene-meadow.js";
import { fillShape, makeShownMaterial, openPicture, paintSoftly, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { colourOver, growBranch } from "./dark-forest-trees.js";

// The pale wet line that the water leaves on stone.
const PALE_LINE = [0.03, 0.08, 0.12];

// The bank you stand on (see scene-meadow.js).
export const BANK = { top: 0.14, innerZ: -2.75, outerZ: -4.72, sideTop: 0.5, sideStartX: 7.0, endX: 19 };
// The ground's colours, as shares: under the sedge, and bare peat.
const GROUND_LOOK = { grassy: [0.0045, 0.013, 0.02], bare: [0.0085, 0.025, 0.037], lumpScale: 4, lumpStrength: 0.7 };

// The rocks that hang in the air: slabs and wedges with flat tops and pointed undersides.
// Where, how large, how far each bobs and when.
const FLOATING_ROCKS = [
  { place: [11.6, 5.3, -25], size: [2.1, 1.5, 1.2], bob: 0.14, start: 0 },
  { place: [14.4, 4.3, -26.5], size: [0.8, 1.3, 0.7], bob: 0.2, start: 2 },
  { place: [10.4, 7.1, -29], size: [0.6, 0.5, 0.5], bob: 0.24, start: 4 },
  { place: [17.2, 6.9, -28], size: [1.4, 0.8, 1.0], bob: 0.16, start: 1 },
  { place: [12.2, 7.9, -30], size: [0.34, 0.36, 0.3], bob: 0.26, start: 3 },
];

/* ------------------------------------------------------------------ */
/* Stone                                                                */
/* ------------------------------------------------------------------ */

// A square of broken stone in light grey: flat faces, chips and dark cracks. It tiles.
function paintBrokenStone(random, tile) {
  const crags = makeCragTile(random);
  const size = Math.sqrt(crags.length);
  return paintSoftly({ left: 0, top: 0, right: size, bottom: size }, 1, (across, down) => {
    const crag = crags[Math.floor(down) * size + Math.floor(across)];
    const grain = noiseAt(tile, across * 1.5, down * 1.5 + 40) - 0.5;
    const tone = 255 * Math.min(1, Math.max(0.12, 0.62 + (crag - 0.5) * 0.72 + grain * 0.3));
    return [tone, tone * 0.98, tone * 0.96, 255];
  });
}

// A rock split along `faces` flat planes with worn edges between them, `size` metres across,
// around `place`. `look` holds its colours in shade and in light, `shade` and `lit` (shares),
// the way to the light, `sunWay`, how large its picture is, `tile` (metres), whether it `hangs`
// in the air, with a flat top and a pointed underside, and whether it `stands` in water, which
// leaves a pale wet line round it.
function brokenRock(THREE, random, tile, detail, place, size, look) {
  const { faces, shade, lit, sunWay, hangs, stands } = look;
  // Each plane: the way it faces, and how far out it is.
  let tilt = 0.24;
  if (hangs) {
    tilt = 0.9;
  }
  const planes = [[tilt * (random() - 0.5), 1, tilt * (random() - 0.2), 0.3]];
  for (let face = 0; face < faces; face += 1) {
    const turn = ((face + random() * 0.9) / faces) * 6.283 * 2;
    let up = random() * 1.5 - 0.5;
    if (hangs) {
      up = 0.5 - random() * 1.5;
    }
    const flat = Math.sqrt(Math.max(0.05, 1 - Math.min(1, up * up)));
    const long = Math.hypot(up, flat);
    planes.push([(Math.cos(turn) * flat) / long, up / long, (Math.sin(turn) * flat) / long, 0.27 + random() * 0.24]);
  }
  const start = random() * 200;
  // How far out the rock goes along a `way` from its middle.
  function reachAlong(way) {
    let near = Math.pow(1 / 0.56, 12);
    for (const plane of planes) {
      const facing = (way[0] * plane[0] + way[1] * plane[1] + way[2] * plane[2]) / plane[3];
      if (facing > 0) {
        near += Math.pow(facing, 12);
      }
    }
    const chips = noiseAt(tile, way[0] * 90 + start, way[1] * 90 + way[2] * 70 + start) - 0.5;
    return Math.pow(near, -1 / 12) * (1 + chips * 0.16);
  }
  // Where the rock's skin is along a way.
  function skinAt(way) {
    const reach = reachAlong(way);
    return [way[0] * reach * size[0], way[1] * reach * size[1], way[2] * reach * size[2]];
  }
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  const places = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    const way = [position.getX(index), position.getY(index), position.getZ(index)];
    const here = skinAt(way);
    // The way it faces, from the skin a little to two sides.
    let aside = [-way[2], 0, way[0]];
    if (Math.abs(way[1]) > 0.9) {
      aside = [0, way[2], -way[1]];
    }
    const over = [way[1] * aside[2] - way[2] * aside[1], way[2] * aside[0] - way[0] * aside[2], way[0] * aside[1] - way[1] * aside[0]];
    const one = skinAt([way[0] + aside[0] * 0.05, way[1] + aside[1] * 0.05, way[2] + aside[2] * 0.05]);
    const other = skinAt([way[0] + over[0] * 0.05, way[1] + over[1] * 0.05, way[2] + over[2] * 0.05]);
    const first = [one[0] - here[0], one[1] - here[1], one[2] - here[2]];
    const second = [other[0] - here[0], other[1] - here[1], other[2] - here[2]];
    let facing = [first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]];
    const long = Math.max(0.000001, Math.hypot(facing[0], facing[1], facing[2])) * Math.sign(facing[0] * way[0] + facing[1] * way[1] + facing[2] * way[2]);
    facing = [facing[0] / long, facing[1] / long, facing[2] / long];
    const light = Math.min(1, Math.max(0, 0.18 + 0.82 * (facing[0] * sunWay[0] + facing[1] * sunWay[1] + facing[2] * sunWay[2])));
    const height = here[1] + place[1];
    let wet = 0;
    if (stands) {
      // Dark where the water has washed it, with a pale line along the water itself.
      wet = smoothStep(WATER_LEVEL + 0.075, WATER_LEVEL + 0.05, height + (noiseAt(tile, here[0] * 40, here[2] * 40) - 0.5) * 0.05);
    }
    for (let channel = 0; channel < 3; channel += 1) {
      const tone = shade[channel] + (lit[channel] - shade[channel]) * light;
      colours[index * 3 + channel] = tone + (PALE_LINE[channel] - tone) * wet;
    }
    position.setXYZ(index, here[0] + place[0], here[1] + place[1], here[2] + place[2]);
  }
  // Its picture is laid on from three sides, each triangle from the one it faces most.
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal");
  for (let index = 0; index < position.count; index += 1) {
    const sides = [Math.abs(normal.getX(index)), Math.abs(normal.getY(index)), Math.abs(normal.getZ(index))];
    let across = position.getX(index);
    let along = position.getY(index);
    if (sides[1] >= sides[0] && sides[1] >= sides[2]) {
      along = position.getZ(index);
    } else if (sides[0] > sides[2]) {
      across = position.getZ(index);
    }
    places[index * 2] = across / look.tile;
    places[index * 2 + 1] = along / look.tile;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Reeds and branches                                                   */
/* ------------------------------------------------------------------ */

// Gives every corner of a shape one colour, darker toward the ground at `foot`.
function colourShape(THREE, geometry, colour, foot, tall) {
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const share = 0.35 + 0.65 * smoothStep(0, tall, position.getY(index) - foot);
    for (let channel = 0; channel < 3; channel += 1) {
      colours[index * 3 + channel] = colour[channel] * share;
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// A thin round rod through `points`, `wide` thick at its start and thin at its end.
function rodGeometry(THREE, points, wide, sides) {
  const places = [];
  for (const point of points) {
    places.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const curve = new THREE.CatmullRomCurve3(places);
  const pieces = (points.length - 1) * 2;
  const geometry = new THREE.TubeGeometry(curve, pieces, wide / 2, sides, false);
  // Thinned toward its end.
  const position = geometry.getAttribute("position");
  const middle = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    const share = Math.floor(index / (sides + 1)) / pieces;
    curve.getPointAt(Math.min(1, share), middle);
    const thin = 1 - 0.8 * share;
    position.setXYZ(index, middle.x + (position.getX(index) - middle.x) * thin, middle.y + (position.getY(index) - middle.y) * thin, middle.z + (position.getZ(index) - middle.z) * thin);
  }
  return geometry;
}

// One bulb reed: a bent stalk with an egg-shaped head that is pale where it faces the sky.
function pushBulbReed(THREE, random, pieces, x, z, foot, tall) {
  const lean = (random() - 0.5) * 0.3 * tall;
  const turn = (random() - 0.5) * 0.3 * tall;
  const top = [x + lean, foot + tall, z + turn];
  const stalk = rodGeometry(THREE, [[x, foot - 0.05, z], [x + lean * 0.25, foot + tall * 0.5, z + turn * 0.25], top], 0.016, 4);
  pieces.push(colourShape(THREE, stalk, [0.008, 0.024, 0.044], foot, tall));
  const size = 0.012 + random() * 0.015;
  const head = new THREE.SphereGeometry(size, 7, 5);
  const position = head.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const high = position.getY(index) / size;
    const facing = high * 0.6 - (position.getX(index) / size) * 0.35 + (position.getZ(index) / size) * 0.3;
    const shine = smoothStep(0.56, 0.84, facing);
    const body = 0.55 + 0.45 * smoothStep(-1, 0.4, high);
    colours[index * 3] = (0.05 + 0.45 * shine) * body;
    colours[index * 3 + 1] = (0.115 + 0.5 * shine) * body;
    colours[index * 3 + 2] = (0.215 + 0.6 * shine) * body;
    // Longer than wide, and narrow at the stalk.
    const narrow = 0.62 + 0.38 * smoothStep(-1, 0.2, high);
    position.setXYZ(index, top[0] + position.getX(index) * narrow, top[1] + position.getY(index) * 1.65 + size, top[2] + position.getZ(index) * narrow);
  }
  head.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  pieces.push(head);
}

// Grows a thorny dead branch in the air from `from` along `way` ([x, y, z], about 1 long),
// `long` metres, and smaller ones from it, `depth` times over.
function pushDeadBranch(THREE, random, pieces, from, way, long, wide, depth) {
  const points = [from];
  let spot = from;
  let along = way;
  const steps = 4;
  for (let step = 1; step <= steps; step += 1) {
    along = [along[0] + (random() - 0.5) * 0.75, along[1] + (random() - 0.4) * 0.55, along[2] + (random() - 0.5) * 0.5];
    const reach = Math.max(0.1, Math.hypot(along[0], along[1], along[2]));
    along = [along[0] / reach, along[1] / reach, along[2] / reach];
    const piece = (long / steps) * (0.7 + random() * 0.6);
    spot = [spot[0] + along[0] * piece, spot[1] + along[1] * piece, spot[2] + along[2] * piece];
    points.push(spot);
    if (depth > 0) {
      const aside = [along[0] + (random() - 0.5) * 1.7, along[1] + (random() - 0.25) * 1.5, along[2] + (random() - 0.5) * 1.1];
      pushDeadBranch(THREE, random, pieces, spot, aside, long * (0.34 + random() * 0.24), wide * (0.62 - step * 0.07), depth - 1);
    }
  }
  let sides = 5;
  if (depth === 0) {
    sides = 3;
  }
  pieces.push(colourShape(THREE, rodGeometry(THREE, points, wide, sides), [0.005, 0.016, 0.027], WATER_LEVEL, 0.9));
}

/* ------------------------------------------------------------------ */
/* Everything on the bank                                               */
/* ------------------------------------------------------------------ */

// How much sedge grows at a place, 0 to 1: least where fish are landed.
function sedgeShareAt(tile, x, z) {
  const patch = noiseAt(tile, x * 9 + 40, z * 13 + 80);
  const aside = smoothStep(2.6, 5.6, Math.abs(x));
  return smoothStep(0.46, 0.6, patch + 0.2 * aside) * (1 - 0.35 * smoothStep(-3.2, -4.0, z) * (1 - aside));
}

// Lays the peat and grows the sedge and the odd yellow-green tufts on it.
function addGround(THREE, context, day, tile) {
  addBankGround(THREE, context, day, tile, BANK, GROUND_LOOK);
  addBladeGrass(THREE, context, day, BANK, {
    foot: [0.001, 0.0035, 0.006], tip: [0.0075, 0.025, 0.036], tufts: [4500, 1900, 700],
    shareAt(x, z) {
      return sedgeShareAt(tile, x, z);
    },
  });
  addBladeGrass(THREE, context, day, BANK, {
    foot: [0.004, 0.01, 0.009], tip: [0.05, 0.08, 0.04], tufts: [1500, 700, 320],
    shareAt(x, z) {
      return smoothStep(0.52, 0.66, noiseAt(tile, x * 7 + 150, z * 11 + 10)) * smoothStep(0.8, 3.4, Math.abs(x));
    },
  });
}

// The boulders: a flat one by the right foot, more at both ends of the bank, and a few in
// the shallows. Returns their material, which is darker in the wet.
function addBoulders(THREE, context, day, tile, stoneMap) {
  const { group, settings, random, quality } = context;
  const detail = countFor(quality, 7, 4, 2);
  const look = { faces: 11, shade: [0.003, 0.01, 0.016], lit: [0.021, 0.05, 0.074], sunWay: [0.3, 0.72, -0.5], tile: 1.7, hangs: false, stands: false };
  const wetLook = Object.assign({}, look, { stands: true });
  const pieces = [];
  for (const rock of [
    [[3.4, 0.0, -4.5], [1.7, 0.5, 1.0]], [[-6.3, 0.05, -4.35], [1.5, 0.7, 1.0]], [[-8.6, 0.3, -4.2], [2.2, 1.2, 1.5]], [[-11.0, 0.4, -4.0], [2.8, 1.6, 1.8]], [[-13.8, 0.5, -3.9], [2.6, 2.0, 1.9]],
    [[7.4, 0.05, -4.4], [1.3, 0.55, 0.9]], [[9.6, 0.25, -4.1], [2.0, 0.9, 1.4]], [[11.9, 0.4, -4.0], [2.6, 1.6, 1.8]], [[14.4, 0.5, -3.9], [2.6, 1.7, 1.8]],
  ]) {
    pieces.push(brokenRock(THREE, random, tile, detail, rock[0], rock[1], look));
  }
  for (const rock of [[[-7.8, -0.2, -7.4], [2.1, 1.25, 1.4]], [[8.2, -0.2, -8.6], [2.7, 1.35, 1.7]], [[7.0, -0.24, -6.5], [0.9, 0.8, 0.8]], [[-9.5, -0.2, -12.5], [2.3, 1.5, 1.6]], [[-7.4, -0.24, -8.8], [0.8, 0.8, 0.7]]]) {
    pieces.push(brokenRock(THREE, random, tile, detail, rock[0], rock[1], wetLook));
  }
  const pebbles = countFor(quality, 80, 46, 20);
  for (let pebble = 0; pebble < pebbles; pebble += 1) {
    const x = (random() * 2 - 1) * 9;
    const z = -1 - random() * 3.65;
    const size = 0.03 + random() * random() * 0.12;
    pieces.push(brokenRock(THREE, random, tile, 1, [x, bankTopAt(BANK, x, z) + size * 0.06, z], [size * 1.6, size * 0.8, size * 1.2], look));
  }
  // Steps and clods of wet peat break up the rim, smaller in the middle, where fish are landed.
  const peat = Object.assign({}, look, { faces: 8, shade: [0.0025, 0.007, 0.011], lit: [0.012, 0.032, 0.046], tile: 0.5 });
  const clods = countFor(quality, 46, 38, 30);
  for (let clod = 0; clod < clods; clod += 1) {
    const x = -11 + (22 * (clod + random())) / clods;
    const wide = (0.35 + random() * random() * 1.1) * (0.55 + 0.45 * smoothStep(0.6, 2.4, Math.abs(x)));
    pieces.push(brokenRock(THREE, random, tile, countFor(quality, 3, 2, 1), [x, -0.12 + random() * 0.1, -4.82 - random() * 0.3 * (0.4 + wide)], [wide * 1.5, 0.5 + random() * 0.16, 0.5 + wide * 0.6], peat));
  }
  const material = makeShownMaterial(THREE, settings, day, 0, { map: stoneMap, vertexColors: true });
  const boulders = new THREE.Mesh(joinGeometries(THREE, pieces), material);
  boulders.name = "boulders";
  group.add(boulders);
  return material;
}

// The bulb reeds and dead branches at both edges of the view.
function addPlants(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const pieces = [];
  for (const clump of [[-3.7, -4.6, 6], [-4.7, -4.5, 12], [-5.9, -4.4, 9], [-7.2, -4.5, 12], [5.0, -4.6, 7], [5.9, -4.5, 12], [7.6, -4.6, 9], [-9.4, -4.4, 8], [9.6, -4.5, 8]]) {
    const reeds = Math.round(clump[2] * countFor(quality, 1.3, 0.75, 0.4));
    for (let reed = 0; reed < reeds; reed += 1) {
      const x = clump[0] + (random() - 0.5) * 0.9;
      const z = clump[1] + (random() - 0.5) * 0.5;
      pushBulbReed(THREE, random, pieces, x, z, Math.max(-0.3, bankTopAt(BANK, x, z)), 0.2 + random() * random() * 0.55);
    }
  }
  const depth = countFor(quality, 2, 2, 1);
  for (const branch of [
    [[-10.8, 0.2, -5.6], [-0.05, 0.85, -0.3], 2.8, 0.11], [[-11.6, 0.2, -5.0], [-0.3, 0.8, -0.2], 2.6, 0.1], [[-10.4, -0.1, -6.2], [-0.35, 0.6, -0.5], 1.7, 0.06],
    [[11.0, 0.2, -5.8], [0.1, 0.85, -0.35], 3.0, 0.12], [[11.8, 0.3, -5.1], [0.3, 0.8, -0.2], 2.7, 0.1], [[10.6, -0.1, -6.3], [0.35, 0.6, -0.5], 1.7, 0.06],
  ]) {
    pushDeadBranch(THREE, random, pieces, branch[0], branch[1], branch[2], branch[3], depth);
  }
  // Fallen twigs lie about on the peat.
  const twigs = countFor(quality, 26, 18, 10);
  for (let twig = 0; twig < twigs; twig += 1) {
    const x = (random() * 2 - 1) * 6;
    const z = -1.2 - random() * 3.2;
    const turn = random() * 6.283;
    const long = 0.2 + random() * 0.5;
    const height = bankTopAt(BANK, x, z) + 0.015;
    const bend = (random() - 0.5) * 0.16;
    const from = [x, height, z];
    const middle = [x + Math.cos(turn) * long * 0.5 + bend, height + 0.02, z + Math.sin(turn) * long * 0.5];
    const to = [x + Math.cos(turn) * long, height + 0.01 + random() * 0.05, z + Math.sin(turn) * long];
    pieces.push(colourShape(THREE, rodGeometry(THREE, [from, middle, to], 0.008 + random() * 0.013, 5), [0.008, 0.019, 0.027], -1, 0.1));
  }
  const plants = new THREE.Mesh(joinGeometries(THREE, pieces), makeShownMaterial(THREE, settings, day, 0, { vertexColors: true }));
  plants.name = "reeds and branches";
  group.add(plants);
}

// Three thorny black bushes and two tufts of tall sedge side by side, `size` points each, for cards.
function paintBushes(random, tile, size) {
  const picture = openPicture(0, 0, 2000, 400, size / 400);
  const { pen } = picture;
  pen.lineCap = "round";
  for (let kind = 0; kind < 3; kind += 1) {
    pen.save();
    pen.beginPath();
    pen.rect(kind * 400 + 3, 0, 394, 400);
    pen.clip();
    for (let stem = 0; stem < 15; stem += 1) {
      const aside = random() - 0.5;
      growBranch(pen, random, [kind * 400 + 200 + aside * 170, 404], -Math.PI / 2 + aside * 1.9 + (random() - 0.5) * 0.5, 170 + random() * 150, 6, { kinks: 0.42, up: 0.16, twigs: 0.66, smallest: 36 });
    }
    pen.restore();
  }
  for (let kind = 3; kind < 5; kind += 1) {
    for (let blade = 0; blade < 120; blade += 1) {
      const aside = random() + random() - 1;
      const tall = 130 + random() * 230 * (1 - Math.abs(aside) * 0.5);
      const from = kind * 400 + 200 + aside * 120;
      const lean = aside * 50 + (random() - 0.5) * 60;
      fillShape(pen, [[from - 4, 404], [from + lean * 0.4 - 2, 400 - tall * 0.6], [from + lean, 400 - tall], [from + lean * 0.4 + 3, 400 - tall * 0.55], [from + 5, 404]], "#0a2230");
    }
  }
  colourOver(picture, 16, (across, down) => {
    const colour = 0.8 + 0.7 * noiseAt(tile, across * 0.6, down * 0.6);
    const high = smoothStep(400, 60, down);
    return [(5 + 9 * high) * colour, (14 + 26 * high) * colour, (20 + 36 * high) * colour, 255];
  });
  return picture.canvas;
}

// Thorn bushes along the water's edge, low by the middle and taller to both sides.
function addBushes(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const clumps = [];
  for (let bush = 0; bush < 74; bush += 1) {
    let side = 1;
    if (bush % 2 === 0) {
      side = -1;
    }
    const out = Math.pow(random(), 1.2) * 12;
    const x = side * out;
    const z = -4.62 + random() * 0.4;
    const tall = (0.13 + 0.1 * Math.max(0, Math.min(4.5, out - 2))) * (0.7 + random() * 0.8);
    clumps.push({ x, y: Math.max(-0.25, bankTopAt(BANK, x, z)) - 0.05, z, half: tall * (0.6 + random() * 0.3), tall, kind: Math.floor(random() * 3), tone: 0.15 + random() * 0.25 });
  }
  // Sedge breaks up the bank's edge all along it.
  let middle = 0;
  for (let tuft = 0; tuft < 260; tuft += 1) {
    // They grow in patches of about seven.
    if (tuft % 7 === 0) {
      middle = (random() * 2 - 1) * 10;
    }
    const x = middle + (random() + random() - 1) * 0.7;
    const z = -4.74 + random() * random() * 0.7;
    const tall = (0.12 + 0.03 * Math.min(6, Math.abs(x))) * (0.35 + random() * 1.2);
    clumps.push({ x, y: Math.max(-0.22, bankTopAt(BANK, x, z)) - 0.03, z, half: tall * (0.5 + random() * 0.5), tall, kind: 3 + Math.floor(random() * 2), tone: 0.3 + random() * 0.4 });
  }
  // Feathery black twigs stand on the bank at both sides, clear of the middle.
  for (let twig = 0; twig < 46; twig += 1) {
    let side = 1;
    if (twig % 2 === 0) {
      side = -1;
    }
    const x = side * (2.1 + Math.pow(random(), 1.3) * 7);
    const z = -1.9 - random() * 2.6;
    const tall = 0.16 + random() * 0.26;
    clumps.push({ x, y: bankTopAt(BANK, x, z) - 0.03, z, half: tall * (0.6 + random() * 0.4), tall, kind: Math.floor(random() * 3), tone: 0.08 + random() * 0.14 });
  }
  // Tussocks of sedge of three sizes, with gaps between them.
  for (let tussock = 0; tussock < 120; tussock += 1) {
    const x = (random() * 2 - 1) * 8;
    const z = -1.2 - random() * 3.2;
    const size = [0.1, 0.17, 0.27][Math.floor(random() * random() * 3)];
    // Where fish are landed there are only a few small ones.
    if (Math.abs(x) < 1.8 && z < -2.8 && (size > 0.1 || random() < 0.6)) {
      continue;
    }
    const tall = size * (0.8 + random() * 0.4);
    clumps.push({ x, y: bankTopAt(BANK, x, z) - 0.02, z, half: tall * (0.7 + random() * 0.5), tall, kind: 3 + Math.floor(random() * 2), tone: 0.2 + random() * 0.3 });
  }
  const map = textureFrom(THREE, paintBushes(random, tile, countFor(quality, 512, 384, 256)), false, countFor(quality, 4, 2, 1));
  const bushes = new THREE.Mesh(cardGeometry(THREE, random, clumps, 5), makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide }));
  bushes.name = "thorn bushes";
  group.add(bushes);
}

// The rocks that hang in the air off to the right. Returns them, to be moved.
function addFloatingRocks(THREE, context, day, tile, stoneMap) {
  const { group, settings, random, quality } = context;
  const look = { faces: 7, shade: [0.01, 0.07, 0.12], lit: [0.045, 0.2, 0.3], sunWay: [0.5, 0.75, -0.1], tile: 1.5, hangs: true, stands: false };
  const material = makeShownMaterial(THREE, settings, day, 0.2, { map: stoneMap, vertexColors: true });
  const rocks = [];
  for (const rock of FLOATING_ROCKS) {
    const mesh = new THREE.Mesh(brokenRock(THREE, random, tile, countFor(quality, 6, 4, 3), [0, 0, 0], rock.size, look), material);
    // The painted wood is drawn after solid things like these, but stands further out, so
    // they hide it.
    mesh.position.set(rock.place[0], rock.place[1], rock.place[2]);
    group.add(mesh);
    rocks.push({ mesh, rock });
  }
  return rocks;
}

// Adds everything on the bank. Returns the floating rocks and the boulders' material.
export function addBank(THREE, context, day, tile) {
  const { random, quality } = context;
  addGround(THREE, context, day, tile);
  const stoneMap = textureFrom(THREE, paintBrokenStone(random, tile), true, countFor(quality, 8, 4, 2));
  const wetStone = addBoulders(THREE, context, day, tile, stoneMap);
  addPlants(THREE, context, day);
  addBushes(THREE, context, day, tile);
  const floating = addFloatingRocks(THREE, context, day, tile, stoneMap);
  return { wetStone, floating };
}

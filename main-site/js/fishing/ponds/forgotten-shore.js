// Fishing: the Forgotten Shore in the Cosmodrome (build() draws all of it).
//
// The bank you stand on and the open sea come from the shared scenery. This
// file adds the rest of the place, from the game's own views of it:
//   the shore      two sandy headlands with dunes, right and left of the
//                  water (makeLand), with foam lapping along their edges
//   the ships      a rusted fishing ship beached on the right, a second one
//                  sunk in the shallows ahead (the one a phone sees), a third
//                  far behind, and an old ship's bridge on the point
//   the left side  mooring posts in the water, a leaning sea wall and lamps
//   the distance   the Cosmodrome's towers, low land and heaped clouds
// Its textures (sand, ship's paint, rusted metal, foam and clouds) are painted
// here too. Everything made of metal is joined into one mesh, all three hulls
// into another, so the whole shore costs few draw calls.
//
// A ship's own axes: x from stern to bow, y up from the keel, z across.

import { WATER_LEVEL, fractalNoise, makeMesaGeometry, makeRockGeometry, makeStoneMaterial, smoothStep } from "../scene-terrain.js";
import { boxWithTiling, countFor, isInFishStrip, isInPlayLane, landmarkMaterial, pickSpots, shadeColour } from "../scene-parts.js";
import { forgottenShoreLook } from "./forgotten-shore-look.js";
import { joinGeometries, makeGrassMaterial, makeTuftGeometry, placeMany, shadeByHeight, taperedTube } from "../scene-plants.js";

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// The canvases painted so far, kept so the pond opens faster next time.
const paintedCanvases = new Map();

// Paints a canvas once and keeps it. `paint(context, width, height)` fills it.
function paintOnce(name, width, height, paint) {
  const key = name + "/" + width;
  let canvas = paintedCanvases.get(key);
  if (canvas === undefined) {
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"), width, height);
    paintedCanvases.set(key, canvas);
  }
  return canvas;
}

// A texture from a canvas. It is freed with the pond when it is the map of a
// material in the pond's group; the sand, which is not, is freed in build().
function textureFrom(THREE, canvas, isRepeatingAcross, isRepeatingUp) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  if (isRepeatingAcross) {
    texture.wrapS = THREE.RepeatWrapping;
  }
  if (isRepeatingUp) {
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

// A repeatable list of random numbers from 0 to 1, for the painters.
function makePainterRandom(seed) {
  let state = seed;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const NOISE_TABLE_SIZE = 4096;

// Smooth noise (0 to 1) that repeats: returns noiseAt(across, up, periodX,
// periodY, octaves), where across and up run from 0 to 1 over the picture and
// the periods are how many lumps fit in it each way.
function makeTilingNoise(seed) {
  const random = makePainterRandom(seed);
  const table = new Float32Array(NOISE_TABLE_SIZE);
  for (let index = 0; index < NOISE_TABLE_SIZE; index += 1) {
    table[index] = random();
  }
  // The random value at a lattice point, wrapped to the period.
  function valueAt(column, row, periodX, periodY, octave) {
    return table[((column % periodX) * 71 + (row % periodY) * 1013 + octave * 379) % NOISE_TABLE_SIZE];
  }
  return function noiseAt(across, up, periodX, periodY, octaves) {
    let total = 0;
    let weight = 0;
    let amplitude = 1;
    let countX = periodX;
    let countY = periodY;
    for (let octave = 0; octave < octaves; octave += 1) {
      const pointX = across * countX;
      const pointY = up * countY;
      const column = Math.floor(pointX);
      const row = Math.floor(pointY);
      let blendX = pointX - column;
      let blendY = pointY - row;
      blendX = blendX * blendX * (3 - 2 * blendX);
      blendY = blendY * blendY * (3 - 2 * blendY);
      const nearLeft = valueAt(column, row, countX, countY, octave);
      const nearRight = valueAt(column + 1, row, countX, countY, octave);
      const farLeft = valueAt(column, row + 1, countX, countY, octave);
      const farRight = valueAt(column + 1, row + 1, countX, countY, octave);
      const near = nearLeft + (nearRight - nearLeft) * blendX;
      const far = farLeft + (farRight - farLeft) * blendX;
      total = total + (near + (far - near) * blendY) * amplitude;
      weight = weight + amplitude;
      amplitude = amplitude * 0.5;
      countX = countX * 2;
      countY = countY * 2;
    }
    return total / weight;
  };
}

// Mixes the colour `target` (red, green, blue from 0 to 255) into `colour`.
function mixInto(colour, target, amount) {
  for (let channel = 0; channel < 3; channel += 1) {
    colour[channel] = colour[channel] + (target[channel] - colour[channel]) * amount;
  }
}

// Fills a canvas pixel by pixel. `colourAt(across, up, colour)` writes red,
// green, blue and alpha (0 to 255) into `colour`; up is 0 at the bottom.
function fillPixels(context, width, height, colourAt) {
  const image = context.createImageData(width, height);
  const colour = [0, 0, 0, 255];
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      colour[3] = 255;
      colourAt((column + 0.5) / width, 1 - (row + 0.5) / height, colour);
      image.data.set(colour, (row * width + column) * 4);
    }
  }
  context.putImageData(image, 0, 0);
}

// Dry beach sand: wind ripples, soft patches, grains and a few shell specks.
function paintSand(context, width, height) {
  const noiseAt = makeTilingNoise(17);
  const random = makePainterRandom(31);
  fillPixels(context, width, height, function sandColour(across, up, colour) {
    const patches = noiseAt(across, up, 5, 5, 3);
    const bend = noiseAt(across, up, 3, 3, 2);
    const wave = Math.sin((up * 13 + bend * 3.2 + across) * Math.PI * 2);
    const ripple = wave * 0.12 * smoothStep(0.3, 0.7, noiseAt(across, up, 2, 2, 2));
    const value = 0.5 + (patches - 0.5) * 0.7 + ripple + (random() - 0.5) * 0.34;
    colour[0] = 140 + 64 * value;
    colour[1] = 117 + 61 * value;
    colour[2] = 95 + 58 * value;
  });
  for (let speck = 0; speck < 260; speck += 1) {
    const size = (0.5 + random() * 1.1) * (width / 512);
    context.fillStyle = "rgba(74,60,46,0.55)";
    if (random() < 0.45) {
      context.fillStyle = "rgba(240,230,212,0.8)";
    }
    context.beginPath();
    context.ellipse(random() * width, random() * height, size * (1 + random()), size, random() * 3, 0, Math.PI * 2);
    context.fill();
  }
}

const RUST_DARK = [88, 64, 54];
const RUST_BRIGHT = [168, 116, 88];
const PAINT_BLUE = [150, 164, 180];
const PAINT_BLUE_DARK = [104, 120, 138];
const PAINT_RED = [138, 84, 72];

// Rusted plate: brown and orange scale, scraps of old grey paint, dark runs
// down it, seams and rivets. Tiles both ways (one tile is METAL_TILE metres).
function paintMetal(context, width, height) {
  const noiseAt = makeTilingNoise(43);
  const random = makePainterRandom(47);
  const old = [176, 166, 156];
  fillPixels(context, width, height, function metalColour(across, up, colour) {
    const scale = noiseAt(across, up, 6, 6, 6);
    const broad = noiseAt(across, up, 3, 3, 3);
    const run = noiseAt(across, up, 34, 3, 2);
    colour[0] = RUST_DARK[0];
    colour[1] = RUST_DARK[1];
    colour[2] = RUST_DARK[2];
    mixInto(colour, RUST_BRIGHT, smoothStep(0.3, 0.75, scale));
    mixInto(colour, old, 0.75 * smoothStep(0.54, 0.62, broad + (scale - 0.5) * 0.4));
    const shade = 0.66 + 0.5 * run + 0.12 * random();
    colour[0] = colour[0] * shade;
    colour[1] = colour[1] * shade;
    colour[2] = colour[2] * shade;
  });
  const unit = width / 512;
  context.lineWidth = 2 * unit;
  for (const place of [0.25, 0.75]) {
    context.strokeStyle = "rgba(20,10,8,0.55)";
    context.strokeRect(-9, place * height, width + 18, height);
    context.strokeRect(place * width, -9, width, height + 18);
    context.fillStyle = "rgba(24,12,8,0.6)";
    for (let rivet = 0; rivet < 24; rivet += 1) {
      context.fillRect(((rivet + 0.5) / 24) * width, place * height - 6 * unit, 3 * unit, 3 * unit);
      context.fillRect(place * width + 5 * unit, ((rivet + 0.5) / 24) * height, 3 * unit, 3 * unit);
    }
  }
}

// How far up a hull's side its deck is (the wall above it is the bulwark).
const DECK_SHARE = 0.75;

// A ship's side, stern at the left and bow at the right, keel at the bottom:
// flaking blue-grey paint over red lead, plates, portholes with rust running
// from them, and a dark rusted bulwark along the top with holes through it.
function paintHull(context, width, height) {
  const noiseAt = makeTilingNoise(71);
  const grain = makePainterRandom(73);
  const chalk = [204, 204, 200];
  const bulwark = [98, 76, 68];
  fillPixels(context, width, height, function hullColour(across, up, colour) {
    const broad = noiseAt(across, up, 9, 4, 4);
    const patch = noiseAt(across, up, 14, 6, 6);
    const run = noiseAt(across, up, 110, 3, 2);
    const fine = noiseAt(across, up, 60, 30, 4);
    colour[0] = PAINT_BLUE_DARK[0];
    colour[1] = PAINT_BLUE_DARK[1];
    colour[2] = PAINT_BLUE_DARK[2];
    mixInto(colour, PAINT_BLUE, smoothStep(0.25, 0.7, broad * 0.6 + run * 0.4));
    mixInto(colour, chalk, 0.4 * smoothStep(0.55, 0.8, run * 0.5 + fine * 0.5));
    mixInto(colour, PAINT_RED, 0.75 * smoothStep(0.34, 0.12, up + (broad - 0.5) * 0.35));
    if (up > DECK_SHARE) {
      mixInto(colour, bulwark, 0.72 + 0.28 * smoothStep(0.35, 0.6, broad));
    }
    // Rust: more of it under the deck line, at the foot and in the runs.
    const nearDeck = smoothStep(0.22, 0, DECK_SHARE - up) * smoothStep(-0.01, 0, DECK_SHARE - up);
    const nearFoot = smoothStep(0.3, 0, up);
    const rust = patch + (run - 0.5) * 0.5 + (fine - 0.5) * 0.22 + nearDeck * 0.16 + nearFoot * 0.12;
    const cover = smoothStep(0.575, 0.625, rust);
    mixInto(colour, chalk, 0.3 * smoothStep(0.555, 0.58, rust) * (1 - cover));
    if (cover > 0) {
      const tone = [RUST_DARK[0], RUST_DARK[1], RUST_DARK[2]];
      mixInto(tone, RUST_BRIGHT, smoothStep(0.3, 0.72, fine * 0.55 + broad * 0.45));
      mixInto(colour, tone, cover);
    }
    const shade = (0.7 + 0.44 * fine + 0.12 * grain()) * (0.62 + 0.38 * smoothStep(0, 0.3, up));
    colour[0] = colour[0] * shade;
    colour[1] = colour[1] * shade;
    colour[2] = colour[2] * shade;
  });
  const random = makePainterRandom(5);
  const unit = width / 1024;
  // Plate seams, a dark line with a lit edge.
  for (let seam = 1; seam < 12; seam += 1) {
    const seamX = ((seam + (random() - 0.5) * 0.3) / 12) * width;
    context.fillStyle = "rgba(20,16,18,0.5)";
    context.fillRect(seamX, height * (1 - DECK_SHARE), 2 * unit, height);
    context.fillStyle = "rgba(230,225,215,0.16)";
    context.fillRect(seamX + 2 * unit, height * (1 - DECK_SHARE), 2 * unit, height);
  }
  for (const seamUp of [0.24, 0.42, 0.6]) {
    context.fillStyle = "rgba(20,16,18,0.42)";
    context.fillRect(0, (1 - seamUp) * height, width, 2 * unit);
  }
  // Draws a run of rust down from a point, `length` and `breadth` in pixels.
  function drawRun(pointX, pointY, length, breadth, strength) {
    const fade = context.createLinearGradient(0, pointY, 0, pointY + length);
    fade.addColorStop(0, "rgba(88,52,38," + strength + ")");
    fade.addColorStop(1, "rgba(110,68,50,0)");
    context.fillStyle = fade;
    context.fillRect(pointX - breadth / 2, pointY, breadth, length);
  }
  for (let index = 0; index < 70; index += 1) {
    drawRun(random() * width, (1 - DECK_SHARE + random() * random() * 0.5) * height, (40 + random() * 150) * unit, (2 + random() * 7) * unit, 0.25 + random() * 0.45);
  }
  // Portholes, and two holes rusted right into the dark of the hold.
  for (const place of [[0.3, 0.56], [0.45, 0.55], [0.58, 0.55]]) {
    const pointX = place[0] * width;
    const pointY = (1 - place[1]) * height;
    drawRun(pointX, pointY, 130 * unit, 20 * unit, 0.8);
    context.fillStyle = "#4a3026";
    context.beginPath();
    context.ellipse(pointX, pointY, 12 * unit, 14 * unit, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#0e0b0b";
    context.beginPath();
    context.ellipse(pointX, pointY, 8 * unit, 10 * unit, 0, 0, Math.PI * 2);
    context.fill();
  }
  for (const hole of [[0.665, 0.42, 26], [0.52, 0.3, 17], [0.17, 0.5, 22]]) {
    const pointX = hole[0] * width;
    const pointY = (1 - hole[1]) * height;
    const reach = hole[2] * unit;
    const ring = context.createRadialGradient(pointX, pointY, reach * 0.4, pointX, pointY, reach * 3.4);
    ring.addColorStop(0, "rgba(112,66,48,0.9)");
    ring.addColorStop(0.5, "rgba(136,84,62,0.42)");
    ring.addColorStop(1, "rgba(150,96,70,0)");
    context.fillStyle = ring;
    context.fillRect(pointX - reach * 4, pointY - reach * 4, reach * 8, reach * 8);
    drawRun(pointX, pointY, reach * 6, reach * 1.1, 0.75);
    context.fillStyle = "#120b09";
    context.beginPath();
    for (let step = 0; step <= 14; step += 1) {
      const angle = (step / 14) * Math.PI * 2;
      const far = reach * (0.55 + random() * 0.5);
      context.lineTo(pointX + Math.cos(angle) * far, pointY + Math.sin(angle) * far * 0.9);
    }
    context.fill();
  }
  // Daylight through the bulwark: a long port, and rusted gaps along its top.
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = "#000000";
  for (const port of [[0.655, 0.083, 0.875], [0.3, 0.05, 0.87], [0.42, 0.03, 0.86]]) {
    context.beginPath();
    context.ellipse(port[0] * width, (1 - port[2]) * height, (port[1] * width) / 2, 13 * unit, 0.02, 0, Math.PI * 2);
    context.fill();
  }
  for (let gap = 0; gap < 9; gap += 1) {
    const pointX = random() * width * 0.56;
    context.beginPath();
    context.moveTo(pointX, -2);
    for (let step = 1; step < 7; step += 1) {
      context.lineTo(pointX + step * (4 + random() * 8) * unit, (random() * 50) * unit);
    }
    context.lineTo(pointX + 70 * unit, -2);
    context.fill();
  }
  context.globalCompositeOperation = "source-over";
}

// The lace of foam along a shore: across it repeats, up runs from the sea
// (0) to the dry sand (1).
function paintFoam(context, width, height) {
  const noiseAt = makeTilingNoise(97);
  fillPixels(context, width, height, function foamColour(across, up, colour) {
    const cells = Math.abs(noiseAt(across, up, 12, 3, 3) - 0.5) * 2;
    const edge = 0.62 + (noiseAt(across, 0.5, 5, 1, 3) - 0.5) * 0.5;
    const lace = smoothStep(0.34, 0.05, cells) * smoothStep(0, 0.3, up) * smoothStep(edge, edge - 0.08, up);
    const front = smoothStep(0.09, 0, Math.abs(up - edge + 0.05));
    colour[0] = 255;
    colour[1] = 255;
    colour[2] = 255;
    colour[3] = 255 * Math.min(1, lace * 0.7 + front * 0.8);
  });
}

// The heaped clouds along the horizon, as shares of the picture:
// [middle across, foot, half width, height].
const CLOUD_HEAPS = [
  [0.04, 0.12, 0.1, 0.46], [0.19, 0.1, 0.09, 0.26], [0.33, 0.09, 0.08, 0.2], [0.47, 0.1, 0.085, 0.36], [0.585, 0.12, 0.1, 0.74],
  [0.7, 0.1, 0.09, 0.5], [0.82, 0.12, 0.1, 0.82], [0.95, 0.1, 0.09, 0.5],
];

// A bank of heaped cumulus, lit from the upper left. Each heap is a mound
// with towers; swelling noise pushes its outline in and out, and wherever
// the cloud thins toward the light its surface faces the sun.
function paintCloudBank(context, width, height) {
  const noiseAt = makeTilingNoise(211);
  // Rounded swellings with sharp creases between them, 0 to 1.
  function billowAt(across, up) {
    const bend = (noiseAt(across, up, 24, 6, 2) - 0.5) * 0.02;
    const broad = Math.abs(noiseAt(across + bend, up, 26, 7, 1) * 2 - 1);
    const middle = Math.abs(noiseAt(across, up + bend, 58, 15, 1) * 2 - 1);
    const fine = Math.abs(noiseAt(across - bend, up, 120, 31, 2) * 2 - 1);
    return broad * 0.55 + middle * 0.3 + fine * 0.15;
  }
  // How deep inside a cloud a point is (0 at its edge, negative outside).
  function depthAt(across, up) {
    let deepest = -1;
    for (const heap of CLOUD_HEAPS) {
      const offset = (across - heap[0]) / heap[2];
      if (Math.abs(offset) < 1.2) {
        const tower = 0.5 + 0.7 * noiseAt(across, heap[0], 17, 1, 2);
        const top = heap[3] * Math.max(0, 1 - offset * offset) * tower;
        deepest = Math.max(deepest, (top - (up - heap[1])) / 0.3);
      }
    }
    return deepest;
  }
  fillPixels(context, width, height, function cloudColour(across, up, colour) {
    const depth = depthAt(across, up);
    colour[3] = 0;
    if (depth < -0.7) {
      return;
    }
    const here = depth + billowAt(across, up) * 0.95 - 0.42;
    const towardLight = depthAt(across - 0.005, up + 0.022) + billowAt(across - 0.005, up + 0.022) * 0.95 - 0.42;
    const facing = smoothStep(-0.16, 0.3, here - towardLight);
    const light = Math.min(1, facing * (0.72 + 0.28 * smoothStep(0.1, 0.55, up)) + 0.1);
    colour[0] = 158 + 97 * light;
    colour[1] = 172 + 80 * light;
    colour[2] = 188 + 58 * light;
    colour[3] = 255 * smoothStep(0, 0.16, here) * smoothStep(0.06, 0.34, up);
  });
}

/* ------------------------------------------------------------------ */
/* The land                                                             */
/* ------------------------------------------------------------------ */

// The two headlands' water lines, as [z, x] from near to far: the sand is on
// the outer side of each. RIGHT carries the ships, LEFT the sea wall.
const RIGHT_SHORE = [[0, 11], [-6, 10.2], [-12, 9.4], [-17, 7.4], [-23, 5.6], [-30, 4], [-37, 1.8], [-45, -1], [-54, -2.6], [-64, -3.4], [-72, 1], [-79, 11], [-87, 25], [-95, 46]];
const LEFT_SHORE = [[-9, -38], [-12, -28], [-16, -21.5], [-22, -19.6], [-30, -20], [-38, -21.8], [-45, -26], [-51, -36], [-56, -52]];

// Mounds of blown sand on the right: [x, z, half width, height].
const DUNES = [[13.5, -36, 5, 1.3], [24, -17, 7, 0.9], [31, -22, 6, 1.1], [16, -23.5, 4, 0.5], [19, -52, 9, 1.2], [38, -44, 12, 2.6], [6, -47, 4, 0.5], [58, -52, 18, 4.5], [44, -76, 14, 3]];

// Where the sea wall stands: this far in from the left headland's water.
const WALL_INSET = 3.4;

// The x of a water line at `pointZ`, smooth between its listed points.
function shoreAt(points, pointZ) {
  let index = 0;
  while (index < points.length - 2 && pointZ < points[index + 1][0]) {
    index = index + 1;
  }
  const from = points[index];
  const to = points[index + 1];
  const blend = smoothStep(0, 1, (from[0] - pointZ) / (from[0] - to[0]));
  const straight = Math.min(1, Math.max(0, (from[0] - pointZ) / (from[0] - to[0])));
  return from[1] + (to[1] - from[1]) * (blend * 0.5 + straight * 0.5);
}

// The beach's height over the water, `inland` metres from its edge: a slope
// gentle enough for foam to run up, levelling off, and dipping under water.
function beachOver(inland) {
  if (inland < 0) {
    return Math.max(-1.6, inland * 0.16);
  }
  return 1.25 * (1 - Math.exp(-inland * 0.115)) + inland * 0.014;
}

// The right headland's height at `inland` metres from its water line.
function rightHeight(inland, pointX, pointZ, seed) {
  let height = beachOver(inland);
  const dry = smoothStep(1.5, 6, inland);
  height = height + dry * 0.55 * (fractalNoise(pointX * 0.11, pointZ * 0.16, seed + 3, 3) - 0.42);
  height = height + dry * 0.1 * (fractalNoise(pointX * 0.7, pointZ * 0.9, seed + 8, 2) - 0.5);
  for (const dune of DUNES) {
    const offsetX = (pointX - dune[0]) / dune[2];
    const offsetZ = (pointZ - dune[1]) / (dune[2] * 0.7);
    height = height + dry * dune[3] * Math.exp(-(offsetX * offsetX + offsetZ * offsetZ));
  }
  // Near you it sinks under the bank that is already there.
  return WATER_LEVEL + height - 1.2 * smoothStep(-3.2, -0.6, pointZ);
}

// The left headland's height: a narrow beach, then the ground behind the sea
// wall, a storey higher.
function leftHeight(inland, pointX, pointZ, seed) {
  let height = beachOver(inland);
  height = height + smoothStep(1.2, 4, inland) * 0.35 * fractalNoise(pointX * 0.2, pointZ * 0.2, seed + 5, 3);
  const ends = smoothStep(-12, -17, pointZ) * smoothStep(-50, -42, pointZ);
  const bank = 3.6 + 1.6 * fractalNoise(pointX * 0.06, pointZ * 0.06, seed + 6, 2);
  return WATER_LEVEL + height + bank * ends * smoothStep(WALL_INSET, WALL_INSET + 2.4, inland);
}

// Builds one headland: a grid laid along its water line (so the water's edge
// runs smoothly), and the strip of foam along that edge. `shape` is
// { points, side (1 right, -1 left), heightOf, reach, rows, columns }.
// `shadows` is a list of [x, z, radius, strength] to darken the sand at.
function makeLand(THREE, shape, seed, shadows) {
  const nearZ = shape.points[0][0];
  const farZ = shape.points[shape.points.length - 1][0];
  const positions = [];
  const colours = [];
  const indices = [];
  const foamPositions = [];
  const foamUvs = [];
  const foamIndices = [];
  const foamSteps = [-1.0, -0.3, 0.25, 0.8];
  let travelled = 0;
  let earlierX = shoreAt(shape.points, nearZ);
  let earlierZ = nearZ;
  for (let row = 0; row <= shape.rows; row += 1) {
    const along = row / shape.rows;
    const pointZ = nearZ + (farZ - nearZ) * along * (0.45 + 0.55 * along);
    const edgeX = shoreAt(shape.points, pointZ) + (fractalNoise(pointZ * 0.35, shape.side * 9, seed, 2) - 0.5) * 1.4;
    travelled = travelled + Math.hypot(edgeX - earlierX, pointZ - earlierZ);
    earlierX = edgeX;
    earlierZ = pointZ;
    for (let column = 0; column <= shape.columns; column += 1) {
      const share = column / shape.columns;
      const inland = -3 + share * 14 + share * share * share * (shape.reach - 11);
      const pointX = edgeX + inland * shape.side;
      let shade = 0.86 + 0.26 * fractalNoise(pointX * 0.22, pointZ * 0.3, seed + 21, 3);
      for (const shadow of shadows) {
        const offsetX = (pointX - shadow[0]) / shadow[2];
        const offsetZ = (pointZ - shadow[1]) / shadow[2];
        shade = shade * (1 - shadow[3] * Math.exp(-(offsetX * offsetX + offsetZ * offsetZ)));
      }
      positions.push(pointX, shape.heightOf(inland, pointX, pointZ, seed), pointZ);
      colours.push(shade, shade, shade);
      if (row < shape.rows && column < shape.columns) {
        const first = row * (shape.columns + 1) + column;
        const next = first + shape.columns + 1;
        if (shape.side > 0) {
          indices.push(first, first + 1, next, first + 1, next + 1, next);
        } else {
          indices.push(first, next, first + 1, first + 1, next, next + 1);
        }
      }
    }
    for (let step = 0; step < foamSteps.length; step += 1) {
      const inland = foamSteps[step];
      const pointX = edgeX + inland * shape.side;
      foamPositions.push(pointX, Math.max(shape.heightOf(inland, pointX, pointZ, seed), WATER_LEVEL) + 0.02, pointZ);
      foamUvs.push(travelled / 5, step / (foamSteps.length - 1));
      if (row < shape.rows && step < foamSteps.length - 1) {
        const first = row * foamSteps.length + step;
        const next = first + foamSteps.length;
        foamIndices.push(first, first + 1, next, first + 1, next + 1, next);
      }
    }
  }
  return {
    ground: geometryFrom(THREE, positions, indices, colours, null),
    foam: geometryFrom(THREE, foamPositions, foamIndices, null, foamUvs),
  };
}

// A geometry from plain lists (`colours` and `uvs` may be null), with smooth
// normals worked out from its faces.
function geometryFrom(THREE, positions, indices, colours, uvs) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  if (colours !== null) {
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  }
  if (uvs !== null) {
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// How high the ground is at a point: the bank, or whichever headland is there.
function groundAt(context, pointX, pointZ) {
  const seed = context.settings.seed;
  let height = context.terrain.heightAt(pointX, pointZ);
  if (pointX > 0 && pointZ > -95 && pointZ <= 0) {
    height = Math.max(height, rightHeight(pointX - shoreAt(RIGHT_SHORE, pointZ), pointX, pointZ, seed));
  }
  if (pointX < 0 && pointZ > -56 && pointZ < -9) {
    height = Math.max(height, leftHeight(shoreAt(LEFT_SHORE, pointZ) - pointX, pointX, pointZ, seed));
  }
  return height;
}

/* ------------------------------------------------------------------ */
/* Metal parts                                                          */
/* ------------------------------------------------------------------ */

// How many metres one tile of the rusted plate covers.
const METAL_TILE = 4;

// A straight round bar between two points ([x, y, z] each), tinted.
function barBetween(THREE, from, to, startRadius, endRadius, sides, tint) {
  const direction = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = direction.length();
  const bar = new THREE.CylinderGeometry(endRadius, startRadius, length, sides, 1);
  const uv = bar.getAttribute("uv");
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, (uv.getX(index) * startRadius * 6.3) / METAL_TILE + from[0] * 0.3, (uv.getY(index) * length) / METAL_TILE);
  }
  bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
  bar.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return shadeByHeight(THREE, bar, tint, tint, 0, 1);
}

// A slack wire between two points, hanging `sag` metres low in the middle.
function wireBetween(THREE, from, to, sag, tint) {
  const middle = new THREE.Vector3((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - sag, (from[2] + to[2]) / 2);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(from[0], from[1], from[2]), middle, new THREE.Vector3(to[0], to[1], to[2])]);
  const wire = new THREE.TubeGeometry(curve, 12, 0.028, 3, false);
  return shadeByHeight(THREE, wire, tint, tint, 0, 1);
}

// A plate or block of rusted metal: `size` and `middle` are [x, y, z] and
// `turn` its angles about x, y and z. Darker toward its foot.
function plate(THREE, size, middle, turn, tint) {
  const box = boxWithTiling(THREE, size[0], size[1], size[2], METAL_TILE, METAL_TILE);
  const uv = box.getAttribute("uv");
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, uv.getX(index) + middle[0] * 0.23, uv.getY(index) + middle[1] * 0.31 + middle[2] * 0.17);
  }
  const foot = new THREE.Color(tint).multiplyScalar(0.62);
  shadeByHeight(THREE, box, foot, tint, -size[1] / 2, size[1] / 2);
  box.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(middle[0], middle[1], middle[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])),
    new THREE.Vector3(1, 1, 1),
  ));
  return box;
}

// A handrail through a list of points: posts at each one and two bars along.
function addRailing(THREE, parts, points, tint) {
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    parts.push(barBetween(THREE, point, [point[0], point[1] + 1, point[2]], 0.035, 0.035, 4, tint));
    if (index > 0) {
      const earlier = points[index - 1];
      for (const lift of [0.5, 1]) {
        parts.push(barBetween(THREE, [earlier[0], earlier[1] + lift, earlier[2]], [point[0], point[1] + lift, point[2]], 0.028, 0.028, 4, tint));
      }
    }
  }
}

// The matrix that stands something at a place: `spot` is [x, y, z] and
// `turn` its angles about x (roll), y (heading) and z (pitch).
function placeMatrix(THREE, spot, turn, size) {
  const heading = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn[1]);
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], 0, turn[2]));
  return new THREE.Matrix4().compose(new THREE.Vector3(spot[0], spot[1], spot[2]), heading.multiply(lean), new THREE.Vector3(size, size, size));
}

// Moves the parts from `first` on in the list by a matrix.
function moveParts(parts, first, matrix) {
  for (let index = first; index < parts.length; index += 1) {
    parts[index].applyMatrix4(matrix);
  }
}

/* ------------------------------------------------------------------ */
/* The ships                                                            */
/* ------------------------------------------------------------------ */

// The fishing ships' size in metres.
const SHIP_LENGTH = 24;
const SHIP_BEAM = 6.8;
const SHIP_DEPTH = 7.4;

// A point on a ship's side: `along` 0 at the stern to 1 at the bow, `up` 0 at
// the keel to 1 at the top of the bulwark, `side` 1 or -1. Bluff and round
// amidships, a flared V at the bow, which rakes forward and stands higher.
function hullPoint(along, up, side) {
  let half = 0.8 + 0.2 * smoothStep(0, 0.4, along);
  if (along > 0.5) {
    half = 1 - Math.pow((along - 0.5) / 0.5, 2.3);
  }
  const sharpness = smoothStep(0.5, 1, along);
  const section = Math.pow(up, 0.26 + 0.75 * sharpness);
  const rail = 0.72 + 0.1 * Math.pow(Math.max(0, 0.4 - along) / 0.4, 2) + 0.1 * smoothStep(0.42, 0.52, along) + 0.18 * Math.pow(along, 3);
  const dent = (fractalNoise(along * 9 + side * 20 + 40, up * 5, 63, 2) - 0.5) * 0.26 * (1 - sharpness);
  return [
    (along - 0.5) * SHIP_LENGTH - (1 - up) * 3.4 * Math.pow(along, 7) + (1 - up) * 1.2 * Math.pow(1 - along, 8),
    up * SHIP_DEPTH * rail,
    side * (half * section * SHIP_BEAM / 2 + dent),
  ];
}

// The shell of a ship: both sides from the rail down round the keel and up
// again, and a flat stern. `tint` colours it over the painted texture.
function makeHull(THREE, quality, tint) {
  const stations = countFor(quality, 44, 32, 22);
  const levels = countFor(quality, 14, 10, 8);
  const positions = [];
  const uvs = [];
  const indices = [];
  const around = levels * 2 + 1;
  for (let station = 0; station <= stations; station += 1) {
    const along = station / stations;
    for (let level = 0; level < around; level += 1) {
      let side = 1;
      let up = 1 - level / levels;
      if (level > levels) {
        side = -1;
        up = level / levels - 1;
      }
      const point = hullPoint(along, up, side);
      positions.push(point[0], point[1], point[2]);
      uvs.push(along, up);
      if (station < stations && level < around - 1) {
        const first = station * around + level;
        indices.push(first, first + 1, first + around, first + 1, first + around + 1, first + around);
      }
    }
  }
  // The stern: its two edges joined straight across.
  const firstStern = positions.length / 3;
  for (let level = 0; level <= levels; level += 1) {
    for (const side of [1, -1]) {
      const point = hullPoint(0, level / levels, side);
      positions.push(point[0], point[1], point[2]);
      uvs.push(0.2 + side * 0.06, level / levels);
    }
    if (level < levels) {
      const first = firstStern + level * 2;
      indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  }
  const hull = geometryFrom(THREE, positions, indices, null, uvs);
  return shadeByHeight(THREE, hull, tint, tint, 0, 1);
}

// What every ship has on its hull: a deck, a rubbing strake along the deck
// line, a cap along the rail, and frames inside the bulwark.
function addHullTrim(THREE, parts, quality) {
  const deckPositions = [];
  const deckUvs = [];
  const deckIndices = [];
  const stations = 20;
  for (let station = 0; station <= stations; station += 1) {
    const along = 0.01 + (station / stations) * 0.96;
    for (const side of [1, -1]) {
      const point = hullPoint(along, DECK_SHARE - 0.02, side);
      deckPositions.push(point[0], point[1], point[2]);
      deckUvs.push(point[0] / METAL_TILE, point[2] / METAL_TILE);
    }
    if (station < stations) {
      const first = station * 2;
      deckIndices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  }
  const deck = geometryFrom(THREE, deckPositions, deckIndices, null, deckUvs);
  parts.push(shadeByHeight(THREE, deck, "#8a7a70", "#8a7a70", 0, 1));
  const segments = countFor(quality, 36, 26, 18);
  for (const side of [1, -1]) {
    for (const line of [[DECK_SHARE, 0.11, 0], [1, 0.085, 0.4]]) {
      const points = [];
      for (let step = 0; step <= 16; step += 1) {
        const point = hullPoint(line[2] + (step / 16) * (0.995 - line[2]), line[0], side);
        points.push(new THREE.Vector3(point[0], point[1], point[2] + side * 0.03));
      }
      parts.push(shadeByHeight(THREE, taperedTube(THREE, new THREE.CatmullRomCurve3(points), segments, 5, line[1], line[1]), "#5a4438", "#5a4438", 0, 1));
    }
    for (let frame = 0; frame < 9; frame += 1) {
      const along = 0.5 + frame * 0.05;
      const foot = hullPoint(along, DECK_SHARE, side);
      const head = hullPoint(along, 0.99, side);
      parts.push(barBetween(THREE, [foot[0], foot[1], foot[2] * 0.95], [head[0], head[1], head[2] * 0.96], 0.07, 0.05, 4, "#6a5044"));
    }
  }
}

// A mast with a yard, a lamp and a few steps, standing at [x, y, z].
function addMast(THREE, parts, foot, height, lean, tint) {
  const top = [foot[0] + lean, foot[1] + height, foot[2]];
  // A point on the mast, `share` of the way up.
  function onMast(share) {
    return [foot[0] + lean * share, foot[1] + height * share, foot[2]];
  }
  parts.push(barBetween(THREE, foot, onMast(0.55), 0.17, 0.13, 7, tint));
  parts.push(barBetween(THREE, onMast(0.55), top, 0.11, 0.06, 6, tint));
  const yard = onMast(0.86);
  parts.push(barBetween(THREE, [yard[0] - 0.75, yard[1] + 0.12, yard[2]], [yard[0] + 0.7, yard[1] - 0.06, yard[2]], 0.05, 0.05, 4, tint));
  parts.push(barBetween(THREE, [yard[0] - 0.5, yard[1] - 0.7, yard[2]], [yard[0] - 0.5, yard[1] + 0.35, yard[2]], 0.09, 0.09, 5, tint));
  for (let step = 0; step < 6; step += 1) {
    const rung = onMast(0.2 + step * 0.09);
    parts.push(barBetween(THREE, [rung[0] - 0.26, rung[1], rung[2]], [rung[0] + 0.26, rung[1], rung[2]], 0.025, 0.025, 4, tint));
  }
  return top;
}

// The beached ship's gear: the fallen wheelhouse, gallows at the stern, the
// mast and its wires, the bow pole, and the anchor on its chain.
function addShipGear(THREE, parts, quality) {
  const deckHeight = hullPoint(0.3, DECK_SHARE, 1)[1];
  const foreDeck = hullPoint(0.62, DECK_SHARE, 1)[1];
  // The wheelhouse, tipped over: two torn walls, a roof slid off, a frame.
  parts.push(plate(THREE, [2.6, 2.7, 0.12], [-3.2, deckHeight + 1.35, 1.5], [0.1, 0.1, 0.24], "#e0b8a0"));
  parts.push(plate(THREE, [2.4, 2.2, 0.12], [-3.4, deckHeight + 1.0, -1.5], [-0.12, -0.1, 0.2], "#8a5a48"));
  parts.push(plate(THREE, [0.12, 2.6, 3.0], [-1.9, deckHeight + 1.45, 0], [0.04, 0, 0.3], "#b8988a"));
  parts.push(plate(THREE, [3.4, 0.14, 3.8], [-3.7, deckHeight + 2.75, 0.1], [0.08, 0.06, 0.3], "#7a5a4c"));
  parts.push(plate(THREE, [1.5, 1.2, 0.1], [-5.3, deckHeight + 0.7, 1.7], [0.2, 0.2, -0.3], "#c8a08a"));
  parts.push(plate(THREE, [2.2, 1.1, 2.4], [-6.0, deckHeight + 0.4, -0.2], [0, 0.1, 0.06], "#7a6258"));
  for (let spike = 0; spike < 7; spike += 1) {
    const pointX = -4.6 + spike * 0.52;
    parts.push(plate(THREE, [0.42, 0.7 + (spike % 3) * 0.45, 0.06], [pointX, deckHeight + 2.5 + spike * 0.14, -1.35], [0.1, spike * 0.3, 0.2 + (spike % 2) * 0.24], "#5c4238"));
  }
  // Gallows at the stern: paired posts with heads, one pair leaning.
  for (const post of [[-10.6, 1.9, 0.2, 3.0], [-9.7, 2.1, -0.2, 3.6], [-10.4, -2.0, 0.1, 3.3], [-8.4, 2.35, 0.55, 2.8]]) {
    const top = [post[0] + post[2], deckHeight + post[3], post[1]];
    parts.push(barBetween(THREE, [post[0], deckHeight - 1.4, post[1]], top, 0.17, 0.13, 6, "#4c3a32"));
    parts.push(plate(THREE, [0.44, 0.34, 0.36], top, [0.1, 0.4, 0.2], "#5c463c"));
  }
  parts.push(barBetween(THREE, [-10.4, deckHeight + 2.9, 1.9], [-10.3, deckHeight + 3.2, -2], 0.09, 0.09, 5, "#4c3a32"));
  // The mast on the foredeck, the pole at the bow, and the wires.
  const mastTop = addMast(THREE, parts, [3.4, foreDeck, 0.2], 6.6, 0.35, "#5c463a");
  const bow = hullPoint(0.965, 1, 1);
  const poleTop = [bow[0] + 0.25, bow[1] + 2.0, 0];
  parts.push(barBetween(THREE, [bow[0], bow[1] - 0.6, 0], poleTop, 0.07, 0.05, 5, "#5c463a"));
  const wires = [
    [mastTop, poleTop, 1.5], [[mastTop[0], mastTop[1] - 0.7, mastTop[2]], [-2.4, deckHeight + 3.5, 0.4], 1.1],
    [[mastTop[0], mastTop[1] - 0.2, mastTop[2]], [-3.6, deckHeight + 3.4, -0.9], 1.5], [mastTop, [2.2, foreDeck + 1.1, 3.0], 0.12], [mastTop, [5.2, foreDeck + 1.3, -2.6], 0.12],
    [[-10.4, deckHeight + 3.0, 1.9], [-3.6, deckHeight + 2.6, 1.2], 0.9],
  ];
  for (const wire of wires) {
    parts.push(wireBetween(THREE, wire[0], wire[1], wire[2], "#3a2e2a"));
  }
  addAnchor(THREE, parts, quality);
  const winch = barBetween(THREE, [6.2, foreDeck + 0.5, -0.9], [6.2, foreDeck + 0.5, 0.9], 0.42, 0.42, 9, "#6a5044");
  parts.push(winch);
}

// The hawse pipe at the bow, its rusted chain down to the sand, and the old
// stockless anchor lying at the end of it.
function addAnchor(THREE, parts, quality) {
  const hawse = hullPoint(0.865, 0.6, 1);
  const outward = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0.62, 0));
  const lip = new THREE.TorusGeometry(0.5, 0.13, 6, countFor(quality, 18, 14, 10));
  const pit = new THREE.CircleGeometry(0.5, 14);
  for (const entry of [[lip, "#6a4234"], [pit, "#120c0a"]]) {
    entry[0].applyQuaternion(outward);
    entry[0].translate(hawse[0], hawse[1], hawse[2] + 0.12);
    parts.push(shadeByHeight(THREE, entry[0], entry[1], entry[1], 0, 1));
  }
  // Two falls of chain: one down to the anchor, one lost in the sand (left
  // out on low).
  const falls = [
    [[hawse[0], hawse[1], hawse[2] + 0.2], [hawse[0] - 0.3, hawse[1] - 1.5, hawse[2] + 0.36], [hawse[0] - 0.9, hawse[1] - 2.7, hawse[2] + 0.95], [hawse[0] - 2.1, 0.55, hawse[2] + 1.9]],
    [[hawse[0], hawse[1], hawse[2] + 0.2], [hawse[0] + 0.12, hawse[1] - 1.2, hawse[2] + 0.4], [hawse[0] + 0.02, hawse[1] - 2.2, hawse[2] + 0.5], [hawse[0] - 0.2, 0.4, hawse[2] + 1.1]],
  ];
  const tangent = new THREE.Vector3();
  const forward = new THREE.Vector3(1, 0, 0);
  const lie = new THREE.Quaternion();
  const twist = new THREE.Quaternion();
  if (quality === "low") {
    falls.pop();
  }
  for (const fall of falls) {
    const curve = new THREE.CatmullRomCurve3(fall.map(function toVector(point) {
      return new THREE.Vector3(point[0], point[1], point[2]);
    }));
    const links = Math.round(curve.getLength() / 0.3);
    for (let link = 0; link <= links; link += 1) {
      const point = curve.getPointAt(link / links);
      curve.getTangentAt(link / links, tangent);
      const ring = new THREE.TorusGeometry(0.15, 0.048, countFor(quality, 5, 4, 3), countFor(quality, 9, 7, 6));
      ring.scale(1.4, 1, 1);
      twist.setFromAxisAngle(forward, (link % 2) * 1.57 + 0.4);
      ring.applyQuaternion(lie.setFromUnitVectors(forward, tangent).multiply(twist));
      ring.translate(point.x, point.y, point.z);
      parts.push(shadeByHeight(THREE, ring, "#c09078", "#c09078", 0, 1));
    }
  }
  const end = falls[0][3];
  parts.push(barBetween(THREE, end, [end[0] - 1.5, end[1] + 0.5, end[2] + 0.35], 0.13, 0.11, 7, "#b08874"));
  const crown = [end[0] - 1.6, end[1] + 0.5, end[2] + 0.35];
  parts.push(barBetween(THREE, [crown[0] - 0.1, crown[1] - 0.1, crown[2] - 0.75], [crown[0] + 0.1, crown[1] + 0.05, crown[2] + 0.75], 0.17, 0.17, 7, "#b08874"));
  for (const side of [-0.6, 0.6]) {
    parts.push(barBetween(THREE, [crown[0], crown[1], crown[2] + side], [crown[0] + 0.85, crown[1] + 0.75, crown[2] + side * 1.3], 0.15, 0.03, 5, "#b89078"));
  }
}

// The sunk wreck's gear: a leaning deckhouse with dark windows, its funnel,
// a tall mast amidships, and a boom fallen across the stern.
function addWreckGear(THREE, parts) {
  const deckHeight = hullPoint(0.3, DECK_SHARE, 1)[1];
  const foreDeck = hullPoint(0.6, DECK_SHARE, 1)[1];
  parts.push(plate(THREE, [5.4, 2.4, 4.2], [-5.2, deckHeight + 1.2, 0], [0, 0, 0], "#d8c4b8"));
  parts.push(plate(THREE, [6.2, 0.18, 5.0], [-5.1, deckHeight + 2.5, 0], [0.02, 0, 0.02], "#8a6a5a"));
  parts.push(plate(THREE, [3.2, 2.2, 3.4], [-4.2, deckHeight + 3.6, 0], [0, 0, 0.03], "#c8a898"));
  parts.push(plate(THREE, [3.9, 0.16, 4.1], [-4.1, deckHeight + 4.8, 0.1], [0.06, 0, 0.06], "#7a5a4c"));
  for (const side of [1, -1]) {
    for (let pane = 0; pane < 3; pane += 1) {
      parts.push(plate(THREE, [0.62, 0.8, 0.06], [-5.2 + pane * 1.0, deckHeight + 3.9, side * 1.72], [0, 0, 0.03], "#1c1616"));
      parts.push(plate(THREE, [0.5, 0.5, 0.06], [-7.0 + pane * 1.6, deckHeight + 1.5, side * 2.12], [0, 0, 0], "#1c1616"));
    }
  }
  parts.push(barBetween(THREE, [-7.0, deckHeight + 2.4, 0], [-7.4, deckHeight + 5.6, 0], 0.72, 0.62, 10, "#d09a80"));
  const mastTop = addMast(THREE, parts, [2.4, foreDeck, 0], 8.4, -0.5, "#5c463a");
  parts.push(barBetween(THREE, [2.2, foreDeck + 1.6, 0], [8.2, foreDeck + 4.4, 1.4], 0.1, 0.06, 5, "#5c463a"));
  const bow = hullPoint(0.96, 1, 1);
  parts.push(wireBetween(THREE, mastTop, [bow[0], bow[1] + 0.2, 0], 0.7, "#3a2e2a"));
  parts.push(wireBetween(THREE, mastTop, [-4.0, deckHeight + 4.9, 0], 1.0, "#3a2e2a"));
  parts.push(wireBetween(THREE, [mastTop[0], mastTop[1] - 1.2, 0], [-7.4, deckHeight + 5.6, 0], 1.6, "#3a2e2a"));
  parts.push(wireBetween(THREE, [8.2, foreDeck + 4.4, 1.4], [mastTop[0], mastTop[1] - 1.4, 0], 0.2, "#3a2e2a"));
}

// The bridge of a bigger ship on the point: stacked decks with dark, broken
// windows and rails, a leaning funnel on top, a fallen deckhouse beside it
// and a tall mast with wires. Built on its own axes, foot at y 0.
function addBridge(THREE, parts, quality) {
  const dark = "#1a1616";
  // The hull it stood on, mostly under the sand, with torn ends.
  parts.push(plate(THREE, [15, 2.6, 7.4], [-0.5, 0.9, 0], [0, 0, 0.015], "#7e6a62"));
  parts.push(plate(THREE, [4.4, 1.9, 6.4], [-9.2, 0.6, 0.2], [0, 0.12, 0.2], "#6e5a52"));
  parts.push(plate(THREE, [16.6, 0.24, 8.4], [-0.9, 2.3, 0], [0, 0, 0.015], "#8a6a5a"));
  // First and second decks, each with a slab that overhangs it.
  parts.push(plate(THREE, [9.6, 2.7, 5.8], [-3.2, 3.7, 0], [0, 0, 0.01], "#ccbcb2"));
  parts.push(plate(THREE, [11, 0.2, 7.2], [-3.3, 5.15, 0.1], [0.015, 0, 0.012], "#7a5a4c"));
  parts.push(plate(THREE, [5.0, 2.7, 4.6], [-2.4, 6.55, 0], [0, 0, 0.01], "#d0b0a0"));
  parts.push(plate(THREE, [6.2, 0.2, 5.8], [-2.4, 8.0, 0.05], [0.02, 0, -0.02], "#7a5a4c"));
  // The funnel, broken off at the top, with a ring and a torn lip.
  parts.push(barBetween(THREE, [-2.0, 8.0, 0], [-2.35, 11.9, 0], 1.5, 1.2, countFor(quality, 14, 10, 8), "#cca08c"));
  parts.push(barBetween(THREE, [-2.24, 10.7, 0], [-2.28, 11.15, 0], 1.38, 1.36, countFor(quality, 14, 10, 8), "#5a4238"));
  for (let shard = 0; shard < 7; shard += 1) {
    const angle = (shard / 7) * Math.PI * 2;
    parts.push(plate(THREE, [0.8, 0.8 + (shard % 3) * 0.5, 0.08], [-2.35 + Math.cos(angle) * 1.12, 12.1, Math.sin(angle) * 1.12], [0, Math.PI / 2 - angle, 0.12 * (shard % 2)], "#6a4a3c"));
  }
  // Windows, doors and the holes in the walls, a few skewed or missing.
  for (let pane = 0; pane < 6; pane += 1) {
    if (pane !== 3) {
      parts.push(plate(THREE, [0.85, 0.95, 0.1], [-7.1 + pane * 1.55, 4.0, 2.9], [0, 0, 0.02 * (pane % 3)], dark));
    }
  }
  for (let pane = 0; pane < 3; pane += 1) {
    parts.push(plate(THREE, [1.05, 0.85, 0.1], [-3.9 + pane * 1.45, 6.9, 2.3], [0, 0, 0], dark));
  }
  for (const hole of [[-6.4, 1.1, 1.5, 1.3], [-2.6, 0.9, 2.0, 1.5], [2.0, 1.2, 1.2, 1.7], [4.9, 1.0, 1.7, 1.3]]) {
    parts.push(plate(THREE, [hole[2], hole[3], 0.1], [hole[0], hole[1], 3.68], [0, 0, 0.05], dark));
  }
  // The fallen deckhouse to its right: walls under a buckled roof.
  parts.push(plate(THREE, [6.4, 2.3, 5.6], [5.6, 3.4, -0.2], [0, -0.06, -0.03], "#8e7466"));
  parts.push(plate(THREE, [4.6, 0.16, 6.8], [3.7, 4.75, 0], [0.05, 0, 0.09], "#9a7a68"));
  parts.push(plate(THREE, [4.8, 0.16, 6.6], [7.9, 4.35, 0.2], [0.1, 0.08, -0.26], "#a4938a"));
  parts.push(plate(THREE, [2.6, 1.7, 0.1], [4.6, 3.3, 2.75], [0, -0.06, 0], dark));
  parts.push(plate(THREE, [1.4, 1.2, 0.1], [7.4, 3.2, 2.7], [0, -0.06, 0], dark));
  parts.push(plate(THREE, [3.0, 2.0, 0.12], [9.9, 1.9, 2.2], [0.3, 0.3, -0.5], "#9a6a50"));
  // Posts under the slabs, rails, vents and the ladder up the side.
  for (const pointX of [-8.6, -5.4, -0.4, 1.9]) {
    parts.push(barBetween(THREE, [pointX, 2.3, 3.5], [pointX, 5.1, 3.5], 0.08, 0.08, 4, "#5a453c"));
  }
  if (quality !== "low") {
    addRailing(THREE, parts, [[-8.8, 5.2, -3], [-8.7, 5.2, 0], [-8.7, 5.2, 3.6], [-6.6, 5.2, 3.6], [-4.6, 5.2, 3.6]], "#4c3a32");
    addRailing(THREE, parts, [[-0.4, 5.2, 3.6], [1.0, 5.2, 3.6], [2.0, 5.2, 3.4]], "#4c3a32");
    addRailing(THREE, parts, [[-5.4, 8.1, 2.8], [-3.9, 8.1, 2.8], [-2.6, 8.1, 2.8]], "#4c3a32");
  }
  for (const vent of [[-7.4, 5.2, 0.9], [-6.2, 5.2, 1.3], [0.9, 5.2, 1.2], [3.6, 4.8, 1.1], [6.4, 4.8, 1.5]]) {
    parts.push(barBetween(THREE, [vent[0], vent[1], 1.2], [vent[0], vent[1] + vent[2], 1.2], 0.17, 0.17, 6, "#6e5448"));
    parts.push(plate(THREE, [0.5, 0.42, 0.62], [vent[0], vent[1] + vent[2], 1.35], [0.3, 0, 0], "#7a5c4e"));
  }
  const mastTop = addMast(THREE, parts, [3.0, 4.6, -1], 9.4, 0.1, "#4c3a32");
  const wires = [
    [mastTop, [-2.0, 11.7, 0.6], 1.3], [[mastTop[0], mastTop[1] - 0.8, -1], [-2.3, 11.0, 0.9], 1.6], [mastTop, [1.2, 5.2, 2.6], 0.1], [mastTop, [5.8, 5.0, 1.8], 0.15],
    [mastTop, [8.8, 4.2, 1.5], 0.4],
  ];
  for (const wire of wires) {
    parts.push(wireBetween(THREE, wire[0], wire[1], wire[2], "#3a2e2a"));
  }
  return mastTop;
}

/* ------------------------------------------------------------------ */
/* The left side                                                        */
/* ------------------------------------------------------------------ */

// The mooring posts, from the nearest out: [x, z, height, lean].
const POSTS = [[-9.1, -10.6, 4.3, 0.03], [-11.6, -16.8, 4.6, -0.02], [-13.6, -23.6, 4.5, 0.04], [-16.4, -31.5, 4.3, -0.05]];

// One mooring post: a bundle of old piles standing out of a banded jacket,
// with short broken piles round its foot.
function addMooringPost(THREE, parts, post, random, quality) {
  const first = parts.length;
  const height = post[2];
  const jacket = height * 0.6;
  const sides = countFor(quality, 14, 11, 8);
  parts.push(shadeByHeight(THREE, barBetween(THREE, [0, -1.6, 0], [0, jacket, 0], 0.52, 0.47, sides, "#ffffff"), "#5e5550", "#beb4ac", -1, jacket));
  for (const band of [0.32, jacket * 0.55, jacket - 0.12]) {
    parts.push(barBetween(THREE, [0, band, 0], [0, band + 0.16, 0], 0.57, 0.56, sides, "#7a665c"));
  }
  const pileCount = countFor(quality, 9, 8, 7);
  for (let pile = 0; pile < pileCount; pile += 1) {
    const angle = (pile / pileCount) * Math.PI * 2 + random() * 0.2;
    const top = height * (0.9 + random() * 0.12);
    const footX = Math.cos(angle) * 0.34;
    const footZ = Math.sin(angle) * 0.34;
    let tint = "#a89c94";
    if (pile % 3 === 1) {
      tint = "#c6bcb4";
    }
    parts.push(barBetween(THREE, [footX, jacket - 0.3, footZ], [footX * 0.58, top, footZ * 0.58], 0.125, 0.09, 6, tint));
  }
  parts.push(barBetween(THREE, [0, height * 0.82, 0], [0, height * 0.82 + 0.1, 0], 0.37, 0.36, sides, "#5e504a"));
  for (let stub = 0; stub < 5; stub += 1) {
    const angle = (stub / 5) * Math.PI * 2 + random() * 0.7;
    const reach = 0.72 + random() * 0.16;
    parts.push(barBetween(THREE, [Math.cos(angle) * reach, -1.6, Math.sin(angle) * reach], [Math.cos(angle) * reach * 0.96, 0.45 + random() * 0.75, Math.sin(angle) * reach * 0.96], 0.13, 0.12, 6, "#94847a"));
  }
  moveParts(parts, first, placeMatrix(THREE, [post[0], WATER_LEVEL, post[1]], [post[3], random() * 6, post[3]], 1));
}

// A street lamp: a thin pole with an arm reaching to one side.
function addStreetLamp(THREE, parts, foot, height, reach) {
  const top = [foot[0], foot[1] + height, foot[2]];
  const end = [foot[0] + reach, top[1] + 0.12, foot[2] + 0.2];
  parts.push(barBetween(THREE, foot, top, 0.1, 0.06, 6, "#5a4640"));
  parts.push(barBetween(THREE, top, end, 0.05, 0.04, 5, "#5a4640"));
  parts.push(barBetween(THREE, [foot[0], top[1] - 0.5, foot[2]], [foot[0] + reach * 0.4, top[1] + 0.03, foot[2] + 0.08], 0.025, 0.025, 4, "#5a4640"));
  parts.push(plate(THREE, [0.8, 0.13, 0.3], [end[0] + Math.sign(reach) * 0.3, end[1] - 0.04, end[2]], [0, 0, 0], "#4a3e3a"));
}

// What stands on the ground behind the sea wall: a dark store with a tank and
// pipes, rails along the edge and two lamps.
function addWallTop(THREE, context, parts) {
  const ground = groundAt(context, -27, -27) - 0.2;
  parts.push(plate(THREE, [6, 3.4, 9], [-31, ground + 1.7, -27], [0, 0.05, 0], "#5e4c46"));
  parts.push(plate(THREE, [7, 0.3, 10], [-30.8, ground + 3.5, -27], [0, 0.05, 0.03], "#43363a"));
  parts.push(plate(THREE, [2.6, 2.1, 3], [-26.8, ground + 1.0, -29.4], [0, 0.1, 0], "#6e564c"));
  parts.push(barBetween(THREE, [-26.6, ground, -24.6], [-26.6, ground + 2.9, -24.6], 1.0, 1.0, 12, "#7a5c50"));
  parts.push(barBetween(THREE, [-26.6, ground + 2.9, -24.6], [-26.6, ground + 3.3, -24.6], 1.0, 0.4, 12, "#6a4e44"));
  parts.push(barBetween(THREE, [-26.6, ground + 2.4, -24.6], [-30, ground + 4.1, -25.6], 0.14, 0.14, 6, "#6a4e44"));
  if (context.quality !== "low") {
    addRailing(THREE, parts, [[-24.6, ground, -21.5], [-24.6, ground, -24], [-24.8, ground, -26.5], [-25, ground, -29], [-25.4, ground, -31.5]], "#5a4640");
  }
  addStreetLamp(THREE, parts, [-24.8, ground, -23.5], 5.6, -1.8);
  addStreetLamp(THREE, parts, [-26.6, groundAt(context, -26.6, -36) - 0.2, -36], 6.2, 1.6);
}

// The leaning concrete slabs of the sea wall, along the left headland.
function addSeaWall(THREE, slabs, random) {
  const count = 11;
  for (let index = 0; index < count; index += 1) {
    const pointZ = -17.2 - index * 2.42;
    const pointX = shoreAt(LEFT_SHORE, pointZ) - WALL_INSET + 0.1;
    const height = 5.6 + random() * 0.7 - index * 0.08;
    const slab = new THREE.BoxGeometry(0.55, height, 2.3, 1, 3, 2);
    const position = slab.getAttribute("position");
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      // Chipped edges.
      position.setZ(vertex, position.getZ(vertex) + (fractalNoise(position.getY(vertex) * 2 + index * 5, position.getX(vertex) + 9, 81, 2) - 0.5) * 0.22);
    }
    slab.deleteAttribute("uv");
    slab.computeVertexNormals();
    slab.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(pointX, WATER_LEVEL + height / 2 - 0.5, pointZ),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((random() - 0.5) * 0.05, (random() - 0.5) * 0.08, 0.27 + (random() - 0.5) * 0.07)),
      new THREE.Vector3(1, 1, 1),
    ));
    slabs.push(slab);
  }
  // One slab slipped down the beach at the near end.
  const fallen = new THREE.BoxGeometry(0.5, 3.6, 2.1, 1, 2, 2);
  fallen.deleteAttribute("uv");
  fallen.applyMatrix4(placeMatrix(THREE, [-21.6, 0.9, -15.8], [0.15, -0.35, 0.75], 1));
  slabs.push(fallen);
}

// The posts and the wall, one mesh in the world-mapped stone: weathered
// grey, near black for the posts, and dark and wet at the waterline.
function addPostsAndWall(THREE, context) {
  const { random, quality, textures } = context;
  const parts = [];
  for (const post of POSTS) {
    addMooringPost(THREE, parts, post, random, quality);
  }
  addSeaWall(THREE, parts, random);
  const material = makeStoneMaterial(THREE, { map: textures.rock, mossMap: textures.moss, mossAmount: 0.3, mossStart: 0.85, scale: 0.3, strata: 0.1, wetBand: 1, colour: "#c4beba", roughness: 0.95, isLow: quality === "low" }, context.wetness).material;
  material.vertexColors = true;
  const mesh = new THREE.Mesh(joinGeometries(THREE, parts), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  context.group.add(mesh);
}

/* ------------------------------------------------------------------ */
/* Rocks, plants and litter                                             */
/* ------------------------------------------------------------------ */

// Where the flat layered rocks lie: [x, z, size, layers]. The first few are
// at the water's edge on the right, the rest on the point and by the wall.
const ROCK_SHELVES = [
  [9.4, -6.6, 1.0, 2], [11.6, -10.6, 1.5, 3], [13.6, -14.4, 1.2, 2], [7.4, -17.4, 0.9, 1], [5.6, -25, 1.3, 2], [3.8, -31.5, 1.9, 3], [1.2, -38.5, 1.7, 2],
  [-1.4, -46.5, 2.3, 3], [-4.4, -54, 1.6, 1], [-2.4, -57, 1.9, 2], [20.5, -21, 1.4, 2], [28.5, -19.5, 2.4, 3], [36, -33, 3.2, 3], [33.5, -25, 1.6, 2],
  [-20.4, -14.6, 2.4, 4], [-24.6, -15.6, 3.6, 5], [-17.8, -18.5, 1.3, 1], [-17.6, -26, 1.5, 2], [-8.6, -18.6, 1.0, 1], [-20.6, -42, 2.4, 3], [-16, -88, 1.8, 1], [-19.5, -90, 1.2, 1],
];

// The two low slabs on your own bank, at its left and right, clear of where
// anybody's fish lands: [x, z, size].
const NEAR_SLABS = [[-6.7, -2.6, 0.7], [7.0, -3.0, 0.85]];

// True where one of the slabs on your own bank lies, so nothing grows
// through it.
function isOnNearSlab(pointX, pointZ) {
  for (const near of NEAR_SLABS) {
    if (Math.hypot(pointX - near[0], pointZ - near[1]) < near[2] * 1.2) {
      return true;
    }
  }
  return false;
}

// Stacks of flat, worn slabs, sand lying on their tops. Returns where they
// darken the sand round them.
function addRockShelves(THREE, context) {
  const { group, random, quality, terrain } = context;
  const material = makeStoneMaterial(THREE, { map: context.textures.rock, mossMap: context.textures.moss, mossAmount: 0.8, mossStart: 0.9, scale: 0.42, strata: 0.34, wetBand: 1, colour: "#ffffff", roughness: 0.92, isLow: quality === "low" }, context.wetness).material;
  const layers = [[], []];
  const shadows = [];
  for (const shelf of ROCK_SHELVES) {
    let foot = groundAt(context, shelf[0], shelf[1]);
    if (foot < WATER_LEVEL - 0.25) {
      foot = WATER_LEVEL - 0.25;
    }
    let pointX = shelf[0];
    let pointZ = shelf[1];
    for (let layer = 0; layer < shelf[3]; layer += 1) {
      const size = shelf[2] * (1.12 - layer * 0.17) * (0.9 + random() * 0.25);
      const thickness = shelf[2] * (0.17 + random() * 0.09);
      layers[Math.floor(random() * 2)].push({
        x: pointX, y: foot + thickness * 0.5, z: pointZ, sx: size * (1 + random() * 0.45), sy: thickness, sz: size * (0.7 + random() * 0.25),
        rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.14, tiltZ: (random() - 0.5) * 0.14,
      });
      foot = foot + thickness * 1.25;
      pointX = pointX + (random() - 0.5) * shelf[2] * 0.6;
      pointZ = pointZ + (random() - 0.5) * shelf[2] * 0.4;
    }
    // A broken piece lying by it (never out in deep water, where it would
    // seem to float).
    const angle = random() * 6.3;
    const pieceX = shelf[0] + Math.cos(angle) * shelf[2] * 1.7;
    const pieceZ = shelf[1] + Math.sin(angle) * shelf[2] * 1.3;
    if (!isInPlayLane(pieceX, pieceZ) && groundAt(context, pieceX, pieceZ) > WATER_LEVEL - 0.35) {
      const size = shelf[2] * (0.25 + random() * 0.25);
      layers[0].push({ x: pieceX, y: Math.max(groundAt(context, pieceX, pieceZ), WATER_LEVEL - 0.15), z: pieceZ, sx: size * 1.3, sy: size * 0.5, sz: size, rotation: angle, tiltX: 0.1, tiltZ: 0.16 });
    }
    shadows.push([shelf[0], shelf[1], shelf[2] * 1.5, 0.4]);
  }
  // Two low slabs at the ends of your own bank, so close that they need a
  // finer shape of their own.
  const nearSlabs = [];
  for (const near of NEAR_SLABS) {
    const ground = terrain.heightAt(near[0], near[1]);
    nearSlabs.push({ x: near[0], y: ground + 0.03, z: near[1], sx: near[2] * 1.3, sy: 0.2, sz: near[2] * 0.8, rotation: near[0], tiltX: 0.05, tiltZ: -0.05 });
    nearSlabs.push({ x: near[0] + 0.2, y: ground + 0.19, z: near[1] - 0.06, sx: near[2] * 0.85, sy: 0.13, sz: near[2] * 0.55, rotation: 2.2 - near[0], tiltX: -0.05, tiltZ: 0.05 });
    terrain.darkenAround(near[0], near[1], near[2] * 1.4, 0.45);
  }
  const detail = countFor(quality, 4, 2, 1);
  for (let shape = 0; shape < 2; shape += 1) {
    const mesh = placeMany(THREE, group, makeMesaGeometry(THREE, 131 + shape * 6, detail), material, layers[shape]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  const nearMesh = placeMany(THREE, group, makeRockGeometry(THREE, 143, countFor(quality, 7, 5, 3), 0.8), material, nearSlabs);
  nearMesh.castShadow = true;
  nearMesh.receiveShadow = true;
  return shadows;
}

// Dry grass in clumps on the dunes and a little on your bank, and low
// grey-green shore plants in the lee of the ships and rocks.
function addDunePlants(THREE, context) {
  const { group, settings, random, quality, sway } = context;
  const seed = settings.seed;
  // Adds a plant to a list, if its spot is dry land.
  function plantAt(list, pointX, pointZ, size, spread) {
    const ground = groundAt(context, pointX, pointZ);
    if (ground < WATER_LEVEL + 0.17) {
      return;
    }
    const shade = 0.78 + random() * 0.36;
    list.push({ x: pointX, y: ground - 0.02, z: pointZ, sx: size * spread, sy: size, sz: size * spread, rotation: random() * 6.3, colour: shadeColour(THREE, shade) });
  }
  const tufts = [];
  const nearSpots = pickSpots(random, countFor(quality, 130, 85, 48), { minimumX: -13, maximumX: 13, nearZ: -0.7, farZ: -3 }, function inClump(pointX, pointZ) {
    return Math.abs(pointX) > 0.75 && !isOnNearSlab(pointX, pointZ) && fractalNoise(pointX * 0.8 + 30, pointZ * 0.8 + 30, seed + 2, 2) > 0.52;
  });
  for (const spot of nearSpots) {
    let size = 0.2 + random() * 0.22;
    if (Math.abs(spot.x) < 3.2) {
      size = 0.12 + random() * 0.1;
    }
    if (isInFishStrip(spot.x, spot.z)) {
      size = 0.07 + random() * 0.04;
    }
    plantAt(tufts, spot.x, spot.z, size, 0.8 + random() * 0.5);
  }
  const duneSpots = pickSpots(random, countFor(quality, 710, 250, 170), { minimumX: -30, maximumX: 52, nearZ: -8, farZ: -74 }, function onDune(pointX, pointZ) {
    return fractalNoise(pointX * 0.16 + 60, pointZ * 0.2 + 60, seed + 4, 3) > 0.51 && groundAt(context, pointX, pointZ) > WATER_LEVEL + 0.42;
  });
  for (const spot of duneSpots) {
    plantAt(tufts, spot.x, spot.z, 0.42 + random() * 0.5, 0.9 + random() * 0.6);
  }
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: countFor(quality, 11, 9, 7), height: 1, width: 0.032, spread: 0.12, lean: 0.75, baseColour: settings.tuftBase, tipColour: settings.tuftTip });
  placeMany(THREE, group, tuft, makeGrassMaterial(THREE, sway, 0.12, "grass"), tufts).receiveShadow = true;
  // The shore plants: broad, short, spreading leaves.
  const plants = [];
  for (const patch of [[19.5, -25.6, 3.2], [23.5, -21.6, 2.4], [11.4, -34, 2.6], [15.5, -14.5, 2.2], [10.5, -41, 3], [29, -21.5, 2.4], [-20.8, -17, 1.8], [-19.2, -30, 1.8], [5.6, -2.2, 0.5], [-4.9, -2.3, 0.5]]) {
    const count = countFor(quality, 12, 8, 5);
    for (let plant = 0; plant < count; plant += 1) {
      const angle = random() * 6.3;
      const reach = Math.sqrt(random()) * patch[2];
      let size = 0.34 + random() * 0.34;
      if (patch[2] < 1) {
        size = 0.13 + random() * 0.08;
      }
      plantAt(plants, patch[0] + Math.cos(angle) * reach, patch[1] + Math.sin(angle) * reach * 0.5, size, 1.25);
    }
  }
  const leaves = makeTuftGeometry(THREE, random, { bladeCount: countFor(quality, 20, 15, 11), height: 1, width: 0.13, spread: 0.3, lean: 1.0, baseColour: "#39402a", tipColour: "#8a9566" });
  placeMany(THREE, group, leaves, makeGrassMaterial(THREE, sway, 0.05, "grass"), plants).receiveShadow = true;
}

// The small stones on your bank, and the strand line: the twigs, dark weed and
// shells the last high waves left in a wavering line across it. All of them
// are one stone shape, stretched and tinted, so they are one draw call.
function addStrandLine(THREE, context) {
  const { group, settings, random, quality, terrain, textures } = context;
  const items = [];
  const pebbles = pickSpots(random, countFor(quality, 28, 16, 12), { minimumX: -9, maximumX: 9, nearZ: -1.6, farZ: -4.2 }, function besideTheFish(pointX, pointZ) {
    return !isInFishStrip(pointX, pointZ) && !isOnNearSlab(pointX, pointZ);
  });
  for (const spot of pebbles) {
    const size = 0.03 + random() * random() * 0.09;
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - size * 0.15, z: spot.z, sx: size * (1 + random() * 0.6), sy: size * 0.7, sz: size * (1 + random() * 0.4), rotation: random() * 6.3, colour: shadeColour(THREE, 0.75 + random() * 0.35) });
  }
  const scraps = countFor(quality, 104, 42, 36);
  for (let scrap = 0; scrap < scraps; scrap += 1) {
    const pointX = -9 + (scrap / scraps) * 18 + (random() - 0.5) * 0.9;
    const pointZ = -2.98 + (fractalNoise(pointX * 0.5, 4, settings.seed + 12, 2) - 0.5) * 0.8 + (random() - 0.5) * (0.08 + random() * 0.3);
    // A twig, unless it is a shell or a crumb of weed.
    let length = 0.02 + random() * random() * 0.12;
    let breadth = 0.004 + random() * 0.006;
    let height = breadth;
    let colour = new THREE.Color(0.52, 0.38, 0.28);
    const kind = random();
    if (kind < 0.18) {
      length = 0.012 + random() * 0.01;
      breadth = length * 0.8;
      height = length * 0.5;
      colour = new THREE.Color(1.7, 1.6, 1.45);
    } else if (kind < 0.5) {
      length = 0.012 + random() * 0.022;
      breadth = length * 0.5;
      height = 0.007;
      colour = new THREE.Color(0.34, 0.28, 0.2);
    }
    if (!isOnNearSlab(pointX, pointZ)) {
      items.push({ x: pointX, y: terrain.heightAt(pointX, pointZ) + height * 0.4, z: pointZ, sx: length, sy: height, sz: breadth, rotation: random() * 6.3, colour });
    }
  }
  const material = makeStoneMaterial(THREE, { map: textures.rock, mossMap: textures.moss, mossAmount: 0, mossStart: 0.9, scale: 0.9, strata: 0, wetBand: 1, colour: "#d8d4cc", roughness: 0.85, isLow: quality === "low" }, context.wetness).material;
  placeMany(THREE, group, makeRockGeometry(THREE, settings.seed + 9, countFor(quality, 1, 1, 0), 0.55), material, items).receiveShadow = true;
}

// Things the sea left on the sand: a float and drums, pipes, planks and a
// crate, half buried.
function addLitter(THREE, context, parts) {
  // A drum lying at a point, turned by `heading`.
  function drum(pointX, pointZ, heading, length, radius, tint) {
    const height = groundAt(context, pointX, pointZ) + radius * 0.55;
    const reachX = Math.cos(heading) * length * 0.5;
    const reachZ = Math.sin(heading) * length * 0.5;
    parts.push(barBetween(THREE, [pointX - reachX, height - 0.06, pointZ - reachZ], [pointX + reachX, height + 0.1, pointZ + reachZ], radius, radius, 11, tint));
    for (const share of [-0.35, 0, 0.35]) {
      const middleX = pointX + reachX * share * 2;
      const middleZ = pointZ + reachZ * share * 2;
      parts.push(barBetween(THREE, [middleX - reachX * 0.06, height + share * 0.08, middleZ - reachZ * 0.06], [middleX + reachX * 0.06, height + share * 0.08, middleZ + reachZ * 0.06], radius * 1.06, radius * 1.06, 11, tint));
    }
  }
  drum(20.4, -22.6, 0.5, 1.7, 0.42, "#e8b090");
  drum(13.2, -17.4, -0.6, 1.1, 0.34, "#8ea0b0");
  drum(17.8, -19.4, 1.2, 1.1, 0.34, "#c8a088");
  drum(-18.4, -23.4, 0.9, 1.1, 0.34, "#9a6a50");
  const crateGround = groundAt(context, 8.6, -44);
  parts.push(plate(THREE, [1.4, 1.1, 1.2], [8.6, crateGround + 0.35, -44], [0.12, 0.5, 0.2], "#6e6258"));
  for (const plank of [[14.5, -20.5, 2.8, 0.3], [19.6, -16.4, 3.2, -0.5], [12.4, -26.4, 2.4, 1.0], [25, -20.4, 2.2, 0.1], [-19.4, -20.8, 2.4, 0.8]]) {
    parts.push(plate(THREE, [plank[2], 0.07, 0.26], [plank[0], groundAt(context, plank[0], plank[1]) + 0.07, plank[1]], [0.05, plank[3], 0.05], "#a89a88"));
  }
  const pipeGround = groundAt(context, 27, -17);
  parts.push(barBetween(THREE, [25.4, pipeGround + 0.1, -16.6], [29.4, pipeGround + 0.55, -18], 0.2, 0.2, 9, "#a0644a"));
}

/* ------------------------------------------------------------------ */
/* The distance                                                         */
/* ------------------------------------------------------------------ */

// The Cosmodrome in the haze: the twin towers joined at the top, silos and
// blocks at their feet, a lattice pylon and masts. Returns one geometry.
function makeCosmodrome(THREE, random, quality) {
  const parts = [];
  const sides = countFor(quality, 16, 12, 8);
  const pale = "#a08a80";
  const rust = "#a4674e";
  for (const side of [-1, 1]) {
    parts.push(barBetween(THREE, [side * 6.4, -2, 0], [side * 6.4, 27, 0], 3.6, 3.5, sides, rust));
    parts.push(barBetween(THREE, [side * 6.4, 27, 0], [side * 6.4, 30, 0], 3.9, 2.6, sides, "#7a5648"));
    for (const level of [6, 13, 20]) {
      parts.push(barBetween(THREE, [side * 6.4, level, 0], [side * 6.4, level + 0.9, 0], 3.9, 3.9, sides, "#6a4c40"));
    }
    // The lift frame up the outside of each tower.
    parts.push(plate(THREE, [1.1, 24, 2.4], [side * 11, 11, 0.4], [0, 0, 0], "#7c5c50"));
    for (let level = 0; level < 5; level += 1) {
      parts.push(plate(THREE, [3.2, 0.5, 2.8], [side * 10.2, 4 + level * 4.8, 0.4], [0, 0, 0], "#6a4c40"));
    }
    // The bridge's haunches make an arch of the gap.
    parts.push(plate(THREE, [4, 1.6, 4], [side * 2.2, 26.2, 0], [0, 0, side * -0.4], "#7a5648"));
  }
  parts.push(plate(THREE, [14, 2.6, 5], [0, 27.8, 0], [0, 0, 0], "#7a5648"));
  parts.push(plate(THREE, [5, 1.4, 4], [0.6, 29.7, 0], [0, 0, 0], "#6a4c40"));
  for (let block = 0; block < 17; block += 1) {
    const width = 4 + random() * 9;
    const height = 4 + random() * 9;
    parts.push(plate(THREE, [width, height, 6], [-24 + block * 5.4 + random() * 3, height / 2 - 2, -6 + random() * 16], [0, random() * 0.4, 0], pale));
  }
  for (const silo of [[-17, 3, 13], [21, 4, 15], [30, 2.6, 18], [52, 3.4, 12]]) {
    parts.push(barBetween(THREE, [silo[0], -2, 4], [silo[0], silo[2], 4], silo[1], silo[1], sides, rust));
    parts.push(barBetween(THREE, [silo[0], silo[2], 4], [silo[0], silo[2] + 1.6, 4], silo[1], silo[1] * 0.3, sides, pale));
  }
  for (const mast of [[-13, 21], [16, 25], [38, 22], [43, 17]]) {
    parts.push(barBetween(THREE, [mast[0], 0, 2], [mast[0], mast[1], 2], 0.4, 0.16, 5, "#6a4c40"));
  }
  // The pylon: four legs drawing in, cross-braced, with two arms.
  const pylonX = 66;
  for (let level = 0; level < 6; level += 1) {
    const low = 4 - level * 0.58;
    const high = low - 0.58;
    for (const sideX of [-1, 1]) {
      for (const sideZ of [-1, 1]) {
        parts.push(barBetween(THREE, [pylonX + sideX * low, level * 5, sideZ * low], [pylonX + sideX * high, level * 5 + 5, sideZ * high], 0.3, 0.28, 4, "#7a5a4e"));
      }
      parts.push(barBetween(THREE, [pylonX - sideX * low, level * 5, low], [pylonX + sideX * high, level * 5 + 5, high], 0.17, 0.17, 4, "#7a5a4e"));
    }
  }
  parts.push(barBetween(THREE, [pylonX - 7, 27, 0], [pylonX + 7, 27, 0], 0.35, 0.35, 4, "#7a5a4e"));
  parts.push(barBetween(THREE, [pylonX - 5, 22, 0], [pylonX + 5, 22, 0], 0.35, 0.35, 4, "#7a5a4e"));
  return joinGeometries(THREE, parts);
}

// Low land along the horizon, thin and pale: [middle x, z, half width,
// height] for each piece, highest in its middle and gone at its ends.
function makeFarLand(THREE, seed) {
  const strips = [];
  for (const piece of [[-150, -268, 120, 4.5], [-42, -290, 70, 2.6], [150, -215, 125, 15], [96, -185, 70, 7]]) {
    const positions = [];
    const indices = [];
    const columns = 60;
    for (let column = 0; column <= columns; column += 1) {
      const across = (column / columns) * 2 - 1;
      const envelope = Math.pow(Math.max(0, 1 - across * across), 0.6);
      const pointX = piece[0] + across * piece[2];
      const top = piece[3] * envelope * (0.35 + 1.0 * fractalNoise(pointX * 0.045 + 90, piece[1], seed + 40, 4));
      positions.push(pointX, -2, piece[1], pointX, top - 0.3, piece[1]);
      if (column < columns) {
        const first = column * 2;
        indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
      }
    }
    strips.push(geometryFrom(THREE, positions, indices, null, null));
  }
  return joinGeometries(THREE, strips);
}

// The bank of heaped clouds round the horizon: the inside of a wide drum.
// Its material is handed to the weather, which greys and thins it.
function addCloudBank(THREE, context) {
  let width = 1024;
  if (context.quality !== "high") {
    width = 512;
  }
  const texture = textureFrom(THREE, paintOnce("clouds", width, width / 4, paintCloudBank), false, false);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, side: THREE.BackSide });
  const spread = 2.5;
  const drum = new THREE.CylinderGeometry(520, 520, 230, 32, 1, true, Math.PI - spread / 2, spread);
  // Seen from inside, the picture runs the other way round.
  const uv = drum.getAttribute("uv");
  for (let index = 0; index < uv.count; index += 1) {
    uv.setX(index, 1 - uv.getX(index));
  }
  const mesh = new THREE.Mesh(drum, material);
  mesh.position.set(0, 100, 0);
  mesh.renderOrder = -8;
  context.group.add(mesh);
  return material;
}

/* ------------------------------------------------------------------ */
/* Gulls                                                                */
/* ------------------------------------------------------------------ */

// Gulls wheeling over the wreck: a bent pair of wings each, all in one draw
// call. Returns { move(clock), setHidden(isHidden) }.
function addGulls(THREE, context) {
  const count = countFor(context.quality, 7, 5, 3);
  const wings = geometryFrom(THREE, [
    0, 0, 0.34, 0, 0, -0.34, 0.72, 0.2, 0.06, 0.7, 0.18, -0.24, 1.55, 0.02, -0.34,
    -0.72, 0.2, 0.06, -0.7, 0.18, -0.24, -1.55, 0.02, -0.34,
  ], [0, 2, 1, 1, 2, 3, 2, 4, 3, 0, 1, 5, 1, 6, 5, 5, 6, 7], null, null);
  const mesh = new THREE.InstancedMesh(wings, new THREE.MeshLambertMaterial({ color: "#e9e6e0", emissive: "#4c5054", side: THREE.DoubleSide }), count);
  mesh.frustumCulled = false;
  const gulls = [];
  for (let index = 0; index < count; index += 1) {
    gulls.push({
      centreX: -6 + (context.random() - 0.5) * 34, centreZ: -50 - context.random() * 22, height: 9 + context.random() * 9, radius: 6 + context.random() * 10,
      speed: 0.16 + context.random() * 0.12, phase: context.random() * 6.3,
    });
  }
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler(0, 0, 0, "YXZ");
  const scale = new THREE.Vector3();
  // Puts every gull where it is at `clock` seconds: round its circle, banking
  // inward, beating its wings now and then.
  function move(clock) {
    for (let index = 0; index < count; index += 1) {
      const gull = gulls[index];
      const angle = gull.phase + clock * gull.speed;
      position.set(gull.centreX + Math.cos(angle) * gull.radius, gull.height + Math.sin(angle * 1.7) * 1.2, gull.centreZ + Math.sin(angle) * gull.radius);
      turn.setFromEuler(angles.set(0, -angle, -0.35));
      const beating = Math.max(0, Math.sin(clock * 0.5 + gull.phase * 3));
      scale.set(0.85, 0.7 + beating * 1.5 * Math.sin(clock * 9 + gull.phase), 0.85);
      mesh.setMatrixAt(index, matrix.compose(position, turn, scale));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  move(0);
  context.group.add(mesh);
  return {
    move,
    setHidden(isHidden) {
      mesh.visible = !isHidden;
    },
  };
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Where the ships lie: the beached one, the wreck in the shallows, the one
// far behind, and the bridge on the point. Each is [x, z], then its roll,
// heading and pitch, its size and how deep it is sunk (metres).
const BEACHED_SHIP = { x: 17.6, z: -34, turn: [-0.04, -0.75, 0.03], size: 1, sunk: 1.4 };
const SUNK_WRECK = { x: -9, z: -56, turn: [0.17, -2.42, 0.13], size: 0.86, sunk: 2.2 };
const FAR_SHIP = { x: 63, z: -66, turn: [0.12, -0.7, 0.1], size: 0.9, sunk: 1.2 };
const BRIDGE = { x: 6.4, z: -64, turn: [0.01, 0.16, 0.015], size: 1.08, sunk: 0.5 };

// Swaps the ground's grass for sand: the shared ground shader then paints
// beach where it would paint lawn. `sand` is the painted canvas's texture.
function laySand(context, sand) {
  const uniforms = context.terrain.uniforms;
  uniforms.grassMap.value = sand;
  // The average brightness of the painted sand (linear), which the shader
  // measures its close-up grain against.
  uniforms.detailMean.value.x = 0.31;
}

// Builds the ships, posts and every other metal thing, joined by material:
// one mesh of painted hulls and one of rusted metal. Returns the materials.
function addMetalwork(THREE, context) {
  const { group, quality, random, settings } = context;
  const hulls = [];
  const metal = [];
  // Puts a hull down at a place, with its trim and whatever gear is given.
  function layShip(ship, tint, addGear) {
    let ground = WATER_LEVEL;
    if (ship !== SUNK_WRECK) {
      ground = groundAt(context, ship.x, ship.z);
    }
    const matrix = placeMatrix(THREE, [ship.x, ground - ship.sunk, ship.z], ship.turn, ship.size);
    hulls.push(makeHull(THREE, quality, tint).applyMatrix4(matrix));
    const first = metal.length;
    addHullTrim(THREE, metal, quality);
    if (addGear !== null) {
      addGear(THREE, metal, quality);
    }
    moveParts(metal, first, matrix);
    return matrix;
  }
  const shipMatrix = layShip(BEACHED_SHIP, "#ffffff", addShipGear);
  layShip(SUNK_WRECK, "#e6d0c0", addWreckGear);
  layShip(FAR_SHIP, "#d8b8a4", null);
  const firstBridge = metal.length;
  const mastTop = addBridge(THREE, metal, quality);
  const bridgeMatrix = placeMatrix(THREE, [BRIDGE.x, groundAt(context, BRIDGE.x, BRIDGE.z) - BRIDGE.sunk, BRIDGE.z], BRIDGE.turn, BRIDGE.size);
  moveParts(metal, firstBridge, bridgeMatrix);
  // Wires from the bridge's mast to the beached ship's stern.
  const far = new THREE.Vector3(mastTop[0], mastTop[1], mastTop[2]).applyMatrix4(bridgeMatrix);
  for (const end of [[-10.4, 7.6, 1.9], [-10.3, 7.8, -2]]) {
    const near = new THREE.Vector3(end[0], end[1], end[2]).applyMatrix4(shipMatrix);
    metal.push(wireBetween(THREE, [far.x, far.y, far.z], [near.x, near.y, near.z], 2.2 + end[2] * 0.2, "#3a2e2a"));
  }
  addWallTop(THREE, context, metal);
  addLitter(THREE, context, metal);
  let hullWidth = 1024;
  let metalWidth = 512;
  if (quality === "low") {
    hullWidth = 512;
    metalWidth = 256;
  }
  const hullMap = textureFrom(THREE, paintOnce("hull", hullWidth, hullWidth / 2, paintHull), true, false);
  const metalMap = textureFrom(THREE, paintOnce("metal", metalWidth, metalWidth, paintMetal), true, true);
  const hullMaterial = landmarkMaterial(THREE, context, { map: hullMap, vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, alphaTest: 0.5 }, settings.landmarkHaze);
  const metalMaterial = landmarkMaterial(THREE, context, { map: metalMap, vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }, settings.landmarkHaze);
  for (const pair of [[hulls, hullMaterial], [metal, metalMaterial]]) {
    const mesh = new THREE.Mesh(joinGeometries(THREE, pair[0]), pair[1]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // The far towers share the plate, under a thicker haze.
  const farMaterial = landmarkMaterial(THREE, context, { map: metalMap, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }, 0.62);
  const cosmodrome = new THREE.Mesh(makeCosmodrome(THREE, random, quality), farMaterial);
  cosmodrome.position.set(57, 1, -165);
  cosmodrome.scale.setScalar(1.2);
  cosmodrome.rotation.y = -0.2;
  group.add(cosmodrome);
  return [hullMaterial, metalMaterial];
}

// The Forgotten Shore.
export function build(THREE, context) {
  const { group, settings, quality, terrain, extras } = context;
  // The sky is made by now; what is left in the settings is what the sea
  // mirrors. Its own is greyer than the blue overhead.
  const seaLook = forgottenShoreLook.water;
  Object.assign(settings, { zenith: seaLook.zenith, horizon: seaLook.horizon });
  let sandWidth = 512;
  if (quality === "low") {
    sandWidth = 256;
  }
  const sand = textureFrom(THREE, paintOnce("sand", sandWidth, sandWidth, paintSand), true, true);
  sand.anisotropy = context.textures.grass.anisotropy;
  laySand(context, sand);
  const shadows = addRockShelves(THREE, context);
  shadows.push([15, -34, 5, 0.3], [20, -28.5, 4.6, 0.38], [24, -25, 3.4, 0.4], [6, -61, 8, 0.4], [-23, -26, 3, 0.35]);

  // The headlands, on the same ground material as the bank.
  const rows = countFor(quality, 110, 76, 52);
  const columns = countFor(quality, 64, 44, 30);
  const right = makeLand(THREE, { points: RIGHT_SHORE, side: 1, heightOf: rightHeight, reach: 110, rows, columns }, settings.seed, shadows);
  const left = makeLand(THREE, { points: LEFT_SHORE, side: -1, heightOf: leftHeight, reach: 70, rows: Math.round(rows * 0.6), columns }, settings.seed, shadows);
  const land = new THREE.Mesh(joinGeometries(THREE, [right.ground, left.ground]), terrain.mesh.material[0]);
  land.receiveShadow = true;
  group.add(land);
  const foamMap = textureFrom(THREE, paintOnce("foam", 512, 64, paintFoam), true, false);
  const foamMaterial = new THREE.MeshLambertMaterial({ map: foamMap, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  // The sand is only ever in the ground's uniforms, so it goes with the foam.
  foamMaterial.addEventListener("dispose", function freeSand() {
    sand.dispose();
  });
  const foam = new THREE.Mesh(joinGeometries(THREE, [right.foam, left.foam]), foamMaterial);
  foam.renderOrder = 1;
  group.add(foam);

  const metals = addMetalwork(THREE, context);
  addPostsAndWall(THREE, context);
  addDunePlants(THREE, context);
  addStrandLine(THREE, context);

  const farLand = new THREE.Mesh(makeFarLand(THREE, settings.seed), landmarkMaterial(THREE, context, { color: "#7d7466", roughness: 1 }, 0.78));
  group.add(farLand);
  const clouds = addCloudBank(THREE, context);
  const gulls = addGulls(THREE, context);

  extras.animate = function animate(clock) {
    // The foam creeps up the sand and slides back.
    foamMap.offset.y = -0.1 + 0.13 * Math.sin(clock * 0.9);
    foamMap.offset.x = clock * 0.004;
    gulls.move(clock);
  };
  extras.setWeather = function setWeather(weather) {
    // Wet metal is darker and shinier; the clouds go grey, then into the rain.
    for (const material of metals) {
      material.color.setScalar(1 - 0.3 * weather.wetness);
      material.roughness = 0.8 - 0.35 * weather.wetness;
    }
    clouds.color.setScalar(1 - 0.5 * weather.cloudiness + weather.lightningGlow * 0.3);
    clouds.opacity = 1 - 0.85 * weather.cloudiness;
    gulls.setHidden(weather.storminess > 0.5);
  };
}

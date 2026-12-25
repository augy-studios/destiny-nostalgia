// Explore: what everything round the Farm's lake is painted with: the tiling
// surfaces, the leaves and boughs, the air between here and the mountains, and
// the materials that put them together.
//
// Far off, colours are written as they should look on the screen, in the same
// way as the pond's own pictures (js/fishing/scene-paintings.js).

import { shownCode } from "../../fishing/scene-paintings.js";
import { countFor } from "../../fishing/scene-parts.js";
import { makeNoiseTile, noiseAt } from "../../fishing/scene-rock-paint.js";
import { smoothStep } from "../../fishing/scene-terrain.js";

// The farmhouse's roof, which bearings and distances are measured from.
export const HOUSE = { x: -27, z: 32 };
// Where the sun stands, as the pond's own light has it.
export const SUN_WAY = [-0.0685, 0.1957, -0.9783];

// The surfaces of the two kinds of made things. The first kind is wood, sheet
// iron, masonry and shingles, the second rock, painted steel, brick and rust.
export const PLANK = 0;
export const SHEET = 1;
export const STONE = 2;
export const SHINGLE = 3;
export const ROCK = 0;
export const STEEL = 1;
export const BRICK = 2;
export const RUST = 3;

// A look for makePile: which surface, metres one picture covers, colour shares,
// and how much moss grows on what faces up, 0 to 1.
export function lookOf(surface, tile, colour, moss = 0, isTurned = false) {
  return { surface: surface + moss * 0.4, tile, colour, isTurned };
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */

// Fills a square canvas point by point. colourAt(across, down) gets places from
// 0 to 256 and gives [red, green, blue], 0 to 255.
function fillPoints(pen, size, colourAt) {
  const image = pen.createImageData(size, size);
  const step = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const colour = colourAt(column * step, row * step);
      const spot = (row * size + column) * 4;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
}

// Mixes two colours of three parts.
function mixed(first, second, share) {
  return [first[0] + (second[0] - first[0]) * share, first[1] + (second[1] - first[1]) * share, first[2] + (second[2] - first[2]) * share];
}

// The same colour, lighter or darker.
function lit(colour, light) {
  return [colour[0] * light, colour[1] * light, colour[2] * light];
}

// Old grey boards that run up the picture, eight side by side.
function paintPlanks(pen, size, tile) {
  fillPoints(pen, size, function boardAt(across, down) {
    const board = Math.floor(across / 32);
    const inside = (across % 32) / 32;
    const grain = noiseAt(tile, across * 11 + board * 37, down * 1);
    const broad = noiseAt(tile, across * 2 + board * 61, down + board * 90);
    let light = (0.6 + 0.42 * grain + 0.3 * (broad - 0.5)) * (0.86 + 0.28 * noiseAt(tile, board * 47 + 3, 11));
    const edge = Math.min(inside, 1 - inside);
    light = light * (0.24 + 0.76 * smoothStep(0.008, 0.055, edge));
    const jointed = Math.abs(((down + board * 97) % 256) - 128);
    light = light * (0.4 + 0.6 * smoothStep(0.5, 2.4, jointed));
    return lit(mixed([164, 146, 124], [126, 112, 88], broad), light);
  });
}

// Corrugated iron, its waves running up the picture, eaten by rust.
function paintSheetIron(pen, size, tile) {
  fillPoints(pen, size, function sheetAt(across, down) {
    const wave = 0.5 + 0.5 * Math.cos((across / 256) * Math.PI * 2 * 14);
    const eaten = noiseAt(tile, across + 30, down * 1 + 10);
    const fine = noiseAt(tile, across * 9 + 7, down * 4 + 80);
    const run = noiseAt(tile, across * 6 + 120, down * 1 + 60);
    const old = smoothStep(0.3, 0.66, eaten * 0.62 + run * 0.38);
    let colour = mixed([168, 116, 82], [98, 66, 50], old);
    colour = mixed(colour, [150, 140, 128], 0.6 * smoothStep(0.64, 0.8, noiseAt(tile, across + 150, down + 200) * 0.7 + fine * 0.3));
    let light = (0.52 + 0.54 * wave) * (0.76 + 0.44 * fine);
    if (down % 128 < 3) {
      light = light * 0.55;
    }
    return lit(colour, light);
  });
}

// Old walls: dark plaster that has come off small bricks in places.
function paintMasonry(pen, size, tile) {
  fillPoints(pen, size, function wallAt(across, down) {
    const row = Math.floor(down / 5.12);
    const shift = (row % 2) * 6.4;
    const along = (across + shift) % 12.8;
    const upright = down % 5.12;
    const joint = Math.min(along, 12.8 - along, upright, 5.12 - upright);
    const block = noiseAt(tile, Math.floor(((across + shift) % 256) / 12.8) * 53 + row * 31, row * 71);
    const fine = noiseAt(tile, across * 3 + 70, down * 3 + 40);
    const brick = lit(mixed([148, 82, 60], [96, 66, 56], block), (0.62 + 0.5 * fine) * (0.55 + 0.45 * smoothStep(0.2, 0.9, joint)));
    const plaster = lit(mixed([150, 138, 112], [112, 108, 92], noiseAt(tile, across + 90, down + 20)), 0.72 + 0.4 * fine);
    const bare = smoothStep(0.56, 0.62, noiseAt(tile, across + 11, down + 77) + 0.16 * (fine - 0.5));
    const crack = Math.abs(noiseAt(tile, across * 2 + 31, down * 2 + 9) - 0.5);
    const wall = mixed(lit(plaster, 0.6 + 0.4 * smoothStep(0.002, 0.012, crack)), brick, bare);
    return lit(wall, 0.6 + 0.6 * noiseAt(tile, across * 2 + 200, down + 9));
  });
}

// Shingles in rows, broken here and there.
function paintShingles(pen, size, tile) {
  fillPoints(pen, size, function shingleAt(across, down) {
    const row = Math.floor(down / 16);
    const shift = (row % 2) * 9;
    const piece = Math.floor(((across + shift) % 256) / 18.2857);
    const inside = ((across + shift) % 18.2857) / 18.2857;
    const tone = noiseAt(tile, piece * 67 + row * 29, row * 83 + piece * 13);
    const drop = (down % 16) / 16;
    const ragged = 0.84 + 0.14 * tone;
    let light = 0.5 + 0.62 * tone + 0.14 * noiseAt(tile, across * 9, down * 9);
    light = light * (0.34 + 0.66 * smoothStep(0.02, 0.1, Math.min(inside, 1 - inside)));
    light = light * (1.1 - 0.35 * (1 - drop));
    if (drop > ragged) {
      light = light * 0.34;
    }
    return lit(mixed([134, 118, 98], [112, 82, 62], tone), light);
  });
}

// Pale rock worn smooth, in broad planes with a few long cracks, and patches of
// lichen and ochre.
function paintCliff(pen, size, tile) {
  fillPoints(pen, size, function rockAt(across, down) {
    const bend = noiseAt(tile, across + 5, down + 9) * 60;
    const lumps = noiseAt(tile, across + 60 + bend * 0.4, down + bend * 0.5);
    const fine = noiseAt(tile, across * 3 + 17, down * 3 + 70);
    const long = Math.abs(noiseAt(tile, across + bend * 0.5, down + 140) - 0.5);
    const short = Math.abs(noiseAt(tile, across * 2 + 140, down * 2 + bend) - 0.5);
    const isCracked = smoothStep(0.42, 0.6, noiseAt(tile, across + 100, down + 33));
    let colour = mixed([176, 168, 146], [128, 122, 108], lumps);
    colour = mixed(colour, [168, 132, 78], 0.5 * smoothStep(0.52, 0.78, noiseAt(tile, across + 180, down + 210)));
    colour = mixed(colour, [122, 122, 78], 0.4 * smoothStep(0.55, 0.75, noiseAt(tile, across * 2 + 9, down * 2 + 60)));
    let light = 0.62 + 0.34 * lumps + 0.26 * fine;
    light = light * (0.55 + 0.45 * smoothStep(0.0, 0.012, long)) * (0.86 + 0.28 * noiseAt(tile, across * 6 + 40, down * 6)) * (1 - 0.32 * isCracked * smoothStep(0.012, 0.002, short));
    return lit(colour, light);
  });
}

// Pale painted steel in plates, chipped along its seams.
function paintSteel(pen, size, tile) {
  fillPoints(pen, size, function plateAt(across, down) {
    const seam = Math.min(across % 64, 64 - (across % 64), down % 128, 128 - (down % 128));
    const chips = noiseAt(tile, across + 20, down) * 0.62 + noiseAt(tile, across * 3 + 8, down * 3) * 0.32 + 0.16 * smoothStep(7, 0, seam);
    const run = noiseAt(tile, across * 3 + 90, down * 1);
    let colour = mixed([206, 200, 186], [170, 164, 150], noiseAt(tile, across * 2, down * 2 + 50));
    colour = mixed(colour, [132, 78, 48], 0.7 * smoothStep(0.66, 0.74, chips));
    colour = mixed(colour, [150, 118, 90], 0.3 * smoothStep(0.56, 0.85, run));
    return lit(colour, (0.72 + 0.28 * smoothStep(0.4, 1.7, seam)) * (0.88 + 0.2 * noiseAt(tile, across * 11, down * 11)));
  });
}

// Red brown bricks.
function paintBricks(pen, size, tile) {
  fillPoints(pen, size, function brickAt(across, down) {
    const row = Math.floor(down / 16);
    const shift = (row % 2) * 16;
    const along = (across + shift) % 32;
    const upright = down % 16;
    const joint = Math.min(along, 32 - along, upright, 16 - upright) + 1.2 * (noiseAt(tile, across * 9, down * 9) - 0.5);
    const tone = noiseAt(tile, Math.floor(((across + shift) % 256) / 32) * 59 + row * 37, row * 91);
    const brick = lit(mixed([164, 92, 66], [112, 74, 62], tone), 0.66 + 0.5 * noiseAt(tile, across * 7 + 9, down * 7));
    const mortar = lit([150, 140, 124], 0.62 + 0.4 * noiseAt(tile, across * 8 + 50, down * 8));
    return mixed(mortar, brick, smoothStep(0.6, 1.8, joint));
  });
}

// Thick plate iron, orange where the old paint holds and dark where it's gone.
function paintRust(pen, size, tile) {
  fillPoints(pen, size, function rustAt(across, down) {
    const eaten = noiseAt(tile, across + 60, down + 150) * 0.65 + noiseAt(tile, across * 3, down * 3) * 0.35;
    const run = noiseAt(tile, across * 3 + 30, down * 1 + 80);
    const seam = Math.min(down % 85.34, 85.34 - (down % 85.34), across % 128, 128 - (across % 128));
    let colour = mixed([152, 98, 64], [84, 60, 48], smoothStep(0.36, 0.68, eaten));
    colour = mixed(colour, [116, 62, 36], 0.6 * smoothStep(0.52, 0.72, run));
    return lit(colour, (0.72 + 0.4 * noiseAt(tile, across * 10, down * 10 + 9)) * (0.55 + 0.45 * smoothStep(0.4, 2.2, seam)));
  });
}

// A tile of noise for the shaders: red is broad and soft, green is a sky of
// small rippled clouds, blue is heaps, all from 0 to 255.
function paintNoise(pen, size, tile) {
  fillPoints(pen, size, function cloudAt(across, down) {
    const bend = noiseAt(tile, across + 20, down + 90) * 46;
    const cells = noiseAt(tile, across * 5 + bend, down * 3 + bend * 0.6);
    const rows = 0.5 + 0.5 * Math.sin((down / 256) * Math.PI * 2 * 13 + bend * 0.3);
    const heaps = 1 - Math.abs(noiseAt(tile, across * 2 + 9, down * 2 + 130) * 2 - 1);
    return [255 * noiseAt(tile, across, down), 255 * (cells * 0.72 + rows * 0.28), 255 * (heaps * 0.6 + 0.4 * noiseAt(tile, across * 5 + 60, down * 5))];
  });
}

/* ------------------------------------------------------------------ */
/* The surfaces                                                         */
/* ------------------------------------------------------------------ */

// Paints one square picture and makes a texture of it. `isColour` is false for
// one that only shaders read.
function makeTexture(THREE, size, paint, tile, isColour, anisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext("2d"), size, tile);
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

// Paints everything. Resolves to { tile (a noise tile for the builders), noise,
// farm: [4 textures], ground: [4 textures], dispose() }.
export async function paintSurfaces(THREE, quality, random, breathe) {
  const tile = makeNoiseTile(random);
  const large = countFor(quality, 1024, 512, 256);
  const small = countFor(quality, 512, 256, 256);
  const anisotropy = countFor(quality, 8, 4, 2);
  const farm = [];
  const ground = [];
  for (const [paint, size] of [[paintPlanks, small], [paintSheetIron, large], [paintMasonry, large], [paintShingles, small]]) {
    farm.push(makeTexture(THREE, size, paint, tile, true, anisotropy));
    await breathe();
  }
  for (const [paint, size] of [[paintCliff, large], [paintSteel, small], [paintBricks, small], [paintRust, small]]) {
    ground.push(makeTexture(THREE, size, paint, tile, true, anisotropy));
    await breathe();
  }
  const noise = makeTexture(THREE, 256, paintNoise, tile, false, 1);
  await breathe();
  return {
    tile,
    noise,
    farm,
    ground,
    dispose() {
      for (const texture of farm.concat(ground, [noise])) {
        texture.dispose();
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

// Where each thing is on the picture of plants: [left, foot, right, top], 0 to 1.
export const CELL = {
  bough: [0.004, 0.508, 0.496, 0.992],
  spruce: [0.506, 0.008, 0.744, 0.992],
  leaves: [0.004, 0.008, 0.246, 0.492],
  grass: [0.254, 0.008, 0.496, 0.492],
  bark: [0.76, 0.52, 0.99, 0.98],
  amber: [0.754, 0.008, 0.996, 0.492],
};

// Draws one tuft of grass with a few pale flower heads into a square.
function drawGrass(pen, left, top, size, random) {
  for (let blade = 0; blade < 130; blade += 1) {
    const root = left + size * (0.08 + random() * 0.84);
    const lean = (random() - 0.5) * size * 0.4;
    const tall = size * (0.2 + random() * random() * 0.76);
    const light = 0.6 + random() * 0.6;
    pen.strokeStyle = "rgb(" + Math.min(255, Math.round(172 * light)) + ", " + Math.min(255, Math.round(172 * light)) + ", " + Math.round(88 * light) + ")";
    pen.lineWidth = size * (0.007 + random() * 0.009);
    pen.beginPath();
    pen.moveTo(root, top + size);
    pen.quadraticCurveTo(root + lean * 0.2, top + size - tall * 0.6, Math.min(left + size * 0.97, Math.max(left + size * 0.03, root + lean)), top + size - tall);
    pen.stroke();
  }
}

// Fills a square with small leaves: one card laid down seven times at half its
// size, turned each time, so that a bush is made of many leaves and not of few.
function drawLeaves(pen, card, left, top, size) {
  const small = size * 0.48;
  for (let piece = 0; piece < 7; piece += 1) {
    const angle = piece * 1.05;
    let out = size * 0.255;
    if (piece === 6) {
      out = 0;
    }
    pen.save();
    pen.translate(left + size / 2 + Math.cos(angle) * out, top + size / 2 + Math.sin(angle) * out);
    pen.rotate(piece * 2.4);
    pen.drawImage(card, -small / 2, -small / 2, small, small);
    pen.restore();
  }
}

// The picture of all plants: boughs, whole far spruces, leaves, grass and bark.
export function paintPlants(THREE, quality, kit, random, tile) {
  const wide = countFor(quality, 1024, 1024, 512);
  const half = wide / 2;
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = half;
  const pen = canvas.getContext("2d");
  const quarter = half / 2;
  pen.drawImage(kit.needleCard(["#1d2c1a", "#66794a"], 21).image, 0, 0, half, quarter);
  // Twice, a little lower, so that the boughs are thick.
  pen.drawImage(kit.needleCard(["#223019", "#57693c"], 22).image, 0, quarter * 0.12, half, quarter * 0.86);
  pen.drawImage(kit.spruceSilhouette(["#1b2a1b", "#566c40"], 23).image, half, 0, quarter, half);
  drawLeaves(pen, kit.foliageCard(["#56642c", "#6f7d3a", "#4a582a"], 24).image, 0, quarter, quarter);
  drawLeaves(pen, kit.foliageCard(["#9a6a26", "#b98a34", "#6f5a28"], 25).image, half + quarter, quarter, quarter);
  drawGrass(pen, quarter, quarter, quarter, random);
  const bark = document.createElement("canvas");
  bark.width = quarter;
  bark.height = quarter;
  fillPoints(bark.getContext("2d"), quarter, function barkAt(across, down) {
    const plates = noiseAt(tile, across * 5, down * 1 + 40);
    const crack = Math.abs(noiseAt(tile, across * 4 + 90, down * 1 + 10) - 0.5);
    return lit(mixed([150, 112, 84], [96, 78, 62], plates), (0.5 + 0.7 * plates) * (0.4 + 0.6 * smoothStep(0.01, 0.09, crack)));
  });
  pen.drawImage(bark, half + quarter, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = countFor(quality, 4, 2, 1);
  return texture;
}

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// Shader code for the air: the colour of the haze by the way you look (gold
// where the sun stands, cool and pale over the valley), and how much of it lies
// between the eye and a place. Low ground far off lies in mist.
const AIR_CODE = [
  "uniform sampler2D noiseMap;",
  "uniform float airTime;",
  "vec3 airAt(vec3 way) {",
  "  vec2 flatWay = normalize(way.xz + vec2(0.00001));",
  "  float sunny = 0.5 + 0.5 * dot(flatWay, vec2(" + SUN_WAY[0].toFixed(3) + ", " + SUN_WAY[2].toFixed(3) + "));",
  "  vec3 air = mix(vec3(0.62, 0.7, 0.72), vec3(0.47, 0.37, 0.325), smoothstep(0.1, 0.75, sunny));",
  "  float level = smoothstep(0.08, 0.5, length(way.xz) / length(way));",
  "  sunny = mix(0.4, sunny, level);",
  "  float dark = level * smoothstep(0.93, 0.995, dot(flatWay, vec2(-0.6, 0.8)));",
  "  air = mix(air, vec3(0.3, 0.43, 0.5), dark * 0.75);",
  "  return mix(air, vec3(0.66, 0.5, 0.38), pow(sunny, 14.0));",
  "}",
  "float hazeBefore(vec3 place) {",
  "  vec3 ray = place - cameraPosition;",
  "  float gap = max(0.0, length(cameraPosition - vec3(-40.0, 10.0, 50.0)) - 190.0);",
  "  float away = length(ray) * 190.0 / (190.0 + gap);",
  "  float far = 1.0 - exp(-pow(away / 1500.0, 1.3));",
  "  float drift = texture2D(noiseMap, place.xz * 0.0011 + airTime * vec2(0.0006, 0.0003)).r;",
  "  float low = exp(-max(0.0, place.y - 1.0) / (6.0 + 26.0 * drift * drift + 0.045 * max(0.0, away - 300.0))) * smoothstep(90.0, 330.0, away) * max(smoothstep(0.18, 0.62, drift), smoothstep(500.0, 900.0, away));",
  "  far = max(far, 0.62 * smoothstep(300.0, 1500.0, gap));",
  "  return clamp(max(far, 0.86 * low + far * 0.4), 0.0, 0.94);",
  "}",
  "vec3 throughAir(vec3 colour, vec3 place) {",
  "  return mix(colour, showInWeather(airAt(place - cameraPosition), 0.9), hazeBefore(place));",
  "}",
  "",
].join("\n");

// What shaders of far things need in front of them. `exposure` is the pond's.
export function airCode(exposure) {
  return shownCode({ exposure }) + AIR_CODE;
}

// Puts the air in front of one of the renderer's own materials, and lets
// `change(shader)` add to it. `name` tells the finished shader from others.
export function addAir(material, air, name, change) {
  material.fog = false;
  material.onBeforeCompile = function addTheAir(shader) {
    Object.assign(shader.uniforms, air.uniforms);
    shader.vertexShader = "varying vec3 farmPlace;\nvarying vec3 farmFacing;\n" + shader.vertexShader.replace("#include <project_vertex>", [
      "#include <project_vertex>",
      "vec4 farmSpot = vec4(transformed, 1.0);",
      "vec3 farmTurned = objectNormal;",
      "#ifdef USE_INSTANCING",
      "farmSpot = instanceMatrix * farmSpot;",
      "farmTurned = mat3(instanceMatrix) * farmTurned;",
      "#endif",
      "farmPlace = (modelMatrix * farmSpot).xyz;",
      "farmFacing = farmTurned;",
    ].join("\n"));
    shader.fragmentShader = "varying vec3 farmPlace;\nvarying vec3 farmFacing;\n" + air.code + shader.fragmentShader
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, farmPlace);");
    if (change !== undefined) {
      change(shader);
    }
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-farm-" + name;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

// The material of a pile (around-kit.js) with four of the surfaces. Dirt runs
// down it, broad stains cross from one piece to the next, and moss lies on what
// faces up, as much of it as the piece's look says.
export function makeFarmMaterial(THREE, { surfaces, quality, wetness, air, name }) {
  let material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (quality === "high") {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  }
  return addAir(material, air, "made-" + quality + "-" + name, function addSurfaces(shader) {
    for (let index = 0; index < 4; index += 1) {
      shader.uniforms["surfaceMap" + index] = { value: surfaces[index] };
    }
    shader.uniforms.surfaceWetness = wetness;
    shader.vertexShader = "attribute vec3 surface;\nvarying vec3 surfacePlace;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nsurfacePlace = surface;");
    shader.fragmentShader = [
      "varying vec3 surfacePlace;",
      "uniform sampler2D surfaceMap0;",
      "uniform sampler2D surfaceMap1;",
      "uniform sampler2D surfaceMap2;",
      "uniform sampler2D surfaceMap3;",
      "uniform float surfaceWetness;",
    ].join("\n") + "\n" + shader.fragmentShader.replace("#include <map_fragment>", [
      "vec2 slopeX = dFdx(surfacePlace.xy);",
      "vec2 slopeY = dFdy(surfacePlace.xy);",
      "vec3 surfaceColour;",
      "if (surfacePlace.z < 0.5) { surfaceColour = textureGrad(surfaceMap0, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else if (surfacePlace.z < 1.5) { surfaceColour = textureGrad(surfaceMap1, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else if (surfacePlace.z < 2.5) { surfaceColour = textureGrad(surfaceMap2, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else { surfaceColour = textureGrad(surfaceMap3, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "float broad = texture2D(noiseMap, farmPlace.xz * 0.031 + farmPlace.y * vec2(0.023, 0.041)).r;",
      "float fine = texture2D(noiseMap, farmPlace.xz * 0.27 + farmPlace.y * vec2(0.19, 0.31)).b;",
      "float run = texture2D(noiseMap, vec2((farmPlace.x + farmPlace.z) * 0.19, farmPlace.y * 0.017)).r;",
      "vec3 upward = normalize(farmFacing);",
      "surfaceColour *= mix(0.62, 1.3, broad) * mix(0.72, 1.14, mix(run, 0.6, abs(upward.y)));",
      "float mossy = fract(surfacePlace.z + 0.001) * 2.5;",
      "float cover = smoothstep(0.5, 0.72, broad * 0.62 + fine * 0.3 + upward.y * 0.36 - 0.16) * smoothstep(-0.1, 0.5, upward.y + 0.5 * mossy - 0.3) * mossy;",
      "surfaceColour = mix(surfaceColour, mix(vec3(0.07, 0.088, 0.018), vec3(0.235, 0.255, 0.05), fine), clamp(cover, 0.0, 1.0));",
      "diffuseColor.rgb *= 1.45 * surfaceColour * (1.0 - 0.34 * surfaceWetness);",
    ].join("\n"));
  });
}

// The material of everything that grows: cut out of the picture of plants, and
// moving with the wind by how high above its root a thing is. `light` lifts the
// side turned from the sun a little, as leaves let light through.
export function makePlantMaterial(THREE, { picture, sway, air }) {
  const material = new THREE.MeshLambertMaterial({ map: picture, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  return addAir(material, air, "plants", function addWind(shader) {
    Object.assign(shader.uniforms, sway);
    shader.vertexShader = "uniform float swayTime;\nuniform float swayGust;\nuniform float swayRain;\nattribute float give;\n" + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "vec2 plantRoot = instanceMatrix[3].xz;",
      "float bend = give * (1.0 + 2.5 * swayGust + 0.6 * swayRain) * sin(swayTime * 1.3 + plantRoot.x * 3.1 + plantRoot.y * 2.3 + position.y * 2.0);",
      "transformed.x += bend;",
      "transformed.z += bend * 0.6;",
    ].join("\n"));
    // A leaf is lit the same from both sides, as light comes through it.
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);").replace("#include <map_fragment>", [
      "#include <map_fragment>",
      "diffuseColor.rgb *= 1.35 + 0.8 * texture2D(noiseMap, farmPlace.xz * 0.013).r;",
    ].join("\n"));
  });
}

/* ------------------------------------------------------------------ */
/* The cloud under the map                                              */
/* ------------------------------------------------------------------ */

// Paints the tiling heaps of the cloud that the whole valley floats on
// (mist-sea.js): red is how high it stands, green the light on it.
export function paintCloudCover(THREE, quality) {
  let seed = 7;
  const tile = makeNoiseTile(function next() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
  const size = countFor(quality, 256, 256, 128);
  const texture = makeTexture(THREE, size, function paint(pen) {
    fillPoints(pen, size, function heapAt(across, down) {
      const high = noiseAt(tile, across, down) * 0.85 + noiseAt(tile, across * 2 + 40, down * 2) * 0.15;
      const beside = noiseAt(tile, across + 5, down - 6) * 0.85 + noiseAt(tile, across * 2 + 50, down * 2 - 12) * 0.15;
      return [255 * high, 255 * Math.min(1, Math.max(0, 0.5 + (high - beside) * 0.9)), 0];
    });
  }, tile, false, 1);
  return texture;
}

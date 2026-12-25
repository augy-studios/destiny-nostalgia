// Explore: how the Gardens of Esila look (see gardens-of-esila-around.js): the
// pictures, the light and the air. One shader draws all the solid things, one
// the ground, one the leaves. Where the light of the ring gets to is read from
// one picture (gardens-of-esila-around-shade.js).

import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";
import { paintPaving, paintPlants } from "../../fishing/ponds/gardens-of-esila-cards.js";
import { GOLD_LEAVES, OLIVE_LEAVES, RUST_LEAVES, addLeaf, addStrand, shadeAt, shadesOf } from "../../fishing/ponds/gardens-of-esila-plants.js";
import { makeNoiseTile } from "../../fishing/scene-rock-paint.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { paintPictures } from "./drowned-wishes-around-look.js";
import { BASIN, DOME, FIELD, GLASS_POOL, HARP, ONYX, PATH_LINES, RING_PLANTER, SUN_WAY, TREE_PLANTER, UPPER_POOL, WATER } from "./gardens-of-esila-around-plan.js";

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// The leafy dome as a ball: its middle, and how far it reaches.
export const DOME_GLSL = [
  "const vec3 DOME_MIDDLE = vec3(" + [DOME.x, DOME.floor + 8, DOME.z].map(digits).join(", ") + ");",
  "const float DOME_REACH = " + digits(DOME.radius - 1) + ";",
].join("\n");

// The sheet of leaves: LEAF_COLUMNS by LEAF_ROWS squares. The first eight are
// the plants of the pond itself, in the order of its PLANTS.
export const LEAF_COLUMNS = 4;
export const LEAF_ROWS = 5;
export const LEAVES = { fern: 0, grass: 1, ground: 2, purple: 3, pink: 4, blossom: 5, reeds: 6, sward: 7, crown: 8, crownOld: 9, crownThin: 10, curtain: 11, vine: 12, ivy: 13, palm: 14, spray: 15, twigs: 16, pad: 17, padOld: 18, swag: 19 };

// Paints one flat spray of a crown: small leaves in stars along fine twigs,
// thick in the middle and ragged at the rim.
function paintCrown(pen, random, inks, count, reach) {
  pen.strokeStyle = "rgb(70, 48, 40)";
  for (let twig = 0; twig < 11; twig += 1) {
    const way = (twig / 11) * Math.PI * 2 + random() * 0.4;
    pen.lineWidth = 0.9;
    pen.beginPath();
    pen.moveTo(50, 54);
    pen.quadraticCurveTo(50 + Math.cos(way) * reach * 0.5, 54 + Math.sin(way) * reach * 0.3 - 5, 50 + Math.cos(way) * reach * 0.86, 52 + Math.sin(way) * reach * 0.7);
    pen.stroke();
  }
  for (let leaf = 0; leaf < count; leaf += 1) {
    const way = random() * Math.PI * 2;
    const ragged = 0.8 + 0.24 * Math.sin(way * 5 + 1) + 0.12 * Math.sin(way * 11);
    const away = Math.pow(random(), 0.6) * reach * ragged;
    const down = 50 + Math.sin(way) * away * 0.8;
    addLeaf(pen, random, 50 + Math.cos(way) * away, down, 1.9 + random() * 2.3, shadeAt(inks, Math.min(1, 0.2 + 0.6 * random() + (50 - down) * 0.008)));
  }
}

// Paints a fan of bare twigs that fork from one root at the bottom, with a few
// last leaves on them.
function paintTwigs(pen, random, inks) {
  // Grows one twig on from a place.
  function grow(across, down, way, long, wide) {
    const nextAcross = across + Math.sin(way) * long;
    const nextDown = down - Math.cos(way) * long;
    const light = 96 + random() * 70;
    pen.strokeStyle = "rgb(" + Math.round(light * 0.78) + ", " + Math.round(light * 0.66) + ", " + Math.round(light * 0.50) + ")";
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(across, down);
    pen.quadraticCurveTo((across + nextAcross) / 2 + (random() - 0.5) * long * 0.4, (down + nextDown) / 2, nextAcross, nextDown);
    pen.stroke();
    if (wide < 0.55 || long < 5) {
      if (random() < 0.12) {
        addLeaf(pen, random, nextAcross, nextDown, 2 + random() * 1.6, shadeAt(inks, 0.3 + 0.6 * random()));
      }
      return;
    }
    const forks = 2 + Math.floor(random() * 1.6);
    for (let fork = 0; fork < forks; fork += 1) {
      grow(nextAcross, nextDown, way * 0.9 + (fork / (forks - 1) - 0.5) * 0.95 + (random() - 0.5) * 0.3, long * (0.70 + 0.2 * random()), wide * 0.66);
    }
  }
  for (let twig = 0; twig < 4; twig += 1) {
    grow(47 + twig * 2, 99, (twig - 1.5) * 0.30, 24 + random() * 6, 1.9);
  }
}

// Paints a flat pad of leaves seen from the side: level below, heaped on top.
function paintPad(pen, random, inks) {
  for (let leaf = 0; leaf < 640; leaf += 1) {
    const across = 4 + random() * 92;
    const side = (across - 50) / 47;
    const roof = 66 * Math.sqrt(Math.max(0, 1 - side * side)) * (0.72 + 0.28 * Math.sin(across * 0.23) * Math.sin(across * 0.09 + 1));
    const up = Math.pow(random(), 0.8) * roof;
    addLeaf(pen, random, across, 82 - up + 5 * Math.sin(across * 0.4), 1.9 + random() * 2.3, shadeAt(inks, Math.min(1, 0.10 + 0.4 * random() + up * 0.0085)));
  }
}

// Paints the leaves of a palm: long bent fronds from one root.
function paintPalm(pen, random) {
  for (let frond = 0; frond < 12; frond += 1) {
    const way = -Math.PI * (0.06 + 0.88 * (frond / 11));
    const long = 34 + random() * 14;
    const droop = 16 + random() * 14;
    for (let step = 0; step < 26; step += 1) {
      const share = step / 25;
      const across = 50 + Math.cos(way) * long * share;
      const down = 90 + Math.sin(way) * long * share * 1.6 + droop * share * share;
      const light = Math.round(60 + 80 * random() + 40 * share);
      pen.strokeStyle = "rgb(" + light + ", " + Math.round(light * 0.92) + ", " + Math.round(light * 0.36) + ")";
      pen.lineWidth = 1.1;
      pen.beginPath();
      pen.moveTo(across - 5 * (1.1 - share), down + 7 * (1.1 - share));
      pen.lineTo(across, down);
      pen.lineTo(across + 5 * (1.1 - share), down + 7 * (1.1 - share));
      pen.stroke();
    }
  }
}

// Paints the sheet of leaves. Clear dots keep a leaf's colour and are never
// quite clear, or far crowns would turn into black stripes.
function paintLeafSheet(THREE, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size * LEAF_COLUMNS;
  canvas.height = size * LEAF_ROWS;
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  const random = seededRandom(4711);
  const plants = paintPlants(random, size);
  for (let kind = 0; kind < 8; kind += 1) {
    pen.drawImage(plants, kind * size, 0, size, size, (kind % LEAF_COLUMNS) * size, Math.floor(kind / LEAF_COLUMNS) * size, size, size);
  }
  const gold = shadesOf(GOLD_LEAVES.shade, GOLD_LEAVES.light, 1);
  const olive = shadesOf(OLIVE_LEAVES.shade, OLIVE_LEAVES.light, 1);
  const rust = shadesOf([44, 30, 20], [164, 108, 58], 1);
  const moss = shadesOf([44, 38, 16], [190, 160, 70], 1);
  // Fills a square with strands that hang from its top.
  function hang(count, thick, inks, least) {
    for (let strand = 0; strand < count; strand += 1) {
      const across = 6 + random() * 88;
      const lit = 0.15 + random() * 0.6;
      addStrand(pen, random, across, -2, 100 * (least + (1 - least) * random()) * (1 - 0.5 * Math.pow(Math.abs(across - 50) / 50, 2)), thick, inks, (share) => { return lit + 0.2 * share; });
    }
  }
  const painters = [
    () => { paintCrown(pen, random, gold, 620, 44); },
    () => { paintCrown(pen, random, rust, 620, 44); },
    () => { paintCrown(pen, random, olive, 380, 43); },
    () => { hang(46, 3.4, moss, 0.3); },
    () => { hang(7, 3.6, moss, 0.6); },
    () => {
      for (let leaf = 0; leaf < 560; leaf += 1) {
        const across = 4 + random() * 92;
        const down = 4 + random() * 92;
        const edge = Math.hypot(across - 50, down - 50) + 7 * Math.sin(Math.atan2(down - 50, across - 50) * 5);
        if (edge < 44) {
          addLeaf(pen, random, across, down, 2.2 + random() * 2.4, shadeAt(moss, 0.1 + 0.8 * random()));
        }
      }
    },
    () => { paintPalm(pen, random); },
    () => {
      hang(20, 3.2, moss, 0.2);
      for (let flower = 0; flower < 120; flower += 1) {
        const light = 120 + random() * 110;
        addLeaf(pen, random, 8 + random() * 84, random() * 66, 1.8 + random() * 1.8, "rgb(" + Math.round(light) + ", " + Math.round(light * 0.5) + ", " + Math.round(light * 0.92) + ")");
      }
    },
    () => { paintTwigs(pen, random, rust); },
    () => { paintPad(pen, random, olive); },
    () => { paintPad(pen, random, rust); },
    () => { hang(60, 3.4, olive, 0.42); hang(16, 3.2, moss, 0.7); },
  ];
  painters.forEach((paint, index) => {
    const kind = index + 8;
    pen.setTransform(size / 100, 0, 0, size / 100, (kind % LEAF_COLUMNS) * size, Math.floor(kind / LEAF_COLUMNS) * size);
    pen.save();
    pen.beginPath();
    pen.rect(1.5, 1.5, 97, 97);
    pen.clip();
    paint();
    pen.restore();
  });
  pen.setTransform(1, 0, 0, 1, 0, 0);
  const picture = pen.getImageData(0, 0, canvas.width, canvas.height);
  const dots = picture.data;
  for (let index = 0; index < dots.length; index += 4) {
    const share = dots[index + 3] / 255;
    dots[index] = dots[index] * share + 122 * (1 - share);
    dots[index + 1] = dots[index + 1] * share + 94 * (1 - share);
    dots[index + 2] = dots[index + 2] * share + 46 * (1 - share);
    dots[index + 3] = Math.max(4, dots[index + 3]);
  }
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Paints the plan of the garden from above: red where white paving lies, green
// for dark paving, blue for beds of flowers.
function paintPlan(THREE, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, size, size);
  const scaleX = size / (FIELD.right - FIELD.left);
  const scaleZ = size / (FIELD.near - FIELD.far);
  pen.setTransform(scaleX, 0, 0, scaleZ, -FIELD.left * scaleX, -FIELD.far * scaleZ);
  pen.lineCap = "round";
  pen.lineJoin = "round";
  // Draws a line of corners [x, z].
  function stroke(line, wide, ink) {
    pen.strokeStyle = ink;
    pen.lineWidth = wide;
    pen.beginPath();
    line.forEach((corner, index) => {
      if (index === 0) {
        pen.moveTo(corner[0], corner[1]);
      } else {
        pen.lineTo(corner[0], corner[1]);
      }
    });
    pen.stroke();
  }
  // Fills an ellipse, or draws its rim where `wide` is given.
  function round(x, z, radiusX, radiusZ, ink, wide, from = 0, to = Math.PI * 2) {
    pen.beginPath();
    pen.ellipse(x, z, radiusX, radiusZ, 0, from, to);
    if (wide === undefined) {
      pen.fillStyle = ink;
      pen.fill();
      return;
    }
    pen.strokeStyle = ink;
    pen.lineWidth = wide;
    pen.stroke();
  }
  const white = "#ff0000";
  const dark = "#00ff00";
  const bed = "#0000ff";
  const lawn = "#000000";
  const random = seededRandom(911);
  // Beds of flowers in the lawns.
  for (const [x, z, radius] of [[-12, 12, 3.4], [-7, 36, 4.5], [14, 20, 3], [21, 44, 5], [-14, 44, 5], [-34, 44, 5], [20, 9, 3.2], [-22, -2, 3], [31, 14, 4], [7, 80, 3], [-6, 74, 2.6], [10, 57, 3], [-9, 55, 3.4], [33, 28, 3]]) {
    for (let part = 0; part < 9; part += 1) {
      round(x + (random() - 0.5) * radius * 2, z + (random() - 0.5) * radius * 2, radius * (0.2 + 0.3 * random()), radius * (0.2 + 0.3 * random()), bed);
    }
  }
  // Steps of marble in the grass, all bent the same way.
  for (let step = 0; step < 9; step += 1) {
    round(-14 - step * 0.2, 60 - step * 0.4, 13 + step * 2.1, 17 + step * 2.1, "#e00000", 0.55, -0.85 + step * 0.03, -0.34 - step * 0.035);
    round(30, 60, 14 + step * 1.7, 16 + step * 1.7, "#e00000", 0.45, -2.62, -2.2 - step * 0.02);
  }
  // Dark paving under the cliff on the right, and round the pools.
  round(UPPER_POOL.x + 1, UPPER_POOL.z - 4, 10.5, 21, dark);
  stroke([[24, -14], [33, -30], [36, -40]], 9, dark);
  round(BASIN.x, BASIN.z, BASIN.radius + 2.6, BASIN.radius + 2.6, dark);
  for (const { half, line } of PATH_LINES) {
    stroke(line, half * 2, white);
  }
  // A strip of moss runs along either side of the walk.
  const walk = PATH_LINES[0];
  for (const side of [-1, 1]) {
    stroke(walk.line.map((corner, index) => {
      const next = walk.line[Math.min(walk.line.length - 1, index + 1)];
      const before = walk.line[Math.max(0, index - 1)];
      const long = Math.hypot(next[0] - before[0], next[1] - before[1]);
      return [corner[0] - ((next[1] - before[1]) / long) * side * 2.45, corner[1] + ((next[0] - before[0]) / long) * side * 2.45];
    }), 0.34, "#560000");
  }
  round(0, 1, 21, 5.2, white, undefined, Math.PI, Math.PI * 2);
  round(ONYX.x, ONYX.z, ONYX.radius + 2.8, ONYX.radius + 2.8, white);
  round(ONYX.x, ONYX.z, ONYX.radius + 2, ONYX.radius + 2, lawn, 0.7);
  round(RING_PLANTER.x, RING_PLANTER.z, RING_PLANTER.radius + 1.7, RING_PLANTER.radius + 1.7, white);
  round(RING_PLANTER.x, RING_PLANTER.z, RING_PLANTER.radius + 1.1, RING_PLANTER.radius + 0.75, lawn, 0.8);
  round(TREE_PLANTER.x, TREE_PLANTER.z, TREE_PLANTER.radius + 1.6, TREE_PLANTER.radius + 1.6, white);
  round(HARP.x, HARP.z, 10, 5.5, white);
  round(HARP.x, HARP.z, 8.6, 4.2, lawn, 0.5);
  round(GLASS_POOL.x, GLASS_POOL.z, GLASS_POOL.radius + 3.4, GLASS_POOL.radius + 3.4, white);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
}

// Paints all the pictures, with breaks between them.
export async function paintGarden(THREE, quality, sizes, breathe) {
  const stone = await paintPictures(THREE, quality, breathe);
  stone.leaves.dispose();
  stone.blades.dispose();
  const random = seededRandom(2207);
  const tile = makeNoiseTile(random);
  await breathe();
  const paving = new THREE.CanvasTexture(paintPaving(random, tile, sizes.paving));
  paving.colorSpace = THREE.SRGBColorSpace;
  paving.wrapS = THREE.RepeatWrapping;
  paving.wrapT = THREE.RepeatWrapping;
  paving.anisotropy = 8;
  await breathe();
  const leaves = paintLeafSheet(THREE, sizes.leaf);
  await breathe();
  const plan = paintPlan(THREE, sizes.plan);
  await breathe();
  return { rock: stone.rock, mud: stone.mud, bark: stone.bark, plates: stone.plates, paving, leaves, plan };
}

/* ------------------------------------------------------------------ */
/* Light and air                                                        */
/* ------------------------------------------------------------------ */

// Writes a number for a shader.
function digits(value) {
  return value.toFixed(4);
}

// The air: a little blue haze over everything far, and the cloud that the rock
// goes down into. `wash` is what it takes from the colours far off.
export const AIR_GLSL = [
  "float airAt(vec3 point, vec3 eye, float density) {",
  "  float away = distance(point, eye);",
  "  float haze = 1.0 - exp(-pow(away * density * 1.15, 1.45));",
  "  haze = max(haze, 0.60 * smoothstep(26.0, 100.0, away) * pow(max(0.0, dot((point - eye) / max(0.01, away), normalize(vec3(0.2435, 0.28, -0.7494)))), 7.0));",
  "  return haze;",
  "}",
  // How deep a point is in the cloud far below.
  "float cloudAt(vec3 point, vec3 eye) {",
  "  return smoothstep(-1.5, -15.5, point.y + 6.0 * (noise(point.xz * 0.06) - 0.5) + 3.0 * (noise(point.xz * 0.21 + 7.0) - 0.5)) * smoothstep(1.0, 16.0, distance(point, eye));",
  "}",
].join("\n");

const LIGHT_GLSL = [
  "const vec3 SUN_WAY = vec3(" + SUN_WAY.map(digits).join(", ") + ");",
  DOME_GLSL,
  "uniform sampler2D shadeMap;",
  "uniform vec3 sunLight;",
  "uniform vec3 skyLight;",
  "uniform vec3 earthLight;",
  "uniform vec3 skyLow;",
  "uniform vec3 skyHigh;",
  // Seconds, gust, rain.
  "uniform vec3 wind;",
  "vec2 fieldPlace(vec2 spot) { return (spot - vec2(" + digits(FIELD.left) + ", " + digits(FIELD.far) + ")) / vec2(" + digits(FIELD.right - FIELD.left) + ", " + digits(FIELD.near - FIELD.far) + "); }",
  // How much light of the ring gets to a point (x) and how open it is (y).
  "vec2 lightAt(vec3 point, float lift) {",
  "  vec2 place = fieldPlace(point.xz);",
  "  if (place.x < 0.002 || place.x > 0.998 || place.y < 0.002 || place.y > 0.998) { return vec2(1.0); }",
  "  vec3 heights = texture2D(shadeMap, place).rgb;",
  "  float solid = smoothstep(-0.45, 0.45, point.y + lift - heights.r);",
  "  float leaves = smoothstep(-0.8, 0.8, point.y + lift - heights.g);",
  "  vec2 dapple = point.xz + point.y * vec2(0.4, 0.7);",
  "  float gaps = smoothstep(0.50, 0.66, noise(dapple * 1.7) * 0.6 + noise(dapple * 4.3 + 7.0) * 0.4);",
  "  return vec2(solid * mix(0.12 + 0.78 * gaps, 1.0, leaves), 1.0 - 0.62 * smoothstep(0.5, 11.0, heights.b - point.y));",
  "}",
  // What of the sky one sees in still water, glass or wet stone.
  "vec3 skySeen(vec3 way) {",
  "  float up = clamp(way.y, 0.0, 1.0);",
  "  vec3 seen = mix(skyLow, skyHigh, smoothstep(0.02, 0.75, up));",
  "  vec2 streak = way.xz / (up + 0.25);",
  "  seen *= 0.86 + 0.34 * noise(vec2(streak.x * 1.1 + streak.y * 0.5, streak.y * 3.4 - streak.x) + 9.0);",
  "  float near = max(0.0, dot(way, SUN_WAY));",
  "  return seen + sunLight * (0.10 * pow(near, 7.0) + 0.55 * pow(near, 60.0));",
  "}",
].join("\n");

const VERTEX_HEAD = [
  "attribute vec4 mark;",
  "attribute vec2 place;",
  "varying vec3 gardenPoint;",
  "varying vec3 gardenNormal;",
  "varying vec4 gardenMark;",
  "varying vec2 gardenPlace;",
  "uniform vec3 wind;",
].join("\n");

const VERTEX_MOVE = [
  "#include <begin_vertex>",
  "gardenMark = mark;",
  "gardenPlace = place;",
  "gardenNormal = normal;",
  "#ifdef IS_LEAF",
  // What hangs swings at its foot, what stands at its head.
  "  float loose = mark.w / 255.0;",
  "  float swing = sin(wind.x * 1.2 + position.x * 0.6 + position.y * 0.35) + 0.5 * sin(wind.x * 2.9 + position.z * 1.7 + position.x);",
  "  transformed += vec3(0.075, 0.02, 0.055) * swing * loose * (0.45 + 2.4 * wind.y);",
  "#endif",
  "#ifdef IS_SOLID",
  "  if (mark.x > 10.5 && mark.x < 11.5) { transformed.y += sin(wind.x * 1.1 + position.x * 1.7 + position.z) * (0.004 + 0.012 * wind.z); }",
  "#endif",
  "gardenPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;",
].join("\n");

const FRAGMENT_HEAD = [
  "varying vec3 gardenPoint;",
  "varying vec3 gardenNormal;",
  "varying vec4 gardenMark;",
  "varying vec2 gardenPlace;",
  "uniform sampler2D rockMap;",
  "uniform sampler2D mudMap;",
  "uniform sampler2D barkMap;",
  "uniform sampler2D plateMap;",
  "uniform sampler2D pavingMap;",
  "uniform sampler2D leafMap;",
  "uniform sampler2D planMap;",
  "uniform float mirrorFloor;",
  "uniform vec3 mistWhite;",
  "uniform vec3 mistShade;",
  CORNER_NOISE_GLSL,
  LIGHT_GLSL,
  AIR_GLSL,
  "float drift(vec2 spot) { return 0.54 * noise(spot) + 0.30 * noise(spot.yx * 2.3 + 17.0) + 0.16 * noise(spot * 5.3 + 5.0); }",
  "float greyOf(vec3 colour) { return dot(colour, vec3(0.3, 0.5, 0.2)); }",
  // The slope of a picture's light and dark, as if it stood out.
  "vec2 slopeOf(sampler2D picture, vec2 spot, float size, float here) {",
  "  float apart = max(0.011 * size, length(fwidth(spot)) * 0.8);",
  "  float across = greyOf(texture2D(picture, (spot + vec2(apart, 0.0)) / size).rgb);",
  "  float along = greyOf(texture2D(picture, (spot + vec2(0.0, apart)) / size).rgb);",
  "  return vec2(here - across, here - along) / apart;",
  "}",
  // The gold moss of the gardens: cushions and short grass.
  "vec3 mossAt(vec2 spot, float nearBy) {",
  "  float broad = drift(spot / 7.0 + 30.0);",
  "  float middle = noise(spot * 1.6);",
  "  float fine = texture2D(mudMap, spot / 1.3).g;",
  "  float soft = texture2D(mudMap, spot.yx / 4.1 + 0.4).g;",
  "  vec3 moss = mix(vec3(0.085, 0.058, 0.018), vec3(0.300, 0.188, 0.060), smoothstep(0.22, 0.80, broad * 0.7 + soft * 0.75));",
  "  moss = mix(moss, vec3(0.120, 0.112, 0.028), 0.65 * smoothstep(0.50, 0.72, middle * 0.5 + broad * 0.55));",
  "  return moss * mix(1.0, 0.38 + 2.1 * fine, 0.35 + 0.5 * nearBy);",
  "}",
].join("\n");

// All the solid things (KIND in the shapes file says which number is what).
const SOLID_COLOUR = [
  "float kind = floor(gardenMark.x + 0.5);",
  "float tone = gardenMark.y / 128.0;",
  "float mossy = gardenMark.z / 255.0;",
  "float open = gardenMark.w / 255.0;",
  "vec3 flatFace = normalize(cross(dFdx(gardenPoint), dFdy(gardenPoint)));",
  "vec3 face = normalize(gardenNormal);",
  "if (dot(flatFace, face) < 0.0) { flatFace = -flatFace; }",
  "float away = distance(gardenPoint, cameraPosition);",
  "float nearBy = 1.0 - smoothstep(5.0, 32.0, away);",
  "vec3 toEye = normalize(cameraPosition - gardenPoint);",
  "bool isRock = kind < 0.5 || kind == 13.0;",
  "float cushion = mossy * smoothstep(0.45, 0.85, face.y);",
  "if (isRock) { face = normalize(mix(face, flatFace, mix(0.34, 0.16, nearBy) * (1.0 - 0.9 * cushion))); }",
  "vec3 share = pow(abs(face), vec3(5.0));",
  "share /= share.x + share.y + share.z;",
  "vec2 wall = gardenPoint.xy;",
  "if (share.x > share.z) { wall = gardenPoint.zy; }",
  "bool isFlat = share.y > max(share.x, share.z);",
  "if (isFlat) { wall = gardenPoint.xz; }",
  "vec3 stone = vec3(0.4);",
  "vec3 glow = vec3(0.0);",
  "float shine = 0.0;",
  "float wetSky = 0.0;",
  "vec2 slope = vec2(0.0);",
  "float patchy = drift(wall / 5.0 + 50.0);",
  "vec3 grain = texture2D(rockMap, gardenPoint.yz / 6.7).rgb * share.x + texture2D(rockMap, gardenPoint.xz / 6.7).rgb * share.y + texture2D(rockMap, gardenPoint.yx / 6.7).rgb * share.z;",
  "float light = greyOf(grain);",
  "float fine = texture2D(rockMap, wall / 1.55 + 0.7).g;",
  "if (isRock) {",
  "  float wide = greyOf(texture2D(rockMap, wall.yx / 29.0).rgb);",
  "  slope = slopeOf(rockMap, wall.yx, 6.7, greyOf(texture2D(rockMap, wall.yx / 6.7).rgb)).yx * 0.16 + slopeOf(rockMap, wall.yx, 29.0, wide).yx * 0.20;",
  "  stone = mix(vec3(0.150, 0.120, 0.110), vec3(0.610, 0.500, 0.430), smoothstep(-0.10, 0.72, light)) * (0.74 + 1.3 * wide) * tone;",
  "  stone *= mix(1.0, 0.60 + 1.45 * fine, 0.65 * nearBy);",
  // Tall upright blocks: each leans its own way, is a little lighter or darker
  // than the next, and has worn edges with dirt and cracks in between.
  "  if (!isFlat) {",
  "    vec2 loose = wall + vec2(2.6, 1.2) * (vec2(noise(wall * vec2(0.17, 0.11) + 31.0), noise(wall * vec2(0.13, 0.15) + 47.0)) - 0.5) + 0.7 * (vec2(noise(wall * 0.7 + 3.0), noise(wall * 0.7 + 71.0)) - 0.5);",
  "    for (int size = 0; size < 2; size++) {",
  "      vec2 block = vec2(4.3, 14.0);",
  "      float strength = 1.0;",
  "      if (size == 1) { block = vec2(1.9, 5.2); strength = 0.55; loose += 17.3; }",
  "      float column = floor(loose.x / block.x);",
  "      float raised = noise(vec2(column * 7.31 + 0.5, 3.5)) * 3.0 * block.y;",
  "      float level = floor((loose.y + raised) / block.y);",
  "      vec2 inside = vec2(fract(loose.x / block.x), fract((loose.y + raised) / block.y));",
  "      vec2 chance = vec2(noise(vec2(column * 3.7 + 0.5, level * 5.3 + 0.5)), noise(vec2(column * 5.9 + 9.5, level * 3.1 + 2.5)));",
  "      vec2 rim = min(inside, 1.0 - inside) * block;",
  "      vec2 lean = sign(inside - 0.5) * (1.0 - smoothstep(vec2(0.0), vec2(0.62, 0.9), rim)) * 0.62;",
  "      slope += (vec2(1.15, 0.7) * (chance - 0.5) + lean) * strength;",
  "      stone *= mix(1.0, 0.72 + 0.56 * chance.x, strength);",
  "      float seam = min(rim.x + 0.10 * (noise(wall * 1.9) - 0.3), rim.y * 1.3 + 0.16 * noise(wall * 1.3 + 20.0));",
  "      stone *= 1.0 - 0.62 * strength * (1.0 - smoothstep(0.03, 0.20 + 0.7 * length(fwidth(wall)), seam)) * smoothstep(0.25, 0.55, noise(wall * 0.23 + 13.0 + strength));",
  "    }",
  "  }",
  // Beds that lie flat, a little out of true, dark along their lower edge.
  "  float up = wall.y + 0.9 * noise(wall * vec2(0.11, 0.3) + 4.0) + 0.05 * wall.x;",
  "  float beds = noise(vec2(wall.x * 0.05 + 3.0, up * 0.5));",
  "  float bed = smoothstep(0.30, 0.42, abs(fract(up * 0.36 + 0.7 * beds) - 0.5));",
  "  if (!isFlat) { stone *= 1.0 - 0.10 * bed * smoothstep(0.52, 0.72, noise(wall * vec2(0.24, 0.5) + 60.0)); }",
  // Water has run down the faces.
  "  float stained = drift(wall / vec2(1.9, 13.0) + 20.0);",
  "  if (!isFlat) { stone *= mix(vec3(1.0), vec3(0.44, 0.40, 0.50), 0.8 * smoothstep(0.50, 0.70, stained)); }",
  "  stone = mix(stone, vec3(0.46, 0.38, 0.36) * (0.4 + 1.8 * light), 0.45 * smoothstep(0.56, 0.74, patchy));",
  // Long cracks with one lit lip.
  "  vec2 bent = wall + 0.55 * vec2(noise(wall * 0.8), noise(wall.yx * 0.8 + 9.0));",
  "  float pixel = length(fwidth(wall));",
  "  float oneWay = noise(bent * vec2(0.46, 0.07) + 3.0);",
  "  float crack = abs(oneWay - 0.5) / max(0.0001, fwidth(oneWay)) * pixel;",
  "  float crackWide = 0.13 * smoothstep(0.26, 0.70, noise(wall * 0.42 + 21.0));",
  "  float split = (1.0 - smoothstep(0.3 * crackWide, crackWide + pixel, crack)) * smoothstep(0.0, 0.03, crackWide) * smoothstep(0.42, 0.58, patchy) * (1.0 - smoothstep(60.0, 150.0, away));",
  "  stone *= 1.0 - 0.72 * split;",
  "  stone *= 1.0 + 0.5 * smoothstep(crackWide + 2.2 * pixel, crackWide + pixel, crack) * smoothstep(0.02, 0.05, crackWide) * (1.0 - split) * nearBy;",
  // Ivy and moss creep down from every ledge.
  "  float creep = mossy * smoothstep(0.54, 0.68, drift(wall / vec2(2.6, 5.4) + 12.0) + 0.22 * face.y + 0.10 * light) * smoothstep(-14.0, -1.0, gardenPoint.y + 5.0 * noise(wall * 0.2 + 7.0));",
  "  float mossHere = max(creep * 0.85, smoothstep(0.42, 0.80, face.y + (patchy - 0.5) * 1.0 + (light - 0.2) * 0.8) * mossy);",
  "  stone = mix(stone, mossAt(wall, nearBy) * (0.62 + 0.38 * step(0.5, share.y)), mossHere);",
  "  slope *= 1.0 - 0.6 * mossHere;",
  "  stone *= mix(1.0, 0.45, smoothstep(0.5, -0.15, gardenPoint.y + (light - 0.2) * 1.4) * step(length((gardenPoint.xz - vec2(-1.0, -27.0)) / vec2(26.0, 26.0)), 1.0) * smoothstep(-4.0, -2.0, gardenPoint.y));",
  "  if (kind == 13.0) { stone = mix(vec3(0.20, 0.13, 0.10), vec3(0.52, 0.38, 0.30), light + 0.3 * (tone - 1.0)) * tone; shine = 0.25; }",
  "} else if (kind < 1.5 || kind == 10.0) {",
  // White marble: soft clouds, dark hair veins, dirt under every edge, moss.
  "  float cloud = drift(wall / 2.6 + 11.0);",
  // The light in the dome shines through its foot.
  "  if (gardenPoint.y > 10.5 && distance(gardenPoint, DOME_MIDDLE) < 30.0 && distance(gardenPoint.xz, DOME_MIDDLE.xz) > 13.0) { glow = vec3(0.25, 0.275, 0.28) * (0.6 + 0.4 * wind.z); }",
  "  float ridge = abs(noise(wall * vec2(0.9, 0.5) + 1.6 * vec2(noise(wall * 0.7), noise(wall.yx * 0.7 + 4.0))) - 0.5);",
  "  float vein = (1.0 - smoothstep(0.0, 0.030 + 0.6 * fwidth(ridge), ridge)) * smoothstep(0.45, 0.7, noise(wall * 0.33 + 40.0));",
  "  stone = mix(vec3(0.50, 0.43, 0.48), vec3(0.88, 0.81, 0.86), smoothstep(0.2, 0.7, cloud * 0.7 + 0.55 * light)) * tone;",
  "  stone *= mix(1.0, 0.82 + 0.6 * fine, 0.5 * nearBy);",
  "  stone = mix(stone, vec3(0.20, 0.17, 0.24), 0.55 * vein);",
  "  float run = drift(wall * vec2(1.4, 0.16) + 70.0);",
  "  if (!isFlat) { stone *= mix(vec3(1.0), vec3(0.62, 0.54, 0.54), 0.75 * smoothstep(0.5, 0.72, run)); }",
  // Joints between its pieces, a couple of metres apart.
  "  float jointWide = 0.012 + 0.7 * fwidth(gardenPlace.x);",
  "  float joint = 1.0 - smoothstep(0.5 * jointWide, jointWide, abs(fract(gardenPlace.x / 2.4 + 0.5) - 0.5) * 2.4);",
  "  stone *= 1.0 - 0.5 * joint * step(0.001, abs(gardenPlace.x)) * (1.0 - smoothstep(30.0, 60.0, away));",
  "  if (kind == 10.0) {",
  // Carved scales that lie over each other along the deck's side.
  "    vec2 scale = gardenPlace * vec2(1.15, 2.3);",
  "    float rowOf = floor(scale.y);",
  "    vec2 cell = vec2(fract(scale.x + 0.5 * mod(rowOf, 2.0)) - 0.5, fract(scale.y));",
  "    float rim = length(cell * vec2(1.0, 0.86) - vec2(0.0, 0.10));",
  "    stone *= 0.62 + 0.5 * smoothstep(0.62, 0.20, rim);",
  "    stone *= 1.0 - 0.45 * smoothstep(0.05, 0.0, abs(rim - 0.56)) * (1.0 - smoothstep(20.0, 50.0, away));",
  "  }",
  "  float mossHere = mossy * smoothstep(0.50, 0.66, drift(wall / 1.7 + 80.0) + 0.16 * face.y);",
  "  stone = mix(stone, mossAt(wall, nearBy), 0.9 * mossHere);",
  "  slope = slopeOf(rockMap, wall, 6.7, greyOf(texture2D(rockMap, wall / 6.7).rgb)) * 0.035;",
  "  shine = 0.16 * (1.0 - mossHere);",
  "} else if (kind < 2.5) {",
  // Dark violet paving, polished by feet.
  "  vec3 slab = texture2D(pavingMap, wall / 5.2).rgb;",
  "  stone = mix(vec3(0.050, 0.042, 0.070), vec3(0.150, 0.125, 0.175), slab.g) * tone;",
  "  if (isFlat && gardenPoint.y > 11.0) {",
  "    float reach = distance(gardenPoint.xz, vec2(" + digits(DOME.x) + ", " + digits(DOME.z) + "));",
  "    float rings = smoothstep(0.24, 0.17, abs(reach - 6.4)) + smoothstep(0.46, 0.40, abs(reach - 11.6)) + smoothstep(0.14, 0.09, abs(reach - 14.6));",
  "    stone = mix(stone, vec3(0.70, 0.64, 0.70) * (0.5 + 0.6 * slab.g), clamp(rings, 0.0, 1.0) * (0.75 + 0.25 * patchy));",
  "    stone = mix(stone, mossAt(wall, nearBy), smoothstep(0.60, 0.72, drift(wall / 3.0 + 6.0)) * 0.8);",
  "  }",
  "  shine = 0.4; wetSky = 0.35;",
  "} else if (kind < 3.5) {",
  // Banded marble under a skin of water, wound into a spiral.
  "  float turn = gardenPlace.y;",
  "  float reach = gardenPlace.x;",
  "  vec2 curl = vec2(cos(turn), sin(turn)) * reach * 0.16;",
  "  float wave = 1.5 * drift(curl * 1.3 + 9.0) + 0.42 * noise(curl * 5.0 + 6.0);",
  "  float wound = reach * 0.19 + turn * 0.15915 + wave;",
  "  float bands = 0.5 + 0.5 * sin(wound * 6.2832);",
  "  float lines = noise(vec2(wound * 17.0, 4.0)) * 0.6 + noise(vec2(wound * 47.0, 9.0)) * 0.4;",
  "  stone = mix(vec3(0.050, 0.110, 0.175), vec3(0.30, 0.42, 0.56), smoothstep(0.16, 0.86, bands * 0.62 + lines * 0.42));",
  "  stone = mix(stone, vec3(0.66, 0.62, 0.70), 0.80 * smoothstep(0.62, 0.92, bands * 0.7 + lines * 0.32));",
  "  stone *= 0.75 + 0.5 * patchy;",
  "  float ripple = noise(gardenPoint.xz * 2.6 + wind.x * 0.35) - noise(gardenPoint.zx * 2.6 - wind.x * 0.3);",
  "  slope = vec2(ripple, -ripple) * (0.02 + 0.10 * wind.z);",
  "  shine = 0.6; wetSky = 1.0;",
  "} else if (kind < 4.5) {",
  // Star glass: deep blue with sparks and pale drifts in it.
  "  float drifts = drift(wall / 1.9 + 14.0);",
  "  stone = mix(vec3(0.010, 0.016, 0.070), vec3(0.055, 0.105, 0.330), smoothstep(0.35, 0.8, drifts));",
  "  vec2 cell = floor(wall * 5.0);",
  "  vec2 spot = fract(wall * 5.0) - vec2(noise(cell * 3.7 + 0.5), noise(cell * 5.9 + 9.5));",
  "  float spark = smoothstep(0.12, 0.02, length(spot)) * step(0.62, noise(cell * 7.7 + 3.5)) * (1.0 - smoothstep(18.0, 60.0, away));",
  "  glow = vec3(0.45, 0.62, 1.0) * spark * 0.9 + vec3(0.02, 0.05, 0.17) * smoothstep(0.5, 0.85, drifts);",
  "  face = normalize(mix(face, flatFace, 0.7));",
  "  shine = 0.8; wetSky = 0.9;",
  "} else if (kind < 5.5) {",
  "  stone = vec3(0.02);",
  "  glow = mix(vec3(0.16, 1.05, 1.15), vec3(1.5, 0.16, 0.20), step(0.5, mossy)) * tone;",
  "} else if (kind < 6.5) {",
  "  vec3 bark = texture2D(barkMap, gardenPlace.yx * vec2(0.8, 0.22)).rgb;",
  "  light = greyOf(bark);",
  "  stone = vec3(0.52, 0.40, 0.31) * (0.24 + 1.7 * light) * tone;",
  "  stone = mix(stone, mossAt(wall, nearBy), mossy * smoothstep(0.40, 0.56, patchy + 0.24 * face.y) * step(0.05, mossy));",
  "} else if (kind < 7.5) {",
  // A thick coat of leaves.
  "  stone = mossAt(wall * 1.6, 1.0) * mix(vec3(0.50, 0.55, 0.50), vec3(1.0), patchy) * tone;",
  "  if (gardenPoint.y > 11.0 && distance(gardenPoint, DOME_MIDDLE) < 34.0) { stone *= vec3(0.62, 0.92, 0.70); }",
  "  slope = slopeOf(mudMap, wall, 1.5, texture2D(mudMap, wall / 1.5).g) * 0.12;",
  "} else if (kind < 8.5) {",
  "  float fold = noise(vec2(gardenPlace.x * 3.2 + 0.8 * noise(wall * 0.8), gardenPoint.y * 0.22));",
  "  stone = mix(vec3(0.30, 0.34, 0.48), vec3(0.78, 0.82, 0.94), smoothstep(0.25, 0.72, fold)) * tone;",
  "  stone *= 0.85 + 0.4 * light;",
  "  stone = mix(stone, mossAt(wall, nearBy), smoothstep(0.62, 0.74, patchy) * smoothstep(3.0, 0.0, gardenPoint.y));",
  "  shine = 0.15;",
  "} else if (kind < 9.5) {",
  // Still water in the small pools.
  "  stone = mix(vec3(0.030, 0.034, 0.030), vec3(0.080, 0.075, 0.050), patchy) * tone;",
  "  stone = mix(stone, vec3(0.026, 0.046, 0.105) * (0.5 + 1.0 * patchy), mossy);",
  "  float ripple = noise(gardenPoint.xz * 1.9 + wind.x * 0.30) - noise(gardenPoint.zx * 1.9 - wind.x * 0.26);",
  "  slope = vec2(ripple, -ripple) * (0.02 + 0.12 * wind.z + 0.02 * wind.y);",
  "  shine = 1.0; wetSky = 1.0;",
  "} else if (kind < 11.5) {",
  // Lily pads: ribs from the middle, a paler rim.
  "  float rib = abs(sin(gardenPlace.y * 7.0));",
  "  stone = mix(vec3(0.120, 0.098, 0.018), vec3(0.330, 0.250, 0.042), 0.35 + 0.65 * noise(gardenPoint.xz * 3.0)) * tone;",
  "  stone *= 0.80 + 0.30 * smoothstep(0.0, 0.25, rib);",
  "  shine = 0.35; wetSky = 0.12;",
  "} else {",
  // Far off: pale towers in the haze.
  "  stone = mix(vec3(0.24, 0.30, 0.46), vec3(0.66, 0.74, 0.92), mossy) * tone * (0.8 + 0.4 * patchy);",
  "}",
  "slope = clamp(slope, vec2(-1.1), vec2(1.1));",
  "if (isFlat) { face += vec3(slope.x, 0.0, slope.y); }",
  "else if (share.x > share.z) { face += vec3(0.0, slope.y, slope.x); }",
  "else { face += vec3(slope, 0.0); }",
  "face = normalize(face);",
  // The map of shade holds one height for each place, so a steep face that
  // leans over is asked for a little nearer to the light.
  "float leap = 0.0;",
  "if (isRock) { leap = 5.0 * smoothstep(-0.05, 0.30, dot(gardenNormal, SUN_WAY)) * smoothstep(0.80, 0.45, gardenNormal.y); }",
  "vec2 lit = lightAt(gardenPoint + gardenNormal * 0.45 + SUN_WAY * leap, 0.35);",
  "if (!isRock) { lit.y = mix(lit.y, 1.0, 0.55); }",
  // A steep face over open air has the sky before it, and never a hard shadow
  // out of its own folds.
  "else {",
  "  float steep = smoothstep(0.80, 0.45, gardenNormal.y);",
  "  vec2 ahead = lightAt(vec3(gardenPoint.x, max(gardenPoint.y, -3.0), gardenPoint.z) + gardenNormal * 11.0, 0.35);",
  "  lit.y = mix(lit.y, max(lit.y, ahead.y), steep);",
  "  lit.x = max(lit.x, 0.8 * ahead.x * steep * smoothstep(-0.15, 0.25, dot(gardenNormal, SUN_WAY)));",
  "}",
].join("\n");

// The ground: what lies where is on the plan.
const LAND_COLOUR = [
  "vec3 face = normalize(gardenNormal);",
  "float away = distance(gardenPoint, cameraPosition);",
  "float nearBy = 1.0 - smoothstep(5.0, 32.0, away);",
  "vec3 toEye = normalize(cameraPosition - gardenPoint);",
  "vec2 spot = gardenPoint.xz;",
  "vec2 ragged = vec2(noise(spot * 2.3), noise(spot.yx * 2.3 + 9.0)) - 0.5;",
  "vec4 plan = texture2D(planMap, fieldPlace(spot + ragged * 0.09));",
  "float white = smoothstep(0.42, 0.58, plan.r);",
  "float dark = smoothstep(0.42, 0.58, plan.g) * (1.0 - white);",
  "float bed = smoothstep(0.30, 0.70, plan.b);",
  "vec2 turned = mat2(0.86, 0.51, -0.51, 0.86) * spot;",
  "vec3 slab = texture2D(pavingMap, turned / 6.1).rgb;",
  "float broad = drift(spot / 8.0 + 4.0);",
  "float light = texture2D(mudMap, spot / 3.1).g;",
  // The paving's own picture brings moss with it; here and there it wins.
  "float worn = greyOf(slab);",
  "vec3 marble = mix(vec3(0.30, 0.235, 0.27), vec3(0.86, 0.78, 0.82), smoothstep(0.04, 0.42, worn)) * mix(0.84, 1.08, smoothstep(0.3, 0.7, broad));",
  "marble = mix(marble, mossAt(spot, nearBy), 0.55 * smoothstep(0.60, 0.74, drift(spot / 2.6 + 60.0)));",
  "vec3 violet = mix(vec3(0.052, 0.044, 0.072), vec3(0.185, 0.150, 0.200), slab.g);",
  "vec3 stone = mossAt(spot, nearBy);",
  "float blade = noise(spot * vec2(9.0, 5.0)) * noise(spot.yx * vec2(17.0, 11.0) + 3.0);",
  "stone *= mix(1.0, 0.72 + 1.1 * blade, nearBy);",
  // Small pink and white flowers, and fallen petals on the stone.
  "vec2 sown = spot + 0.22 * vec2(noise(spot * 1.9), noise(spot.yx * 1.9 + 5.0));",
  "vec2 cell = floor(sown * 4.2);",
  "vec2 off = fract(sown * 4.2) - 0.2 - 0.6 * vec2(noise(cell * 3.3 + 0.5), noise(cell * 5.1 + 7.5));",
  "float chance = noise(cell * 7.7 + 3.5);",
  "float dot2 = smoothstep(0.17, 0.09, length(off)) * (1.0 - smoothstep(12.0, 42.0, away));",
  "vec3 petal = mix(vec3(0.60, 0.20, 0.38), vec3(0.72, 0.56, 0.70), step(0.62, chance));",
  "stone = mix(stone, mix(vec3(0.10, 0.075, 0.030), petal, 0.55), bed * (0.10 + 0.34 * smoothstep(8.0, 45.0, away)) * (0.4 + 0.8 * smoothstep(0.4, 0.7, noise(spot * 2.1))));",
  "stone = mix(stone, petal, dot2 * step(0.40, chance) * bed);",
  "float overWalk = max(white, dark);",
  "stone = mix(stone, mix(violet, marble, white), overWalk);",
  "stone = mix(stone, petal * 0.9, 0.8 * dot2 * step(0.63, chance) * overWalk * smoothstep(0.42, 0.62, broad));",
  // The kerb of the walk: a lit edge and a dark joint behind it.
  "float edge = abs(plan.r - 0.5);",
  "stone *= 1.0 - 0.28 * smoothstep(0.34, 0.12, edge) * step(plan.r, 0.5) * (1.0 - bed);",
  // Under water lies brown stone and mud.
  "float under = smoothstep(0.02, -0.24, gardenPoint.y);",
  "vec3 pebble = texture2D(rockMap, spot / 2.6).rgb;",
  "vec3 mud = mix(vec3(0.085, 0.055, 0.036), vec3(0.300, 0.200, 0.120), 0.55 * light + 0.6 * pebble.g) * mix(1.0, 0.45, smoothstep(-0.3, -1.6, gardenPoint.y));",
  "stone = mix(stone, mud, under);",
  "vec2 slope = slopeOf(mudMap, spot, 3.1, light) * 0.07 * (1.0 - 0.75 * overWalk);",
  "slope += slopeOf(pavingMap, turned, 6.1, greyOf(slab)) * 0.03 * overWalk;",
  "face = normalize(face + vec3(slope.x, 0.0, slope.y));",
  "float open = 1.0;",
  "vec3 glow = vec3(0.0);",
  "float shine = (0.10 * white + 0.25 * dark) * smoothstep(0.1, 0.4, slab.g);",
  "float wetSky = 0.30 * dark + 0.06 * white;",
  "vec2 lit = lightAt(gardenPoint, 0.12);",
].join("\n");

const LEAF_COLOUR = [
  "vec4 leaf = texture2D(leafMap, gardenPlace);",
  "vec2 dots = gardenPlace * vec2(textureSize(leafMap, 0));",
  "float shrunk = log2(max(1.0, max(length(dFdx(dots)), length(dFdy(dots)))));",
  "if (leaf.a * (1.0 + 0.8 * min(4.0, shrunk)) < 0.42) { discard; }",
  "vec3 face = normalize(gardenNormal);",
  "float away = distance(gardenPoint, cameraPosition);",
  "vec3 toEye = normalize(cameraPosition - gardenPoint);",
  "vec3 stone = leaf.rgb * gardenMark.rgb / 128.0 * vec3(0.80, 0.96, 0.82);",
  "float open = 1.0;",
  "float shine = 0.0;",
  "float wetSky = 0.0;",
  "vec2 lit = lightAt(gardenPoint, 0.9);",
  // Light that comes through the leaves from behind.
  "vec3 glow = stone * sunLight * lit.x * 0.36 * pow(max(0.0, dot(-toEye, SUN_WAY)), 3.0);",
  // The pale light in the dome comes through its leaves.
  "if (gardenPoint.y > 11.0 && distance(gardenPoint, DOME_MIDDLE) < 28.0) { glow += stone * skyLight * vec3(0.55, 0.72, 0.60); }",
].join("\n");

const LIGHTING = [
  "if (gardenPoint.y < mirrorFloor) { discard; }",
  "float toward = dot(face, SUN_WAY);",
  "float facing = max(0.0, toward);",
  "#ifdef IS_LEAF",
  "facing = 0.34 + 0.46 * facing;",
  "#endif",
  "open *= lit.y;",
  "vec3 dome = mix(earthLight, skyLight, 0.5 + 0.5 * face.y);",
  // The bright cloud on the open side lights whatever looks that way.
  "dome += skyLight * 0.28 * max(0.0, dot(face, vec3(-0.9, -0.1, 0.1)));",
  "stone *= 1.0 - 0.30 * wind.z;",
  "vec3 seen = stone * (sunLight * facing * lit.x + dome * open) + glow;",
  "if (shine > 0.0) {",
  "  vec3 way = reflect(-toEye, face);",
  "  way.y = abs(way.y);",
  "  float glance = 0.03 + 0.97 * pow(1.0 - clamp(dot(toEye, face), 0.0, 1.0), 4.0);",
  "  seen = mix(seen, skySeen(way) * (0.40 + 0.60 * open), min(1.0, glance * max(wetSky, 0.25 * wind.z)));",
  "  seen += sunLight * lit.x * shine * 0.30 * pow(max(0.0, dot(way, SUN_WAY)), 60.0);",
  "}",
  // Whoever flies into the rock is in the dark, not in an empty shell.
  "#ifdef IS_SOLID",
  "if (!gl_FrontFacing) { seen *= 0.4; }",
  "#endif",
  "outgoingLight = seen;",
].join("\n");

const FOG_CODE = [
  "#ifdef USE_FOG",
  "  float air = airAt(gardenPoint, cameraPosition, fogDensity);",
  "#ifdef IS_SOLID",
  "  if (kind == 12.0) { air = max(air, 0.52 - 0.12 * mossy); }",
  "#endif",
  "  vec3 airColour = fogColor;",
  "  float towardSun = pow(max(0.0, dot(normalize(gardenPoint - cameraPosition), normalize(vec3(SUN_WAY.x, 0.25, SUN_WAY.z)))), 5.0);",
  "  airColour = mix(airColour, dot(fogColor, vec3(0.36)) * vec3(1.13, 1.17, 1.10), 0.62 * towardSun * (1.0 - 0.8 * wind.z));",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColour, min(0.985, air));",
  // Under the leaves of the dome the light hangs thick: pale for whoever looks
  // in, warm for whoever stands inside. It counts how far one looks through it.
  "  vec3 through = gardenPoint - cameraPosition;",
  "  float whole = length(through);",
  "  through /= max(0.001, whole);",
  "  vec3 fromDome = cameraPosition - DOME_MIDDLE;",
  "  float nearest = dot(fromDome, through);",
  "  float inside = nearest * nearest - dot(fromDome, fromDome) + DOME_REACH * DOME_REACH;",
  "  if (inside > 0.0) {",
  "    inside = sqrt(inside);",
  "    float lit = max(0.0, min(whole, -nearest + inside) - max(0.0, -nearest - inside));",
  "    float within = smoothstep(DOME_REACH + 2.0, DOME_REACH - 6.0, length(fromDome));",
  "    float haze = (1.0 - exp(-lit / mix(46.0, 40.0, within))) * mix(0.86, 0.42 + 0.58 * towardSun, within) * (1.0 - 0.5 * wind.z);",
  "    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(mistWhite * mix(vec3(1.12, 1.30, 1.22), vec3(1.15, 0.66, 0.56) + vec3(0.7, 0.45, 0.40) * towardSun, within), 1.0)).rgb, haze);",
  "  }",
  // The cloud swallows the feet of the rock.
  "  float cloud = cloudAt(gardenPoint, cameraPosition);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(mix(mistShade, mistWhite, 0.55 + 0.45 * cloud), 1.0)).rgb, cloud);",
  "#endif",
].join("\n");

const KINDS = {
  solid: { defines: { IS_SOLID: 1 }, colour: SOLID_COLOUR },
  land: { defines: { IS_LAND: 1 }, colour: LAND_COLOUR },
  leaf: { defines: { IS_LEAF: 1 }, colour: LEAF_COLOUR },
};

// The numbers all the materials here share.
export function makeShared(THREE, pictures) {
  return {
    wind: { value: new THREE.Color(0, 0, 0) },
    rockMap: { value: pictures.rock },
    mudMap: { value: pictures.mud },
    barkMap: { value: pictures.bark },
    plateMap: { value: pictures.plates },
    pavingMap: { value: pictures.paving },
    leafMap: { value: pictures.leaves },
    planMap: { value: pictures.plan },
    shadeMap: { value: null },
    cornerNumbers: { value: makeCornerNumbers(THREE) },
    sunLight: { value: new THREE.Color(1, 1, 1) },
    skyLight: { value: new THREE.Color(1, 1, 1) },
    earthLight: { value: new THREE.Color(1, 1, 1) },
    skyLow: { value: new THREE.Color(1, 1, 1) },
    skyHigh: { value: new THREE.Color(1, 1, 1) },
    // The cloud below in its light and in its shade (see the mist file).
    mistWhite: { value: new THREE.Color(1, 1, 1) },
    mistShade: { value: new THREE.Color(1, 1, 1) },
    // Below this nothing is drawn: set while the pond's mirror picture is made.
    mirrorFloor: { value: -200 },
  };
}

// Makes the material of one kind ("solid", "land", "leaf").
export function makeGardenMaterial(THREE, kindName, shared) {
  const kind = KINDS[kindName];
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  if (kindName === "land") {
    material.side = THREE.FrontSide;
  }
  material.defines = Object.assign({}, kind.defines);
  material.onBeforeCompile = function addGarden(shader) {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = VERTEX_HEAD + "\n" + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_MOVE);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", FRAGMENT_HEAD + "\nvoid main() {")
      .replace("vec3 outgoingLight = reflectedLight.indirectDiffuse;", "vec3 outgoingLight;\n" + kind.colour + "\n" + LIGHTING)
      .replace("#include <fog_fragment>", FOG_CODE);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "gardens-of-esila-around-" + kindName;
  };
  return material;
}

// What the falls and the sky need of the light above.
export const NOISE_AND_AIR = CORNER_NOISE_GLSL + "\n" + AIR_GLSL;
export const POND_LEVEL = WATER;

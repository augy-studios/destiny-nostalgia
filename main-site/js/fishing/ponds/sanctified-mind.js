// Fishing: the Sanctified Mind, the last arena of the Garden of Salvation, in
// the Black Garden.
//
// You stand at the front edge of a floor of huge pale stone slabs, with a wide
// lake of Vex milk before you and a black, starry sky over it. A rounded mossy
// cliff fills the right, lower and darker ones with ruins and pale blossom
// trees stand on the left, and the middle is open but for low ridges, small
// spikes and a flat black wedge between two long stone rails.
//
// Everything here is a handful of big meshes, one for each material: the pale
// stone (floor, terraces, fern blocks, rails), the cut-out plants, the grass and
// the mist. The cliffs, with their ruins and trees, are painted on two sheets by
// sanctified-mind-cliffs.js. The Vex machines and the sleeping Mind itself are in
// sanctified-mind-machines.js.
// All sizes are in metres; see scene-parts.js for what `context` holds.

import { seededRandom } from "../fish-models.js";
import { addPicture, makeDay, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { makeNoiseTile } from "../scene-rock-paint.js";
import { WATER_LEVEL, fractalNoise, makeRockGeometry, smoothStep } from "../scene-terrain.js";
import { addMist, capFog, countFor, isInFishStrip, isInLandingStrip, pickSpots } from "../scene-parts.js";
import { joinGeometries, makeCardMaterial, makeGrassMaterial, makeTuftGeometry, placeMany } from "../scene-plants.js";
import { paintLeftCliffs, paintRightCliff, placeInShot } from "./sanctified-mind-cliffs.js";
import { addSleepingMind, addVexRuins } from "./sanctified-mind-machines.js";

/* ------------------------------------------------------------------ */
/* Where things are                                                     */
/* ------------------------------------------------------------------ */

// The colour of the haze that rain brings over the cliffs.
const HAZE_COLOUR = "#2c4a4c";

// The slab floor: how far it runs to each side, its top (a hair over the
// level bank), how far in from the water's edge
// it ends in a step, and how long each straight piece of that edge is.
const FLOOR_HALF_WIDTH = 21;
const FLOOR_TOP = 0.008;
const STEP_INWARD = 0.55;
const SLAB_WIDTH = 2.7;
// Metres of stone one copy of the slab picture covers.
const SLAB_TILE = 4;

// The raised terraces to both sides of the casting lane, as boxes of stone:
// x, z, width, depth, top, turn (radians) and how mossy they are (0 to 1).
const TERRACES = [
  { x: -10.6, z: -7.3, width: 8.2, depth: 5.4, top: 0.07, turn: 0.05, moss: 0.75 },
  { x: -15.8, z: -9.6, width: 9, depth: 8.4, top: 0.36, turn: 0.11, moss: 0.8 },
  { x: 12.2, z: -6.6, width: 8.0, depth: 4.6, top: 0.08, turn: -0.06, moss: 0.15 },
  { x: 17.4, z: -8.2, width: 8.4, depth: 7.4, top: 0.4, turn: -0.12, moss: 0.25 },
];

// The two mossy blocks with ferns on them: one beside the casting lane, and
// one on a last broken slab out in the milk, well past the longest cast, so
// that it stands before the foot of the sleeping Mind as it does in the arena.
// `height` is where its top is.
const FERN_BLOCKS = [
  { x: -6.8, z: -7.7, foot: -0.1, width: 1.35, height: 1.35, depth: 1.25, turn: 0.2, shade: 0.95, fernSize: 1 },
  { x: -0.15, z: -23, foot: -0.9, width: 2.0, height: 1.5, depth: 1.9, turn: -0.1, shade: 0.6, fernSize: 1.9 },
];

// The long stone rails to both sides of the black wedge, each a straight line
// from its near end to its far end: x, z, x, z, and how brightly the light
// catches it.
const RAILS = [[-47, -31, -21.5, -60, 3.2], [47, -31, 21.5, -60, 0.8]];

// The black wedge in the milk behind the Mind: a low, wide, flat pyramid.
const WEDGE = { halfWidth: 20, nearZ: -61, farZ: -86, ridgeZ: -71, height: 1.35 };

// Soft banks of haze standing over the milk: x, z, width, height, colour and
// how thick each is at its foot. The last ones are the rust-coloured haze low
// down on the right.
const HAZE_BANKS = [
  { x: 0, z: -118, width: 260, height: 12, colour: "#5d7f8a", strength: 0.55 },
  { x: 0, z: -89, width: 190, height: 4.2, colour: "#7f97ad", strength: 0.4 },
  { x: 47, z: -44, width: 44, height: 8, colour: "#a04a22", strength: 0.2 },
  { x: 41, z: -80, width: 32, height: 7, colour: "#96502c", strength: 0.2 },
];

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// A fresh canvas of the given size.
function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// A grid of random numbers for tilingNoise(), `across` by `up` cells.
function noiseCells(random, across, up) {
  const values = new Float32Array(across * up);
  for (let index = 0; index < values.length; index += 1) {
    values[index] = random();
  }
  return { across, up, values };
}

// Smooth noise (0 to 1) at a place on a picture (both 0 to 1), wrapping round
// at its edges.
function tilingNoise(cells, placeX, placeY) {
  const pointX = placeX * cells.across;
  const pointY = placeY * cells.up;
  const cellX = Math.floor(pointX);
  const cellY = Math.floor(pointY);
  let blendX = pointX - cellX;
  let blendY = pointY - cellY;
  blendX = blendX * blendX * (3 - 2 * blendX);
  blendY = blendY * blendY * (3 - 2 * blendY);
  const left = ((cellX % cells.across) + cells.across) % cells.across;
  const right = (left + 1) % cells.across;
  const low = (((cellY % cells.up) + cells.up) % cells.up) * cells.across;
  const high = ((((cellY + 1) % cells.up) + cells.up) % cells.up) * cells.across;
  const near = cells.values[low + left] + (cells.values[low + right] - cells.values[low + left]) * blendX;
  const far = cells.values[high + left] + (cells.values[high + right] - cells.values[high + left]) * blendX;
  return near + (far - near) * blendY;
}

// The slabs' stone, near white so the light and the shader can tint it:
// brushed along one way, blotched, scuffed in short parallel scratches and
// pitted. Tiles.
function paintSlabStone(size, random) {
  const canvas = newCanvas(size, size);
  const context = canvas.getContext("2d");
  const image = context.createImageData(size, size);
  const broad = noiseCells(random, 5, 5);
  const middle = noiseCells(random, 17, 23);
  const brushed = noiseCells(random, 24, 150);
  const grit = noiseCells(random, 220, 220);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      const bend = tilingNoise(broad, across, down);
      let value = 0.56 + bend * 0.2 + (tilingNoise(middle, across + bend * 0.1, down) - 0.5) * 0.3;
      value = value + (tilingNoise(brushed, across, down + across + bend * 0.03) - 0.5) * 0.12 + (tilingNoise(grit, across, down) - 0.5) * 0.14;
      value = Math.min(1, Math.max(0, value));
      const index = (row * size + column) * 4;
      image.data[index] = 120 + value * 122;
      image.data[index + 1] = 136 + value * 116;
      image.data[index + 2] = 140 + value * 114;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const unit = size / 1024;
  context.lineCap = "round";
  // Scuffs: patches of short scratches, all of a patch lying the same way.
  for (let patch = 0; patch < 46; patch += 1) {
    const centreX = random() * size;
    const centreY = random() * size;
    const heading = 0.5 + Math.floor(random() * 2) * 1.5 + (random() - 0.5) * 0.3;
    const reach = (30 + random() * 90) * unit;
    const isDark = random() < 0.7;
    for (let scratch = 0; scratch < 34; scratch += 1) {
      const startX = centreX + (random() - 0.5) * reach * 2;
      const startY = centreY + (random() - 0.5) * reach * 1.4;
      const length = (10 + random() * 46) * unit;
      let colour = "rgba(226,240,240,";
      if (isDark) {
        colour = "rgba(58,88,88,";
      }
      context.strokeStyle = colour + (0.05 + random() * 0.2) + ")";
      context.lineWidth = (0.7 + random() * 1.5) * unit;
      context.beginPath();
      context.moveTo(startX, startY);
      context.lineTo(startX + Math.cos(heading) * length, startY + Math.sin(heading) * length);
      context.stroke();
    }
  }
  // Pits.
  for (let pit = 0; pit < 300; pit += 1) {
    const pitX = random() * size;
    const pitY = random() * size;
    const radius = (0.7 + Math.pow(random(), 3) * 3) * unit;
    context.fillStyle = "rgba(44,70,72," + (0.25 + random() * 0.4) + ")";
    context.beginPath();
    context.ellipse(pitX, pitY, radius * 1.3, radius, random() * 3, 0, Math.PI * 2);
    context.fill();
  }
  return canvas;
}

// The cut-out plants, four to one picture: a fern frond (top left), hanging
// vines (top right) and a tuft of small leaves (bottom right).
function paintPlants(random) {
  const canvas = newCanvas(512, 512);
  const context = canvas.getContext("2d");
  // All but clear, so that no black bleeds into the leaves when it is small.
  // (Any clearer, and the green would round to a glaring one.)
  context.fillStyle = "rgba(110,150,90,0.02)";
  context.fillRect(0, 0, 512, 512);
  // The frond: a rib with a pair of narrow leaves every few pixels.
  for (let pair = 0; pair < 26; pair += 1) {
    const along = pair / 26;
    const ribY = 246 - along * 226;
    const reach = 92 * Math.sin(Math.PI * Math.pow(0.12 + along * 0.86, 0.8)) + 6;
    for (const side of [-1, 1]) {
      const green = 104 + Math.floor(random() * 46);
      context.fillStyle = "rgb(" + Math.floor(green * 0.8) + "," + green + "," + Math.floor(green * 0.6) + ")";
      context.beginPath();
      context.moveTo(128, ribY + 5);
      context.quadraticCurveTo(128 + side * reach * 0.5, ribY - 14, 128 + side * reach, ribY - 26);
      context.quadraticCurveTo(128 + side * reach * 0.5, ribY + 2, 128, ribY - 5);
      context.fill();
    }
  }
  context.strokeStyle = "#8a9a68";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(128, 254);
  context.lineTo(128, 22);
  context.stroke();
  // The vines: wavering strands of small leaves.
  for (let strand = 0; strand < 9; strand += 1) {
    let pointX = 276 + strand * 26 + random() * 10;
    const end = 120 + random() * 130;
    const isPale = random() < 0.35;
    for (let pointY = 2; pointY < end; pointY += 6) {
      pointX = pointX + (random() - 0.5) * 5;
      let green = 84 + Math.floor(random() * 60);
      if (isPale) {
        green = green + 46;
      }
      context.fillStyle = "rgb(" + Math.floor(green * 0.96) + "," + green + "," + Math.floor(green * 0.62) + ")";
      const width = 9 * (1 - 0.5 * (pointY / end));
      context.beginPath();
      context.ellipse(pointX + (random() - 0.5) * 10, pointY, width, 4.5, (random() - 0.5) * 2, 0, Math.PI * 2);
      context.fill();
    }
  }
  // The tuft of small leaves.
  for (let leaf = 0; leaf < 70; leaf += 1) {
    const heading = -Math.PI / 2 + (random() - 0.5) * 2.2;
    const length = 60 + random() * 160;
    const tipX = 384 + Math.cos(heading) * length * 0.7;
    const tipY = 508 + Math.sin(heading) * length;
    const green = 90 + Math.floor(random() * 80);
    context.fillStyle = "rgb(" + Math.floor(green * 0.84) + "," + green + "," + Math.floor(green * 0.58) + ")";
    context.beginPath();
    context.moveTo(384 + (random() - 0.5) * 60, 510);
    context.quadraticCurveTo((384 + tipX) / 2 - 7, (508 + tipY) / 2, tipX, Math.max(tipY, 262));
    context.quadraticCurveTo((384 + tipX) / 2 + 7, (508 + tipY) / 2, 384 + (random() - 0.5) * 60, 510);
    context.fill();
  }
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Pale stone                                                           */
/* ------------------------------------------------------------------ */

// Says how a piece of pale stone is drawn, in its vertex colours: `shade` is
// how bright it is, `joints` is 1 where the slabs' joints run over it, and
// `moss` how mossy it is (0 is bare).
function markStone(THREE, geometry, shade, joints, moss) {
  const count = geometry.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    colours[index * 3] = shade;
    colours[index * 3 + 1] = joints;
    colours[index * 3 + 2] = moss;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// A block of stone with worn, bevelled edges, its corners knocked about a
// little. Options: { x, z, base (the y of its foot), width, height, depth,
// turn (about y), lean (about z), bevel, wear (metres), shade, joints, moss }.
function stoneBlock(THREE, random, options) {
  const half = [options.width / 2, options.height / 2, options.depth / 2];
  const bevel = options.bevel;
  const cornerWear = [];
  for (let corner = 0; corner < 8; corner += 1) {
    cornerWear.push([(random() - 0.5) * options.wear, (random() - 0.5) * options.wear, (random() - 0.5) * options.wear]);
  }
  // The point of `corner` that lies on the face across `axis`.
  function pointOf(corner, axis) {
    const signs = [((corner & 1) * 2) - 1, (((corner >> 1) & 1) * 2) - 1, (((corner >> 2) & 1) * 2) - 1];
    const point = [];
    for (let part = 0; part < 3; part += 1) {
      let reach = half[part] - bevel;
      if (part === axis) {
        reach = half[part];
      }
      point.push(signs[part] * reach + cornerWear[corner][part]);
    }
    return point;
  }
  const positions = [];
  const uvs = [];
  const shiftU = random();
  const shiftV = random();
  // Adds a flat piece through `list` (three or four points), turned so that it
  // faces away from the middle, with its picture laid on across `axis`.
  function addPiece(list, axis) {
    const first = new THREE.Vector3(...list[0]);
    const facing = new THREE.Vector3(...list[1]).sub(first).cross(new THREE.Vector3(...list[2]).sub(first));
    const middle = new THREE.Vector3();
    for (const point of list) {
      middle.add(new THREE.Vector3(...point));
    }
    let order = [0, 1, 2, 0, 2, 3];
    if (facing.dot(middle) < 0) {
      order = [0, 2, 1, 0, 3, 2];
    }
    if (list.length === 3) {
      order = order.slice(0, 3);
    }
    for (const index of order) {
      const point = list[index];
      positions.push(point[0], point[1], point[2]);
      let across = point[0];
      let along = point[1];
      if (axis === 0) {
        across = point[2];
      } else if (axis === 1) {
        along = point[2];
      }
      uvs.push(across / SLAB_TILE + shiftU, along / SLAB_TILE + shiftV);
    }
  }
  for (let axis = 0; axis < 3; axis += 1) {
    const second = 1 << ((axis + 1) % 3);
    const third = 1 << ((axis + 2) % 3);
    for (const side of [0, 1 << axis]) {
      addPiece([pointOf(side, axis), pointOf(side + second, axis), pointOf(side + second + third, axis), pointOf(side + third, axis)], axis);
    }
    // The bevels along the edges that run along `axis`.
    const secondAxis = (axis + 1) % 3;
    const thirdAxis = (axis + 2) % 3;
    for (const near of [0, second]) {
      for (const high of [0, third]) {
        const start = near + high;
        const end = start + (1 << axis);
        addPiece([pointOf(start, secondAxis), pointOf(end, secondAxis), pointOf(end, thirdAxis), pointOf(start, thirdAxis)], secondAxis);
      }
    }
  }
  for (let corner = 0; corner < 8; corner += 1) {
    addPiece([pointOf(corner, 0), pointOf(corner, 1), pointOf(corner, 2)], 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.computeVertexNormals();
  geometry.rotateZ(options.lean);
  geometry.rotateY(options.turn);
  geometry.translate(options.x, options.base + half[1], options.z);
  return markStone(THREE, geometry, options.shade, options.joints, options.moss);
}

// The z of the water's edge at `pointX`, looking out from the bank.
function shoreLineAt(terrain, pointX) {
  let near = -1;
  let far = -30;
  for (let step = 0; step < 24; step += 1) {
    const middle = (near + far) / 2;
    if (terrain.shoreDistance(pointX, middle) > 0) {
      near = middle;
    } else {
      far = middle;
    }
  }
  return near;
}

// Where the slabs end: gives back a function that says the z of the step's edge at
// a place along the floor. The step is made of straight pieces.
function stepLine(terrain) {
  const pieces = Math.ceil(FLOOR_HALF_WIDTH / SLAB_WIDTH);
  const corners = [];
  for (let piece = -pieces; piece <= pieces; piece += 1) {
    corners.push(shoreLineAt(terrain, piece * SLAB_WIDTH) + STEP_INWARD);
  }
  return function stepAt(pointX) {
    const place = pointX / SLAB_WIDTH + pieces;
    const first = Math.min(corners.length - 2, Math.max(0, Math.floor(place)));
    return corners[first] + (corners[first + 1] - corners[first]) * (place - first);
  };
}

// The floor you stand on: level slabs up to a low step, then a worn lower
// course that slopes into the milk just as the beach under it does, so the
// small waves run up over it. The step is made of straight pieces that follow
// the water's edge, so from above the floor is a fan.
function floorGeometry(THREE, context) {
  const { terrain, random, quality } = context;
  const stepAt = stepLine(terrain);
  const columns = countFor(quality, 240, 160, 90);
  const chips = [];
  for (let column = 0; column <= columns; column += 1) {
    chips.push(Math.pow(random(), 6) * 0.07 + (fractalNoise(column * 0.4, 3, 71, 2) - 0.5) * 0.02);
  }
  // It ends where the milk is too deep to see through.
  const lowerCourse = [0, 0.05, 0.16, 0.35, 0.6, 0.9, 1.25, 1.7, 2.1, 2.5];
  // Every strip of the floor, from the back to under the milk, as its two
  // edges: [metres past the step, height ("beach" follows the ground), shade].
  const strips = [
    [[-7, FLOOR_TOP, 1], [-1.2, FLOOR_TOP, 1]], [[-1.2, FLOOR_TOP, 1], [-0.035, FLOOR_TOP, 1.06]],
    [[-0.035, FLOOR_TOP, 1.5], [0, FLOOR_TOP - 0.022, 1.3]], [[0, FLOOR_TOP - 0.022, 0.6], [0.006, -0.16, 0.35]],
  ];
  for (let index = 1; index < lowerCourse.length; index += 1) {
    const shades = [];
    for (const out of [lowerCourse[index - 1], lowerCourse[index]]) {
      shades.push(0.42 + 0.58 * smoothStep(0, 0.12, out));
    }
    strips.push([[lowerCourse[index - 1], "beach", shades[0]], [lowerCourse[index], "beach", shades[1]]]);
  }
  strips.push([[2.5, "beach", 0.8], [2.54, -0.9, 0.5]]);
  const positions = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  for (const strip of strips) {
    const first = positions.length / 3;
    for (const edge of strip) {
      for (let column = 0; column <= columns; column += 1) {
        const pointX = (column / columns) * 2 * FLOOR_HALF_WIDTH - FLOOR_HALF_WIDTH;
        let chip = 0;
        if (Math.abs(edge[0]) < 0.04) {
          chip = chips[column];
        }
        let pointZ = stepAt(pointX) - edge[0] + chip;
        if (edge[0] < -5) {
          pointZ = 3.2;
        }
        let height = edge[1];
        if (height === "beach") {
          height = Math.min(terrain.heightAt(pointX, pointZ) + 0.002, FLOOR_TOP - 0.03);
        }
        positions.push(pointX, height, pointZ);
        // No moss under the milk: green would show through it as brown.
        const moss = (0.2 + 0.78 * smoothStep(1.9, -3, pointX)) * smoothStep(1, 0.4, edge[0]);
        colours.push(edge[2], 1, moss);
        uvs.push(pointX / SLAB_TILE, pointZ / SLAB_TILE);
      }
    }
    for (let column = 0; column < columns; column += 1) {
      const near = first + column;
      const far = near + columns + 1;
      indices.push(near, near + 1, far, near + 1, far + 1, far);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The black wedge in the milk, as four flat slopes.
function wedgeGeometry(THREE) {
  const foot = WATER_LEVEL - 0.3;
  const left = [-WEDGE.halfWidth, foot, WEDGE.nearZ];
  const right = [WEDGE.halfWidth, foot, WEDGE.nearZ];
  const far = [0, foot, WEDGE.farZ];
  const top = [0, WEDGE.height, WEDGE.ridgeZ];
  const positions = [];
  for (const corner of [left, right, top, right, far, top, far, left, top]) {
    positions.push(corner[0], corner[1], corner[2]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return markStone(THREE, geometry, 0.07, 0, 0);
}

// The material of all the pale stone. The joints between the slabs are worked
// out per pixel, so they stay sharp close to; each slab has its own tint. Moss
// lies in long smears, thickest along the joints, and the sleeping Mind's light
// glosses the floor in front of it. `glow` is that light's live colour.
function makeSlabMaterial(THREE, context, picture, glow) {
  const { quality, textures, wetness } = context;
  let material = null;
  if (quality === "high") {
    material = new THREE.MeshStandardMaterial({ map: picture, bumpMap: picture, bumpScale: 1.6, vertexColors: true, roughness: 0.74, metalness: 0 });
  } else {
    material = new THREE.MeshLambertMaterial({ map: picture, vertexColors: true });
  }
  const uniforms = { slabMoss: { value: textures.moss }, slabMacro: { value: textures.macro }, slabWetness: wetness, slabGlow: glow };
  material.onBeforeCompile = function addSlabs(shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "varying vec3 slabWorld;\nvarying vec3 slabUp;\n" + shader.vertexShader.replace("#include <worldpos_vertex>", [
      "#include <worldpos_vertex>",
      "slabWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      "slabUp = normalize(objectNormal);",
    ].join("\n"));
    shader.fragmentShader = [
      "varying vec3 slabWorld;",
      "varying vec3 slabUp;",
      "uniform sampler2D slabMoss;",
      "uniform sampler2D slabMacro;",
      "uniform float slabWetness;",
      "uniform vec3 slabGlow;",
      "float slabHash(vec2 point) { return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453); }",
      "// How far (metres) a point is from the nearest joint (x) and a number of",
      "// the slab's own (y): long rows running away from you, cut across at",
      "// different places in each.",
      "vec2 slabJoint(vec2 point) {",
      "  float across = (point.x - 0.35) / " + SLAB_WIDTH.toFixed(2) + ";",
      "  float row = floor(across);",
      "  float along = point.y / 4.3 + slabHash(vec2(row, 3.0)) * 0.9;",
      "  float place = floor(along);",
      "  float acrossGap = min(fract(across), 1.0 - fract(across)) * " + SLAB_WIDTH.toFixed(2) + ";",
      "  float alongGap = min(fract(along), 1.0 - fract(along)) * 4.3;",
      "  return vec2(min(acrossGap, alongGap), slabHash(vec2(row, place) + 7.0));",
      "}",
    ].join("\n") + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", [
        "vec3 slabStone = texture2D(map, vMapUv).rgb;",
        "// Finer grain close to, from the same picture.",
        "float slabNearby = 1.0 - smoothstep(3.0, 11.0, length(cameraPosition - slabWorld));",
        "slabStone *= mix(1.0, 0.52 + 0.68 * texture2D(map, vMapUv.yx * 4.3 + 0.3).g, slabNearby);",
        "vec3 slabBroad = texture2D(slabMacro, slabWorld.xz * 0.075 + slabWorld.y * 0.09).rgb;",
        "vec3 slabSmear = texture2D(slabMacro, vec2(slabWorld.x * 0.11 + slabWorld.z * 0.05, slabWorld.z * 0.34 + slabWorld.y * 0.3)).rgb;",
        "float slabLevel = smoothstep(0.75, 0.95, slabUp.y);",
        "vec2 slabGap = slabJoint(slabWorld.xz);",
        "float slabHasJoint = vColor.g * slabLevel;",
        "// Large plain stone: blotches and a tint for each slab.",
        "slabStone *= vec3(0.86, 1.0, 1.0) * (0.72 + 0.4 * slabBroad.r + 0.16 * (slabGap.y - 0.5) * slabHasJoint);",
        "// Stains of dark blue-green, in the same smears as the moss.",
        "float slabStain = smoothstep(0.46, 0.74, slabSmear.g * 0.6 + slabBroad.b * 0.55);",
        "slabStone = mix(slabStone, slabStone * vec3(0.34, 0.62, 0.6), slabStain * 0.7);",
        "// Far away, where a joint is thinner than a pixel, it fades instead of",
        "// breaking up into dots.",
        "float slabPixel = length(fwidth(slabWorld.xz));",
        "// Its edges are worn uneven: wider in some places, all but closed in others.",
        "float slabWide = 0.003 + 0.016 * smoothstep(0.3, 0.8, texture2D(map, vMapUv * 1.7 + 0.6).g) * slabBroad.g * 2.0;",
        "float slabEdge = (1.0 - smoothstep(0.002, slabWide + slabPixel, slabGap.x)) * min(1.0, 0.03 / (slabPixel + 0.001));",
        "float slabWorn = smoothstep(slabWide, slabWide + 0.012, slabGap.x) * (1.0 - smoothstep(slabWide + 0.012, slabWide + 0.06, slabGap.x));",
        "slabStone *= 1.0 + 0.4 * slabWorn * slabHasJoint * slabBroad.r * 2.0;",
        "// Moss: on what faces up, thick or thin by the vertex colour.",
        "vec3 slabTuft = texture2D(slabMoss, slabWorld.xz * 1.3 + slabWorld.y * 0.7).rgb;",
        "slabTuft = mix(slabTuft, slabTuft * (0.5 + 2.2 * texture2D(slabMoss, slabWorld.xz * 4.1 + 0.2).g), slabNearby);",
        "float slabNear = (1.0 - smoothstep(0.0, 0.3, slabGap.x)) * slabHasJoint;",
        "float slabCover = vColor.b * 1.02 + (slabSmear.r - 0.5) * 0.9 + (slabBroad.g - 0.5) * 0.5 + slabNear * 0.12 - (1.0 - smoothstep(0.1, 0.8, slabUp.y)) * 0.85;",
        "slabCover = smoothstep(0.44, 0.74, slabCover + (slabTuft.g - 0.22) * 0.9) * step(0.001, vColor.b);",
        "vec3 slabGreen = mix(vec3(dot(slabTuft, vec3(0.34))), slabTuft, 0.62) * vec3(0.92, 1.0, 0.98) * (0.55 + 0.7 * slabSmear.b);",
        "slabStone = mix(slabStone, slabGreen, slabCover * 0.9);",
        "slabStone *= 1.0 - 0.7 * slabEdge * slabHasJoint * (1.0 - 0.5 * slabCover);",
        "// Dimmer right at your feet, behind the buttons and the catch card.",
        "float slabFeet = mix(1.0, 0.55, smoothstep(-2.5, -1.55, slabWorld.z));",
        "slabStone *= slabFeet;",
        "// Dark where the milk has just been, and all over in the wet.",
        "float slabDamp = (1.0 - smoothstep(0.03, 0.13, slabWorld.y - (" + WATER_LEVEL.toFixed(2) + "))) * 0.4;",
        "slabStone *= (1.0 - slabDamp) * (1.0 - 0.3 * slabWetness);",
        "diffuseColor.rgb *= slabStone;",
      ].join("\n"))
      .replace("#include <color_fragment>", "diffuseColor.rgb *= vColor.r;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(roughness, 0.42, max(slabDamp * 2.0, slabWetness * 0.8)), 1.0, slabCover * 0.8);")
      .replace("#include <opaque_fragment>", [
        "#include <opaque_fragment>",
        "// The Mind's light, thrown back by the worn stone in a long soft streak.",
        "vec3 slabToEye = normalize(cameraPosition - slabWorld);",
        "vec3 slabToMind = normalize(vec3(0.0, 5.0, -46.0) - slabWorld);",
        "float slabGloss = max(dot(normalize(slabToEye + slabToMind), normalize(slabUp + (slabStone - 0.5) * 0.16)), 0.0);",
        "gl_FragColor.rgb += slabGlow * (pow(slabGloss, 20.0) * 0.7 + pow(slabGloss, 90.0) * 0.8) * slabLevel * slabFeet * (1.0 - 0.8 * slabCover) * (0.35 + slabStone.g) * vColor.r * (1.0 - slabEdge * slabHasJoint);",
      ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "sanctified-slabs";
  };
  const haze = { value: 0.5 };
  context.hazeUniforms.push({ uniform: haze, base: 0.5 });
  return capFog(material, haze);
}

// Everything of pale stone, as one mesh: the floor, the terraces, the fern
// blocks, the rails, the wedge and the loose stones. Returns its
// material, for the weather.
function addPaleStone(THREE, context, glow) {
  const { group, random, quality } = context;
  const size = countFor(quality, 1024, 1024, 512);
  const picture = textureFrom(THREE, paintSlabStone(size, random), true, countFor(quality, 8, 4, 2));
  const parts = [floorGeometry(THREE, context), wedgeGeometry(THREE)];
  for (const terrace of TERRACES) {
    parts.push(stoneBlock(THREE, random, { x: terrace.x, z: terrace.z, base: terrace.top - 1.4, width: terrace.width, height: 1.4, depth: terrace.depth, turn: terrace.turn, lean: 0, bevel: 0.05, wear: 0.03, shade: 1, joints: 1, moss: terrace.moss }));
  }
  // The fern blocks, each with a smaller one behind it.
  for (const block of FERN_BLOCKS) {
    parts.push(stoneBlock(THREE, random, { x: block.x, z: block.z, base: block.foot, width: block.width, height: block.height - block.foot, depth: block.depth, turn: block.turn, lean: 0.012, bevel: 0.035, wear: 0.04, shade: block.shade, joints: 0, moss: 1 }));
    parts.push(stoneBlock(THREE, random, { x: block.x - 0.55, z: block.z - 0.75, base: block.foot - 0.3, width: block.width * 0.9, height: block.height - block.foot - 0.2, depth: 0.7, turn: block.turn, lean: 0, bevel: 0.03, wear: 0.04, shade: 0.8, joints: 0, moss: 0.3 }));
  }
  // The broken slab the far one stands on.
  parts.push(stoneBlock(THREE, random, { x: 0.3, z: -23.1, base: -1.2, width: 4.6, height: 1.13, depth: 3.4, turn: 0.12, lean: 0.01, bevel: 0.05, wear: 0.25, shade: 0.9, joints: 0, moss: 0.6 }));
  for (const rail of RAILS) {
    const pieces = 8;
    const turn = Math.atan2(rail[2] - rail[0], rail[3] - rail[1]) + Math.PI / 2;
    const length = Math.hypot(rail[2] - rail[0], rail[3] - rail[1]) / pieces;
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = (piece + 0.5) / pieces;
      parts.push(stoneBlock(THREE, random, { x: rail[0] + (rail[2] - rail[0]) * share, z: rail[1] + (rail[3] - rail[1]) * share, base: -1, width: length - 0.12, height: 1.34, depth: 1.3, turn, lean: 0, bevel: 0.1, wear: 0.05, shade: rail[4], joints: 0, moss: 0 }));
    }
  }
  // Loose stones on the floor, small where fish are landed.
  const spots = pickSpots(random, countFor(quality, 40, 26, 14), { minimumX: -8, maximumX: 9, nearZ: -0.9, farZ: -3.2 }, function offTheStrip(pointX, pointZ) {
    return !isInFishStrip(pointX, pointZ) && !isInLandingStrip(pointX, pointZ) && Math.abs(pointX) > 1.7;
  });
  for (const spot of spots) {
    const stoneSize = 0.015 + Math.pow(random(), 3) * 0.05;
    const stone = makeRockGeometry(THREE, Math.floor(random() * 900), 1, 0.6);
    stone.scale(stoneSize * (1.2 + random() * 0.9), stoneSize * 0.7, stoneSize);
    stone.rotateY(random() * 6.3);
    stone.translate(spot.x, FLOOR_TOP + stoneSize * 0.25, spot.z);
    const position = stone.getAttribute("position");
    const uvs = new Float32Array(position.count * 2);
    for (let index = 0; index < position.count; index += 1) {
      uvs[index * 2] = position.getX(index) / 1.5;
      uvs[index * 2 + 1] = (position.getZ(index) + position.getY(index)) / 1.5;
    }
    stone.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    parts.push(markStone(THREE, stone, 0.32 + random() * 0.2, 0, 0.02));
  }
  const mesh = new THREE.Mesh(joinGeometries(THREE, parts), makeSlabMaterial(THREE, context, picture, glow));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = "pale-stone";
  group.add(mesh);
  return mesh.material;
}

/* ------------------------------------------------------------------ */
/* Cliffs                                                               */
/* ------------------------------------------------------------------ */

// The pictures of the cliffs, kept between visits because they take a moment to
// paint, and the quality they were painted for.
const painted = { quality: "", pictures: [] };

// The painted cliffs, on two sheets behind everything else but the sky.
function addCliffs(THREE, context, day) {
  const { settings, quality } = context;
  if (painted.quality !== quality) {
    // They have their own chances, so that everything else lands in the same place
    // whether or not they are painted on this visit.
    const chance = seededRandom(settings.seed + 5);
    const tile = makeNoiseTile(chance);
    const scale = countFor(quality, 1.25, 0.8, 0.42);
    painted.pictures = [paintLeftCliffs(chance, scale, tile), paintRightCliff(chance, scale, tile)];
    painted.quality = quality;
  }
  for (let index = 0; index < painted.pictures.length; index += 1) {
    const picture = painted.pictures[index];
    const depth = 104 - index * 4;
    const map = textureFrom(THREE, picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, 0.8, { map, transparent: true, depthWrite: false });
    addPicture(THREE, context, placeInShot, picture, () => { return depth; }, 0.8 + index * 0.05, material);
  }
}

/* ------------------------------------------------------------------ */
/* Plants                                                               */
/* ------------------------------------------------------------------ */

// Where each plant is on the plants' picture: [left, bottom], 0 to 1.
const PLANT_CORNERS = { frond: [0, 0.5], vine: [0.5, 0.5], tuft: [0.5, 0] };

// One cut-out card standing on (x, y, z). Options: { width, height, corner (a
// name in PLANT_CORNERS), turn (about y, round its middle), shade, x, y, z }. It is lit as if it faced the light.
function plantCard(THREE, options) {
  const card = new THREE.PlaneGeometry(options.width, options.height);
  const uv = card.getAttribute("uv");
  const normal = card.getAttribute("normal");
  const corner = PLANT_CORNERS[options.corner];
  for (let index = 0; index < 4; index += 1) {
    uv.setXY(index, corner[0] + 0.004 + uv.getX(index) * 0.492, corner[1] + 0.004 + uv.getY(index) * 0.492);
  }
  card.rotateY(options.turn);
  card.translate(options.x, options.y + options.height / 2, options.z);
  for (let index = 0; index < 4; index += 1) {
    normal.setXYZ(index, -0.32, 0.85, 0.42);
  }
  card.setAttribute("color", new THREE.BufferAttribute(new Float32Array(12).fill(options.shade), 3));
  return card;
}

// One fern frond arching up and over from (x, y, z) toward `heading`.
function frondGeometry(THREE, options) {
  const steps = 5;
  const positions = [];
  const uvs = [];
  const normals = [];
  const colours = [];
  const indices = [];
  const corner = PLANT_CORNERS.frond;
  const aheadX = Math.cos(options.heading);
  const aheadZ = Math.sin(options.heading);
  let out = 0;
  let up = 0;
  let angle = 1.25;
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    for (const side of [-1, 1]) {
      const half = options.width * 0.5 * side;
      positions.push(options.x + aheadX * out - aheadZ * half, options.y + up - Math.abs(half) * 0.25, options.z + aheadZ * out + aheadX * half);
      uvs.push(corner[0] + 0.25 + side * 0.244, corner[1] + 0.006 + share * 0.488);
      normals.push(-0.32, 0.85, 0.42);
      const shade = options.shade * (0.6 + 0.5 * share);
      colours.push(shade, shade, shade);
    }
    if (step < steps) {
      const first = step * 2;
      indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
    out = out + (Math.cos(angle) * options.length) / steps;
    up = up + (Math.sin(angle) * options.length) / steps;
    angle = angle - options.droop / steps;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return geometry;
}

// The ferns, leaves and hanging vines on `block`, one of FERN_BLOCKS.
function fernBlockPlants(THREE, context, block) {
  const { random, quality } = context;
  const parts = [];
  const size = block.fernSize;
  // Vines stay about as wide on a big block, so that stone shows between them.
  const strandSize = Math.min(size, 1.15);
  const cosine = Math.cos(block.turn);
  const sine = Math.sin(block.turn);
  // A place on the block, from its middle, across it and toward you.
  function onBlock(across, toward) {
    return { x: block.x + across * cosine + toward * sine, z: block.z - across * sine + toward * cosine };
  }
  for (const clump of [[-0.36, 0.1, 1], [0.38, 0.16, 0.92], [0.05, -0.3, 0.7]]) {
    const place = onBlock(clump[0] * size, clump[1] * size);
    const fronds = countFor(quality, 13, 10, 7);
    for (let frond = 0; frond < fronds; frond += 1) {
      parts.push(frondGeometry(THREE, { x: place.x, y: block.height - 0.02, z: place.z, heading: (frond / fronds) * 6.28 + random() * 0.4, length: (0.42 + random() * 0.24) * clump[2] * size, width: 0.15 * size, droop: 1.5 + random() * 0.9, shade: 0.42 + random() * 0.26 }));
    }
  }
  for (let tuft = 0; tuft < 16; tuft += 1) {
    const place = onBlock((random() - 0.5) * block.width * 0.95, (random() - 0.3) * block.depth * 0.75);
    const leafSize = (0.12 + random() * 0.12) * size;
    parts.push(plantCard(THREE, { width: leafSize * 1.4, height: leafSize, corner: "tuft", turn: random() * 3, shade: 0.4 + random() * 0.24, x: place.x, y: block.height - 0.02, z: place.z }));
  }
  // Vines down the face toward you, thick on its right half.
  for (let vine = 0; vine < 11; vine += 1) {
    const across = 0.5 - Math.pow(random(), 1.7) * 1.05;
    const length = size * (0.45 + random() * 0.75) * (0.5 + 0.5 * smoothStep(-0.3, 0.4, across));
    const place = onBlock(across * block.width, block.depth / 2 + 0.02 + random() * 0.05);
    parts.push(plantCard(THREE, { width: (0.3 + random() * 0.14) * strandSize, height: length, corner: "vine", turn: block.turn + (random() - 0.5) * 0.4, shade: 0.34 + random() * 0.3, x: place.x, y: block.height + 0.03 - length, z: place.z }));
  }
  for (let vine = 0; vine < 5; vine += 1) {
    const length = size * (0.4 + random() * 0.6);
    const place = onBlock(block.width / 2 + 0.02 + random() * 0.04, (random() - 0.5) * block.depth * 0.9);
    parts.push(plantCard(THREE, { width: (0.3 + random() * 0.14) * strandSize, height: length, corner: "vine", turn: block.turn + Math.PI / 2, shade: 0.3 + random() * 0.24, x: place.x, y: block.height + 0.03 - length, z: place.z }));
  }
  return parts;
}

// Lights leaves and petals the same from both sides: without this, the cards
// seen from behind would turn black.
function lightBothSides(THREE, material) {
  const addWind = material.onBeforeCompile;
  material.onBeforeCompile = function keepNormals(shader, renderer) {
    addWind.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "sanctified-plants";
  };
  return material;
}

// The cut-out plants, near and far, as one mesh.
function addPlants(THREE, context, cards) {
  const { group, random, sway } = context;
  const material = lightBothSides(THREE, makeCardMaterial(THREE, textureFrom(THREE, paintPlants(random), false, 1), sway, 0.006, "plants"));
  material.alphaTest = 0.4;
  const mesh = new THREE.Mesh(joinGeometries(THREE, cards), material);
  mesh.name = "plants";
  group.add(mesh);
}

// Short yellow-green grass that comes up through the moss: thick on the left,
// a tuft here and there on the right, and low wherever fish are landed.
function addSlabGrass(THREE, context) {
  const { group, settings, terrain, random, quality, sway } = context;
  const stepAt = stepLine(terrain);
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: countFor(quality, 8, 6, 5), height: 1, width: countFor(quality, 0.034, 0.045, 0.06), spread: 0.12, lean: 0.6, baseColour: settings.tuftBase, tipColour: settings.tuftTip });
  const items = [];
  // Adds one tuft standing on `ground`.
  function stand(pointX, pointZ, ground, size) {
    const shade = 1.25 + random() * 0.7;
    items.push({ x: pointX, y: ground - 0.01, z: pointZ, sx: size * 1.1, sy: size, sz: size * 1.1, rotation: random() * 6.3, colour: new THREE.Color(shade, shade, shade * 0.9) });
  }
  const spots = pickSpots(random, countFor(quality, 900, 520, 250), { minimumX: -12, maximumX: 9, nearZ: -0.7, farZ: -3.5 }, function whereItGrows(pointX, pointZ) {
    // Never out past the step, where it would hang over the lower course.
    if (pointZ < stepAt(pointX) + 0.05) {
      return false;
    }
    // In drifts, along the way the moss is smeared.
    const drift = fractalNoise(pointX * 0.5 + 7, pointZ * 1.3 + 3, 47, 2);
    const left = smoothStep(2.4, -3.6, pointX);
    if ((pointX > 1.5 && random() < 0.8) || (pointX > -1.6 && random() < 0.6)) {
      return false;
    }
    return drift + left * 0.5 > 0.62 + random() * 0.2;
  });
  for (const spot of spots) {
    let size = 0.15 + random() * 0.15;
    if (isInFishStrip(spot.x, spot.z)) {
      size = 0.06 + random() * 0.03;
    } else if (isInLandingStrip(spot.x, spot.z)) {
      size = 0.075 + random() * 0.045;
    }
    stand(spot.x, spot.z, FLOOR_TOP, size);
  }
  for (const terrace of TERRACES) {
    const count = Math.round(countFor(quality, 210, 120, 60) * terrace.moss);
    for (let index = 0; index < count; index += 1) {
      const across = (random() - 0.5) * (terrace.width - 0.3);
      const toward = (random() - 0.5) * (terrace.depth - 0.3);
      stand(terrace.x + across * Math.cos(terrace.turn) + toward * Math.sin(terrace.turn), terrace.z - across * Math.sin(terrace.turn) + toward * Math.cos(terrace.turn), terrace.top, 0.16 + random() * 0.2);
    }
  }
  placeMany(THREE, group, tuft, makeGrassMaterial(THREE, sway, 0.12, "grass"), items).receiveShadow = true;
}

/* ------------------------------------------------------------------ */
/* Haze                                                                 */
/* ------------------------------------------------------------------ */

// The banks of haze over the milk, as one mesh: upright sheets, thickest low
// down and gone at their tops and ends. Returns the material, for the weather.
function addHazeBanks(THREE, context) {
  const positions = [];
  const colours = [];
  const indices = [];
  const columns = 12;
  const rows = 6;
  for (const bank of HAZE_BANKS) {
    const first = positions.length / 3;
    const colour = new THREE.Color(bank.colour);
    for (let row = 0; row <= rows; row += 1) {
      const up = row / rows;
      for (let column = 0; column <= columns; column += 1) {
        const across = (column / columns) * 2 - 1;
        const uneven = 0.75 + 0.5 * fractalNoise(across * 4 + bank.x, up * 2, 83, 2);
        positions.push(bank.x + (across * bank.width) / 2, WATER_LEVEL + up * bank.height * uneven, bank.z);
        const alpha = bank.strength * Math.pow(1 - up, 1.7) * (1 - Math.pow(Math.abs(across), 3));
        colours.push(colour.r, colour.g, colour.b, alpha);
        if (row < rows && column < columns) {
          const index = first + row * (columns + 1) + column;
          const above = index + columns + 1;
          indices.push(index, index + 1, above, index + 1, above + 1, above);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  mesh.name = "haze-banks";
  context.group.add(mesh);
  return material;
}

/* ------------------------------------------------------------------ */
/* The pond                                                             */
/* ------------------------------------------------------------------ */

// Builds the Sanctified Mind's pond into `context.group`.
export function build(THREE, context) {
  const { extras, terrain, settings } = context;
  // The slabs take the ground's place, down to the edge of the milk.
  terrain.mesh.visible = false;
  // What glints on the milk is the Mind straight ahead, not the light behind
  // you (the sky and the lamps are made by now, so only the water reads this).
  settings.sunDirection = [0, 0.12, -1];
  settings.sunColour = "#e6dcff";
  const glow = { value: new THREE.Color("#d8d6f4") };
  const glowClear = glow.value.clone();

  const cards = [];
  for (const block of FERN_BLOCKS) {
    cards.push(...fernBlockPlants(THREE, context, block));
  }
  const slabMaterial = addPaleStone(THREE, context, glow);
  const day = makeDay(THREE, HAZE_COLOUR);
  addCliffs(THREE, context, day);
  addPlants(THREE, context, cards);
  addSlabGrass(THREE, context);
  const hazeMaterial = addHazeBanks(THREE, context);
  extras.mist = addMist(THREE, context, [{ width: 230, nearZ: -26, farZ: -132, height: 0.35, colour: "#8fa2c0", opacity: 0.2, speed: 1 }]);

  // Each hands back what it does every frame and with the weather.
  const machines = [addVexRuins(THREE, context), addSleepingMind(THREE, context)];
  const stepAt = stepLine(terrain);

  // The stones and machines that stand in the milk farther out.
  extras.isDryAt = function isDryAt(x, z) {
    return x < -10.3 || (x > 8.6 && z < -16) || (z < -21 && Math.abs(x) < 2.4);
  };
  // Where a landed fish lies: on the slabs, or on the lower course past their step.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (z > stepAt(x)) {
      return FLOOR_TOP;
    }
    return Math.max(terrain.heightAt(x, z), WATER_LEVEL);
  };

  extras.animate = function animate(clockSeconds) {
    for (const machine of machines) {
      machine.animate(clockSeconds);
    }
  };

  extras.setWeather = function setWeather(look) {
    // The haze thickens and greys with the clouds, and an arc lights it up.
    hazeMaterial.color.setScalar(1 - 0.3 * look.cloudiness + 0.7 * look.lightningGlow);
    hazeMaterial.opacity = Math.min(1, 0.8 + 0.2 * look.cloudiness);
    // Clouds take most of the key light away; the cliffs and slabs keep enough
    // of it to stay in sight.
    day.dayLight.value = 1 - 0.14 * look.cloudiness;
    day.dayHaze.value = 0.42 * look.cloudiness;
    day.dayFlash.value = look.lightningGlow;
    slabMaterial.color.setScalar(1 + 0.35 * look.cloudiness);
    // Wet stone throws more of the Mind's light back.
    glow.value.copy(glowClear).multiplyScalar(1 + 0.5 * look.wetness + 1.2 * look.lightningGlow);
    for (const machine of machines) {
      machine.setWeather(look);
    }
  };
}

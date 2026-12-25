// Fishing: the Vex parts of the Sanctified Mind's pond: the sleeping Mind
// itself, a tall twisted column of light standing in the milk, and the Vex
// ruins along the floor's edge. sanctified-mind.js calls both.
//
// Each function adds its things to `context.group` and returns
// { animate(clockSeconds), setWeather(look) }: the pond calls them every
// frame. `look` is what extras.setWeather gets (see scene-ponds.js).
// context.extras.animate and context.extras.setWeather belong to
// sanctified-mind.js.
//
// Everything that glows is added on top of the picture (additive), so none of
// it needs sorting. Each kind is one mesh: the Mind's body, its strands, its
// soft lights (mist, halo, sheen) and its shards, then the ruins' dark blocks,
// pale stone, small lights, seams and shards.

import { WATER_LEVEL, fractalNoise, makeRockGeometry, smoothStep } from "../scene-terrain.js";
import { joinGeometries } from "../scene-plants.js";
import { countFor, landmarkMaterial } from "../scene-parts.js";
import { addCircuits, addSparks, makeGlowMaterial, makeGlowWriter, pointOnFace } from "../scene-sparks.js";

// Where the player's eye is (scene.js).
const PLAYER_EYE = [0, 1.7, 0.2];

// The column: where it stands, how tall it is from the milk to the middle of
// its crown and how wide its widest part reaches, in metres. The picture ends
// about 30 m up at this distance, which leaves some dark sky over the crown.
const MIND_X = 0;
const MIND_Z = -62;
const MIND_HEIGHT = 20.5;
const MIND_RADIUS = 4.1;
// Its outline: [how far up (0 to 1), how wide against MIND_RADIUS].
const MIND_OUTLINE = [[0, 1.16], [0.07, 1.02], [0.18, 0.96], [0.32, 1.0], [0.45, 0.98], [0.58, 0.86], [0.7, 0.72], [0.84, 0.64], [1, 0.62]];
// How many times a strand goes round it on the way up, and how fast the
// strands turn (radians a second).
const STRAND_TURNS = 0.62;
const STRAND_SPEED = 0.1;

// Colours of light, as red, green and blue shares.
const WHITE_BLUE = [0.5, 0.72, 1.0];
const DEEP_BLUE = [0.2, 0.42, 0.85];
const PALE_WHITE = [0.85, 0.92, 1.0];
const LILAC = [0.62, 0.6, 1.0];
const BURNT_ORANGE = [1.0, 0.42, 0.14];

/* ------------------------------------------------------------------ */
/* Painted textures                                                     */
/* ------------------------------------------------------------------ */

// The painted canvases, kept so coming back to the pond paints nothing twice.
const paintedCanvases = new Map();

// The canvas painted by `paint(context, size)` for `name`, painted once.
function canvasFor(name, size, paint) {
  if (!paintedCanvases.has(name)) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    paint(canvas.getContext("2d"), size);
    paintedCanvases.set(name, canvas);
  }
  return paintedCanvases.get(name);
}

// A canvas as a colour texture that repeats both ways. The material it is
// the `map` of frees it with the pond (disposeObjectTree).
function tilingTexture(THREE, canvas, anisotropy) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

// A small repeatable random source for the painters (0 to 1).
function painterRandom(seed) {
  let state = seed;
  return function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Soft blotches of one tint all over a tiling canvas.
function paintBlotches(context, size, random, count, tint, strength) {
  for (let blotch = 0; blotch < count; blotch += 1) {
    const centreX = random() * size;
    const centreY = random() * size;
    const radius = size * (0.03 + random() * 0.14);
    const amount = strength * (0.4 + random() * 0.6);
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        const gradient = context.createRadialGradient(centreX + offsetX, centreY + offsetY, 0, centreX + offsetX, centreY + offsetY, radius);
        gradient.addColorStop(0, "rgba(" + tint + "," + amount.toFixed(3) + ")");
        gradient.addColorStop(1, "rgba(" + tint + ",0)");
        context.fillStyle = gradient;
        context.fillRect(centreX + offsetX - radius, centreY + offsetY - radius, radius * 2, radius * 2);
      }
    }
  }
}

// Vex plating: upright strips cut into plates of unequal length, with a dark
// groove round each, a worn pale edge, slots, sockets and stepped channels.
function paintPlating(context, size) {
  const random = painterRandom(4177);
  context.fillStyle = "#1c2a26";
  context.fillRect(0, 0, size, size);
  let left = 0;
  while (left < size) {
    const width = Math.min(size - left, 14 + Math.floor(random() * 34));
    let top = 0;
    while (top < size) {
      const height = Math.min(size - top, 26 + Math.floor(random() * random() * 230));
      let shade = 84 + random() * 66;
      if (random() < 0.16) {
        shade = 190 + random() * 40;
      }
      context.fillStyle = "rgb(" + Math.round(shade * 0.8) + "," + Math.round(shade) + "," + Math.round(shade * 0.92) + ")";
      context.fillRect(left + 1, top + 1, width - 2, height - 2);
      context.fillStyle = "rgba(214,250,238,0.72)";
      context.fillRect(left + 1, top + 1, 1.5, height - 2);
      context.fillStyle = "rgba(214,250,238,0.45)";
      context.fillRect(left + 1, top + 1, width - 2, 1.5);
      context.fillStyle = "rgba(4,10,8,0.6)";
      context.fillRect(left + width - 3, top + 2, 2, height - 3);
      const kind = random();
      if (kind < 0.25 && width > 18) {
        context.fillStyle = "rgba(4,10,8,0.75)";
        for (let slot = top + 6; slot < top + height - 6; slot += 6) {
          context.fillRect(left + 5, slot, width - 11, 2.5);
        }
      } else if (kind < 0.5) {
        context.fillStyle = "rgba(4,10,8,0.7)";
        context.fillRect(left + width * 0.45, top + 4, 2.5, height - 8);
        context.fillStyle = "rgba(190,236,222,0.35)";
        context.fillRect(left + width * 0.45 + 2.5, top + 4, 1, height - 8);
      } else if (kind < 0.8 && height > 26) {
        context.fillStyle = "rgba(3,8,6,0.85)";
        context.fillRect(left + 4, top + 5 + random() * (height - 20), width - 9, 5 + random() * 7);
      }
      top = top + height;
    }
    left = left + width;
  }
  paintBlotches(context, size, random, 34, "4,14,10", 0.34);
  paintBlotches(context, size, random, 16, "120,180,150", 0.16);
}

// Smooth noise (0 to 1) that repeats every `period` cells each way, so the
// texture painted from it tiles.
function wrappedNoise(pointX, pointY, period, seed) {
  const left = Math.floor(pointX);
  const top = Math.floor(pointY);
  let blendX = pointX - left;
  let blendY = pointY - top;
  blendX = blendX * blendX * (3 - 2 * blendX);
  blendY = blendY * blendY * (3 - 2 * blendY);
  // A repeatable number for one corner of the grid.
  function cornerNumber(column, row) {
    let hash = Math.imul((column % period) + 1, 374761393) + Math.imul((row % period) + 1, 668265263) + Math.imul(seed, 974634777);
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295;
  }
  const upper = cornerNumber(left, top) * (1 - blendX) + cornerNumber(left + 1, top) * blendX;
  const lower = cornerNumber(left, top + 1) * (1 - blendX) + cornerNumber(left + 1, top + 1) * blendX;
  return upper + (lower - upper) * blendY;
}

// Pale, weathered stone: a worn skin with rough darker rock showing through
// it in ragged patches, streaks of wear, and fine scuffs all leaning one way.
function paintPaleStone(context, size) {
  const random = painterRandom(911);
  const image = context.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column / size;
      const down = row / size;
      const broad = wrappedNoise(across * 5, down * 5, 5, 3) * 0.45 + wrappedNoise(across * 17, down * 11, 17, 5) * 0.55;
      const rough = wrappedNoise(across * 41, down * 41, 41, 7) * 0.6 + wrappedNoise(across * 97, down * 97, 97, 11) * 0.4;
      // Wear runs down the stone in slightly wandering streaks.
      const streak = wrappedNoise(across * 34 + broad * 2, down * 4, 34, 13);
      const worn = smoothStep(0.5, 0.62, broad * 0.72 + rough * 0.36);
      let light = 196 + (rough - 0.5) * 34 + (streak - 0.5) * 38;
      light = light * (1 - worn * (0.03 + 0.14 * (1 - rough)));
      const index = (row * size + column) * 4;
      image.data[index] = light * 0.93;
      image.data[index + 1] = light;
      image.data[index + 2] = light * 0.99;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  for (let scuff = 0; scuff < 520; scuff += 1) {
    let tint = "rgba(236,250,250,";
    if (random() < 0.6) {
      tint = "rgba(38,60,62,";
    }
    context.strokeStyle = tint + (0.1 + random() * 0.3).toFixed(2) + ")";
    context.lineWidth = 0.6 + random() * 1.7;
    const startX = random() * size;
    const startY = random() * size;
    const length = 5 + random() * random() * 46;
    const slope = 0.5 + random() * 0.5;
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        context.beginPath();
        context.moveTo(startX + offsetX, startY + offsetY);
        context.lineTo(startX + offsetX + length, startY + offsetY - length * slope);
        context.stroke();
      }
    }
  }
  // The seams between the great blocks it is built of: one level seam right
  // across, and an upright one down from it that stops short, each with its
  // lit lower or left edge.
  const seamAt = size * 0.32;
  const uprightAt = size * 0.61;
  context.fillStyle = "rgba(30,50,52,0.62)";
  context.fillRect(0, seamAt, size, 6);
  context.fillRect(uprightAt, seamAt, 6, size * 0.55);
  context.fillStyle = "rgba(240,252,252,0.4)";
  context.fillRect(0, seamAt + 6, size, 3);
  context.fillRect(uprightAt - 3, seamAt + 9, 3, size * 0.55 - 9);
}

/* ------------------------------------------------------------------ */
/* Light drawn on top of the picture                                    */
/* ------------------------------------------------------------------ */

// Noise for the shaders, and what every one of them ends with. Where the
// frame is not tone-mapped as a whole, faint light added on top shows far too
// strongly, so there the faint parts are held back (lightIsHarsh).
const LIGHT_GLSL = [
  "uniform float lightTime;",
  "uniform float lightPower;",
  "uniform float lightFlash;",
  "uniform float lightIsHarsh;",
  "float lightHash(vec2 point) { return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453); }",
  "float lightNoise(vec2 point) {",
  "  vec2 cell = floor(point);",
  "  vec2 blend = fract(point);",
  "  blend = blend * blend * (3.0 - 2.0 * blend);",
  "  float lower = mix(lightHash(cell), lightHash(cell + vec2(1.0, 0.0)), blend.x);",
  "  float upper = mix(lightHash(cell + vec2(0.0, 1.0)), lightHash(cell + vec2(1.0, 1.0)), blend.x);",
  "  return mix(lower, upper, blend.y);",
  "}",
  "vec3 finishLight(vec3 colour) {",
  "  colour = clamp(colour, 0.0, 3.0);",
  "  float level = max(colour.r, max(colour.g, colour.b));",
  "  return colour * mix(1.0, level / (level + 0.22), lightIsHarsh);",
  "}",
].join("\n") + "\n";

// The live numbers that a set of lights shares: the clock (seconds), how
// strongly it all shines, how lit up it is by a strike (0 to about 1), and
// whether faint light must be held back (see LIGHT_GLSL).
function makeLightUniforms(context) {
  let harsh = 0;
  if (!context.isToneMappedLater) {
    harsh = 1;
  }
  return { lightTime: { value: 0 }, lightPower: { value: 1 }, lightFlash: { value: 0 }, lightIsHarsh: { value: harsh } };
}

// A material that adds light to the picture. The shaders are lists of lines
// and may use LIGHT_GLSL; the fragment one sets `vec3 colour`.
function makeLightMaterial(THREE, lights, vertexLines, fragmentLines, moreUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, lights, moreUniforms),
    vertexShader: LIGHT_GLSL + vertexLines.join("\n"),
    fragmentShader: LIGHT_GLSL + fragmentLines.concat([
      "  gl_FragColor = vec4(finishLight(colour), 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ]).join("\n"),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Collects flat four-cornered pieces with any extra numbers per corner.
// `extras` names them: { name: how many numbers }.
function makeQuadWriter(THREE, extras) {
  const lists = { position: [] };
  const sizes = Object.assign({ position: 3 }, extras);
  for (const name of Object.keys(extras)) {
    lists[name] = [];
  }
  const indices = [];

  // Adds a piece: four corners, going round it, and for each extra either one
  // list for all four corners or a list of four.
  function pushQuad(corners, values) {
    const first = lists.position.length / 3;
    for (let corner = 0; corner < 4; corner += 1) {
      lists.position.push(corners[corner].x, corners[corner].y, corners[corner].z);
      for (const name of Object.keys(extras)) {
        let value = values[name];
        if (Array.isArray(value[0])) {
          value = value[corner];
        }
        for (const part of value) {
          lists[name].push(part);
        }
      }
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  // The finished geometry.
  function finish() {
    const geometry = new THREE.BufferGeometry();
    for (const name of Object.keys(lists)) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(lists[name]), sizes[name]));
    }
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  return { pushQuad, finish };
}

// Adds a mesh of light to the pond, never culled (its shader moves it).
function addLight(THREE, context, geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  context.group.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Shards                                                               */
/* ------------------------------------------------------------------ */

// Small bright slivers and squares, all facing the player: the pixels that
// stream off Vex ruins, the feathers and glints of the Mind. A shard either
// holds still and shimmers or streams along `stream` again and again, thinning
// out on the way.
function makeShardWriter(THREE) {
  const quads = makeQuadWriter(THREE, { shardColour: 3, shardStream: 3, shardTraits: 4 });
  const toEye = new THREE.Vector3();
  const sideways = new THREE.Vector3();

  // Adds one. `shard`: { at (its middle), along (which way it points, a unit
  // vector), length, width (metres), colour (light shares), bright, and for one
  // that streams: stream (metres it travels, a vector), speed (rounds a second)
  // and phase (0 to 1) }.
  function pushShard(shard) {
    toEye.set(PLAYER_EYE[0] - shard.at.x, PLAYER_EYE[1] - shard.at.y, PLAYER_EYE[2] - shard.at.z).normalize();
    sideways.crossVectors(shard.along, toEye).normalize().multiplyScalar(shard.width / 2);
    const ahead = shard.along.clone().multiplyScalar(shard.length / 2);
    const corners = [
      shard.at.clone().sub(ahead).sub(sideways),
      shard.at.clone().sub(ahead).add(sideways),
      shard.at.clone().add(ahead).add(sideways),
      shard.at.clone().add(ahead).sub(sideways),
    ];
    let stream = [0, 0, 0];
    let speed = 0;
    let isStreaming = 0;
    if (shard.stream !== undefined) {
      stream = [shard.stream.x, shard.stream.y, shard.stream.z];
      speed = shard.speed;
      isStreaming = 1;
    }
    quads.pushQuad(corners, {
      shardColour: [shard.colour[0] * shard.bright, shard.colour[1] * shard.bright, shard.colour[2] * shard.bright],
      shardStream: stream,
      shardTraits: [shard.phase, speed, isStreaming, 0.6 + shard.phase * 2.2],
    });
  }

  return { pushShard, finish: quads.finish };
}

// What shards are drawn with.
function makeShardMaterial(THREE, lights) {
  return makeLightMaterial(THREE, lights, [
    "attribute vec3 shardColour;",
    "attribute vec3 shardStream;",
    // Phase, speed, whether it streams, and how fast it shimmers.
    "attribute vec4 shardTraits;",
    "varying vec3 shardLight;",
    "void main() {",
    "  float share = fract(shardTraits.x + lightTime * shardTraits.y);",
    // They leave slowly and so crowd together near where they start.
    "  float climb = share * (0.35 + 0.65 * share);",
    "  float fade = smoothstep(0.0, 0.05, share) * pow(1.0 - share, 0.8);",
    "  fade = mix(1.0, fade, shardTraits.z);",
    "  float shimmer = 0.78 + 0.22 * sin(lightTime * shardTraits.w + shardTraits.x * 61.0);",
    "  shardLight = shardColour * fade * shimmer * (lightPower + lightFlash * 1.4);",
    "  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position + shardStream * climb, 1.0);",
    "}",
  ], [
    "varying vec3 shardLight;",
    "void main() {",
    "  vec3 colour = shardLight;",
  ]);
}

/* ------------------------------------------------------------------ */
/* The sleeping Mind                                                    */
/* ------------------------------------------------------------------ */

// How wide the column is at `share` (0 the milk, 1 the crown), in metres.
function mindRadius(share) {
  for (let index = 1; index < MIND_OUTLINE.length; index += 1) {
    const from = MIND_OUTLINE[index - 1];
    const to = MIND_OUTLINE[index];
    if (share <= to[0]) {
      return MIND_RADIUS * (from[1] + (to[1] - from[1]) * smoothStep(from[0], to[0], share));
    }
  }
  return MIND_RADIUS * MIND_OUTLINE[MIND_OUTLINE.length - 1][1];
}

// A place in the column: `across` and `out` (toward the player) in metres
// from its middle line, `tall` as a share of its height.
function placeInMind(THREE, across, tall, out) {
  return new THREE.Vector3(MIND_X + across, WATER_LEVEL + tall * MIND_HEIGHT, MIND_Z + out);
}

// The column's see-through body: a turned shape with upright threads, lit
// window-like cells and level lines, warm pink low down and blue-white higher.
function addMindBody(THREE, context, lights) {
  const rings = countFor(context.quality, 40, 28, 20);
  const sides = countFor(context.quality, 40, 28, 20);
  const positions = [];
  const places = [];
  const outward = [];
  const indices = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = ring / rings;
    const radius = mindRadius(share) * 0.97;
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const point = placeInMind(THREE, Math.sin(angle) * radius, share, Math.cos(angle) * radius);
      positions.push(point.x, point.y, point.z);
      places.push(side / sides, share);
      outward.push(Math.cos(angle));
      if (ring < rings && side < sides) {
        const first = ring * (sides + 1) + side;
        indices.push(first, first + 1, first + sides + 2, first, first + sides + 2, first + sides + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("bodyPlace", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("bodyOut", new THREE.BufferAttribute(new Float32Array(outward), 1));
  geometry.setIndex(indices);
  const material = makeLightMaterial(THREE, lights, [
    "attribute vec2 bodyPlace;",
    "attribute float bodyOut;",
    "varying vec2 bodySpot;",
    "varying float bodyFacing;",
    "void main() {",
    "  bodySpot = bodyPlace;",
    "  bodyFacing = bodyOut;",
    "  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);",
    "}",
  ], [
    "varying vec2 bodySpot;",
    "varying float bodyFacing;",
    // 1 inside the middle `share` of a cell, 0 near its sides.
    "float insideCell(float place, float share) {",
    "  float away = abs(fract(place) - 0.5) * 2.0;",
    "  float blur = max(fwidth(place) * 1.5, 0.02);",
    "  return 1.0 - smoothstep(share - blur, share + blur, away);",
    "}",
    "void main() {",
    "  float turn = bodySpot.x + lightTime * 0.002;",
    "  float tall = bodySpot.y;",
    "  float rim = 1.0 - abs(bodyFacing);",
    "  vec3 tint = mix(vec3(1.0, 0.5, 0.4), vec3(0.88, 0.5, 0.62), smoothstep(0.03, 0.4, tall));",
    "  tint = mix(tint, vec3(0.6, 0.64, 1.0), smoothstep(0.5, 0.95, tall));",
    "  float veil = 0.065 + 0.12 * rim * rim + 0.14 * (1.0 - smoothstep(0.0, 0.34, tall));",
    // Upright threads, each bright only for part of the way.
    "  float thread = floor(turn * 58.0);",
    "  float run = lightNoise(vec2(thread * 7.3, tall * 5.0 - lightTime * 0.05));",
    "  float threads = pow(lightHash(vec2(thread, 3.0)), 3.0) * smoothstep(0.3, 0.8, run) * insideCell(turn * 58.0, 0.55);",
    // Cells lit in patches, like the windows of a tower at night.
    "  vec2 cell = vec2(turn * 84.0, tall * (34.0 + 40.0 * lightHash(vec2(floor(turn * 21.0), 2.0))));",
    "  float isLit = step(0.45, lightHash(floor(cell)));",
    "  float patches = smoothstep(0.5, 0.78, lightNoise(vec2(turn * 15.0 + 4.0, tall * 9.0 - lightTime * 0.03)));",
    "  float cells = isLit * patches * insideCell(cell.x, 0.62) * insideCell(cell.y, 0.74) * (0.35 + 0.65 * lightHash(floor(cell) + 7.0));",
    // Level lines round it.
    "  float level = floor(tall * 96.0);",
    "  float levels = step(0.86, lightHash(vec2(level, 9.0))) * insideCell(tall * 96.0, 0.4) * smoothstep(0.35, 0.7, lightNoise(vec2(turn * 9.0, level)));",
    "  float front = 0.55 + 0.45 * step(0.0, bodyFacing);",
    "  float light = veil + front * (threads * 0.6 + cells * 0.22 + levels * 0.3);",
    "  light *= smoothstep(1.0, 0.86, tall);",
    // finishLight() holds faint light back where it is harsh, and this is faint.
    "  light *= mix(1.0, 1.4, lightIsHarsh);",
    "  vec3 colour = mix(tint, vec3(1.0), 0.1 * min(1.0, threads + cells)) * light * (lightPower + lightFlash * 1.6);",
  ]);
  addLight(THREE, context, geometry, material);
}

// The bright strands winding up the column, and the comb of fine upright
// lines that hangs from each. All are ribbons whose places the shader works
// out, so they can turn and still face the player.
function addMindStrands(THREE, context, lights) {
  const pieces = countFor(context.quality, 90, 60, 40);
  // [where it starts round the column (turns), how wide it glows (metres),
  // how bright, whether it is a hanging comb].
  const strands = [
    [0, 2.5, 1, 0], [0.4, 2.5, 1, 0], [0.74, 1.4, 0.5, 0],
    [0, 2.3, 1, 1], [0.4, 2.3, 1, 1], [0.74, 1.8, 0.6, 1],
  ];
  const quads = makeQuadWriter(THREE, { strandPlace: 4, strandTraits: 4 });
  for (const strand of strands) {
    for (let piece = 0; piece < pieces; piece += 1) {
      const corners = [];
      const places = [];
      const traits = [];
      for (const corner of [[0, -1], [0, 1], [1, 1], [1, -1]]) {
        const share = (piece + corner[0]) / pieces;
        corners.push(placeInMind(THREE, 0, share, 0));
        places.push([share, corner[1], mindRadius(share), strand[0] * Math.PI * 2]);
        // How fast the outline widens here (metres for each metre up).
        const slope = (mindRadius(Math.min(1, share + 0.01)) - mindRadius(Math.max(0, share - 0.01))) / (0.02 * MIND_HEIGHT);
        traits.push([strand[1], strand[2], strand[3], slope]);
      }
      quads.pushQuad(corners, { strandPlace: places, strandTraits: traits });
    }
  }
  const material = makeLightMaterial(THREE, lights, [
    // How far up, which side of the ribbon, how wide the column is, and the
    // strand's own start.
    "attribute vec4 strandPlace;",
    "attribute vec4 strandTraits;",
    "varying vec4 strandSpot;",
    "varying vec3 strandLook;",
    "void main() {",
    "  float turnRate = " + (STRAND_TURNS * Math.PI * 2).toFixed(4) + ";",
    "  float angle = strandPlace.w + strandPlace.x * turnRate + lightTime * " + STRAND_SPEED.toFixed(3) + ";",
    "  float radius = strandPlace.z;",
    "  vec3 around = vec3(sin(angle), 0.0, cos(angle));",
    "  vec3 along = vec3(around.z, 0.0, -around.x) * radius * turnRate / " + MIND_HEIGHT.toFixed(1) + " + around * strandTraits.w + vec3(0.0, 1.0, 0.0);",
    "  vec3 place = position + around * radius;",
    "  vec3 sideways = normalize(cross(normalize(along), cameraPosition - place));",
    // Wide and foaming where it leaves the milk, fine at the crown.
    "  float width = strandTraits.x * (1.0 + 1.3 * (1.0 - smoothstep(0.0, 0.2, strandPlace.x)) - 0.35 * smoothstep(0.55, 1.0, strandPlace.x));",
    "  if (strandTraits.z > 0.5) {",
    "    place.y -= (strandPlace.y * 0.5 + 0.5) * strandTraits.x * smoothstep(0.02, 0.12, strandPlace.x);",
    "  } else {",
    "    place += sideways * strandPlace.y * width * 0.5;",
    "  }",
    "  strandSpot = vec4(strandPlace.xy, angle, strandTraits.z);",
    // Dimmer round the back, where the body is in front of it.
    "  strandLook = vec3(strandTraits.y, smoothstep(-0.7, 0.5, around.z), abs(around.x));",
    "  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(place, 1.0);",
    "}",
  ], [
    "varying vec4 strandSpot;",
    "varying vec3 strandLook;",
    "void main() {",
    "  float tall = strandSpot.x;",
    "  float away = abs(strandSpot.y);",
    "  vec3 colour;",
    "  float near = mix(0.3, 1.0, strandLook.y);",
    "  if (strandSpot.w > 0.5) {",
    // The comb: fine upright lines of unequal length, plainest at the sides.
    "    float line = floor(tall * 120.0);",
    "    float reach = 0.25 + 0.75 * lightHash(vec2(line, 5.0));",
    "    float down = strandSpot.y * 0.5 + 0.5;",
    "    float comb = step(0.35, lightHash(vec2(line, 1.0))) * (1.0 - smoothstep(reach * 0.5, reach, down));",
    "    colour = vec3(0.6, 0.74, 1.0) * comb * (0.05 + 0.9 * pow(max(0.0, strandLook.z), 5.0));",
    "  } else {",
    "    float core = 1.0 - smoothstep(0.07, 0.24, away);",
    "    float halo = pow(max(0.0, 1.0 - away), 2.6);",
    "    vec3 edge = mix(vec3(1.0, 0.7, 0.66), vec3(0.34, 0.58, 1.0), smoothstep(0.05, 0.45, tall));",
    "    colour = vec3(1.0, 0.94, 0.97) * core * 1.5 + edge * halo * 0.5;",
    // A slow pulse climbs each strand.
    "    colour *= 0.86 + 0.14 * sin(tall * 22.0 - lightTime * 0.9 + strandSpot.z);",
    "  }",
    "  colour *= strandLook.x * near * smoothstep(1.0, 0.82, tall) * (lightPower + lightFlash * 1.8);",
  ]);
  addLight(THREE, context, quads.finish(), material);
}

// Soft light round the column, all one mesh. Each piece has a kind: 0 pale
// mist and foam where it meets the milk, 1 a round halo, 2 an upright beam in
// its middle, 3 the sheen it lays on the milk.
function addMindSoftLight(THREE, context, lights) {
  const { random, quality } = context;
  const quads = makeQuadWriter(THREE, { softPlace: 2, softColour: 3, softTraits: 2 });
  const squareCorners = [[0, 0], [1, 0], [1, 1], [0, 1]];

  // An upright piece facing the player round `centre`.
  function pushUpright(centre, width, height, colour, kind) {
    const corners = squareCorners.map(function placeCorner(corner) {
      return new THREE.Vector3(centre.x + (corner[0] - 0.5) * width, centre.y + (corner[1] - 0.5) * height, centre.z);
    });
    quads.pushQuad(corners, { softPlace: squareCorners, softColour: colour, softTraits: [kind, random()] });
  }

  // The halo, stronger low down where the column is widest, and the beam.
  pushUpright(placeInMind(THREE, 0, 0.36, -3.4), 17, 17, [0.07, 0.085, 0.13], 1);
  pushUpright(placeInMind(THREE, 0, 0.06, -3.2), 15, 7, [0.2, 0.14, 0.16], 1);
  pushUpright(placeInMind(THREE, 0, 0.9, -3), 7, 7, [0.1, 0.13, 0.2], 1);
  pushUpright(placeInMind(THREE, -0.15, 0.46, 0), 1.5, MIND_HEIGHT * 0.96, [1.15, 0.72, 0.64], 2);
  pushUpright(placeInMind(THREE, 0, 1.12, -0.5), 1.3, MIND_HEIGHT * 0.6, [0.1, 0.09, 0.14], 2);
  // Mist and spray heaped round its foot.
  const puffCount = countFor(quality, 26, 18, 12);
  for (let puff = 0; puff < puffCount; puff += 1) {
    const side = Math.sign(puff % 2 - 0.5);
    const reach = 0.5 + random() * 0.95;
    const size = 1.8 + random() * 2.6;
    const across = side * MIND_RADIUS * reach * 1.25;
    const strength = 0.2 * (1.3 - reach * 0.6);
    pushUpright(placeInMind(THREE, across, (size * 0.3 + random() * random() * 1.6) / MIND_HEIGHT, 1.2 + random() * 1.6), size, size * 0.95, [strength * 0.86, strength * 0.9, strength], 0);
  }
  // The sheen runs over the milk toward the player and spreads a little.
  const sheenNear = -20;
  const sheenFar = MIND_Z + 1;
  const sheenY = WATER_LEVEL + 0.06;
  const strips = 5;
  for (let strip = 0; strip < strips; strip += 1) {
    const corners = [];
    const places = [];
    for (const corner of squareCorners) {
      const along = (strip + corner[1]) / strips;
      const width = 9 - along * 3.4;
      corners.push(new THREE.Vector3(MIND_X + (corner[0] - 0.5) * width, sheenY, sheenFar + (sheenNear - sheenFar) * along));
      places.push([corner[0], along]);
    }
    quads.pushQuad(corners, { softPlace: places, softColour: [0.3, 0.28, 0.33], softTraits: [3, 0] });
  }
  const material = makeLightMaterial(THREE, lights, [
    "attribute vec2 softPlace;",
    "attribute vec3 softColour;",
    "attribute vec2 softTraits;",
    "varying vec2 softSpot;",
    "varying vec3 softTint;",
    "varying vec2 softKind;",
    "varying vec3 softWorld;",
    "void main() {",
    "  softSpot = softPlace;",
    "  softTint = softColour;",
    "  softKind = softTraits;",
    "  softWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
    "  gl_Position = projectionMatrix * viewMatrix * vec4(softWorld, 1.0);",
    "}",
  ], [
    "uniform sampler2D puffMap;",
    "varying vec2 softSpot;",
    "varying vec3 softTint;",
    "varying vec2 softKind;",
    "varying vec3 softWorld;",
    "void main() {",
    "  vec2 away = softSpot * 2.0 - 1.0;",
    "  float amount;",
    "  if (softKind.x < 0.5) {",
    // Mist: one soft puff, eaten into by noise that drifts up through it.
    "    float grain = lightNoise(softWorld.xy * 1.6 + vec2(softKind.y * 40.0, -lightTime * 0.22)) * 0.6 + lightNoise(softWorld.xy * 3.1 + vec2(9.0, -lightTime * 0.35)) * 0.4;",
    "    amount = texture2D(puffMap, softSpot).a * smoothstep(0.26, 0.8, grain) * 1.7;",
    "    amount *= smoothstep(" + WATER_LEVEL.toFixed(2) + ", " + (WATER_LEVEL + 0.35).toFixed(2) + ", softWorld.y);",
    "  } else if (softKind.x < 1.5) {",
    "    float glow = max(0.0, 1.0 - length(away));",
    "    amount = glow * glow;",
    "  } else if (softKind.x < 2.5) {",
    "    float beam = exp(-away.x * away.x * 14.0) * 0.4 + (1.0 - smoothstep(0.05, 0.16, abs(away.x))) * 0.42;",
    "    beam *= 0.55 + 0.45 * lightNoise(vec2(3.0, softWorld.y * 1.4 - lightTime * 0.3));",
    "    amount = beam * smoothstep(1.0, 0.55, abs(away.y));",
    "  } else {",
    // The sheen: long broken glints lying across the milk, thinning out
    // toward the player.
    "    float glints = lightNoise(vec2(softWorld.x * 0.7, softWorld.z * 1.9 + lightTime * 0.25)) * 0.6 + lightNoise(vec2(softWorld.x * 1.9 - lightTime * 0.1, softWorld.z * 4.6)) * 0.4;",
    "    amount = pow(max(0.0, 1.0 - away.x * away.x), 2.0) * (0.2 + 1.2 * smoothstep(0.45, 0.72, glints));",
    "    amount *= pow(max(0.0, 1.0 - softSpot.y), 2.0);",
    "  }",
    "  vec3 colour = softTint * amount * (lightPower + lightFlash * 1.5);",
  ], { puffMap: { value: context.kit.puff(context.settings.seed) } });
  addLight(THREE, context, quads.finish(), material);
}

// How much bigger the crown is than its numbers below say.
const CROWN_SIZE = 1.45;

// The ragged crown: [across, tall (share of the column), out (metres), and how
// wide, tall and deep the rock is, its lean]. The last few hang inside the
// column, lit from round about.
const CROWN_ROCKS = [
  [-1.05, 1.1, -0.3, 1.0, 0.5, 0.8, 0.45], [-0.1, 1.13, -0.2, 0.95, 0.42, 0.8, -0.3], [-1.75, 1.05, 0.1, 0.5, 0.75, 0.6, 0.65], [0.4, 1.09, 0.1, 0.4, 0.62, 0.5, 0.1],
  [0.62, 0.99, 0.5, 0.52, 1.5, 0.6, 0.1], [1.18, 1.0, 0.3, 0.42, 1.3, 0.6, -0.14], [0.12, 0.95, 0.7, 0.4, 1.05, 0.5, 0.26], [0.85, 0.93, 0.8, 0.45, 0.9, 0.5, -0.1],
  [-1.95, 0.9, 0.6, 0.5, 1.05, 0.6, -0.42], [-1.65, 0.85, 0.8, 0.42, 0.7, 0.5, 0.1], [-1.35, 0.95, 0.7, 0.4, 0.5, 0.5, 0.3], [2.05, 1.0, 0.1, 0.42, 0.75, 0.5, 0.4], [2.35, 0.95, 0.2, 0.3, 0.55, 0.4, -0.3],
  [2.0, 0.8, 0.3, 0.34, 0.85, 0.4, 0.75], [1.5, 0.87, 0.8, 0.4, 0.45, 0.4, -0.5], [-0.5, 1.0, -0.6, 0.8, 0.7, 0.8, 0.1],
  [-0.75, 0.635, 1.0, 0.62, 0.52, 0.5, 0.2], [-0.5, 0.58, 0.95, 0.24, 0.72, 0.35, 0.62], [0.35, 0.735, 0.9, 0.36, 0.42, 0.4, -0.2], [0.15, 0.6, 0.9, 0.3, 0.3, 0.3, 0.5],
  [0.05, 0.46, 0.9, 0.16, 0.5, 0.3, 0.1], [0.12, 0.34, 0.9, 0.24, 0.72, 0.3, -0.12], [-0.25, 0.37, 0.9, 0.12, 0.35, 0.2, 0.7],
];

// Splits a smooth rock into ragged ridges and hollows, longer up and down.
function roughen(geometry, seed) {
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const pointX = position.getX(index);
    const pointY = position.getY(index);
    const pointZ = position.getZ(index);
    const ridge = Math.abs(fractalNoise(pointX * 4.2 + 30, pointZ * 4.2 + pointY * 1.1 + 30, 700 + seed, 3) - 0.5) * 2;
    const push = 0.72 + ridge * 1.15;
    position.setXYZ(index, pointX * push, pointY * (0.85 + ridge * 0.7), pointZ * push);
  }
  geometry.computeVertexNormals();
}

// Adds the crown's dark rock and Vex pieces as one mesh.
function addCrownRocks(THREE, context, lights) {
  const { random, quality } = context;
  const parts = [];
  const mossColour = new THREE.Color("#4d7357");
  const rockColour = new THREE.Color("#1a2824");
  const mixed = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const detail = countFor(quality, 3, 2, 1);
  for (let index = 0; index < CROWN_ROCKS.length; index += 1) {
    const rock = CROWN_ROCKS[index];
    const geometry = makeRockGeometry(THREE, 300 + index * 7, detail, 1);
    roughen(geometry, index);
    const normals = geometry.getAttribute("normal");
    const colours = new Float32Array(normals.count * 3);
    for (let corner = 0; corner < normals.count; corner += 1) {
      const moss = smoothStep(0.1, 0.8, normals.getY(corner)) * 0.8 + 0.12;
      mixed.copy(rockColour).lerp(mossColour, moss);
      mixed.toArray(colours, corner * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    euler.set((random() - 0.5) * 0.7, random() * 6.3, rock[6]);
    matrix.compose(placeInMind(THREE, rock[0] * CROWN_SIZE, rock[1], rock[2]), quaternion.setFromEuler(euler), scale.set(rock[3] * CROWN_SIZE * 1.12, rock[4] * CROWN_SIZE * 1.12, rock[5] * CROWN_SIZE));
    parts.push(geometry.applyMatrix4(matrix));
  }
  // Square Vex pieces broken loose among them.
  const pieceCount = countFor(quality, 46, 30, 18);
  for (let piece = 0; piece < pieceCount; piece += 1) {
    const angle = random() * Math.PI * 2;
    const reach = (0.7 + random() * 2.1) * CROWN_SIZE;
    const long = 0.3 + random() * 1.0;
    const geometry = new THREE.BoxGeometry(0.14 + random() * 0.3, long, 0.14 + random() * 0.3);
    const colours = new Float32Array(geometry.getAttribute("position").count * 3);
    mixed.copy(rockColour).lerp(mossColour, random() * 0.7);
    for (let corner = 0; corner < colours.length; corner += 3) {
      mixed.toArray(colours, corner);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    euler.set((random() - 0.5) * 0.8, random() * 3, -Math.sin(angle) * (0.3 + random() * 0.8));
    position.copy(placeInMind(THREE, Math.sin(angle) * reach, 0.86 + random() * 0.24, Math.cos(angle) * reach * 0.6));
    matrix.compose(position, quaternion.setFromEuler(euler), scale.set(1, 1, 1));
    parts.push(geometry.applyMatrix4(matrix));
  }
  const material = landmarkMaterial(THREE, context, { vertexColors: true, roughness: 0.85, metalness: 0, flatShading: true, emissive: "#8fa0d0", emissiveIntensity: 0 }, 0.3);
  const mesh = new THREE.Mesh(joinGeometries(THREE, parts), material);
  context.group.add(mesh);
  return function lightCrown() {
    material.emissiveIntensity = 0.02 + 0.25 * lights.lightFlash.value;
  };
}

// The Mind's shards: ragged bursts out of the crown, feathers standing out at
// both sides of the foot, and small glints drifting off into the sky.
function addMindShards(THREE, context, lights) {
  const { random, quality } = context;
  const writer = makeShardWriter(THREE);
  const straightUp = new THREE.Vector3(0, 1, 0);
  const level = new THREE.Vector3(1, 0, 0);

  // Slivers side by side along one direction. `burst`: { across, tall, out,
  // lean (radians from upright, to the right), reach, spread (metres), count,
  // bright, colours (picked from at random), size, ragged (how far they stray
  // from that direction, 0 to 1), lattice (the share that lies across) }.
  function addBurst(burst) {
    const along = new THREE.Vector3(Math.sin(burst.lean), Math.cos(burst.lean), 0);
    const beside = new THREE.Vector3(along.y, -along.x, 0);
    const rows = Math.max(3, Math.round(burst.spread / (burst.size * 1.7)));
    for (let index = 0; index < burst.count; index += 1) {
      // Rows of slivers laid end to end, each row starting and ending where it
      // likes, so that it reads as splintered plates and not as a fan of rays.
      const row = Math.floor(random() * rows);
      const aside = (row + 0.5) / rows - 0.5;
      const rowNumber = Math.abs(Math.sin(row * 12.9 + burst.lean * 40 + burst.across));
      const rowStart = rowNumber * 0.3;
      const rowReach = burst.reach * (0.45 + 0.55 * Math.abs(Math.sin(row * 7.7 + burst.across * 9)));
      const way = rowStart + (1 - rowStart) * Math.pow(random(), 1.25);
      // Gaps right across the burst, where plates have come away.
      if (Math.sin(way * 17 + row * 0.8 + burst.lean * 9) > 0.62) {
        continue;
      }
      const at = placeInMind(THREE, burst.across, burst.tall, burst.out + random() * 0.4)
        .addScaledVector(along, way * rowReach)
        .addScaledVector(beside, aside * burst.spread + (random() - 0.5) * burst.ragged * 0.5);
      let direction = along;
      let length = burst.size * (1.5 + random() * random() * 7);
      if (random() < burst.lattice) {
        direction = beside;
        length = burst.size * (1.2 + random() * 2);
      } else if (burst.ragged > 0) {
        const stray = burst.lean + (random() - 0.5) * burst.ragged * 1.5;
        direction = new THREE.Vector3(Math.sin(stray), Math.cos(stray), 0);
      }
      const colour = burst.colours[Math.floor(random() * burst.colours.length)];
      writer.pushShard({ at, along: direction, length, width: burst.size * (0.35 + random() * 0.5), colour, bright: burst.bright * (0.12 + random() * random() * 1.3) * (1.2 - way * 0.6), phase: random() });
    }
  }

  const crownColours = [WHITE_BLUE, DEEP_BLUE, DEEP_BLUE, LILAC, PALE_WHITE];
  const crownCount = countFor(quality, 130, 75, 42);
  // [across, tall, lean, reach, spread, share of the usual count, rust or not]
  const bursts = [
    [0.6, 1.0, 0.2, 3.6, 0.7, 1.5, 0], [0.95, 0.99, 0.32, 2.2, 0.6, 1, 0], [-0.5, 0.98, -0.15, 1.8, 0.8, 1, 0],
    [-1.3, 1.02, -0.8, 1.5, 0.9, 1, 0], [-1.9, 0.98, -1.25, 1.9, 0.7, 1, 0], [1.5, 1.0, 0.7, 1.9, 0.6, 1, 0],
    [1.8, 0.95, 1.4, 2.4, 0.6, 1.1, 0], [1.9, 0.91, 1.75, 2.0, 0.5, 0.8, 0], [1.75, 0.82, 0.95, 1.8, 0.5, 0.9, 0], [-1.8, 0.87, -2.4, 1.2, 0.6, 0.7, 0],
    [1.2, 0.88, 0.4, 1.8, 0.7, 1, 0], [-1.0, 0.92, -0.5, 2.0, 0.7, 1, 0], [0.3, 0.76, -0.4, 1.3, 0.8, 0.6, 0], [0.6, 0.57, 0.6, 1.2, 0.7, 0.4, 0],
    [-1.8, 1.03, -0.9, 1.1, 0.8, 0.6, 1], [1.8, 1.02, 0.5, 1.5, 0.5, 0.5, 1], [2.0, 0.84, 1.8, 1.4, 0.7, 0.4, 1],
  ];
  for (const burst of bursts) {
    let colours = crownColours;
    let bright = 0.8;
    if (burst[6] === 1) {
      colours = [BURNT_ORANGE];
      bright = 0.32;
    }
    addBurst({ across: burst[0] * CROWN_SIZE, tall: burst[1], out: 0.8, lean: burst[2], reach: burst[3] * CROWN_SIZE, spread: burst[4] * CROWN_SIZE, count: Math.round(crownCount * burst[5]), bright, colours, size: 0.105, ragged: 0.55, lattice: 0.15 });
  }
  // The feathers: bands of splintered plates standing out at both sides of
  // the foot. [across (shares of the widest part), tall, lean, reach, spread,
  // share of the usual count].
  const featherCount = countFor(quality, 340, 190, 100);
  const feathers = [[1.08, 0.1, 0.36, 5.4, 0.85, 1], [1.3, 0.07, 0.5, 4.6, 1.1, 1], [1.02, 0.16, 0.22, 3.4, 0.5, 0.5], [1.5, 0.05, 0.7, 2.4, 0.8, 0.4]];
  for (const side of [-1, 1]) {
    for (const feather of feathers) {
      // The left ones stand a little steeper.
      addBurst({
        across: side * feather[0] * MIND_RADIUS, tall: feather[1], out: 0.6, lean: side * (feather[2] + side * 0.07), reach: feather[3], spread: feather[4],
        count: Math.round(featherCount * feather[5]), bright: 0.55, colours: [WHITE_BLUE, DEEP_BLUE, DEEP_BLUE], size: 0.1, ragged: 0, lattice: 0.2,
      });
    }
  }
  // Glints: squares and short level dashes rising off it into the sky.
  const glintCount = countFor(quality, 340, 210, 120);
  for (let glint = 0; glint < glintCount; glint += 1) {
    const isHigh = random() < 0.55;
    let across = (random() + random() - 1) * 3.2;
    let tall = 0.95 + random() * 0.12;
    let travel = 3 + random() * 8;
    if (!isHigh) {
      const side = Math.sign(random() - 0.5);
      across = side * (MIND_RADIUS * 0.7 + random() * random() * 9);
      tall = random() * 0.8;
      travel = 1.5 + random() * 3;
    }
    const at = placeInMind(THREE, across, tall, random() * 3 - 1);
    const size = 0.08 + random() * random() * 0.17;
    let colour = WHITE_BLUE;
    if (random() < 0.3) {
      colour = PALE_WHITE;
    } else if (random() < 0.09) {
      colour = BURNT_ORANGE;
    }
    const drift = new THREE.Vector3(across * 0.28 + (random() - 0.35) * 2.4, travel, 0);
    const motion = { stream: drift, speed: 0.012 + random() * 0.03, phase: random() };
    const bright = 0.45 + random() * 1.1;
    writer.pushShard(Object.assign({ at, along: straightUp, length: size, width: size, colour, bright }, motion));
    if (random() < 0.2) {
      writer.pushShard(Object.assign({ at, along: level, length: size * 4.5, width: size * 0.35, colour, bright: bright * 0.7 }, motion));
    }
  }
  // Long level dashes that hang beside it.
  for (const dash of [[-3.0, 0.655, 1.3, 1.3], [-4.2, 0.656, 0.7, 1.0], [-4.85, 0.655, 0.3, 0.7], [4.7, 0.52, 1.0, 0.4], [5.0, 0.25, 1.7, 0.9], [-4.6, 0.12, 1.6, 0.6], [3.9, 0.13, 1.1, 0.5]]) {
    writer.pushShard({ at: placeInMind(THREE, dash[0], dash[1], 0.5), along: level, length: dash[2], width: 0.08, colour: [1.0, 0.86, 0.86], bright: dash[3], phase: random() });
  }
  addLight(THREE, context, writer.finish(), makeShardMaterial(THREE, lights));
}

// Adds the sleeping Mind.
export function addSleepingMind(THREE, context) {
  const lights = makeLightUniforms(context);
  const lightCrown = addCrownRocks(THREE, context, lights);
  addMindBody(THREE, context, lights);
  addMindStrands(THREE, context, lights);
  addMindSoftLight(THREE, context, lights);
  addMindShards(THREE, context, lights);
  let clock = 0;

  // Turns the strands and lets the glints rise.
  function animate(clockSeconds) {
    clock = clockSeconds;
    lights.lightTime.value = clockSeconds;
  }

  // Rain veils it a little, a storm makes it restless and a strike makes it
  // flare.
  function setWeather(look) {
    const flicker = 0.5 + 0.5 * Math.sin(clock * 17) * Math.sin(clock * 6.1);
    lights.lightPower.value = 1 - 0.16 * look.cloudiness + 0.22 * look.storminess * flicker;
    lights.lightFlash.value = 0.6 * Math.min(1.4, look.lightningGlow);
    lightCrown();
  }

  return { animate, setWeather };
}

/* ------------------------------------------------------------------ */
/* Building the ruins                                                   */
/* ------------------------------------------------------------------ */

// The six sides of a box: which way each faces and the two ways across it
// (as signs along the box's right, up and out).
const BOX_SIDES = [
  { facing: [0, 0, 1], across: [1, 0, 0], upward: [0, 1, 0] },
  { facing: [1, 0, 0], across: [0, 0, -1], upward: [0, 1, 0] },
  { facing: [-1, 0, 0], across: [0, 0, 1], upward: [0, 1, 0] },
  { facing: [0, 1, 0], across: [1, 0, 0], upward: [0, 0, -1] },
  { facing: [0, -1, 0], across: [1, 0, 0], upward: [0, 0, 1] },
  { facing: [0, 0, -1], across: [-1, 0, 0], upward: [0, 1, 0] },
];
// Metres of Vex plating one copy of the painted texture covers.
const PLATING_METRES = 4.2;

// Collects boxes into one geometry. A `frame` is three unit vectors
// { right, up, out }. pushBox() adds a box of `size` [across, tall, thick]
// round `centre`, tinted `shade` (a grey, 1 is plain) and darker at the back.
// isFlat leaves out the side nobody sees.
function makeBoxWriter(THREE, random) {
  const positions = [];
  const normals = [];
  const colours = [];
  const uvs = [];
  const indices = [];

  function pushBox(centre, frame, size, shade, isFlat) {
    const cornerU = random();
    const cornerV = random();
    let sideCount = 6;
    if (isFlat) {
      sideCount = 5;
    }
    for (let sideIndex = 0; sideIndex < sideCount; sideIndex += 1) {
      const side = BOX_SIDES[sideIndex];
      const first = positions.length / 3;
      const reachAcross = (Math.abs(side.across[0]) * size[0] + Math.abs(side.across[2]) * size[2]) / 2;
      const reachUpward = (Math.abs(side.upward[1]) * size[1] + Math.abs(side.upward[2]) * size[2]) / 2;
      for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const alongRight = ((side.facing[0] + side.across[0] * corner[0]) * size[0]) / 2;
        const alongUp = ((side.facing[1] + side.upward[1] * corner[1]) * size[1]) / 2;
        const alongOut = ((side.facing[2] + side.across[2] * corner[0] + side.upward[2] * corner[1]) * size[2]) / 2;
        const point = new THREE.Vector3().copy(centre).addScaledVector(frame.right, alongRight).addScaledVector(frame.up, alongUp).addScaledVector(frame.out, alongOut);
        positions.push(point.x, point.y, point.z);
        const facing = new THREE.Vector3().addScaledVector(frame.right, side.facing[0]).addScaledVector(frame.up, side.facing[1]).addScaledVector(frame.out, side.facing[2]);
        normals.push(facing.x, facing.y, facing.z);
        let light = shade;
        if (isFlat && alongOut < 0) {
          light = shade * 0.45;
        }
        // Wet and dark where it stands in the milk.
        light = light * (0.45 + 0.55 * smoothStep(WATER_LEVEL, WATER_LEVEL + 0.5, point.y));
        colours.push(light, light, light);
        uvs.push(cornerU + (corner[0] * reachAcross) / PLATING_METRES, cornerV + (corner[1] * reachUpward) / PLATING_METRES);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }

  // The finished geometry.
  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  return { pushBox, finish };
}

// The three unit vectors of something turned and tilted (radians).
function turnedFrame(THREE, turn, tiltX, tiltZ) {
  const euler = new THREE.Euler(tiltX, turn, tiltZ);
  return {
    right: new THREE.Vector3(1, 0, 0).applyEuler(euler),
    up: new THREE.Vector3(0, 1, 0).applyEuler(euler),
    out: new THREE.Vector3(0, 0, 1).applyEuler(euler),
  };
}

// A place `across`, `tall` and `out` metres from `origin` along a frame.
function alongFrame(THREE, origin, frame, across, tall, out) {
  return new THREE.Vector3().copy(origin).addScaledVector(frame.right, across).addScaledVector(frame.up, tall).addScaledVector(frame.out, out);
}

// Covers a face in upright Vex relief: strips of unequal width, each cut into
// plates that stand out by different amounts, pipes run between them and a few
// bars across the lot. Some strips run on past the top of the face, which gives
// the block its broken skyline. `face` is as in pointOnFace(); `options`: { smallest
// (the narrowest strip), proud (how far the proudest stand out), shade, detail
// (how much of the fine work to add, less on slower devices) and skyline (how
// likely a strip is to run on past the top) }.
function addRelief(THREE, ruins, face, options) {
  const { writer, random } = ruins;
  const { frame } = face;
  let left = 0;
  while (left < face.width - 0.02) {
    let width = options.smallest * (0.7 + random() * random() * 3);
    if (left + width > face.width - options.smallest * 0.6) {
      width = face.width - left;
    }
    const middle = left + width / 2 - face.width / 2;
    if (random() < options.skyline) {
      const over = options.smallest * (0.3 + random() * random() * 3.2);
      writer.pushBox(alongFrame(THREE, face.origin, frame, middle, face.height + over / 2 - 0.1, -options.smallest * 0.4), frame, [width * (0.5 + random() * 0.4), over + 0.2, options.smallest * (0.8 + random())], options.shade * (0.5 + random() * 0.6), false);
    }
    if (random() < 0.34) {
      // Pipes in a dark recess.
      const pipes = Math.max(2, Math.round(width / (options.smallest * 0.42)));
      for (let pipe = 0; pipe < pipes; pipe += 1) {
        const thick = options.smallest * (0.16 + random() * 0.14);
        const tall = face.height * (0.6 + random() * 0.38);
        const bottom = random() * (face.height - tall);
        const across = middle + ((pipe + 0.5) / pipes - 0.5) * width;
        const centre = alongFrame(THREE, face.origin, frame, across, bottom + tall / 2, options.proud * 0.35);
        let shade = options.shade * (0.7 + random() * 1.1);
        if (random() < 0.14) {
          // One worn bright, which draws a thin pale line down the block.
          shade = options.shade * 3.4;
        }
        writer.pushBox(centre, frame, [thick, tall, thick], shade, true);
      }
    } else {
      let bottom = 0;
      while (bottom < face.height - 0.02) {
        let height = options.smallest * (1.1 + random() * random() * 11);
        if (bottom + height > face.height - options.smallest * 0.5) {
          height = face.height - bottom;
        }
        // Here and there a plate is missing and the dark core shows.
        if (random() > 0.1) {
          const thick = options.proud * (0.12 + random() * random() * 0.9);
          let shade = options.shade * (0.5 + random() * 0.6);
          if (random() < 0.12) {
            shade = options.shade * 1.6;
          }
          const centre = alongFrame(THREE, face.origin, frame, middle, bottom + height / 2, thick / 2);
          writer.pushBox(centre, frame, [width - 0.025, height - 0.025, thick], shade, true);
          if (random() < options.detail && width > options.smallest * 0.9 && height > options.smallest) {
            const small = options.proud * (0.15 + random() * 0.3);
            const inner = alongFrame(THREE, face.origin, frame, middle + (random() - 0.5) * width * 0.3, bottom + height * (0.3 + random() * 0.4), thick + small / 2);
            writer.pushBox(inner, frame, [width * (0.3 + random() * 0.35), height * (0.2 + random() * 0.4), small], shade * 1.25, true);
          }
        }
        bottom = bottom + height;
      }
    }
    left = left + width;
  }
  const bars = Math.floor(random() * 2.4 + face.width * 0.18);
  for (let bar = 0; bar < bars; bar += 1) {
    const width = face.width * (0.25 + random() * 0.5);
    const centre = alongFrame(THREE, face.origin, frame, (random() - 0.5) * (face.width - width), face.height * (0.12 + random() * 0.8), options.proud * 0.55);
    writer.pushBox(centre, frame, [width, options.smallest * (0.25 + random() * 0.35), options.proud * 1.1], options.shade * (0.8 + random() * 0.5), true);
  }
}

// One Vex block or tower: a row of dark pillars side by side, uneven at the
// top, in relief on every side that shows. `block`: { x, z, width, height,
// depth, turn, tiltX, tiltZ, pillars (each one's height as a share of the
// whole), shade, smallest, lights (tiny lamps a pillar), seams (circuit lines
// a pillar), rods (how likely a pillar is to have one), skyline (how likely a
// strip is to run on past the top) }. Returns { tops }, the tops of its pillars.
function addVexBlock(THREE, ruins, block) {
  const { writer, random, glow, seams } = ruins;
  const frame = turnedFrame(THREE, block.turn, block.tiltX, block.tiltZ);
  const sunk = 1.3;
  const foot = new THREE.Vector3(block.x, WATER_LEVEL - sunk, block.z);
  const tops = [];
  const pillarWidth = block.width / block.pillars.length;
  const relief = { smallest: block.smallest * ruins.coarseness, proud: block.smallest * 0.85, shade: block.shade, detail: ruins.detail, skyline: block.skyline };
  for (let index = 0; index < block.pillars.length; index += 1) {
    const height = block.height * block.pillars[index] + sunk;
    const depth = block.depth * (0.82 + random() * 0.3);
    const across = (index + 0.5) * pillarWidth - block.width / 2;
    const base = alongFrame(THREE, foot, frame, across, 0, 0);
    writer.pushBox(alongFrame(THREE, base, frame, 0, height / 2, 0), frame, [pillarWidth, height, depth], block.shade * 0.34, false);
    const front = { origin: alongFrame(THREE, base, frame, 0, 0, depth / 2), frame, width: pillarWidth, height, topShare: 1, lean: 0 };
    addRelief(THREE, ruins, front, relief);
    // The two ends, and any side that stands above its neighbour.
    for (const side of [-1, 1]) {
      const neighbour = block.pillars[index + side];
      let covered = 0;
      if (neighbour !== undefined) {
        covered = Math.min(height, block.height * neighbour + sunk);
      }
      if (height - covered > 0.25) {
        const sideFrame = { right: frame.out.clone().multiplyScalar(-side), up: frame.up, out: frame.right.clone().multiplyScalar(side) };
        const origin = alongFrame(THREE, base, frame, (side * pillarWidth) / 2, covered, 0);
        addRelief(THREE, ruins, { origin, frame: sideFrame, width: depth, height: height - covered, topShare: 1, lean: 0 }, relief);
      }
    }
    // The top: a few low plates, and a rod or two that sticks up.
    for (let plate = 0; plate < 3; plate += 1) {
      const wide = pillarWidth * (0.25 + random() * 0.4);
      const tall = block.smallest * (0.2 + random() * 0.8);
      const centre = alongFrame(THREE, base, frame, (random() - 0.5) * (pillarWidth - wide), height + tall / 2, (random() - 0.2) * depth * 0.6);
      writer.pushBox(centre, frame, [wide, tall, wide], block.shade * (0.6 + random() * 0.5), false);
    }
    if (random() < block.rods) {
      const tall = 0.5 + random() * block.height * 0.35;
      writer.pushBox(alongFrame(THREE, base, frame, (random() - 0.5) * pillarWidth * 0.8, height + tall / 2, depth * 0.3), frame, [0.055, tall, 0.055], block.shade * 0.7, false);
    }
    tops.push({ at: alongFrame(THREE, base, frame, 0, height, depth * 0.25), width: pillarWidth });
    // Tiny lamps, and the circuits that only show in the wet.
    const lift = relief.proud + 0.05;
    for (let lamp = 0; lamp < block.lights; lamp += 1) {
      const share = 0.05 + random() * 0.9;
      const tall = (sunk + 0.25 + random() * (height - sunk - 0.4)) / height;
      const wide = block.smallest * (0.14 + random() * 0.26);
      const start = pointOnFace(THREE, front, share, tall, lift);
      glow.pushStrip(start, start.clone().addScaledVector(frame.right, wide), frame.up, Math.max(0.035, block.smallest * 0.1), 0.6 + random() * 0.9, random() * 40, Math.floor(random() * 97));
    }
    addCircuits(THREE, seams, random, front, { left: 0.05, right: 0.95, bottom: sunk / height, top: 0.97, stride: 1.6 }, block.seams, lift, 0.035 + block.smallest * 0.06);
  }
  return { tops };
}

// Shards streaming up off the top of something. `plume`: { at (its foot),
// width (metres), height (how far they rise), count, colours, lean (a vector
// added to their way up), size, bright }.
function addPlume(THREE, ruins, plume) {
  const { random, shards } = ruins;
  const upward = new THREE.Vector3(0, 1, 0).addScaledVector(plume.lean, 1).normalize();
  const count = Math.round(plume.count * 2.6 * ruins.shardShare);
  // They rise in a few narrow threads and not as one cloud.
  const threads = Math.max(2, Math.round(plume.width / 0.11));
  for (let index = 0; index < count; index += 1) {
    const thread = Math.floor(random() * threads);
    const strength = 0.25 + 0.75 * Math.pow(Math.abs(Math.sin(thread * 5.7 + plume.at.x * 3.1)), 1.5);
    const across = ((thread + 0.5) / threads - 0.5) * plume.width + (random() - 0.5) * 0.1;
    const at = new THREE.Vector3(plume.at.x + across, plume.at.y - random() * plume.height * 0.14, plume.at.z + (random() - 0.5) * 0.3);
    const colour = plume.colours[Math.floor(random() * plume.colours.length)];
    let length = plume.size * (0.8 + random() * 0.6);
    if (random() < 0.3) {
      length = plume.size * (1.6 + random() * 2.4);
    }
    shards.pushShard({
      at, along: upward, length, width: plume.size * (0.7 + random() * 0.4), colour, bright: plume.bright * (0.35 + random() * 0.8),
      stream: upward.clone().multiplyScalar(plume.height * strength * (0.75 + random() * 0.4)), speed: 0.025 + random() * 0.035, phase: random(),
    });
  }
}

// One block of pale stone, chipped at its edges, its top broken off along a
// slope if wanted. `stone`: { at (the middle of its foot), size [across, tall,
// deep], turn, tiltX, tiltZ, taper (how wide its top is against its foot),
// broken (0 to 1), breakLean (which way the break slopes), moss (0 to 1),
// shade, front (how light the side toward the player is), seed }.
function addStone(THREE, ruins, stone) {
  const pieces = ruins.stonePieces;
  const geometry = new THREE.BoxGeometry(2, 2, 2, pieces, pieces, pieces);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  const frame = turnedFrame(THREE, stone.turn, stone.tiltX, stone.tiltZ);
  const colours = new Float32Array(position.count * 3);
  const half = [stone.size[0] / 2, stone.size[1] / 2, stone.size[2] / 2];
  const facings = [];
  for (let index = 0; index < position.count; index += 1) {
    facings.push([normal.getX(index), normal.getY(index), normal.getZ(index)]);
    let pointX = position.getX(index);
    let pointY = position.getY(index);
    let pointZ = position.getZ(index);
    // How near this point is to an edge: 1 on one, 0 well inside a side.
    const nearness = [Math.abs(pointX), Math.abs(pointY), Math.abs(pointZ)].sort(function byNumber(first, second) {
      return second - first;
    });
    const edge = smoothStep(0.6, 1, nearness[1]);
    const chip = fractalNoise(pointX * 4.4 + pointY * 4.1 + 20, pointZ * 4.4 - pointY * 3.3 + 20, stone.seed, 3);
    const pull = 1 - edge * (0.012 + 0.075 * smoothStep(0.52, 0.66, chip));
    pointX = pointX * pull;
    pointZ = pointZ * pull;
    const ceiling = 1 - stone.broken * (0.55 + stone.breakLean * pointX * 0.6 + (chip - 0.5) * 1.5);
    pointY = Math.min(pointY, Math.max(-0.6, ceiling));
    const taper = 1 + (stone.taper - 1) * (pointY + 1) * 0.5;
    const point = alongFrame(THREE, stone.at, frame, pointX * half[0] * taper, (pointY + 1) * half[1], pointZ * half[2] * taper);
    position.setXYZ(index, point.x, point.y, point.z);
    // A texture that keeps its size on any block.
    const facing = facings[index];
    if (Math.abs(facing[0]) > 0.5) {
      uv.setXY(index, (pointZ * half[2]) / 3 + stone.seed * 0.13, (pointY * half[1]) / 3);
    } else if (Math.abs(facing[1]) > 0.5) {
      uv.setXY(index, (pointX * half[0]) / 3 + stone.seed * 0.13, (pointZ * half[2]) / 3);
    } else {
      uv.setXY(index, (pointX * half[0]) / 3 + stone.seed * 0.13, (pointY * half[1]) / 3);
    }
  }
  geometry.computeVertexNormals();
  // Mostly flat: only its edges are rounded off.
  const smooth = new THREE.Vector3();
  const flat = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    const facing = facings[index];
    flat.set(0, 0, 0).addScaledVector(frame.right, facing[0]).addScaledVector(frame.up, facing[1]).addScaledVector(frame.out, facing[2]);
    smooth.fromBufferAttribute(normal, index).addScaledVector(flat, 0.8).normalize();
    normal.setXYZ(index, smooth.x, smooth.y, smooth.z);
  }
  for (let index = 0; index < position.count; index += 1) {
    const patch = fractalNoise(position.getX(index) * 0.9 + 30, position.getZ(index) * 0.9 + position.getY(index) * 0.7 + 30, stone.seed + 3, 3);
    let shade = stone.shade * (0.72 + patch * 0.5);
    if (facings[index][2] > 0.5) {
      shade = shade * stone.front;
    }
    shade = shade * (0.4 + 0.6 * smoothStep(WATER_LEVEL, WATER_LEVEL + 0.4, position.getY(index)));
    let moss = stone.moss * smoothStep(0.5, 0.9, normal.getY(index)) * smoothStep(0.3, 0.55, patch);
    if (facings[index][1] < 0.5) {
      // It creeps down the sides a little.
      moss = stone.moss * 0.7 * smoothStep(0.62, 0.8, patch);
    }
    colours[index * 3] = shade * (1 - 0.62 * moss);
    colours[index * 3 + 1] = shade * (1 - 0.22 * moss);
    colours[index * 3 + 2] = shade * (1 - 0.72 * moss);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  ruins.stones.push(geometry);
  return frame;
}

// A bundle of slanting Vex pipes with bright flecks running along it, the
// "pipework" half of the stones that are half Vex. `bundle`: { from, to
// (places its middle runs between), width (metres), count, shade, colours,
// flecks (how many) }.
function addPipework(THREE, ruins, bundle) {
  const { writer, random, shards } = ruins;
  const direction = new THREE.Vector3().subVectors(bundle.to, bundle.from);
  const length = direction.length();
  direction.normalize();
  const out = new THREE.Vector3(0, 0, 1).addScaledVector(direction, -direction.z).normalize();
  const right = new THREE.Vector3().crossVectors(direction, out).normalize();
  const frame = { right, up: direction, out };
  const middle = new THREE.Vector3().addVectors(bundle.from, bundle.to).multiplyScalar(0.5);
  writer.pushBox(middle, frame, [bundle.width * 0.86, length * 0.9, bundle.width * 0.6], bundle.shade * 0.3, false);
  const count = Math.round(bundle.count * ruins.pipeShare);
  for (let pipe = 0; pipe < count; pipe += 1) {
    const across = ((pipe + 0.5) / count - 0.5) * bundle.width;
    const thick = (bundle.width / count) * (0.5 + random() * 0.9);
    const long = length * (0.55 + random() * 0.55);
    const centre = alongFrame(THREE, middle, frame, across, (random() - 0.5) * (length - long * 0.8), bundle.width * (0.3 + random() * 0.14));
    writer.pushBox(centre, frame, [thick, long, thick * 1.4], bundle.shade * (0.6 + random() * 1.0), false);
  }
  // The flecks crowd together in patches, as if the pipes were coming apart
  // into light there.
  const flecks = Math.round(bundle.flecks * 7 * ruins.shardShare);
  for (let fleck = 0; fleck < flecks; fleck += 1) {
    const across = random() - 0.5;
    const along = random() - 0.5;
    const crowd = fractalNoise(across * bundle.width * 1.6 + 40, along * length * 0.7 + 40, 77, 2);
    if (crowd < 0.27 + random() * 0.24) {
      continue;
    }
    const at = alongFrame(THREE, middle, frame, across * bundle.width, along * length, bundle.width * 0.56);
    const colour = bundle.colours[Math.floor(random() * bundle.colours.length)];
    shards.pushShard({
      at, along: direction, length: 0.04 + random() * random() * 0.26, width: 0.028 + random() * 0.03, colour, bright: 0.15 + random() * random() * 1.5,
      stream: direction.clone().multiplyScalar(0.3 + random() * 0.7), speed: 0.03 + random() * 0.05, phase: random(),
    });
  }
}

// One of the dark, plus-shaped Vex markers just above the milk: four rods
// along each of three directions round a small bright heart.
function addMarker(THREE, ruins, x, z, size, turn) {
  const { writer, glow, random } = ruins;
  const frame = turnedFrame(THREE, turn, 0, 0);
  const centre = new THREE.Vector3(x, WATER_LEVEL + size * 0.52, z);
  const gap = size * 0.13;
  const thick = size * 0.085;
  for (const first of [-1, 1]) {
    for (const second of [-1, 1]) {
      const long = size * (0.86 + random() * 0.14);
      writer.pushBox(alongFrame(THREE, centre, frame, first * gap, 0, second * gap), frame, [thick, long, thick], 0.75, false);
      writer.pushBox(alongFrame(THREE, centre, frame, 0, first * gap, second * gap), frame, [long, thick, thick], 0.75, false);
      writer.pushBox(alongFrame(THREE, centre, frame, first * gap, second * gap, 0), frame, [thick, thick, long], 0.75, false);
    }
  }
  const heart = alongFrame(THREE, centre, frame, -gap * 0.55, 0, gap * 0.2);
  glow.pushStrip(heart, heart.clone().addScaledVector(frame.right, gap * 1.1), frame.up, gap * 1.1, 0.45, random() * 40, Math.floor(random() * 97));
}

// Vines hanging down the front of a block: thin broken strips. `vines`: { at
// (the middle of its top front edge), frame, width, length, count }.
function addVines(THREE, ruins, vines) {
  const { random } = ruins;
  for (let vine = 0; vine < vines.count; vine += 1) {
    const across = (random() - 0.5) * vines.width;
    const length = vines.length * (0.2 + random() * random() * 0.8);
    const bits = Math.ceil(length / 0.2);
    for (let bit = 0; bit < bits; bit += 1) {
      const geometry = new THREE.BoxGeometry(0.02 + random() * random() * 0.09, 0.1 + random() * 0.14, 0.02);
      const colours = new Float32Array(geometry.getAttribute("position").count * 3);
      const shade = 0.5 + random() * 0.8;
      for (let corner = 0; corner < colours.length; corner += 3) {
        colours[corner] = shade * 0.66;
        colours[corner + 1] = shade * 0.78;
        colours[corner + 2] = shade * 0.2;
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
      const at = alongFrame(THREE, vines.at, vines.frame, across + Math.sin(bit * 0.5 + vine) * 0.07, -(bit + 0.3) * 0.2, 0.04 + random() * 0.03);
      geometry.applyMatrix4(new THREE.Matrix4().makeTranslation(at.x, at.y, at.z));
      ruins.stones.push(geometry);
    }
  }
}

// An arc for addSparks() between two places however far apart in depth: drawn
// just in front of the nearer one, where it still seems to touch both from
// where the player stands. `bow` is how far its middle rises and `width` how
// thick it is, both in metres for each metre away from the player.
function arcBetween(THREE, from, to, bow, width) {
  const depth = Math.min(-from.z, -to.z) - 0.8;
  // The same place in the picture, brought to that depth.
  function bringNear(point) {
    const share = (PLAYER_EYE[2] + depth) / (PLAYER_EYE[2] - point.z);
    return new THREE.Vector3(PLAYER_EYE[0] + (point.x - PLAYER_EYE[0]) * share, PLAYER_EYE[1] + (point.y - PLAYER_EYE[1]) * share, -depth);
  }
  const start = bringNear(from);
  const end = bringNear(to);
  const middle = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  middle.y = middle.y + bow * depth;
  return { start, middle, end, width: width * depth };
}
// How thick a strike and a small crackle are, in metres for each metre away.
const STRIKE_WIDTH = 0.011;
const CRACKLE_WIDTH = 0.0045;

/* ------------------------------------------------------------------ */
/* The ruins                                                            */
/* ------------------------------------------------------------------ */

// The left side: a leaning Vex tower, the great dark block with its two steps
// and hanging vines, a pale block that is half Vex behind it, and long low
// walls at the water line. Returns the places its arcs jump from.
function addLeftRuins(THREE, ruins) {
  const blueShards = [WHITE_BLUE, WHITE_BLUE, LILAC, PALE_WHITE];
  const tower = addVexBlock(THREE, ruins, { x: -19.6, z: -21, width: 5, height: 3.7, depth: 2.6, turn: 0.32, tiltX: -0.05, tiltZ: -0.1, pillars: [0.8, 1.02, 0.92, 0.98], shade: 1, smallest: 0.32, lights: 2, seams: 4, rods: 0.6, skyline: 0.5 });
  for (const top of tower.tops) {
    addPlume(THREE, ruins, { at: top.at, width: top.width * 0.8, height: 1.9, count: 90, colours: blueShards, lean: new THREE.Vector3(0.06, 0, 0), size: 0.036, bright: 1.1 });
  }
  // The great block and its steps.
  const great = { at: new THREE.Vector3(-15.4, WATER_LEVEL - 0.7, -25), size: [4.4, 5.3, 3.6], turn: 0.95, tiltX: 0, tiltZ: -0.07, taper: 0.97, broken: 0, breakLean: 0, moss: 1, shade: 0.95, front: 0.6, seed: 4 };
  const greatFrame = addStone(THREE, ruins, great);
  addVines(THREE, ruins, { at: alongFrame(THREE, great.at, greatFrame, -0.1, 5.22, 1.68), frame: greatFrame, width: 1.9, length: 3.2, count: ruins.vineCount });
  addStone(THREE, ruins, { at: new THREE.Vector3(-13.6, WATER_LEVEL - 0.7, -22.6), size: [3.3, 2.5, 2.8], turn: 0.95, tiltX: 0, tiltZ: -0.04, taper: 0.98, broken: 0, breakLean: 0, moss: 1, shade: 0.95, front: 0.6, seed: 9 });
  addStone(THREE, ruins, { at: new THREE.Vector3(-12.0, WATER_LEVEL - 0.7, -20.8), size: [2.8, 1.95, 2.3], turn: 0.95, tiltX: 0, tiltZ: -0.02, taper: 0.98, broken: 0, breakLean: 0, moss: 1, shade: 1, front: 0.65, seed: 14 });
  // Behind: a pale block with Vex pipework showing through its broken side.
  addStone(THREE, ruins, { at: new THREE.Vector3(-14.6, WATER_LEVEL - 0.6, -35), size: [4.4, 7.2, 3.6], turn: 0.25, tiltX: 0, tiltZ: 0.05, taper: 0.94, broken: 0.24, breakLean: 0.5, moss: 0.4, shade: 0.92, front: 0.8, seed: 21 });
  addPipework(THREE, ruins, { from: new THREE.Vector3(-12.8, -0.8, -32.9), to: new THREE.Vector3(-13.3, 5.2, -33.2), width: 2.3, count: 16, shade: 0.9, colours: [LILAC, WHITE_BLUE, DEEP_BLUE, PALE_WHITE], flecks: 130 });
  // Far left in the milk: a leaning pillar with a flame of shards on it.
  addStone(THREE, ruins, { at: new THREE.Vector3(-22, WATER_LEVEL - 0.6, -46), size: [2.4, 5.6, 2], turn: 0.4, tiltX: 0, tiltZ: -0.12, taper: 0.55, broken: 0.3, breakLean: -0.5, moss: 0.3, shade: 1, front: 0.85, seed: 33 });
  addPlume(THREE, ruins, { at: new THREE.Vector3(-21.4, 4.2, -45), width: 1.2, height: 2.6, count: 100, colours: blueShards, lean: new THREE.Vector3(0.18, 0, 0), size: 0.085, bright: 1 });
  addStone(THREE, ruins, { at: new THREE.Vector3(-30, WATER_LEVEL - 0.6, -40), size: [5, 3.4, 3], turn: -0.3, tiltX: 0, tiltZ: 0.06, taper: 0.8, broken: 0.35, breakLean: 0.6, moss: 0.5, shade: 0.9, front: 0.8, seed: 38 });
  // The long dark walls along the water line, stepping down toward the middle.
  const wall = addVexBlock(THREE, ruins, { x: -11.4, z: -26.2, width: 6.6, height: 1.55, depth: 1.8, turn: 0.1, tiltX: 0, tiltZ: -0.02, pillars: [1, 1, 0.97, 0.92], shade: 0.66, smallest: 0.3, lights: 1, seams: 3, rods: 0, skyline: 0.06 });
  addVexBlock(THREE, ruins, { x: -6.9, z: -26.6, width: 2.7, height: 0.95, depth: 1.5, turn: 0.14, tiltX: 0, tiltZ: -0.03, pillars: [1.1, 0.8, 0.5], shade: 0.9, smallest: 0.22, lights: 1, seams: 2, rods: 0, skyline: 0.06 });
  addVexBlock(THREE, ruins, { x: -21.5, z: -16.4, width: 9, height: 0.75, depth: 1.8, turn: 0.2, tiltX: 0, tiltZ: 0, pillars: [1, 1.1, 1, 0.9], shade: 0.75, smallest: 0.32, lights: 1, seams: 2, rods: 0, skyline: 0.06 });
  // A low plate by the near shore, off to the side of everybody's fish.
  addVexBlock(THREE, ruins, { x: -10.6, z: -8.6, width: 3.6, height: 0.42, depth: 2.4, turn: 0.35, tiltX: 0.05, tiltZ: -0.05, pillars: [1, 0.8], shade: 0.95, smallest: 0.2, lights: 2, seams: 3, rods: 0, skyline: 0.06 });
  return { towerTop: tower.tops[2].at, towerSide: tower.tops[0].at, wallTop: wall.tops[3].at, blockTop: alongFrame(THREE, great.at, greatFrame, 1.6, 5.2, 1.6) };
}

// The right side: the leaning Vex tower on its pale rock, a stone that is half
// Vex pipework, the pale blocks with a Vex tower on top (the only burnt orange
// shards are here), pillars far out in the milk and the long low walls.
function addRightRuins(THREE, ruins) {
  const blueShards = [WHITE_BLUE, WHITE_BLUE, LILAC, PALE_WHITE];
  const orangeShards = [BURNT_ORANGE, BURNT_ORANGE, [1.0, 0.56, 0.26]];
  const tower = addVexBlock(THREE, ruins, { x: 11.3, z: -19.4, width: 4.3, height: 3.4, depth: 2.9, turn: -0.26, tiltX: -0.03, tiltZ: -0.09, pillars: [0.8, 1.02, 0.9, 1.04, 0.7], shade: 0.7, smallest: 0.3, lights: 2, seams: 5, rods: 0.8, skyline: 0.55 });
  for (let index = 0; index < tower.tops.length; index += 1) {
    const top = tower.tops[index];
    addPlume(THREE, ruins, { at: top.at, width: top.width * 0.7, height: 1.5 + (index % 2) * 1.5, count: 110, colours: blueShards, lean: new THREE.Vector3(-0.05, 0, 0), size: 0.036, bright: 1.25 });
  }
  addStone(THREE, ruins, { at: new THREE.Vector3(10.5, WATER_LEVEL - 0.7, -17.3), size: [4.1, 1.75, 1.6], turn: -0.2, tiltX: 0.06, tiltZ: -0.08, taper: 0.82, broken: 0.55, breakLean: 0.8, moss: 0.15, shade: 1.05, front: 0.85, seed: 41 });
  // Half stone, half pipework: a pale cap on a slanting bundle of pipes.
  addStone(THREE, ruins, { at: new THREE.Vector3(18.6, 2.95, -25.9), size: [5.4, 1.9, 3], turn: -0.2, tiltX: 0, tiltZ: -0.1, taper: 0.93, broken: 0.1, breakLean: 0.4, moss: 0.2, shade: 1.05, front: 0.9, seed: 47 });
  addPipework(THREE, ruins, { from: new THREE.Vector3(20.1, -0.7, -24.1), to: new THREE.Vector3(17.6, 3.7, -24.9), width: 2.9, count: 20, shade: 0.95, colours: [LILAC, WHITE_BLUE, DEEP_BLUE, PALE_WHITE], flecks: 300 });
  addStone(THREE, ruins, { at: new THREE.Vector3(20.2, WATER_LEVEL - 0.7, -23.6), size: [4.6, 1.7, 2.4], turn: 0.15, tiltX: 0, tiltZ: 0.03, taper: 0.8, broken: 0.35, breakLean: 0.5, moss: 0.2, shade: 1, front: 0.8, seed: 52 });
  // The big pale blocks and the Vex tower on them.
  addStone(THREE, ruins, { at: new THREE.Vector3(25.8, WATER_LEVEL - 0.7, -28), size: [4.8, 5, 4], turn: -0.35, tiltX: 0, tiltZ: -0.09, taper: 0.93, broken: 0.05, breakLean: 0, moss: 0.25, shade: 1.12, front: 0.95, seed: 58 });
  const high = addVexBlock(THREE, ruins, { x: 30, z: -29.5, width: 4.4, height: 5.2, depth: 2.8, turn: -0.42, tiltX: 0, tiltZ: -0.13, pillars: [0.55, 0.62, 1, 0.9], shade: 1.35, smallest: 0.36, lights: 2, seams: 4, rods: 0.4, skyline: 0.4 });
  // The orange shards leave the block in a few ragged tongues of unequal height.
  for (const tongue of [[24.4, 4.35, 1.2, 1.5, 90, -0.3], [25.5, 4.25, 1.3, 2.6, 150, -0.16], [26.7, 4.1, 1.4, 3.7, 230, -0.1], [27.7, 3.9, 0.9, 2.3, 110, 0.06]]) {
    addPlume(THREE, ruins, { at: new THREE.Vector3(tongue[0], tongue[1], -26.6), width: tongue[2], height: tongue[3], count: tongue[4], colours: orangeShards, lean: new THREE.Vector3(tongue[5], 0, 0), size: 0.05, bright: 0.4 });
  }
  addPlume(THREE, ruins, { at: high.tops[1].at, width: 1.9, height: 1.4, count: 90, colours: orangeShards, lean: new THREE.Vector3(-0.08, 0, 0), size: 0.05, bright: 0.45 });
  addStone(THREE, ruins, { at: new THREE.Vector3(24.5, WATER_LEVEL - 0.7, -19.4), size: [6.4, 1.7, 3], turn: -0.3, tiltX: 0, tiltZ: -0.02, taper: 0.9, broken: 0.25, breakLean: -0.5, moss: 0.3, shade: 1.05, front: 0.8, seed: 63 });
  // Broken pillars far out in the milk.
  const pillars = [[17.5, -47, 2.4, 4.6, 0.6, 71], [23.5, -50, 3.2, 6.6, 0.5, 74], [31, -47, 3.4, 5.4, 0.62, 78], [36, -42, 3, 7, 0.6, 83]];
  for (let index = 0; index < pillars.length; index += 1) {
    const pillar = pillars[index];
    addStone(THREE, ruins, { at: new THREE.Vector3(pillar[0], WATER_LEVEL - 0.6, pillar[1]), size: [pillar[2], pillar[3], pillar[2] * 0.8], turn: index * 0.7, tiltX: 0, tiltZ: 0.08 - index * 0.05, taper: pillar[4], broken: 0.28, breakLean: 0.5 - index * 0.3, moss: 0.25, shade: 1.05, front: 0.9, seed: pillar[5] });
    let colours = orangeShards;
    if (index === 0) {
      colours = blueShards;
    }
    addPlume(THREE, ruins, { at: new THREE.Vector3(pillar[0], pillar[3] * 0.72, pillar[1] + 1), width: pillar[2] * 0.6, height: 2.2, count: 120, colours, lean: new THREE.Vector3(0.12, 0, 0), size: 0.085, bright: 0.75 });
  }
  // The long low wall at the water line.
  const wall = addVexBlock(THREE, ruins, { x: 10.4, z: -29, width: 6.8, height: 1.65, depth: 2.6, turn: -0.12, tiltX: 0, tiltZ: 0, pillars: [0.95, 1, 1, 0.97], shade: 0.75, smallest: 0.3, lights: 2, seams: 3, rods: 0, skyline: 0.06 });
  addVexBlock(THREE, ruins, { x: 10.8, z: -8.8, width: 2.6, height: 0.55, depth: 1.8, turn: -0.4, tiltX: 0.04, tiltZ: 0.06, pillars: [1, 0.7], shade: 0.95, smallest: 0.2, lights: 2, seams: 3, rods: 0, skyline: 0.06 });
  return { towerTop: tower.tops[1].at, towerSide: tower.tops[4].at, wallTop: wall.tops[0].at, highTop: high.tops[2].at, capTop: new THREE.Vector3(17, 4.6, -24.6) };
}

// Adds the Vex ruins.
export function addVexRuins(THREE, context) {
  const { quality, random, group } = context;
  const lights = makeLightUniforms(context);
  const power = { time: { value: 0 }, charge: { value: 0 }, flash: { value: 0 } };
  const ruins = {
    random,
    writer: makeBoxWriter(THREE, random),
    glow: makeGlowWriter(THREE),
    seams: makeGlowWriter(THREE),
    shards: makeShardWriter(THREE),
    stones: [],
    stonePieces: countFor(quality, 12, 7, 3),
    coarseness: countFor(quality, 0.82, 1.25, 1.9),
    detail: countFor(quality, 0.4, 0.3, 0.15),
    pipeShare: countFor(quality, 1, 0.8, 0.6),
    shardShare: countFor(quality, 1, 0.65, 0.4),
    vineCount: countFor(quality, 34, 20, 10),
  };
  const left = addLeftRuins(THREE, ruins);
  const right = addRightRuins(THREE, ruins);
  for (const marker of [[-5.7, -29, 1.75, 0.12], [7.0, -31, 1.75, -0.2], [-15.5, -41, 1.8, 0.4], [14.5, -40, 1.8, 0.1], [-9.6, -52, 1.8, 0.3], [21, -36, 1.8, 0.5]]) {
    addMarker(THREE, ruins, marker[0], marker[1], marker[2], marker[3]);
  }

  // Textures and materials.
  const anisotropy = countFor(quality, 4, 2, 1);
  const plating = landmarkMaterial(THREE, context, { map: tilingTexture(THREE, canvasFor("plating", 512, paintPlating), anisotropy), color: "#74a090", vertexColors: true, roughness: 0.62, metalness: 0 }, 0.42);
  const paleStone = landmarkMaterial(THREE, context, { map: tilingTexture(THREE, canvasFor("pale-stone", 512, paintPaleStone), anisotropy), color: "#d2e6e6", vertexColors: true, roughness: 0.9, metalness: 0 }, 0.42);
  const platingColour = plating.color.clone();
  const stoneColour = paleStone.color.clone();
  for (const part of [[ruins.writer.finish(), plating], [joinGeometries(THREE, ruins.stones), paleStone]]) {
    const mesh = new THREE.Mesh(part[0], part[1]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const lampMaterial = makeGlowMaterial(THREE, power);
  lampMaterial.color.set("#3cc4e8");
  group.add(new THREE.Mesh(ruins.glow.finish(), lampMaterial));
  const seamMaterial = makeGlowMaterial(THREE, power);
  seamMaterial.color.set("#8fdcff");
  seamMaterial.transparent = true;
  seamMaterial.blending = THREE.AdditiveBlending;
  seamMaterial.depthWrite = false;
  seamMaterial.fog = false;
  const seamMesh = new THREE.Mesh(ruins.seams.finish(), seamMaterial);
  seamMesh.visible = false;
  group.add(seamMesh);
  addLight(THREE, context, ruins.shards.finish(), makeShardMaterial(THREE, lights));

  // The storm's arcs, from block to block and to the column. Every second
  // strike is where an upright phone sees it too.
  const crown = placeInMind(THREE, 0, 0.95, 3);
  const waist = placeInMind(THREE, 1.8, 0.5, 3);
  const leftWaist = placeInMind(THREE, -2.2, 0.42, 3);
  const foot = placeInMind(THREE, 2.6, 0.03, 3);
  const arcs = [
    arcBetween(THREE, left.towerTop, crown, 0.03, STRIKE_WIDTH),
    arcBetween(THREE, waist, right.wallTop, 0.02, STRIKE_WIDTH),
    arcBetween(THREE, right.towerTop, crown, 0.02, STRIKE_WIDTH),
    arcBetween(THREE, left.wallTop, leftWaist, 0.02, STRIKE_WIDTH),
    arcBetween(THREE, left.towerTop, left.blockTop, 0.03, CRACKLE_WIDTH),
    arcBetween(THREE, left.towerSide, alongFrame(THREE, left.towerTop, turnedFrame(THREE, 0, 0, 0), -1, -2.6, 0.8), 0, CRACKLE_WIDTH),
    arcBetween(THREE, right.towerTop, right.capTop, 0.03, CRACKLE_WIDTH),
    arcBetween(THREE, right.towerSide, new THREE.Vector3(11.2, 0.6, -17.6), 0.01, CRACKLE_WIDTH),
    arcBetween(THREE, right.highTop, right.capTop, 0.02, CRACKLE_WIDTH),
    arcBetween(THREE, right.wallTop, foot, 0.01, CRACKLE_WIDTH),
    arcBetween(THREE, leftWaist, placeInMind(THREE, 1.6, 0.16, 3), 0, CRACKLE_WIDTH),
    arcBetween(THREE, left.wallTop, new THREE.Vector3(-5.7, 0.9, -28.4), 0.01, CRACKLE_WIDTH),
  ];
  // Without tone mapping at the end the halo is far too strong on this sky.
  if (!context.isToneMappedLater) {
    for (const arc of arcs) {
      arc.halo = 0.16;
    }
  }
  const sparks = addSparks(THREE, context, arcs, { random, strikeCount: 4, strikesAtOnce: 2 });

  // Runs the pulses along the seams, lets the shards rise and picks this
  // moment's crackles.
  function animate(clockSeconds) {
    power.time.value = clockSeconds;
    lights.lightTime.value = clockSeconds;
    sparks.animate(clockSeconds);
  }

  // Rain wakes the machines: seams and lights brighten. A storm charges them,
  // and a strike jumps between them.
  function setWeather(look) {
    sparks.setWeather(look);
    const strike = Math.min(1.4, look.lightningGlow);
    power.charge.value = 0.25 * look.wetness + 0.7 * look.storminess;
    power.flash.value = 0.8 * strike;
    lights.lightPower.value = 1 + 0.15 * look.wetness + 0.25 * look.storminess;
    lights.lightFlash.value = 0.5 * strike;
    seamMaterial.opacity = Math.min(1, 0.45 * look.wetness + 0.5 * look.storminess);
    seamMesh.visible = seamMaterial.opacity > 0.01;
    // Wet metal and stone darken and shine, but clouds don't hide them.
    plating.roughness = 0.62 - 0.3 * look.wetness;
    plating.color.copy(platingColour).multiplyScalar((1 - 0.12 * look.wetness) * (1 + 0.6 * look.cloudiness));
    paleStone.roughness = 0.9 - 0.4 * look.wetness;
    paleStone.color.copy(stoneColour).multiplyScalar((1 - 0.2 * look.wetness) * (1 + 0.6 * look.cloudiness));
  }

  return { animate, setWeather };
}

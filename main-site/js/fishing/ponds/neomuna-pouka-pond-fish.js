// Fishing: the ornamental fish of the Pouka Pond (see ponds/neomuna-pouka-pond.js): long
// carp in white, orange, gold and black that glide round under the surface. They only live
// here. They have nothing to do with the fish that bite, and nobody catches them.
//
// All of them, and their shadows on the bed, are one mesh that its shader swims round.

import { shownCode } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { WATER_LEVEL } from "../scene-terrain.js";
import { NOISE } from "./neomuna-pouka-pond-water.js";

// The rounds they swim, in open water, clear of the rim, the seat and the bowls: the middle
// of each, how far it reaches (both [x, z], metres), and which way round it goes.
const ROUNDS = [
  { middle: [0.4, -11.4], reach: [3.6, 2.3], way: 1 },
  { middle: [5.6, -13.1], reach: [3.4, 1.9], way: -1 },
  { middle: [-6.6, -13.9], reach: [3.4, 1.3], way: 1 },
  { middle: [0.1, -16.2], reach: [1.4, 2.8], way: -1 },
];

// Their colours: the skin and the patches on it. The higher `cover` is, the more of the
// skin the patches take.
const COATS = [
  { skin: [0.95, 0.92, 0.90], patches: [0.90, 0.30, 0.10], cover: 0.5 },
  { skin: [0.94, 0.62, 0.16], patches: [0.98, 0.80, 0.40], cover: 0.35 },
  { skin: [0.93, 0.90, 0.92], patches: [0.12, 0.12, 0.17], cover: 0.4 },
  { skin: [0.88, 0.34, 0.12], patches: [0.14, 0.11, 0.14], cover: 0.32 },
  { skin: [0.86, 0.80, 0.95], patches: [0.55, 0.40, 0.78], cover: 0.45 },
];

// Half the width of the body from its nose (0) to the root of its tail (1), in body lengths.
const OUTLINE = [[0, 0.02], [0.05, 0.062], [0.14, 0.098], [0.28, 0.118], [0.45, 0.108], [0.62, 0.078], [0.78, 0.045], [0.9, 0.026], [1, 0.022]];
// The fins, flat: corners as [from the nose, to one side], fanned from the first.
const FINS = [
  [[0.96, 0], [1.06, 0.05], [1.2, 0.125], [1.31, 0.14], [1.24, 0.06], [1.2, 0]],
  [[0.2, 0.09], [0.26, 0.2], [0.34, 0.245], [0.39, 0.22], [0.34, 0.1]],
  [[0.56, 0.075], [0.62, 0.135], [0.69, 0.15], [0.68, 0.06]],
];

// How far round its path a fish is, where that is, and which way its nose points; then the
// body bends in a wave that grows toward the tail.
const VERTEX = [
  "attribute vec4 circuit;",
  "attribute vec4 swim;",
  "attribute vec4 skin;",
  "attribute vec3 patches;",
  "uniform float time;",
  "varying vec2 onBody;",
  "varying vec4 coat;",
  "varying vec3 patchColour;",
  "varying float isShadow;",
  "varying float marks;",
  "varying float isFin;",
  "varying vec3 surfacePoint;",
  "// Where on its round a fish is at `turn` (radians).",
  "vec2 placeAt(float turn) {",
  "  float wander = sin(turn * 0.37 + swim.x * 3.0);",
  "  return circuit.xy + circuit.zw * vec2(cos(turn) + 0.16 * cos(2.0 * turn + swim.x), sin(turn) + 0.14 * sin(3.0 * turn + swim.x)) * (0.78 + 0.12 * wander);",
  "}",
  "void main() {",
  "  onBody = position.xy;",
  "  coat = skin;",
  "  patchColour = patches;",
  "  isShadow = position.z;",
  "  marks = swim.x * 13.0;",
  "  isFin = swim.w;",
  "  float size = swim.z;",
  "  float way = sign(swim.y);",
  "  // Now and then it glides a little faster.",
  "  float turn = swim.x + time * swim.y + way * 0.25 * sin(time * 0.31 + swim.x * 5.0);",
  "  vec2 place = placeAt(turn);",
  "  vec2 ahead = normalize(placeAt(turn + way * 0.02) - place);",
  "  float along = position.x - 0.42;",
  "  float beat = time * (2.6 + 5.0 * abs(swim.y)) + swim.x * 9.0;",
  "  float bend = sin(position.x * 4.2 - beat) * (0.012 + 0.075 * position.x * position.x);",
  "  vec2 beside = vec2(-ahead.y, ahead.x);",
  "  vec2 point = place + size * (-ahead * along + beside * (position.y + bend));",
  "  // The bed lies deeper, so a shadow on it shows a little nearer to you.",
  "  vec2 toEye = cameraPosition.xz - point;",
  "  float slant = min(7.0, length(toEye) / (cameraPosition.y - " + WATER_LEVEL.toFixed(2) + "));",
  "  // A fish is as tall as it is wide: seen from low down, its side shows as well.",
  "  point += beside * abs(dot(beside, normalize(toEye))) * position.y * size * slant * 0.42 * (1.0 - 0.5 * isShadow);",
  "  point += normalize(toEye) * slant * 0.11 * isShadow;",
  "  point.x += 0.12 * isShadow;",
  "  surfacePoint = vec3(point.x, " + WATER_LEVEL.toFixed(2) + " + 0.036, point.y);",
  "  gl_Position = projectionMatrix * viewMatrix * vec4(surfacePoint, 1.0);",
  "}",
].join("\n");

const FRAGMENT = [
  "uniform float time;",
  "varying vec2 onBody;",
  "varying vec4 coat;",
  "varying vec3 patchColour;",
  "varying float isShadow;",
  "varying float marks;",
  "varying float isFin;",
  "varying vec3 surfacePoint;",
  "void main() {",
  "  float away = length(cameraPosition - surfacePoint);",
  "  if (isShadow > 0.5) {",
  "    gl_FragColor = vec4(showInWeather(vec3(0.05, 0.16, 0.15), 0.0), 0.32 * (1.0 - smoothstep(12.0, 21.0, away)));",
  "  } else {",
  "    // Patches with clean edges, and paler fins.",
  "    float blot = pondNoise(vec2(onBody.x * 6.0 + marks, onBody.y * 11.0 + marks * 0.7));",
  "    vec3 colour = mix(coat.rgb, patchColour, smoothstep(0.0, 0.05, coat.a - 1.0 + blot * 1.0 + 0.12));",
  "    float middle = abs(onBody.y);",
  "    colour = mix(colour, coat.rgb * 0.5 + 0.35, isFin * 0.7);",
  "    // The back is round: a wet shine along its ridge, darker down both sides.",
  "    colour *= 1.0 - 0.5 * smoothstep(0.02, 0.12, middle) * (1.0 - isFin);",
  "    colour += 0.14 * (1.0 - smoothstep(0.0, 0.022, middle)) * (1.0 - isFin);",
  "    // The light that the ripples throw, and the water over it.",
  "    float net = abs(pondNoise(surfacePoint.xz * 2.4 + vec2(time * 0.3, 0.0)) - pondNoise(surfacePoint.xz * 2.7 + vec2(6.0, time * 0.34)));",
  "    colour *= 0.9 + 0.3 * (1.0 - smoothstep(0.0, 0.2, net));",
  "    colour = mix(colour, vec3(0.30, 0.56, 0.51), 0.2 + 0.34 * smoothstep(8.0, 22.0, away));",
  "    gl_FragColor = vec4(showInWeather(colour * colour, 0.0), mix(0.9, 0.55, isFin) * (1.0 - 0.45 * smoothstep(10.0, 24.0, away)));",
  "  }",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

// The shape of one fish seen from above, as [from the nose, to one side, 1 on a fin]
// places and the triangles between them: fins first, so that the body lies over them.
function fishShape() {
  const places = [];
  const indices = [];
  for (const fin of FINS) {
    for (const side of [-1, 1]) {
      const first = places.length;
      for (const [along, aside] of fin) {
        places.push([along, aside * side, 1]);
      }
      for (let corner = 1; corner < fin.length - 1; corner += 1) {
        indices.push(first, first + corner, first + corner + 1);
      }
    }
  }
  const spine = places.length;
  for (const [along, half] of OUTLINE) {
    places.push([along, -half, 0], [along, 0, 0], [along, half, 0]);
  }
  for (let row = 0; row < OUTLINE.length - 1; row += 1) {
    for (let column = 0; column < 2; column += 1) {
      const corner = spine + row * 3 + column;
      indices.push(corner, corner + 1, corner + 3, corner + 1, corner + 4, corner + 3);
    }
  }
  return { places, indices };
}

// Adds the fish. `water` holds the uniforms that addPondWater() returned, for their clock.
export function addPondFish(THREE, context, day, water) {
  const { group, settings, random, quality } = context;
  const shape = fishShape();
  const lists = { position: [], circuit: [], swim: [], skin: [], patches: [] };
  const indices = [];
  const fish = [];
  for (let index = 0; index < countFor(quality, 15, 12, 8); index += 1) {
    const { middle, reach, way } = ROUNDS[index % ROUNDS.length];
    fish.push({
      circuit: [middle[0], middle[1], reach[0], reach[1]],
      // Where on its round it starts, how fast it goes and how long it is.
      swim: [index * 2.4 + random() * 0.9, way * (0.1 + random() * 0.07), 1.0 + random() * 0.5],
      coat: COATS[index % COATS.length],
    });
  }
  // All the shadows first, so that none lies over a fish.
  for (const shadow of [1, 0]) {
    for (const { circuit, swim, coat } of fish) {
      const first = lists.position.length / 3;
      for (const [along, aside, isFin] of shape.places) {
        lists.position.push(along, aside, shadow);
        lists.circuit.push(...circuit);
        lists.swim.push(...swim, isFin);
        lists.skin.push(...coat.skin, coat.cover);
        lists.patches.push(...coat.patches);
      }
      for (const corner of shape.indices) {
        indices.push(first + corner);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["circuit", 4], ["swim", 4], ["skin", 4], ["patches", 3]]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(lists[name]), size));
  }
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    uniforms: Object.assign({ time: water.time }, day),
    vertexShader: VERTEX,
    fragmentShader: shownCode(settings) + NOISE + FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shoal = new THREE.Mesh(geometry, material);
  // Over the sheet of water, under the pads. The shader moves them, so never leave them out.
  shoal.renderOrder = 0.92;
  shoal.frustumCulled = false;
  group.add(shoal);
}

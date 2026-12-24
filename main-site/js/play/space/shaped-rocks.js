// Asteroids and other small bodies in their true shapes: Bennu, Eros, Itokawa
// and Vesta as measured by spacecraft, and Arrokoth and the Reef's broken
// slabs modelled for the game. Each shape is one map (see the notes on SHAPES): the mesh is cut
// from it on the processor, and the shader reads slopes, brightness and, for
// the shadows rocks cast on themselves, heights from it. Used by the Reef, the
// Kuiper belt and the far places.

import { GRADE_GLSL, addGrade } from "./destiny-grades.js";
import { NOISE_GLSL, seededRandom } from "./noise.js";
import { createRockGeometry } from "./rocks.js";
import { loadMap } from "./maps.js";
import { sizedMap } from "./levels.js";

// The shapes. A shape map is a stack of panels in grey, each twice as wide as
// it is high, longitude 0 in the middle and north at the top. From top to
// bottom: the slope to the east, the slope to the north (both parts of the
// surface normal, 0.5 is none), the distance from the middle (`low` at 0,
// `high` at 1, about 1 on average) and, if there are 4 panels, how bright the
// ground is (0.5 is average).
//   centre     where the shape's own middle lies in the body (for the two
//              lobes of Arrokoth)
//   neighbour  another ball that throws its shadow here: { centre, axes }
//   gravel     strength of the fine relief added close up
//   contrast   how strongly the map's light and dark ground differ, 1 as stored
//   grain      strength of the light and dark specks added close up
//   stones     how thickly loose stones lie on it close up, 0 to 1 (0: none)
//   stoneScale how many of the largest of them fit along one radius
//   pits       strength of small craters added close up, 0 for none
const SHAPES = {
  bennu: { file: "bennu-shape", panels: 4, low: 0.88165, high: 1.20437, gravel: 0.45, contrast: 1.5, grain: 0.35, stones: 1, stoneScale: 9, pits: 0 },
  eros: { file: "eros-shape", panels: 4, low: 0.38214, high: 2.35518, gravel: 0.2, contrast: 1.0, grain: 0.2, stones: 0, stoneScale: 24, pits: 0.55 },
  itokawa: { file: "itokawa-shape", panels: 4, low: 0.57051, high: 2.40601, gravel: 0.35, contrast: 1.2, grain: 0.35, stones: 1, stoneScale: 4.6, pits: 0 },
  vesta: { file: "vesta-shape", panels: 4, low: 0.83966, high: 1.15592, gravel: 0.16, contrast: 1.2, grain: 0.3, stones: 0, stoneScale: 20, pits: 0 },
  arrokothLarge: {
    file: "arrokoth-large-shape",
    panels: 4,
    low: 0.45611,
    high: 1.10177,
    gravel: 0.34,
    contrast: 1.3,
    grain: 0.22,
    stones: 0,
    stoneScale: 20,
    pits: 0,
    centre: [-0.62, 0, 0],
    neighbour: { centre: [1.0, 0.03, 0], axes: [0.76, 0.5, 0.7] },
  },
  arrokothSmall: {
    file: "arrokoth-small-shape",
    panels: 4,
    low: 0.37627,
    high: 0.82328,
    gravel: 0.34,
    contrast: 1.3,
    grain: 0.22,
    stones: 0,
    stoneScale: 20,
    pits: 0,
    centre: [1.0, 0.03, 0],
    neighbour: { centre: [-0.62, 0, 0], axes: [1.0, 0.48, 1.0] },
  },
  reefSlab: { file: "reef-slab-rock-shape", panels: 4, low: 0.72723, high: 1.38554, gravel: 0.4, contrast: 1.2, grain: 0.35, stones: 0, stoneScale: 12, pits: 0 },
  reefBlock: { file: "reef-block-rock-shape", panels: 4, low: 0.70899, high: 1.46808, gravel: 0.4, contrast: 1.2, grain: 0.35, stones: 0, stoneScale: 12, pits: 0 },
};

// How many samples toward the Sun look for ground that stands in the light.
const SHADOW_SAMPLES = { ultra: 14, high: 8, medium: 0, low: 0 };

// How many sizes of loose stones lie on a rock seen from near.
const STONE_LAYERS = { ultra: 3, high: 2, medium: 1, low: 0 };

// The file a shape loads at a level.
export function shapeFile(name, level) {
  const shape = SHAPES[name];
  return sizedMap(shape.file, level);
}

/* The mesh. */

// Reads the distance panel of a shape map into numbers, from the picture while it is
// open: upside down, so its panels come in the opposite order. Returns { values, width,
// height }, or null when the picture cannot be read.
function readDistances(shape, picture) {
  const width = Math.min(1024, picture.width);
  const height = width / 2;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const canvasContext = canvas.getContext("2d", { willReadFrequently: true });
  if (canvasContext === null) {
    return null;
  }
  const panelHeight = picture.height / shape.panels;
  canvasContext.translate(0, height);
  canvasContext.scale(1, -1);
  canvasContext.drawImage(picture, 0, panelHeight * (shape.panels - 3), picture.width, panelHeight, 0, 0, width, height);
  const pixels = canvasContext.getImageData(0, 0, width, height).data;
  // Frees the canvas now rather than when the browser gets round to it.
  canvas.width = 0;
  canvas.height = 0;
  const values = new Float32Array(width * height);
  for (let index = 0; index < values.length; index += 1) {
    values[index] = shape.low + (pixels[index * 4] / 255) * (shape.high - shape.low);
  }
  return { values, width, height };
}

// The distance of the ground from the middle in a direction, smoothed between
// the four nearest pixels.
function distanceToward(distances, x, y, z) {
  const across = (Math.atan2(-z, x) / (Math.PI * 2) + 0.5) * distances.width - 0.5;
  const down = (0.5 - Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI) * distances.height - 0.5;
  const left = Math.floor(across);
  const top = Math.floor(down);
  const blendAcross = across - left;
  const blendDown = down - top;

  // One pixel, wrapping round in longitude and stopping at the poles.
  function pixel(column, row) {
    const wrapped = (column + distances.width) % distances.width;
    const held = Math.max(0, Math.min(distances.height - 1, row));
    return distances.values[held * distances.width + wrapped];
  }

  const upper = pixel(left, top) * (1 - blendAcross) + pixel(left + 1, top) * blendAcross;
  const lower = pixel(left, top + 1) * (1 - blendAcross) + pixel(left + 1, top + 1) * blendAcross;
  return upper * (1 - blendDown) + lower * blendDown;
}

// The three directions of each face of a cube: outward, across and up.
const CUBE_FACES = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];

// Cuts a shape as a mesh: a cube of `cuts` x `cuts` squares a side (12 x cuts^2
// triangles) blown up into a ball and pushed to the measured distances. The
// "place" attribute is the point as seen from the shape's own middle. Without
// distances (the map failed to load) it is a made-up rock instead.
function createShapeGeometry(THREE, shape, distances, cuts) {
  let centre = [0, 0, 0];
  if (shape.centre !== undefined) {
    centre = shape.centre;
  }
  let geometry;
  let places;
  if (distances === null) {
    geometry = createRockGeometry(THREE, Math.round(shape.high * 1000), Math.max(1, Math.round(cuts * 0.7)), {});
    places = geometry.attributes.position.array.slice();
    if (shape.centre !== undefined) {
      geometry.scale(shape.high, shape.high * 0.7, shape.high);
      places = geometry.attributes.position.array.slice();
    }
    geometry.translate(centre[0], centre[1], centre[2]);
  } else {
    const positions = [];
    places = [];
    const indices = [];
    const direction = new THREE.Vector3();
    for (const face of CUBE_FACES) {
      const first = places.length / 3;
      for (let row = 0; row <= cuts; row += 1) {
        for (let column = 0; column <= cuts; column += 1) {
          // The tangent spreads the points evenly over the ball.
          const across = Math.tan((column / cuts - 0.5) * Math.PI * 0.5);
          const up = Math.tan((row / cuts - 0.5) * Math.PI * 0.5);
          direction.set(
            face[0][0] + face[1][0] * across + face[2][0] * up,
            face[0][1] + face[1][1] * across + face[2][1] * up,
            face[0][2] + face[1][2] * across + face[2][2] * up
          );
          direction.normalize();
          direction.multiplyScalar(distanceToward(distances, direction.x, direction.y, direction.z));
          places.push(direction.x, direction.y, direction.z);
          positions.push(direction.x + centre[0], direction.y + centre[1], direction.z + centre[2]);
          if (row < cuts && column < cuts) {
            const corner = first + row * (cuts + 1) + column;
            indices.push(corner, corner + 1, corner + cuts + 2, corner, corner + cuts + 2, corner + cuts + 1);
          }
        }
      }
    }
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(places), 3));
    geometry.setIndex(indices);
  }
  geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(places), 3));
  return geometry;
}

/* The material. */

// Stretches and places the rock, turns it slowly about its own axis, and hands the Sun and
// the camera to the fragment shader in the rock's own space.
const ROCK_VERTEX_GLSL = `
attribute vec3 place;
#ifdef USE_INSTANCING
attribute vec4 tumble;
attribute vec3 stretch;
#endif
uniform float time;
uniform vec3 sunDirection;
#ifdef HAS_FADE
uniform vec2 fadeReach;
#endif
varying vec3 vPlace;
varying vec3 vNormalLocal;
varying vec3 vSunLocal;
varying vec3 vViewLocal;
varying vec3 vStretch;
varying float vTone;
#ifdef HAS_BACK_LIGHT
uniform vec3 frontDirection;
uniform float sight;
varying vec3 vFrontLocal;
varying vec3 vFromEye;
#endif
vec3 turnAbout(vec3 point, vec3 axis, float angle) {
  float turn = cos(angle);
  return point * turn + cross(axis, point) * sin(angle) + axis * dot(axis, point) * (1.0 - turn);
}
void main() {
  mat4 placed = modelMatrix;
  vec3 point = position;
  vec4 spin = vec4(0.0, 1.0, 0.0, 0.0);
  vStretch = vec3(1.0);
  #ifdef USE_INSTANCING
  placed = modelMatrix * instanceMatrix;
  spin = tumble;
  point = turnAbout(position * stretch, spin.xyz, spin.w * time);
  vStretch = stretch;
  #endif
  #ifdef HAS_BACK_LIGHT
  // As the light goes the rocks shrink away, some sooner than others.
  point *= smoothstep(0.0, 1.0, sight * (3.4 - 1.6 * fract(sin(dot(placed[3].xyz, vec3(39.35, 11.14, 83.16))) * 43758.5)));
  #endif
  #ifdef HAS_FADE
  // Seen from far off the whole group is gone: its rocks shrink away together.
  point *= 1.0 - smoothstep(fadeReach.x, fadeReach.y, distance(cameraPosition, modelMatrix[3].xyz));
  #endif
  vec4 world = placed * vec4(point, 1.0);
  mat3 back = transpose(mat3(placed));
  float scaleSquared = max(dot(placed[0].xyz, placed[0].xyz), 0.0000000001);
  vSunLocal = turnAbout(back * sunDirection, spin.xyz, -spin.w * time) / sqrt(scaleSquared);
  vViewLocal = turnAbout(back * (cameraPosition - world.xyz), spin.xyz, -spin.w * time) / scaleSquared;
  #ifdef HAS_BACK_LIGHT
  vFrontLocal = turnAbout(back * frontDirection, spin.xyz, -spin.w * time) / sqrt(scaleSquared);
  vFromEye = world.xyz - cameraPosition;
  #endif
  vPlace = place;
  vNormalLocal = normal / vStretch;
  vTone = fract(sin(dot(placed[3].xyz, vec3(12.98, 78.23, 37.72))) * 43758.5);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

// Reading the shape map. A panel is read at the place of a direction; its slopes
// of the picture are given by hand, as the seam at 180 degrees would confuse
// the graphics card.
const ROCK_MAP_GLSL = `
uniform sampler2D shapeMap;
uniform float lowDistance;
uniform float highDistance;
vec2 uvOf(vec3 direction) {
  return vec2(atan(-direction.z, direction.x) * 0.15915494 + 0.5, asin(clamp(direction.y, -1.0, 1.0)) * 0.31830989 + 0.5);
}
vec2 panelUv(vec2 uv, float panel) {
  float down = clamp(1.0 - uv.y, 0.004, 0.996);
  return vec2(uv.x, 1.0 - (panel + down) / PANELS);
}
float groundDistance(vec3 direction) {
  return mix(lowDistance, highDistance, textureLod(shapeMap, panelUv(uvOf(direction), 2.0), 0.0).r);
}
float castShadow(vec3 start, vec3 level, vec3 toSun, float firstStep) {
  #if SHADOW_SAMPLES > 0
  float open = 1.0;
  float inward = -dot(start, toSun);
  float leaving = inward + sqrt(max(inward * inward + highDistance * highDistance - dot(start, start), 0.0));
  for (int index = 1; index <= SHADOW_SAMPLES; index++) {
    float share = float(index) / float(SHADOW_SAMPLES);
    float along = firstStep + share * share * leaving;
    vec3 point = start + toSun * along;
    float reach = length(point);
    float clear = reach - groundDistance(point / reach);
    open = min(open, 1.0 + clear / (0.007 + along * 0.05));
  }
  return clamp(open, 0.0, 1.0);
  #else
  return smoothstep(-0.16, 0.1, max(dot(normalize(start), toSun), dot(level, toSun)));
  #endif
}
`;

// Loose stones, for ground seen from near: cut blocks scattered in a grid of
// cells through space, so they never stretch as a picture on a ball would. The
// ground cuts through each one, which gives every size up to the largest.
//   size    cells along one unit
//   slope   gets the slope of the stones' tops and sides
//   shade   is lowered where a stone throws its shadow
//   tone    is multiplied by how light or dark each stone is
const STONES_GLSL = `
void addStones(vec3 place, vec3 level, vec3 toSun, float size, float share, float fade, inout vec3 slope, inout float shade, inout float tone) {
  vec3 point = place * size;
  vec3 corner = floor(point - 0.5);
  float climb = dot(toSun, level);
  vec3 sunward = toSun - level * climb;
  float run = max(length(sunward), 0.001);
  sunward /= run;
  float fall = max(climb, 0.04) / run;
  float standing = 0.0;
  float shaded = 0.0;
  vec3 stoneSlope = vec3(0.0);
  float stoneTone = 1.0;
  for (int index = 0; index < 8; index++) {
    vec3 cell = corner + vec3(float(index & 1), float((index >> 1) & 1), float((index >> 2) & 1));
    vec3 random = hash33(cell);
    float chance = hash13(cell + 9.1);
    if (chance > share) {
      continue;
    }
    vec3 away = point - (cell + random);
    float sunk = dot(away, level);
    float widest = 0.16 + 0.17 * random.y;
    float radius = widest * widest - sunk * sunk;
    if (radius <= 0.0004) {
      continue;
    }
    radius = sqrt(radius);
    away -= level * sunk;
    float reach = length(away);
    if (reach > 0.5) {
      continue;
    }
    vec3 first = normalize(cross(level, random - 0.5));
    vec3 second = normalize(cross(level, first) + first * (chance * 1.6 - 0.8) / max(share, 0.001));
    vec3 third = normalize(first * (0.4 + random.x) + second * (0.4 + random.z));
    vec3 sides = vec3(1.0, 1.15 + 0.5 * random.z, 1.1) / radius;
    vec3 sideways = vec3(dot(away, first), dot(away, second), dot(away, third)) * sides;
    vec3 far = abs(sideways);
    float edge = max(far.x, max(far.y, far.z));
    float height = radius * (0.35 + 0.5 * random.x);
    if (edge < 1.0) {
      if (height > standing) {
        standing = height;
        vec3 side = third * sign(sideways.z);
        if (far.x >= far.y && far.x >= far.z) {
          side = first * sign(sideways.x);
        } else if (far.y >= far.z) {
          side = second * sign(sideways.y);
        }
        vec3 lean = (random.yzx - 0.5) * 1.1;
        stoneSlope = lean - level * dot(lean, level) - side * 1.3 * smoothstep(0.62, 0.8, edge);
        stoneTone = 0.72 + 0.62 * random.z * random.z + 0.1 * chance;
      }
    } else {
      float behind = clamp(-dot(away, sunward), 0.0, min(height / fall, 0.5 - radius));
      vec3 thrown = away + sunward * behind;
      float castEdge = max(abs(dot(thrown, first)) * sides.x, max(abs(dot(thrown, second)) * sides.y, abs(dot(thrown, third)) * sides.z));
      if (castEdge < 1.0) {
        shaded = max(shaded, height - behind * fall);
      }
    }
  }
  if (shaded > standing) {
    shade *= 1.0 - 0.94 * fade;
  }
  slope += stoneSlope * fade;
  tone *= mix(1.0, stoneTone, fade);
}
`;

const ROCK_FRAGMENT_GLSL = `
uniform vec3 firstColour;
uniform vec3 secondColour;
uniform float sunStrength;
uniform float gravel;
uniform float contrast;
uniform float grain;
uniform float stones;
uniform float stoneScale;
uniform float pits;
varying vec3 vPlace;
varying vec3 vNormalLocal;
varying vec3 vSunLocal;
varying vec3 vViewLocal;
varying vec3 vStretch;
varying float vTone;
#ifdef HAS_BACK_LIGHT
uniform vec3 mainColour;
uniform vec3 frontColour;
uniform float hazeReach;
uniform float presence;
uniform float sight;
varying vec3 vFrontLocal;
varying vec3 vFromEye;
#endif
#ifdef HAS_NEIGHBOUR
uniform vec3 neighbourCentre;
uniform vec3 neighbourAxes;
float neighbourShadow(vec3 point, vec3 toSun) {
  vec3 start = (point - neighbourCentre) / neighbourAxes;
  vec3 heading = toSun / neighbourAxes;
  float along = -dot(start, heading) / dot(heading, heading);
  if (along <= 0.0) {
    return 1.0;
  }
  return smoothstep(0.94, 1.04, length(start + heading * along));
}
#endif
void main() {
  vec3 direction = normalize(vPlace);
  vec3 toSun = normalize(vSunLocal);
  vec3 toEye = normalize(vViewLocal);
  float pixel = max(length(dFdx(vPlace)), length(dFdy(vPlace)));
  vec3 ground = mix(firstColour, secondColour, smoothstep(0.3, 0.7, valueNoise(direction * 2.3 + vTone * 31.0)));
  vec3 level = normalize(vNormalLocal);
  float shadow = 1.0;
  #ifdef HAS_SHAPE_MAP
  vec2 uv = uvOf(direction);
  vec2 across = dFdx(uv);
  vec2 along = dFdy(uv);
  across.x -= floor(across.x + 0.5);
  along.x -= floor(along.x + 0.5);
  vec2 panelAcross = vec2(across.x, across.y / PANELS);
  vec2 panelAlong = vec2(along.x, along.y / PANELS);
  // Steep ground is squeezed together in the map: read it more softly there.
  float steepness = 1.0 + 2.5 * (1.0 - smoothstep(0.35, 0.8, abs(dot(normalize(vNormalLocal * vStretch), normalize(cross(dFdx(vPlace), dFdy(vPlace)))))));
  panelAcross *= steepness;
  panelAlong *= steepness;
  float eastward = textureGrad(shapeMap, panelUv(uv, 0.0), panelAcross, panelAlong).r * 2.0 - 1.00392;
  float northward = textureGrad(shapeMap, panelUv(uv, 1.0), panelAcross, panelAlong).r * 2.0 - 1.00392;
  vec3 east = vec3(direction.z, 0.0, -direction.x) / max(length(direction.xz), 0.00001);
  vec3 north = cross(direction, east);
  float outward = sqrt(max(1.0 - eastward * eastward - northward * northward, 0.01));
  level = normalize(east * eastward + north * northward + direction * outward);
  level = normalize(level / vStretch);
  // Where the ground falls away steeply the map is coarse: start further off.
  shadow = castShadow(direction * groundDistance(direction), level, normalize(toSun / vStretch), 0.014 + 0.05 * (1.0 - outward));
  // A picture drawn on a ball turns to streaks on steep ground, so it fades there.
  float light = pow(textureGrad(shapeMap, panelUv(uv, 3.0), panelAcross, panelAlong).r * 2.0, contrast);
  ground *= mix(1.0, light, smoothstep(0.3, 0.75, outward));
  #endif
  #ifdef HAS_NEIGHBOUR
  shadow *= neighbourShadow(vPlace, toSun);
  #endif
  vec3 slope = vec3(0.0);
  float size = 46.0;
  for (int octave = 0; octave < FINE_OCTAVES; octave++) {
    float fade = 1.0 - smoothstep(0.2, 0.6, pixel * size);
    if (fade <= 0.0) {
      break;
    }
    slope += noiseSlope(vPlace * size + float(octave) * 7.7).yzw * fade;
    size *= 2.13;
  }
  #if FINE_OCTAVES > 0
  float speck = valueNoise(vPlace * 95.0 + 3.0) + valueNoise(vPlace * 41.0) - 1.0;
  ground *= 1.0 + speck * grain * (1.0 - smoothstep(0.2, 0.7, pixel * 95.0));
  #endif
  slope *= gravel;
  #ifdef HAS_PITS
  float pitSize = 5.0;
  for (int layer = 0; layer < STONE_LAYERS; layer++) {
    float fade = 1.0 - smoothstep(0.12, 0.35, pixel * pitSize);
    if (fade > 0.0) {
      slope += craterSlope(vPlace * pitSize + float(layer) * 5.3, 0.6).xyz * pits * fade;
    }
    pitSize *= 2.4;
  }
  #endif
  #ifdef HAS_STONES
  if (stones > 0.0) {
    float stoneSize = stoneScale;
    float tone = 1.0;
    // At the very edge the blocks are too squeezed together to tell apart.
    float seenFromAbove = smoothstep(0.1, 0.5, dot(level, toEye));
    // Loose stones lie thicker in some places than in others.
    float share = stones * smoothstep(0.12, 0.55, valueNoise(vPlace * 3.1 + 11.0));
    for (int layer = 0; layer < STONE_LAYERS; layer++) {
      float fade = (1.0 - smoothstep(0.16, 0.4, pixel * stoneSize)) * seenFromAbove;
      if (fade > 0.0) {
        addStones(vPlace + float(layer) * 3.7, level, toSun, stoneSize, share, fade, slope, shadow, tone);
      }
      stoneSize *= 2.3;
      share = min(share * 1.25, stones);
    }
    ground *= tone;
  }
  #endif
  vec3 normal = normalize(level - (slope - level * dot(slope, level)));
  float toward = max(dot(normal, toSun), 0.0) * shadow;
  float facing = max(dot(normal, toEye), 0.04);
  float degrees = acos(clamp(dot(toSun, toEye), -1.0, 1.0)) * 57.29578;
  float dusty = clamp(1.0 + degrees * (-0.019 + degrees * (0.000242 - degrees * 0.00000146)), 0.0, 1.0);
  float bright = mix(toward, 2.0 * toward / (toward + facing), dusty);
  vec3 color = ground * (0.86 + 0.28 * vTone) * bright * sunStrength;
  #ifdef HAS_BACK_LIGHT
  // A wide glow behind the rocks also reaches a little past the edge of the
  // shade, and dust at the very rim passes some of it on toward the eye.
  float around = max(dot(normal, toSun) + 0.35, 0.0) * smoothstep(-0.35, 0.3, dot(level, toSun)) * 0.16;
  float rim = pow(1.0 - clamp(dot(level, toEye), 0.0, 1.0), 4.0) * smoothstep(-0.2, 0.5, dot(level, toSun)) * 0.35;
  color = ground * (0.86 + 0.28 * vTone) * (bright + around + rim) * sunStrength * mainColour * sight;
  color += ground * max(dot(normal, normalize(vFrontLocal)), 0.0) * frontColour;
  float away = length(vFromEye);
  vec3 haze = reefGlow(vFromEye / away) * mix(vec3(0.55, 0.3, 1.0), vec3(1.0), presence) * presence;
  color = mix(color, haze / (1.0 + 3.0 * haze.b), presence * (1.0 - exp(-away * away / (hazeReach * hazeReach))));
  #endif
  gl_FragColor = vec4(destinyGrade(color), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The material of one shape. `texture` is its map or null. `config`:
//   colour, secondColour  the ground colours that broad patches blend between
//   sunStrength           as in surface.js
//   backLight             for a place lit from behind by a glow in its sky (the
//                         Reef), whose direction then stands in for the Sun's:
//                         { inputs, glsl }, the shader inputs HAS_BACK_LIGHT reads
//                         above and the function reefGlow(direction) that far
//                         rocks fade into
//   fadeReach             for rocks that belong to one stop alone: [from, to], the
//                         distances from the camera to the middle of the group, in
//                         the scene's units, between which they shrink away to nothing
function createShapeMaterial(context, shape, texture, config) {
  const THREE = context.THREE;
  const uniforms = {
    time: context.shared.time,
    sunDirection: context.shared.sunDirection,
    firstColour: { value: new THREE.Color(config.colour) },
    secondColour: { value: new THREE.Color(config.secondColour) },
    sunStrength: { value: config.sunStrength },
    gravel: { value: shape.gravel },
    contrast: { value: shape.contrast },
    grain: { value: shape.grain },
    stones: { value: shape.stones },
    stoneScale: { value: shape.stoneScale },
    pits: { value: shape.pits },
    lowDistance: { value: shape.low },
    highDistance: { value: shape.high },
  };
  const defines = {
    OCTAVES: context.quality.octaves,
    FINE_OCTAVES: Math.min(context.quality.fineOctaves, 3),
    SHADOW_SAMPLES: SHADOW_SAMPLES[context.quality.quality],
    STONE_LAYERS: STONE_LAYERS[context.quality.quality],
    PANELS: shape.panels.toFixed(1),
  };
  const pieces = [NOISE_GLSL, GRADE_GLSL];
  addGrade(context, uniforms, defines);
  if (texture !== null) {
    defines.HAS_SHAPE_MAP = 1;
    uniforms.shapeMap = { value: texture };
    pieces.push(ROCK_MAP_GLSL);
  }
  if (shape.neighbour !== undefined) {
    // The neighbour as seen from this shape's own middle.
    defines.HAS_NEIGHBOUR = 1;
    const centre = new THREE.Vector3().fromArray(shape.neighbour.centre).sub(new THREE.Vector3().fromArray(shape.centre));
    uniforms.neighbourCentre = { value: centre };
    uniforms.neighbourAxes = { value: new THREE.Vector3().fromArray(shape.neighbour.axes) };
  }
  if (shape.stones > 0 && STONE_LAYERS[context.quality.quality] > 0) {
    defines.HAS_STONES = 1;
    pieces.push(STONES_GLSL);
  }
  if (shape.pits > 0) {
    defines.HAS_PITS = 1;
  }
  if (config.fadeReach !== undefined) {
    defines.HAS_FADE = 1;
    uniforms.fadeReach = { value: new THREE.Vector2().fromArray(config.fadeReach) };
  }
  if (config.backLight !== undefined) {
    defines.HAS_BACK_LIGHT = 1;
    Object.assign(uniforms, config.backLight.inputs);
    pieces.push(config.backLight.glsl);
  }
  pieces.push(ROCK_FRAGMENT_GLSL);
  return new THREE.ShaderMaterial({ uniforms, defines, vertexShader: ROCK_VERTEX_GLSL, fragmentShader: pieces.join("\n") });
}

/* Putting them in the scene. */

// Loads a shape and gets it ready to use. Resolves with { shape, texture,
// distances, material }. `config` holds the settings of createShapeMaterial.
async function loadShape(context, name, config) {
  const shape = SHAPES[name];
  const fileName = shapeFile(name, context.quality);
  const loader = context.options.mapLoader;
  // Several worlds share a shape, but its picture is open only once, so the distances
  // are kept until the last of them is built.
  const texture = await loadMap(context, fileName, false, {
    whileOpen(picture) {
      loader.keepTable(fileName, readDistances(shape, picture));
    },
  });
  let distances = null;
  if (texture !== null && loader.tableOf(fileName) !== undefined) {
    distances = loader.tableOf(fileName);
  }
  return { shape, texture, distances, material: createShapeMaterial(context, shape, texture, config) };
}

// A scatter of shaped rocks. `config`:
//   kinds   { name: { shapes, colour, secondColour, sunStrength } }: what rocks
//           there are. `shapes` lists the names of SHAPES that make one up
//   rocks   the list of rocks, each { kind, position, size, turn, tumble, cuts }:
//           place in the group's own units, average radius, a Quaternion, [x, y,
//           z, radians a second] and how finely it is cut. `stretch`, if given,
//           is how much longer it is along its own x, y and z than measured
//   backLight, fadeReach  as in createShapeMaterial, for all of them, or left out
// Rocks of one kind and one fineness share a draw call for each shape.
export async function createShapedRocks(context, config) {
  const THREE = context.THREE;
  const group = new THREE.Group();
  const placement = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const loading = [];
  for (const kindName of Object.keys(config.kinds)) {
    const kind = config.kinds[kindName];
    for (const shapeName of kind.shapes) {
      loading.push(
        loadShape(context, shapeName, Object.assign({ backLight: config.backLight, fadeReach: config.fadeReach }, kind)).then((loaded) => {
          return { kindName, loaded };
        })
      );
    }
  }
  for (const entry of await Promise.all(loading)) {
    const batches = new Map();
    for (const rock of config.rocks) {
      if (rock.kind !== entry.kindName) {
        continue;
      }
      if (!batches.has(rock.cuts)) {
        batches.set(rock.cuts, []);
      }
      batches.get(rock.cuts).push(rock);
    }
    for (const [cuts, members] of batches) {
      const geometry = createShapeGeometry(THREE, entry.loaded.shape, entry.loaded.distances, cuts);
      const mesh = new THREE.InstancedMesh(geometry, entry.loaded.material, members.length);
      const tumbles = new Float32Array(members.length * 4);
      const stretches = new Float32Array(members.length * 3).fill(1);
      members.forEach((rock, index) => {
        scale.setScalar(rock.size);
        placement.compose(rock.position, rock.turn, scale);
        mesh.setMatrixAt(index, placement);
        tumbles.set(rock.tumble, index * 4);
        if (rock.stretch !== undefined) {
          stretches.set(rock.stretch, index * 3);
        }
      });
      geometry.setAttribute("tumble", new THREE.InstancedBufferAttribute(tumbles, 4));
      geometry.setAttribute("stretch", new THREE.InstancedBufferAttribute(stretches, 3));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
  }
  return group;
}

// Scatters rocks at random for createShapedRocks, none of them touching another
// or one already in `config.placed`. `config`:
//   seed, count      which arrangement, and how many
//   kinds            the kinds to pick from, in turn
//   placed           rocks set by hand, which come back first in the list
//   smallest, largest  sizes; small ones are far more common, as in nature
//   place(random)    gives a position as [x, y, z]
//   cutsFor(size)    how finely a rock of a size is cut
//   speckKind, speckSize   the kind of every rock below a size, too small to
//                    show its shape, so that they share a draw call (optional)
//   variety          how much longer or shorter than measured a rock may be
//                    along each axis, 0 to 0.4, so that copies differ (0: not at all)
export function scatterRocks(THREE, config) {
  const random = seededRandom(config.seed);
  const stretchRandom = seededRandom(config.seed + 1000);
  const rocks = config.placed.slice();

  // How much a rock is stretched along each of its axes.
  function pickStretch() {
    if (config.variety === undefined) {
      return [1, 1, 1];
    }
    return [0, 1, 2].map(() => {
      return 1 + (stretchRandom() * 2 - 1) * config.variety;
    });
  }

  // The kind of a rock: the next in turn, or the one that all specks share.
  function pickKind(index, size) {
    if (config.speckKind !== undefined && size < config.speckSize) {
      return config.speckKind;
    }
    return config.kinds[index % config.kinds.length];
  }

  // Whether a rock at `position` would touch one that is there.
  function isTouching(position, size) {
    for (const other of rocks) {
      if (other.position.distanceTo(position) < (other.size + size) * 2.2) {
        return true;
      }
    }
    return false;
  }

  for (let index = 0; index < config.count; index += 1) {
    const size = Math.min(config.largest, config.smallest / Math.pow(1 - random() * 0.9995, 0.62));
    const position = new THREE.Vector3().fromArray(config.place(random));
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6.3, random() * 6.3, random() * 6.3));
    const axis = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    const speed = (0.01 + 0.05 * random()) * (1 - 0.6 * (size / config.largest));
    if (!isTouching(position, size)) {
      rocks.push({
        kind: pickKind(index, size),
        position,
        size,
        turn,
        tumble: [axis.x, axis.y, axis.z, speed],
        stretch: pickStretch(),
        cuts: config.cutsFor(size),
      });
    }
  }
  return rocks;
}

// Kepler, the last stop, as Destiny 2 shows it: a dark green world of marbled
// rock and cloud with frost in the north and a brown-red side, a pink-violet
// line of air along its upper edge, and thin threads of pale teal light that loop
// close round it and stream away behind it. There is no real photograph of
// it, so its map is made from Bungie's own pictures (see
// images/destinillion/space/credits-kepler.md).

import { NOISE_GLSL, seededRandom } from "./noise.js";
import { addSurface, createSurfaceMaterial } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";

// The ship rests a little above Kepler, so the axis leans away from it to turn
// the side Bungie's picture shows straight to the camera.
const KEPLER_LOOK = {
  sun: [0.8, 0.3, 0.5],
  light: { sunStrength: 2.5, wrap: 0.2 },
  faceLongitude: 0,
  roll: 0,
  inclination: -20,
  // It stands still: this is the side Bungie's picture shows, and the threads and
  // the light they throw on the ground are placed over it.
  spin: 0,
};

// The journey turns a world's front half way between the stops that show it, here
// Kepler and the heliopause. This turn (radians) brings it back to the ship at
// Kepler, the only place it is seen from close by.
const TURN_TO_SHIP = -0.76;
// How far the camera at Kepler stands above the world's middle (radians). The
// knot, the loops and the streams below are placed as seen from there: x to the
// right, y up, z toward the camera, in radii of the world.
const CAMERA_HEIGHT = 0.37;

// Kepler's thin air: a fine, faintly violet line on the sunlit edge. Thin enough to leave the dark green ground its own colour.
const KEPLER_AIR = {
  top: 0.0145,
  gas: [2.2, 1.5, 2.3],
  gasHeight: 0.0018,
  gasLoss: [0.2, 1.5, 0.2],
  haze: [0.8, 0.7, 0.8],
  hazeHeight: 0.0011,
  hazeLoss: [0.5, 0.5, 0.5],
  hazeForward: 0.55,
  skylight: 0.08,
  brightness: 1.4,
};

// Where the threads meet and shine down on the ground: the bright knot on the
// upper left in Bungie's picture, just above the surface (see CAMERA_HEIGHT).
const KNOT = [-0.785, 0.61, 0.36];

// The bright places where loops cross: the knot, and a weaker one on the right.
// `heading` is the way the glow is drawn out, `size` its reach in radii.
const FLARES = [
  { place: KNOT, heading: [0.55, 0.78, 0], size: 0.15, strength: 1.5 },
  { place: [1.005, -0.29, 0.1], heading: [0.27, 0.96, 0], size: 0.1, strength: 0.8 },
];

// The colour of the loops and of the light they throw on the night side, and the
// deeper teal of the streams.
const THREAD_COLOUR = 0x96d8c6;
const STREAM_COLOUR = 0x3fc9b4;

// The pink-violet light along the upper edge of the disc.
const RIM_COLOUR = 0xe29fdc;

// How finely the threads are drawn at each quality level: `steps` along one
// loop, `strands` side by side in it.
const THREAD_LEVELS = {
  ultra: { steps: 300, strands: 3 },
  high: { steps: 220, strands: 3 },
  medium: { steps: 140, strands: 2 },
  low: { steps: 90, strands: 2 },
};

// The loops, read off Bungie's picture: one across the face, one down its left
// side and one round the edge. All three pass through the knot. Each is a ring round the
// world:
//   axis      which way the ring's own axis points
//   radius    its size in radii of the world, `stretch` how oval it is
//   offset    how far its middle lies from the world's
//   width     half the width of the bundle of strands
//   strength  how bright it is
const LOOPS = [
  { axis: [0.24, 0.62, -0.62], radius: 1.055, stretch: 1.0, offset: [0, 0, 0], width: 0.05, strength: 0.9 },
  { axis: [0.533, 0.297, 0.79], radius: 1.055, stretch: 1.0, offset: [0, 0, 0], width: 0.045, strength: 0.75 },
  { axis: [0.25, -0.1, 0.85], radius: 1.06, stretch: 1.02, offset: [0, 0.02, 0], width: 0.05, strength: 0.75 },
];

// The streams of the trailer: they leave the world's edge and run off behind it,
// never toward the ship's path. `from` is where they start and `toward` where
// they head, in radii; `bow` bends them on the way.
const STREAMS = [
  { from: [-0.72, 0.52, -0.4], toward: [-4.9, 2.1, -2.2], bow: [0.2, 0.4, 0], width: 0.3, strength: 1.05 },
  { from: [-0.62, -0.6, -0.4], toward: [-3.5, -2.5, -2.2], bow: [-0.2, 0.25, 0], width: 0.18, strength: 0.75 },
  { from: [0.5, 0.72, -0.5], toward: [1.7, 3.6, -2.4], bow: [-0.2, 0.2, 0], width: 0.15, strength: 0.7 },
  { from: [0.8, 0.02, -0.4], toward: [4.2, 1.9, -2.4], bow: [0.1, -0.3, 0], width: 0.18, strength: 0.75 },
];

// The map files of Kepler at a level: colour and relief.
function keplerFiles(level) {
  return {
    colour: sizedMap("kepler-colour", level),
    normal: sizedMap("kepler-normal", level),
  };
}

const KEPLER_DECLARATIONS = `
uniform sampler2D colourMap;
uniform float hasColourMap;
uniform sampler2D reliefMap;
uniform float hasReliefMap;
uniform vec3 threadColour;
uniform vec3 knot;
uniform vec3 upward;
uniform vec3 rimColour;
`;

// The ground: the map, sharpened close up with grain that follows its light and
// dark. The night side is not black: the threads light it, as in Bungie's
// pictures, while by day the Sun outshines them. Their light is strongest under the bright
// knot and falls off with distance; the rest is a dim even glow from the whole net.
const KEPLER_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  albedo = readMap(colourMap, hasColourMap, vec3(0.02, 0.05, 0.035), vec3(0.1, 0.17, 0.12));
  addRelief(reliefMap, hasReliefMap, 0.27);
  addFineRelief(70.0, 0.03);
  gShadow = mix(0.35, 1.0, reliefShadow(reliefMap, hasReliefMap, 0.012));
  #if FINE_OCTAVES > 0
  float grain = fbm(gPoint * 95.0 + 4.0 * gNormal);
  float fade = 1.0 - smoothstep(0.004, 0.016, gPixel);
  albedo *= 1.0 + (grain - 0.5) * 0.5 * fade;
  #endif
  vec3 toKnot = knot - gPoint;
  float reach = dot(toKnot, toKnot);
  float below = max(dot(gNormal, toKnot) / sqrt(reach) + 0.12, 0.0);
  float glow = 0.16 * below / (reach + 0.02);
  float net = 0.78 * (0.5 + 0.5 * dot(gNormal, normalize(knot + 1.2 * gView)));
  emissive = albedo * mix(threadColour, vec3(0.75), 0.4) * (glow + net) * (1.0 - 0.75 * gDay);
}
`;

// The pink-violet light along the upper edge in Bungie's picture. It is laid on the
// rim alone, strongest at the top, and leaves the middle of the disc as it is.
const KEPLER_FINISH = `
void finish(inout vec3 color, vec3 sunlight) {
  float rim = pow(1.0 - clamp(dot(gLevel, gView), 0.0, 1.0), 5.0);
  color += rimColour * rim * smoothstep(0.0, 1.0, dot(gLevel, upward)) * 0.75;
}
`;

// What a ribbon can be, as numbers for the shader.
const RIBBON_KINDS = { stream: 0, loop: 1, flare: 2 };

// One bundle of strands along a curve: a flat ribbon that the shader keeps
// turned to the camera. `points` are its places, `strength` its brightness and
// `kind` one of RIBBON_KINDS; a loop runs back into its own start. Adds to `lists`.
function addRibbon(lists, points, width, strength, seed, kind) {
  const first = lists.places.length / 3;
  const count = points.length;
  for (let index = 0; index < count; index += 1) {
    const before = points[Math.max(index - 1, 0)];
    const after = points[Math.min(index + 1, count - 1)];
    const heading = after.clone().sub(before);
    if (kind === RIBBON_KINDS.loop && (index === 0 || index === count - 1)) {
      heading.copy(points[1]).sub(points[count - 2]);
    }
    heading.normalize();
    for (const side of [-1, 1]) {
      lists.places.push(points[index].x, points[index].y, points[index].z);
      lists.headings.push(heading.x, heading.y, heading.z);
      lists.ribbons.push(index / (count - 1), side, width, seed);
      lists.lights.push(strength, kind);
    }
    if (index > 0) {
      const corner = first + index * 2;
      lists.corners.push(corner - 2, corner - 1, corner, corner, corner - 1, corner + 1);
    }
  }
}

// The points of one loop, slightly uneven so that it does not look drawn with
// a compass.
function loopPoints(THREE, loop, steps, random) {
  const axis = new THREE.Vector3().fromArray(loop.axis).normalize();
  const across = new THREE.Vector3(0, 0, 1).cross(axis);
  if (across.lengthSq() < 0.01) {
    across.set(1, 0, 0);
  }
  across.normalize();
  const along = new THREE.Vector3().crossVectors(axis, across);
  const offset = new THREE.Vector3().fromArray(loop.offset);
  const firstPhase = random() * Math.PI * 2;
  const secondPhase = random() * Math.PI * 2;
  const points = [];
  for (let index = 0; index <= steps; index += 1) {
    const angle = (index / steps) * Math.PI * 2;
    const waver = 0.006 * Math.sin(angle * 3 + firstPhase) + 0.004 * Math.sin(angle * 5 + secondPhase);
    const rise = 0.025 * Math.sin(angle * 2 + secondPhase) + 0.01 * Math.sin(angle * 5 + firstPhase);
    const point = offset.clone();
    point.addScaledVector(across, Math.cos(angle) * loop.radius * loop.stretch);
    point.addScaledVector(along, Math.sin(angle) * loop.radius);
    point.addScaledVector(axis, rise);
    point.multiplyScalar(1 + waver);
    points.push(point);
  }
  return points;
}

// The points of one stream: a bent line that starts at the world's edge.
function streamPoints(THREE, stream, steps) {
  const from = new THREE.Vector3().fromArray(stream.from);
  const toward = new THREE.Vector3().fromArray(stream.toward);
  const middle = from.clone().add(toward).multiplyScalar(0.5).add(new THREE.Vector3().fromArray(stream.bow));
  const points = [];
  for (let index = 0; index <= steps; index += 1) {
    const share = index / steps;
    const point = from.clone().multiplyScalar((1 - share) * (1 - share));
    point.addScaledVector(middle, 2 * share * (1 - share));
    point.addScaledVector(toward, share * share);
    points.push(point);
  }
  return points;
}

// The points of one flare: a short straight line through its middle.
function flarePoints(THREE, flare) {
  const heading = new THREE.Vector3().fromArray(flare.heading).normalize();
  const points = [];
  for (const share of [-1, 0, 1]) {
    points.push(new THREE.Vector3().fromArray(flare.place).addScaledVector(heading, share * flare.size * 1.6));
  }
  return points;
}

// Widens each ribbon square to the line of sight. vFront says whether a place
// lies before (positive) or behind the world's edge as the camera sees it, and
// vMeeting how close it is to the knot, where the loops draw together. vOffset over vSpan
// is the place across the ribbon: worked out per pixel, as a ribbon that widens would
// otherwise bend at the seam of its two triangles.
const THREAD_VERTEX_GLSL = `
attribute vec3 heading;
attribute vec4 ribbon;
attribute vec2 light;
varying vec4 vRibbon;
varying vec2 vLight;
varying float vFront;
varying float vTurned;
varying float vMeeting;
varying float vOffset;
varying float vSpan;
uniform vec3 knot;
void main() {
  vRibbon = ribbon;
  vLight = light;
  vec3 middle = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 along = normalize(mat3(modelMatrix) * heading);
  vec3 toEye = normalize(cameraPosition - middle);
  vec3 across = cross(along, toEye);
  vTurned = length(across);
  float scale = length(modelMatrix[0].xyz);
  float share = ribbon.x;
  float gap = distance(position, knot);
  vMeeting = exp(-gap * gap * 14.0);
  float swell = 1.0;
  if (light.y < 0.5) {
    swell = 0.3 + 1.3 * share;
  } else if (light.y < 1.5) {
    float turn = share * 6.2831853;
    swell = (0.75 + 0.35 * sin(turn * 2.0 + ribbon.w) + 0.25 * sin(turn * 3.0 + ribbon.w * 2.0)) * (1.0 - 0.75 * vMeeting);
  }
  vSpan = ribbon.z * swell * scale;
  vOffset = ribbon.y * vSpan;
  vec3 place = middle + across / max(vTurned, 0.001) * vOffset;
  vec3 eye = (cameraPosition - modelMatrix[3].xyz) / scale;
  vFront = dot((middle - modelMatrix[3].xyz) / scale, eye) - 1.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
}
`;

// The strands: hair-thin lines that weave across the ribbon and brighten and
// fade along it, so no loop is ever an even tube. Where one is thinner than a
// pixel it is drawn a pixel wide and dimmer, and from far off all of them fade.
// Drawn twice (SIDE_SEEN 0 and 1): what lies behind the world first, so that its air
// passes over it, then the rest.
const THREAD_FRAGMENT_GLSL = `
uniform float time;
uniform vec3 threadColour;
uniform vec3 streamColour;
varying vec4 vRibbon;
varying vec2 vLight;
varying float vFront;
varying float vTurned;
varying float vMeeting;
varying float vOffset;
varying float vSpan;
${NOISE_GLSL}
float wander(float along, float number) {
  float angle = along * 6.2831853;
  return valueNoise(vec3(cos(angle) * 1.6 + number * 3.1, sin(angle) * 1.6 + vRibbon.w, time * 0.012 + number));
}
float patches(float along, float number) {
  float angle = along * 6.2831853;
  if (vLight.y > 0.5) {
    return valueNoise(vec3(cos(angle) * 2.4 + number * 0.6, sin(angle) * 2.4 + vRibbon.w * 2.0, 40.0 + number * 0.9 + time * 0.02));
  }
  return valueNoise(vec3(along * 7.0 - time * 0.05, vRibbon.w * 2.0 + number * 1.7, 40.0));
}
// A stream: many fine bright streaks that run along it with dark between them. Toward its end
// fewer and fewer of them are left. Streaks too fine for the pixels turn into their
// even middle.
float streaks(float along, float across, float pixel) {
  float bend = (valueNoise(vec3(along * 3.0, vRibbon.w, 8.0)) - 0.5) * 0.6;
  bend += 0.25 * sin(along * 7.0 + vRibbon.w) * along;
  float place = across * (1.0 + 0.35 * sin(along * 5.0 + vRibbon.w * 2.0)) + bend * (1.0 - abs(across));
  float needed = 0.42 + 0.26 * along;
  float total = 0.0;
  float size = 5.0;
  float share = 0.5;
  for (int index = 0; index < 4; index++) {
    float streak = valueNoise(vec3(place * size + vRibbon.w, along * 2.6 - time * 0.03, size));
    streak = mix(0.1 * (1.0 - 0.7 * along), smoothstep(needed, 0.95, streak), 1.0 - smoothstep(0.2, 0.7, pixel * size));
    total += streak * share * 2.0;
    size *= 2.1;
    share *= 0.92;
  }
  // Dark gaps between the bundles, so that it is never one even band.
  total *= 0.25 + 1.2 * smoothstep(0.32, 0.68, valueNoise(vec3(place * 9.0 + vRibbon.w, along * 2.0, 60.0)));
  float narrow = 3.0 + 5.0 * along * along;
  return total * exp(-across * across * narrow) * (0.45 + 0.8 * patches(along, 1.0));
}
void main() {
  #if SIDE_SEEN == 1
  if (vFront < 0.0) {
    discard;
  }
  #else
  if (vFront >= 0.0) {
    discard;
  }
  #endif
  float across = vOffset / vSpan;
  float pixel = max(fwidth(across), 0.0001);
  float light = 0.0;
  if (vLight.y > 1.5) {
    // A flare: a small bright middle in a soft glow.
    float reach = length(vec2((vRibbon.x - 0.5) * 2.0, across));
    light = 0.9 * exp(-reach * reach * 80.0) + 0.36 * exp(-reach * reach * 9.0);
    light *= 1.0 - smoothstep(0.7, 1.0, reach);
  } else if (vLight.y > 0.5) {
    float halo = 0.0;
    for (int index = 0; index < STRANDS; index++) {
      float number = float(index);
      float middle = (wander(vRibbon.x, number) - 0.5) * 1.7;
      float random = hash13(vec3(number, vRibbon.w, 2.0));
      float thin = 0.02 + 0.09 * random * random;
      float shown = max(thin, pixel * 0.8);
      float away = (across - middle) / shown;
      float bright = 0.12 + smoothstep(0.35, 0.85, patches(vRibbon.x, number));
      light += exp(-away * away) * min(thin / shown * 1.5, 1.0) * bright * (0.4 + 0.9 * random);
      halo += exp(-(across - middle) * (across - middle) * 14.0) * bright * bright;
    }
    light = (light * 1.3 + halo * 0.4 / float(STRANDS)) * (1.0 + 1.2 * vMeeting);
  } else {
    light = streaks(vRibbon.x, across, pixel) * smoothstep(0.0, 0.05, vRibbon.x) * pow(max(1.0 - vRibbon.x, 0.0), 0.9);
  }
  light *= 1.0 - 0.8 * smoothstep(0.12, 0.6, pixel);
  light *= (1.0 - smoothstep(0.75, 1.0, abs(across))) * vLight.x * smoothstep(0.02, 0.3, vTurned);
  vec3 ownColour = mix(streamColour, threadColour, step(0.5, vLight.y));
  vec3 color = mix(ownColour, vec3(0.8, 0.95, 0.9), clamp(light * 0.7 - 0.25 * (1.0 - step(0.5, vLight.y)), 0.0, 0.6)) * light * 0.54;
  gl_FragColor = vec4(min(color, vec3(0.9)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Adds the loops, streams and flares to `parent`: one shape, drawn in two goes.
function addThreads(context, parent) {
  const THREE = context.THREE;
  const level = THREAD_LEVELS[context.quality.quality];
  const random = seededRandom(17);
  const lists = { places: [], headings: [], ribbons: [], lights: [], corners: [] };
  for (const loop of LOOPS) {
    addRibbon(lists, loopPoints(THREE, loop, level.steps, random), loop.width, loop.strength, random() * 50, RIBBON_KINDS.loop);
  }
  for (const stream of STREAMS) {
    addRibbon(lists, streamPoints(THREE, stream, Math.round(level.steps / 2)), stream.width, stream.strength, random() * 50, RIBBON_KINDS.stream);
  }
  for (const flare of FLARES) {
    addRibbon(lists, flarePoints(THREE, flare), flare.size, flare.strength, 0, RIBBON_KINDS.flare);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(lists.places), 3));
  geometry.setAttribute("heading", new THREE.BufferAttribute(new Float32Array(lists.headings), 3));
  geometry.setAttribute("ribbon", new THREE.BufferAttribute(new Float32Array(lists.ribbons), 4));
  geometry.setAttribute("light", new THREE.BufferAttribute(new Float32Array(lists.lights), 2));
  geometry.setIndex(lists.corners);
  for (const side of [0, 1]) {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: context.shared.time,
        threadColour: { value: new THREE.Color(THREAD_COLOUR) },
        streamColour: { value: new THREE.Color(STREAM_COLOUR) },
        knot: { value: new THREE.Vector3().fromArray(KNOT) },
      },
      defines: { OCTAVES: context.quality.octaves, STRANDS: level.strands, SIDE_SEEN: side },
      vertexShader: THREAD_VERTEX_GLSL,
      fragmentShader: THREAD_FRAGMENT_GLSL,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const threads = new THREE.Mesh(geometry, material);
    // Behind the world (order 0) and its air, or in front of them.
    threads.renderOrder = side * 2 - 1;
    parent.add(threads);
  }
}

// Builds Kepler: the world with its air, and the threads of light round it.
async function buildKepler(context) {
  const THREE = context.THREE;
  const files = keplerFiles(context.quality);
  const maps = await Promise.all([loadMap(context, files.colour, true), loadMap(context, files.normal, false)]);
  // Directions given as the ship sees them, turned into the world's own space.
  const facing = new THREE.Group();
  facing.rotation.y = TURN_TO_SHIP;
  context.group.add(facing);
  facing.add(context.tilt);
  context.group.updateMatrixWorld(true);
  const turned = context.orient.quaternion.clone().premultiply(context.tilt.quaternion).invert();
  const seen = new THREE.Group();
  seen.rotation.x = -CAMERA_HEIGHT;
  facing.add(seen);
  const knot = new THREE.Vector3().fromArray(KNOT).applyQuaternion(seen.quaternion).applyQuaternion(turned);
  const upward = new THREE.Vector3(0, 1, 0).applyQuaternion(turned);
  const material = createSurfaceMaterial(context, {
    uniforms: Object.assign(
      {
        threadColour: { value: new THREE.Color(THREAD_COLOUR) },
        rimColour: { value: new THREE.Color(RIM_COLOUR) },
        knot: { value: knot },
        upward: { value: upward },
      },
      mapInputs("colourMap", maps[0]),
      mapInputs("reliefMap", maps[1])
    ),
    declarations: KEPLER_DECLARATIONS,
    surface: KEPLER_SURFACE,
    finish: KEPLER_FINISH,
    air: KEPLER_AIR,
  });
  addSurface(context, material);
  addThreads(context, seen);
}

export const WORLDS = {
  kepler: {
    look: KEPLER_LOOK,
    maps(level) {
      const files = keplerFiles(level);
      return [files.colour, files.normal];
    },
    build: buildKepler,
  },
};

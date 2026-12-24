// Saturn with its rings, and its moon Titan. The rings are drawn from what the
// Cassini spacecraft measured: the brightness of their lit and unlit faces and how
// much starlight comes through them at every distance from the planet. The Saturn of
// the flight is the "dreadnaught" world: the ship of dreadnaught-ship.js has torn a
// round hole in its rings. The Leviathan stop is in leviathan-ship.js.

import { addSurface, createSurfaceMaterial } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";
import { NOISE_GLSL } from "./noise.js";
import { GRADE_GLSL, addGrade, edgeInputs } from "./destiny-grades.js";
import { LEVIATHAN_WORLD } from "./leviathan-ship.js";
import { TEAR, addDreadnaught, dreadnaughtFiles } from "./dreadnaught-ship.js";

// The rings' inner and outer edge in Saturn radii: where the ring strips' left
// and right ends lie (74,000 and 141,000 km from Saturn's middle).
const RING_INNER = 1.2278;
const RING_OUTER = 2.3396;

// How much shorter Saturn is from pole to pole.
const SATURN_FLATTEN = 0.098;

const SATURN_LOOK = {
  sun: [0.5, 0.45, 0.7],
  light: { sunStrength: 1.2, shading: "gas", minnaert: 1.25, wrap: 0.05 },
  faceLongitude: 0,
  roll: 18,
  inclination: 30,
  spin: 0.004,
};

const DREADNAUGHT_LOOK = Object.assign({}, SATURN_LOOK, { roll: 14, inclination: 26 });

const TITAN_LOOK = {
  sun: [0.1, 0.55, 0.65],
  light: { sunStrength: 1.18, fillColour: 0xffe2b0, fillStrength: 0.005 },
  faceLongitude: 0,
  roll: 0,
  inclination: 8,
  spin: 0,
};

// Titan's radius below is 1 where its orange smog looks solid. Its haze reaches
// this far.
const TITAN_HAZE_TOP = 1.17;

// Saturn's map files at a level. The ring strips are only 4 pixels high.
function saturnFiles(level) {
  return {
    colour: sizedMap("saturn-colour", level),
    lit: sizedMap("saturn-rings-lit", level),
    dark: sizedMap("saturn-rings-dark", level),
    opacity: sizedMap("saturn-rings-opacity", level),
  };
}

// The vertex shader of the rings and of Titan: hands on the place, the camera
// and the Sun in the mesh's own space.
const LOCAL_VERTEX_GLSL = `
uniform vec3 sunDirection;
uniform vec3 fillDirection;
varying vec3 vLocal;
varying vec3 vCamera;
varying vec3 vSun;
varying vec3 vFill;
void main() {
  vLocal = position;
  mat3 toLocal = transpose(mat3(modelMatrix));
  float scaleSquared = dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
  vCamera = toLocal * (cameraPosition - modelMatrix[3].xyz) / scaleSquared;
  vSun = normalize(toLocal * sunDirection);
  vFill = normalize(toLocal * fillDirection);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// How the rings are lit. The opacity strip holds the share of light stopped by
// a ring looked at from straight above; along a slanting line it is raised to
// 1 / sine, as a star seen through the rings at that slant would dim.
//   - The lit face takes the brightness Cassini saw on it, a touch warmer so
//     that it matches the globe, and a little dimmer when the Sun is low over
//     the rings.
//   - The unlit face takes the brightness Cassini saw there: dense rings go
//     dark, thin ones glow.
//   - Looking toward the Sun, thin rings brighten, as fine dust does.
//   - The globe's shadow is the shadow of a squashed ball.
//   - Close up, ringlets finer than the strip appear.
// With HAS_TEAR the Dreadnaught's hole is cut out (see TEAR in dreadnaught-ship.js):
//   - its edge is uneven, and round it lies a wide collar of churned dust, which
//     closes the hole where it reaches past the rings' outer edge
//   - the dust stands in long waves that wind round the hole; the crest nearest to
//     the hole catches the light, and the trough behind it is dark
//   - clumps of dark ice are strewn over the ground near it
const RING_FRAGMENT_GLSL = `
#ifdef HAS_TEAR
uniform vec2 tearCentre;
uniform float tearRadius;
#endif
uniform sampler2D litMap;
uniform float hasLitMap;
uniform sampler2D darkMap;
uniform float hasDarkMap;
uniform sampler2D opacityMap;
uniform float hasOpacityMap;
uniform float sunStrength;
uniform vec2 ringEdges;
uniform float polarStretch;
varying vec3 vLocal;
varying vec3 vCamera;
varying vec3 vSun;
void main() {
  float across = (length(vLocal.xz) - ringEdges.x) / (ringEdges.y - ringEdges.x);
  #ifdef HAS_TEAR
  vec2 fromTear = (vLocal.xz - tearCentre) / tearRadius;
  float tearAway = length(fromTear);
  if (tearAway < 0.88 || (across > 1.0 && tearAway > 1.9)) {
    discard;
  }
  #endif
  vec2 place = vec2(clamp(across, 0.0, 1.0), 0.5);
  vec3 lit = vec3(0.42, 0.36, 0.3);
  vec3 unlit = vec3(0.12, 0.1, 0.08);
  float stopped = 0.6;
  if (hasOpacityMap > 0.5) {
    stopped = texture2D(opacityMap, place).r;
  }
  if (hasLitMap > 0.5) {
    lit = texture2D(litMap, place).rgb * vec3(1.0, 0.985, 0.94);
  }
  if (hasDarkMap > 0.5) {
    unlit = texture2D(darkMap, place).rgb;
  }
  #if FINE_OCTAVES > 0
  float pixel = max(fwidth(across), 0.000001);
  float size = 1500.0;
  float grain = 0.0;
  for (int octave = 0; octave < FINE_OCTAVES; octave++) {
    float fade = 1.0 - smoothstep(0.15, 0.5, pixel * size);
    if (fade <= 0.0) {
      break;
    }
    grain += (valueNoise(vec3(across * size, float(octave) * 5.3, 0.5)) - 0.5) * fade;
    size *= 2.3;
  }
  lit *= 1.0 + grain * 0.35 * stopped;
  unlit *= 1.0 - grain * 0.5 * stopped;
  #endif
  #ifdef HAS_TEAR
  // Where the dust has buried the rings' outer edge, they thin out before it.
  stopped *= 1.0 - smoothstep(0.86, 1.0, across) * (1.0 - smoothstep(1.7, 2.6, tearAway));
  if (across > 1.0) {
    stopped = 0.0;
    lit = vec3(0.0);
    unlit = vec3(0.0);
  }
  if (tearAway < 3.0) {
    float tearAngle = atan(fromTear.y, fromTear.x);
    // Winding the angle with the distance draws the noise out into long, curling waves.
    float wound = tearAngle + 1.1 * log(tearAway);
    vec3 swirl = vec3(cos(wound) * 2.6, sin(wound) * 2.6, tearAway * 7.0);
    float billow = fbm(swirl + 0.9 * vec3(valueNoise(swirl * 1.7 + 4.0)));
    float strand = fbm(vec3(swirl.xy * 1.6, tearAway * 26.0 + billow * 5.0));
    float edge = 1.0 + 0.13 * (billow - 0.5);
    float collar = (1.0 - smoothstep(1.12 + 0.3 * billow, TEAR_REACH + 0.25 * (billow - 0.5), tearAway));
    float fromCrest = (tearAway - edge - 0.035) / 0.035;
    float crest = exp(-fromCrest * fromCrest);
    float fromTrough = (tearAway - edge - 0.17) / 0.1;
    float trough = exp(-fromTrough * fromTrough);
    float shade = 0.34 + 1.15 * smoothstep(0.25, 0.8, mix(billow, strand, 0.6));
    vec3 dustColour = vec3(0.41, 0.35, 0.28) * shade * (1.0 - 0.6 * trough) + vec3(0.42, 0.36, 0.28) * crest * strand * 1.6;
    float dustCover = collar * mix(0.97, 0.66 + 0.33 * strand, smoothstep(1.15, 1.55, tearAway));
    // As in the strips, the brightness counts the gaps between the grains.
    dustColour *= 0.35 + 0.65 * dustCover;
    lit = mix(lit, dustColour, collar * 0.92);
    unlit = mix(unlit, dustColour * 0.4, collar * 0.92);
    stopped = mix(stopped, max(stopped, dustCover), collar);
    #if FINE_OCTAVES > 0
    // Clumps of dark ice in two sizes, each a rounded speck in a cell of its own. The grids are
    // turned against each other, so that no rows show.
    float speck = 0.0;
    vec2 ground = mat2(0.81, 0.59, -0.59, 0.81) * vLocal.xz * 44.0;
    for (int layer = 0; layer < 2; layer++) {
      vec3 clump = hash33(vec3(floor(ground), 2.0 + float(layer)));
      float clumpSize = (0.07 + 0.2 * clump.z * clump.z) * step(0.24, clump.x * 0.8 + 0.4 * strand);
      vec2 clumpAway = fract(ground) - 0.5 - 0.56 * (clump.xy - 0.5);
      clumpAway *= vec2(1.0, 1.0 + 0.6 * clump.x);
      float clumpFade = 1.0 - smoothstep(0.3, 0.9, fwidth(ground.x) + fwidth(ground.y));
      speck = max(speck, (1.0 - smoothstep(clumpSize * 0.7, clumpSize + 0.02, length(clumpAway))) * clumpFade);
      ground = mat2(0.45, 0.89, -0.89, 0.45) * ground * 1.9;
    }
    lit *= 1.0 - 0.82 * speck * (1.0 - smoothstep(1.8, 3.0, tearAway));
    #endif
    float soft = max(0.025, 1.5 * fwidth(tearAway));
    float kept = smoothstep(edge - soft, edge + soft, tearAway);
    stopped *= kept;
    lit *= kept;
    unlit *= kept;
  }
  #endif
  vec3 toSun = normalize(vSun);
  vec3 toEye = normalize(vCamera - vLocal);
  float sunHeight = max(abs(toSun.y), 0.02);
  float eyeHeight = max(abs(toEye.y), 0.004);
  float alpha = 1.0 - pow(max(1.0 - stopped, 0.0015), 1.0 / eyeHeight);
  float slant = clamp(2.0 * sunHeight / (sunHeight + eyeHeight), 0.35, 1.2);
  vec3 color;
  if (toSun.y * toEye.y > 0.0) {
    color = lit * mix(1.0, slant, 0.5) * 0.52;
  } else {
    color = unlit * 0.3;
  }
  float ahead = max(dot(-toEye, toSun), 0.0);
  float dust = stopped * (1.0 - stopped);
  color += vec3(0.95, 0.96, 1.0) * dust * pow(ahead, 6.0) * 1.1;
  vec3 squashed = vec3(vLocal.x, vLocal.y * polarStretch, vLocal.z);
  vec3 bentSun = normalize(vec3(toSun.x, toSun.y * polarStretch, toSun.z));
  float along = dot(squashed, bentSun);
  if (along < 0.0) {
    float aside = sqrt(max(dot(squashed, squashed) - along * along, 0.0));
    color *= mix(0.004, 1.0, smoothstep(0.992, 1.003, aside));
  }
  gl_FragColor = vec4(destinyGrade(color * sunStrength), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The rings as one flat disc. Its colour is laid over the scene already dimmed
// (premultiplied), because the measured brightness includes the gaps between
// the ice. `hasTear` cuts the Dreadnaught's hole; the disc is wider then, for the dust
// round the hole.
function createRings(context, maps, hasTear) {
  const THREE = context.THREE;
  let reach = RING_OUTER;
  if (hasTear) {
    reach = Math.hypot(TEAR.centre[0], TEAR.centre[1]) + TEAR.radius * (TEAR.dustReach + 0.13);
  }
  const geometry = new THREE.RingGeometry(RING_INNER, reach, 256, 1);
  geometry.rotateX(-Math.PI / 2);
  // The flat edges of the disc cut inside the true circle, so it reaches a
  // little past the strip, whose ends are empty.
  geometry.scale(1.0002, 1, 1.0002);
  const uniforms = Object.assign(
    {
      sunDirection: context.shared.sunDirection,
      fillDirection: context.shared.fillDirection,
      sunStrength: { value: context.look.light.sunStrength },
      ringEdges: { value: new THREE.Vector2(RING_INNER, RING_OUTER) },
      polarStretch: { value: 1 / (1 - SATURN_FLATTEN) },
    },
    mapInputs("litMap", maps.lit),
    mapInputs("darkMap", maps.dark),
    mapInputs("opacityMap", maps.opacity)
  );
  const defines = { OCTAVES: context.quality.octaves, FINE_OCTAVES: context.quality.fineOctaves };
  if (hasTear) {
    defines.HAS_TEAR = 1;
    defines.TEAR_REACH = TEAR.dustReach.toFixed(2);
    uniforms.tearCentre = { value: new THREE.Vector2(TEAR.centre[0], TEAR.centre[1]) };
    uniforms.tearRadius = { value: TEAR.radius };
  }
  addGrade(context, uniforms, defines);
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader: LOCAL_VERTEX_GLSL,
    fragmentShader: NOISE_GLSL + GRADE_GLSL + RING_FRAGMENT_GLSL,
    transparent: true,
    premultipliedAlpha: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  return mesh;
}

// Saturn's cloud tops. ringLight() is the share of sunlight that comes through
// the rings to a point of the globe: the fine curved lines of shadow. Night is
// not quite black on the side the rings are lit from, as they shine down on it.
// The surface takes a little green out of the northern bands, where the map
// leans that way. Sunlight falls through the Dreadnaught's hole: tearOnBall holds its middle
// (x and z, turned with the planet's spin) and its radius, 0 for none.
const SATURN_DECLARATIONS = `
uniform vec3 tearOnBall;
uniform sampler2D colourMap;
uniform float hasColourMap;
uniform sampler2D opacityMap;
uniform float hasOpacityMap;
float ringLight(vec3 point) {
  float height = gSun.y;
  if (abs(height) < 0.002) {
    height = 0.002;
  }
  float along = -point.y / height;
  float across = (length((point + gSun * along).xz) - ${RING_INNER.toFixed(4)}) / ${(RING_OUTER - RING_INNER).toFixed(4)};
  float stopped = texture2D(opacityMap, vec2(clamp(across, 0.0, 1.0), 0.5)).r;
  if (along <= 0.0 || hasOpacityMap < 0.5) {
    return 1.0;
  }
  stopped *= smoothstep(0.88, 1.08, length((point + gSun * along).xz - tearOnBall.xy) / max(tearOnBall.z, 0.0001));
  return pow(max(1.0 - stopped, 0.0), 1.0 / abs(height));
}
`;

const SATURN_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  albedo = readMap(colourMap, hasColourMap, vec3(0.55, 0.47, 0.3), vec3(0.72, 0.62, 0.42));
  albedo.g -= 0.8 * max(albedo.g - albedo.r * 0.85, 0.0);
  float toEye = max(dot(gLevel, gView), 0.0);
  float toward = max(dot(gLevel, gSun), 0.0);
  float haze = pow(1.0 - toEye, 4.0);
  albedo = mix(albedo, luminanceOf(albedo) * vec3(0.9, 1.0, 1.12), 0.4 * haze + 0.45 * (1.0 - smoothstep(0.0, 0.45, toward)));
  albedo *= mix(0.45, 1.0, smoothstep(0.0, 0.85, toward)) * (0.62 + 0.38 * pow(toEye, 0.6));
  gShadow = ringLight(gGround);
  float ringSide = smoothstep(0.0, 0.35, gPoint.y * sign(gSun.y)) * (1.0 - 0.6 * smoothstep(0.5, 1.0, abs(gPoint.y)));
  float midnight = max(-dot(gPoint, gSun), 0.0);
  emissive = albedo * vec3(1.0, 0.9, 0.76) * 0.011 * ringSide * (1.0 - 0.7 * midnight) * gNight;
}
`;

// Keeps the hole's place on the turning globe in `tearOnBall`: the hole stays where it is while
// the ground below it moves on.
function followTear(context, tearOnBall) {
  const turn = context.orient.rotation.y + context.spinner.rotation.y;
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  tearOnBall.set(TEAR.centre[0] * cosine - TEAR.centre[1] * sine, TEAR.centre[0] * sine + TEAR.centre[1] * cosine, TEAR.radius);
}

// Builds Saturn, its rings and the shadows they cast on each other. `hasTear` for the
// Saturn whose rings the Dreadnaught has torn.
async function buildSaturn(context, hasTear) {
  const files = saturnFiles(context.quality);
  const loaded = await Promise.all([
    loadMap(context, files.colour, true),
    loadMap(context, files.lit, true, { isStrip: true }),
    loadMap(context, files.dark, true, { isStrip: true }),
    loadMap(context, files.opacity, false, { isStrip: true }),
  ]);
  const maps = { lit: loaded[1], dark: loaded[2], opacity: loaded[3] };
  const tearOnBall = new context.THREE.Vector3(0, 0, 0);
  const material = createSurfaceMaterial(context, {
    flatten: SATURN_FLATTEN,
    uniforms: Object.assign({ tearOnBall: { value: tearOnBall } }, mapInputs("colourMap", loaded[0]), mapInputs("opacityMap", maps.opacity)),
    declarations: SATURN_DECLARATIONS,
    surface: SATURN_SURFACE,
  });
  addSurface(context, material);
  context.tilt.add(createRings(context, maps, hasTear));
  context.extent = RING_OUTER;
  if (hasTear) {
    followTear(context, tearOnBall);
    context.updaters.push(function moveTear() {
      followTear(context, tearOnBall);
    });
  }
}

// Saturn with its rings whole. The flight shows the torn one below.
async function buildWholeSaturn(context) {
  await buildSaturn(context, false);
}

// Saturn with the hole in its rings and the Dreadnaught resting in it.
async function buildTornSaturn(context) {
  await buildSaturn(context, true);
  await addDreadnaught(context);
}

// These are Titan's true colours, before the Destiny tint of destiny-grades.js
// turns them sea green. Titan has no edge: its orange smog thins out over about a tenth of its
// radius. So it is not a lit ball but a ball of haze, worked out from how
// close each line of sight passes to the middle ("miss"):
//   - the smog, solid inside 1 and fading outside, blue reaching highest
//   - a hair-thin blue haze just above it
//   - the detached layer, a very faint blue veil that fades to nothing outward
// High haze still catches the Sun a little past the edge of night, and shines
// strongly when the Sun is behind it. A grain finer than the steps between two
// screen colours keeps the long, smooth shading free of stripes.
const TITAN_FRAGMENT_GLSL = `
#ifdef HAS_EDGE
uniform vec3 edgeColour;
#endif
uniform float sunStrength;
uniform vec3 fillColour;
uniform float fillStrength;
varying vec3 vLocal;
varying vec3 vCamera;
varying vec3 vSun;
varying vec3 vFill;
void main() {
  vec3 toSun = normalize(vSun);
  vec3 sight = normalize(vLocal - vCamera);
  float middle = -dot(vCamera, sight);
  vec3 lowest = vCamera + sight * middle;
  float miss = length(lowest);
  float depth = sqrt(max(1.0 - miss * miss, 0.0));
  vec3 normal = normalize(lowest - sight * depth);
  vec3 smogReach = exp((vec3(1.0, 1.005, 1.008) - miss) / 0.0055);
  vec3 smogCover = 1.0 - exp(-smogReach);
  float toEye = sqrt(max(1.1 - miss * miss, 0.0)) / 1.0488;
  float day = max((dot(normal, toSun) + 0.3) / 1.3, 0.0);
  day = 1.1 * (1.0 - exp(-2.0 * pow(day, 2.6)));
  float ahead = max(dot(sight, toSun), 0.0);
  float behindGlow = 1.0 + 2.2 * pow(ahead, 5.0);
  vec3 smog = mix(vec3(0.84, 0.535, 0.2), vec3(0.75, 0.5, 0.215), smoothstep(0.35, 0.85, normal.y));
  smog = mix(smog, vec3(0.98, 0.55, 0.25), smoothstep(0.35, 0.9, day) * (1.0 - smoothstep(0.3, 0.85, toEye)) * 0.85);
  smog *= mix(vec3(1.12, 0.84, 0.62), vec3(1.0), smoothstep(0.0, 0.3, day));
  smog *= 0.97 + 0.03 * smoothstep(-0.1, 0.1, normal.y);
  vec3 color = smog * day * pow(toEye, 0.2) * smogCover * mix(1.0, behindGlow, smoothstep(0.93, 1.02, miss));
  color += smog * smogCover * fillColour * fillStrength * max(dot(normal, normalize(vFill)), 0.0);
  vec3 outward = lowest / max(miss, 0.0001);
  float highDay = smoothstep(-0.32, 0.55, dot(normalize(mix(normal, outward, smoothstep(0.85, 1.0, miss))), toSun));
  float rimGlow = smoothstep(0.87, 1.0, miss) * pow(ahead, 4.0) * highDay;
  color += vec3(1.0, 0.62, 0.16) * smogCover * rimGlow * 1.1;
  float above = max(miss - 1.0, 0.0);
  float inside = smoothstep(0.955, 1.01, miss);
  vec3 thinHaze = vec3(0.015, 0.06, 0.09) * exp(-above / 0.005) * inside;
  float under = clamp((1.1 - miss) / 0.085, 0.0, 1.0);
  float shell = under * under * under * (1.0 - 0.35 * smoothstep(0.75, 1.0, under));
  vec3 detached = vec3(0.008, 0.016, 0.036) * shell * inside;
  vec3 hazeCover = 1.0 - exp(-(thinHaze + detached));
  vec3 hazeLight = vec3(0.1, 0.55, 0.6) * thinHaze + vec3(0.32, 0.42, 0.9) * detached;
  color = color * (1.0 - hazeCover * 0.5) + hazeLight * highDay * behindGlow;
  float alpha = max(max(smogCover.r, smogCover.g), hazeCover.g * 0.5);
  if (max(alpha, hazeCover.b) < 0.00005) {
    discard;
  }
  color = destinyGrade(color * sunStrength);
  #ifdef HAS_EDGE
  // The haze just above the smog, which is its edge line, in Destiny's pale cyan.
  color += edgeColour * exp(-above / 0.009) * inside * inside * smoothstep(-0.05, 0.75, dot(outward, toSun));
  #endif
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  color = max(color + grain * 0.0125 * pow(max(color, 0.0), vec3(0.545)), 0.0);
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Builds Titan. In visible light nothing of its ground shows, so it needs no
// map.
async function buildTitan(context) {
  const THREE = context.THREE;
  const light = context.look.light;
  const uniforms = {
    sunDirection: context.shared.sunDirection,
    fillDirection: context.shared.fillDirection,
    sunStrength: { value: light.sunStrength },
    fillColour: { value: new THREE.Color(light.fillColour) },
    fillStrength: { value: light.fillStrength },
  };
  const defines = {};
  addGrade(context, uniforms, defines);
  const edge = edgeInputs(THREE, context.bodyId);
  if (edge !== null) {
    defines.HAS_EDGE = 1;
    uniforms.edgeColour = edge.edgeColour;
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader: LOCAL_VERTEX_GLSL,
    fragmentShader: GRADE_GLSL + TITAN_FRAGMENT_GLSL,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: true,
  });
  const segments = context.quality.segments;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(TITAN_HAZE_TOP, segments, Math.round(segments / 2)), material);
  // After Saturn's rings (1), so that they show through the haze.
  mesh.renderOrder = 1.5;
  context.spinner.add(mesh);
}

// The map files of a level as a list, for the loader and for offline play.
function saturnFileList(level) {
  return Object.values(saturnFiles(level));
}

// The same for the torn Saturn, with what the Dreadnaught and its rocks need.
function tornSaturnFileList(level) {
  return saturnFileList(level).concat(dreadnaughtFiles(level));
}

// For Titan, which loads no maps.
function noFiles() {
  return [];
}

export const WORLDS = {
  saturn: { look: SATURN_LOOK, maps: saturnFileList, build: buildWholeSaturn },
  dreadnaught: { look: DREADNAUGHT_LOOK, maps: tornSaturnFileList, build: buildTornSaturn },
  titan: { look: TITAN_LOOK, maps: noFiles, build: buildTitan },
  leviathan: LEVIATHAN_WORLD,
};

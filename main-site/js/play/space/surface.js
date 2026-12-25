// The surface material of Destinillion's round worlds, and the mesh that wears
// it. Each world supplies a short piece of GLSL that says what colour its
// ground is; this file does the light: one white Sun, black shadows, relief,
// water glint, (with atmosphere.js) air and (with destiny-grades.js) the world's
// Destiny tint and the thin sunlit line along its edge.
//
// A world is drawn as a coarse ball just big enough to cover it. The shader
// works out, for every pixel, where the line of sight meets the true, smooth
// world, so the edge is perfectly round and softened at every quality.
//
// Brightness: white ground (albedo 1) facing the Sun gives 1. The journey's
// exposure is about 1 at every stop, so each world sets its own `sunStrength`
// (LIGHT_DEFAULTS) the way a photographer would set the camera for it.

import { NOISE_GLSL } from "./noise.js";
import { AIR_GLSL, airInputs } from "./atmosphere.js";
import { EDGE_GLSL, EDGE_REACH, GRADE_GLSL, addGrade, edgeInputs } from "./destiny-grades.js";

// The light settings a world may override with `light` in its look or in
// createSurfaceMaterial:
//   sunColour, sunStrength   the Sun, white unless there is a good reason
//   shading        "lambert" for ordinary ground and cloud,
//                  "lunar" for airless dust (flat when full, like the Moon),
//                  "gas" for deep cloud (Minnaert's law: the edge darkens)
//   minnaert       the strength of "gas" darkening: 1 is like lambert, 0.85
//                  is flatter
//   wrap           how far daylight creeps past the terminator, 0 to 0.5, for
//                  worlds wrapped in thick haze
//   fillColour, fillStrength  light bounced off a neighbour world (from
//                  setFillDirection), 0.002 to 0.02 is honest
//   glintRoughness how rough the water is: 0.02 calm, 0.05 windy
const LIGHT_DEFAULTS = {
  sunColour: 0xffffff,
  sunStrength: 1,
  shading: "lambert",
  minnaert: 0.95,
  wrap: 0,
  fillColour: 0xffffff,
  fillStrength: 0,
  glintRoughness: 0.04,
};

const SHADING_NUMBERS = { lambert: 0, lunar: 1, gas: 2 };

// Hands the fragment shader the camera, the Sun and the bounce light in the
// world's own space, so the sums stay right however the scene turns or scales
// the group. With LUMPY the body defines displace() and the mesh itself is
// shaped.
const SURFACE_VERTEX_GLSL = `
uniform vec3 sunDirection;
uniform vec3 fillDirection;
varying vec3 vHull;
varying vec3 vCamera;
varying vec3 vSun;
varying vec3 vFill;
void main() {
  vHull = position;
  #ifdef LUMPY
  vHull = displace(position);
  #endif
  mat3 toLocal = transpose(mat3(modelMatrix));
  float scaleSquared = dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
  vCamera = toLocal * (cameraPosition - modelMatrix[3].xyz) / scaleSquared;
  vSun = normalize(toLocal * sunDirection);
  vFill = normalize(toLocal * fillDirection);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vHull, 1.0);
}
`;

// What a world's surface() can read: gPoint is the direction from the middle
// (north is +y, longitude 0 is +x), gGround the true place on a squashed world,
// gLevel the smooth ground's upright and gNormal the one that is lit (change it
// for relief), gSun and gView point to the Sun and the camera, gUv is the place on a
// map, gPixel the size of a pixel in world radii, gDay and gNight run 0 to 1.
// It may set gShadow (below 1 shades the ground) and gAlpha (fades the world).
const SURFACE_HEAD_GLSL = `
uniform float time;
uniform vec3 sunColour;
uniform float sunStrength;
uniform float minnaert;
uniform float wrapAmount;
uniform vec3 fillColour;
uniform float fillStrength;
uniform float glintRoughness;
uniform vec3 bodyAxes;
varying vec3 vHull;
varying vec3 vCamera;
varying vec3 vSun;
varying vec3 vFill;
vec3 gPoint;
vec3 gGround;
vec3 gNormal;
vec3 gLevel;
vec3 gSun;
vec3 gView;
vec2 gUv;
float gPixel;
float gDay;
float gNight;
float gShadow = 1.0;
float gAlpha = 1.0;
float gLatitude;
float gLongitude;
`;

// Colour helpers, relief and shadows, shared by every world.
const SURFACE_HELPERS_GLSL = `
float luminanceOf(vec3 color) {
  return dot(color, vec3(0.2126, 0.7152, 0.0722));
}
vec3 saturate3(vec3 color, float amount) {
  return mix(vec3(luminanceOf(color)), color, amount);
}
vec3 readMap(sampler2D map, float hasMap, vec3 lowColor, vec3 highColor) {
  if (hasMap > 0.5) {
    return texture2D(map, gUv).rgb;
  }
  return mix(lowColor, highColor, fbm(gPoint * 4.0));
}
vec2 uvOf(vec3 direction) {
  return vec2(atan(-direction.z, direction.x) * 0.15915494 + 0.5, asin(clamp(direction.y, -1.0, 1.0)) * 0.31830989 + 0.5);
}
vec3 eastOf(vec3 direction) {
  vec3 east = vec3(direction.z, 0.0, -direction.x);
  return east / max(length(east), 0.00001);
}
void tiltNormal(vec3 slope) {
  gNormal = normalize(gNormal - (slope - gLevel * dot(slope, gLevel)));
}
void addRelief(sampler2D relief, float hasRelief, float strength) {
  if (hasRelief < 0.5) {
    return;
  }
  vec2 slope = (texture2D(relief, gUv).gr * 2.0 - 1.0 - 0.00392) * strength;
  vec3 east = eastOf(gPoint);
  tiltNormal(east * slope.x + cross(gPoint, east) * slope.y);
}
void addFineRelief(float scale, float strength) {
  vec3 slope = vec3(0.0);
  float size = scale;
  for (int octave = 0; octave < FINE_OCTAVES; octave++) {
    float fade = 1.0 - smoothstep(0.15, 0.55, gPixel * size);
    if (fade <= 0.0) {
      break;
    }
    slope += noiseSlope(gPoint * size + float(octave) * 7.7).yzw * fade;
    size *= 2.13;
  }
  tiltNormal(slope * strength);
}
void addCraters(float scale, float density, float strength) {
  float fade = 1.0 - smoothstep(0.05, 0.25, gPixel * scale);
  if (fade <= 0.0) {
    return;
  }
  tiltNormal(craterSlope(gPoint * scale, density).xyz * strength * fade);
}
float reliefShadow(sampler2D relief, float hasRelief, float heightRange) {
  #if SHADOW_STEPS > 0
  float rise = dot(gLevel, gSun);
  float furthest = sqrt(2.0 * heightRange + rise * rise) - rise;
  if (hasRelief < 0.5 || rise > 0.5 || rise < -0.12) {
    return 1.0;
  }
  float here = textureLod(relief, gUv, 0.0).HEIGHT_CHANNEL * heightRange;
  float open = 1.0;
  float nearest = max(gPixel * 1.5, 0.0015);
  for (int index = 1; index <= SHADOW_STEPS; index++) {
    float along = mix(nearest, max(furthest, nearest * 2.0), pow(float(index) / float(SHADOW_STEPS), 2.0));
    vec3 point = gPoint * (1.0 + here) + gSun * along;
    float radius = length(point);
    float ground = textureLod(relief, uvOf(point / radius), 1.0).HEIGHT_CHANNEL * heightRange;
    open = min(open, 0.5 + (radius - 1.0 - ground) / (along * 0.03 + 0.00002));
  }
  return clamp(open, 0.0, 1.0);
  #else
  return 1.0;
  #endif
}
float sunlit(vec3 normal) {
  float level = dot(gLevel, gSun);
  float toward = dot(normal, gSun);
  #if SHADING == 1
  float toEye = max(dot(normal, gView), 0.03);
  float degrees = acos(clamp(dot(gSun, gView), -1.0, 1.0)) * 57.29578;
  float lunar = clamp(1.0 + degrees * (-0.019 + degrees * (0.000242 - degrees * 0.00000146)), 0.0, 1.0);
  toward = max(toward, 0.0);
  float bright = mix(toward, 2.0 * toward / (toward + toEye), lunar);
  return bright * smoothstep(-0.05, 0.01, level);
  #elif SHADING == 2
  toward = max((toward + wrapAmount) / (1.0 + wrapAmount), 0.0);
  float toEye = max(dot(normal, gView), 0.06);
  return pow(toward, minnaert) * pow(toEye, minnaert - 1.0);
  #else
  if (wrapAmount > 0.0) {
    toward = max((toward + wrapAmount) / (1.0 + wrapAmount), 0.0);
    return toward * mix(toward, 1.0, smoothstep(0.0, 0.6, toward));
  }
  return max(toward, 0.0) * smoothstep(-0.05, 0.01, level);
  #endif
}
float waterGlint(vec3 normal) {
  vec3 halfway = normalize(gSun + gView);
  float lean = max(dot(normal, halfway), 0.05);
  float leanSquared = lean * lean;
  float facets = exp(-(1.0 - leanSquared) / (leanSquared * glintRoughness)) / (3.14159 * glintRoughness);
  float mirror = 0.02 + 0.98 * pow(1.0 - clamp(dot(gView, halfway), 0.0, 1.0), 5.0);
  float toEye = max(dot(normal, gView), 0.1);
  return 3.14159 * mirror * facets / (4.0 * toEye * leanSquared * leanSquared) * smoothstep(0.0, 0.05, dot(normal, gSun));
}
`;

// The main program: finds the point seen, asks the world for its colour,
// lights it, and lays the air over it.
const SURFACE_MAIN_GLSL = `
void lightTheGround(out vec3 color) {
  gDay = smoothstep(-0.08, 0.25, dot(gLevel, gSun));
  gNight = 1.0 - smoothstep(-0.2, 0.02, dot(gLevel, gSun));
  vec3 albedo = vec3(0.5);
  vec3 emissive = vec3(0.0);
  float shine = 0.0;
  surface(albedo, emissive, shine);
  vec3 sunlight = sunColour * sunStrength;
  vec3 skylight = vec3(0.0);
  #ifdef HAS_AIR
  float height = dot(gLevel, gSun);
  sunlight *= airSunlight(height);
  skylight = sunStrength * airSkylight * (1.0 - exp(-airGas * airGasHeight)) * 0.45 * smoothstep(-0.12, 0.5, height);
  #endif
  color = albedo * (sunlight * sunlit(gNormal) * gShadow + skylight);
  color += albedo * fillColour * fillStrength * max(dot(gNormal, normalize(vFill)), 0.0);
  if (shine > 0.001) {
    color += sunlight * waterGlint(gNormal) * shine * gShadow;
  }
  color += emissive;
  finish(color, sunlight);
}
void main() {
  gSun = normalize(vSun);
  vec3 sight = normalize(vHull - vCamera);
  gView = -sight;
  #ifdef LUMPY
  gGround = vHull;
  gPoint = normalize(vHull);
  gLevel = gPoint;
  gNormal = gPoint;
  float cover = 1.0;
  #else
  vec3 origin = vCamera / bodyAxes;
  vec3 direction = sight / bodyAxes;
  float stretch = length(direction);
  direction /= stretch;
  float middle = -dot(origin, direction);
  vec3 lowest = origin + direction * middle;
  float miss = length(lowest);
  float cover = clamp((1.0 - miss) / max(fwidth(miss), 0.0000001) + 0.5, 0.0, 1.0);
  float halfChord = sqrt(max(1.0 - miss * miss, 0.0));
  gPoint = normalize(origin + direction * (middle - halfChord));
  gGround = gPoint * bodyAxes;
  gLevel = normalize(gPoint / bodyAxes);
  gNormal = gLevel;
  #endif
  gLatitude = asin(clamp(gPoint.y, -1.0, 1.0));
  gLongitude = atan(-gPoint.z, gPoint.x);
  gPixel = max(length(dFdx(gPoint)), length(dFdy(gPoint)));
  vec2 plainUv = uvOf(gPoint);
  vec2 shiftedUv = vec2(fract(plainUv.x + 0.5) - 0.5, plainUv.y);
  if (fwidth(shiftedUv.x) < fwidth(plainUv.x)) {
    gUv = shiftedUv;
  } else {
    gUv = plainUv;
  }
  vec3 color;
  lightTheGround(color);
  #ifdef HAS_GRADE
  // The tint goes on before the air, which has its own true colours. On the night
  // side of a world with cities there is only their light, which stays warm.
  color = mix(destinyGrade(color), color, gNight * gradeKeepsNight);
  #endif
  #ifdef HAS_AIR
  float rim = sqrt(max(airTop * airTop - miss * miss, 0.0));
  vec3 left;
  float ending = middle + rim;
  if (cover > 0.5) {
    ending = middle - halfChord;
  }
  vec3 airSun = normalize(gSun * bodyAxes);
  vec3 air = airAlong(origin, direction, middle - rim, ending, middle, airSun, left) * sunStrength * sunColour;
  float blocked = 1.0 - luminanceOf(left);
  if (miss >= airTop) {
    air = vec3(0.0);
    blocked = 0.0;
  }
  vec4 result = vec4(air, blocked);
  result = mix(result, vec4(color * pow(left, vec3(0.6)) + air, 1.0), cover);
  #else
  vec4 result = vec4(color, 1.0) * cover;
  #endif
  result *= gAlpha;
  #ifdef HAS_EDGE
  result.rgb += edgeColour * edgeShare(miss, 1.0, dot(lowest / max(miss, 0.000001), gSun)) * cover;
  #endif
  // Light may be left where the world itself has faded out: its edge line.
  if (max(result.a, max(result.r, max(result.g, result.b))) < 0.002) {
    discard;
  }
  gl_FragColor = result;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The part of the edge line that lies outside the world. It is a mesh of its own, so
// that it only adds light and hides nothing: no world, ring or plume behind it.
const EDGE_FRAGMENT_GLSL = `
uniform vec3 bodyAxes;
varying vec3 vHull;
varying vec3 vCamera;
varying vec3 vSun;
varying vec3 vFill;
${EDGE_GLSL}
void main() {
  vec3 origin = vCamera / bodyAxes;
  vec3 direction = normalize(normalize(vHull - vCamera) / bodyAxes);
  vec3 lowest = origin - direction * dot(origin, direction);
  float miss = length(lowest);
  float cover = clamp((1.0 - miss) / max(fwidth(miss), 0.0000001) + 0.5, 0.0, 1.0);
  if (cover >= 1.0) {
    discard;
  }
  gl_FragColor = vec4(edgeColour * edgeShare(miss, 0.0, dot(normalize(lowest), normalize(vSun))) * (1.0 - cover), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// What finish() does for a world that has nothing to add.
const PLAIN_FINISH_GLSL = `
void finish(inout vec3 color, vec3 sunlight) {
}
`;

// A lit-surface material. `config` (all but `surface` optional):
//   surface       GLSL: void surface(inout vec3 albedo, inout vec3 emissive,
//                 inout float shine). Sets the ground's colour (linear, 0 to
//                 1), light of its own, and how much of it is open water. It may
//                 also change gNormal (addRelief and friends) and gShadow
//   finish        GLSL: void finish(inout vec3 color, vec3 sunlight), run on the
//                 lit ground before the air: a layer of cloud, say
//   declarations  GLSL: the world's own uniforms and functions
//   uniforms      the values of those uniforms
//   light         overrides of LIGHT_DEFAULTS
//   air           an atmosphere (see airInputs in atmosphere.js); none if left out
//   flatten       how much shorter the world is from pole to pole: 0.065 for
//                 Jupiter
//   displace      GLSL: vec3 displace(vec3 direction), to make a lumpy world. The
//                 mesh is then the shape itself, and surface() must set gNormal
//   hasGreyHeights  true when reliefShadow() reads a grey map of heights alone, not
//                 the blue of a relief map
export function createSurfaceMaterial(context, config) {
  const THREE = context.THREE;
  const light = Object.assign({}, LIGHT_DEFAULTS, context.look.light, config.light);
  let flatten = 0;
  if (config.flatten !== undefined) {
    flatten = config.flatten;
  }
  const uniforms = {
    sunDirection: context.shared.sunDirection,
    fillDirection: context.shared.fillDirection,
    time: context.shared.time,
    sunColour: { value: new THREE.Color(light.sunColour) },
    sunStrength: { value: light.sunStrength },
    minnaert: { value: light.minnaert },
    wrapAmount: { value: light.wrap },
    fillColour: { value: new THREE.Color(light.fillColour) },
    fillStrength: { value: light.fillStrength },
    glintRoughness: { value: light.glintRoughness },
    bodyAxes: { value: new THREE.Vector3(1, 1 - flatten, 1) },
  };
  if (config.uniforms !== undefined) {
    Object.assign(uniforms, config.uniforms);
  }
  const defines = {
    OCTAVES: context.quality.octaves,
    FINE_OCTAVES: context.quality.fineOctaves,
    SHADOW_STEPS: context.quality.shadowSteps,
    SHADING: SHADING_NUMBERS[light.shading],
    HEIGHT_CHANNEL: "b",
  };
  if (config.hasGreyHeights === true) {
    defines.HEIGHT_CHANNEL = "r";
  }
  const pieces = [SURFACE_HEAD_GLSL, NOISE_GLSL, SURFACE_HELPERS_GLSL, GRADE_GLSL];
  addGrade(context, uniforms, defines);
  let edge = null;
  if (config.displace === undefined) {
    edge = edgeInputs(THREE, context.bodyId);
  }
  if (edge !== null) {
    defines.HAS_EDGE = 1;
    Object.assign(uniforms, edge);
    pieces.push(EDGE_GLSL);
  }
  if (config.air !== undefined) {
    defines.HAS_AIR = 1;
    defines.AIR_STEPS = context.quality.airSteps;
    Object.assign(uniforms, airInputs(THREE, config.air));
    pieces.push(AIR_GLSL);
  }
  let vertexShader = SURFACE_VERTEX_GLSL;
  const isLumpy = config.displace !== undefined;
  if (isLumpy) {
    defines.LUMPY = 1;
    vertexShader = NOISE_GLSL + config.displace + SURFACE_VERTEX_GLSL;
    pieces.push(config.displace);
  }
  if (config.declarations !== undefined) {
    pieces.push(config.declarations);
  }
  pieces.push(config.surface);
  if (config.finish !== undefined) {
    pieces.push(config.finish);
  } else {
    pieces.push(PLAIN_FINISH_GLSL);
  }
  pieces.push(SURFACE_MAIN_GLSL);
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader,
    fragmentShader: pieces.join("\n"),
    transparent: !isLumpy,
    premultipliedAlpha: true,
    depthWrite: true,
  });
  material.userData.flatten = flatten;
  material.userData.isLumpy = isLumpy;
  material.userData.edge = edge;
  if (config.air !== undefined) {
    material.userData.top = config.air.top;
  }
  return material;
}

// The ball that covers a round world drawn by the shaders above, out to `top` radii over its
// ground. The flat faces of a ball dip inside its corners, so the corners stand out
// far enough for the middle of every face to clear the world.
function createHull(THREE, segments, top, flatten) {
  const dip = Math.cos(Math.PI / segments);
  const radius = (1 + top) / (dip * dip) + 0.0005;
  const geometry = new THREE.SphereGeometry(radius, segments, Math.round(segments / 2));
  geometry.scale(1, 1 - flatten, 1);
  return geometry;
}

// The mesh for a surface material: the coarse ball that covers a round world and
// its air, or, for a lumpy world, a fine ball its shader pushes into shape
// (`lumpySegments` slices round, four times the level's if left out).
export function createSurfaceMesh(context, material, lumpySegments) {
  const THREE = context.THREE;
  let segments = context.quality.segments;
  if (material.userData.isLumpy) {
    segments = segments * 4;
    if (lumpySegments !== undefined) {
      segments = lumpySegments;
    }
    return new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.round(segments / 2)), material);
  }
  let top = 0;
  if (material.userData.top !== undefined) {
    top = material.userData.top;
  }
  return new THREE.Mesh(createHull(THREE, segments, top, material.userData.flatten), material);
}

// The mesh of the edge line outside a world, drawn right after it.
function createEdgeMesh(context, surfaceMaterial) {
  const THREE = context.THREE;
  const edge = surfaceMaterial.userData.edge;
  const material = new THREE.ShaderMaterial({
    uniforms: Object.assign(
      {
        sunDirection: context.shared.sunDirection,
        fillDirection: context.shared.fillDirection,
        bodyAxes: surfaceMaterial.uniforms.bodyAxes,
      },
      edge
    ),
    vertexShader: SURFACE_VERTEX_GLSL,
    fragmentShader: EDGE_FRAGMENT_GLSL,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const top = edge.edgeWidth.value * EDGE_REACH;
  // Few slices will do: the line itself is worked out for every pixel.
  return new THREE.Mesh(createHull(THREE, 32, top, surfaceMaterial.userData.flatten), material);
}

// Adds a world's surface, and its edge line if it has one, to its spinner and
// returns the surface's mesh.
export function addSurface(context, material, lumpySegments) {
  const mesh = createSurfaceMesh(context, material, lumpySegments);
  context.spinner.add(mesh);
  if (material.userData.edge !== null) {
    context.spinner.add(createEdgeMesh(context, material));
  }
  return mesh;
}

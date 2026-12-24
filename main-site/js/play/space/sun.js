// The Sun, for the slingshot, as a camera behind a dark filter would show it:
// one whole turn of the real Sun of October 2014, with the largest group of
// spots in 24 years, an edge that darkens and reddens, prominences standing
// at the limb and the streamers of a real corona. It gives light; nothing
// lights it.

import { addSurface, createSurfaceMaterial } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";
import { DESTINY_TINT } from "./destiny-grades.js";

const SUN_LOOK = {
  sun: [0, 0, 1],
  light: { sunStrength: 0 },
  faceLongitude: -20,
  roll: 7,
  inclination: 5,
  spin: 0.0012,
};

// The corona is drawn out to this many solar radii.
const CORONA_REACH = 3.4;

// The Sun's files at a level: the light of its face, the prominences round
// its edge and the streamers of the corona, the last two unrolled into strips.
function sunFiles(level) {
  return {
    light: sizedMap("sun-light", level),
    edge: sizedMap("sun-edge", level),
    corona: sizedMap("sun-corona", level),
  };
}

// The face. The map holds the square root of the brightness, 1 being the quiet
// Sun and 2.6 the most. Cooler gas is redder, so each colour follows the
// brightness more steeply the bluer it is; the same goes for the darkening
// toward the edge, where the light comes from higher, cooler gas. The map is
// stirred a little and overlaid with small moving grains, so the face seethes.
const SUN_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  albedo = vec3(0.0);
  float bright = 0.8 + 0.45 * fbm(gPoint * 22.0);
  float drift = time * 0.05;
  #if FINE_OCTAVES > 0
  vec3 stir = noiseSlope(gPoint * 60.0 + vec3(0.0, drift, drift * 0.7)).yzw;
  #endif
  if (hasLightMap > 0.5) {
    vec2 uv = gUv;
    #if FINE_OCTAVES > 0
    uv += stir.xy * 0.00022;
    #endif
    float stored = texture2D(lightMap, uv).r;
    bright = stored * stored * 2.6;
  }
  #if FINE_OCTAVES > 0
  float fade = 1.0 - smoothstep(0.0018, 0.006, gPixel);
  float grains = valueNoise(gPoint * 210.0 + stir * 0.12 + vec3(drift * 2.0, 0.0, drift));
  bright *= 1.0 + (grains - 0.5) * 0.24 * fade;
  #endif
  bright = max(bright * min(bright / 0.85, 1.0), 0.02);
  float toEye = clamp(dot(gLevel, gView), 0.0, 1.0);
  vec3 darkening = 1.0 - vec3(0.5, 0.84, 0.96) * (1.0 - toEye);
  emissive = vec3(2.2, 1.42, 0.36) * pow(vec3(bright), vec3(1.0, 1.55, 2.3)) * darkening;
}
`;

// The space round the Sun. For every pixel it works out how close the line of
// sight passes to the Sun's centre and on which side, which is where to read the
// two strips.
const CORONA_VERTEX = `
varying vec3 vShell;
varying vec3 vEye;
void main() {
  vShell = position;
  float scaleSquared = dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
  vEye = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz) / scaleSquared;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// The tint that the white corona takes from Destiny's Sun (see destiny-grades.js):
// orange beside the disc, turning to a deep red ember further out.
const CORONA_TINT = [1.6, 0.62, 0.17];
const CORONA_FAR_TINT = [1.5, 0.3, 0.05];

const CORONA_FRAGMENT = `
uniform vec3 coronaTint;
uniform vec3 coronaFarTint;
uniform sampler2D edgeMap;
uniform float hasEdgeMap;
uniform sampler2D coronaMap;
uniform float hasCoronaMap;
uniform float reach;
varying vec3 vShell;
varying vec3 vEye;
void main() {
  vec3 sight = normalize(vShell - vEye);
  float along = -dot(vEye, sight);
  vec3 closest = vEye + sight * along;
  float away = length(closest);
  if (along <= 0.0 || away > reach || away < 0.97) {
    discard;
  }
  vec3 inward = normalize(-vEye);
  vec3 right = normalize(cross(inward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, inward);
  float turn = atan(dot(closest, right), dot(closest, up)) * 0.15915494;
  vec2 place = vec2(turn, max(away - 1.0, 0.0));
  vec2 shifted = vec2(fract(turn), place.y);
  if (fwidth(shifted.x) < fwidth(place.x)) {
    place = shifted;
  }
  float streamers = 1.0;
  if (hasCoronaMap > 0.5) {
    // Three readings side by side, further apart with distance, so that a streamer
    // that starts with a sharp side ends in a soft one.
    float spread = smoothstep(0.05, 0.9, place.y);
    float height = min(place.y / 1.4, 0.995);
    streamers = 0.0;
    for (int index = -1; index <= 1; index++) {
      streamers += texture2D(coronaMap, vec2(place.x + float(index) * 0.022 * spread, height), 3.0 * spread).r;
    }
    streamers *= 3.2 / 3.0;
    streamers *= streamers;
  }
  float faint = 0.45 * pow(away, -12.0) + 0.004 * pow(away, -3.0);
  vec3 color = vec3(1.0, 0.95, 0.88) * mix(coronaTint, coronaFarTint, smoothstep(1.0, 1.6, away)) * faint * streamers * (1.0 - smoothstep(reach * 0.6, reach, away));
  if (hasEdgeMap > 0.5) {
    float flame = texture2D(edgeMap, vec2(place.x, min(place.y / 0.25, 0.995))).r;
    flame *= 1.0 - smoothstep(0.17, 0.25, place.y);
    color += vec3(1.0, 0.2, 0.03) * pow(flame, 3.5) * 3.4;
  }
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The mesh of the corona and the prominences: a ball seen from inside, whose
// far half lies behind the Sun, drawn before all worlds and only adding light.
function createCorona(context, edgeTexture, coronaTexture) {
  const THREE = context.THREE;

  // One of the tints above as a shader input, weaker where DESTINY_TINT is below 1.
  function tintInput(tint) {
    return { value: new THREE.Vector3(1, 1, 1).lerp(new THREE.Vector3().fromArray(tint), Math.min(DESTINY_TINT, 1)) };
  }

  const material = new THREE.ShaderMaterial({
    uniforms: Object.assign(
      { reach: { value: CORONA_REACH }, coronaTint: tintInput(CORONA_TINT), coronaFarTint: tintInput(CORONA_FAR_TINT) },
      mapInputs("edgeMap", edgeTexture),
      mapInputs("coronaMap", coronaTexture)
    ),
    vertexShader: CORONA_VERTEX,
    fragmentShader: CORONA_FRAGMENT,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(CORONA_REACH * 1.02, 32, 16), material);
  mesh.renderOrder = -1;
  return mesh;
}

// Builds the Sun.
async function buildSun(context) {
  const files = sunFiles(context.quality);
  const maps = await Promise.all([
    loadMap(context, files.light, false),
    loadMap(context, files.edge, false),
    loadMap(context, files.corona, false),
  ]);
  const material = createSurfaceMaterial(context, {
    uniforms: mapInputs("lightMap", maps[0]),
    declarations: `
      uniform sampler2D lightMap;
      uniform float hasLightMap;
    `,
    surface: SUN_SURFACE,
  });
  addSurface(context, material);
  context.tilt.add(createCorona(context, maps[1], maps[2]));
  context.extent = 3.2;
}

export const WORLDS = {
  sun: {
    look: SUN_LOOK,
    maps(level) {
      return Object.values(sunFiles(level));
    },
    build: buildSun,
  },
};

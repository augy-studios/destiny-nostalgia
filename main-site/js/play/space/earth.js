// The Earth, for the Tower and Cosmodrome stops and behind the Moon: NASA's
// Blue Marble ground, one real day of cloud seen by satellite, the city
// lights of the Black Marble at night, sun glint on the open sea, and thin
// real air.

import { addSurface, createSurfaceMaterial } from "./surface.js";
import { EARTH_AIR } from "./atmosphere.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";

// The Earth's files at a level: ground colour, relief (its blue channel is the
// sea), cloud cover and night lights.
function earthFiles(level) {
  return {
    colour: sizedMap("earth-colour", level),
    relief: sizedMap("earth-relief", level),
    clouds: sizedMap("earth-clouds", level),
    lights: sizedMap("earth-lights", level),
  };
}

const EARTH_LOOK = {
  sun: [0.62, 0.3, 0.6],
  light: { sunStrength: 1.72, shading: "lambert", glintRoughness: 0.034 },
  faceLongitude: -22,
  roll: 23,
  inclination: 12,
  spin: 0,
};

// The slope a relief map's full range stands for is 1 / 25 (see the notes on
// the map); mountains are drawn this many times steeper than they are, as
// real ones hardly show from so far.
const RELIEF_STRENGTH = (1 / 25) * 5.5;

// Reading the maps and drawing the clouds. The clouds sit in the same shader as
// the ground so that they can cast shadows on it and take light from the side:
// cloudAt() reads the cover, and the cover a little way toward the Sun
// tells whether a cloud top stands in the light or behind its neighbour.
const EARTH_DECLARATIONS = `
uniform sampler2D colourMap;
uniform float hasColourMap;
uniform sampler2D reliefMap;
uniform float hasReliefMap;
uniform sampler2D cloudMap;
uniform float hasCloudMap;
uniform sampler2D lightsMap;
uniform float hasLightsMap;
uniform float cloudDrift;
float cloudAt(vec2 uv) {
  float cover = texture2D(cloudMap, uv).r;
  return cover * cover;
}
vec2 towardSunUv(float reach) {
  vec3 across = gSun - gPoint * dot(gSun, gPoint);
  vec3 east = eastOf(gPoint);
  vec3 north = cross(gPoint, east);
  float breadth = max(cos(gLatitude), 0.08);
  return vec2(dot(across, east) / breadth * 0.15915494, dot(across, north) * 0.31830989) * reach;
}
`;

const EARTH_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  albedo = readMap(colourMap, hasColourMap, vec3(0.004, 0.01, 0.028), vec3(0.09, 0.1, 0.05));
  float sea = 1.0 - smoothstep(0.02, 0.05, albedo.r);
  float height = dot(gLevel, gSun);
  if (hasReliefMap > 0.5) {
    sea = smoothstep(0.35, 0.75, texture2D(reliefMap, gUv).b);
    // Under a low Sun even true slopes throw long shade, so they are drawn less steep.
    addRelief(reliefMap, hasReliefMap, reliefStrength * (1.0 - sea) * mix(0.3, 1.0, smoothstep(0.0, 0.2, height)));
  }
  // Open water is nearly black from space.
  albedo *= 1.0 - 0.35 * sea;
  // Deserts: ochre, with the darker rock standing out from the sand.
  float desert = smoothstep(1.7, 2.6, albedo.r / max(albedo.b, 0.001)) * smoothstep(0.12, 0.3, albedo.r);
  float rock = pow(clamp(luminanceOf(albedo) / 0.34, 0.3, 1.3), 0.7);
  albedo = mix(albedo, albedo * rock * vec3(0.95, 1.0, 0.86), desert);
  // Ice sheets: whiter than the map, with faint streaks of drifted snow.
  float ice = smoothstep(0.5, 0.68, min(albedo.r, albedo.b));
  if (ice > 0.0) {
    float drifts = fbm(vec3(gPoint.x * 34.0 + gPoint.z * 60.0, gPoint.y * 26.0, gPoint.z * 150.0 - gPoint.x * 90.0));
    albedo = mix(albedo, vec3(0.86, 0.89, 0.92) * (0.8 + 0.4 * drifts), ice * 0.8);
  }
  shine = sea;
  if (hasCloudMap > 0.5) {
    float low = max(height, 0.12);
    vec2 shift = towardSunUv(0.0022 / low);
    gShadow = 1.0 - 0.8 * cloudAt(gUv + vec2(cloudDrift, 0.0) + shift);
  }
  if (hasLightsMap > 0.5) {
    float lamps = texture2D(lightsMap, gUv).r;
    lamps = lamps * lamps;
    emissive = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.82, 0.58), lamps) * lamps * gNight * 0.9;
  }
}
`;

const EARTH_CLOUDS = `
void finish(inout vec3 color, vec3 sunlight) {
  if (hasCloudMap < 0.5) {
    return;
  }
  vec2 uv = gUv + vec2(cloudDrift, 0.0);
  float cover = cloudAt(uv);
  float height = dot(gLevel, gSun);
  float beside = cloudAt(uv + towardSunUv(0.0022));
  float further = cloudAt(uv + towardSunUv(0.0075));
  float relief = clamp(1.0 + (cover - beside) * 1.3 + (cover - further) * 0.55, 0.3, 1.35);
  relief = mix(1.0, relief, 1.0 - 0.45 * smoothstep(0.3, 1.0, height));
  float day = max(height + 0.012, 0.0);
  // The last light on the tops, in a thin strip along the terminator, is orange.
  vec3 lastLight = mix(vec3(1.0, 0.52, 0.27) * 1.6, vec3(1.0), smoothstep(0.0, 0.06, height));
  vec3 highSun = airSunlight(height + 0.02) * lastLight * sunColour * sunStrength;
  vec3 skylight = sunStrength * vec3(0.045, 0.065, 0.1) * smoothstep(-0.03, 0.4, height);
  vec3 tops = (0.66 + 0.22 * cover + 0.17 * smoothstep(0.55, 0.95, cover)) * highSun * day * relief + skylight;
  float opaque = clamp(cover * 1.25, 0.0, 0.98);
  color = mix(color, tops, opaque);
}
`;

// Builds the Earth.
async function buildEarth(context) {
  const files = earthFiles(context.quality);
  const maps = await Promise.all([
    loadMap(context, files.colour, true),
    loadMap(context, files.relief, false),
    loadMap(context, files.clouds, false),
    loadMap(context, files.lights, false),
  ]);
  const cloudDrift = { value: 0 };
  const material = createSurfaceMaterial(context, {
    air: EARTH_AIR,
    uniforms: Object.assign(
      { cloudDrift, reliefStrength: { value: RELIEF_STRENGTH } },
      mapInputs("colourMap", maps[0]),
      mapInputs("reliefMap", maps[1]),
      mapInputs("cloudMap", maps[2]),
      mapInputs("lightsMap", maps[3])
    ),
    declarations: "uniform float reliefStrength;\n" + EARTH_DECLARATIONS,
    surface: EARTH_SURFACE,
    finish: EARTH_CLOUDS,
  });
  addSurface(context, material);
  context.updaters.push(function driftClouds(elapsedSeconds) {
    cloudDrift.value = -0.00012 * elapsedSeconds;
  });
}

export const WORLDS = {
  earth: {
    look: EARTH_LOOK,
    maps(level) {
      return Object.values(earthFiles(level));
    },
    build: buildEarth,
  },
};

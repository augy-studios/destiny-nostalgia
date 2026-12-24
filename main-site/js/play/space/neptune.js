// Neptune, for the Neomuna stop: a pale greenish-blue ball of gas with faint
// bands, the Great Dark Spot and the white methane clouds Voyager 2 saw in
// 1989. Its night side is black. That is the world before the Destiny tint of
// destiny-grades.js, which turns it a clear blue.

import { addSurface, createSurfaceMaterial } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";

const NEPTUNE_LOOK = {
  sun: [-0.35, 0.3, 0.6],
  light: { sunStrength: 1.28, shading: "gas", minnaert: 0.88, wrap: 0.08 },
  faceLongitude: -27,
  roll: 8,
  inclination: -20,
  spin: 0.004,
};

// Neptune's map file at a level.
function neptuneFile(level) {
  return sizedMap("neptune-colour", level);
}

// How red a spot is tells cloud from gas: the methane below swallows red
// light, and the white clouds float above it.
const NEPTUNE_DECLARATIONS = `
uniform sampler2D colourMap;
uniform float hasColourMap;
float cloudAt(vec2 uv) {
  return smoothstep(0.38, 0.75, texture2D(colourMap, uv).r);
}
`;

// The high clouds of Neptune run in long thin threads and throw their shadows
// on the blue deck some 50 to 100 km below (Voyager 2, PIA00058), so the ground
// is darkened where a cloud stands a little way toward the Sun.
const NEPTUNE_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  albedo = readMap(colourMap, hasColourMap, vec3(0.32, 0.51, 0.6), vec3(0.36, 0.56, 0.65));
  gShadow = smoothstep(-0.08, 0.14, dot(gLevel, gSun));
  float toEye = max(dot(gLevel, gView), 0.0);
  float high = 0.0;
  #if FINE_OCTAVES > 0
  float belt = smoothstep(0.52, 0.72, valueNoise(vec3(gPoint.x * 1.7, gPoint.y * 11.0, gPoint.z * 1.7) + 21.0));
  float fade = 1.0 - smoothstep(0.002, 0.004, gPixel);
  float threads = fbm(vec3(gPoint.x * 6.0, gPoint.y * 170.0, gPoint.z * 6.0));
  high = smoothstep(0.6, 0.78, threads) * belt * fade * 0.5;
  #endif
  if (hasColourMap > 0.5) {
    vec3 across = gSun - gPoint * dot(gSun, gPoint);
    vec3 east = eastOf(gPoint);
    vec2 shift = vec2(dot(across, east) / max(cos(gLatitude), 0.1) * 0.15915494, dot(across, cross(gPoint, east)) * 0.31830989) * 0.006;
    float cover = cloudAt(gUv);
    albedo *= 1.0 + 0.5 * cover;
    albedo *= 1.0 - 0.3 * max(cloudAt(gUv + shift) - cover, 0.0);
  }
  albedo = mix(albedo, vec3(0.85, 0.95, 1.0), high);
  // The rim is dim, and its last sliver thins out like haze.
  albedo *= 0.2 + 0.8 * pow(toEye, 0.6);
  gAlpha = smoothstep(0.0, 0.2, toEye);
  albedo *= mix(vec3(1.0), vec3(0.93, 1.0, 1.03), 1.0 - toEye);
}
`;

// Builds Neptune. The map holds the colours of the 2024 recalibration (Irwin
// and others), not the strong blue of the 1989 press pictures.
async function buildNeptune(context) {
  const texture = await loadMap(context, neptuneFile(context.quality), true);
  const material = createSurfaceMaterial(context, {
    flatten: 0.017,
    uniforms: mapInputs("colourMap", texture),
    declarations: NEPTUNE_DECLARATIONS,
    surface: NEPTUNE_SURFACE,
  });
  addSurface(context, material);
}

export const WORLDS = {
  neptune: {
    look: NEPTUNE_LOOK,
    maps(level) {
      return [neptuneFile(level)];
    },
    build: buildNeptune,
  },
};

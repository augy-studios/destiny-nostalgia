// Nessus as Destiny shows it: a round world under a pale mint sea of cloud, with
// dark red and green tablelands standing out of it. The Vex cut those
// lands into square blocks, so their coasts run in steps. The layout is taken
// from Destiny's own pictures of Nessus (see credits-nessus.md beside the maps).

import { addSurface, createSurfaceMaterial } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";

// The files of Nessus at a level: ground colour, relief (its blue channel is the
// height, 0 for the sea of cloud) and cloud cover.
function nessusFiles(level) {
  return {
    ground: sizedMap("nessus-ground", level),
    relief: sizedMap("nessus-relief", level),
    cloud: sizedMap("nessus-cloud", level),
  };
}

const NESSUS_LOOK = {
  sun: [0.6, 0.25, 0.7],
  light: { sunStrength: 1.65, shading: "lambert" },
  faceLongitude: -6,
  roll: 6,
  inclination: -16,
  spin: 0.0004,
};

// Thin green air. It is drawn a little deeper than the Earth's, as the lit
// edge of Nessus shines teal in Destiny, but still under a fiftieth of the radius.
// What the green gas does not scatter of red and blue it swallows, so sunlight that
// comes through stays white and the clouds do not turn pink.
const NESSUS_AIR = {
  top: 0.021,
  gas: [9, 37, 26],
  gasHeight: 0.0028,
  gasLoss: [28, 0, 11],
  haze: [12, 20, 17],
  hazeHeight: 0.0012,
  hazeLoss: [8, 0, 3],
  hazeForward: 0.6,
  skylight: 0.9,
  brightness: 1.2,
};

// The relief map's full range is a slope of 1 / 2, with the tablelands already
// drawn many times higher than life so that their steps show from space.
const RELIEF_STRENGTH = 0.45;
// How high the highest tableland stands, in radii, for the shadows it throws.
const TABLELAND_HEIGHT = 0.011;

// coverAt() reads the cloud; cloudOver() turns that cover into how much of the
// ground below is hidden. towardSunUv() is the step on the map toward the Sun, to
// tell which side of a cloud is lit. daylightAt() is how bright the day is where
// the Sun stands at a height (the sine of its angle over the horizon). After
// Destiny's pictures it is a wide, slow fade that reaches past the terminator:
// dim ground there, full light only where the Sun stands high.
const NESSUS_DECLARATIONS = `
uniform sampler2D groundMap;
uniform float hasGroundMap;
uniform sampler2D reliefMap;
uniform float hasReliefMap;
uniform sampler2D cloudMap;
uniform float hasCloudMap;
uniform float reliefStrength;
uniform float tablelandHeight;
float gLand;
float gCover;
vec3 gGroundTone;
float coverAt(vec2 uv) {
  return texture2D(cloudMap, uv).r;
}
float cloudOver(float cover) {
  return smoothstep(0.3, 0.84, cover);
}
float daylightAt(float height) {
  float risen = clamp((height + 0.24) / 1.24, 0.0, 1.0);
  // The last part lifts the cloud at the lit edge to near white.
  return pow(risen, 1.75) * (1.0 + 0.35 * smoothstep(0.5, 1.0, height));
}
vec2 towardSunUv(float reach) {
  vec3 across = gSun - gPoint * dot(gSun, gPoint);
  vec3 east = eastOf(gPoint);
  vec3 north = cross(gPoint, east);
  float breadth = max(cos(gLatitude), 0.08);
  return vec2(dot(across, east) / breadth * 0.15915494, dot(across, north) * 0.31830989) * reach;
}
`;

const NESSUS_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  albedo = readMap(groundMap, hasGroundMap, vec3(0.03, 0.05, 0.04), vec3(0.14, 0.04, 0.03));
  // Without the relief map there is no telling land from sea: all is cloud.
  gLand = 0.0;
  if (hasReliefMap > 0.5) {
    gLand = smoothstep(0.08, 0.3, texture2D(reliefMap, gUv).b);
    addRelief(reliefMap, hasReliefMap, reliefStrength);
    gShadow = reliefShadow(reliefMap, hasReliefMap, tablelandHeight);
  }
  addFineRelief(150.0, 0.1 * gLand);
  gGroundTone = albedo;
  gCover = 0.5;
  if (hasCloudMap > 0.5) {
    gCover = coverAt(gUv);
    float low = max(dot(gLevel, gSun), 0.15);
    gShadow *= 1.0 - 0.6 * gLand * cloudOver(coverAt(gUv + towardSunUv(0.0035 / low)));
  } else {
    gCover = fbm(gPoint * 5.0);
  }
}
`;

// The cloud. Between the lands it is a deep sea, from dark teal where it is
// thin to near white where it stands thick; over the lands only its thicker
// parts hide the ground, in wisps. The lands throw their shadows on the sea.
//
// The night side is not black. As in Destiny's pictures it keeps a very dim
// blue-green light, in which the red lands and golden lines can just be made out.
const NESSUS_CLOUDS = `
void finish(inout vec3 color, vec3 sunlight) {
  float beside = gCover;
  float further = gCover;
  if (hasCloudMap > 0.5) {
    beside = coverAt(gUv + towardSunUv(0.004));
    further = coverAt(gUv + towardSunUv(0.013));
  }
  float height = dot(gLevel, gSun);
  float grain = (fbm(gPoint * 170.0) - 0.5) * (1.0 - smoothstep(0.15, 0.5, gPixel * 170.0));
  float cover = clamp(gCover + grain * 0.12, 0.0, 1.0);
  float relief = clamp(1.0 + (gCover - beside) * 1.7 + (gCover - further) * 0.9, 0.4, 1.4);
  vec3 deep = vec3(0.075, 0.175, 0.14);
  vec3 middle = vec3(0.27, 0.45, 0.375);
  vec3 bright = vec3(0.76, 0.9, 0.82);
  vec3 tone = mix(deep, middle, smoothstep(0.08, 0.5, cover));
  tone = mix(tone, bright, smoothstep(0.4, 1.0, cover));
  // Shadows melt away toward the terminator, where the light comes from the whole
  // sky, and on cloud thick enough to stand as high as the lands.
  float softened = max(0.25 + 0.6 * gLand, 1.0 - smoothstep(0.02, 0.35, height));
  float shade = mix(gShadow, 1.0, max(softened, 0.85 * smoothstep(0.45, 0.72, cover)));
  float daylight = daylightAt(height);
  vec3 day = sunColour * sunStrength * airSunlight(max(height, 0.2)) * daylight;
  // The ground came in lit by the plain Sun, which stops at the terminator.
  // Give it the light that reaches past there too.
  color += gGroundTone * day * (1.0 - smoothstep(0.0, 0.3, height)) * 0.8;
  vec3 cloud = tone * day * relief * shade;
  float hidden = mix(1.0, cloudOver(cover) * 0.96, gLand);
  color = mix(color, cloud, hidden);
  vec3 nightTone = mix(gGroundTone * 2.3, tone, hidden);
  color += nightTone * vec3(0.006, 0.015, 0.019) * (1.0 - smoothstep(-0.1, 0.5, height));
}
`;

// Builds Nessus.
async function buildNessus(context) {
  const files = nessusFiles(context.quality);
  const maps = await Promise.all([
    loadMap(context, files.ground, true),
    loadMap(context, files.relief, false),
    loadMap(context, files.cloud, false),
  ]);
  const material = createSurfaceMaterial(context, {
    air: NESSUS_AIR,
    uniforms: Object.assign(
      { reliefStrength: { value: RELIEF_STRENGTH }, tablelandHeight: { value: TABLELAND_HEIGHT } },
      mapInputs("groundMap", maps[0]),
      mapInputs("reliefMap", maps[1]),
      mapInputs("cloudMap", maps[2])
    ),
    declarations: NESSUS_DECLARATIONS,
    surface: NESSUS_SURFACE,
    finish: NESSUS_CLOUDS,
  });
  addSurface(context, material);
}

export const WORLDS = {
  nessus: {
    look: NESSUS_LOOK,
    maps(level) {
      return Object.values(nessusFiles(level));
    },
    build: buildNessus,
  },
};

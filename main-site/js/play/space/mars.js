// Mars and its little moon Phobos, both from real measurements: Viking's
// ground colour toned to match later calibrated pictures, the heights of the
// MOLA laser altimeter, and the thin clouds and winter frost that Mars Global
// Surveyor saw. Phobos has its true lumpy shape, with the great
// crater Stickney.

import { addSurface, createSurfaceMaterial, createSurfaceMesh } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";

/* Mars. */

// The files of Mars and Phobos at a level.
function marsFiles(level) {
  return {
    colour: sizedMap("mars-colour", level),
    relief: sizedMap("mars-normal", level),
    clouds: sizedMap("mars-clouds", level),
    phobosColour: sizedMap("phobos-colour", level),
    phobosShape: sizedMap("phobos-shape", level),
  };
}

const MARS_LOOK = {
  sun: [-0.55, 0.3, 0.7],
  light: { sunStrength: 1.85, shading: "lambert" },
  faceLongitude: -57,
  roll: 22,
  inclination: -3,
  spin: 0.0003,
};

// Mars's air is about a hundredth of the Earth's; what shows at the edge is
// fine dust, up to some 40 km, a little paler and bluer than the ground.
const MARS_AIR = {
  top: 0.022,
  gas: [0.4, 0.6, 0.9],
  gasHeight: 0.0033,
  gasLoss: [0, 0, 0],
  haze: [13, 12, 10.5],
  hazeHeight: 0.0029,
  hazeLoss: [0.8, 2.4, 5.0],
  hazeForward: 0.55,
  skylight: 0.6,
  brightness: 0.9,
};

// How many times steeper than life the ground is drawn: real slopes hardly
// show on a whole globe.
const MARS_EXAGGERATION = 2.5;

// The full range of the relief map is a slope of 1 / 12, and its blue channel
// spans 29.4 km of height, 0.0087 of the radius (see credits-mars.md beside the maps).
const MARS_DECLARATIONS = `
uniform sampler2D colourMap;
uniform float hasColourMap;
uniform sampler2D reliefMap;
uniform float hasReliefMap;
uniform sampler2D cloudMap;
uniform float hasCloudMap;
uniform float exaggeration;
`;

const MARS_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  albedo = readMap(colourMap, hasColourMap, vec3(0.12, 0.08, 0.055), vec3(0.32, 0.19, 0.11));
  addRelief(reliefMap, hasReliefMap, exaggeration / 12.0);
}
`;

// The clouds are thin ice haze: they whiten what is under them and soften its
// relief. The map holds the square root of the cover, winter frost in the far
// south included. North of the frost the cover is torn into streaks drawn out
// along the wind, so that thin haze breaks up into wisps with bare ground between
// them. Only the caps over the great volcanoes, which all lie west of about 90
// degrees west, stay thick and white.
const MARS_CLOUDS = `
void finish(inout vec3 color, vec3 sunlight) {
  if (hasCloudMap < 0.5) {
    return;
  }
  float cover = texture2D(cloudMap, gUv).r;
  cover *= cover;
  float frost = 1.0 - smoothstep(-0.87, -0.7, gLatitude);
  if (cover > 0.004 && frost < 1.0) {
    float bend = valueNoise(gPoint * 11.0);
    float streaks = fbm(gPoint * vec3(24.0, 46.0, 24.0) + vec3(bend, bend * 2.5, bend));
    float torn = smoothstep(0.28, 0.74, streaks);
    float nearVolcanoes = 1.0 - smoothstep(-1.68, -1.48, gLongitude);
    float thick = smoothstep(0.2, 0.7, cover) * mix(0.3, 1.0, nearVolcanoes);
    cover = mix(cover * mix(0.55 * torn, 0.6 + 0.3 * torn, thick), cover * 0.85, frost);
  } else {
    cover *= 0.85;
  }
  float day = max(dot(gLevel, gSun) + 0.02, 0.0);
  float relief = mix(sunlit(gNormal), day, 0.5);
  vec3 tops = vec3(0.42, 0.405, 0.39) * sunlight * relief;
  color = mix(color, tops, cover);
}
`;

// Builds Mars, with Phobos going round it.
async function buildMars(context) {
  const files = marsFiles(context.quality);
  const maps = await Promise.all([
    loadMap(context, files.colour, true),
    loadMap(context, files.relief, false),
    loadMap(context, files.clouds, false),
    loadMap(context, files.phobosColour, true),
    loadMap(context, files.phobosShape, false),
  ]);
  const material = createSurfaceMaterial(context, {
    air: MARS_AIR,
    uniforms: Object.assign(
      { exaggeration: { value: MARS_EXAGGERATION } },
      mapInputs("colourMap", maps[0]),
      mapInputs("reliefMap", maps[1]),
      mapInputs("cloudMap", maps[2])
    ),
    declarations: MARS_DECLARATIONS,
    surface: MARS_SURFACE,
    finish: MARS_CLOUDS,
  });
  addSurface(context, material);
  context.tilt.add(createPhobos(context, maps[3], maps[4]));
}

/* Phobos. */

// Where Phobos starts and how big it is drawn, in radii of Mars. It is drawn far
// larger than life (really 0.0033) and nearer, so that its shape can be seen.
const PHOBOS_ORBIT_RADIUS = 1.35;
const PHOBOS_SIZE = 0.1;
const PHOBOS_START_ANGLE = -3.35;
const PHOBOS_ORBIT_SPEED = 0.0008;

// Phobos's shape: the height map's blue channel runs from 0.737 to 1.26 mean
// radii (11.1 km). Without the map it is a plain egg of the right three lengths.
const PHOBOS_SHAPE = `
uniform sampler2D shapeMap;
uniform float hasShapeMap;
vec3 displace(vec3 direction) {
  vec3 unit = normalize(direction);
  if (hasShapeMap < 0.5) {
    return unit / length(unit / vec3(1.17, 0.82, 1.03));
  }
  vec2 place = vec2(atan(-unit.z, unit.x) * 0.15915494 + 0.5, asin(clamp(unit.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  return unit * (0.7367 + 0.5233 * textureLod(shapeMap, place, 0.0).b);
}
`;

// Dark reddish-grey dust, with the fan of paler, bluer ground that lies to the
// east of Stickney. lumpShadow() walks from a point toward the Sun and tells
// how much of the way clears the rest of the little world, so that Stickney's
// rim throws its shadow over the floor.
const PHOBOS_SURFACE = `
uniform sampler2D colourMap;
uniform float hasColourMap;
float radiusToward(vec3 unit) {
  return 0.7367 + 0.5233 * textureLod(shapeMap, uvOf(unit), 1.0).b;
}
float lumpShadow(vec3 place) {
  float open = 1.0;
  #if SHADOW_STEPS > 0
  for (int index = 1; index <= SHADOW_STEPS; index++) {
    float along = 0.05 + 0.9 * pow(float(index) / float(SHADOW_STEPS), 1.6);
    vec3 point = place + gSun * along;
    float radius = length(point);
    open = min(open, 1.0 + (radius - radiusToward(point / radius) + 0.006) / (along * 0.12));
  }
  #endif
  return clamp(open, 0.0, 1.0);
}
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  float grey = 0.216;
  if (hasColourMap > 0.5) {
    grey = texture2D(colourMap, gUv).g;
  }
  grey = pow(grey / 0.216, 0.9);
  vec2 fromFan = vec2(gLongitude + 0.42, gLatitude - 0.08) * vec2(1.0, 1.25);
  float fan = 1.0 - smoothstep(0.16, 0.46, length(fromFan) + 0.12 * fbm(gPoint * 7.0));
  vec3 dust = mix(vec3(0.248, 0.203, 0.178), vec3(0.315, 0.29, 0.272), fan);
  albedo = dust * grey;
  if (hasShapeMap > 0.5) {
    float radius = 0.7367 + 0.5233 * texture2D(shapeMap, gUv).b;
    gShadow = lumpShadow(gGround);
    addRelief(shapeMap, hasShapeMap, 1.0 / radius);
  } else {
    gNormal = normalize(gGround / vec3(1.369, 0.672, 1.061));
  }
  gLevel = gNormal;
  addCraters(9.0, 0.5, 0.2);
  addFineRelief(26.0, 0.06);
}
`;

// Phobos: it goes round eastward over the equator and always keeps the same
// face to Mars, as the real one does. Mars lights its night side very faintly.
function createPhobos(context, colourTexture, shapeTexture) {
  const THREE = context.THREE;
  const towardMars = { value: new THREE.Vector3(1, 0, 0) };
  const material = createSurfaceMaterial(context, {
    light: { sunStrength: 0.8, shading: "lunar", fillColour: 0xd09a70, fillStrength: 0.012 },
    uniforms: Object.assign({ fillDirection: towardMars }, mapInputs("colourMap", colourTexture), mapInputs("shapeMap", shapeTexture)),
    displace: PHOBOS_SHAPE,
    surface: PHOBOS_SURFACE,
  });
  const moon = createSurfaceMesh(context, material, context.quality.segments);
  moon.scale.setScalar(PHOBOS_SIZE);
  moon.position.set(PHOBOS_ORBIT_RADIUS, 0, 0);
  // Longitude 0 of the map is +x, so half a turn faces it to Mars.
  moon.rotation.y = Math.PI;
  const orbit = new THREE.Group();
  orbit.add(moon);

  // Puts Phobos where it is after so many seconds.
  function movePhobos(elapsedSeconds) {
    orbit.rotation.y = PHOBOS_START_ANGLE + elapsedSeconds * PHOBOS_ORBIT_SPEED;
  }
  movePhobos(0);
  context.updaters.push(movePhobos);

  // Before each drawing: finds which way Mars lies, for its light.
  const moonPlace = new THREE.Vector3();
  moon.onBeforeRender = function aimMarsLight() {
    moonPlace.setFromMatrixPosition(moon.matrixWorld);
    towardMars.value.setFromMatrixPosition(context.group.matrixWorld).sub(moonPlace).normalize();
  };
  return orbit;
}

export const WORLDS = {
  mars: {
    look: MARS_LOOK,
    maps(level) {
      return Object.values(marsFiles(level));
    },
    build: buildMars,
  },
};

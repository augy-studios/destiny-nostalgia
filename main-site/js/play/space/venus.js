// Venus: an unbroken deck of pale sulphuric cloud, almost without marks in
// visible light. The few marks it has, the streaks that bend back toward the
// poles, come from Mariner 10's pictures.

import { addSurface, createSurfaceMaterial } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";
import { DESTINY_TINT } from "./destiny-grades.js";

// Venus's cloud map at a level.
function venusFile(level) {
  return sizedMap("venus-colour", level);
}

const VENUS_LOOK = {
  sun: [-0.6, 0.25, 0.65],
  light: { sunStrength: 1.48, shading: "gas", minnaert: 1, wrap: 0.16 },
  faceLongitude: 25,
  roll: 3,
  inclination: 6,
  spin: 0.004,
};

// How much the light and dark of the cloud map is drawn out, 1 being as Mariner 10
// saw it. Destiny's Venus has plain dark streaks, so this belongs to its tint
// (destiny-grades.js); it works on the clouds alone and not on the shading of the ball.
const CLOUD_CONTRAST = 1 + 2.2 * DESTINY_TINT;

// The cloud deck is so thick and so bright that light wanders sideways inside
// it. That does two things a plain lit ball does not: the edge facing the
// Sun grows dimmer, as MESSENGER saw it, and the evening line is broad and
// turns a little warmer.
const VENUS_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  albedo = readMap(colourMap, hasColourMap, vec3(0.8, 0.74, 0.6), vec3(0.88, 0.82, 0.68));
  // About the middle brightness of the map.
  albedo *= pow(luminanceOf(albedo) / 0.85, cloudContrast - 1.0);
  float toEye = max(dot(gLevel, gView), 0.0);
  albedo *= 0.3 + 0.7 * pow(toEye, 0.5);
  float height = dot(gLevel, gSun);
  gShadow = smoothstep(-0.16, 0.22, height);
  float evening = 1.0 - smoothstep(-0.05, 0.4, height);
  albedo *= mix(vec3(1.0), vec3(1.0, 0.93, 0.8), evening);
}
`;

// Builds Venus.
async function buildVenus(context) {
  const texture = await loadMap(context, venusFile(context.quality), true);
  const material = createSurfaceMaterial(context, {
    uniforms: Object.assign({ cloudContrast: { value: CLOUD_CONTRAST } }, mapInputs("colourMap", texture)),
    declarations: `
      uniform sampler2D colourMap;
      uniform float hasColourMap;
      uniform float cloudContrast;
    `,
    surface: VENUS_SURFACE,
  });
  addSurface(context, material);
}

export const WORLDS = {
  venus: {
    look: VENUS_LOOK,
    maps(level) {
      return [venusFile(level)];
    },
    build: buildVenus,
  },
};

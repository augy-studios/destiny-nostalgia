// The two airless rock worlds: the Moon and Mercury. Dust lit by one white
// Sun, with no air, no glow and black shadows. Colour, slopes and heights all
// come from the spacecraft that mapped them (LRO and MESSENGER).

import { addSurface, createSurfaceMaterial } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";

const MOON_LOOK = {
  sun: [0.9, 0.18, 0.4],
  // The fill is earthshine: the journey points it at the Earth.
  light: { sunStrength: 1.2, shading: "lunar", fillColour: 0xd6e2f8, fillStrength: 0.015 },
  faceLongitude: -8,
  roll: 6,
  inclination: -28,
  spin: 0,
};

const MERCURY_LOOK = {
  sun: [-0.7, 0.2, 0.55],
  // MESSENGER's flyby photographs, taken from about this angle to the Sun,
  // darken steadily from the edge to the terminator, which "lambert" matches
  // better than the flatter "lunar".
  light: { sunStrength: 1.1, shading: "lambert" },
  faceLongitude: -22,
  roll: 0,
  inclination: -12,
  spin: 0,
};

// The numbers that differ between the two worlds.
//   slopeStrength  the slope a full reading of the slope map stands for is 1/3,
//                  so 1/3 is true to life and more is steeper
//   heightRange    how far white stands above black on the height map, in radii
//                  of the world: 14 km on the Moon, 10 km on Mercury
//   smallCraters   how deep the craters too small for the maps are
//   mapSharpness   how many levels finer than usual the colour map is read:
//                  about a third of a level keeps small bright craters crisp
//                  when the world is small on screen, one or more would make
//                  them flicker
const MOON_GROUND = { slopeStrength: 0.42, heightRange: 0.0081 * 1.25, smallCraters: 0.3, mapSharpness: 0.3 };
const MERCURY_GROUND = { slopeStrength: 0.55, heightRange: 0.0041 * 1.65, smallCraters: 0.3, mapSharpness: 0.35 };

// The files of a world at a level: colour, slopes and, where the plan has them for
// relief shadows, heights (null where it leaves them out).
function groundFiles(name, level) {
  return {
    colour: sizedMap(name + "-colour", level),
    slopes: sizedMap(name + "-normal", level),
    heights: sizedMap(name + "-height", level),
  };
}

// The same files as a plain list, for the offline copy.
function groundFileList(name, level) {
  return Object.values(groundFiles(name, level)).filter((file) => {
    return file !== null;
  });
}

const GROUND_DECLARATIONS = `
uniform sampler2D colourMap;
uniform float hasColourMap;
uniform sampler2D slopeMap;
uniform float hasSlopeMap;
uniform sampler2D heightMap;
uniform float hasHeightMap;
uniform float slopeStrength;
uniform float heightRange;
uniform float smallCraters;
uniform float mapSharpness;
`;

// Colour and slopes from the maps, then finer craters and grit where the
// camera is close enough to see them. Without a slope map the shader makes
// larger craters of its own, so the world never looks like a smooth ball.
const GROUND_SURFACE = `
void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
  if (hasColourMap > 0.5) {
    albedo = texture2D(colourMap, gUv, -mapSharpness).rgb;
  } else {
    albedo = readMap(colourMap, hasColourMap, vec3(0.2), vec3(0.4));
  }
  addRelief(slopeMap, hasSlopeMap, slopeStrength);
  if (hasSlopeMap < 0.5) {
    addCraters(5.0, 0.6, 0.6);
    addCraters(13.0, 0.6, 0.6);
  }
  #if FINE_OCTAVES > 0
  addCraters(70.0, 0.5, smallCraters);
  addFineRelief(150.0, 0.05);
  #endif
  gShadow = reliefShadow(heightMap, hasHeightMap, heightRange);
}
`;

// Loads a world's maps and adds its ground.
async function buildGround(context, name, ground) {
  const files = groundFiles(name, context.quality);
  const maps = await Promise.all([
    loadMap(context, files.colour, true),
    loadMap(context, files.slopes, false),
    loadMap(context, files.heights, false),
  ]);
  const material = createSurfaceMaterial(context, {
    uniforms: Object.assign(
      {
        slopeStrength: { value: ground.slopeStrength },
        heightRange: { value: ground.heightRange },
        smallCraters: { value: ground.smallCraters },
        mapSharpness: { value: ground.mapSharpness },
      },
      mapInputs("colourMap", maps[0]),
      mapInputs("slopeMap", maps[1]),
      mapInputs("heightMap", maps[2])
    ),
    declarations: GROUND_DECLARATIONS,
    surface: GROUND_SURFACE,
    hasGreyHeights: true,
  });
  addSurface(context, material);
}

export const WORLDS = {
  moon: {
    look: MOON_LOOK,
    maps(level) {
      return groundFileList("moon", level);
    },
    build(context) {
      return buildGround(context, "moon", MOON_GROUND);
    },
  },
  mercury: {
    look: MERCURY_LOOK,
    maps(level) {
      return groundFileList("mercury", level);
    },
    build(context) {
      return buildGround(context, "mercury", MERCURY_GROUND);
    },
  },
};

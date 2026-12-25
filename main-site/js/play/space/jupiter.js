// Jupiter and two of its moons, Io and Europa. Jupiter wears Cassini's map of
// December 2000, Io the colour mosaic of the Galileo and Voyager pictures, and
// Europa the grey mosaic of the same two, tinted to its natural colours.
// Neither moon has air, so their edges are sharp and their night sides black
// but for a little light from Jupiter.
//
// No moon's shadow is drawn on Jupiter: from where the Sun, Io and Europa stand
// on this route, both shadows miss it.

import { addSurface, createSurfaceMaterial } from "./surface.js";
import { loadMap, mapInputs } from "./maps.js";
import { sizedMap } from "./levels.js";
import { NOISE_GLSL, surfacePoint } from "./noise.js";

// The front is chosen so that the Great Red Spot shows beside Io and Europa.
const JUPITER_LOOK = {
  sun: [0.55, 0.25, 0.7],
  light: { sunStrength: 1.42, shading: "gas", minnaert: 1, wrap: 0.05 },
  faceLongitude: -10,
  roll: 3,
  inclination: 6,
  spin: 0.002,
};

// The moons use the "gas" law too: ground as bright as theirs keeps a rounder look
// than the Moon's dark dust. On both the fill is Jupiter-shine: the journey points
// it at Jupiter.
// Io shows the side with the red ring of Pele.
const IO_LOOK = {
  sun: [0.5, 0.4, 0.62],
  light: { sunStrength: 1.06, shading: "gas", minnaert: 1, fillColour: 0xffe6c8, fillStrength: 0.008 },
  faceLongitude: 140,
  roll: 0,
  inclination: -4,
  spin: 0,
};

// Europa shows the side Galileo saw best, with the long arcs of its cracks.
const EUROPA_LOOK = {
  sun: [-0.78, 0.12, 0.6],
  light: { sunStrength: 1.24, shading: "gas", minnaert: 1, fillColour: 0xffe6c8, fillStrength: 0.006 },
  faceLongitude: 164,
  roll: 0,
  inclination: 8,
  spin: 0,
};

// The full range of each relief map stands for a slope of 1 / 3.2 on Io and
// 1 / 14 on Europa. Europa's ridges are only a few hundred metres high, so they
// are drawn steeper than they are; Io's mountains are left nearly true.
const IO_RELIEF_STRENGTH = (1 / 3.2) * 1.3;
const EUROPA_RELIEF_STRENGTH = (1 / 14) * 2.4;

// How far the highest point of Io's relief map stands above the lowest, in
// radii of Io, raised as much as the slopes are.
const IO_HEIGHT_RANGE = 0.0057 * 1.3;

// lowSun() darkens the ground step by step as the Sun sinks, the way a
// spacecraft's camera records it: without it the day side looks evenly lit all
// the way to the terminator. `depth` is how much is lost right at sunset.
const COLOUR_DECLARATIONS = `
uniform sampler2D colourMap;
uniform float hasColourMap;
float lowSun(float depth) {
  return 1.0 - depth * (1.0 - smoothstep(-0.1, 0.75, dot(gLevel, gSun)));
}
`;

// smoothDay() keeps ground past the terminator dark, however its slopes lean.
const RELIEF_DECLARATIONS = `
uniform sampler2D reliefMap;
uniform float hasReliefMap;
uniform float reliefStrength;
float smoothDay() {
  return smoothstep(-0.05, 0.02, dot(gLevel, gSun));
}
`;

// The files of each world at a level.
function jupiterFiles(level) {
  return { colour: sizedMap("jupiter-colour", level) };
}

function ioFiles(level) {
  return {
    colour: sizedMap("io-colour", level),
    relief: sizedMap("io-normal", level),
  };
}

function europaFiles(level) {
  return {
    colour: sizedMap("europa-colour", level),
    relief: sizedMap("europa-normal", level),
  };
}

// Builds Jupiter, flattened as it really is.
async function buildJupiter(context) {
  const texture = await loadMap(context, jupiterFiles(context.quality).colour, true);
  const material = createSurfaceMaterial(context, {
    flatten: 0.065,
    uniforms: mapInputs("colourMap", texture),
    declarations: COLOUR_DECLARATIONS,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        albedo = readMap(colourMap, hasColourMap, vec3(0.35, 0.25, 0.17), vec3(0.62, 0.56, 0.46));
        gShadow = lowSun(0.6);
      }
    `,
  });
  addSurface(context, material);
}

// Loads a moon's two maps and adds its surface. `files` is { colour, relief };
// `surface` is the GLSL surface() that uses them.
async function buildMoon(context, files, reliefStrength, surface) {
  const maps = await Promise.all([loadMap(context, files.colour, true), loadMap(context, files.relief, false)]);
  const material = createSurfaceMaterial(context, {
    uniforms: Object.assign(
      { reliefStrength: { value: reliefStrength } },
      mapInputs("colourMap", maps[0]),
      mapInputs("reliefMap", maps[1])
    ),
    declarations: COLOUR_DECLARATIONS + RELIEF_DECLARATIONS,
    surface,
  });
  addSurface(context, material);
}

// Where Io's plume stands and how high it is, in radii of Io. It rises over
// Svarog Patera because, as the journey shows Io, that volcano lies at the sunlit edge
// with black space behind it. No plume has been photographed there; the size (about
// 160 km) and the look follow the one Galileo saw over Pillan in 1997.
const PLUME_LATITUDE = -48.3;
const PLUME_LONGITUDE = 92.5;
const PLUME_HEIGHT = 0.088;

// Adds the plume of one volcano: a small umbrella of gas and frost, faint and
// bluish, with a bright foot, that shows at Io's edge. It is one flat square that
// always turns its face to the camera and stands straight up from the ground.
// It fades away where the volcano faces the camera and where the Sun is down.
function addPlume(context) {
  const THREE = context.THREE;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      sunDirection: context.shared.sunDirection,
      vent: { value: surfacePoint(THREE, PLUME_LATITUDE, PLUME_LONGITUDE) },
      plumeHeight: { value: PLUME_HEIGHT },
    },
    vertexShader: `
      uniform vec3 vent;
      uniform vec3 sunDirection;
      uniform float plumeHeight;
      varying vec2 vPlace;
      varying float vLight;
      void main() {
        vec3 foot = (modelMatrix * vec4(vent, 1.0)).xyz;
        vec3 up = normalize(mat3(modelMatrix) * vent);
        vec3 toCamera = normalize(cameraPosition - foot);
        vec3 side = normalize(cross(up, toCamera));
        float ioRadius = length(modelMatrix[0].xyz);
        vPlace = vec2(position.x * 3.2, position.y * 1.4 + 0.6);
        float facing = abs(dot(up, toCamera));
        vLight = (1.0 - smoothstep(0.2, 0.42, facing)) * smoothstep(0.02, 0.2, dot(up, sunDirection));
        vec3 fromIo = up + (side * vPlace.x + up * vPlace.y) * plumeHeight;
        gl_Position = projectionMatrix * viewMatrix * vec4(modelMatrix[3].xyz + fromIo * ioRadius, 1.0);
      }`,
    defines: { OCTAVES: context.quality.octaves },
    fragmentShader: `
      ${NOISE_GLSL}
      varying vec2 vPlace;
      varying float vLight;
      void main() {
        float reach = length(vec2(vPlace.x / 1.25, max(vPlace.y, 0.0)));
        float angle = atan(vPlace.x, vPlace.y + 0.12);
        float uneven = fbm(vec3(vPlace * 3.0, 2.0));
        float filaments = fbm(vec3(angle * 7.0, reach * 2.5, 9.0));
        float edge = 0.72 + 0.4 * uneven;
        float dome = 1.0 - smoothstep(0.25, 1.0, reach / edge);
        float canopy = smoothstep(0.3, 0.75, reach / edge) * dome;
        float veil = (dome * 0.4 + canopy * 0.9) * (0.35 + 1.3 * filaments * uneven * 2.0);
        float width = 0.07 + 0.16 * max(vPlace.y, 0.0);
        float aside = vPlace.x / width;
        float column = exp(-aside * aside) * (1.0 - smoothstep(0.1, 0.8, vPlace.y));
        float glow = exp(-dot(vPlace, vPlace) * 9.0);
        float light = (veil * 0.5 + column * 0.5 + glow * 0.9) * smoothstep(-0.1, 0.04, vPlace.y) * vLight;
        gl_FragColor = vec4(vec3(0.075, 0.115, 0.23) * light, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  context.spinner.add(mesh);
}

// Builds Io: sulphur and frost, volcanic pits, a few lone mountains whose
// shadows reach far at sunset, and a small plume at the edge.
async function buildIo(context) {
  await buildMoon(context, ioFiles(context.quality), IO_RELIEF_STRENGTH, `
    void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
      albedo = readMap(colourMap, hasColourMap, vec3(0.45, 0.36, 0.17), vec3(0.72, 0.62, 0.38));
      addRelief(reliefMap, hasReliefMap, reliefStrength);
      addFineRelief(90.0, 0.03);
      gShadow = reliefShadow(reliefMap, hasReliefMap, ${IO_HEIGHT_RANGE.toFixed(5)}) * smoothDay() * lowSun(0.35);
    }
  `);
  addPlume(context);
}

// Builds Europa: off-white ice under a net of thin rust-brown ridges. The relief
// is calmed where the Sun is low, or this very smooth moon would get a ragged
// terminator.
async function buildEuropa(context) {
  await buildMoon(context, europaFiles(context.quality), EUROPA_RELIEF_STRENGTH, `
    void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
      albedo = readMap(colourMap, hasColourMap, vec3(0.5, 0.44, 0.37), vec3(0.7, 0.68, 0.62));
      float calm = mix(0.45, 1.0, smoothstep(0.0, 0.4, dot(gLevel, gSun)));
      addRelief(reliefMap, hasReliefMap, reliefStrength * calm);
      addFineRelief(150.0, 0.025 * calm);
      gShadow = smoothDay() * lowSun(0.7);
    }
  `);
}

export const WORLDS = {
  io: {
    look: IO_LOOK,
    maps(level) {
      return Object.values(ioFiles(level));
    },
    build: buildIo,
  },
  europa: {
    look: EUROPA_LOOK,
    maps(level) {
      return Object.values(europaFiles(level));
    },
    build: buildEuropa,
  },
  jupiter: {
    look: JUPITER_LOOK,
    maps(level) {
      return Object.values(jupiterFiles(level));
    },
    build: buildJupiter,
  },
};

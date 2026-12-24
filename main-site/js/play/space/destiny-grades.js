// The Destiny tint of Destinillion's worlds. The maps are real; this file lays the
// colour mood that Destiny gives each world over the lit ground, as hue,
// so craters, cloud and bands keep their own steps of brightness. It also says how the
// thin sunlit line along a world's edge looks.
//
// Nessus, Kepler and the Reef are missing here on purpose: they are built in
// their own colours already and need no tint.

// How much of the tint shows on every world at once: 1 as set below, 0.5 half as
// much, 0 the plain worlds. This is the one number to change for "a bit less".
export const DESTINY_TINT = 1;

// Per world (its body id):
//   strength      how much of the grade shows, 0 to 1
//   lights, middles, shadows   what the red, green and blue of bright, middling
//                 and dark ground are multiplied by, in linear light. They change
//                 the hue and hardly the brightness
//   saturation    1 keeps the strength of the map's own colours
//   contrast      above 1, dark ground gets darker and bright ground brighter
//   gain          multiplies the brightness
//   edge          the sunlit line round a world: { colour, strength, width }, the width
//                 in radii of the world. Rocks have none
//   isGlowing     true for the Sun, whose line runs all the way round
//   keepReds      how much of the tint red ground is spared, 0 (or left out) to 1
//   keepsNight    true where city lights must keep their warm colour
const WORLD_GRADES = {
  earth: {
    strength: 0.75,
    lights: [0.82, 1.04, 1.2],
    middles: [0.67, 1.02, 1.43],
    shadows: [0.55, 1.0, 1.52],
    saturation: 1.12,
    contrast: 1.1,
    gain: 1,
    edge: { colour: 0x6fb0f5, strength: 0.3, width: 0.012 },
    keepsNight: true,
  },
  moon: {
    strength: 0.6,
    lights: [1.02, 1.0, 0.99],
    middles: [0.93, 1.01, 1.15],
    shadows: [0.82, 1.02, 1.4],
    saturation: 1,
    contrast: 1.12,
    gain: 1,
    edge: { colour: 0xc9c6d2, strength: 0.06, width: 0.006 },
  },
  venus: {
    strength: 0.95,
    lights: [1.32, 0.88, 0.22],
    middles: [1.42, 0.86, 0.26],
    shadows: [1.4, 0.88, 0.32],
    saturation: 1.25,
    contrast: 1.5,
    gain: 0.42,
    edge: { colour: 0xfbe39a, strength: 0.4, width: 0.005 },
  },
  mercury: {
    strength: 0.9,
    lights: [1.38, 0.93, 0.49],
    middles: [1.52, 0.88, 0.47],
    shadows: [1.56, 0.86, 0.56],
    saturation: 1.1,
    contrast: 1.25,
    gain: 1,
    edge: { colour: 0xf0b56a, strength: 0.14, width: 0.008 },
  },
  sun: {
    strength: 0.75,
    lights: [0.85, 1.07, 1.6],
    middles: [0.99, 1.01, 1.04],
    shadows: [1.23, 0.77, 0.68],
    saturation: 1.12,
    contrast: 1.3,
    gain: 1.0,
    edge: { colour: 0xff8a3c, strength: 0.35, width: 0.05 },
    isGlowing: true,
  },
  mars: {
    strength: 0.87,
    lights: [1.25, 0.92, 0.46],
    middles: [1.59, 0.8, 0.35],
    shadows: [1.97, 0.71, 0.48],
    saturation: 1.0,
    contrast: 1.12,
    gain: 0.95,
    edge: { colour: 0xf0a566, strength: 0.26, width: 0.013 },
  },
  jupiter: {
    strength: 0.6,
    lights: [1.08, 0.99, 0.77],
    middles: [1.26, 0.94, 0.47],
    shadows: [1.22, 0.94, 0.75],
    saturation: 1.1,
    contrast: 1.12,
    gain: 1,
    edge: { colour: 0xe8d9bc, strength: 0.08, width: 0.008 },
  },
  io: {
    strength: 0.7,
    lights: [0.94, 1.04, 0.65],
    middles: [0.91, 1.07, 0.44],
    shadows: [0.81, 1.11, 0.4],
    saturation: 1.1,
    contrast: 1.25,
    gain: 0.92,
    edge: { colour: 0x7fd6c4, strength: 0.22, width: 0.014 },
  },
  europa: {
    strength: 0.8,
    lights: [0.92, 1.02, 1.12],
    middles: [0.52, 1.03, 1.95],
    shadows: [0.3, 1.0, 3.0],
    saturation: 1.15,
    contrast: 1.35,
    gain: 1.05,
    edge: { colour: 0x6f8fe0, strength: 0.25, width: 0.013 },
  },
  saturn: {
    strength: 0.75,
    lights: [1.18, 0.94, 0.77],
    middles: [1.27, 0.92, 0.68],
    shadows: [1.24, 0.94, 0.62],
    saturation: 1.05,
    contrast: 1.15,
    gain: 0.95,
    edge: { colour: 0xffe9c0, strength: 0.35, width: 0.003 },
  },
  // Titan has haze where the others have a line, so its `edge` colours that haze
  // (see saturn.js) and the width is not used.
  titan: {
    strength: 0.8,
    lights: [0.4, 1.16, 1.9],
    middles: [0.27, 1.21, 2.45],
    shadows: [0.18, 1.32, 2.9],
    saturation: 0.85,
    contrast: 1,
    gain: 0.92,
    edge: { colour: 0x8fe0dc, strength: 0.3, width: 0.03 },
  },
  neptune: {
    strength: 0.75,
    lights: [0.93, 0.99, 1.2],
    middles: [0.55, 0.99, 1.68],
    shadows: [0.28, 0.92, 2.5],
    saturation: 1.05,
    contrast: 1.1,
    gain: 0.8,
    edge: { colour: 0x7fc0ff, strength: 0.55, width: 0.003 },
  },
  leviathan: {
    strength: 0.5,
    lights: [1.32, 0.94, 0.42],
    middles: [1.38, 0.93, 0.34],
    shadows: [1.44, 0.91, 0.44],
    saturation: 1,
    contrast: 1.4,
    gain: 1,
  },
  kuiper: {
    strength: 0.55,
    lights: [0.78, 1.08, 1.35],
    middles: [0.76, 1.08, 1.45],
    shadows: [0.6, 1.1, 1.9],
    saturation: 1,
    contrast: 1.2,
    gain: 1,
    keepReds: 0.85,
  },
  heliopause: {
    strength: 0.55,
    lights: [0.74, 1.03, 1.6],
    middles: [0.68, 1.04, 1.66],
    shadows: [0.5, 1.05, 2.22],
    saturation: 1,
    contrast: 1.1,
    gain: 1,
  },
  edge: {
    strength: 0.65,
    lights: [0.62, 1.11, 1.21],
    middles: [0.51, 1.14, 1.18],
    shadows: [0.28, 1.19, 1.5],
    saturation: 1,
    contrast: 1.1,
    gain: 1,
  },
};

// The grade of a body id, or null for a world without one. The Dreadnaught stop
// shows Saturn itself.
function gradeOf(bodyId) {
  let id = bodyId;
  if (id === "dreadnaught") {
    id = "saturn";
  }
  if (WORLD_GRADES[id] === undefined || DESTINY_TINT <= 0) {
    return null;
  }
  return WORLD_GRADES[id];
}

// 1 for true and 0 for false or a missing entry, as shaders want it.
function numberFor(isTrue) {
  if (isTrue === true) {
    return 1;
  }
  return 0;
}

// The sunlit edge line of a body id as shader inputs, or null when it has none.
// `edgeColour` is the line's light at its brightest.
export function edgeInputs(THREE, bodyId) {
  const grade = gradeOf(bodyId);
  if (grade === null || grade.edge === undefined) {
    return null;
  }
  const colour = new THREE.Color(grade.edge.colour).multiplyScalar(grade.edge.strength * grade.strength * DESTINY_TINT);
  return {
    edgeColour: { value: colour },
    edgeWidth: { value: grade.edge.width },
    edgeEverywhere: { value: numberFor(grade.isGlowing) },
  };
}

// Adds a world's grade to the `uniforms` and `defines` of a material whose shader
// holds GRADE_GLSL. A world without a grade is left as it is.
export function addGrade(context, uniforms, defines) {
  const grade = gradeOf(context.bodyId);
  if (grade === null) {
    return;
  }
  const Vector3 = context.THREE.Vector3;
  defines.HAS_GRADE = 1;
  uniforms.gradeLights = { value: new Vector3().fromArray(grade.lights) };
  uniforms.gradeMiddles = { value: new Vector3().fromArray(grade.middles) };
  uniforms.gradeShadows = { value: new Vector3().fromArray(grade.shadows) };
  uniforms.gradeSaturation = { value: grade.saturation };
  uniforms.gradeContrast = { value: grade.contrast };
  uniforms.gradeGain = { value: grade.gain };
  uniforms.gradeStrength = { value: Math.min(grade.strength * DESTINY_TINT, 1) };
  let keepReds = 0;
  if (grade.keepReds !== undefined) {
    keepReds = grade.keepReds;
  }
  uniforms.gradeKeepReds = { value: keepReds };
  uniforms.gradeKeepsNight = { value: numberFor(grade.keepsNight) };
}

// What the colour of a plain, ungraded picture of a world is multiplied by to come
// close to its grade: for the stand-in planets of the overview.
export function standInTint(THREE, bodyId) {
  const tint = new THREE.Color(1, 1, 1);
  const grade = gradeOf(bodyId);
  if (grade !== null) {
    const graded = new THREE.Color(grade.middles[0], grade.middles[1], grade.middles[2]).multiplyScalar(grade.gain);
    tint.lerp(graded, Math.min(grade.strength * DESTINY_TINT, 1));
  }
  return tint;
}

// destinyGrade(light) returns linear light with the world's grade over it, or
// the light itself where addGrade() found no grade.
export const GRADE_GLSL = `
#ifdef HAS_GRADE
uniform vec3 gradeLights;
uniform vec3 gradeMiddles;
uniform vec3 gradeShadows;
uniform float gradeSaturation;
uniform float gradeContrast;
uniform float gradeGain;
uniform float gradeStrength;
uniform float gradeKeepReds;
uniform float gradeKeepsNight;
#endif
vec3 destinyGrade(vec3 light) {
  #ifdef HAS_GRADE
  float level = dot(light, vec3(0.2126, 0.7152, 0.0722));
  vec3 graded = max(mix(vec3(level), light, gradeSaturation), 0.0);
  float low = smoothstep(0.02, 0.18, level);
  float high = smoothstep(0.18, 0.6, level);
  vec3 tint = mix(mix(gradeShadows, gradeMiddles, low), gradeLights, high);
  // How far red leads, 0 to 1: dull red ground stands at about 0.4, pale ice near 0.1.
  float red = (light.r - max(light.g, light.b)) / max(light.r, 0.001);
  graded *= mix(tint, vec3(1.0), gradeKeepReds * smoothstep(0.2, 0.4, red));
  graded *= gradeGain * pow(clamp(level / 0.45, 0.02, 4.0), gradeContrast - 1.0);
  return mix(light, graded, gradeStrength);
  #else
  return light;
  #endif
}
`;

// The shape of the edge line. edgeShare(miss, cover, facing): `miss` is how far from the
// world's middle a line of sight passes, 1 being the edge, `cover` how much of
// the pixel the world fills, and `facing` how much that place of the edge
// faces the Sun. The line is thin and sharp outside, where it ends after EDGE_REACH
// widths, and sinks a little deeper into the disc.
export const EDGE_REACH = 2.5;
export const EDGE_GLSL = `
uniform vec3 edgeColour;
uniform float edgeWidth;
uniform float edgeEverywhere;
float edgeShare(float miss, float cover, float facing) {
  float outside = max(miss - 1.0, 0.0) / edgeWidth;
  float ending = max(1.0 - outside / ${EDGE_REACH.toFixed(1)}, 0.0);
  float inside = max(1.0 - miss, 0.0) / (edgeWidth * 2.6);
  float line = exp(-outside) * ending * ending * (1.0 - cover) + 0.8 * exp(-inside) * cover;
  return line * max(smoothstep(-0.05, 0.75, facing), edgeEverywhere);
}
`;

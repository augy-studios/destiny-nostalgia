// Real air for Destinillion's worlds: sunlight scattered once on its way
// through a thin shell of gas and haze. The surface shader (surface.js) mixes this
// in, so one mesh draws the ground, the air over it and the line of light at
// the edge. There is no glow to add: the blue line, its fading on the night
// side and the orange dawn all come out of the sums.
//
// Lengths are counted in radii of the world. Two gases are followed:
//   gas   tiny molecules (Rayleigh): scatters blue most, in all directions
//   haze  dust and droplets (Mie): scatters mostly onward, past the Sun
// Both thin out with height by a scale height (the height over which the air
// thins to about a third).

// Air as thin and as blue as the Earth's, from the usual sea-level figures (gas 5.8, 13.5
// and 33.1 per million metres, scale height 8 km; haze 1.2 km), with the
// ozone that keeps twilight blue.
export const EARTH_AIR = {
  top: 0.0105,
  gas: [36.9, 86.0, 210.9],
  gasHeight: 0.00126,
  gasLoss: [15.5, 44.8, 2.1],
  haze: [16, 16, 16],
  hazeHeight: 0.00019,
  hazeLoss: [1.8, 1.8, 1.8],
  hazeForward: 0.76,
  skylight: 1,
  brightness: 0.76,
};

// The shader inputs for an `air` description. Its entries:
//   top          how high the shell reaches, 0.0105 is 67 km on Earth
//   gas          how strongly the gas scatters red, green and blue at the
//                ground, per radius of the world
//   gasHeight    its scale height
//   gasLoss      light it swallows instead (ozone, methane), per radius
//   haze, hazeHeight, hazeLoss   the same for the haze
//   hazeForward  0 scatters evenly, 0.9 almost straight on
//   skylight     how much the lit sky brightens the ground, 0 to 1
//   brightness   multiplies the scattered light: 1 is light scattered once,
//                about 1.3 makes up for light scattered again
export function airInputs(THREE, air) {
  return {
    airTop: { value: 1 + air.top },
    airGas: { value: new THREE.Vector3().fromArray(air.gas) },
    airGasLoss: { value: new THREE.Vector3().fromArray(air.gasLoss) },
    airGasHeight: { value: air.gasHeight },
    airHaze: { value: new THREE.Vector3().fromArray(air.haze) },
    airHazeLoss: { value: new THREE.Vector3().fromArray(air.hazeLoss) },
    airHazeHeight: { value: air.hazeHeight },
    airHazeForward: { value: air.hazeForward },
    airSkylight: { value: air.skylight },
    airBrightness: { value: air.brightness },
  };
}

// The shader side. AIR_STEPS (per quality level) is how many samples a line of
// sight takes; the way from each sample to the Sun is a closed formula (after
// Christian Schuler's approximation of the Chapman function), not a second loop.
//   airTowardSun(radius, cosine)  the share of sunlight left at `radius`,
//       `cosine` being that of the angle between straight up and the Sun
//   airSunlight(cosine)  the same at the ground, but with the light that the air
//       scatters onward still counted, so low sunlight is warm and not red
//   airAlong(origin, direction, from, to, middle, sun, left)  the light
//       scattered toward the eye between two distances along a line of sight;
//       `left` returns the share of light from behind that gets through.
//       `middle` is where the line is lowest
export const AIR_GLSL = `
uniform float airTop;
uniform vec3 airGas;
uniform vec3 airGasLoss;
uniform float airGasHeight;
uniform vec3 airHaze;
uniform vec3 airHazeLoss;
uniform float airHazeHeight;
uniform float airHazeForward;
uniform float airSkylight;
uniform float airBrightness;

float airDepth(float radius, float cosine, float scaleHeight) {
  float height = radius / scaleHeight;
  float root = sqrt(1.5707963 * height);
  float thickness = exp((1.0 - radius) / scaleHeight);
  if (cosine >= 0.0) {
    return scaleHeight * thickness * root / ((root - 1.0) * cosine + 1.0);
  }
  float sine = sqrt(max(1.0 - cosine * cosine, 0.0));
  float lowest = radius * sine;
  float through = 2.0 * sqrt(1.5707963 * lowest / scaleHeight) * exp(min((1.0 - lowest) / scaleHeight, 12.0));
  float behind = thickness * root / ((1.0 - root) * cosine + 1.0);
  return scaleHeight * max(through - behind, 0.0);
}
vec3 airTowardSun(float radius, float cosine) {
  float gasDepth = airDepth(radius, cosine, airGasHeight);
  float hazeDepth = airDepth(radius, cosine, airHazeHeight);
  return exp(-(airGas + airGasLoss) * gasDepth - (airHaze + airHazeLoss) * hazeDepth);
}
vec3 airSunlight(float cosine) {
  return pow(airTowardSun(1.0, cosine), vec3(0.36));
}
vec3 airAlong(vec3 origin, vec3 direction, float from, float to, float middle, vec3 sun, out vec3 left) {
  float cosine = dot(direction, sun);
  float gasPhase = 0.1875 * (1.0 + cosine * cosine);
  float forward = airHazeForward;
  float spread = max(1.0 + forward * forward - 2.0 * forward * cosine, 0.0001);
  float hazePhase = 0.375 * (1.0 - forward * forward) * (1.0 + cosine * cosine) / ((2.0 + forward * forward) * pow(spread, 1.5));
  float reachBack = middle - from;
  float reachOn = to - middle;
  float first = -1.0;
  float last = 1.0;
  if (reachOn <= 0.0) {
    last = 0.0;
    reachBack = to - from;
    middle = to;
    reachOn = 0.0;
  }
  float stepSize = (last - first) / float(AIR_STEPS);
  float previous = from;
  vec3 depth = vec3(0.0);
  vec3 light = vec3(0.0);
  for (int index = 1; index <= AIR_STEPS; index++) {
    float place = first + stepSize * float(index);
    float bent = place * abs(place);
    float reach = reachOn;
    if (place < 0.0) {
      reach = reachBack;
    }
    float along = middle + bent * reach;
    float stepLength = along - previous;
    vec3 point = origin + direction * (0.5 * (along + previous));
    previous = along;
    float radius = length(point);
    float height = max(radius - 1.0, 0.0);
    float gasAmount = exp(-height / airGasHeight) * stepLength;
    float hazeAmount = exp(-height / airHazeHeight) * stepLength;
    vec3 loss = (airGas + airGasLoss) * gasAmount + (airHaze + airHazeLoss) * hazeAmount;
    vec3 sunlight = airTowardSun(max(radius, 1.0), dot(point, sun) / radius);
    vec3 scattered = airGas * gasAmount * gasPhase + airHaze * hazeAmount * hazePhase;
    light += scattered * sunlight * exp(-depth - 0.5 * loss);
    depth += loss;
  }
  left = exp(-depth);
  return light * airBrightness;
}
`;

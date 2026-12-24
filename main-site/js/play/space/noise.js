// Noise and other small number helpers for Destinillion's worlds: the same
// kinds of noise once in JavaScript (for shapes built on the processor) and
// once in GLSL (for the shaders).

// A repeatable number from 0 to 1 for a whole-number grid corner.
function hashCorner(cellX, cellY, cellZ) {
  let hash = Math.imul(cellX, 374761393) + Math.imul(cellY, 668265263) + Math.imul(cellZ, 1274126177);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash = hash ^ (hash >>> 16);
  return (hash >>> 0) / 4294967295;
}

// Blends 0 to 1 smoothly so noise cells show no creases.
function smoothFraction(fraction) {
  return fraction * fraction * fraction * (fraction * (fraction * 6 - 15) + 10);
}

// Linear blend between two numbers.
function mixNumbers(from, to, blend) {
  return from + (to - from) * blend;
}

// Smooth 3D value noise, 0 to 1.
export function valueNoise(pointX, pointY, pointZ) {
  const cellX = Math.floor(pointX);
  const cellY = Math.floor(pointY);
  const cellZ = Math.floor(pointZ);
  const insideX = smoothFraction(pointX - cellX);
  const insideY = smoothFraction(pointY - cellY);
  const insideZ = smoothFraction(pointZ - cellZ);
  const bottom = mixNumbers(
    mixNumbers(hashCorner(cellX, cellY, cellZ), hashCorner(cellX + 1, cellY, cellZ), insideX),
    mixNumbers(hashCorner(cellX, cellY + 1, cellZ), hashCorner(cellX + 1, cellY + 1, cellZ), insideX),
    insideY
  );
  const top = mixNumbers(
    mixNumbers(hashCorner(cellX, cellY, cellZ + 1), hashCorner(cellX + 1, cellY, cellZ + 1), insideX),
    mixNumbers(hashCorner(cellX, cellY + 1, cellZ + 1), hashCorner(cellX + 1, cellY + 1, cellZ + 1), insideX),
    insideY
  );
  return mixNumbers(bottom, top, insideZ);
}

// A small repeatable random number source (mulberry32), so the rocks and
// particles are the same on every visit.
export function seededRandom(seed) {
  let current = seed >>> 0;
  return function nextRandom() {
    current = (current + 0x6d2b79f5) >>> 0;
    let mixedValue = current;
    mixedValue = Math.imul(mixedValue ^ (mixedValue >>> 15), mixedValue | 1);
    mixedValue = mixedValue ^ (mixedValue + Math.imul(mixedValue ^ (mixedValue >>> 7), mixedValue | 61));
    return ((mixedValue ^ (mixedValue >>> 14)) >>> 0) / 4294967296;
  };
}

// The point on a unit sphere at a latitude and east-positive longitude, in
// the layout every map and shader here uses (longitude 0 at +x, north at +y).
export function surfacePoint(THREE, latitudeDegrees, longitudeDegrees) {
  const latitude = THREE.MathUtils.degToRad(latitudeDegrees);
  const longitude = THREE.MathUtils.degToRad(longitudeDegrees);
  return new THREE.Vector3(
    Math.cos(latitude) * Math.cos(longitude),
    Math.sin(latitude),
    -Math.cos(latitude) * Math.sin(longitude)
  );
}

// Noise for shaders. OCTAVES is defined per quality level.
//   hash13, hash33     a random number, or three, for a point
//   valueNoise(point)      smooth noise, 0 to 1
//   noiseSlope(point)  the same noise as x, with its slope as yzw
//   fbm(point)         OCTAVES layers of it, 0 to 1
//   craterSlope(point, density)  craters scattered on a surface: the slope they
//                      give it as xyz, and their height as w. `density` 0 to 1 is
//                      the share of cells that hold one
export const NOISE_GLSL = `
float hash13(vec3 point) {
  point = fract(point * 0.1031);
  point += dot(point, point.zyx + 31.32);
  return fract((point.x + point.y) * point.z);
}
vec3 hash33(vec3 point) {
  point = fract(point * vec3(0.1031, 0.1030, 0.0973));
  point += dot(point, point.yxz + 33.33);
  return fract((point.xxy + point.yxx) * point.zyx);
}
vec4 noiseSlope(vec3 point) {
  vec3 cell = floor(point);
  vec3 inside = fract(point);
  vec3 eased = inside * inside * inside * (inside * (inside * 6.0 - 15.0) + 10.0);
  vec3 easedSlope = 30.0 * inside * inside * (inside * (inside - 2.0) + 1.0);
  float corner000 = hash13(cell);
  float corner100 = hash13(cell + vec3(1.0, 0.0, 0.0));
  float corner010 = hash13(cell + vec3(0.0, 1.0, 0.0));
  float corner110 = hash13(cell + vec3(1.0, 1.0, 0.0));
  float corner001 = hash13(cell + vec3(0.0, 0.0, 1.0));
  float corner101 = hash13(cell + vec3(1.0, 0.0, 1.0));
  float corner011 = hash13(cell + vec3(0.0, 1.0, 1.0));
  float corner111 = hash13(cell + vec3(1.0, 1.0, 1.0));
  float changeX = corner100 - corner000;
  float changeY = corner010 - corner000;
  float changeZ = corner001 - corner000;
  float changeXY = corner000 - corner100 - corner010 + corner110;
  float changeYZ = corner000 - corner010 - corner001 + corner011;
  float changeZX = corner000 - corner100 - corner001 + corner101;
  float changeXYZ = corner100 + corner010 + corner001 - corner000 - corner110 - corner011 - corner101 + corner111;
  float value = corner000 + changeX * eased.x + changeY * eased.y + changeZ * eased.z + changeXY * eased.x * eased.y
    + changeYZ * eased.y * eased.z + changeZX * eased.z * eased.x + changeXYZ * eased.x * eased.y * eased.z;
  vec3 slope = easedSlope * vec3(
    changeX + changeXY * eased.y + changeZX * eased.z + changeXYZ * eased.y * eased.z,
    changeY + changeYZ * eased.z + changeXY * eased.x + changeXYZ * eased.z * eased.x,
    changeZ + changeZX * eased.x + changeYZ * eased.y + changeXYZ * eased.x * eased.y
  );
  return vec4(value, slope);
}
float valueNoise(vec3 point) {
  vec3 cell = floor(point);
  vec3 inside = fract(point);
  vec3 eased = inside * inside * (3.0 - 2.0 * inside);
  float corner000 = hash13(cell);
  float corner100 = hash13(cell + vec3(1.0, 0.0, 0.0));
  float corner010 = hash13(cell + vec3(0.0, 1.0, 0.0));
  float corner110 = hash13(cell + vec3(1.0, 1.0, 0.0));
  float corner001 = hash13(cell + vec3(0.0, 0.0, 1.0));
  float corner101 = hash13(cell + vec3(1.0, 0.0, 1.0));
  float corner011 = hash13(cell + vec3(0.0, 1.0, 1.0));
  float corner111 = hash13(cell + vec3(1.0, 1.0, 1.0));
  float bottom = mix(mix(corner000, corner100, eased.x), mix(corner010, corner110, eased.x), eased.y);
  float top = mix(mix(corner001, corner101, eased.x), mix(corner011, corner111, eased.x), eased.y);
  return mix(bottom, top, eased.z);
}
float fbm(vec3 point) {
  float total = 0.0;
  float amplitude = 0.5;
  float weight = 0.0;
  for (int octave = 0; octave < OCTAVES; octave++) {
    total += amplitude * valueNoise(point);
    weight += amplitude;
    point = point * 2.03 + vec3(17.1, 3.7, 9.2);
    amplitude *= 0.5;
  }
  return total / weight;
}
vec4 craterSlope(vec3 point, float density) {
  vec3 corner = floor(point - 0.5);
  vec4 total = vec4(0.0);
  for (int index = 0; index < 8; index++) {
    vec3 cell = corner + vec3(float(index & 1), float((index >> 1) & 1), float((index >> 2) & 1));
    vec3 random = hash33(cell);
    float chance = hash13(cell + 5.3);
    if (chance > density) {
      continue;
    }
    vec3 away = point - (cell + 0.3 + 0.4 * random);
    float size = 0.12 + 0.24 * random.x * random.x;
    float reach = length(away);
    float across = reach / size;
    if (across >= 1.6) {
      continue;
    }
    vec3 outward = away / max(reach, 0.0001);
    if (across < 1.0) {
      float floorEdge = smoothstep(0.25, 0.75, across);
      total.xyz += outward * 1.1 * floorEdge * (1.0 - 0.6 * smoothstep(0.88, 1.0, across));
      total.w += size * (across * across * 0.6 - 0.42);
    } else {
      float fall = (1.6 - across) / 0.6;
      total.xyz -= outward * 0.55 * fall * fall * smoothstep(1.0, 1.1, across);
      total.w += size * 0.18 * fall * fall;
    }
  }
  return total;
}
`;

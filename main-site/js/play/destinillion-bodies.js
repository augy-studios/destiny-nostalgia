// The bodies of the Destinillion flight: every planet, moon, field and
// "edge" look that the journey scene shows at a stop, built from Three.js.
//
// The surfaces use NASA and USGS public-domain maps (see
// images/destinillion/space/CREDITS.md), colour-graded in the shaders toward
// the warm-teal look of Destiny's destinations. The Destiny places that
// have no real-world map (Nessus, the Reef, the edge) are drawn in shaders.
// Nothing here is taken from Bungie art, and nothing models a Bungie ship or
// structure: the Dreadnaught and Leviathan stops are generic natural scenery.
//
// Every body is built about one unit in radius, centred at the origin. The
// journey scene scales and places the returned group. Directions in this
// file follow the Three.js layout: +y up, and longitude 0 of a map faces +z
// (toward a camera placed on the +z side).

// Every id createBody() builds. The stop ids that share a body (tower and
// cosmodrome use Earth; neomuna uses Neptune) are listed in STOP_BODIES.
export const BODY_IDS = [
  "earth",
  "moon",
  "venus",
  "mercury",
  "sun",
  "mars",
  "reef",
  "io",
  "europa",
  "jupiter",
  "saturn",
  "dreadnaught",
  "titan",
  "leviathan",
  "nessus",
  "neptune",
  "kuiper",
  "heliopause",
  "edge",
];

// Which body each route stop shows.
const STOP_BODIES = {
  tower: "earth",
  cosmodrome: "earth",
  moon: "moon",
  venus: "venus",
  mercury: "mercury",
  sun: "sun",
  mars: "mars",
  reef: "reef",
  io: "io",
  europa: "europa",
  dreadnaught: "dreadnaught",
  titan: "titan",
  leviathan: "leviathan",
  nessus: "nessus",
  neomuna: "neptune",
  kuiper: "kuiper",
  heliopause: "heliopause",
  kepler: "edge",
  beyond: "edge",
};

// The big body drawn behind some stops (Earth behind the Moon, Jupiter
// behind Io and Europa, Saturn behind Titan and the Dreadnaught stop).
const BACKDROPS = {
  moon: "earth",
  io: "jupiter",
  europa: "jupiter",
  titan: "saturn",
  dreadnaught: "saturn",
};

// Per-quality settings: sphere detail, noise octaves, rock counts and
// whether the 2048 maps are allowed.
const QUALITY_SETTINGS = {
  ultra: { segments: 192, octaves: 6, rocks: 360, kuiperRocks: 90, isLargeMapAllowed: true, plumeParticles: 120 },
  high: { segments: 128, octaves: 5, rocks: 280, kuiperRocks: 70, isLargeMapAllowed: true, plumeParticles: 90 },
  medium: { segments: 96, octaves: 4, rocks: 170, kuiperRocks: 45, isLargeMapAllowed: false, plumeParticles: 60 },
  low: { segments: 56, octaves: 3, rocks: 90, kuiperRocks: 26, isLargeMapAllowed: false, plumeParticles: 36 },
};

// Maps that also exist at 2048.
const LARGE_MAPS = ["earth", "moon", "mars", "jupiter", "saturn", "neptune"];

// How the ring strip maps to radius, in planet radii (see textures/REPORT.md).
const SATURN_RING_INNER = 1.2278;
const SATURN_RING_OUTER = 2.3396;

// The default light and grade shared by every lit surface. Each body's
// `light` entry in LOOKS overrides some of these. Colours are hex numbers.
const DEFAULT_LIGHT = {
  sunColor: 0xfff3e0,
  sunIntensity: 2.6,
  ambientSky: 0x4a6a8a,
  ambientGround: 0x101820,
  ambientAmount: 0.3,
  wrap: 0.12,
  terminatorColor: 0xe8a35c,
  terminatorAmount: 0.35,
  shadowTint: 0x1e4a52,
  shadowLift: 0.12,
  rimColor: 0x8ec5ff,
  rimAmount: 0.3,
  rimPower: 3.0,
  fillColor: 0x000000,
  fillIntensity: 0,
  shininess: 40,
  shineAmount: 0,
};

// Where each body's sun comes from (toward the Sun, for a camera on the +z
// side) and how it is lit. The numbers are LOOK.md's, scaled to the sun
// ladder. `faceLongitude` is the map longitude that faces +z; `roll` is
// the axial tilt in the screen plane and `inclination` leans the north pole
// toward the camera so rings and poles read. `spin` is radians per second.
const LOOKS = {
  earth: {
    sun: [0.62, 0.3, 0.6],
    light: {
      sunColor: 0xffe9cc,
      sunIntensity: 1.5,
      ambientSky: 0x6fa8dc,
      ambientGround: 0x1e3a5f,
      ambientAmount: 0.3,
      terminatorAmount: 0.9,
      rimColor: 0x8ec5ff,
      rimAmount: 0.4,
    },
    faceLongitude: 30,
    roll: 23,
    inclination: 12,
    spin: 0,
  },
  moon: {
    sun: [0.9, 0.18, 0.4],
    light: {
      sunColor: 0xf4f6ff,
      sunIntensity: 2.3,
      ambientSky: 0x7fa8d8,
      ambientGround: 0x0a0b0f,
      ambientAmount: 0.05,
      wrap: 0.02,
      terminatorAmount: 0,
      rimColor: 0x7fa8d8,
      rimAmount: 0.12,
      shadowLift: 0.04,
    },
    faceLongitude: -35,
    roll: 6,
    inclination: 8,
    spin: 0,
  },
  venus: {
    sun: [-0.6, 0.25, 0.65],
    light: {
      sunColor: 0xfff3d0,
      sunIntensity: 0.9,
      ambientSky: 0x9fa85a,
      ambientGround: 0x2a2a18,
      ambientAmount: 0.3,
      wrap: 0.3,
      terminatorColor: 0xe8c060,
      terminatorAmount: 0.5,
      rimColor: 0xd9e08a,
      rimAmount: 0.35,
    },
    faceLongitude: 0,
    roll: 3,
    inclination: 6,
    spin: 0.01,
  },
  mercury: {
    sun: [-0.7, 0.2, 0.55],
    light: {
      sunColor: 0xfff1c8,
      sunIntensity: 1.7,
      ambientSky: 0xa08a6a,
      ambientGround: 0x1a140c,
      ambientAmount: 0.12,
      wrap: 0.03,
      terminatorAmount: 0.2,
      rimColor: 0xffe0a0,
      rimAmount: 0.4,
    },
    faceLongitude: 0,
    roll: 0,
    inclination: 4,
    spin: 0,
  },
  sun: { sun: [0, 0, 1], light: {}, faceLongitude: 0, roll: 0, inclination: 0, spin: 0 },
  mars: {
    sun: [-0.55, 0.3, 0.7],
    light: {
      sunColor: 0xffd2a8,
      sunIntensity: 2.0,
      ambientSky: 0xe3a27a,
      ambientGround: 0x3b1e18,
      ambientAmount: 0.32,
      wrap: 0.2,
      terminatorColor: 0xff9a60,
      terminatorAmount: 0.45,
      rimColor: 0xe09a7a,
      rimAmount: 0.35,
    },
    faceLongitude: -70,
    roll: 25,
    inclination: 10,
    spin: 0.005,
  },
  reef: {
    sun: [0.3, 0.55, 0.78],
    light: {
      sunColor: 0xeaf0ff,
      sunIntensity: 2.2,
      ambientSky: 0x6a4aa8,
      ambientGround: 0x1a1030,
      ambientAmount: 0.5,
      rimColor: 0x46e0e0,
      rimAmount: 0.6,
    },
    faceLongitude: 0,
    roll: 0,
    inclination: 0,
    spin: 0.02,
  },
  io: {
    sun: [0.5, 0.4, 0.62],
    light: {
      sunColor: 0xfff0d0,
      sunIntensity: 1.4,
      ambientSky: 0xe9b98a,
      ambientGround: 0x3a2a1e,
      ambientAmount: 0.3,
      terminatorColor: 0xffb040,
      terminatorAmount: 0.45,
      rimColor: 0xffd27a,
      rimAmount: 0.5,
      fillColor: 0xe9b98a,
      fillIntensity: 0.35,
    },
    fill: [-0.6, 0.1, 0.5],
    faceLongitude: 100,
    roll: 0,
    inclination: 8,
    spin: 0,
  },
  europa: {
    sun: [-0.78, 0.12, 0.6],
    light: {
      sunColor: 0xeef4ff,
      sunIntensity: 0.85,
      ambientSky: 0x9fc2d6,
      ambientGround: 0x1f3550,
      ambientAmount: 0.35,
      terminatorColor: 0x8fc8e8,
      terminatorAmount: 0.3,
      rimColor: 0xbdebff,
      rimAmount: 0.55,
      fillColor: 0xe8c49a,
      fillIntensity: 0.3,
      shineAmount: 0.5,
      shininess: 60,
    },
    fill: [0.7, 0.05, 0.4],
    faceLongitude: -90,
    roll: 0,
    inclination: 8,
    spin: 0,
  },
  jupiter: {
    sun: [0.55, 0.25, 0.7],
    light: {
      sunColor: 0xfff0dc,
      sunIntensity: 1.7,
      ambientSky: 0xe0b58a,
      ambientGround: 0x3a2a1e,
      ambientAmount: 0.25,
      wrap: 0.1,
      terminatorAmount: 0.4,
      rimColor: 0xf0c890,
      rimAmount: 0.3,
    },
    faceLongitude: -60,
    roll: 3,
    inclination: 6,
    spin: 0.01,
  },
  saturn: {
    sun: [0.5, 0.45, 0.7],
    light: {
      sunColor: 0xfff0d8,
      sunIntensity: 1.1,
      ambientSky: 0xc9b48a,
      ambientGround: 0x2a2418,
      ambientAmount: 0.25,
      wrap: 0.12,
      terminatorAmount: 0.4,
      rimColor: 0xe6d3a0,
      rimAmount: 0.3,
    },
    faceLongitude: 0,
    roll: 18,
    inclination: 30,
    spin: 0.008,
  },
  dreadnaught: {
    sun: [0.35, 0.45, 0.7],
    light: {
      sunColor: 0xe8e4d0,
      sunIntensity: 0.75,
      ambientSky: 0x6a8a60,
      ambientGround: 0x16200f,
      ambientAmount: 0.3,
      wrap: 0.1,
      terminatorAmount: 0.15,
      shadowTint: 0x1e3a28,
      rimColor: 0x9fe07a,
      rimAmount: 0.35,
    },
    faceLongitude: 0,
    roll: 14,
    inclination: 26,
    spin: 0.008,
  },
  titan: {
    sun: [0.1, 0.55, 0.65],
    light: {
      sunColor: 0xe4eef0,
      sunIntensity: 1.1,
      ambientSky: 0x9db5ae,
      ambientGround: 0x1a2a2e,
      ambientAmount: 0.5,
      wrap: 0.4,
      terminatorColor: 0xd9853b,
      terminatorAmount: 0.4,
      rimColor: 0xbfe3da,
      rimAmount: 0,
    },
    faceLongitude: 0,
    roll: 0,
    inclination: 8,
    spin: 0,
  },
  leviathan: { sun: [0, 0, 1], light: {}, faceLongitude: 0, roll: 0, inclination: 0, spin: 0 },
  nessus: {
    sun: [0.6, 0.25, 0.7],
    light: {
      sunColor: 0xffd2a0,
      sunIntensity: 1.9,
      ambientSky: 0x3e7c74,
      ambientGround: 0x2a1a1a,
      ambientAmount: 0.6,
      wrap: 0.28,
      terminatorColor: 0xe89a4a,
      terminatorAmount: 0.5,
      shadowTint: 0x2f6e6a,
      shadowLift: 0.2,
      rimColor: 0xff8a7a,
      rimAmount: 0.6,
    },
    faceLongitude: 0,
    roll: 12,
    inclination: 10,
    spin: 0.01,
  },
  neptune: {
    sun: [-0.35, 0.3, 0.6],
    light: {
      sunColor: 0xd8e8ff,
      sunIntensity: 1.0,
      ambientSky: 0x2f5fd0,
      ambientGround: 0x0a0f2a,
      ambientAmount: 0.4,
      wrap: 0.3,
      terminatorColor: 0x5f8fff,
      terminatorAmount: 0.35,
      shadowTint: 0x20307a,
      shadowLift: 0.2,
      rimColor: 0x5fe0ff,
      rimAmount: 0.7,
    },
    faceLongitude: 0,
    roll: 28,
    inclination: 14,
    spin: 0.006,
  },
  kuiper: { sun: [0.2, 0.2, 0.9], light: {}, faceLongitude: 0, roll: 0, inclination: 0, spin: 0 },
  heliopause: { sun: [0, 0.1, 1], light: {}, faceLongitude: 0, roll: 0, inclination: 0, spin: 0 },
  edge: { sun: [0, 0.1, 1], light: {}, faceLongitude: 0, roll: 0, inclination: 0, spin: 0 },
};

// The body id for a stop id or a body id; null if it is neither.
export function bodyIdFor(stopId) {
  if (Object.prototype.hasOwnProperty.call(STOP_BODIES, stopId)) {
    return STOP_BODIES[stopId];
  }
  if (BODY_IDS.indexOf(stopId) >= 0) {
    return stopId;
  }
  return null;
}

// The id of the big body drawn behind a stop, or null when there is none.
export function backdropFor(stopId) {
  const bodyId = bodyIdFor(stopId);
  if (bodyId === null) {
    return null;
  }
  if (Object.prototype.hasOwnProperty.call(BACKDROPS, bodyId)) {
    return BACKDROPS[bodyId];
  }
  return null;
}

// The file names of every map a quality level can load, in the order the
// route needs them, so the journey can fetch the rest of the route quietly
// once the first stop is up.
export function mapFilesFor(quality) {
  let settings = QUALITY_SETTINGS[quality];
  if (settings === undefined) {
    settings = QUALITY_SETTINGS.medium;
  }
  const names = ["earth", "moon", "mars", "jupiter", "io", "europa", "saturn", "titan", "neptune"];
  const files = [];
  for (const name of names) {
    let size = 1024;
    if (settings.isLargeMapAllowed && LARGE_MAPS.indexOf(name) >= 0) {
      size = 2048;
    }
    files.push(name + "_" + size + ".webp");
    if (name === "earth") {
      files.push("earth_clouds_1024.webp");
    }
    if (name === "saturn") {
      files.push("saturn_ring_1024x8.webp");
    }
  }
  return files;
}

/* Small CPU helpers: noise, random numbers, surface points. */

// A repeatable number from 0 to 1 for a whole-number grid corner.
function hashCorner(cellX, cellY, cellZ) {
  let hash = Math.imul(cellX, 374761393) + Math.imul(cellY, 668265263) + Math.imul(cellZ, 1274126177);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash = hash ^ (hash >>> 16);
  return (hash >>> 0) / 4294967295;
}

// Blends 0 to 1 smoothly so noise cells show no creases.
function smoothFraction(fraction) {
  return fraction * fraction * (3 - 2 * fraction);
}

// Linear blend between two numbers.
function mixNumbers(from, to, blend) {
  return from + (to - from) * blend;
}

// Smooth 3D value noise, roughly 0 to 1. Used for rock shapes only.
function valueNoise(pointX, pointY, pointZ) {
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
// stars are the same on every visit.
function seededRandom(seed) {
  let current = seed >>> 0;
  return function nextRandom() {
    current = (current + 0x6d2b79f5) >>> 0;
    let mixedValue = current;
    mixedValue = Math.imul(mixedValue ^ (mixedValue >>> 15), mixedValue | 1);
    mixedValue = mixedValue ^ (mixedValue + Math.imul(mixedValue ^ (mixedValue >>> 7), mixedValue | 61));
    return ((mixedValue ^ (mixedValue >>> 14)) >>> 0) / 4294967296;
  };
}

// The point on a unit sphere at a latitude and east-positive longitude,
// using the layout of Three.js SphereGeometry (longitude 0 at +x).
function surfacePoint(THREE, latitudeDegrees, longitudeDegrees) {
  const latitude = THREE.MathUtils.degToRad(latitudeDegrees);
  const longitude = THREE.MathUtils.degToRad(longitudeDegrees);
  return new THREE.Vector3(
    Math.cos(latitude) * Math.cos(longitude),
    Math.sin(latitude),
    -Math.cos(latitude) * Math.sin(longitude)
  );
}

// Pushes each corner of a rock shape in or out a little so it is lumpy
// rather than round, then recomputes flat normals.
function roughenRock(THREE, geometry, strength, seedShift) {
  const positions = geometry.attributes.position;
  const corner = new THREE.Vector3();
  for (let index = 0; index < positions.count; index += 1) {
    corner.fromBufferAttribute(positions, index);
    const bump = 1 - strength * 0.5 + strength * valueNoise(corner.x * 2.1 + seedShift, corner.y * 2.1, corner.z * 2.1);
    corner.multiplyScalar(bump);
    positions.setXYZ(index, corner.x, corner.y, corner.z);
  }
  geometry.computeVertexNormals();
}

// Frees the geometry and materials of everything below `root`.
function disposeTree(root) {
  root.traverse(function disposeObject(object) {
    if (object.geometry) {
      object.geometry.dispose();
    }
    if (object.material) {
      if (Array.isArray(object.material)) {
        for (const material of object.material) {
          material.dispose();
        }
      } else {
        object.material.dispose();
      }
    }
  });
}

/* Textures: loaded once per address and shared by every body that uses them. */

const textureCache = new Map();

// Loads a map (or reuses one already loaded). Resolves with the texture or
// with null if the file cannot be loaded, so a missing map never stops the
// game: the body falls back to a drawn surface.
function acquireTexture(THREE, url, options, isColour) {
  let entry = textureCache.get(url);
  if (entry === undefined) {
    entry = { users: 0, texture: null, promise: null };
    const loader = new THREE.TextureLoader();
    entry.promise = loader.loadAsync(url).then(
      function onLoaded(texture) {
        if (isColour) {
          texture.colorSpace = THREE.SRGBColorSpace;
        }
        texture.wrapS = THREE.RepeatWrapping;
        entry.texture = texture;
        return texture;
      },
      function onFailed() {
        console.warn("[bodies] map did not load: " + url);
        return null;
      }
    );
    textureCache.set(url, entry);
  }
  entry.users = entry.users + 1;
  return entry.promise.then(function raiseAnisotropy(texture) {
    if (texture !== null && options.anisotropy > texture.anisotropy) {
      texture.anisotropy = options.anisotropy;
    }
    return texture;
  });
}

// Lets go of a map; it is freed from the GPU when nobody uses it.
function releaseTexture(url) {
  const entry = textureCache.get(url);
  if (entry === undefined) {
    return;
  }
  entry.users = entry.users - 1;
  if (entry.users <= 0) {
    if (entry.texture !== null) {
      entry.texture.dispose();
    }
    textureCache.delete(url);
  }
}

/* Shader pieces shared by every body. */

// 3D noise, fractal noise, ridged noise and cellular (Voronoi) noise.
// OCTAVES is defined per quality.
const NOISE_GLSL = `
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float valueNoise(vec3 p) {
  vec3 cell = floor(p);
  vec3 inside = fract(p);
  vec3 eased = inside * inside * (3.0 - 2.0 * inside);
  float c000 = hash13(cell);
  float c100 = hash13(cell + vec3(1.0, 0.0, 0.0));
  float c010 = hash13(cell + vec3(0.0, 1.0, 0.0));
  float c110 = hash13(cell + vec3(1.0, 1.0, 0.0));
  float c001 = hash13(cell + vec3(0.0, 0.0, 1.0));
  float c101 = hash13(cell + vec3(1.0, 0.0, 1.0));
  float c011 = hash13(cell + vec3(0.0, 1.0, 1.0));
  float c111 = hash13(cell + vec3(1.0, 1.0, 1.0));
  float bottom = mix(mix(c000, c100, eased.x), mix(c010, c110, eased.x), eased.y);
  float top = mix(mix(c001, c101, eased.x), mix(c011, c111, eased.x), eased.y);
  return mix(bottom, top, eased.z);
}
float fbm(vec3 p) {
  float total = 0.0;
  float amplitude = 0.5;
  float weight = 0.0;
  for (int octave = 0; octave < OCTAVES; octave++) {
    total += amplitude * valueNoise(p);
    weight += amplitude;
    p = p * 2.03 + vec3(17.1, 3.7, 9.2);
    amplitude *= 0.5;
  }
  return total / weight;
}
float ridged(vec3 p) {
  float total = 0.0;
  float amplitude = 0.5;
  float weight = 0.0;
  for (int octave = 0; octave < OCTAVES; octave++) {
    float ridge = 1.0 - abs(2.0 * valueNoise(p) - 1.0);
    total += amplitude * ridge * ridge;
    weight += amplitude;
    p = p * 2.07 + vec3(5.3, 11.1, 2.9);
    amplitude *= 0.5;
  }
  return total / weight;
}
vec3 voronoi(vec3 p) {
  vec3 cell = floor(p);
  vec3 inside = fract(p);
  float nearest = 8.0;
  float second = 8.0;
  float identity = 0.0;
  for (int offsetZ = -1; offsetZ <= 1; offsetZ++) {
    for (int offsetY = -1; offsetY <= 1; offsetY++) {
      for (int offsetX = -1; offsetX <= 1; offsetX++) {
        vec3 neighbour = vec3(float(offsetX), float(offsetY), float(offsetZ));
        vec3 point = hash33(cell + neighbour);
        vec3 away = neighbour + point - inside;
        float distanceSquared = dot(away, away);
        if (distanceSquared < nearest) {
          second = nearest;
          nearest = distanceSquared;
          identity = hash13(cell + neighbour + 7.7);
        } else if (distanceSquared < second) {
          second = distanceSquared;
        }
      }
    }
  }
  return vec3(sqrt(nearest), sqrt(second), identity);
}
`;

// The vertex shader of every lit surface. It hands the fragment shader the
// light and view directions in the surface's own (local) space, so the maths
// stays right however the scene turns, tilts or scales the group (uniform
// scale only). With DISPLACE the body defines displace() and the sphere
// becomes lumpy.
const SURFACE_VERTEX_GLSL = `
uniform vec3 sunDirection;
uniform vec3 fillDirection;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec3 vSunLocal;
varying vec3 vFillLocal;
varying vec3 vViewLocal;
void main() {
  vUv = uv;
  vNormal = normal;
  vLocal = position;
  vec3 shaped = position;
  #ifdef DISPLACE
  shaped = displace(position);
  #endif
  vec4 world = modelMatrix * vec4(shaped, 1.0);
  mat3 toLocal = transpose(mat3(modelMatrix));
  vSunLocal = normalize(toLocal * sunDirection);
  vFillLocal = normalize(toLocal * fillDirection);
  vViewLocal = toLocal * (cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

// What every lit surface fragment shader starts with: the light and grade
// uniforms, the varyings and a few globals that each body's surface() reads
// or sets.
const SURFACE_FRAGMENT_HEAD_GLSL = `
uniform float time;
uniform vec3 sunColor;
uniform float sunIntensity;
uniform vec3 ambientSky;
uniform vec3 ambientGround;
uniform float ambientAmount;
uniform float wrapAmount;
uniform vec3 terminatorColor;
uniform float terminatorAmount;
uniform vec3 shadowTint;
uniform float shadowLift;
uniform vec3 rimColor;
uniform float rimAmount;
uniform float rimPower;
uniform vec3 fillColor;
uniform float fillIntensity;
uniform float shininess;
uniform float shineAmount;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vLocal;
varying vec3 vSunLocal;
varying vec3 vFillLocal;
varying vec3 vViewLocal;
vec3 gNormal;
vec3 gPoint;
float gDay;
float gNight;
float gShadow = 1.0;
float gAlpha = 1.0;
float gLatitude;
float gLongitude;
`;

// A map read, or a drawn stand-in when the map did not load.
const MAP_HELPER_GLSL = `
vec3 readMap(sampler2D map, float hasMap, vec2 uv, vec3 lowColor, vec3 highColor) {
  if (hasMap > 0.5) {
    return texture2D(map, uv).rgb;
  }
  float stand = fbm(gPoint * 4.0);
  return mix(lowColor, highColor, stand);
}
float luminanceOf(vec3 color) {
  return dot(color, vec3(0.2126, 0.7152, 0.0722));
}
vec3 saturate3(vec3 color, float amount) {
  float grey = luminanceOf(color);
  return mix(vec3(grey), color, amount);
}
`;

// The shared lighting: wrapped sun diffuse, hemisphere ambient, a warm
// terminator band, teal shadows, an optional second (fill) light, a glint
// and a rim glow on the lit side. Then the filmic tone map and colour space.
const SURFACE_FRAGMENT_MAIN_GLSL = `
void main() {
  vec3 sunLocal = normalize(vSunLocal);
  vec3 viewLocal = normalize(vViewLocal);
  gNormal = normalize(vNormal);
  gPoint = normalize(vLocal);
  gLatitude = asin(clamp(gPoint.y, -1.0, 1.0));
  gLongitude = atan(-gPoint.z, gPoint.x);
  float startDot = dot(gNormal, sunLocal);
  gDay = smoothstep(-0.08, 0.25, startDot);
  gNight = 1.0 - smoothstep(-0.15, 0.1, startDot);
  vec3 albedo = vec3(0.5);
  vec3 emissive = vec3(0.0);
  float shine = 0.0;
  surface(albedo, emissive, shine);
  vec3 normal = normalize(gNormal);
  float towardSun = dot(normal, sunLocal);
  float wrapped = clamp((towardSun + wrapAmount) / (1.0 + wrapAmount), 0.0, 1.0);
  vec3 direct = sunColor * sunIntensity * wrapped * gShadow;
  float upward = normal.y * 0.5 + 0.5;
  vec3 ambient = mix(ambientGround, ambientSky, upward) * ambientAmount;
  vec3 fill = fillColor * fillIntensity * max(dot(normal, normalize(vFillLocal)), 0.0);
  vec3 color = albedo * (direct + ambient + fill);
  float band = smoothstep(-0.12, 0.02, towardSun) * (1.0 - smoothstep(0.02, 0.4, towardSun));
  color += albedo * terminatorColor * terminatorAmount * band * gShadow;
  color += albedo * shadowTint * shadowLift * (1.0 - wrapped) * 1.5;
  vec3 halfway = normalize(sunLocal + viewLocal);
  float glint = pow(max(dot(normal, halfway), 0.0), shininess) * shine * shineAmount;
  color += sunColor * glint * smoothstep(0.0, 0.2, towardSun) * gShadow;
  float facing = 1.0 - max(dot(normal, viewLocal), 0.0);
  float lit = smoothstep(-0.25, 0.5, towardSun);
  color += rimColor * pow(facing, rimPower) * rimAmount * lit * gShadow;
  color += emissive;
  gl_FragColor = vec4(color, gAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Builds the GLSL for a surface: every body supplies its own uniform
// declarations (`declarations`) and a `surface()` function.
function composeSurfaceFragment(declarations, surfaceFunction) {
  return (
    SURFACE_FRAGMENT_HEAD_GLSL +
    NOISE_GLSL +
    MAP_HELPER_GLSL +
    declarations +
    "\n" +
    surfaceFunction +
    SURFACE_FRAGMENT_MAIN_GLSL
  );
}

// The uniforms and light settings that every lit surface shares. The
// vectors are shared across all of a body's materials, so a single call to
// setSunDirection moves every shell and surface at once.
function createSharedState(THREE, look) {
  const sunDirection = new THREE.Vector3().fromArray(look.sun).normalize();
  const fill = look.fill;
  const fillDirection = new THREE.Vector3(0, 1, 0);
  if (fill !== undefined) {
    fillDirection.fromArray(fill).normalize();
  }
  return {
    sunDirection: { value: sunDirection },
    fillDirection: { value: fillDirection },
    time: { value: 0 },
    presence: { value: 1 },
    approach: { value: 0 },
  };
}

// A lit-surface material. `config`:
//   declarations / surface: the body's GLSL (see composeSurfaceFragment)
//   uniforms: the body's own uniforms
//   light: overrides of the body's light and grade
//   isTransparent: draw as a see-through shell (the surface sets gAlpha)
//   displace: GLSL defining `vec3 displace(vec3 direction)` to make it lumpy
function createSurfaceMaterial(context, config) {
  const THREE = context.THREE;
  const light = Object.assign({}, DEFAULT_LIGHT, context.look.light, config.light);
  const uniforms = {
    sunDirection: context.shared.sunDirection,
    fillDirection: context.shared.fillDirection,
    time: context.shared.time,
    sunColor: { value: new THREE.Color(light.sunColor) },
    sunIntensity: { value: light.sunIntensity },
    ambientSky: { value: new THREE.Color(light.ambientSky) },
    ambientGround: { value: new THREE.Color(light.ambientGround) },
    ambientAmount: { value: light.ambientAmount },
    wrapAmount: { value: light.wrap },
    terminatorColor: { value: new THREE.Color(light.terminatorColor) },
    terminatorAmount: { value: light.terminatorAmount },
    shadowTint: { value: new THREE.Color(light.shadowTint) },
    shadowLift: { value: light.shadowLift },
    rimColor: { value: new THREE.Color(light.rimColor) },
    rimAmount: { value: light.rimAmount },
    rimPower: { value: light.rimPower },
    fillColor: { value: new THREE.Color(light.fillColor) },
    fillIntensity: { value: light.fillIntensity },
    shininess: { value: light.shininess },
    shineAmount: { value: light.shineAmount },
  };
  if (config.uniforms !== undefined) {
    Object.assign(uniforms, config.uniforms);
  }
  const defines = { OCTAVES: context.quality.octaves };
  let vertexShader = SURFACE_VERTEX_GLSL;
  if (config.displace !== undefined) {
    defines.DISPLACE = 1;
    vertexShader = NOISE_GLSL + config.displace + SURFACE_VERTEX_GLSL;
  }
  const declarations = [];
  if (config.displace !== undefined) {
    declarations.push(config.displace);
  }
  if (config.declarations !== undefined) {
    declarations.push(config.declarations);
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader,
    fragmentShader: composeSurfaceFragment(declarations.join("\n"), config.surface),
    transparent: Boolean(config.isTransparent),
    depthWrite: !config.isTransparent || Boolean(config.writesDepth),
  });
  return material;
}

// A sphere mesh using a surface material, at `scale` times the body radius.
function createSurfaceMesh(context, material, scale) {
  const THREE = context.THREE;
  const segments = context.quality.segments;
  const geometry = new THREE.SphereGeometry(scale, segments, Math.round(segments / 2));
  return new THREE.Mesh(geometry, material);
}

/* Atmosphere glow: the soft rim of light every planet shot has. */

// Two shells: a halo outside the limb, drawn from inside (brightest at the
// planet's edge, fading to nothing at the shell's edge), and a thin haze just
// over the disc that thickens toward the rim. Both glow where the Sun
// lights them. `invert` makes the glow appear on the dark side instead
// (the Moon's faint green haze). Returns the two meshes.
function createAtmosphere(context, config) {
  const THREE = context.THREE;
  const segments = Math.round(context.quality.segments * 0.6);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(config.scale, segments, Math.round(segments / 2)),
    createAtmosphereMaterial(context, config, true)
  );
  halo.renderOrder = 3;
  const hazeStrength = config.hazeStrength;
  const hazeConfig = Object.assign({}, config, { strength: config.strength * hazeStrength });
  const hazeSegments = context.quality.segments;
  const haze = new THREE.Mesh(
    new THREE.SphereGeometry(config.hazeRadius, hazeSegments, Math.round(hazeSegments / 2)),
    createAtmosphereMaterial(context, hazeConfig, false)
  );
  haze.renderOrder = 3;
  return [halo, haze];
}

// The additive glow shader for one atmosphere shell.
function createAtmosphereMaterial(context, config, isHalo) {
  const THREE = context.THREE;
  let side = THREE.FrontSide;
  let haloFlag = 0;
  if (isHalo) {
    side = THREE.BackSide;
    haloFlag = 1;
  }
  const baseRatio = config.baseRadius / config.scale;
  const limbFacing = Math.sqrt(Math.max(0.0001, 1 - baseRatio * baseRatio));
  let invert = 0;
  if (config.invert) {
    invert = 1;
  }
  return new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(config.color) },
      strength: { value: config.strength },
      sunDirection: context.shared.sunDirection,
      isHalo: { value: haloFlag },
      limbFacing: { value: limbFacing },
      falloff: { value: config.falloff },
      invertLight: { value: invert },
      warmColor: { value: new THREE.Color(config.warm) },
      warmAmount: { value: config.warmAmount },
      softEdge: { value: config.softEdge },
    },
    vertexShader: `
      varying vec3 worldNormal;
      varying vec3 worldPosition;
      varying vec3 planetCentre;
      void main() {
        worldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 placed = modelMatrix * vec4(position, 1.0);
        worldPosition = placed.xyz;
        planetCentre = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * placed;
      }`,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float strength;
      uniform vec3 sunDirection;
      uniform float isHalo;
      uniform float limbFacing;
      uniform float falloff;
      uniform float invertLight;
      uniform vec3 warmColor;
      uniform float warmAmount;
      uniform float softEdge;
      varying vec3 worldNormal;
      varying vec3 worldPosition;
      varying vec3 planetCentre;
      void main() {
        vec3 toCamera = normalize(cameraPosition - worldPosition);
        vec3 surfaceNormal = normalize(worldNormal);
        float glow;
        float lit;
        if (isHalo > 0.5) {
          float facing = clamp(dot(-surfaceNormal, toCamera), 0.0, 1.0);
          float towardEdge = clamp(facing / limbFacing, 0.0, 1.0);
          glow = pow(towardEdge, falloff);
          glow = glow * (1.0 - softEdge * smoothstep(0.82, 1.0, towardEdge));
          vec3 outward = worldPosition - planetCentre;
          vec3 acrossSight = normalize(outward - toCamera * dot(outward, toCamera));
          lit = dot(acrossSight, sunDirection);
        } else {
          float facing = clamp(dot(surfaceNormal, toCamera), 0.0, 1.0);
          glow = pow(1.0 - facing, 2.5) * 0.9 + 0.04;
          lit = dot(surfaceNormal, sunDirection);
        }
        float sunlit = smoothstep(-0.25, 0.5, lit);
        if (invertLight > 0.5) {
          sunlit = 1.0 - smoothstep(-0.4, 0.15, lit);
        }
        float nearTerminator = smoothstep(-0.25, 0.0, lit) * (1.0 - smoothstep(0.0, 0.45, lit));
        vec3 tinted = mix(glowColor, warmColor, nearTerminator * warmAmount);
        gl_FragColor = vec4(tinted * glow * sunlit * strength, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

// Adds an atmosphere with defaults for the parts a look does not name.
function addAtmosphere(context, parent, options) {
  const config = Object.assign(
    { falloff: 3.0, hazeStrength: 0.8, softEdge: 0, invert: false, warm: options.color, warmAmount: 0, baseRadius: 1, hazeRadius: 1.007 },
    options
  );
  for (const mesh of createAtmosphere(context, config)) {
    parent.add(mesh);
  }
}

/* Soft billboard particles (plumes, motes, faint lights) in one draw call. */

// Many camera-facing soft dots. `config`:
//   count, seeds(index, random) -> [a, b, c, d]: four numbers kept per dot
//   particleGlsl: defines `void particle(vec4 seed, out vec3 centre,
//     out float size, out float fade, out vec3 tint)` (in the mesh's own space)
//   uniforms, declarations: extra shader inputs for particle()
//   isAdditive: add light (true) or draw dark smoke (false)
function createBillboardCloud(context, config) {
  const THREE = context.THREE;
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute("position", plane.attributes.position);
  geometry.instanceCount = config.count;
  const seedValues = new Float32Array(config.count * 4);
  const random = seededRandom(config.seed);
  for (let index = 0; index < config.count; index += 1) {
    const seed = config.seeds(index, random);
    seedValues[index * 4] = seed[0];
    seedValues[index * 4 + 1] = seed[1];
    seedValues[index * 4 + 2] = seed[2];
    seedValues[index * 4 + 3] = seed[3];
  }
  geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seedValues, 4));
  const uniforms = Object.assign(
    { time: context.shared.time, presence: context.shared.presence },
    config.uniforms
  );
  let blending = THREE.NormalBlending;
  if (config.isAdditive) {
    blending = THREE.AdditiveBlending;
  }
  let outputLine = "gl_FragColor = vec4(vTint, soft * vFade * presence);";
  if (config.isAdditive) {
    outputLine = "gl_FragColor = vec4(vTint * soft * vFade * presence, 1.0);";
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: { OCTAVES: context.quality.octaves },
    vertexShader: `
      attribute vec4 seed;
      uniform float time;
      varying vec2 vQuad;
      varying float vFade;
      varying vec3 vTint;
      ${config.declarations}
      ${config.particleGlsl}
      void main() {
        vec3 centre;
        float size;
        float fade;
        vec3 tint;
        particle(seed, centre, size, fade, tint);
        vec4 viewPosition = modelViewMatrix * vec4(centre, 1.0);
        viewPosition.xy += position.xy * size;
        vQuad = position.xy * 2.0;
        vFade = fade;
        vTint = tint;
        gl_Position = projectionMatrix * viewPosition;
      }`,
    fragmentShader: `
      uniform float presence;
      varying vec2 vQuad;
      varying float vFade;
      varying vec3 vTint;
      void main() {
        float distanceFromCentre = length(vQuad);
        float soft = smoothstep(1.0, 0.0, distanceFromCentre);
        soft = soft * soft;
        ${outputLine}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/* Sky layers: nebula and light drawn behind everything, fixed to the view. */

// A full-sky shader layer (a sphere seen from inside that never moves with
// the camera and always draws at the far plane). `colorGlsl` defines
// `vec3 skyColor(vec3 direction)`. The layer fades with the body's presence.
function createSkyLayer(context, config) {
  const THREE = context.THREE;
  const uniforms = Object.assign(
    { time: context.shared.time, presence: context.shared.presence },
    config.uniforms
  );
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: { OCTAVES: context.quality.octaves },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        vec4 placed = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = placed.xyww;
        gl_Position.z = placed.w * 0.99999;
      }`,
    fragmentShader: `
      uniform float time;
      uniform float presence;
      varying vec3 vDirection;
      ${NOISE_GLSL}
      ${config.colorGlsl}
      void main() {
        vec3 color = skyColor(normalize(vDirection)) * presence;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), material);
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  return mesh;
}

// A soft round glow drawn on a small canvas, for the Sun's corona.
function createGlowTexture(THREE, stops) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const canvasContext = canvas.getContext("2d");
  const gradient = canvasContext.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const stop of stops) {
    gradient.addColorStop(stop[0], stop[1]);
  }
  canvasContext.fillStyle = gradient;
  canvasContext.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* The build context: what every body builder receives. */

// Gathers the groups, shared uniforms and bookkeeping for one body.
// group > tilt (axial tilt and the lean toward the camera) > orient
// (which map longitude faces +z) > spinner (the slow spin).
function createContext(THREE, bodyId, options) {
  const look = LOOKS[bodyId];
  const settings = QUALITY_SETTINGS[options.quality];
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  const orient = new THREE.Group();
  const spinner = new THREE.Group();
  group.add(tilt);
  tilt.add(orient);
  orient.add(spinner);
  tilt.rotation.set(THREE.MathUtils.degToRad(look.inclination), 0, THREE.MathUtils.degToRad(look.roll));
  orient.rotation.y = -Math.PI / 2 - THREE.MathUtils.degToRad(look.faceLongitude);
  return {
    THREE,
    bodyId,
    look,
    quality: settings,
    options,
    shared: createSharedState(THREE, look),
    group,
    tilt,
    orient,
    spinner,
    updaters: [],
    urls: [],
    canvasTextures: [],
    radius: 1,
    extent: 1,
    approachHandlers: [],
  };
}

// Loads a colour map by body name: the 2048 version when the quality allows
// it and one exists, otherwise the 1024 one. Resolves with the texture or null.
async function loadBodyMap(context, name) {
  let size = 1024;
  if (context.quality.isLargeMapAllowed && LARGE_MAPS.indexOf(name) >= 0) {
    size = 2048;
  }
  return loadFixedMap(context, name + "_" + size + ".webp", true);
}

// Loads one named file from the texture folder.
async function loadFixedMap(context, fileName, isColour) {
  const url = context.options.textureBase + fileName;
  context.urls.push(url);
  return acquireTexture(context.THREE, url, context.options, isColour);
}

// The uniforms for a map and its "did it load" flag.
function mapUniforms(texture) {
  let hasMap = 0;
  if (texture !== null) {
    hasMap = 1;
  }
  return { map: { value: texture }, hasMap: { value: hasMap } };
}

// Makes the body spin slowly about its (tilted) axis.
function addSpin(context, target, speed) {
  if (speed === 0) {
    return;
  }
  context.updaters.push(function spin(elapsedSeconds) {
    target.rotation.y = speed * elapsedSeconds;
  });
}

// Adds a planet sphere with a surface to the spinner and returns the mesh.
function addSurface(context, material) {
  const mesh = createSurfaceMesh(context, material, 1);
  context.spinner.add(mesh);
  return mesh;
}

/* Earth: Blue Marble, clouds, night lights and debris. */

// Earth for the Tower and Cosmodrome stops: NASA's Blue Marble, a slower
// cloud shell, warm night-side lights (with one brighter generic cluster
// standing in for "the City"), a warm terminator and a thin blue limb.
async function buildEarth(context) {
  const THREE = context.THREE;
  const maps = await Promise.all([loadBodyMap(context, "earth"), loadFixedMap(context, "earth_clouds_1024.webp", false)]);
  const surface = createSurfaceMaterial(context, {
    light: { shininess: 320, shineAmount: 0.12 },
    uniforms: {
      uMap: mapUniforms(maps[0]).map,
      uHasMap: mapUniforms(maps[0]).hasMap,
      uCityColor: { value: new THREE.Color(0xffb766) },
      uCityHub: { value: surfacePoint(THREE, 50, 14) },
    },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uCityColor;
      uniform vec3 uCityHub;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.01, 0.05, 0.2), vec3(0.2, 0.25, 0.12));
        albedo = saturate3(map, 1.05) * vec3(0.98, 1.0, 1.04);
        float land = smoothstep(0.0, 0.05, map.r + map.g * 0.25 - map.b * 0.8 + 0.01);
        shine = 1.0 - land;
        vec3 cell = floor(gPoint * 170.0);
        vec3 inside = fract(gPoint * 170.0);
        float density = smoothstep(0.52, 0.78, fbm(gPoint * 7.0 + 2.0));
        float hub = smoothstep(0.34, 0.0, distance(gPoint, uCityHub));
        float chance = hash13(cell);
        float on = step(1.0 - 0.2 * density - hub * 0.5, chance);
        float spot = smoothstep(0.34, 0.0, length(inside - hash33(cell + 3.1)));
        float lights = spot * on * 1.4 + hub * hub * 0.55;
        emissive = uCityColor * lights * land * gNight * 1.1;
      }
    `,
  });
  addSurface(context, surface);
  const cloudMaterial = createSurfaceMaterial(context, {
    isTransparent: true,
    light: { terminatorAmount: 0.7, rimAmount: 0.15 },
    uniforms: { uClouds: { value: maps[1] } },
    declarations: `uniform sampler2D uClouds;`,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        float cover = texture2D(uClouds, vUv).r;
        albedo = vec3(0.95, 0.97, 1.0);
        gAlpha = clamp(cover * 1.05, 0.0, 0.94);
      }
    `,
  });
  const clouds = createSurfaceMesh(context, cloudMaterial, 1.014);
  context.spinner.add(clouds);
  context.updaters.push(function driftClouds(elapsedSeconds) {
    clouds.rotation.y = 0.004 * elapsedSeconds;
  });
  addAtmosphere(context, context.tilt, {
    color: 0x6fa8dc,
    strength: 1.5,
    scale: 1.06,
    warm: 0xe8a35c,
    warmAmount: 0.5,
  });
  context.tilt.add(createDebris(context));
}

// A dozen tiny drifting specks in low orbit: a hint of the old space age.
function createDebris(context) {
  const THREE = context.THREE;
  const count = 14;
  const specks = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.5, 0.3),
    new THREE.MeshBasicMaterial({ color: 0xaeb8c4 }),
    count
  );
  const random = seededRandom(5);
  const placement = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const reach = 1.16 + random() * 0.22;
    position.set(Math.cos(angle) * reach, (random() - 0.5) * 0.5, Math.sin(angle) * reach);
    euler.set(random() * 6, random() * 6, random() * 6);
    rotation.setFromEuler(euler);
    scale.setScalar(0.008 + random() * 0.012);
    placement.compose(position, rotation, scale);
    specks.setMatrixAt(index, placement);
  }
  const pivot = new THREE.Group();
  pivot.add(specks);
  context.updaters.push(function turnDebris(elapsedSeconds) {
    pivot.rotation.y = 0.03 * elapsedSeconds;
  });
  return pivot;
}

/* The Moon. */

// The Moon: NASA's LRO colour mosaic with an ochre grade on the dark maria,
// one pulsing green crack (a generic "something waking below"), no air, and
// a very faint green haze on the dark side only.
async function buildMoon(context) {
  const THREE = context.THREE;
  const texture = await loadBodyMap(context, "moon");
  const surface = createSurfaceMaterial(context, {
    uniforms: {
      uMap: mapUniforms(texture).map,
      uHasMap: mapUniforms(texture).hasMap,
      uOchre: { value: new THREE.Color(0xb9874e) },
      uCrackColor: { value: new THREE.Color(0x5fd18a) },
      uCrackCentre: { value: surfacePoint(THREE, 14, -22) },
    },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uOchre;
      uniform vec3 uCrackColor;
      uniform vec3 uCrackCentre;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.05), vec3(0.4));
        albedo = map * vec3(1.0, 1.0, 0.99) * 1.15;
        float darkness = 1.0 - smoothstep(0.06, 0.2, luminanceOf(map));
        albedo = mix(albedo, albedo * uOchre * 2.6, darkness * 0.35);
        float fromCentre = distance(gPoint, uCrackCentre) + (fbm(gPoint * 9.0) - 0.5) * 0.16;
        float rim = exp(-pow((fromCentre - 0.17) * 16.0, 2.0));
        vec3 cracks = voronoi(gPoint * 11.0);
        float edge = 1.0 - smoothstep(0.0, 0.035, cracks.y - cracks.x);
        float broken = smoothstep(0.45, 0.62, fbm(gPoint * 17.0));
        float pulse = 0.65 + 0.35 * sin(time * 1.5708);
        emissive = uCrackColor * edge * broken * rim * pulse * 0.7;
      }
    `,
  });
  addSurface(context, surface);
  addAtmosphere(context, context.tilt, {
    color: 0x3e8f63,
    strength: 0.09,
    scale: 1.1,
    falloff: 1.6,
    invert: true,
    hazeStrength: 0.1,
    softEdge: 1,
  });
}

/* Venus and Mercury: shader worlds (no public-domain colour maps shipped). */

// Venus: a thick, swirling sulphur-yellow cloud deck with a teal undertone in
// the shadows, under a heavy gold halo. It is all shader, so it costs no bytes.
async function buildVenus(context) {
  const THREE = context.THREE;
  const surface = createSurfaceMaterial(context, {
    uniforms: {
      uDeep: { value: new THREE.Color(0x5e4a1c) },
      uMid: { value: new THREE.Color(0xa88a38) },
      uBright: { value: new THREE.Color(0xdcc67c) },
      uTeal: { value: new THREE.Color(0x5f8f7a) },
    },
    declarations: `
      uniform vec3 uDeep;
      uniform vec3 uMid;
      uniform vec3 uBright;
      uniform vec3 uTeal;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        float drift = time * 0.02;
        vec3 point = gPoint;
        point.x += abs(point.y) * 0.5;
        vec3 warp = vec3(
          fbm(point * 2.4 + vec3(drift, 0.0, 0.0)),
          fbm(point * 2.4 + 11.0),
          fbm(point * 2.4 + 23.0 - vec3(drift, 0.0, 0.0))
        );
        float bands = 0.5 + 0.5 * sin(point.y * 8.0 + (warp.x - 0.5) * 6.0 + warp.z * 2.0);
        float detail = fbm(point * 6.5 + warp * 2.2 + vec3(drift * 2.0, 0.0, 0.0));
        float cloud = mix(bands, detail, 0.6);
        albedo = mix(uDeep, uMid, smoothstep(0.15, 0.55, cloud));
        albedo = mix(albedo, uBright, smoothstep(0.55, 0.9, cloud));
        albedo = mix(albedo, uTeal, (1.0 - smoothstep(0.08, 0.34, cloud)) * 0.45);
      }
    `,
  });
  addSurface(context, surface);
  addAtmosphere(context, context.tilt, {
    color: 0xe8d27a,
    strength: 1.7,
    scale: 1.09,
    falloff: 2.4,
    warm: 0xffb048,
    warmAmount: 0.4,
  });
}

// Mercury: a scorched gold-grey, heavily cratered world. Craters are
// cellular noise at three sizes, lit by nudging the surface normal with the
// height slope; plus a dusty glare at the limb (it has no air).
async function buildMercury(context) {
  const THREE = context.THREE;
  const surface = createSurfaceMaterial(context, {
    light: { shineAmount: 0.35, shininess: 30 },
    uniforms: {
      uDark: { value: new THREE.Color(0x2a2823) },
      uMid: { value: new THREE.Color(0x857a68) },
      uBright: { value: new THREE.Color(0xc2b896) },
    },
    declarations: `
      uniform vec3 uDark;
      uniform vec3 uMid;
      uniform vec3 uBright;
      float craterProfile(vec3 point, float scale, float strength) {
        vec3 cells = voronoi(point * scale);
        float radius = 0.28 + 0.4 * cells.z;
        float across = cells.x / radius;
        float bowl = -(1.0 - across * across) * step(across, 1.0);
        float rim = exp(-pow((across - 1.0) * 5.0, 2.0)) * 0.55;
        float chance = step(0.35, fract(cells.z * 7.13));
        return (bowl * 0.8 + rim) * strength * chance;
      }
      float heightAt(vec3 point) {
        float height = craterProfile(point, 4.0, 1.0);
        height += craterProfile(point, 10.0, 0.5);
        height += craterProfile(point, 24.0, 0.25);
        height += (fbm(point * 6.0) - 0.5) * 0.35;
        return height;
      }
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        float height = heightAt(gPoint);
        vec3 tangentA = normalize(cross(gPoint, vec3(0.0, 1.0, 0.001)));
        vec3 tangentB = cross(gPoint, tangentA);
        float slopeStep = 0.012;
        float slopeA = (heightAt(normalize(gPoint + tangentA * slopeStep)) - height) / slopeStep;
        float slopeB = (heightAt(normalize(gPoint + tangentB * slopeStep)) - height) / slopeStep;
        gNormal = normalize(gNormal - (tangentA * slopeA + tangentB * slopeB) * 0.04);
        float tone = 0.45 + height * 0.35 + (fbm(gPoint * 3.0 + 5.0) - 0.5) * 0.7;
        albedo = mix(uDark, uMid, smoothstep(0.1, 0.55, tone));
        albedo = mix(albedo, uBright, smoothstep(0.55, 1.0, tone) * 0.8);
        float rays = smoothstep(0.82, 1.0, fbm(gPoint * 14.0));
        albedo = mix(albedo, uBright, rays * 0.3);
        shine = smoothstep(0.55, 0.85, fbm(gPoint * 30.0));
      }
    `,
  });
  addSurface(context, surface);
  addAtmosphere(context, context.tilt, {
    color: 0xe6d3a0,
    strength: 0.5,
    scale: 1.03,
    falloff: 4,
    hazeStrength: 0.2,
  });
}

/* The Sun, for the slingshot. */

// The Sun: an unlit sphere with a boiling granulation surface, a limb that
// darkens toward orange, and two soft corona glows (8 and 3 radii). It
// gives light; nothing lights it. Never fully red: gold and white.
async function buildSun(context) {
  const THREE = context.THREE;
  const material = new THREE.ShaderMaterial({
    uniforms: { time: context.shared.time },
    defines: { OCTAVES: context.quality.octaves },
    vertexShader: `
      varying vec3 vLocal;
      varying vec3 vNormalWorld;
      varying vec3 vToCamera;
      void main() {
        vLocal = position;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vToCamera = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float time;
      varying vec3 vLocal;
      varying vec3 vNormalWorld;
      varying vec3 vToCamera;
      ${NOISE_GLSL}
      void main() {
        vec3 point = normalize(vLocal);
        float facing = clamp(dot(normalize(vNormalWorld), normalize(vToCamera)), 0.0, 1.0);
        float drift = time * 0.03;
        float granules = voronoi(point * 16.0 + vec3(drift, drift * 0.6, 0.0)).x;
        float boil = fbm(point * 5.0 + vec3(0.0, drift * 2.0, drift));
        float cells = 1.0 - smoothstep(0.1, 0.75, granules);
        float brightness = 0.95 + 0.05 * cells + (boil - 0.5) * 0.1;
        vec3 limb = vec3(1.0, 0.38, 0.06);
        vec3 mid = vec3(1.0, 0.6, 0.16);
        vec3 core = vec3(1.0, 0.78, 0.32);
        vec3 color = mix(limb, mid, smoothstep(0.0, 0.45, facing));
        color = mix(color, core, smoothstep(0.35, 1.0, facing));
        color = color * brightness * 3.2;
        float spots = smoothstep(0.7, 0.82, fbm(point * 3.0 + 40.0));
        color = mix(color, color * vec3(0.7, 0.5, 0.4), spots * 0.3);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sphere = createSurfaceMesh(context, material, 1);
  context.spinner.add(sphere);
  const glow = createGlowTexture(THREE, [
    [0, "rgba(255,244,214,0.95)"],
    [0.25, "rgba(255,210,120,0.45)"],
    [0.6, "rgba(255,160,70,0.12)"],
    [1, "rgba(255,140,60,0)"],
  ]);
  context.canvasTextures.push(glow);
  const widths = [16, 6];
  const opacities = [0.55, 0.85];
  for (let index = 0; index < widths.length; index += 1) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xffd9a0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: opacities[index],
        toneMapped: false,
      })
    );
    sprite.scale.setScalar(widths[index]);
    context.tilt.add(sprite);
  }
  context.radius = 1;
  context.extent = 8;
}

/* Mars. */

// Mars: the USGS Viking colour map regraded redder, a thin dusty rose
// atmosphere, a drifting dust-storm shell over part of the disc, and Phobos,
// a lumpy little moon in close orbit.
async function buildMars(context) {
  const THREE = context.THREE;
  const texture = await loadBodyMap(context, "mars");
  const surface = createSurfaceMaterial(context, {
    uniforms: { uMap: mapUniforms(texture).map, uHasMap: mapUniforms(texture).hasMap },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.2, 0.06, 0.03), vec3(0.5, 0.2, 0.1));
        albedo = saturate3(map, 1.15) * vec3(1.08, 0.97, 0.92);
        shine = 0.0;
      }
    `,
  });
  addSurface(context, surface);
  const dustMaterial = createSurfaceMaterial(context, {
    isTransparent: true,
    light: { terminatorAmount: 0.3 },
    declarations: ``,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        float drift = time * 0.01;
        vec3 point = vec3(gPoint.x * 3.0 + drift, gPoint.y * 6.5, gPoint.z * 3.0 - drift);
        float storm = fbm(point);
        float region = smoothstep(0.5, 0.68, fbm(gPoint * 1.6 + vec3(3.0, 1.0, 8.0)));
        gAlpha = smoothstep(0.5, 0.78, storm) * region * 0.55;
        albedo = vec3(0.8, 0.46, 0.33);
      }
    `,
  });
  const dust = createSurfaceMesh(context, dustMaterial, 1.012);
  context.spinner.add(dust);
  context.updaters.push(function driftDust(elapsedSeconds) {
    dust.rotation.y = 0.012 * elapsedSeconds;
  });
  addAtmosphere(context, context.tilt, {
    color: 0xe3a27a,
    strength: 1.2,
    scale: 1.05,
    warm: 0xff9a60,
    warmAmount: 0.4,
  });
  context.tilt.add(createPhobos(context));
}

// Phobos: a lumpy potato on a close, quick orbit.
function createPhobos(context) {
  const THREE = context.THREE;
  const geometry = new THREE.IcosahedronGeometry(0.07, 3);
  roughenRock(THREE, geometry, 0.7, 4.2);
  geometry.scale(1.25, 0.95, 1);
  const material = createSurfaceMaterial(context, {
    light: { ambientAmount: 0.25, rimAmount: 0.2 },
    declarations: ``,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        float tone = 0.35 + 0.4 * fbm(vLocal * 40.0);
        albedo = vec3(0.34, 0.27, 0.23) * tone * 1.8;
      }
    `,
  });
  const moon = new THREE.Mesh(geometry, material);
  const pivot = new THREE.Group();
  moon.position.set(1.62, 0.12, 0);
  pivot.add(moon);
  pivot.rotation.set(0.25, 0.5, 0);
  context.updaters.push(function orbitPhobos(elapsedSeconds) {
    pivot.rotation.y = 0.5 + elapsedSeconds * 0.09;
    moon.rotation.y = elapsedSeconds * 0.3;
  });
  return pivot;
}

/* The Reef and the Kuiper scatter: rock fields. */

// The shader of one rock in a field: sun diffuse, a cool hemisphere fill, a
// strong rim, and (on rocks flagged with a vein) glowing Voronoi cracks.
function createRockMaterial(context, config) {
  const THREE = context.THREE;
  return new THREE.ShaderMaterial({
    uniforms: {
      sunDirection: context.shared.sunDirection,
      time: context.shared.time,
      rockColor: { value: new THREE.Color(config.rockColor) },
      sunColor: { value: new THREE.Color(config.sunColor) },
      sunIntensity: { value: config.sunIntensity },
      skyColor: { value: new THREE.Color(config.skyColor) },
      groundColor: { value: new THREE.Color(config.groundColor) },
      ambientAmount: { value: config.ambientAmount },
      rimColor: { value: new THREE.Color(config.rimColor) },
      rimAmount: { value: config.rimAmount },
      veinColor: { value: new THREE.Color(config.veinColor) },
    },
    defines: { OCTAVES: context.quality.octaves },
    vertexShader: `
      attribute float vein;
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      varying vec3 vLocal;
      varying float vVein;
      void main() {
        mat4 placed = modelMatrix * instanceMatrix;
        vec4 world = placed * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(placed) * normal);
        vWorld = world.xyz;
        vLocal = position;
        vVein = vein;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 sunDirection;
      uniform float time;
      uniform vec3 rockColor;
      uniform vec3 sunColor;
      uniform float sunIntensity;
      uniform vec3 skyColor;
      uniform vec3 groundColor;
      uniform float ambientAmount;
      uniform vec3 rimColor;
      uniform float rimAmount;
      uniform vec3 veinColor;
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      varying vec3 vLocal;
      varying float vVein;
      ${NOISE_GLSL}
      void main() {
        vec3 normal = normalize(vNormalWorld);
        vec3 toCamera = normalize(cameraPosition - vWorld);
        float towardSun = dot(normal, normalize(sunDirection));
        float diffuse = clamp((towardSun + 0.15) / 1.15, 0.0, 1.0);
        float tone = 0.55 + 0.7 * fbm(vLocal * 3.0);
        vec3 base = rockColor * tone;
        vec3 ambient = mix(groundColor, skyColor, normal.y * 0.5 + 0.5) * ambientAmount;
        vec3 color = base * (sunColor * sunIntensity * diffuse + ambient);
        float facing = 1.0 - max(dot(normal, toCamera), 0.0);
        color += rimColor * pow(facing, 2.6) * rimAmount * (0.35 + 0.65 * smoothstep(-0.4, 0.4, -towardSun + 0.2));
        vec3 cracks = voronoi(vLocal * 2.0);
        float crack = (1.0 - smoothstep(0.0, 0.09, cracks.y - cracks.x)) * vVein;
        color += veinColor * crack * (1.1 + 0.3 * sin(time * 1.2 + vWorld.x));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Fills an InstancedMesh with lumpy rocks scattered about the origin in a
// flattened shell, avoiding a corridor if one is given (a line the ship
// flies along, in the body's own units). The biggest rocks get veins.
function createRockField(context, config) {
  const THREE = context.THREE;
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  roughenRock(THREE, geometry, 0.7, 1.7);
  const material = createRockMaterial(context, config);
  const rocks = new THREE.InstancedMesh(geometry, material, config.count);
  const random = seededRandom(config.seed);
  const placement = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  const euler = new THREE.Euler();
  const veins = new Float32Array(config.count);
  const corridor = context.options.corridor;
  let start = null;
  let direction = null;
  let corridorLength = 0;
  if (corridor !== undefined && corridor !== null) {
    start = new THREE.Vector3().fromArray(corridor.start);
    direction = new THREE.Vector3().fromArray(corridor.end).sub(start);
    corridorLength = direction.length();
    direction.normalize();
  }
  const closest = new THREE.Vector3();
  for (let index = 0; index < config.count; index += 1) {
    const size = config.minSize + Math.pow(random(), 3) * config.sizeRange;
    let attempts = 0;
    let isClear = false;
    while (!isClear && attempts < 12) {
      attempts = attempts + 1;
      const angle = random() * Math.PI * 2;
      const reach = config.spread * (0.3 + 0.75 * Math.sqrt(random()));
      position.set(Math.cos(angle) * reach, (random() - 0.5) * config.spread * config.flatten, Math.sin(angle) * reach);
      isClear = true;
      if (start !== null) {
        const along = THREE.MathUtils.clamp(position.clone().sub(start).dot(direction), 0, corridorLength);
        closest.copy(start).addScaledVector(direction, along);
        if (position.distanceTo(closest) < corridor.radius + size * 1.4) {
          isClear = false;
        }
      }
    }
    if (!isClear) {
      scale.setScalar(0.0001);
      position.set(0, 1000, 0);
    } else {
      scale.set(size * (0.7 + random() * 0.6), size * (0.6 + random() * 0.5), size * (0.7 + random() * 0.6));
    }
    euler.set(random() * 6.3, random() * 6.3, random() * 6.3);
    rotation.setFromEuler(euler);
    placement.compose(position, rotation, scale);
    rocks.setMatrixAt(index, placement);
    if (size > config.minSize + config.sizeRange * 0.18 && random() < config.veinChance) {
      veins[index] = 1;
    }
  }
  geometry.setAttribute("vein", new THREE.InstancedBufferAttribute(veins, 1));
  rocks.instanceMatrix.needsUpdate = true;
  rocks.frustumCulled = false;
  return rocks;
}

// The Reef (a field, about 3 units across): dark rocks lit from high behind
// with a strong teal rim, a few with glowing teal veins, violet dust haze,
// a few dust ribbons, and a domain-warped violet and magenta nebula sky.
async function buildReef(context) {
  const THREE = context.THREE;
  const rocks = createRockField(context, {
    count: context.quality.rocks,
    seed: 31,
    spread: 3,
    flatten: 0.45,
    minSize: 0.035,
    sizeRange: 0.27,
    veinChance: 0.3,
    rockColor: 0x4e413b,
    sunColor: 0xeaf0ff,
    sunIntensity: 1.9,
    skyColor: 0x6a4aa8,
    groundColor: 0x1a1030,
    ambientAmount: 0.5,
    rimColor: 0x46e0e0,
    rimAmount: 0.75,
    veinColor: 0x3fc7c9,
  });
  context.spinner.add(rocks);
  const haze = createBillboardCloud(context, {
    count: 14,
    seed: 11,
    isAdditive: true,
    uniforms: { uSpread: { value: 3 }, uTint: { value: new THREE.Color(0x5e4a8c) } },
    declarations: `uniform float uSpread; uniform vec3 uTint;`,
    seeds: function placeHaze(index, random) {
      return [random(), random(), random(), random()];
    },
    particleGlsl: `
      void particle(vec4 seed, out vec3 centre, out float size, out float fade, out vec3 tint) {
        float angle = seed.x * 6.2831853;
        float reach = uSpread * (0.2 + 0.7 * seed.y);
        centre = vec3(cos(angle) * reach, (seed.z - 0.5) * uSpread * 0.4, sin(angle) * reach);
        size = uSpread * (0.7 + 0.9 * seed.w);
        fade = 0.09;
        tint = uTint;
      }
    `,
  });
  context.spinner.add(haze);
  for (const ribbon of createDustRibbons(context)) {
    context.spinner.add(ribbon);
  }
  const nebula = createSkyLayer(context, {
    uniforms: {
      uPurple: { value: new THREE.Color(0x4b2a7a) },
      uMagenta: { value: new THREE.Color(0xb04fa8) },
      uTeal: { value: new THREE.Color(0x3fc7c9) },
    },
    colorGlsl: `
      uniform vec3 uPurple;
      uniform vec3 uMagenta;
      uniform vec3 uTeal;
      vec3 skyColor(vec3 direction) {
        vec3 q = direction * 1.7;
        float drift = time * 0.006;
        float warp = fbm(q * 1.4 + vec3(drift, 0.0, 0.0));
        float cloud = fbm(q * 2.0 + warp * 2.2 + 4.0);
        float wisp = ridged(q * 3.0 + warp * 3.0 + 9.0);
        vec3 color = uPurple * smoothstep(0.34, 0.76, cloud) * 0.32;
        color += uMagenta * smoothstep(0.5, 0.9, wisp * cloud * 1.8) * 0.3;
        color += uTeal * smoothstep(0.8, 0.96, wisp) * 0.18;
        return color;
      }
    `,
  });
  context.group.add(nebula);
  context.radius = 3;
  context.extent = 3;
}

// A few curved strips of dust drifting through the Reef.
function createDustRibbons(context) {
  const THREE = context.THREE;
  const ribbons = [];
  const random = seededRandom(77);
  for (let ribbonIndex = 0; ribbonIndex < 3; ribbonIndex += 1) {
    const points = [];
    const phase = random() * 6.28;
    const tilt = (random() - 0.5) * 1.2;
    for (let step = 0; step < 48; step += 1) {
      const angle = phase + step * 0.07;
      const reach = 1.3 + 0.9 * Math.sin(step * 0.15 + ribbonIndex);
      points.push(new THREE.Vector3(Math.cos(angle) * reach, Math.sin(angle * 1.7) * 0.25 + tilt * 0.3, Math.sin(angle) * reach));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(points).getPoints(120));
    const line = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({
        color: 0x9a86e0,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ribbons.push(line);
  }
  return ribbons;
}

/* Io, Europa and Jupiter. */

// Io: the Galileo colour mosaic pushed a little richer, dark hot-spot pits
// glowing orange, three umbrella plumes, a thin gold limb haze and a few
// white-gold motes drifting up off the surface.
async function buildIo(context) {
  const THREE = context.THREE;
  const texture = await loadBodyMap(context, "io");
  const surface = createSurfaceMaterial(context, {
    uniforms: {
      uMap: mapUniforms(texture).map,
      uHasMap: mapUniforms(texture).hasMap,
      uHot: { value: new THREE.Color(0xff6a1f) },
    },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uHot;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.5, 0.35, 0.05), vec3(0.8, 0.65, 0.15));
        albedo = saturate3(map, 1.0) * vec3(1.0, 0.95, 0.85);
        float pit = 1.0 - smoothstep(0.004, 0.03, luminanceOf(map));
        float flicker = 0.7 + 0.3 * sin(time * 1.3 + gLongitude * 9.0);
        emissive = uHot * pit * flicker * 0.9;
      }
    `,
  });
  addSurface(context, surface);
  addAtmosphere(context, context.tilt, {
    color: 0xf2d58a,
    strength: 0.7,
    scale: 1.045,
    warm: 0xffa040,
    warmAmount: 0.3,
  });
  const plumes = [
    { latitude: -19, longitude: -105, height: 0.34 },
    { latitude: -2, longitude: 153, height: 0.26 },
    { latitude: 12, longitude: 40, height: 0.22 },
  ];
  const normals = [];
  const tangents = [];
  const heights = [];
  for (const plume of plumes) {
    const normal = surfacePoint(THREE, plume.latitude, plume.longitude);
    normals.push(normal);
    tangents.push(new THREE.Vector3().crossVectors(normal, new THREE.Vector3(0, 1, 0.001)).normalize());
    heights.push(plume.height);
  }
  const plumeCloud = createBillboardCloud(context, {
    count: context.quality.plumeParticles * 3,
    seed: 3,
    isAdditive: true,
    uniforms: {
      uPlumeNormal: { value: normals },
      uPlumeTangent: { value: tangents },
      uPlumeHeight: { value: heights },
    },
    declarations: `
      uniform vec3 uPlumeNormal[3];
      uniform vec3 uPlumeTangent[3];
      uniform float uPlumeHeight[3];
    `,
    seeds: function seedPlume(index, random) {
      return [random(), random(), random(), index % 3];
    },
    particleGlsl: `
      void particle(vec4 seed, out vec3 centre, out float size, out float fade, out vec3 tint) {
        int plume = int(seed.w + 0.5);
        vec3 up = uPlumeNormal[plume];
        vec3 across = uPlumeTangent[plume];
        vec3 along = cross(up, across);
        float life = fract(time * 0.1 + seed.x);
        float rise = life * (2.0 - life);
        float height = uPlumeHeight[plume] * (rise - 0.2 * life * life);
        float spread = uPlumeHeight[plume] * 0.85 * pow(life, 1.7) * (0.4 + 0.6 * seed.z);
        float angle = seed.y * 6.2831853;
        centre = up * 1.004 + up * height + (across * cos(angle) + along * sin(angle)) * spread;
        size = 0.04 + 0.09 * life;
        fade = sin(life * 3.14159) * 0.045;
        tint = vec3(1.0, 0.93, 0.7);
      }
    `,
  });
  context.spinner.add(plumeCloud);
  const motes = createBillboardCloud(context, {
    count: 40,
    seed: 17,
    isAdditive: true,
    uniforms: {},
    declarations: ``,
    seeds: function seedMotes(index, random) {
      return [random(), random(), random(), random()];
    },
    particleGlsl: `
      void particle(vec4 seed, out vec3 centre, out float size, out float fade, out vec3 tint) {
        float life = fract(time * 0.03 + seed.x);
        float azimuth = seed.y * 6.2831853;
        float elevation = (seed.z - 0.5) * 2.6;
        vec3 direction = normalize(vec3(cos(azimuth) * cos(elevation), sin(elevation), sin(azimuth) * cos(elevation)));
        centre = direction * (1.01 + life * 0.18);
        size = 0.012 + 0.012 * seed.w;
        fade = sin(life * 3.14159) * 0.6;
        tint = vec3(1.0, 0.95, 0.76);
      }
    `,
  });
  context.spinner.add(motes);
}

// Europa: the Galileo / Voyager mosaic pushed cold and cyan, with its tan
// lineae cracks emphasised, glints of fresh ice, a frosty limb and a warm
// bounce from Jupiter's side.
async function buildEuropa(context) {
  const THREE = context.THREE;
  const texture = await loadBodyMap(context, "europa");
  const surface = createSurfaceMaterial(context, {
    uniforms: {
      uMap: mapUniforms(texture).map,
      uHasMap: mapUniforms(texture).hasMap,
      uLineae: { value: new THREE.Color(0xb08a66) },
    },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uLineae;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.5, 0.65, 0.75), vec3(0.8, 0.9, 0.95));
        float blur = 0.0;
        if (uHasMap > 0.5) {
          blur = (luminanceOf(texture2D(uMap, vUv + vec2(0.009, 0.0)).rgb) + luminanceOf(texture2D(uMap, vUv - vec2(0.009, 0.0)).rgb)
            + luminanceOf(texture2D(uMap, vUv + vec2(0.0, 0.016)).rgb) + luminanceOf(texture2D(uMap, vUv - vec2(0.0, 0.016)).rgb)) * 0.25;
        } else {
          blur = luminanceOf(map);
        }
        float detail = luminanceOf(map) - blur;
        albedo = saturate3(map, 0.95) * vec3(0.62, 0.82, 1.0);
        albedo *= 1.0 + detail * 1.6;
        albedo += uLineae * max(-detail, 0.0) * 1.4;
        shine = smoothstep(0.52, 0.8, fbm(gPoint * 28.0));
      }
    `,
  });
  addSurface(context, surface);
  addAtmosphere(context, context.tilt, {
    color: 0xbfe6ff,
    strength: 0.75,
    scale: 1.04,
    falloff: 3.4,
    warm: 0xe8c49a,
    warmAmount: 0.2,
  });
}

// Jupiter (the backdrop body): the Cassini cylindrical map with a soft
// cream limb glow.
async function buildJupiter(context) {
  const texture = await loadBodyMap(context, "jupiter");
  const surface = createSurfaceMaterial(context, {
    uniforms: { uMap: mapUniforms(texture).map, uHasMap: mapUniforms(texture).hasMap },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.45, 0.3, 0.2), vec3(0.8, 0.65, 0.5));
        albedo = saturate3(map, 1.08) * vec3(1.02, 0.99, 0.95);
      }
    `,
  });
  addSurface(context, surface);
  addAtmosphere(context, context.tilt, {
    color: 0xe0b58a,
    strength: 0.7,
    scale: 1.035,
    warm: 0xffa860,
    warmAmount: 0.3,
  });
}

/* Saturn, the Dreadnaught stop and Titan. */

// The ring: a flat disc whose colour and see-through-ness come from a
// strip map running from the inner edge (u = 0) to the outer edge (u = 1).
// It is lit on the Sun's side, dim and glowing from behind, and the planet's
// shadow falls across it.
function createRings(context, ringTexture) {
  const THREE = context.THREE;
  const geometry = new THREE.RingGeometry(SATURN_RING_INNER, SATURN_RING_OUTER, 192, 1);
  const positions = geometry.attributes.position;
  const uvs = geometry.attributes.uv;
  const corner = new THREE.Vector3();
  for (let index = 0; index < positions.count; index += 1) {
    corner.fromBufferAttribute(positions, index);
    const across = (corner.length() - SATURN_RING_INNER) / (SATURN_RING_OUTER - SATURN_RING_INNER);
    uvs.setXY(index, across, 0.5);
  }
  geometry.rotateX(-Math.PI / 2);
  let hasRing = 0;
  if (ringTexture !== null) {
    hasRing = 1;
    ringTexture.anisotropy = 8;
    ringTexture.wrapS = THREE.ClampToEdgeWrapping;
  }
  const light = Object.assign({}, DEFAULT_LIGHT, context.look.light);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      sunDirection: context.shared.sunDirection,
      ringMap: { value: ringTexture },
      hasRing: { value: hasRing },
      sunColor: { value: new THREE.Color(light.sunColor) },
      sunIntensity: { value: light.sunIntensity },
      ambientAmount: { value: light.ambientAmount },
    },
    vertexShader: `
      uniform vec3 sunDirection;
      varying vec2 vUv;
      varying vec3 vLocal;
      varying vec3 vSunLocal;
      varying vec3 vViewLocal;
      void main() {
        vUv = uv;
        vLocal = position;
        vec4 world = modelMatrix * vec4(position, 1.0);
        mat3 toLocal = transpose(mat3(modelMatrix));
        vSunLocal = normalize(toLocal * sunDirection);
        vViewLocal = toLocal * (cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D ringMap;
      uniform float hasRing;
      uniform vec3 sunColor;
      uniform float sunIntensity;
      uniform float ambientAmount;
      varying vec2 vUv;
      varying vec3 vLocal;
      varying vec3 vSunLocal;
      varying vec3 vViewLocal;
      void main() {
        vec4 strip = vec4(0.8, 0.72, 0.6, 0.5);
        if (hasRing > 0.5) {
          strip = texture2D(ringMap, vec2(vUv.x, 0.5));
        }
        vec3 toSun = normalize(vSunLocal);
        vec3 toViewer = normalize(vViewLocal);
        float sameSide = step(0.0, toSun.y * toViewer.y);
        float sideLight = mix(0.32, 1.0, sameSide);
        float b = dot(vLocal, toSun);
        float c = dot(vLocal, vLocal) - 1.0;
        float reach = b * b - c;
        float shadow = 0.0;
        if (b < 0.0 && reach > 0.0) {
          shadow = smoothstep(0.0, 0.04, reach);
        }
        float lightAmount = sideLight * (1.0 - shadow * 0.92);
        vec3 color = strip.rgb * (sunColor * sunIntensity * 0.42 * lightAmount + vec3(0.05) * ambientAmount);
        float alpha = clamp(strip.a * 1.1, 0.0, 1.0);
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  return mesh;
}

// Saturn: the derived Cassini band map with its rings. `isDreadnaught`
// is the same planet under a darker, greener light and a dark haze along
// the ring plane (generic natural scenery: no model of the Dreadnaught).
async function buildSaturn(context, isDreadnaught) {
  const THREE = context.THREE;
  const maps = await Promise.all([loadBodyMap(context, "saturn"), loadFixedMap(context, "saturn_ring_1024x8.webp", true)]);
  const surface = createSurfaceMaterial(context, {
    uniforms: {
      uMap: mapUniforms(maps[0]).map,
      uHasMap: mapUniforms(maps[0]).hasMap,
      uRingMap: { value: maps[1] },
      uHasRing: mapUniforms(maps[1]).hasMap,
    },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform sampler2D uRingMap;
      uniform float uHasRing;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.6, 0.5, 0.3), vec3(0.8, 0.7, 0.5));
        albedo = saturate3(map, 1.1) * vec3(0.82, 0.78, 0.7);
        vec3 toSun = normalize(vSunLocal);
        if (uHasRing > 0.5 && abs(toSun.y) > 0.001) {
          float along = -gPoint.y / toSun.y;
          if (along > 0.0) {
            vec3 hit = gPoint + toSun * along;
            float across = (length(hit.xz) - ${SATURN_RING_INNER.toFixed(4)}) / ${(SATURN_RING_OUTER - SATURN_RING_INNER).toFixed(4)};
            if (across > 0.0 && across < 1.0) {
              float opacity = texture2D(uRingMap, vec2(across, 0.5)).a;
              gShadow = 1.0 - opacity * 0.85;
            }
          }
        }
      }
    `,
  });
  addSurface(context, surface);
  context.tilt.add(createRings(context, maps[1]));
  let atmosphereColor = 0xe6d3a0;
  if (isDreadnaught) {
    atmosphereColor = 0x9ab08a;
  }
  addAtmosphere(context, context.tilt, {
    color: atmosphereColor,
    strength: 0.6,
    scale: 1.035,
    warm: 0xffb060,
    warmAmount: 0.25,
  });
  context.radius = 1;
  context.extent = SATURN_RING_OUTER;
  if (isDreadnaught) {
    addDreadnaughtHaze(context);
  }
}

// The Dreadnaught stop's scenery: a dark smoky haze drifting in the ring
// plane, with a very faint green glow in it. Only noise and soft dots.
function addDreadnaughtHaze(context) {
  const THREE = context.THREE;
  const smoke = createBillboardCloud(context, {
    count: 70,
    seed: 21,
    isAdditive: false,
    uniforms: { uTint: { value: new THREE.Color(0x26321e) } },
    declarations: `uniform vec3 uTint;`,
    seeds: function seedSmoke(index, random) {
      return [random(), random(), random(), random()];
    },
    particleGlsl: `
      void particle(vec4 seed, out vec3 centre, out float size, out float fade, out vec3 tint) {
        float angle = seed.x * 6.2831853 + time * 0.004;
        float reach = 1.35 + seed.y * 1.4;
        centre = vec3(cos(angle) * reach, (seed.z - 0.5) * 0.12, sin(angle) * reach);
        size = 0.55 + seed.w * 0.7;
        fade = 0.28;
        tint = uTint;
      }
    `,
  });
  context.tilt.add(smoke);
  const glow = createBillboardCloud(context, {
    count: 50,
    seed: 22,
    isAdditive: true,
    uniforms: { uTint: { value: new THREE.Color(0x9fe07a) } },
    declarations: `uniform vec3 uTint;`,
    seeds: function seedGlow(index, random) {
      return [random(), random(), random(), random()];
    },
    particleGlsl: `
      void particle(vec4 seed, out vec3 centre, out float size, out float fade, out vec3 tint) {
        float angle = seed.x * 6.2831853;
        float reach = 1.4 + seed.y * 1.1;
        centre = vec3(cos(angle) * reach, (seed.z - 0.5) * 0.08, sin(angle) * reach);
        size = 0.5 + seed.w * 0.5;
        fade = 0.02;
        tint = uTint;
      }
    `,
  });
  context.tilt.add(glow);
}

// Titan: the Cassini map under an opaque, fuzzy amber haze (the real look,
// which hides the mosaic's seams) with a wide soft limb. `setApproach` blends
// the haze toward Destiny's cold teal-grey overcast.
async function buildTitan(context) {
  const THREE = context.THREE;
  const texture = await loadBodyMap(context, "titan");
  const surface = createSurfaceMaterial(context, {
    uniforms: { uMap: mapUniforms(texture).map, uHasMap: mapUniforms(texture).hasMap },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.2, 0.1, 0.04), vec3(0.45, 0.25, 0.1));
        albedo = map * vec3(0.75, 0.8, 0.8);
      }
    `,
  });
  addSurface(context, surface);
  const deck = createSurfaceMaterial(context, {
    isTransparent: true,
    writesDepth: true,
    light: { wrap: 0.45, terminatorAmount: 0.5, rimAmount: 0.04, ambientAmount: 0.55 },
    uniforms: {
      uOrange: { value: new THREE.Color(0xd9853b) },
      uOvercast: { value: new THREE.Color(0x7e9893) },
      uApproach: context.shared.approach,
    },
    declarations: `
      uniform vec3 uOrange;
      uniform vec3 uOvercast;
      uniform float uApproach;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        float streaks = fbm(vec3(gPoint.x * 2.5, gPoint.y * 9.0, gPoint.z * 2.5) + time * 0.004);
        albedo = mix(uOrange, uOvercast, uApproach) * (0.55 + 0.4 * streaks);
        gAlpha = 0.94 - 0.1 * streaks;
      }
    `,
  });
  const haze = createSurfaceMesh(context, deck, 1.03);
  context.spinner.add(haze);
  addAtmosphere(context, context.tilt, {
    color: 0xd9853b,
    strength: 1.35,
    scale: 1.14,
    falloff: 1.7,
    warm: 0xffb060,
    warmAmount: 0.3,
    hazeStrength: 0.2,
    baseRadius: 1.03,
    hazeRadius: 1.034,
  });
}

/* Nessus and Neptune. */

// Nessus: an invented, lumpy centaur world (a sphere pushed in and out by
// ridged noise), umber rock with crimson canopy patches, bright branching
// white rivers, a humid teal halo and a swirl of teal and orange cloud.
async function buildNessus(context) {
  const THREE = context.THREE;
  const surface = createSurfaceMaterial(context, {
    displace: `
      float nessusRadius(vec3 direction) {
        vec3 unit = normalize(direction);
        float lumps = (fbm(unit * 1.25 + 4.0) - 0.5) * 0.42;
        float ridges = (ridged(unit * 2.1 + 9.0) - 0.4) * 0.22;
        return 1.0 + lumps + ridges;
      }
      vec3 displace(vec3 direction) {
        vec3 unit = normalize(direction);
        return unit * nessusRadius(unit);
      }
    `,
    uniforms: {
      uRock: { value: new THREE.Color(0x3a2e2a) },
      uCrimson: { value: new THREE.Color(0xb3202e) },
      uCoral: { value: new THREE.Color(0xe0525a) },
      uMilk: { value: new THREE.Color(0xf2eee6) },
    },
    declarations: `
      uniform vec3 uRock;
      uniform vec3 uCrimson;
      uniform vec3 uCoral;
      uniform vec3 uMilk;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 unit = gPoint;
        vec3 reference = vec3(0.0, 1.0, 0.0);
        if (abs(unit.y) > 0.9) {
          reference = vec3(1.0, 0.0, 0.0);
        }
        vec3 tangentA = normalize(cross(unit, reference));
        vec3 tangentB = cross(unit, tangentA);
        float epsilon = 0.015;
        vec3 centre = displace(unit);
        vec3 shiftA = displace(normalize(unit + tangentA * epsilon)) - centre;
        vec3 shiftB = displace(normalize(unit + tangentB * epsilon)) - centre;
        vec3 shapeNormal = normalize(cross(shiftA, shiftB));
        if (dot(shapeNormal, unit) < 0.0) {
          shapeNormal = -shapeNormal;
        }
        float fine = fbm(unit * 14.0);
        gNormal = normalize(shapeNormal + (fine - 0.5) * 0.25 * tangentA + (fbm(unit * 14.0 + 7.0) - 0.5) * 0.25 * tangentB);
        vec3 bend = (vec3(fbm(unit * 3.0), fbm(unit * 3.0 + 5.0), fbm(unit * 3.0 + 9.0)) - 0.5) * 1.8;
        vec3 cells = voronoi(unit * 3.6 + bend + 1.3);
        float canopy = smoothstep(0.3, 0.5, cells.z) * (1.0 - smoothstep(0.5, 0.75, cells.x));
        canopy = max(canopy, smoothstep(0.5, 0.7, fbm(unit * 3.0 + 8.0)));
        vec3 leaves = mix(uCrimson, uCoral, smoothstep(0.3, 0.8, fbm(unit * 9.0 + 2.0)));
        albedo = mix(uRock * (0.7 + 0.6 * fine), leaves, canopy);
        vec3 warped = unit * 3.2 + (vec3(fbm(unit * 2.0), fbm(unit * 2.0 + 5.0), fbm(unit * 2.0 + 9.0)) - 0.5) * 1.1;
        float river = smoothstep(0.8, 0.9, ridged(warped));
        albedo = mix(albedo, uMilk, river);
        emissive = uMilk * river * 0.3 * (0.4 + 0.6 * gDay);
        shine = river * 0.8;
      }
    `,
  });
  addSurface(context, surface);
  const clouds = createSurfaceMaterial(context, {
    isTransparent: true,
    light: { terminatorAmount: 0.4, rimAmount: 0.2 },
    uniforms: { uTealCloud: { value: new THREE.Color(0x7db8a8) }, uOrangeCloud: { value: new THREE.Color(0xe89a4a) } },
    declarations: `
      uniform vec3 uTealCloud;
      uniform vec3 uOrangeCloud;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 point = gPoint * 2.2 + vec3(time * 0.01, 0.0, 0.0);
        float warp = fbm(point + 3.0);
        float swirl = fbm(point * 1.6 + warp * 2.4);
        float mask = smoothstep(0.5, 0.78, swirl);
        albedo = mix(uTealCloud, uOrangeCloud, smoothstep(0.55, 0.85, fbm(point * 2.0 + 12.0)));
        gAlpha = mask * 0.3;
      }
    `,
  });
  const cloudShell = createSurfaceMesh(context, clouds, 1.1);
  context.spinner.add(cloudShell);
  context.updaters.push(function driftClouds(elapsedSeconds) {
    cloudShell.rotation.y = 0.02 * elapsedSeconds;
  });
  addAtmosphere(context, context.tilt, {
    color: 0x8fd0c0,
    strength: 0.2,
    scale: 1.28,
    falloff: 2.8,
    warm: 0xe89a4a,
    warmAmount: 0.4,
    hazeStrength: 0.4,
  });
  const backdrop = createSkyLayer(context, {
    uniforms: { uTealSky: { value: new THREE.Color(0x2f6e6a) }, uOrangeSky: { value: new THREE.Color(0xe89a4a) } },
    colorGlsl: `
      uniform vec3 uTealSky;
      uniform vec3 uOrangeSky;
      vec3 skyColor(vec3 direction) {
        vec3 q = direction * 1.8;
        float warp = fbm(q * 1.3 + vec3(time * 0.005, 0.0, 0.0));
        float swirl = fbm(q * 2.0 + warp * 2.6 + 6.0);
        vec3 color = uTealSky * smoothstep(0.3, 0.75, swirl) * 0.38;
        color += uOrangeSky * smoothstep(0.62, 0.9, swirl * warp * 1.9) * 0.28;
        return color;
      }
    `,
  });
  context.group.add(backdrop);
  context.radius = 1;
  context.extent = 1.3;
}

// Neptune (for Neomuna): the derived Voyager 2 map graded to deep cobalt, a
// bright blue limb, a faster shell of white methane streaks, and a faint
// generic pattern of cyan, violet and magenta light points on the night side
// (a "hidden city" glow: no buildings, no skyline).
async function buildNeptune(context) {
  const THREE = context.THREE;
  const texture = await loadBodyMap(context, "neptune");
  const surface = createSurfaceMaterial(context, {
    light: { shineAmount: 0.4, shininess: 70 },
    uniforms: {
      uMap: mapUniforms(texture).map,
      uHasMap: mapUniforms(texture).hasMap,
      uCyan: { value: new THREE.Color(0x3fb8e8) },
      uViolet: { value: new THREE.Color(0xb44fe0) },
      uMagenta: { value: new THREE.Color(0xff4fa3) },
    },
    declarations: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      uniform vec3 uMagenta;
    `,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 map = readMap(uMap, uHasMap, vUv, vec3(0.02, 0.08, 0.35), vec3(0.1, 0.3, 0.7));
        albedo = saturate3(map, 1.2) * vec3(0.3, 0.46, 1.0);
        shine = 0.5;
        vec2 grid = vec2(gLongitude * 11.0, gLatitude * 17.0);
        vec2 cell = floor(grid);
        vec2 inside = fract(grid);
        float cluster = smoothstep(0.5, 0.68, fbm(gPoint * 4.2 + 9.0));
        float chance = hash13(vec3(cell, 3.0));
        float on = step(0.3, cluster) * step(0.5, chance);
        float spot = smoothstep(0.17, 0.0, length(inside - 0.5));
        float tone = hash13(vec3(cell, 7.0));
        vec3 lightColor = mix(uCyan, uViolet, step(0.5, tone));
        lightColor = mix(lightColor, uMagenta, step(0.92, tone));
        float band = 1.0 - smoothstep(0.9, 1.15, abs(gLatitude));
        emissive = lightColor * spot * on * band * gNight * 1.8;
      }
    `,
  });
  addSurface(context, surface);
  const streaks = createSurfaceMaterial(context, {
    isTransparent: true,
    light: { terminatorAmount: 0.2, rimAmount: 0.3 },
    declarations: ``,
    surface: `
      void surface(inout vec3 albedo, inout vec3 emissive, inout float shine) {
        vec3 point = vec3(gPoint.x * 2.6, gPoint.y * 15.0, gPoint.z * 2.6);
        float noise = fbm(point + 3.0);
        float edge = smoothstep(0.58, 0.78, noise);
        albedo = vec3(0.86, 0.96, 1.0);
        gAlpha = edge * 0.5 * (1.0 - smoothstep(0.7, 1.0, abs(gPoint.y)));
      }
    `,
  });
  const streakShell = createSurfaceMesh(context, streaks, 1.012);
  context.spinner.add(streakShell);
  context.updaters.push(function turnStreaks(elapsedSeconds) {
    streakShell.rotation.y = 0.012 * elapsedSeconds;
  });
  addAtmosphere(context, context.tilt, {
    color: 0x4fa8ff,
    strength: 1.8,
    scale: 1.07,
    falloff: 2.6,
    warm: 0x9a6aff,
    warmAmount: 0.3,
  });
}

/* Leviathan and the edge: generic deep space. */

// The Leviathan stop: no body at all, only a faint gold nebula and a loose
// scatter of distant warm lights. No structure, no ship.
async function buildLeviathan(context) {
  const THREE = context.THREE;
  const haze = createSkyLayer(context, {
    uniforms: { uGold: { value: new THREE.Color(0xe2c46a) }, uBronze: { value: new THREE.Color(0x8a6b2a) } },
    colorGlsl: `
      uniform vec3 uGold;
      uniform vec3 uBronze;
      vec3 skyColor(vec3 direction) {
        vec3 q = direction * 1.6;
        float warp = fbm(q * 1.2 + vec3(0.0, time * 0.004, 0.0));
        float cloud = fbm(q * 2.2 + warp * 2.0 + 15.0);
        vec3 color = uBronze * smoothstep(0.3, 0.8, cloud) * 0.13;
        color += uGold * smoothstep(0.58, 0.9, cloud * warp * 1.9) * 0.08;
        return color;
      }
    `,
  });
  context.group.add(haze);
  const lights = createBillboardCloud(context, {
    count: 70,
    seed: 41,
    isAdditive: true,
    uniforms: {},
    declarations: ``,
    seeds: function seedLights(index, random) {
      return [random(), random(), random(), random()];
    },
    particleGlsl: `
      void particle(vec4 seed, out vec3 centre, out float size, out float fade, out vec3 tint) {
        float azimuth = seed.x * 6.2831853;
        float elevation = (seed.y - 0.5) * 1.2;
        float reach = 2.2 + seed.z * 1.6;
        centre = vec3(cos(azimuth) * cos(elevation), sin(elevation), sin(azimuth) * cos(elevation)) * reach;
        size = 0.05 + 0.08 * seed.w;
        fade = 0.4 + 0.25 * sin(time * (0.4 + seed.w) + seed.x * 40.0);
        tint = mix(vec3(1.0, 0.86, 0.5), vec3(1.0, 0.97, 0.88), seed.w);
      }
    `,
  });
  context.spinner.add(lights);
  context.radius = 3;
  context.extent = 3;
}

// A cold scatter of icy rocks, as a field (used by the Kuiper waypoint
// and by the edge).
function createIcyRocks(context, count) {
  return createRockField(context, {
    count,
    seed: 63,
    spread: 3,
    flatten: 0.5,
    minSize: 0.03,
    sizeRange: 0.22,
    veinChance: 0,
    rockColor: 0x9fb3c8,
    sunColor: 0xdfe8ff,
    sunIntensity: 1.0,
    skyColor: 0x3a4a7a,
    groundColor: 0x0b1430,
    ambientAmount: 0.8,
    rimColor: 0x7fffd4,
    rimAmount: 0.5,
    veinColor: 0x000000,
  });
}

// The Kuiper belt waypoint: a sparse scatter of bluish-white icy rocks.
async function buildKuiper(context) {
  const rocks = createIcyRocks(context, context.quality.kuiperRocks);
  context.spinner.add(rocks);
  context.radius = 3;
  context.extent = 3;
}

// The heliopause waypoint: a huge, faint blue shell the ship passes through
// once, brighter at its edge, with alpha never above 0.15.
async function buildHeliopause(context) {
  const THREE = context.THREE;
  const material = new THREE.ShaderMaterial({
    uniforms: { presence: context.shared.presence, shellColor: { value: new THREE.Color(0x7ac6ff) } },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float presence;
      uniform vec3 shellColor;
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vec3 toCamera = normalize(cameraPosition - vWorld);
        float edge = pow(1.0 - abs(dot(normalize(vNormalWorld), toCamera)), 2.2);
        float across = smoothstep(0.0, 0.3, vUv.x) * smoothstep(0.0, 0.3, 1.0 - vUv.x);
        float along = smoothstep(0.0, 0.3, vUv.y) * smoothstep(0.0, 0.3, 1.0 - vUv.y);
        float alpha = min(0.15, 0.03 + edge * 0.14) * presence * across * along;
        gl_FragColor = vec4(shellColor * alpha, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(4, 64, 32, 0, Math.PI * 1.1, 0.3, 2.5), material);
  shell.rotation.y = Math.PI * 0.45;
  context.spinner.add(shell);
  context.spinner.add(createIcyRocks(context, Math.round(context.quality.kuiperRocks * 0.5)));
  context.radius = 3;
  context.extent = 4;
}

// The edge (Kepler and beyond): near-black space, a faint Milky Way band,
// a sparse Kuiper scatter and one slow, translucent aurora curtain in
// aquamarine and violet.
async function buildEdge(context) {
  const THREE = context.THREE;
  const milkyWay = createSkyLayer(context, {
    uniforms: { uDust: { value: new THREE.Color(0x3a4a7a) }, uStar: { value: new THREE.Color(0xc9d6ff) } },
    colorGlsl: `
      uniform vec3 uDust;
      uniform vec3 uStar;
      vec3 skyColor(vec3 direction) {
        vec3 bandNormal = normalize(vec3(0.35, 1.0, 0.25));
        float across = dot(direction, bandNormal);
        float band = exp(-across * across * 26.0);
        float grain = fbm(direction * 7.0 + 3.0);
        float lanes = smoothstep(0.35, 0.75, fbm(direction * 12.0 + 20.0));
        vec3 color = uDust * band * (0.25 + 0.75 * grain) * 0.5;
        color += uStar * band * lanes * 0.05;
        return color;
      }
    `,
  });
  context.group.add(milkyWay);
  const curtainMaterial = new THREE.ShaderMaterial({
    uniforms: {
      time: context.shared.time,
      presence: context.shared.presence,
      aqua: { value: new THREE.Color(0x7fffd4) },
      violet: { value: new THREE.Color(0x9b7bff) },
    },
    defines: { OCTAVES: context.quality.octaves },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float presence;
      uniform vec3 aqua;
      uniform vec3 violet;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float streak = fbm(vec3(vUv.x * 46.0, time * 0.03, vUv.y * 0.35));
        float fold = fbm(vec3(vUv.x * 3.0 + time * 0.01, 4.0, vUv.y * 1.5));
        float height = smoothstep(0.0, 0.4, vUv.y) * pow(1.0 - smoothstep(0.35, 1.0, vUv.y), 1.6);
        float edgeFade = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
        float alpha = (0.05 + 0.1 * smoothstep(0.35, 0.8, streak * (0.6 + fold))) * height * edgeFade * presence;
        vec3 color = mix(aqua, violet, smoothstep(0.2, 0.8, vUv.x + (fold - 0.5) * 0.6));
        gl_FragColor = vec4(color * alpha * 2.0, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const curtain = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 2.6, 96, 1, true, Math.PI - 1.2, 2.4), curtainMaterial);
  curtain.position.y = 0.9;
  curtain.rotation.set(0.1, 0, -0.06);
  curtain.renderOrder = -5;
  context.tilt.add(curtain);
  context.spinner.add(createIcyRocks(context, Math.round(context.quality.kuiperRocks * 0.7)));
  context.radius = 3;
  context.extent = 4;
}

/* The public builder. */

const BUILDERS = {
  earth: buildEarth,
  moon: buildMoon,
  venus: buildVenus,
  mercury: buildMercury,
  sun: buildSun,
  mars: buildMars,
  reef: buildReef,
  io: buildIo,
  europa: buildEuropa,
  jupiter: buildJupiter,
  saturn: function buildPlainSaturn(context) {
    return buildSaturn(context, false);
  },
  dreadnaught: function buildDreadnaughtSaturn(context) {
    return buildSaturn(context, true);
  },
  titan: buildTitan,
  leviathan: buildLeviathan,
  nessus: buildNessus,
  neptune: buildNeptune,
  kuiper: buildKuiper,
  heliopause: buildHeliopause,
  edge: buildEdge,
};

// Fills in the options the caller left out.
function normaliseOptions(options) {
  const given = {};
  if (options !== undefined && options !== null) {
    Object.assign(given, options);
  }
  let quality = given.quality;
  if (QUALITY_SETTINGS[quality] === undefined) {
    quality = "medium";
  }
  let textureBase = given.textureBase;
  if (typeof textureBase !== "string") {
    textureBase = "/images/destinillion/space/";
  }
  if (textureBase.length > 0 && textureBase.charAt(textureBase.length - 1) !== "/") {
    textureBase = textureBase + "/";
  }
  let anisotropy = given.anisotropy;
  if (typeof anisotropy !== "number") {
    anisotropy = 1;
  }
  return {
    quality,
    textureBase,
    anisotropy,
    reducedMotion: Boolean(given.reducedMotion),
    corridor: given.corridor,
  };
}

// Builds the body for a stop id (or body id). Resolves with
//   { group, radius, extent, id, tilt, sunDirection, update(elapsedSeconds),
//     dispose(), setSunDirection(vector), setFillDirection(vector),
//     setPresence(zeroToOne), setApproach(zeroToOne), setReducedMotion(flag) }.
// `group` is centred at the origin and about one unit in radius (`extent` is
// the reach including rings, haze and fields). The default sun direction
// suits a camera on the +z side; the scene overrides it with
// setSunDirection. Options (all optional): quality, textureBase, anisotropy,
// reducedMotion and corridor { start, end, radius } (a line the ship flies
// along that no rock of a field may touch, in the body's own units).
export async function createBody(THREE, stopId, options) {
  const bodyId = bodyIdFor(stopId);
  if (bodyId === null) {
    throw new Error("Unknown destination body: " + stopId);
  }
  const settings = normaliseOptions(options);
  const context = createContext(THREE, bodyId, settings);
  await BUILDERS[bodyId](context);
  addSpin(context, context.spinner, context.look.spin);
  let isReducedMotion = settings.reducedMotion;
  let isDisposed = false;
  return {
    id: bodyId,
    group: context.group,
    tilt: context.tilt,
    radius: context.radius,
    extent: context.extent,
    sunDirection: context.shared.sunDirection.value.clone(),
    // Moves the clock and every drifting layer. Does nothing with reduced motion.
    update(elapsedSeconds) {
      if (isReducedMotion || isDisposed) {
        return;
      }
      context.shared.time.value = elapsedSeconds;
      for (const updater of context.updaters) {
        updater(elapsedSeconds);
      }
    },
    // Points the Sun's light (a direction in world space, toward the Sun).
    setSunDirection(direction) {
      context.shared.sunDirection.value.copy(direction).normalize();
    },
    // Points the second (warm bounce) light, used at Io and Europa for Jupiter.
    setFillDirection(direction) {
      context.shared.fillDirection.value.copy(direction).normalize();
    },
    // Fades the sky layers and particles (nebulae, curtains, motes), 0 to 1.
    setPresence(amount) {
      context.shared.presence.value = THREE.MathUtils.clamp(amount, 0, 1);
    },
    // Blends Titan's haze from the real amber toward Destiny's overcast, 0 to 1.
    setApproach(amount) {
      context.shared.approach.value = THREE.MathUtils.clamp(amount, 0, 1);
    },
    // Freezes (true) or releases (false) every animation.
    setReducedMotion(flag) {
      isReducedMotion = Boolean(flag);
    },
    // Frees geometry, materials and map references. Safe to call twice.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      if (context.group.parent) {
        context.group.parent.remove(context.group);
      }
      disposeTree(context.group);
      for (const texture of context.canvasTextures) {
        texture.dispose();
      }
      for (const url of context.urls) {
        releaseTexture(url);
      }
    },
  };
}

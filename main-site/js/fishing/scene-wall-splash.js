// Fishing: what flies up when rough water hits a wall (scene-wall.js has the
// wall and its waves; scene-water.js throws the splashes).
//
// A splash is a sheet of water thrown up along the wall that tears into holes
// as it falls, some of it over the edge toward the player and some back into
// the water, with drops and spray flying off it. What lands on the ground
// spreads in a thin wash and drains back over the edge. The biggest waves also
// put a few drops on the player's own view, which run down and dry.
//
// All of it is worked out on the graphics card from each splash's age, so
// nothing has to be moved here and a hidden tab can simply jump past it.
//
// createWallSplash(THREE, group, options) returns:
//   setWall(wall)            { line, top } as in scene-wall.js, or null
//   launch(power, seed)      throws a splash, power 0 to 1
//   setWind(x, z)            the wind in metres a second, which blows it along
//   setWatched(spot)         { x, z } to keep in sight (the bobber), or null:
//                            splashes thrown from then on stay low before it
//   update({ deltaSeconds, colour, waterColour, pixelAngle })
//   setQuality(tier), settle(), getStats(), dispose()

// Splashes that may be in the air at once, and how long one lasts (seconds).
const SPLASH_SLOTS = 2;
const SPLASH_SECONDS = 3;
// A wave weaker than this only slops against the wall.
const LEAST_POWER = 0.12;
// How fast the water leaves the wall (metres a second): the least, and what
// full power adds. 7 is two and a half metres up.
const SLOWEST = 2.2;
const FASTEST_EXTRA = 5.2;
// From this power on, water reaches the ground behind the wall, and drops
// reach the player's view.
const WASH_POWER = 0.3;
const VIEW_POWER = 0.62;
// How far the wash runs in from the edge (metres), and how far over the ground
// it lies, so uneven boards don't show through it.
const WASH_WIDTH = 1.75;
const WASH_LIFT = 0.028;
// Metres of wall over which the splash reaches full height at its ends.
const END_FADE = 1.2;
// Parts of the wall this far out (z) and further throw nothing up: from there a
// splash would only be a flat patch at the edge of the view.
const FAR_STARTS = -6.6;
const FAR_ENDS = -8.6;
// Drops on the view, and how long after a wave hits they arrive (seconds).
const VIEW_DROPS = 28;
const VIEW_DELAY = 0.5;
const VIEW_SECONDS = 3.4;

// For each quality: metres between the sheet's columns, its rows and how many
// drops each splash throws per metre of wall.
const QUALITY_TIERS = {
  ultra: { spacing: 0.075, rows: 18, dropsPerMetre: 86 },
  high: { spacing: 0.1, rows: 14, dropsPerMetre: 62 },
  medium: { spacing: 0.16, rows: 10, dropsPerMetre: 34 },
  low: { spacing: 0.28, rows: 6, dropsPerMetre: 14 },
};

/* ------------------------------------------------------------------ */
/* Shaders                                                              */
/* ------------------------------------------------------------------ */

// Shared by the sheet, the drops and the wash. aSpot is a place along the wall:
// x, z, metres along it, and how tall the splash may be there (it dies down at
// the wall's ends). aOut points out over the water.
const COMMON_GLSL = `
uniform float uAge;
uniform float uPower;
uniform float uSeed;
uniform float uSpeed;
uniform float uStart;
uniform float uLevel;
uniform float uTop;
uniform vec2 uWind;
uniform vec4 uWatched;
attribute vec4 aSpot;
attribute vec2 aOut;
float splashHash(float value) {
  return fract(sin(value * 91.3458 + 13.7) * 47453.5453);
}
float splashNoise(float value) {
  float cell = floor(value);
  float blend = fract(value);
  blend = blend * blend * (3.0 - 2.0 * blend);
  return mix(splashHash(cell), splashHash(cell + 1.0), blend);
}
// The wave hits one place first and runs along the wall from there.
float splashDelay(float along) {
  return min(abs(along - uStart) * 0.035, 0.45) + 0.06 * splashNoise(along * 1.7 + uSeed);
}
// How fast the water goes up at a place: broad heaps with ragged tops, low at
// the wall's ends and in front of the bobber.
float splashSpeed(vec4 spot) {
  float heap = smoothstep(0.1, 0.8, splashNoise(spot.z * 0.6 + uSeed * 3.1));
  float ragged = splashNoise(spot.z * 2.3 + uSeed * 7.7) * 0.65 + splashNoise(spot.z * 6.1 + uSeed) * 0.35;
  float speed = uSpeed * (0.55 + 0.45 * heap) * (0.8 + 0.2 * ragged) * spot.w;
  vec2 fromSight = spot.xy - uWatched.xy;
  return speed * (1.0 - uWatched.z * exp(-dot(fromSight, fromSight) / 0.75));
}
`;

const SHEET_VERTEX = `
${COMMON_GLSL}
attribute vec2 aSheet;
varying vec3 vSheet;
varying float vAge;
varying float vThin;
void main() {
  float age = uAge - splashDelay(aSpot.z);
  float speed = splashSpeed(aSpot);
  float share = aSheet.x;
  // Each part of the sheet left the wall at its own speed, the top fastest.
  float rowSpeed = speed * (0.12 + 0.88 * share);
  float falling = max(age, 0.0);
  float height = rowSpeed * falling - 4.9 * falling * falling;
  // Two sheets: one leans in over the edge, the other falls back out.
  float lean = splashNoise(aSpot.z * 1.3 + uSeed * 5.0 + aSheet.y * 31.0);
  float across = 0.05 + max(falling - 0.08, 0.0) * share * (0.3 + 0.7 * lean) * uPower;
  if (aSheet.y < 0.5) {
    across = 0.05 - max(falling - 0.16, 0.0) * share * (0.45 + 1.15 * lean) * uPower;
  }
  vec3 place = vec3(aSpot.x, uLevel + height, aSpot.y);
  place.xz += aOut * across + uWind * falling * falling * 0.16 * share;
  place.x += (splashNoise(aSpot.z * 3.3 + uSeed) - 0.5) * falling * 0.5 * share;
  vSheet = vec3(aSpot.z, share, aSheet.y);
  vAge = age;
  vThin = falling * (0.6 + share) / max(0.5, speed * 0.2);
  gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
}
`;

const SHEET_FRAGMENT = `
uniform vec3 uColour;
uniform vec3 uWaterColour;
uniform float uSeed;
varying vec3 vSheet;
varying float vAge;
varying float vThin;
float cellHash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}
float cellNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 blend = fract(point);
  blend = blend * blend * (3.0 - 2.0 * blend);
  float bottom = mix(cellHash(cell), cellHash(cell + vec2(1.0, 0.0)), blend.x);
  float top = mix(cellHash(cell + vec2(0.0, 1.0)), cellHash(cell + vec2(1.0, 1.0)), blend.x);
  return mix(bottom, top, blend.y);
}
void main() {
  if (vAge <= 0.0) {
    discard;
  }
  vec2 spot = vec2(vSheet.x + vSheet.z * 17.0 + uSeed, vSheet.y);
  // Long streaks low down, clots and holes near the top.
  float streaks = cellNoise(vec2(spot.x * 9.0, spot.y * 2.2 + uSeed));
  float clots = cellNoise(vec2(spot.x * 4.2, spot.y * 5.0 - vAge * 0.7));
  float specks = cellNoise(vec2(spot.x * 26.0, spot.y * 17.0));
  float body = streaks * 0.4 + clots * 0.38 + specks * 0.22;
  // The sheet tears as it stretches, from its top down.
  float torn = 0.06 + 0.36 * vThin + 0.26 * vSheet.y * vSheet.y;
  float cover = smoothstep(torn - 0.05, torn + 0.13, body);
  float thick = smoothstep(torn + 0.02, torn + 0.42, body);
  cover *= 1.0 - smoothstep(0.9, 1.0, vSheet.y) * 0.7;
  vec3 colour = mix(uWaterColour, uColour, 0.68 + 0.32 * max(thick, specks * 0.8));
  gl_FragColor = vec4(colour, cover * (0.5 + 0.45 * thick));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// A drop: aCorner is the corner of its square, aSeed four random shares. A few
// are puffs of spray instead: big, soft and faint.
const DROP_VERTEX = `
${COMMON_GLSL}
attribute vec2 aCorner;
attribute vec4 aSeed;
uniform float uPixel;
varying vec2 vCorner;
varying float vFade;
varying float vKind;
void main() {
  float age = uAge - splashDelay(aSpot.z) - aSeed.x * 0.12;
  float isPuff = step(0.88, aSeed.w);
  float speed = splashSpeed(aSpot) * (0.5 + 0.62 * aSeed.y);
  // Under half go in over the edge, a few of them far enough to pass the
  // player; the rest go back out.
  float isInward = step(aSeed.z, 0.46);
  float reach = aSeed.z / 0.46;
  float across = -(0.25 + 0.9 * reach + 2.9 * pow(reach, 9.0)) * uPower;
  if (isInward < 0.5) {
    across = (0.15 + 1.5 * (aSeed.z - 0.46)) * uPower;
  }
  vec3 speedNow = vec3(aOut.x * across, speed, aOut.y * across);
  speedNow.x += (aSeed.w - 0.46) * 0.9;
  float ground = mix(uLevel, uTop, isInward);
  float landing = (speed + sqrt(max(speed * speed + 19.6 * (uLevel - ground), 0.0))) / 9.8;
  // Water too slow to clear the edge falls back down in front of it.
  if (isInward > 0.5 && speed * speed < 19.6 * (ground - uLevel)) {
    landing = speed / 4.9;
    ground = uLevel;
    speedNow.xz = vec2(0.0);
  }
  float flying = clamp(age, 0.0, landing);
  float since = age - landing;
  vec3 place = vec3(aSpot.x, uLevel, aSpot.y) + vec3(aOut.x, 0.0, aOut.y) * 0.06;
  place += speedNow * flying;
  place.xz += uWind * flying * flying * (0.12 + 0.5 * isPuff);
  place.y -= 4.9 * flying * flying;
  vCorner = aCorner;
  vKind = isPuff;
  vFade = step(0.0, age);
  float radius = 0.008 + 0.024 * aSeed.x * aSeed.x * aSeed.x * (0.5 + uPower);
  if (isPuff > 0.5) {
    radius = 0.16 + 0.5 * flying * (0.5 + aSeed.x);
    vFade *= (1.0 - smoothstep(0.35, 1.0, age / max(landing, 0.1))) * smoothstep(0.0, 0.15, age);
  }
  vec4 seen = viewMatrix * vec4(place, 1.0);
  radius = max(radius, -seen.z * uPixel * 0.8);
  if (since > 0.0) {
    // Landed: a small flat ring that spreads and is gone.
    float spread = since / 0.24;
    vKind = 2.0;
    vFade *= (1.0 - spread) * step(spread, 1.0) * (1.0 - isPuff);
    place.y = ground + 0.02;
    place.xz += aCorner * (0.02 + 0.07 * spread) * (0.6 + aSeed.x);
    seen = viewMatrix * vec4(place, 1.0);
  } else {
    // Drawn out along the way it flies.
    vec3 heading = mat3(viewMatrix) * vec3(speedNow.x, speedNow.y - 9.8 * flying, speedNow.z);
    vec2 along = normalize(heading.xy + vec2(0.0001, 0.0));
    float stretch = 1.0 + min(length(heading.xy) * 0.42, 3.2) * (1.0 - isPuff);
    seen.xy += along * aCorner.y * radius * stretch + vec2(-along.y, along.x) * aCorner.x * radius;
  }
  if (vFade <= 0.0) {
    seen = vec4(0.0, 0.0, 1.0, 1.0);
  }
  gl_Position = projectionMatrix * seen;
}
`;

const DROP_FRAGMENT = `
uniform vec3 uColour;
varying vec2 vCorner;
varying float vFade;
varying float vKind;
void main() {
  float radius = length(vCorner);
  float cover = 1.0 - smoothstep(0.55, 1.0, radius);
  if (vKind > 1.5) {
    cover = smoothstep(0.5, 0.8, radius) * (1.0 - smoothstep(0.85, 1.0, radius)) * 0.5;
  } else if (vKind > 0.5) {
    cover = exp(-radius * radius * 3.2) * (1.0 - smoothstep(0.75, 1.0, radius)) * 0.26;
  }
  gl_FragColor = vec4(uColour, cover * vFade * 0.86);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The wash on the ground behind the wall: aSheet.x is how far in, 0 to 1.
const WASH_VERTEX = `
${COMMON_GLSL}
attribute vec2 aSheet;
varying vec2 vPlace;
varying float vInside;
varying float vSince;
varying float vThere;
void main() {
  float age = uAge - splashDelay(aSpot.z) - 0.42;
  float inward = aSheet.x * ${WASH_WIDTH.toFixed(3)};
  float amount = splashSpeed(aSpot) / max(uSpeed, 0.01) * 0.7 + 0.45 * splashNoise(aSpot.z * 1.9 + uSeed * 2.0);
  // Out quickly, back slowly.
  float run = smoothstep(0.0, 0.42, age) * (1.0 - smoothstep(0.55, 2.0, age));
  float reach = ${WASH_WIDTH.toFixed(3)} * 0.92 * clamp((uPower - ${WASH_POWER.toFixed(3)}) * 2.2, 0.0, 1.0) * clamp(amount, 0.0, 1.0) * run;
  vPlace = vec2(aSpot.x - aOut.x * inward, aSpot.y - aOut.y * inward);
  vInside = reach - inward;
  vSince = age;
  vThere = aSpot.w * step(0.0, age);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPlace.x, uTop + ${WASH_LIFT.toFixed(3)}, vPlace.y, 1.0);
}
`;

const WASH_FRAGMENT = `
uniform vec3 uColour;
uniform vec3 uWaterColour;
varying vec2 vPlace;
varying float vInside;
varying float vSince;
varying float vThere;
float washHash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}
float washNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 blend = fract(point);
  blend = blend * blend * (3.0 - 2.0 * blend);
  float bottom = mix(washHash(cell), washHash(cell + vec2(1.0, 0.0)), blend.x);
  float top = mix(washHash(cell + vec2(0.0, 1.0)), washHash(cell + vec2(1.0, 1.0)), blend.x);
  return mix(bottom, top, blend.y);
}
void main() {
  // Foam as a web of bubbles, as on the beach.
  float wide = 1.0 - abs(washNoise(vPlace * 6.0) * 2.0 - 1.0);
  float fine = 1.0 - abs(washNoise(vPlace * 16.0 + 7.0) * 2.0 - 1.0);
  float lace = wide * 0.45 + fine * 0.35 + washNoise(vPlace * 44.0) * 0.2;
  float inside = vInside + (lace - 0.6) * 0.26;
  if (inside <= 0.0 || vThere <= 0.0) {
    discard;
  }
  float front = exp(-inside * inside / 0.012);
  float froth = 1.0 - smoothstep(0.1, 1.7, vSince);
  float foam = clamp(max(front * 0.85, smoothstep(0.98 - froth * 0.6, 1.26 - froth * 0.6, lace)), 0.0, 1.0);
  gl_FragColor = vec4(mix(uWaterColour, uColour, foam), (0.22 + 0.5 * foam) * vThere * smoothstep(0.0, 0.05, inside));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// A drop on the player's view: aCorner its corner, aDrop where it landed on the
// screen (-1 to 1 both ways), its size (a share of the screen's height) and
// when, and aTrail how far it runs down.
const VIEW_VERTEX = `
uniform float uNow;
uniform float uAspect;
attribute vec2 aCorner;
attribute vec4 aDrop;
attribute float aTrail;
varying vec2 vCorner;
varying float vFade;
varying float vRun;
void main() {
  float age = uNow - aDrop.w;
  float share = age / ${VIEW_SECONDS.toFixed(3)};
  vCorner = aCorner;
  vFade = step(0.0, age) * (1.0 - smoothstep(0.45, 1.0, share));
  if (age < 0.0 || share >= 1.0) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }
  // It clings, then runs down and leaves a thin tail above it.
  float run = aTrail * smoothstep(0.12, 0.8, share);
  float land = 0.75 + 0.25 * smoothstep(0.0, 0.05, share);
  float tall = aDrop.z * (1.15 + step(0.0, aCorner.y) * run / max(aDrop.z, 0.001) * 0.6);
  vRun = run / max(aDrop.z, 0.001);
  vec2 place = aDrop.xy + vec2(sin(share * 9.0 + aDrop.x * 20.0) * run * 0.06, -run);
  place += vec2(aCorner.x * aDrop.z * land / uAspect, aCorner.y * tall * land);
  gl_Position = vec4(place, 0.0, 1.0);
}
`;

const VIEW_FRAGMENT = `
uniform vec3 uColour;
uniform vec3 uWaterColour;
varying vec2 vCorner;
varying float vFade;
varying float vRun;
void main() {
  vec2 corner = vCorner;
  float narrow = 1.0;
  if (corner.y > 0.0) {
    narrow = mix(1.0, 0.22, smoothstep(0.0, 0.7, corner.y) * clamp(vRun * 0.7, 0.0, 1.0));
  }
  corner.x /= narrow;
  float radius = length(corner);
  if (radius > 1.0) {
    discard;
  }
  // A lens of water: dark round its upper edge, light gathered at the bottom,
  // and a small highlight.
  float edge = smoothstep(0.55, 0.98, radius);
  float rim = edge * (1.0 - smoothstep(0.94, 1.0, radius));
  float gathered = (1.0 - smoothstep(-0.9, 0.1, corner.y)) * smoothstep(0.35, 0.85, radius);
  float shine = 1.0 - smoothstep(0.08, 0.2, length(corner - vec2(-0.32, 0.36)));
  vec3 colour = mix(uWaterColour * 0.55, uColour, clamp(gathered + shine, 0.0, 1.0));
  float cover = 0.09 + 0.3 * rim + 0.34 * gathered + 0.6 * shine;
  gl_FragColor = vec4(colour, clamp(cover, 0.0, 0.75) * vFade * (1.0 - smoothstep(0.96, 1.0, radius)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ------------------------------------------------------------------ */
/* The wall, as places along it                                         */
/* ------------------------------------------------------------------ */

// Places every `spacing` metres along the wall's line: [{ x, z, along, outX,
// outZ, height }], where out points over the water and is turned smoothly
// round the corners, and height dies down to 0 at both ends and far out.
export function placesAlong(line, spacing) {
  const places = [];
  let total = 0;
  for (let index = 0; index + 1 < line.length; index += 1) {
    const from = line[index];
    const to = line[index + 1];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const steps = Math.max(1, Math.round(length / spacing));
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      places.push({ x: from[0] + (to[0] - from[0]) * share, z: from[1] + (to[1] - from[1]) * share, along: total + length * share, outX: (to[1] - from[1]) / length, outZ: -(to[0] - from[0]) / length, height: 1 });
    }
    total = total + length;
  }
  const last = line[line.length - 1];
  const before = places[places.length - 1];
  places.push({ x: last[0], z: last[1], along: total, outX: before.outX, outZ: before.outZ, height: 1 });
  const smoothed = places.map(function turnSmoothly(place, index) {
    let outX = 0;
    let outZ = 0;
    for (let step = -2; step <= 2; step += 1) {
      const neighbour = places[Math.min(places.length - 1, Math.max(0, index + step))];
      outX = outX + neighbour.outX;
      outZ = outZ + neighbour.outZ;
    }
    const length = Math.max(0.001, Math.hypot(outX, outZ));
    const fromEnd = Math.min(1, Math.min(place.along, total - place.along) / END_FADE);
    const nearness = Math.min(1, Math.max(0, (place.z - FAR_ENDS) / (FAR_STARTS - FAR_ENDS)));
    return Object.assign({}, place, { outX: outX / length, outZ: outZ / length, height: Math.sqrt(fromEnd * nearness) });
  });
  return smoothed;
}

/* ------------------------------------------------------------------ */
/* The splash                                                           */
/* ------------------------------------------------------------------ */

// Makes the splash's meshes in `group`. options: { quality, waterLevel, camera }.
export function createWallSplash(THREE, group, options) {
  const camera = options.camera;
  let quality = options.quality;
  let wall = null;
  let places = [];
  let geometries = [];
  let nextSlot = 0;
  let watched = null;
  // Shared by every material.
  const shared = {
    uLevel: { value: options.waterLevel },
    uTop: { value: 0 },
    uWind: { value: new THREE.Vector2() },
    uColour: { value: new THREE.Color(1, 1, 1) },
    uWaterColour: { value: new THREE.Color(0.5, 0.5, 0.5) },
    uPixel: { value: 0.0015 },
  };
  const materials = [];
  const slots = [];
  for (let index = 0; index < SPLASH_SLOTS; index += 1) {
    const own = { uAge: { value: 0 }, uPower: { value: 0 }, uSeed: { value: 0 }, uSpeed: { value: 0 }, uStart: { value: 0 }, uWatched: { value: new Float32Array(4) } };
    const uniforms = Object.assign(own, shared);
    const slot = { isActive: false, uniforms, sheet: null, drops: null, wash: null };
    slot.wash = addMesh(WASH_VERTEX, WASH_FRAGMENT, uniforms, 2);
    slot.sheet = addMesh(SHEET_VERTEX, SHEET_FRAGMENT, uniforms, 3);
    slot.drops = addMesh(DROP_VERTEX, DROP_FRAGMENT, uniforms, 3.1);
    slots.push(slot);
  }

  // The drops on the view: one mesh for all, each drop with its own start.
  const viewUniforms = { uNow: { value: 0 }, uAspect: { value: 1 }, uColour: shared.uColour, uWaterColour: shared.uWaterColour };
  const viewRows = new Float32Array(VIEW_DROPS * 4).fill(-1000);
  const viewTrails = new Float32Array(VIEW_DROPS);
  const viewGeometry = squareGeometry();
  const viewAttribute = new THREE.InstancedBufferAttribute(viewRows, 4);
  const trailAttribute = new THREE.InstancedBufferAttribute(viewTrails, 1);
  viewGeometry.setAttribute("aDrop", viewAttribute);
  viewGeometry.setAttribute("aTrail", trailAttribute);
  viewGeometry.instanceCount = VIEW_DROPS;
  const viewMesh = addMesh(VIEW_VERTEX, VIEW_FRAGMENT, viewUniforms, 60);
  viewMesh.geometry.dispose();
  viewMesh.geometry = viewGeometry;
  viewMesh.material.depthTest = false;
  let nextViewDrop = 0;
  let viewEndsAt = -1;

  // A hidden mesh with a see-through shader of its own.
  function addMesh(vertexShader, fragmentShader, uniforms, renderOrder) {
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    materials.push(material);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  }

  // A square for instancing, its corners at -1 and 1.
  function squareGeometry() {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    geometry.setAttribute("aCorner", new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2));
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    return geometry;
  }

  // Sheets that follow the wall, `rows` strips tall, one after the other: the
  // rows' shares go in aSheet.x and the sheet's number in aSheet.y.
  function sheetGeometry(sheetCount, rows) {
    const spots = [];
    const outs = [];
    const shares = [];
    const faces = [];
    for (let sheet = 0; sheet < sheetCount; sheet += 1) {
      const first = spots.length / 4;
      for (const place of places) {
        for (let row = 0; row <= rows; row += 1) {
          spots.push(place.x, place.z, place.along, place.height);
          outs.push(place.outX, place.outZ);
          shares.push(row / rows, sheet);
        }
      }
      for (let column = 0; column + 1 < places.length; column += 1) {
        for (let row = 0; row < rows; row += 1) {
          const corner = first + column * (rows + 1) + row;
          faces.push(corner, corner + rows + 1, corner + 1, corner + 1, corner + rows + 1, corner + rows + 2);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((spots.length / 4) * 3), 3));
    geometry.setAttribute("aSpot", new THREE.BufferAttribute(new Float32Array(spots), 4));
    geometry.setAttribute("aOut", new THREE.BufferAttribute(new Float32Array(outs), 2));
    geometry.setAttribute("aSheet", new THREE.BufferAttribute(new Float32Array(shares), 2));
    geometry.setIndex(faces);
    return geometry;
  }

  // Drops at random places along the wall.
  function dropGeometry(count) {
    const spots = new Float32Array(count * 4);
    const outs = new Float32Array(count * 2);
    const seeds = new Float32Array(count * 4);
    for (let index = 0; index < count; index += 1) {
      const place = places[Math.floor(Math.random() * places.length)];
      const aside = (Math.random() - 0.5) * QUALITY_TIERS[quality].spacing;
      spots.set([place.x - place.outZ * aside, place.z + place.outX * aside, place.along + aside, place.height], index * 4);
      outs.set([place.outX, place.outZ], index * 2);
      seeds.set([Math.random(), Math.random(), Math.random(), Math.random()], index * 4);
    }
    const geometry = squareGeometry();
    geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spots, 4));
    geometry.setAttribute("aOut", new THREE.InstancedBufferAttribute(outs, 2));
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = count;
    return geometry;
  }

  // Builds the meshes' shapes for this wall and quality, and frees the old ones.
  function rebuild() {
    settle();
    for (const geometry of geometries) {
      geometry.dispose();
    }
    geometries = [];
    if (wall === null) {
      return;
    }
    const tier = QUALITY_TIERS[quality];
    places = placesAlong(wall.line, tier.spacing);
    const wallLength = places[places.length - 1].along;
    const sheets = sheetGeometry(2, tier.rows);
    const wash = sheetGeometry(1, 6);
    geometries.push(sheets, wash);
    for (const slot of slots) {
      const drops = dropGeometry(Math.round(tier.dropsPerMetre * wallLength));
      geometries.push(drops);
      slot.sheet.geometry = sheets;
      slot.wash.geometry = wash;
      slot.drops.geometry = drops;
    }
  }

  // Throws a splash of `power` (0 to 1) up the wall, starting somewhere near
  // the player.
  function launch(power, seed) {
    if (wall === null || power < LEAST_POWER) {
      return;
    }
    const slot = slots[nextSlot];
    nextSlot = (nextSlot + 1) % SPLASH_SLOTS;
    slot.isActive = true;
    slot.uniforms.uAge.value = 0;
    slot.uniforms.uPower.value = power;
    slot.uniforms.uSpeed.value = SLOWEST + FASTEST_EXTRA * power;
    placeWatched(slot.uniforms.uWatched.value);
    slot.uniforms.uSeed.value = (seed * 7.31) % 97;
    slot.uniforms.uStart.value = nearestAlong(camera.position.x + (Math.random() * 2 - 1) * 4);
    slot.sheet.visible = true;
    slot.drops.visible = true;
    slot.wash.visible = power > WASH_POWER;
    if (power > VIEW_POWER) {
      splashTheView((power - VIEW_POWER) / (1 - VIEW_POWER));
    }
  }

  // How far along the wall the place nearest to a spot on the shore is.
  function nearestAlong(pointX) {
    let nearest = places[0];
    for (const place of places) {
      if (Math.abs(place.x - pointX) < Math.abs(nearest.x - pointX)) {
        nearest = place;
      }
    }
    return nearest.along;
  }

  // Puts a few drops on the player's view, more the bigger the wave (`share`, 0
  // to 1). They keep to the edges, so the bobber stays easy to see.
  function splashTheView(share) {
    // Smaller on an upright phone, where they would cover more of the picture.
    const narrow = Math.min(1, 0.5 + 0.5 * camera.aspect);
    const count = 3 + Math.round(share * 9);
    const now = viewUniforms.uNow.value;
    for (let index = 0; index < count; index += 1) {
      let acrossScreen = Math.random() * 2 - 1;
      const upScreen = Math.random() * 1.8 - 0.75;
      if (Math.abs(acrossScreen) < 0.45) {
        acrossScreen = Math.sign(acrossScreen + 0.001) * (0.45 + Math.random() * 0.5);
      }
      const size = (0.02 + 0.055 * Math.random() * Math.random()) * narrow;
      viewRows.set([acrossScreen, upScreen, size, now + VIEW_DELAY + Math.random() * 0.45], nextViewDrop * 4);
      viewTrails[nextViewDrop] = size * Math.random() * 8;
      nextViewDrop = (nextViewDrop + 1) % VIEW_DROPS;
    }
    viewAttribute.needsUpdate = true;
    trailAttribute.needsUpdate = true;
    viewEndsAt = now + VIEW_DELAY + 0.45 + VIEW_SECONDS;
    viewMesh.visible = true;
  }

  // Where the player's line of sight to the watched spot crosses the wall, for
  // the shaders: x, z, how much to lower the splash there.
  function placeWatched(row) {
    row[2] = 0;
    if (watched === null || wall === null) {
      return;
    }
    let nearest = Infinity;
    for (const place of places) {
      const share = (place.z - camera.position.z) / (watched.z - camera.position.z);
      const sightX = camera.position.x + (watched.x - camera.position.x) * share;
      if (share > 0 && share < 1 && Math.abs(sightX - place.x) < nearest) {
        nearest = Math.abs(sightX - place.x);
        row[0] = place.x;
        row[1] = place.z;
        row[2] = 0.58;
      }
    }
  }

  // Moves every splash on. colour is the white water's, lit as it is now, and
  // waterColour the water's own. pixelAngle is how much of the view one pixel
  // covers (radians), so far drops never shrink below one.
  function update(frame) {
    viewUniforms.uNow.value = viewUniforms.uNow.value + frame.deltaSeconds;
    viewUniforms.uAspect.value = camera.aspect;
    shared.uColour.value.copy(frame.colour);
    shared.uWaterColour.value.copy(frame.waterColour);
    shared.uPixel.value = frame.pixelAngle;
    for (const slot of slots) {
      if (!slot.isActive) {
        continue;
      }
      slot.uniforms.uAge.value = slot.uniforms.uAge.value + frame.deltaSeconds;
      if (slot.uniforms.uAge.value > SPLASH_SECONDS) {
        hide(slot);
      }
    }
    if (viewMesh.visible && viewUniforms.uNow.value > viewEndsAt) {
      viewMesh.visible = false;
    }
  }

  // Takes a splash out of sight.
  function hide(slot) {
    slot.isActive = false;
    slot.sheet.visible = false;
    slot.drops.visible = false;
    slot.wash.visible = false;
  }

  // Ends every splash now.
  function settle() {
    for (const slot of slots) {
      hide(slot);
    }
    viewMesh.visible = false;
    viewRows.fill(-1000);
    viewAttribute.needsUpdate = true;
  }

  return {
    setWall(nextWall) {
      wall = nextWall;
      if (wall !== null) {
        shared.uTop.value = wall.top;
      }
      rebuild();
    },
    launch,
    setWind(windX, windZ) {
      shared.uWind.value.set(windX, windZ);
    },
    setWatched(spot) {
      watched = spot;
    },
    update,
    setQuality(tier) {
      quality = tier;
      rebuild();
    },
    settle,
    // For tests and a stats readout.
    getStats() {
      const active = slots.filter(function isInTheAir(slot) {
        return slot.isActive;
      });
      return { splashes: active.length, isViewWet: viewMesh.visible };
    },
    dispose() {
      for (const slot of slots) {
        group.remove(slot.sheet, slot.drops, slot.wash);
      }
      group.remove(viewMesh);
      for (const geometry of geometries) {
        geometry.dispose();
      }
      viewGeometry.dispose();
      for (const material of materials) {
        material.dispose();
      }
    },
  };
}

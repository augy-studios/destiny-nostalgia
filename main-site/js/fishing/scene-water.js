// Fishing: the pond water, with its waves, splashes and ripple rings.
//
// Water, splashes and water sounds adapted from uwuStack by Augy Studios.
//
// The water is one dense plane over the pond's basin, moved by three
// Gerstner waves (GPU Gems, chapter 1) and shaded per pixel: fresh short
// "chop" ripples, the sky mirrored by a Schlick fresnel (with a dark band
// for the far shore's trees), colour from the depth, a hard sun glint with
// a soft sheen round it, foam where it laps the shore and where something
// went in, and the scene's fog. Rings spread from splashes by bending the
// surface's normal, so the mirrored sky wobbles the way a real ring does.
// A splash is uwuStack's crown of water (an open tube with a spiky rim
// that rises, spreads and falls back) plus drops thrown out on ballistic
// arcs, all worked out from the splash's age, so a hidden tab can simply
// jump past it.
//
// The shore: small waves roll in, break, run up the beach and drain back,
// with foam on them (scene-shore.js). In front of the camera the water is
// drawn as a thin sheet lying on the beach, cut off at its ragged wet edge.
//
// A wall: at a dock or a quay there's no beach to run up, so rough water rolls
// against the wall, bounces off it (scene-wall.js) and is thrown up
// (scene-wall-splash.js).
//
// Rain: every drop draws its own ring where it lands (scene-weather.js).
// Past the drops, setRainLevel(0 to 1) stipples the far water in the shader.
//
// createWater(THREE, scene, options) returns:
//   group                         add once; it stays across pond changes
//   update(timeSeconds, deltaSeconds)   the running clock and the frame time
//   splash(position, kind, extra) a crown, drops and a ring; kind is a name
//                                 from SPLASH_KINDS or an options object
//   ripple(position, options)     a ring only ({ strength, size } or a number)
//   setRainLevel(level)           0 dry to 1 a downpour
//   setWeather({ wetness, storm, gust, flash, flashNear })
//   setWind(x, z)                 metres a second, for the water off a wall
//   lendWallWaves(scenery)        for scenery that rides the waves at a wall
//   setWatched(spot)              { x, z } to keep in sight past that water
//   setPondLook(look)             colours, waves, clarity... (WATER_LOOKS)
//   setFishShadows(list)          up to FISH_SHADOW_SLOTS { x, z, size, angle }
//   setQuality("ultra" | "high" | "medium" | "low")
//   setView({ fovDegrees, pixelHeight })
//   setReducedMotion(flag)        frozen waves, still rings, no crowns or drops
//   heightAt(x, z)                the surface height there, right now
//   getSurfaceShader()            GLSL + shared uniforms, so rain can land
//                                 on exactly the waves that are drawn
//   emitEvent(name, position, extra)
//   settle()                      ends every splash now (tab hidden)
//   getStats(), dispose()
//
// Water events, for the sound layer: onWaterEvent(listener) calls
// listener(event) for every splash moment and returns a function that stops
// listening. event = { name, x, y, z, strength, size, distance, pan,
// isPerfect, isReduced, wallPower }, where distance is metres from the camera and pan
// runs -1 (left of the view) to 1 (right). Names (WATER_EVENTS):
//   "lure-lands"         the bobber or lure drops onto the water after a cast
//   "bobber-bob"         the resting bobber bobs and sends out a faint ring
//   "bite"               a fish pulls the bobber under
//   "hooked"             the rod jerks and the hook sets (isPerfect for a perfect hook)
//   "fish-leaves-water"  the caught fish jumps out of the water
//   "fish-lands"         the fish drops onto the bank, shaking off drops
//   "wave-breaks"        a small wave reaches the beach in front of the camera
//                        and runs up it (strength is how big it is), or hits
//                        the wall (wallPower is how hard, 0 to 1)
// Rain and someone else's far-off splash send no event.
//
// Only names from the vendored Three.js build are used (see
// main-site/vendor/three/README.md).

import { PLACE_LOOKS } from "./ponds/looks.js";
import { SHORE_GLSL, lakeOutline, nearLineAt, shoreBeat, shoreCrestScale, shoreInward, shoreWaveSize } from "./scene-shore.js";
import { WALL_GLSL, wallBeat, wallRoughness, wallUniforms, wallWaveHeight, wallWaveSize, wallWaves } from "./scene-wall.js";
import { createWallSplash } from "./scene-wall-splash.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// Ring slots in the water shader, and splash slots for crowns and drops.
const RIPPLE_SLOTS = 16;
const RIPPLE_SECONDS = 4;
const SPLASH_SLOTS = 12;
const SPLASH_SECONDS = 1.1;
const FISH_SHADOW_SLOTS = 10;
// The water mesh starts at this z, under the bank, and this share of its
// rows covers the first NEAR_ROW_METRES, where the waves run up the beach.
const NEAR_EDGE_Z = -0.8;
const NEAR_ROW_SHARE = 0.45;
const NEAR_ROW_METRES = 6.5;

// Per quality: the water mesh, how much chop and rain stipple the shader
// draws, how many drops a splash throws and whether crowns stand. Low keeps
// only the crowns that matter to play (the lure landing, the hook and the
// fish leaving the water): each is one mesh from a small fixed pool, so they
// cost next to nothing.
const QUALITY_TIERS = {
  ultra: { segmentsX: 280, segmentsZ: 240, define: "", dropsPerSplash: 24, hasCrowns: true, hasKeyCrowns: true },
  high: { segmentsX: 200, segmentsZ: 170, define: "", dropsPerSplash: 16, hasCrowns: true, hasKeyCrowns: true },
  medium: { segmentsX: 140, segmentsZ: 110, define: "MEDIUM", dropsPerSplash: 10, hasCrowns: true, hasKeyCrowns: true },
  low: { segmentsX: 100, segmentsZ: 80, define: "LOW", dropsPerSplash: 6, hasCrowns: false, hasKeyCrowns: true },
};

// The weather's tints, from uwuStack: the lightning's blue-white.
const FLASH_RGB = [0.85, 0.88, 1.0];

// The splash moments the sound layer can hear.
export const WATER_EVENTS = ["lure-lands", "bobber-bob", "bite", "hooked", "fish-leaves-water", "fish-lands", "wave-breaks"];

// Named splashes. size is the thing's footprint in metres and strength 0
// to 1 (uwuStack's numbers: together they set how big the crown and how
// high the drops); crownScale shrinks the crown, crownStart is the radius
// it starts at (the bobber's own width, so it shows round it), crownSeconds
// how long it stands. ringStrength and ringSize shape the ring (0 for none).
// hasCrown turns the crown on or off (isKeyCrown keeps it on the low tier
// too); dropShare is how many drops (1 is the
// quality's usual count, 0 none) and dropScale how big.
export const SPLASH_KINDS = {
  lure: { size: 0.06, strength: 0.35, crownScale: 0.75, crownStart: 0.15, crownSeconds: 0.45, ringStrength: 1.0, ringSize: 0.8, hasCrown: true, isKeyCrown: true, dropShare: 0.6, dropScale: 0.55 },
  bite: { size: 0.06, strength: 0.45, crownScale: 0.8, crownStart: 0.15, crownSeconds: 0.5, ringStrength: 0.7, ringSize: 0.9, hasCrown: true, dropShare: 0.6, dropScale: 0.6 },
  hook: { size: 0.1, strength: 0.6, crownScale: 0.85, crownStart: 0.14, crownSeconds: 0.55, ringStrength: 1.0, ringSize: 1.0, hasCrown: true, isKeyCrown: true, dropShare: 1, dropScale: 0.75 },
  "hook-perfect": { size: 0.12, strength: 0.8, crownScale: 0.9, crownStart: 0.14, crownSeconds: 0.6, ringStrength: 1.5, ringSize: 1.2, hasCrown: true, isKeyCrown: true, dropShare: 1, dropScale: 0.8, tint: "#ffe27a" },
  fish: { size: 0.25, strength: 1.0, crownScale: 1.5, crownStart: 0.05, crownSeconds: 0.65, ringStrength: 1.6, ringSize: 1.5, hasCrown: true, isKeyCrown: true, dropShare: 1.5, dropScale: 1.6 },
  "fish-tail": { size: 0.1, strength: 0.5, crownScale: 0.8, crownStart: 0.06, crownSeconds: 0.45, ringStrength: 0.6, ringSize: 0.9, hasCrown: true, dropShare: 0.5, dropScale: 0.6 },
  "fish-bank": { size: 0.1, strength: 0.45, crownScale: 0, crownStart: 0, crownSeconds: 0, ringStrength: 0, ringSize: 0, hasCrown: false, dropShare: 0.5, dropScale: 0.6, isOnGround: true },
  "wave-crash": { size: 0.16, strength: 0.5, crownScale: 0, crownStart: 0, crownSeconds: 0, ringStrength: 0, ringSize: 0, hasCrown: false, dropShare: 0.7, dropScale: 0.8 },
  distant: { size: 0.3, strength: 0.9, crownScale: 1.3, crownStart: 0, crownSeconds: 0.6, ringStrength: 1.2, ringSize: 1.4, hasCrown: true, dropShare: 1, dropScale: 1.4 },
};

// The spray along the beach when a storm's wave crashes: at most this many
// splashes a wave, this far to each side of the player (metres).
const SPRAY_MOST = 6;
const SPRAY_HALF_WIDTH = 3.2;

// The rings that come without a splash.
export const RIPPLE_KINDS = {
  "bobber-bob": { strength: 0.15, size: 0.5 },
  raise: { strength: 0.4, size: 0.7 },
  rise: { strength: 0.55, size: 0.9 },
  wake: { strength: 0.22, size: 0.55 },
};

// The default water for each pond. Colours are hex (three makes them
// linear); directions are unit-ish vectors toward the light; swell rows are
// [x direction, z direction, wavelength m, amplitude m]. The pond builder
// may pass any of these keys again through setPondLook() to override them.
//   deep, shallow       water colour over deep water and the shallows
//   bottom, bottomAmount  the bed showing through under 0.6 m of water
//   foam                foam, crowns and drops
//   zenith, horizon     the sky the water mirrors
//   sunDirection, sunColour, glowStrength   the sun's glint and glow
//   glint               how bright the glint is (above 1 blooms)
//   shoreColour, shoreHeight, shoreAmount   the far shore's trees mirrored
//                       (shoreHeight is about how tall they stand, in metres)
//   swell               three Gerstner waves
//   chop                fine ripple strength
//   clarity             how fast colour deepens with depth (higher is murkier)
//   maxDepth            metres in the middle
//   foamAmount          how white the waves at the shore are, 0 to 1
//   shoreWave           the waves that roll in and run up the beach:
//                       [seconds between them, crest height, how far they
//                       run up the bank, how far out they rise (metres)]
//   glowColour, glowAmount, sheenColour, sheenAmount   Nessus' glow, the swamp's sheen
//   scumColour, scumAmount   floating algae (kept out of the play lane)
//   arcColour, arcAmount   white electricity crawling over the surface (the
//                       Cistern is radiolarian fluid, "Vex milk"; 0 for none)
//   pondCentre, pondRadii, pondSeed   the basin's oval (the bank's hole)
//   area                [centreX, centreZ, width, depth] of the water mesh
//   wall                the wall the water meets, if there's no beach in front
//                       of the player (scene-wall.js), or null
export const WATER_LOOKS = {
  edz: {
    deep: "#16231f", shallow: "#3d4c3b", bottom: "#4a4034", bottomAmount: 0.25, foam: "#dfe6e4",
    zenith: "#8fa6b8", horizon: "#d5dee4",
    sunDirection: [-0.45, 0.55, -0.7], sunColour: "#fff1dc", glowStrength: 0.35, glint: 0.7,
    shoreColour: "#1a2620", shoreHeight: 13, shoreAmount: 0.85,
    swell: [[1.0, 0.3, 4.0, 0.012], [0.5, -0.85, 2.6, 0.008], [-0.3, 1.0, 1.7, 0.005]],
    chop: 0.012, clarity: 0.9, maxDepth: 2.6, foamAmount: 0.95, shoreWave: [5.2, 0.042, 0.5, 3.2],
    glowColour: "#000000", glowAmount: 0, sheenColour: "#4d6b63", sheenAmount: 0,
    scumColour: "#3a4020", scumAmount: 0, arcColour: "#ffffff", arcAmount: 0,
    pondCentre: [0, -24.4], pondRadii: [40, 22], pondSeed: 11, area: [0, -24.4, 96, 60], wall: null,
  },
};

// The full row for a pond in ponds/: its own water, with the sky, the sun and
// the basin taken from its scene so the two always agree.
function placeWaterLook(place) {
  const scene = place.scene;
  const outline = lakeOutline(scene);
  return Object.assign({
    zenith: scene.zenith, horizon: scene.horizon, sunDirection: scene.sunDirection, sunColour: scene.sunColour, glowStrength: scene.glowStrength,
    shoreColour: scene.shoreColour, maxDepth: scene.pondDepth,
    pondCentre: [outline.centreX, outline.centreZ], pondRadii: [outline.radiusX, outline.radiusZ], pondSeed: scene.seed,
    area: [0, outline.centreZ, outline.radiusX * 2 + 16, outline.radiusZ * 2 + 16], wall: null,
  }, place.water);
}

for (const pondId of Object.keys(PLACE_LOOKS)) {
  WATER_LOOKS[pondId] = placeWaterLook(PLACE_LOOKS[pondId]);
}

// A copy of a pond's default water look (the Outskirts' for an unknown id),
// with `overrides` laid on top.
export function waterLookFor(pondId, overrides) {
  let base = WATER_LOOKS[pondId];
  if (base === undefined) {
    base = WATER_LOOKS.edz;
  }
  const look = {};
  for (const key of Object.keys(base)) {
    look[key] = base[key];
  }
  if (overrides !== undefined && overrides !== null) {
    for (const key of Object.keys(overrides)) {
      if (overrides[key] !== undefined) {
        look[key] = overrides[key];
      }
    }
  }
  return look;
}

/* ------------------------------------------------------------------ */
/* Water events                                                         */
/* ------------------------------------------------------------------ */

const waterEventListeners = new Set();

// Calls `listener(event)` for every splash moment (see the file comment).
// Returns a function that stops listening.
export function onWaterEvent(listener) {
  waterEventListeners.add(listener);
  return function stopListening() {
    waterEventListeners.delete(listener);
  };
}

// Tells every listener about one event. A listener that throws is logged
// and skipped, so a sound bug never stops the scene.
function emitWaterEvent(event) {
  for (const listener of waterEventListeners) {
    try {
      listener(event);
    } catch (error) {
      console.warn("[fishing] a water event listener failed", error);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                        */
/* ------------------------------------------------------------------ */

// Keeps `value` between `low` and `high`.
function clamp(value, low, high) {
  if (value < low) {
    return low;
  }
  if (value > high) {
    return high;
  }
  return value;
}

// A repeatable number in [0, 1) from two whole numbers (uwuStack's hash),
// so a splash throws the same drops every frame it is drawn.
function hashPair(first, second) {
  let mixed = Math.imul(first ^ Math.imul(second + 1, 0x9e3779b1), 0x85ebca6b) >>> 0;
  mixed = mixed ^ (mixed >>> 13);
  mixed = Math.imul(mixed, 0xc2b2ae35) >>> 0;
  mixed = mixed ^ (mixed >>> 16);
  return mixed / 4294967296;
}

// A number written for GLSL, always with a decimal point.
function glslNumber(value) {
  return Number(value).toFixed(4);
}

// Moves a colour toward its own grey by `towardGrey` and darkens it by
// `dim` (uwuStack's overcast(): how rain dulls the world).
function overcast(colour, towardGrey, dim) {
  const luminance = colour.r * 0.3 + colour.g * 0.59 + colour.b * 0.11;
  colour.r = colour.r + (luminance - colour.r) * towardGrey;
  colour.g = colour.g + (luminance - colour.g) * towardGrey;
  colour.b = colour.b + (luminance - colour.b) * towardGrey;
  colour.multiplyScalar(1 - dim);
  return colour;
}

/* ------------------------------------------------------------------ */
/* Shaders                                                              */
/* ------------------------------------------------------------------ */

// The surface itself, shared by the water and (through
// getSurfaceShader) the weather's rain: the basin's oval and the waves.
// Every uniform here starts with uWater or uPond so it can sit in any shader.
const SURFACE_GLSL = [
  "uniform float uWaterTime;",
  "uniform float uWaterLevel;",
  "uniform float uWaterWaveScale;",
  "uniform vec4 uWaterSwellA;",
  "uniform vec4 uWaterSwellB;",
  "uniform vec4 uWaterSwellC;",
  "uniform vec2 uPondCentre;",
  "uniform vec2 uPondRadii;",
  "uniform float uPondSeed;",
  SHORE_GLSL,
  WALL_GLSL,
  // One Gerstner wave: moves the surface round in a circle, so crests come
  // out sharp and troughs broad. Deep water's dispersion sets its speed.
  "void waterGerstner(vec2 point, vec4 wave, float time, inout vec3 displacement, inout vec3 waveNormal) {",
  "  float waveNumber = 6.2831853 / wave.z;",
  "  float angularSpeed = sqrt(9.8 * waveNumber) * 0.6;",
  "  vec2 heading = normalize(wave.xy);",
  "  float amplitude = wave.w * uWaterWaveScale;",
  "  float phase = waveNumber * dot(heading, point) - angularSpeed * time;",
  "  float sharpness = 0.5 / (waveNumber * max(amplitude, 0.00001) * 3.0);",
  "  float sine = sin(phase);",
  "  float cosine = cos(phase);",
  "  displacement.xz += sharpness * amplitude * heading * cosine;",
  "  displacement.y += amplitude * sine;",
  "  waveNormal.xz -= heading * (waveNumber * amplitude * cosine);",
  "  waveNormal.y -= sharpness * waveNumber * amplitude * sine;",
  "}",
  // The three waves added up, calming to nothing at the shore so they never
  // poke through the bank, and the small waves that roll in there. Returns
  // the displacement; waveNormal is the normal and shore what the shading
  // needs: metres inside the water, foam, metres inside the wet edge, and 1
  // at the beach in front of the camera.
  "vec3 waterSurface(vec2 point, float time, out vec3 waveNormal, out vec4 shore) {",
  "  vec3 displacement = vec3(0.0);",
  "  waveNormal = vec3(0.0, 1.0, 0.0);",
  "  waterGerstner(point, uWaterSwellA, time, displacement, waveNormal);",
  "  waterGerstner(point, uWaterSwellB, time, displacement, waveNormal);",
  "  waterGerstner(point, uWaterSwellC, time, displacement, waveNormal);",
  "  float inward = waterShoreDistance(point);",
  "  float calm = smoothstep(0.0, 2.5, inward);",
  "  waveNormal = vec3(waveNormal.x * calm, 1.0 - (1.0 - waveNormal.y) * calm, waveNormal.z * calm);",
  "  displacement *= calm;",
  "  shore = vec4(inward, 0.0, 1.0, waterNearShore(point));",
  "  if (inward < uWaterShoreWave.w + 1.0) {",
  "    float height;",
  "    float slope;",
  "    waterShoreWave(point, inward, time, height, slope, shore.y, shore.z);",
  // Away from the beach in front, the water stays level and the ground cuts it.
  "    displacement.y += mix(min(height, uWaterShoreWave.y), height, shore.w);",
  "    vec2 outOval = (point - uPondCentre) / (uPondRadii * uPondRadii);",
  "    vec2 towardsWater = normalize(mix(-normalize(outOval + 0.00001), vec2(0.0, -1.0), shore.w));",
  "    waveNormal.xz -= towardsWater * slope;",
  "  }",
  "  float wallHeight;",
  "  vec2 wallSlope;",
  "  float wallFoam;",
  "  waterWallWave(point, wallHeight, wallSlope, wallFoam);",
  "  displacement.y += wallHeight;",
  "  waveNormal.xz -= wallSlope;",
  "  return displacement;",
  "}",
  "vec3 waterSwell(vec2 point, float time, out vec3 waveNormal) {",
  "  vec4 shore;",
  "  return waterSurface(point, time, waveNormal, shore);",
  "}",
].join("\n");

// Value noise, shared by the water and its rain stipple.
const NOISE_GLSL = [
  "float waterHash(vec2 point) {",
  "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
  "}",
  "float waterNoise(vec2 point) {",
  "  vec2 cell = floor(point);",
  "  vec2 blend = fract(point);",
  "  blend = blend * blend * (3.0 - 2.0 * blend);",
  "  float bottom = mix(waterHash(cell), waterHash(cell + vec2(1.0, 0.0)), blend.x);",
  "  float top = mix(waterHash(cell + vec2(0.0, 1.0)), waterHash(cell + vec2(1.0, 1.0)), blend.x);",
  "  return mix(bottom, top, blend.y);",
  "}",
].join("\n");

const WATER_VERTEX = [
  "varying vec3 vWorld;",
  "varying vec2 vFlat;",
  "varying float vHeight;",
  SURFACE_GLSL,
  "void main() {",
  "  vec4 world = modelMatrix * vec4(position, 1.0);",
  "  vec3 waveNormal;",
  "  vec3 displacement = waterSwell(world.xz, uWaterTime, waveNormal);",
  "  vFlat = world.xz;",
  "  vHeight = displacement.y;",
  "  world.xyz += displacement;",
  "  vWorld = world.xyz;",
  "  gl_Position = projectionMatrix * viewMatrix * world;",
  "}",
].join("\n");

const WATER_FRAGMENT = [
  "uniform vec3 uDeep;",
  "uniform vec3 uShallow;",
  "uniform vec3 uBottom;",
  "uniform float uBottomAmount;",
  "uniform vec3 uFoam;",
  "uniform vec3 uZenith;",
  "uniform vec3 uHorizon;",
  "uniform vec3 uSunDirection;",
  "uniform vec3 uSunColour;",
  "uniform float uGlowStrength;",
  "uniform float uGlint;",
  "uniform vec3 uShoreColour;",
  "uniform float uShoreHeight;",
  "uniform float uShoreAmount;",
  "uniform float uChop;",
  "uniform float uClarity;",
  "uniform float uMaxDepth;",
  "uniform float uFoamAmount;",
  "uniform float uCrestHeight;",
  "uniform vec3 uGlowColour;",
  "uniform float uGlowAmount;",
  "uniform vec3 uSheenColour;",
  "uniform float uSheenAmount;",
  "uniform vec3 uScumColour;",
  "uniform float uScumAmount;",
  "uniform vec3 uArcColour;",
  "uniform float uArcAmount;",
  "uniform float uRain;",
  "uniform vec4 uRipples[" + RIPPLE_SLOTS + "];",
  "uniform vec4 uRippleShapes[" + RIPPLE_SLOTS + "];",
  "uniform vec4 uFishShadows[" + FISH_SHADOW_SLOTS + "];",
  "uniform float uFishShadowCount;",
  "uniform float uFishShadowOpacity;",
  "uniform vec3 uFogColour;",
  "uniform float uFogMode;",
  "uniform float uFogNear;",
  "uniform float uFogFar;",
  "uniform float uFogDensity;",
  "varying vec3 vWorld;",
  "varying vec2 vFlat;",
  "varying float vHeight;",
  SURFACE_GLSL,
  NOISE_GLSL,
  // Ripples riding on the swell, too fine for the mesh, so only in the
  // shading. Each fades out before it is too small on screen to draw cleanly.
  "void addChop(vec2 point, vec2 direction, float waveLength, float distanceToCamera, inout vec3 normal) {",
  "  float waveNumber = 6.2831853 / waveLength;",
  "  float angularSpeed = sqrt(9.8 * waveNumber) * 0.6;",
  "  vec2 heading = normalize(direction);",
  "  float fade = 1.0 - smoothstep(waveLength * 30.0, waveLength * 90.0, distanceToCamera);",
  "  normal.xz -= heading * cos(waveNumber * dot(heading, point) - angularSpeed * uWaterTime) * uChop * fade;",
  "}",
  // Rain stipple, only far out, past where each drop is drawn landing with
  // its own ring (scene-weather.js): the surface split into cells a little
  // over a hand wide, and in a share of them (more the harder it rains) a
  // tiny ring spreads from a new random spot each time round. Faded out
  // again where the rings would be smaller than a pixel.
  "void addRainDimples(vec2 point, float distanceToCamera, inout vec3 normal) {",
  "  float fade = smoothstep(12.0, 16.0, distanceToCamera) * (1.0 - smoothstep(20.0, 36.0, distanceToCamera)) * uRain;",
  "  if (fade <= 0.001) {",
  "    return;",
  "  }",
  "  for (int layer = 0; layer < RAIN_LAYERS; layer++) {",
  "    float layerIndex = float(layer);",
  "    vec2 cellPoint = point * 2.6 + vec2(layerIndex * 0.37, layerIndex * 0.71);",
  "    vec2 cell = floor(cellPoint);",
  "    vec2 inside = fract(cellPoint) - 0.5;",
  "    float cycleTime = uWaterTime * 1.4 + waterHash(cell + layerIndex * 13.1);",
  "    float cycle = floor(cycleTime);",
  "    float life = fract(cycleTime);",
  "    vec2 centre = (vec2(waterHash(cell + cycle * 1.37), waterHash(cell + cycle * 2.11 + 5.3)) - 0.5) * 0.5;",
  "    float isActive = step(waterHash(cell + cycle * 3.7 + 9.1), uRain);",
  "    vec2 offset = inside - centre;",
  "    float radius = length(offset) + 0.0001;",
  "    float across = (radius - life * 0.42) * 16.0;",
  "    float ring = exp(-across * across) * (1.0 - life) * (1.0 - life) * isActive;",
  "    normal.xz += (offset / radius) * ring * 0.45 * fade;",
  "  }",
  "}",
  // One web of electric arcs: the thin line where a slowly churning noise
  // crosses its middle value, bent into jagged kinks. Answers the white-hot
  // core in x and the glow round it in y.
  "vec2 arcWeb(vec2 point, float churnTime) {",
  "  vec2 kinked = point;",
  "  kinked += (vec2(waterNoise(point * 3.1 + 7.3), waterNoise(point * 3.1 + 31.7)) - 0.5) * 0.55;",
  "  kinked += (vec2(waterNoise(point * 9.7 + 3.1), waterNoise(point * 9.7 + 17.9)) - 0.5) * 0.2;",
  "#ifndef LOW",
  "  kinked += (vec2(waterNoise(point * 23.0 + 11.7), waterNoise(point * 23.0 + 5.3)) - 0.5) * 0.08;",
  "#endif",
  "  float field = waterNoise(kinked + vec2(churnTime, -churnTime * 0.7)) * 0.7 + waterNoise(kinked * 2.1 - vec2(churnTime * 0.8, churnTime)) * 0.3;",
  "  float gap = abs(field - 0.5);",
  // Never thinner than a pixel, and fainter where it would have been.
  "  float pixel = clamp(fwidth(field), 0.0001, 0.2);",
  "  float width = max(0.007, pixel);",
  "  float core = (1.0 - smoothstep(width * 0.4, width * 1.5, gap)) * min(1.0, 0.012 / pixel);",
  "  return vec2(core, exp(-gap * 22.0));",
  "}",
  // How much fog lies over `distance` metres, as the scene's own fog.
  "float fogOver(float distance) {",
  "  if (uFogMode > 1.5) {",
  "    float fogDepth = uFogDensity * distance;",
  "    return 1.0 - exp(-fogDepth * fogDepth);",
  "  }",
  "  if (uFogMode > 0.5) {",
  "    return smoothstep(uFogNear, uFogFar, distance);",
  "  }",
  "  return 0.0;",
  "}",
  // What the water at `origin` mirrors in `direction`: the sky's gradient
  // and the sun's glow, unless the mirrored ray meets the far shore's trees
  // first. The ray is followed across the pond's oval to the shore, and the
  // height it has climbed by then is checked against a ragged treeline
  // (uShoreHeight metres, varying round the pond), so near water mirrors
  // the trees' tops and far water their dark feet, as a real pond does.
  "vec3 mirroredSky(vec3 direction, vec3 origin) {",
  "  float up = clamp(direction.y, 0.0, 1.0);",
  "  vec3 colour = mix(uHorizon, uZenith, smoothstep(0.0, 0.7, up));",
  "  float towards = max(dot(direction, uSunDirection), 0.0);",
  "  colour += uSunColour * (pow(towards, 6.0) * 0.45 + pow(towards, 40.0) * 0.5) * uGlowStrength;",
  "  float flatLength = length(direction.xz);",
  "  if (uShoreAmount <= 0.0 || flatLength < 0.0001) {",
  "    return colour;",
  "  }",
  "  vec2 start = (origin.xz - uPondCentre) / uPondRadii;",
  "  vec2 heading = direction.xz / uPondRadii;",
  "  float quadraticA = dot(heading, heading);",
  "  float quadraticB = dot(start, heading);",
  "  float quadraticC = dot(start, start) - 1.0;",
  "  float reach = (-quadraticB + sqrt(max(quadraticB * quadraticB - quadraticA * quadraticC, 0.0))) / quadraticA;",
  "  vec2 shorePoint = start + heading * reach;",
  "  float around = atan(-shorePoint.y, shorePoint.x);",
  "  float treeTop = uShoreHeight * (0.6 + 0.55 * waterNoise(vec2(around * 9.0, 1.3)) + 0.25 * waterNoise(vec2(around * 40.0, 4.1)));",
  "  float climbed = reach * direction.y;",
  "  float isShore = 1.0 - smoothstep(treeTop * 0.55, treeTop * 1.45, climbed);",
  // Fogged over the mirrored ray's own length only: the water's fog, laid
  // on last, covers the way from the water to the eye.
  "  vec3 shore = mix(uShoreColour * (0.8 + 0.4 * clamp(climbed / max(treeTop, 0.01), 0.0, 1.0)), uFogColour, fogOver(reach));",
  "  return mix(colour, shore, isShore * uShoreAmount);",
  "}",
  "void main() {",
  "  vec2 point = vFlat;",
  "  float distanceToCamera = length(cameraPosition - vWorld);",
  "  float churn = 0.0;",
  "  float charge = 0.0;",
  "  float crest = 0.0;",
  "  float grain = 0.5;",
  "  vec3 normal;",
  "  vec4 shore;",
  "  waterSurface(point, uWaterTime, normal, shore);",
  "  float shoreIn = shore.x;",
  "  float lace = 0.5;",
  "  float lifted;",
  "  vec2 wallSlope;",
  "  float wallFoam;",
  "  waterWallWave(point, lifted, wallSlope, wallFoam);",
  "  if (shoreIn < 2.0 || wallFoam > 0.0) {",
  // Foam is a web of thin bubbles: noise folded so its middle values are ridges.
  "    float wide = 1.0 - abs(waterNoise(point * 6.0 + vec2(uWaterTime * 0.12, 0.0)) * 2.0 - 1.0);",
  "    float fine = 1.0 - abs(waterNoise(point * 15.0 - vec2(0.0, uWaterTime * 0.16)) * 2.0 - 1.0);",
  "    lace = wide * 0.45 + fine * 0.35 + waterNoise(point * 46.0) * 0.2;",
  "  }",
  // Up on the beach, dry land past the ragged edge of the sheet of water.
  "  if (shore.w > 0.5 && shore.z < (lace - 0.6) * 0.12) {",
  "    discard;",
  "  }",
  "  addChop(point, vec2(0.8, 0.6), 1.7, distanceToCamera, normal);",
  "  addChop(point, vec2(-0.6, 0.9), 1.1, distanceToCamera, normal);",
  "#ifndef LOW",
  "  addChop(point, vec2(0.95, -0.3), 0.73, distanceToCamera, normal);",
  "#ifndef MEDIUM",
  "  addChop(point, vec2(-0.2, -1.0), 0.47, distanceToCamera, normal);",
  "  addChop(point, vec2(0.4, 0.9), 0.31, distanceToCamera, normal);",
  "#endif",
  "#endif",
  "  if (uRain > 0.0) {",
  "    addRainDimples(point, distanceToCamera, normal);",
  "  }",
  "#ifndef LOW",
  "  grain = waterNoise(point * 7.0 + vec2(uWaterTime * 0.3, 0.0)) * 0.6 + waterNoise(point * 19.0 - vec2(0.0, uWaterTime * 0.5)) * 0.4;",
  "#endif",
  // Rings spreading from splashes (every quality: the bite ring is how the
  // player sees a bite). Each bends the normal, and leaves white water where
  // something went in.
  "  for (int slot = 0; slot < " + RIPPLE_SLOTS + "; slot++) {",
  "    vec4 ring = uRipples[slot];",
  "    if (ring.w <= 0.0) {",
  "      continue;",
  "    }",
  "    vec4 shape = uRippleShapes[slot];",
  "    vec2 offset = point - ring.xy;",
  "    float radius = length(offset) + 0.0001;",
  "    float front = shape.x + ring.z * shape.y;",
  "    float across = (radius - front) * shape.w;",
  "    float envelope = exp(-across * across) * ring.w * exp(-ring.z * 1.1);",
  "    float wave = sin((radius - front) * shape.z);",
  "    normal.xz += (offset / radius) * wave * envelope * 0.5;",
  "    crest += max(wave, 0.0) * envelope;",
  // What touches Vex milk sets it sparking, behind the ring as it spreads.
  "    charge += min(ring.w * 1.6, 1.0) * exp(-ring.z * 1.3) * (1.0 - smoothstep(front * 0.7, front * 1.5 + 0.35, radius));",
  "    churn += ring.w * exp(-ring.z * 3.0) * (1.0 - smoothstep(0.03, shape.x * 2.0 + 0.15 + ring.z * 0.3, radius));",
  "  }",
  "  normal = normalize(normal);",
  // Fresnel: looking down, the water's own colour; toward the horizon, more
  // and more the sky and shore it mirrors.
  "  vec3 toCamera = normalize(cameraPosition - vWorld);",
  "  float fresnel = 0.02 + 0.98 * pow(1.0 - clamp(dot(normal, toCamera), 0.0, 1.0), 5.0);",
  "  vec3 mirrored = reflect(-toCamera, normal);",
  "  mirrored.y = abs(mirrored.y);",
  "  vec3 skyColour = mirroredSky(normalize(mirrored), vWorld);",
  // Colour from the depth: the shallows' colour by the bank, deeper as the
  // bed falls away, a little light through thin crests, and the bed itself
  // in the first half metre.
  "  float depth = uMaxDepth * (1.0 - exp(-max(shoreIn, 0.0) * 0.45));",
  "  float deepness = 1.0 - exp(-depth * uClarity);",
  "  vec3 body = mix(uShallow, uDeep, deepness);",
  "  body += uShallow * 0.18 * clamp(vHeight / max(uCrestHeight, 0.0005), 0.0, 1.0);",
  "  body = mix(body, uBottom, uBottomAmount * (1.0 - smoothstep(0.0, 0.6, depth)));",
  // Nessus' soft glow and the swamp's sheen, drifting slowly.
  "  if (uGlowAmount > 0.0 || uSheenAmount > 0.0) {",
  "    float swirl = waterNoise(point * 0.35 + vec2(uWaterTime * 0.03, -uWaterTime * 0.02)) * 0.6 + waterNoise(point * 0.9 - vec2(uWaterTime * 0.05, uWaterTime * 0.03)) * 0.4;",
  "    body += uGlowColour * uGlowAmount * (0.4 + swirl * 0.6) * 0.5;",
  "    swirl += ((waterNoise(point * 4.0) - 0.5) * 0.2 + (waterNoise(point * 14.0) - 0.5) * 0.14) * (1.0 - smoothstep(8.0, 22.0, distanceToCamera));",
  "    body = mix(body, uSheenColour, smoothstep(0.52, 0.85, swirl) * uSheenAmount);",
  "  }",
  // Fish shadows under the surface, below the reflection, as real ones are.
  "  float shadow = 0.0;",
  "  for (int index = 0; index < " + FISH_SHADOW_SLOTS + "; index++) {",
  "    if (float(index) >= uFishShadowCount) {",
  "      break;",
  "    }",
  "    vec4 fish = uFishShadows[index];",
  "    vec2 offset = point - fish.xy;",
  "    float cosine = cos(fish.w);",
  "    float sine = sin(fish.w);",
  "    vec2 local = vec2(cosine * offset.x + sine * offset.y, -sine * offset.x + cosine * offset.y);",
  "    float shape = length(local / vec2(fish.z * 2.4, fish.z));",
  "    shadow = max(shadow, 1.0 - smoothstep(0.35, 1.0, shape));",
  "  }",
  "  body *= 1.0 - shadow * uFishShadowOpacity;",
  "  vec3 colour = mix(body, skyColour, fresnel);",
  // Floating algae, never in the lane where the bobber lands and fish jump.
  "  float scum = 0.0;",
  "  if (uScumAmount > 0.0) {",
  "    float drift = uWaterTime * 0.01;",
  "    float field = waterNoise(point * 0.35 + vec2(drift, 0.0)) * 0.65 + waterNoise(point * 1.1 - vec2(0.0, drift)) * 0.35;",
  // Ragged at its edges close to, where a soft blur would show.
  "    float near = 1.0 - smoothstep(8.0, 22.0, distanceToCamera);",
  "    field += ((waterNoise(point * 5.0) - 0.5) * 0.2 + (waterNoise(point * 19.0) - 0.5) * 0.14) * near;",
  "    float lane = (1.0 - smoothstep(3.5, 4.5, abs(point.x))) * smoothstep(-15.0, -14.0, point.y) * (1.0 - smoothstep(-5.0, -4.0, point.y));",
  "    float nearShore = 1.0 + (1.0 - smoothstep(0.0, 3.0, shoreIn));",
  "    scum = clamp(smoothstep(0.55 + 0.05 * near, 0.75 - 0.07 * near, field) * uScumAmount * nearShore, 0.0, 1.0) * (1.0 - lane);",
  "    colour = mix(colour, uScumColour * (0.75 + grain * 0.4), scum);",
  "  }",
  // The sun: a hard glint off facets turned just right, a sheen round it.
  "  float sunFacing = max(dot(normal, normalize(uSunDirection + toCamera)), 0.0);",
  "  colour += uSunColour * uGlint * (pow(sunFacing, 900.0) * 2.2 + pow(sunFacing, 80.0) * 0.12) * (1.0 - scum);",
  // Vex milk: arcs of white electricity in patches that wander and surge, a
  // finer web between them close to, and a flare where something went in.
  "  if (uArcAmount > 0.0) {",
  "    float roam = waterNoise(point * 0.21 + vec2(uWaterTime * 0.09, uWaterTime * 0.05)) * 0.65 + waterNoise(point * 0.52 - vec2(uWaterTime * 0.13, uWaterTime * 0.04)) * 0.35;",
  "    float alive = smoothstep(0.42, 0.6, roam);",
  // Quieter where the lure lands, so the line, the bobber and the sparks of
  // a bite are easy to see.
  "    alive *= 1.0 - 0.6 * (1.0 - smoothstep(2.6, 4.2, abs(point.x))) * smoothstep(-13.5, -12.0, point.y) * (1.0 - smoothstep(-8.0, -6.5, point.y));",
  "    float surge = 0.35 + 0.65 * smoothstep(0.35, 0.75, waterNoise(point * 0.8 - vec2(uWaterTime * 1.1, uWaterTime * 0.5)));",
  "    charge = clamp(charge, 0.0, 1.0);",
  "    float power = max(alive * surge, charge * 1.3);",
  "    vec2 arcs = arcWeb(point * 0.62, uWaterTime * 0.11);",
  "#ifndef LOW",
  "    vec2 fine = arcWeb(point * 1.55 + 40.0, uWaterTime * 0.2);",
  "    float nearBy = 1.0 - smoothstep(9.0, 20.0, distanceToCamera);",
  "    arcs += fine * vec2(0.6, 0.35) * nearBy * max(smoothstep(0.35, 0.9, power), charge);",
  "#endif",
  "    float ashore = smoothstep(0.0, 0.5, shoreIn);",
  "    float reachFade = 1.0 - smoothstep(26.0, 42.0, distanceToCamera);",
  "    colour += uArcColour * (arcs.x * 2.8 + arcs.y * 0.34) * power * uArcAmount * ashore * reachFade;",
  "  }",
  // Foam on the waves at the shore, broken into lace, and white water where
  // something went in.
  "  float foam = shore.y * uFoamAmount;",
  "  foam = max(foam, wallFoam);",
  "  foam *= smoothstep(1.0 - foam * 0.62, 1.16 - foam * 0.62, lace);",
  "  foam = max(foam, clamp(churn, 0.0, 1.0) * smoothstep(0.2, 0.5, grain));",
  "  foam = clamp(foam, 0.0, 1.0);",
  "  colour = mix(colour, uFoam, foam * 0.8);",
  "  colour += uFoam * clamp(crest, 0.0, 1.0) * 0.06;",
  // The beach shows through the last of the water.
  "  float cover = max(mix(0.3, 1.0, smoothstep(-0.15, 1.1, shoreIn)), max(foam, fresnel));",
  "  float alpha = mix(1.0, cover, shore.w);",
  "  gl_FragColor = vec4(colour, alpha);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  // Fog last, in the screen's colour space, exactly as three's own
  // materials do it, so the far shore and the far water fade alike.
  "  float fogAmount = fogOver(distanceToCamera);",
  "  vec3 fogColour = linearToOutputTexel(vec4(uFogColour, 1.0)).rgb;",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColour, fogAmount);",
  "}",
].join("\n");

/* ------------------------------------------------------------------ */
/* Geometry                                                             */
/* ------------------------------------------------------------------ */

// uwuStack's crown splash: a wall of water open at both ends, flaring out
// to a ragged rim of spikes. Solid at the rim, fading to clear at the
// waterline, through the alpha of its vertex colours. One metre across.
function makeCrownGeometry(THREE) {
  const geometry = new THREE.CylinderGeometry(1, 0.75, 1, 36, 1, true);
  geometry.translate(0, 0.5, 0);
  const positions = geometry.getAttribute("position");
  const colours = new Float32Array(positions.count * 4);
  for (let index = 0; index < positions.count; index += 1) {
    const isRim = positions.getY(index) > 0.5;
    let alpha = 0.08;
    if (isRim) {
      // Spikes from the angle alone, so the seam's two copies agree.
      const angle = Math.atan2(positions.getZ(index), positions.getX(index));
      const spike = Math.pow(Math.abs(Math.sin(angle * 7)), 3) * (0.7 + 0.3 * Math.sin(angle * 3 + 1));
      const height = 0.45 + 0.55 * spike;
      positions.setXYZ(index, positions.getX(index) * (1 + 0.3 * height), height, positions.getZ(index) * (1 + 0.3 * height));
      alpha = 0.95;
    }
    colours[index * 4] = 1;
    colours[index * 4 + 1] = 1;
    colours[index * 4 + 2] = 1;
    colours[index * 4 + 3] = alpha;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The water                                                            */
/* ------------------------------------------------------------------ */

// Creates the water for `scene` (it reads scene.fog every frame).
// options: { pondId, quality ("ultra" | "high" | "medium" | "low"), camera, waterLevel,
// look (overrides for the pond's WATER_LOOKS entry) }. See the file comment
// for what it returns.
export function createWater(THREE, scene, options) {
  let settings = options;
  if (settings === undefined || settings === null) {
    settings = {};
  }
  let waterLevel = -0.2;
  if (typeof settings.waterLevel === "number") {
    waterLevel = settings.waterLevel;
  }
  let quality = "medium";
  if (QUALITY_TIERS[settings.quality] !== undefined) {
    quality = settings.quality;
  }
  let camera = null;
  if (settings.camera !== undefined) {
    camera = settings.camera;
  }
  let pondId = "edz";
  if (typeof settings.pondId === "string") {
    pondId = settings.pondId;
  }
  const group = new THREE.Group();
  group.name = "pond-water";
  scene.add(group);

  const state = {
    look: waterLookFor(pondId, settings.look),
    elapsed: 0,
    waveTime: 0,
    waveSpeed: 1,
    isReduced: false,
    isDisposed: false,
    wetness: 0,
    storm: -1,
    gust: 0,
    flash: 0,
    flashNear: 0,
    rainLevel: 0,
    pixelAngle: 0.0015,
    seedCounter: 1,
    lastWaveIndex: null,
    lastWallIndex: null,
  };

  /* Uniforms. The surface ones are also lent to the weather's rain,
     through getSurfaceShader. */

  const surfaceUniforms = {
    uWaterTime: { value: 0 },
    uWaterLevel: { value: waterLevel },
    uWaterWaveScale: { value: 1 },
    uWaterSwellA: { value: new Float32Array(4) },
    uWaterSwellB: { value: new Float32Array(4) },
    uWaterSwellC: { value: new Float32Array(4) },
    uPondCentre: { value: new THREE.Vector2() },
    uPondRadii: { value: new THREE.Vector2(40, 22) },
    uPondSeed: { value: 11 },
    uWaterShoreWave: { value: new Float32Array(4) },
  };
  const wallWaveUniforms = wallUniforms();
  Object.assign(surfaceUniforms, wallWaveUniforms);
  const rippleRows = new Float32Array(RIPPLE_SLOTS * 4);
  const rippleShapes = new Float32Array(RIPPLE_SLOTS * 4);
  const fishShadowRows = new Float32Array(FISH_SHADOW_SLOTS * 4);
  const waterUniforms = {
    uDeep: { value: new THREE.Color() },
    uShallow: { value: new THREE.Color() },
    uBottom: { value: new THREE.Color() },
    uBottomAmount: { value: 0 },
    uFoam: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
    uSunColour: { value: new THREE.Color() },
    uGlowStrength: { value: 0 },
    uGlint: { value: 1 },
    uShoreColour: { value: new THREE.Color() },
    uShoreHeight: { value: 0.1 },
    uShoreAmount: { value: 0 },
    uChop: { value: 0.03 },
    uClarity: { value: 1 },
    uMaxDepth: { value: 2 },
    uFoamAmount: { value: 0 },
    uCrestHeight: { value: 0.02 },
    uGlowColour: { value: new THREE.Color() },
    uGlowAmount: { value: 0 },
    uSheenColour: { value: new THREE.Color() },
    uSheenAmount: { value: 0 },
    uScumColour: { value: new THREE.Color() },
    uScumAmount: { value: 0 },
    uArcColour: { value: new THREE.Color() },
    uArcAmount: { value: 0 },
    uRain: { value: 0 },
    uRipples: { value: rippleRows },
    uRippleShapes: { value: rippleShapes },
    uFishShadows: { value: fishShadowRows },
    uFishShadowCount: { value: 0 },
    uFishShadowOpacity: { value: 0.3 },
    uFogColour: { value: new THREE.Color() },
    uFogMode: { value: 0 },
    uFogNear: { value: 10 },
    uFogFar: { value: 100 },
    uFogDensity: { value: 0 },
  };
  for (const key of Object.keys(surfaceUniforms)) {
    waterUniforms[key] = surfaceUniforms[key];
  }

  // The look's colours before the weather touches them.
  const baseColours = {
    deep: new THREE.Color(),
    shallow: new THREE.Color(),
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    shoreColour: new THREE.Color(),
    foam: new THREE.Color(),
  };
  const flashColour = new THREE.Color(FLASH_RGB[0], FLASH_RGB[1], FLASH_RGB[2]);
  const whiteColour = new THREE.Color(1, 1, 1);
  const litFoam = new THREE.Color();
  const foamTint = new THREE.Color();
  const wallSplash = createWallSplash(THREE, group, { quality, waterLevel, camera });

  /* The water mesh. */

  // One shader in two materials: the far water is solid and drawn first, so
  // the pond bed under it costs nothing; the water at the beach is
  // see-through where it runs thin. Both hide what is behind them.
  const farMaterial = makeWaterMaterial(false);
  const nearMaterial = makeWaterMaterial(true);
  const waterMesh = new THREE.Mesh(makeWaterGeometry(quality), [farMaterial, nearMaterial]);
  waterMesh.name = "water-surface";
  waterMesh.frustumCulled = false;
  // Before the ground under it and every other see-through thing over it.
  waterMesh.renderOrder = -20;
  group.add(waterMesh);

  // The water's shader as a material (both share one set of uniforms).
  function makeWaterMaterial(isSeeThrough) {
    return new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      defines: definesFor(quality),
      transparent: isSeeThrough,
      depthWrite: true,
    });
  }

  // The shader switches for a quality: LOW or MEDIUM, and how many rain
  // stipple layers to draw.
  function definesFor(tier) {
    const defines = { RAIN_LAYERS: 2 };
    const define = QUALITY_TIERS[tier].define;
    if (define === "MEDIUM") {
      defines.MEDIUM = 1;
      defines.RAIN_LAYERS = 1;
    } else if (define === "LOW") {
      defines.LOW = 1;
      defines.RAIN_LAYERS = 1;
    }
    return defines;
  }

  // A flat plane over the basin, dense enough for the waves on this quality.
  function makeWaterGeometry(tier) {
    const tierSettings = QUALITY_TIERS[tier];
    const area = state.look.area;
    const geometry = new THREE.PlaneGeometry(area[2], area[3], tierSettings.segmentsX, tierSettings.segmentsZ);
    geometry.rotateX(-Math.PI / 2);
    // Close rows at the beach, wide ones far out, and columns closer
    // together in the middle.
    const positions = geometry.getAttribute("position");
    const farRows = area[3] / 2 - area[1] + NEAR_EDGE_Z - NEAR_ROW_METRES;
    for (let index = 0; index < positions.count; index += 1) {
      const across = positions.getX(index) / (area[2] / 2);
      const row = Math.floor(index / (tierSettings.segmentsX + 1));
      const along = 1 - row / tierSettings.segmentsZ;
      let distance = (along / NEAR_ROW_SHARE) * NEAR_ROW_METRES;
      if (along > NEAR_ROW_SHARE) {
        const beyond = (along - NEAR_ROW_SHARE) / (1 - NEAR_ROW_SHARE);
        distance = NEAR_ROW_METRES + farRows * (0.2 * beyond + 0.8 * beyond * beyond);
      }
      positions.setX(index, (area[2] / 2) * across * (0.35 + 0.65 * across * across));
      positions.setZ(index, NEAR_EDGE_Z - distance - area[1]);
    }
    // The rows run from the far side to the beach: solid ones, then see-through.
    const farRowCount = Math.floor(tierSettings.segmentsZ * (1 - NEAR_ROW_SHARE));
    const farIndexCount = farRowCount * tierSettings.segmentsX * 6;
    geometry.addGroup(0, farIndexCount, 0);
    geometry.addGroup(farIndexCount, geometry.getIndex().count - farIndexCount, 1);
    return geometry;
  }

  // Puts the mesh over the look's area, at the water level.
  function placeWaterMesh() {
    const area = state.look.area;
    waterMesh.position.set(area[0], waterLevel, area[1]);
  }

  /* Ripples: rings in the water shader. */

  const ripples = [];
  for (let index = 0; index < RIPPLE_SLOTS; index += 1) {
    ripples.push({ x: 0, z: 0, strength: 0, size: 1, startedAt: -100, isStatic: false });
  }

  // The slot a new ring takes: a free one, else the one that matters least
  // now (faintest after its fade), so a faint bob ring never steals the
  // bite's ring.
  function freeRippleSlot() {
    let best = 0;
    let bestWeight = Infinity;
    for (let index = 0; index < RIPPLE_SLOTS; index += 1) {
      const ripple = ripples[index];
      const age = state.elapsed - ripple.startedAt;
      if (age > RIPPLE_SECONDS || ripple.strength <= 0) {
        return index;
      }
      const weight = ripple.strength * Math.exp(-age * 1.1);
      if (weight < bestWeight) {
        bestWeight = weight;
        best = index;
      }
    }
    return best;
  }

  // Starts a ring at `position` (x and z). `rippleOptions` is a number (the
  // strength), a name from RIPPLE_KINDS, or { strength, size }: strength
  // about 0.15 (a bob) to 1.6 (a fish), size 0.5 (tight and slow) to 1.5
  // (wide and fast).
  function addRipple(position, rippleOptions) {
    let strength = 1;
    let size = 1;
    if (typeof rippleOptions === "number") {
      strength = rippleOptions;
    } else if (typeof rippleOptions === "string") {
      const kind = RIPPLE_KINDS[rippleOptions];
      if (kind !== undefined) {
        strength = kind.strength;
        size = kind.size;
      }
    } else if (rippleOptions !== undefined && rippleOptions !== null) {
      if (typeof rippleOptions.strength === "number") {
        strength = rippleOptions.strength;
      }
      if (typeof rippleOptions.size === "number") {
        size = rippleOptions.size;
      }
    }
    if (strength <= 0) {
      return;
    }
    const ripple = ripples[freeRippleSlot()];
    ripple.x = position.x;
    ripple.z = position.z;
    ripple.strength = strength;
    ripple.size = clamp(size, 0.3, 2);
    ripple.startedAt = state.elapsed;
    ripple.isStatic = state.isReduced;
  }

  // Copies the live rings into the shader's rows. Moving rings grow with
  // their age; still ones (reduced motion) stay a fixed ring and fade.
  function writeRipples() {
    for (let index = 0; index < RIPPLE_SLOTS; index += 1) {
      const ripple = ripples[index];
      const age = state.elapsed - ripple.startedAt;
      const base = index * 4;
      let strength = ripple.strength;
      let shownAge = age;
      if (ripple.isStatic) {
        shownAge = 0.9;
        strength = ripple.strength * clamp(1 - age / 1.6, 0, 1);
      }
      if (age > RIPPLE_SECONDS || age < 0) {
        strength = 0;
      }
      rippleRows[base] = ripple.x;
      rippleRows[base + 1] = ripple.z;
      rippleRows[base + 2] = shownAge;
      rippleRows[base + 3] = strength;
      // Shape: start radius, speed m/s, crest spacing, ring width. Small
      // rings are tight and slow (a bobber's), big ones wide and fast.
      rippleShapes[base] = 0.04 + 0.06 * ripple.size;
      rippleShapes[base + 1] = 0.28 + 0.22 * ripple.size;
      rippleShapes[base + 2] = 44 / ripple.size;
      rippleShapes[base + 3] = 6.5 / ripple.size;
    }
  }

  /* Splashes: crowns and drops. */

  const crownGeometry = makeCrownGeometry(THREE);
  const crowns = [];
  for (let index = 0; index < SPLASH_SLOTS; index += 1) {
    const crownMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const crown = new THREE.Mesh(crownGeometry, crownMaterial);
    crown.visible = false;
    crown.renderOrder = 3;
    crown.frustumCulled = false;
    group.add(crown);
    crowns.push(crown);
  }
  const maximumDrops = SPLASH_SLOTS * QUALITY_TIERS.ultra.dropsPerSplash * 2;
  const dropMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, fog: false, depthWrite: false });
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), dropMaterial, maximumDrops);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  drops.renderOrder = 3;
  // Made now, so the shader is compiled with instance colours from the start.
  drops.setColorAt(0, whiteColour);
  drops.count = 0;
  group.add(drops);
  const dropMatrix = new THREE.Matrix4();
  const dropPosition = new THREE.Vector3();
  const dropScale = new THREE.Vector3();
  const dropRotation = new THREE.Quaternion();
  const dropColour = new THREE.Color();
  const goldColour = new THREE.Color();

  const splashes = [];
  for (let index = 0; index < SPLASH_SLOTS; index += 1) {
    splashes.push({
      isActive: false, x: 0, y: 0, z: 0, startedAt: -100, size: 0.1, strength: 0.5,
      crownScale: 1, crownStart: 0, crownSeconds: 0.6, hasCrown: true, isKeyCrown: false, dropShare: 1, dropScale: 1,
      isOnGround: false, hasTint: false, tint: new THREE.Color(), seed: 0,
    });
  }
  let nextSplash = 0;

  // Reads a splash `kind` (a SPLASH_KINDS name or an options object) into
  // one full set of numbers. `extra` may scale it ({ sizeScale }).
  function splashSettings(kind, extra) {
    let base = SPLASH_KINDS.hook;
    if (typeof kind === "string") {
      if (SPLASH_KINDS[kind] !== undefined) {
        base = SPLASH_KINDS[kind];
      }
    } else if (kind !== undefined && kind !== null) {
      base = kind;
    }
    const result = {};
    for (const key of Object.keys(SPLASH_KINDS.hook)) {
      result[key] = SPLASH_KINDS.hook[key];
    }
    result.tint = null;
    result.isOnGround = false;
    result.isKeyCrown = false;
    for (const key of Object.keys(base)) {
      result[key] = base[key];
    }
    if (extra !== undefined && extra !== null && typeof extra.sizeScale === "number") {
      result.size = result.size * extra.sizeScale;
      result.ringSize = result.ringSize * clamp(0.7 + extra.sizeScale * 0.3, 0.7, 1.4);
    }
    return result;
  }

  // Throws a splash at `position`: a crown, drops and a ring, as `kind`
  // says. `extra`: { sizeScale, eventName, isPerfect }. With an eventName
  // the sound layer hears it (onWaterEvent). Reduced motion keeps the ring
  // only.
  function splash(position, kind, extra) {
    const chosen = splashSettings(kind, extra);
    if (chosen.ringStrength > 0) {
      addRipple(position, { strength: chosen.ringStrength, size: chosen.ringSize });
    }
    if (extra !== undefined && extra !== null && typeof extra.eventName === "string") {
      emitEvent(extra.eventName, position, { strength: chosen.strength, size: chosen.size, isPerfect: extra.isPerfect === true });
    }
    if (state.isReduced) {
      return;
    }
    const record = splashes[nextSplash];
    nextSplash = (nextSplash + 1) % SPLASH_SLOTS;
    record.isActive = true;
    record.x = position.x;
    record.y = position.y;
    record.z = position.z;
    record.startedAt = state.elapsed;
    record.size = chosen.size;
    record.strength = chosen.strength;
    record.crownScale = chosen.crownScale;
    record.crownStart = chosen.crownStart;
    record.crownSeconds = chosen.crownSeconds;
    record.hasCrown = chosen.hasCrown;
    record.isKeyCrown = chosen.isKeyCrown === true;
    record.dropShare = chosen.dropShare;
    record.dropScale = chosen.dropScale;
    record.isOnGround = chosen.isOnGround === true;
    record.hasTint = false;
    if (typeof chosen.tint === "string") {
      record.hasTint = true;
      record.tint.set(chosen.tint);
    }
    state.seedCounter = state.seedCounter + 1;
    record.seed = state.seedCounter;
  }

  // Draws every live splash for this frame (uwuStack's splashes()): a crown
  // spreads and rises, then falls back; each drop flies out and up and
  // falls back under gravity, the bigger and harder the splash the higher.
  function drawSplashes() {
    const tier = QUALITY_TIERS[quality];
    dropColour.copy(waterUniforms.uShallow.value).lerp(waterUniforms.uFoam.value, 0.75);
    let dropCount = 0;
    for (let index = 0; index < SPLASH_SLOTS; index += 1) {
      const record = splashes[index];
      const crown = crowns[index];
      const age = state.elapsed - record.startedAt;
      if (!record.isActive || age >= SPLASH_SECONDS || age < 0) {
        record.isActive = false;
        crown.visible = false;
        continue;
      }
      let baseY = record.y;
      if (!record.isOnGround) {
        baseY = heightAt(record.x, record.z);
      }
      const bigness = (0.5 + 0.5 * record.strength) * Math.min(1.4, 0.5 + record.size);
      crown.visible = false;
      let isCrownShown = tier.hasCrowns;
      if (record.isKeyCrown && tier.hasKeyCrowns) {
        isCrownShown = true;
      }
      if (isCrownShown && record.hasCrown && age < record.crownSeconds) {
        crown.visible = true;
      }
      if (crown.visible) {
        const progress = age / record.crownSeconds;
        const radius = (record.size * 0.45 + progress * 0.5 * bigness) * record.crownScale + record.crownStart;
        const height = (0.55 * bigness * Math.sin(Math.PI * Math.min(1, progress * 1.3))) * record.crownScale + 0.001;
        crown.position.set(record.x, baseY, record.z);
        crown.scale.set(radius, height, radius);
        if (record.hasTint) {
          crown.material.color.copy(record.tint);
        } else {
          crown.material.color.copy(waterUniforms.uFoam.value);
        }
        crown.material.opacity = 0.8 * (1 - progress);
      }
      const dropsHere = Math.round(tier.dropsPerSplash * record.dropShare);
      for (let dropIndex = 0; dropIndex < dropsHere; dropIndex += 1) {
        if (dropCount >= maximumDrops) {
          break;
        }
        const launchSpeed = (1.9 + 1.4 * hashPair(record.seed, dropIndex * 4 + 2)) * bigness;
        const height = launchSpeed * age - 4.9 * age * age;
        if (height < -0.02) {
          continue;
        }
        const angle = (dropIndex / dropsHere) * Math.PI * 2 + hashPair(record.seed, dropIndex * 4) * 0.5;
        const outward = record.size * 0.4 + record.crownStart + (0.35 + 0.5 * hashPair(record.seed, dropIndex * 4 + 1)) * bigness * age;
        dropPosition.set(record.x + Math.cos(angle) * outward, baseY + height, record.z + Math.sin(angle) * outward);
        let radius = (0.022 + 0.026 * hashPair(record.seed, dropIndex * 4 + 3)) * bigness * record.dropScale;
        // Never smaller than about a pixel, or a far drop vanishes.
        if (camera !== null) {
          const smallest = camera.position.distanceTo(dropPosition) * state.pixelAngle * 0.8;
          if (radius < smallest) {
            radius = smallest;
          }
        }
        dropScale.set(radius, radius, radius);
        dropMatrix.compose(dropPosition, dropRotation, dropScale);
        drops.setMatrixAt(dropCount, dropMatrix);
        if (record.hasTint) {
          goldColour.copy(record.tint);
          drops.setColorAt(dropCount, goldColour);
        } else {
          drops.setColorAt(dropCount, dropColour);
        }
        dropCount = dropCount + 1;
      }
    }
    drops.count = dropCount;
    drops.instanceMatrix.needsUpdate = true;
    if (drops.instanceColor !== null) {
      drops.instanceColor.needsUpdate = true;
    }
  }

  /* The look and the weather. */

  // Sets the pond's water from `look` (keys as WATER_LOOKS; missing keys
  // keep the pond's defaults). Pass { pondId } to switch to another pond's
  // defaults first.
  function setPondLook(look) {
    let given = look;
    if (given === undefined || given === null) {
      given = {};
    }
    if (typeof given.pondId === "string") {
      pondId = given.pondId;
      state.look = waterLookFor(pondId, given);
    } else {
      state.look = waterLookFor(pondId, Object.assign({}, state.look, given));
    }
    const chosen = state.look;
    baseColours.deep.set(chosen.deep);
    baseColours.shallow.set(chosen.shallow);
    baseColours.zenith.set(chosen.zenith);
    baseColours.horizon.set(chosen.horizon);
    baseColours.shoreColour.set(chosen.shoreColour);
    baseColours.foam.set(chosen.foam);
    waterUniforms.uBottom.value.set(chosen.bottom);
    waterUniforms.uBottomAmount.value = chosen.bottomAmount;
    waterUniforms.uFoam.value.set(chosen.foam);
    waterUniforms.uSunDirection.value.set(chosen.sunDirection[0], chosen.sunDirection[1], chosen.sunDirection[2]).normalize();
    waterUniforms.uSunColour.value.set(chosen.sunColour);
    waterUniforms.uShoreHeight.value = chosen.shoreHeight;
    waterUniforms.uShoreAmount.value = chosen.shoreAmount;
    waterUniforms.uClarity.value = chosen.clarity;
    waterUniforms.uMaxDepth.value = chosen.maxDepth;
    waterUniforms.uFoamAmount.value = chosen.foamAmount;
    waterUniforms.uGlowColour.value.set(chosen.glowColour);
    waterUniforms.uGlowAmount.value = chosen.glowAmount;
    waterUniforms.uSheenColour.value.set(chosen.sheenColour);
    waterUniforms.uSheenAmount.value = chosen.sheenAmount;
    waterUniforms.uScumColour.value.set(chosen.scumColour);
    waterUniforms.uScumAmount.value = chosen.scumAmount;
    waterUniforms.uArcColour.value.set(chosen.arcColour);
    const swellRows = [surfaceUniforms.uWaterSwellA.value, surfaceUniforms.uWaterSwellB.value, surfaceUniforms.uWaterSwellC.value];
    let crestHeight = 0;
    for (let index = 0; index < 3; index += 1) {
      const wave = chosen.swell[index];
      swellRows[index][0] = wave[0];
      swellRows[index][1] = wave[1];
      swellRows[index][2] = wave[2];
      swellRows[index][3] = wave[3];
      crestHeight = crestHeight + wave[3];
    }
    waterUniforms.uCrestHeight.value = crestHeight * 0.8;
    surfaceUniforms.uPondCentre.value.set(chosen.pondCentre[0], chosen.pondCentre[1]);
    surfaceUniforms.uPondRadii.value.set(chosen.pondRadii[0], chosen.pondRadii[1]);
    surfaceUniforms.uPondSeed.value = chosen.pondSeed;
    surfaceUniforms.uWaterShoreWave.value.set(chosen.shoreWave);
    surfaceUniforms.uWaterWallCount.value = 0;
    surfaceUniforms.uWaterWallWaves.value.fill(0);
    if (chosen.wall !== null) {
      surfaceUniforms.uWaterWallLine.value.set(chosen.wall.line.flat());
      surfaceUniforms.uWaterWallCount.value = chosen.wall.line.length;
    }
    wallSplash.setWall(chosen.wall);
    state.lastWaveIndex = null;
    state.lastWallIndex = null;
    const oldGeometry = waterMesh.geometry;
    waterMesh.geometry = makeWaterGeometry(quality);
    oldGeometry.dispose();
    placeWaterMesh();
    applyWeather();
  }

  // Lays the weather over the look (uwuStack's applyLook(), for the water):
  // rain greys and dims the water and the sky it mirrors, kills the glint,
  // raises the waves and chop; a lightning strike lights the mirrored sky.
  function applyWeather() {
    const chosen = state.look;
    const wetness = clamp(state.wetness, 0, 1);
    const rainy = Math.min(1, wetness / 0.6);
    let storm = clamp((wetness - 0.6) / 0.4, 0, 1);
    if (state.storm >= 0) {
      storm = clamp(state.storm, 0, 1);
    }
    const gust = clamp(state.gust, 0, 1);
    overcast(waterUniforms.uDeep.value.copy(baseColours.deep), 0.3 * wetness, 0.2 * wetness + 0.1 * storm);
    overcast(waterUniforms.uShallow.value.copy(baseColours.shallow), 0.3 * wetness, 0.2 * wetness + 0.1 * storm);
    overcast(waterUniforms.uZenith.value.copy(baseColours.zenith), 0.7 * rainy, 0.3 * rainy + 0.15 * storm);
    overcast(waterUniforms.uHorizon.value.copy(baseColours.horizon), 0.65 * rainy, 0.32 * rainy + 0.12 * storm);
    overcast(waterUniforms.uShoreColour.value.copy(baseColours.shoreColour), 0.3 * rainy, 0.2 * rainy);
    waterUniforms.uGlowStrength.value = chosen.glowStrength * (1 - rainy);
    // A storm charges Vex milk.
    waterUniforms.uArcAmount.value = chosen.arcAmount * (1 + 0.4 * storm);
    waterUniforms.uGlint.value = chosen.glint * Math.max(0, 1 - 0.85 * rainy - 0.15 * storm);
    surfaceUniforms.uWaterWaveScale.value = 1 + 0.9 * rainy + 1.7 * storm + 0.5 * gust;
    state.waveSpeed = 1 + 0.45 * rainy + 0.7 * storm + 0.15 * gust;
    waterUniforms.uChop.value = chosen.chop * (1 + 0.5 * rainy + 0.5 * storm + 0.6 * gust);
    const lit = state.flash * (0.5 + 0.5 * state.flashNear);
    if (lit > 0) {
      waterUniforms.uHorizon.value.lerp(flashColour, Math.min(1, 0.25 * lit));
      waterUniforms.uZenith.value.lerp(flashColour, Math.min(1, 0.25 * lit));
    }
    let rainLevel = state.rainLevel;
    if (state.isReduced) {
      rainLevel = rainLevel * 0.5;
    }
    waterUniforms.uRain.value = clamp(rainLevel, 0, 1);
  }

  // Reads the scene's fog (linear or exp2, or none) into the water's own.
  function readFog() {
    const fog = scene.fog;
    if (fog === undefined || fog === null) {
      waterUniforms.uFogMode.value = 0;
      return;
    }
    waterUniforms.uFogColour.value.copy(fog.color);
    if (fog.isFogExp2 === true) {
      waterUniforms.uFogMode.value = 2;
      waterUniforms.uFogDensity.value = fog.density;
    } else {
      waterUniforms.uFogMode.value = 1;
      waterUniforms.uFogNear.value = fog.near;
      waterUniforms.uFogFar.value = fog.far;
    }
  }

  /* The surface height, in JS (for the bobber and splashes). */

  // The pond's outline, for scene-shore.js.
  function outlineNow() {
    const chosen = state.look;
    return { centreX: chosen.pondCentre[0], centreZ: chosen.pondCentre[1], radiusX: chosen.pondRadii[0], radiusZ: chosen.pondRadii[1], seed: chosen.pondSeed };
  }

  // The water's height at (pointX, pointZ) right now: the waves' vertical part (their
  // small sideways shift and the shore's own waves are left out), calmed at the shore as in the shader,
  // and those at a wall.
  function heightAt(pointX, pointZ) {
    const time = surfaceUniforms.uWaterTime.value;
    const scale = surfaceUniforms.uWaterWaveScale.value;
    let height = 0;
    for (const wave of state.look.swell) {
      const length = Math.hypot(wave[0], wave[1]);
      const waveNumber = (Math.PI * 2) / wave[2];
      const angularSpeed = Math.sqrt(9.8 * waveNumber) * 0.6;
      const phase = waveNumber * ((wave[0] * pointX + wave[1] * pointZ) / length) - angularSpeed * time;
      height = height + wave[3] * scale * Math.sin(phase);
    }
    const shoreIn = shoreInward(pointX, pointZ, outlineNow());
    const calm = clamp(shoreIn / 2.5, 0, 1);
    const smoothCalm = calm * calm * (3 - 2 * calm);
    height = height * smoothCalm;
    if (state.look.wall !== null) {
      height = height + wallWaveHeight(pointX, pointZ, state.look.wall.line, surfaceUniforms.uWaterWallWaves.value);
    }
    return waterLevel + height;
  }

  /* Events. */

  // Tells the sound layer about a splash moment at `position` (see the
  // file comment). extra: { strength, size, isPerfect, wallPower }.
  function emitEvent(name, position, extra) {
    if (state.isDisposed) {
      return;
    }
    const event = { name, x: position.x, y: position.y, z: position.z, strength: 0.5, size: 0.1, distance: 10, pan: 0, isPerfect: false, isReduced: state.isReduced, wallPower: 0 };
    if (extra !== undefined && extra !== null) {
      if (typeof extra.strength === "number") {
        event.strength = extra.strength;
      }
      if (typeof extra.size === "number") {
        event.size = extra.size;
      }
      if (extra.isPerfect === true) {
        event.isPerfect = true;
      }
      if (typeof extra.wallPower === "number") {
        event.wallPower = extra.wallPower;
      }
    }
    if (camera !== null) {
      const offsetX = position.x - camera.position.x;
      const offsetY = position.y - camera.position.y;
      const offsetZ = position.z - camera.position.z;
      const distance = Math.hypot(offsetX, offsetY, offsetZ);
      event.distance = distance;
      // The camera looks down -z, so its right is +x (it only sways a hair).
      event.pan = clamp(offsetX / Math.max(distance, 0.5), -1, 1);
    }
    emitWaterEvent(event);
  }

  // Where along the shore the camera stands.
  function viewerX() {
    if (camera === null) {
      return 0;
    }
    return camera.position.x;
  }

  // Says so each time a wave reaches the beach straight in front of the
  // camera (wherever along the shore it stands), so its splash is heard as it
  // is seen.
  function listenForWaves() {
    const chosen = state.look;
    const pointX = viewerX();
    const pointZ = nearLineAt(pointX, chosen.pondSeed);
    const index = Math.floor(shoreBeat(pointX, pointZ, state.waveTime, chosen.shoreWave[0], chosen.pondSeed));
    const isNext = state.lastWaveIndex !== null && index === state.lastWaveIndex + 1;
    state.lastWaveIndex = index;
    // Rough water at a wall has waves of its own (moveWallWaves()).
    const isRoughAtWall = chosen.wall !== null && wallRoughness(surfaceUniforms.uWaterWaveScale.value) > 0;
    if (!isNext || state.isReduced || isRoughAtWall) {
      return;
    }
    // size is how much taller than a calm day's waves it is, 1 to about 6.
    const size = shoreCrestScale(surfaceUniforms.uWaterWaveScale.value);
    const strength = clamp(shoreWaveSize(index, chosen.pondSeed) * size * (chosen.shoreWave[1] / 0.042) * 0.9, 0, 1);
    emitEvent("wave-breaks", { x: pointX, y: waterLevel, z: pointZ }, { strength, size });
    throwSpray(size);
  }

  // Moves the waves in front of the pond's wall. Each one that hits it is
  // thrown up and heard, as hard as the weather is rough. Calm days have none:
  // there the little laps of listenForWaves() are all you hear.
  function moveWallWaves(deltaSeconds) {
    const chosen = state.look;
    if (chosen.wall === null) {
      return;
    }
    const waves = surfaceUniforms.uWaterWallWaves.value;
    const roughness = wallRoughness(surfaceUniforms.uWaterWaveScale.value, chosen.wall.strength);
    const beat = wallBeat(state.waveTime);
    const hasHit = state.lastWallIndex !== null && beat.index === state.lastWallIndex + 1;
    state.lastWallIndex = beat.index;
    if (state.isReduced) {
      waves.fill(0);
    } else {
      waves.set(wallWaves(beat, roughness, chosen.pondSeed));
      if (hasHit && roughness > 0) {
        const power = clamp(roughness * wallWaveSize(beat.index, chosen.pondSeed), 0, 1);
        const pointX = viewerX();
        emitEvent("wave-breaks", { x: pointX, y: waterLevel, z: nearLineAt(pointX, chosen.pondSeed) }, { strength: power, size: 1 + 4 * power, wallPower: power });
        wallSplash.launch(power, beat.index + 1);
      }
    }
    // White water is only as bright as the sky over it.
    const sky = waterUniforms.uHorizon.value;
    const light = clamp(0.36 + 0.95 * (sky.r * 0.3 + sky.g * 0.55 + sky.b * 0.15) + 0.25 * state.flash, 0.36, 1);
    // And it has a little of the water's own colour.
    const water = waterUniforms.uShallow.value;
    foamTint.copy(water).multiplyScalar(1 / Math.max(water.r, water.g, water.b, 0.001));
    litFoam.copy(whiteColour).lerp(foamTint, 0.3).multiply(waterUniforms.uFoam.value).multiplyScalar(light);
    wallSplash.update({ deltaSeconds, colour: litFoam, waterColour: water, pixelAngle: state.pixelAngle });
  }

  // A tall wave throws spray up as it crashes, here and there along the
  // beach. Calm water's little waves throw none.
  function throwSpray(size) {
    const sprayCount = Math.min(SPRAY_MOST, Math.round((size - 1) * 1.3));
    for (let index = 0; index < sprayCount; index += 1) {
      const sprayX = viewerX() + (Math.random() * 2 - 1) * SPRAY_HALF_WIDTH;
      const sprayZ = nearLineAt(sprayX, state.look.pondSeed) - 0.15;
      splash({ x: sprayX, y: waterLevel, z: sprayZ }, "wave-crash", { sizeScale: 0.7 + size * 0.25 });
    }
  }

  /* Per frame. */

  // Moves the water on by `deltaSeconds` (frozen waves under reduced motion)
  // and ages rings and splashes. The waves keep a clock of their own, which
  // runs faster in bad weather, so they come more often without ever jumping.
  function update(timeSeconds, deltaSeconds) {
    if (state.isDisposed) {
      return;
    }
    let delta = deltaSeconds;
    if (typeof delta !== "number" || delta < 0) {
      delta = 0;
    }
    state.elapsed = state.elapsed + delta;
    if (state.isReduced) {
      state.waveTime = 0;
    } else {
      state.waveTime = state.waveTime + delta * state.waveSpeed;
    }
    surfaceUniforms.uWaterTime.value = state.waveTime;
    surfaceUniforms.uWaterLevel.value = waterLevel;
    readFog();
    applyWeather();
    listenForWaves();
    moveWallWaves(delta);
    writeRipples();
    drawSplashes();
  }

  // Ends every splash now (the tab was hidden).
  function settle() {
    for (const record of splashes) {
      record.isActive = false;
    }
    for (const crown of crowns) {
      crown.visible = false;
    }
    drops.count = 0;
    wallSplash.settle();
  }

  // Swaps the mesh and shader for another quality.
  function setQuality(tier) {
    if (QUALITY_TIERS[tier] === undefined || tier === quality) {
      return;
    }
    quality = tier;
    const oldGeometry = waterMesh.geometry;
    waterMesh.geometry = makeWaterGeometry(quality);
    oldGeometry.dispose();
    for (const material of waterMesh.material) {
      material.defines = definesFor(quality);
      material.needsUpdate = true;
    }
    wallSplash.setQuality(quality);
  }

  setPondLook({ pondId });
  update(0, 0);

  return {
    group,
    mesh: waterMesh,
    update,
    splash,
    ripple: addRipple,
    // How hard the surface is stippled by rain, 0 dry to 1 a downpour.
    setRainLevel(level) {
      let rainLevel = Number(level);
      if (!Number.isFinite(rainLevel)) {
        rainLevel = 0;
      }
      state.rainLevel = clamp(rainLevel, 0, 1);
    },
    // The weather as drawn, eased by the caller: wetness 0 dry to 1 a storm
    // (uwuStack's wet: light rain is 0.6), storm 0 to 1 (worked out from
    // wetness when left out), gust 0 to 1, flash 0 to 1.4 (flashOf) and
    // flashNear 0 far to 1 close.
    setWeather(weather) {
      if (weather === undefined || weather === null) {
        return;
      }
      if (typeof weather.wetness === "number") {
        state.wetness = weather.wetness;
      }
      if (typeof weather.storm === "number") {
        state.storm = weather.storm;
      }
      if (typeof weather.gust === "number") {
        state.gust = weather.gust;
      }
      if (typeof weather.flash === "number") {
        state.flash = weather.flash;
      }
      if (typeof weather.flashNear === "number") {
        state.flashNear = weather.flashNear;
      }
      applyWeather();
    },
    setPondLook,
    // Lets everything in `scenery` that rides the waves at a wall (the mirrors of
    // scene-mirror.js) ride the very ones drawn here.
    lendWallWaves(scenery) {
      scenery.traverse(function lend(object) {
        if (object.material === undefined || object.material.uniforms === undefined || object.material.uniforms.uWaterWallWaves === undefined) {
          return;
        }
        Object.assign(object.material.uniforms, wallWaveUniforms);
      });
    },
    // The wind in metres a second, for the water thrown up by a wall.
    setWind(windX, windZ) {
      wallSplash.setWind(windX, windZ);
    },
    // A place on the water, { x, z }, that a wall's splash mustn't hide, or null.
    setWatched(spot) {
      wallSplash.setWatched(spot);
    },
    // Dark shapes of fish under the surface: up to FISH_SHADOW_SLOTS
    // { x, z, size (half width in metres), angle (radians round y) }, and
    // how dark they are (0 to 1).
    setFishShadows(list, opacity) {
      let count = 0;
      if (Array.isArray(list)) {
        count = Math.min(list.length, FISH_SHADOW_SLOTS);
      }
      for (let index = 0; index < count; index += 1) {
        const fish = list[index];
        fishShadowRows[index * 4] = fish.x;
        fishShadowRows[index * 4 + 1] = fish.z;
        fishShadowRows[index * 4 + 2] = Math.max(fish.size, 0.01);
        fishShadowRows[index * 4 + 3] = fish.angle;
      }
      waterUniforms.uFishShadowCount.value = count;
      if (typeof opacity === "number") {
        waterUniforms.uFishShadowOpacity.value = clamp(opacity, 0, 1);
      }
    },
    setQuality,
    // Tells the water how big a pixel is, so far drops never shrink below one.
    setView(view) {
      if (view === undefined || view === null) {
        return;
      }
      if (typeof view.fovDegrees === "number" && typeof view.pixelHeight === "number" && view.pixelHeight > 0) {
        state.pixelAngle = (2 * Math.tan((view.fovDegrees * Math.PI) / 360)) / view.pixelHeight;
      }
    },
    // Reduced motion: still waves, still rings, no crowns or drops.
    setReducedMotion(flag) {
      state.isReduced = flag === true;
      if (state.isReduced) {
        settle();
      }
    },
    heightAt,
    // The surface GLSL (waterSwell(point, time, out normal) returning the
    // displacement, waterShoreDistance(point)) and its uniforms: the same
    // objects the water uses, so a shader that merges them sees exactly the
    // waves drawn. uWaterTime is the wave clock, uWaterLevel the still level.
    getSurfaceShader() {
      return { glsl: SURFACE_GLSL, uniforms: surfaceUniforms };
    },
    emitEvent,
    settle,
    // Counts for tests and a stats readout.
    getStats() {
      let ripplesAlive = 0;
      for (const ripple of ripples) {
        if (state.elapsed - ripple.startedAt < RIPPLE_SECONDS && ripple.strength > 0) {
          ripplesAlive = ripplesAlive + 1;
        }
      }
      let splashesAlive = 0;
      for (const record of splashes) {
        if (record.isActive) {
          splashesAlive = splashesAlive + 1;
        }
      }
      return { quality, ripplesAlive, splashesAlive, drops: drops.count, rainLevel: state.rainLevel, wetness: state.wetness, wall: wallSplash.getStats() };
    },
    // Frees the water's geometries and materials and takes it out of the scene. Safe twice.
    dispose() {
      if (state.isDisposed) {
        return;
      }
      state.isDisposed = true;
      scene.remove(group);
      waterMesh.geometry.dispose();
      farMaterial.dispose();
      nearMaterial.dispose();
      crownGeometry.dispose();
      for (const crown of crowns) {
        crown.material.dispose();
      }
      drops.geometry.dispose();
      dropMaterial.dispose();
      drops.dispose();
      wallSplash.dispose();
    },
  };
}

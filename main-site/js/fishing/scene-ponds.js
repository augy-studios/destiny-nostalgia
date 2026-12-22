// Fishing: the three ponds as realistic 3D places.
//
// Every pond is built from code (no pictures are downloaded): a sky with
// drifting cloud (scene-sky.js), a low sun that casts soft shadows, thick
// coloured haze (exp² fog), one smooth textured ground with a wet, glossy
// shoreline (scene-terrain.js), swaying grass, reeds and card-built trees
// (scene-plants.js), smooth mossy rocks and each place's landmarks, from
// the game's real places: the Outskirts' church, ruined blocks and the
// Traveler; Nessus' Vex slabs, red trees, waterfall and ring gate; and the
// Throne World's layered cliffs, swamp trees and Hive cathedral. Textures
// are painted in textures.js. All sizes are in metres. The camera stands at
// about (0, 1.7, 0.2) looking toward -z; the bobber lands 8 to 12 m out.
//
// Water, splashes and water sounds adapted from uwuStack by Augy Studios
// (the sky, the wet look and the plant sway here follow its scene.js).
//
// The pond brings its own sun (a DirectionalLight) and sky light, and says
// how the renderer should draw it (pond.renderLook: tone mapping, exposure,
// shadows); scene.js applies that in loadPond. The weather calls
// pond.setWeatherLook() every frame (see buildPond).
//
// Only names from the vendored Three.js build are used (see
// main-site/vendor/three/README.md, the fishing build).

import { disposeObjectTree, seededRandom } from "./fish-models.js";
import { createTextureKit } from "./textures.js";
import { makeSky } from "./scene-sky.js";
import { WATER_LEVEL, fractalNoise, makeMesaGeometry, makeRockGeometry, makeStoneMaterial, makeTerrain, smoothStep } from "./scene-terrain.js";
import {
  joinGeometries, shadeByHeight, makeSwayUniforms, placeMany, makeTuftGeometry, makeReedGeometry, makeGrassMaterial,
  taperedTube, makeCardSpruce, makeBroadleafTree, makeUmbrellaTree, makeGnarledTree, makeHangingCards, makeCrossedQuads, makeCardMaterial,
} from "./scene-plants.js";

export { WATER_LEVEL };
const RIPPLE_SLOTS = 10;

/* ------------------------------------------------------------------ */
/* Pond settings                                                        */
/* ------------------------------------------------------------------ */

// Per pond: light, sky, haze, ground palette and the old water's colours
// (makeWater, kept until the new water takes over). sunDirection points
// toward the sun. fogDensity is for exp² fog; fogNear/fogFar only feed
// the old water's linear fog. rain* colours are the overcast look.
const POND_SETTINGS = {
  edz: {
    seed: 11,
    toneMapping: "aces", exposure: 1.1,
    sunDirection: [-0.45, 0.55, -0.70], sunColour: "#ffe8c8", sunIntensity: 2.4,
    hemisphereSky: "#c9d6df", hemisphereGround: "#4a5238", hemisphereIntensity: 1.25,
    zenith: "#5f86ab", horizon: "#c2d3df", hazeColour: "#b7c9d6", hazeFalloff: 9.0,
    glowColour: "#fff0d8", glowStrength: 0.45, sunDisc: 0.0,
    cloudLit: "#f4f6f8", cloudShade: "#8e9eac", cumulus: 0.8, cirrus: 0.3, cloudCoverage: 0.5,
    fogColour: "#b3c4d0", fogDensity: 0.0105, landmarkHaze: 0.5,
    rainCloudLit: "#8f949d", rainCloudShade: "#4d525e", rainFog: "#8f9aa3",
    grassLow: "#26331d", grassHigh: "#66733f", grassDry: "#9a8f62",
    dirtLow: "#3b3226", dirtHigh: "#6b5c48", mudLow: "#2a241c", mudHigh: "#4a4034",
    rockLow: "#5f625b", rockHigh: "#a3a49a", moss: "#4f6a36", litter: ["#6b5434", "#7d6a3e", "#4f4229"],
    dirtAmount: 0.25, pondDepth: 2.6, hillHeight: 9, bumpHeight: 0.18,
    tuftBase: "#2a3820", tuftTip: "#8a9256", reedBase: "#3f4a26", reedTip: "#9a9a56", reedHead: "#5a3a22",
    shoreColour: "#26332a",
    waterDeep: "#243d3b", waterShallow: "#3f5e56", waterSky: "#9fb3bd", waterGlow: "#000000", waterSheen: "#4d6b63",
    sheenAmount: 0.0, glowAmount: 0.0, fogNear: 20, fogFar: 140,
  },
  nessus: {
    seed: 23,
    toneMapping: "neutral", exposure: 1.0,
    sunDirection: [0.35, 0.6, -0.72], sunColour: "#e8fff4", sunIntensity: 2.0,
    hemisphereSky: "#9ff0d4", hemisphereGround: "#5a3a2a", hemisphereIntensity: 1.35,
    zenith: "#1fc794", horizon: "#b0f0d6", hazeColour: "#8fe3c4", hazeFalloff: 6.0,
    glowColour: "#f0fff8", glowStrength: 0.55, sunDisc: 0.0,
    cloudLit: "#eafff6", cloudShade: "#6fc7a6", cumulus: 0.7, cirrus: 0.1, cloudCoverage: 0.45,
    fogColour: "#7fd8b6", fogDensity: 0.0125, landmarkHaze: 0.5,
    rainCloudLit: "#6e8f86", rainCloudShade: "#34514a", rainFog: "#5f9c8a",
    grassLow: "#3a0c12", grassHigh: "#9c2c30", grassDry: "#c8643a",
    dirtLow: "#5a4636", dirtHigh: "#8f7a62", mudLow: "#3a3228", mudHigh: "#5d5040",
    rockLow: "#8c9a90", rockHigh: "#d4dbd2", moss: "#a84a2c", litter: ["#d9703a", "#b8452c", "#e08a3a"],
    dirtAmount: 0.15, pondDepth: 3.2, hillHeight: 4, bumpHeight: 0.12,
    tuftBase: "#3a0c10", tuftTip: "#c8462c", reedBase: "#6f9a86", reedTip: "#c8462c", reedHead: "#c8462c",
    foliage: ["#c8462c", "#e0703a", "#8a2a22", "#d9703a"],
    shoreColour: "#3f6e62",
    waterDeep: "#4f9c8a", waterShallow: "#8ccbbb", waterSky: "#bff0de", waterGlow: "#7fe8c8", waterSheen: "#e4fff6",
    sheenAmount: 0.18, glowAmount: 0.35, fogNear: 15, fogFar: 110,
  },
  "throne-world": {
    seed: 37,
    toneMapping: "aces", exposure: 1.15,
    sunDirection: [-0.62, 0.14, -0.77], sunColour: "#f0b050", sunIntensity: 3.0,
    hemisphereSky: "#a6c99a", hemisphereGround: "#3a3a26", hemisphereIntensity: 1.3,
    zenith: "#3c5236", horizon: "#a2c294", hazeColour: "#94b783", hazeFalloff: 5.0,
    glowColour: "#e8a640", glowStrength: 1.1, sunDisc: 0.6,
    cloudLit: "#c9d9a8", cloudShade: "#4c5e3e", cumulus: 0.55, cirrus: 0.5, cloudCoverage: 0.55,
    fogColour: "#8fb07c", fogDensity: 0.0175, landmarkHaze: 0.5,
    rainCloudLit: "#5e6a52", rainCloudShade: "#262e22", rainFog: "#5f7556",
    grassLow: "#2f3a14", grassHigh: "#a8a23a", grassDry: "#6f6a2a",
    dirtLow: "#3a3420", dirtHigh: "#6a5e3a", mudLow: "#22221a", mudHigh: "#40402a",
    rockLow: "#2f2e24", rockHigh: "#6a6650", moss: "#8a9a2e",
    dirtAmount: 0.15, pondDepth: 2.0, hillHeight: 6, bumpHeight: 0.22,
    tuftBase: "#2a3012", tuftTip: "#b4ac44", reedBase: "#2f3618", reedTip: "#6f7a3a", reedHead: "#3a3020",
    shoreColour: "#141a10",
    waterDeep: "#1f2a1c", waterShallow: "#34411f", waterSky: "#9bd0a0", waterGlow: "#000000", waterSheen: "#7c8a2e",
    sheenAmount: 0.45, glowAmount: 0.0, fogNear: 10, fogFar: 90,
  },
};

// How many of something to make: `high` on high quality, `medium` and `low`
// on the others.
function countFor(quality, high, medium, low) {
  if (quality === "low") {
    return low;
  }
  if (quality === "medium") {
    return medium;
  }
  return high;
}

// A pond's settings, with the pond-id fallback to the first pond.
function settingsFor(pondId) {
  const found = POND_SETTINGS[pondId];
  if (found === undefined) {
    return POND_SETTINGS.edz;
  }
  return found;
}

// True inside the play lane (where the bobber lands, bites and the fish
// jumps) and the view toward it: nothing tall may stand here.
function isInPlayLane(pointX, pointZ) {
  return Math.abs(pointX) < 5.5 && pointZ < -1.2 && pointZ > -16;
}

// True on the strip where the landed fish lies and the rod sweeps (only
// short things here).
function isInFishStrip(pointX, pointZ) {
  return Math.abs(pointX) < 1.7 && pointZ > -2.6;
}

/* ------------------------------------------------------------------ */
/* Haze for far landmarks                                               */
/* ------------------------------------------------------------------ */

// Far landmarks fade into the haze but never vanish: the scene's exp² fog
// is capped at `hazeUniform` (0 to 1) for this material, so they stay as
// pale silhouettes, as in the game's own vistas. Wraps any onBeforeCompile
// the material already has.
function capFog(material, hazeUniform) {
  const earlier = material.onBeforeCompile;
  let earlierKey = "plain";
  if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) {
    earlierKey = material.customProgramCacheKey();
  }
  material.onBeforeCompile = function addHazeCap(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.landmarkHaze = hazeUniform;
    shader.fragmentShader = "uniform float landmarkHaze;\n" + shader.fragmentShader.replace(
      "#include <fog_fragment>",
      [
        "#ifdef USE_FOG",
        "  #ifdef FOG_EXP2",
        "    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);",
        "  #else",
        "    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);",
        "  #endif",
        "  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(fogFactor, landmarkHaze));",
        "#endif",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-haze-" + earlierKey;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* The old water (kept until scene-water.js takes over)                 */
/* ------------------------------------------------------------------ */

// The water: a wavy plane with a depth colour, a sky-tinted sheen, sun glitter,
// optional glow and moss sheen, up to RIPPLE_SLOTS ripple rings and its own fog.
function makeWater(THREE, settings, quality, fogSettings) {
  const rippleCentres = [];
  const rippleAges = [];
  const rippleStrengths = [];
  for (let index = 0; index < RIPPLE_SLOTS; index += 1) {
    rippleCentres.push(new THREE.Vector2(0, 0));
    rippleAges.push(99);
    rippleStrengths.push(0);
  }
  let waveHeight = 0.035;
  if (quality === "low") {
    waveHeight = 0;
  }
  const uniforms = {
    uTime: { value: 0 },
    uWave: { value: waveHeight },
    uDeep: { value: new THREE.Color(settings.waterDeep) },
    uShallow: { value: new THREE.Color(settings.waterShallow) },
    uSky: { value: new THREE.Color(settings.waterSky) },
    uGlow: { value: new THREE.Color(settings.waterGlow) },
    uGlowAmount: { value: settings.glowAmount },
    uSheen: { value: new THREE.Color(settings.waterSheen) },
    uSheenAmount: { value: settings.sheenAmount },
    uSunDirection: { value: new THREE.Vector3(settings.sunPosition[0], settings.sunPosition[1], settings.sunPosition[2]).normalize() },
    uSunColour: { value: new THREE.Color(settings.sunColour) },
    uFogColour: { value: fogSettings.color.clone() },
    uFogNear: { value: fogSettings.near },
    uFogFar: { value: fogSettings.far },
    uRippleCentre: { value: rippleCentres },
    uRippleAge: { value: rippleAges },
    uRippleStrength: { value: rippleStrengths },
  };
  const vertexShader = [
    "uniform float uTime; uniform float uWave;",
    "varying vec3 vWorld; varying vec3 vNormal;",
    "void main() {",
    "  vec3 base = (modelMatrix * vec4(position, 1.0)).xyz;",
    "  float scale = 1.0 - smoothstep(30.0, 70.0, length(base.xz));",
    "  float height = (sin(base.x * 0.55 + uTime * 0.8) + sin(base.z * 0.7 + uTime * 0.6) * 0.8 + sin((base.x + base.z) * 1.3 + uTime * 1.3) * 0.35) * uWave * scale;",
    "  float slopeX = (cos(base.x * 0.55 + uTime * 0.8) * 0.55 + cos((base.x + base.z) * 1.3 + uTime * 1.3) * 0.45) * uWave * scale;",
    "  float slopeZ = (cos(base.z * 0.7 + uTime * 0.6) * 0.56 + cos((base.x + base.z) * 1.3 + uTime * 1.3) * 0.45) * uWave * scale;",
    "  vNormal = normalize(vec3(-slopeX, 1.0, -slopeZ));",
    "  base.y += height;",
    "  vWorld = base;",
    "  gl_Position = projectionMatrix * viewMatrix * vec4(base, 1.0);",
    "}",
  ].join("\n");
  const fragmentShader = [
    "uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uGlow; uniform float uGlowAmount;",
    "uniform vec3 uSheen; uniform float uSheenAmount; uniform vec3 uSunDirection; uniform vec3 uSunColour;",
    "uniform vec3 uFogColour; uniform float uFogNear; uniform float uFogFar;",
    "uniform vec2 uRippleCentre[" + RIPPLE_SLOTS + "]; uniform float uRippleAge[" + RIPPLE_SLOTS + "]; uniform float uRippleStrength[" + RIPPLE_SLOTS + "];",
    "varying vec3 vWorld; varying vec3 vNormal;",
    "float hash(vec2 point) { return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453); }",
    "float noise(vec2 point) { vec2 cell = floor(point); vec2 blend = fract(point); blend = blend * blend * (3.0 - 2.0 * blend); return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x), blend.y); }",
    "void main() {",
    "  vec3 viewDirection = normalize(cameraPosition - vWorld);",
    "  vec3 normal = normalize(vNormal);",
    "  float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.0);",
    "  float distanceFromCamera = length(vWorld - cameraPosition);",
    "  vec3 colour = mix(uShallow, uDeep, smoothstep(2.0, 26.0, distanceFromCamera));",
    "  colour = mix(colour, uSky, clamp(fresnel * 0.85 + 0.12, 0.0, 1.0));",
    "  float swirl = noise(vWorld.xz * 0.35 + vec2(uTime * 0.03, -uTime * 0.02)) * 0.6 + noise(vWorld.xz * 0.9 - vec2(uTime * 0.05, uTime * 0.03)) * 0.4;",
    "  colour += uGlow * uGlowAmount * (0.4 + swirl * 0.6) * 0.5;",
    "  colour = mix(colour, uSheen, smoothstep(0.52, 0.85, swirl) * uSheenAmount);",
    "  vec3 halfVector = normalize(viewDirection + uSunDirection);",
    "  float glitter = pow(max(dot(normal, halfVector), 0.0), 140.0) * (0.5 + noise(vWorld.xz * 3.0 + uTime) * 0.8);",
    "  colour += uSunColour * glitter * 0.9;",
    "  for (int slot = 0; slot < " + RIPPLE_SLOTS + "; slot++) {",
    "    float strength = uRippleStrength[slot];",
    "    if (strength > 0.0) {",
    "      float age = uRippleAge[slot];",
    "      float gap = length(vWorld.xz - uRippleCentre[slot]);",
    "      float radius = age * 1.5 + 0.08;",
    "      float ring = exp(-pow((gap - radius) * 7.0, 2.0)) + 0.55 * exp(-pow((gap - radius * 0.62) * 9.0, 2.0));",
    "      float fade = clamp(1.0 - age / 2.8, 0.0, 1.0);",
    "      colour += vec3(0.9, 1.0, 1.0) * ring * strength * fade * 0.55;",
    "    }",
    "  }",
    "  float fogAmount = smoothstep(uFogNear, uFogFar, distanceFromCamera);",
    "  colour = mix(colour, uFogColour, fogAmount);",
    "  gl_FragColor = vec4(colour, 1.0);",
    "}",
  ].join("\n");
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
  let segmentsX = 64;
  let segmentsZ = 56;
  if (quality === "low") {
    segmentsX = 8;
    segmentsZ = 8;
  } else if (quality === "medium") {
    segmentsX = 48;
    segmentsZ = 40;
  }
  const geometry = new THREE.PlaneGeometry(300, 240, segmentsX, segmentsZ);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, WATER_LEVEL, -110);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/* ------------------------------------------------------------------ */
/* Shared dressing                                                      */
/* ------------------------------------------------------------------ */

// Picks up to `count` spots with `random`, in the box minimumX..maximumX
// by nearZ..farZ, that pass `isGood(x, z)` (gives up after many tries).
function pickSpots(random, count, box, isGood) {
  const spots = [];
  let tries = 0;
  while (spots.length < count && tries < count * 30) {
    tries = tries + 1;
    const pointX = box.minimumX + random() * (box.maximumX - box.minimumX);
    const pointZ = box.nearZ + random() * (box.farZ - box.nearZ);
    if (isGood(pointX, pointZ)) {
      spots.push({ x: pointX, z: pointZ });
    }
  }
  return spots;
}

// Grass tufts on the bank in front of the camera and along the shores.
// Close to the camera they are dense (they frame the bottom of the view);
// short ones only on the strip where the landed fish lies.
function addGrass(THREE, context) {
  const { group, settings, random, quality, terrain, sway } = context;
  const geometry = makeTuftGeometry(THREE, random, { bladeCount: 9, height: 1, width: 0.026, spread: 0.07, lean: 0.55, baseColour: settings.tuftBase, tipColour: settings.tuftTip });
  const material = makeGrassMaterial(THREE, sway, 0.12, "grass");
  const items = [];
  const nearCount = countFor(quality, 1500, 900, 450);
  const nearSpots = pickSpots(random, nearCount, { minimumX: -14, maximumX: 14, nearZ: -0.7, farZ: -4.5 }, function onBank(pointX, pointZ) {
    // Not on the beach, where the waves run up.
    return terrain.heightAt(pointX, pointZ) > WATER_LEVEL + 0.13;
  });
  for (const spot of nearSpots) {
    let size = 0.28 + random() * 0.3;
    if (isInFishStrip(spot.x, spot.z)) {
      size = 0.1 + random() * 0.08;
    } else if (Math.abs(spot.x) < 3.2) {
      // Low enough to see the waves come in over it.
      size = 0.14 + random() * 0.12;
    }
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.01, z: spot.z, sx: size * (0.8 + random() * 0.5), sy: size, sz: size * (0.8 + random() * 0.5), rotation: random() * 6.3, colour: shadeColour(THREE, 0.75 + random() * 0.35) });
  }
  const farCount = countFor(quality, 1000, 280, 160);
  const farSpots = pickSpots(random, farCount, { minimumX: -48, maximumX: 48, nearZ: -2, farZ: -62 }, function nearShore(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    if (distance < 0.7 || distance > 14) {
      return false;
    }
    // The bank straight ahead has its own low tufts.
    if (Math.abs(pointX) < 3.2 && pointZ > -5) {
      return false;
    }
    return random() < 1.2 - distance / 12;
  });
  for (const spot of farSpots) {
    const size = 0.4 + random() * 0.45;
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.02, z: spot.z, sx: size, sy: size * (0.8 + random() * 0.5), sz: size, rotation: random() * 6.3, colour: shadeColour(THREE, 0.7 + random() * 0.4) });
  }
  const mesh = placeMany(THREE, group, geometry, material, items);
  mesh.receiveShadow = true;
  return mesh;
}

// A grey of `value` (for per-instance shading), as a THREE.Color.
function shadeColour(THREE, value) {
  return new THREE.Color(value, value, value);
}

// Reeds and cattails where the ground dips under the water's edge, kept
// out of the play lane and the view toward it.
function addReeds(THREE, context, counts, hasHeads) {
  const { group, settings, random, quality, terrain, sway } = context;
  // Fewer blades a clump below high: the reeds were the biggest cost on
  // phones (over a hundred triangles, hundreds of times).
  let bladeCount = 11;
  if (quality !== "high") {
    bladeCount = 7;
  }
  const geometry = makeReedGeometry(THREE, random, { bladeCount, height: 1.3, width: 0.03, baseColour: settings.reedBase, tipColour: settings.reedTip, headColour: settings.reedHead, hasHeads });
  const material = makeGrassMaterial(THREE, sway, 0.07, "reeds");
  const spots = pickSpots(random, countFor(quality, counts[0], counts[1], counts[2]), { minimumX: -46, maximumX: 46, nearZ: -1.5, farZ: -50 }, function atEdge(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    if (distance < -1.1 || distance > 0.5) {
      return false;
    }
    if (isInPlayLane(pointX, pointZ) || Math.abs(pointX) < 3.5) {
      return false;
    }
    // By the beach the water is clear enough to see their roots, so there
    // they keep to its edge.
    if (distance < -0.25 && Math.abs(pointX) < 15 && pointZ > -9) {
      return false;
    }
    // Clumps: more where broad noise is high.
    return fractalNoise(pointX * 0.15, pointZ * 0.15, settings.seed + 3, 2) > 0.42;
  });
  const items = [];
  for (const spot of spots) {
    const size = 0.7 + random() * 0.55;
    items.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.05, z: spot.z, scale: size, rotation: random() * 6.3, colour: shadeColour(THREE, 0.75 + random() * 0.35) });
  }
  const mesh = placeMany(THREE, group, geometry, material, items);
  mesh.receiveShadow = true;
  return mesh;
}

// Rocks: half-sunk ones in the water off to the sides, boulders on the
// shores and pebbles on the bank, all in the world-mapped mossy stone.
function addRocks(THREE, context, counts) {
  const { group, settings, random, quality, terrain, stone } = context;
  let detail = 3;
  if (quality !== "high") {
    detail = 2;
  }
  const boulder = makeRockGeometry(THREE, settings.seed, detail, 0.72);
  const pebble = makeRockGeometry(THREE, settings.seed + 9, 1, 0.55);
  const boulders = [];
  const waterSpots = pickSpots(random, counts.water, { minimumX: -34, maximumX: 34, nearZ: -4, farZ: -40 }, function inWater(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    return distance < -0.5 && distance > -7 && Math.abs(pointX) > 7 && !isInPlayLane(pointX, pointZ);
  });
  for (const spot of waterSpots) {
    const size = 0.5 + random() * 1.1;
    boulders.push({ x: spot.x, y: WATER_LEVEL - size * 0.35, z: spot.z, sx: size * (1 + random() * 0.5), sy: size, sz: size * (0.9 + random() * 0.5), rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.3, tiltZ: (random() - 0.5) * 0.3 });
  }
  const shoreSpots = pickSpots(random, counts.shore, { minimumX: -44, maximumX: 44, nearZ: -2.5, farZ: -55 }, function onShore(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    return distance > -0.4 && distance < 9 && !isInPlayLane(pointX, pointZ) && Math.abs(pointX) > 4;
  });
  for (const spot of shoreSpots) {
    const size = 0.35 + random() * random() * 1.6;
    const ground = terrain.heightAt(spot.x, spot.z);
    boulders.push({ x: spot.x, y: ground - size * 0.25, z: spot.z, sx: size * (1 + random() * 0.6), sy: size * (0.7 + random() * 0.5), sz: size * (0.9 + random() * 0.5), rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.4, tiltZ: (random() - 0.5) * 0.4 });
    terrain.darkenAround(spot.x, spot.z, size * 1.3, 0.45);
  }
  const bankSpots = pickSpots(random, counts.bank, { minimumX: -10, maximumX: 10, nearZ: -1.2, farZ: -3 }, function onBank(pointX, pointZ) {
    return Math.abs(pointX) > 2.8;
  });
  for (const spot of bankSpots) {
    const size = 0.2 + random() * 0.25;
    boulders.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - size * 0.3, z: spot.z, sx: size * 1.3, sy: size, sz: size * 1.1, rotation: random() * 6.3 });
    terrain.darkenAround(spot.x, spot.z, size * 1.4, 0.4);
  }
  const boulderMesh = placeMany(THREE, group, boulder, stone.material, boulders);
  boulderMesh.castShadow = true;
  boulderMesh.receiveShadow = true;
  const pebbles = [];
  const pebbleSpots = pickSpots(random, counts.pebbles, { minimumX: -9, maximumX: 9, nearZ: -1.4, farZ: -4.4 }, function nearWater(pointX, pointZ) {
    return !isInFishStrip(pointX, pointZ) || random() < 0.3;
  });
  for (const spot of pebbleSpots) {
    const size = 0.04 + random() * random() * 0.14;
    pebbles.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - size * 0.2, z: spot.z, sx: size * (1 + random() * 0.6), sy: size, sz: size * (1 + random() * 0.5), rotation: random() * 6.3 });
  }
  // Pebbles get only a trace of moss (on stones this small it reads as green blobs).
  const pebbleStone = makeStoneMaterial(THREE, { map: context.textures.rock, mossMap: context.textures.moss, mossAmount: 0.15, mossStart: 0.8, scale: 0.9, strata: 0, wetBand: 1, colour: "#d8d4cc", roughness: 0.8, isLow: quality === "low" }, context.wetness);
  const pebbleMesh = placeMany(THREE, group, pebble, pebbleStone.material, pebbles);
  pebbleMesh.receiveShadow = true;
}

// Mist planes: soft drifting haze over the water (tint, height, opacity,
// near and far z). Returns the list the update loop drifts.
function addMist(THREE, context, layers) {
  const { group, kit } = context;
  const texture = kit.mist(context.settings.seed);
  const list = [];
  for (const layer of layers) {
    const material = new THREE.MeshBasicMaterial({ map: texture.clone(), color: layer.colour, transparent: true, opacity: layer.opacity, depthWrite: false, fog: false, vertexColors: true });
    material.map.repeat.set(3, 3);
    const depth = layer.nearZ - layer.farZ;
    const plane = new THREE.Mesh(fadedMistGeometry(THREE, layer.width, depth), material);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, layer.height, (layer.nearZ + layer.farZ) / 2);
    plane.renderOrder = 2;
    group.add(plane);
    list.push({ plane, speed: layer.speed, opacity: layer.opacity });
  }
  return list;
}

// A flat plane for a mist layer whose edges fade out (alpha in the vertex
// colours, 0 round the rim and 1 inside), so the haze never ends in a hard
// line across the water.
function fadedMistGeometry(THREE, width, depth) {
  const geometry = new THREE.PlaneGeometry(width, depth, 4, 4);
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 4);
  for (let index = 0; index < positions.count; index += 1) {
    const across = Math.abs(positions.getX(index)) / (width / 2);
    const along = Math.abs(positions.getY(index)) / (depth / 2);
    let alpha = 1;
    if (across > 0.99 || along > 0.99) {
      alpha = 0;
    }
    colours[index * 4] = 1;
    colours[index * 4 + 1] = 1;
    colours[index * 4 + 2] = 1;
    colours[index * 4 + 3] = alpha;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
  return geometry;
}

// Distant ridges: three wide strips with tree-serrated tops, each paler
// with distance (the haze is capped so they stay as silhouettes).
function addRidges(THREE, context, colourHex, rows) {
  const { group, settings, hazeUniforms } = context;
  for (let row = 0; row < rows.length; row += 1) {
    const ridge = rows[row];
    const columns = 160;
    const positions = [];
    const indices = [];
    for (let column = 0; column <= columns; column += 1) {
      const pointX = -ridge.width / 2 + (column / columns) * ridge.width;
      const broad = fractalNoise(pointX * 0.012 + row * 10, row * 3.1, settings.seed + 50 + row, 4);
      const trees = ridge.treeLine * Math.abs(Math.sin(pointX * 1.7)) * fractalNoise(pointX * 0.3, row, settings.seed + 60, 2);
      const top = ridge.baseHeight + broad * ridge.amplitude + trees;
      positions.push(pointX, -2, 0, pointX, top, 0);
      if (column < columns) {
        const first = column * 2;
        indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ color: colourHex, emissive: colourHex, emissiveIntensity: 0.25 });
    const haze = { value: ridge.haze };
    hazeUniforms.push({ uniform: haze, base: ridge.haze });
    capFog(material, haze);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(ridge.x, ridge.y, ridge.z);
    mesh.renderOrder = -5;
    group.add(mesh);
  }
}

// A landmark material: standard, with the haze cap (`haze` 0 to 1).
function landmarkMaterial(THREE, context, options, haze) {
  const material = new THREE.MeshStandardMaterial(options);
  const uniform = { value: haze };
  context.hazeUniforms.push({ uniform, base: haze });
  return capFog(material, uniform);
}

/* ------------------------------------------------------------------ */
/* The Outskirts (EDZ)                                                  */
/* ------------------------------------------------------------------ */

// Card spruces near and mid distance, far ones as crossed-quad
// silhouettes, and a few birches.
function addEdzForest(THREE, context) {
  const { group, random, quality, terrain, kit, sway } = context;
  let whorls = 12;
  let branches = 5;
  if (quality === "low") {
    whorls = 8;
    branches = 4;
  }
  const spruce = makeCardSpruce(THREE, random, { whorls, branchesPerWhorl: branches, barkColour: "#3e3226" });
  const needleTexture = kit.needleCard(["#17261a", "#4a6338"], 5);
  const crownMaterial = makeCardMaterial(THREE, needleTexture, sway, 0.006, "spruce");
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.95 });
  const trees = [];
  const nearSpots = pickSpots(random, countFor(quality, 80, 42, 28), { minimumX: -70, maximumX: 70, nearZ: -3, farZ: -58 }, function onLand(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    return distance > 1.2 && !isInPlayLane(pointX, pointZ) && (Math.abs(pointX) > 8 || pointZ < -46);
  });
  for (const spot of nearSpots) {
    const height = 0.6 + random() * 1.0;
    trees.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.1, z: spot.z, sx: height * (0.85 + random() * 0.3), sy: height, sz: height * (0.85 + random() * 0.3), rotation: random() * 6.3, colour: new THREE.Color().setRGB(0.8 + random() * 0.3, 0.85 + random() * 0.3, 0.8 + random() * 0.25) });
    terrain.darkenAround(spot.x, spot.z, 2.2 * height, 0.5);
  }
  const crowns = placeMany(THREE, group, spruce.crown, crownMaterial, trees);
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  const trunks = placeMany(THREE, group, spruce.trunk, trunkMaterial, trees);
  trunks.castShadow = true;
  // Far: silhouettes, always in the haze.
  const silhouette = kit.spruceSilhouette(["#1a2a1e", "#3c5038"], 9);
  const farMaterial = new THREE.MeshLambertMaterial({ map: silhouette, alphaTest: 0.5, side: THREE.DoubleSide });
  const farTrees = [];
  const farSpots = pickSpots(random, countFor(quality, 420, 260, 160), { minimumX: -150, maximumX: 150, nearZ: -40, farZ: -125 }, function farLand(pointX, pointZ) {
    return terrain.shoreDistance(pointX, pointZ) > 2;
  });
  for (const spot of farSpots) {
    const height = 9 + random() * 9;
    farTrees.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.3, z: spot.z, sx: height * 0.42, sy: height, sz: height * 0.42, rotation: random() * 6.3, colour: shadeColour(THREE, 0.8 + random() * 0.35) });
  }
  placeMany(THREE, group, makeCrossedQuads(THREE, 1, 1), farMaterial, farTrees);
  // A few birches among the spruces.
  const birch = makeBroadleafTree(THREE, random, { height: 9, trunkRadius: 0.2, branches: 4, spread: 2.2, rise: 0.5, cardsPerClump: 9, cardSize: 1.8, clumpWidth: 2.2, clumpHeight: 1.6, cardTilt: 1.2, barkColour: "#cfccc0", barkTopColour: "#e4e2d8" });
  const birchCrownMaterial = makeCardMaterial(THREE, kit.foliageCard(["#5b6e3a", "#7b8a4a", "#4a5a30"], 13), sway, 0.012, "birch");
  const birchTrunkMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.8 });
  const birches = [];
  const birchSpots = pickSpots(random, countFor(quality, 9, 6, 3), { minimumX: -55, maximumX: 55, nearZ: -5, farZ: -50 }, function onLand(pointX, pointZ) {
    return terrain.shoreDistance(pointX, pointZ) > 2 && Math.abs(pointX) > 10;
  });
  for (const spot of birchSpots) {
    const size = 0.8 + random() * 0.5;
    birches.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.1, z: spot.z, scale: size, rotation: random() * 6.3 });
  }
  const birchCrowns = placeMany(THREE, group, birch.crown, birchCrownMaterial, birches);
  birchCrowns.castShadow = true;
  placeMany(THREE, group, birch.trunk, birchTrunkMaterial, birches).castShadow = true;
}

// A pitched roof: a triangular prism `width` wide, `depth` long, `height`
// tall, standing on y 0.
function roofGeometry(THREE, width, depth, height) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

// Box uvs scaled to world metres / `metresPerTile`, so a facade texture
// tiles at a fixed size on any box.
function boxWithTiling(THREE, width, height, depth, metresPerTileX, metresPerTileY) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const uv = geometry.getAttribute("uv");
  const normal = geometry.getAttribute("normal");
  for (let index = 0; index < uv.count; index += 1) {
    let across = width;
    if (Math.abs(normal.getX(index)) > 0.5) {
      across = depth;
    }
    let tall = height;
    if (Math.abs(normal.getY(index)) > 0.5) {
      tall = depth;
    }
    uv.setXY(index, (uv.getX(index) * across) / metresPerTileX, (uv.getY(index) * tall) / metresPerTileY);
  }
  return geometry;
}

// The church on the hill: stone nave and tower with arched windows, a slate
// roof and spire, and the rusty antenna crown on top, as in the EDZ.
function addEdzChurch(THREE, context) {
  const { group, terrain, kit } = context;
  const baseY = terrain.heightAt(32, -78) - 0.4;
  const church = new THREE.Group();
  const front = kit.facade("church", 3);
  const stone = landmarkMaterial(THREE, context, { map: front, roughness: 0.92 }, context.settings.landmarkHaze);
  const slate = landmarkMaterial(THREE, context, { color: "#4c5258", roughness: 0.75 }, context.settings.landmarkHaze);
  const rust = landmarkMaterial(THREE, context, { color: "#8a3a26", roughness: 0.65, metalness: 0.35 }, context.settings.landmarkHaze);
  const tower = new THREE.Mesh(boxWithTiling(THREE, 5, 20, 5, 5, 20), stone);
  tower.position.y = 10;
  const nave = new THREE.Mesh(boxWithTiling(THREE, 9, 9, 16, 9, 18), stone);
  nave.position.set(-7.5, 4.5, -4);
  const naveRoof = new THREE.Mesh(roofGeometry(THREE, 10, 16.6, 6), slate);
  naveRoof.position.set(-7.5, 9, -4);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 12, 8), slate);
  spire.position.y = 26;
  church.add(tower, nave, naveRoof, spire);
  // The antenna crown: masts, crossbars and dishes.
  const parts = [];
  for (let mast = 0; mast < 7; mast += 1) {
    const angle = (mast / 7) * Math.PI * 2;
    const height = 6 + (mast % 3) * 2.5;
    const pole = new THREE.CylinderGeometry(0.08, 0.12, height, 5);
    pole.translate(Math.cos(angle) * 1.2, 32 + height / 2, Math.sin(angle) * 1.2);
    parts.push(pole);
  }
  for (const level of [34, 36.5, 38.5]) {
    const ring = new THREE.TorusGeometry(1.35, 0.07, 4, 14);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, level, 0);
    parts.push(ring);
  }
  const centre = new THREE.CylinderGeometry(0.15, 0.25, 14, 6);
  centre.translate(0, 38, 0);
  parts.push(centre);
  for (const dish of [[1.5, 35, 0.5], [-1.2, 37, -0.9]]) {
    const cup = new THREE.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 3);
    cup.rotateZ(Math.PI / 2);
    cup.translate(dish[0], dish[1], dish[2]);
    parts.push(cup);
  }
  for (const part of parts) {
    part.deleteAttribute("uv");
  }
  church.add(new THREE.Mesh(joinGeometries(THREE, parts), rust));
  church.position.set(32, baseY, -78);
  church.rotation.y = -0.35;
  church.traverse(function castShadows(object) {
    object.castShadow = true;
  });
  group.add(church);
}

// Ruined blocks and houses to the right, a rubble heap, and the red
// lattice pylon to the left.
function addEdzRuins(THREE, context) {
  const { group, terrain, kit, random, stone } = context;
  const haze = context.settings.landmarkHaze;
  const front = kit.facade("apartment", 7);
  const blocks = landmarkMaterial(THREE, context, { map: front, roughness: 0.9 }, haze);
  const roofs = landmarkMaterial(THREE, context, { color: "#6a4638", roughness: 0.9 }, haze);
  const spots = [[54, -66, 10, 14, 8, 0.2], [68, -74, 10, 12, 8, -0.15], [44, -92, 7, 5, 6, 0.4], [80, -86, 7, 5, 6, 0.6]];
  for (let index = 0; index < spots.length; index += 1) {
    const spot = spots[index];
    const ground = terrain.heightAt(spot[0], spot[1]) - 0.5;
    const building = new THREE.Group();
    const body = new THREE.Mesh(boxWithTiling(THREE, spot[2], spot[3], spot[4], 10, 14), blocks);
    body.position.y = spot[3] / 2;
    building.add(body);
    if (index < 2) {
      // A block missing a corner: a jagged stump beside it.
      const stump = new THREE.Mesh(boxWithTiling(THREE, 3.5, spot[3] * 0.55, spot[4] * 0.6, 10, 14), blocks);
      stump.position.set(spot[2] / 2 + 1.75, spot[3] * 0.275, -spot[4] * 0.2);
      building.add(stump);
    } else {
      const top = new THREE.Mesh(roofGeometry(THREE, spot[2] + 0.6, spot[4] + 0.6, 3), roofs);
      top.position.y = spot[3];
      top.rotation.y = Math.PI / 2;
      building.add(top);
    }
    building.position.set(spot[0], ground, spot[1]);
    building.rotation.y = spot[5];
    building.traverse(function castShadows(object) {
      object.castShadow = true;
    });
    group.add(building);
  }
  // Rubble at the foot of the first block.
  const rubble = [];
  for (let piece = 0; piece < 14; piece += 1) {
    const pointX = 52 + (random() - 0.5) * 9;
    const pointZ = -60 + (random() - 0.5) * 5;
    const size = 0.5 + random() * 1.3;
    rubble.push({ x: pointX, y: terrain.heightAt(pointX, pointZ) - size * 0.3, z: pointZ, sx: size * 1.4, sy: size * 0.8, sz: size, rotation: random() * 6.3 });
  }
  placeMany(THREE, group, makeRockGeometry(THREE, 77, 2, 0.6), stone.material, rubble);
  // The pylon: four legs and X bracing on every side, eight levels.
  const rust = landmarkMaterial(THREE, context, { color: "#8a4a2e", roughness: 0.7, metalness: 0.3 }, haze);
  const parts = [];
  const levels = 8;
  const height = 34;
  // Half the width at a height (the pylon narrows as it rises).
  function halfWidthAt(pointY) {
    return 3.2 - (pointY / height) * 2.4;
  }
  // A thin bar from one point to another.
  function bar(fromX, fromY, fromZ, toX, toY, toZ, thickness) {
    const length = Math.sqrt((toX - fromX) * (toX - fromX) + (toY - fromY) * (toY - fromY) + (toZ - fromZ) * (toZ - fromZ));
    const piece = new THREE.BoxGeometry(thickness, length, thickness);
    const direction = new THREE.Vector3(toX - fromX, toY - fromY, toZ - fromZ).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    piece.applyQuaternion(turn);
    piece.translate((fromX + toX) / 2, (fromY + toY) / 2, (fromZ + toZ) / 2);
    piece.deleteAttribute("uv");
    parts.push(piece);
  }
  for (const cornerX of [-1, 1]) {
    for (const cornerZ of [-1, 1]) {
      bar(cornerX * halfWidthAt(0), 0, cornerZ * halfWidthAt(0), cornerX * halfWidthAt(height), height, cornerZ * halfWidthAt(height), 0.35);
    }
  }
  for (let level = 0; level < levels; level += 1) {
    const lowY = (level / levels) * height;
    const highY = ((level + 1) / levels) * height;
    const low = halfWidthAt(lowY);
    const high = halfWidthAt(highY);
    for (const side of [-1, 1]) {
      bar(-low, lowY, side * low, high, highY, side * high, 0.14);
      bar(low, lowY, side * low, -high, highY, side * high, 0.14);
      bar(side * low, lowY, -low, side * high, highY, high, 0.14);
      bar(side * low, lowY, low, side * high, highY, -high, 0.14);
      bar(-high, highY, side * high, high, highY, side * high, 0.18);
      bar(side * high, highY, -high, side * high, highY, high, 0.18);
    }
  }
  bar(-3.5, 24, 0, 3.5, 24, 0, 0.25);
  bar(-2.6, 28, 0, 2.6, 28, 0, 0.22);
  const pylon = new THREE.Mesh(joinGeometries(THREE, parts), rust);
  pylon.position.set(-52, terrain.heightAt(-52, -92) - 0.3, -92);
  pylon.castShadow = true;
  group.add(pylon);
}

// The Traveler, huge and pale in the sky to the upper left, shaded by the
// sun, with a few broken shell strips arcing round it. Little glow and
// light haze, so the sun gives it a lit side and a shaded side; set right
// of the radio pylon so the pylon does not cut through it.
function addTraveler(THREE, context) {
  const { group } = context;
  const material = landmarkMaterial(THREE, context, { color: "#e9eef0", roughness: 0.6, emissive: "#cfd8dc", emissiveIntensity: 0.08 }, 0.25);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(46, 48, 32), material);
  sphere.position.set(-100, 78, -300);
  sphere.renderOrder = -9;
  group.add(sphere);
  const shellMaterial = landmarkMaterial(THREE, context, { color: "#9aa4aa", roughness: 0.55, emissive: "#6c767c", emissiveIntensity: 0.06, side: THREE.DoubleSide }, 0.3);
  const arcs = [[50, 1.2, 0.8, 0.3, -0.4], [53, 0.8, 0.6, 1.9, 0.5], [48.5, 1.4, 0.5, 3.6, 0.2], [55, 0.6, 0.9, 5.0, -0.7]];
  for (const arc of arcs) {
    const strip = new THREE.Mesh(new THREE.TorusGeometry(arc[0], arc[1], 6, 40, arc[2]), shellMaterial);
    strip.position.copy(sphere.position);
    strip.rotation.set(arc[4], arc[3] * 0.3, arc[3]);
    strip.renderOrder = -9;
    group.add(strip);
  }
}

// The Outskirts: forest lake, church, ruins, pylon, the Traveler.
function buildEdz(THREE, context) {
  addEdzForest(THREE, context);
  addEdzChurch(THREE, context);
  addEdzRuins(THREE, context);
  addTraveler(THREE, context);
  addRidges(THREE, context, "#3a5040", [
    { x: 0, y: 0, z: -135, width: 420, baseHeight: 4, amplitude: 14, treeLine: 2.2, haze: 0.5 },
    { x: 20, y: 0, z: -175, width: 480, baseHeight: 8, amplitude: 22, treeLine: 2.6, haze: 0.66 },
    { x: -30, y: 0, z: -230, width: 560, baseHeight: 14, amplitude: 30, treeLine: 3, haze: 0.8 },
  ]);
  addReeds(THREE, context, [560, 260, 170], true);
  addRocks(THREE, context, { water: 6, shore: countFor(context.quality, 22, 16, 10), bank: 6, pebbles: countFor(context.quality, 50, 35, 18) });
  context.extras.mist = addMist(THREE, context, [{ colour: "#d8e0e4", opacity: 0.12, height: 1.2, nearZ: -28, farZ: -64, width: 140, speed: 1 }]);
}

/* ------------------------------------------------------------------ */
/* Nessus (the Cistern)                                                 */
/* ------------------------------------------------------------------ */

// A box with rounded edges (a bevelled extrusion of a rounded rectangle),
// `width` x `height` x `depth`, centred on the origin.
function roundedBox(THREE, width, height, depth, radius) {
  const shape = new THREE.Shape();
  const halfWidth = width / 2 - radius;
  const halfDepth = depth / 2 - radius;
  shape.moveTo(-halfWidth, -halfDepth - radius);
  shape.lineTo(halfWidth, -halfDepth - radius);
  shape.quadraticCurveTo(halfWidth + radius, -halfDepth - radius, halfWidth + radius, -halfDepth);
  shape.lineTo(halfWidth + radius, halfDepth);
  shape.quadraticCurveTo(halfWidth + radius, halfDepth + radius, halfWidth, halfDepth + radius);
  shape.lineTo(-halfWidth, halfDepth + radius);
  shape.quadraticCurveTo(-halfWidth - radius, halfDepth + radius, -halfWidth - radius, halfDepth);
  shape.lineTo(-halfWidth - radius, -halfDepth);
  shape.quadraticCurveTo(-halfWidth - radius, -halfDepth - radius, -halfWidth, -halfDepth - radius);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height - 0.3, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2, curveSegments: 3 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -(height - 0.3) / 2, 0);
  geometry.deleteAttribute("uv");
  return geometry;
}

// The Vex slabs: stacked clusters round the shore and a few floating
// overhead, pale panelled stone with red moss on top and hanging down.
function addVexSlabs(THREE, context) {
  const { group, random, quality, terrain, kit, wetness } = context;
  const panels = kit.facade("vex", 21);
  const slabStone = makeStoneMaterial(THREE, { map: panels, mossMap: context.textures.moss, mossAmount: 1, mossStart: 0.55, scale: 0.09, strata: 0, wetBand: 1, colour: "#6f7874", roughness: 0.6, isLow: quality === "low" }, wetness);
  const standing = [];
  const hangPoints = [];
  const eggs = [];
  const clusters = [[-21, -21], [24, -27], [-34, -40], [36, -46], [-10, -50], [12, -55], [-44, -28], [46, -34]];
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const cluster of clusters) {
    let height = terrain.heightAt(cluster[0], cluster[1]) - 0.8;
    const levels = 2 + Math.floor(random() * 3);
    for (let level = 0; level < levels; level += 1) {
      const width = 7 + random() * 8 - level * 1.4;
      const depth = 6 + random() * 7 - level * 1.2;
      const thickness = 2.5 + random() * 3.2;
      const centreX = cluster[0] + (random() - 0.5) * 3;
      const centreZ = cluster[1] + (random() - 0.5) * 3;
      const angle = random() * 0.8;
      const slab = roundedBox(THREE, width, thickness, depth, 0.6);
      turn.setFromAxisAngle(up, angle);
      matrix.compose(new THREE.Vector3(centreX, height + thickness / 2, centreZ), turn, new THREE.Vector3(1, 1, 1));
      slab.applyMatrix4(matrix);
      standing.push(slab);
      // Moss strands along the top edges.
      const strands = countFor(quality, 9, 6, 3);
      for (let strand = 0; strand < strands; strand += 1) {
        const along = (random() - 0.5) * width * 0.9;
        const isOnEnd = random() < 0.5;
        let localX = along;
        let localZ = depth / 2 + 0.05;
        if (isOnEnd) {
          localX = width / 2 + 0.05;
          localZ = (random() - 0.5) * depth * 0.9;
        }
        if (random() < 0.5) {
          localX = -localX;
          localZ = -localZ;
        }
        const point = new THREE.Vector3(localX, thickness / 2 + 0.1, localZ).applyAxisAngle(up, angle);
        point.x = point.x + centreX;
        point.y = point.y + height + thickness / 2;
        point.z = point.z + centreZ;
        hangPoints.push(point);
      }
      if (random() < 0.35) {
        eggs.push({ x: centreX + Math.cos(angle) * width * 0.5, y: height + thickness * 0.45, z: centreZ - Math.sin(angle) * width * 0.5, scale: 0.6 + random() * 0.8, rotation: 0 });
      }
      terrain.darkenAround(centreX, centreZ, Math.max(width, depth) * 0.6, 0.35);
      height = height + thickness * 0.92;
    }
  }
  const standingMesh = new THREE.Mesh(joinGeometries(THREE, standing), slabStone.material);
  standingMesh.castShadow = true;
  standingMesh.receiveShadow = true;
  group.add(standingMesh);
  // Floating slabs, drifting very slowly as one group.
  const floaters = [];
  const floatCount = countFor(quality, 9, 7, 5);
  for (let index = 0; index < floatCount; index += 1) {
    const width = 5 + random() * 11;
    const thickness = 2 + random() * 3;
    const depth = 4 + random() * 8;
    const slab = roundedBox(THREE, width, thickness, depth, 0.5);
    turn.setFromAxisAngle(up, random() * 3);
    let pointX = (random() - 0.5) * 140;
    if (Math.abs(pointX) < 14) {
      pointX = pointX + Math.sign(pointX + 0.01) * 14;
    }
    matrix.compose(new THREE.Vector3(pointX, 9 + random() * 24, -55 - random() * 45), turn, new THREE.Vector3(1, 1, 1));
    slab.applyMatrix4(matrix);
    floaters.push(slab);
  }
  const floating = new THREE.Mesh(joinGeometries(THREE, floaters), slabStone.material);
  floating.castShadow = true;
  group.add(floating);
  context.extras.floating = floating;
  // Hanging red moss and white Vex eggs.
  const mossTexture = kit.hangingMoss("#b8502c", 31);
  const mossMaterial = makeCardMaterial(THREE, mossTexture, context.sway, 0.02, "slab-moss");
  mossMaterial.vertexColors = false;
  const mossMesh = new THREE.Mesh(makeHangingCards(THREE, hangPoints, 1.6, 0.8, random), mossMaterial);
  group.add(mossMesh);
  const eggMaterial = new THREE.MeshStandardMaterial({ color: "#eef2ec", roughness: 0.3 });
  placeMany(THREE, group, new THREE.SphereGeometry(1, 20, 14), eggMaterial, eggs);
}

// The big red-leaved Nessus trees round the edges, with moss hanging
// from their branches, and small red shrubs along the shore.
function addNessusTrees(THREE, context) {
  const { group, random, quality, terrain, kit, sway, settings } = context;
  const crownMaterial = makeCardMaterial(THREE, kit.foliageCard(settings.foliage, 17), sway, 0.008, "nessus-tree");
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.9 });
  const mossMaterial = makeCardMaterial(THREE, kit.hangingMoss("#9a3a24", 41), sway, 0.03, "tree-moss");
  mossMaterial.vertexColors = false;
  const variants = [];
  for (let variant = 0; variant < 2; variant += 1) {
    variants.push(makeBroadleafTree(THREE, random, { height: 15, trunkRadius: 0.75, branches: 5, spread: 6, rise: 0.35, cardsPerClump: countFor(quality, 22, 16, 10), cardSize: 3.4, clumpWidth: 5, clumpHeight: 2.6, cardTilt: 1.4, barkColour: "#2e221c", barkTopColour: "#4a3a30" }));
  }
  const spots = pickSpots(random, countFor(quality, 10, 8, 6), { minimumX: -62, maximumX: 62, nearZ: -4, farZ: -62 }, function onLand(pointX, pointZ) {
    return terrain.shoreDistance(pointX, pointZ) > 3 && Math.abs(pointX) > 13;
  });
  for (let variant = 0; variant < variants.length; variant += 1) {
    const items = [];
    const mossPoints = [];
    for (let index = variant; index < spots.length; index += 2) {
      const spot = spots[index];
      const size = 0.75 + random() * 0.45;
      const rotation = random() * 6.3;
      const ground = terrain.heightAt(spot.x, spot.z) - 0.2;
      items.push({ x: spot.x, y: ground, z: spot.z, scale: size, rotation });
      terrain.darkenAround(spot.x, spot.z, 5 * size, 0.45);
      for (const point of variants[variant].hangPoints) {
        const turned = point.clone().multiplyScalar(size).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
        mossPoints.push(new THREE.Vector3(spot.x + turned.x, ground + turned.y, spot.z + turned.z));
      }
    }
    const crowns = placeMany(THREE, group, variants[variant].crown, crownMaterial, items);
    crowns.castShadow = true;
    placeMany(THREE, group, variants[variant].trunk, trunkMaterial, items).castShadow = true;
    group.add(new THREE.Mesh(makeHangingCards(THREE, mossPoints, 3.2, 1.2, random), mossMaterial));
  }
  // Shrubs: small leaf-card clumps.
  const shrub = makeBroadleafTree(THREE, random, { height: 1.2, trunkRadius: 0.05, branches: 3, spread: 0.6, rise: 0.4, cardsPerClump: 5, cardSize: 1.0, clumpWidth: 0.9, clumpHeight: 0.6, cardTilt: 1.5, barkColour: "#3a2a24", barkTopColour: "#3a2a24" });
  const shrubMaterial = makeCardMaterial(THREE, kit.foliageCard(["#d9703a", "#b8452c", "#e08a3a", "#8a2a22"], 19), sway, 0.05, "shrub");
  const shrubs = [];
  const shrubSpots = pickSpots(random, countFor(quality, 34, 24, 12), { minimumX: -40, maximumX: 40, nearZ: -1.5, farZ: -50 }, function nearShore(pointX, pointZ) {
    const distance = terrain.shoreDistance(pointX, pointZ);
    return distance > 0.3 && distance < 8 && Math.abs(pointX) > 6 && !isInPlayLane(pointX, pointZ);
  });
  for (const spot of shrubSpots) {
    shrubs.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.05, z: spot.z, scale: 0.8 + random() * 1.0, rotation: random() * 6.3 });
  }
  placeMany(THREE, group, shrub.crown, shrubMaterial, shrubs).castShadow = true;
  shrub.trunk.dispose();
}

// The waterfall pouring off the slabs on the left into the lake, with a
// soft mist at its foot.
function addWaterfall(THREE, context) {
  const { group, kit } = context;
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: "varying vec2 fallUv; void main() { fallUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: [
      "uniform float time;",
      "varying vec2 fallUv;",
      "float hash(float value) { return fract(sin(value * 91.3458) * 47453.5453); }",
      "float hashTwo(vec2 point) { return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453); }",
      "float noise(vec2 point) { vec2 cell = floor(point); vec2 blend = fract(point); blend = blend * blend * (3.0 - 2.0 * blend); return mix(mix(hashTwo(cell), hashTwo(cell + vec2(1.0, 0.0)), blend.x), mix(hashTwo(cell + vec2(0.0, 1.0)), hashTwo(cell + vec2(1.0, 1.0)), blend.x), blend.y); }",
      "void main() {",
      "  float column = floor(fallUv.x * 18.0);",
      "  float speed = 0.7 + hash(column) * 0.7;",
      "  float streak = 0.5 + 0.5 * sin(fallUv.y * 26.0 + time * 3.2 * speed + hash(column + 3.0) * 6.0);",
      "  float foam = noise(vec2(fallUv.x * 14.0, fallUv.y * 6.0 + time * 2.4)) * 0.6 + noise(vec2(fallUv.x * 30.0, fallUv.y * 12.0 + time * 3.6)) * 0.4;",
      "  float edge = smoothstep(0.0, 0.22, fallUv.x) * smoothstep(1.0, 0.78, fallUv.x);",
      "  float alpha = (0.35 + streak * 0.3 + foam * 0.35) * edge * smoothstep(0.0, 0.06, fallUv.y);",
      "  vec3 colour = mix(vec3(0.78, 0.92, 0.88), vec3(1.0), foam);",
      "  gl_FragColor = vec4(colour, alpha * 0.9);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const geometry = new THREE.PlaneGeometry(4.5, 17, 1, 24);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const height = (position.getY(index) + 8.5) / 17;
    // Bent forward at the top where it leaves the slab's lip.
    position.setZ(index, Math.pow(height, 3) * -1.6);
  }
  geometry.computeVertexNormals();
  const fall = new THREE.Mesh(geometry, material);
  fall.position.set(-17, WATER_LEVEL + 8.5, -29.5);
  fall.rotation.y = 0.15;
  group.add(fall);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 22, 1, 12), material);
  far.position.set(38, 11, -64);
  far.rotation.y = -0.3;
  group.add(far);
  const mistTexture = kit.puff(29);
  const mistMaterial = new THREE.SpriteMaterial({ map: mistTexture, color: "#f0fff8", transparent: true, opacity: 0.35, depthWrite: false });
  const puffs = [];
  for (let puff = 0; puff < 8; puff += 1) {
    const sprite = new THREE.Sprite(mistMaterial);
    sprite.position.set(-17 + (puff - 4) * 0.7, WATER_LEVEL + 0.6 + (puff % 3) * 0.5, -29 + (puff % 2) * 0.8);
    sprite.scale.set(3.5, 2.4, 1);
    group.add(sprite);
    puffs.push(sprite);
  }
  context.extras.waterfall = material;
  context.extras.fallMist = { material: mistMaterial, puffs };
}

// The Vex ring gate far off (a glowing white ring round a dark core, on a
// pale stone frame), the scrap tower on its spire, a crashed ship and a
// sea of low cloud round the horizon.
function addNessusLandmarks(THREE, context) {
  const { group, random, quality, kit, stone } = context;
  const ringMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const ringHaze = { value: 0.35 };
  context.hazeUniforms.push({ uniform: ringHaze, base: 0.35 });
  capFog(ringMaterial, ringHaze);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(17, 1.1, 12, 64), ringMaterial);
  ring.position.set(30, 38, -140);
  ring.rotation.set(0.15, -0.5, 0);
  group.add(ring);
  const core = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), landmarkMaterial(THREE, context, { color: "#2d4a40", roughness: 0.4 }, 0.45));
  core.position.copy(ring.position);
  group.add(core);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(17, 3.2, 8, 48), new THREE.MeshBasicMaterial({ color: "#e8fff6", transparent: true, opacity: 0.22, fog: false, depthWrite: false }));
  halo.position.copy(ring.position);
  halo.rotation.copy(ring.rotation);
  group.add(halo);
  const frameMaterial = landmarkMaterial(THREE, context, { map: kit.facade("vex", 22), color: "#e6ece3", roughness: 0.85 }, context.settings.landmarkHaze + 0.05);
  const frame = new THREE.Group();
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(boxWithTiling(THREE, 6, 44, 6, 12, 12), frameMaterial);
    pillar.position.set(side * 22, 18, 0);
    frame.add(pillar);
  }
  const lintel = new THREE.Mesh(boxWithTiling(THREE, 52, 5, 7, 12, 12), frameMaterial);
  lintel.position.y = 40;
  frame.add(lintel);
  frame.position.set(ring.position.x, 0, ring.position.z - 3);
  frame.rotation.y = -0.5;
  group.add(frame);
  // The scrap tower on a tall rock spire.
  const spire = new THREE.Mesh(makeRockGeometry(THREE, 91, 3, 1), stone.material);
  spire.scale.set(10, 26, 9);
  spire.position.set(-44, 10, -78);
  group.add(spire);
  const rust = landmarkMaterial(THREE, context, { color: "#8a4430", roughness: 0.6, metalness: 0.4 }, context.settings.landmarkHaze);
  const scrapParts = [];
  for (let piece = 0; piece < 16; piece += 1) {
    const box = new THREE.BoxGeometry(1.5 + random() * 4, 1 + random() * 3, 1.5 + random() * 4);
    box.rotateY(random() * 3);
    box.translate((random() - 0.5) * 4, piece * 1.6, (random() - 0.5) * 4);
    box.deleteAttribute("uv");
    scrapParts.push(box);
  }
  for (let mast = 0; mast < 3; mast += 1) {
    const pole = new THREE.CylinderGeometry(0.08, 0.12, 10 + mast * 3, 5);
    pole.translate(mast * 1.4 - 1.4, 26 + mast * 1.5, 0);
    pole.deleteAttribute("uv");
    scrapParts.push(pole);
  }
  const scrap = new THREE.Mesh(joinGeometries(THREE, scrapParts), rust);
  scrap.position.set(-44, 34, -78);
  group.add(scrap);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: "#ff9a40", fog: false }));
  beacon.position.set(-44, 34 + 33, -78);
  group.add(beacon);
  context.extras.beacon = beacon;
  // A crashed Exodus ship, far and hazy.
  const shipMaterial = landmarkMaterial(THREE, context, { color: "#7d8a86", roughness: 0.6, metalness: 0.3 }, 0.7);
  const ship = new THREE.Group();
  for (const tube of [[0, 0, 30, 3.2], [4, 3, 22, 2.2], [-4, 2, 26, 2.6]]) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(tube[3], tube[3], tube[2], 16), shipMaterial);
    body.position.set(tube[0], tube[1], 0);
    ship.add(body);
  }
  for (const ball of [[0, 16, 0, 5], [3, -13, 2, 4]]) {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(ball[3], 16, 12), shipMaterial);
    sphere.position.set(ball[0], ball[1], ball[2]);
    ship.add(sphere);
  }
  ship.position.set(-95, 10, -180);
  ship.rotation.set(0.2, 0.6, 0.45);
  group.add(ship);
  // The cloud sea: flat cloud sprites low round the horizon.
  const cloudTexture = kit.cloud(51);
  const cloudMaterial = new THREE.SpriteMaterial({ map: cloudTexture, color: "#dff8ee", transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  const cloudCount = countFor(quality, 12, 8, 5);
  for (let cloud = 0; cloud < cloudCount; cloud += 1) {
    const angle = -Math.PI / 2 + (cloud / (cloudCount - 1) - 0.5) * 2.4 + (random() - 0.5) * 0.2;
    const distance = 160 + random() * 90;
    const sprite = new THREE.Sprite(cloudMaterial);
    sprite.position.set(Math.cos(angle) * distance, -4 + random() * 8, Math.sin(angle) * distance);
    const size = 60 + random() * 50;
    sprite.scale.set(size, size * 0.35, 1);
    sprite.renderOrder = -7;
    group.add(sprite);
  }
}

// Nessus: Vex slabs, red trees, waterfall, ring gate.
function buildNessus(THREE, context) {
  addVexSlabs(THREE, context);
  addNessusTrees(THREE, context);
  addWaterfall(THREE, context);
  addNessusLandmarks(THREE, context);
  addReeds(THREE, context, [420, 220, 140], false);
  addRocks(THREE, context, { water: 5, shore: countFor(context.quality, 18, 12, 8), bank: 6, pebbles: countFor(context.quality, 44, 30, 16) });
  // Lily pads in the shallows, off the play lane.
  const padGeometry = new THREE.CircleGeometry(1, 18, 0.25, Math.PI * 2 - 0.5);
  padGeometry.rotateX(-Math.PI / 2);
  const padMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.45 });
  const pads = [];
  const padSpots = pickSpots(context.random, countFor(context.quality, 20, 12, 0), { minimumX: -36, maximumX: 36, nearZ: -3, farZ: -40 }, function inShallows(pointX, pointZ) {
    const distance = context.terrain.shoreDistance(pointX, pointZ);
    return distance < -0.6 && distance > -4 && !isInPlayLane(pointX, pointZ) && Math.abs(pointX) > 6;
  });
  for (const spot of padSpots) {
    let colour = "#7a3a2a";
    if (context.random() < 0.5) {
      colour = "#a84a2c";
    }
    pads.push({ x: spot.x, y: WATER_LEVEL + 0.035, z: spot.z, sx: 0.25 + context.random() * 0.35, sy: 1, sz: 0.25 + context.random() * 0.35, rotation: context.random() * 6.3, colour });
  }
  if (pads.length > 0) {
    placeMany(THREE, context.group, padGeometry, padMaterial, pads).receiveShadow = true;
  } else {
    padGeometry.dispose();
    padMaterial.dispose();
  }
}

/* ------------------------------------------------------------------ */
/* The Miasma (Throne World)                                            */
/* ------------------------------------------------------------------ */

// Layered, mossy cliffs on both sides of the lake: stacks of flattened
// rock slabs, each a little inset, with rock strata and moss on every top.
// Returns spots on the cliff tops for trees.
function addThroneCliffs(THREE, context) {
  const { group, random, quality, terrain, kit, wetness } = context;
  const cliffStone = makeStoneMaterial(THREE, { map: context.textures.rock, mossMap: context.textures.moss, mossAmount: 1, mossStart: 0.72, scale: 0.2, strata: 0.12, wetBand: 1, colour: "#ffffff", roughness: 0.9, isLow: quality === "low" }, wetness);
  // An icosahedron at detail 5 is only 720 triangles, so the near stacks
  // can afford a rounder outline on the higher tiers.
  let detail = 5;
  if (quality === "medium") {
    detail = 4;
  } else if (quality === "low") {
    detail = 3;
  }
  // Two mesa shapes: steep ledged sides, flat mossy tops (like the
  // Throne World's swamp cliffs), each stack a big one with a lower
  // shoulder beside it.
  const shapes = [makeMesaGeometry(THREE, 101, detail), makeMesaGeometry(THREE, 107, detail)];
  const layers = [[], []];
  const tops = [];
  const stacks = [[-22, -9, 1], [-30, -19, 1.2], [-38, -32, 1.4], [-24, -42, 1], [22, -14, 1.1], [32, -26, 1.3], [40, -40, 1.2], [18, -48, 0.9]];
  for (const stack of stacks) {
    let base = terrain.heightAt(stack[0], stack[1]) - 1.2;
    if (base < WATER_LEVEL - 1.5) {
      base = WATER_LEVEL - 1.5;
    }
    const width = (8 + random() * 5) * stack[2];
    const height = (6 + random() * 5) * stack[2];
    const shape = Math.floor(random() * 2);
    layers[shape].push({ x: stack[0], y: base + height / 2, z: stack[1], sx: width / 2, sy: height / 2, sz: width / 2 * (0.7 + random() * 0.4), rotation: random() * 6.3 });
    const side = random() * 6.3;
    const shoulderHeight = height * (0.45 + random() * 0.2);
    layers[1 - shape].push({ x: stack[0] + Math.cos(side) * width * 0.45, y: base + shoulderHeight / 2, z: stack[1] + Math.sin(side) * width * 0.3, sx: width * 0.3, sy: shoulderHeight / 2, sz: width * 0.25, rotation: random() * 6.3 });
    tops.push({ x: stack[0], y: base + height, z: stack[1], width: width * 0.7 });
    terrain.darkenAround(stack[0], stack[1], width * 0.7, 0.4);
  }
  for (let shape = 0; shape < 2; shape += 1) {
    const mesh = placeMany(THREE, group, shapes[shape], cliffStone.material, layers[shape]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  // Umbrella trees and tufts on the tops.
  const umbrella = makeUmbrellaTree(THREE, random, { height: 5, trunkRadius: 0.18, cardsPerLayer: 18, radius: 2.6, cardSize: 1.7, barkColour: "#1e1e16" });
  const crownMaterial = makeCardMaterial(THREE, kit.foliageCard(["#1f2616", "#2c3a1c", "#3a4a22"], 23), context.sway, 0.006, "umbrella");
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.95 });
  const trees = [];
  for (const top of tops) {
    const count = 1 + Math.floor(random() * 3);
    for (let tree = 0; tree < count; tree += 1) {
      trees.push({ x: top.x + (random() - 0.5) * top.width * 0.5, y: top.y - 0.4, z: top.z + (random() - 0.5) * top.width * 0.4, scale: 0.8 + random() * 0.6, rotation: random() * 6.3 });
    }
  }
  placeMany(THREE, group, umbrella.crown, crownMaterial, trees).castShadow = true;
  placeMany(THREE, group, umbrella.trunk, trunkMaterial, trees).castShadow = true;
}

// Bare gnarled swamp trees with hanging moss, three standing in the
// shallows on their roots.
function addThroneTrees(THREE, context) {
  const { group, random, quality, terrain, kit, sway } = context;
  const bark = makeStoneMaterial(THREE, { map: context.textures.rock, mossMap: context.textures.moss, mossAmount: 0.6, mossStart: 0.7, scale: 0.4, strata: 0, wetBand: 1, colour: "#7a7466", roughness: 0.95, isLow: quality === "low" }, context.wetness);
  let segments = 18;
  let radialSegments = 8;
  if (quality === "low") {
    segments = 10;
    radialSegments = 6;
  }
  const mossMaterial = makeCardMaterial(THREE, kit.hangingMoss("#6f7a3a", 43), sway, 0.03, "swamp-moss");
  mossMaterial.vertexColors = false;
  const treeCount = countFor(quality, 14, 10, 6);
  const mossPoints = [];
  const trunks = [];
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  for (let index = 0; index < treeCount; index += 1) {
    const isInWater = index < 3;
    let spot = null;
    for (let tries = 0; tries < 60 && spot === null; tries += 1) {
      let sign = 1;
      if (index % 2 === 0) {
        sign = -1;
      }
      const pointX = sign * (8 + random() * 26);
      const pointZ = -3 - random() * 42;
      const distance = terrain.shoreDistance(pointX, pointZ);
      if (isInPlayLane(pointX, pointZ) || Math.abs(pointX) < 7) {
        continue;
      }
      if (isInWater && distance < -0.6 && distance > -3) {
        spot = { x: pointX, z: pointZ };
      } else if (!isInWater && distance > 1) {
        spot = { x: pointX, z: pointZ };
      }
    }
    if (spot === null) {
      continue;
    }
    const tree = makeGnarledTree(THREE, random, { height: 6 + random() * 8, trunkRadius: 0.32, branches: 4 + Math.floor(random() * 3), segments, radialSegments, hasRoots: isInWater, barkColour: "#ffffff" });
    let ground = terrain.heightAt(spot.x, spot.z);
    if (isInWater) {
      ground = WATER_LEVEL - 0.4;
    }
    const rotation = random() * 6.3;
    turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
    matrix.compose(new THREE.Vector3(spot.x, ground, spot.z), turn, new THREE.Vector3(1, 1, 1));
    tree.trunk.applyMatrix4(matrix);
    trunks.push(tree.trunk);
    for (const point of tree.hangPoints) {
      if (random() < 0.45) {
        mossPoints.push(point.applyMatrix4(matrix));
      }
    }
    if (!isInWater) {
      terrain.darkenAround(spot.x, spot.z, 2.5, 0.4);
    }
  }
  const trunkMesh = new THREE.Mesh(joinGeometries(THREE, trunks), bark.material);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);
  group.add(new THREE.Mesh(makeHangingCards(THREE, mossPoints, 2.6, 0.9, random), mossMaterial));
}

// The dark jagged spires to the left against the gold, sitting back in the
// fog, and the pale Hive cathedral and coliseum glowing in it to the right:
// buttress ribs up its wall, tall dark windows and a wide Hive banner.
function addThroneLandmarks(THREE, context) {
  const { group, random, kit } = context;
  const spireMaterial = landmarkMaterial(THREE, context, { color: "#4a4a3c", roughness: 0.9 }, 0.55);
  const spireParts = [];
  for (let index = 0; index < 6; index += 1) {
    const height = 25 + random() * 38;
    const cone = new THREE.ConeGeometry(3 + random() * 4, height, 9, 8);
    const position = cone.getAttribute("position");
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const pointY = position.getY(vertex);
      const push = 1 + (fractalNoise(position.getX(vertex) * 0.4 + index * 7, pointY * 0.15, 61, 3) - 0.5) * 0.7;
      position.setXYZ(vertex, position.getX(vertex) * push, pointY, position.getZ(vertex) * push);
    }
    cone.deleteAttribute("uv");
    cone.computeVertexNormals();
    cone.translate(-85 + index * 11 + (random() - 0.5) * 6, height / 2 - 2, -120 - random() * 40);
    spireParts.push(cone);
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, spireParts), spireMaterial));
  // The cathedral.
  const front = kit.facade("hive", 33);
  const pale = landmarkMaterial(THREE, context, { map: front, color: "#dfe8d2", emissive: "#b8d0a8", emissiveIntensity: 0.18, roughness: 0.85, side: THREE.DoubleSide }, 0.55);
  const plainPale = landmarkMaterial(THREE, context, { color: "#dfe8d2", emissive: "#b8d0a8", emissiveIntensity: 0.18, roughness: 0.85 }, 0.55);
  const cathedral = new THREE.Group();
  const wall = new THREE.CylinderGeometry(38, 38, 30, 48, 1, true);
  const wallUv = wall.getAttribute("uv");
  for (let index = 0; index < wallUv.count; index += 1) {
    wallUv.setXY(index, wallUv.getX(index) * 24, wallUv.getY(index) * 3);
  }
  const coliseum = new THREE.Mesh(wall, pale);
  coliseum.position.y = 15;
  cathedral.add(coliseum);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(38, 0.8, 6, 64), plainPale);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 30;
  cathedral.add(rim);
  const buttresses = [];
  for (let index = 0; index < 16; index += 1) {
    const angle = (index / 16) * Math.PI * 2;
    const spike = new THREE.ConeGeometry(0.8, 12, 6);
    spike.translate(Math.cos(angle) * 38, 36, Math.sin(angle) * 38);
    spike.deleteAttribute("uv");
    buttresses.push(spike);
  }
  for (let index = 0; index < 5; index += 1) {
    const height = 40 + random() * 22;
    const needle = new THREE.ConeGeometry(1.2, height, 6);
    needle.translate(-12 + index * 9, height / 2 + 10, -30 - random() * 10);
    needle.deleteAttribute("uv");
    buttresses.push(needle);
  }
  // Ribs up the coliseum wall, each a thin slab standing out from it and
  // tapering toward the top.
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * Math.PI * 2 + 0.13;
    const rib = new THREE.BoxGeometry(1.4, 31, 2.6);
    const ribPosition = rib.getAttribute("position");
    for (let vertex = 0; vertex < ribPosition.count; vertex += 1) {
      if (ribPosition.getY(vertex) > 0) {
        ribPosition.setZ(vertex, ribPosition.getZ(vertex) * 0.35 - 0.8);
      }
    }
    rib.computeVertexNormals();
    rib.rotateY(-angle + Math.PI / 2);
    rib.translate(Math.cos(angle) * 39, 15.5, Math.sin(angle) * 39);
    rib.deleteAttribute("uv");
    buttresses.push(rib);
  }
  const towerRoof = new THREE.ConeGeometry(7.5, 14, 4);
  towerRoof.rotateY(Math.PI / 4);
  towerRoof.translate(-40, 43, 6);
  towerRoof.deleteAttribute("uv");
  buttresses.push(towerRoof);
  cathedral.add(new THREE.Mesh(joinGeometries(THREE, buttresses), plainPale));
  const gatehouse = new THREE.Mesh(boxWithTiling(THREE, 10, 36, 10, 10, 12), pale);
  gatehouse.position.set(-40, 18, 6);
  cathedral.add(gatehouse);
  // A long Hive banner down the gatehouse, softened by the haze.
  const bannerMaterial = new THREE.MeshBasicMaterial({ color: "#8a3a2c" });
  const bannerHaze = { value: 0.55 };
  context.hazeUniforms.push({ uniform: bannerHaze, base: 0.55 });
  capFog(bannerMaterial, bannerHaze);
  const windowStrip = new THREE.Mesh(new THREE.PlaneGeometry(3, 14), bannerMaterial);
  windowStrip.position.set(-40, 23, 11.05);
  cathedral.add(windowStrip);
  // Tall, narrow, pointed dark windows between the ribs.
  const windowMaterial = new THREE.MeshBasicMaterial({ color: "#2a2c22", side: THREE.DoubleSide });
  const windowHaze = { value: 0.55 };
  context.hazeUniforms.push({ uniform: windowHaze, base: 0.55 });
  capFog(windowMaterial, windowHaze);
  const windowParts = [];
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * Math.PI * 2;
    const pane = new THREE.PlaneGeometry(1.6, 11);
    const panePosition = pane.getAttribute("position");
    for (let vertex = 0; vertex < panePosition.count; vertex += 1) {
      if (panePosition.getY(vertex) > 0) {
        panePosition.setX(vertex, panePosition.getX(vertex) * 0.2);
      }
    }
    pane.rotateY(-angle + Math.PI / 2);
    pane.translate(Math.cos(angle) * 38.15, 17, Math.sin(angle) * 38.15);
    pane.deleteAttribute("uv");
    pane.deleteAttribute("normal");
    windowParts.push(pane);
  }
  cathedral.add(new THREE.Mesh(joinGeometries(THREE, windowParts), windowMaterial));
  cathedral.position.set(44, 0, -122);
  cathedral.rotation.y = -0.25;
  group.add(cathedral);
}

// Glossy green bubble growths on the near shore and in the shallows.
function addBubbles(THREE, context) {
  const { group, random, quality, terrain } = context;
  const material = new THREE.MeshStandardMaterial({ color: "#7fbf5a", roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.58, emissive: "#2e5a1c", emissiveIntensity: 0.45, depthWrite: false });
  material.onBeforeCompile = function addRim(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      [
        "float rimFacing = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));",
        "outgoingLight += vec3(0.85, 1.0, 0.69) * pow(rimFacing, 3.0) * 0.8;",
        "diffuseColor.a = mix(diffuseColor.a, 0.95, pow(rimFacing, 2.0));",
        "#include <opaque_fragment>",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-bubble";
  };
  const geometry = new THREE.SphereGeometry(1, 24, 16);
  const bubbles = [];
  const groups = [[-6, -1.9], [7.5, -2.2], [-11, -2.6], [11, -6], [-12, -8]];
  const perGroup = countFor(quality, 5, 4, 3);
  for (const centre of groups) {
    for (let index = 0; index < perGroup; index += 1) {
      const pointX = centre[0] + (random() - 0.5) * 2.4;
      const pointZ = centre[1] + (random() - 0.5) * 1.6;
      if (isInFishStrip(pointX, pointZ) || isInPlayLane(pointX, pointZ)) {
        continue;
      }
      const size = 0.2 + random() * 0.55;
      let ground = terrain.heightAt(pointX, pointZ);
      if (ground < WATER_LEVEL) {
        ground = WATER_LEVEL;
      }
      bubbles.push({ x: pointX, y: ground + size * 0.3, z: pointZ, sx: size, sy: size * 0.85, sz: size, rotation: 0 });
    }
  }
  placeMany(THREE, group, geometry, material, bubbles);
}

// Soft light shafts leaning down from the upper left (the green god rays).
function addLightShafts(THREE, context) {
  const { group, kit } = context;
  const material = new THREE.MeshBasicMaterial({ map: kit.lightShaft(), color: "#cfe8a0", transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const shafts = [];
  for (const shaft of [[-28, -60, 14], [-8, -75, 20], [-46, -80, 12]]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(shaft[2], 90), material);
    plane.position.set(shaft[0], 32, shaft[1]);
    plane.rotation.set(0, 0.3, -0.5);
    plane.renderOrder = 3;
    group.add(plane);
    shafts.push(plane);
  }
  context.extras.shafts = { material, opacity: 0.1 };
}

// The Throne World: cliffs, swamp trees, spires, cathedral, bubbles, mist.
function buildThrone(THREE, context) {
  addThroneCliffs(THREE, context);
  addThroneTrees(THREE, context);
  addThroneLandmarks(THREE, context);
  addBubbles(THREE, context);
  addRidges(THREE, context, "#2a3320", [
    { x: 0, y: 0, z: -150, width: 460, baseHeight: 3, amplitude: 12, treeLine: 1.6, haze: 0.55 },
    { x: 30, y: 0, z: -200, width: 520, baseHeight: 8, amplitude: 18, treeLine: 2, haze: 0.72 },
  ]);
  addReeds(THREE, context, [640, 280, 190], true);
  addRocks(THREE, context, { water: 5, shore: countFor(context.quality, 18, 12, 8), bank: 5, pebbles: countFor(context.quality, 40, 28, 14) });
  addLightShafts(THREE, context);
  // Crimson shrubs on the far right shore.
  const shrub = makeBroadleafTree(THREE, context.random, { height: 1.4, trunkRadius: 0.05, branches: 3, spread: 0.7, rise: 0.4, cardsPerClump: 5, cardSize: 1.1, clumpWidth: 1.0, clumpHeight: 0.7, cardTilt: 1.5, barkColour: "#2a1a1a", barkTopColour: "#2a1a1a" });
  const shrubMaterial = makeCardMaterial(THREE, context.kit.foliageCard(["#7a1a2a", "#a8303a", "#5a1420"], 27), context.sway, 0.05, "crimson");
  const shrubs = [];
  const spots = pickSpots(context.random, countFor(context.quality, 12, 9, 6), { minimumX: 14, maximumX: 42, nearZ: -8, farZ: -46 }, function onShore(pointX, pointZ) {
    const distance = context.terrain.shoreDistance(pointX, pointZ);
    return distance > 0.4 && distance < 7;
  });
  for (const spot of spots) {
    shrubs.push({ x: spot.x, y: context.terrain.heightAt(spot.x, spot.z) - 0.05, z: spot.z, scale: 0.9 + context.random() * 0.8, rotation: context.random() * 6.3 });
  }
  placeMany(THREE, context.group, shrub.crown, shrubMaterial, shrubs);
  shrub.trunk.dispose();
  context.extras.mist = addMist(THREE, context, [
    { colour: "#c4e6b4", opacity: 0.22, height: 0.25, nearZ: -4, farZ: -50, width: 110, speed: 0.9 },
    { colour: "#a9cf98", opacity: 0.3, height: 4, nearZ: -30, farZ: -140, width: 300, speed: 1.4 },
  ]);
}

/* ------------------------------------------------------------------ */
/* Weather look                                                         */
/* ------------------------------------------------------------------ */

// Greys a colour toward its own grey by `amount` and darkens it by `dim`
// (stack-game's overcast()).
function overcastColour(colour, amount, dim, grey) {
  const level = colour.r * 0.3 + colour.g * 0.59 + colour.b * 0.11;
  grey.setRGB(level, level, level);
  colour.lerp(grey, amount).multiplyScalar(1 - dim);
  return colour;
}

/* ------------------------------------------------------------------ */
/* The public builder                                                   */
/* ------------------------------------------------------------------ */

// Builds one pond. Returns:
//   group                  add to the scene (it holds the pond's own lights)
//   fog                    a plain exp² fog object for scene.fog
//   renderLook             { toneMapping, exposure, hasShadows, hasOwnLights }
//                          for the renderer (scene.js loadPond)
//   skyColour              the background clear colour
//   lighting               the old light settings (kept for older callers)
//   waterLook              the sky, sun and shore colours for scene-water.js
//   shoreSeed              the seed that wobbles the shore
//   bobberArea, bankArea   where the bobber lands and the fish lies
//   heightAt(x, z)         the ground's height there (metres)
//   shoreDistance(x, z)    metres from the water's edge, + on land
//   depthMap               { texture, box, metres } (see scene-terrain.js)
//   water                  the old water mesh (hidden once scene-water.js runs)
//   update(totalSeconds), setFocusTier(tier), setReducedMotion(flag),
//   setRipples(rows), setQuality(quality), setWeatherLook(look), dispose()
// `options`: { quality: "high" | "medium" | "low", isReducedMotion,
// maximumAnisotropy, sceneColourFor }. sceneColourFor(shown, toneMapping,
// exposure), scene-post.js's pondColourFor, is only given when the whole
// frame is tone-mapped at the end; the fog and haze go through it.
export function buildPond(THREE, pondId, options) {
  const settings = settingsFor(pondId);
  let quality = "medium";
  let isReducedMotion = false;
  let maximumAnisotropy = 4;
  if (options !== undefined && options !== null) {
    if (options.quality !== undefined) {
      quality = options.quality;
    }
    if (options.isReducedMotion === true) {
      isReducedMotion = true;
    }
    if (options.maximumAnisotropy !== undefined) {
      maximumAnisotropy = options.maximumAnisotropy;
    }
  }
  const random = seededRandom(settings.seed);
  const group = new THREE.Group();
  group.name = "pond-" + pondId;
  const extras = {};
  const kit = createTextureKit(THREE, quality, maximumAnisotropy);
  const textures = kit.ground(settings, settings.seed);
  let sceneColourFor = null;
  if (options !== undefined && options !== null && typeof options.sceneColourFor === "function") {
    sceneColourFor = options.sceneColourFor;
  }
  const fogColour = new THREE.Color(settings.fogColour);
  // Mixed in before the tone mapping, the same share of fog hides more of a
  // dark tree, so there the fog is thinner and the haze share smaller.
  let fogDensity = settings.fogDensity;
  let hazePower = 1;
  if (sceneColourFor !== null) {
    fogDensity = settings.fogDensity * 0.62;
    hazePower = 1.7;
  }
  const fog = { isFogExp2: true, name: "", color: fogColour, density: fogDensity, near: settings.fogNear, far: settings.fogFar };
  // The old water reads a sun position; it is the sun direction, far out.
  settings.sunPosition = [settings.sunDirection[0] * 80, settings.sunDirection[1] * 80, settings.sunDirection[2] * 80];

  // Light: a sun (with soft shadows on high only: phones on medium make do
  // with the painted contact shadows under trees and rocks) and a sky light.
  const sunDirection = new THREE.Vector3(settings.sunDirection[0], settings.sunDirection[1], settings.sunDirection[2]).normalize();
  const sun = new THREE.DirectionalLight(settings.sunColour, settings.sunIntensity);
  sun.target.position.set(0, 0, -20);
  sun.position.copy(sun.target.position).addScaledVector(sunDirection, 80);
  const hasShadows = quality === "high";
  if (hasShadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -42;
    sun.shadow.camera.right = 42;
    sun.shadow.camera.top = 42;
    sun.shadow.camera.bottom = -42;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 200;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    sun.shadow.intensity = 0.9;
  }
  group.add(sun);
  group.add(sun.target);
  const hemisphere = new THREE.HemisphereLight(settings.hemisphereSky, settings.hemisphereGround, settings.hemisphereIntensity);
  group.add(hemisphere);

  const sky = makeSky(THREE, settings, quality);
  group.add(sky.mesh);
  const water = makeWater(THREE, settings, quality, fog);
  group.add(water.mesh);
  const terrain = makeTerrain(THREE, settings, quality, textures);
  group.add(terrain.mesh);
  const wetness = { value: 0 };
  const stone = makeStoneMaterial(THREE, { map: textures.rock, mossMap: textures.moss, mossAmount: 0.85, mossStart: 0.45, scale: 0.35, strata: 0, wetBand: 1, colour: "#ffffff", roughness: 0.88, isLow: quality === "low" }, wetness);
  const sway = makeSwayUniforms();
  const context = { group, settings, random, quality, terrain, kit, textures, stone, wetness, sway, extras, hazeUniforms: [] };
  if (pondId === "nessus") {
    buildNessus(THREE, context);
  } else if (pondId === "throne-world") {
    buildThrone(THREE, context);
  } else {
    buildEdz(THREE, context);
  }
  addGrass(THREE, context);
  terrain.finish();

  // Soft dark discs on the water that stand for fish shadows (more at higher focus).
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.26, depthWrite: false, fog: false });
  const shadowGeometry = new THREE.CircleGeometry(1, 16);
  shadowGeometry.rotateX(-Math.PI / 2);
  const shadows = [];
  for (let index = 0; index < 10; index += 1) {
    const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    const size = 0.35 + random() * 0.35;
    shadow.scale.set(size * 2.4, 1, size);
    shadow.position.set((random() - 0.5) * 9, WATER_LEVEL + 0.012, -6.5 - random() * 6);
    shadow.visible = false;
    shadow.userData.phase = random() * 6.28;
    shadow.userData.speed = 0.15 + random() * 0.2;
    shadow.userData.homeX = shadow.position.x;
    shadow.userData.homeZ = shadow.position.z;
    group.add(shadow);
    shadows.push(shadow);
  }
  let reduced = isReducedMotion;
  let visibleShadows = 0;
  const rippleCentres = water.uniforms.uRippleCentre.value;
  const rippleAges = water.uniforms.uRippleAge.value;
  const rippleStrengths = water.uniforms.uRippleStrength.value;

  // The clear-weather look, kept so the weather always works from it.
  const clear = {
    zenith: sky.uniforms.zenithColour.value.clone(),
    horizon: sky.uniforms.horizonColour.value.clone(),
    haze: sky.uniforms.hazeColour.value.clone(),
    cloudLit: sky.uniforms.cloudLit.value.clone(),
    cloudShade: sky.uniforms.cloudShade.value.clone(),
    rainCloudLit: new THREE.Color(settings.rainCloudLit),
    rainCloudShade: new THREE.Color(settings.rainCloudShade),
    rainFog: new THREE.Color(settings.rainFog),
    fog: new THREE.Color(settings.fogColour),
    hemisphereColour: hemisphere.color.clone(),
  };
  const flashColour = new THREE.Color(0.85, 0.88, 1.0);
  const greyScratch = new THREE.Color();
  const colourScratch = new THREE.Color();
  // Turns the fog colour from how the screen should show it into the one to
  // draw, and matches the sky's haze to it.
  function finishFogColour() {
    if (sceneColourFor !== null) {
      const drawn = sceneColourFor([fogColour.r, fogColour.g, fogColour.b], settings.toneMapping, settings.exposure);
      fogColour.setRGB(drawn[0], drawn[1], drawn[2]);
      // Greyed a little: tone mapping shows a thin veil of it over dark trees
      // as a stronger tint than the fog itself has.
      overcastColour(fogColour, 0.22, 0, greyScratch);
    }
    sky.uniforms.hazeColour.value.copy(fogColour);
  }
  finishFogColour();

  // Moves the sky, plants, waterfall, mist and shadows to `totalSeconds`.
  function update(totalSeconds) {
    let clock = totalSeconds;
    if (reduced) {
      clock = 0;
    }
    sky.uniforms.time.value = clock;
    sway.swayTime.value = clock;
    if (extras.waterfall !== undefined) {
      extras.waterfall.uniforms.time.value = clock;
    }
    if (extras.fallMist !== undefined) {
      for (let index = 0; index < extras.fallMist.puffs.length; index += 1) {
        const puff = extras.fallMist.puffs[index];
        const swell = 1 + Math.sin(clock * 0.9 + index * 1.7) * 0.12;
        puff.scale.set(3.5 * swell, 2.4 * swell, 1);
      }
    }
    if (extras.mist !== undefined) {
      for (const layer of extras.mist) {
        layer.plane.material.map.offset.set(clock * 0.004 * layer.speed, clock * 0.002 * layer.speed);
      }
    }
    if (extras.floating !== undefined) {
      extras.floating.position.y = Math.sin(clock * 0.15) * 0.6;
    }
    if (extras.beacon !== undefined) {
      let isLit = true;
      if (!reduced) {
        isLit = Math.floor(totalSeconds / 0.6) % 2 === 0;
      }
      extras.beacon.visible = isLit;
    }
    for (let index = 0; index < visibleShadows; index += 1) {
      const shadow = shadows[index];
      const phase = shadow.userData.phase + clock * shadow.userData.speed;
      shadow.position.x = shadow.userData.homeX + Math.sin(phase) * 1.6;
      shadow.position.z = shadow.userData.homeZ + Math.cos(phase * 0.8) * 0.9;
      shadow.rotation.y = -Math.cos(phase) * 0.6;
    }
  }

  // Sets the look for this moment's weather, from the clear look:
  //   cloudiness     0 to 1: how far the rain clouds have come in (sky and
  //                  light darken and grey before the rain starts)
  //   wetness        0 to 1: how wet everything is (0.6 light rain, 1 a
  //                  storm): ground and stone darken and shine, plants sway
  //   storminess     optional 0 to 1 (else worked out from wetness)
  //   lightningGlow  0 to 1: a strike's light this frame (sky and scene)
  //   lightningDirection  optional THREE.Vector3 toward the bolt
  //   gust           optional 0 to 1: a gust of wind (more sway)
  // Numbers follow stack-game's applyLook(). Safe to call every frame.
  function setWeatherLook(look) {
    let cloudiness = 0;
    let wetnessLevel = 0;
    let lightningGlow = 0;
    let gust = 0;
    if (look !== undefined && look !== null) {
      if (Number.isFinite(look.cloudiness)) {
        cloudiness = Math.min(1, Math.max(0, look.cloudiness));
      }
      if (Number.isFinite(look.wetness)) {
        wetnessLevel = Math.min(1, Math.max(0, look.wetness));
      }
      if (Number.isFinite(look.lightningGlow)) {
        lightningGlow = Math.max(0, look.lightningGlow);
      }
      if (Number.isFinite(look.gust)) {
        gust = Math.min(1, Math.max(0, look.gust));
      }
    }
    let storminess = smoothStep(0.6, 1, wetnessLevel);
    if (look !== undefined && look !== null && Number.isFinite(look.storminess)) {
      storminess = Math.min(1, Math.max(0, look.storminess));
    }
    const uniforms = sky.uniforms;
    uniforms.overcast.value = Math.max(wetnessLevel, 0.8 * cloudiness);
    uniforms.glowStrength.value = settings.glowStrength * (1 - 0.85 * cloudiness);
    uniforms.sunDisc.value = settings.sunDisc * (1 - Math.min(1, 1.2 * cloudiness));
    uniforms.cumulusAmount.value = Math.min(1, settings.cumulus + 0.15 * cloudiness);
    const deep = 1 - 0.3 * storminess;
    uniforms.cloudLit.value.copy(clear.cloudLit).lerp(colourScratch.copy(clear.rainCloudLit).multiplyScalar(deep), cloudiness);
    uniforms.cloudShade.value.copy(clear.cloudShade).lerp(colourScratch.copy(clear.rainCloudShade).multiplyScalar(deep), cloudiness);
    overcastColour(uniforms.zenithColour.value.copy(clear.zenith), 0.7 * cloudiness, 0.3 * cloudiness + 0.15 * storminess, greyScratch);
    overcastColour(uniforms.horizonColour.value.copy(clear.horizon), 0.65 * cloudiness, 0.32 * cloudiness + 0.12 * storminess, greyScratch);
    fogColour.copy(clear.fog).lerp(clear.rainFog, cloudiness).multiplyScalar(1 - 0.12 * storminess);
    finishFogColour();
    fog.density = fogDensity * (1 + 0.6 * cloudiness + 0.5 * storminess);
    // Under a full storm the sun is all but gone: little light, faint shadows.
    sun.intensity = settings.sunIntensity * Math.max(0.05, 1 - 0.65 * cloudiness - 0.15 * storminess);
    if (hasShadows) {
      sun.shadow.intensity = 0.9 * (1 - 0.9 * cloudiness);
    }
    hemisphere.intensity = settings.hemisphereIntensity * (1 - 0.2 * wetnessLevel - 0.1 * storminess) + 0.8 * lightningGlow;
    hemisphere.color.copy(clear.hemisphereColour).lerp(flashColour, Math.min(1, 0.6 * lightningGlow));
    uniforms.flash.value = lightningGlow * 0.7;
    if (look !== undefined && look !== null && look.lightningDirection !== undefined && look.lightningDirection !== null) {
      uniforms.flashDirection.value.set(look.lightningDirection.x, 0, look.lightningDirection.z).normalize();
    }
    terrain.uniforms.wetness.value = wetnessLevel;
    wetness.value = wetnessLevel;
    sway.swayRain.value = wetnessLevel;
    sway.swayGust.value = gust;
    for (const entry of context.hazeUniforms) {
      entry.uniform.value = Math.pow(Math.min(0.95, entry.base + 0.25 * cloudiness), hazePower);
    }
    if (extras.mist !== undefined) {
      for (const layer of extras.mist) {
        layer.plane.material.opacity = layer.opacity * (1 + 0.8 * cloudiness);
      }
    }
    if (extras.shafts !== undefined) {
      extras.shafts.material.opacity = extras.shafts.opacity * (1 - 0.85 * cloudiness);
    }
  }

  let toneMapping = THREE.ACESFilmicToneMapping;
  if (settings.toneMapping === "neutral") {
    toneMapping = THREE.NeutralToneMapping;
  }

  return {
    group,
    fog,
    renderLook: { toneMapping, exposure: settings.exposure, hasShadows, hasOwnLights: true },
    skyColour: settings.horizon,
    lighting: {
      skyColour: settings.hemisphereSky,
      groundColour: settings.hemisphereGround,
      intensity: settings.hemisphereIntensity,
      sunColour: settings.sunColour,
      sunPosition: settings.sunPosition,
      sunIntensity: settings.sunIntensity,
    },
    waterLook: {
      zenith: settings.zenith,
      horizon: settings.horizon,
      sunDirection: settings.sunDirection,
      sunColour: settings.sunColour,
      glowStrength: settings.glowStrength,
      shoreColour: settings.shoreColour,
    },
    shoreSeed: settings.seed,
    bobberArea: { centreX: 0, centreZ: -9.8, halfWidth: 2.6, halfDepth: 1.2, minimumDistance: 8.5, maximumDistance: 11.5 },
    bankArea: { centreX: 0, centreZ: -2.12, halfWidth: 0.6, halfDepth: 0.14 },
    heightAt: terrain.heightAt,
    shoreDistance: terrain.shoreDistance,
    depthMap: terrain.depthMap,
    sky,
    water,
    update,
    setWeatherLook,
    // Shows more fish shadows as the Focused Fishing meter fills (0 to 5).
    setFocusTier(tier) {
      visibleShadows = Math.min(tier * 2, shadows.length);
      for (let index = 0; index < shadows.length; index += 1) {
        shadows[index].visible = index < visibleShadows;
      }
    },
    // Turns reduced motion on or off (sky, plants, waterfall and slabs stop).
    setReducedMotion(flag) {
      reduced = flag;
    },
    // Lowers the pond's detail without rebuilding it (the frame rate is
    // too low): below high, shadows go; on low, grass and reeds also thin to 30%.
    setQuality(nextQuality) {
      quality = nextQuality;
      sun.castShadow = false;
      if (nextQuality !== "low") {
        return;
      }
      group.traverse(function thinOut(object) {
        if (object.isInstancedMesh === true && object.material.customProgramCacheKey !== undefined) {
          const key = object.material.customProgramCacheKey();
          if (key === "fishing-sway-grass" || key === "fishing-sway-reeds") {
            object.count = Math.ceil(object.count * 0.3);
          }
        }
      });
    },
    // Copies the gear's ripple rows ({ x, y, z, w }) into the old water shader.
    setRipples(rows) {
      for (let index = 0; index < RIPPLE_SLOTS; index += 1) {
        rippleCentres[index].set(rows[index].x, rows[index].y);
        rippleAges[index] = rows[index].z;
        rippleStrengths[index] = rows[index].w;
      }
    },
    // Frees the pond's geometries, materials, textures and the sun's shadow map.
    dispose() {
      disposeObjectTree(group);
      water.mesh.material.dispose();
      terrain.dispose();
      sun.dispose();
      kit.dispose();
    },
  };
}

// Fishing: the ponds as realistic 3D places. The Outskirts is put together
// here; every other pond has its own files in ponds/ (what builds it, and how
// it looks and sounds).
//
// Every pond is built from code (no pictures are downloaded): a sky with
// drifting cloud (scene-sky.js), a low sun that casts soft shadows, thick
// coloured haze (exp² fog), one smooth textured ground with a wet, glossy
// shoreline (scene-terrain.js), swaying grass, reeds and card-built trees
// (scene-plants.js), smooth mossy rocks and each place's own landmarks (the
// Outskirts' are the Trostland church, its town and the Shard of the Traveler
// on the far shore). Textures are painted in textures.js. All sizes are in
// metres. The camera stands at about (0, 1.7, 0.2) looking toward -z; the
// bobber lands 8 to 12 m out.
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
import { WATER_LEVEL, fractalNoise, makeStoneMaterial, makeTerrain, smoothStep } from "./scene-terrain.js";
import { addGrass, addMist, addReeds, addRidges, addRocks, capFog, countFor, isInPlayLane, pickSpots, shadeColour } from "./scene-parts.js";
import { addEdzBackdrop, keepCardNormals, makeSkyLitQuads } from "./ponds/edz-backdrop.js";
import { addTrostlandChurch } from "./ponds/edz-church.js";
import { addTrostlandTown } from "./ponds/edz-town.js";
import { PLACE_LOOKS } from "./ponds/looks.js";
import { PLACE_BUILDERS } from "./ponds/builders.js";
import { makeSwayUniforms, placeMany, makeCardSpruce, makeBroadleafTree, makeCardMaterial } from "./scene-plants.js";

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
    // Looks up a little more than elsewhere, so the church can stand tall. The
    // fish land a little further out for it, clear of the button.
    seed: 11, cameraPitch: -0.2, fishBankZ: -2.42,
    toneMapping: "aces", exposure: 1.1,
    // From the right, over the player's shoulder: it lights the church's front.
    sunDirection: [0.66, 0.55, 0.42], sunColour: "#ffe8c8", sunIntensity: 2.4,
    hemisphereSky: "#c9d6df", hemisphereGround: "#4a5238", hemisphereIntensity: 1.25,
    zenith: "#5a80a6", horizon: "#a9c0d1", hazeColour: "#a6bccb", hazeFalloff: 9.0,
    glowColour: "#fff0d8", glowStrength: 0.45, sunDisc: 0.0,
    cloudLit: "#dbe4ea", cloudShade: "#8799a8", cumulus: 0.6, cirrus: 0.4, cloudCoverage: 0.36,
    fogColour: "#a3b7c5", fogDensity: 0.0105, landmarkHaze: 0.5,
    rainCloudLit: "#8f949d", rainCloudShade: "#4d525e", rainFog: "#8f9aa3",
    grassLow: "#26331d", grassHigh: "#66733f", grassDry: "#9a8f62",
    dirtLow: "#3b3226", dirtHigh: "#6b5c48", mudLow: "#2a241c", mudHigh: "#4a4034",
    rockLow: "#5f625b", rockHigh: "#a3a49a", moss: "#43562f", litter: ["#6b5434", "#7d6a3e", "#4f4229"],
    dirtAmount: 0.13, pondDepth: 2.6, hillHeight: 3, bumpHeight: 0.18, hasHillyFarShore: true,
    tuftBase: "#2a3820", tuftTip: "#8a9256", reedBase: "#3f4a26", reedTip: "#9a9a56", reedHead: "#5a3a22",
    // What the water mirrors of the far shore: trees and pale stone together.
    shoreColour: "#3b443c",
    waterDeep: "#243d3b", waterShallow: "#3f5e56", waterSky: "#9fb3bd", waterGlow: "#000000", waterSheen: "#4d6b63",
    sheenAmount: 0.0, glowAmount: 0.0, fogNear: 20, fogFar: 140,
  },
};

// The hidden old water's colours for the ponds in ponds/, which never show it.
const OLD_WATER = {
  waterDeep: "#1f2a1c", waterShallow: "#34411f", waterSky: "#9bd0a0", waterGlow: "#000000", waterSheen: "#7c8a2e",
  sheenAmount: 0, glowAmount: 0, fogNear: 10, fogFar: 90,
};

// The sky and shore colours a place gives its water to mirror, where they
// differ from the ones round it (Vex milk under a green sky stays grey).
function waterColoursFor(pondId) {
  const colours = {};
  const place = PLACE_LOOKS[pondId];
  if (place === undefined || place.water === undefined) {
    return colours;
  }
  for (const key of ["zenith", "horizon", "sunColour", "glowStrength", "shoreColour"]) {
    if (place.water[key] !== undefined) {
      colours[key] = place.water[key];
    }
  }
  return colours;
}

// A pond's settings, with the pond-id fallback to the first pond.
function settingsFor(pondId) {
  const found = POND_SETTINGS[pondId];
  if (found === undefined && PLACE_LOOKS[pondId] !== undefined) {
    return Object.assign({}, OLD_WATER, PLACE_LOOKS[pondId].scene);
  }
  if (found === undefined) {
    return POND_SETTINGS.edz;
  }
  return found;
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
    "  float fresnel = pow(max(1.0 - max(dot(normal, viewDirection), 0.0), 0.0), 3.0);",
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
    "      float outer = (gap - radius) * 7.0;",
    "      float inner = (gap - radius * 0.62) * 9.0;",
    "      float ring = exp(-outer * outer) + 0.55 * exp(-inner * inner);",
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
/* The Outskirts (EDZ)                                                  */
/* ------------------------------------------------------------------ */

// The Outskirts' view is measured in "shares": metres to the right for each
// metre away from the player, so a share is the same place in the picture at
// any distance. An upright phone sees -0.27 to 0.27, a wide screen about -1.07
// to 1.07. Only the spruces placed by hand stand in the open view, where the
// Trostland is: the town, the hill and the Shard on the left, the church at
// 0.17, and more of the town on the right.
const EDZ_OPEN_VIEW = { left: -0.98, right: 0.98 };
// The tall ragged spruces with bare trunks: [share, z, height in metres].
// None crosses the church's tower or its transept.
const EDZ_TALL_SPRUCES = [
  [-0.94, -46, 14.5], [-0.84, -52, 9], [-0.505, -57, 12], [-0.335, -54, 13], [-0.125, -58, 6.6], [-0.004, -60, 6.2], [0.05, -57, 7.8],
];
// What turns the green leaf cards amber, as [red, green, blue] shares.
const EDZ_AMBER_TINT = [1.55, 0.86, 0.5];
// The amber young trees: [share, z, size], 1 being 9 m tall.
const EDZ_AMBER_TREES = [[-0.475, -58, 0.62], [-0.365, -56, 0.52], [-0.62, -56, 0.5], [0.56, -56, 0.5], [-1.02, -40, 0.7]];
// Full spruces down to the ground: [share, z, size], 1 being 10 m tall.
const EDZ_FULL_SPRUCES = [[0.39, -52, 1.02], [0.47, -57, 0.74], [0.345, -60, 0.5], [-0.075, -66, 0.36], [-0.7, -58, 0.62], [0.72, -52, 0.66], [0.9, -50, 1.05], [0.285, -70, 0.42]];

// True where something `reach` metres wide to each side would stand in the
// Outskirts' open view.
function isInEdzOpenView(pointX, pointZ, reach) {
  const away = 0.2 - pointZ;
  return pointX + reach > EDZ_OPEN_VIEW.left * away && pointX - reach < EDZ_OPEN_VIEW.right * away;
}

// Keeps the haze over the far bank and its plants no thicker than over the
// buildings behind them, so nothing seems to float above the ground in a storm.
function capEdzHaze(context, material) {
  const haze = { value: 0.4 };
  context.hazeUniforms.push({ uniform: haze, base: 0.4 });
  return capFog(material, haze);
}

// What the ground's shader does differently on the far bank: the grass is
// read again much broader and turned, so its tile (2.5 m) never shows as a
// pattern there, and the average colour stands in for the tile itself.
const EDZ_FAR_BANK = [
  "float bankAway = smoothstep(18.0, 42.0, length(cameraPosition - groundWorld));",
  "if (bankAway > 0.0) {",
  "  vec2 broadPoint = vec2(groundWorld.x * 0.8 - groundWorld.z * 0.6, groundWorld.x * 0.6 + groundWorld.z * 0.8);",
  "  float broad = dot(texture2D(grassMap, broadPoint * 0.13).rgb, vec3(0.3333)) / detailMean.x;",
  "  vec3 meadow = mix(texture2D(grassMap, groundPoint, 5.0).rgb * grassTint, texture2D(dirtMap, groundPoint, 5.0).rgb, dirtWeight * 0.6);",
  "  meadow *= mix(1.0, clamp(broad, 0.45, 1.8), 0.8) * mottle * (1.0 - 0.25 * wetness);",
  "  landColour = mix(landColour, meadow, bankAway * (1.0 - shoreWeight) * (1.0 - rockWeight) * 0.9);",
  "}",
  "diffuseColor.rgb *= landColour;",
].join("\n");
// On high the light would lay a pale shine over grass seen this flat, and
// bleach it to sand. Far grass has none.
const EDZ_FAR_SHINE = [
  "#include <lights_physical_fragment>",
  "float farShine = 1.0 - smoothstep(14.0, 38.0, length(vViewPosition));",
  "material.specularColorBlended *= farShine;",
  "material.specularColor *= farShine;",
  "material.specularF90 *= farShine;",
].join("\n");

// Finishes the ground for this pond (see EDZ_FAR_BANK and EDZ_FAR_SHINE).
function finishEdzGround(context, material) {
  const earlier = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey();
  material.onBeforeCompile = function addFarBank(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace("diffuseColor.rgb *= landColour;", EDZ_FAR_BANK)
      .replace("#include <lights_physical_fragment>", EDZ_FAR_SHINE);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "outskirts-" + earlierKey;
  };
  capEdzHaze(context, material);
}

// Colours a spruce's bare leading shoot like its needles, and draws it in, so
// that no pale spike stands on top of the tree.
function darkenSpruceTop(trunk) {
  const position = trunk.getAttribute("position");
  const colour = trunk.getAttribute("color");
  for (let index = 0; index < position.count; index += 1) {
    if (position.getY(index) > 8.7) {
      colour.setXYZ(index, 0.035, 0.06, 0.03);
      position.setY(index, 8.7 + (position.getY(index) - 8.7) * 0.8);
    }
  }
}

// The spruces on this side of the houses, as swaying cards on real trunks:
// thick at the sides, and the few placed by hand in front of the Trostland.
function addEdzNearSpruces(THREE, context) {
  const { group, random, quality, terrain, kit, sway } = context;
  const crownMaterial = capEdzHaze(context, keepCardNormals(makeCardMaterial(THREE, kit.needleCard(["#1c2e1c", "#5d7a48"], 5), sway, 0.006, "spruce")));
  const trunkMaterial = capEdzHaze(context, new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.95 }));
  // One spruce for placeMany, `size` 1 being 10 m tall and `girth` its spread.
  function planted(pointX, pointZ, size, girth) {
    const colour = new THREE.Color().setRGB(0.8 + random() * 0.35, 0.85 + random() * 0.3, 0.75 + random() * 0.25);
    terrain.darkenAround(pointX, pointZ, 2.2 * girth, 0.5);
    return { x: pointX, y: terrain.heightAt(pointX, pointZ) - 0.15, z: pointZ, sx: girth, sy: size, sz: girth, rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.06, tiltZ: (random() - 0.5) * 0.06, colour };
  }
  // Adds the trees of one shape.
  function addStand(spruce, trees) {
    const crowns = placeMany(THREE, group, spruce.crown, crownMaterial, trees);
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    placeMany(THREE, group, spruce.trunk, trunkMaterial, trees).castShadow = true;
  }
  const full = [];
  for (const place of EDZ_FULL_SPRUCES) {
    // Two in one place, turned differently, make one thick tree.
    full.push(planted(place[0] * (0.2 - place[1]), place[1], place[2], place[2] * 1.15));
    full.push(planted(place[0] * (0.2 - place[1]), place[1], place[2] * 0.93, place[2] * 1.05));
  }
  const spots = pickSpots(random, countFor(quality, 28, 20, 9), { minimumX: -70, maximumX: 70, nearZ: -3, farZ: -56 }, function onLand(pointX, pointZ) {
    return terrain.shoreDistance(pointX, pointZ) > 1.2 && !isInPlayLane(pointX, pointZ) && Math.abs(pointX) > 8 && !isInEdzOpenView(pointX, pointZ, 0);
  });
  for (const spot of spots) {
    const size = 0.6 + random() * 0.75;
    full.push(planted(spot.x, spot.z, size, size * (0.72 + random() * 0.3)));
  }
  const fullSpruce = makeCardSpruce(THREE, random, { whorls: countFor(quality, 16, 12, 9), branchesPerWhorl: countFor(quality, 5, 5, 4), barkColour: "#4a3d30" });
  darkenSpruceTop(fullSpruce.trunk);
  addStand(fullSpruce, full);
  // The tall ones are the same tree with its crown drawn up the trunk.
  const ragged = makeCardSpruce(THREE, random, { whorls: countFor(quality, 17, 13, 10), branchesPerWhorl: countFor(quality, 4, 4, 3), barkColour: "#5a4636" });
  ragged.crown.translate(0, -10, 0);
  ragged.crown.scale(0.62, 0.74, 0.62);
  ragged.crown.translate(0, 10, 0);
  darkenSpruceTop(ragged.trunk);
  const tall = [];
  for (const place of EDZ_TALL_SPRUCES) {
    const girth = 0.6 + place[2] * 0.045;
    tall.push(planted(place[0] * (0.2 - place[1]), place[1], place[2] / 10, girth));
    if (quality !== "low") {
      // A second crown turned differently, or the thin top would be only a pole.
      tall.push(planted(place[0] * (0.2 - place[1]), place[1], place[2] / 10.6, girth * 0.9));
    }
  }
  addStand(ragged, tall);
}

// The forest behind the houses, as painted trees on crossed quads, always in
// the haze. Two paintings, so no two neighbours
// need look alike.
function addEdzFarForest(THREE, context) {
  const { group, random, quality, terrain, kit } = context;
  const stands = [[], []];
  const spots = pickSpots(random, countFor(quality, 330, 220, 130), { minimumX: -150, maximumX: 150, nearZ: -44, farZ: -150 }, function farLand(pointX, pointZ) {
    if (terrain.shoreDistance(pointX, pointZ) < 2) {
      return false;
    }
    // Clear of every building: beside the town or well behind it.
    return Math.abs(pointX) > 100 || pointZ < -120;
  });
  for (let index = 0; index < spots.length; index += 1) {
    const spot = spots[index];
    let height = 9 + random() * 9;
    if (isInEdzOpenView(spot.x, spot.z, 1)) {
      // Low enough to leave the hill and the Shard in sight.
      height = 5 + random() * 4;
    }
    const width = height * (0.36 + random() * 0.12);
    stands[index % 2].push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.3, z: spot.z, sx: width, sy: height, sz: width, rotation: random() * 6.3, colour: shadeColour(THREE, 0.75 + random() * 0.4) });
  }
  const geometry = makeSkyLitQuads(THREE);
  for (let stand = 0; stand < stands.length; stand += 1) {
    const map = kit.spruceSilhouette(["#1c2c1e", "#5b7648"], 9 + stand);
    const material = capEdzHaze(context, keepCardNormals(new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide })));
    placeMany(THREE, group, geometry, material, stands[stand]);
  }
}

// Young trees turned amber among the spruces, and leafy bushes along the far
// bank. The church's own foreground is left clear.
function addEdzLeafyPlants(THREE, context) {
  const { group, random, quality, terrain, kit, sway } = context;
  const leafMaterial = capEdzHaze(context, keepCardNormals(makeCardMaterial(THREE, kit.foliageCard(["#5d6438", "#7f7f45", "#4c5630"], 13), sway, 0.012, "birch")));
  const amber = makeBroadleafTree(THREE, random, { height: 9, trunkRadius: 0.2, branches: 4, spread: 2.2, rise: 0.5, cardsPerClump: 9, cardSize: 1.8, clumpWidth: 2.2, clumpHeight: 1.6, cardTilt: 1.2, barkColour: "#6b5f50", barkTopColour: "#7a6c5a" });
  const ambers = [];
  for (const place of EDZ_AMBER_TREES) {
    const pointX = place[0] * (0.2 - place[1]);
    ambers.push({ x: pointX, y: terrain.heightAt(pointX, place[1]) - 0.1, z: place[1], scale: place[2], rotation: random() * 6.3, colour: new THREE.Color().setRGB(EDZ_AMBER_TINT[0], EDZ_AMBER_TINT[1], EDZ_AMBER_TINT[2]) });
  }
  placeMany(THREE, group, amber.crown, leafMaterial, ambers).castShadow = true;
  const amberTrunkMaterial = capEdzHaze(context, new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.8 }));
  placeMany(THREE, group, amber.trunk, amberTrunkMaterial, ambers).castShadow = true;
  // The bushes are only the leaves of a tree about as high as a knee.
  const bush = makeBroadleafTree(THREE, random, { height: 0.9, trunkRadius: 0.03, branches: 4, spread: 0.7, rise: 0.2, cardsPerClump: 4, cardSize: 1.0, clumpWidth: 0.9, clumpHeight: 0.6, cardTilt: 1.2, barkColour: "#4a3d30", barkTopColour: "#4a3d30" });
  bush.trunk.dispose();
  const bushes = [];
  const bushSpots = pickSpots(random, countFor(quality, 90, 55, 26), { minimumX: -62, maximumX: 62, nearZ: -38, farZ: -66 }, function onFarBank(pointX, pointZ) {
    // In drifts, as they seed themselves.
    return terrain.shoreDistance(pointX, pointZ) > 1.2 && fractalNoise(pointX * 0.12, pointZ * 0.12, 71, 2) > 0.5 && (pointX < -4 || pointX > 19 || pointZ > -47);
  });
  for (const spot of bushSpots) {
    const size = 0.5 + random() * 0.7;
    bushes.push({ x: spot.x, y: terrain.heightAt(spot.x, spot.z) - 0.1, z: spot.z, sx: size * 1.25, sy: size, sz: size * 1.25, rotation: random() * 6.3, colour: shadeColour(THREE, 0.7 + random() * 0.4) });
  }
  // The amber trees bush out down to the ground.
  for (const tree of ambers) {
    for (const side of [-0.7, 0.5]) {
      const size = tree.scale * 2.1;
      bushes.push({ x: tree.x + side * tree.scale * 2, y: tree.y, z: tree.z + 0.4, sx: size * 0.9, sy: size * 1.15, sz: size * 0.9, rotation: random() * 6.3, colour: tree.colour });
    }
  }
  placeMany(THREE, group, bush.crown, leafMaterial, bushes);
}

// The Outskirts: a forest lake with the Trostland on its far shore, the ruined
// church and town of Destiny 2's European Dead Zone. Behind them are the green
// hill with its pylons and the Shard of the Traveler (see ponds/edz-*.js).
function buildEdz(THREE, context) {
  finishEdzGround(context, context.terrain.mesh.material[0]);
  addEdzNearSpruces(THREE, context);
  addEdzFarForest(THREE, context);
  addEdzLeafyPlants(THREE, context);
  addTrostlandChurch(THREE, context);
  addTrostlandTown(THREE, context);
  addEdzBackdrop(THREE, context);
  // Both stand behind the hill, so nothing cuts across it.
  addRidges(THREE, context, "#3a5040", [
    { x: 20, y: 0, z: -215, width: 560, baseHeight: 8, amplitude: 20, treeLine: 1.6, haze: 0.66 },
    { x: -30, y: 0, z: -265, width: 660, baseHeight: 14, amplitude: 30, treeLine: 2, haze: 0.8 },
  ]);
  addReeds(THREE, context, [290, 220, 105], true);
  addRocks(THREE, context, { water: 6, shore: countFor(context.quality, 22, 16, 10), bank: 6, pebbles: countFor(context.quality, 50, 35, 18) });
  // It fades out over the water, before the rising bank would cut it off in a line.
  context.extras.mist = addMist(THREE, context, [{ colour: "#d8e0e4", opacity: 0.12, height: 0.6, nearZ: -20, farZ: -48, width: 140, speed: 1 }]);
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

// The side of the sun's shadow picture. Ultra's is twice as fine, but not on phones and
// tablets, where one that big can use up the memory a page may have.
function shadowSizeFor(quality) {
  if (quality === "ultra" && !window.matchMedia("(pointer: coarse)").matches) {
    return 4096;
  }
  return 2048;
}

// Builds one pond. Returns:
//   group                  add to the scene (it holds the pond's own lights)
//   fog                    a plain exp² fog object for scene.fog
//   renderLook             { toneMapping, exposure, hasShadows, hasOwnLights }
//                          for the renderer (scene.js loadPond)
//   skyColour              the background clear colour
//   lighting               the old light settings (kept for older callers)
//   waterLook              the sky, sun and shore colours for scene-water.js
//   shoreSeed              the seed that wobbles the shore
//   deck                   the deck the player stands on, or undefined
//   castLimits             [left, right]: how far to each side there is open water
//                          to cast into, or undefined
//   bobberArea, bankArea   where the bobber lands and the fish lies
//   heightAt(x, z)         the ground's height there (metres)
//   bankHeightAt(x, z)     the height a landed fish lies at, where the bank has
//                          its own surface over the ground, or undefined
//   isDryAt(x, z)          whether land of the pond's own stands out of the
//                          water there, or undefined
//   shoreDistance(x, z)    metres from the water's edge, + on land
//   depthMap               { texture, box, metres } (see scene-terrain.js)
//   water                  the old water mesh (hidden once scene-water.js runs)
//   update(totalSeconds), setFocusTier(tier), setReducedMotion(flag),
//   setRipples(rows), setQuality(quality), setWeatherLook(look), dispose()
// `options`: { quality: "ultra" | "high" | "medium" | "low", isReducedMotion,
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
  // Ultra has the same trees, stones and pictures as high; its extras are finer shadows,
  // clouds and ground, on top of the scene's own (scene.js).
  let contentQuality = quality;
  if (quality === "ultra") {
    contentQuality = "high";
  }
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
  const hasShadows = quality === "high" || quality === "ultra";
  if (hasShadows) {
    sun.castShadow = true;
    const shadowSize = shadowSizeFor(quality);
    sun.shadow.mapSize.set(shadowSize, shadowSize);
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
  const water = makeWater(THREE, settings, contentQuality, fog);
  group.add(water.mesh);
  const terrain = makeTerrain(THREE, settings, contentQuality, textures);
  group.add(terrain.mesh);
  const wetness = { value: 0 };
  const stone = makeStoneMaterial(THREE, { map: textures.rock, mossMap: textures.moss, mossAmount: 0.85, mossStart: 0.45, scale: 0.35, strata: 0, wetBand: 1, colour: "#ffffff", roughness: 0.88, isLow: quality === "low" }, wetness);
  const sway = makeSwayUniforms();
  const context = { group, settings, random, quality: contentQuality, terrain, kit, textures, stone, wetness, sway, sky, extras, hazeUniforms: [], isToneMappedLater: sceneColourFor !== null };
  if (PLACE_BUILDERS[pondId] !== undefined) {
    PLACE_BUILDERS[pondId](THREE, context);
  } else {
    buildEdz(THREE, context);
  }
  if (settings.hasGrass !== false) {
    addGrass(THREE, context);
  }
  if (settings.deck !== undefined && settings.deck.isAfloat !== true) {
    // A deck to stand on in place of the bank: the builder draws it.
    terrain.mesh.visible = false;
  }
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
  let flashParts = [0.85, 0.88, 1.0];
  if (settings.flashColour !== undefined) {
    flashParts = settings.flashColour;
  }
  const flashColour = new THREE.Color(flashParts[0], flashParts[1], flashParts[2]);
  // How grey the sky turns under rain clouds, as a share of the usual.
  let greyness = 1;
  if (settings.stormGreyness !== undefined) {
    greyness = settings.stormGreyness;
  }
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
    if (extras.animate !== undefined) {
      extras.animate(clock);
    }
    if (extras.fishingSet !== undefined) {
      extras.fishingSet.animate(clock);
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
    overcastColour(uniforms.zenithColour.value.copy(clear.zenith), 0.7 * greyness * cloudiness, 0.3 * cloudiness + 0.15 * storminess, greyScratch);
    overcastColour(uniforms.horizonColour.value.copy(clear.horizon), 0.65 * greyness * cloudiness, 0.32 * cloudiness + 0.12 * storminess, greyScratch);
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
    if (extras.setWeather !== undefined) {
      extras.setWeather({ cloudiness, wetness: wetnessLevel, storminess, lightningGlow, gust });
    }
    if (extras.fishingSet !== undefined) {
      extras.fishingSet.setWeather({ storminess });
    }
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

  let fishBankZ = -2.12;
  if (settings.fishBankZ !== undefined) {
    fishBankZ = settings.fishBankZ;
  }
  return {
    group,
    fog,
    renderLook: { toneMapping, exposure: settings.exposure, hasShadows, hasOwnLights: true },
    skyColour: settings.horizon,
    cameraPitch: settings.cameraPitch,
    lighting: {
      skyColour: settings.hemisphereSky,
      groundColour: settings.hemisphereGround,
      intensity: settings.hemisphereIntensity,
      sunColour: settings.sunColour,
      sunPosition: settings.sunPosition,
      sunIntensity: settings.sunIntensity,
    },
    waterLook: Object.assign({
      zenith: settings.zenith,
      horizon: settings.horizon,
      sunDirection: settings.sunDirection,
      sunColour: settings.sunColour,
      glowStrength: settings.glowStrength,
      shoreColour: settings.shoreColour,
    }, waterColoursFor(pondId)),
    shoreSeed: settings.seed,
    deck: settings.deck,
    castLimits: settings.castLimits,
    bobberArea: { centreX: 0, centreZ: -9.8, halfWidth: 2.6, halfDepth: 1.2, minimumDistance: 8.5, maximumDistance: 11.5 },
    bankArea: { centreX: 0, centreZ: fishBankZ, halfWidth: 0.6, halfDepth: 0.14 },
    heightAt: terrain.heightAt,
    bankHeightAt: extras.bankHeightAt,
    isDryAt: extras.isDryAt,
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
      if (nextQuality === "ultra" || nextQuality === "high") {
        return;
      }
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

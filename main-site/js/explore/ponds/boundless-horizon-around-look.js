// Explore: what the land round the Boundless Horizon is painted with: the
// garden's rock, moss and pale stone in this place's own green air, the bright
// hazy sky behind the terrace, the great flat mountain on the horizon, and the
// falls, which here come down the cliff in three steps.
//
// The numbers in brackets are the pictures the look follows.

import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";
import { textureFrom } from "../../fishing/scene-paintings.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { placeInShot } from "../../fishing/ponds/boundless-horizon-parts.js";
import { makeGardenMaterial } from "./sanctified-mind-around-look.js";
import { paintCloudCover } from "./nessus-around-clouds.js";

// The clouds deep down in the canyon (see mist-sea.js): green haze.
export const MIST_SEA = { level: 31, halfWidth: 128, halfDepth: 128, middleZ: -20, white: "#b6e4c6", gap: "#86c09c", paintClouds: paintCloudCover };

// Where Fishing's angler has his eye: the painted sheets are right from here.
export const RIM_EYE = [0, 1.7, 0.2];

/* ------------------------------------------------------------------ */
/* Stone, moss and air                                                  */
/* ------------------------------------------------------------------ */

// How far the canyon's stone begins behind the terrace: from here on tops carry
// flowers and walls have the joints of giant blocks.
const CANYON_LINES = [
  "// The canyon: sheer pale walls of giant blocks, stained and joined, under",
  "// flat tops full of flowers (09, 10).",
  "float gardenCanyon = step(1.99, gardenPlace.z) * step(1.5, gardenPlace.w);",
  "if (gardenCanyon > 0.5) {",
  "  vec3 gardenSpread = texture2D(gardenMoss, gardenWorld.xz * 0.021).rgb;",
  "  vec3 gardenNear = texture2D(gardenMoss, gardenWorld.zx * 0.31).rgb;",
  "  if (gardenUp > 0.6) {",
  "    float gardenPatch = texture2D(gardenMoss, gardenWorld.xz * 0.0047 + 0.3).g;",
  "    float gardenDots = texture2D(gardenMoss, gardenWorld.xz * 0.37).g + texture2D(gardenMoss, gardenWorld.zx * 0.83).g;",
  "    // Drifts of white and of red flowers with green between them (09, 14).",
  "    float gardenDrift = texture2D(gardenMoss, gardenWorld.zx * 0.0113 + 0.61).g;",
  "    vec3 gardenPetals = mix(vec3(0.58, 0.6, 0.54), vec3(0.72, 0.085, 0.06), smoothstep(0.1, 0.22, gardenPatch));",
  "    float gardenBloom = smoothstep(0.3, 0.52, gardenDots) * smoothstep(0.05, 0.16, gardenSpread.g);",
  "    gardenBloom = mix(gardenBloom * (0.35 + 0.9 * smoothstep(0.08, 0.2, gardenDrift)), (0.12 + 0.62 * smoothstep(0.1, 0.24, gardenDrift)) * (0.5 + 1.4 * texture2D(gardenMoss, gardenWorld.zx * 0.037).g), smoothstep(50.0, 140.0, gardenAway));",
  "    gardenColour = mix((0.5 * gardenSpread + 0.6 * gardenNear) * vec3(0.66, 0.8, 0.46) * (0.45 + 2.2 * gardenNear.g), gardenPetals * 0.62, gardenBloom);",
  "  } else {",
  "    float gardenLong = dot(gardenWorld.xz, normalize(vec2(-gardenNormal.z, gardenNormal.x) + 0.0001));",
  "    float gardenTall = gardenWorld.y;",
  "    float gardenBlock = floor(gardenLong / 13.0);",
  "    float gardenLine = abs(fract(gardenLong / 13.0) - 0.5) * 13.0;",
  "    float gardenStep = abs(fract((gardenTall + 5.0 * fract(gardenBlock * 0.618)) / 17.0) - 0.5) * 17.0;",
  "    float gardenWorn = texture2D(gardenPale, gardenSkin * 0.3).g;",
  "    float gardenRun = texture2D(gardenRock, vec2(gardenLong * 0.0052, gardenTall * 0.004)).g;",
  "    gardenColour = vec3(0.37, 0.43, 0.34) * (0.42 + 1.0 * gardenWorn) * (0.86 + 0.28 * fract(gardenBlock * 0.37));",
  "    gardenColour *= mix(0.6, 1.1, smoothstep(0.2, 0.5, gardenRun));",
  "    gardenColour *= 1.0 - 0.72 * smoothstep(0.34, 0.06, gardenLine) - 0.35 * smoothstep(0.22, 0.03, gardenStep) * step(0.4, fract(gardenBlock * 0.71));",
  "    // Moss hangs over the upper edge in mats of uneven length.",
  "    float gardenHang = 0.5 + 5.5 * texture2D(gardenMoss, vec2(gardenLong * 0.031, 0.4)).g * texture2D(gardenRock, vec2(gardenLong * 0.05, 0.2)).g * 2.0;",
  "    float gardenEdge = (gardenPlace.w - 10.0) - gardenTall;",
  "    float gardenMat = smoothstep(0.15, -0.35, (gardenEdge - gardenHang) / gardenHang);",
  "    gardenColour = mix(gardenColour, gardenTuft * vec3(0.55, 0.72, 0.4), gardenMat);",
  "  }",
  "}",
];

// The Vex's blue-grey lattice: rungs and small panes, some lit from behind, in
// place of the arena's rough plating; the leaning beams are open between their
// rungs (09, 12). The terrace's own stone is pale and dry, with short dark
// scratches instead of long green stains (11).
const LATTICE_LINES = [
  "if (!gardenIsRock && gardenPlace.z < 1.99) {",
  "  vec2 gardenCells = gardenPlace.xy * vec2(9.0, 7.0);",
  "  vec2 gardenPane = floor(gardenCells);",
  "  vec2 gardenEdge = abs(fract(gardenCells) - 0.5);",
  "  float gardenSharp = clamp(1.4 - 2.2 * max(length(dFdx(gardenCells)), length(dFdy(gardenCells))), 0.0, 1.0);",
  "  float gardenRung = max(smoothstep(0.3, 0.36, gardenEdge.y), smoothstep(0.36, 0.41, gardenEdge.x));",
  "  float gardenChance = fract(sin(dot(gardenPane, vec2(12.9898, 78.233))) * 43758.5453);",
  "  if (gardenPlace.w > 0.5 && gardenSharp > 0.5 && gardenRung < 0.5 && gardenChance < 0.62) {",
  "    discard;",
  "  }",
  "  float gardenLit = mix(0.42, mix(0.12 + 0.5 * step(0.8, gardenChance), 0.72, gardenRung), gardenSharp);",
  "  gardenBase = vec3(0.4, 0.5, 0.52) * gardenLit * (0.75 + 0.5 * gardenFine);",
  "  gardenGlint = 0.1 * step(0.86, gardenChance) * (1.0 - gardenRung) * gardenSharp;",
  "}",
  "if (gardenPlace.z > 1.99) {",
  "  float gardenGrey = dot(gardenBase, vec3(0.42, 0.46, 0.12));",
  "  gardenBase = mix(gardenBase, vec3(gardenGrey) * vec3(1.02, 1.0, 0.9), 0.8);",
  "  if (gardenUp > 0.6) {",
  "    vec2 gardenSlant = vec2(gardenGround.x * 0.83 + gardenGround.y * 0.55, gardenGround.y * 0.83 - gardenGround.x * 0.55);",
  "    float gardenScratch = smoothstep(0.42, 0.62, texture2D(gardenRock, gardenSlant * vec2(0.21, 0.62)).g) * smoothstep(0.16, 0.36, texture2D(gardenMoss, gardenGround * 0.08).g);",
  "    gardenBase *= 1.0 - 0.42 * gardenScratch * (1.0 - smoothstep(20.0, 60.0, gardenAway));",
  "  }",
  "}",
];

// The garden's material (see makeGardenMaterial) in this place's air: teal in
// front, a brighter green toward the canyon, and thick mist at the foot of the
// falls and deep down in the canyon. A corner of the canyon's stone is PALE and
// carries 10 + the height of its top edge as the last part of `surface`.
export function makeHorizonMaterial(THREE, { surfaces, quality, wetness }) {
  const material = makeGardenMaterial(THREE, { surfaces, quality, wetness, isBroken: false });
  const garden = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey();
  material.onBeforeCompile = function addAir(shader, renderer) {
    garden.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace("if (gardenPlace.z > 1.99 && gardenPlace.w > 0.0005) {", "if (gardenPlace.z > 1.99 && gardenPlace.w > 0.0005 && gardenPlace.w < 1.5) {")
      .replace("smoothstep(0.49, 0.52, gardenTorn)", "smoothstep(0.46, 0.62, gardenTorn) * 0.8")
      .replace("vec3 gardenInside = vec3(0.1, 0.115, 0.11)", "vec3 gardenInside = vec3(0.24, 0.27, 0.23)")
      .replace("vec3 gardenBroad = texture2D", LATTICE_LINES.join("\n") + "\nvec3 gardenBroad = texture2D")
      .replace("gardenColour *= 0.42 + 0.58 * smoothstep(-0.2, 0.7, gardenWorld.y);", CANYON_LINES.join("\n") + [
        "",
        "// Only what stands in the pool is dark at its foot.",
        "float gardenPool = smoothstep(1.4, -0.5, gardenWorld.z) * smoothstep(-1.4, -0.6, gardenWorld.y);",
        "gardenPool *= smoothstep(0.0, 4.0, gardenWorld.z - mix(-78.0, -92.0, smoothstep(8.0, 24.0, gardenWorld.x)));",
        "gardenColour *= mix(1.0, 0.5 + 0.5 * smoothstep(-0.2, 0.6, gardenWorld.y), gardenPool);",
      ].join("\n"))
      .replace("vec3 gardenTuft = texture2D", [
        "if (gardenIsRock) {",
        "  // Deep cracks and dry backs in the splintered rock, and moss that hangs",
        "  // thick on its lower half (02, 08).",
        "  gardenBase *= 0.56 + 0.74 * smoothstep(0.1, 0.6, gardenFine);",
        "  // The low sun only reaches the upper half of the cliff of the falls (02).",
        "  float gardenSun = smoothstep(-40.0, -56.0, gardenWorld.z) * smoothstep(30.0, 14.0, gardenWorld.x);",
        "  gardenBase *= mix(vec3(1.0), mix(vec3(0.5, 0.58, 0.56), vec3(1.2, 1.14, 0.96), smoothstep(10.0, 40.0, gardenWorld.y)), gardenSun);",
        "  gardenAmount = min(1.0, gardenAmount + 0.3 * smoothstep(34.0, 8.0, gardenWorld.y) * smoothstep(-34.0, -46.0, gardenWorld.z) * smoothstep(56.0, 40.0, gardenWorld.x));",
        "}",
        "vec3 gardenTuft = texture2D",
      ].join("\n"))
      .replace("float gardenDepth = fogDensity * vFogDepth * 0.78;", "float gardenBack = smoothstep(-0.1, 0.75, (gardenWorld.z - cameraPosition.z) / max(gardenAway, 0.01));\n  float gardenDepth = fogDensity * vFogDepth * mix(0.62, 0.9, gardenBack);")
      .replace("float gardenMist = 0.8 * exp(-max(gardenWorld.y + 0.2, 0.0) / 5.5) * smoothstep(20.0, 110.0, vFogDepth * fogDensity / 0.0085);", [
        "float gardenMist = 0.6 * exp(-max(gardenWorld.y + 0.2, 0.0) / 9.0) * smoothstep(26.0, 90.0, vFogDepth) * smoothstep(-2.0, -0.4, gardenWorld.y);",
        "  // It only lies in the basin, not round the back or in the canyon.",
        "  float gardenRear = mix(-76.0, -90.0, smoothstep(8.0, 24.0, gardenWorld.x));",
        "  gardenMist *= smoothstep(gardenRear - 2.0, gardenRear + 4.0, gardenWorld.z) * smoothstep(22.0, 10.0, gardenWorld.z) * smoothstep(74.0, 68.0, gardenWorld.x) * smoothstep(-52.0, -46.0, gardenWorld.x);",
        "  gardenMist = max(gardenMist, 0.94 * smoothstep(2.0, -27.0, gardenWorld.y) * smoothstep(6.0, 60.0, vFogDepth));",
      ].join("\n"))
      .replace("vec3 gardenAir = mix(fogColor, vec3(0.2, 0.25, 0.29) * (1.0 - 0.62 * gardenWetness), 0.7 * smoothstep(-0.2, 0.9, (gardenWorld.z - cameraPosition.z) / gardenAway));", "vec3 gardenAir = mix(fogColor, fogColor * vec3(1.75, 1.42, 1.12), gardenBack);")
      .replace("vec3 gardenLow = gardenAir * 1.35 + vec3(0.02, 0.025, 0.035);", "vec3 gardenLow = gardenAir * 1.12;")
      .replace("gardenLow = mix(gardenLow, vec3(0.3, 0.12, 0.08), 0.55 * gardenRust);", "");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "boundless-" + earlierKey;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Blossom                                                              */
/* ------------------------------------------------------------------ */

// Paints this place's own blossom over the quarter of the garden's leaves where
// it is: bunches of pink-white flowers on thin crooked dark-red twigs (03, 09).
export function paintBlossom(texture, random) {
  const canvas = texture.image;
  const half = canvas.width / 2;
  const pen = canvas.getContext("2d");
  pen.clearRect(half, 0, half, half);
  const middle = [half * 1.5, half * 0.5];
  const ends = [[half * 1.5, half * 0.5]];
  pen.lineCap = "round";
  for (let twig = 0; twig < 11; twig += 1) {
    let turn = (twig / 11) * Math.PI * 2 + random() * 0.4;
    let x = middle[0];
    let y = middle[1];
    for (let piece = 0; piece < 5; piece += 1) {
      const long = half * (0.05 + random() * 0.045);
      const nextX = x + Math.cos(turn) * long;
      const nextY = y + Math.sin(turn) * long;
      pen.strokeStyle = "rgb(86, 34, 32)";
      pen.lineWidth = Math.max(1, half * 0.011 * (1 - piece * 0.15));
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(nextX, nextY);
      pen.stroke();
      x = nextX;
      y = nextY;
      turn += (random() - 0.5) * 1.3;
      ends.push([x, y]);
    }
  }
  // Bunches: dusky flowers first, pale ones over them.
  for (let layer = 0; layer < 3; layer += 1) {
    for (const end of ends) {
      for (let flower = 0; flower < 5; flower += 1) {
        const away = half * 0.055 * Math.sqrt(random());
        const turn = random() * Math.PI * 2;
        const light = 0.62 + layer * 0.15 + random() * 0.16;
        const pink = random() * 26;
        pen.fillStyle = "rgb(" + Math.round(Math.min(255, 224 * light)) + ", " + Math.round((222 - pink) * light) + ", " + Math.round((230 - pink * 0.6) * light) + ")";
        const x = end[0] + Math.cos(turn) * away;
        const y = end[1] + Math.sin(turn) * away;
        const first = random() * 6;
        for (let petal = 0; petal < 5; petal += 1) {
          pen.beginPath();
          pen.ellipse(x + Math.cos(first + petal * 1.257) * half * 0.011, y + Math.sin(first + petal * 1.257) * half * 0.011, half * 0.011, half * 0.0065, first + petal * 1.257, 0, Math.PI * 2);
          pen.fill();
        }
      }
    }
  }
  texture.needsUpdate = true;
  return texture;
}

// Paints this place's hanging moss over the quarter with the vines: a dense
// ragged fringe, longest in its middle, with a few longer strands (03, 07).
export function paintHangingMoss(texture, random) {
  const canvas = texture.image;
  const half = canvas.width / 2;
  const pen = canvas.getContext("2d");
  pen.clearRect(0, half, half, half);
  for (let strand = 0; strand < 40; strand += 1) {
    const across = 0.05 + 0.9 * random();
    const middle = Math.sin(Math.PI * across);
    let end = half * (0.12 + 0.42 * middle * random() + 0.12 * random());
    if (strand % 6 === 0) {
      end = half * (0.4 + 0.52 * middle * random());
    }
    let x = across * half;
    const light = 0.5 + random() * 0.7;
    for (let down = half * 0.012; down < end; down += half * 0.013) {
      const thin = 1 - 0.75 * (down / end);
      x += (random() - 0.5) * half * 0.012;
      const own = light * (0.75 + random() * 0.5) * (1.1 - 0.35 * (down / end));
      pen.fillStyle = "rgb(" + Math.round(108 * own) + ", " + Math.round(128 * own) + ", " + Math.round(52 * own) + ")";
      pen.beginPath();
      pen.ellipse(x + (random() - 0.5) * half * 0.045 * thin, half + down, half * 0.019 * thin + 0.5, half * 0.009 + 0.4, random() * 3, 0, Math.PI * 2);
      pen.fill();
    }
  }
  texture.needsUpdate = true;
  return texture;
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// The sky's added lines: behind the terrace it is a bright grey-green haze that
// thins upward, with one bank of cream cloud beside the end of the great flat
// mountain (09). In front it stays Fishing's dark one.
const BRIGHT_SHARE = "smoothstep(-0.42, 0.62, dot(direction, vec3(-0.12, -0.18, 0.98)))";
const BRIGHT_LINES = [
  "  float horizonBack = " + BRIGHT_SHARE + ";",
  "  if (horizonBack > 0.0) {",
  "    float dimmed = 1.0 - 0.6 * overcast;",
  "    vec3 pale = mix(vec3(0.30, 0.46, 0.30), vec3(0.10, 0.21, 0.15), smoothstep(0.02, 0.62, above));",
  "    vec2 dome = direction.xz / (1.0 + max(up, -0.05)) * 2.4;",
  "    vec2 swirl = vec2(fractalNoise(dome * 1.2 + 3.0), fractalNoise(dome * 1.2 + 8.6));",
  "    float heap = fractalNoise(dome * vec2(1.9, 2.6) + swirl * 1.7 + vec2(time * 0.0014, 0.0));",
  "    float around = max(dot(direction, normalize(vec3(0.22, 0.26, 0.94))), 0.0);",
  "    float bank = smoothstep(0.42, 0.7, heap) * pow(around, 7.0);",
  "    pale = mix(pale, vec3(0.86, 0.74, 0.58), 0.85 * bank);",
  "    pale += vec3(0.2, 0.19, 0.13) * pow(around, 14.0) + vec3(0.04, 0.06, 0.03) * (heap - 0.5);",
  "    colour = mix(colour, pale * dimmed, horizonBack);",
  "  }",
];

// Puts the bright sky behind you into this world's own copy of the pond's sky.
export function paintBrightSky(pond) {
  const material = pond.sky.mesh.material;
  const mark = "  // Lightning: the whole sky lit for an instant";
  if (!material.fragmentShader.includes(mark) || material.fragmentShader.includes("horizonBack")) {
    return;
  }
  material.fragmentShader = material.fragmentShader
    .replace(mark, BRIGHT_LINES.join("\n") + "\n" + mark)
    .replace("  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(hazeColour, 1.0)).rgb, hazeAmount);", [
      "  float horizonSide = " + BRIGHT_SHARE + ";",
      "  vec3 horizonHaze = linearToOutputTexel(vec4(hazeColour, 1.0)).rgb * mix(vec3(1.0), vec3(1.75, 1.42, 1.12), horizonSide * smoothstep(-0.01, 0.1, up));",
      "  gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonHaze, hazeAmount * mix(1.0, 0.72, horizonSide * smoothstep(0.0, 0.1, up)));",
    ].join("\n"));
  material.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* The great flat mountain                                              */
/* ------------------------------------------------------------------ */

// The picture of the mountain hangs `away` metres off in the direction `yaw` (0
// is the front, a half turn straight behind) and reaches so far to the left and
// right, down and up, in shares of that.
const MOUNTAIN = { yaw: 2.2, left: 1.05, right: -1.5, low: -0.08, high: 0.4, away: 1120 };
// The haze goes on round you beside the picture, this far off (shares of `away`).
const HAZE_AWAY = 1.3;

// Mixes two [red, green, blue].
function blend(first, second, share) {
  return first.map((part, index) => { return part + (second[index] - part) * share; });
}

// Spreads noise out over the whole of 0 to 1.
function stretch(value) {
  return Math.min(1, Math.max(0, (value - 0.5) * 2.3 + 0.5));
}

// Paints the mountain as 09 and 10 show it: a flat slab of layered rock that
// juts out far over its narrow foot, pointed hills in the green haze under it,
// and bare little trees along its top. Returns a canvas; see-through round it.
async function paintMountain(quality, breathe) {
  const wide = countFor(quality, 1536, 1152, 1024);
  const high = countFor(quality, 288, 216, 176);
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(wide, high);
  // The upper edge of the slab, its lower edge, and the hills, all as shares of
  // the picture's height from its foot, at `across` (0 left to 1 right).
  function topAt(across) {
    const crest = 0.83 + 0.025 * smoothStep(0.08, 0.14, across) - 0.085 * smoothStep(0.16, 0.42, across) - 0.03 * smoothStep(0.42, 1, across);
    const knoll = 0.05 * smoothStep(0.035, 0, Math.abs(across - 0.434)) + 0.02 * smoothStep(0.06, 0, Math.abs(across - 0.46));
    return crest + knoll * (0.6 + 0.8 * fractalNoise(across * 90, 4, 311, 2)) + 0.022 * (fractalNoise(across * 46, 2, 317, 4) - 0.5) + 0.012 * (fractalNoise(across * 190, 2, 331, 2) - 0.5);
  }
  // The slab's lower edge.
  function lowAt(across) {
    const tip = 0.6 - 0.1 * smoothStep(0.075, 0.125, across) - 0.16 * smoothStep(0.125, 0.17, across) - 0.6 * smoothStep(0.16, 0.24, across);
    return tip + 0.05 * (fractalNoise(across * 60, 7, 337, 3) - 0.5);
  }
  // The outline of the hills under it.
  function hillAt(across) {
    const peak = 0.47 - Math.abs(across - 0.217) * (2.7 + 3 * smoothStep(0.217, 0.21, across));
    const second = 0.4 - Math.abs(across - 0.34) * 2.3;
    const third = 0.34 - Math.abs(across - 0.55) * 1.6;
    const low = 0.16 + 0.1 * fractalNoise(across * 7, 3, 347, 3);
    return Math.max(low, peak, second * 0.96, third) + 0.03 * (fractalNoise(across * 70, 9, 349, 3) - 0.5);
  }
  for (let row = 0; row < high; row += 1) {
    const up = 1 - row / high;
    if (row % 12 === 0) {
      await breathe();
    }
    for (let column = 0; column < wide; column += 1) {
      const across = column / wide;
      const top = topAt(across);
      const low = lowAt(across);
      // The left end is ragged: each layer of rock ends somewhere else.
      const layer = fractalNoise(3, up * 46, 353, 2);
      const end = 0.078 + 0.02 * (layer - 0.5) + 0.014 * Math.pow(Math.abs(up - 0.7) / 0.12, 2) + 0.005 * (fractalNoise(across * 30, up * 90, 359, 2) - 0.5);
      const spot = (row * wide + column) * 4;
      let colour = null;
      let cover = 0;
      const soft = 1.4 / high;
      const inSlab = smoothStep(-soft, soft, top - up) * smoothStep(-0.0012, 0.0012, across - end) * smoothStep(-soft, soft, up - low);
      const hill = hillAt(across);
      const inHill = smoothStep(-soft * 1.5, soft * 1.5, hill - up);
      // The green air under the slab, before the bright sky.
      const under = smoothStep(0.11, 0.24, across) * smoothStep(top, top - 0.03, up);
      const hazeUp = smoothStep(0.05, 0.62, up);
      const air = blend([104, 156, 122], [74, 124, 88], hazeUp);
      cover = 0.86 * under;
      colour = air;
      if (inSlab > 0) {
        // Layers run along it, a little aslant, and break off in ledges.
        const run = up * 74 + across * 9 + 2 * fractalNoise(across * 14, up * 9, 373, 2);
        const band = stretch(fractalNoise(across * 15, run, 379, 3));
        const crisp = stretch(fractalNoise(across * 64, run * 1.3, 383, 2));
        const depth = (top - up) / Math.max(0.05, top - Math.max(low, 0.1));
        const light = smoothStep(0.46, 0.02, depth + (band - 0.5) * 0.55);
        const nearEnd = smoothStep(0.24, 0.08, across);
        const sunny = blend([118, 142, 72], [172, 160, 122], nearEnd * 0.9);
        let rock = blend([58, 92, 66], sunny, light * smoothStep(0.34, 0.8, crisp * 0.65 + band * 0.4));
        const calm = smoothStep(0.05, 0.5, depth);
        rock = rock.map((part) => { return part * (0.7 + 0.55 * band) * (1 - calm) + part * (0.9 + 0.14 * band) * calm; });
        // Moss along the top edge.
        rock = blend(rock, [104, 138, 66], 0.55 * smoothStep(0.035, 0, top - up) * (1 - nearEnd * 0.6));
        // It sinks into the haze toward its foot and toward the right.
        const lost = smoothStep(0.72, 0.3, up) * 0.9;
        rock = blend(rock, air, Math.min(0.94, Math.max(lost, 0.08 + 0.34 * smoothStep(0.5, 1, across))));
        colour = blend(colour, rock, inSlab);
        cover = Math.max(cover, inSlab);
      }
      if (inHill > 0) {
        const lit = 0.5 + 0.5 * smoothStep(0.226, 0.215, across) * smoothStep(0.18, 0.21, across);
        const rough = fractalNoise(across * 80, up * 30, 367, 3) - 0.5;
        const rock = blend([46, 94, 60], [120, 148, 92], lit * 0.8 + rough * 0.8);
        const shown = blend(air, rock, smoothStep(0.1, 0.4, up) * 0.95);
        colour = blend(colour, shown, inHill);
        cover = Math.max(cover, inHill * smoothStep(0.02, 0.2, up));
      }
      // Shafts of paler light between the hills under it.
      const shaft = 0.35 * smoothStep(0.5, 0.75, fractalNoise(across * 22 + up * 5, 5, 389, 2)) * smoothStep(0.1, 0.3, up) * smoothStep(0.5, 0.36, up) * under;
      colour = blend(colour, [120, 168, 116], shaft);
      // Everything is gone at the foot and at the right end; what stays is a
      // band of pale haze along the horizon, in which the mist ends unseen.
      cover *= smoothStep(0.0, 0.16, up) * smoothStep(0.985, 0.82, across);
      const band = smoothStep(0, 0.09, up) * smoothStep(0.34, 0.15, up) * smoothStep(0, 0.03, across) * smoothStep(1, 0.8, across) * 0.9;
      const whole = cover + band * (1 - cover);
      if (whole > 0) {
        colour = blend([132, 176, 146], colour, cover / whole);
      }
      cover = whole;
      image.data[spot] = colour[0];
      image.data[spot + 1] = colour[1];
      image.data[spot + 2] = colour[2];
      image.data[spot + 3] = 255 * cover;
    }
  }
  pen.putImageData(image, 0, 0);
  // Tiny bare trees along the top.
  const random = seededRandom(977);
  pen.strokeStyle = "rgba(52, 92, 60, 0.85)";
  for (let tree = 0; tree < 26; tree += 1) {
    let across = 0.12 + random() * 0.8;
    if (tree < 14) {
      across = [0.205, 0.36, 0.52, 0.55][tree % 4] + random() * 0.02;
    }
    const foot = (1 - topAt(across)) * high + 1;
    const tall = high * (0.012 + random() * 0.026);
    for (let twig = 0; twig < 4; twig += 1) {
      pen.lineWidth = Math.max(0.6, high * 0.0022 * (1.4 - twig * 0.25));
      pen.beginPath();
      pen.moveTo(across * wide, foot);
      pen.quadraticCurveTo(across * wide + (random() - 0.5) * tall * 0.4, foot - tall * 0.5, across * wide + (random() - 0.5) * tall * 1.6, foot - tall * (0.6 + random() * 0.4));
      pen.stroke();
    }
  }
  return canvas;
}

// Hangs the mountain on the horizon as one sheet. `shown` makes a material
// that shows a picture as it is painted. Returns the mesh.
export async function makeMountain(THREE, quality, shown, breathe) {
  const canvas = await paintMountain(quality, breathe);
  const positions = [];
  const places = [];
  const indices = [];
  // Where the sheet has its uprights: [x, z, place on the picture]. The
  // outer ones show the picture's first and last columns, which are haze alone.
  const uprights = [];
  // One more, at `yaw` from the eye.
  function addUpright(yaw, share) {
    uprights.push([-Math.sin(yaw) * HAZE_AWAY, -Math.cos(yaw) * HAZE_AWAY, share]);
  }
  addUpright(5, 0.001);
  addUpright(4.1, 0.03);
  addUpright(3.55, 0.03);
  for (const share of [0.03, 0.5, 0.97]) {
    const aside = MOUNTAIN.left + (MOUNTAIN.right - MOUNTAIN.left) * share;
    // To the left of the way it lies in is a quarter turn further round.
    uprights.push([-Math.sin(MOUNTAIN.yaw) - Math.cos(MOUNTAIN.yaw) * aside, -Math.cos(MOUNTAIN.yaw) + Math.sin(MOUNTAIN.yaw) * aside, share]);
  }
  addUpright(0.7, 0.999);
  for (let step = 0; step < uprights.length; step += 1) {
    const [wayX, wayZ, share] = uprights[step];
    for (const end of [0, 1]) {
      const rise = MOUNTAIN.low + (MOUNTAIN.high - MOUNTAIN.low) * end;
      positions.push(wayX * MOUNTAIN.away, rise * MOUNTAIN.away, wayZ * MOUNTAIN.away);
      places.push(share, end);
    }
    if (step > 0) {
      const first = step * 2 - 2;
      indices.push(first, first + 2, first + 3, first, first + 3, first + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setIndex(indices);
  const texture = textureFrom(THREE, canvas, false, 2);
  const mesh = new THREE.Mesh(geometry, shown({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.name = "around-flat-mountain";
  mesh.renderOrder = 0.5;
  mesh.frustumCulled = false;
  return mesh;
}

// Keeps the mountain on the horizon: it goes with the eye, as things so far away
// seem to, and stands further off the further the eye is from the pool, so that
// it always lies behind everything else and is never seen edge on.
export function placeMountain(mesh, eye) {
  const scale = 1 + Math.hypot(eye.x, eye.z) / 900;
  const share = Math.min(1, (MOUNTAIN.away * scale) / 2400);
  mesh.position.set(eye.x, eye.y - (eye.y + MIST_SEA.level) * share, eye.z);
  mesh.scale.setScalar(scale);
}

/* ------------------------------------------------------------------ */
/* The falls                                                            */
/* ------------------------------------------------------------------ */

// The strands of the falls in Fishing's drawing ([left, right, down] at the top
// and at the foot), and how far out (metres) each step of the cliff carries
// them. The upper ones hang furthest back.
const STRANDS = [
  { top: [1002, 1032, 194], foot: [986, 1036, 432], depth: 69.2, lag: 0.1 },
  { top: [1036, 1059, 221], foot: [1028, 1062, 438], depth: 69.2, lag: 0.45 },
  { top: [1107, 1127, 231], foot: [1108, 1142, 456], depth: 69, lag: 0.8 },
  { top: [909, 928, 416], foot: [906, 926, 498], depth: 66.6, lag: 0.3 },
  { top: [945, 962, 428], foot: [946, 963, 504], depth: 66.6, lag: 0.65 },
  { top: [1014, 1042, 440], foot: [1014, 1044, 530], depth: 66.4, lag: 0.2 },
  { top: [1062, 1073, 438], foot: [1062, 1075, 534], depth: 66.4, lag: 0.9 },
  { top: [1077, 1091, 438], foot: [1077, 1094, 536], depth: 66.4, lag: 0.55 },
  { top: [787, 803, 519], foot: [762, 818, 772], depth: 64.2, lag: 0.35 },
  { top: [1068, 1109, 541], foot: [1078, 1130, 768], depth: 64.2, lag: 0.7 },
];

// Hangs the falls before the solid cliff, with `extra` strands beside them: each
// { from: [x, y, z], to: [x, y, z], wide, arch (metres it springs out), lag }.
// They use the water of the pond's own falls (`source`, its mesh). As the eye
// leaves the rim the pond's flat ones give way to these. Returns { mesh, follow(eye) }.
export function makeSteppedFalls(THREE, source, extra) {
  const positions = [];
  const places = [];
  const lags = [];
  const indices = [];
  // One hanging sheet: placeAt(share, side) gives the place, side from -1 to 1.
  function addSheet(rows, lag, long, placeAt) {
    const columns = 4;
    for (let row = 0; row <= rows; row += 1) {
      const share = row / rows;
      for (let column = 0; column <= columns; column += 1) {
        const side = (column / columns) * 4 - 2;
        positions.push(...placeAt(share, side));
        places.push(column / columns, share * long);
        lags.push(lag, share);
        if (row > 0 && column > 0) {
          const under = positions.length / 3 - 1;
          const over = under - columns - 1;
          indices.push(over - 1, under - 1, under, over - 1, under, over);
        }
      }
    }
  }
  // A drifting puff of spray, crossed so that it has a body from every side.
  function addSpray(x, y, z, reach, lag) {
    for (const turn of [0, Math.PI / 2]) {
      const first = positions.length / 3;
      for (let corner = 0; corner < 4; corner += 1) {
        const side = corner % 2;
        const high = Math.floor(corner / 2);
        positions.push(x + (side * 2 - 1) * reach * Math.cos(turn), y + (high * 1.4 - 0.5) * reach, z + (side * 2 - 1) * reach * Math.sin(turn));
        places.push(side, high);
        lags.push(10 + lag, 0);
      }
      indices.push(first, first + 1, first + 3, first, first + 3, first + 2);
    }
  }
  for (const strand of STRANDS) {
    addSheet(12, strand.lag, (strand.foot[2] - strand.top[2]) / 100, function hang(share, side) {
      const ease = 1 - Math.pow(1 - share, 2);
      const left = strand.top[0] + (strand.foot[0] - strand.top[0]) * ease;
      const right = strand.top[1] + (strand.foot[1] - strand.top[1]) * ease;
      const place = placeInShot((left + right) / 2 + (side * (right - left)) / 2, strand.top[2] + (strand.foot[2] + 12 - strand.top[2]) * share, strand.depth);
      // It bulges a little, so that it is no flat board from the side.
      place[2] += 0.75 * (1 - side * side * 0.25) + 0.9 * ease * (1 - 0.4 * share);
      if (share === 0) {
        // It comes from behind the lip and pours over it.
        place[2] -= 1;
        place[1] -= 0.12;
      }
      return place;
    });
    const foot = placeInShot((strand.foot[0] + strand.foot[1]) / 2, strand.foot[2] - 6, strand.depth);
    addSpray(foot[0], foot[1], foot[2] + 1.2, 0.8 + (strand.foot[1] - strand.foot[0]) * 0.045, strand.lag * 12);
  }
  for (const strand of extra) {
    const long = Math.hypot(strand.to[0] - strand.from[0], strand.to[2] - strand.from[2]);
    const outX = (strand.to[0] - strand.from[0]) / long;
    const outZ = (strand.to[2] - strand.from[2]) / long;
    addSheet(12, strand.lag, (strand.from[1] - strand.to[1]) / 4.2, function arch(share, side) {
      // Thrown out over the lip, then straight down.
      const out = 1 - Math.pow(1 - share, 2.6);
      const drop = Math.pow(share, 1.5);
      const wide = (strand.wide / 2) * side * (0.8 + 0.5 * share);
      const round = 0.35 * (1 - side * side * 0.25);
      return [strand.from[0] + (strand.to[0] - strand.from[0]) * out - outZ * wide + outX * round, strand.from[1] + (strand.to[1] - strand.from[1]) * drop, strand.from[2] + (strand.to[2] - strand.from[2]) * out + outX * wide + outZ * round];
    });
    addSpray(strand.to[0], strand.to[1] + 0.3, strand.to[2], strand.wide * 0.9, strand.lag * 12);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("lag", new THREE.BufferAttribute(new Float32Array(lags), 2));
  geometry.setIndex(indices);
  const share = { value: 0 };
  const rest = { value: 1 };
  // Lets a falls' water thin out by a share.
  function thinBy(material, uniform) {
    material.uniforms.fallShare = uniform;
    material.fragmentShader = "uniform float fallShare;\n" + material.fragmentShader
      .replace("clamp(cover, 0.0, 0.96));", "clamp(cover, 0.0, 0.96) * fallShare);")
      .replace("0.72 * mist);", "0.72 * mist * fallShare);");
    material.needsUpdate = true;
  }
  const original = source.material;
  const material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, original.uniforms), vertexShader: original.vertexShader, fragmentShader: original.fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  thinBy(material, share);
  thinBy(original, rest);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-falls";
  mesh.renderOrder = 1.25;
  return {
    mesh,
    // `gone` is how far the painted sheets have gone, 0 to 1.
    follow(gone) {
      share.value = gone;
      rest.value = 1 - gone;
      mesh.visible = gone > 0.003;
      source.visible = gone < 0.997;
    },
  };
}

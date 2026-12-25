// Explore: what everything solid on the Forgotten Shore is made of (see
// forgotten-shore-around.js). One material draws all of it: each corner says what
// it is (KIND) and the shader mixes the four painted pictures for it. The sun's
// shade comes from forgotten-shore-around-shade.js.

import { SHADE_BOX } from "./forgotten-shore-around-shade.js";

// What a face can be made of (the first number of `mark`), and what its three
// shares mean:
//   ground    grass, bare rock, wet
//   rock      grass on top, dark, 1 for a loose stone one can end up inside of
//   metal     how rusty, how full of holes, its paint (PAINT)
//   concrete  how dirty, sand on its top, 0
//   road      how broken, 0, 0
//   lattice   cell in tenths of a metre / 25.5, how rusty, how thick
//   far       how blotched, 0, 0 (plain colour)
//   lamp      it glows in its own colour
//   grate     how rusty (a flat grating or a row of slits)
export const KIND = { ground: 0, rock: 1, metal: 2, concrete: 3, road: 4, lattice: 5, far: 6, lamp: 7, grate: 8 };
export const PAINT = { none: 0, blue: 0.2, cream: 0.4, red: 0.6, yellow: 0.8, brown: 1 };

const SOLID_VERTEX = [
  "attribute vec2 place;",
  "attribute vec4 mark;",
  "varying vec2 solidPlace;",
  "varying vec4 solidMark;",
  "varying vec3 solidWorld;",
  "varying vec3 solidNormal;",
].join("\n");

const BOX_GLSL = "vec4(" + [SHADE_BOX.left, SHADE_BOX.far, SHADE_BOX.wide, SHADE_BOX.deep].map(function dot(value) {
  return value.toFixed(1);
}).join(", ") + ")";

// Soft noise, also for the water (forgotten-shore-around-water.js).
export const NOISE_GLSL = [
  "float swell(vec2 spot) {",
  "  vec2 cell = floor(spot);",
  "  vec2 inside = fract(spot);",
  "  inside = inside * inside * (3.0 - 2.0 * inside);",
  "  vec4 numbers;",
  "  for (int corner = 0; corner < 4; corner++) {",
  "    vec2 place = cell + vec2(float(corner % 2), float(corner / 2));",
  "    vec3 mixed = fract(vec3(place.xyx) * 0.1031);",
  "    mixed += dot(mixed, mixed.yzx + 33.33);",
  "    numbers[corner] = fract((mixed.x + mixed.y) * mixed.z);",
  "  }",
  "  return mix(mix(numbers.x, numbers.y, inside.x), mix(numbers.z, numbers.w, inside.x), inside.y);",
  "}",
  "float drift(vec2 spot) {",
  "  return 0.52 * swell(spot) + 0.31 * swell(spot.yx * 2.3 + 17.0) + 0.17 * swell(spot * 5.3 + 5.0);",
  "}",
].join("\n");

// Reads the shade's picture at a place: x says how sunny it is there (0 to 1) and
// y how open to the sky.
export const SHADE_GLSL = [
  "uniform sampler2D shadeMap;",
  "vec2 sunAt(vec3 spot) {",
  "  vec4 box = " + BOX_GLSL + ";",
  "  vec2 share = (spot.xz - box.xy) / box.zw;",
  "  vec4 found = texture2D(shadeMap, share);",
  "  vec2 rim = min(share, 1.0 - share);",
  "  float inside = smoothstep(0.0, 0.05, min(rim.x, rim.y));",
  "  float sunny = smoothstep(-0.6, 0.28, spot.y - found.r);",
  "  float open = clamp(1.0 - (found.g - spot.y) * 0.07, 0.45, 1.0);",
  "  return mix(vec2(1.0), vec2(sunny, open), inside);",
  "}",
].join("\n");

const SOLID_HEAD = [
  "varying vec2 solidPlace;",
  "varying vec4 solidMark;",
  "varying vec3 solidWorld;",
  "varying vec3 solidNormal;",
  "uniform sampler2D sandMap;",
  "uniform sampler2D rockMap;",
  "uniform sampler2D rustMap;",
  "uniform sampler2D concreteMap;",
  "uniform float solidWetness;",
  // Reads a picture at `size` metres a tile with slopes worked out beforehand.
  "vec3 readAt(sampler2D picture, vec2 spot, vec2 slopeX, vec2 slopeY, float size) {",
  "  return textureGrad(picture, spot / size, slopeX / size, slopeY / size).rgb;",
  "}",
  NOISE_GLSL,
  SHADE_GLSL,
  // 1 on a line of the grid that is `wide` of a cell across, 0 between.
  "float barAt(float value, float wide) {",
  "  return step(abs(fract(value) - 0.5), wide * 0.5);",
  "}",
].join("\n");

const SOLID_COLOUR = [
  // Which side of a face is seen, whichever way round its corners go.
  "vec3 seenFace = cross(dFdx(vViewPosition), dFdy(vViewPosition));",
  "float faceDirection = 1.0;",
  "if (dot(seenFace, vNormal) < 0.0) { faceDirection = -1.0; }",
  "float kind = floor(solidMark.x + 0.5);",
  "vec3 share = solidMark.yzw / 255.0;",
  "vec3 worldNormal = normalize(solidNormal) * faceDirection;",
  "vec2 slopeX = dFdx(solidPlace);",
  "vec2 slopeY = dFdy(solidPlace);",
  "vec2 flatX = dFdx(solidWorld.xz);",
  "vec2 flatY = dFdy(solidWorld.xz);",
  "float runs = dot(solidWorld.xz, vec2(0.83, 0.56));",
  "if (abs(worldNormal.x) > abs(worldNormal.z)) { runs = dot(solidWorld.xz, vec2(0.34, 0.94)); }",
  "vec2 upright = vec2(runs, solidWorld.y);",
  "vec2 uprightX = vec2(length(flatX) * sign(flatX.x + flatX.y), dFdx(solidWorld.y));",
  "vec2 uprightY = vec2(length(flatY) * sign(flatY.x + flatY.y), dFdy(solidWorld.y));",
  // Rock has its own way round, without a joint where it turns.
  "if (kind > 0.5 && kind < 1.5) {",
  "  upright = vec2(solidPlace.x, solidWorld.y);",
  "  uprightX = vec2(slopeX.x, uprightX.y);",
  "  uprightY = vec2(slopeY.x, uprightY.y);",
  "}",
  "float broad = drift(solidWorld.xz / 41.0 + 7.0);",
  "float middle = drift(solidWorld.zx / 8.3 + 31.0);",
  "float nearBy = 1.0 - smoothstep(4.0, 26.0, vFogDepth);",
  // Inside a stone one looks out through it instead of into the dark.
  "if (kind > 0.5 && kind < 1.5) {",
  "  if (share.z > 0.75 && faceDirection > 0.0) { discard; }",
  "  if (share.z > 0.25 && share.z < 0.75 && faceDirection < 0.0) { discard; }",
  "}",
  "vec3 solidColour = vec3(0.5);",
  "vec3 solidGlow = vec3(0.0);",
  "float shine = 0.0;",
  "if (kind < 1.5) {",
  "  vec3 rock = readAt(rockMap, upright + vec2(0.0, 0.5 * middle), uprightX, uprightY, 8.0);",
  "  vec3 rockBroad = readAt(rockMap, upright.yx + 3.0, uprightX.yx, uprightY.yx, 31.0);",
  "  rock *= 0.72 + 1.5 * rockBroad.g;",
  "  if (nearBy > 0.0) { rock *= mix(1.0, 0.45 + 1.9 * readAt(sandMap, upright, uprightX, uprightY, 2.1).g, nearBy * 0.7); }",
  "  vec3 sand = readAt(sandMap, solidWorld.xz, flatX, flatY, 5.2);",
  "  vec3 fine = readAt(sandMap, solidWorld.zx + 1.7, flatX.yx, flatY.yx, 1.5);",
  "  sand *= mix(1.0, 0.5 + 2.3 * fine.g, 0.5 * nearBy);",
  // Low dunes of the wind, lighter on one side.
  "  float dune = swell(vec2(dot(solidWorld.xz, vec2(0.25, 0.11)), dot(solidWorld.xz, vec2(-0.05, 0.10))) + middle);",
  "  sand *= 0.80 + 0.42 * dune;",
  "  float level = smoothstep(0.70, 0.88, worldNormal.y + (middle - 0.5) * 0.28);",
  // Worn rock seen from above: pits and crooked cracks.
  "  vec3 worn = vec3(0.56, 0.42, 0.30) * (0.6 + 0.8 * middle) * (0.55 + 1.0 * readAt(concreteMap, solidWorld.xz, flatX, flatY, 9.0).g) * (0.72 + 1.35 * sand.g);",
  "  vec2 bent = solidWorld.xz + 0.5 * vec2(swell(solidWorld.xz * 2.7), swell(solidWorld.zx * 2.7 + 9.0));",
  "  float pixel = length(fwidth(solidWorld.xz)) * 0.7;",
  "  float oneWay = swell(bent / 1.9 + 3.0);",
  "  float otherWay = swell(bent.yx / 1.1 + 40.0);",
  "  float crack = pixel * min(abs(oneWay - 0.5) / max(0.0001, fwidth(oneWay)), abs(otherWay - 0.5) / max(0.0001, fwidth(otherWay)));",
  "  float open = smoothstep(0.42, 0.60, drift(solidWorld.xz / 6.0 + 60.0)) * (1.0 - smoothstep(12.0, 38.0, vFogDepth));",
  "  worn *= mix(1.0, mix(0.62, 1.0, smoothstep(0.004, 0.05, crack)), open);",
  // A stone's worn top shows the ends of its beds: long bent grain.
  "  if (kind > 0.5) {",
  "    vec2 grain = vec2(dot(solidWorld.xz, vec2(0.86, 0.5)), dot(solidWorld.xz, vec2(-0.5, 0.86)) * 0.8) + 0.5 * vec2(middle, swell(solidWorld.xz * 0.9));",
  "    vec3 smoothed = vec3(0.33, 0.225, 0.150) * (0.45 + 1.7 * readAt(sandMap, solidWorld.zx + 5.0, flatX.yx, flatY.yx, 7.0).g) * (0.7 + 0.6 * swell(solidWorld.xz * 0.7 + 20.0));",
  "    worn = mix(readAt(rockMap, grain, flatX, flatY, 9.0), smoothed, 0.86) * mix(1.0, 0.45 + 1.9 * readAt(sandMap, solidWorld.xz, flatX, flatY, 1.7).g, nearBy * 0.8) * (0.85 + 0.75 * middle) * vec3(1.05, 0.98, 0.90);",
  "  }",
  "  float grassHere = share.x;",
  "  float bareHere = share.y;",
  "  if (kind > 0.5) { bareHere = 1.0; }",
  "  float bare = smoothstep(0.44, 0.60, bareHere * 0.62 + (middle - 0.5) * 1.1 + 0.06 + (sand.g - 0.2) * 0.4);",
  "  vec3 lying = mix(sand * vec3(1.55, 1.45, 1.34) * (0.76 + 0.6 * broad), worn, bare);",
  // Grass in olive and straw, and scrub the colour of rust.
  "  float growth = smoothstep(0.30, 0.64, grassHere * 0.86 + (broad - 0.5) * 1.3 + (middle - 0.5) * 1.1 + (fine.g - 0.2) * 0.8 - bare * 0.16);",
  "  vec3 dry = mix(vec3(0.300, 0.190, 0.090), vec3(0.165, 0.145, 0.058), smoothstep(0.36, 0.60, middle * 0.55 + drift(solidWorld.xz / 23.0) * 0.45));",
  "  lying = mix(lying, dry * (0.35 + 3.0 * sand.g * (0.5 + 2.4 * fine.g)), growth * 0.54);",
  "  vec3 face = rock * mix(vec3(1.24, 1.08, 0.92), vec3(0.96, 0.93, 0.89), smoothstep(0.34, 0.64, broad) * 0.7) * (0.62 + 0.72 * middle);",
  "  face = mix(face, sand * 0.95, 0.34 * smoothstep(0.35, 0.7, worldNormal.y));",
  "  solidColour = mix(face, lying, level);",
  "  if (kind > 0.5) { solidColour *= (1.0 - 0.58 * share.y) * mix(1.0, 0.5, smoothstep(0.1, -0.5, worldNormal.y)); }",
  // Damp and dark by the water, with a film of it in the hollows.
  "  float overWater = solidWorld.y + 0.2;",
  "  float damp = smoothstep(1.15, 0.1, overWater + (sand.g - 0.22) * 1.6 + (middle - 0.5) * 0.7) * step(solidWorld.y, 3.0);",
  "  if (kind < 0.5) { damp = max(damp * step(0.02, share.z), 0.0); }",
  "  solidColour *= mix(vec3(1.0), vec3(0.34, 0.33, 0.34), damp);",
  "  shine = damp * level * smoothstep(0.45, 0.62, drift(solidWorld.xz * 0.6)) * 0.7;",
  "} else if (kind < 2.5) {",
  // Metal. A picture of rust, and what is left of the paint over it.
  "  if (share.y > 0.0) {",
  "    vec2 cell = solidPlace / vec2(0.9, 1.1);",
  "    float torn = drift(solidPlace / 1.9 + 3.0);",
  "    float rib = max(barAt(cell.x, 0.16), barAt(cell.y, 0.13));",
  "    if (torn < share.y && rib < 0.5) { discard; }",
  "  }",
  "  vec3 rust = readAt(rustMap, solidPlace, slopeX, slopeY, 8.0);",
  "  vec3 closer = readAt(rustMap, solidPlace.yx + 2.3, slopeX.yx, slopeY.yx, 2.3);",
  "  rust *= 0.62 + 1.35 * readAt(rustMap, solidPlace.yx * 0.9 + 5.0, slopeX.yx, slopeY.yx, 37.0).r * 2.0;",
  "  rust *= mix(1.0, 0.45 + 4.2 * closer.g, nearBy * 0.6);",
  "  float light = dot(rust, vec3(0.3, 0.5, 0.2));",
  "  float number = floor(share.z * 5.0 + 0.5);",
  "  vec3 coat = vec3(0.0);",
  "  if (number < 0.5) { coat = vec3(0.150, 0.070, 0.050); }",
  "  else if (number < 1.5) { coat = vec3(0.204, 0.192, 0.190); }",
  "  else if (number < 2.5) { coat = vec3(0.400, 0.360, 0.270); }",
  "  else if (number < 3.5) { coat = vec3(0.330, 0.060, 0.040); }",
  "  else if (number < 4.5) { coat = vec3(0.500, 0.300, 0.050); }",
  "  else { coat = vec3(0.085, 0.052, 0.042); }",
  // Eaten in blotches, and in long runs downward.
  "  float blotch = drift(solidPlace / vec2(2.6, 2.1) + 11.0);",
  "  float fleck = drift(solidPlace / vec2(0.42, 0.36) + 60.0);",
  "  float runsDown = drift(vec2(solidPlace.x / 0.55, solidPlace.y / 5.5) + 41.0);",
  "  float bitten = smoothstep(0.46, 0.60, share.x * 0.62 + (blotch - 0.5) * 1.15 + (fleck - 0.5) * 0.46 + max(0.0, runsDown - 0.56) * 1.7 + 0.16);",
  "  vec3 old = coat * (0.42 + 6.5 * light) * (0.74 + 0.52 * fleck);",
  "  vec3 bareRust = mix(rust * vec3(1.16, 1.24, 0.92), vec3(0.230, 0.122, 0.060) * (0.3 + 8.0 * light), smoothstep(0.50, 0.70, drift(solidPlace / vec2(3.7, 4.6) + 80.0)) * 0.62);",
  "  bareRust = mix(vec3(dot(bareRust, vec3(0.34, 0.45, 0.21))), bareRust, 0.84);",
  "  solidColour = mix(old, bareRust, bitten);",
  // A dark lip where the paint has lifted.
  "  solidColour *= 1.0 - 0.36 * smoothstep(0.0, 0.5, bitten) * smoothstep(1.0, 0.5, bitten);",
  "  solidColour = mix(solidColour, readAt(sandMap, solidWorld.xz, flatX, flatY, 4.2) * 0.9, smoothstep(0.75, 0.95, worldNormal.y) * smoothstep(0.52, 0.70, middle) * 0.7);",
  "} else if (kind < 3.5) {",
  "  solidColour = readAt(concreteMap, solidPlace, slopeX, slopeY, 6.4);",
  "  vec3 wide = readAt(concreteMap, solidPlace.yx + 4.0, slopeX.yx, slopeY.yx, 47.0);",
  "  solidColour *= vec3(0.98, 0.92, 0.86) * (0.40 + 1.25 * wide.g);",
  "  solidColour *= mix(1.0, 0.5 + 1.5 * readAt(concreteMap, solidPlace.yx, slopeX.yx, slopeY.yx, 1.9).g, nearBy * 0.7);",
  "  solidColour = mix(solidColour, solidColour * vec3(0.46, 0.38, 0.33), share.x * smoothstep(0.60, 0.36, wide.r));",
  "  float dusty = smoothstep(0.6, 0.9, worldNormal.y) * share.y;",
  "  solidColour = mix(solidColour, readAt(sandMap, solidWorld.xz, flatX, flatY, 4.2), dusty * smoothstep(0.35, 0.6, middle));",
  "} else if (kind < 4.5) {",
  // The road: plates cracked through and through, eaten away at the sides.
  "  float eaten = abs(solidPlace.x) - 2.35 + (drift(solidPlace / 1.6) - 0.5) * 1.7;",
  "  if (eaten > 0.35) { discard; }",
  "  solidColour = readAt(concreteMap, solidPlace, slopeX, slopeY, 5.0) * vec3(1.60, 1.48, 1.32);",
  "  vec2 bent = solidPlace + 0.7 * vec2(swell(solidPlace * 1.6), swell(solidPlace.yx * 1.6 + 9.0));",
  "  float oneWay = swell(bent / 1.3 + 3.0);",
  "  float otherWay = swell(bent.yx / 0.9 + 40.0);",
  "  float line = min(abs(oneWay - 0.5) / max(0.0001, fwidth(oneWay)), abs(otherWay - 0.5) / max(0.0001, fwidth(otherWay))) * length(fwidth(solidPlace)) * 0.7;",
  "  float gap = (1.0 - smoothstep(0.02, 0.07 + 0.09 * swell(solidPlace * 0.7 + 3.0), line)) * smoothstep(0.30, 0.46, drift(solidPlace / 3.1 + 9.0));",
  "  vec3 sand = readAt(sandMap, solidWorld.xz, flatX, flatY, 4.2);",
  "  solidColour = mix(solidColour, vec3(0.115, 0.100, 0.042) * (0.6 + 1.6 * sand.g), gap * 0.9);",
  "  solidColour = mix(solidColour, sand * 0.9, max(smoothstep(-0.7, 0.2, eaten), smoothstep(0.58, 0.72, middle) * 0.7));",
  "} else if (kind < 5.5) {",
  // Open steelwork.
  "  float cellSize = max(0.3, share.x * 25.5);",
  "  vec2 cell = solidPlace / cellSize;",
  "  vec2 inside = fract(cell);",
  "  float thick = 0.05 + 0.2 * share.z;",
  "  float slant = min(abs(inside.x - inside.y), abs(1.0 - inside.x - inside.y));",
  "  float bars = min(min(inside.x, 1.0 - inside.x), min(inside.y, 1.0 - inside.y));",
  "  float steel = max(step(bars, thick), step(slant, thick * 0.8));",
  // Too far off to tell the bars apart it is a coarse sieve instead.
  "  float blur = max(fwidth(cell.x), fwidth(cell.y));",
  "  if (blur > 0.4) { steel = step(fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25))), 0.6); }",
  "  if (steel < 0.5) { discard; }",
  "  vec3 skin = readAt(rustMap, solidPlace, slopeX, slopeY, 9.0);",
  "  solidColour = mix(vec3(0.42) * (0.4 + 5.0 * skin.g), skin * 1.1, share.y);",
  "} else if (kind < 6.5) {",
  "  solidColour = vec3(1.0) * mix(1.0, (0.45 + 1.1 * drift(vec2(runs / 60.0, solidWorld.y / 24.0))) * (0.6 + 0.8 * drift(vec2(runs / 34.0, solidWorld.y / 160.0))), share.x);",
  "} else if (kind < 7.5) {",
  "  solidColour = vec3(0.0);",
  "  solidGlow = vColor.rgb * 2.2;",
  "} else {",
  // Slits in a cover of rusty steel.
  "  vec3 rust = readAt(rustMap, solidPlace, slopeX, slopeY, 6.0);",
  "  float slit = fract(solidPlace.y / 0.34);",
  "  float clear = 1.0 - smoothstep(0.25, 0.8, fwidth(solidPlace.y / 0.34));",
  "  float deep = smoothstep(0.40, 0.48, slit) * smoothstep(0.98, 0.90, slit) * (1.0 - barAt(solidPlace.x / 1.7, 0.1));",
  "  solidColour = rust * (1.0 - mix(0.4, 0.84 * deep, clear)) * 1.15;",
  "}",
  // The sky lights stone and sand in the shade a little more than a plain light does.
  // Wet steel does not darken as they do, so the ships stay clear in a storm.
  "float isSteel = step(1.5, kind) * step(kind, 2.5);",
  "if (kind < 5.5 || kind > 7.5) { solidGlow = solidColour * vec3(0.170, 0.190, 0.225) * (1.0 + (1.1 * isSteel - 0.4 * (1.0 - isSteel)) * solidWetness); }",
  // Bare concrete is pale, so it keeps some light in the shade.
  "if (kind > 2.5 && kind < 3.5) { solidGlow *= 1.9; }",
  "solidColour *= 1.0 - 0.3 * solidWetness * (1.0 - isSteel);",
  // A wall is looked up a little before it, so that its own overhang is no shade.
  "float steep = 1.0 - abs(worldNormal.y);",
  "vec2 sunny = sunAt(solidWorld + worldNormal * (0.4 + 2.0 * steep));",
  "if (kind < 1.5 && steep > 0.3) { sunny.x = max(sunny.x, 0.5 * (sunAt(solidWorld + worldNormal * 5.0 + vec3(1.1, 1.8, 0.4)).x + sunAt(solidWorld + worldNormal * 6.5 + vec3(-0.9, 1.0, -0.7)).x) * smoothstep(0.3, 0.6, steep)); }",
  "diffuseColor.rgb *= solidColour;",
  "if (kind > 6.5 && kind < 7.5) { diffuseColor.rgb = vec3(0.0); }",
].join("\n");

// The sun only where the shade's picture lets it, a bluer light in the shade, and
// a dull gleam of the sky on what is damp.
const SOLID_LIGHT = [
  "reflectedLight.directDiffuse *= sunny.x * vec3(1.26, 1.11, 0.92);",
  "reflectedLight.indirectDiffuse *= sunny.y * mix(vec3(0.86, 0.97, 1.16), vec3(1.0), sunny.x);",
  "solidGlow *= sunny.y;",
  "#include <lights_fragment_end>",
].join("\n");

// The air: pale and blue-grey, thick along the low land and the sea, thinner for
// whoever looks down from high up; it never quite hides what stands tall.
export const AIR_GLSL = [
  "float airOver(vec3 spot, float depth, float density) {",
  "  float down = max(0.0, cameraPosition.y - spot.y) / max(1.0, depth);",
  "  float high = max(0.0, cameraPosition.y - 8.0);",
  "  float thick = 2.1 * (1.0 - 0.55 * smoothstep(0.0, 60.0, high)) * mix(1.0, 0.42, smoothstep(20.0, 80.0, spot.y));",
  "  float air = 1.0 - exp(-thick * pow(max(depth, 0.0) * min(density, 0.0042), 1.15));",
  "  return air * (1.0 - 0.3 * smoothstep(0.2, 0.7, down));",
  "}",
  // Teal over the bay, paler far out.
  "vec3 airTone(vec3 tone, float depth) {",
  "  return tone * mix(vec3(0.74, 0.95, 1.05), vec3(0.96, 1.03, 1.06), smoothstep(90.0, 900.0, depth));",
  "}",
  // The land and the sea end in haze: a soft wide ring for whoever is high up.
  "float rimOver(vec3 spot) {",
  "  float high = smoothstep(90.0, 500.0, cameraPosition.y);",
  "  float rim = length(spot.xz) + 90.0 * sin(spot.x * 0.007) * sin(spot.z * 0.009) * (1.0 - high);",
  "  float lying = mix(smoothstep(230.0, 40.0, spot.y), 1.0, high);",
  "  return smoothstep(mix(1980.0, 620.0, high), mix(2220.0, 1650.0, high), rim) * lying;",
  "}",
].join("\n");

const SOLID_FOG = [
  "#ifdef USE_FOG",
  "  float air = airOver(solidWorld, vFogDepth, fogDensity);",
  "  air = min(air, mix(0.90, 0.80, smoothstep(5.0, 60.0, solidWorld.y)));",
  "  if (kind > 5.5 && kind < 6.5) { air = min(air, mix(0.86, 0.76, smoothstep(230.0, 300.0, solidWorld.y) * smoothstep(1500.0, 1200.0, vFogDepth))); }",
  "  vec3 airColour = airTone(fogColor, vFogDepth);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColour, air);",
  // The outer foot of the last hills melts into the pale distance: no edge.
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.04, rimOver(solidWorld));",
  "#endif",
].join("\n");

// The pictures' own light and dark stands out a little from the face, so that a
// low sun catches beds, scales and dents.
const BUMP = [
  "vec3 normal = normalize(vNormal) * faceDirection;",
  "vec3 nonPerturbedNormal = normal;",
  "float relief = 0.0;",
  "if (kind < 1.5) { relief = 0.34; } else if (kind < 2.5) { relief = 0.16; } else if (kind < 4.5) { relief = 0.22; }",
  "relief *= 1.0 - smoothstep(18.0, 80.0, vFogDepth);",
  "if (relief > 0.0) {",
  "  float raised = dot(solidColour, vec3(0.4, 0.45, 0.15));",
  "  vec3 alongX = dFdx(-vViewPosition);",
  "  vec3 alongY = dFdy(-vViewPosition);",
  "  vec3 oneSide = cross(alongY, normal);",
  "  vec3 otherSide = cross(normal, alongX);",
  "  float area = dot(alongX, oneSide);",
  "  vec3 slope = sign(area) * (clamp(dFdx(raised), -0.12, 0.12) * oneSide + clamp(dFdy(raised), -0.12, 0.12) * otherSide);",
  "  normal = normalize(max(abs(area), 0.000000000001) * normal - relief * slope);",
  "}",
].join("\n");

// Makes the material. `options`: { surfaces (see paintSurfaces), wetness,
// shadeMap } where the last two are uniforms.
export function makeSolidMaterial(THREE, options) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.userData.surfaces = options.surfaces;
  material.onBeforeCompile = function addSolids(shader) {
    Object.assign(shader.uniforms, {
      sandMap: { value: options.surfaces[0] },
      rockMap: { value: options.surfaces[1] },
      rustMap: { value: options.surfaces[2] },
      concreteMap: { value: options.surfaces[3] },
      solidWetness: options.wetness,
      shadeMap: options.shadeMap,
    });
    shader.vertexShader = SOLID_VERTEX + "\n" + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "solidPlace = place;",
      "solidMark = mark;",
      "solidWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
      "solidNormal = mat3(modelMatrix) * normal;",
    ].join("\n"));
    shader.fragmentShader = SOLID_HEAD + "\n" + AIR_GLSL + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", SOLID_COLOUR)
      .replace("#include <normal_fragment_begin>", BUMP)
      .replace("#include <emissivemap_fragment>", "")
      .replace("#include <lights_fragment_end>", SOLID_LIGHT + "\ntotalEmissiveRadiance += solidGlow;\n#ifdef USE_FOG\ntotalEmissiveRadiance += fogColor * vec3(0.7, 0.85, 1.1) * shine * 0.05 * sunny.y;\n#endif")
      .replace("#include <fog_fragment>", SOLID_FOG);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-forgotten-shore-solid";
  };
  return material;
}

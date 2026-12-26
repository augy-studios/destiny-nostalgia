// Explore: how rock, wood, metal, earth and leaves of the Selina Morass look (see
// selina-morass-around.js). Two pieces of shader draw them all: one for whatever
// is solid, in a few kinds, and one for leaves on cards. How much of the sky a
// place sees is worked out beforehand, in a picture from above; the few warm
// lights are added in the shader.

import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";
import { HUT, LAND, LIGHTS, SKY_WAY } from "./selina-morass-around-plan.js";
import { SHADE_FIELD } from "./selina-morass-around-shade.js";

// What a corner is made of (`mark.x`).
export const KIND = { rock: 0, bark: 1, hull: 2, plank: 3, glow: 4, crate: 5, glass: 6, land: 7, room: 8, orange: 9, sign: 10, slab: 11, red: 12, pale: 13 };

// Writes a number so that a shader reads it as one.
function numberText(value) {
  return value.toFixed(3);
}

// Writes three numbers as a colour or place of a shader.
function vectorText(values) {
  return "vec3(" + values.map(numberText).join(", ") + ")";
}

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// The pale mist: next to nothing close by, bright and thick between the far
// trees, thinner above them, and a thin sheet of it on the water. `airAt` needs `airTime` and the noise.
export const AIR_GLSL = [
  "uniform float airTime;",
  "float airAt(vec3 point, vec3 eye, float density) {",
  "  float away = distance(point, eye);",
  "  float low = clamp(min(point.y, eye.y), 0.0, 90.0);",
  "  float high = max(low + 0.1, clamp(max(point.y, eye.y), 0.0, 400.0));",
  "  float share = 0.07 + 0.93 * 17.0 * (exp(-low / 17.0) - exp(-high / 17.0)) / (high - low);",
  "  float thick = away * (0.0036 + 0.4 * density) * 4.5 * share;",
  "  thick *= 0.86 + 0.28 * noise(point.xz / 31.0 + vec2(airTime * 0.013, 7.0));",
  // The land ends in deep mist, so no one sees its rim from above.
  "  float rim = distance(point.xz, vec2(" + numberText(LAND.x) + ", " + numberText(LAND.z) + "));",
  "  thick += 3.0 * smoothstep(" + numberText(LAND.radius - 42) + ", " + numberText(LAND.radius - 8) + ", rim) * exp(-max(0.0, point.y) / 7.0) * smoothstep(12.0, 70.0, away);",
  // At the very rim even the water close by is all mist.
  "  thick += 6.0 * smoothstep(" + numberText(LAND.radius - 26) + ", " + numberText(LAND.radius - 8) + ", rim) * exp(-max(0.0, point.y) / 2.5);",
  "  float lying = 1.1 * (exp(-low / 1.1) - exp(-high / 1.1)) / (high - low);",
  "  lying *= 0.06 * max(0.0, away - 8.0) * smoothstep(0.34, 0.72, noise(point.xz / 7.0 + vec2(airTime * 0.03, 1.0)) * 0.6 + 0.4 * noise(point.xz / 17.0 - airTime * 0.02));",
  "  return 1.0 - exp(-pow(max(thick, 0.0), 1.8) - min(1.0, lying));",
  "}",
  // The mist is deep teal close by and shines far off.
  "vec3 airColourAt(vec3 fogTone, float air, float height) {",
  "  return fogTone * mix(vec3(0.48, 0.70, 0.68), vec3(1.12), smoothstep(0.05, 0.85, air)) * (1.0 - 0.06 * smoothstep(20.0, 60.0, height));",
  "}",
].join("\n");

/* ------------------------------------------------------------------ */
/* The light                                                            */
/* ------------------------------------------------------------------ */

// The warm, red and pale lamps: `warmAt(point, face, soft)` is their light on a
// place. The water uses it as well.
export const WARM_GLSL = [
  "const vec3 HUT_PLACE = " + vectorText([HUT.x, HUT.floor, HUT.z]) + ";",
  // Whether a place is in the hut's room, where only its own lamp shines.
  "float inRoom(vec3 point) {",
  "  vec3 way = point - HUT_PLACE;",
  "  return step(length(way.xz), " + numberText(HUT.roomRadius + 0.25) + ") * step(way.y, " + numberText(HUT.roomTop + 0.3) + ");",
  "}",
  "vec3 warmAt(vec3 point, vec3 face, float soft) {",
  "  vec3 sum = vec3(0.0);",
  "  float inside = inRoom(point);",
  "  vec3 way;",
  "  float square;",
  ...LIGHTS.map((light, index) => {
    let where = "(1.0 - inside)";
    let near = 1.4;
    if (index === LIGHTS.length - 1) {
      where = "inside";
      near = 3.4;
    }
    return "  way = " + vectorText(light.at) + " - point; square = dot(way, way); sum += " + where + " * " + vectorText(light.colour) + " * " + numberText(light.strength) + " * (soft + (1.0 - soft) * max(0.0, dot(face, way) / sqrt(square + 0.01))) / (" + numberText(near) + " + square) * smoothstep(15.0, 6.0, sqrt(square));";
  }),
  "  return sum;",
  "}",
].join("\n");

// Everything both shaders share. `morassWind` is seconds, gust and rain.
const COMMON = [
  "varying vec3 seenPoint;",
  "varying vec3 seenNormal;",
  "varying vec4 seenMark;",
  "varying vec2 seenPlace;",
  "uniform vec3 morassWind;",
  "uniform sampler2D shadeMap;",
  "uniform vec3 sunLight;",
  "uniform vec3 skyLight;",
  "uniform vec3 earthLight;",
  "uniform float mirrorFloor;",
  CORNER_NOISE_GLSL,
  AIR_GLSL,
  "const vec3 SKY_WAY = normalize(" + vectorText(SKY_WAY) + ");",
  // How open a place is to the sky, by what stands over it.
  "float shadeAt(vec3 point) {",
  "  vec2 place = (point.xz - vec2(" + numberText(SHADE_FIELD.left) + ", " + numberText(SHADE_FIELD.far) + ")) / vec2(" + numberText(SHADE_FIELD.wide) + ", " + numberText(SHADE_FIELD.deep) + ");",
  "  if (place.x < 0.0 || place.x > 1.0 || place.y < 0.0 || place.y > 1.0) { return 1.0; }",
  "  vec2 seen = texture2D(shadeMap, place).rg;",
  "  return mix(mix(seen.r, seen.g, smoothstep(0.6, 5.0, point.y)), 1.0, smoothstep(9.0, 24.0, point.y));",
  "}",
  WARM_GLSL,
].join("\n");

// The light on `stone` with the face `face`; `open` says how much sky it sees and
// `soft` how much light comes through it from behind.
const LIGHTING = [
  "if (mirrorFloor > -50.0 && seenPoint.y < mirrorFloor) { discard; }",
  "float outside = 1.0 - inRoom(seenPoint);",
  "float shade = shadeAt(seenPoint) * open;",
  "float facing = max(0.0, dot(face, SKY_WAY)) * (1.0 - soft) + soft * 0.75;",
  "vec3 dome = mix(earthLight * 0.8, skyLight, 0.5 + 0.5 * face.y);",
  "vec3 baked = (sunLight * facing * shade * shade + dome * (0.30 + 0.70 * shade)) * outside + vec3(0.075, 0.046, 0.028) * (1.0 - outside);",
  "stone *= 1.0 - 0.32 * morassWind.z * outside;",
  "vec3 seen = stone * (baked + warmAt(seenPoint, face, max(soft, 0.12))) + glow;",
  // Wet things give back the pale sky at a low angle.
  "vec3 toEye = normalize(cameraPosition - seenPoint);",
  "float grazing = pow(1.0 - clamp(dot(face, toEye), 0.0, 1.0), 4.0);",
  "seen += skyLight * (shine + 0.25 * morassWind.z * outside * max(0.0, face.y)) * grazing * 0.30 * (0.2 + 0.8 * shade);",
].join("\n");

const FOG_CODE = [
  "#ifdef USE_FOG",
  "  float air = airAt(seenPoint, cameraPosition, fogDensity) * (1.0 - inRoom(seenPoint) * inRoom(cameraPosition));",
  "  vec3 airColour = airColourAt(fogColor, air, seenPoint.y);",
  // A lamp is seen through mist that hides all else.
  "  float lamp = step(0.35, max(glow.r, glow.g));",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, airColour, min(0.995 - 0.33 * lamp, air));",
  "#endif",
].join("\n");

const VERTEX_HEAD = [
  "varying vec3 seenPoint;",
  "varying vec3 seenNormal;",
  "varying vec4 seenMark;",
  "varying vec2 seenPlace;",
  "attribute vec4 mark;",
  "attribute vec2 place;",
  "uniform vec3 morassWind;",
].join("\n");

const VERTEX_MOVE = [
  "#include <begin_vertex>",
  "seenMark = mark;",
  "seenPlace = place;",
  "vec3 turned = normal;",
  "vec4 standing = vec4(transformed, 1.0);",
  "#ifdef USE_INSTANCING",
  "  standing = instanceMatrix * standing;",
  "  turned = mat3(instanceMatrix) * turned;",
  "#endif",
  "#ifdef USE_INSTANCING_COLOR",
  "  seenMark.rgb *= instanceColor;",
  "#endif",
  "#ifdef IS_LEAF",
  // `mark.a` holds how open the leaf is in steps of two, and whether it hangs or
  // stands loose at one end.
  "  float loose = LOOSE_CODE;",
  "  float sway = sin(morassWind.x * 1.1 + standing.x * 0.35 + standing.z * 0.27) + 0.45 * sin(morassWind.x * 2.7 + standing.z * 1.1 + standing.y * 0.8);",
  "  transformed += vec3(0.06, 0.015, 0.05) * sway * loose * (0.45 + 2.4 * morassWind.y);",
  "  standing = vec4(transformed, 1.0);",
  "  #ifdef USE_INSTANCING",
  "    standing = instanceMatrix * standing;",
  "  #endif",
  "#endif",
  "seenPoint = (modelMatrix * standing).xyz;",
  "seenNormal = turned;",
].join("\n");

/* ------------------------------------------------------------------ */
/* Solid things                                                         */
/* ------------------------------------------------------------------ */

// Breaks a flat place into uneven cells. Returns how near the edge of a cell it
// is (1 on the edge) and puts three numbers of the cell's own into `chunk`.
const CHUNK_GLSL = [
  "float chunkAt(vec2 place, out vec3 chunk) {",
  "  vec2 square = floor(place);",
  "  vec2 inSquare = place - square;",
  "  float nearest = 9.0;",
  "  float second = 9.0;",
  "  vec2 found = square;",
  "  for (int row = -1; row <= 1; row += 1) {",
  "    for (int column = -1; column <= 1; column += 1) {",
  "      vec2 beside = vec2(float(column), float(row));",
  "      vec2 mixed = fract(sin(mod(vec2(dot(square + beside, vec2(12.7, 31.1)), dot(square + beside, vec2(26.9, 18.3))), 628.318)) * 437.585);",
  "      vec2 way = beside + mixed - inSquare;",
  "      float apart = max(abs(way.x) * 1.1, abs(way.y)) * 0.6 + length(way) * 0.4;",
  "      if (apart < nearest) { second = nearest; nearest = apart; found = square + beside; } else if (apart < second) { second = apart; }",
  "    }",
  "  }",
  "  chunk = fract(sin(mod(vec3(dot(found, vec2(41.3, 28.9)), dot(found, vec2(13.1, 57.7)), dot(found, vec2(73.9, 9.7))), 628.318)) * 437.585);",
  "  return smoothstep(0.10, 0.0, second - nearest);",
  "}",
].join("\n");

// mark: kind, tone (128 is plain), moss, open to the sky.
const SOLID_COLOUR = [
  "float kind = floor(seenMark.x * 255.0 + 0.5);",
  "float tone = seenMark.y * 1.992;",
  "float mossy = seenMark.z;",
  "float open = seenMark.w;",
  "float soft = 0.0;",
  "float shine = 0.0;",
  "vec3 glow = vec3(0.0);",
  "vec3 face = normalize(seenNormal);",
  "float away = distance(seenPoint, cameraPosition);",
  "float nearBy = 1.0 - smoothstep(6.0, 26.0, away);",
  "vec3 share = pow(abs(face), vec3(4.0));",
  "share /= share.x + share.y + share.z;",
  "vec2 wallPlace = seenPoint.xy;",
  "if (share.x > share.z) { wallPlace = seenPoint.zy; }",
  "vec3 mossTile = texture2D(grainMap, seenPoint.xz / 2.7).rgb * share.y + texture2D(grainMap, wallPlace / 2.7).rgb * (1.0 - share.y);",
  "float mossGrain = mossTile.r;",
  "float patchy = 0.6 * noise(seenPoint.xz * 0.42 + seenPoint.y * 0.31 + 11.0) + 0.4 * noise(vec2(seenPoint.x + seenPoint.y, seenPoint.z - seenPoint.y) * 1.35 + 31.0);",
  "float bumpHeight = 0.0;",
  "float bumpSize = 0.0;",
  "vec3 stone = vec3(0.1);",
  "float mossUp = 0.35;",
  "float hullSeam = 0.0;",
  // `relief` is how much brighter or darker the grain's own hills and hollows are;
  // it goes on over the moss as well. `mossBase` is moss that grows on any side.
  "float relief = 0.0;",
  "float mossBase = 0.0;",
  "if (kind < 0.5) {",
  // A wall's own places run along it without a seam, whichever way it turns.
  "  wallPlace = seenPlace;",
  // Dark rock in flat layers, with blue and grey lichen.
  "  float broad = texture2D(grainMap, seenPoint.zy / 9.5).b * share.x + texture2D(grainMap, seenPoint.xz / 9.5).b * share.y + texture2D(grainMap, seenPoint.xy / 9.5).b * share.z;",
  "  float fine = texture2D(grainMap, wallPlace.yx / 2.3 + 0.4).b * (1.0 - share.y) + texture2D(grainMap, seenPoint.zx / 2.3 + 0.4).b * share.y;",
  "  float bent = seenPoint.y + 0.9 * noise(seenPoint.xz * 0.13 + 3.0) + 0.16 * broad;",
  "  float beds = noise(vec2(bent * 1.5, dot(seenPoint.xz, vec2(0.031, 0.043)) + 5.0));",
  "  float seam = smoothstep(0.075, 0.0, abs(beds - 0.5)) * (1.0 - share.y) * smoothstep(90.0, 20.0, away);",
  "  float light = broad * 0.62 + fine * 0.38;",
  "  stone = mix(vec3(0.012, 0.022, 0.028), vec3(0.090, 0.098, 0.090), smoothstep(0.15, 0.85, light)) * (0.72 + 0.56 * beds);",
  "  stone *= 1.0 - 0.45 * seam;",
  // The faces are broken into blocks: each has its own tilt and its own grey, with
  // a black crack to the next one.
  "  vec2 chunkPlace = wallPlace / vec2(2.3, 1.5);",
  "  if (share.y > 0.62) { chunkPlace = seenPoint.xz / 2.1; }",
  "  chunkPlace += 0.5 * vec2(noise(wallPlace * 0.8 + 21.0), noise(wallPlace.yx * 0.8 + 47.0));",
  "  vec3 chunk = vec3(0.5);",
  "  float crack = chunkAt(chunkPlace, chunk);",
  "  float broken = 1.0 - smoothstep(25.0, 80.0, away);",
  "  face = normalize(face + (chunk - 0.5) * vec3(1.15, 0.7, 1.15) * broken);",
  "  stone *= mix(1.0, (0.55 + 0.95 * chunk.y) * (1.0 - 0.72 * crack), broken);",
  // Whatever bulges is lit on its upper side and dark below it: read from the
  // picture a little further up.
  "  float fineAbove = texture2D(grainMap, (wallPlace.yx + vec2(0.055, 0.0)) / 2.3 + 0.4).b;",
  "  float broadAbove = texture2D(grainMap, (wallPlace + vec2(0.06, 0.28)) / 9.5).b;",
  "  float broadHere = texture2D(grainMap, wallPlace / 9.5).b;",
  "  relief = (clamp((fine - fineAbove) * 1.5, -0.5, 0.7) * nearBy + clamp((broadHere - broadAbove) * 1.9, -0.55, 0.9)) * (1.0 - share.y);",
  // Moss hangs on the blocks in patches as large as a door.
  "  mossBase = 0.18 * (chunk.x - 0.4) * broken + 0.34 * smoothstep(0.46, 0.70, noise(vec2(seenPoint.x + seenPoint.z * 0.8, seenPoint.y * 1.5 - seenPoint.z * 0.3) * 0.36 + 17.0));",
  "  float lichen = smoothstep(0.52, 0.66, noise(seenPoint.xz * 0.55 + seenPoint.y * vec2(0.63, 0.47) + 60.0) * 0.72 + fine * 0.28);",
  "  stone = mix(stone, vec3(0.056, 0.084, 0.092) * (0.35 + 1.5 * light), lichen * 0.42);",
  "  float pale = smoothstep(0.60, 0.74, noise(seenPoint.xz * 0.9 + seenPoint.y * vec2(0.7, 0.9) + 90.0) * 0.7 + broad * 0.3);",
  "  stone = mix(stone, vec3(0.120, 0.170, 0.160) * (0.3 + 1.3 * light), pale * 0.3);",
  // Water runs down it here and there.
  "  float runs = smoothstep(0.55, 0.75, noise(vec2(wallPlace.x * 0.55, wallPlace.y * 0.05 + 20.0))) * (1.0 - share.y);",
  "  stone *= 1.0 - 0.45 * runs;",
  "  shine = 0.5 * runs + 0.12;",
  "  mossUp = 0.55;",
  "  bumpHeight = broad * 0.13 + fine * 0.012;",
  "  bumpSize = 1.0;",
  "} else if (kind < 1.5) {",
  // Grey-green bark in long soft ropes, mottled, with a coat of moss on thick roots.
  "  vec2 bent = seenPlace + vec2(0.34 * (patchy - 0.5) + 0.12 * sin(seenPlace.y * 1.1), 0.0);",
  "  vec2 bark = texture2D(grainMap, bent / vec2(3.8, 8.2)).gb;",
  "  float fine = texture2D(grainMap, bent / vec2(1.9, 4.6) + 0.3).g;",
  "  float light = bark.x * 0.62 + fine * 0.38;",
  "  stone = mix(vec3(0.044, 0.058, 0.038), vec3(0.158, 0.196, 0.122), smoothstep(0.02, 1.0, light));",
  "  stone = mix(stone, vec3(0.130, 0.176, 0.140) * (0.5 + 0.8 * light), 0.4 * smoothstep(0.55, 0.75, patchy));",
  "  stone *= 0.62 + 0.76 * bark.y;",
  // Its grooves are lit from one side, read from the picture itself, so that they
  // stay smooth however close one comes.
  "  float beside = texture2D(grainMap, (bent + vec2(0.07, 0.03)) / vec2(3.8, 8.2)).g;",
  "  relief = clamp((bark.x - beside) * 1.7, -0.36, 0.45) * (0.4 + 0.6 * nearBy);",
  "  mossUp = 0.62;",
  "  mossBase = 0.30 * smoothstep(0.34, 0.60, mossy);",
  "} else if (kind < 2.5) {",
  // The hut: riveted bands of rusted plate under a coat of moss. `place` runs
  // round it and up.
  "  float grain = texture2D(grainMap, seenPlace / 3.1).b;",
  "  float fine = texture2D(grainMap, seenPlace / 0.9 + 0.2).b;",
  "  float run = texture2D(grainMap, vec2(seenPlace.x / 2.1, seenPlace.y / 7.0)).g;",
  "  vec2 plate = vec2(seenPlace.x / 2.9 + 0.5 * mod(floor(seenPlace.y / 1.72), 2.0), seenPlace.y / 1.72);",
  "  vec2 inPlate = abs(fract(plate) - 0.5);",
  "  hullSeam = max(smoothstep(0.488, 0.497, inPlate.x), smoothstep(0.462, 0.492, inPlate.y));",
  "  stone = mix(vec3(0.062, 0.074, 0.052), vec3(0.135, 0.118, 0.070), smoothstep(0.35, 0.7, noise(floor(plate) * 3.7 + 2.0) * 0.45 + run * 0.55));",
  // Over the porch the plates are brown with rust.
  "  vec2 fromHut = seenPoint.xz - HUT_PLACE.xz;",
  "  float roundHut = atan(fromHut.x, fromHut.y);",
  "  float rusty = smoothstep(0.06, 0.4, roundHut + 0.24 * (run - 0.5)) * smoothstep(1.9, 1.4, roundHut) * step(length(fromHut), 9.0);",
  "  stone = mix(stone, mix(vec3(0.085, 0.050, 0.034), vec3(0.230, 0.104, 0.056), run), rusty * 0.9);",
  "  stone *= (0.45 + 0.95 * grain) * (0.75 + 0.5 * fine);",
  // Bolts along the seams.
  "  vec2 bolt = abs(fract(vec2(seenPlace.x / 0.29, seenPlace.y / 1.72 + 0.07)) - vec2(0.5, 0.5)) * vec2(0.29, 1.72);",
  "  float isBolt = smoothstep(0.034, 0.022, length(bolt)) * (1.0 - smoothstep(12.0, 24.0, away));",
  "  stone *= 1.0 + 0.7 * isBolt;",
  "  bumpHeight = grain * 0.05 - hullSeam * 0.05 + isBolt * 0.02;",
  "  bumpSize = 1.0;",
  "  mossUp = 0.22;",
  "  shine = 0.10;",
  "} else if (kind < 3.5) {",
  // Old planks.
  "  float grain = texture2D(grainMap, seenPlace / vec2(0.7, 3.4)).g;",
  "  stone = mix(vec3(0.030, 0.027, 0.020), vec3(0.165, 0.140, 0.092), smoothstep(0.1, 0.9, grain));",
  "  bumpHeight = grain * 0.03;",
  "  bumpSize = 1.0;",
  "} else if (kind < 4.5) {",
  // Something that shines by itself: `moss` is how bright.
  "  float grain = texture2D(grainMap, seenPlace / vec2(0.5, 2.6)).g;",
  "  stone = vec3(0.0);",
  "  glow = mix(vec3(1.0, 0.36, 0.09), vec3(1.0, 0.70, 0.36), smoothstep(0.45, 1.0, mossy)) * (0.45 + 0.9 * grain) * mossy * tone * 3.0;",
  "  mossy = 0.0;",
  "} else if (kind < 5.5) {",
  // Painted metal of the Imperium, dark, scratched at its edges.
  "  float grain = texture2D(grainMap, seenPlace / 1.4).b;",
  "  stone = vec3(0.036, 0.044, 0.052) * (0.6 + 0.8 * grain);",
  "  shine = 0.55;",
  "  bumpHeight = grain * 0.008;",
  "  bumpSize = 1.0;",
  "} else if (kind < 6.5) {",
  "  stone = vec3(0.030, 0.056, 0.060);",
  "  shine = 2.2;",
  "} else if (kind > 8.5 && kind < 9.5) {",
  // Orange panels, faded and scratched; with `moss` it is yellow paint.
  "  float grain = texture2D(grainMap, seenPlace / 1.7).b;",
  "  stone = mix(vec3(0.310, 0.130, 0.070), vec3(0.420, 0.290, 0.040), mossy) * (0.45 + 0.95 * grain);",
  "  stone = mix(stone, vec3(0.050, 0.044, 0.038), smoothstep(0.62, 0.74, grain) * 0.6);",
  "  shine = 0.3;",
  "  bumpHeight = grain * 0.01;",
  "  bumpSize = 1.0;",
  "  mossy = 0.0;",
  "} else if (kind > 9.5 && kind < 10.5) {",
  "  stone = texture2D(signMap, seenPlace).rgb * 0.62;",
  "} else if (kind > 10.5 && kind < 11.5) {",
  // Pale blue-green slabs, worn smooth.
  "  float broad = texture2D(grainMap, seenPoint.xz / 4.3).b;",
  "  float fine = texture2D(grainMap, wallPlace.yx / 1.1).b * (1.0 - share.y) + texture2D(grainMap, seenPoint.zx / 1.1).b * share.y;",
  "  stone = mix(vec3(0.020, 0.036, 0.038), vec3(0.074, 0.112, 0.112), broad * 0.6 + fine * 0.4);",
  "  stone *= 1.0 - 0.5 * smoothstep(0.05, 0.0, abs(noise(seenPoint.xz * 0.9 + 70.0) - 0.5)) * share.y;",
  // The rim of the way in is the same stuff, bare and pale.
  "  stone = mix(stone, vec3(0.155, 0.125, 0.112) * (0.6 + 0.6 * fine), step(1.5, tone));",
  "  shine = 0.35;",
  "  bumpHeight = broad * 0.03 + fine * 0.012;",
  "  bumpSize = 1.0;",
  "  mossUp = 0.1;",
  "} else if (kind > 11.5) {",
  // Small lamps: red ones, and pale yellow-green ones.
  "  vec3 lampTone = vec3(1.0, 0.115, 0.070);",
  "  if (kind > 12.5) { lampTone = vec3(0.80, 0.95, 0.46); }",
  "  stone = vec3(0.0);",
  "  glow = lampTone * tone * 2.2;",
  "  mossy = 0.0;",
  "} else if (kind < 7.5) {",
  // The ground: moss and short grass on brown mud. `moss` is how green.
  "  float clump = texture2D(grainMap, seenPoint.xz / 6.1 + 0.3).r;",
  "  float fine = texture2D(grainMap, seenPoint.zx / 1.15).r;",
  "  float level = seenPoint.y + 0.2;",
  "  float wander = noise(seenPoint.xz * 0.55 + 4.0) * 0.6 + noise(seenPoint.xz * 1.9 + 44.0) * 0.4;",
  "  vec3 mud = mix(vec3(0.020, 0.013, 0.010), vec3(0.078, 0.056, 0.040), smoothstep(0.2, 0.8, clump * 0.55 + fine * 0.45));",
  "  vec3 grass = mix(vec3(0.011, 0.027, 0.012), vec3(0.062, 0.096, 0.040), smoothstep(0.18, 0.88, mossGrain * 0.42 + fine * 0.3 + clump * 0.28));",
  "  grass = mix(grass, vec3(0.088, 0.108, 0.040) * (0.35 + 1.1 * fine), 0.45 * smoothstep(0.5, 0.75, wander));",
  "  float green = smoothstep(0.22, 0.46, level * 0.75 + (wander - 0.5) * 0.8 + (clump - 0.5) * 0.35) * mossy;",
  // Where it is steep the rock below shows.
  "  float steep = smoothstep(0.80, 0.58, face.y);",
  "  float bare = texture2D(grainMap, wallPlace.yx / 3.3 + 0.4).b;",
  "  green *= 1.0 - steep;",
  "  mud = mix(mud, mix(vec3(0.012, 0.018, 0.018), vec3(0.070, 0.082, 0.078), smoothstep(0.15, 0.85, bare)), steep);",
  "  open *= 1.0 - 0.45 * steep;",
  "  stone = mix(mud, grass, green);",
  "  shine = 0.9 * (1.0 - green) * smoothstep(0.7, 0.1, level);",
  "  stone *= mix(1.0, 0.62, smoothstep(0.35, 0.0, level));",
  // Flat blue-grey stone shows through the grass of the hill.
  "  float worn = texture2D(grainMap, seenPoint.xz / 3.1 + 0.2).b;",
  "  float plate = smoothstep(0.62, 0.68, noise(seenPoint.xz * vec2(0.42, 0.55) + 130.0) * 0.72 + worn * 0.28) * smoothstep(-36.0, -44.0, seenPoint.z) * step(-90.0, seenPoint.z) * step(abs(seenPoint.x), 14.0);",
  "  stone = mix(stone, mix(vec3(0.020, 0.034, 0.039), vec3(0.088, 0.120, 0.126), smoothstep(0.2, 0.8, worn)), plate * 0.85);",
  "  bumpHeight = (clump * 0.075 + mossGrain * 0.045) * (0.35 + 0.65 * green) + fine * 0.006 + plate * worn * 0.05;",
  "  bumpSize = 1.0;",
  "  if (level < 0.12 && level < 0.02 + 0.16 * smoothstep(0.3, 0.7, wander) + (fine - 0.5) * 0.05) { discard; }",
  "  mossy = 0.0;",
  "} else {",
  // Inside the hut: boards and packed earth, `moss` says how pale.
  "  float grain = texture2D(grainMap, seenPlace / vec2(0.8, 3.0)).g;",
  "  stone = mix(vec3(0.095, 0.074, 0.048), vec3(0.215, 0.170, 0.110), grain) * (0.7 + 0.6 * mossy);",
  "  bumpHeight = grain * 0.03;",
  "  bumpSize = 1.0;",
  "  mossy = 0.0;",
  "}",
  // Moss on whatever looks up, in cushions, with a light rim.
  "float cover = smoothstep(0.42, 0.62, mossBase + mossy * 0.72 + (face.y - 0.45) * mossUp + (patchy - 0.5) * 0.85 + (mossGrain - 0.5) * 0.35) * smoothstep(0.0, 0.15, mossy);",
  "vec3 moss = mix(vec3(0.026, 0.054, 0.020), vec3(0.126, 0.180, 0.086), smoothstep(0.12, 0.95, mossGrain * 0.75 + 0.25 * patchy));",
  "moss = mix(moss, vec3(0.154, 0.176, 0.074) * (0.3 + mossGrain), 0.5 * smoothstep(0.55, 0.8, patchy));",
  "stone = mix(stone, moss, cover);",
  "stone = mix(stone, vec3(0.010, 0.013, 0.011), hullSeam * (0.85 - 0.35 * cover));",
  "bumpHeight = mix(bumpHeight, mossGrain * 0.05, cover);",
  "shine *= 1.0 - cover;",
  "stone *= tone * (1.0 + relief * (1.0 - 0.45 * cover));",
  // Lets the grain stand out, by how its height changes from dot to dot.
  "if (bumpSize > 0.0) {",
  "  vec3 across = dFdx(seenPoint);",
  "  vec3 along = dFdy(seenPoint);",
  "  vec3 first = cross(along, face);",
  "  vec3 second = cross(face, across);",
  "  float turnedBy = dot(across, first);",
  "  vec3 slope = sign(turnedBy) * (dFdx(bumpHeight) * first + dFdy(bumpHeight) * second);",
  "  face = normalize(abs(turnedBy) * face - slope * (0.04 + 0.96 * nearBy) * mix(0.3, 1.1, smoothstep(1.5, 7.0, away)));",
  "}",
].join("\n");

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

// mark: the leaf's own colour (128 is plain) and how open it stands.
const LEAF_COLOUR = [
  "vec4 leaf = texture2D(leafMap, seenPlace, -0.7);",
  "vec2 dots = seenPlace * vec2(textureSize(leafMap, 0));",
  "float shrunk = log2(max(1.0, max(length(dFdx(dots)), length(dFdy(dots)))));",
  // Small copies of the picture are thinner; far crowns must stay full.
  "if (leaf.a * (1.0 + 0.17 * min(4.0, shrunk)) < 0.40) { discard; }",
  "vec3 face = normalize(seenNormal);",
  "float open = floor(seenMark.a * 255.0 / 2.0) / 127.0;",
  "float soft = 0.42;",
  "float shine = 0.0;",
  "vec3 glow = vec3(0.0);",
  "vec3 stone = leaf.rgb * leaf.rgb * (0.7 + 1.9 * leaf.rgb) * pow(max(seenMark.rgb, 0.0) * 1.992, vec3(1.5));",
  // Little green gets through the mist: all leaves are a cool grey green. Only
  // blue petals and orange tips keep their own colour.
  "float own = smoothstep(0.0, 0.10, max(leaf.r - leaf.g, leaf.b - leaf.g));",
  "stone = mix(vec3(0.92, 1.03, 0.70) * dot(stone, vec3(0.22, 0.70, 0.08)), stone, 0.34 + 0.56 * own) * mix(1.36, 0.85, own);",
].join("\n");

/* ------------------------------------------------------------------ */
/* The materials                                                        */
/* ------------------------------------------------------------------ */

// The numbers both shaders read, changed by selina-morass-around.js every frame.
export function makeShared(THREE, pictures) {
  return {
    grainMap: { value: pictures.grain },
    leafMap: { value: pictures.leaves },
    signMap: { value: pictures.sign },
    shadeMap: { value: null },
    cornerNumbers: { value: makeCornerNumbers(THREE) },
    morassWind: { value: new THREE.Color(0, 0, 0) },
    airTime: { value: 0 },
    sunLight: { value: new THREE.Color(1, 1, 1) },
    skyLight: { value: new THREE.Color(1, 1, 1) },
    earthLight: { value: new THREE.Color(1, 1, 1) },
    // What falls on the water, which has no shade of its own.
    marshLight: { value: new THREE.Color(1, 1, 1) },
    // Below this nothing is drawn: set while the water's mirror picture is made.
    mirrorFloor: { value: -100 },
  };
}

// Makes the material for solid things, or for leaves.
export function makeMorassMaterial(THREE, isLeaf, shared) {
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  let colour = SOLID_COLOUR;
  let head = "uniform sampler2D grainMap;\nuniform sampler2D signMap;\n" + COMMON + "\n" + CHUNK_GLSL;
  let key = "solid";
  let turnFace = "if (!gl_FrontFacing) { face = -face; }";
  if (isLeaf) {
    colour = LEAF_COLOUR;
    head = "uniform sampler2D leafMap;\n" + COMMON;
    key = "leaf";
    turnFace = "";
    material.defines = { IS_LEAF: 1 };
  }
  material.onBeforeCompile = function addMorass(shader) {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = VERTEX_HEAD + "\n" + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_MOVE.replace("LOOSE_CODE", "mod(floor(mark.a * 255.0 + 0.5), 2.0)"));
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", head + "\nvoid main() {")
      .replace("vec3 outgoingLight = reflectedLight.indirectDiffuse;", ["vec3 outgoingLight;", colour, turnFace, LIGHTING, "outgoingLight = seen;"].join("\n"))
      .replace("#include <fog_fragment>", FOG_CODE);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "selina-morass-around-" + key;
  };
  return material;
}

// Explore: how everything round the Landing looks (see the-landing-around.js):
// one shader in six kinds. "solid" is rock, concrete, plaster, wood, metal and
// bark; "tile" has a picture on it (the-landing-around-paint.js); "leaf" is
// leaves on cards; "land" is the ground, "still" the lagoon and the basins, "fall"
// the falling water. The light comes from the sun and shade
// that the-landing-around-shade.js worked out.

import { CORNER_NOISE_GLSL } from "../../fishing/corner-noise.js";
import { PATH_MAP, TILES } from "./the-landing-around-paint.js";
import { SHADE_BOX } from "./the-landing-around-shade.js";
import { SUN_WAY } from "./the-landing-around-plan.js";

// A number the way a shader wants it written.
function decimal(value) {
  return value.toFixed(4);
}

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// How much blue air lies between the eye and a place, 0 to 1. `airLook` is the
// time, how much thinner it is from far outside, the rain, and how far the eye is
// in the misty cave with the pool.
export const AIR_GLSL = [
  "uniform vec4 airLook;",
  "float airAt(vec3 point, vec3 eye) {",
  "  float away = max(0.0, distance(point, eye) - 6.0) * airLook.y;",
  "  float low = 1.0 + 0.5 * smoothstep(8.0, -40.0, min(point.y, eye.y));",
  "  float amount = pow(max(0.0, away * low / 178.0), 1.55) * (1.0 + 0.6 * airLook.z) + 4.0 * smoothstep(400.0, 570.0, length(point.xz)) * step(point.y, -30.0);",
  // The Tower's underside melts into the haze that hangs under it.
  "  amount += 1.9 * smoothstep(128.0, 62.0, point.y) * smoothstep(40.0, 60.0, point.y) * smoothstep(120.0, 220.0, length(point.xz));",
  "  amount *= mix(1.0, 0.68, smoothstep(108.0, 145.0, point.y));",
  "  return 1.0 - exp(-amount);",
  "}",
  // Pale, a little bluer where it is thin.
  "vec3 airTint(vec3 colour, vec3 way, float amount) {",
  "  vec3 tint = colour * mix(vec3(0.70, 0.80, 0.92), vec3(1.08, 1.08, 1.05), smoothstep(0.05, 0.75, amount));",
  // Where nothing else is left it is as white as the foot of the sky.
  "  tint *= mix(vec3(1.0), vec3(1.63, 1.55, 1.43), smoothstep(0.86, 1.0, amount) * (1.0 - airLook.z));",
  // In rain the sky up there is dark, and so is the air before it.
  "  return tint * mix(vec3(1.0), vec3(0.40, 0.47, 0.58), airLook.z * smoothstep(0.04, 0.34, normalize(way).y));",
  "}",
].join("\n");

/* ------------------------------------------------------------------ */
/* Shared pieces of the shader                                          */
/* ------------------------------------------------------------------ */

const VERTEX_HEAD = [
  "attribute vec4 mark;",
  "attribute vec3 tint;",
  "varying vec3 groundPoint;",
  "varying vec3 groundNormal;",
  "varying vec4 groundMark;",
  "varying vec3 groundTint;",
  "varying vec2 groundPlace;",
  "uniform vec4 airLook;",
  "uniform vec2 gustLook;",
].join("\n");

const VERTEX_MOVE = [
  "#include <begin_vertex>",
  "float swing = sin(airLook.x * 1.25 + position.x * 0.55 + position.y * 0.31) + 0.45 * sin(airLook.x * 3.3 + position.z * 1.7 + position.x);",
  "transformed += vec3(0.11, 0.03, 0.08) * swing * mark.z * (0.45 + 2.0 * gustLook.x);",
  "groundMark = mark;",
  "groundTint = tint;",
  "groundPlace = uv;",
  "groundPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;",
  "groundNormal = normal;",
].join("\n");

const FRAGMENT_HEAD = [
  "varying vec3 groundPoint;",
  "varying vec3 groundNormal;",
  "varying vec4 groundMark;",
  "varying vec3 groundTint;",
  "varying vec2 groundPlace;",
  "uniform sampler2D grainMap;",
  "uniform sampler2D tileMap;",
  "uniform sampler2D leafMap;",
  "uniform sampler2D pathMap;",
  "uniform sampler2D shadeMap;",
  "uniform vec3 sunLight;",
  "uniform vec3 skyLight;",
  "uniform vec3 earthLight;",
  "const vec3 SUN_WAY = vec3(" + SUN_WAY.map(decimal).join(", ") + ");",
  CORNER_NOISE_GLSL,
  AIR_GLSL,
  "float drift(vec2 spot) {",
  "  return 0.54 * noise(spot) + 0.30 * noise(spot.yx * 2.3 + 17.0) + 0.16 * noise(spot * 5.3 + 5.0);",
  "}",
  "vec3 plain(vec3 shown) {",
  "  return pow(max(shown, 0.0), vec3(2.2));",
  "}",
  // Leans a face by the slope of a height that was worked out for every dot.
  "vec3 roughFace(vec3 face, float height, float strength) {",
  "  vec3 across = dFdx(groundPoint);",
  "  vec3 along = dFdy(groundPoint);",
  "  vec3 first = cross(along, face);",
  "  vec3 second = cross(face, across);",
  "  float span = dot(across, first);",
  "  vec3 slope = sign(span) * (clamp(dFdx(height), -0.3, 0.3) * first + clamp(dFdy(height), -0.3, 0.3) * second);",
  "  return normalize(max(abs(span), 0.000000000001) * face - slope * strength);",
  "}",
  // The sun at a place (x) and how open to the sky it is (y).
  "vec2 lightAt(vec3 point, vec3 face) {",
  "  vec2 place = (point.xz + face.xz * 0.5 - vec2(" + decimal(SHADE_BOX.left) + ", " + decimal(SHADE_BOX.far) + ")) / vec2(" + decimal(SHADE_BOX.wide) + ", " + decimal(SHADE_BOX.deep) + ");",
  "  if (place.x < 0.002 || place.x > 0.998 || place.y < 0.002 || place.y > 0.998) { return vec2(1.0); }",
  "  vec4 shade = texture2D(shadeMap, place);",
  "  float sun = smoothstep(-0.30, 0.45, point.y - shade.r);",
  "  float leaves = smoothstep(-1.4, 0.4, point.y - shade.g);",
  "  float holes = smoothstep(0.44, 0.60, noise(point.xz * 1.7 + point.y) * 0.6 + noise(point.zx * 4.1 + 9.0) * 0.4);",
  "  sun *= mix(0.16 + 0.62 * holes, 1.0, leaves);",
  "  float open = 1.0 - 0.36 * smoothstep(0.0, 9.0, shade.b - point.y + 0.4);",
  // Toward the edge of the picture its shade fades out.
  "  vec2 inner = smoothstep(vec2(0.0), vec2(0.10), place) * smoothstep(vec2(0.0), vec2(0.10), 1.0 - place);",
  "  return mix(vec2(1.0), vec2(sun, open), inner.x * inner.y);",
  "}",
].join("\n");

const START = [
  "vec3 face = normalize(groundNormal);",
  "float away = distance(groundPoint, cameraPosition);",
  "float nearBy = 1.0 - smoothstep(9.0, 42.0, away);",
  "vec3 stone = plain(groundTint);",
  "vec3 glow = vec3(0.0);",
  "float mossy = groundMark.y;",
  "float wrap = 0.0;",
  "float shine = 0.0;",
].join("\n");

/* ------------------------------------------------------------------ */
/* The kinds                                                            */
/* ------------------------------------------------------------------ */

const SOLID_COLOUR = [
  "if (!gl_FrontFacing) { face = -face; }",
  "float kind = floor(groundMark.x * 255.0 / 16.0 + 0.5);",
  // The pictures lie on a face the way it really stands, not the way it is lit,
  // or they would be drawn out in the gaps between the blocks.
  "vec3 flatFace = normalize(cross(dFdx(groundPoint), dFdy(groundPoint)) + vec3(0.00001));",
  "vec3 share = pow(abs(mix(face * sign(dot(face, flatFace)), flatFace, 0.75)), vec3(4.0));",
  "share /= share.x + share.y + share.z;",
  "vec2 wallPlace = groundPoint.xy;",
  "if (share.x > share.z) { wallPlace = groundPoint.zy; }",
  "if (share.y > max(share.x, share.z)) { wallPlace = groundPoint.xz; }",
  "float patchy = drift(wallPlace / 5.6 + 50.0);",
  "float stained = drift(wallPlace / vec2(1.9, 8.5) + 20.0);",
  "float height = 0.0;",
  "if (kind < 0.5) {",
  // Rock: worn faces in two sizes, dark runs, pale lichen and long cracks.
  "  float large = dot(share, vec3(texture2D(grainMap, groundPoint.zy / 9.5).r, texture2D(grainMap, groundPoint.xz / 9.5).r, texture2D(grainMap, groundPoint.xy / 9.5).r));",
  "  float small = texture2D(grainMap, wallPlace.yx / 3.3 + 0.31).r;",
  "  float tiny = mix(0.45, texture2D(grainMap, wallPlace.yx / 0.83).r, nearBy);",
  "  float light = large * 0.62 + small * 0.38;",
  "  height = dot(share, vec3(texture2D(grainMap, groundPoint.zy / 9.5, 1.6).r, texture2D(grainMap, groundPoint.xz / 9.5, 1.6).r, texture2D(grainMap, groundPoint.xy / 9.5, 1.6).r)) * 0.50 + texture2D(grainMap, wallPlace.yx / 3.3 + 0.31, 2.2).r * 0.14;",
  "  stone *= 0.30 + 1.42 * light;",
  "  stone *= 0.72 + 0.62 * tiny;",
  "  stone *= mix(vec3(1.0), vec3(0.42, 0.46, 0.52), 0.8 * smoothstep(0.50, 0.66, stained) * (1.0 - share.y));",
  "  stone = mix(stone, vec3(0.44, 0.43, 0.37) * (0.35 + 1.3 * light), 0.42 * smoothstep(0.58, 0.72, patchy) * step(0.28, light));",
  "  float bend = noise(wallPlace * 0.55) * 1.6;",
  "  float crackField = noise(vec2(wallPlace.x * 0.42 + bend, wallPlace.y * 0.11 + 7.0));",
  "  float crackPixel = max(0.0001, fwidth(crackField));",
  "  float crackWide = 0.016 * smoothstep(0.38, 0.7, noise(wallPlace * 0.6 + 31.0));",
  "  float crack = (1.0 - smoothstep(crackWide * 0.3, crackWide + crackPixel, abs(crackField - 0.5))) * smoothstep(0.0, 0.008, crackWide);",
  "  stone *= 1.0 - 0.62 * crack * (1.0 - smoothstep(60.0, 150.0, away));",
  "  height -= 0.12 * crack;",
  // Wet and dark just over the pond, not on the outer cliffs.
  "  stone *= mix(0.45, 1.0, min(1.0, smoothstep(-0.15, 0.9, groundPoint.y + (light - 0.4) * 0.8) + step(groundPoint.y, -3.0) + smoothstep(25.0, 31.0, distance(groundPoint.xz, vec2(4.0, 2.0)))));",
  // The foot of the outer cliffs is wet from the lagoon.
  "  stone *= mix(vec3(0.34, 0.42, 0.38), vec3(1.0), max(smoothstep(-43.0, -31.0, groundPoint.y + (light - 0.4) * 5.0), smoothstep(150.0, 170.0, length(groundPoint.xz))));",
  "} else if (kind < 1.5) {",
  // Cast concrete: the lines of its boards, streaks under every edge, chips.
  "  float poured = texture2D(grainMap, wallPlace / 4.3).g;",
  "  float fine = mix(0.6, texture2D(grainMap, wallPlace / 1.1 + 0.4).g, nearBy);",
  "  height = texture2D(grainMap, wallPlace / 4.3, 1.6).g * 0.05;",
  "  stone *= 0.50 + 0.52 * poured + 0.28 * fine;",
  "  stone *= mix(vec3(1.0), vec3(0.34, 0.37, 0.34), 0.85 * smoothstep(0.46, 0.68, stained) * (1.0 - share.y));",
  "  stone *= 0.78 + 0.44 * patchy;",
  "  vec2 joint = abs(fract(wallPlace / vec2(2.9, 2.35) + vec2(0.21, 0.37)) - 0.5) * vec2(2.9, 2.35);",
  "  float seam = max(smoothstep(0.03, 0.006, abs(joint.x - 1.45) ), smoothstep(0.03, 0.006, abs(joint.y - 1.175)));",
  "  stone *= 1.0 - 0.42 * seam * nearBy * (1.0 - share.y);",
  "  float hair = noise(wallPlace * vec2(0.9, 0.7) + vec2(noise(wallPlace * 2.0) * 0.8, 3.0));",
  "  stone *= 1.0 - 0.24 * (1.0 - smoothstep(0.0, 0.004 + fwidth(hair), abs(hair - 0.5))) * smoothstep(0.56, 0.68, patchy) * nearBy;",
  "} else if (kind < 2.5) {",
  // Plaster that peels off in patches and shows the wall.
  "  float poured = texture2D(grainMap, wallPlace / 3.1).g;",
  "  float fine = texture2D(grainMap, wallPlace / 0.9).g;",
  "  float gone = smoothstep(0.585, 0.605, drift(wallPlace / 1.7 + 8.0) + (fine - 0.6) * 0.08);",
  "  stone *= 0.55 + 0.6 * poured;",
  "  stone = mix(stone, vec3(0.26, 0.23, 0.20) * (0.4 + 0.9 * fine), gone);",
  "  stone *= mix(vec3(1.0), vec3(0.42, 0.46, 0.44), 0.75 * smoothstep(0.48, 0.66, stained));",
  "  height = texture2D(grainMap, wallPlace / 0.9, 2.2).g * 0.02 - gone * 0.03;",
  "} else if (kind < 3.5) {",
  // Old carved wood: grain along the longer way, dark in the joints.
  "  vec2 along = wallPlace;",
  "  if (groundMark.w > 0.0) { along = wallPlace.yx; }",
  "  float grain = texture2D(grainMap, along / vec2(0.62, 2.4)).b;",
  "  float broad = texture2D(grainMap, along / vec2(2.6, 9.0) + 0.3).b;",
  "  stone *= 0.42 + 0.62 * grain + 0.36 * broad;",
  "  height = texture2D(grainMap, along / vec2(0.62, 2.4), 2.0).b * 0.02;",
  "} else if (kind < 4.5) {",
  // Painted metal, rusting along its edges.
  "  float fine = texture2D(grainMap, wallPlace / 1.7).g;",
  "  float rusty = smoothstep(0.56, 0.70, drift(wallPlace / 2.6 + 70.0));",
  "  stone *= 0.62 + 0.52 * fine;",
  "  stone = mix(stone, vec3(0.20, 0.095, 0.045) * (0.5 + 0.9 * fine), 0.6 * rusty);",
  "  shine = 0.10;",
  "} else if (kind < 5.5) {",
  // Bark: deep furrows along the stem, whichever way it leans.
  "  vec2 barkPlace = vec2(groundPlace.x, groundPlace.y / 11.0);",
  "  float wide = texture2D(grainMap, barkPlace + 0.17).b;",
  "  float fine = texture2D(grainMap, barkPlace * vec2(3.0, 3.1)).b;",
  "  float light = wide * 0.55 + fine * 0.45;",
  "  stone *= 0.24 + 1.5 * light;",
  "  stone = mix(stone, stone * vec3(1.12, 0.94, 0.84), smoothstep(0.5, 0.7, patchy));",
  "  height = texture2D(grainMap, barkPlace + 0.17, 3.0).b * 0.13;",
  "} else if (kind < 6.5) {",
  "  stone *= 0.62 + 0.52 * texture2D(grainMap, wallPlace / vec2(0.7, 3.0)).b;",
  "  wrap = 0.5;",
  "} else {",
  // Copper: smooth, brown in patches, with fine seams between its plates.
  "  float fine = texture2D(grainMap, wallPlace / 2.2).g;",
  "  stone *= mix(vec3(0.50, 0.42, 0.42), vec3(1.05), smoothstep(0.36, 0.62, patchy + (fine - 0.6) * 0.5));",
  "  vec2 plate = abs(fract(groundPlace * vec2(8.0, 6.0) + vec2(floor(groundPlace.y * 6.0) * 0.5, 0.0)) - 0.5);",
  "  vec2 plateLine = fwidth(groundPlace * vec2(8.0, 6.0)) * 0.8;",
  "  stone *= 1.0 - 0.17 * nearBy * max(smoothstep(0.5 - 0.012 - plateLine.x, 0.5, plate.x), smoothstep(0.5 - 0.02 - plateLine.y, 0.5, plate.y));",
  "  shine = 0.42;",
  "}",
  "face = roughFace(face, height, 0.62);",
  // Moss settles on what looks up, and creeps down the shady sides.
  "float mossField = drift(groundPoint.xz / 2.3 + groundPoint.y * 0.21 + 60.0) + (texture2D(grainMap, wallPlace / 1.7 + 0.6).r - 0.5) * 0.30;",
  "float upward = normalize(groundNormal).y;",
  "if (!gl_FrontFacing) { upward = -upward; }",
  "float mossHere = smoothstep(0.50, 0.74, mossField + upward * 0.42 + mossy * 0.62 + 0.36 * smoothstep(0.55, 1.0, mossy) * (1.0 - abs(upward)) - 0.40) * smoothstep(0.02, 0.16, mossy);",
  "float mossGrain = mix(0.55, texture2D(grainMap, groundPoint.xz / 0.8 + groundPoint.y * 0.7).r * 0.7 + texture2D(grainMap, wallPlace / 0.37).r * 0.5, nearBy);",
  "vec3 mossTone = mix(vec3(0.040, 0.072, 0.024), vec3(0.150, 0.198, 0.056), drift(groundPoint.xz / 1.1 + groundPoint.y + 4.0) * 0.6 + 0.36 * upward + 0.08);",
  "stone = mix(stone, mossTone * (0.35 + 1.15 * mossGrain), mossHere);",
  "shine *= 1.0 - mossHere;",
].join("\n");

const TILE_COLOUR = [
  "if (!gl_FrontFacing) { face = -face; }",
  "vec4 tile = texture2D(tileMap, groundPlace);",
  "vec2 dots = groundPlace * vec2(textureSize(tileMap, 0));",
  "float shrunk = log2(max(1.0, max(length(dFdx(dots)), length(dFdy(dots)))));",
  "if (tile.a * (1.0 + 0.35 * min(3.0, shrunk)) < 0.45) { discard; }",
  "stone = tile.rgb * (stone * 1.25);",
  "vec2 wallPlace = vec2(groundPoint.x + groundPoint.z, groundPoint.y);",
  "float fine = texture2D(grainMap, wallPlace / 1.4).g;",
  "stone *= mix(1.0, 0.62 + 0.6 * fine, nearBy);",
  "stone *= mix(vec3(1.0), vec3(0.46, 0.50, 0.46), 0.7 * smoothstep(0.52, 0.70, drift(wallPlace / vec2(1.3, 6.0) + 11.0)));",
  "float mossField = drift(groundPoint.xz / 1.9 + groundPoint.y * 0.3 + 25.0);",
  "stone = mix(stone, vec3(0.085, 0.125, 0.042) * (0.4 + 1.1 * fine), smoothstep(0.52, 0.70, mossField + mossy * 0.5 - 0.2) * step(0.01, mossy) * 0.9);",
  "glow = tile.rgb * groundMark.w * 2.6;",
  "wrap = 0.12;",
].join("\n");

const LEAF_COLOUR = [
  "vec4 leaf = texture2D(leafMap, groundPlace);",
  "vec2 dots = groundPlace * vec2(textureSize(leafMap, 0));",
  "float shrunk = log2(max(1.0, max(length(dFdx(dots)), length(dFdy(dots)))));",
  // Small copies of the picture are thinner; far crowns must stay full.
  "if (leaf.a * (1.0 + 0.72 * min(4.0, shrunk)) < 0.42) { discard; }",
  "stone = leaf.rgb * stone * 1.12;",
  "stone *= 0.82 + 0.36 * noise(groundPoint.xz * 0.9 + groundPoint.y * 0.7);",
  "wrap = 0.42;",
  "float through = pow(max(0.0, dot(normalize(groundPoint - cameraPosition), SUN_WAY)), 3.0);",
  "glow = stone * sunLight * 0.35 * through;",
].join("\n");

const LAND_COLOUR = [
  "vec2 spot = groundPoint.xz;",
  "vec2 mapPlace = (spot - vec2(" + decimal(PATH_MAP.left) + ", " + decimal(PATH_MAP.far) + ")) / " + decimal(PATH_MAP.size) + ";",
  "vec3 path = vec3(0.0);",
  "if (mapPlace.x > 0.004 && mapPlace.x < 0.996 && mapPlace.y > 0.004 && mapPlace.y < 0.996) { path = texture2D(pathMap, mapPlace).rgb; }",
  "float broad = drift(spot / 11.0 + 4.0);",
  "float middle = drift(spot / 2.7 + 33.0);",
  "vec3 flat3 = abs(normalize(groundNormal));",
  // On steep places the picture runs down the slope instead of being drawn out.
  "vec2 place = spot;",
  "if (flat3.y < 0.62) { place = vec2(spot.x + spot.y, groundPoint.y); }",
  "float grit = texture2D(grainMap, place / 2.1).r;",
  "float fine = mix(0.5, texture2D(grainMap, place.yx / 0.57).r, nearBy);",
  // Grass: many short strokes of light and dark, yellower where it is dry.
  "float blades = mix(0.5, texture2D(grainMap, spot * mat2(0.8, 0.6, -0.6, 0.8) / vec2(0.35, 0.9)).b, nearBy);",
  "vec3 grass = mix(vec3(0.026, 0.090, 0.022), vec3(0.112, 0.196, 0.050), smoothstep(0.30, 0.70, middle * 0.6 + broad * 0.4));",
  "grass = mix(grass, vec3(0.190, 0.230, 0.074), 0.4 * smoothstep(0.56, 0.72, broad));",
  "grass *= 0.42 + 0.72 * blades + 0.38 * grit;",
  "vec3 earth = mix(vec3(0.088, 0.054, 0.028), vec3(0.275, 0.182, 0.100), smoothstep(0.25, 0.75, grit * 0.5 + middle * 0.5)) * (0.55 + 0.9 * fine);",
  "float overWater = groundPoint.y + 0.2 + (middle - 0.5) * 0.35;",
  "float inGarden = step(-3.0, groundPoint.y);",
  "float steep = 1.0 - smoothstep(0.62, 0.86, normalize(groundNormal).y + (middle - 0.5) * 0.2);",
  "float bare = max(max(smoothstep(0.62, 0.74, broad * 0.5 + middle * 0.5) * 0.8, steep), max(path.b * smoothstep(0.35, 0.62, middle + 0.12), smoothstep(0.42, 0.18, overWater) * inGarden));",
  "bare = clamp(max(bare, groundMark.x), 0.0, 1.0);",
  "stone = mix(grass, earth, bare);",
  // Wet sand along the water, green silt under it.
  "stone = mix(stone, vec3(0.36, 0.29, 0.17) * (0.6 + 0.7 * fine), smoothstep(0.22, 0.08, abs(overWater - 0.10)) * inGarden * 0.75);",
  "stone *= mix(1.0, 0.52, smoothstep(0.16, 0.0, overWater) * inGarden);",
  "face = roughFace(face, texture2D(grainMap, place / 2.1, 1.8).r * mix(0.03, 0.10, bare), 0.9);",
  // The mosaic of the paths, laid askew, with a cream kerb.
  "vec2 tilePlace = spot * mat2(0.83, 0.56, -0.56, 0.83) / 3.4;",
  "vec2 tileSpan = vec2(" + decimal(TILES.mosaic[2] - TILES.mosaic[0]) + ", " + decimal(TILES.mosaic[1] - TILES.mosaic[3]) + ");",
  "vec3 mosaic = textureGrad(tileMap, vec2(" + decimal(TILES.mosaic[0]) + ", " + decimal(TILES.mosaic[3]) + ") + fract(tilePlace) * tileSpan, dFdx(tilePlace) * tileSpan, dFdy(tilePlace) * tileSpan).rgb;",
  "mosaic = mix(mosaic, vec3(dot(mosaic, vec3(0.33))) * vec3(0.98, 1.04, 1.02), 0.42);",
  // Worn: in patches the tiles are rubbed down to pale stone.
  "float worn = smoothstep(0.40, 0.66, broad * 0.4 + middle * 0.35 + grit * 0.3);",
  "mosaic = mix(mosaic * vec3(0.95, 1.38, 1.46) + vec3(0.015, 0.035, 0.040), vec3(0.34, 0.44, 0.44), 0.08 + 0.42 * worn) * (0.42 + 0.66 * grit);",
  // Sand in the valleys behind the pond: what the ground's own mark says.
  "vec3 sand = mix(vec3(0.27, 0.195, 0.095), vec3(0.46, 0.37, 0.20), smoothstep(0.2, 0.8, grit * 0.5 + middle * 0.5)) * (0.5 + 0.9 * fine);",
  "stone = mix(stone, sand, groundMark.y * (1.0 - 0.6 * steep));",
  "vec3 slab = vec3(0.56, 0.58, 0.53) * (0.45 + 0.8 * texture2D(grainMap, spot / 1.9).g);",
  "vec2 slabCell = abs(fract(spot * mat2(0.83, 0.56, -0.56, 0.83) / 0.9) - 0.5);",
  "slab *= 1.0 - 0.5 * smoothstep(0.455, 0.49, max(slabCell.x, slabCell.y)) * nearBy;",
  // Grass has grown over them in ragged patches, thickest at their edges.
  "float overgrown = smoothstep(0.50, 0.60, middle * 0.55 + broad * 0.25 + fine * 0.22 + 0.16 * (1.0 - smoothstep(0.5, 0.95, max(path.r, path.g))));",
  "float laid = smoothstep(0.42, 0.60, path.g + (fine - 0.5) * 0.25) * (1.0 - 0.9 * overgrown);",
  "float tiled = smoothstep(0.42, 0.60, path.r + (fine - 0.5) * 0.25) * (1.0 - 0.9 * overgrown);",
  "stone = mix(stone, slab, laid * (1.0 - bare * 0.0));",
  "stone = mix(stone, mosaic, tiled);",
  "face = normalize(mix(face, vec3(0.0, 1.0, 0.0), max(laid, tiled) * 0.7));",
  // Puddles stand on the paths and give back the sky.
  "shine = max(laid, tiled) * smoothstep(0.52, 0.60, drift(spot / 3.3 + 90.0)) * 0.9;",
  "stone *= 1.0 - 0.45 * step(0.01, shine) * shine;",
].join("\n");

// Still water that is not the pond's: the lagoon far below with its sandbanks,
// and the small clear basins in the garden. Its mark is the colour of the bed.
const STILL_COLOUR = [
  "vec2 spot = groundPoint.xz;",
  "vec2 slow = vec2(airLook.x * 0.16, airLook.x * 0.11);",
  "bool isLagoon = groundPoint.y < -20.0;",
  "vec3 bed = vec3(0.0);",
  "if (isLagoon) {",
  "  float banks = drift(spot / 62.0 + 7.0) * 0.72 + drift(spot / 17.0 + 40.0) * 0.28;",
  "  float shallow = smoothstep(0.44, 0.60, banks);",
  "  bed = mix(vec3(0.060, 0.255, 0.262), vec3(0.118, 0.420, 0.352), shallow);",
  // Banks of dark mud with a thin rim of green and yellow, sand here and there.
  "  bed = mix(bed, vec3(0.30, 0.34, 0.10), smoothstep(0.590, 0.612, banks));",
  "  bed = mix(bed, vec3(0.066, 0.068, 0.110), smoothstep(0.612, 0.632, banks));",
  "  bed = mix(bed, vec3(0.46, 0.40, 0.25), smoothstep(0.690, 0.730, banks) * 0.7);",
  "} else {",
  "  bed = plain(groundTint);",
  "  if (groundMark.w < 0.1) {",
  // The basins: one sees the bed of tiles.
  "    float mosaicField = texture2D(grainMap, spot / 1.3 + 0.04 * sin(airLook.x + spot.yx * 3.0)).r;",
  "    bed *= mix(0.42, 1.0, mosaicField);",
  "  } else {",
  // The pools in the valleys: they deepen in soft drifts and end in wet sand.
  "    float cloud = drift(spot / 5.3 + slow * 0.4) * 0.65 + drift(spot / 1.9 - slow * 0.7) * 0.35;",
  "    float deep = groundMark.y + (cloud - 0.5) * 0.24;",
  "    vec3 bank = mix(vec3(0.150, 0.118, 0.066), vec3(0.052, 0.060, 0.034), 1.0 - groundMark.w) * (0.55 + 0.9 * texture2D(grainMap, spot / 2.1).r);",
  "    bed *= mix(0.62, 1.16, cloud) * mix(1.35, 0.80, smoothstep(0.1, 0.8, deep));",
  "    bed = mix(bank, bed, smoothstep(0.02, mix(0.34, 0.48, groundMark.w), deep));",
  "    glow = bed * skyLight * vec3(0.86, 1.0, 1.02) * 0.08 * groundMark.w;",
  "  }",
  "}",
  "stone = bed;",
  "float wave = drift(spot * 1.6 + slow * 3.0) + drift(spot * 3.7 - slow * 5.0) * 0.5;",
  "face = normalize(vec3(0.0, 1.0, 0.0) + vec3(dFdx(wave), 0.0, dFdy(wave)) * 0.4 * nearBy);",
  "shine = 0.75;",
  "if (groundMark.w > 0.1) { shine *= smoothstep(0.0, 0.3, groundMark.y) * mix(1.0, 0.45, smoothstep(0.4, 1.0, groundMark.w)); }",
].join("\n");

// Falling water: strands that run down, torn at the edges, foam at the foot. Its
// place on the picture is [across 0 to 1, metres down]; its mark says how dense
// it is (x), how far it has fallen, 0 to 1 (y), and whether it is spray (z).
const FALL_COLOUR = [
  "float run = groundPlace.y - airLook.x * 5.2;",
  "float strand = noise(vec2(groundPlace.x * 23.0 + groundPoint.y * 0.05, run * 0.34));",
  "float thread = noise(vec2(groundPlace.x * 61.0, run * 0.8 + 40.0));",
  "float cloud = noise(vec2(groundPlace.x * 7.0 + 9.0, run * 0.62 + 7.0));",
  "float edge = smoothstep(0.0, 0.22, groundPlace.x + (cloud - 0.5) * 0.24) * smoothstep(1.0, 0.78, groundPlace.x - (strand - 0.5) * 0.24);",
  "float cover = edge * clamp(0.20 + 1.05 * strand + 0.45 * thread - 0.34, 0.0, 1.0);",
  "cover = mix(cover, edge * (0.45 + 0.6 * cloud), smoothstep(0.55, 1.0, groundMark.y) * 0.7);",
  "if (groundMark.z > 0.5) {",
  "  vec2 ball = groundPlace - 0.5;",
  "  float puff = noise(groundPlace * 5.0 + vec2(groundPoint.x, -airLook.x * 1.4)) * 0.6 + noise(groundPlace * 11.0 - vec2(0.0, airLook.x * 2.2)) * 0.4;",
  "  cover = smoothstep(0.5, 0.12, length(ball)) * smoothstep(0.24, 0.8, puff) * 0.85;",
  "}",
  "cover *= groundMark.x;",
  "if (cover < 0.01) { discard; }",
  "stone = mix(vec3(0.44, 0.56, 0.64), vec3(0.86, 0.91, 0.94), strand);",
  "face = vec3(0.0, 1.0, 0.0);",
  "diffuseColor.a = cover;",
].join("\n");

/* ------------------------------------------------------------------ */
/* Light and air                                                        */
/* ------------------------------------------------------------------ */

const LIGHTING = [
  "vec2 lit = lightAt(groundPoint, normalize(groundNormal));",
  "float facing = max(0.0, (dot(face, SUN_WAY) + wrap) / (1.0 + wrap));",
  "vec3 dome = mix(earthLight, skyLight, 0.5 + 0.5 * face.y);",
  // Deep in the shade the light comes off moss and stone, not from the sky.
  "dome = mix(dot(dome, vec3(0.33)) * vec3(1.08, 1.10, 0.86), dome, lit.y);",
  "vec3 toEye = normalize(cameraPosition - groundPoint);",
  "stone *= 1.0 - 0.30 * airLook.z;",
  "vec3 seen = stone * (sunLight * facing * lit.x + dome * lit.y) + glow;",
  // Mist and wet stone throw the light of their mouths round the two caves.
  "float inCave = smoothstep(27.0, 17.0, distance(groundPoint.xz, vec2(-41.0, 84.0))) * 0.46 + smoothstep(9.0, 6.0, abs(groundPoint.x - 7.5)) * smoothstep(20.0, 26.0, groundPoint.z) * smoothstep(56.0, 46.0, groundPoint.z) * 0.80;",
  "seen += stone * skyLight * vec3(0.82, 1.0, 1.18) * inCave * smoothstep(16.0, 9.0, groundPoint.y) * (0.75 + 0.25 * abs(face.z + face.y));",
  "if (shine > 0.0) {",
  "  vec3 mirrored = reflect(-toEye, face);",
  "  float edge = pow(1.0 - clamp(dot(face, toEye), 0.0, 1.0), 4.0);",
  "  vec3 around = mix(earthLight * 0.35, skyLight * 1.15, smoothstep(-0.25, 0.5, mirrored.y));",
  "  seen += shine * (mix(stone * 1.8, vec3(1.0), edge * 0.6) * around * (0.35 + 0.65 * edge) * lit.y + mix(stone * 2.0, vec3(1.0), 0.3) * sunLight * lit.x * pow(max(0.0, dot(mirrored, SUN_WAY)), 26.0) * 0.8);",
  "}",
  "#ifdef IS_SOLID",
  // Whoever flies into the rock is in the dark, not in an empty shell.
  "if (!gl_FrontFacing) { seen *= 0.35; }",
  "#endif",
  "outgoingLight = seen;",
].join("\n");

const FOG_CODE = [
  "#ifdef USE_FOG",
  "  float air = airAt(groundPoint, cameraPosition);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, airTint(fogColor, groundPoint - cameraPosition, air), min(0.93 + 0.07 * step(groundPoint.y, -30.0), air));",
  // Whoever stands in the pool cave has its blue mist round him, thick over the
  // water and paler toward the light that falls in at both ends.
  "  if (airLook.w > 0.0) {",
  "    float mist = 1.0 - exp(-max(0.0, distance(groundPoint, cameraPosition) - 3.0) * 0.040 * (1.15 - 0.45 * smoothstep(5.0, 13.0, groundPoint.y)));",
  "    vec3 mistTint = fogColor * mix(vec3(0.27, 0.42, 0.62), vec3(0.66, 0.78, 0.86), smoothstep(12.0, 24.0, distance(groundPoint.xz, vec2(-41.0, 84.0))) * 0.7 + 0.3 * noise(groundPoint.xz * 0.16 + groundPoint.y * 0.12 + airLook.x * 0.03));",
  "    gl_FragColor.rgb = mix(gl_FragColor.rgb, mistTint, mist * 0.9 * airLook.w);",
  "  }",
  "#endif",
].join("\n");

const KINDS = {
  solid: { defines: { IS_SOLID: 1 }, colour: SOLID_COLOUR },
  tile: { defines: { IS_TILE: 1 }, colour: TILE_COLOUR },
  leaf: { defines: { IS_LEAF: 1 }, colour: LEAF_COLOUR },
  land: { defines: { IS_LAND: 1 }, colour: LAND_COLOUR },
  still: { defines: { IS_STILL: 1 }, colour: STILL_COLOUR },
  fall: { defines: { IS_FALL: 1 }, colour: FALL_COLOUR },
};

// The numbers and pictures all the materials share.
export function makeShared(THREE, pictures, cornerNumbers) {
  return {
    airLook: { value: { x: 0, y: 1, z: 0, w: 0 } },
    gustLook: { value: new THREE.Vector2(0, 0) },
    grainMap: { value: pictures.grain },
    tileMap: { value: pictures.tiles },
    leafMap: { value: pictures.leaves },
    pathMap: { value: pictures.paths },
    shadeMap: { value: null },
    cornerNumbers: { value: cornerNumbers },
    sunLight: { value: new THREE.Color(1, 1, 1) },
    skyLight: { value: new THREE.Color(1, 1, 1) },
    earthLight: { value: new THREE.Color(1, 1, 1) },
  };
}

// Makes the material of one kind: one of KINDS.
export function makeMaterial(THREE, kindName, shared) {
  const kind = KINDS[kindName];
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  // The lagoon has an underside: it hides the islands' open feet from below.
  if (kindName === "land") {
    material.side = THREE.FrontSide;
  }
  if (kindName === "fall") {
    material.transparent = true;
    material.depthWrite = false;
  }
  material.defines = Object.assign({}, kind.defines);
  material.onBeforeCompile = function addLanding(shader) {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = VERTEX_HEAD + "\n" + shader.vertexShader.replace("#include <begin_vertex>", VERTEX_MOVE);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", FRAGMENT_HEAD + "\nvoid main() {")
      .replace("vec3 outgoingLight = reflectedLight.indirectDiffuse;", "vec3 outgoingLight;\n" + START + "\n" + kind.colour + "\n" + LIGHTING)
      .replace("#include <fog_fragment>", FOG_CODE);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "the-landing-around-" + kindName;
  };
  return material;
}

// Explore: the light and air of the Sinking Docks, and the materials that show them: the
// teal sky of Titan with its torn white cloud, the dark hole in it full of stars, Saturn
// with its rings, the olive mist that lies on the sea, and the light under the decks.
//
// Colours in the shaders here are written as they should look on the screen, in the
// same way as the ponds' own pictures (js/fishing/scene-paintings.js).

import { shownCode } from "../../fishing/scene-paintings.js";
import { BOX, SEA_LEVEL, SHIFT, SUN_WAY } from "./sinking-docks-around-plan.js";

// The heights in the shade map stand for this many metres.
export const SHADE_HIGH = 80;

/* ------------------------------------------------------------------ */
/* The air                                                              */
/* ------------------------------------------------------------------ */

// The colour of the haze by the way you look and by the height of what is behind it,
// and how much of it lies before a place.
const AIR_CODE = [
  "uniform sampler2D noiseMap;",
  "uniform float airTime;",
  "const vec3 sunWay = vec3(" + SUN_WAY.join(", ") + ");",
  // The mist on the sea is olive, the air above it teal, and warmer toward the light.
  "vec3 airAt(vec3 way, float high) {",
  "  vec2 flatWay = normalize(way.xz + vec2(0.00001));",
  "  float sunny = 0.5 + 0.5 * dot(flatWay, normalize(sunWay.xz));",
  "  vec3 low = mix(vec3(0.062, 0.175, 0.085), vec3(0.17, 0.29, 0.125), sunny);",
  "  vec3 above = mix(vec3(0.065, 0.27, 0.25), vec3(0.15, 0.44, 0.385), sunny);",
  "  low = mix(low, above * 0.86, 0.62 * smoothstep(40.0, 130.0, cameraPosition.y));",
  "  return mix(low, above, smoothstep(3.0, 52.0, high));",
  "}",
  // The length of the way through the low mist, for a place seen from the eye.
  "float hazeBefore(vec3 place) {",
  // From far outside the air is as clear as at the edge of the map.
  "  float gap = max(0.0, length(cameraPosition - vec3(-10.0, 20.0, " + (SHIFT - 90).toFixed(1) + ")) - 250.0);",
  "  vec3 way = place - cameraPosition;",
  "  float away = length(way) * 250.0 / (250.0 + gap);",
  "  float top = mix(30.0, 74.0, smoothstep(220.0, 520.0, away));",
  "  float higher = max(cameraPosition.y, place.y);",
  "  float lower = max(min(cameraPosition.y, place.y), -4.0);",
  "  float inMist = clamp((top - lower) / max(higher - lower, 0.5), 0.0, 1.0) * step(lower, top);",
  "  float thick = 1.0 - exp(-pow(away * inMist / 255.0, 2.1));",
  "  float thin = 1.0 - exp(-pow(away / 800.0, 1.25));",
  "  return min(0.96, 1.0 - (1.0 - thick * 0.9) * (1.0 - thin));",
  "}",
  "vec3 throughAir(vec3 colour, vec3 place) {",
  "  vec3 way = place - cameraPosition;",
  "  float haze = hazeBefore(place);",
  // The mist drifts in soft heaps low over the sea.
  "  float heap = texture2D(noiseMap, place.xz * 0.0041 + airTime * vec2(0.0011, 0.0006)).r;",
  "  haze = clamp(haze + (heap - 0.5) * 0.5 * haze * (1.0 - haze) * smoothstep(34.0, 4.0, place.y), 0.0, 0.97);",
  "  return mix(colour, showInWeather(airAt(way, place.y + max(0.0, length(way) * 0.02 * normalize(way).y)), 0.86), haze);",
  "}",
  "",
].join("\n");

// What the shaders here need in front of them. `exposure` is the pond's.
export function airCode(exposure) {
  return shownCode({ exposure }) + AIR_CODE;
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

const SKY_CODE = [
  // Saturn stands high in the south-east, beside the light: only a thin edge of it shines,
  // the rest has the colour of the sky. Two ways across its disc, and one out of it.
  "const vec3 saturnWay = vec3(0.4193, 0.5446, 0.7263);",
  "const vec3 saturnSide = vec3(-0.866, 0.0, 0.5);",
  "vec3 saturnOver(vec3 way, vec3 colour, float cloud) {",
  "  vec3 upward = normalize(cross(saturnSide, saturnWay));",
  "  float front = dot(way, saturnWay);",
  "  if (front < 0.3) {",
  "    return colour;",
  "  }",
  "  vec2 spot = vec2(dot(way, saturnSide), dot(way, upward)) / front / 0.245;",
  // Its rings lie aslant: broad, flat and pale, seen from a little above.
  "  vec2 tilted = vec2(dot(spot, vec2(0.966, -0.259)), dot(spot, vec2(0.259, 0.966)));",
  "  float around = length(spot);",
  "  float soft = fwidth(around) + 0.004;",
  "  float disc = smoothstep(1.0 + soft, 1.0 - soft, around);",
  // The crescent is brightest at the top and fades down both sides.
  "  float upper = dot(spot / max(around, 0.001), normalize(vec2(-0.22, 1.0)));",
  "  float inner = length(spot + vec2(-0.012, 0.055));",
  "  float crescent = disc * smoothstep(0.93, 1.02, inner) * smoothstep(-0.55, 0.55, upper);",
  "  float halo = smoothstep(1.16, 1.0, around) * (1.0 - disc) * smoothstep(-0.3, 0.8, upper);",
  "  float ring = length(vec2(tilted.x, tilted.y * 4.6));",
  "  float grooves = texture2D(noiseMap, vec2(ring * 0.31, 0.4)).r * 0.6 + texture2D(noiseMap, vec2(ring * 1.4, 0.8)).g * 0.4;",
  "  float cover = smoothstep(1.3, 1.36, ring) * smoothstep(2.46, 2.4, ring) * (0.34 + 0.6 * smoothstep(0.3, 0.7, grooves)) * (1.0 - 0.9 * smoothstep(0.045, 0.02, abs(ring - 2.06)));",
  "  float isBehind = step(0.0, tilted.y);",
  "  float seen = 1.0 - 0.8 * cloud;",
  "  colour = mix(colour, colour * vec3(0.9, 0.97, 0.94), disc * seen * 0.7);",
  "  colour = mix(colour, vec3(0.86, 0.97, 0.92), clamp(crescent * 1.05 + halo * 0.1, 0.0, 1.0) * seen);",
  // The planet's shadow lies over a piece of them.
  "  float ringShare = cover * seen * mix(1.0, 1.0 - disc, isBehind) * 0.56;",
  "  return mix(colour, vec3(0.62, 0.86, 0.78), ringShare);",
  "}",
  "float starsAt(vec3 way) {",
  "  vec2 place = way.xz / (1.0 + abs(way.y)) * 90.0;",
  "  vec2 cell = floor(place);",
  "  vec2 numbers = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);",
  "  float size = max(0.07, fwidth(place.x) * 0.9);",
  "  float shine = smoothstep(size, 0.0, length(fract(place) - 0.2 - numbers * 0.6));",
  "  return shine * step(0.66, numbers.x) * (0.3 + 0.9 * numbers.y * numbers.y);",
  "}",
  "vec3 skyAt(vec3 way) {",
  "  float up = degrees(asin(clamp(way.y, -1.0, 1.0)));",
  "  float above = max(up, 0.0);",
  "  float sunny = 0.5 + 0.5 * dot(normalize(way.xz + vec2(0.00001)), normalize(sunWay.xz));",
  "  vec3 colour = mix(vec3(0.08, 0.345, 0.325), vec3(0.17, 0.55, 0.49), sunny);",
  "  colour = mix(colour, vec3(0.018, 0.13, 0.14), smoothstep(16.0, 62.0, above));",
  // Yellow-green where the light comes low through the air.
  "  colour = mix(colour, vec3(0.34, 0.62, 0.3), 0.6 * (0.25 + 0.75 * pow(max(sunny, 0.0), 2.0)) * smoothstep(34.0, 8.0, above) * smoothstep(0.3, 0.7, texture2D(noiseMap, vec2(atan(way.x, -way.z) * 0.4774, 0.32)).r));",
  "  vec2 ceiling = way.xz / (max(way.y, 0.0) + 0.17);",
  "  vec2 wind = airTime * vec2(0.0016, 0.0007);",
  "  float broad = texture2D(noiseMap, ceiling * 0.052 + 0.31 + wind).r;",
  // The hole: the air is open to space there.
  "  float ragged = texture2D(noiseMap, ceiling * 0.19 + 0.1 + wind).r * 0.7 + texture2D(noiseMap, ceiling * 0.13 + wind).g * 0.3;",
  "  float hole = smoothstep(0.98, 0.44, length((ceiling - vec2(0.25, 0.1)) * vec2(0.8, 1.0)) * 0.92 + (ragged - 0.5) * 0.42 + (broad - 0.5) * 0.4);",
  "  vec3 space = mix(vec3(0.012, 0.06, 0.055), vec3(0.003, 0.012, 0.012), smoothstep(0.3, 1.0, hole));",
  "  space += vec3(0.85, 0.95, 0.9) * starsAt(way) * smoothstep(0.5, 1.0, hole);",
  "  colour = mix(colour, space, hole * 0.97);",
  // Long torn sheets of cloud, lit from the south-east.
  "  vec2 along = vec2(dot(ceiling, vec2(0.86, 0.5)), dot(ceiling, vec2(-0.5, 0.86)));",
  "  float sheet = texture2D(noiseMap, vec2(along.x * 0.07, along.y * 0.17 + broad * 0.12) + wind).r * 0.52 + texture2D(noiseMap, vec2(along.x * 0.23, along.y * 0.52) + broad * 0.08 + wind).r * 0.28 + texture2D(noiseMap, along * vec2(0.13, 0.27) + wind).g * 0.2;",
  "  float beside = texture2D(noiseMap, vec2((along.x + 0.5) * 0.07, (along.y - 0.3) * 0.17 + broad * 0.12) + wind).r * 0.52 + texture2D(noiseMap, vec2((along.x + 0.5) * 0.23, (along.y - 0.3) * 0.52) + broad * 0.08 + wind).r * 0.48;",
  "  float cloud = smoothstep(0.5, 0.66, sheet + 0.06 * hole * (1.0 - hole) * 4.0) * smoothstep(3.0, 13.0, up) * (1.0 - 0.75 * hole);",
  "  float light = clamp(0.55 + (sheet - beside) * 3.4, 0.0, 1.0);",
  "  vec3 cloudColour = mix(vec3(0.07, 0.27, 0.26), vec3(0.32, 0.66, 0.6), light);",
  "  cloudColour = mix(cloudColour, vec3(0.5, 0.72, 0.42), 0.5 * pow(max(sunny, 0.0), 3.0) * light);",
  "  colour = saturnOver(way, colour, max(cloud, dayHaze));",
  "  colour = mix(colour, cloudColour, cloud * 0.62);",
  // Heaps that stand on the horizon.
  // Counted from the other side where the count starts anew, so that no line shows.
  "  float round = atan(way.x, -way.z) / 6.2831853;",
  "  float fromBehind = fract(round);",
  "  if (fwidth(fromBehind) < fwidth(round)) {",
  "    round = fromBehind;",
  "  }",
  "  vec2 heapSpot = vec2(round * 4.0 + airTime * 0.0002, above * 0.011);",
  "  float heap = texture2D(noiseMap, heapSpot).r * 0.66 + texture2D(noiseMap, heapSpot * 3.0 + 0.3).r * 0.27 + texture2D(noiseMap, heapSpot * 5.0).b * 0.07;",
  "  float heapBeside = texture2D(noiseMap, heapSpot + vec2(0.03, 0.03)).r * 0.62 + texture2D(noiseMap, heapSpot * 3.0 + 0.3 + vec2(0.05, 0.06)).r * 0.38;",
  "  float bank = smoothstep(-0.05, 0.17, heap + (8.0 + 17.0 * texture2D(noiseMap, vec2(round * 3.0, 0.61)).r - above) * 0.019 - 0.56);",
  "  colour = mix(colour, mix(vec3(0.07, 0.29, 0.27), vec3(0.24, 0.57, 0.5), clamp(0.5 + (heap - heapBeside) * 4.6, 0.0, 1.0)), bank * 0.72 * smoothstep(1.0, 7.0, up) * (1.0 - hole));",
  // Into the mist at the edge of the sea.
  "  vec3 low = airAt(way, 0.0);",
  "  vec3 high = airAt(way, 60.0);",
  "  colour = mix(colour, high, exp(-above * 0.13) * 0.8);",
  "  colour = mix(colour, low, pow(smoothstep(11.0, -0.5, up + (texture2D(noiseMap, vec2(round * 3.0, 0.13)).r - 0.5) * 5.0), 1.5));",
  "  return colour;",
  "}",
  "",
].join("\n");

// The sky as a ball round the eye, however far that flies. It is drawn after the
// solid things, at the very back.
export function makeSkyBall(THREE, air) {
  const material = new THREE.ShaderMaterial({
    uniforms: air.uniforms,
    vertexShader: [
      "varying vec3 skyWay;",
      "void main() {",
      "  skyWay = position;",
      "  vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);",
      "  gl_Position = place.xyww;",
      "}",
    ].join("\n"),
    fragmentShader: "varying vec3 skyWay;\n" + air.code + SKY_CODE + [
      "void main() {",
      "  gl_FragColor = vec4(showInWeather(skyAt(normalize(skyWay)), 0.9), 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), material);
  mesh.name = "around-sky";
  mesh.renderOrder = 1001;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Shade                                                                */
/* ------------------------------------------------------------------ */

// Reads the shade map: red is how high the shadows reach over a spot, green the height
// of the lowest deck or roof that covers it, blue the lamp light under that.
export const SHADE_CODE = [
  "uniform sampler2D shadeMap;",
  "vec4 shadeAt(vec2 place) {",
  "  vec2 share = (place - vec2(" + BOX.fromX.toFixed(1) + ", " + (BOX.fromZ + SHIFT).toFixed(1) + ")) / vec2(" + (BOX.toX - BOX.fromX).toFixed(1) + ", " + (BOX.toZ - BOX.fromZ).toFixed(1) + ");",
  "  if (share.x < 0.0 || share.y < 0.0 || share.x > 1.0 || share.y > 1.0) {",
  "    return vec4(0.0);",
  "  }",
  "  vec4 read = texture2D(shadeMap, vec2(share.x, 1.0 - share.y));",
  "  return vec4(read.r * " + SHADE_HIGH.toFixed(1) + ", read.g * " + SHADE_HIGH.toFixed(1) + ", read.b, 0.0);",
  "}",
  "",
].join("\n");

/* ------------------------------------------------------------------ */
/* Steel                                                                */
/* ------------------------------------------------------------------ */

// The one material of all that was built. Each corner picks its layer of the stack of
// sheets; dirt, rust and rain are laid over it here. `isCut` is for sheets with holes.
export function makeSolidMaterial(THREE, { sheets, shadeMap, quality, wetness, air, isCut }) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.fog = false;
  if (isCut) {
    material.alphaTest = 0.42;
  }
  material.onBeforeCompile = function addSheets(shader) {
    Object.assign(shader.uniforms, air.uniforms, { sheetStack: { value: sheets }, shadeMap: { value: shadeMap }, wetness });
    shader.vertexShader = "attribute vec4 sheet;\nvarying vec4 sheetPlace;\nvarying vec3 rigPlace;\nvarying vec3 rigFacing;\n" + shader.vertexShader
      .replace("#include <project_vertex>", "#include <project_vertex>\nsheetPlace = sheet;\nrigPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;\nrigFacing = objectNormal;");
    const bumps = [];
    if (quality !== "low" && !isCut) {
      // What is dark on a sheet lies deeper: turns the face a little by it.
      bumps.push(
        "vec3 dentAcross = dFdx(-vViewPosition);",
        "vec3 dentUp = dFdy(-vViewPosition);",
        "float dentDepth = dot(sheetColour, vec3(0.34)) * 0.035 * smoothstep(30.0, 6.0, length(vViewPosition)) * smoothstep(0.8, 4.0, length(vViewPosition));",
        "vec2 dent = clamp(vec2(dFdx(dentDepth), dFdy(dentDepth)), -0.03, 0.03);",
        "vec3 firstWay = cross(dentUp, normal);",
        "vec3 secondWay = cross(normal, dentAcross);",
        "float dentSize = dot(dentAcross, firstWay) * faceDirection;",
        "vec3 dentGradient = sign(dentSize) * (dent.x * firstWay + dent.y * secondWay);",
        "normal = normalize((abs(dentSize) + 0.0000001) * normal - dentGradient * faceDirection);",
      );
    }
    const cutLines = [];
    if (isCut) {
      cutLines.push(
        // Far away a mesh keeps its thickness.
        "vec2 cutSpot = sheetPlace.xy * 512.0;",
        "diffuseColor.a = sheetRead.a * (1.0 + 0.5 * clamp(log2(max(1.0, max(length(dFdx(cutSpot)), length(dFdy(cutSpot))))), 0.0, 3.0));",
      );
    }
    shader.fragmentShader = "precision highp sampler2DArray;\nvarying vec4 sheetPlace;\nvarying vec3 rigPlace;\nvarying vec3 rigFacing;\nuniform sampler2DArray sheetStack;\nuniform float wetness;\n" + air.code + SHADE_CODE + shader.fragmentShader
      .replace("#include <map_fragment>", [
        "float layer = floor(sheetPlace.z + 0.5);",
        "vec4 sheetRead = texture(sheetStack, vec3(sheetPlace.xy, layer));",
        "vec3 sheetColour = sheetRead.rgb;",
        cutLines.join("\n"),
        "vec3 facing = normalize(rigFacing);",
        "vec3 seenFrom = cameraPosition - rigPlace;",
        "if (dot(facing, seenFrom) < 0.0) {",
        "  facing = -facing;",
        "}",
        "float sideways = rigPlace.x * facing.z - rigPlace.z * facing.x;",
        // The stains lie flat on every face, so that none of them run aslant.
        "float upright = 1.0 - smoothstep(0.35, 0.75, abs(facing.y));",
        "vec2 onFace = mix(rigPlace.xz, vec2(sideways, rigPlace.y), upright);",
        "float broad = texture2D(noiseMap, onFace * 0.021 + floor(facing.xz * 3.0) * 0.17).r;",
        "float fine = texture2D(noiseMap, onFace * 0.063).g;",
        "float run = texture2D(noiseMap, vec2(sideways * 0.17, rigPlace.y * 0.011)).r;",
        "float threads = texture2D(noiseMap, vec2(sideways * 0.6, rigPlace.y * 0.017 + 0.4)).r;",
        // Lamps, screens and letters stay cleaner than walls.
        "float isWall = step(sheetPlace.w, 0.01);",
        "float dirt = mix(0.86, 1.08, broad) * mix(1.0, mix(0.92, 1.05, run), upright);",
        "sheetColour *= mix(1.0, dirt, isWall);",
        // Long dark runs, and rust where they have eaten through.
        "float grime = upright * smoothstep(0.62, 0.84, threads * 0.6 + broad * 0.42) * isWall;",
        "sheetColour = mix(sheetColour, sheetColour * vec3(0.44, 0.47, 0.4), 0.3 * grime);",
        "float eaten = smoothstep(0.74, 0.82, broad * 0.5 + fine * 0.55) * isWall;",
        "sheetColour = mix(sheetColour, mix(vec3(0.05, 0.04, 0.025), vec3(0.17, 0.13, 0.08), fine), 0.22 * eaten);",
        // Slime and weed as far up as the waves reach.
        "float slime = upright * smoothstep(9.0, 2.0, rigPlace.y + 4.0 * fine - 2.0 * run) * isWall;",
        "sheetColour = mix(sheetColour, mix(vec3(0.012, 0.02, 0.014), vec3(0.05, 0.075, 0.04), fine), 0.8 * slime);",
        "float closeBy = smoothstep(26.0, 5.0, length(seenFrom)) * isWall;",
        "if (closeBy > 0.01) {",
        "  float grain = texture2D(noiseMap, onFace * vec2(0.41, 0.33)).g * 0.6 + texture2D(noiseMap, onFace * 1.07).g * 0.4;",
        "  float specks = texture2D(noiseMap, onFace * 0.73 + 0.2).g;",
        "  sheetColour *= 1.0 + (grain - 0.5) * 0.42 * closeBy;",
        "  sheetColour = mix(sheetColour, vec3(0.05, 0.035, 0.025), 0.34 * closeBy * smoothstep(0.78, 0.92, specks));",
        "}",
        "float puddle = smoothstep(0.5, 0.64, broad * 0.6 + fine * 0.36) * smoothstep(0.8, 0.96, facing.y) * isWall;",
        "float gleam = puddle * (0.3 + 0.7 * wetness) + 0.32 * wetness * smoothstep(0.4, 0.95, facing.y) * isWall;",
        "sheetColour *= 1.0 - 0.36 * gleam - 0.12 * wetness;",
        "diffuseColor.rgb *= sheetColour;",
      ].join("\n"))
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + bumps.join("\n"))
      .replace("#include <lights_fragment_begin>", [
        "vec4 shade = shadeAt(rigPlace.xz + facing.xz * 0.9);",
        "float sunShare = smoothstep(-0.5, 0.7, rigPlace.y + facing.y * 0.8 - shade.r);",
        "float covered = smoothstep(0.35, 1.1, shade.g - rigPlace.y - facing.y * 0.3);",
        // Under a deck it gets darker the further the light has to come in.
        "float openShare = mix(1.0, 0.86, covered);",
        "float skyward = 0.62 + 0.38 * facing.y;",
        "#include <lights_fragment_begin>",
      ].join("\n"))
      .replace("#include <lights_fragment_end>", [
        "#include <lights_fragment_end>",
        "reflectedLight.directDiffuse *= sunShare * vec3(1.62, 1.34, 1.36);",
        "reflectedLight.indirectDiffuse *= vec3(0.86, 1.04, 1.04) * openShare * (0.5 + 0.75 * skyward);",
        "reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.86, 0.62) * shade.b * covered * 1.15;",
      ].join("\n"))
      .replace("#include <opaque_fragment>", [
        "outgoingLight += sheetColour * vColor.rgb * sheetPlace.w;",
        // Wet steel mirrors the sky.
        "float lean = pow(1.0 - clamp(dot(normalize(seenFrom), facing), 0.0, 1.0), 3.0);",
        "outgoingLight += vec3(0.2, 0.42, 0.4) * dayLight * (gleam * (0.18 + 0.82 * lean) + 0.1 * lean * isWall) * openShare * (1.0 - 0.6 * covered);",
        "#include <opaque_fragment>",
        "gl_FragColor.rgb = throughAir(gl_FragColor.rgb, rigPlace);",
      ].join("\n"));
  };
  let kind = "solid";
  if (isCut) {
    kind = "cut";
  }
  material.customProgramCacheKey = function cacheKey() {
    return "explore-sinking-docks-" + kind + "-" + quality;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Lamps and spray                                                      */
/* ------------------------------------------------------------------ */

// Small bright lamps on masts, decks and rigs, never smaller than a pixel or two.
export function makeLamps(THREE, lamps, air) {
  const positions = [];
  const colours = [];
  const shapes = [];
  const colour = new THREE.Color();
  lamps.forEach((lamp, index) => {
    positions.push(lamp.at[0], lamp.at[1], lamp.at[2]);
    colour.set(lamp.colour);
    colours.push(colour.r, colour.g, colour.b);
    shapes.push(lamp.size, lamp.blink, (index * 0.618) % 1);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("shape", new THREE.BufferAttribute(new Float32Array(shapes), 3));
  const uniforms = Object.assign({ pixelHeight: { value: 720 } }, air.uniforms);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute vec3 tint;",
      "attribute vec3 shape;",
      "uniform float pixelHeight;",
      "uniform float airTime;",
      "varying vec3 lampColour;",
      "varying float lampShare;",
      "varying vec3 lampPlace;",
      "void main() {",
      "  vec4 world = modelMatrix * vec4(position, 1.0);",
      "  lampPlace = world.xyz;",
      "  vec4 seen = viewMatrix * world;",
      "  gl_Position = projectionMatrix * seen;",
      "  float size = shape.x * 4.0 * projectionMatrix[1][1] * pixelHeight * 0.5 / max(-seen.z, 0.1);",
      "  gl_PointSize = clamp(size, 3.0, 220.0);",
      "  lampShare = min(1.0, size / 3.0 + 0.35);",
      "  if (shape.y > 0.0) {",
      "    lampShare *= 0.12 + 0.88 * smoothstep(0.55, 0.95, sin((airTime / shape.y + shape.z) * 6.2831853) * 0.5 + 0.5);",
      "  }",
      "  lampColour = tint;",
      "}",
    ].join("\n"),
    fragmentShader: "varying vec3 lampColour;\nvarying float lampShare;\nvarying vec3 lampPlace;\n" + air.code + [
      "void main() {",
      "  float away = length(gl_PointCoord - 0.5) * 2.0;",
      "  float core = smoothstep(0.3, 0.12, away);",
      "  float halo = pow(max(0.0, 1.0 - away), 2.6);",
      "  float seen = 1.0 - 0.75 * hazeBefore(lampPlace);",
      "  gl_FragColor = vec4((lampColour * halo * 0.9 + mix(lampColour, vec3(1.0), 0.6) * core * 2.4) * lampShare * seen, 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.name = "around-lamps";
  mesh.renderOrder = 1003;
  mesh.frustumCulled = false;
  return { mesh, pixelHeight: uniforms.pixelHeight };
}

// What the waves throw up where they break on the rigs' legs: drops that rise with
// each crest and fall back. All of it is worked out from the time, on the graphics card.
export function makeSpray(THREE, legs, count, air, sea) {
  const positions = [];
  const numbers = [];
  legs.forEach((leg, index) => {
    for (let drop = 0; drop < count; drop += 1) {
      const spin = (index * 7.13 + drop * 2.39996) % 6.2831853;
      positions.push(leg.x + Math.cos(spin) * leg.radius, SEA_LEVEL, leg.z + Math.sin(spin) * leg.radius);
      numbers.push(spin, (drop * 0.61803 + index * 0.37) % 1, (drop * 0.7548 + index * 0.11) % 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("numbers", new THREE.BufferAttribute(new Float32Array(numbers), 3));
  const uniforms = Object.assign({ pixelHeight: { value: 720 } }, air.uniforms, sea.uniforms);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute vec3 numbers;",
      "uniform float pixelHeight;",
      "varying float dropShare;",
      "varying vec3 dropPlace;",
      sea.swellCode,
      "void main() {",
      "  vec4 world = modelMatrix * vec4(position, 1.0);",
      // Bursts follow the longest swell: one for every crest that reaches the leg.
      "  float waves = 0.25 - swellPhase(world.xz) / 6.2831853;",
      "  float life = fract(waves) * 9.0 - numbers.y * 0.9;",
      "  float number = floor(waves);",
      "  float luck = fract(sin(number * 12.9 + numbers.x * 7.7) * 4375.5);",
      "  float rough = clamp((seaWildness - 0.6) * 0.42, 0.14, 1.5);",
      "  vec2 outward = vec2(cos(numbers.x), sin(numbers.x));",
      "  float speed = (0.5 + 0.9 * numbers.z) * (0.5 + luck) * rough;",
      "  float rise = 5.6 * speed * life - 4.4 * life * life;",
      "  world.xz += outward * (0.2 + 1.3 * life * speed);",
      "  world.y = swellHeight(world.xz) + rise;",
      "  dropPlace = world.xyz;",
      "  vec4 seen = viewMatrix * world;",
      "  gl_Position = projectionMatrix * seen;",
      "  float size = (0.22 + 0.5 * numbers.z * numbers.y + 0.3 * life) * rough;",
      "  gl_PointSize = clamp(size * projectionMatrix[1][1] * pixelHeight * 0.5 / max(-seen.z, 0.1), 0.0, 90.0);",
      "  dropShare = step(0.0, life) * step(0.0, rise + 0.4) * smoothstep(2.6, 0.9, life) * smoothstep(210.0, 90.0, -seen.z) * smoothstep(0.6, 3.0, -seen.z);",
      "  if (dropShare < 0.01) {",
      "    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);",
      "  }",
      "}",
    ].join("\n"),
    fragmentShader: "varying float dropShare;\nvarying vec3 dropPlace;\n" + air.code + [
      "void main() {",
      "  vec2 spot = gl_PointCoord - 0.5;",
      "  float torn = texture2D(noiseMap, gl_PointCoord * 0.13 + dropPlace.xz * 0.037).g;",
      "  float cover = smoothstep(0.5, 0.05, length(spot) + (torn - 0.5) * 0.7) * dropShare * 0.7;",
      "  if (cover < 0.01) {",
      "    discard;",
      "  }",
      "  gl_FragColor = vec4(throughAir(showInWeather(vec3(0.62, 0.88, 0.88), 0.55), dropPlace), cover);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.name = "around-spray";
  mesh.renderOrder = 1002;
  mesh.frustumCulled = false;
  return { mesh, pixelHeight: uniforms.pixelHeight };
}

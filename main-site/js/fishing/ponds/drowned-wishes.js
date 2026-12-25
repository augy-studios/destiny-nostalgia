// Fishing: the Bay of Drowned Wishes, in the Dreaming City. A still, dark pool
// on a wide mudflat; three great boulders, each gripped by a wind-bent tree,
// stand far apart in glowing blue-white mist: a huge one cut off by the left
// edge of the view, one right of the middle with a bare pyramid rock beside
// it, and a dark one leaning in from the right. Torn crusts of mud run along
// the pool, one strip of sun crosses the flat, and an indigo sky with faint
// star trails turns to teal and rose.
//
// Everything stands in world metres. The stones and trees are drawn in
// drowned-wishes-parts.js.

import { WATER_LEVEL, fractalNoise, makeStoneMaterial, smoothStep } from "../scene-terrain.js";
import { joinGeometries, makeCardMaterial, makeGrassMaterial, makeTuftGeometry, placeMany } from "../scene-plants.js";
import { capFog, countFor } from "../scene-parts.js";
import { pondColourFor } from "../scene-post.js";
import { seededRandom } from "../fish-models.js";
import {
  DRAWN_STONES, FAR_TREE, LEFT_BOULDER, LEFT_TREE, MIDDLE_BOULDER, MIDDLE_TREE, MIRROR_HEIGHT, MIRROR_WIDTH, PALE_ROCK, PYRAMID_ROCK, RIGHT_BOULDER, RIGHT_TREE,
  makeDrawnStone, makeDrawnTree, makeMudShard, paintBarkTexture, paintLeafSpray, paintMirror, paintMudTexture, paintRockTexture, paintSlabTexture, paintStoneSheet, placeInFrame,
} from "./drowned-wishes-parts.js";

// Where each drawing stands (see placeInFrame in drowned-wishes-parts.js).
const LEFT_FRAME = { x: -20.4, y: -0.3, z: -26, across: 350, down: 1180, size: 0.0148 };
const MIDDLE_FRAME = { x: 5.0, y: -0.3, z: -38, across: 1590, down: 1108, size: 0.0272 };
const RIGHT_FRAME = { x: 22.2, y: -0.3, z: -24, across: 2420, down: 1090, size: 0.0166 };
const PYRAMID_FRAME = { x: 14.2, y: -0.3, z: -42, across: 1857, down: 1108, size: 0.0295 };
const PALE_FRAME = { x: -11.2, y: -0.3, z: -29.4, across: 830, down: 1112, size: 0.0168 };

// How far out (metres) the mist starts to lie on the ground, from the place
// across: nearest on the left. For the shader.
const GROUND_MIST_CODE = "17.5 + 14.5 * smoothstep(-13.0, -2.0, mistPoint.x) + 6.0 * smoothstep(9.0, 20.0, mistPoint.x)";

// The leaves: golden orange to olive.
const LEAF_COLOURS = ["#b98038", "#cf9f50", "#8e8c3e", "#6e682c", "#d6b06a"];

// The sky's colours as they look on the screen: six rows from the top of the
// view down to the horizon, six columns from left to right.
const SKY_COLOURS = [
  "#2f3359", "#222443", "#221f31", "#4a3a46", "#866a75", "#c9a6a8",
  "#434c70", "#2e3558", "#2c2f50", "#74607a", "#a5889a", "#d3b1b4",
  "#6f86a4", "#587ea0", "#5c7f9c", "#9a90ac", "#bda9bd", "#d6b8bc",
  "#7c92b4", "#8096b6", "#8ba1bf", "#a19fbe", "#b9a9c2", "#d0b7c0",
  "#8492bc", "#8895be", "#8f9cc4", "#9aa0c8", "#b0b0d4", "#cbc2dc",
  "#a9b7de", "#adbae0", "#b2bee4", "#b9c3e8", "#c6cdee", "#d2d2ec",
];
// How plainly the edge of the spire shows in the haze.
const SHELL_OPACITY = 0.42;

const SKY_COLUMNS = 6;
const SKY_ROWS = 6;

/* ------------------------------------------------------------------ */
/* Sky                                                                  */
/* ------------------------------------------------------------------ */

// The bay's own clear sky, added to the shared sky's shader: the colour table
// above blended smoothly, mauve cloud torn across the upper right, pale bands
// low on the left, and star trails turning round a point above the view. The
// storm clouds below take over as the rain comes in.
const BAY_SKY_HEAD = [
  "uniform vec3 bayColours[" + SKY_COLUMNS * SKY_ROWS + "];",
  "vec3 bayColourAt(int column, int row) {",
  "  return bayColours[clamp(row, 0, " + (SKY_ROWS - 1) + ") * " + SKY_COLUMNS + " + clamp(column, 0, " + (SKY_COLUMNS - 1) + ")];",
  "}",
  "",
].join("\n");
const BAY_SKY_FUNCTION = [
  "vec3 baySky(vec3 direction) {",
  "  vec2 view = direction.xy / max(-direction.z, 0.2);",
  "  vec2 place = vec2(clamp(view.x / 2.14 + 0.5, 0.0, 1.0), clamp(view.y / 0.473, 0.0, 1.3));",
  "  // The table, bent a little so that no row or column shows.",
  "  vec2 bend = vec2(noise(view * 3.1 + 4.0), noise(view * 2.7 + 9.0)) - 0.5;",
  "  vec2 cell = vec2(place.x + bend.x * 0.12, 1.0 - min(place.y + bend.y * 0.12, 1.0)) * vec2(" + (SKY_COLUMNS - 1) + ".0, " + (SKY_ROWS - 1) + ".0);",
  "  cell = max(cell, 0.0);",
  "  ivec2 corner = ivec2(floor(cell));",
  "  vec2 blend = smoothstep(0.0, 1.0, fract(cell));",
  "  vec3 above = mix(bayColourAt(corner.x, corner.y), bayColourAt(corner.x + 1, corner.y), blend.x);",
  "  vec3 below = mix(bayColourAt(corner.x, corner.y + 1), bayColourAt(corner.x + 1, corner.y + 1), blend.x);",
  "  vec3 colour = mix(above, below, blend.y);",
  "  // Torn cloud, streaming up to the right.",
  "  vec2 drift = vec2(view.x - time * 0.0012, view.y - view.x * 0.16);",
  "  float torn = fractalNoise(vec2(drift.x * 5.0, drift.y * 17.0) + fractalNoise(drift * 9.0) * 0.9) + (fractalNoise(vec2(drift.x * 17.0, drift.y * 54.0)) - 0.5) * 0.2;",
  "  float upper = smoothstep(0.42, 0.7, place.y + bend.y * 0.3) * smoothstep(0.3, 0.52, place.x + place.y * 0.08);",
  "  float cloud = smoothstep(0.47, 0.8, torn) * upper * (1.0 - 0.45 * smoothstep(0.62, 0.95, place.x));",
  "  colour = mix(colour, colour * 1.1 + vec3(0.12, 0.072, 0.08), cloud * 0.85);",
  "  // The sun's own glow, peach and soft, comes in from the upper right.",
  "  float glow = smoothstep(0.62, 1.05, place.x + (place.y - 0.6) * 0.16) * smoothstep(0.12, 0.5, place.y);",
  "  colour = mix(colour, colour * vec3(1.08, 0.94, 0.86) + vec3(0.05, 0.022, 0.008), glow);",
  "  colour *= 1.0 - 0.1 * upper * (1.0 - smoothstep(0.3, 0.5, torn)) * (1.0 - place.x * 0.7);",
  "  // Long soft bands lower down.",
  "  float band = fractalNoise(vec2(drift.x * 1.5 + 7.0, (view.y + 0.02 * sin(view.x * 5.0)) * 15.0) + bend);",
  "  float lower = smoothstep(0.08, 0.2, place.y) * (1.0 - smoothstep(0.52, 0.72, place.y));",
  "  colour = mix(colour, colour * 1.1 + vec3(0.09, 0.11, 0.12), smoothstep(0.42, 0.72, band) * lower);",
  "  colour *= 1.0 - 0.18 * lower * (1.0 - smoothstep(0.25, 0.48, band));",
  "  // Thin bright wisps along the bands' upper edges.",
  "  float wisp = fractalNoise(vec2(drift.x * 3.4 + band * 3.0, (view.y + 0.03 * sin(view.x * 3.3 + 1.0)) * 46.0));",
  "  colour += vec3(0.11, 0.12, 0.13) * smoothstep(0.5, 0.8, wisp) * smoothstep(0.35, 0.6, band) * lower;",
  "  // Star trails: faint arcs of all lengths round a point above the view.",
  "  vec2 fromPole = view - vec2(-0.42, 0.86);",
  "  float cluster = smoothstep(0.46, 0.74, noise(view * vec2(5.0, 9.0) + 3.0)) * smoothstep(0.6, 0.86, place.y) * (1.0 - 0.9 * smoothstep(1.0, 1.25, view.y / 0.473)) * smoothstep(0.12, 0.4, place.x) * (1.0 - smoothstep(0.58, 0.82, place.x));",
  "  float trails = 0.0;",
  "  for (int layer = 0; layer < 2; layer += 1) {",
  "    float ring = length(fromPole) * (430.0 + 210.0 * float(layer));",
  "    float ringNumber = floor(ring);",
  "    float chance = hash(vec2(ringNumber, 3.0 + float(layer)));",
  "    float turn = atan(fromPole.y, fromPole.x) * mix(5.0, 34.0, chance * chance) + chance * 80.0;",
  "    float pick = hash(vec2(ringNumber, floor(turn)) + 0.37);",
  "    float inside = fract(turn);",
  "    trails += smoothstep(0.965, 1.0, pick) * smoothstep(0.0, 0.7, inside) * (1.0 - smoothstep(0.8, 1.0, inside)) * (1.0 - smoothstep(0.06, 0.3, abs(fract(ring) - 0.5)));",
  "  }",
  "  vec3 trailColour = mix(vec3(0.3, 0.75, 0.75), vec3(0.75, 0.65, 0.8), noise(view * 60.0));",
  "  colour += trailColour * trails * cluster * 0.22 * (1.0 - cloud * 0.6);",
  "  return colour;",
  "}",
  "",
].join("\n");

// The bay under rain: broad dark banks of cloud with softer light between,
// heaviest overhead, streaming the same way as the clear sky's.
const BAY_STORM_FUNCTION = [
  "vec3 bayStorm(vec3 direction, out float thick) {",
  "  vec2 view = direction.xy / max(-direction.z, 0.2);",
  "  vec2 drift = vec2(view.x - time * 0.006, view.y - view.x * 0.12);",
  "  float bend = noise(drift * 2.3 + 6.0);",
  "  float broad = fractalNoise(vec2(drift.x * 1.5, drift.y * 4.6) + bend * 0.9 + 2.0);",
  "  float torn = fractalNoise(vec2(drift.x * 4.2, drift.y * 12.0) + broad * 2.0 + time * 0.004);",
  "  float body = broad * 1.25 + (torn - 0.47) * 0.42 + 0.1 * smoothstep(0.05, 0.5, view.y);",
  "  thick = smoothstep(0.34, 0.82, body);",
  "  vec3 colour = mix(mix(cloudLit, cloudShade, 0.34), cloudShade * 0.62, thick);",
  "  return colour * (1.0 + 0.16 * smoothstep(0.5, 0.72, torn) * (1.0 - thick));",
  "}",
  "",
].join("\n");
const BAY_SKY_MAIN = [
  "  if (up > -0.01) {",
  "    float stormShare = smoothstep(0.0, 0.8, overcast);",
  "    vec3 clearColour = vec3(0.0);",
  "    vec3 stormColour = vec3(0.0);",
  "    if (stormShare < 0.999) {",
  "      clearColour = baySky(direction);",
  "    }",
  "    if (stormShare > 0.001) {",
  "      stormColour = bayStorm(direction, cloudy);",
  "    }",
  "    colour = mix(clearColour, stormColour, stormShare);",
  "  }",
  "",
].join("\n");

// Gives the shared sky dome the bay's own sky.
function paintSky(THREE, context) {
  const { sky, settings } = context;
  const colours = [];
  for (const hex of SKY_COLOURS) {
    const shown = new THREE.Color(hex);
    const drawn = pondColourFor([shown.r, shown.g, shown.b], settings.toneMapping, settings.exposure);
    colours.push(new THREE.Vector3(drawn[0], drawn[1], drawn[2]));
  }
  const material = sky.mesh.material;
  material.uniforms.bayColours = { value: colours };
  material.fragmentShader = BAY_SKY_HEAD + material.fragmentShader
    .replace("void main() {", BAY_SKY_FUNCTION + BAY_STORM_FUNCTION + "void main() {")
    // The bay's own clouds stand in for the shared ones in all weather.
    .replace("  if (up > 0.0) {", "  if (up > 2.0) {")
    .replace("  // Lightning:", BAY_SKY_MAIN + "  // Lightning:");
}

/* ------------------------------------------------------------------ */
/* Stones and trees                                                     */
/* ------------------------------------------------------------------ */

// Hides the foot of things in the mist: below about `top` metres a material
// fades to the mist's colour, violet at first and then white. The mist is
// deepest on the left and far away, low round the middle boulder and gone on
// the right-hand bank, and it thins out softly over the mud in front. Costs a
// few lines a pixel, unlike real volumetric mist. Wraps any onBeforeCompile
// already there.
function sinkInMist(material, mist) {
  const earlier = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey();
  material.onBeforeCompile = function addMistLine(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.mistTop = mist.top;
    shader.uniforms.mistColour = mist.colour;
    shader.vertexShader = "varying vec3 mistPoint;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      [
        "#include <project_vertex>",
        "vec4 mistWorld = vec4(transformed, 1.0);",
        "#ifdef USE_INSTANCING",
        "  mistWorld = instanceMatrix * mistWorld;",
        "#endif",
        "mistPoint = (modelMatrix * mistWorld).xyz;",
      ].join("\n"),
    );
    shader.fragmentShader = "uniform float mistTop;\nuniform vec3 mistColour;\nvarying vec3 mistPoint;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      [
        "#include <opaque_fragment>",
        "float mistRipple = sin(mistPoint.x * 0.31) * 0.5 + sin(mistPoint.x * 0.13 + mistPoint.z * 0.2) * 0.7 + sin(mistPoint.x * 1.7 + mistPoint.y) * 0.12;",
        "float mistHere = 0.95 - 0.35 * smoothstep(30.0, 40.0, mistPoint.x);",
        "mistHere = mix(mistHere, min(mistHere + 0.13, 1.08) + 0.36 * smoothstep(-11.0, -16.0, mistPoint.x) * smoothstep(40.0, 34.0, -mistPoint.z), max(1.0 - smoothstep(-17.0, -9.0, mistPoint.x), smoothstep(43.0, 48.5, -mistPoint.z)));",
        "float mistDepth = 1.0 - smoothstep(0.0, mistTop * mistHere, mistPoint.y + mistRipple * 0.35 * mistHere);",
        "mistDepth *= smoothstep(15.0, 19.5, -mistPoint.z);",
        "// Along the ground it only closes in further out, sooner on the left.",
        "float mistStart = " + GROUND_MIST_CODE + ";",
        "float mistFlat = smoothstep(mistStart, mistStart + 9.0, -mistPoint.z);",
        "// The low crusts in front stay under it; the boulders' feet do not.",
        "float mistClimb = mistPoint.y - 0.8 * (1.0 - smoothstep(32.0, 35.0, -mistPoint.z));",
        "mistDepth = min(mistDepth, mix(mistFlat, 1.0, max(smoothstep(0.0, 0.7, mistClimb), smoothstep(33.0, 34.3, -mistPoint.z))));",
        "// The big boulder on the left goes down into it for good.",
        "mistDepth = max(mistDepth, smoothstep(-11.0, -13.5, mistPoint.x) * smoothstep(3.5, 0.6, mistPoint.y) * smoothstep(20.2, 21.4, -mistPoint.z));",
        "mistDepth *= 1.0 - smoothstep(5.0, 9.2, mistPoint.x + mistPoint.y * 0.2) * (1.0 - smoothstep(43.0, 48.0, -mistPoint.z));",
        "// The pale boulder at the big one's foot stays plain to see.",
        "mistDepth *= 1.0 - 0.34 * smoothstep(4.4, 2.6, abs(mistPoint.x + 11.0)) * smoothstep(26.5, 27.6, -mistPoint.z) * (1.0 - smoothstep(33.0, 36.0, -mistPoint.z));",
        "vec3 mistTint = mix(mistColour * vec3(0.78, 0.78, 0.9), mistColour, smoothstep(0.1, 0.75, mistDepth));",
        "// Bluer and dimmer where it thins out over the ground.",
        "mistTint *= mix(vec3(0.72, 0.73, 0.86), vec3(1.0), smoothstep(-0.2, 2.6, mistPoint.y + mistRipple * 0.5));",
        "gl_FragColor.rgb = mix(gl_FragColor.rgb, mistTint, smoothstep(0.0, 0.8, mistDepth) * 0.9);",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "drowned-mist-" + earlierKey;
  };
  return material;
}

// Multiplies a geometry's vertex colours by `tint` ([red, green, blue]).
function tintGeometry(geometry, tint) {
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < colours.count; index += 1) {
    colours.setXYZ(index, colours.getX(index) * tint[0], colours.getY(index) * tint[1], colours.getZ(index) * tint[2]);
  }
  return geometry;
}

// The boulders and the bare rocks as one list of geometries. `detail` is how
// finely their faces are cut.
function makeStones(THREE, detail) {
  const right = makeDrawnStone(THREE, RIGHT_BOULDER, RIGHT_FRAME, detail, 0.07, 431);
  const pale = makeDrawnStone(THREE, PALE_ROCK, PALE_FRAME, Math.ceil(detail / 2), 0.22, 451);
  return [
    makeDrawnStone(THREE, LEFT_BOULDER, LEFT_FRAME, detail, 0.3, 401),
    makeDrawnStone(THREE, MIDDLE_BOULDER, MIDDLE_FRAME, detail, 0.42, 411),
    // The cliff behind it keeps the sun off the right-hand one.
    tintGeometry(right, [0.3, 0.17, 0.12]),
    makeDrawnStone(THREE, PYRAMID_ROCK, PYRAMID_FRAME, Math.ceil(detail / 2), 0.07, 441),
    tintGeometry(pale, [1, 0.86, 0.9]),
  ];
}

// Adds the light painted on the sheet to a stone material, and lets the
// painted grain catch the sun as if it stood out.
function addPaintedLight(material, sheet) {
  const earlier = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey();
  material.onBeforeCompile = function addSheet(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.uniforms.lightSheet = { value: sheet };
    shader.vertexShader = "varying vec2 sheetPlace;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nsheetPlace = uv;");
    shader.fragmentShader = "uniform sampler2D lightSheet;\nvarying vec2 sheetPlace;\n" + shader.fragmentShader
      .replace("diffuseColor.rgb *= stoneColour;", [
        "vec3 painted = texture2D(lightSheet, sheetPlace).rgb * 2.0;",
        "diffuseColor.rgb *= stoneColour * mix(painted, painted * painted, 0.5);",
      ].join("\n"))
      .replace("#include <normal_fragment_maps>", [
        "#include <normal_fragment_maps>",
        "#ifndef LOW",
        "  // The slope of the painted grain, from its brightness beside this point.",
        "  float grainStep = max(0.02, fwidth(stoneWorld.x) + fwidth(stoneWorld.y));",
        "  vec2 grainPlace = stoneWorld.xy + stoneWorld.zz * 0.5;",
        "  float grainHere = texture2D(stoneMap, grainPlace * stoneScale).g;",
        "  float grainRight = texture2D(stoneMap, (grainPlace + vec2(grainStep, 0.0)) * stoneScale).g;",
        "  float grainAbove = texture2D(stoneMap, (grainPlace + vec2(0.0, grainStep)) * stoneScale).g;",
        "  normal = normalize(normal + mat3(viewMatrix) * vec3(grainHere - grainRight, grainHere - grainAbove, 0.0) * 0.6);",
        "#endif",
      ].join("\n"))
      .replace("#include <lights_fragment_end>", [
        "#include <lights_fragment_end>",
        "// The painted shade takes the sun's shine off the stone as well.",
        "reflectedLight.directSpecular *= smoothstep(0.0, 0.25, diffuseColor.g);",
      ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "drowned-sheet-" + earlierKey;
  };
}

// How finely to draw the trees on the boulders.
function treeCounts(quality) {
  return {
    along: countFor(quality, 1.8, 1.6, 1.3),
    around: countFor(quality, 8, 7, 5),
    twigAlong: countFor(quality, 3, 3, 2),
    twigs: countFor(quality, 3, 2, 1),
    forks: countFor(quality, 2, 1, 0),
    cards: countFor(quality, 72, 32, 15),
  };
}

// Frees `textures` with the material that uses them. The scene's own clean-up
// only finds a material's `map`, not what a shader was given.
function freeWith(material, textures) {
  material.addEventListener("dispose", () => {
    for (const texture of textures) {
      texture.dispose();
    }
  });
}

// The leaf cards' material: lit by the pad's own dome normals whichever side
// of a card is seen (a card turned away would otherwise go black).
function makeLeafMaterial(THREE, texture, sway, cacheName) {
  const material = makeCardMaterial(THREE, texture, sway, 0.006, cacheName);
  // Soft edges to the leaves where the picture has several samples a pixel.
  material.alphaToCoverage = true;
  // Low, so crowns stay full when the picture is drawn small.
  material.alphaTest = 0.2;
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function keepNormals(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);");
  };
  return material;
}

// The three boulders with their trees, the pyramid rock and the pale boulder,
// and the grass at the trees' feet. Returns the grass's material, which glows
// with the sun.
function addHeroes(THREE, context, mist, leafMap) {
  const { group, quality, textures, wetness, sway, random } = context;
  const rockMap = paintRockTexture(THREE, countFor(quality, 1024, 512, 256));
  const lightSheet = paintStoneSheet(THREE, DRAWN_STONES, countFor(quality, 2048, 1024, 512));
  const stone = makeStoneMaterial(THREE, { map: rockMap, mossMap: textures.moss, mossAmount: 0.05, mossStart: 0.85, scale: 0.3, strata: 0, wetBand: 0.6, colour: "#ffffff", roughness: 0.95, isLow: quality === "low" }, wetness);
  stone.material.vertexColors = true;
  stone.material.color.setRGB(0.87, 0.78, 0.64);
  // The shaded faces are warm violet, not blue.
  stone.material.emissive.setRGB(0.006, 0.004, 0.008);
  addPaintedLight(stone.material, lightSheet);
  freeWith(stone.material, [rockMap, lightSheet]);
  sinkInMist(stone.material, mist);
  const rocks = new THREE.Mesh(joinGeometries(THREE, makeStones(THREE, countFor(quality, 8, 7, 5))), stone.material);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(rocks);

  const counts = treeCounts(quality);
  const wood = [];
  const crowns = [];
  const trees = [[LEFT_TREE, LEFT_FRAME, [1.12, 1.1, 1.05]], [MIDDLE_TREE, MIDDLE_FRAME, [0.92, 0.94, 0.86]], [RIGHT_TREE, RIGHT_FRAME, [0.55, 0.47, 0.34]]];
  for (const row of trees) {
    const tree = makeDrawnTree(THREE, row[0], row[1], counts, random);
    wood.push(tintGeometry(tree.wood, row[2]));
    crowns.push(tintGeometry(tree.crown, row[2]));
  }
  const woodMaterial = sinkInMist(new THREE.MeshLambertMaterial({ map: paintBarkTexture(THREE, countFor(quality, 512, 256, 128)), vertexColors: true }), mist);
  woodMaterial.color.setRGB(1.7, 1.55, 1.4);
  const crownMaterial = sinkInMist(makeLeafMaterial(THREE, leafMap, null, "bay-crown"), mist);
  const woodMesh = new THREE.Mesh(joinGeometries(THREE, wood), woodMaterial);
  const crownMesh = new THREE.Mesh(joinGeometries(THREE, crowns), crownMaterial);
  for (const mesh of [woodMesh, crownMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Yellow-green grass: on the big boulder's ledge, and round the root of the
  // middle tree. Each row is [frame, across, down, out, size, how many].
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: 11, height: 1, width: 0.05, spread: 0.18, lean: 0.95, baseColour: "#6e6428", tipColour: "#ead774" });
  const tufts = [];
  const patches = [
    [LEFT_FRAME, 285, 762, 95, 0.7, 13], [LEFT_FRAME, 145, 792, 160, 0.75, 9], [LEFT_FRAME, 330, 750, 40, 0.55, 6],
    [MIDDLE_FRAME, 1612, 893, 40, 1.2, 9], [MIDDLE_FRAME, 1552, 884, 60, 0.75, 7], [RIGHT_FRAME, 2455, 1082, 120, 0.6, 6],
  ];
  for (const patch of patches) {
    for (let blade = 0; blade < countFor(quality, patch[5], patch[5], 4); blade += 1) {
      const spot = placeInFrame(THREE, patch[0], [patch[1] + (random() - 0.5) * patch[5] * 9, patch[2] + 4, patch[3] + (random() - 0.5) * 50]);
      tufts.push({ x: spot.x, y: spot.y, z: spot.z, scale: patch[4] * (0.6 + random() * 0.6), rotation: random() * 6.3 });
    }
  }
  const grass = makeGrassMaterial(THREE, sway, 0.06, "grass");
  // The low sun shines through the blades.
  grass.emissive.set("#75601a");
  placeMany(THREE, group, tuft, grass, tufts);
  return grass;
}

/* ------------------------------------------------------------------ */
/* Far away                                                             */
/* ------------------------------------------------------------------ */

// Small pointed rocks fading in the mist: x, z and size.
const FAR_POINTS = [[-6.4, -50, 1.25], [-0.4, -47, 0.85], [36, -52, 1], [-10.4, -52, 0.6], [3.4, -54, 0.5]];

// How high the crest of the far hill on the left is, `across` it from 0 to 1.
function leftHillCrest(across) {
  return 12 * Math.pow(Math.max(0, 1 - across), 0.95) * smoothStep(-0.12, 0.4, across);
}

// The far hill on the left: highest behind the big boulder, then a long
// uneven slope falling to the right.
function makeLeftHill(THREE, detail) {
  const geometry = new THREE.PlaneGeometry(1, 1, detail * 4, detail);
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const across = position.getX(index) + 0.5;
    const up = position.getY(index) + 0.5;
    const lump = fractalNoise(across * 9 + 4, up * 3 + 4, 31, 4) - 0.5;
    const crest = leftHillCrest(across) + lump * 2.6;
    position.setXYZ(index, -47 + across * 27 + lump, crest * up - 0.6, -92 - up * 7 + lump * 5);
    const light = 0.6 + 0.5 * up + lump * 1.5;
    colours[index * 3] = light * 0.42;
    colours[index * 3 + 1] = light * 0.42;
    colours[index * 3 + 2] = light * 0.24;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The far cliff on the right: a block with a steep left side and a flat top.
function makeRightCliff(THREE, detail) {
  const geometry = new THREE.PlaneGeometry(1, 1, detail * 3, detail);
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const across = position.getX(index) + 0.5;
    const up = position.getY(index) + 0.5;
    const lump = fractalNoise(across * 8 + 2, up * 2 + 2, 37, 4) - 0.5;
    const crest = 9 * smoothStep(-0.02, 0.05, across) + lump * 3.4;
    position.setXYZ(index, 63 + across * 30 + lump * 2, crest * up - 0.6, -86 - up * 4 + lump * 4);
    const light = 0.7 + lump * 1.3;
    colours[index * 3] = light * 0.66;
    colours[index * 3 + 1] = light * 0.4;
    colours[index * 3 + 2] = light * 0.32;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Everything lost in the mist behind the boulders: a hill with trees on the
// left, a cliff with trees on the right, and small pointed rocks.
function addFarThings(THREE, context, mist, leafMap) {
  const { group, settings, random, quality, hazeUniforms } = context;
  const haze = { value: settings.landmarkHaze };
  hazeUniforms.push({ uniform: haze, base: settings.landmarkHaze });
  const land = [makeLeftHill(THREE, countFor(quality, 12, 9, 6)), makeRightCliff(THREE, countFor(quality, 10, 8, 5))];
  for (const row of FAR_POINTS) {
    const point = makeDrawnStone(THREE, PYRAMID_ROCK, { x: row[0], y: -0.3, z: row[1], across: 1880, down: 1110, size: 0.0231 * row[2] }, countFor(quality, 5, 4, 3), 0.25, 461);
    // Rosy ghosts, paler than the stone near by.
    land.push(tintGeometry(point, [0.62, 0.5, 0.6]));
  }
  const landMaterial = capFog(sinkInMist(new THREE.MeshLambertMaterial({ color: "#c8a496", vertexColors: true }), mist), haze);
  group.add(new THREE.Mesh(joinGeometries(THREE, land), landMaterial));

  // The trees on the hill and the cliff: x, y, z and size.
  const places = [
    [-45.6, leftHillCrest(0.052) - 0.6, -101, 0.05], [-43, leftHillCrest(0.148) - 0.6, -101, 0.056], [-41, leftHillCrest(0.222) - 0.6, -101, 0.046], [-38.4, leftHillCrest(0.319) - 0.6, -101, 0.066], [-40, leftHillCrest(0.259) - 0.6, -101, 0.044], [-36.6, leftHillCrest(0.385) - 0.6, -101, 0.04],
    [68, 7.2, -92, 0.047], [72, 7.8, -92, 0.058], [76, 7.6, -92, 0.045], [70, 6.4, -92, 0.04],
  ];
  const counts = { along: 2, around: 4, twigAlong: 2, twigs: countFor(quality, 2, 1, 0), forks: 0, cards: countFor(quality, 20, 12, 8) };
  const wood = [];
  const crowns = [];
  for (const place of places) {
    const tree = makeDrawnTree(THREE, FAR_TREE, { x: place[0], y: place[1], z: place[2], across: 0, down: 0, size: place[3] }, counts, random);
    wood.push(tree.wood);
    // Grey-green on the left, warmer in the sun on the right.
    let tint = [0.52, 0.58, 0.36];
    if (place[0] > 0) {
      tint = [0.86, 0.62, 0.36];
    }
    crowns.push(tintGeometry(tree.crown, tint));
  }
  const farWood = capFog(new THREE.MeshLambertMaterial({ color: "#8a5a40", vertexColors: true }), haze);
  const farLeaves = capFog(makeLeafMaterial(THREE, leafMap, null, "bay-far-crown"), haze);
  group.add(new THREE.Mesh(joinGeometries(THREE, wood), farWood));
  group.add(new THREE.Mesh(joinGeometries(THREE, crowns), farLeaves));
}

// What shows of the Awoken spire: one curved edge of its shell in the pink haze
// at the right edge of the view, clear at its foot and further in. Returns its
// material, which goes with the sun.
function addShellFragment(THREE, context) {
  const geometry = new THREE.PlaneGeometry(1, 1, 14, 22);
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 4).fill(1);
  for (let index = 0; index < position.count; index += 1) {
    const inward = position.getX(index) + 0.5;
    const up = position.getY(index) + 0.5;
    // The outer edge bows out to the left and closes in toward the tip.
    const edge = 118 + 30 * Math.pow(up, 2.4) - 6 * Math.sin(up * 3.1);
    position.setXYZ(index, edge + inward * 46, 8 + up * 62, -120);
    colours[index * 4 + 3] = smoothStep(0, 0.09, inward) * (1 - 0.75 * smoothStep(0.1, 0.8, inward)) * smoothStep(0, 0.3, up);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
  const { settings } = context;
  const shown = new THREE.Color("#b594a4");
  const drawn = pondColourFor([shown.r, shown.g, shown.b], settings.toneMapping, settings.exposure);
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, vertexColors: true, opacity: SHELL_OPACITY });
  material.color.setRGB(drawn[0], drawn[1], drawn[2]);
  const shell = new THREE.Mesh(geometry, material);
  shell.renderOrder = 0.5;
  context.group.add(shell);
  return material;
}

/* ------------------------------------------------------------------ */
/* Mist                                                                 */
/* ------------------------------------------------------------------ */

// Banks of mist: upright sheets one behind another across the flat, thick
// at the ground and frayed on top, drifting at their own pace. Returns the
// list the animation moves.
function addMistBanks(THREE, context, mist) {
  const { group, kit, settings, quality } = context;
  const rows = [
    { z: -47, height: 6.5, opacity: 1.15, speed: -0.35 },
    { z: -66, height: 6.5, opacity: 1.1, speed: 0.4 },
    { z: -80, height: 9.5, opacity: 1.2, speed: -0.25 },
  ];
  const texture = kit.mist(settings.seed + 2);
  const banks = [];
  for (let index = 0; index < rows.length; index += 1) {
    // Low quality does without the middle one: they cover much of the
    // screen, and the others do most of the hiding.
    if (quality === "low" && index === 1) {
      continue;
    }
    const row = rows[index];
    const width = -row.z * 2.6 + 40;
    const geometry = new THREE.PlaneGeometry(width, row.height, 40, 6);
    const position = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    const colours = new Float32Array(position.count * 4);
    for (let corner = 0; corner < position.count; corner += 1) {
      const up = position.getY(corner) / row.height + 0.5;
      const across = position.getX(corner);
      const crest = 0.55 + 0.7 * fractalNoise(across * 0.06 + 30, index * 5 + 3, settings.seed + 31, 2);
      // Thin in front of the far cliff on the right, whose top stands clear.
      const clear = 1 - 0.75 * smoothStep(-row.z * 0.45, -row.z * 0.68, across) * smoothStep(0.05, 0.4, up);
      const fade = smoothStep(0, 0.95, Math.max(0, 1 - up / crest)) * clear;
      colours[corner * 4] = 1;
      colours[corner * 4 + 1] = 1;
      colours[corner * 4 + 2] = 1;
      colours[corner * 4 + 3] = fade;
      uv.setXY(corner, across / (row.height * 6) + index * 0.37, up * 0.5);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
    const map = texture.clone();
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: row.opacity, depthWrite: false, fog: false, vertexColors: true });
    material.color = mist.colour.value;
    const bank = new THREE.Mesh(geometry, material);
    bank.position.set(0, WATER_LEVEL + row.height / 2, row.z);
    // Far ones first, so the near ones lie over them.
    bank.renderOrder = 3 + (rows.length - index) * 0.1;
    group.add(bank);
    banks.push({ map, speed: row.speed });
  }
  return banks;
}

/* ------------------------------------------------------------------ */
/* Mud                                                                  */
/* ------------------------------------------------------------------ */

// Where the sun reaches the ground, 0 to 1. Most of the flat lies in the
// cliff's shadow; one torn strip of sun crosses it behind the pool, and one
// with a hard edge lies on the spit at the left.
function sunOnGround(x, z) {
  const wander = (fractalNoise(x * 0.09 + 5, z * 0.12 + 5, 91, 3) - 0.5) * 5;
  let sun = smoothStep(-26.9, -27.4, z + wander * 0.3) * (1 - smoothStep(33, 36, -z + wander));
  sun = Math.max(sun, smoothStep(38.5, 39.5, -z + wander) * 0.7);
  // The right-hand bank is always in the shade but for a few scraps.
  sun = sun * (1 - smoothStep(13, 19, x + wander));
  const spit = smoothStep(-12.5, -12.75, z + wander * 0.1) * (1 - smoothStep(15.2, 15.6, -z + wander * 0.2)) * (1 - smoothStep(-4.4, -3, x));
  sun = Math.max(sun, spit);
  const fine = fractalNoise(x * 0.8 + 3, z * 1.6 + 3, 92, 3);
  // Scraps of sun catch the tops of the torn crusts on the right.
  const top = crustHeight(x * 1.7, z * 1.7, 521);
  const scraps = smoothStep(0.5, 0.56, fine) * smoothStep(0.62, 0.72, top) * smoothStep(8, 10, x) * smoothStep(-8, -11, z);
  return Math.max(sun, scraps * 0.62);
}

// What to multiply the shared ground's colour by at a point: violet and dark
// in the shade, warm in the sun.
function groundLight(x, z) {
  const sun = sunOnGround(x, z);
  const mottle = 0.75 + 0.5 * fractalNoise(x * 0.7 + 3, z * 1.3 + 3, 93, 3);
  const shade = [0.24, 0.22, 0.38];
  const lit = [1.05, 0.93, 0.92];
  const colour = [];
  for (let part = 0; part < 3; part += 1) {
    colour.push((shade[part] + (lit[part] - shade[part]) * sun) * mottle);
  }
  return colour;
}

// The sheet of wet mud in front reaches past the edge of the picture from
// every player's place along the shore (x -3.6 to 4.8), in a wide window too.
const BANK_CENTRE_X = 0.6;

// How far (metres) that sheet reaches to each side of its middle at a depth.
function bankHalfWidth(z) {
  return 5.4 - z * 1.42;
}

// Paints the light on the shared ground, and leaves out the parts of it that
// no player's place shows: the pool's bed under the opaque water, the bank
// under its sheet of wet mud, and land outside the view or behind the mist.
function finishGround(context) {
  const geometry = context.terrain.mesh.geometry;
  const position = geometry.getAttribute("position");
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < position.count; index += 1) {
    const light = groundLight(position.getX(index), position.getZ(index));
    colours.setXYZ(index, colours.getX(index) * light[0], colours.getY(index) * light[1], colours.getZ(index) * light[2]);
  }
  const groups = geometry.groups.slice();
  const kept = [];
  const counts = [];
  for (const part of groups) {
    const before = kept.length;
    for (let corner = part.start; corner < part.start + part.count; corner += 3) {
      const first = geometry.index.getX(corner);
      const x = position.getX(first);
      const z = position.getZ(first);
      const isInView = Math.abs(x) < 12 - z * 1.4 && z > -78 && z < -1.2;
      // The sheet of wet mud on the bank in front covers what lies under it.
      const lowest = Math.min(position.getY(first), position.getY(geometry.index.getX(corner + 1)), position.getY(geometry.index.getX(corner + 2)));
      let isUnderBank = lowest > -0.17;
      for (let step = 0; step < 3; step += 1) {
        const number = geometry.index.getX(corner + step);
        const depth = position.getZ(number);
        isUnderBank = isUnderBank && depth > -6 && Math.abs(position.getX(number) - BANK_CENTRE_X) < bankHalfWidth(depth) - 0.3;
      }
      const isBedHidden = part.materialIndex === 1 && z < -10.5;
      if (isInView && !isBedHidden && !isUnderBank && !isUnderMud(geometry, corner)) {
        kept.push(first, geometry.index.getX(corner + 1), geometry.index.getX(corner + 2));
      }
    }
    counts.push([before, kept.length - before, part.materialIndex]);
  }
  geometry.setIndex(kept);
  geometry.clearGroups();
  for (const count of counts) {
    geometry.addGroup(count[0], count[1], count[2]);
  }
}

// The height of a torn crust of mud at a point, 0 to 1: thin plates lying
// one over another, each with a sharp broken front and a gently sloping back.
function crustHeight(x, z, seed) {
  const bend = fractalNoise(x * 0.8 + 60, z * 0.8 + 60, seed + 3, 2) * 1.4;
  const layers = fractalNoise(x * 0.34 + bend + 30, z * 0.75 - bend * 0.5 + 30, seed, 4) * 7;
  const step = Math.floor(layers);
  const along = layers - step;
  const rough = fractalNoise(x * 3.1 + 80, z * 3.1 + 80, seed + 6, 3) - 0.5;
  return (step + smoothStep(0, 0.22, along) - 0.35 * along) / 7 + rough * 0.12;
}

// The patches of torn mud: the box each covers (metres), its grid on high
// quality, and `rise(x, z)`, how far its ground stands over the water there
// (below 0 it is under water). `tall` is how thick its crusts are, `violet`
// how blue its shade is (0 brown, 1 blue-violet), `grain` how small its torn
// plates are, and `shards` how many loose torn slabs lie on it, from `small` to
// `large` metres across. `crusted(x)`, if it has one, is 0 where the mud is
// smooth sand and 1 where it is torn.
const MUD_PATCHES = [
  // The spit reaching in from the left: smooth pale sand, breaking into a
  // heap of torn crusts that sinks into the water toward the right.
  {
    left: -18.5, right: -2.6, near: -10.6, far: -18, columns: 176, rows: 56, tall: 0.62, grain: 2.1, violet: 0.7, seed: 511, shards: 70, small: 0.12, large: 0.5,
    rise(x, z) {
      const middle = -14.1 + (fractalNoise(x * 0.5, 9, 513, 3) - 0.5) * 1.6;
      const half = 0.75 + 1.5 * smoothStep(-6.5, -13, x) + (fractalNoise(x * 0.9, 4, 512, 4) - 0.5) * 2.4;
      const reach = 0.36 - 0.3 * smoothStep(-8.4, -4.2, x);
      return reach * smoothStep(0, 0.55, 1 - Math.abs(z - middle) / Math.max(0.3, half)) - 0.12;
    },
    crusted(x) {
      return smoothStep(-11.6, -9.2, x + (fractalNoise(x * 0.6, 2, 514, 2) - 0.5) * 2);
    },
  },
  // The bank on the right.
  {
    left: 6.6, right: 27, near: -2.2, far: -23.5, columns: 100, rows: 88, tall: 1, grain: 1.7, violet: 0.1, seed: 521, shards: 70, small: 0.12, large: 0.55,
    rise(x, z) {
      const edge = 8.4 + (fractalNoise(3, z * 0.35 + 9, 522, 4) - 0.5) * 6 + smoothStep(-12, -22, z) * 3;
      return 0.6 * smoothStep(-1.2, 7, x - edge) - 0.16;
    },
  },
  // The flat along the far side of the pool, all the way across; a dark
  // tongue of it comes nearer on the left.
  {
    left: -31, right: 33, near: -17.4, far: -37, columns: 190, rows: 44, tall: 0.46, grain: 1.5, violet: 0.6, seed: 531, shards: 520, small: 0.16, large: 0.85,
    rise(x, z) {
      const edge = -26.8 + 4.6 * smoothStep(3, -11, x) + 3.4 * smoothStep(-8, -13, x) + (fractalNoise(x * 0.22 + 9, 2, 532, 4) - 0.5) * 3.4;
      return 0.24 * smoothStep(-0.4, 1.6, edge - z) * (1 - smoothStep(33, 36.5, -z)) - 0.1;
    },
  },
];

// The shared ground takes the same mist as everything standing on it.
function sinkGround(context, mist) {
  const { material } = context.terrain.mesh;
  let list = [material];
  if (Array.isArray(material)) {
    list = material;
  }
  for (const part of list) {
    sinkInMist(part, mist);
  }
}

// How torn the mud of a patch is at a point, 0 (smooth sand) to 1.
function crustShare(patch, x) {
  if (patch.crusted === undefined) {
    return 1;
  }
  return patch.crusted(x);
}

// How high the mud's own surface is at a point of a patch (metres).
function mudHeight(patch, x, z) {
  const rise = patch.rise(x, z);
  const crust = (crustHeight(x * patch.grain, z * patch.grain, patch.seed) - 0.42) * patch.tall;
  return WATER_LEVEL + rise + crust * smoothStep(-0.14, 0.12, rise) * crustShare(patch, x);
}

// Whether the torn mud lies over all of a triangle of the shared ground, which
// starts at `corner` in its index.
function isUnderMud(geometry, corner) {
  const position = geometry.getAttribute("position");
  for (const patch of MUD_PATCHES) {
    let count = 0;
    for (let step = 0; step < 3; step += 1) {
      const number = geometry.index.getX(corner + step);
      const x = position.getX(number);
      const z = position.getZ(number);
      const isInside = x > patch.left && x < patch.right && z < patch.near && z > patch.far;
      let height = -10;
      if (isInside) {
        height = mudHeight(patch, x, z);
      }
      if (height > WATER_LEVEL && height > position.getY(number) + 0.05) {
        count += 1;
      }
    }
    if (count === 3) {
      return true;
    }
  }
  return false;
}

// One patch of torn mud as a grid of points. The colours are not colours but
// what the mud's shader needs: how light the point is, how much sun it gets
// and how violet its shade is.
function makeMudPatch(THREE, patch, share) {
  const geometry = new THREE.PlaneGeometry(1, 1, Math.round(patch.columns * share), Math.round(patch.rows * share));
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const x = patch.left + (position.getX(index) + 0.5) * (patch.right - patch.left);
    const z = patch.near + (position.getY(index) + 0.5) * (patch.far - patch.near);
    const height = mudHeight(patch, x, z);
    position.setXYZ(index, x, height, z);
    const damp = 0.55 + 0.45 * smoothStep(0.02, 0.16, height - WATER_LEVEL);
    const torn = crustShare(patch, x);
    const light = damp * (1.15 + (0.6 * crustHeight(x * patch.grain, z * patch.grain, patch.seed) - 0.45) * torn);
    colours[index * 3] = light;
    colours[index * 3 + 1] = light * sunOnGround(x, z);
    colours[index * 3 + 2] = light * patch.violet;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  // What lies wholly under the water is never seen.
  const kept = [];
  for (let corner = 0; corner < geometry.index.count; corner += 3) {
    const numbers = [geometry.index.getX(corner), geometry.index.getX(corner + 1), geometry.index.getX(corner + 2)];
    if (Math.max(position.getY(numbers[0]), position.getY(numbers[1]), position.getY(numbers[2])) > WATER_LEVEL - 0.04) {
      kept.push(numbers[0], numbers[1], numbers[2]);
    }
  }
  geometry.setIndex(kept);
  geometry.computeVertexNormals();
  return geometry;
}

// Turns a colour as it should look on the screen into the one to draw.
function drawnColour(THREE, settings, hex) {
  const shown = new THREE.Color(hex);
  const drawn = pondColourFor([shown.r, shown.g, shown.b], settings.toneMapping, settings.exposure);
  return new THREE.Color(drawn[0], drawn[1], drawn[2]);
}

// The torn mud's material: its light is painted, not worked out, so each
// ragged edge is sharp. `day` is { sun, light }: how much of the sun and of
// the daylight the weather leaves.
function makeMudMaterial(THREE, settings, map, mist, day) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const colours = {
    brownShade: { value: drawnColour(THREE, settings, "#2e1d27") },
    violetShade: { value: drawnColour(THREE, settings, "#2e2f48") },
    sunlit: { value: drawnColour(THREE, settings, "#c79a83") },
  };
  material.onBeforeCompile = function addMud(shader) {
    Object.assign(shader.uniforms, colours, { mudMap: { value: map }, daySun: day.sun, dayLight: day.light });
    shader.vertexShader = "varying vec3 mudPoint;\nvarying float mudUp;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      [
        "#include <project_vertex>",
        "vec4 mudWorld = vec4(transformed, 1.0);",
        "vec3 mudNormal = normal;",
        "#ifdef USE_INSTANCING",
        "  mudWorld = instanceMatrix * mudWorld;",
        "  mudNormal = mat3(instanceMatrix) * mudNormal;",
        "#endif",
        "mudPoint = mudWorld.xyz;",
        "mudNormal = normalize(mudNormal);",
        "mudUp = 0.62 + 0.55 * dot(mudNormal, vec3(0.62, 0.62, 0.2));",
      ].join("\n"),
    );
    shader.fragmentShader = [
      "uniform vec3 brownShade;",
      "uniform vec3 violetShade;",
      "uniform vec3 sunlit;",
      "uniform sampler2D mudMap;",
      "uniform float daySun;",
      "uniform float dayLight;",
      "varying vec3 mudPoint;",
      "varying float mudUp;",
      "",
    ].join("\n") + shader.fragmentShader.replace(
      "#include <color_fragment>",
      [
        "float mudLight = vColor.r;",
        "float mudSun = clamp(vColor.g / max(mudLight, 0.01), 0.0, 1.0) * daySun;",
        "float mudViolet = clamp(vColor.b / max(mudLight, 0.01), 0.0, 1.0);",
        "// Torn plates at two sizes, the small ones on steep sides too.",
        "vec3 broadMud = texture2D(mudMap, mudPoint.xz * 0.17).rgb;",
        "vec3 fineMud = texture2D(mudMap, mudPoint.xz * vec2(0.6, 0.72) + mudPoint.y * 0.35).rgb;",
        "float torn = broadMud.r * 1.15 + fineMud.r * 1.15 - 0.06;",
        "vec3 shade = mix(brownShade, violetShade, mudViolet * (0.7 + 0.6 * broadMud.b)) * dayLight;",
        "vec3 lit = mix(shade, sunlit * dayLight, mudSun);",
        "// Bare wet mud is rougher than the sand in the sun.",
        "torn *= mix(clamp(torn, 0.35, 1.6), 1.0, mudSun * 0.6);",
        "diffuseColor.rgb = lit * mudLight * torn * mudUp;",
        "// Wet mud just over the water shows a little sky.",
        "float wet = (1.0 - smoothstep(0.0, 0.07, mudPoint.y + " + (-WATER_LEVEL).toFixed(2) + ")) * smoothstep(0.35, 0.6, fineMud.g);",
        "diffuseColor.rgb = mix(diffuseColor.rgb, violetShade * dayLight * 1.5, wet * 0.6);",
      ].join("\n"),
    );
  };
  material.customProgramCacheKey = function cacheKey() {
    return "drowned-mud";
  };
  freeWith(material, [map]);
  return sinkInMist(material, mist);
}

// All the torn mud: the ground of the patches as one mesh, and loose slabs
// of a few shapes lying on it and on the low flat far out.
function addMud(THREE, context, mist, day, map) {
  const { group, quality, settings } = context;
  const random = seededRandom(settings.seed + 77);
  const material = makeMudMaterial(THREE, settings, map, mist, day);
  const parts = [];
  const share = countFor(quality, 0.57, 0.35, 0.3);
  for (const patch of MUD_PATCHES) {
    parts.push(makeMudPatch(THREE, patch, share));
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, parts), material));

  const lots = [[], [], []];
  // Lays one slab `size` metres across at a point.
  function laySlab(x, y, z, size, flatness, violet) {
    const light = 0.75 + random() * 0.5;
    const colour = new THREE.Color(light, light * sunOnGround(x, z), light * violet);
    lots[Math.floor(random() * 3)].push({ x, y, z, sx: size * (0.8 + random() * 0.7), sy: size * flatness * (0.6 + random() * 0.8), sz: size * (0.7 + random() * 0.5), rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.8, tiltZ: (random() - 0.5) * 0.8, colour });
  }
  const amount = countFor(quality, 0.41, 0.26, 0.18);
  for (const patch of MUD_PATCHES) {
    let left = Math.round(patch.shards * amount);
    for (let attempt = 0; attempt < patch.shards * 8 && left > 0; attempt += 1) {
      const x = patch.left + random() * (patch.right - patch.left);
      const z = patch.near + random() * (patch.far - patch.near);
      // They lie in drifts, most of them along the water.
      const drift = fractalNoise(x * 0.3 + 7, z * 0.5 + 7, patch.seed + 9, 3);
      const rise = patch.rise(x, z);
      const isInView = Math.abs(x) < 2 - z * 1.12;
      if (rise > -0.06 && isInView && drift > 0.4 + random() * 0.22) {
        laySlab(x, mudHeight(patch, x, z), z, patch.small + (patch.large - patch.small) * random() * random(), 0.34, patch.violet);
        left -= 1;
      }
    }
  }
  // Rubble at the feet of the middle boulder and the pyramid rock.
  for (let rock = 0; rock < countFor(quality, 46, 30, 14); rock += 1) {
    const x = 4 + random() * 10.6;
    const z = -36.4 - random() * 4 - (x - 4) * 0.12;
    laySlab(x, WATER_LEVEL + 0.12, z, 0.3 + random() * random() * 1.1, 0.5, 0.4);
  }
  // Broken crusts along the far waterline, and faint ones in the mist behind.
  for (let rock = 0; rock < countFor(quality, 130, 80, 36); rock += 1) {
    const x = -7 + random() * 27;
    laySlab(x, WATER_LEVEL + 0.08, -27 - random() * 1.6 - Math.max(0, x - 12) * 0.1, 0.3 + random() * random() * 1.3, 0.3, 0.5);
  }
  // A low broken line along the horizon.
  for (let rock = 0; rock < countFor(quality, 84, 60, 30); rock += 1) {
    const z = -49 - random() * 8;
    laySlab((random() * 2 - 1) * 58, WATER_LEVEL + 0.1, z, 0.6 + random() * random() * 1.9, 0.8, 1);
  }
  for (const lot of lots) {
    placeMany(THREE, group, makeMudShard(THREE, random), material, lot);
  }
}

// The mud of the bank in front at a point: how far (metres) its bed stands
// over the puddles, below 0 where one lies, and how thick the torn slabs on it
// are. They lie in drifts, longer across than deep.
function bankMud(x, z, ground) {
  const bend = (fractalNoise(x * 0.9 + 21, z * 1.3 + 21, 583, 2) - 0.5) * 1.1;
  const drift = fractalNoise(x * 0.62 + 14 + bend * 0.4, z * 1.5 + 14 + bend * 0.5, 571, 3);
  const solid = smoothStep(0.4, 0.58, drift + 0.12 * smoothStep(1.4, 5, Math.abs(x)) + 0.06 * smoothStep(-3.1, -2.4, z));
  let bed = -0.075 + 0.1 * solid;
  let thickness = 0.06 + 0.1 * solid;
  // Further out it sinks into the pool.
  const sunk = smoothStep(-0.05, -0.34, ground);
  bed -= sunk * 0.2;
  // A fairly flat place where the fish is laid.
  const flat = 1 - smoothStep(0.8, 1.5, Math.hypot(x / 1.3, (z + 3.6) * 1.8) + (fractalNoise(x * 1.7 + 8, z * 2.6 + 8, 591, 3) - 0.5) * 1.1);
  bed += (0.008 - bed) * flat;
  thickness += (0.02 - thickness) * flat;
  // All along the shore the fish are laid on low solid slabs, never a puddle.
  const shelf = 1 - smoothStep(0.34, 0.75, Math.abs(z + 3.55) + (fractalNoise(x * 1.3 + 5, z * 1.9 + 5, 593, 3) - 0.5) * 0.45);
  bed += (Math.max(bed, 0.01) - bed) * shelf;
  thickness += (Math.min(thickness, 0.05) - thickness) * shelf;
  return { bed, thickness };
}

// The height of the sheet over the bank in front at a point: the tops of its
// slabs, or the puddles between them.
function bankTop(ground, mud) {
  return Math.max(ground, WATER_LEVEL) + 0.014 + Math.max(mud.bed + mud.thickness, 0);
}

// The bank in front: dark torn slabs of wet mud with still puddles lying
// between them, sinking into the pool. One sheet lies over the slabs' tops,
// and its shader looks down along the player's line of sight, step by step,
// for the slab picture below it: so every lip is sharp and hides what lies
// behind it, for a handful of triangles. Returns its uniforms.
function addNearBank(THREE, context, day) {
  const { group, quality, settings, terrain } = context;
  const columns = countFor(quality, 96, 50, 42);
  const rows = countFor(quality, 40, 26, 22);
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const position = geometry.getAttribute("position");
  // The bed's height over the puddles, the slabs' thickness on it, and how
  // solid the sheet is.
  const levels = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getY(index) + 0.5;
    const z = -1.0 - 7.3 * Math.pow(along, 1.15);
    const x = BANK_CENTRE_X + position.getX(index) * 2 * bankHalfWidth(z);
    const ground = terrain.heightAt(x, z);
    const mud = bankMud(x, z, ground);
    // A little higher at the pool's edge, where the shared ground and the
    // waves would show through it.
    const edge = 0.02 * (1 - smoothStep(0, 0.09, Math.abs(ground - WATER_LEVEL)));
    position.setXYZ(index, x, bankTop(ground, mud) + edge, z);
    levels[index * 3] = mud.bed;
    levels[index * 3 + 1] = mud.thickness;
    levels[index * 3 + 2] = 1 - smoothStep(-0.2, -0.42, ground);
  }
  geometry.setAttribute("level", new THREE.BufferAttribute(levels, 3));
  // Nothing of it shows where the pool is open.
  const kept = [];
  for (let corner = 0; corner < geometry.index.count; corner += 3) {
    let isShown = false;
    for (let step = 0; step < 3; step += 1) {
      const number = geometry.index.getX(corner + step);
      isShown = isShown || levels[number * 3] + levels[number * 3 + 1] > 0 || levels[number * 3 + 2] > 0.004;
    }
    if (isShown) {
      kept.push(geometry.index.getX(corner), geometry.index.getX(corner + 1), geometry.index.getX(corner + 2));
    }
  }
  geometry.setIndex(kept);
  const uniforms = {
    slabMap: { value: paintSlabTexture(THREE, countFor(quality, 640, 512, 256)) },
    time: { value: 0 },
    wetness: { value: 0 },
    dayLight: day.light,
    cloudiness: day.cloudiness,
    mudColour: { value: drawnColour(THREE, settings, "#312827") },
    lowColour: { value: drawnColour(THREE, settings, "#120d0d") },
    shineColour: { value: drawnColour(THREE, settings, "#6f7086") },
    filmLow: { value: drawnColour(THREE, settings, "#2c3049") },
    filmHigh: { value: drawnColour(THREE, settings, "#50546f") },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: { STEPS: countFor(quality, 14, 9, 6) },
    vertexShader: [
      "attribute vec3 level;",
      "varying vec3 bankLevel;",
      "varying vec3 bankPoint;",
      "void main() {",
      "  bankLevel = level;",
      "  bankPoint = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(bankPoint, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform sampler2D slabMap;",
      "uniform float time;",
      "uniform float wetness;",
      "uniform float dayLight;",
      "uniform float cloudiness;",
      "uniform vec3 mudColour;",
      "uniform vec3 lowColour;",
      "uniform vec3 shineColour;",
      "uniform vec3 filmLow;",
      "uniform vec3 filmHigh;",
      "varying vec3 bankLevel;",
      "varying vec3 bankPoint;",
      "// Metres to places on the slab picture.",
      "const vec2 SLAB_SCALE = vec2(0.19, 0.25);",
      "float bankHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "// Rings of rain on the still water: one drop in a share of the squares.",
      "float rainRings(vec2 point) {",
      "  float rings = 0.0;",
      "  for (int layer = 0; layer < 2; layer += 1) {",
      "    vec2 place = point * 2.1 + float(layer) * vec2(0.43, 0.61);",
      "    vec2 cell = floor(place);",
      "    float clock = time * 1.3 + bankHash(cell + float(layer) * 7.7) * 9.0;",
      "    float turn = floor(clock);",
      "    float life = fract(clock);",
      "    vec2 middle = vec2(bankHash(cell + turn * 1.3), bankHash(cell + turn * 2.1 + 5.0)) * 0.4 + 0.3;",
      "    float away = length(fract(place) - middle) - life * 0.3;",
      "    rings += step(bankHash(cell + turn * 3.7 + 2.0), wetness * 0.7) * exp(-away * away * 5200.0) * (1.0 - life);",
      "  }",
      "  return rings;",
      "}",
      "void main() {",
      "  vec3 view = normalize(cameraPosition - bankPoint);",
      "  // How far the line of sight moves over the ground for each metre down.",
      "  vec2 slide = -view.xz / max(view.y, 0.14);",
      "  vec2 stepRight = dFdx(bankPoint.xz) * SLAB_SCALE;",
      "  vec2 stepUp = dFdy(bankPoint.xz) * SLAB_SCALE;",
      "  float top = max(bankLevel.x + bankLevel.y, 0.0);",
      "  float lowest = max(bankLevel.x, 0.0);",
      "  float stride = (top - lowest) / float(STEPS);",
      "  float height = top;",
      "  float gap = 0.0;",
      "  for (int count = 0; count <= STEPS; count += 1) {",
      "    vec2 spot = bankPoint.xz + slide * (top - height);",
      "    gap = height - bankLevel.x - bankLevel.y * textureGrad(slabMap, spot * SLAB_SCALE, stepRight, stepUp).g;",
      "    if (gap <= 0.0 || count == STEPS) {",
      "      break;",
      "    }",
      "    height -= stride;",
      "  }",
      "  // Between the last step above the mud and the first one under it.",
      "  if (gap <= 0.0) {",
      "    float over = height + stride;",
      "    for (int count = 0; count < 4; count += 1) {",
      "      float middle = (over + height) * 0.5;",
      "      vec2 place = bankPoint.xz + slide * (top - middle);",
      "      if (middle > bankLevel.x + bankLevel.y * textureGrad(slabMap, place * SLAB_SCALE, stepRight, stepUp).g) {",
      "        over = middle;",
      "      } else {",
      "        height = middle;",
      "      }",
      "    }",
      "  }",
      "  vec2 spot = bankPoint.xz + slide * (top - height);",
      "  float isWater = 1.0 - smoothstep(0.0005, 0.005, height);",
      "  vec3 slab = textureGrad(slabMap, spot * SLAB_SCALE, stepRight, stepUp).rgb;",
      "  vec3 around = textureGrad(slabMap, spot * SLAB_SCALE, stepRight * 40.0, stepUp * 40.0).rgb;",
      "  vec3 fine = texture2D(slabMap, spot * SLAB_SCALE * 3.7 + 0.31).rgb;",
      "  float thick = clamp(bankLevel.y * 9.0, 0.25, 1.3);",
      "  vec2 slope = (slab.rb - 0.5) * 3.4 * thick + (fine.rb - 0.5) * 1.05;",
      "  vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));",
      "  // The light comes from the bright mist behind and the sky: the torn",
      "  // front of every slab, turned to the player, stays nearly black.",
      "  float light = clamp(dot(normal, normalize(vec3(0.42, 0.62, -0.62))), 0.0, 1.0);",
      "  float open = mix(1.0, smoothstep(-0.3, 0.12, slab.g - around.g), smoothstep(0.02, 0.07, bankLevel.y));",
      "  float raised = min(1.0, smoothstep(0.0, 0.05, height) + 0.8 * (1.0 - smoothstep(0.02, 0.05, bankLevel.y)));",
      "  vec3 mud = mix(lowColour, mudColour, clamp(light * light * 2.3 * (0.35 + 0.75 * raised) * mix(0.3, 1.0, open) + (fine.g - 0.5) * 0.35, 0.0, 1.5));",
      "  // The lips that face the mist catch a thin light.",
      "  mud += mudColour * smoothstep(0.35, 1.2, -slope.y) * 0.55 * raised;",
      "  // The broken edges are the darkest of all.",
      "  mud = mix(mud, lowColour * (0.7 + 0.7 * fine.g), smoothstep(0.5, 1.5, slope.y) * 0.85);",
      "  // Thin wet lights where a slab mirrors the mist.",
      "  float shine = smoothstep(0.9, 1.0, dot(reflect(-view, normal), normalize(vec3(0.2, 0.3, -1.0)))) * smoothstep(0.02, 0.07, bankLevel.y) * smoothstep(0.35, 0.8, fine.g);",
      "  mud += shineColour * shine * 0.08;",
      "  // The puddles mirror the sky, more of it the flatter they are seen.",
      "  float sky = texture2D(slabMap, bankPoint.xz * vec2(0.02, 0.05) + 0.2, 4.0).g;",
      "  float grazing = pow(max(1.0 - view.y, 0.0), 1.5);",
      "  vec3 film = mix(filmLow, filmHigh, clamp((sky - 0.36) * 0.7 + grazing * 0.42, 0.0, 1.0));",
      "  if (wetness > 0.01) {",
      "    film += shineColour * rainRings(spot) * 1.1;",
      "  }",
      "  vec3 colour = mix(mud, film, isWater) * dayLight;",
      "  // Under cloud the puddles are as grey as the pool.",
      "  float grey = dot(colour, vec3(0.3, 0.5, 0.2));",
      "  colour = mix(colour, grey * vec3(0.98, 0.98, 1.16), cloudiness * 0.8 * isWater) * (1.0 - 0.5 * cloudiness * isWater);",
      "  gl_FragColor = vec4(colour, mix(1.0, bankLevel.z, isWater));",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
  });
  freeWith(material, [uniforms.slabMap.value]);
  const sheet = new THREE.Mesh(geometry, material);
  sheet.renderOrder = 1.6;
  group.add(sheet);
  return uniforms;
}

/* ------------------------------------------------------------------ */
/* Mirrored in the water                                                */
/* ------------------------------------------------------------------ */

// The boulders and trees mirrored in the pool. The shared water mirrors only
// the sky, so a sheet lies on it that looks up, for each point, what a mirror
// there would show of the painted picture (see paintMirror), bent and broken
// by ripples. Returns its uniforms.
function addMirror(THREE, context) {
  const { group, quality } = context;
  const picture = paintMirror(THREE, [
    { stone: PYRAMID_ROCK, tree: null, frame: PYRAMID_FRAME, dark: 1.15 },
    { stone: MIDDLE_BOULDER, tree: MIDDLE_TREE, frame: MIDDLE_FRAME, dark: 1.05 },
    { stone: LEFT_BOULDER, tree: LEFT_TREE, frame: LEFT_FRAME, dark: 1 },
    { stone: RIGHT_BOULDER, tree: RIGHT_TREE, frame: RIGHT_FRAME, dark: 0.72 },
  ], WATER_LEVEL, countFor(quality, 1024, 1024, 512));
  const geometry = new THREE.PlaneGeometry(1, 1, 12, 16);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getY(index) + 0.5;
    const away = 3.4 + 23.4 * along * along;
    // Past the edge of the picture from every place along the shore.
    position.setXYZ(index, position.getX(index) * 2 * (away * 1.5 + 4.8), WATER_LEVEL + 0.022, -away);
  }
  const uniforms = { picture: { value: picture }, time: { value: 0 }, amount: { value: 1 }, cloudiness: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "varying vec3 surfacePoint;",
      "void main() {",
      "  surfacePoint = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(surfacePoint, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform sampler2D picture;",
      "uniform float time;",
      "uniform float amount;",
      "uniform float cloudiness;",
      "varying vec3 surfacePoint;",
      "float mirrorHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "float mirrorNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 blend = fract(point);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(mirrorHash(cell), mirrorHash(cell + vec2(1.0, 0.0)), blend.x), mix(mirrorHash(cell + vec2(0.0, 1.0)), mirrorHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
      "}",
      "void main() {",
      "  float away = max(cameraPosition.z - surfacePoint.z, 0.5);",
      "  float across = (surfacePoint.x - cameraPosition.x) / away;",
      "  float up = (cameraPosition.y - surfacePoint.y) / away;",
      "  // Long flat ripples, closer together on the screen the further off.",
      "  vec2 swell = vec2(across * 7.0, log(away) * 17.0 + time * 0.22);",
      "  float slow = mirrorNoise(swell) - 0.5;",
      "  float quick = mirrorNoise(swell * vec2(3.1, 2.7) + vec2(9.0, -time * 0.5)) - 0.5;",
      "  float tiny = mirrorNoise(swell * vec2(9.0, 6.1) + vec2(3.0, time * 0.9)) - 0.5;",
      "  float reach = 0.25 + up * 3.2;",
      "  across += (slow * 0.022 + quick * 0.03 + tiny * 0.026) * reach;",
      "  float shownUp = up + (slow * 0.03 + quick * 0.03 + tiny * 0.02) * reach;",
      "  // The picture was painted from x 0. From another place along the shore",
      "  // the near boulders at both sides move further across than the middle.",
      "  float depth = mix(39.0, 25.5, smoothstep(0.42, 0.62, abs(across + cameraPosition.x / 30.0)));",
      "  float painted = across + cameraPosition.x / depth;",
      "  vec4 seen = texture2D(picture, vec2(painted / " + (MIRROR_WIDTH * 2).toFixed(2) + " + 0.5, shownUp / " + MIRROR_HEIGHT.toFixed(2) + "), 1.0 + up * 5.0);",
      "  // Glints of sky break it up, more of them close to.",
      "  float glint = smoothstep(0.14, 0.46, quick * 0.75 + tiny * 0.45 + slow * 0.4);",
      "  float cover = smoothstep(0.06, 0.7, seen.a) * smoothstep(" + MIRROR_WIDTH.toFixed(2) + ", " + (MIRROR_WIDTH - 0.08).toFixed(2) + ", abs(painted)) * (1.0 - glint * (0.08 + up * 1.1));",
      "  cover *= mix(0.97, 0.76, smoothstep(0.12, 0.36, up)) * smoothstep(0.5, 0.4, up) * amount;",
      "  // Everywhere else the still water shows broken bits of sky: short pale",
      "  // and dark dashes in drifting patches, with calm water between.",
      "  float patches = smoothstep(0.42, 0.7, mirrorNoise(surfacePoint.xz * vec2(0.21, 0.36) + vec2(time * 0.012, 3.0)));",
      "  float dash = mirrorNoise(vec2(across * 34.0 + slow * 5.0, log(away) * 58.0 + slow * 7.0 - time * 0.3)) * 0.6 + mirrorNoise(vec2(across * 90.0, log(away) * 120.0 + time * 0.5)) * 0.4;",
      "  float pale = smoothstep(0.6, 0.8, dash) * patches;",
      "  float dark = smoothstep(0.42, 0.24, dash) * patches;",
      "  vec3 broken = mix(vec3(0.02, 0.021, 0.045), vec3(0.3, 0.27, 0.37), step(dark, pale));",
      "  float brokenCover = max(pale * 0.4, dark * 0.4) * smoothstep(0.5, 0.36, up) * amount;",
      "  vec3 colour = mix(broken, seen.rgb / max(seen.a, 0.2) * 0.85, cover / max(cover + brokenCover * (1.0 - cover), 0.001));",
      "  // Under cloud it is all dimmer and greyer.",
      "  colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.5, 0.2))) * vec3(0.55, 0.5, 0.56), cloudiness * 0.85);",
      "  gl_FragColor = vec4(colour, cover + brokenCover * (1.0 - cover));",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
  });
  freeWith(material, [picture]);
  const mirror = new THREE.Mesh(geometry, material);
  mirror.renderOrder = 1;
  group.add(mirror);
  return uniforms;
}

// How strongly the band of sunlight shows under a clear sky.
const STRIP_OPACITY = 0.75;

// The band of rosy sunlight lying across the pool, from the end of the sunlit
// spit to the right-hand bank: soft at its edges, worn thin here and there.
function addSunStrip(THREE, context) {
  const geometry = new THREE.PlaneGeometry(1, 1, 64, 6);
  const position = geometry.getAttribute("position");
  const colours = new Float32Array(position.count * 4);
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getX(index) + 0.5;
    const across = position.getY(index) * 2;
    const x = -9 + along * 26;
    const middle = -14.6 - 3.4 * along + (fractalNoise(x * 0.3 + 4, 3, 613, 3) - 0.5) * 1.1;
    position.setXYZ(index, x, across * (1.15 + along * 0.4), middle);
    const worn = fractalNoise(x * 0.7 + 20, across * 2 + 20, 611, 3);
    colours[index * 4] = 1;
    colours[index * 4 + 1] = 1;
    colours[index * 4 + 2] = 1;
    colours[index * 4 + 3] = Math.pow(Math.max(0, 1 - across * across), 1.4) * (0.55 + 0.45 * smoothStep(0.36, 0.6, worn)) * smoothStep(0, 0.12, along) * smoothStep(1, 0.8, along);
  }
  // Laid down flat: what was up is now away from the player.
  for (let index = 0; index < position.count; index += 1) {
    position.setXYZ(index, position.getX(index), 0, position.getZ(index) - position.getY(index));
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
  const material = new THREE.MeshBasicMaterial({ color: "#a47972", transparent: true, opacity: STRIP_OPACITY, depthWrite: false, vertexColors: true });
  const strip = new THREE.Mesh(geometry, material);
  strip.position.set(0, WATER_LEVEL + 0.03, 0);
  strip.renderOrder = 1.2;
  context.group.add(strip);
  return material;
}

// Small dark motes drifting up out of the bay, turning as they go: one set
// of points moved in the vertex shader. They only come with the storms. Returns
// its uniforms, `time` and `amount` (0 to 1).
function addMotes(THREE, context) {
  const { group, random, quality } = context;
  const count = countFor(quality, 80, 54, 34);
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const depth = 7 + random() * 34;
    positions[index * 3] = (random() * 2 - 1) * depth * 1.1;
    positions[index * 3 + 1] = random() * 16;
    positions[index * 3 + 2] = -depth;
    phases[index] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("phase", new THREE.BufferAttribute(phases, 1));
  const uniforms = { time: { value: 0 }, amount: { value: 0 }, pixelsPerDot: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute float phase;",
      "uniform float time;",
      "uniform float pixelsPerDot;",
      "varying float turn;",
      "varying float strength;",
      "void main() {",
      "  vec3 point = position;",
      "  float height = mod(point.y + time * (0.16 + 0.22 * phase), 16.0);",
      "  point.y = height;",
      "  point.x += sin(time * 0.3 + phase * 40.0) * 0.7;",
      "  turn = phase * 6.28 + time * (phase - 0.5) * 1.6;",
      "  strength = smoothstep(0.0, 1.5, height) * (1.0 - smoothstep(12.0, 16.0, height));",
      "  vec4 viewPoint = modelViewMatrix * vec4(point, 1.0);",
      "  gl_Position = projectionMatrix * viewPoint;",
      "  gl_PointSize = clamp((60.0 + 70.0 * phase) / -viewPoint.z, 2.0, 12.0) * pixelsPerDot;",
      "}",
    ].join("\n"),
    fragmentShader: [
      "uniform float amount;",
      "varying float turn;",
      "varying float strength;",
      "void main() {",
      "  vec2 spot = gl_PointCoord - 0.5;",
      "  spot = vec2(spot.x * cos(turn) - spot.y * sin(turn), spot.x * sin(turn) + spot.y * cos(turn));",
      "  float shape = length(spot * vec2(3.4, 1.0));",
      "  gl_FragColor = vec4(0.07, 0.03, 0.05, (1.0 - smoothstep(0.32, 0.5, shape)) * strength * 0.85 * amount);",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
  });
  const motes = new THREE.Points(geometry, material);
  motes.renderOrder = 6;
  motes.frustumCulled = false;
  // The specks are sized in pixels, so on a sharper screen, or in a saved picture, they
  // need more of them to look as big.
  motes.onBeforeRender = function matchPixels(renderer) {
    uniforms.pixelsPerDot.value = Math.max(1, renderer.getPixelRatio());
  };
  group.add(motes);
  return { uniforms, motes };
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the whole bay (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, sky, quality } = context;
  // The mist's height, and its colour: the haze the sky works out for the
  // weather, a little brighter, so it seems to glow and dulls with the sky.
  const mist = { top: { value: 3.5 }, colour: { value: new THREE.Color() } };
  const day = { sun: { value: 1 }, light: { value: 1 }, cloudiness: { value: 0 } };
  const white = new THREE.Color("#e6eaff");
  // Takes the mist's colour from the sky's haze.
  function tintMist(cloudiness) {
    mist.colour.value.copy(sky.uniforms.hazeColour.value).lerp(white, 0.45 * (1 - 0.8 * cloudiness));
  }
  tintMist(0);
  paintSky(THREE, context);
  finishGround(context);
  sinkGround(context, mist);
  const leafMap = paintLeafSpray(THREE, LEAF_COLOURS, 71, countFor(quality, 256, 256, 128));
  const mudMap = paintMudTexture(THREE, countFor(quality, 1024, 512, 256));
  const grass = addHeroes(THREE, context, mist, leafMap);
  addFarThings(THREE, context, mist, leafMap);
  const shell = addShellFragment(THREE, context);
  const banks = addMistBanks(THREE, context, mist);
  addMud(THREE, context, mist, day, mudMap);
  const bank = addNearBank(THREE, context, day);
  const mirror = addMirror(THREE, context);
  const strip = addSunStrip(THREE, context);
  const air = addMotes(THREE, context);

  // A landed fish lies on the mud, not on the shared ground under it.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    const ground = context.terrain.heightAt(x, z);
    return bankTop(ground, bankMud(x, z, ground));
  };
  // Whether torn mud stands out of the water at a point.
  extras.isDryAt = function isDryAt(x, z) {
    for (const patch of MUD_PATCHES) {
      if (x > patch.left && x < patch.right && z < patch.near && z > patch.far && mudHeight(patch, x, z) > WATER_LEVEL - 0.02) {
        return true;
      }
    }
    return false;
  };
  // Drifts the mist banks, ripples the mirrored boulders and lifts the motes.
  extras.animate = function animate(clock) {
    air.uniforms.time.value = clock;
    mirror.time.value = clock;
    bank.time.value = clock;
    for (const layer of banks) {
      layer.map.offset.x = clock * 0.006 * layer.speed;
    }
  };
  // Wet weather lets the mist climb the boulders, breaks up what the water
  // mirrors and takes the sun off it; a storm brings the dark motes.
  extras.setWeather = function setWeather(weather) {
    mist.top.value = 3.5 + 1.6 * weather.cloudiness;
    tintMist(weather.cloudiness);
    day.sun.value = 1 - 0.92 * weather.cloudiness;
    day.light.value = 1 - 0.18 * weather.cloudiness;
    day.cloudiness.value = weather.cloudiness;
    grass.emissiveIntensity = 1 - 0.85 * weather.cloudiness;
    mirror.amount.value = 1 - 0.6 * weather.wetness;
    mirror.cloudiness.value = weather.cloudiness;
    bank.wetness.value = weather.wetness;
    shell.opacity = SHELL_OPACITY * (1 - weather.cloudiness);
    strip.opacity = STRIP_OPACITY * (1 - weather.cloudiness);
    air.uniforms.amount.value = weather.storminess;
    air.motes.visible = weather.storminess > 0.01;
  };
}

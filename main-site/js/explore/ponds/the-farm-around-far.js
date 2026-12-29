// Explore: what lies far off round the Farm: the sky with its loose white
// clouds, the wide lid of cloud over the Shard with the light that breaks in
// under it, the mountains all the way round with the sharp peak over the lake,
// the Shard itself, and the lake out to the horizon with all that mirrored in it.
//
// Bearings are degrees clockwise from the peak, seen from the farmhouse's roof,
// and read off the full circle picture that was taken there.

import { countFor } from "../../fishing/scene-parts.js";
import { joinGeometries } from "../../fishing/scene-plants.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { FOUNTAIN } from "./the-farm-around-garden.js";
import { HOUSE, SUN_WAY, addAir } from "./the-farm-around-look.js";
import { DITCH, DITCH_HALF, DITCH_WATER, LAND_REACH } from "./the-farm-around-land.js";

const DEGREE = Math.PI / 180;
const SEED = 911;

// The tops of the near mountains and of the far ones: [bearing, degrees up].
const NEAR_TOPS = [
  [0, 11.6], [1, 11.2], [2.4, 9.4], [4, 8.6], [6, 6.8], [8.6, 5], [12, 6.6], [15, 7.6], [18, 5.2], [22, 6.6], [27, 8.6], [31, 8.2], [35, 6.6], [39, 8.4], [42, 7.4], [46, 9.6], [50, 11.6], [55, 11.4], [59, 14.2], [63, 12.4], [68, 10.6], [74, 8.4], [84, 7], [94, 9],
  [102, 12.4], [108, 13], [116, 9.6], [126, 11.6], [134, 8.8], [146, 6.4], [160, 5.2], [180, 6], [190, 9.4], [201, 9], [206, 7.6], [211, 9.6], [214, 12.8], [218, 14.4], [223, 12], [226, 9.6], [229, 10.2], [236, 8.6], [246, 7.4], [262, 6.6], [280, 6.4], [294, 7.4], [303, 6],
  [309, 7.4], [318, 6.6], [328, 5.4], [332, 7.6], [337, 8.2], [341, 6.4], [346, 3.6], [350, 3.4], [353, 5.2], [356, 7.6], [357.6, 9.2], [359, 10.2], [360, 11.6],
];
const FAR_TOPS = [
  [0, 5.4], [12, 6.8], [24, 9.2], [30, 8.4], [44, 10], [60, 11.4], [80, 8.6], [100, 10], [130, 8.4], [165, 6.6], [190, 9], [200, 8], [208, 7], [214, 9], [221, 12], [228, 13], [236, 11.4], [250, 8.6], [275, 7.6], [296, 7.6], [304, 9], [309, 7.8], [315, 9.8], [320, 8.6], [326, 7.4], [332, 8.4], [343, 5.6], [350, 7.4], [355, 5.8], [360, 5.4],
];
// The peak stands a little right of due front, where the pond's own does.
const PEAK_SHIFT = 1.2;
const NEAR_AWAY = 980;
const FAR_AWAY = 1330;

// The Shard: its bearing, how far off, and how high.
const SHARD = { bearing: 196.5, away: 1080, foot: 135, height: 185 };

// Reads a line of tops at a bearing.
function topAt(tops, bearing) {
  const turned = (((bearing - PEAK_SHIFT) % 360) + 360) % 360;
  for (let index = 1; index < tops.length; index += 1) {
    if (turned <= tops[index][0]) {
      const share = (turned - tops[index - 1][0]) / (tops[index][0] - tops[index - 1][0]);
      return tops[index - 1][1] + (tops[index][1] - tops[index - 1][1]) * share;
    }
  }
  return tops[tops.length - 1][1];
}

// A place `away` metres from the farmhouse at a bearing: [x, z].
export function placeAt(bearing, away) {
  return [HOUSE.x + Math.sin(bearing * DEGREE) * away, HOUSE.z - Math.cos(bearing * DEGREE) * away];
}

// How high the mountains are at a bearing and a distance.
function mountainHeight(bearing, away) {
  const [pointX, pointZ] = placeAt(bearing, away);
  const near = Math.tan(topAt(NEAR_TOPS, bearing) * DEGREE) * NEAR_AWAY;
  const far = Math.tan(topAt(FAR_TOPS, bearing) * DEGREE) * FAR_AWAY;
  const spurs = fractalNoise(pointX * 0.013 + 40, pointZ * 0.013 + 40, SEED, 4);
  const crags = Math.abs(fractalNoise(pointX * 0.03, pointZ * 0.03, SEED + 9, 3) - 0.5);
  const nearGap = Math.abs(away - NEAR_AWAY + (spurs - 0.5) * 70) / 215;
  const farGap = Math.abs(away - FAR_AWAY) / 230;
  const nearShare = Math.max(0, 1 - nearGap);
  const farShare = Math.max(0, 1 - farGap);
  const nearHeight = near * Math.pow(nearShare, 1.25) * (0.9 + 0.2 * smoothStep(0.05, 0.4, nearGap) * (spurs * 2 - 1)) - crags * 26 * smoothStep(0.02, 0.2, nearGap);
  const farHeight = far * Math.pow(farShare, 1.1) - crags * 40 * smoothStep(0.05, 0.3, farGap);
  const jag = (fractalNoise(pointX * 0.035 + 7, pointZ * 0.035, SEED + 14, 3) - 0.5) * 34;
  if (away > 1500) {
    return -70;
  }
  return Math.max(nearHeight + jag * Math.min(1, nearShare * 2), farHeight + jag * 1.3 * Math.min(1, farShare * 2), -14);
}

// The mountains as one ring.
async function mountainGeometry(THREE, quality, breathe) {
  const columns = countFor(quality, 460, 260, 150);
  const aways = countFor(quality,
    [770, 820, 860, 895, 925, 952, 980, 1010, 1050, 1100, 1160, 1215, 1255, 1290, 1330, 1370, 1450, 1540],
    [770, 840, 890, 932, 980, 1040, 1130, 1220, 1280, 1330, 1400, 1540],
    [770, 880, 980, 1120, 1240, 1330, 1540]);
  const positions = [];
  const colours = [];
  const indices = [];
  for (let row = 0; row < aways.length; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const bearing = (column / columns) * 360;
      const [pointX, pointZ] = placeAt(bearing, aways[row]);
      const height = mountainHeight(bearing, aways[row]);
      positions.push(pointX, height, pointZ);
      const patch = fractalNoise(pointX * 0.02 + 9, pointZ * 0.02, SEED + 3, 3);
      const snow = smoothStep(150, 215, height + 70 * (patch - 0.5)) * smoothStep(24, 40, bearing) * smoothStep(150, 128, bearing);
      const grass = smoothStep(110, 30, height + 60 * (patch - 0.5));
      const light = 0.75 + 0.5 * patch;
      colours.push((0.15 + 0.07 * grass + 0.7 * snow) * light, (0.17 + 0.13 * grass + 0.74 * snow) * light, (0.19 - 0.08 * grass + 0.8 * snow) * light);
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const inner = corner - columns - 1;
        indices.push(inner - 1, inner, corner, inner - 1, corner, corner - 1);
      }
    }
    await breathe();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The Shard: a pale shell torn off a ball, as wide at its foot as it is high,
// round on its left, with its tip over the middle, ribs and dark gaps down its
// right side and a broken edge. Its colours are over 1, so that it shows through
// the haze.
function shardGeometry(THREE, quality) {
  const across = countFor(quality, 36, 26, 14);
  const upward = countFor(quality, 32, 22, 14);
  const [middleX, middleZ] = placeAt(SHARD.bearing, SHARD.away);
  const [towardX, towardZ] = [Math.sin(SHARD.bearing * DEGREE), -Math.cos(SHARD.bearing * DEGREE)];
  const parts = [];
  // Its back lies a little further out, so that it is thick.
  for (const [inset, shade] of [[0, 1], [22, 0.5]]) {
    const positions = [];
    const colours = [];
    const indices = [];
    for (let row = 0; row <= upward; row += 1) {
      const up = row / upward;
      const left = 0.12 - 0.72 * Math.pow(1 - Math.pow(up, 2.1), 0.62) - 0.01;
      const right = 0.13 + 0.42 * Math.pow(1 - up, 1.7) + 0.05 * (fractalNoise(up * 13, 4, SEED + 50, 2) - 0.5) + 0.02;
      for (let column = 0; column <= across; column += 1) {
        const share = column / across;
        const bulge = Math.sqrt(1 - Math.pow(share * 2 - 1, 2) * 0.98);
        const isRibbed = smoothStep(0.5, 0.56, share);
        const rib = Math.sin(share * 40 + up * 2);
        const aside = (left + (right - left) * share) * SHARD.height;
        const out = -(bulge * 0.26 + isRibbed * rib * 0.012) * SHARD.height + inset;
        // Seen from the farm its left is where the bearing is smaller.
        positions.push(middleX + towardX * out - towardZ * aside, SHARD.foot + up * (SHARD.height - inset * 0.3), middleZ + towardZ * out + towardX * aside);
        const gap = isRibbed * smoothStep(0.2, 0.75, -rib) * smoothStep(1, 0.8, up);
        const light = (0.92 + 0.3 * fractalNoise(share * 9 + 2, up * 5 + share * 6, SEED + 61, 3) - 0.24 * isRibbed) * (1 - 0.86 * gap) * shade;
        colours.push(1.5 * light, 1.6 * light, 1.74 * light);
        if (row > 0 && column > 0) {
          const corner = row * (across + 1) + column;
          const below = corner - across - 1;
          indices.push(below - 1, corner, below, below - 1, corner - 1, corner);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    parts.push(geometry);
  }
  return joinGeometries(THREE, parts);
}

// The mountains and the Shard, in one mesh.
export async function makeMountains(THREE, { quality, air, breathe }) {
  const geometry = joinGeometries(THREE, [await mountainGeometry(THREE, quality, breathe), shardGeometry(THREE, quality)]);
  const material = addAir(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), air, "mountains", function addCrags(shader) {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", [
      "vec3 facing = normalize(farmFacing);",
      "float gully = texture2D(noiseMap, vec2(farmPlace.x * 0.0061 + farmPlace.y * 0.003, farmPlace.z * 0.0061 - farmPlace.y * 0.004)).r;",
      "float grain = texture2D(noiseMap, farmPlace.xz * 0.0107 + farmPlace.y * vec2(0.007, 0.011)).b;",
      "diffuseColor.rgb *= (0.5 + 1.0 * gully) * (0.62 + 0.76 * grain) * mix(vec3(0.62, 0.7, 0.74), vec3(1.0), step(1.2, max(vColor.r, vColor.b)));",
      // What is high up, the Shard above all, dulls in the rain.
      "diffuseColor.rgb *= 1.0 - 0.62 * dayHaze * smoothstep(125.0, 160.0, farmPlace.y);",
    ].join("\n"));
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-mountains";
  return mesh;
}

// The tops of the mountains by bearing as a picture one point high, for the
// lake to mirror: red is the near ones, green the far ones, 20 degrees at most.
function makeTopsTexture(THREE) {
  const points = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = points;
  canvas.height = 1;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(points, 1);
  for (let index = 0; index < points; index += 1) {
    const bearing = ((index + 0.5) / points) * 360;
    image.data[index * 4] = (topAt(NEAR_TOPS, bearing) / 20) * 255;
    image.data[index * 4 + 1] = (topAt(FAR_TOPS, bearing) / 20) * 255;
    image.data[index * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// The sky's colour the way you look, as it should show on the screen.
const SKY_CODE = [
  "vec3 skyAt(vec3 way) {",
  "  float up = degrees(asin(clamp(way.y, -1.0, 1.0)));",
  "  float above = max(up, 0.0);",
  "  float bearing = degrees(atan(way.x, -way.z));",
  "  float sunny = max(dot(way, normalize(vec3(" + SUN_WAY.join(", ") + "))), 0.0);",
  "  float side = 0.5 + 0.5 * dot(normalize(way.xz + vec2(0.0001)), vec2(" + SUN_WAY[0].toFixed(3) + ", " + SUN_WAY[2].toFixed(3) + "));",
  "  vec3 middle = mix(vec3(0.55, 0.78, 0.85), vec3(0.68, 0.83, 0.86), smoothstep(0.2, 0.95, side));",
  "  vec3 top = mix(vec3(0.24, 0.53, 0.71), vec3(0.32, 0.59, 0.74), smoothstep(0.25, 1.0, side));",
  "  vec3 colour = mix(middle, top, smoothstep(5.0, 52.0, above));",
  "  colour += vec3(0.4, 0.38, 0.32) * pow(sunny, 40.0) + vec3(1.5, 1.4, 1.2) * pow(sunny, 900.0);",
  // Thin high veils, and loose white clouds on a flat ceiling with blue between.
  "  vec2 ceiling = way.xz / (max(way.y, 0.0) + 0.12);",
  "  vec2 wind = airTime * vec2(0.0011, 0.0006);",
  "  float field = texture2D(noiseMap, ceiling * 0.05 + wind).r;",
  "  float streaks = texture2D(noiseMap, ceiling * vec2(0.07, 0.19) + wind * 2.0 + field * 0.1).r;",
  "  float cells = texture2D(noiseMap, ceiling.yx * vec2(0.27, 0.22) + wind * 2.0).r * 0.7 + texture2D(noiseMap, ceiling * 0.8 - wind).b * 0.3;",
  "  vec3 lightCloud = mix(vec3(0.9, 0.95, 0.96), vec3(0.97, 0.98, 0.96), smoothstep(0.15, 0.95, side));",
  "  vec3 darkCloud = mix(vec3(0.6, 0.73, 0.78), vec3(0.74, 0.82, 0.84), smoothstep(0.15, 0.95, side));",
  "  colour = mix(colour, lightCloud, 0.5 * smoothstep(0.42, 0.78, streaks) * smoothstep(8.0, 26.0, up));",
  "  float puff = smoothstep(0.55, 0.74, cells * 0.72 + field * 0.34);",
  "  colour = mix(colour, mix(darkCloud, lightCloud, smoothstep(0.06, 0.6, 1.0 - puff * 0.55)), puff * 0.8 * smoothstep(12.0, 30.0, up));",
  // Heaped banks low down, lit along their tops.
  "  float along = bearing / 360.0;",
  "  float bank = texture2D(noiseMap, vec2(along * 5.0 + 0.13, 0.31)).r * 17.0 + 1.0;",
  "  vec2 heapPlace = vec2(along * 6.0 + airTime * 0.0002, above * 0.0135);",
  "  float heap = texture2D(noiseMap, heapPlace).r * 0.66 + texture2D(noiseMap, heapPlace * 3.0).b * 0.24 + texture2D(noiseMap, heapPlace * 8.0).b * 0.1;",
  "  float higher = texture2D(noiseMap, heapPlace + vec2(0.006, 0.03)).r * 0.66 + texture2D(noiseMap, heapPlace * 3.0 + vec2(0.01, 0.04)).b * 0.34;",
  "  float body = smoothstep(0.0, 0.2, heap + (bank - above) * 0.045 - 0.44);",
  "  vec3 heaped = mix(mix(colour, darkCloud, 0.6), lightCloud, clamp(0.5 + (heap - higher) * 2.2 + (above - bank) * 0.04, 0.0, 1.0));",
  "  colour = mix(colour, heaped, body * 0.8);",
  // The lid of cloud over the Shard, its light gap below, and dark murk
  // hanging down between.
  "  float across = mod(bearing + 360.0, 360.0) - 207.0;",
  "  vec2 swirlPlace = vec2(across * 0.0085, above * 0.03);",
  "  float swirl = texture2D(noiseMap, swirlPlace + airTime * vec2(0.0004, 0.0)).b * 0.6 + texture2D(noiseMap, swirlPlace * vec2(3.0, 2.2)).b * 0.4;",
  "  vec2 lid = vec2(across / 45.0, (above - 22.0 + across * across * 0.0024) / 10.5);",
  "  float cover = smoothstep(1.12, 0.86, length(lid) + (swirl - 0.5) * 0.42);",
  "  float lidTop = smoothstep(-0.55, 0.75, lid.y + (swirl - 0.5) * 0.9);",
  "  vec3 lidColour = mix(vec3(0.34, 0.54, 0.6), vec3(0.93, 0.95, 0.95), lidTop);",
  "  colour = mix(colour, lidColour, cover * 0.95);",
  "  vec2 murk = vec2((across - 12.0) / 26.0, (above - 14.5) / 6.5);",
  "  colour = mix(colour, vec3(0.25, 0.47, 0.54) * (0.62 + 0.7 * swirl), smoothstep(1.15, 0.55, length(murk) + (swirl - 0.5) * 0.9) * 0.9);",
  "  vec2 gap = vec2((across - 1.0) / 12.0, (above - 9.6) / 3.4);",
  "  float open = smoothstep(1.1, 0.45, length(gap) + (swirl - 0.5) * 0.8);",
  "  colour = mix(colour, vec3(0.72, 0.93, 0.94), open * 0.95);",
  // Down to the haze over the land.
  "  return mix(colour, airAt(way) * 1.06, exp(-above * 0.2) * 0.9);",
  "}",
  "",
].join("\n");

// The sky as a ball round the eye, however far that flies. It is drawn after
// the solid things, at the very back.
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
      "  vec3 way = normalize(skyWay);",
      "  gl_FragColor = vec4(showInWeather(skyAt(way), 0.95), 1.0);",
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
/* The lake                                                             */
/* ------------------------------------------------------------------ */

// A strip of still water along a path, `half` metres to each side.
function ribbonGeometry(THREE, path, half, height) {
  const positions = [];
  const indices = [];
  path.forEach(function addPlace(place, index) {
    const from = path[Math.max(0, index - 1)];
    const to = path[Math.min(path.length - 1, index + 1)];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const sideX = -((to[1] - from[1]) / long) * half;
    const sideZ = ((to[0] - from[0]) / long) * half;
    positions.push(place[0] - sideX, height, place[1] - sideZ, place[0] + sideX, height, place[1] + sideZ);
    if (index > 0) {
      const corner = index * 2;
      indices.push(corner - 2, corner - 1, corner, corner - 1, corner + 1, corner);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  return geometry;
}

// See makeLake(); nearer on the low quality, where the pond's water costs the most.
export function farWater(quality) {
  return countFor(quality, 32, 28, 17);
}

// The lake out to the horizon, and the ditch. Near the eye the lake lets the
// pond's own water through, with its rings and waves; further off, and where that
// water ends, it is this: teal, with the mountains and the sky in it. From farWater()
// metres on nothing of the pond's water shows through any more.
export function makeLake(THREE, { quality, air }) {
  const sheet = new THREE.PlaneGeometry(LAND_REACH * 2, LAND_REACH + 520, 1, 1);
  sheet.rotateX(-Math.PI / 2);
  sheet.translate(0, -0.13, (520 - LAND_REACH) / 2);
  // The water in the garden's basin lies in the same mesh.
  const basin = new THREE.CircleGeometry(FOUNTAIN.radius - 0.17, 32);
  basin.rotateX(-Math.PI / 2);
  basin.translate(FOUNTAIN.x, FOUNTAIN.water, FOUNTAIN.z);
  const geometry = joinGeometries(THREE, [sheet, ribbonGeometry(THREE, DITCH, DITCH_HALF + 1, DITCH_WATER), basin]);
  const uniforms = Object.assign({ topsMap: { value: makeTopsTexture(THREE) } }, air.uniforms);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "varying vec3 lakePlace;",
      "void main() {",
      "  lakePlace = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(lakePlace, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: "varying vec3 lakePlace;\nuniform sampler2D topsMap;\n" + air.code + SKY_CODE + [
      "void main() {",
      "  if (length(lakePlace.xz) > 1440.0) {",
      "    discard;",
      "  }",
      "  vec3 ray = lakePlace - cameraPosition;",
      "  float away = length(ray);",
      "  vec3 look = ray / away;",
      "  vec2 drift = airTime * vec2(0.012, 0.007);",
      // Long low streaks far out and small ripples near.
      "  vec2 broad = texture2D(noiseMap, lakePlace.xz * vec2(0.011, 0.029) + drift).rb - 0.5;",
      "  vec2 small = texture2D(noiseMap, lakePlace.zx * vec2(0.17, 0.083) - drift * 3.0).rb - 0.5;",
      "  float calm = 1.0 / (1.0 + away * 0.012);",
      "  float rough = 0.05 + 0.1 * dayHaze;",
      "  vec3 facing = normalize(vec3((broad.x + small.x * calm) * rough, 1.0, (broad.y + small.y * calm) * rough));",
      "  vec3 back = reflect(look, facing);",
      "  back.y = abs(back.y) + 0.002;",
      "  float up = degrees(asin(clamp(back.y, 0.0, 1.0)));",
      "  float bearing = degrees(atan(back.x, -back.z));",
      "  vec2 tops = texture2D(topsMap, vec2(bearing / 360.0, 0.5)).rg * 20.0;",
      "  vec3 mirrored = skyAt(back) * 0.72;",
      "  vec3 hill = airAt(back);",
      "  mirrored = mix(mirrored, hill * 0.52, smoothstep(0.35, -0.35, up - tops.g));",
      "  mirrored = mix(mirrored, hill * mix(0.5, 0.27, smoothstep(0.0, 6.0, up)), smoothstep(0.35, -0.35, up - tops.r));",
      "  float glance = pow(1.0 - clamp(dot(-look, facing), 0.0, 1.0), 3.2);",
      "  vec3 deep = mix(vec3(0.016, 0.05, 0.058), vec3(0.03, 0.046, 0.034), 0.45);",
      "  vec3 colour = mix(deep, mirrored, 0.1 + 0.86 * glance);",
      // Glints: many cool ones on the river, few and far between on the lake.
      "  float isRiver = step(0.0, lakePlace.y);",
      "  float dashes = texture2D(noiseMap, vec2(lakePlace.x * 0.61, lakePlace.z * 0.83) + drift * 6.0).b * 0.45 + texture2D(noiseMap, lakePlace.zx * vec2(0.17, 0.29) - drift * 4.0).b * 0.55;",
      "  float isBasin = step(length(lakePlace.xz - vec2(" + FOUNTAIN.x.toFixed(1) + ", " + FOUNTAIN.z.toFixed(1) + ")), " + FOUNTAIN.radius.toFixed(1) + ");",
      "  colour = mix(colour, colour * vec3(0.5, 0.52, 0.5), isRiver);",
      "  colour = mix(colour, vec3(0.13, 0.16, 0.07) + colour * 0.5, isBasin);",
      "  colour += vec3(0.3, 0.46, 0.62) * smoothstep(0.58, 0.8, dashes) * mix(0.1 * calm, 0.62, isRiver) * (1.0 - 0.9 * isBasin) * (1.0 - 0.8 * dayHaze);",
      "  vec2 oval = (lakePlace.xz - vec2(0.0, -62.4)) / vec2(178.0, 50.0);",
      "  float beyond = max(smoothstep(0.86, 0.99, length(oval)), step(0.0, lakePlace.y));",
      "  float cover = max(mix(0.12, 1.0, smoothstep(8.0, " + (farWater(quality) + 1).toFixed(1) + ", away)), beyond);",
      "  vec3 shown = showInWeather(colour, 0.5);",
      "  shown = mix(shown, showInWeather(airAt(look), 0.9), clamp(hazeBefore(vec3(lakePlace.x, 30.0, lakePlace.z)) * 1.5, 0.0, 0.97));",
      "  gl_FragColor = vec4(shown, cover);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-lake";
  mesh.renderOrder = -18;
  mesh.userData.quality = quality;
  return mesh;
}

// The shaded underside of it all, for whoever dives under the map: cloud that
// bulges down below the farm.
export function makeUnderside(THREE, air) {
  const positions = [];
  const indices = [];
  const rows = [[0.01, -26], [90, -25], [190, -21], [330, -15], [620, -11], [1100, -20], [1545, -66]];
  const spokes = 48;
  rows.forEach(function addRow(row, number) {
    for (let spoke = 0; spoke <= spokes; spoke += 1) {
      const [pointX, pointZ] = placeAt((spoke / spokes) * 360, row[0]);
      positions.push(pointX, row[1], pointZ);
      if (number > 0 && spoke > 0) {
        const corner = number * (spokes + 1) + spoke;
        const inner = corner - spokes - 1;
        indices.push(inner - 1, corner, inner, inner - 1, corner - 1, corner);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    uniforms: air.uniforms,
    vertexShader: "varying vec3 cloudPlace;\nvoid main() {\n  cloudPlace = (modelMatrix * vec4(position, 1.0)).xyz;\n  gl_Position = projectionMatrix * viewMatrix * vec4(cloudPlace, 1.0);\n}",
    fragmentShader: "varying vec3 cloudPlace;\n" + air.code + [
      "void main() {",
      "  float heaps = texture2D(noiseMap, cloudPlace.xz * 0.0052 + airTime * 0.0008).b * 0.6 + texture2D(noiseMap, cloudPlace.zx * 0.019).b * 0.4;",
      "  gl_FragColor = vec4(showInWeather(airAt(cloudPlace - cameraPosition) * (0.5 + 0.62 * heaps), 0.9), 1.0);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-underside";
  return mesh;
}

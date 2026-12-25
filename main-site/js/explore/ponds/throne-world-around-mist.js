// Explore: the mist of the Miasma. It lies on the swamp in a green layer a few
// metres deep, thick over the water and thin among the crowns, so what stands
// in it fades from its foot up. A handful of soft banks of it drift between the
// trees. Every material of the scenery gets the layer from here.

import { countFor } from "../../fishing/scene-parts.js";

// Shader text: the share of a thing that the layer hides, for a thing at
// `place`. The mist thins out with height, and what counts is all of the mist
// on the way from the eye to the thing.
const LAYER = [
  "float layerNoise(vec2 place) {",
  "  vec2 cell = floor(place);",
  "  vec2 within = fract(place);",
  "  within = within * within * (3.0 - 2.0 * within);",
  "  vec4 corners = fract(sin(vec4(dot(cell, vec2(12.7, 31.1)), dot(cell + vec2(1.0, 0.0), vec2(12.7, 31.1)), dot(cell + vec2(0.0, 1.0), vec2(12.7, 31.1)), dot(cell + vec2(1.0, 1.0), vec2(12.7, 31.1)))) * 437.585);",
  "  return mix(mix(corners.x, corners.y, within.x), mix(corners.z, corners.w, within.x), within.y);",
  "}",
  "float layerShare(vec3 place, float away) {",
  "  const float DEPTH = 3.4;",
  "  float eyeUp = max(cameraPosition.y, 0.0);",
  "  float thingUp = max(place.y, 0.0);",
  "  float rise = thingUp - eyeUp;",
  "  float mean = exp(-0.5 * (eyeUp + thingUp) / DEPTH);",
  "  if (abs(rise) > 0.05) { mean = (exp(-eyeUp / DEPTH) - exp(-thingUp / DEPTH)) * DEPTH / rise; }",
  // It lies in banks, thicker here and thinner there.
  "  float banks = 0.55 + 0.9 * layerNoise(place.xz * 0.045 + vec2(place.y * 0.11, 3.0));",
  "  return 0.86 * (1.0 - exp(-0.043 * banks * mean * max(away - 5.0, 0.0)));",
  "}",
  // The mist glows under the light in the sky and is dimmer the other way.
  "vec3 layerColour(vec3 place, vec3 air) {",
  "  vec2 way = normalize(place.xz - cameraPosition.xz + vec2(0.001));",
  "  float lit = mix(1.12, 1.4, smoothstep(-0.5, 0.9, dot(way, vec2(0.45, -0.89))));",
  "  return air * vec3(0.98, 1.13, 1.02) * lit;",
  "}",
].join("\n");

// Lays the mist over a material, on top of whatever its shader already does.
// `name` tells its shader from others. Returns the material.
export function layMist(material, name) {
  const earlier = material.onBeforeCompile;
  let earlierKey = "plain";
  if (Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey")) {
    earlierKey = material.customProgramCacheKey();
  }
  material.onBeforeCompile = function addLayer(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.vertexShader = "varying vec3 layerPlace;\n" + shader.vertexShader.replace("#include <project_vertex>", [
      "#include <project_vertex>",
      "vec4 layerWorld = vec4(transformed, 1.0);",
      "#ifdef USE_INSTANCING",
      "layerWorld = instanceMatrix * layerWorld;",
      "#endif",
      "layerPlace = (modelMatrix * layerWorld).xyz;",
    ].join("\n"));
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "varying vec3 layerPlace;\n" + LAYER + "\nvoid main() {")
      .replace("#include <dithering_fragment>", [
        "#ifdef USE_FOG",
        "gl_FragColor.rgb = mix(gl_FragColor.rgb, layerColour(layerPlace, fogColor), layerShare(layerPlace, vFogDepth));",
        "#endif",
        "#include <dithering_fragment>",
      ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "miasma-mist-" + name + "-" + earlierKey;
  };
  return material;
}

// One soft, torn bank of mist, white, as a picture.
function paintBank(THREE, random) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const pen = canvas.getContext("2d");
  for (let puff = 0; puff < 90; puff += 1) {
    const across = (random() + random()) / 2;
    const reach = 7 + random() * 15 * (1 - Math.abs(across - 0.5) * 1.6);
    const middleX = 26 + across * 204;
    const middleY = 24 + random() * 18;
    pen.save();
    pen.translate(middleX, middleY);
    pen.scale(2, 1);
    const fill = pen.createRadialGradient(0, 0, 0, 0, 0, Math.min(reach, middleY - 1, 63 - middleY));
    fill.addColorStop(0, "rgba(255, 255, 255, 0.13)");
    fill.addColorStop(1, "rgba(255, 255, 255, 0)");
    pen.fillStyle = fill;
    pen.fillRect(-40, -40, 80, 80);
    pen.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Where the banks lie: x, z, how wide, how high its middle is over the water.
const BANKS = [
  [30, 8, 15, 1.1], [24, 20, 13, 1.2], [-20, -17, 15, 0.9], [22, -24, 22, 0.9], [-4, -44, 26, 1.1], [34, -46, 28, 1.3], [12, -66, 34, 1.8], [56, -58, 34, 2.2],
  [-26, 24, 16, 1.4], [6, 40, 18, 1.8], [34, 38, 15, 1.4], [52, 48, 18, 1.8], [16, 26, 14, 1.1], [-14, 32, 17, 1.6], [58, 24, 20, 1.6], [68, -10, 26, 1.7],
  [46, -26, 24, 1.2], [74, 62, 20, 2], [-44, 44, 22, 1.7], [20, 58, 22, 2], [-8, 62, 24, 2], [84, -40, 30, 2.4], [40, 66, 18, 2], [-58, 14, 24, 1.8],
];

// The drifting banks, each a sheet that turns to the eye, in one mesh. `colour`
// is the fog's own live colour, `time` { value } in seconds.
export function makeMistBanks(THREE, { random, quality, colour, time }) {
  const banks = BANKS.slice(0, countFor(quality, 24, 20, 9));
  const middles = [];
  const corners = [];
  const uvs = [];
  const indices = [];
  for (let index = 0; index < banks.length; index += 1) {
    const [middleX, middleZ, wide, level] = banks[index];
    for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      middles.push(middleX, level, middleZ);
      corners.push(corner[0] * wide * 0.5, corner[1] * wide * 0.085, random() * 0.001 + index * 1.7);
      uvs.push((corner[0] + 1) / 2, (corner[1] + 1) / 2);
    }
    const first = index * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(middles), 3));
  geometry.setAttribute("corner", new THREE.BufferAttribute(new Float32Array(corners), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ map: paintBank(THREE, random), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false });
  material.color = colour;
  material.onBeforeCompile = function faceEye(shader) {
    shader.uniforms.driftTime = time;
    shader.vertexShader = "attribute vec3 corner;\nuniform float driftTime;\nvarying float bankShare;\n" + shader.vertexShader.replace("#include <project_vertex>", [
      "vec3 bankPlace = transformed;",
      "bankPlace.x += sin(driftTime * 0.05 + corner.z) * 2.5;",
      "bankPlace.z += cos(driftTime * 0.04 + corner.z * 1.3) * 2.0;",
      "vec2 toEye = cameraPosition.xz - bankPlace.xz;",
      "float eyeAway = max(length(toEye), 0.01);",
      "vec2 sideways = vec2(toEye.y, -toEye.x) / eyeAway;",
      "bankPlace.xz += sideways * corner.x;",
      "bankPlace.y += corner.y;",
      // None right before the eye, and none for whoever looks down from above.
      "bankShare = smoothstep(6.0, 20.0, eyeAway) * (1.0 - smoothstep(7.0, 18.0, cameraPosition.y)) * (0.75 + 0.25 * sin(driftTime * 0.11 + corner.z * 2.1));",
      "vec4 mvPosition = viewMatrix * vec4(bankPlace, 1.0);",
      "gl_Position = projectionMatrix * mvPosition;",
    ].join("\n"));
    shader.fragmentShader = "varying float bankShare;\n" + shader.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = diffuse * vec3(1.1, 1.36, 1.14);\ndiffuseColor.a *= bankShare;");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "miasma-mist-banks";
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-mist-banks";
  mesh.frustumCulled = false;
  mesh.renderOrder = 1.6;
  return mesh;
}

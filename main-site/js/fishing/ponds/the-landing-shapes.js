// Fishing: small helpers for the solid things at the Landing (see ponds/the-landing.js):
// loose leaves, sheets with a picture on them, and what the water shows of such things.
// Colours are written as they should look on the screen (see scene-paintings.js).

import { shownCode } from "../scene-paintings.js";
import { WATER_LEVEL } from "../scene-terrain.js";

// A colour ([red, green, blue], 0 to 255 as on the screen) as three.js wants the corners of
// a shape coloured.
export function linearOf(colour) {
  return colour.map((part) => {
    return Math.pow(part / 255, 2.2);
  });
}

// A shape that is built up from loose triangles: `positions` and `colours` take three numbers
// a corner, and `sways` how much the wind moves it, if that is used.
export function shapeOf() {
  const positions = [];
  const colours = [];
  const sways = [];
  return {
    positions,
    colours,
    sways,
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
      if (sways.length > 0) {
        const places = new Float32Array(sways.length * 2);
        for (let index = 0; index < sways.length; index += 1) {
          places[index * 2 + 1] = sways[index];
        }
        geometry.setAttribute("uv", new THREE.BufferAttribute(places, 2));
      }
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

// Adds a leaf to a shape: two triangles that meet at its rib. `way` is about where it points,
// `low` and `high` its colours at the stalk and at the tip.
export function pushLeaf(shape, random, place, long, way, low, high) {
  const turn = [way[0] + (random() - 0.5) * 0.9, way[1] + (random() - 0.5) * 0.9, way[2] + (random() - 0.5) * 0.7];
  const size = long / Math.max(0.3, Math.hypot(turn[0], turn[1], turn[2]));
  const tip = [place[0] + turn[0] * size, place[1] + turn[1] * size, place[2] + turn[2] * size];
  const middle = [place[0] + turn[0] * size * 0.38, place[1] + turn[1] * size * 0.38, place[2] + turn[2] * size * 0.38];
  // Across the leaf, about level and facing the player.
  const wide = long * (0.24 + random() * 0.13);
  const flat = Math.max(0.2, Math.hypot(turn[0], turn[1]));
  const aside = [(-turn[1] / flat) * wide, (turn[0] / flat) * wide, (random() - 0.5) * wide];
  const left = [middle[0] + aside[0], middle[1] + aside[1], middle[2] + aside[2]];
  const right = [middle[0] - aside[0], middle[1] - aside[1], middle[2] - aside[2]];
  const dark = linearOf(low);
  const light = linearOf(high);
  const half = [0, 1, 2].map((part) => {
    return (dark[part] + light[part]) * 0.5;
  });
  // One half of a leaf always catches less light.
  const shade = half.map((part) => {
    return part * 0.7;
  });
  shape.positions.push(...place, ...left, ...tip, ...place, ...tip, ...right);
  shape.colours.push(...dark, ...half, ...light, ...dark, ...light, ...shade);
}

// A sheet through a grid of places: `placeAt(along, over)` gives [x, y, z] for shares of 0 to
// 1, `pictureAt(along, over)` the place on its picture ([u, v]) and `lightAt(along, over)`
// its light ([red, green, blue], 1 for the picture's own colours).
export function sheetGeometry(THREE, columns, rows, placeAt, pictureAt, lightAt) {
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const along = column / columns;
      const over = row / rows;
      positions.push(...placeAt(along, over));
      places.push(...pictureAt(along, over));
      colours.push(...lightAt(along, over));
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const under = corner - columns - 1;
        indices.push(under - 1, under, corner, under - 1, corner, corner - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Shows a shape with a picture on it upside down in the water under it, broken by ripples,
// darker, and fainter the higher the thing stands: scene-mirror.js's addReflected() for
// shapes that have a texture, `map`. `tint` is what its colours are multiplied by. Faces that
// look up, which no one sees from below, are left out unless the shape is a bank (`isBank`),
// whose far edge fades out instead. `strength` is how much it hides of what lies behind.
export function addPicturedReflection(THREE, context, day, geometry, map, tint, time, isBank, strength = 0.9) {
  let coverLine = "  cover *= 1.0 - smoothstep(0.66, 0.86, facing);";
  if (isBank === true) {
    coverLine = "  cover *= 1.0 - smoothstep(0.55, 0.96, spot.y + (level - 0.5) * 0.3);";
  }
  const uniforms = Object.assign({ time, picture: { value: map } }, day);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [
      "attribute vec3 color;",
      "uniform float time;",
      "varying vec3 seen;",
      "varying vec2 spot;",
      "varying float below;",
      "varying float facing;",
      "varying vec2 water;",
      "void main() {",
      "  facing = abs(normal.y);",
      "  vec3 place = (modelMatrix * vec4(position, 1.0)).xyz;",
      "  float surface = " + (WATER_LEVEL + 0.034).toFixed(3) + ";",
      "  vec3 under = vec3(place.x, min(2.0 * surface - place.y, surface), place.z);",
      "  below = surface - under.y;",
      "  // Laid on the water, where the way from the eye to its mirrored place meets it.",
      "  vec3 laid = cameraPosition + (under - cameraPosition) * (cameraPosition.y - surface) / (cameraPosition.y - under.y);",
      "  laid.x += sin(laid.z * 2.3 + time * 1.3) * 0.014 * min(below * 2.0, 1.0);",
      "  water = laid.xz;",
      "  seen = color;",
      "  spot = uv;",
      "  gl_Position = projectionMatrix * viewMatrix * vec4(laid, 1.0);",
      "}",
    ].join("\n"),
    fragmentShader: shownCode(context.settings) + [
      "uniform sampler2D picture;",
      "varying vec3 seen;",
      "varying vec2 spot;",
      "varying float below;",
      "varying float facing;",
      "varying vec2 water;",
      "uniform float time;",
      "float levelHash(vec2 point) {",
      "  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);",
      "}",
      "float levelNoise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 share = fract(point);",
      "  share = share * share * (3.0 - 2.0 * share);",
      "  return mix(mix(levelHash(cell), levelHash(cell + vec2(1.0, 0.0)), share.x), mix(levelHash(cell + vec2(0.0, 1.0)), levelHash(cell + vec2(1.0, 1.0)), share.x), share.y);",
      "}",
      "void main() {",
      "  // Short level ripples break it up, the more the further it is from its foot.",
      "  float level = levelNoise(vec2(water.x * 2.6 + time * 0.2, water.y * 8.0 - time * 0.9)) * 0.65 + levelNoise(vec2(water.x * 6.0, water.y * 19.0 + time)) * 0.35;",
      "  float cover = min(1.0, " + strength.toFixed(2) + " - 0.3 * min(below * 0.36, 1.0));",
      "  cover *= 1.0 - 0.55 * smoothstep(0.5, 0.72, level) * smoothstep(0.0, 1.1, below);",
      coverLine,
      "  vec3 shown = texture2D(picture, spot, 0.6 + min(below, 3.0)).rgb * seen * vec3(" + tint[0].toFixed(3) + ", " + tint[1].toFixed(3) + ", " + tint[2].toFixed(3) + ");",
      "  gl_FragColor = vec4(showInWeather(shown, 0.2), cover);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}",
    ].join("\n"),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const reflected = new THREE.Mesh(geometry, material);
  // It is laid elsewhere than its corners say.
  reflected.frustumCulled = false;
  reflected.renderOrder = 0.95;
  context.group.add(reflected);
}

// Lets the wind move a material's shape: each corner goes as far as its second texture
// place says (see shapeOf()). Returns its uniforms, `time` and `wind` (0 to 1).
export function swayInWind(material, time, reach) {
  const uniforms = { time, wind: { value: 0 } };
  const earlier = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey();
  material.onBeforeCompile = function addWind(shader) {
    earlier.call(material, shader);
    shader.uniforms.windTime = uniforms.time;
    shader.uniforms.windShare = uniforms.wind;
    shader.vertexShader = "uniform float windTime;\nuniform float windShare;\n" + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "float swing = position.x * 2.3 + position.z * 1.1;",
      "float gust = mix(sin(windTime * 1.7 + swing), sin(windTime * 3.3 + swing), windShare) + 0.5 * sin(windTime * 3.9 - position.x * 3.7);",
      "transformed.x += gust * uv.y * " + reach.toFixed(3) + " * (0.6 + 1.6 * windShare);",
      "transformed.z += gust * uv.y * " + (reach * 0.8).toFixed(3) + " * (0.6 + 1.6 * windShare);",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return earlierKey + "-in-the-wind-" + reach.toFixed(3);
  };
  return uniforms;
}

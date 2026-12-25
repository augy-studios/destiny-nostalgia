// Explore: what grows on the Forgotten Shore (see forgotten-shore-around.js): low
// bushes of needles, thin yellow-green shrubs, tufts of dry grass, and the slight
// trees up on the cliffs and round the hill of the dish.

import { countFor, shadeColour } from "../../fishing/scene-parts.js";
import { addSway, joinGeometries, makeCrossedQuads } from "../../fishing/scene-plants.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { placeInSectors } from "./around-kit.js";
import { AIR_GLSL, SHADE_GLSL } from "./forgotten-shore-around-look.js";
import { DISH, WATER } from "./forgotten-shore-around-plan.js";
import { makePlantPicture } from "./forgotten-shore-around-paint.js";

const FULL_TURN = Math.PI * 2;
const SEED = 5521;

// Bushes the pictures show: [x, z, size]. By the rocks on the right of the start,
// on the ledges, by the foot of the hull (ref 01 and 13).
const KNOWN_BUSHES = [
  [7.6, -7.2, 1.3], [9, -6, 1.7], [12.4, -9.4, 1.8], [14.6, -7.6, 1.5], [11.6, -5, 1.2], [6.2, -9.4, 0.9], [16.2, -5.6, 1.9], [18, -11.4, 1.6], [15.4, -12.6, 1.4], [20, -14, 1.5], [8.8, -13, 1],
  [22, -41, 1.1], [18.4, -44, 0.9], [38, -42, 1.3], [40, -45, 1], [-16, -72, 1.4], [-21, -86, 1.5], [-25, -99, 1.8], [-22, -101, 2], [-20, -108, 1.6], [-26.5, -94, 1.3], [-11, -90, 1.2],
];

// Keeps a flat card to one quarter of the picture: column and row 0 or 1, with
// row 1 at the top.
function useQuarter(geometry, column, row) {
  const places = geometry.getAttribute("uv");
  for (let index = 0; index < places.count; index += 1) {
    places.setXY(index, (places.getX(index) * 0.96 + 0.02 + column) / 2, (places.getY(index) * 0.96 + 0.02 * (1 - row) + row) / 2);
  }
  return geometry;
}

// Between green and the colour of straw, so that no two tufts are alike.
function dryColour(THREE, light, straw) {
  return new THREE.Color(light * (1 + 0.34 * straw), light * (0.95 + 0.06 * straw), light * (0.86 - 0.08 * straw));
}

// The one material of all plants. They are lit alike from both sides, stand in
// the same shade and air as the land, and keep their colour and thickness from
// far off, where the smaller copies of the picture would eat them away.
function makePlantMaterial(THREE, picture, sway, shadeMap, amount, name) {
  let material = new THREE.MeshLambertMaterial({ map: picture, side: THREE.DoubleSide, vertexColors: true });
  if (amount > 0) {
    material = addSway(material, sway, amount, "forgotten-" + name);
  }
  const own = material.onBeforeCompile;
  material.onBeforeCompile = function soften(shader, renderer) {
    own.call(material, shader, renderer);
    shader.uniforms.shadeMap = shadeMap;
    shader.vertexShader = "varying vec3 plantWorld;\n" + shader.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>\n#ifdef USE_INSTANCING\n  plantWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\n  plantWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif");
    shader.fragmentShader = "varying vec3 plantWorld;\n" + SHADE_GLSL + "\n" + AIR_GLSL + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", [
        "vec4 leaf = texture2D(map, vMapUv);",
        "leaf.rgb /= max(leaf.a, 0.12);",
        "vec2 dots = fwidth(vMapUv) * vec2(textureSize(map, 0));",
        "float small = max(0.0, log2(max(dots.x, dots.y)));",
        "if (leaf.a * (1.0 + 0.42 * small) < 0.42) { discard; }",
        "diffuseColor.rgb *= leaf.rgb;",
        "vec2 sunny = sunAt(plantWorld + vec3(0.0, 0.5, 0.0));",
      ].join("\n"))
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      .replace("#include <lights_fragment_end>", "reflectedLight.directDiffuse *= sunny.x;\nreflectedLight.indirectDiffuse *= sunny.y;\n#include <lights_fragment_end>")
      .replace("#include <fog_fragment>", "#ifdef USE_FOG\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, airTone(fogColor, vFogDepth), min(0.9, airOver(plantWorld, vFogDepth, fogDensity)));\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.04, rimOver(plantWorld));\n#endif");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-forgotten-shore-plants-" + name;
  };
  return material;
}

// Adds a flat card of leaves at a place, turned any way and lit as if it were a
// part of something round.
function addCard(THREE, cards, random, middle, size, outward, light, column) {
  const card = useQuarter(new THREE.PlaneGeometry(size, size), column, 1);
  card.rotateX((random() - 0.5) * 1.5);
  card.rotateY(random() * FULL_TURN);
  card.translate(middle[0], middle[1], middle[2]);
  const normals = card.getAttribute("normal");
  const colours = new Float32Array(12);
  for (let corner = 0; corner < 4; corner += 1) {
    normals.setXYZ(corner, outward[0], outward[1], outward[2]);
    colours.fill(light, corner * 3, corner * 3 + 3);
  }
  card.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  cards.push(card);
}

// A bush 1 m across. `column` picks the leaves: 0 needles, 1 small leaves.
function makeBush(THREE, random, count, column, tall) {
  const cards = [];
  for (let index = 0; index < count; index += 1) {
    const angle = index * 2.4 + random();
    const reach = Math.sqrt((index + 0.5) / count) * 0.5;
    const height = (0.26 + (0.5 - reach) * 0.66 + random() * 0.16) * tall;
    addCard(THREE, cards, random, [Math.cos(angle) * reach, height, Math.sin(angle) * reach], 0.6 + random() * 0.3, [Math.cos(angle) * 0.5, 0.85, Math.sin(angle) * 0.5], 0.6 + 0.7 * height / tall * (0.7 + random() * 0.6), column);
  }
  return joinGeometries(THREE, cards);
}

// A slight tree 1 m tall: crossed cards of a whole crown with loose leaves round
// it, on a thin stem.
function makeTree(THREE, random, count) {
  const parts = [useQuarter(makeCrossedQuads(THREE, 0.8, 1), 1, 0)];
  const turned = useQuarter(makeCrossedQuads(THREE, 0.8, 0.96), 1, 0);
  turned.rotateY(0.8);
  parts.push(turned);
  for (let index = 0; index < count; index += 1) {
    const angle = random() * FULL_TURN;
    const share = random();
    const reach = 0.3 * Math.sin(Math.PI * (0.2 + 0.6 * share));
    addCard(THREE, parts, random, [Math.cos(angle) * reach, 0.36 + 0.54 * share, Math.sin(angle) * reach], 0.24 + random() * 0.12, [Math.cos(angle) * 0.6, 0.75, Math.sin(angle) * 0.6], 0.7 + 0.4 * share, 1);
  }
  return joinGeometries(THREE, parts);
}

// Puts down everything that grows. `parts`: { group, random, quality, ground,
// sway, shadeMap, isFree(x, z, room), breathe }.
export async function addPlants(THREE, parts) {
  const { group, random, quality, ground, sway, shadeMap, isFree, breathe } = parts;
  const picture = makePlantPicture(THREE, quality);
  await breathe();

  // Where grass grows thick: a number from 0 to 1.
  function driftAt(pointX, pointZ) {
    return fractalNoise(pointX * 0.075 + 30, pointZ * 0.075 + 60, SEED, 3);
  }

  const bushes = [];
  const shrubs = [];
  for (const place of KNOWN_BUSHES) {
    const size = place[2];
    bushes.push({ x: place[0], y: ground.heightAt(place[0], place[1]) - 0.08 * size, z: place[1], sx: size * 1.3, sy: size * 0.62, sz: size * 1.3, rotation: place[0] * 2.3, colour: dryColour(THREE, 1.75, 0.4) });
  }
  const wanted = countFor(quality, 480, 270, 60);
  for (let attempt = 0; attempt < wanted * 9 && bushes.length + shrubs.length < wanted; attempt += 1) {
    let pointX = -34 + random() * 166;
    let pointZ = -218 + random() * 262;
    if (attempt % 5 === 0) {
      pointX = -360 + random() * 500;
      pointZ = -40 + random() * 330;
    }
    const height = ground.heightAt(pointX, pointZ);
    if (height < 1.3 || driftAt(pointX, pointZ) < 0.53 || Math.hypot(pointX, pointZ) < 4 || !isFree(pointX, pointZ, 0.5)) {
      continue;
    }
    const size = 0.6 + random() * random() * 1.7;
    const entry = { x: pointX, y: height - 0.1 * size, z: pointZ, sx: size * (1 + random() * 0.5), sy: size * (0.42 + random() * 0.26), sz: size * (1 + random() * 0.5), rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.2, colour: dryColour(THREE, 1.45 + random() * 0.6, random()) };
    if (random() < 0.6) {
      bushes.push(entry);
    } else {
      entry.sy *= 1.1;
      entry.colour = dryColour(THREE, 1 + random() * 0.35, random() * 0.7);
      shrubs.push(entry);
    }
  }
  const sectors = countFor(quality, 3, 2, 1);
  const middle = [30, -70];
  const leaves = makePlantMaterial(THREE, picture, sway, shadeMap, 0.03, "leaves");
  for (const mesh of placeInSectors(THREE, group, makeBush(THREE, random, countFor(quality, 22, 14, 7), 0, 1), leaves, bushes, sectors, middle)) {
    mesh.name = "around-bushes";
  }
  await breathe();
  for (const mesh of placeInSectors(THREE, group, makeBush(THREE, random, countFor(quality, 18, 11, 6), 1, 1.2), leaves, shrubs, 1, middle)) {
    mesh.name = "around-bushes";
  }
  await breathe();

  // Dry grass, thick in the same drifts and thin between them.
  const tufts = [];
  const blades = countFor(quality, 7600, 4200, 520);
  for (let attempt = 0; attempt < blades * 8 && tufts.length < blades; attempt += 1) {
    let pointX = -34 + random() * 166;
    let pointZ = -218 + random() * 250;
    if (attempt % 3 === 0) {
      // More of it round the place where one starts.
      const angle = random() * FULL_TURN;
      const out = 3 + random() * 34;
      pointX = 14 + Math.cos(angle) * out;
      pointZ = -14 + Math.sin(angle) * out;
    }
    if (attempt % 11 === 0) {
      pointX = -170 + random() * 150;
      pointZ = -52 + random() * 60;
    }
    const height = ground.heightAt(pointX, pointZ);
    const drift = driftAt(pointX, pointZ) * 0.7 + 0.3 * fractalNoise(pointX * 0.3 + 5, pointZ * 0.3 + 9, SEED + 4, 2);
    if (height < WATER + 1.1 || drift < 0.55 + 0.16 * random() || !isFree(pointX, pointZ, -0.4)) {
      continue;
    }
    const size = 0.22 + random() * 0.32 + (drift - 0.55) * 1.3;
    tufts.push({ x: pointX, y: height - 0.04, z: pointZ, sx: size * 1.2, sy: size, sz: size * 1.2, rotation: random() * FULL_TURN, colour: dryColour(THREE, 0.74 + random() * 0.4, random()) });
  }
  const tuft = useQuarter(makeCrossedQuads(THREE, 0.95, 0.66), 0, 0);
  for (const mesh of placeInSectors(THREE, group, tuft, makePlantMaterial(THREE, picture, sway, shadeMap, 0.09, "grass"), tufts, sectors, middle)) {
    mesh.name = "around-grass";
  }
  await breathe();

  // Trees: on the cliffs behind the beach, all up the hill of the dish, and in
  // dark lines over the bay.
  const trees = [];
  const many = countFor(quality, 620, 340, 130);
  for (let attempt = 0; attempt < many * 9 && trees.length < many; attempt += 1) {
    let pointX = -180 + random() * 440;
    let pointZ = -190 + random() * 330;
    let least = 7;
    let tall = 2.6 + random() * 3;
    if (attempt % 5 < 2) {
      const angle = random() * FULL_TURN;
      const out = 30 + random() * 150;
      pointX = DISH[0] + Math.cos(angle) * out;
      pointZ = DISH[1] + Math.sin(angle) * out;
      tall = 2.8 + random() * 3.4;
    } else if (attempt % 5 === 4) {
      pointX = -1500 + random() * 1300;
      pointZ = -640 + random() * 900;
      least = 2;
      tall = 5 + random() * 5;
    }
    const height = ground.heightAt(pointX, pointZ);
    const clump = fractalNoise(pointX * 0.03 + 70, pointZ * 0.03 + 20, SEED + 6, 3);
    if (height < least || clump < 0.5 || !isFree(pointX, pointZ, 2)) {
      continue;
    }
    trees.push({ x: pointX, y: height - 0.3, z: pointZ, sx: tall * (0.8 + random() * 0.4), sy: tall, sz: tall * (0.8 + random() * 0.4), rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.12, colour: shadeColour(THREE, 1.05 + random() * 0.5) });
  }
  for (const mesh of placeInSectors(THREE, group, makeTree(THREE, random, countFor(quality, 8, 5, 0)), makePlantMaterial(THREE, picture, sway, shadeMap, 0.006, "trees"), trees, 1, middle)) {
    mesh.name = "around-trees";
  }
}

// Explore: what grows round the Mothyards (see mothyards-around.js): thin
// birches in small groups, broad bushes of yellow-green needles, dry grass, and
// the groves far out on the plain.

import { countFor, shadeColour } from "../../fishing/scene-parts.js";
import { joinGeometries, makeCardMaterial, makeCrossedQuads, makeGrassMaterial, placeMany, shadeByHeight, taperedTube } from "../../fishing/scene-plants.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { placeInSectors } from "./around-kit.js";
import { makeGrassPicture, makeGrovePicture, makeLeafPicture } from "./mothyards-around-look.js";

const FULL_TURN = Math.PI * 2;
const SEED = 1204;
const BIRCH_LEAVES = { colours: ["#555634", "#69673c", "#424626", "#7a7146", "#343820"], twigs: 40, leaf: 0.013, twig: "#4b4438", isNeedle: false };
const NEEDLES = { colours: ["#5a593a", "#706a44", "#424630", "#857a50", "#363a28"], twigs: 46, leaf: 0.05, twig: "#4a3c26", isNeedle: true };

// Where birches stand: [x, z, how many, how far they spread, height]. After
// pictures 01 (the cliff over the lake), 03 (by the dome building), 12 (the bowl).
const BIRCHES = [
  [-104, -104, 4, 6, 12], [-124, -96, 4, 7, 11], [-84, -88, 2, 3, 8], [-112, -52, 3, 7, 10], [178, 86, 3, 2.4, 17], [102, 62, 2, 4, 9], [182, 92, 3, 5, 11],
  [-8, 58, 1, 1, 11], [-2, 84, 2, 4, 9], [-118, 64, 3, 8, 8], [-134, 92, 3, 9, 8], [26, 74, 3, 6, 10], [60, 58, 2, 4, 9], [-64, 128, 3, 8, 9], [8, 132, 4, 9, 10], [80, 128, 3, 7, 10],
  [-60, -26, 1, 1, 7], [-128, -20, 3, 8, 10], [34, 34, 2, 3, 8], [226, 108, 4, 8, 10], [-14, 34, 1, 1, 7],
];

// Single bushes on the rock one starts on: [x, z, size].
const ROCK_BUSHES = [[-7.6, -1.2, 1.9], [-9.2, -0.4, 2.2], [-8.4, 0.8, 1.5], [-10.8, 0.6, 1.7], [-6.4, -1.9, 1.2], [9.6, -1.4, 1.5], [11, -0.6, 1.9], [-14, 2.4, 1.8]];
// Where dry grass grows thickest: [x, z, how far it spreads].
const GRASS_ROUND = [[-18, 6, 1], [-60, 40, 0.8], [-18, 6, 0.6], [215, 80, 0.55], [-40, -70, 0.6], [120, 80, 0.7]];

// A card material that is lit alike from both sides: leaves and grass let the
// light through, and must not go black where one looks at a card's back.
function makeSoftCards(THREE, picture, sway, amount, name) {
  const material = makeCardMaterial(THREE, picture, sway, amount, name);
  const own = material.onBeforeCompile;
  material.onBeforeCompile = function soften(shader, renderer) {
    own.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      // Far groves lie in the same low mist as the land they stand on.
      // Not so from high above, where that land is clear too.
      .replace("#include <fog_fragment>", "#include <fog_fragment>\n#ifdef USE_FOG\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * vec3(1.02, 1.04, 0.98), 0.62 * smoothstep(120.0, 700.0, vFogDepth) * smoothstep(0.4, 0.08, cameraPosition.y / vFogDepth));\n#endif");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-soft-" + name + "-" + amount;
  };
  return material;
}

// A flat card of leaves at a place, turned any way, lit as if on a round crown.
function addCard(THREE, cards, random, middle, size, outward, light) {
  const card = new THREE.PlaneGeometry(size, size);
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

// A birch 10 m tall at scale 1: a thin pale stem with a slight bend, short
// branches, and a narrow, open crown. Returns { crown, trunk }.
function makeBirch(THREE, random, quality) {
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0.18, 3.4, 0.1), new THREE.Vector3(-0.1, 6.8, -0.14), new THREE.Vector3(0.12, 9.6, 0.06)]);
  const parts = [taperedTube(THREE, curve, countFor(quality, 6, 4, 3), countFor(quality, 6, 4, 3), 0.17, 0.035)];
  const cards = [];
  const count = countFor(quality, 46, 30, 13);
  const branches = countFor(quality, 8, 4, 0);
  for (let branch = 0; branch < branches; branch += 1) {
    const start = curve.getPointAt(0.34 + 0.5 * branch / branches);
    const heading = branch * 2.4;
    const long = 1.8 - branch * 0.09;
    const end = new THREE.Vector3(start.x + Math.cos(heading) * long, start.y + long * 0.9, start.z + Math.sin(heading) * long);
    parts.push(taperedTube(THREE, new THREE.CatmullRomCurve3([start, end]), 1, 3, 0.05, 0.015));
  }
  for (let index = 0; index < count; index += 1) {
    const share = (index + random()) / count;
    const height = 3.5 + share * 6.6;
    const reach = (0.35 + 1.5 * Math.sin(Math.min(1, share * 1.12 + 0.1) * Math.PI)) * Math.sqrt(random());
    const angle = random() * FULL_TURN;
    const size = (1.5 + random() * 1.1) * countFor(quality, 0.92, 1.08, 1.5);
    const middle = [Math.cos(angle) * reach, height, Math.sin(angle) * reach];
    const light = 0.6 + 0.45 * random() + 0.1 * share;
    addCard(THREE, cards, random, middle, size, [Math.cos(angle) * 0.6, 0.75, Math.sin(angle) * 0.6], light);
  }
  const trunk = joinGeometries(THREE, parts);
  shadeByHeight(THREE, trunk, "#5a5248", "#b8b0a2", 0, 3);
  return { crown: joinGeometries(THREE, cards), trunk };
}

// A bush of needle sprays, 1 m across at scale 1.
function makeBush(THREE, random, quality) {
  const cards = [];
  const count = countFor(quality, 20, 13, 6);
  for (let index = 0; index < count; index += 1) {
    const angle = index * 2.4 + random();
    const reach = Math.sqrt((index + 0.5) / count) * 0.52;
    const height = 0.3 + (0.5 - reach) * 0.62 + random() * 0.14;
    addCard(THREE, cards, random, [Math.cos(angle) * reach, height, Math.sin(angle) * reach], 0.62 + random() * 0.26, [Math.cos(angle) * 0.5, 0.85, Math.sin(angle) * 0.5], 0.62 + 0.75 * height * (0.7 + random() * 0.6));
  }
  return joinGeometries(THREE, cards);
}

// Puts down everything that grows. `parts`: { group, random, quality, ground,
// sway, isFree(x, z, room), awayFromStart, breathe }.
export async function addPlants(THREE, parts) {
  const { group, random, quality, ground, sway, isFree, breathe } = parts;
  const leaves = makeSoftCards(THREE, makeLeafPicture(THREE, quality, BIRCH_LEAVES, 88), sway, 0.012, "leaves");
  const needles = makeSoftCards(THREE, makeLeafPicture(THREE, quality, NEEDLES, 91), sway, 0.03, "needles");
  await breathe();
  const birch = makeBirch(THREE, random, quality);
  const trees = [];
  for (const row of BIRCHES) {
    const count = Math.ceil(row[2] * countFor(quality, 1.5, 1, 0.5));
    for (let index = 0; index < count; index += 1) {
      const angle = random() * FULL_TURN;
      const out = Math.sqrt(random()) * row[3];
      const pointX = row[0] + Math.cos(angle) * out;
      const pointZ = row[1] + Math.sin(angle) * out;
      const height = ground.heightAt(pointX, pointZ);
      if (height < 1 || !isFree(pointX, pointZ, 0.8)) {
        continue;
      }
      const scale = row[4] / 10 * (0.75 + random() * 0.45);
      trees.push({ x: pointX, y: height - 0.1, z: pointZ, sx: scale * 1.12, sy: scale, sz: scale * 1.12, rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.12, tiltZ: (random() - 0.5) * 0.12, colour: shadeColour(THREE, 1.0 + random() * 0.4) });
    }
  }
  const crowns = placeMany(THREE, group, birch.crown, leaves, trees);
  crowns.name = "around-birch-leaves";
  const bark = placeMany(THREE, group, birch.trunk, makeGrassMaterial(THREE, sway, 0.012, "grass"), trees);
  bark.name = "around-birch-stems";
  await breathe();

  // Bushes: thick by the shore where one starts, in drifts elsewhere.
  const bushes = [];
  const wanted = countFor(quality, 400, 230, 36);
  for (let attempt = 0; attempt < wanted * 8 && bushes.length < wanted; attempt += 1) {
    let pointX = -170 + random() * 400;
    let pointZ = -130 + random() * 330;
    if (attempt % 2 === 0) {
      pointX = -70 + random() * 130;
      pointZ = -90 + random() * 130;
    }
    const height = ground.heightAt(pointX, pointZ);
    const drift = fractalNoise(pointX * 0.07 + 30, pointZ * 0.07 + 60, SEED, 3);
    if (height < 0.9 || drift < 0.53 || parts.awayFromStart(pointX, pointZ) < 2.5 || !isFree(pointX, pointZ, 0.4)) {
      continue;
    }
    const scale = 0.9 + random() * 1.3 + (drift - 0.5) * 2;
    bushes.push({ x: pointX, y: height - 0.06 - 0.14 * scale, z: pointZ, sx: scale * (1 + random() * 0.4), sy: scale * (0.75 + random() * 0.35), sz: scale * (1 + random() * 0.4), rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.2, colour: shadeColour(THREE, 1 + random() * 0.5) });
  }
  // The ones on the great rock, beside where one starts (waters 01 to 03).
  for (const place of ROCK_BUSHES) {
    const scale = place[2];
    bushes.push({ x: place[0], y: ground.heightAt(place[0], place[1]) - 0.2 * scale, z: place[1], sx: scale * 1.2, sy: scale, sz: scale * 1.2, rotation: place[0] * 2.3, tiltX: 0, colour: shadeColour(THREE, 1.25) });
  }
  for (const mesh of placeInSectors(THREE, group, makeBush(THREE, random, quality), needles, bushes, countFor(quality, 3, 2, 1), [0, 20])) {
    mesh.name = "around-bushes";
  }
  await breathe();

  // Dry grass, in the same drifts and thin between them.
  const tuft = makeCrossedQuads(THREE, 1.5, 0.62);
  const dryGrass = makeSoftCards(THREE, makeGrassPicture(THREE, quality), sway, 0.09, "grass");
  const tufts = [];
  const blades = countFor(quality, 3400, 1700, 240);
  for (let attempt = 0; attempt < blades * 7 && tufts.length < blades; attempt += 1) {
    const out = 8 + random() * random() * 130;
    const angle = random() * FULL_TURN;
    // Most of it round the start, the rest where people like to stop.
    const middle = GRASS_ROUND[attempt % GRASS_ROUND.length];
    const pointX = middle[0] + Math.cos(angle) * out * 1.2 * middle[2];
    const pointZ = middle[1] + Math.sin(angle) * out * middle[2];
    const height = ground.heightAt(pointX, pointZ);
    const drift = fractalNoise(pointX * 0.11 + 11, pointZ * 0.11 + 17, SEED + 3, 3);
    if (height < 0.7 || drift < 0.42 || parts.awayFromStart(pointX, pointZ) < 0.8 || !isFree(pointX, pointZ, -1.5)) {
      continue;
    }
    const scale = 0.7 + random() * 0.8 + (drift - 0.44) * 2;
    tufts.push({ x: pointX, y: height - 0.05, z: pointZ, sx: scale * 1.3, sy: scale, sz: scale * 1.3, rotation: random() * FULL_TURN, colour: shadeColour(THREE, 0.75 + random() * 0.5) });
  }
  for (const mesh of placeInSectors(THREE, group, tuft, dryGrass, tufts, countFor(quality, 3, 2, 1), [0, 20])) {
    mesh.name = "around-grass";
  }
  await breathe();

  // Groves far out, as crossed cards: on the plain, over the lake, inland.
  const groves = [];
  const many = countFor(quality, 420, 200, 60);
  for (let attempt = 0; attempt < many * 5 && groves.length < many; attempt += 1) {
    const angle = random() * FULL_TURN;
    const out = 240 + random() * 620;
    let pointX = Math.cos(angle) * out;
    let pointZ = Math.sin(angle) * out + 40;
    if (attempt % 5 < 2) {
      // The meadow over the lake, which one sees from the start.
      pointX = -520 + random() * 1000;
      pointZ = -250 - random() * 380;
    }
    const height = ground.heightAt(pointX, pointZ);
    const drift = fractalNoise(pointX * 0.012 + 70, pointZ * 0.012 + 20, SEED + 6, 3);
    if (height < 2 || drift < 0.5 || !isFree(pointX, pointZ, 3)) {
      continue;
    }
    const high = 6 + random() * 7;
    groves.push({ x: pointX, y: height - 0.6, z: pointZ, sx: high * (0.7 + random() * 0.6), sy: high, sz: high * (0.7 + random() * 0.6), rotation: random() * FULL_TURN, colour: shadeColour(THREE, 0.62 + random() * 0.36) });
  }
  const far = placeMany(THREE, group, makeCrossedQuads(THREE, 1.5, 1), makeSoftCards(THREE, makeGrovePicture(THREE), null, 0, "groves"), groves);
  far.name = "around-groves";
}

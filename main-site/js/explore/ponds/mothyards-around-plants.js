// Explore: what grows round the Mothyards (see mothyards-around.js): thin
// birches in small groups, broad bushes of yellow-green needles, dry grass, and
// the groves far out on the plain.

import { countFor, shadeColour } from "../../fishing/scene-parts.js";
import { joinGeometries, makeCardMaterial, makeCrossedQuads, makeGrassMaterial, placeMany, shadeByHeight, taperedTube } from "../../fishing/scene-plants.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { placeInSectors } from "./around-kit.js";
import { CAVE, HILL_EDGE, HILL_HUT, PLATFORM_EDGE, PLATFORM_TOP, ROAD, ROAD_BANKS, awayFromTracks, crownTopAt, fromStation, hillFallsAt, isOnLowerBlocks } from "./mothyards-around-plan.js";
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
  // In the field, before the platform, along the road and on the station hill.
  [-162, 176, 3, 4, 14], [-170, 168, 2, 3, 12], [-112, 206, 3, 4, 15], [-56, 222, 3, 4, 14], [-68, 214, 2, 3, 11], [-12, 238, 2, 4, 12], [-100, 176, 2, 3, 12], [-90, 134, 3, 5, 12],
  [-206, 166, 2, 3, 13], [-236, 176, 3, 5, 12], [-248, 128, 2, 4, 10], [24, 196, 3, 5, 13], [96, 152, 3, 5, 12], [136, 178, 3, 5, 13], [62, 186, 2, 4, 11], [166, 214, 2, 3, 12],
  [192, 236, 2, 3, 12], [204, 270, 3, 4, 13], [140, 268, 2, 3, 12], [146, 288, 2, 3, 11], [128, 280, 2, 3, 10], [58, 262, 2, 4, 11],
  [-60, -26, 1, 1, 7], [-128, -20, 3, 8, 10], [34, 34, 2, 3, 8], [226, 108, 4, 8, 10], [-14, 34, 1, 1, 7],
];

// Birches on the station hill's ledges and on the slope under them: [metres round its
// edge (see hillFallsAt), true on the upper ledge, how many, height].
const LEDGE_BIRCHES = [
  [5, true, 2, 9], [16, true, 3, 11], [22, false, 2, 10], [112, true, 2, 10], [138, true, 2, 9], [104, false, 2, 11], [128, true, 3, 9], [149, false, 3, 10], [166, true, 2, 8], [330, true, 2, 9],
  [352, false, 2, 10], [382, true, 3, 9], [418, true, 2, 8], [440, false, 3, 10], [474, true, 2, 9],
];
// And on the crown over the cave: [x, z, height].
const CROWN_BIRCHES = [[197, 333, 8], [199.4, 335, 6.6], [173, 346, 8], [170.6, 348, 6.8], [187, 346, 7.4], [160, 330, 6.4]];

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
  const parts = [taperedTube(THREE, curve, countFor(quality, 9, 6, 4), countFor(quality, 5, 4, 3), 0.17, 0.035)];
  const cards = [];
  const count = countFor(quality, 44, 23, 11);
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
    const height = 3.1 + share * 7.6;
    const reach = (0.3 + 1.22 * Math.sin(Math.min(1, share * 1.12 + 0.1) * Math.PI)) * Math.sqrt(random());
    const angle = random() * FULL_TURN;
    const size = (1.5 + random() * 1.1) * countFor(quality, 0.92, 1.08, 1.5);
    const middle = [Math.cos(angle) * reach, height, Math.sin(angle) * reach];
    const light = 0.6 + 0.45 * random() + 0.1 * share;
    addCard(THREE, cards, random, middle, size, [Math.cos(angle) * 0.6, 0.75, Math.sin(angle) * 0.6], light);
  }
  const trunk = joinGeometries(THREE, parts);
  shadeByHeight(THREE, trunk, "#93836c", "#d6c9b0", 0, 2.4);
  // The dark flecks of birch bark.
  const bark = trunk.getAttribute("color");
  for (let corner = 0; corner < bark.count; corner += 1) {
    if (random() < 0.24) {
      const dark = 0.3 + random() * 0.3;
      bark.setXYZ(corner, bark.getX(corner) * dark, bark.getY(corner) * dark, bark.getZ(corner) * dark);
    }
  }
  return { crown: joinGeometries(THREE, cards), trunk };
}

// A bush of needle sprays, 1 m across at scale 1.
function makeBush(THREE, random, quality) {
  const cards = [];
  const count = countFor(quality, 17, 10, 6);
  for (let index = 0; index < count; index += 1) {
    const angle = index * 2.4 + random();
    const reach = Math.sqrt((index + 0.5) / count) * 0.52;
    const height = 0.3 + (0.5 - reach) * 0.62 + random() * 0.14;
    addCard(THREE, cards, random, [Math.cos(angle) * reach, height, Math.sin(angle) * reach], 0.62 + random() * 0.26, [Math.cos(angle) * 0.5, 0.85, Math.sin(angle) * 0.5], 0.62 + 0.75 * height * (0.7 + random() * 0.6));
  }
  return joinGeometries(THREE, cards);
}

// Where people arrive (see places.js): [x, z].
const ARRIVALS = [[84, 302], [160, 216], [-124, 168], [-62, 160], [206, 308], [-84, 268], [-262, 118]];

// Marks a bush that grows on a road bank, about as high as its crest.
const HEIGHT_ON_BANK = -999;

// A place beside the road, `least` to `most` metres from its middle.
function placeByTheWay(random, least, most) {
  const place = ROAD.places[Math.floor(random() * ROAD.places.length)];
  let out = least + random() * random() * (most - least);
  if (random() < 0.5) {
    out = -out;
  }
  return [place.x - place.wayZ * out + (random() - 0.5) * 3, place.z + place.wayX * out + (random() - 0.5) * 3];
}

// A place in the field before the platform, `least` to `most` metres from its foot.
function placeByPlatform(random, least, most) {
  const index = Math.floor(random() * (PLATFORM_EDGE.length - 1));
  const from = PLATFORM_EDGE[index];
  const to = PLATFORM_EDGE[index + 1];
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const share = random();
  const out = least + random() * random() * (most - least);
  return [from[0] + (to[0] - from[0]) * share + (to[1] - from[1]) / long * out, from[1] + (to[1] - from[1]) * share - (to[0] - from[0]) / long * out];
}

// Bushes that belong to one spot, `stride` metres apart along the platform. Returns
// [[x, z, size, height or null], ...].
function plantedPlaces(random, stride, ground) {
  const places = [];
  for (let index = 0; index < PLATFORM_EDGE.length - 1; index += 1) {
    const from = PLATFORM_EDGE[index];
    const to = PLATFORM_EDGE[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const wayX = (to[0] - from[0]) / long;
    const wayZ = (to[1] - from[1]) / long;
    for (let along = 2; along < long - 2; along += stride * (0.5 + random())) {
      let out = 1.6 + random() * 4;
      let height = null;
      let size = 0.9 + random() * 1.1;
      if (random() < 0.55) {
        // On the rim, some of it hanging over.
        out = 0.4 - random() * 4;
        height = PLATFORM_TOP;
        size = 0.5 + random() * 0.8;
      }
      places.push([from[0] + wayX * along + wayZ * out, from[1] + wayZ * along - wayX * out, size, height]);
    }
  }
  for (const spot of [[-61.5, 52, 1.3], [-55, 51, 1.1], [-62.4, 75, 1.2], [-55.6, 76, 0.9], [-152, 183, 1.3], [-133, 184, 1.1], [-130, 199, 1.4], [-150, 200, 1.2]]) {
    places.push([spot[0], spot[1], spot[2], null]);
  }
  for (const bank of ROAD_BANKS) {
    for (let index = 1; index < bank.way.length - 1; index += 1) {
      for (let bush = 0; bush < 3; bush += 1) {
        const share = random();
        const pointX = bank.way[index][0] + (bank.way[index + 1][0] - bank.way[index][0]) * share;
        const pointZ = bank.way[index][1] + (bank.way[index + 1][1] - bank.way[index][1]) * share;
        places.push([pointX, pointZ, 0.8 + random() * 0.7, HEIGHT_ON_BANK]);
      }
    }
  }
  let way = -1;
  for (const end of [CAVE.places[0], CAVE.places[CAVE.places.length - 1]]) {
    // On both sides of the mouths, never in the way.
    for (let index = 0; index < 6; index += 1) {
      const side = Math.sign(index - 2.5) * (6 + random() * 4);
      const out = (0.6 + random() * 3) * way;
      places.push([end.x - end.wayZ * side + end.wayX * out, end.z + end.wayX * side + end.wayZ * out, 0.8 + random() * 0.8, null]);
    }
    way = 1;
  }
  // Along the hill's upper ledge, over its edge, and on the crown.
  for (let along = 6; along < 560; along += stride * (1 + random())) {
    const [pointX, height, pointZ] = placeOnLedge(ground, along, random() * 2.4 - 0.6);
    places.push([pointX, pointZ, 0.9 + random() * 1.3, height]);
  }
  for (let along = 0; along < 560; along += stride * 1.6 * (1 + random())) {
    const [pointX, pointZ] = placeOnHill(along, -1 - random() * 2);
    places.push([pointX, pointZ, 0.7 + random() * 1, null]);
  }
  for (let index = 0; index < 60 / stride; index += 1) {
    const pointX = 150 + random() * 60;
    const pointZ = 312 + random() * 60;
    const top = crownTopAt(pointX, pointZ);
    if (top !== null) {
      places.push([pointX, pointZ, 0.7 + random() * 1.1, top]);
    }
  }
  for (let index = 0; index < 12; index += 1) {
    const [pointX, pointZ] = fromStation(-48 + random() * 90, -56 + random() * 2.4);
    places.push([pointX, pointZ, 0.7 + random() * 0.8, null]);
    const angle = random() * FULL_TURN;
    places.push([HILL_HUT.x + Math.cos(angle) * 11, HILL_HUT.z + Math.sin(angle) * 10, 0.8 + random(), null]);
    const corner = HILL_EDGE[index];
    places.push([corner[0] + (110 - corner[0]) * 0.06, corner[1] + (340 - corner[1]) * 0.06, 1 + random(), null]);
  }
  // None right before the eyes of somebody who arrives at one of the map's spots.
  return places.filter(function hasRoom(place) {
    return !isOnLowerBlocks(place[0], place[1], 0) && ARRIVALS.every(function isFar(spot) {
      return Math.hypot(place[0] - spot[0], place[1] - spot[1]) > 7;
    });
  });
}

// A place `out` metres from the hill's edge, `along` metres round it: [x, z].
function placeOnHill(along, out) {
  let left = along;
  for (let index = 0; index < HILL_EDGE.length; index += 1) {
    const from = HILL_EDGE[index];
    const to = HILL_EDGE[(index + 1) % HILL_EDGE.length];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (left < long) {
      const wayX = (to[0] - from[0]) / long;
      const wayZ = (to[1] - from[1]) / long;
      return [from[0] + wayX * left + wayZ * out, from[1] + wayZ * left - wayX * out];
    }
    left -= long;
  }
  return HILL_EDGE[0];
}

// A place on the upper ledge, `back` metres in from where its rock begins, with its
// height: [x, height, z]. The rock there carries more ledge than the land under it.
function placeOnLedge(ground, along, back) {
  const out = hillFallsAt(along)[2][0];
  const [pointX, pointZ] = placeOnHill(along, out + 1.4 - back);
  const [inlandX, inlandZ] = placeOnHill(along, out - 3);
  return [pointX, ground.heightAt(inlandX, inlandZ) + 0.2, pointZ];
}

// Whether a tree or a bush can stand at a place: on ground that is not too steep, and
// not in the middle of a rock (`floors`: the tops of all solid things).
function isOpenGround(ground, floors, pointX, pointZ) {
  const height = ground.heightAt(pointX, pointZ);
  for (const side of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) {
    if (Math.abs(ground.heightAt(pointX + side[0], pointZ + side[1]) - height) > 1.7) {
      return false;
    }
  }
  return floors.every(function isBeside(floor) {
    if (floor.isRound !== true || floor.top < height + 0.5) {
      return true;
    }
    return Math.hypot(floor.x - pointX, floor.z - pointZ) > Math.max(floor.halfWide, floor.halfDeep) * 1.35 + 0.3;
  });
}

// Puts down everything that grows. `parts`: { group, random, quality, ground,
// sway, isFree(x, z, room), awayFromStart, floors, breathe }.
export async function addPlants(THREE, parts) {
  const { group, random, quality, ground, sway, isFree, floors, breathe } = parts;
  const leaves = makeSoftCards(THREE, makeLeafPicture(THREE, quality, BIRCH_LEAVES, 88), sway, 0.012, "leaves");
  const needles = makeSoftCards(THREE, makeLeafPicture(THREE, quality, NEEDLES, 91), sway, 0.03, "needles");
  await breathe();
  const birch = makeBirch(THREE, random, quality);
  const trees = [];
  // Puts one tree down, `tall` metres high or a little more or less.
  function plant(pointX, height, pointZ, tall) {
    const scale = tall / 10 * (0.85 + random() * 0.45);
    trees.push({ x: pointX, y: height - 0.1, z: pointZ, sx: scale * 0.98, sy: scale * 1.06, sz: scale * 0.98, rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.12, tiltZ: (random() - 0.5) * 0.12, colour: shadeColour(THREE, 1.0 + random() * 0.4) });
  }
  for (const row of BIRCHES) {
    const count = Math.ceil(row[2] * countFor(quality, 1.3, 1, 0.7));
    for (let index = 0; index < count; index += 1) {
      const angle = random() * FULL_TURN;
      const out = Math.sqrt(random()) * row[3];
      const pointX = row[0] + Math.cos(angle) * out;
      const pointZ = row[1] + Math.sin(angle) * out;
      const height = ground.heightAt(pointX, pointZ);
      if (height < 1 || !isFree(pointX, pointZ, 0.8) || !isOpenGround(ground, floors, pointX, pointZ)) {
        continue;
      }
      plant(pointX, height, pointZ, row[4]);
    }
  }
  for (const row of LEDGE_BIRCHES) {
    for (let index = 0; index < row[2]; index += 1) {
      const along = row[0] + index * 2.6 + random();
      const falls = hillFallsAt(along);
      if (row[1] === false) {
        const [pointX, pointZ] = placeOnHill(along, falls[5][0] - 1 + random() * 5);
        if (isFree(pointX, pointZ, 0.8)) {
          plant(pointX, ground.heightAt(pointX, pointZ), pointZ, row[3]);
        }
        continue;
      }
      const [pointX, height, pointZ] = placeOnLedge(ground, along, random() * 1.6);
      if (isFree(pointX, pointZ, 0.8)) {
        plant(pointX, height, pointZ, row[3]);
      }
    }
  }
  for (const place of CROWN_BIRCHES) {
    plant(place[0], crownTopAt(place[0], place[1]), place[1], place[2]);
  }
  const parted = countFor(quality, 4, 4, 1);
  for (const mesh of placeInSectors(THREE, group, birch.crown, leaves, trees, parted, [60, 130])) {
    mesh.name = "around-birch-leaves";
  }
  const stem = makeGrassMaterial(THREE, sway, 0.012, "grass");
  for (const mesh of placeInSectors(THREE, group, birch.trunk, stem, trees, parted, [60, 130])) {
    mesh.name = "around-birch-stems";
  }
  await breathe();

  // Bushes: thick by the shore where one starts, in drifts elsewhere.
  const bushes = [];
  const wanted = countFor(quality, 540, 260, 110);
  for (let attempt = 0; attempt < wanted * 8 && bushes.length < wanted; attempt += 1) {
    let pointX = -170 + random() * 400;
    let pointZ = -130 + random() * 330;
    if (attempt % 4 === 0) {
      pointX = -70 + random() * 130;
      pointZ = -90 + random() * 130;
    } else if (attempt % 4 < 3) {
      [pointX, pointZ] = placeByTheWay(random, 6, 24);
    }
    const height = ground.heightAt(pointX, pointZ);
    const drift = fractalNoise(pointX * 0.07 + 30, pointZ * 0.07 + 60, SEED, 3);
    if (awayFromTracks(pointX, pointZ) < 3) {
      continue;
    }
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
  // At the platform's foot and over its rim, at the wreck's mouth, by the cave and on
  // the station's yard: [x, z, size, height or null for the ground].
  for (const place of plantedPlaces(random, countFor(quality, 2.6, 5.6, 15), ground)) {
    let height = place[3];
    if (height === HEIGHT_ON_BANK) {
      height = ground.heightAt(place[0], place[1]) + 6.8;
    }
    if (height === null) {
      height = ground.heightAt(place[0], place[1]);
    }
    const scale = place[2];
    bushes.push({ x: place[0], y: height - 0.2 * scale, z: place[1], sx: scale * 1.15, sy: scale * 0.95, sz: scale * 1.15, rotation: random() * FULL_TURN, tiltX: 0, colour: shadeColour(THREE, 1 + random() * 0.45) });
  }
  for (const mesh of placeInSectors(THREE, group, makeBush(THREE, random, quality), needles, bushes, countFor(quality, 3, 2, 1), [0, 20])) {
    mesh.name = "around-bushes";
  }
  await breathe();

  // Dry grass, in the same drifts and thin between them.
  const tuft = makeCrossedQuads(THREE, 1.5, 0.62);
  const dryGrass = makeSoftCards(THREE, makeGrassPicture(THREE, quality), sway, 0.09, "grass");
  const tufts = [];
  const blades = countFor(quality, 5600, 2800, 1300);
  for (let attempt = 0; attempt < blades * 7 && tufts.length < blades; attempt += 1) {
    const out = 8 + random() * random() * 130;
    const angle = random() * FULL_TURN;
    // Most of it round the start, the rest where people like to stop.
    const middle = GRASS_ROUND[attempt % GRASS_ROUND.length];
    let pointX = middle[0] + Math.cos(angle) * out * 1.2 * middle[2];
    let pointZ = middle[1] + Math.sin(angle) * out * middle[2];
    if (attempt % 9 > 4) {
      [pointX, pointZ] = placeByTheWay(random, 4.4, 26);
    } else if (attempt % 9 > 2) {
      [pointX, pointZ] = placeByPlatform(random, 1.5, 24);
    }
    const height = ground.heightAt(pointX, pointZ);
    const drift = fractalNoise(pointX * 0.11 + 11, pointZ * 0.11 + 17, SEED + 3, 3);
    if (height < 0.7 || drift < 0.44 || awayFromTracks(pointX, pointZ) < 1.7 || parts.awayFromStart(pointX, pointZ) < 0.8 || !isFree(pointX, pointZ, -1.5)) {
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
    if (Math.hypot(pointX, pointZ - 110) < 350) {
      // Flat cards are for far off: never where one can fly.
      continue;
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

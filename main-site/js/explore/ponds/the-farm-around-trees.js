// Explore: what grows round the Farm: the tall thin spruces with their ragged
// boughs, the woods far out in the valley, bushes in green and amber, grass and
// the reeds along the ditch. The bare leaning poles between the trees are wood
// without leaves, so they go with the made things (addDeadPoles).

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { distanceToPath, placeInSectors } from "./around-kit.js";
import { DITCH, DITCH_HALF, FIELD, bareShare, insideCliff } from "./the-farm-around-land.js";
import { CELL, HOUSE, PLANK, lookOf } from "./the-farm-around-look.js";

const SEED = 271;

// The spruces that stand where the pictures show them: [x, z, height, girth].
const PLACED = [
  // The headland's tall ones, with the lake between them.
  [-57, -31, 25, 1.1], [-49.5, -33.6, 27, 1.2], [-46, -31, 21, 1], [-43.6, -27.6, 17, 0.9], [-41, -30, 19, 0.85], [-39.4, -25, 13, 0.8], [-54, -27, 15, 0.9], [-62.4, -31.6, 21, 1], [-64.6, -27, 12, 0.8],
  // In front of the wood behind the barn.
  [-76, 13, 31, 1.35], [-70, 5, 22, 1.05],
  // Under the cliff, close to the house.
  [-6.6, 21.6, 15, 0.85], [-5.6, 33, 12, 0.8], [-9, 40, 7, 0.6], [-13, 49.6, 6, 0.55], [2.2, 15.4, 8, 0.62],
  // Round the silos.
  [-24, 79, 25, 1.25], [-20.6, 76, 17, 1], [-26, 88, 21, 1], [-40, 88.6, 15, 0.85], [-44, 91, 12, 0.8], [-18, 84, 22, 1.1], [-22, 95, 19, 1], [-36, 99, 14, 0.85],
  // Along the field and the slopes behind.
  [-98, 100, 8, 0.6], [-92, 126, 6.4, 0.55], [-30, 118, 12, 0.8], [-27, 129, 16, 0.9], [-112, 84, 11, 0.75], [-118, 116, 13, 0.8], [-125, 72, 14, 0.85], [-84, 146, 9, 0.7], [-60, 148, 7, 0.6],
];

// A quad of the picture of plants through four corners, anticlockwise from its
// lower left. `lights` and `gives` are
// how bright each corner is and how much it moves in the wind.
function pushQuad(into, corners, cell, facing, lights, gives) {
  const first = into.positions.length / 3;
  const places = [[cell[0], cell[1]], [cell[2], cell[1]], [cell[2], cell[3]], [cell[0], cell[3]]];
  for (let corner = 0; corner < 4; corner += 1) {
    into.positions.push(corners[corner].x, corners[corner].y, corners[corner].z);
    into.normals.push(facing.x, facing.y, facing.z);
    into.uvs.push(places[corner][0], places[corner][1]);
    into.colours.push(lights[corner], lights[corner], lights[corner]);
    into.gives.push(gives[corner]);
  }
  into.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

// Empty lists for pushQuad.
function startLeaves() {
  return { positions: [], normals: [], uvs: [], colours: [], gives: [], indices: [] };
}

// Turns the lists into a geometry.
function finishLeaves(THREE, from) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(from.positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(from.normals), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(from.uvs), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(from.colours), 3));
  geometry.setAttribute("give", new THREE.BufferAttribute(new Float32Array(from.gives), 1));
  geometry.setIndex(from.indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// One spruce, 1 high and as thin as the game's: a long trunk, boughs in clumps
// with gaps between, longest low in the crown, and some dead twigs under it.
function spruceGeometry(THREE, random, { boughs, crownFrom, sides, hasCore }) {
  const leaves = startLeaves();
  const outward = new THREE.Vector3();
  const [barkLeft, barkFoot, barkRight, barkTop] = CELL.bark;
  // The trunk, in three pieces, leaning a little this way and that.
  const rows = [[0, 0.013, 0], [0.34, 0.0098, 0.004], [0.7, 0.0058, -0.003], [1, 0.0008, 0]];
  for (let row = 1; row < rows.length; row += 1) {
    for (let side = 0; side < sides; side += 1) {
      const corners = [];
      for (const [level, step] of [[row - 1, side], [row - 1, side + 1], [row, side + 1], [row, side]]) {
        const angle = (step / sides) * Math.PI * 2;
        corners.push(new THREE.Vector3(rows[level][2] + Math.cos(angle) * rows[level][1], rows[level][0], Math.sin(angle) * rows[level][1]));
      }
      const middle = ((side + 0.5) / sides) * Math.PI * 2;
      outward.set(Math.cos(middle), 0.1, Math.sin(middle));
      const shade = 0.9 - 0.3 * smoothStep(crownFrom, crownFrom + 0.3, rows[row][0]);
      pushQuad(leaves, [corners[1], corners[0], corners[3], corners[2]], [barkLeft, barkFoot, barkRight, barkTop], outward, [shade, shade, shade, shade], [0, 0, 0, 0]);
    }
  }
  if (hasCore) {
    // Something dark and thick inside, so that the crown isn't seen through.
    for (const turn of [0.3, 1.87]) {
      const reach = 0.05;
      const acrossX = Math.cos(turn) * reach;
      const acrossZ = Math.sin(turn) * reach;
      pushQuad(leaves, [new THREE.Vector3(-acrossX, crownFrom + 0.05, -acrossZ), new THREE.Vector3(acrossX, crownFrom + 0.05, acrossZ), new THREE.Vector3(acrossX, 0.99, acrossZ), new THREE.Vector3(-acrossX, 0.99, -acrossZ)], CELL.spruce, new THREE.Vector3(0, 1, 0.2), [0.55, 0.55, 0.8, 0.8], [0, 0, 0.002, 0.002]);
    }
  }
  for (let bough = 0; bough < boughs; bough += 1) {
    const share = (bough + random() * 0.8) / boughs;
    const height = crownFrom + (1 - crownFrom) * 0.985 * Math.pow(share, 0.86);
    const heading = bough * 2.4 + random() * 0.8;
    // Clumps: some stretches of the trunk carry long boughs, some hardly any.
    const clump = 0.72 + 0.5 * Math.sin(height * 41 + 2) * Math.sin(height * 17);
    const reach = Math.max(0.018, (0.088 * Math.pow(1 - share, 0.62) + 0.014) * (0.62 + random() * 0.66) * clump);
    const wayX = Math.cos(heading);
    const wayZ = Math.sin(heading);
    const drop = reach * (0.28 + random() * 0.46);
    const half = reach * (0.36 + random() * 0.14) + 0.006;
    const roll = 0.35 + random() * 0.95;
    const sideX = -wayZ * Math.sin(roll) * half;
    const sideZ = wayX * Math.sin(roll) * half;
    const sideY = Math.cos(roll) * half;
    const light = (0.62 + 0.62 * share) * (0.82 + random() * 0.36);
    outward.set(wayX * 0.7, 0.62, wayZ * 0.7).normalize();
    // Two pieces: straight out, then hanging.
    const middle = [wayX * reach * 0.52, height - drop * 0.24, wayZ * reach * 0.52];
    const tip = [wayX * reach, height - drop, wayZ * reach];
    const pieces = [[[0, height, 0], middle, 0, 0.5], [middle, tip, 0.5, 1]];
    for (const [from, to, start, end] of pieces) {
      const corners = [
        new THREE.Vector3(from[0] - sideX, from[1] - sideY, from[2] - sideZ), new THREE.Vector3(to[0] - sideX, to[1] - sideY, to[2] - sideZ),
        new THREE.Vector3(to[0] + sideX, to[1] + sideY, to[2] + sideZ), new THREE.Vector3(from[0] + sideX, from[1] + sideY, from[2] + sideZ),
      ];
      const cell = [CELL.bough[0] + (CELL.bough[2] - CELL.bough[0]) * start, CELL.bough[1], CELL.bough[0] + (CELL.bough[2] - CELL.bough[0]) * end, CELL.bough[3]];
      const near = light * (0.62 + 0.4 * start);
      const far = light * (0.62 + 0.4 * end);
      pushQuad(leaves, corners, cell, outward, [near, far, far, near], [0.0012 * start, 0.0012 * end, 0.0012 * end, 0.0012 * start]);
    }
  }
  return finishLeaves(THREE, leaves);
}

// Upright cards crossed over each other: a far tree, a bush or a tuft of grass,
// 1 high and `wide` across. `turns` is how many cards.
function cardGeometry(THREE, cell, wide, turns, footLight, give, lean = 0) {
  const leaves = startLeaves();
  for (let turn = 0; turn < turns; turn += 1) {
    const angle = (turn / turns) * Math.PI + 0.2;
    const acrossX = (Math.cos(angle) * wide) / 2;
    const acrossZ = (Math.sin(angle) * wide) / 2;
    const leanX = -Math.sin(angle) * lean;
    const leanZ = Math.cos(angle) * lean;
    pushQuad(leaves, [new THREE.Vector3(-acrossX, 0, -acrossZ), new THREE.Vector3(acrossX, 0, acrossZ), new THREE.Vector3(acrossX + leanX, 1, acrossZ + leanZ), new THREE.Vector3(-acrossX + leanX, 1, -acrossZ + leanZ)], cell, new THREE.Vector3(0, 1, 0), [footLight, footLight, 1.1, 1.1], [0, 0, give, give]);
  }
  return finishLeaves(THREE, leaves);
}

// A bush: a heap of leafy cards that lie every way round a dome.
function bushGeometry(THREE, random, cell, cards) {
  const leaves = startLeaves();
  const out = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  for (let card = 0; card < cards; card += 1) {
    const heading = card * 2.4;
    const rise = 0.12 + 0.88 * ((card + 0.5) / cards);
    const level = Math.sqrt(1 - rise * rise * 0.92);
    out.set(Math.cos(heading) * level, rise, Math.sin(heading) * level);
    side.set(-Math.sin(heading), (random() - 0.5) * 0.5, Math.cos(heading)).normalize();
    up.copy(out).cross(side).normalize();
    const half = 0.4 + random() * 0.16;
    const middle = new THREE.Vector3(out.x * 0.36, 0.2 + rise * 0.42, out.z * 0.36);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function place([across, along]) {
      return middle.clone().addScaledVector(side, across * half).addScaledVector(up, along * half).addScaledVector(out, -0.1 * along);
    });
    const light = 0.55 + 0.6 * rise;
    pushQuad(leaves, corners, cell, out.clone().add(new THREE.Vector3(0, 0.6, 0)).normalize(), [light, light, light, light], [0.01, 0.01, 0.01, 0.01]);
  }
  return finishLeaves(THREE, leaves);
}

// Whether a plant would stand in something that was built.
function isBuiltOn(pointX, pointZ) {
  const isHouse = pointX > -39 && pointX < -17 && pointZ > 16 && pointZ < 48;
  const isBarn = pointX > -88 && pointX < -55 && pointZ > 20 && pointZ < 58;
  const isShack = pointX > -52 && pointX < -35 && pointZ > 60 && pointZ < 78;
  const isSilo = pointX > -39 && pointX < -25 && pointZ > 64 && pointZ < 97;
  const isJetty = pointX > -11.4 && pointX < 7 && pointZ < 1.8;
  const isYardRing = Math.hypot(pointX + 43, pointZ - 51) < 5;
  return isHouse || isBarn || isShack || isSilo || isJetty || isYardRing;
}

// Where the woods stand: on the cliff, behind the barn, and down the slopes.
function woodPlaces(random, quality, heightAt) {
  const trees = PLACED.map(function placed([x, z, height, girth]) {
    return { x, z, height, girth };
  });
  const shares = countFor(quality, 1, 0.66, 0.3);
  // Puts up to `count` trees in a box where `isWood` says so.
  function fill(count, box, gap, least, most, isWood) {
    const own = [];
    for (let attempt = 0; attempt < count * 12 && own.length < count * shares; attempt += 1) {
      const x = box[0] + random() * (box[1] - box[0]);
      const z = box[2] + random() * (box[3] - box[2]);
      const isFree = trees.concat(own).every(function isAway(tree) {
        return Math.hypot(tree.x - x, tree.z - z) > gap;
      });
      if (isFree && isWood(x, z) && heightAt(x, z) > 0.4) {
        const height = least + random() * (most - least);
        own.push({ x, z, height, girth: 0.72 + height * 0.018 + random() * 0.2 });
      }
    }
    trees.push(...own);
  }
  // Along the cliff's edge over the yard, then the rest of its top.
  fill(countFor(quality, 34, 34, 40), [-12, 58, 2, 92], 2.6, 17, 32, function isEdge(x, z) {
    const inside = insideCliff(x, z);
    return inside > 4.6 && inside < 15;
  });
  fill(56, [0, 108, 2, 104], 4.4, 15, 29, function isOnTop(x, z) {
    return insideCliff(x, z) > 6;
  });
  // The thick wood behind the barn.
  fill(74, [-122, -76, -8, 40], 3, 16, 27, function isWood(x, z) {
    return x < -89 || z < 17 - (x + 76) * 0.1;
  });
  fill(26, [-150, -98, -10, 66], 4.5, 14, 24, function isWood(x, z) {
    return Math.hypot(x + 101, z - 58) > 8;
  });
  // Behind the silos.
  fill(20, [-32, 4, 78, 130], 3.6, 13, 25, function isWood(x, z) {
    return insideCliff(x, z) < -1 && !isBuiltOn(x, z) && Math.hypot((x - FIELD.x) / (FIELD.halfX + 3), (z - FIELD.z) / FIELD.halfZ) > 1.1;
  });
  // Single ones down the slopes.
  fill(34, [-215, 40, 128, 260], 6, 8, 18, function isSlope(x, z) {
    return fractalNoise(x * 0.02, z * 0.02, SEED, 2) > 0.5 && Math.hypot(x + 72, z - 116) > 30;
  });
  return trees;
}

// Plants everything. Returns { trees, poles: places for bare poles }.
export async function addPlants(THREE, { group, quality, random, heightAt, darken, material, breathe }) {
  const trees = woodPlaces(random, quality, heightAt);
  await breathe();
  const kinds = [
    spruceGeometry(THREE, random, { boughs: countFor(quality, 86, 46, 26), crownFrom: 0.2, sides: countFor(quality, 7, 5, 3), hasCore: true }),
    spruceGeometry(THREE, random, { boughs: countFor(quality, 74, 38, 22), crownFrom: 0.4, sides: countFor(quality, 7, 5, 3), hasCore: true }),
  ];
  const stands = [[], []];
  trees.forEach(function plant(tree, index) {
    let kind = 0;
    if (index % 5 === 1 || index % 5 === 3) {
      kind = 1;
    }
    const tone = 0.8 + random() * 0.4;
    stands[kind].push({
      x: tree.x, y: heightAt(tree.x, tree.z) - 0.25, z: tree.z, sx: tree.height * tree.girth * 0.92, sy: tree.height, sz: tree.height * tree.girth * 0.92,
      rotation: random() * 6.283, tiltX: (random() - 0.5) * 0.05, tiltZ: (random() - 0.5) * 0.05, colour: new THREE.Color(tone * 1.02, tone * 1.06, tone * 0.86),
    });
    darken(tree.x, tree.z, 2.4 * tree.girth, 0.42);
  });
  const sectors = countFor(quality, 3, 2, 1);
  kinds.forEach(function putUp(geometry, kind) {
    for (const mesh of placeInSectors(THREE, group, geometry, material, stands[kind], sectors, [HOUSE.x, HOUSE.z])) {
      mesh.name = "around-spruces";
      mesh.castShadow = quality === "high";
    }
  });
  await breathe();

  // The woods out in the valley, in clumps and lines.
  const far = [];
  const wanted = countFor(quality, 2600, 1150, 330);
  for (let attempt = 0; attempt < wanted * 9 && far.length < wanted; attempt += 1) {
    const angle = random() * 6.283;
    const away = 135 + 700 * Math.pow(random(), 1.35);
    const x = -50 + Math.cos(angle) * away;
    const z = 50 + Math.sin(angle) * away;
    const height = heightAt(x, z);
    const clump = fractalNoise(x * 0.0125 + 5, z * 0.0125 + 2, SEED + 31, 3);
    const isWood = clump > 0.55 && height !== null && height > 0.8 && insideCliff(x, z) < 0;
    if (isWood && !(Math.hypot(x + 150, z - 125) < 62 && clump < 0.64) && !(x > -122 && x < 0 && z < 150)) {
      const tall = 9 + random() * 10 + away * 0.008;
      const tone = 0.62 + random() * 0.5;
      far.push({ x, y: height - 0.5, z, sx: tall * 0.98, sy: tall, sz: tall * 0.98, rotation: random() * 6.283, colour: new THREE.Color(tone * 0.92, tone, tone * 0.8) });
    }
  }
  const farMeshes = placeInSectors(THREE, group, cardGeometry(THREE, CELL.spruce, 0.42, 2, 0.6, 0), material, far, countFor(quality, 3, 2, 1), [HOUSE.x, HOUSE.z]);
  for (const mesh of farMeshes) {
    mesh.name = "around-far-trees";
  }
  await breathe();

  // Bushes: green ones along the ditch, the walls and the wood's edge, amber
  // ones among them.
  const bushes = [];
  const wantedBushes = countFor(quality, 210, 92, 26);
  for (let attempt = 0; attempt < wantedBushes * 30 && bushes.length < wantedBushes; attempt += 1) {
    const x = -124 + random() * 134;
    const z = -34 + random() * 182;
    const height = heightAt(x, z);
    const isByDitch = Math.abs(distanceToPath(DITCH, x, z) - DITCH_HALF - 2.4) < 1.6;
    const isByCliff = insideCliff(x, z) > -5.5 && insideCliff(x, z) < 0;
    const isScrub = fractalNoise(x * 0.06 + 3, z * 0.06, SEED + 50, 2) > 0.62;
    if (height > 0.5 && bareShare(x, z) < 0.3 && !isBuiltOn(x, z) && Math.hypot((x - FIELD.x) / FIELD.halfX, (z - FIELD.z) / FIELD.halfZ) > 0.98 && (isByDitch || isByCliff || isScrub)) {
      const size = 0.8 + random() * 1.3;
      let colour = new THREE.Color(0.8 + random() * 0.3, 0.9 + random() * 0.3, 0.66);
      if (random() < 0.22) {
        colour = new THREE.Color(1.25, 0.95, 0.62);
      }
      bushes.push({ x, y: height - 0.15, z, sx: size * 1.25, sy: size * (0.8 + random() * 0.5), sz: size * 1.25, rotation: random() * 6.283, colour });
      darken(x, z, size * 1.2, 0.3);
    }
  }
  const bush = bushGeometry(THREE, random, CELL.leaves, countFor(quality, 20, 13, 8));
  for (const mesh of placeInSectors(THREE, group, bush, material, bushes, 1, [HOUSE.x, HOUSE.z])) {
    mesh.name = "around-bushes";
  }
  await breathe();

  // Grass, thickest in tufts, never on the tracks; taller by the ditch.
  const grass = [];
  const wantedGrass = countFor(quality, 5100, 3200, 700);
  for (let attempt = 0; attempt < wantedGrass * 6 && grass.length < wantedGrass; attempt += 1) {
    // Half of it lies close to the ways one comes by.
    let x = -122 + random() * 130;
    let z = -36 + random() * 184;
    if (attempt % 2 === 0) {
      x = -72 + random() * 70;
      z = -8 + random() * 72;
    }
    // Some of it grows right of the jetty and up in the wood on the cliff.
    if (attempt % 5 === 0) {
      x = 4 + random() * 98;
      z = -20 + random() * 122;
    }
    if (attempt % 10 === 0) {
      x = 8 + random() * 34;
      z = -26 + random() * 34;
    }
    const height = heightAt(x, z);
    const tufts = fractalNoise(x * 0.24, z * 0.24, SEED + 70, 2);
    if (height > 0.02 && tufts > 0.4 && (insideCliff(x, z) < -0.6 || insideCliff(x, z) > 11) && !isBuiltOn(x, z) && bareShare(x, z) < 0.34) {
      const byWater = smoothStep(DITCH_HALF + 2.6, DITCH_HALF + 1, distanceToPath(DITCH, x, z));
      const tall = (0.2 + 0.3 * random() * random() + 0.26 * smoothStep(0.5, 0.75, tufts)) * (1 + 1.5 * byWater);
      const tone = 0.75 + random() * 0.45;
      grass.push({ x, y: height - 0.03, z, sx: tall * 3, sy: tall, sz: tall * 3, rotation: random() * 6.283, colour: new THREE.Color(tone * (0.46 + random() * 0.26), tone * 0.68, tone * 0.46) });
    }
    if (attempt % 900 === 0) {
      await breathe();
    }
  }
  for (const mesh of placeInSectors(THREE, group, cardGeometry(THREE, CELL.grass, 1, countFor(quality, 3, 2, 2), 0.8, 0.05, 0.16), material, grass, countFor(quality, 3, 2, 1), [HOUSE.x, HOUSE.z])) {
    mesh.name = "around-grass";
  }
  return trees;
}

// The bare poles between the spruces: thin dead trunks, most of them leaning.
export function addDeadPoles(pile, random, quality, heightAt) {
  const count = countFor(quality, 46, 24, 9);
  const sides = countFor(quality, 6, 5, 3);
  let made = 0;
  for (let attempt = 0; attempt < 900 && made < count; attempt += 1) {
    const isOnCliff = attempt % 3 !== 0;
    let x = -110 + random() * 36;
    let z = -6 + random() * 26;
    if (isOnCliff) {
      x = -10 + random() * 70;
      z = 4 + random() * 86;
    }
    const inside = insideCliff(x, z);
    if ((isOnCliff && inside > 4.5 && inside < 17) || (!isOnCliff && heightAt(x, z) > 1.5)) {
      const tall = 9 + random() * 15;
      const light = 0.55 + random() * 0.4;
      pile.moveTo(x, heightAt(x, z) - 0.4, z, random() * 6.283, 0, (random() - 0.3) * 0.3);
      pile.round(0.045, 0.16 + tall * 0.004, tall, sides, 0, 0, 0, lookOf(PLANK, 2.6, [0.62 * light, 0.5 * light, 0.42 * light]));
      if (quality !== "low") {
        // A stub or two where boughs broke off.
        const height = tall * (0.5 + random() * 0.35);
        pile.beam([0, height, 0], [0.7, height + 0.16, 0.2], 0.05, lookOf(PLANK, 2, [0.5 * light, 0.42 * light, 0.36 * light]));
      }
      made += 1;
    }
  }
}

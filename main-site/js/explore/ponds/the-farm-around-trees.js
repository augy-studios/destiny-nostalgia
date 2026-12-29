// Explore: what grows round the Farm: the tall thin spruces with their ragged
// boughs, the woods far out in the valley, bushes in green and amber, and the reeds
// along the ditch. The grass has a file of its own (the-farm-around-grass.js). The bare leaning poles between the trees are wood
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
  [-78, 11, 31, 1.35], [-70, 5, 22, 1.05], [-61.6, 14.8, 24, 1.05], [-55, 16, 21, 0.95], [-38.4, -13, 17, 0.8], [-41.6, -17, 20, 0.9],
  // Under the cliff, close to the house.
  [-6.6, 21.6, 15, 0.85], [-5.6, 33, 12, 0.8], [-9, 40, 7, 0.6], [-13, 49.6, 6, 0.55], [2.2, 15.4, 8, 0.62],
  // Round the silos.
  [-24, 79, 25, 1.25], [-20.6, 76, 17, 1], [-25.4, 88, 23, 1], [-40.4, 88.6, 17, 0.9], [-44, 92, 13, 0.8], [-18, 84, 24, 1.1], [-22, 95, 22, 1], [-36, 98.6, 18, 0.9],
  [-28.6, 96, 24, 1.05], [-41.6, 95, 15, 0.8], [-39.6, 83.4, 15, 0.8], [-24.6, 72.6, 20, 0.95], [-20, 69, 17, 0.9], [-16.6, 90, 25, 1.1], [-31.6, 101, 21, 0.95], [-26.6, 104, 18, 0.9], [-14.4, 78, 26, 1.1], [-19.4, 100, 20, 0.95],
  // Along the field and the slopes behind.
  [-101, 104, 12, 0.7], [-101, 127, 12, 0.7], [-30, 118, 12, 0.8], [-27, 129, 16, 0.9], [-112, 84, 11, 0.75], [-118, 116, 13, 0.8], [-125, 72, 14, 0.85], [-84, 146, 9, 0.7], [-60, 148, 7, 0.6],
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

// Boxes that things were built in: [from x, to x, from z, to z]. The house with its
// terrace, annex and porch, the barn, its tanks, the rack, the shack with its wheel,
// the steps, the jetty with the steps behind it, the lawn's deck, plates, cage and machine, the bridge with
// its camp, the goals and the plates on the field.
const BUILT = [
  [-36.2, -19.6, 13, 44.2], [-36.4, -20, 12, 24.6], [-86.4, -58.4, 27.4, 52.6], [-84.6, -73, 52, 55.6], [-46.2, -35.8, 60, 71.6], [-49.6, -45, 69.6, 79],
  [-50.6, -45.4, 41, 47], [-54, -50.2, 45, 50], [-11.4, 7, -14, 1.8], [-2.5, 1.3, 1.2, 4.6], [-24.6, -12.4, -8.6, 2.8], [-34.6, -22.4, 1.2, 10.6], [-47, -40.6, -1.4, 6], [-39, -33, -10, -2],
  [-70.6, -61.4, 75, 91.4], [-95, -91.4, 114.6, 122.6], [-42.6, -39, 108.6, 116.6], [-61, -52, 107.4, 116], [-29.4, -22.6, 50, 56], [-35.4, -30, 44.6, 48.4],
];

// Whether a plant would stand in something that was built.
export function isBuiltOn(pointX, pointZ) {
  for (const [fromX, toX, fromZ, toZ] of BUILT) {
    if (pointX > fromX && pointX < toX && pointZ > fromZ && pointZ < toZ) {
      return true;
    }
  }
  const isFountain = Math.hypot(pointX + 43, pointZ - 51) < 5.2;
  const isSilo = Math.hypot(pointX + 30.4, pointZ - 82) < 4.4 || Math.hypot(pointX + 34.4, pointZ - 90.6) < 4.4;
  return isFountain || isSilo;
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
  fill(74, [-122, -76, -8, 56], 3, 16, 27, function isWood(x, z) {
    return (x < -96 && z < 48) || (x < -90 && z > 30 && z < 56) || z < 16 - (x + 76) * 0.1;
  });
  fill(26, [-150, -98, -10, 66], 4.5, 14, 24, function isWood(x, z) {
    return Math.hypot(x + 101, z - 58) > 8;
  });
  // Behind the silos.
  fill(20, [-32, 4, 78, 130], 3.6, 13, 25, function isWood(x, z) {
    return insideCliff(x, z) < -1 && !(z < 82 && x < -20) && !isBuiltOn(x, z) && Math.hypot((x - FIELD.x) / (FIELD.halfX + 3), (z - FIELD.z) / FIELD.halfZ) > 1.1;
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
    spruceGeometry(THREE, random, { boughs: countFor(quality, 70, 33, 26), crownFrom: 0.2, sides: countFor(quality, 7, 5, 3), hasCore: true }),
    spruceGeometry(THREE, random, { boughs: countFor(quality, 52, 21, 14), crownFrom: 0.4, sides: countFor(quality, 7, 5, 3), hasCore: true }),
    // For those that nobody comes close to.
    spruceGeometry(THREE, random, { boughs: countFor(quality, 26, 14, 9), crownFrom: 0.26, sides: 3, hasCore: true }),
  ];
  const stands = [[], [], []];
  trees.forEach(function plant(tree, index) {
    let kind = 0;
    if (index % 5 === 1 || index % 5 === 3) {
      kind = 1;
    }
    if (insideCliff(tree.x, tree.z) > 9 || tree.x < -97 || tree.z > 126) {
      kind = 2;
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
      mesh.castShadow = quality === "high" && kind < 2;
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
  const wantedBushes = countFor(quality, 180, 76, 32);
  for (let attempt = 0; attempt < wantedBushes * 30 && bushes.length < wantedBushes; attempt += 1) {
    const x = -124 + random() * 134;
    const z = -34 + random() * 182;
    const height = heightAt(x, z);
    const isByDitch = Math.abs(distanceToPath(DITCH, x, z) - DITCH_HALF - 2.4) < 1.6;
    const isByCliff = insideCliff(x, z) > -5.5 && insideCliff(x, z) < 0;
    const isScrub = fractalNoise(x * 0.06 + 3, z * 0.06, SEED + 50, 2) > 0.62;
    // The first look at the farm, from the jetty, stays open.
    const isBeforeJetty = x > -19 && x < 5 && z > -4 && z < 31;
    if (height > 0.5 && bareShare(x, z) < 0.3 && !isBeforeJetty && !isBuiltOn(x, z) && Math.hypot((x - FIELD.x) / FIELD.halfX, (z - FIELD.z) / FIELD.halfZ) > 0.98 && (isByDitch || isByCliff || isScrub)) {
      const size = 0.8 + random() * 1.3;
      let colour = new THREE.Color(0.78 + random() * 0.28, 0.82 + random() * 0.28, 0.7);
      if (random() < 0.22) {
        colour = new THREE.Color(1.05, 0.84, 0.6);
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

  addReeds(THREE, { group, quality, random, heightAt, material });
  addAmberTrees(THREE, { group, quality, random, heightAt, material });
  return trees;
}

// Reeds at the river's edge.
function addReeds(THREE, { group, quality, random, heightAt, material }) {
  const reeds = [];
  const wantedReeds = countFor(quality, 420, 240, 70);
  for (let attempt = 0; attempt < wantedReeds * 20 && reeds.length < wantedReeds; attempt += 1) {
    const x = -112 + random() * 90;
    const z = 68 + random() * 32;
    const away = distanceToPath(DITCH, x, z);
    if (away > DITCH_HALF - 0.9 && away < DITCH_HALF + 1 && fractalNoise(x * 0.2, z * 0.2, SEED + 95, 2) > 0.5 && !isBuiltOn(x, z)) {
      const tall = 0.8 + random() * 0.8;
      const tone = 0.5 + random() * 0.32;
      reeds.push({ x, y: Math.max(heightAt(x, z), 0.9) - 0.05, z, sx: tall * 0.9, sy: tall, sz: tall * 0.9, rotation: random() * 6.283, colour: new THREE.Color(tone * 0.86, tone, tone * 0.8) });
    }
  }
  for (const mesh of placeInSectors(THREE, group, cardGeometry(THREE, CELL.grass, 0.9, 2, 0.5, 0.06, 0.1), material, reeds, 1, [HOUSE.x, HOUSE.z])) {
    mesh.name = "around-grass";
  }
}

// The young trees with leaves going yellow, thin ones by the field, the shore's rock
// and the fence.
function addAmberTrees(THREE, { group, quality, random, heightAt, material }) {
  const places = [];
  for (const [x, z, tall] of [[-36, 122, 6.4], [-33, 126.6, 7.4], [-101, 116, 5.6], [-90, 141, 6], [-84, 144, 7.4], [-59, 143, 5.4], [-55, 146, 7], [-47, 141, 6], [-48, 97, 5], [-98, 106, 5], [-56, -7.6, 5], [-46.4, -9, 6], [-58, 10, 5], [-17.6, 9.6, 6.6], [-15.6, 13, 7.4], [-37, 74.6, 5], [-105, 128, 6.4], [-70, 146, 6]]) {
    for (let stem = 0; stem < countFor(quality, 2, 2, 1); stem += 1) {
      const pointX = x + stem * (random() - 0.5) * 3;
      const pointZ = z + stem * (random() - 0.5) * 3;
      const size = tall * (1 - stem * 0.3);
      const tone = 0.62 + random() * 0.24;
      places.push({ x: pointX, y: heightAt(pointX, pointZ) - 0.1, z: pointZ, sx: size * 0.72, sy: size, sz: size * 0.72, rotation: random() * 6.283, colour: new THREE.Color(tone, tone, tone * 0.9) });
    }
  }
  for (const mesh of placeInSectors(THREE, group, cardGeometry(THREE, CELL.crown, 1, 3, 0.8, 0.02), material, places, 1, [HOUSE.x, HOUSE.z])) {
    mesh.name = "around-amber-trees";
    mesh.castShadow = quality === "high";
  }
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

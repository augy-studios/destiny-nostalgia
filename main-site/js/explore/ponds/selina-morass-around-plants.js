// Explore: the forest and the small plants of the Selina Morass (see
// selina-morass-around.js): trees put down by the hundred, grass, ferns, broad
// and holed leaves, rosettes with orange tips, blue sprigs, cattails by the water
// and rafts of small leaves that float on it.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { addClump, addVine, makeCards, makeTreeModel } from "./selina-morass-around-leaves.js";
import { BLUFF, DRUM, HULL, HUT, LAND, LEDGE, MEADOW, POD, WATER, besideHut, besideSmallHull, heightAt, hutRadiusAt, wallAt } from "./selina-morass-around-plan.js";
import { smoothLine } from "./selina-morass-around-solid.js";
import { GIANT } from "./selina-morass-around-wood.js";

/* ------------------------------------------------------------------ */
/* The trees                                                            */
/* ------------------------------------------------------------------ */

// How the trees grow (see growTree). The first four stand near and are fine, the
// others fill the forest.
const SHAPES = [
  { height: 23, girth: 1.05, lean: [0.18, 0.05], split: 0.5, limbs: 7, spread: 8.6, clump: 4.4 },
  { height: 19, girth: 0.82, lean: [-0.12, 0.14], split: 0.46, limbs: 6, spread: 7.6, clump: 4.1 },
  { height: 26, girth: 1.3, lean: [0.05, -0.1], split: 0.55, limbs: 8, spread: 9.4, clump: 4.8 },
  { height: 12, girth: 0.3, lean: [0.2, 0.08], split: 0.52, limbs: 5, spread: 3.9, clump: 1.75 },
];
const FAR_SHAPES = [
  { height: 21, girth: 1, lean: [0.1, 0.05], split: 0.5, limbs: 6, spread: 7.6, clump: 4.9 },
  { height: 25, girth: 1.2, lean: [-0.08, 0.08], split: 0.55, limbs: 7, spread: 8.6, clump: 5.4 },
  { height: 17, girth: 0.8, lean: [0.04, -0.12], split: 0.45, limbs: 5, spread: 6.8, clump: 4.7 },
];
// The trees that stand near: shape, x, z, turn, size. The dark one close on the
// left of the meadow, the slender ones on the ledge and by the giant in the south
// are in the film.
const NEAR_TREES = [
  [0, -19.5, 13, 2.2, 1.02], [1, -29.4, -20.6, 1.2, 1.1], [2, -26.5, -39, 3, 1.04], [0, -1.2, 27.8, 0.9, 0.96],
  [3, 13.4, -42.4, 2.6, 1.05], [3, 15.6, -46.6, 0.4, 0.95], [3, 17.8, -38, 1.2, 1.15], [1, 24.6, -31.8, 4, 0.72], [0, 28.4, -9.6, 3.2, 0.72], [1, 21.4, 17.8, 2.8, 0.66], [3, 16.4, 21.4, 1, 1], [3, 25.4, -5.4, 2, 0.95],
  [2, 29.6, 23, 3.4, 0.62], [1, -36.8, -36.4, 1, 0.95], [3, 7.6, 42.4, 5, 1.05], [3, 6.2, 44, 0.2, 1.2], [3, 8.4, 44.4, 2.4, 0.95], [3, 6.6, 41.6, 3.8, 0.8],
  [0, 15.4, -61, 1.1, 0.9], [2, -42, 14, 1.6, 0.7], [1, -22.4, 30, 2.4, 0.8], [0, -11.6, -68, 0.8, 0.95], [1, -15.4, -56.6, 2.6, 0.9], [2, 42.6, 11.6, 1.2, 0.8], [1, 44, -2.6, 0.5, 0.86],
];

// Whether a tree of the forest may stand at a place: not in the clearing, on the
// hill, in the lit building, or in the gaps where only the mist is seen.
function isOpenGround(pointX, pointZ) {
  if (Math.pow((pointX + 5) / 31, 2) + Math.pow((pointZ + 8) / 46, 2) < 1) {
    return true;
  }
  const isHill = pointZ < -30 && pointZ > -84 && pointX > -13 && pointX < 13;
  const isSouthGap = pointZ > 24 && pointZ < 84 && Math.abs(pointX - 5 - (pointZ - 30) * 0.25) < 15;
  const isWayOut = pointX > 18 && pointX < 60 && Math.abs(pointZ - 5) < 8;
  const isCabin = Math.hypot(pointX + 25.5, pointZ + 47.5) < 8;
  return isHill || isSouthGap || isWayOut || isCabin || Math.hypot(pointX - GIANT.x, pointZ - GIANT.z) < 12;
}

// Puts trees down with `count` far ones. Returns the clumps of all as [x, y, z,
// wide], for the shade.
export async function plantForest(THREE, { group, random, quality, materials, breathe }) {
  const clumps = [];
  const upright = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const colour = new THREE.Color();

  // Puts one shape down at many places.
  function putDown(model, rows, name) {
    if (rows.length === 0) {
      return;
    }
    for (const [geometry, material, part] of [[model.wood, materials.solid, "wood"], [model.leaves, materials.leaf, "leaves"]]) {
      const mesh = new THREE.InstancedMesh(geometry, material, rows.length);
      mesh.name = "around-" + name + "-" + part;
      rows.forEach((row, index) => {
        spin.setFromAxisAngle(upright, row.turn);
        matrix.compose(new THREE.Vector3(row.x, row.y, row.z), spin, new THREE.Vector3(row.size, row.size * row.tall, row.size));
        mesh.setMatrixAt(index, matrix);
        if (part === "leaves") {
          mesh.setColorAt(index, colour.setRGB(row.tint[0], row.tint[1], row.tint[2]));
        }
      });
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    for (const row of rows) {
      const cosine = Math.cos(row.turn);
      const sine = Math.sin(row.turn);
      for (const spot of model.clumps) {
        clumps.push([row.x + (spot[0] * cosine + spot[2] * sine) * row.size, row.y + spot[1] * row.size, row.z + (-spot[0] * sine + spot[2] * cosine) * row.size, spot[3] * row.size]);
      }
    }
  }

  // A leaf's tint: the same teal green for all, a little apart.
  function tintOf() {
    const light = 0.86 + 0.26 * random();
    return [light * (0.92 + 0.16 * random()), light, light * (0.94 + 0.12 * random())];
  }

  const nearDetail = {
    steps: countFor(quality, 10, 7, 6), sides: countFor(quality, 12, 8, 7), limbSteps: countFor(quality, 6, 4, 4), limbSides: countFor(quality, 6, 4, 3),
    roots: countFor(quality, 7, 6, 4), cards: countFor(quality, 13, 8, 5), vines: countFor(quality, 14, 8, 6), ropes: 5,
  };
  for (let shape = 0; shape < SHAPES.length; shape += 1) {
    const model = makeTreeModel(THREE, random, SHAPES[shape], nearDetail);
    const rows = NEAR_TREES.filter((row) => { return row[0] === shape; }).map((row) => {
      return { x: row[1], y: heightAt(row[1], row[2]) - 0.15, z: row[2], turn: row[3], size: row[4], tall: 1, tint: tintOf() };
    });
    putDown(model, rows, "near-trees");
    await breathe();
  }

  // The forest: not on open ground, not in the water, never too close together.
  const taken = NEAR_TREES.filter((row) => { return row[0] !== 3; }).map((row) => { return [row[1], row[2]]; });
  const wanted = countFor(quality, 180, 124, 88);
  const wall = { behind: 0, height: 0 };
  const rows = [[], [], []];
  for (let attempt = 0; attempt < 6000 && taken.length < wanted + 18; attempt += 1) {
    const turn = random() * 6.283;
    const away = Math.sqrt(random()) * (LAND.radius - 9);
    const pointX = LAND.x + Math.cos(turn) * away;
    const pointZ = LAND.z + Math.sin(turn) * away;
    const height = heightAt(pointX, pointZ);
    wallAt(pointX, pointZ, wall);
    const isGood = height > 0.12 && !isOpenGround(pointX, pointZ) && Math.abs(wall.behind) > 2.6 && Math.hypot(pointX - HUT.x, pointZ - HUT.z) > 15;
    if (!isGood || taken.some((spot) => { return Math.hypot(spot[0] - pointX, spot[1] - pointZ) < 7.6; })) {
      continue;
    }
    taken.push([pointX, pointZ]);
    rows[attempt % 3].push({ x: pointX, y: height - 0.3, z: pointZ, turn: random() * 6.283, size: 0.78 + 0.42 * random(), tall: 0.9 + 0.25 * random(), tint: tintOf() });
  }
  const farDetail = {
    steps: countFor(quality, 5, 4, 3), sides: countFor(quality, 6, 4, 4), limbSteps: 2, limbSides: 3, roots: 0, cards: countFor(quality, 7, 6, 5), vines: countFor(quality, 6, 5, 3), ropes: 0,
  };
  for (let shape = 0; shape < FAR_SHAPES.length; shape += 1) {
    putDown(makeTreeModel(THREE, random, FAR_SHAPES[shape], farDetail), rows[shape], "forest");
    await breathe();
  }
  return clumps;
}

/* ------------------------------------------------------------------ */
/* Small plants                                                         */
/* ------------------------------------------------------------------ */

const PLAIN = [1, 1, 1];

// A rosette of ferns or broad leaves, about 1 metre high.
function makeRosette(THREE, random, cell, leaves, wide, isSteep) {
  const cards = makeCards();
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const turn = (leaf / leaves) * 6.283 + random() * 0.6;
    let lean = 0.75 + 0.45 * random();
    if (isSteep) {
      lean = 0.35 + 0.5 * random();
    }
    const long = 0.85 + 0.45 * random();
    const wayX = Math.cos(turn);
    const wayZ = Math.sin(turn);
    const light = 0.85 + 0.35 * random();
    cards.card([wayX * 0.05, 0, wayZ * 0.05], [wayX * Math.sin(lean) * long, Math.cos(lean) * long * 0.8, wayZ * Math.sin(lean) * long], [-wayZ * wide * long, 0, wayX * wide * long], {
      cell, normal: [wayX * 0.35, 0.9, wayZ * 0.35], tint: [light, light, light], open: 0.5, topOpen: 1, bend: [0, 0.24 * long, 0],
    });
  }
  return cards.finish(THREE);
}

// Two or three upright cards that cross.
function makeTuft(THREE, cell, sheets, wide) {
  const cards = makeCards();
  for (let sheet = 0; sheet < sheets; sheet += 1) {
    const turn = (sheet / sheets) * Math.PI + 0.3;
    cards.card([0, -0.04, 0], [0, 1, 0], [Math.cos(turn) * wide, 0, Math.sin(turn) * wide], { cell, normal: [0, 1, 0], tint: PLAIN, open: 0.55, topOpen: 1 });
  }
  return cards.finish(THREE);
}

// Whether a place is on the lit meadow south of the marsh.
function isMeadow(pointX, pointZ) {
  return Math.hypot((pointX - MEADOW.x) / MEADOW.wide, (pointZ - MEADOW.z) / MEADOW.deep) < 1;
}

// Puts down the small plants. `isFree(x, z)` says whether no rock lies there and
// `perches` are places on the arches. Returns the meshes, for setQuality.
export async function plantSmall(THREE, { group, random, quality, materials, isFree, perches, breathe }) {
  const meshes = [];
  const upright = new THREE.Vector3(0, 1, 0);
  const spin = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const colour = new THREE.Color();

  // Makes one mesh out of rows of { x, y, z, size, tall, tint, turn }.
  function putDown(geometry, rows, name) {
    const mesh = new THREE.InstancedMesh(geometry, materials.leaf, rows.length);
    mesh.name = "around-" + name;
    rows.forEach((row, index) => {
      let turn = row.turn;
      if (turn === undefined) {
        turn = random() * 6.283;
      }
      spin.setFromAxisAngle(upright, turn);
      matrix.compose(new THREE.Vector3(row.x, row.y, row.z), spin, new THREE.Vector3(row.size, row.size * row.tall, row.size));
      mesh.setMatrixAt(index, matrix);
      const light = 0.85 + 0.3 * random();
      mesh.setColorAt(index, colour.setRGB(row.tint[0] * light, row.tint[1] * light, row.tint[2] * light));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
    meshes.push(mesh);
  }

  // Looks for places on land: most near the start, fewer the further out. Plants
  // that are tall keep off the meadow.
  function findPlaces(count, seed, least, most, share, reach, isTall = true) {
    const found = [];
    for (let attempt = 0; attempt < count * 9 && found.length < count; attempt += 1) {
      const turn = random() * 6.283;
      const away = Math.pow(random(), 0.72) * reach;
      const pointX = -3 + Math.cos(turn) * away * 0.85;
      const pointZ = -8 + Math.sin(turn) * away;
      const height = heightAt(pointX, pointZ);
      if (height < least || height > most || fractalNoise(pointX * 0.16 + seed, pointZ * 0.16 + seed, 971, 2) < 1 - share || Math.hypot(pointX - HUT.x, pointZ - HUT.z) < HUT.radius + 0.6 || Math.hypot(pointX - HULL.x, pointZ - HULL.z) < 4 || Math.hypot(pointX - POD.x, pointZ - POD.z) < 3.4 || !isFree(pointX, pointZ)) {
        continue;
      }
      // The meadow is short grass, with little else in it.
      if (isTall && isMeadow(pointX, pointZ) && random() < 0.86) {
        continue;
      }
      found.push([pointX, height, pointZ, away]);
    }
    return found;
  }

  const grass = findPlaces(countFor(quality, 6800, 3500, 1200), 20, 0.02, 20, 0.64, 64, false).map(([x, y, z, away]) => {
    const size = 0.2 + 0.24 * random() + away * 0.005;
    if (isMeadow(x, z)) {
      return { x, y: y - 0.03, z, size: size * 0.8, tall: 0.6 + 0.4 * random(), tint: [1.24, 1.34, 1.12] };
    }
    return { x, y: y - 0.03, z, size, tall: 0.7 + 0.6 * random(), tint: [0.98, 1.04, 0.95] };
  });
  // The meadow has more of it, short and light, down to its last blade by the water.
  for (let index = 0; index < countFor(quality, 1500, 650, 520); index += 1) {
    const turn = random() * 6.283;
    const away = Math.sqrt(random());
    const x = MEADOW.x + Math.cos(turn) * away * MEADOW.wide;
    const z = MEADOW.z + Math.sin(turn) * away * MEADOW.deep;
    const y = heightAt(x, z);
    if (y > 0.02 && isFree(x, z)) {
      grass.unshift({ x, y: y - 0.03, z, size: 0.17 + 0.2 * random(), tall: 0.65 + 0.5 * random(), tint: [1.3, 1.4, 1.14] });
    }
  }
  putDown(makeTuft(THREE, "grass", 2, 0.75), grass, "grass");
  await breathe();

  // Blue sprigs, thick in the grass by the water and under the sign.
  const sprigs = findPlaces(countFor(quality, 330, 190, 70), 50, 0, 1.4, 0.5, 40).map(([x, y, z]) => {
    return { x, y: y - 0.03, z, size: 0.5 + 0.4 * random(), tall: 1.1, tint: PLAIN };
  });
  for (let index = 0; index < countFor(quality, 46, 30, 14); index += 1) {
    const turn = DRUM.signTurn + (random() - 0.5) * 1.3;
    const away = DRUM.radius + 0.5 + 2.2 * random();
    const x = DRUM.x + Math.sin(turn) * away;
    const z = DRUM.z + Math.cos(turn) * away;
    sprigs.push({ x, y: heightAt(x, z) - 0.03, z, size: 0.6 + 0.4 * random(), tall: 1.1, tint: PLAIN });
  }
  putDown(makeTuft(THREE, "sprig", 2, 0.27), sprigs, "sprigs");
  // Cattails stand at the water's edge, in small groups.
  const cattails = [];
  const wantedCattails = countFor(quality, 110, 70, 30);
  for (let attempt = 0; attempt < 9000 && cattails.length < wantedCattails; attempt += 1) {
    const x = -24 + random() * 46;
    const z = -20 + random() * 64;
    const y = heightAt(x, z);
    if (y < 0.16 && y > -0.4 && fractalNoise(x * 0.4 + 70, z * 0.4 + 70, 977, 2) > 0.62 && isFree(x, z)) {
      cattails.push({ x, y: Math.max(y, WATER - 0.12) - 0.03, z, size: 0.85 + 0.65 * random(), tall: 1.25, tint: [0.95, 1, 1] });
    }
  }
  // Those before the meadow's cairn are in the film.
  for (const [x, z] of [[3.4, 16.2], [4, 16.6], [2.6, 16.8], [4.5, 15.6], [0.2, 15.4], [5.4, 16.4], [-1.2, 15.6]]) {
    cattails.push({ x, y: heightAt(x, z) - 0.03, z, size: 1.1 + 0.4 * random(), tall: 1.25, tint: [1.1, 1.1, 1.1] });
  }
  putDown(makeTuft(THREE, "cattail", 2, 0.27), cattails, "cattails");
  await breathe();

  // A few ferns by the paths; broad and holed leaves by the rocks; rosettes with
  // orange tips on roots, roofs and in the meadow.
  const ferns = findPlaces(countFor(quality, 120, 60, 30), 90, 0.12, 20, 0.44, 46).map(([x, y, z]) => {
    return { x, y: y - 0.05, z, size: 0.6 + 0.7 * random(), tall: 1, tint: [0.95, 1, 0.92] };
  });
  const broads = findPlaces(countFor(quality, 130, 64, 32), 130, 0.1, 20, 0.44, 44).map(([x, y, z]) => {
    return { x, y: y - 0.05, z, size: 0.45 + 0.65 * random(), tall: 1.05, tint: [0.92, 1, 0.95] };
  });
  const straps = findPlaces(countFor(quality, 90, 48, 26), 170, 0.1, 20, 0.44, 40).map(([x, y, z]) => {
    return { x, y: y - 0.05, z, size: 0.6 + 0.7 * random(), tall: 0.95, tint: [1, 1, 1] };
  });
  const holed = findPlaces(countFor(quality, 36, 24, 12), 210, 0.1, 20, 0.42, 46).map(([x, y, z]) => {
    return { x, y: y - 0.05, z, size: 0.8 + 0.6 * random(), tall: 1, tint: [0.95, 1.05, 0.95] };
  });
  // By hand: before the camera of the film's first picture, and along the lane.
  for (const [x, z, size] of [[5.6, 25.4, 1.25], [6.6, 24.6, 1], [4.4, 24.8, 0.9], [-4.2, 17.4, 1.1], [-6.2, 15.8, 1]]) {
    straps.unshift({ x, y: heightAt(x, z) - 0.05, z, size, tall: 0.95, tint: [1.12, 1.12, 1.1] });
  }
  for (const [x, z, size] of [[8.6, 24.6, 1.3], [9, 21, 1.2], [5.9, -23, 1.5], [5.4, -28.6, 1.2], [6, -33.4, 1.4], [8.8, -20.6, 1.5], [-23.4, 8.8, 1.4], [-22.6, 9.6, 1.2], [-24.8, 11.4, 1.5]]) {
    holed.unshift({ x, y: heightAt(x, z) - 0.05, z, size, tall: 1, tint: [1.25, 1.3, 1.1] });
  }
  perches.forEach(([x, y, z], index) => {
    const row = { x, y: y - 0.08, z, size: 0.5 + 0.6 * random(), tall: 0.9, tint: [1.05, 1.08, 1] };
    if (index % 4 === 0) {
      ferns.push(row);
    } else {
      straps.push(row);
    }
  });
  for (let index = 0; index < 40; index += 1) {
    const turn = -1.5 + index * 0.17 + random() * 0.1;
    const above = 6.2 + 7.4 * ((index * 0.618) % 1);
    const [x, z] = besideHut(turn, hutRadiusAt(above) + 0.12);
    const isBeforeWindow = Math.abs(turn - HUT.windowTurn) < 0.42 && above < 11.6;
    if (!isBeforeWindow) {
      const row = { x, y: HUT.floor + above - 0.06, z, size: 0.45 + 0.6 * random(), tall: 0.95, tint: [1.05, 1.08, 1] };
      if (index % 5 === 0) {
        broads.push(row);
      } else {
        straps.push(row);
      }
    }
  }
  // Big ones droop over the roofs of the two small hulls, their tips orange.
  for (const [hull, rows] of [
    [HULL, [[-0.3, 3.1, 2], [0.5, 2.75, 1.9], [-1, 2.8, 1.7], [0.15, 3.85, 1.7], [1.3, 3.2, 1.6], [2.4, 3.3, 1.5], [-2, 3.2, 1.6]]],
    [POD, [[0.35, 3, 1.8], [-0.45, 2.75, 1.7], [-0.05, 3.7, 1.6], [1.1, 2.9, 1.5], [-1.4, 3, 1.5], [2.7, 3.2, 1.4]]],
  ]) {
    for (const [turn, above, size] of rows) {
      const [x, y, z] = besideSmallHull(hull, turn, above, -0.05);
      // First in the row, so that they stay when a slow device thins the plants.
      straps.unshift({ x, y, z, size, tall: 0.7, tint: [1.3, 1.22, 1.1] });
    }
  }
  // And a few by the yellow sign.
  for (const [turn, above, size] of [[2.34, 2.7, 1.3], [2.3, 1.5, 1], [1.5, 4.3, 1.1], [2.05, 5.6, 1]]) {
    const away = DRUM.radius + 0.02;
    broads.unshift({ x: DRUM.x + Math.sin(turn) * away, y: 0.4 + above, z: DRUM.z + Math.cos(turn) * away, size, tall: 0.9, tint: [1.15, 1.2, 1.05] });
  }
  putDown(makeRosette(THREE, random, "fern", countFor(quality, 9, 7, 5), 0.24, false), ferns, "ferns");
  putDown(makeRosette(THREE, random, "broad", countFor(quality, 7, 6, 4), 0.27, true), broads, "broad-leaves");
  putDown(makeRosette(THREE, random, "strap", countFor(quality, 10, 8, 5), 0.24, false), straps, "straps");
  putDown(makeRosette(THREE, random, "holed", countFor(quality, 5, 4, 3), 0.5, true), holed, "holed-leaves");
  await breathe();

  // Rafts of small leaves, most of them near the banks.
  const cards = makeCards();
  const wanted = countFor(quality, 120, 90, 48);
  let made = 0;
  for (let attempt = 0; attempt < 7000 && made < wanted; attempt += 1) {
    const x = -24 + random() * 52;
    const z = -20 + random() * 64;
    const depth = WATER - heightAt(x, z);
    if (depth > 0.1 && (depth < 0.44 || attempt % 9 === 0) && fractalNoise(x * 0.3 + 30, z * 0.3 + 30, 983, 2) > 0.5) {
      const turn = random() * 6.283;
      const size = 0.45 + 1.1 * random();
      const wide = size * (0.6 + 0.4 * random());
      // Each lies a hair above the last, so that no two share a plane.
      const lift = WATER + 0.016 + (made % 40) * 0.0014;
      cards.card([x - Math.cos(turn) * size, lift, z - Math.sin(turn) * size], [Math.cos(turn) * size * 2, 0, Math.sin(turn) * size * 2], [-Math.sin(turn) * wide, 0, Math.cos(turn) * wide], { cell: "raft", normal: [0, 1, 0], tint: [0.85, 0.95, 0.85], open: 0.95, isLooseTop: false });
      made += 1;
    }
  }
  const floating = new THREE.Mesh(cards.finish(THREE), materials.leaf);
  floating.name = "around-floating";
  group.add(floating);
  return meshes;
}

/* ------------------------------------------------------------------ */
/* Things by hand                                                       */
/* ------------------------------------------------------------------ */

// Vines and moss that hang from the lips of the rock. `lips` are places on the
// edge as [x, y, z, turn].
export function hangFromRock(cards, random, lips) {
  lips.forEach(([x, y, z, turn], index) => {
    let cell = "beard";
    if (index % 3 === 0) {
      cell = "vine";
    }
    addVine(cards, [x, y, z], 1.8 + 4.2 * random() * random() + 0.6, 0.8 + 0.7 * random(), turn, cell, 0.85 + 0.25 * random());
  });
}

// The dark shrubs on the flat tops of the ledge and the bluff, near the way out.
export function addShrubs(cards, random, count) {
  for (const [wall, from, to] of [[LEDGE, 0.34, 0.86], [BLUFF, 0.14, 0.76]]) {
    const lineAt = smoothLine(wall);
    for (let shrub = 0; shrub < 15; shrub += 1) {
      const share = from + ((to - from) * (shrub + random() * 0.7)) / 15;
      const here = lineAt(share);
      const ahead = lineAt(Math.min(1, share + 0.01));
      const long = Math.max(0.001, Math.hypot(ahead[0] - here[0], ahead[1] - here[1]));
      const inward = 0.4 + 2.2 * random();
      const x = here[0] + ((ahead[1] - here[1]) / long) * inward;
      const z = here[1] - ((ahead[0] - here[0]) / long) * inward;
      const wide = 1.3 + 1.1 * random();
      addClump(cards, [x, here[2] + 0.7 + 0.3 * wide, z], wide, count, random, [0.6, 0.66, 0.62]);
    }
  }
}

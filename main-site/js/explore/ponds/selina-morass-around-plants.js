// Explore: the forest and the small plants of the Selina Morass (see
// selina-morass-around.js): trees put down by the hundred, grass, ferns, broad
// leaves, blue flowers, reeds in the water and leaves that float on it.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";
import { addVine, makeCards, makeTreeModel } from "./selina-morass-around-leaves.js";
import { FALL, HULL, HUT, LAND, WATER, besideHut, heightAt, hutRadiusAt, wallAt } from "./selina-morass-around-plan.js";
import { addRoot, makeHeap } from "./selina-morass-around-solid.js";

/* ------------------------------------------------------------------ */
/* The trees                                                            */
/* ------------------------------------------------------------------ */

// How the trees grow (see growTree). The first four stand near and are fine, the
// others fill the forest.
const SHAPES = [
  { height: 23, girth: 1.05, lean: [0.18, 0.05], split: 0.5, limbs: 7, spread: 8.6, clump: 3.5 },
  { height: 19, girth: 0.82, lean: [-0.12, 0.14], split: 0.46, limbs: 6, spread: 7.6, clump: 3.2 },
  { height: 26, girth: 1.3, lean: [0.05, -0.1], split: 0.55, limbs: 8, spread: 9.4, clump: 3.8 },
  { height: 12, girth: 0.3, lean: [0.2, 0.08], split: 0.52, limbs: 5, spread: 3.9, clump: 1.75 },
];
const FAR_SHAPES = [
  { height: 21, girth: 1, lean: [0.1, 0.05], split: 0.5, limbs: 6, spread: 7.6, clump: 4 },
  { height: 25, girth: 1.2, lean: [-0.08, 0.08], split: 0.55, limbs: 7, spread: 8.6, clump: 4.4 },
  { height: 17, girth: 0.8, lean: [0.04, -0.12], split: 0.45, limbs: 5, spread: 6.8, clump: 3.8 },
];
// The trees that stand near: shape, x, z, turn, size. The two slender ones on the
// ledge and the one behind the hut are in the pictures.
const NEAR_TREES = [
  [0, -18.5, 13.5, 2.2, 0.98], [2, -30, 9, 0.4, 0.92], [1, -28.8, -19.6, 1.2, 1.08], [2, -24.5, -40.5, 3, 1.04], [0, -9.5, -47, 5.2, 1.05], [1, 1, -52, 0.3, 1.05],
  [3, 13.4, -42.4, 2.6, 1.05], [3, 15.6, -46.6, 0.4, 0.95], [3, 17.8, -38, 1.2, 1.15], [1, 24.6, -31.8, 4, 0.72], [1, 25.4, 5.6, 2.8, 0.86], [0, 27.4, -8.6, 3.2, 0.72],
  [0, 13.4, 18.6, 3.6, 0.94], [1, -13.4, 28, 0.8, 1.05], [2, 27.6, 17, 3.4, 0.62], [1, -36.8, -36.4, 1, 0.95], [3, -3.4, 47.6, 5, 0.9], [3, 8.4, 46.8, 0.2, 1],
  [0, 15.4, -61, 1.1, 0.9], [1, -14.6, -58, 2, 0.96], [2, -40, 9, 1.6, 0.6], [1, -20.8, 25.2, 2.4, 0.86],
];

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
    steps: countFor(quality, 13, 10, 6), sides: countFor(quality, 14, 11, 7), limbSteps: countFor(quality, 9, 7, 4), limbSides: countFor(quality, 6, 5, 3),
    roots: countFor(quality, 7, 6, 4), cards: countFor(quality, 15, 9, 5), vines: countFor(quality, 14, 10, 6), ropes: 5,
  };
  for (let shape = 0; shape < SHAPES.length; shape += 1) {
    const model = makeTreeModel(THREE, random, SHAPES[shape], nearDetail);
    const rows = NEAR_TREES.filter((row) => { return row[0] === shape; }).map((row) => {
      return { x: row[1], y: heightAt(row[1], row[2]) - 0.15, z: row[2], turn: row[3], size: row[4], tall: 1, tint: tintOf() };
    });
    putDown(model, rows, "near-trees");
    await breathe();
  }

  // The forest: not in the clearing, not in the water, never too close together.
  const taken = NEAR_TREES.filter((row) => { return row[0] !== 3; }).map((row) => { return [row[1], row[2]]; });
  const wanted = countFor(quality, 190, 150, 88);
  const wall = { behind: 0, height: 0 };
  const rows = [[], [], []];
  for (let attempt = 0; attempt < 6000 && taken.length < wanted + 18; attempt += 1) {
    const turn = random() * 6.283;
    const away = Math.sqrt(random()) * (LAND.radius - 9);
    const pointX = LAND.x + Math.cos(turn) * away;
    const pointZ = LAND.z + Math.sin(turn) * away;
    const height = heightAt(pointX, pointZ);
    const inClearing = Math.pow((pointX + 5) / 31, 2) + Math.pow((pointZ + 8) / 46, 2) < 1;
    // The way north along the water stays open, or there would be no far mist.
    const onWay = pointZ < -30 && Math.abs(pointX - 5) < 8 && pointZ > -80;
    wallAt(pointX, pointZ, wall);
    const isGood = height > 0.25 && !inClearing && !onWay && Math.abs(wall.behind) > 2.6 && Math.hypot(pointX - HUT.x, pointZ - HUT.z) > 15 && Math.hypot(pointX + 25.5, pointZ + 47.5) > 8;
    if (!isGood || taken.some((spot) => { return Math.hypot(spot[0] - pointX, spot[1] - pointZ) < 7.6; })) {
      continue;
    }
    taken.push([pointX, pointZ]);
    rows[attempt % 3].push({ x: pointX, y: height - 0.3, z: pointZ, turn: random() * 6.283, size: 0.78 + 0.42 * random(), tall: 0.9 + 0.25 * random(), tint: tintOf() });
  }
  const farDetail = {
    steps: countFor(quality, 6, 4, 3), sides: countFor(quality, 7, 5, 4), limbSteps: 2, limbSides: 3, roots: 0, cards: countFor(quality, 8, 6, 5), vines: countFor(quality, 7, 5, 3), ropes: 0,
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

  // Looks for places on land: most near the start, fewer the further out.
  function findPlaces(count, seed, least, most, share, reach) {
    const found = [];
    for (let attempt = 0; attempt < count * 9 && found.length < count; attempt += 1) {
      const turn = random() * 6.283;
      const away = Math.pow(random(), 0.72) * reach;
      const pointX = -3 + Math.cos(turn) * away * 0.85;
      const pointZ = -8 + Math.sin(turn) * away;
      const height = heightAt(pointX, pointZ);
      if (height < least || height > most || fractalNoise(pointX * 0.16 + seed, pointZ * 0.16 + seed, 971, 2) < 1 - share || Math.hypot(pointX - HUT.x, pointZ - HUT.z) < HUT.radius + 0.6 || Math.hypot(pointX - HULL.x, pointZ - HULL.z) < 4 || !isFree(pointX, pointZ)) {
        continue;
      }
      found.push([pointX, height, pointZ, away]);
    }
    return found;
  }

  const grass = findPlaces(countFor(quality, 9000, 4600, 1100), 20, 0.02, 20, 0.62, 58).map(([x, y, z, away]) => {
    const size = 0.2 + 0.24 * random() + away * 0.005;
    return { x, y: y - 0.03, z, size, tall: 0.7 + 0.6 * random(), tint: [0.92, 0.98, 0.9] };
  });
  putDown(makeTuft(THREE, "grass", 2, 0.75), grass, "grass");
  await breathe();

  const flowers = findPlaces(countFor(quality, 620, 330, 110), 50, 0, 1.6, 0.5, 40).map(([x, y, z]) => {
    return { x, y: y - 0.03, z, size: 0.45 + 0.45 * random(), tall: 1.1, tint: [0.95, 1, 1.1] };
  });
  // Reeds stand in the shallow water.
  for (let attempt = 0; attempt < 5000 && flowers.length < countFor(quality, 860, 470, 160); attempt += 1) {
    const x = -16 + random() * 34;
    const z = -62 + random() * 84;
    const y = heightAt(x, z);
    if (y < -0.08 && y > -0.5 && fractalNoise(x * 0.3 + 70, z * 0.3 + 70, 977, 2) > 0.54) {
      flowers.push({ x, y: Math.max(y, WATER - 0.12), z, size: 0.6 + 0.5 * random(), tall: 1.35, tint: [0.8, 0.95, 0.95] });
    }
  }
  putDown(makeTuft(THREE, "flower", 2, 0.42), flowers, "flowers");
  await breathe();

  // Ferns by the path, on the arches, on the hut and along the lip of the ledge.
  const ferns = findPlaces(countFor(quality, 250, 150, 56), 90, 0.12, 20, 0.46, 46).map(([x, y, z]) => {
    return { x, y: y - 0.05, z, size: 0.6 + 0.75 * random(), tall: 1, tint: [0.95, 1, 0.92] };
  });
  const broads = findPlaces(countFor(quality, 170, 100, 40), 130, 0.1, 20, 0.44, 42).filter(([x, , z]) => { return Math.hypot(x, z - 2) > 5.5; }).map(([x, y, z]) => {
    return { x, y: y - 0.05, z, size: 0.35 + 0.6 * random(), tall: 1.05, tint: [0.92, 1, 0.95] };
  });
  perches.forEach(([x, y, z], index) => {
    const row = { x, y: y - 0.08, z, size: 0.55 + 0.6 * random(), tall: 1, tint: [1, 1.05, 0.95] };
    if (index % 3 === 0) {
      broads.push(row);
    } else {
      ferns.push(row);
    }
  });
  for (let index = 0; index < 34; index += 1) {
    const turn = -1.5 + index * 0.17 + random() * 0.1;
    const above = 6.6 + 6.8 * ((index * 0.618) % 1);
    const [x, z] = besideHut(turn, hutRadiusAt(above) - 0.02);
    const isBeforeWindow = Math.abs(turn - HUT.windowTurn) < 0.42 && above < 11.6;
    if (!isBeforeWindow) {
      const row = { x, y: HUT.floor + above - 0.06, z, size: 0.4 + 0.5 * random(), tall: 1, tint: [1, 1.05, 0.9] };
      if (index % 2 === 0) {
        broads.push(row);
      } else {
        ferns.push(row);
      }
    }
  }
  putDown(makeRosette(THREE, random, "fern", countFor(quality, 9, 7, 5), 0.24, false), ferns, "ferns");
  putDown(makeRosette(THREE, random, "broad", countFor(quality, 7, 6, 4), 0.27, true), broads, "broad-leaves");
  await breathe();

  // Leaves that float where the water is still.
  const cards = makeCards();
  const wanted = countFor(quality, 260, 170, 70);
  let made = 0;
  for (let attempt = 0; attempt < 5000 && made < wanted; attempt += 1) {
    const x = -24 + random() * 36;
    const z = -48 + random() * 66;
    if (heightAt(x, z) < -0.42 && fractalNoise(x * 0.35 + 30, z * 0.35 + 30, 983, 2) > 0.5) {
      const turn = random() * 6.283;
      const size = 0.11 + 0.16 * random();
      cards.card([x, WATER + 0.035, z], [Math.cos(turn) * size * 2, 0.004, Math.sin(turn) * size * 2], [-Math.sin(turn) * size, 0, Math.cos(turn) * size], { cell: "broad", normal: [0, 1, 0], tint: [0.8, 0.9, 0.85], open: 0.9, isLooseTop: false });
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

// The palms by the fall, as the picture of the way in has them: x, z, height and
// which way they lean.
const PALMS = [[4.6, 39.4, 8.6, 0.5], [6.4, 40.6, 6.2, 1.6], [-1.2, 40.4, 5, -0.8], [-4.2, 38.6, 3.4, -1.6]];

export function addPalms(wood, cards, random) {
  for (const [pointX, pointZ, tall, way] of PALMS) {
    const foot = heightAt(pointX, pointZ);
    const leanX = Math.sin(way) * tall * 0.24;
    const leanZ = -Math.cos(way) * tall * 0.16;
    const line = [];
    for (let joint = 0; joint <= 4; joint += 1) {
      const share = joint / 4;
      line.push([pointX + leanX * share * share, foot - 0.3 + tall * share, pointZ + leanZ * share * share, 0.2 * (1 - 0.45 * share) + 0.012 * tall]);
    }
    addRoot(wood, line, { steps: 9, sides: 7, moss: 0.4, tone: 0.8 });
    const top = line[4];
    for (let frond = 0; frond < 13; frond += 1) {
      const turn = (frond / 13) * 6.283 * 2 + random() * 0.4;
      const lift = 0.75 - 0.9 * (frond / 13) + random() * 0.2;
      const long = tall * 0.3 + 1.1;
      const light = 0.95 + 0.4 * random();
      cards.card([top[0], top[1], top[2]], [Math.cos(turn) * long, lift * long * 0.55 - 0.5, Math.sin(turn) * long], [-Math.sin(turn) * long * 0.24, 0, Math.cos(turn) * long * 0.24], {
        cell: "fern", normal: [Math.cos(turn) * 0.3, 0.9, Math.sin(turn) * 0.3], tint: [light * 0.86, light * 0.86, light * 0.66], open: 0.8, topOpen: 1, bend: [0, 0.16 * long + 0.25, 0],
      });
    }
  }
}

// Vines and moss that hang from the lip of the ledge and down the west cliff.
// `lips` are places on the edge as [x, y, z, turn].
export function hangFromRock(cards, random, lips) {
  lips.forEach(([x, y, z, turn], index) => {
    let cell = "beard";
    if (index % 3 === 0) {
      cell = "vine";
    }
    if (Math.hypot(x - FALL.x, z - FALL.z) > 3) {
      addVine(cards, [x, y, z], 1.8 + 5 * random() * random() + 0.6, 0.8 + 0.7 * random(), turn, cell, 0.85 + 0.25 * random());
    }
  });
}

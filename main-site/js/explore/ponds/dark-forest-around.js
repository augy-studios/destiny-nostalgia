// Explore: the whole of the Dark Forest round its fishing spot: the wide blue marsh with the
// white shard at the end of a muddy bar, the broken Shard over the wood behind it, the black
// slope on the right, and behind one a backwater, two great trees with a log between them,
// a railway tank wagon to stand on, a green glade, and a clearing and a stream between
// rocks on the left.
//
// The pond (js/fishing/ponds/dark-forest.js) paints most of this on far sheets, for one
// who stands still. Here only its water, its sky's dome and its weather stay; everything
// else is built again.
//
// The front, the backwater, the bank and the tank wagon follow a walk through the real
// place. Where that walk never looked, the same black wood quietly goes on.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { makeGround } from "./dark-forest-around-land.js";
import { makeCardMaterial, makeFarMaterial, makeLandMaterial, makeShared, makeSolidMaterial, tintMist } from "./dark-forest-around-look.js";
import { paintGrains, paintSprays } from "./dark-forest-around-paint.js";
import { addDeadWood } from "./dark-forest-around-dead.js";
import { addCrystals, addFragment, fragmentTop } from "./dark-forest-around-fragment.js";
import { STEPS, STREAM, WATER, awayFrom } from "./dark-forest-around-plan.js";
import { hillHeight, makeHills, makeShard, sowHills } from "./dark-forest-around-shard.js";
import { makeBlossom, makeDrift, sowPlants } from "./dark-forest-around-small.js";
import { HANGING_PLACE, HANGING_WAY, addBoulders, makeHanging } from "./dark-forest-around-stone.js";
import { addTank } from "./dark-forest-around-tank.js";
import { addThings, isClearOfThings } from "./dark-forest-around-things.js";
import { ATLAS_GRID, growKinds, makeBasket, makeFarTrees, makeNearField, paintAtlas, skinSprays, skinTree, skinTwigs, sowWood, wrapLimb } from "./dark-forest-around-trees.js";
import { MIRROR_LAYER, makeMarsh, makeStream, openSky } from "./dark-forest-around-water.js";

const SEED = 8117;

// Trees of the common kinds that have a place of their own: [x, z, kind, scale, turn, how much
// they are drawn out]. Kinds 8 and 9 are spruces, 10 and 11 the tall ones with hooks.
const CHOSEN_TREES = [
  // Old spruces behind the shard, black against the white sky, and lower ones between the
  // hooked trunks left of them.
  [8.8, -53.4, 8, 1.2, 0.3, 1.5], [11.6, -47.8, 9, 1.3, 1.7, 1.55], [13.8, -53, 8, 1.3, 2.9, 1.5], [16.8, -48.4, 8, 1.25, 4, 1.4], [19.6, -53.6, 9, 1.5, 0.8, 1.55], [21, -46.4, 8, 1.2, 5, 1.5], [24.6, -52.4, 8, 1.35, 1, 1.5], [26.8, -46, 9, 1.45, 2.1, 1.5], [29.4, -51, 8, 1.3, 3.3, 1.5],
  [25.2, -41.4, 9, 1.4, 5.2, 1.5], [30.4, -42.6, 8, 1.3, 0.9, 1.45], [33.6, -46.8, 8, 1.35, 4.4, 1.5], [18.2, -43.6, 9, 1.2, 0.5, 1.4], [35.4, -38.2, 8, 1.2, 1.5, 1.5], [31.8, -36.2, 9, 1.3, 2.7, 1.45],
  [-6.4, -52.4, 9, 0.9, 1.1, 1.3], [-2.2, -47.8, 9, 0.8, 2.4, 1.3], [1.4, -52.6, 8, 0.85, 0.6, 1.3], [4.4, -48.2, 9, 0.95, 3.6, 1.35], [6.4, -54, 8, 1, 0, 1.4], [-8.4, -48.8, 6, 1.1, 5, 1.2], [0, -53.8, 6, 1.4, 2, 1.2], [5.8, -51.6, 6, 1.5, 2, 1.2],
  // The dark wall of the wood on the right.
  [36.4, -30.6, 8, 1.3, 0.4, 1.45], [35.2, -25, 9, 1.4, 2, 1.5], [37.6, -17.6, 8, 1.25, 3.1, 1.45], [35.6, -13.4, 8, 1.35, 1.4, 1.45], [33.6, -8.8, 9, 1.3, 0.3, 1.5], [32.8, -1.8, 8, 1.2, 1.7, 1.45], [35.4, 4.4, 9, 1.35, 2.9, 1.5], [39.4, 9.4, 8, 1.3, 4, 1.45], [37.2, 13.6, 9, 1.25, 0.8, 1.5], [40, 19.6, 8, 1.25, 5, 1.45], [38.2, 25.4, 9, 1.35, 1, 1.45],
  // The dark wood on the left.
  [-36.6, -6.2, 8, 1.2, 1, 1.4], [-39.4, -11.8, 9, 1.35, 2.2, 1.45], [-34.2, -1.6, 9, 1.2, 0.9, 1.45], [-41.6, -4.4, 8, 1.3, 1.9, 1.45], [-37.4, 3.4, 8, 1.2, 4.2, 1.45], [-32.6, 5.6, 7, 1.3, 1, 1.1], [-35.6, -15.8, 7, 1.35, 2.6, 1.1], [-31.6, 0.8, 0, 1.05, 0.2, 1.1], [-42.8, -17.4, 8, 1.25, 0.4, 1.45], [-28.6, 8.4, 5, 1.1, 3, 1.1],
  // Round the backwater and on the way to the tank wagon.
  [-3.6, 17.4, 0, 0.95, 4.2, 1], [-1.4, 26.4, 5, 1.05, 1, 1.1], [3.4, 34, 7, 1.05, 0.4, 1.1], [11.4, 41.2, 3, 1.15, 2.6, 1.1], [40.2, 40.6, 0, 1, 0.2, 1], [41.4, 53, 4, 0.95, 1.4, 1], [40.6, 66, 0, 1.15, 5.1, 1.05], [36.4, 74.4, 7, 1.2, 2.3, 1.1], [15.4, 76.8, 5, 1.15, 1.2, 1.1], [24.4, 77.6, 0, 1.2, 4.6, 1.05], [36.4, 32.8, 4, 0.85, 3.4, 1], [28.8, 80.6, 10, 1.1, 4.6, 1.1],
];

// Trunks that fell: [x, z, turn, how long, thickness].
const LOGS = [
  [-33, -20.4, 0.8, 6.4, 0.32], [-24.4, 50.4, 1.2, 6.4, 0.3], [-32.4, 22.4, -0.4, 6.8, 0.36], [3.2, 60.2, 0.3, 7.2, 0.34], [44.2, 45.4, 0.9, 6, 0.3],
];

// Puts away what the pond only painted, or built small for one point of view.
function clearPond(pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh === true || object.isPoints === true || object.isSprite === true) {
      if (object !== pond.sky.mesh) {
        object.visible = false;
      }
    }
  });
}

// Builds stumps and fallen trunks into one basket.
function addChosen(basket, detail, random, heightAt, solids, isBehind) {
  // Hollow stumps on the shore, broken off at a slant.
  for (const [pointX, pointZ, tall, thick] of [[-26.4, -33.4, 1.4, 0.9], [27.4, -31.6, 1.5, 0.7], [-39, -44, 2.3, 0.95], [-12, 21, 1.4, 0.8], [30.2, 61.6, 1.2, 0.6]]) {
    if ((pointZ > 0) !== isBehind) {
      continue;
    }
    const height = Math.max(heightAt(pointX, pointZ), WATER - 0.3);
    const lean = [(random() - 0.5) * 0.5, (random() - 0.5) * 0.5];
    const points = [[pointX, height - 0.4, pointZ, thick * 1.7], [pointX, height + 0.1, pointZ, thick * 1.25], [pointX + lean[0] * 0.4, height + tall * 0.5, pointZ + lean[1] * 0.4, thick * 0.9], [pointX + lean[0], height + tall, pointZ + lean[1], thick * 0.82], [pointX + lean[0] * 0.8, height + tall * 0.94, pointZ + lean[1] * 0.8, thick * 0.6], [pointX + lean[0] * 0.5, height + tall * 0.3, pointZ + lean[1] * 0.5, thick * 0.42]];
    wrapLimb(basket, { points, level: 0, isHollow: true }, detail.sides[0] + 2, 1, 0.9, pointX);
    for (let shard = 0; shard < 5; shard += 1) {
      const turn = random() * 6.3;
      const foot = [pointX + lean[0] + Math.cos(turn) * thick * 0.7, height + tall * 0.85, pointZ + lean[1] + Math.sin(turn) * thick * 0.7];
      const long = 0.4 + 0.9 * random();
      wrapLimb(basket, { points: [[...foot, 0.16], [foot[0] + 0.05, foot[1] + long * 0.6, foot[2], 0.1], [foot[0] + 0.12, foot[1] + long, foot[2] + 0.05, 0.015]], level: 0 }, 4, 1, 0.5, shard);
    }
    solids.push([pointX, pointZ, thick, height + tall]);
  }
  for (const [pointX, pointZ, turn, long, thick] of LOGS) {
    if ((pointZ > 0) !== isBehind) {
      continue;
    }
    const limbs = [];
    const points = [];
    for (let step = 0; step <= 7; step += 1) {
      const share = step / 7;
      const placeX = pointX + Math.cos(turn) * (share - 0.5) * long;
      const placeZ = pointZ + Math.sin(turn) * (share - 0.5) * long;
      points.push([placeX, Math.max(WATER - 0.05, heightAt(placeX, placeZ)) + thick * 0.45 + share * 0.35 * random(), placeZ, thick * (1.15 - 0.6 * share) * (0.9 + 0.2 * random())]);
    }
    limbs.push({ points, level: 0 });
    // Its dead branches stand up from it.
    for (let twig = 0; twig < 9; twig += 1) {
      const root = points[1 + Math.floor(random() * 6)];
      const side = random() * 6.3;
      const reach = 0.7 + random() * 1.7;
      const rise = 0.5 + random() * 0.9;
      const bend = (random() - 0.5) * 0.9;
      limbs.push({ level: 2, points: [[...root.slice(0, 3), 0.06], [root[0] + Math.cos(side) * reach * 0.4, root[1] + rise * reach * 0.45, root[2] + Math.sin(side) * reach * 0.4, 0.045], [root[0] + Math.cos(side + bend) * reach * 0.7, root[1] + rise * reach * 0.6, root[2] + Math.sin(side + bend) * reach * 0.7, 0.03], [root[0] + Math.cos(side + bend) * reach, root[1] + rise * reach, root[2] + Math.sin(side + bend) * reach, 0.01]] });
    }
    skinTree(basket, { limbs, sprays: [] }, detail, 0.8, pointX);
    const twigs = limbs.slice(1).map((limb) => {
      const from = limb.points[2];
      const to = limb.points[3];
      const size = Math.max(0.01, Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]));
      return { place: to.slice(0, 3), way: [(to[0] - from[0]) / size, (to[1] - from[1]) / size, (to[2] - from[2]) / size], long: 0.8 + 0.8 * random() };
    });
    skinTwigs(basket, { twigs }, true);
  }
}

// Roots that hang from the walls of the stream: [x, height, z, to the side, how long].
const ROOTS = [
  [-32.6, 6.2, 34.2, 0.4, 5.2], [-32.4, 6.4, 37.4, -0.5, 4.4], [-29.8, 6.6, 44.6, 0.2, 5], [-27.6, 6.4, 36.4, 2.6, 4], [-26.4, 7, 40.2, 3.4, 5.4], [-26.8, 6.8, 43.6, 2.8, 4.6], [-28, 6.2, 50, 3, 4.6],
];
// Trunks that fell across it, foot and top: [x, height, z, x, height, z, thickness].
const BRIDGES = [
  [-37, 4.2, 35.4, -30.4, 2.3, 38.6, 0.5], [-34, 7.2, 48, -23.4, 5.6, 50.6, 0.42], [-23.4, 6.6, 31.6, -27.6, 1, 38.4, 0.3],
];

// Hangs the roots on the stream's walls and lays the fallen trunks over it.
function addStreamWood(basket, random, detail) {
  for (const [pointX, height, pointZ, side, long] of ROOTS) {
    const limbs = [];
    for (let strand = 0; strand < 5; strand += 1) {
      const points = [];
      const way = side + (random() - 0.5) * 1.8;
      const own = long * (0.5 + 0.6 * random());
      const beat = random() * 6.3;
      for (let step = 0; step <= 11; step += 1) {
        const share = step / 11;
        // Out over the edge, then down, and in again under the rock.
        const out = 1.1 * Math.sin(Math.min(1, share * 1.5) * Math.PI * 0.6) - 0.9 * share * share;
        points.push([pointX - 0.5 * Math.cos(side) + Math.cos(way) * out + 0.3 * share * Math.sin(share * 9 + beat), height + 0.3 - own * Math.pow(share, 1.4), pointZ + (strand - 2) * 0.45 + Math.sin(way) * out + 0.34 * share * Math.sin(share * 7 + beat * 2), (0.10 - 0.085 * share) * (0.7 + 0.6 * random())]);
      }
      limbs.push({ points, level: 1 });
    }
    skinTree(basket, { limbs }, detail, 0.7, pointZ);
  }
  for (const [fromX, fromY, fromZ, toX, toY, toZ, thick] of BRIDGES) {
    const points = [];
    for (let step = 0; step <= 10; step += 1) {
      const share = step / 10;
      points.push([fromX + (toX - fromX) * share + (random() - 0.5) * 0.35, fromY + (toY - fromY) * share + 0.5 * Math.sin(share * 5), fromZ + (toZ - fromZ) * share + (random() - 0.5) * 0.35, thick * (1.2 - 0.85 * share) * (0.85 + 0.3 * random())]);
    }
    const limbs = [{ points, level: 0 }];
    const twigs = [];
    for (let branch = 0; branch < 9; branch += 1) {
      const root = points[2 + Math.floor(random() * 9)];
      const way = random() * 6.3;
      const reach = 0.5 + 0.9 * random();
      const middle = [root[0] + Math.cos(way) * reach * 0.6, root[1] + reach * 0.22, root[2] + Math.sin(way) * reach * 0.6];
      const tip = [root[0] + Math.cos(way + 0.5) * reach * 0.8, root[1] + reach * 0.95, root[2] + Math.sin(way + 0.5) * reach * 0.8];
      limbs.push({ level: 2, points: [[root[0], root[1], root[2], 0.1], [...middle, 0.07], [...tip, 0.02]] });
      const size = Math.hypot(tip[0] - middle[0], tip[1] - middle[1], tip[2] - middle[2]);
      twigs.push({ place: tip, way: tip.map((part, axis) => { return (part - middle[axis]) / size; }), long: 0.7 + 0.8 * random() });
    }
    skinTree(basket, { limbs }, detail, 0.9, fromZ);
    skinTwigs(basket, { twigs }, true);
  }
}

// Makes groundAt(x, z, nearY). `solids` are rows of [x, z, reach, top].
function makeGroundAt(ground, solids) {
  const answer = { height: 0, kind: "none", still: undefined, ceiling: undefined };
  return function groundAt(pointX, pointZ, nearY) {
    let eyeHeight = 400;
    if (Number.isFinite(nearY)) {
      eyeHeight = nearY;
    }
    answer.kind = "land";
    let height = ground.heightAt(pointX, pointZ);
    const isOutside = Math.abs(pointX) > 126 || pointZ > 116 || pointZ < -194;
    if (isOutside) {
      height = Math.max(height, hillHeight(pointX, pointZ));
    }
    let top = -Infinity;
    for (const [thingX, thingZ, reach, high] of solids) {
      const away = Math.hypot(pointX - thingX, pointZ - thingZ);
      if (away < reach) {
        top = Math.max(top, high - 0.25 * reach * (away / reach));
      }
    }
    top = Math.max(top, fragmentTop(pointX, pointZ));
    // Things are solid: whoever comes at one from the side rises over it.
    if (top > height && top > WATER && top < eyeHeight + 3.6) {
      answer.height = top;
      return answer;
    }
    answer.height = height;
    if (pointZ > STEPS[0].z - 1 && awayFrom(STREAM, pointX, pointZ) < 5) {
      let level = STEPS[0].top;
      if (pointZ > STEPS[1].z - 1) {
        level = STEPS[1].top;
      }
      answer.height = Math.max(height, level);
      return answer;
    }
    if (height <= WATER + 0.02) {
      answer.kind = "water";
      answer.height = WATER;
      if (isOutside) {
        answer.kind = "none";
        answer.height = -60;
      }
    }
    return answer;
  };
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  const group = new THREE.Group();
  group.name = "around-dark-forest";
  clearPond(pond);
  const { uniforms, follow } = makeShared(THREE);
  openSky(pond, uniforms, quality);

  uniforms.grainMap.value = await paintGrains(THREE, countFor(quality, 1024, 512, 256), breathe);
  uniforms.sprayMap.value = paintSprays(THREE, countFor(quality, 1024, 512, 256));
  onProgress(0.2);
  const materials = {
    solid: makeSolidMaterial(THREE, uniforms, quality, false),
    near: makeSolidMaterial(THREE, uniforms, quality, true),
    far: makeFarMaterial(THREE, uniforms, ATLAS_GRID),
    land: makeLandMaterial(THREE, uniforms, quality),
  };
  // Adds a basket to the group as one mesh.
  function place(basket, name, isMirrored) {
    const mesh = new THREE.Mesh(basket.finish(THREE), materials.solid);
    mesh.name = name;
    if (isMirrored) {
      mesh.layers.enable(MIRROR_LAYER);
    }
    group.add(mesh);
    return mesh;
  }

  const ground = await makeGround(THREE, quality, breathe);
  const land = new THREE.Mesh(ground.geometry, materials.land);
  land.name = "around-land";
  group.add(land);
  onProgress(0.35);

  /* Stone, and what people left. */

  const rows = countFor(quality, 11, 8, 6);
  const solids = [];
  const fragment = makeBasket();
  addFragment(fragment, countFor(quality, 88, 52, 32));
  addCrystals(fragment, random, countFor(quality, 90, 60, 30));
  place(fragment, "around-fragment", true);
  for (const isBehind of [false, true]) {
    const stones = makeBasket();
    solids.push(...addBoulders(stones, random, rows, ground.heightAt, countFor(quality, 34, 18, 7), isBehind));
    place(stones, "around-stones", false);
  }
  await breathe();
  const things = makeBasket();
  solids.push(...addThings(things, random, ground.heightAt));
  place(things, "around-things", false);
  const tank = makeBasket();
  solids.push(...addTank(tank, ground.heightAt, quality !== "low"));
  place(tank, "around-tank", false);
  const hanging = makeHanging(random, makeBasket, rows, ground.heightAt).map((stone) => {
    const mesh = place(stone.basket, "around-hanging", false);
    mesh.position.set(stone.x, stone.y, stone.z);
    return { mesh, stone };
  });
  await breathe();
  onProgress(0.42);

  /* The wood. */

  const kinds = growKinds();
  uniforms.atlasMap.value = await paintAtlas(THREE, uniforms.sprayMap.value.image, kinds, countFor(quality, 512, 384, 256), breathe);
  onProgress(0.55);
  const chosenDetail = countFor(quality, { sides: [10, 6, 3, 3], every: 1 }, { sides: [6, 4, 3, 0], every: 2 }, { sides: [5, 4, 3, 0], every: 4 });
  // In parts that lie close together, so that those behind one cost nothing.
  for (const isBehind of [false, true]) {
    const stumps = makeBasket();
    addChosen(stumps, chosenDetail, random, ground.heightAt, solids, isBehind);
    const dead = makeBasket();
    solids.push(...addDeadWood(dead, random, chosenDetail, ground.heightAt, isBehind));
    if (isBehind) {
      addStreamWood(stumps, random, chosenDetail);
    }
    place(stumps, "around-stumps", false);
    place(dead, "around-dead-wood", false);
    await breathe();
  }
  for (const [pointX, pointZ, kind, scale] of CHOSEN_TREES) {
    if (kind < 6) {
      solids.push([pointX, pointZ, 0.8 * scale, Math.max(ground.heightAt(pointX, pointZ), WATER) + 4]);
    }
  }
  // Says whether a tree may stand at a place.
  function isFree(pointX, pointZ) {
    if (Math.hypot(pointX - HANGING_PLACE.x, pointZ - HANGING_PLACE.z) < HANGING_PLACE.reach || awayFrom(HANGING_WAY, pointX, pointZ) < 6.5) {
      return false;
    }
    return isClearOfThings(pointX, pointZ, solids);
  }
  const trees = await sowWood(random, countFor(quality, 4.8, 5.4, 6.9), ground.heightAt, isFree, breathe);
  for (const [pointX, pointZ, kind, scale, turn, stretch] of CHOSEN_TREES) {
    trees.push({ x: pointX, y: Math.max(ground.heightAt(pointX, pointZ), WATER - 0.5) - 0.12, z: pointZ, scale, stretch, turn, kind });
  }
  const hillTrees = await sowHills(random, countFor(quality, 3600, 2600, 1200), breathe);
  const farTrees = makeFarTrees(THREE, trees.concat(hillTrees), kinds, materials.far);
  farTrees.name = "around-far-trees";
  farTrees.layers.enable(MIRROR_LAYER);
  group.add(farTrees);
  onProgress(0.68);

  const fine = countFor(quality, { sides: [10, 6, 3, 3], every: 1 }, { sides: [9, 6, 3, 3], every: 1 }, { sides: [7, 4, 3, 0], every: 2 });
  const plain = countFor(quality, { sides: [7, 5, 3, 2], every: 2 }, { sides: [6, 4, 3, 2], every: 2 }, { sides: [5, 3, 2, 0], every: 3 });
  const levels = [];
  for (let kind = 0; kind < kinds.length; kind += 1) {
    const own = [];
    for (const [detail, from, to] of [[fine, 0, 0.27], [plain, 0.27, 1]]) {
      const wood = makeBasket();
      skinTree(wood, kinds[kind], detail, 0.6, kind);
      const isFine = from === 0 && quality !== "low";
      skinSprays(wood, kinds[kind], isFine);
      skinTwigs(wood, kinds[kind], isFine);
      own.push({ geometry: wood.finish(THREE), material: materials.near, from, to });
    }
    levels.push(own);
    await breathe();
  }
  const nearTrees = makeNearField(THREE, { group, rows: trees, kinds: levels, most: 90, name: "around-near-tree", thickness: kinds.map((kind) => { return kind.thick * 1.35; }) });
  onProgress(0.78);

  /* Plants, and what drifts. */

  const plantReach = { value: countFor(quality, 26, 20, 13) };
  const plantMaterial = makeCardMaterial(THREE, Object.assign({}, uniforms, { nearReach: plantReach }));
  const sown = await sowPlants(THREE, { random, quality, heightAt: ground.heightAt, isFree, breathe });
  const plants = makeNearField(THREE, {
    group, rows: sown.rows, most: countFor(quality, 700, 400, 220), name: "around-plants",
    kinds: sown.geometries.map((geometry) => { return [{ geometry, material: plantMaterial, from: 0, to: 1 }]; }),
  });
  group.add(makeDrift(THREE, uniforms, random, countFor(quality, 46, 30, 12), ground.heightAt));
  const blossom = makeBlossom(THREE, uniforms, random, countFor(quality, 46, 38, 24), ground.heightAt);
  blossom.layers.enable(MIRROR_LAYER);
  group.add(blossom);
  onProgress(0.88);

  /* The far things, and the water. */

  const shard = makeShard(THREE, uniforms, countFor(quality, 60, 40, 28));
  shard.layers.enable(MIRROR_LAYER);
  group.add(shard);
  const hills = await makeHills(THREE, materials.land, countFor(quality, 40, 30, 20), countFor(quality, 156, 108, 72), breathe);
  hills.layers.enable(MIRROR_LAYER);
  group.add(hills);
  const marsh = makeMarsh(THREE, { heightAt: ground.heightAt, cell: countFor(quality, 2.6, 4, 7), mirrorSize: countFor(quality, 1024, 640, 0), uniforms });
  group.add(marsh.mesh);
  marsh.onMirror((isOn) => {
    materials.far.uniforms.isMirror.value = Number(isOn);
  });
  group.add(makeStream(THREE, uniforms, countFor(quality, 22, 16, 9)));
  marsh.follow(pond.group.parent);
  onProgress(1);

  /* Round the eye. */

  const mists = { isFound: false };
  // Finds Explore's sheets of mist once they are there.
  function findMists() {
    if (mists.isFound || group.parent === null) {
      return;
    }
    group.parent.traverse(function look(object) {
      if (object.isMesh === true && object.name.startsWith("mist-") && object.material.isShaderMaterial === true) {
        mists.isFound = true;
        tintMist(object.material, uniforms);
      }
    });
  }

  const state = { reach: countFor(quality, 39, 30, 21), camera: null, eyeX: Infinity, eyeZ: Infinity, wayX: 0, wayZ: 0, shownReach: 0 };
  uniforms.nearReach.value = state.reach;
  const eye = new THREE.Vector3();
  const ahead = new THREE.Vector3();

  // Chooses the trees and plants round the camera again, when it has moved or turned.
  function lookRound() {
    if (state.camera === null && group.parent !== null) {
      group.parent.traverse(function look(object) {
        if (object.isPerspectiveCamera === true && state.camera === null) {
          state.camera = object;
        }
      });
    }
    if (state.camera === null) {
      return;
    }
    state.camera.updateMatrixWorld();
    eye.setFromMatrixPosition(state.camera.matrixWorld);
    ahead.set(0, 0, -1).transformDirection(state.camera.matrixWorld);
    const flat = Math.hypot(ahead.x, ahead.z);
    let wayX = 0;
    let wayZ = 0;
    let narrowest = -1;
    if (flat > 0.8) {
      wayX = ahead.x / flat;
      wayZ = ahead.z / flat;
      const side = Math.atan(1 / state.camera.projectionMatrix.elements[0]) + 0.34;
      narrowest = Math.cos(Math.min(3, side / flat));
    }
    // From high over the wood nothing is near.
    const over = Math.max(0, eye.y - Math.max(WATER, ground.heightAt(eye.x, eye.z)) - 11);
    let reach = Math.sqrt(Math.max(0.01, state.reach * state.reach - over * over));
    if (reach < 9) {
      reach = 0.1;
    }
    if (Math.abs(reach - state.shownReach) < 1 && Math.hypot(eye.x - state.eyeX, eye.z - state.eyeZ) < 0.3 && Math.abs(wayX - state.wayX) + Math.abs(wayZ - state.wayZ) < 0.09) {
      return;
    }
    state.shownReach = reach;
    uniforms.nearReach.value = reach;
    state.eyeX = eye.x;
    state.eyeZ = eye.z;
    state.wayX = wayX;
    state.wayZ = wayZ;
    uniforms.nearEye.value.copy(eye);
    nearTrees.choose(eye.x, eye.y, eye.z, wayX, wayZ, narrowest, reach);
    plants.choose(eye.x, eye.y, eye.z, wayX, wayZ, narrowest, plantReach.value);
  }

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(ground, solids),
    groundReach: 420,
    // Moves the trees and the mist and follows the weather. `weather` is weather.js's
    // snapshot, or null for a clear day.
    update(seconds, weather) {
      marsh.follow(group.parent);
      findMists();
      let now = seconds;
      if (isStill) {
        now = 0;
      }
      let rain = 0;
      let gust = 0;
      let cloudy = 0;
      if (weather !== null && weather !== undefined) {
        if (Number.isFinite(weather.wetness)) {
          rain = weather.wetness;
        }
        if (Number.isFinite(weather.cloudiness)) {
          cloudy = weather.cloudiness;
        }
        if (weather.wind !== undefined && Number.isFinite(weather.wind.gust)) {
          gust = weather.wind.gust;
        }
      }
      let glow = 0;
      const sky = pond.sky.mesh.material.uniforms;
      if (sky.flash !== undefined && sky.flash !== uniforms.flash) {
        glow = sky.flash.value;
      }
      if (sky.flashDirection !== undefined) {
        uniforms.flashWay.value.copy(sky.flashDirection.value);
      }
      follow(cloudy, rain, glow);
      uniforms.airThick.value = 1 + 0.35 * rain;
      uniforms.forest.value.setRGB(now, gust, rain);
      for (const { mesh, stone } of hanging) {
        mesh.position.y = stone.y + Math.sin(now * 0.32 + stone.start) * 0.28;
        mesh.rotation.y = now * 0.05 + stone.start;
        mesh.rotation.x = Math.sin(now * 0.12 + stone.start) * 0.2;
      }
      lookRound();
    },
    // Draws fewer near things and drops the mirror on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      marsh.dropMirror();
      state.reach = Math.min(state.reach, 25);
      state.eyeX = Infinity;
      plantReach.value = Math.min(plantReach.value, 12);
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      marsh.dispose();
      for (const name of ["grainMap", "sprayMap", "atlasMap", "cornerNumbers"]) {
        uniforms[name].value.dispose();
      }
      disposeAround(group);
    },
  };
}

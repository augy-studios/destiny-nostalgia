// Explore: what grows round the Boundless Horizon, and its other statues: pink
// blossom on dark red twigs, hanging moss, the red and white flower beds, red
// reeds with white tufts, orange fan leaves, long grass (02, 03, 09, 12, 14).

import { cardGeometry } from "../../fishing/scene-banks.js";
import { countFor } from "../../fishing/scene-parts.js";
import { placeMany } from "../../fishing/scene-plants.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { STATUE } from "../../fishing/ponds/boundless-horizon-statue.js";
import { addLeafCard, addTree, frameAt, makeHeap } from "./sanctified-mind-around-shapes.js";
import { LAWN, LEFT_STATUE, MOSSY_STATUE, TERRACE_END, lawnHeightAt, stoneTopAt } from "./boundless-horizon-around-terrace.js";
import { hangVines, leftHeightAt, rightHeightAt } from "./boundless-horizon-around-cliffs.js";

const FULL_TURN = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Trees and hanging moss                                               */
/* ------------------------------------------------------------------ */

// The blossom trees: [x, y, z, height, levels, how much blossom]. The first
// three are the painted ones of Fishing's view; the small ones stand on the
// ledges of the falls, by the hidden basin (10) and under the terrace (09).
const TREES = [
  [-23.4, 5.4, -49.6, 12, 3, 7], [23.4, 7.2, -50, 10.5, 3, 6], [18.6, 6.4, -50.4, 8, 2, 11], [-6.6, 16.2, -68.6, 4, 2, 4], [-1.6, 11, -66, 3.6, 2, 4], [-3.4, 3.4, -64.6, 3.4, 2, 4],
  [17.4, 9.6, -77.6, 6, 2, 7], [30.4, 0.4, -61, 5, 2, 5], [-36, 7.4, -39, 8.4, 3, 6], [-17.4, LAWN + 0.2, 29, 6.4, 3, 3], [4.6, LAWN + 0.1, 27.4, 4.6, 2, 4], [-43, 9.4, -14, 7.4, 2, 9],
];

// Grows the trees into `heap` (the limbs) and `leaves` (the blossom).
export function addTrees(THREE, heap, leaves, random, quality) {
  TREES.forEach((tree, index) => {
    if (quality === "low" && index > 8) {
      return;
    }
    let { 4: levels, 5: blossom } = tree;
    if (quality === "low") {
      levels = Math.min(2, levels);
    } else if (quality === "high") {
      blossom += 3;
    }
    const pale = {
      corner(x, y, z, colour, extra, normal) {
        // Light on top, dusky pink below (03, 08).
        const high = smoothStep(tree[1] + tree[3] * 0.35, tree[1] + tree[3] * 1.05, y);
        const light = colour[0] * (0.62 + 0.52 * high);
        return leaves.corner(x, y, z, [light * 1.06, light, light], extra, normal);
      },
      quad: leaves.quad,
    };
    addTree(THREE, heap, pale, { x: tree[0], y: tree[1], z: tree[2], height: tree[3], levels, twist: 0.95, random, colour: [0.5, 0.17, 0.13], moss: 0.5, blossom });
  });
}

// Low broad leaves in patches on both slopes, lying on the moss (09, in front).
function addGroundLeaves(THREE, leaves, random, quality) {
  let left = countFor(quality, 900, 380, 60);
  for (let tries = 0; tries < 6000 && left > 0; tries += 1) {
    let x = 21 + random() * 34;
    let heightAt = rightHeightAt;
    if (tries % 5 < 2) {
      x = -20 - random() * 34;
      heightAt = leftHeightAt;
    }
    const z = -34 + random() * 48;
    const y = heightAt(x, z);
    if (y < 0.25 || fractalNoise(x * 0.16 + 60, z * 0.16, 959, 2) < 0.5) {
      continue;
    }
    left -= 1;
    const size = 0.8 + random() * 0.9;
    const light = 0.55 + random() * 0.55;
    // Laid along the slope, each a little askew.
    const riseX = heightAt(x + 0.8, z) - y;
    const riseZ = heightAt(x, z + 0.8) - y;
    const frame = new THREE.Matrix4().makeBasis(new THREE.Vector3(0.8, riseX, 0).normalize(), new THREE.Vector3(0, riseZ, 0.8).normalize(), new THREE.Vector3(0, 1, 0));
    frame.setPosition(x, y + 0.07 + random() * 0.1, z);
    frame.multiply(new THREE.Matrix4().makeRotationZ(random() * FULL_TURN)).multiply(new THREE.Matrix4().makeRotationX((random() - 0.5) * 0.7));
    addLeafCard(THREE, leaves, frame.multiply(new THREE.Matrix4().makeTranslation(0, -size / 2, 0)), "ivy", size, size, [light * 0.95, light * 1.15, light * 0.5], false);
  }
}

// Moss and vines that hang from roots, ledges and the terrace's edge.
export function addHangings(THREE, leaves, random, quality, tops) {
  // Hangs one card.
  function hang(x, y, z, wide, high, turn) {
    const light = 0.22 + random() * 0.26;
    addLeafCard(THREE, leaves, frameAt(THREE, x, y, z, turn, (random() - 0.5) * 0.3, 0), "vine", wide, high, [light * 0.9, light * 1.02, light * 0.6], true);
  }
  hangVines(random, countFor(quality, 260, 170, 44), hang, tops);
  for (let vine = 0; vine < countFor(quality, 90, 46, 16); vine += 1) {
    hang(-23 + random() * 46, 0.25 - random() * 0.9, TERRACE_END + 1.5 + random() * 0.8, 1.4 + random() * 1.7, 1.2 + random() * 2, (random() - 0.5) * 0.5);
  }
  addGroundLeaves(THREE, leaves, random, quality);
  for (let strand = 0; strand < countFor(quality, 14, 9, 5); strand += 1) {
    // The overgrown statue (04, 05).
    const turn = random() * FULL_TURN;
    hang(MOSSY_STATUE.x + Math.cos(turn) * 0.95, 3.1 + random() * 1.1, MOSSY_STATUE.z + Math.sin(turn) * 0.95, 0.5, 0.5 + random() * 0.6, turn + 1.57);
  }
}

/* ------------------------------------------------------------------ */
/* The other statues                                                    */
/* ------------------------------------------------------------------ */

// Fishing's kneeling statue, taken out of the mesh of all its stones, a little
// coarser: corners that lie in the same small cell become one (`body` and `hands`
// are how wide the cells are). Null when it isn't there.
function copyStatue(THREE, stones, body, hands) {
  const places = stones.geometry.getAttribute("position");
  const colours = stones.geometry.getAttribute("color");
  const uvs = stones.geometry.getAttribute("uv");
  const index = stones.geometry.getIndex();
  let count = places.count;
  if (index !== null) {
    count = index.count;
  }
  const cells = new Map();
  const sums = [];
  const indices = [];
  // The number of the cell a corner lies in, or -1 off the statue.
  function cellOf(corner) {
    const x = places.getX(corner) - STATUE.x;
    const y = places.getY(corner);
    const z = places.getZ(corner) - STATUE.z;
    if (Math.hypot(x, z) > 1.75 || y < STATUE.plinthTop + 0.03) {
      return -1;
    }
    // The raised fingers are thin: they keep more of their corners.
    let cell = body;
    if (y > STATUE.plinthTop + 3.1) {
      cell = hands;
    }
    const key = cell + ":" + Math.round(x / cell) + "," + Math.round(y / cell) + "," + Math.round(z / cell);
    if (!cells.has(key)) {
      cells.set(key, sums.length);
      sums.push([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    }
    const number = cells.get(key);
    const sum = sums[number];
    [x, y, z, colours.getX(corner), colours.getY(corner), colours.getZ(corner), uvs.getX(corner), uvs.getY(corner), 1].forEach((value, part) => { sum[part] += value; });
    return number;
  }
  for (let start = 0; start + 2 < count; start += 3) {
    const corners = [start, start + 1, start + 2].map((spot) => {
      if (index === null) {
        return cellOf(spot);
      }
      return cellOf(index.getX(spot));
    });
    if (!corners.includes(-1) && corners[0] !== corners[1] && corners[1] !== corners[2] && corners[0] !== corners[2]) {
      indices.push(...corners);
    }
  }
  if (indices.length === 0) {
    return null;
  }
  const geometry = new THREE.BufferGeometry();
  const parts = [[], [], []];
  for (const sum of sums) {
    const share = 1 / sum[8];
    parts[0].push(sum[0] * share, sum[1] * share, sum[2] * share);
    parts[1].push(sum[3] * share, sum[4] * share, sum[5] * share);
    parts[2].push(sum[6] * share, sum[7] * share);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(parts[0]), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(parts[1]), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(parts[2]), 2));
  geometry.setIndex(indices);
  return geometry;
}

// The mesh of the pond that holds the statue, or null.
export function findStones(pond) {
  let found = null;
  pond.group.traverse((object) => {
    if (object.isMesh === true && object.material.isMeshBasicMaterial === true && object.material.vertexColors === true && object.material.transparent === false && object.material.alphaTest === 0 && object.geometry.getAttribute("uv") !== undefined) {
      if (found === null || object.geometry.getAttribute("position").count > found.geometry.getAttribute("position").count) {
        found = object;
      }
    }
  });
  return found;
}

// Colours a statue that already stands in its place, as pale as in 06 or grown
// over as in 05: light from high on the right, shade in its hollows, and moss on
// what faces up. `mossy` is 0 to 1.
function paintStatue(geometry, mossy) {
  geometry.computeVertexNormals();
  const places = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const colours = geometry.getAttribute("color");
  let middle = 0;
  for (let index = 0; index < colours.count; index += 1) {
    middle += colours.getY(index) / colours.count;
  }
  for (let index = 0; index < places.count; index += 1) {
    const up = normals.getY(index);
    const sun = Math.max(0, normals.getX(index) * 0.5 + up * 0.72 + normals.getZ(index) * 0.48);
    // What Fishing worked out for its cracks and hollows.
    const hollow = Math.min(1.5, Math.pow(colours.getY(index) / middle, 0.8));
    const light = (0.3 + 0.24 * (up * 0.5 + 0.5) + 0.62 * sun) * hollow;
    const patch = fractalNoise(places.getX(index) * 1.3 + places.getY(index) * 0.8, places.getZ(index) * 1.3 + 40, 953, 3);
    const moss = mossy * smoothStep(0.25, 0.62, patch * 0.8 + up * 0.35 + 0.1);
    const stone = [0.6, 0.62, 0.52];
    const green = [0.3, 0.38, 0.09];
    colours.setXYZ(index, ...stone.map((part, axis) => { return light * (part + (green[axis] - part) * moss); }));
  }
}

// The clean statue on the left plinth and the mossy one on the grass, as one mesh.
export function addStatues(THREE, group, stones, quality) {
  const base = copyStatue(THREE, stones, countFor(quality, 0.115, 0.165, 0.32), countFor(quality, 0.045, 0.075, 0.14));
  if (base === null) {
    return;
  }
  const heap = makeHeap(THREE, "uv", 2);
  const point = new THREE.Vector3();
  for (const stand of [
    { x: LEFT_STATUE.x, y: 0, z: LEFT_STATUE.z, scale: 1.04, turn: 0.75, mossy: 0.12 },
    { x: MOSSY_STATUE.x, y: rightHeightAt(MOSSY_STATUE.x, MOSSY_STATUE.z) - 0.7, z: MOSSY_STATUE.z, scale: 1.12, turn: 0.35, mossy: 1 },
  ]) {
    const geometry = base.clone();
    geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(stand.turn).scale(point.set(stand.scale, stand.scale, stand.scale)).setPosition(stand.x, stand.y, stand.z));
    paintStatue(geometry, stand.mossy);
    const places = geometry.getAttribute("position");
    const colours = geometry.getAttribute("color");
    const uvs = geometry.getAttribute("uv");
    let first = 0;
    for (let index = 0; index < places.count; index += 1) {
      const corner = heap.corner(places.getX(index), places.getY(index), places.getZ(index), [colours.getX(index), colours.getY(index), colours.getZ(index)], [uvs.getX(index), uvs.getY(index)]);
      if (index === 0) {
        first = corner;
      }
    }
    const order = geometry.getIndex();
    for (let index = 0; index < order.count; index += 3) {
      heap.triangle(first + order.getX(index), first + order.getX(index + 1), first + order.getX(index + 2));
    }
    geometry.dispose();
  }
  base.dispose();
  group.add(heap.build(stones.material, "around-statues"));
}

/* ------------------------------------------------------------------ */
/* Small plants                                                         */
/* ------------------------------------------------------------------ */

// The top of the canyon at a place, or far down near and beyond its edge.
function plateauHeightAt(x, z) {
  let lowest = Infinity;
  for (const [asideX, asideZ] of [[2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) {
    const top = stoneTopAt(x + asideX, z + asideZ);
    if (top === null) {
      return -99;
    }
    lowest = Math.min(lowest, top);
  }
  return lowest - 0.2;
}

// Flower beds on cards in Fishing's own picture (`material`): white lilies
// first, red ones behind them, on the left bank and on the lawn.
export function addFlowerBeds(THREE, group, material, random, quality) {
  const clumps = [];
  const margin = countFor(quality, 0.9, 1.6, 3);
  // Fills a box with clumps where `heightAt` lies between two heights.
  function sow(count, box, heightAt, lowest, highest, rednessAt) {
    for (let tries = 0; tries < count * 5 && count > 0; tries += 1) {
      const x = box[0] + random() * (box[1] - box[0]);
      const z = box[2] + random() * (box[3] - box[2]);
      const y = heightAt(x, z);
      // Never over the milk, where the net of the ground is coarser than this.
      if (Math.min(y, heightAt(x + margin, z), heightAt(x - margin, z), heightAt(x, z + margin), heightAt(x, z - margin)) < lowest || y > highest || fractalNoise(x * 0.22, z * 0.22, 907, 2) < 0.36 + random() * 0.14) {
        continue;
      }
      count -= 1;
      const clump = { x, y: y - 0.04, z, kind: 0, half: 0.3 + random() * 0.2, tall: 0.34 + random() * 0.26, tone: 0.66 + random() * 0.4 };
      if (random() < rednessAt(x, z)) {
        clump.kind = 1;
      }
      clumps.push(clump);
    }
  }
  sow(countFor(quality, 2600, 1000, 180), [-37, -20, -28, 4], leftHeightAt, 0, 1.7, (x) => { return smoothStep(-25, -29, x) * 0.85; });
  sow(countFor(quality, 2600, 1000, 300), [-36, 36, 17, 35], lawnHeightAt, LAWN - 2, LAWN + 1, (x, z) => { return smoothStep(0.45, 0.6, fractalNoise(x * 0.07, z * 0.07, 929, 2)) * 0.9; });
  sow(countFor(quality, 420, 220, 60), [19, 29, -8.6, 8], rightHeightAt, 0, 1.4, () => { return 0.4; });
  // On the nearest tops of the canyon, by their edges.
  sow(countFor(quality, 2000, 640, 120), [-92, 40, 38, 112], plateauHeightAt, 0, 20, (x, z) => { return smoothStep(0.42, 0.56, fractalNoise(x * 0.05, z * 0.05, 941, 2)) * 0.9; });
  const flowers = new THREE.Mesh(cardGeometry(THREE, random, clumps, 2), material);
  flowers.name = "around-flowers";
  group.add(flowers);
}

// A clump of red reeds with white tufts, 1 m high (12, 14).
function makeReeds(THREE, random, stalks) {
  const heap = makeHeap(THREE, "uv", 2);
  const none = [0, 0];
  const up = [0, 0.92, 0.38];
  for (let stalk = 0; stalk < stalks; stalk += 1) {
    const turn = random() * FULL_TURN;
    const out = 0.08 + random() * 0.3;
    const high = 0.55 + random() * 0.45;
    const footX = Math.cos(turn) * out * 0.4;
    const footZ = Math.sin(turn) * out * 0.4;
    const topX = Math.cos(turn) * out * 1.3;
    const topZ = Math.sin(turn) * out * 1.3;
    const red = [0.44 + random() * 0.24, 0.05, 0.04];
    const first = heap.corner(footX - 0.016, 0, footZ, [0.2, 0.05, 0.03], none, up);
    const second = heap.corner(footX + 0.016, 0, footZ + 0.01, [0.2, 0.05, 0.03], none, up);
    const third = heap.corner(topX, high, topZ, red, none, up);
    heap.triangle(first, second, third);
    // Thin side twigs, then the tuft.
    for (let twig = 0; twig < 3; twig += 1) {
      const share = 0.42 + twig * 0.17;
      const away = turn + (twig - 1) * 1.9;
      const startX = footX + (topX - footX) * share;
      const startZ = footZ + (topZ - footZ) * share;
      heap.triangle(heap.corner(startX, high * share, startZ, red, none, up), heap.corner(startX, high * share + 0.03, startZ, red, none, up), heap.corner(startX + Math.cos(away) * 0.12, high * share + 0.15, startZ + Math.sin(away) * 0.12, red, none, up));
    }
    const white = [0.74, 0.68, 0.6];
    for (let puff = 0; puff < 4; puff += 1) {
      const x = topX + (random() - 0.5) * 0.11;
      const y = high - 0.02 + random() * 0.14;
      const z = topZ + (random() - 0.5) * 0.11;
      heap.triangle(heap.corner(x - 0.035, y, z, white, none, up), heap.corner(x + 0.03, y - 0.02, z + 0.03, white, none, up), heap.corner(x, y + 0.075, z - 0.01, white, none, up));
    }
  }
  return heap.build(null, "reeds").geometry;
}

// One orange fan leaf with a green heart, 1 m across, that leans up from its
// foot (09, in front on the right).
function makeFanLeaf(THREE) {
  const heap = makeHeap(THREE, "uv", 2);
  const none = [0, 0];
  const foot = heap.corner(0, 0.05, 0, [0.2, 0.26, 0.05], none);
  const points = 13;
  let before = null;
  for (let point = 0; point < points; point += 1) {
    const turn = -1.15 + (2.3 * point) / (points - 1);
    const reach = 0.78 + 0.2 * (point % 2) + 0.1 * Math.cos(turn);
    const middle = heap.corner(Math.sin(turn) * reach * 0.55, 0.3 + 0.05 * (point % 2), Math.cos(turn) * reach * 0.55, [0.3, 0.33, 0.08], none);
    const tip = heap.corner(Math.sin(turn) * reach, 0.34 - 0.16 * (point % 2), Math.cos(turn) * reach, [0.66, 0.25, 0.07], none);
    if (before !== null) {
      heap.triangle(foot, before.middle, middle);
      heap.quad(before.middle, before.tip, tip, middle);
    }
    before = { middle, tip };
  }
  return heap.build(null, "fan-leaf").geometry;
}

// Reeds and fan leaves. `material` sways and shows corner colours.
export function addReedsAndFans(THREE, group, material, random, quality) {
  const reeds = [];
  // Reeds stand in groups along the walls and the outer edge of the lawn.
  for (let clump = 0; clump < countFor(quality, 120, 60, 18); clump += 1) {
    const cluster = clump % 9;
    const x = -28 + cluster * 7 + (random() + random() - 1) * 5;
    const z = [19, 26, 31, 21, 29, 18.4, 32, 25, 20][cluster] + (random() + random() - 1) * 3.4;
    const size = 0.8 + random() * 0.8;
    reeds.push({ x, y: lawnHeightAt(x, z) - 0.05, z, scale: size, rotation: random() * FULL_TURN, tiltX: (random() - 0.5) * 0.2, tiltZ: (random() - 0.5) * 0.2, colour: [0.8 + random() * 0.4, 0.85 + random() * 0.3, 0.9] });
  }
  const reedMesh = placeMany(THREE, group, makeReeds(THREE, random, countFor(quality, 7, 5, 4)), material, reeds);
  reedMesh.name = "around-reeds";
  if (quality === "low") {
    return [reedMesh];
  }
  const fans = [];
  for (const [x, y, z] of [[13.2, 0.5, -50.8], [17.4, 0.4, -58.6], [25, 0.5, -58.6], [31.6, 0.3, -58.4], [-22.4, 0.1, -13.4], [-25, 0.2, -10.8], [47, 1.4, -57.6], [20.6, 0.1, -9], [37, 0.6, -58]]) {
    for (let leaf = 0; leaf < 2; leaf += 1) {
      fans.push({ x: x + (random() - 0.5) * 0.9, y: y + leaf * 0.12, z: z + (random() - 0.5) * 0.9, scale: 0.55 + random() * 0.55, rotation: random() * FULL_TURN, tiltX: -0.35 + random() * 0.3, tiltZ: (random() - 0.5) * 0.4, colour: "#ffffff" });
    }
  }
  placeMany(THREE, group, makeFanLeaf(THREE), material, fans).name = "around-fans";
  return [reedMesh];
}

// Where long grass stands: on the slope, the lawn, the terrace's sides and the
// left bank. Returns lists for placeMany.
export function pickGrass(random, quality) {
  const count = countFor(quality, 340, 200, 50);
  const tufts = [];
  for (let tuft = 0; tuft < count; tuft += 1) {
    let x = 0;
    let z = 0;
    let y = 0;
    const part = tuft % 10;
    if (part < 4) {
      x = 19 + random() * 34;
      z = -46 + random() * 66;
      y = rightHeightAt(x, z);
    } else if (part < 7) {
      x = -36 + random() * 72;
      z = 17 + random() * 18;
      y = lawnHeightAt(x, z);
    } else if (part < 9) {
      x = -50 + random() * 30;
      z = -34 + random() * 50;
      y = leftHeightAt(x, z);
    } else {
      x = (12.8 + random() * 10) * Math.sign(random() - 0.5);
      z = 1.8 + random() * 11;
      y = 0.34;
    }
    if (y < -0.1 && z < 14) {
      continue;
    }
    const size = 0.45 + random() * 0.65;
    const light = 0.8 + random() * 0.8;
    tufts.push({ x, y: y - 0.05, z, sx: size, sy: size, sz: size, rotation: random() * FULL_TURN, tiltX: 0, tiltZ: 0, colour: [light * 1.05, light, light * 0.5] });
  }
  return tufts;
}

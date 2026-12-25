// Explore: what grows in Midtown: the ivy that falls over everything, the bent garden
// tree, the yellow trees on the piers, the pink one on its roof, the old one in the
// court, pots of violet flowers, dry grass, and the dark park trees across the canal.
//
// All leaves are cards of one picture, placed in groups so that those out of sight are
// left out.

import { seededRandom } from "../../fishing/fish-models.js";
import * as paint from "./midtown-around-paint.js";
import { BRANCH, FAR_BANK, LAWNS, LONG_WALL, SOUTH_WALL, STEPPING_PATH, STREET, isInside } from "./midtown-around-plan.js";
import { look } from "./midtown-around-houses.js";

const BARK = look(paint.WOOD, "#a08672", 1.4);
// How far the wind moves each kind (metres), above 0 at its top, below 0 at its foot.
const GIVE = { hanging: -0.07, climbing: -0.02, flowers: 0.03, bush: 0.04, grass: 0.08, needles: 0.05, small: 0.05 };

/* ------------------------------------------------------------------ */
/* Cards                                                                */
/* ------------------------------------------------------------------ */

// Gathers cards and makes them into a few meshes.
export function makeCards(THREE, partOf) {
  const parts = new Map();
  const matrix = new THREE.Matrix4();
  const lean = new THREE.Matrix4();
  const across = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const outward = new THREE.Vector3();

  // Puts one card: its middle, the way it faces ([x, y, z]), how far it is turned in
  // its own plane, its sizes and its colour.
  function add(kind, at, facing, spin, wide, high, colour) {
    const name = partOf(at[0], at[2]);
    if (!parts.has(name)) {
      parts.set(name, { matrices: [], cells: [], colours: [], gives: [] });
    }
    const part = parts.get(name);
    outward.set(facing[0], facing[1], facing[2]).normalize();
    across.set(outward.z, 0, -outward.x).normalize();
    upward.crossVectors(outward, across);
    lean.makeRotationZ(spin);
    matrix.makeBasis(across, upward, outward).multiply(lean);
    const numbers = matrix.elements;
    for (let row = 0; row < 3; row += 1) {
      numbers[row] *= wide;
      numbers[4 + row] *= high;
      numbers[12 + row] = at[row];
    }
    part.matrices.push(...numbers);
    const cell = paint.LEAF_CELL[kind];
    part.cells.push(cell[0], cell[1], cell[2] - cell[0], cell[3] - cell[1]);
    part.colours.push(colour[0], colour[1], colour[2]);
    part.gives.push(GIVE[kind]);
  }

  // Joins the cards of each part. Returns [{ name, mesh }].
  function build(material) {
    const meshes = [];
    for (const [name, part] of parts) {
      const plane = new THREE.PlaneGeometry(1, 1);
      const count = part.gives.length;
      plane.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(part.cells), 4));
      plane.setAttribute("give", new THREE.InstancedBufferAttribute(new Float32Array(part.gives), 1));
      const mesh = new THREE.InstancedMesh(plane, material, count);
      mesh.instanceMatrix.array.set(part.matrices);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(part.colours), 3);
      mesh.computeBoundingSphere();
      mesh.name = "around-leaves-" + name;
      meshes.push({ name, mesh });
    }
    return meshes;
  }

  return { add, build };
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

const TREES = {
  // [leaves, colours, how wide the crown is beside its height, cards a branch, card size]
  garden: { cell: "needles", colours: [[0.33, 0.37, 0.22], [0.22, 0.28, 0.18], [0.46, 0.47, 0.25]], spread: 0.72, cards: 8, size: 1.5, trunk: 0.42, lean: 0.24 },
  yellow: { cell: "small", colours: [[0.74, 0.43, 0.05], [0.56, 0.3, 0.05], [0.88, 0.6, 0.12]], spread: 0.36, cards: 7, size: 1.35, trunk: 0.14, lean: 0.05 },
  pink: { cell: "small", colours: [[0.66, 0.1, 0.19], [0.42, 0.055, 0.12], [0.84, 0.24, 0.34]], spread: 0.52, cards: 13, size: 2.7, trunk: 0.5, lean: 0.12 },
  court: { cell: "needles", colours: [[0.27, 0.35, 0.22], [0.17, 0.25, 0.17], [0.44, 0.46, 0.22]], spread: 0.62, cards: 9, size: 2.1, trunk: 0.92, lean: 0.3 },
};

// Grows a tree: a bent trunk, branches that fork once, and leaves in flat clouds round
// their ends. `cards` takes the leaves, `yard` the wood.
function growTree(yard, cards, tree, level) {
  const kind = TREES[tree.kind];
  const random = seededRandom(Math.round(Math.abs(tree.x * 31 + tree.z * 17) * 7) + 5);
  const base = [tree.x, tree.y, tree.z];
  const turn = random() * 6.3;
  const lean = kind.lean * tree.tall;
  const fork = tree.tall * 0.46;
  const top = [base[0] + Math.cos(turn) * lean, base[1] + fork, base[2] + Math.sin(turn) * lean];
  const middle = [base[0] - Math.cos(turn) * lean * 0.3 + (top[0] - base[0]) * 0.4, base[1] + fork * 0.5, base[2] - Math.sin(turn) * lean * 0.3 + (top[2] - base[2]) * 0.4];
  yard.pipe([[base[0], base[1] - 0.3, base[2]], [base[0] + (middle[0] - base[0]) * 0.3, base[1] + fork * 0.16, base[2] + (middle[2] - base[2]) * 0.3], middle, [(middle[0] + top[0]) / 2 + 0.1, (middle[1] + top[1]) / 2, (middle[2] + top[2]) / 2 - 0.1], top], [1.7, 1.1, 0.82, 0.74, 0.62].map((share) => { return share * kind.trunk; }), 9, BARK);
  // Roots that grip the ground.
  for (let root = 0; root < 5; root += 1) {
    const angle = root * 1.26 + random();
    const long = kind.trunk * (2.6 + random() * 1.4);
    yard.pipe([[base[0], base[1] + kind.trunk * 0.9, base[2]], [base[0] + Math.cos(angle) * long * 0.5, base[1] + 0.12, base[2] + Math.sin(angle) * long * 0.5], [base[0] + Math.cos(angle) * long, base[1] - 0.12, base[2] + Math.sin(angle) * long]], [kind.trunk * 0.5, kind.trunk * 0.34, kind.trunk * 0.12], 5, BARK);
  }
  const reach = tree.tall * kind.spread;
  const count = 6 + level * 2;
  const middleOfCrown = [top[0], base[1] + tree.tall * 0.72, top[2]];
  for (let branch = 0; branch < count; branch += 1) {
    const angle = (branch / count) * Math.PI * 2 + random() * 0.6;
    const away = reach * (0.45 + 0.55 * random());
    const end = [top[0] + Math.cos(angle) * away, base[1] + tree.tall * (0.62 + 0.36 * (1 - away / reach) + 0.12 * random()), top[2] + Math.sin(angle) * away];
    const bend = [top[0] + Math.cos(angle + 0.3) * away * 0.45, top[1] + (end[1] - top[1]) * 0.25, top[2] + Math.sin(angle + 0.3) * away * 0.45];
    yard.pipe([top, bend, end], [kind.trunk * 0.44, kind.trunk * 0.27, kind.trunk * 0.08], 5, BARK);
    const ends = [end];
    for (let twig = 0; twig < 2; twig += 1) {
      const other = angle + (twig - 0.5) * 1.5;
      const spot = [bend[0] + Math.cos(other) * away * 0.42, bend[1] + tree.tall * (0.08 + random() * 0.14), bend[2] + Math.sin(other) * away * 0.42];
      yard.pipe([bend, spot], [kind.trunk * 0.18, kind.trunk * 0.06], 4, BARK);
      ends.push(spot);
    }
    for (const spot of ends) {
      const many = Math.round(kind.cards * (0.55 + level * 0.25));
      for (let card = 0; card < many; card += 1) {
        const at = [spot[0] + (random() - 0.5) * kind.size * 1.25, spot[1] + (random() - 0.35) * kind.size * 0.62, spot[2] + (random() - 0.5) * kind.size * 1.25];
        const out = [at[0] - middleOfCrown[0], Math.abs(at[1] - middleOfCrown[1]) + 0.6 * kind.size, at[2] - middleOfCrown[2]];
        const colour = kind.colours[Math.floor(random() * 3)];
        // Dark underneath and inside, bright on the tops.
        const light = 0.42 + 0.62 * Math.min(1, Math.max(0, (at[1] - base[1] - tree.tall * 0.5) / (tree.tall * 0.42))) + 0.22 * random();
        const size = kind.size * (0.75 + random() * 0.6);
        cards.add(kind.cell, at, [out[0] + (random() - 0.5) * 2, out[1] * (0.4 + random()), out[2] + (random() - 0.5) * 2], random() * 6.3, size, size, [colour[0] * light * 1.35, colour[1] * light * 1.35, colour[2] * light * 1.35]);
      }
    }
  }
}

// A dark round tree or bush of the park: big cards in a heap, a trunk under it.
function growBush(yard, cards, bush, level, random) {
  const count = [3, 6, 11][level];
  for (let card = 0; card < count; card += 1) {
    const angle = random() * 6.3;
    const away = bush.size * 0.42 * random();
    const at = [bush.x + Math.cos(angle) * away, bush.y + bush.size * (0.1 + 0.42 * random()), bush.z + Math.sin(angle) * away];
    const light = 0.5 + 0.75 * (at[1] - bush.y) / (bush.size * 0.52) + 0.2 * random();
    const size = bush.size * (0.75 + random() * 0.45);
    cards.add("bush", at, [Math.cos(angle) + (random() - 0.5), 0.5 + random() * 0.5, Math.sin(angle) + (random() - 0.5)], random() * 6.3, size, size, [0.92 * light, 0.98 * light, 0.86 * light]);
  }
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Plants everything. The wood goes into the town's yard, so this has to come before
// that is built.
export async function growAll(town, cards, breathe) {
  const { yard, random, level } = town;
  for (const tree of town.trees) {
    growTree(yard, cards, tree, level);
  }
  await breathe();
  const greens = [[0.78, 0.76, 0.7], [0.6, 0.66, 0.54], [0.98, 0.88, 0.56], [0.5, 0.56, 0.54]];
  town.ivy.forEach((plant, index) => {
    if (level === 0 && index % 5 < 3 && plant.kind !== "flowers") {
      return;
    }
    const colour = greens[Math.floor(random() * 4)];
    const light = 0.75 + random() * 0.5;
    let wide = plant.wide;
    if (level === 0) {
      wide *= 1.55;
    }
    let spin = (random() - 0.5) * 0.2;
    if (plant.kind === "climbing") {
      spin = random() * 6.3;
    }
    let pieces = 1;
    if (plant.kind === "hanging") {
      pieces = Math.max(1, Math.round(plant.high / 1.7));
    }
    const high = plant.high / pieces;
    for (let piece = 0; piece < pieces; piece += 1) {
      let at = plant.at;
      const narrow = 1 - 0.4 * piece / pieces;
      if (plant.kind === "hanging") {
        at = [plant.at[0], plant.at[1] - high * (piece + 0.47), plant.at[2]];
      }
      const dark = light * (1 - 0.12 * piece);
      cards.add(plant.kind, at, [plant.out[0] + (random() - 0.5) * 0.7, 0.12 + random() * 0.2, plant.out[1] + (random() - 0.5) * 0.7], spin, wide * narrow, high * 1.18, [colour[0] * dark, colour[1] * dark, colour[2] * dark]);
    }
    if (plant.kind === "hanging") {
      // The thick heap on the ledge where it starts.
      cards.add("climbing", [plant.at[0], plant.at[1] - 0.12, plant.at[2]], [plant.out[0] + (random() - 0.5), 0.7, plant.out[1] + (random() - 0.5)], random() * 6.3, wide * 0.95, wide * 0.8, [colour[0] * light * 1.05, colour[1] * light * 1.05, colour[2] * light]);
    }
  });
  await breathe();

  // Park trees behind the walls of the canal.
  for (const [path, side, share] of [[LONG_WALL, 1, 1], [SOUTH_WALL, 1, 0.9], [BRANCH.left, 1, 0.8], [BRANCH.right, -1, 0.8]]) {
    for (let index = 0; index < path.length - 1; index += 1) {
      const from = path[index];
      const to = path[index + 1];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const out = [(to[1] - from[1]) / long * side, -(to[0] - from[0]) / long * side];
      for (let along = 2; along < long; along += 5.4 - level * 0.8) {
        if (random() > share * 0.86) {
          continue;
        }
        const away = 3 + random() * 11;
        const spot = [from[0] + (to[0] - from[0]) * along / long + out[0] * away, from[1] + (to[1] - from[1]) * along / long + out[1] * away];
        // The tents, the violet house and the towers keep their places.
        if (spot[0] > 60 && spot[0] < 100 && spot[1] > 0 && spot[1] < 74) {
          continue;
        }
        town.bushes.push({ x: spot[0], y: FAR_BANK + random() * 1.4, z: spot[1], size: 3.6 + random() * 3.4 });
      }
    }
  }
  for (const bush of town.bushes) {
    growBush(yard, cards, bush, level, random);
  }
  await breathe();

  // Dry grass on the lawns, thicker along their edges.
  const amount = [320, 1400, 3600][level];
  LAWNS.forEach((lawn, index) => {
    const share = [0.62, 0.28, 0.1][index];
    let height = STREET + 0.05;
    if (index === 2) {
      height = STREET + 1.55;
    }
    const wide = [Infinity, -Infinity, Infinity, -Infinity];
    for (const corner of lawn) {
      wide[0] = Math.min(wide[0], corner[0]);
      wide[1] = Math.max(wide[1], corner[0]);
      wide[2] = Math.min(wide[2], corner[1]);
      wide[3] = Math.max(wide[3], corner[1]);
    }
    let left = amount * share;
    for (let attempt = 0; attempt < amount * 6 && left > 0; attempt += 1) {
      const x = wide[0] + random() * (wide[1] - wide[0]);
      const z = wide[2] + random() * (wide[3] - wide[2]);
      const patch = Math.sin(x * 0.9 + z * 0.35) + Math.sin(z * 1.3 - x * 0.4);
      // The stones of the path stay free.
      const isOnStone = STEPPING_PATH.some((stone) => { return Math.hypot(stone[0] - x, stone[1] - z) < 0.72; });
      if (!isInside(lawn, x, z) || isOnStone || patch + random() * 1.6 < 0.1 || town.shade.some((thing) => { return thing.top > height + 1 && thing.isTree !== true && isInside(thing.outline, x, z); })) {
        continue;
      }
      left -= 1;
      const tall = 0.24 + random() * 0.34;
      const light = 0.6 + random() * 0.55;
      const angle = random() * 6.3;
      cards.add("grass", [x, height + tall * 0.44, z], [Math.cos(angle), 0.1, Math.sin(angle)], 0, 0.7 + random() * 0.5, tall, [light, light * 0.96, light * 0.76]);
    }
  });
  await breathe();
}

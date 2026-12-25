// Explore: the leaves of the Gardens of Esila (see gardens-of-esila-around.js):
// flat-crowned old trees with pale twisted trunks, curtains of vines, ferns,
// gold grass and flowers. Every leaf is a card cut from one sheet, and all the
// cards of a part of the garden are one mesh.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { LEAF_COLUMNS, LEAF_ROWS, LEAVES } from "./gardens-of-esila-around-look.js";
import { KIND, addTube } from "./gardens-of-esila-around-shapes.js";

// The colours of the crowns: which spray, which pad seen from the side, and what tints it (1 is plain).
export const CROWNS = {
  gold: { leaf: LEAVES.crown, pad: LEAVES.pad, tint: [0.80, 1.06, 0.88] },
  orange: { leaf: LEAVES.crownOld, pad: LEAVES.padOld, tint: [0.66, 0.98, 0.88] },
  olive: { leaf: LEAVES.crownThin, pad: LEAVES.pad, tint: [0.92, 1.06, 0.98] },
};

// Makes a heap of cards.
export function makeLeaves() {
  const positions = [];
  const normals = [];
  const places = [];
  const marks = [];
  const indices = [];
  const crowns = [];
  return {
    // The clumps of leaves so far, for the map of shade: [x, top, z, radius].
    crowns,
    // Adds a card. `middle` is its middle; `side` and `up` are half its width
    // and height as [x, y, z]; `normal` how it takes the light; `tint` its
    // colour; `loose` how much its corners move, below and above.
    card(kind, middle, side, up, normal, tint, loose) {
      const first = positions.length / 3;
      const left = (kind % LEAF_COLUMNS) / LEAF_COLUMNS;
      const top = 1 - Math.floor(kind / LEAF_COLUMNS) / LEAF_ROWS;
      for (const [across, high] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        positions.push(middle[0] + side[0] * across + up[0] * high, middle[1] + side[1] * across + up[1] * high, middle[2] + side[2] * across + up[2] * high);
        normals.push(normal[0], normal[1], normal[2]);
        places.push(left + (0.012 + 0.976 * (across + 1) / 2) / LEAF_COLUMNS, top - (0.012 + 0.976 * (1 - high) / 2) / LEAF_ROWS);
        let swing = loose[1];
        if (high < 0) {
          swing = loose[0];
        }
        marks.push(Math.min(255, tint[0] * 128), Math.min(255, tint[1] * 128), Math.min(255, tint[2] * 128), swing * 255);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    },
    count() {
      return indices.length / 6;
    },
    // Ends the heap: a geometry, or null where there is nothing in it.
    finish(THREE) {
      if (indices.length === 0) {
        return null;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(places), 2));
      geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(marks), 4));
      geometry.setIndex(indices);
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

// Adds a flat clump of leaves round a place: sprays that lie at every slant, the
// lower ones darker.
export function addClump(leaves, random, middle, radius, tall, count, crown, dim = 1) {
  for (let index = 0; index < count; index += 1) {
    const way = (index * 2.399963) + random() * 0.7;
    const away = Math.sqrt((index + 0.3) / count) * radius * 0.74;
    const up = (random() - 0.42) * tall * (1 - 0.6 * (away / radius));
    const size = radius * (0.40 + 0.22 * random()) * (1.15 - 0.3 * (away / radius));
    const spin = random() * 6.3;
    const slant = (random() - 0.5) * 1.9;
    const side = [Math.cos(spin) * size, 0, Math.sin(spin) * size];
    const over = [-Math.sin(spin) * Math.cos(slant) * size * 0.9, Math.sin(slant) * size * 0.9, Math.cos(spin) * Math.cos(slant) * size * 0.9];
    const outX = Math.cos(way) * (away / radius);
    const outZ = Math.sin(way) * (away / radius);
    const upward = 0.75 + up / Math.max(0.1, tall);
    const long = Math.hypot(outX, upward, outZ) || 1;
    const light = dim * (0.72 + 0.34 * random()) * (0.80 + 0.34 * Math.max(-1, Math.min(1, (up / Math.max(0.1, tall)) * 2)));
    const tint = crown.tint.map((part) => { return part * light; });
    leaves.card(crown.leaf, [middle[0] + Math.cos(way) * away, middle[1] + up, middle[2] + Math.sin(way) * away], side, over, [outX / long, upward / long, outZ / long], tint, [0.7, 0.7]);
  }
  leaves.crowns.push([middle[0], middle[1] + tall * 0.4, middle[2], radius * 0.92]);
}

// Adds a flat pad of leaves as old pines have them: two pads that stand upright
// and cross, and sprays that lie nearly level.
export function addPad(leaves, random, middle, radius, count, crown, dim = 1) {
  const turn = random() * 3.14;
  const tint = crown.tint.map((part) => { return part * dim; });
  for (let index = 0; index < count; index += 1) {
    const spin = turn + index * 1.57 + (random() - 0.5) * 0.5;
    const cosine = Math.cos(spin);
    const sine = Math.sin(spin);
    if (index < 2) {
      const size = radius * (0.95 + 0.2 * random());
      leaves.card(crown.pad, [middle[0], middle[1] + size * 0.12, middle[2]], [cosine * size, (random() - 0.5) * 0.24 * size, sine * size], [0, size * 0.52, 0], [-sine * 0.3, 0.95, cosine * 0.3], tint, [0.6, 0.7]);
    } else {
      const size = radius * (0.62 + 0.3 * random());
      const slant = (random() - 0.5) * 0.7;
      const away = radius * 0.36 * Math.sqrt(random());
      const light = 0.82 + 0.34 * random();
      leaves.card(crown.leaf, [middle[0] + Math.cos(spin * 2.3) * away, middle[1] + radius * (0.24 * random() - 0.06), middle[2] + Math.sin(spin * 2.3) * away], [cosine * size, slant * 0.4 * size, sine * size], [-sine * Math.cos(slant) * size, Math.sin(slant) * size, cosine * Math.cos(slant) * size], [0, 1, 0], tint.map((part) => { return part * light; }), [0.7, 0.7]);
    }
  }
  leaves.crowns.push([middle[0], middle[1] + radius * 0.3, middle[2], radius * 0.9]);
}

// Adds a fan of bare twigs at the end of a branch, `count` cards that go the way
// `out` and up.
export function addTwigs(leaves, random, end, out, size, count) {
  const long = Math.hypot(out[0], out[1], out[2]) || 1;
  const way = [out[0] / long, out[1] / long + 0.12, out[2] / long];
  const flat = Math.hypot(way[0], way[2]) || 1;
  for (let index = 0; index < count; index += 1) {
    // One card lies flat along the branch, the next one stands.
    let side = [(-way[2] / flat) * 0.95, 0.22 - 0.44 * random(), (way[0] / flat) * 0.95];
    if (index % 2 === 1) {
      side = [(-way[0] / flat) * way[1] * 0.9, flat * 0.9, (-way[2] / flat) * way[1] * 0.9];
    }
    const half = size / 2;
    leaves.card(LEAVES.twigs, [end[0] + way[0] * half * 0.92, end[1] + way[1] * half * 0.92, end[2] + way[2] * half * 0.92], side.map((part) => { return part * half; }), way.map((part) => { return part * half; }), [0, 1, 0], [0.74, 0.88, 0.78], [0, 0.6]);
  }
}

// Grows a tree. `tree`: { x, y, z (its foot), height, reach (how wide the crown
// is), turn, lean ([x, z] of its top), crown (one of CROWNS), limbs, cards (for
// each clump), around (sides of the trunk), thick, seed, roots, mossy }.
export function addTree(heap, leaves, random, tree) {
  const trunk = [];
  const thick = tree.thick || tree.height * 0.055;
  const steps = tree.steps || 7;
  // Where the trunk's middle is at a share of its height.
  function trunkAt(share) {
    const bend = Math.sin(share * 5.2 + tree.seed) * 0.085 * tree.height * (1 - 0.3 * share);
    const twist = Math.cos(share * 4.1 + tree.seed * 1.7) * 0.07 * tree.height * share;
    return [tree.x + tree.lean[0] * share * share + bend - Math.sin(tree.seed) * 0.085 * tree.height, tree.y - 0.3 + (tree.height * 0.80 + 0.3) * share, tree.z + tree.lean[1] * share * share + twist];
  }
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const middle = trunkAt(share);
    trunk.push([middle[0], middle[1], middle[2], thick * (1.35 * Math.pow(1 - share, 2.4) + 0.95 - 0.62 * share)]);
  }
  addTube(heap, trunk, { kind: KIND.bark, tone: 1.5, moss: tree.mossy || 0.3, open: 0.95, around: tree.around, knots: 0.55, seed: tree.seed });
  const roots = tree.roots || 0;
  for (let root = 0; root < roots; root += 1) {
    const way = (root / roots) * 6.283 + random() * 0.6;
    const long = thick * (3 + 3 * random());
    addTube(heap, [[tree.x + Math.cos(way) * thick * 0.4, tree.y + thick * 1.9, tree.z + Math.sin(way) * thick * 0.4, thick * 0.55], [tree.x + Math.cos(way) * thick * 1.3, tree.y + thick * 0.55, tree.z + Math.sin(way) * thick * 1.3, thick * 0.42], [tree.x + Math.cos(way) * long * 0.7, tree.y + 0.08, tree.z + Math.sin(way) * long * 0.7, thick * 0.28], [tree.x + Math.cos(way + 0.3) * long, tree.y - 0.25, tree.z + Math.sin(way + 0.3) * long, thick * 0.14]], { kind: KIND.bark, tone: 1.3, moss: 0.5, open: 0.8, around: Math.max(4, tree.around - 1), knots: 0.4, seed: tree.seed + root });
  }
  for (let limb = 0; limb < tree.limbs; limb += 1) {
    const share = 0.42 + 0.56 * ((limb + 0.5 * random()) / tree.limbs);
    const from = trunkAt(share);
    const way = tree.turn + limb * 2.4 + (random() - 0.5) * 0.7;
    const long = tree.reach * (0.62 + 0.46 * random()) * (1.12 - 0.5 * Math.max(0, share - 0.55));
    const rise = tree.height * (0.02 + 0.13 * random());
    const cosine = Math.cos(way);
    const sine = Math.sin(way);
    const wide = thick * (0.62 - 0.3 * share);
    // A crooked limb: out, down a little, then up under its leaves.
    const end = [from[0] + cosine * long * 0.86, from[1] + rise, from[2] + sine * long * 0.86];
    addTube(heap, [
      [from[0], from[1], from[2], wide],
      [from[0] + cosine * long * 0.28 - sine * long * 0.07, from[1] + rise * 0.1 + 0.05 * long, from[2] + sine * long * 0.28 + cosine * long * 0.07, wide * 0.78],
      [from[0] + cosine * long * 0.58 + sine * long * 0.06, from[1] + rise * 0.42, from[2] + sine * long * 0.58 - cosine * long * 0.06, wide * 0.52],
      [end[0], end[1], end[2], wide * 0.22],
    ], { kind: KIND.bark, tone: 1.45, moss: 0.2, open: 0.9, around: Math.max(3, tree.around - 2), knots: 0.3, seed: tree.seed + limb * 3 });
    const wideClump = tree.reach * (0.23 + 0.11 * random());
    addPad(leaves, random, [end[0], end[1] + wideClump * 0.1, end[2]], wideClump, Math.ceil(tree.cards * 0.8), tree.crown);
    // Bare twigs reach out from under the leaves, and a small pad sits half-way.
    addTwigs(leaves, random, [from[0] + cosine * long * 0.6, from[1] + rise * 0.45, from[2] + sine * long * 0.6], [cosine - sine * 0.8, 0.1, sine + cosine * 0.8], tree.reach * 0.42, 1);
    if (limb % 3 === 0) {
      addPad(leaves, random, [from[0] + cosine * long * 0.5 - sine * wideClump * 0.9, from[1] + rise * 0.8, from[2] + sine * long * 0.5 + cosine * wideClump * 0.9], wideClump * 0.66, Math.ceil(tree.cards * 0.5), tree.crown, 0.9);
    }
  }
  const crest = trunkAt(1);
  addPad(leaves, random, [crest[0], crest[1] + tree.height * 0.03, crest[2]], tree.reach * 0.32, tree.cards, tree.crown, 1.06);
}

// Hangs a curtain of vines from a place, across the way `turn` (radians, its
// width along the cosine and minus sine), `wide` and `long` metres.
export function hangVines(leaves, random, top, turn, wide, long, kind = LEAVES.curtain, light = 1, tint = [0.98, 1.0, 0.76]) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const shade = light * (0.85 + 0.35 * random());
  leaves.card(kind, [top[0], top[1] - long / 2, top[2]], [(cosine * wide) / 2, 0, (-sine * wide) / 2], [0, long / 2, 0], [sine * 0.8, 0.6, cosine * 0.8], tint.map((part) => { return part * shade; }), [0.55, 0]);
}

// Stands a plant on the ground: two cards that cross.
export function standPlant(leaves, random, place, kind, wide, tall, tint) {
  const turn = random() * 6.3;
  for (let part = 0; part < 2; part += 1) {
    const way = turn + part * 1.5;
    leaves.card(kind, [place[0], place[1] + tall * 0.47, place[2]], [(Math.cos(way) * wide) / 2, 0, (Math.sin(way) * wide) / 2], [(random() - 0.5) * 0.12 * tall, tall / 2, (random() - 0.5) * 0.12 * tall], [Math.sin(way) * 0.25, 0.95, -Math.cos(way) * 0.25], tint, [0, 0.5]);
  }
}

// Plants a bed: `count` plants of the kinds given within `radius` of a place, on
// the ground that heightAt(x, z) gives. `kinds`: rows of [leaf, width, height,
// tint].
export function plantBed(leaves, random, middle, radius, count, kinds, heightAt) {
  for (let index = 0; index < count; index += 1) {
    const way = random() * 6.3;
    const away = Math.sqrt(random()) * radius;
    const pointX = middle[0] + Math.cos(way) * away;
    const pointZ = middle[1] + Math.sin(way) * away;
    const [kind, wide, tall, tint] = kinds[Math.floor(random() * kinds.length)];
    const size = 0.7 + 0.6 * random();
    const light = 0.8 + 0.45 * fractalNoise(pointX * 0.7 + 50, pointZ * 0.7 + 50, 81, 2);
    standPlant(leaves, random, [pointX, heightAt(pointX, pointZ) - 0.04, pointZ], kind, wide * size, tall * size, tint.map((part) => { return part * light; }));
  }
}

// Clothes a rib or a branch in leaves: cards that lie along it, one behind the
// other, each turned a little further round. `line` is its points, `middle` the
// place it bends round, `wide` how far the leaves stand out on either side.
export function coatLine(leaves, random, line, middle, wide, layers, crown, dim) {
  for (let index = 1; index < line.length; index += 1) {
    const former = line[index - 1];
    const here = line[index];
    let wayX = here[0] - former[0];
    let wayY = here[1] - former[1];
    let wayZ = here[2] - former[2];
    const long = Math.hypot(wayX, wayY, wayZ) || 1;
    wayX /= long;
    wayY /= long;
    wayZ /= long;
    const place = [(here[0] + former[0]) / 2, (here[1] + former[1]) / 2, (here[2] + former[2]) / 2];
    let outX = place[0] - middle[0];
    let outY = place[1] - middle[1];
    let outZ = place[2] - middle[2];
    const lean = outX * wayX + outY * wayY + outZ * wayZ;
    outX -= wayX * lean;
    outY -= wayY * lean;
    outZ -= wayZ * lean;
    const reach = Math.hypot(outX, outY, outZ) || 1;
    outX /= reach;
    outY /= reach;
    outZ /= reach;
    const acrossX = wayY * outZ - wayZ * outY;
    const acrossY = wayZ * outX - wayX * outZ;
    const acrossZ = wayX * outY - wayY * outX;
    for (let layer = 0; layer < layers; layer += 1) {
      const turn = ((layer + 0.25 + 0.5 * random()) / layers) * Math.PI;
      const size = wide * (0.78 + 0.5 * random());
      const cosine = Math.cos(turn);
      const sine = Math.sin(turn);
      const over = [(acrossX * cosine + outX * sine) * size, (acrossY * cosine + outY * sine) * size, (acrossZ * cosine + outZ * sine) * size];
      const half = long * (0.62 + 0.2 * random());
      const light = dim * (0.74 + 0.4 * random());
      leaves.card(crown.leaf, place, [wayX * half, wayY * half, wayZ * half], over, [outX * 0.8, 0.5 + outY * 0.5, outZ * 0.8], crown.tint.map((part) => { return part * light; }), [0.4, 0.4]);
    }
  }
}

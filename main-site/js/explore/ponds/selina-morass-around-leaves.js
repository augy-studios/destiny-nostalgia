// Explore: leaves on cards, hanging vines and whole trees of the Selina Morass
// (see selina-morass-around.js). The trees are old, twisted and flat at the top;
// their crowns are clumps of feathery twigs with vines that hang far down.

import { LEAF_CELLS } from "./selina-morass-around-paint.js";
import { addRoot, makeHeap, smoothLine } from "./selina-morass-around-solid.js";

/* ------------------------------------------------------------------ */
/* Cards                                                                */
/* ------------------------------------------------------------------ */

// Starts a heap of cards, each cut from the sheet of leaves.
export function makeCards() {
  const positions = [];
  const normals = [];
  const places = [];
  const marks = [];
  const indices = [];

  // Adds one corner. `loose` says whether the wind moves it.
  function corner(point, normal, placeX, placeY, tint, open, loose) {
    positions.push(point[0], point[1], point[2]);
    normals.push(normal[0], normal[1], normal[2]);
    // Pictures stand on their heads for WebGL.
    places.push(placeX, 1 - placeY);
    let last = 0;
    if (loose) {
      last = 1;
    }
    marks.push(Math.min(255, tint[0] * 128), Math.min(255, tint[1] * 128), Math.min(255, tint[2] * 128), Math.floor(Math.min(1, Math.max(0, open)) * 127) * 2 + last);
  }

  // Adds a card from its middle `foot` line upward: `along` is the way and
  // length it goes, `side` the way and half width. With `bend` ([x, y, z]) it has
  // a joint in the middle, pushed that far.
  function card(foot, along, side, { cell, normal, tint, open, topOpen = open, isLooseFoot = false, isLooseTop = true, bend = null }) {
    const [left, top, wide, tall] = LEAF_CELLS[cell];
    const start = positions.length / 3;
    const rows = [[0, isLooseFoot, open]];
    if (bend !== null) {
      rows.push([0.55, isLooseTop, (open + topOpen) / 2]);
    }
    rows.push([1, isLooseTop, topOpen]);
    for (const [share, loose, light] of rows) {
      for (const way of [-1, 1]) {
        const point = foot.map((value, part) => {
          let push = 0;
          if (bend !== null && share === 0.55) {
            push = bend[part];
          }
          return value + along[part] * share + side[part] * way + push;
        });
        corner(point, normal, left + wide * (0.5 + 0.5 * way * 0.985), top + tall * (1 - share * 0.985) - tall * 0.004, tint, light, loose);
      }
    }
    for (let row = 0; row < rows.length - 1; row += 1) {
      const first = start + row * 2;
      indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
  }

  return {
    card,
    count() {
      return indices.length / 3;
    },
    finish(THREE) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(places), 2));
      geometry.setAttribute("mark", new THREE.BufferAttribute(new Uint8Array(marks), 4, true));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Crowns and vines                                                     */
/* ------------------------------------------------------------------ */

// Adds a wide flat layer of twigs round a place: `wide` across, less than a third
// as tall, pale on top and dark below.
export function addClump(cards, middle, wide, count, random, tint) {
  for (let index = 0; index < count; index += 1) {
    const turn = (index + random() * 0.7) * 2.399963;
    const out = Math.sqrt((index + 0.4) / count);
    const upward = 1 - out * out * (0.8 + 0.7 * random());
    const reach = wide * out * 0.84;
    const spot = [middle[0] + Math.cos(turn) * reach, middle[1] + upward * wide * 0.17 + (random() - 0.5) * wide * 0.1, middle[2] + Math.sin(turn) * reach];
    // It leans out: flat in the middle of the clump, steep at its rim.
    let lean = 0.16 + 0.5 * out + (random() - 0.5) * 0.5;
    if (index % 3 === 1) {
      // Some stand steeper, or the layer would vanish from the side.
      lean = 0.9 + 0.5 * out + (random() - 0.5) * 0.4;
    }
    const face = [Math.cos(turn) * Math.sin(lean), Math.cos(lean), Math.sin(turn) * Math.sin(lean)];
    const spin = (random() - 0.5) * 1.6;
    const level = [-Math.sin(turn), 0, Math.cos(turn)];
    const steep = [face[1] * level[2] - face[2] * level[1], face[2] * level[0] - face[0] * level[2], face[0] * level[1] - face[1] * level[0]];
    const size = wide * (0.42 + 0.2 * random());
    const side = level.map((value, part) => { return (value * Math.cos(spin) + steep[part] * Math.sin(spin)) * size; });
    const along = level.map((value, part) => { return (-value * Math.sin(spin) + steep[part] * Math.cos(spin)) * size * 1.7; });
    let cell = "spray";
    if (index % 3 === 0) {
      cell = "tuft";
    }
    const light = 0.72 + 0.42 * Math.max(0, upward) + (random() - 0.5) * 0.24;
    const normal = [face[0] * 0.8, 0.35 + face[1] * 0.75, face[2] * 0.8];
    cards.card(spot.map((value, part) => { return value - along[part] / 2; }), along, side, {
      cell, normal, tint: tint.map((value) => { return value * light; }), open: 0.42 + 0.5 * Math.max(0, upward), topOpen: 0.5 + 0.5 * Math.max(0, upward), isLooseFoot: true,
    });
  }
}

// Hangs a vine from a place; its lower end swings.
export function addVine(cards, top, long, wide, turn, cell, light) {
  const side = [Math.cos(turn) * wide, 0, Math.sin(turn) * wide];
  const normal = [-Math.sin(turn) * 0.7, 0.5, Math.cos(turn) * 0.7];
  // Drawn from the top down, so its foot is at the top of its picture.
  cards.card([top[0], top[1] - long, top[2]], [0, long, 0], side, {
    cell, normal, tint: [light, light, light], open: 0.62, topOpen: 0.45, isLooseFoot: true, isLooseTop: false,
  });
}

/* ------------------------------------------------------------------ */
/* Trees                                                                */
/* ------------------------------------------------------------------ */

// Builds a tree with its foot at 0. `detail` says how fine: { steps, sides,
// limbSteps, limbSides, roots, cards, vines, ropes }; `shape` how it grows:
// { height, girth, lean, split, limbs, spread, clump, rise }. Adds to `wood` and
// `cards`, and returns its clumps as [x, y, z, wide].
export function growTree(wood, cards, random, shape, detail) {
  const { height, girth, lean, split, limbs, spread, clump } = shape;
  const clumps = [];
  const bend = random() * 6.3;
  const trunk = [];
  const joints = 5;
  for (let joint = 0; joint <= joints; joint += 1) {
    const share = joint / joints;
    const swing = Math.sin(share * 5 + bend) * height * 0.035;
    const flare = 1 + 0.9 * Math.pow(1 - share, 7);
    trunk.push([lean[0] * share * share * height + Math.cos(bend) * swing, share * height * split - 0.4, lean[1] * share * share * height + Math.sin(bend) * swing, girth * (1 - 0.42 * share) * flare]);
  }
  const trunkAt = smoothLine(trunk);
  // Where the limbs part it narrows to a point, so that no cut end is seen.
  const last = trunk[joints];
  const former = trunk[joints - 1];
  const tapered = [...trunk, [last[0] + (last[0] - former[0]) * 0.55, last[1] + (last[1] - former[1]) * 0.55, last[2] + (last[2] - former[2]) * 0.55, girth * 0.12]];
  addRoot(wood, tapered, { steps: detail.steps, sides: detail.sides, ropes: detail.ropes, depth: 0.24, moss: 0.62, seed: random() * 9 });
  // Roots spread out over the ground.
  for (let root = 0; root < detail.roots; root += 1) {
    const turn = (root / detail.roots) * 6.283 + random() * 0.7;
    const out = girth * (2.6 + 2.8 * random());
    const side = turn + (random() - 0.5) * 0.9;
    addRoot(wood, [
      [Math.cos(turn) * girth * 0.55, girth * 2.3, Math.sin(turn) * girth * 0.55, girth * 0.5], [Math.cos(turn) * girth * 1.35, girth * 0.95, Math.sin(turn) * girth * 1.35, girth * 0.42],
      [Math.cos(turn) * out * 0.7, girth * 0.22, Math.sin(turn) * out * 0.7, girth * 0.3], [Math.cos(side) * out, -girth * 0.35, Math.sin(side) * out, girth * 0.16],
    ], { steps: 6, sides: 6, moss: 0.75, seed: root });
  }
  const top = trunk[joints];
  for (let limb = 0; limb < limbs; limb += 1) {
    const turn = (limb / limbs) * 6.283 + bend + random() * 0.8;
    const from = trunkAt(0.62 + 0.36 * ((limb * 0.618) % 1));
    const out = spread * (0.62 + 0.46 * random());
    const rise = height * (1 - split) * (0.35 + 0.8 * ((limb * 0.382 + 0.3) % 1));
    const crook = (random() - 0.5) * 1.1;
    const joint = [from[0] + Math.cos(turn + crook) * out * 0.42, top[1] + rise * 0.42 - (top[1] - from[1]) * 0.5, from[2] + Math.sin(turn + crook) * out * 0.42, girth * 0.3];
    const bow = [from[0] + Math.cos(turn - crook * 0.4) * out * 0.72, top[1] + rise * 0.66, from[2] + Math.sin(turn - crook * 0.4) * out * 0.72, girth * 0.2];
    const end = [from[0] + Math.cos(turn) * out, top[1] + rise, from[2] + Math.sin(turn) * out, girth * 0.09];
    addRoot(wood, [[from[0], from[1], from[2], girth * 0.44], joint, bow, end], { steps: detail.limbSteps, sides: detail.limbSides, moss: 0.5, seed: limb });
    const size = clump * (0.8 + 0.45 * random());
    clumps.push([end[0], end[1] + size * 0.1, end[2], size]);
    clumps.push([bow[0] + (random() - 0.5) * size, bow[1] + size * 0.42, bow[2] + (random() - 0.5) * size, size * 0.82]);
    if (detail.limbSides > 3) {
      // A side limb with a clump of its own.
      const away = turn + 0.75 * Math.sign(crook + 0.01);
      const tip = [joint[0] + Math.cos(away) * out * 0.42, joint[1] + rise * 0.3, joint[2] + Math.sin(away) * out * 0.42, girth * 0.06];
      addRoot(wood, [joint, [(joint[0] + tip[0]) / 2, (joint[1] + tip[1]) / 2 + 0.4, (joint[2] + tip[2]) / 2, girth * 0.12], tip], { steps: 4, sides: 4, moss: 0.4, seed: limb + 20 });
      clumps.push([tip[0], tip[1] + size * 0.1, tip[2], size * 0.72]);
    }
  }
  // The highest one closes the crown.
  clumps.push([top[0], top[1] + height * (1 - split) * 0.92, top[2], clump * 1.25]);
  clumps.forEach((spot, index) => {
    const shade = 0.9 + 0.22 * random();
    const count = Math.max(4, Math.round(detail.cards * (0.6 + 0.4 * (spot[3] / clump))));
    addClump(cards, spot, spot[3], count, random, [shade * (0.94 + 0.12 * random()), shade, shade * 0.98]);
    if (index < detail.vines) {
      const away = spot[3] * 0.5 * random();
      const turn = random() * 6.3;
      const long = Math.min(spot[1] * 0.72, 2.4 + random() * 5.2);
      let cell = "vine";
      if (index % 2 === 1) {
        cell = "beard";
      }
      addVine(cards, [spot[0] + Math.cos(turn) * away, spot[1] + 0.25, spot[2] + Math.sin(turn) * away], long, long * 0.25, random() * 3.1, cell, 0.85 + 0.3 * random());
    }
  });
  return clumps;
}

// A tree as a pair of geometries, to be put down many times.
export function makeTreeModel(THREE, random, shape, detail) {
  const wood = makeHeap();
  const cards = makeCards();
  const clumps = growTree(wood, cards, random, shape, detail);
  return { wood: wood.finish(THREE), leaves: cards.finish(THREE), clumps, height: shape.height };
}

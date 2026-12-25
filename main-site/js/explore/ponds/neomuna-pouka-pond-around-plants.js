// Explore: the plants of the Hall of Heroes round the Pouka Pond (see
// neomuna-pouka-pond-around.js): the tree in the great black pot, the small plants at its
// foot, and the red-flowered bushes in the beds of the memorial room.
//
// They are cut from the picture that the pond's own plants use, and wear its material.

import { leafSpot } from "../../fishing/ponds/neomuna-pouka-pond-leaves.js";
import { addBar, addSheet, blend, dimmed, geometryOf, makePile, noLight } from "../../fishing/ponds/neomuna-pouka-pond-shapes.js";
import { MEMORIAL, RING } from "./neomuna-pouka-pond-around-plan.js";
import { BEDS, LEVELS } from "./neomuna-pouka-pond-around-beyond.js";

const FULL_TURN = Math.PI * 2;
const RED = [255, 44, 66];
const WOOD = [170, 146, 132];
// Where the earth in the pot lies, and how high the tree may grow.
const POT_TOP = 3.1;

// A flat leaf round `middle`, tipped to the side and up at its rim.
function addPad(pile, random, middle, radius, tint) {
  const turn = random() * FULL_TURN;
  const tip = [(random() - 0.5) * 0.9, (random() - 0.5) * 0.9];
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  let kind = "padFresh";
  if (random() < 0.32) {
    kind = "padOld";
  }
  addSheet(pile, pile.bends, pile.bends, (columnShare, rowShare) => {
    const across = (columnShare * 2 - 1) * radius;
    const along = (rowShare * 2 - 1) * radius;
    const x = across * cosine - along * sine;
    const z = across * sine + along * cosine;
    return { place: [middle[0] + x, middle[1] + x * tip[0] + z * tip[1] + ((across * across + along * along) / radius) * 0.18, middle[2] + z], spot: leafSpot(kind, columnShare, rowShare), colour: tint };
  }, noLight);
}

// A star of pointed petals in two rings.
function addFlower(pile, random, middle, size, tint, rings) {
  for (const [count, long, tilt] of [[7, 0.52, 1.15], [6, 0.46, 0.6]].slice(0, rings)) {
    const start = random() * FULL_TURN;
    for (let petal = 0; petal < count; petal += 1) {
      const turn = start + (petal / count) * FULL_TURN;
      const lean = tilt + (random() - 0.5) * 0.3;
      const reach = size * long * (0.9 + random() * 0.2);
      const shown = dimmed(tint, 0.72 + random() * 0.45);
      addSheet(pile, 1, 1, (columnShare, rowShare) => {
        const aside = (columnShare - 0.5) * size * 0.2;
        const out = Math.sin(lean) * reach * rowShare;
        return { place: [middle[0] + Math.cos(turn) * out - Math.sin(turn) * aside, middle[1] + Math.cos(lean) * reach * rowShare, middle[2] + Math.sin(turn) * out + Math.cos(turn) * aside], spot: leafSpot("petal", columnShare, rowShare), colour: shown };
      }, noLight);
    }
  }
}

// Two crossed strips that hang from `top`.
function addStrand(pile, random, kind, top, wide, long, tint) {
  const turn = random() * Math.PI;
  const sway = (random() - 0.5) * 0.12 * long;
  for (const quarter of [0, Math.PI / 2]) {
    addSheet(pile, 1, pile.bends, (columnShare, rowShare) => {
      const aside = (columnShare - 0.5) * wide;
      const low = 1 - rowShare;
      return { place: [top[0] + Math.cos(turn + quarter) * aside + sway * low * low, top[1] - long * low, top[2] + Math.sin(turn + quarter) * aside], spot: leafSpot(kind, columnShare, rowShare), colour: tint };
    }, noLight);
  }
}

// Bark, wound along a bough.
function barkSpot(columnShare, rowShare) {
  return leafSpot("bark", columnShare, (rowShare * 5) % 1);
}

// A long leaf that rises from `foot` and bends over.
function addBlade(pile, random, kind, foot, long, wide, tint) {
  const turn = random() * FULL_TURN;
  const to = 0.5 + random() * 0.8;
  addSheet(pile, 1, pile.bends + 1, (columnShare, rowShare) => {
    const lean = 0.2 + (to - 0.2) * rowShare;
    const aside = (columnShare - 0.5) * wide;
    const out = Math.sin(lean) * long * rowShare;
    return { place: [foot[0] + Math.cos(turn) * out - Math.sin(turn) * aside, foot[1] + Math.cos(lean * 0.8) * long * rowShare, foot[2] + Math.sin(turn) * out + Math.cos(turn) * aside], spot: leafSpot(kind, columnShare, rowShare), colour: tint };
  }, noLight);
}

/* ------------------------------------------------------------------ */
/* The tree in the pot                                                  */
/* ------------------------------------------------------------------ */

// Adds the tree: bare twisted trunks that sweep out of the pot and up, forking again and
// again into thin upright boughs, with leaves, red stars and hanging strands at the top.
function addPotTree(THREE, pile, random, detail) {
  const crowns = [];
  const boughSides = [4, 5, 8][detail];

  // One bough that forks at its end, until it reaches the crown.
  function growBough(from, way, long, thick, storey) {
    const bends = [from];
    const swing = [random() * 6, random() * 6];
    for (let step = 1; step <= 4; step += 1) {
      const share = step / 4;
      const rise = way[1] * long * share;
      const curl = (Math.sin(share * 4.4 + swing[0]) - Math.sin(swing[0])) * long * 0.12;
      bends.push([from[0] + way[0] * long * share + curl, from[1] + rise, from[2] + way[2] * long * share + (Math.cos(share * 4 + swing[1]) - Math.cos(swing[1])) * long * 0.12]);
    }
    const end = bends[4];
    addBar(THREE, pile, bends, thick, thick * 0.6, [3, 5, 9][detail], Math.max(3, boughSides - storey * 2), barkSpot, dimmed(WOOD, 0.4 + 0.12 * storey + random() * 0.22));
    if (storey >= [2, 3, 3][detail] || end[1] > 8.9) {
      crowns.push(end);
      return;
    }
    let forks = 2;
    if (storey > 0 && random() < 0.42) {
      forks = 3;
    }
    const spin = random() * FULL_TURN;
    for (let fork = 0; fork < forks; fork += 1) {
      const turn = spin + (fork / forks) * FULL_TURN;
      const spread = 0.42 + random() * 0.3;
      const next = [way[0] * 0.95 + Math.cos(turn) * spread, 0.9 + random() * 0.12, way[2] * 0.95 + Math.sin(turn) * spread];
      const size = Math.hypot(next[0], next[1], next[2]);
      growBough(end, [next[0] / size, next[1] / size, next[2] / size], long * (0.68 + random() * 0.14), thick * 0.54, storey + 1);
    }
  }

  for (let trunk = 0; trunk < [4, 5, 6][detail]; trunk += 1) {
    const turn = (trunk / [4, 5, 6][detail]) * FULL_TURN + (random() - 0.5) * 0.5;
    const lean = 0.5 + random() * 0.42;
    const size = Math.hypot(lean, 1);
    growBough([Math.cos(turn) * 0.5 + RING.x, POT_TOP - 0.15, Math.sin(turn) * 0.5 + RING.z], [(Math.cos(turn) * lean) / size, 1 / size, (Math.sin(turn) * lean) / size], 2.1 + random() * 0.5, 0.23 + random() * 0.08, 0);
  }
  // Roots that knot over the earth.
  for (let root = 0; root < 7; root += 1) {
    const turn = random() * FULL_TURN;
    const out = [Math.cos(turn), Math.sin(turn)];
    addBar(THREE, pile, [[out[0] * 0.3, POT_TOP + 0.3, RING.z + out[1] * 0.3], [out[0] * 0.8, POT_TOP + 0.16, RING.z + out[1] * 0.8], [out[0] * 1.2, POT_TOP - 0.06, RING.z + out[1] * 1.2]], 0.13, 0.05, 5, 5, barkSpot, dimmed(WOOD, 0.42));
  }
  // The crown: a shelf of leaves round the end of every bough.
  const share = [0.3, 0.48, 1.05][detail] * Math.min(1, 46 / crowns.length);
  for (const head of crowns) {
    for (let pad = 0; pad < Math.round([17, 17, 9][detail] * share); pad += 1) {
      const turn = random() * FULL_TURN;
      const out = Math.sqrt(random()) * 1.05;
      const up = Math.min(9.7, head[1] + 0.35 + (random() - 0.3) * 0.8);
      const green = blend([86, 126, 60], [120, 140, 74], random());
      addPad(pile, random, [head[0] + Math.cos(turn) * out, up, head[2] + Math.sin(turn) * out], 0.14 + random() * 0.24, dimmed(green, 0.24 + random() * 0.32));
    }
    let flowers = 0;
    if (random() < 0.42) {
      flowers = 1;
    }
    for (let flower = 0; flower < flowers; flower += 1) {
      const turn = random() * FULL_TURN;
      const out = random() * 0.95;
      addFlower(pile, random, [head[0] + Math.cos(turn) * out, Math.min(9.5, head[1] + 0.25 + random() * 0.35), head[2] + Math.sin(turn) * out], 0.5 + random() * 0.26, dimmed(RED, 0.5 + random() * 0.25), 1 + Math.min(1, detail));
    }
    // Long thin strands, some of them as good as down to the pot.
    for (let strand = 0; strand < Math.round(2.4 * share) + 1; strand += 1) {
      const turn = random() * FULL_TURN;
      const out = Math.sqrt(random()) * 1.25;
      const top = [head[0] + Math.cos(turn) * out, head[1] + 0.15, head[2] + Math.sin(turn) * out];
      const long = 1.2 + random() * 3.6;
      let kind = "threads";
      // Half of them are dry and brown.
      let tint = dimmed(blend([92, 142, 84], [122, 124, 88], Math.round(random())), 0.3 + random() * 0.3);
      if (random() < 0.02) {
        kind = "wisteria";
        tint = dimmed([204, 150, 190], 0.3 + random() * 0.3);
      } else if (random() < 0.03) {
        kind = "wisteriaThin";
        tint = dimmed([190, 120, 120], 0.3 + random() * 0.3);
      }
      addStrand(pile, random, kind, top, 0.44 + random() * 0.36, Math.min(long, top[1] - 1.6), tint);
    }
  }
}

// Dark spiky plants and a few red leaves in the bed at the pot's foot, and the small
// white cube pots before it.
function addPotBed(pile, random, detail) {
  const count = [16, 50, 110][detail];
  for (let plant = 0; plant < count; plant += 1) {
    const turn = random() * FULL_TURN;
    const out = 2.1 + random() * 0.7;
    const foot = [RING.x + Math.cos(turn) * out, 0.6, RING.z + Math.sin(turn) * out];
    let kind = "spike";
    let tint = dimmed([92, 66, 92], 0.5 + random() * 0.6);
    if (random() < 0.4) {
      kind = "fern";
      tint = dimmed([74, 96, 80], 0.5 + random() * 0.6);
    }
    addBlade(pile, random, kind, foot, 0.32 + random() * 0.42, 0.12 + random() * 0.1, tint);
  }
}

/* ------------------------------------------------------------------ */
/* The bushes of the memorial room                                      */
/* ------------------------------------------------------------------ */

// Adds one low, wide bush: a few creeping stems with shelves of leaves and red stars.
function addBush(THREE, pile, random, detail, foot, reach, high) {
  const stems = [3, 4, 7][detail];
  for (let stem = 0; stem < stems; stem += 1) {
    const turn = (stem / stems) * FULL_TURN + random() * 0.6;
    const out = reach * (0.35 + random() * 0.75);
    const up = high * (0.4 + random() * 0.7);
    const head = [foot[0] + Math.cos(turn) * out, foot[1] + up, foot[2] + Math.sin(turn) * out * 0.7];
    addBar(THREE, pile, [foot, [foot[0] + Math.cos(turn) * out * 0.3, foot[1] + up * 0.55, foot[2] + Math.sin(turn) * out * 0.2], [foot[0] + Math.cos(turn) * out * 0.7, foot[1] + up * 0.7, foot[2] + Math.sin(turn) * out * 0.55], head], 0.09, 0.03, [3, 5, 6][detail], [3, 4, 5][detail], barkSpot, dimmed(WOOD, 0.6 + random() * 0.3));
    for (let pad = 0; pad < [6, 17, 12][detail]; pad += 1) {
      const around = random() * FULL_TURN;
      const away = Math.sqrt(random()) * 1.0;
      addPad(pile, random, [head[0] + Math.cos(around) * away, head[1] + (random() - 0.4) * 0.35, head[2] + Math.sin(around) * away], 0.09 + random() * 0.15, dimmed(blend([96, 146, 62], [138, 160, 84], random()), 0.7 + random() * 0.4));
    }
    for (let flower = 0; flower < [1, 1, 2][detail]; flower += 1) {
      const around = random() * FULL_TURN;
      addFlower(pile, random, [head[0] + Math.cos(around) * 0.5, head[1] + 0.2 + random() * 0.25, head[2] + Math.sin(around) * 0.5], 0.5 + random() * 0.24, RED, 1 + Math.min(1, detail));
    }
    for (let strand = 0; strand < [1, 2, 3][detail]; strand += 1) {
      const top = [head[0] + (random() - 0.5) * 1.2, head[1], head[2] + (random() - 0.5) * 1.2];
      addStrand(pile, random, "wisteriaThin", top, 0.24, Math.max(0.3, Math.min(1.2, up) * (0.4 + random() * 0.5)), dimmed([172, 176, 110], 0.6 + random() * 0.4));
    }
  }
}

// Leaves and stars that float on the two pools and round the columns' feet.
function addFloating(pile, random, detail) {
  for (const [x, across, reach] of [[43, 4.2, 1.5], [52, -4.8, 1.7], [46, -4.2, 1.2], [58, 4.6, 1.5]]) {
    for (let pad = 0; pad < [5, 10, 14][detail]; pad += 1) {
      const turn = random() * FULL_TURN;
      const away = Math.sqrt(random()) * reach;
      addPad(pile, random, [x + Math.cos(turn) * away * 1.5, LEVELS.water + 0.08, MEMORIAL.z + across + Math.sin(turn) * away * 0.8], 0.14 + random() * 0.2, dimmed([150, 170, 86], 0.6 + random() * 0.4));
    }
    for (let flower = 0; flower < 4; flower += 1) {
      addFlower(pile, random, [x + (random() - 0.5) * reach * 1.8, LEVELS.water + 0.3, MEMORIAL.z + across + (random() - 0.5) * reach], 0.55, RED, 1 + Math.min(1, detail));
    }
  }
}

// Grows all of it into meshes that wear `material`, the pond's own.
export function makePlants(THREE, random, detail, material) {
  // How many pieces each leaf is bent into.
  const bends = [1, 1, 2][detail];
  const tree = Object.assign(makePile(), { bends });
  addPotTree(THREE, tree, random, detail);
  addPotBed(tree, random, detail);
  const garden = Object.assign(makePile(), { bends });
  for (const [x, across, halfLong, halfWide] of BEDS) {
    const count = [1, 2, 2][detail];
    for (let bush = 0; bush < count; bush += 1) {
      addBush(THREE, garden, random, detail, [x + (bush - (count - 1) / 2) * halfLong, LEVELS.floor + 0.6, across], 1.9, 1.1 + random() * 1.5);
    }
    // Purple and red undergrowth, so that the earth does not lie bare.
    for (let plant = 0; plant < [6, 34, 60][detail]; plant += 1) {
      const turn = random() * FULL_TURN;
      const away = Math.sqrt(random());
      const foot = [x + Math.cos(turn) * away * (halfLong - 0.4), LEVELS.floor + 0.58, across + Math.sin(turn) * away * (halfWide - 0.3)];
      addBlade(garden, random, "spike", foot, 0.4 + random() * 0.5, 0.12 + random() * 0.12, dimmed(blend([150, 50, 110], [96, 120, 80], random()), 0.6 + random() * 0.6));
    }
  }
  addFloating(garden, random, detail);
  return [[tree, "hall-tree"], [garden, "hall-garden"]].map(([pile, name]) => {
    const mesh = new THREE.Mesh(geometryOf(THREE, pile), material);
    mesh.name = name;
    return mesh;
  });
}

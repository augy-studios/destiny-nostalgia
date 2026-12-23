// Fishing: the garden of the Pouka Pond (see ponds/neomuna-pouka-pond.js): the two twisted
// trees with lily pads for leaves, the bronze plants in the two bowls, the rafts of pads
// with their star lilies, and the dead leaves along the rim.
//
// Every leaf is a bent sheet with a piece of one painted canvas on it
// (ponds/neomuna-pouka-pond-leaves.js), all in one pile, so that they draw in one go.

import { countFor } from "../scene-parts.js";
import { noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL } from "../scene-terrain.js";
import { leafSpot } from "./neomuna-pouka-pond-leaves.js";
import { BOWLS, BOWL_RADIUS, edgePlaces } from "./neomuna-pouka-pond-rim.js";
import { LEDGE_TOP, TREE_POTS } from "./neomuna-pouka-pond-room.js";
import { addBar, addSheet, blend, dimmed, hazeOver, lightInRoom, makePile } from "./neomuna-pouka-pond-shapes.js";

const CLEAN = [255, 255, 255];
// The star lilies: deep red, and the pink ones, as tints.
const RED = [255, 40, 72];
const PINK = [255, 62, 158];

// Starts the garden's pile. Its `bends` is how many pieces the small leaves are bent into.
export function makeGarden(quality) {
  return Object.assign(makePile(), { bends: countFor(quality, 2, 2, 1) });
}

// Light that comes through thin leaves and petals as well as off them.
function lightThrough(normal, place, colour) {
  return blend(lightInRoom(normal, place, colour), hazeOver(dimmed(colour, 0.92), place), 0.5);
}

/* ------------------------------------------------------------------ */
/* One leaf, one flower, one pad                                        */
/* ------------------------------------------------------------------ */

// Adds a long leaf that rises from `foot` and leans over. `look` holds its `kind`, how
// `long` and `wide` it is (metres), the way it leans (`turn`), its lean at the foot and at
// the tip (`from`, `to`, radians off upright), how far its sides fold up (`cup`), and the
// `lowTint` and `tint` it is coloured by.
function addLeaf(pile, foot, look, columns, rows) {
  const { kind, long, wide, turn, from, to, cup = 0.3, tint = CLEAN, lowTint = tint, wave = 0 } = look;
  // The middle line, bent more and more on its way up.
  const line = [[0, 0]];
  for (let row = 1; row <= rows; row += 1) {
    const lean = from + (to - from) * Math.pow((row - 0.5) / rows, 1.3);
    const last = line[row - 1];
    line.push([last[0] + (Math.sin(lean) * long) / rows, last[1] + (Math.cos(lean) * long) / rows]);
  }
  addSheet(pile, columns, rows, function onLeaf(columnShare, rowShare) {
    const row = Math.round(rowShare * rows);
    const aside = columnShare * 2 - 1;
    const lean = from + (to - from) * Math.pow(rowShare, 1.3);
    const fold = Math.abs(aside) * wide * cup + wave * Math.sin(rowShare * 15 + aside * 3) * Math.abs(aside);
    // Its sides fold back toward the plant's middle.
    const out = line[row][0] - fold * Math.cos(lean);
    const up = line[row][1] + fold * Math.sin(lean);
    const side = aside * wide * 0.5;
    return {
      place: [foot[0] + Math.cos(turn) * out - Math.sin(turn) * side, foot[1] + up, foot[2] + Math.sin(turn) * out + Math.cos(turn) * side],
      spot: leafSpot(kind, columnShare, rowShare),
      colour: blend(lowTint, tint, Math.min(1, rowShare * 1.7)),
    };
  }, lightThrough);
}

// Adds a star lily at the end of a stalk, `size` metres across.
function addFlower(pile, random, middle, size, tint, detail) {
  const rings = [[8, 0.5, 1.22], [7, 0.47, 0.72], [5, 0.36, 0.26]];
  for (let ring = 0; ring < Math.min(rings.length, detail); ring += 1) {
    const [count, long, tilt] = rings[ring];
    const start = random() * 6;
    for (let petal = 0; petal < count; petal += 1) {
      addLeaf(pile, [middle[0], middle[1], middle[2]], {
        kind: "petal", long: size * long * (0.9 + random() * 0.24), wide: size * 0.2, turn: start + (petal / count) * Math.PI * 2,
        from: tilt * 0.6, to: tilt + (random() - 0.5) * 0.3, cup: 0.2, tint: dimmed(tint, 0.8 + random() * 0.4), lowTint: dimmed(tint, 0.6),
      }, 1, pile.bends);
    }
  }
}

// Adds a thin stalk from one place to another.
function addStalk(pile, from, to, thick, colour) {
  const [spotAcross, spotUp] = leafSpot("bark", 0.4, 0.5);
  for (const way of [[1, 0], [0, 1]]) {
    addSheet(pile, 1, 3, function onStalk(columnShare, rowShare) {
      const aside = (columnShare * 2 - 1) * thick;
      const bend = Math.sin(rowShare * Math.PI) * 0.03;
      return {
        place: [from[0] + (to[0] - from[0]) * rowShare + way[0] * aside + bend, from[1] + (to[1] - from[1]) * rowShare, from[2] + (to[2] - from[2]) * rowShare + way[1] * aside],
        spot: [spotAcross + columnShare * 0.02, spotUp + rowShare * 0.1],
        colour,
      };
    });
  }
}

// Adds a lily pad lying at `middle`, tipped by `tip` (rise per metre to the side and to the
// back) with its rim turned up by `cup`.
function addPad(pile, middle, radius, turn, tip, cup, kind, tint) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  addSheet(pile, pile.bends, pile.bends, function onPad(columnShare, rowShare) {
    const across = (columnShare * 2 - 1) * radius;
    const along = (rowShare * 2 - 1) * radius;
    const x = across * cosine - along * sine;
    const z = across * sine + along * cosine;
    return { place: [middle[0] + x, middle[1] + x * tip[0] + z * tip[1] + ((across * across + along * along) / radius) * cup, middle[2] + z], spot: leafSpot(kind, columnShare, rowShare), colour: tint };
  }, lightThrough);
}

// Adds two crossed sheets that hang down from `top`, for strands and threads.
function addHanging(pile, random, kind, top, wide, long, tint) {
  const turn = random() * Math.PI;
  const sway = (random() - 0.5) * 0.14 * long;
  for (const quarter of [0, Math.PI / 2]) {
    addSheet(pile, 1, pile.bends, function onStrand(columnShare, rowShare) {
      const aside = (columnShare - 0.5) * wide;
      const low = 1 - rowShare;
      return {
        place: [top[0] + Math.cos(turn + quarter) * aside + sway * low * low, top[1] - long * low, top[2] + Math.sin(turn + quarter) * aside],
        spot: leafSpot(kind, columnShare, rowShare),
        colour: tint,
      };
    }, lightThrough);
  }
}

/* ------------------------------------------------------------------ */
/* The trees                                                            */
/* ------------------------------------------------------------------ */

// Where the pads of each tree gather, from the middle of its pot: [x, y, z, radius, how many
// flowers, how many strands]. The left one climbs toward the waterfall; the right one
// spreads wide and low, with a thin shoot over it.
const LEFT_CROWN = [
  [-3.7, 2.5, 0.5, 0.8, 3, 3], [-3.0, 3.6, -0.3, 0.7, 3, 0], [-2.7, 1.1, 1.0, 0.6, 3, 5], [-1.9, 2.8, 0.8, 0.75, 2, 6], [-1.7, 4.2, -0.5, 0.75, 3, 1], [-0.7, 3.4, 0.9, 0.9, 3, 9], [-0.3, 4.9, -0.3, 0.7, 2, 0],
  [0.7, 4.0, 0.5, 0.85, 3, 10], [1.1, 5.7, -0.6, 0.6, 3, 0], [1.9, 4.5, 0.1, 0.8, 2, 3], [2.7, 5.2, -0.4, 0.75, 3, 2], [3.3, 4.0, 0.4, 0.55, 1, 6], [4.2, 5.0, 0.2, 0.8, 3, 2], [5.0, 5.8, -0.2, 0.5, 2, 0],
];
const RIGHT_CROWN = [
  [-4.4, 3.0, 0.3, 0.75, 2, 7], [-3.5, 4.0, 0.2, 0.7, 3, 1], [-3.0, 3.0, 0.8, 0.7, 2, 8], [-2.3, 4.8, -0.6, 0.65, 3, 0], [-1.6, 3.7, 0.4, 0.8, 3, 5], [-1.3, 6.1, -0.6, 0.45, 2, 0], [-0.5, 4.8, 0.1, 0.75, 3, 1], [0.2, 2.9, 1.0, 0.65, 2, 6],
  [0.8, 5.3, -0.4, 0.5, 2, 0], [1.4, 3.9, 0.3, 0.85, 3, 4], [2.4, 3.1, 0.8, 0.8, 3, 9], [2.9, 4.4, -0.3, 0.6, 2, 0], [3.7, 3.4, 0.4, 0.8, 3, 8], [4.3, 2.2, 0.7, 0.55, 2, 3], [0.7, 1.2, 1.2, 0.5, 3, 3],
];

// A bent, knotted way from one place to another, that swells outward before it climbs.
function limbLine(random, from, to, bulge) {
  const points = [];
  const steps = 9;
  const swing = [random() * 6, random() * 6];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const loose = Math.sin(share * Math.PI);
    const climb = Math.pow(share, 1.35);
    const outward = Math.pow(share, 0.75);
    points.push([
      from[0] + (to[0] - from[0]) * outward + (Math.sin(share * 8.5 + swing[0]) * 0.42 + bulge * Math.sign(to[0] - from[0]) * 0.4) * loose,
      from[1] + (to[1] - from[1]) * climb + Math.sin(share * 10 + swing[1]) * 0.26 * loose,
      from[2] + (to[2] - from[2]) * share + (Math.cos(share * 6 + swing[1]) * 0.3 + 0.35) * loose,
    ]);
  }
  return points;
}

// How long something may hang from `top` before it touches the pot, the ledge or the water
// under it. `middle` is the middle of the tree's pot.
function roomBelow(top, middle) {
  let ground = LEDGE_TOP;
  if (Math.hypot(top[0] - middle[0], top[2] - middle[2]) < 2.3) {
    ground = LEDGE_TOP + 0.62;
  } else if (top[2] > -23.2) {
    ground = WATER_LEVEL;
  }
  return Math.max(0, top[1] - ground - 0.12);
}

// Adds one tree in the pot at `middle`.
function addTree(THREE, context, pile, middle, crown) {
  // How much larger than its plan the tree is.
  const spread = 1.12;
  const { random, quality } = context;
  const wood = [206, 186, 164];
  const detail = countFor(quality, 3, 2, 2);
  const share = countFor(quality, 1, 0.72, 0.5);
  function barkSpot(columnShare, rowShare) {
    const along = (rowShare * 5) % 1;
    return leafSpot("bark", columnShare, along);
  }
  for (const clump of crown) {
    const head = [middle[0] + clump[0] * spread, middle[1] + clump[1], middle[2] + clump[2]];
    const foot = [middle[0] + clump[0] * 0.17 + (random() - 0.5) * 0.3, middle[1] - 0.05, middle[2] + 0.3 + (random() - 0.5) * 0.5];
    // A stem, or for a large clump two that wind round each other.
    const stems = Math.min(countFor(quality, 2, 2, 1), 1 + Math.round(clump[3] * 0.9));
    const line = limbLine(random, foot, [head[0], head[1] - 0.12, head[2]], 0.6 + random() * 0.8);
    for (let stem = 0; stem < stems; stem += 1) {
      const start = (stem / stems) * 6.3;
      const wound = [];
      for (let index = 0; index < line.length; index += 1) {
        const windRadius = 0.1 * (1 - index / line.length) + 0.03 + 0.06 * Math.max(0, index - 6);
        wound.push([line[index][0] + Math.cos(start + index * 1.3) * windRadius, line[index][1] + Math.sin(start + index * 1.3) * windRadius * 0.6, line[index][2] + Math.sin(start + index * 1.3) * windRadius]);
      }
      addBar(THREE, pile, wound, 0.11 - 0.03 * stem, 0.02, countFor(quality, 30, 20, 10), countFor(quality, 7, 5, 3), barkSpot, dimmed(wood, 0.78 + random() * 0.34));
    }
    // Twigs up into the pads.
    for (let twig = 0; twig < Math.round(6 * share); twig += 1) {
      const turn = random() * 6.3;
      const reach = clump[3] * (0.4 + random() * 0.6);
      const from = line[7];
      addBar(THREE, pile, [from, [(from[0] + head[0]) / 2 + Math.cos(turn) * reach * 0.6, (from[1] + head[1]) / 2 - 0.1, (from[2] + head[2]) / 2 + Math.sin(turn) * reach * 0.6], [head[0] + Math.cos(turn) * reach, head[1] - 0.04, head[2] + Math.sin(turn) * reach]], 0.03, 0.009, countFor(quality, 7, 6, 4), countFor(quality, 4, 3, 3), barkSpot, dimmed(wood, 0.6 + random() * 0.3));
    }
    // The pads: a tilted, ragged shelf with bare gaps in it, a few strays far above and
    // below. The low ones lie in the shade of the others.
    const pads = Math.round(23 * clump[3] * share) + 2;
    const slant = [(random() - 0.5) * 0.7, (random() - 0.5) * 0.5];
    const gapTurn = random() * 6.3;
    for (let pad = 0; pad < pads; pad += 1) {
      const turn = gapTurn + 0.5 + random() * 5.1;
      const out = Math.sqrt(random()) * clump[3] * (0.8 + random() * 0.4);
      const lift = (random() + random() + random() - 1.35) * 0.8;
      let kind = "padFresh";
      if (random() < 0.3) {
        kind = "padOld";
      }
      const green = blend([84, 128, 62], [124, 146, 76], random());
      const shade = 0.5 + 0.5 * Math.min(1, Math.max(0, lift + 0.55)) + random() * 0.22;
      const x = Math.cos(turn) * out;
      const z = Math.sin(turn) * out;
      addPad(pile, [head[0] + x, head[1] + lift + x * slant[0] * 0.5 + z * slant[1] * 0.5, head[2] + z], 0.13 + random() * random() * 0.36 + random() * 0.09, random() * 6.3, [slant[0] + (random() - 0.5) * 0.9, slant[1] + 0.14 + (random() - 0.5) * 0.7], 0.12 + random() * 0.14, kind, dimmed(green, shade));
    }
    for (let flower = 0; flower < clump[4]; flower += 1) {
      const turn = random() * 6.3;
      const out = random() * clump[3] * 0.85;
      const foot = [head[0] + Math.cos(turn) * out, head[1] - 0.1, head[2] + Math.sin(turn) * out];
      const top = [foot[0] + (random() - 0.5) * 0.2, head[1] + 0.24 + random() * 0.34, foot[2]];
      addStalk(pile, foot, top, 0.016, [150, 60, 60]);
      addFlower(pile, random, top, 0.84 + random() * 0.28, blend(RED, PINK, random() * 0.5), detail);
    }
    // The strands hang in bunches: long and short side by side, some of them faded.
    const bunchTurn = random() * 6.3;
    for (let strand = 0; strand < Math.ceil(clump[5] * Math.sqrt(share)); strand += 1) {
      const turn = bunchTurn + (strand % 2) * 2.4 + (random() - 0.5) * 1.3;
      const out = Math.sqrt(random()) * clump[3];
      let kind = "wisteria";
      if (random() < 0.4) {
        kind = "wisteriaThin";
      }
      let tint = blend([255, 236, 255], [255, 178, 214], random());
      if (random() < 0.34) {
        tint = blend([176, 176, 172], [150, 158, 136], random());
      }
      const top = [head[0] + Math.cos(turn) * out, head[1] + 0.02, head[2] + Math.sin(turn) * out];
      const long = Math.min(0.4 + 2.1 * Math.pow(random(), 1.3), roomBelow(top, middle));
      if (long > 0.3) {
        addHanging(pile, random, kind, top, 0.24 + 0.1 * long + random() * 0.14, long, dimmed(tint, 0.74 + random() * 0.32));
      }
    }
    for (let thread = 0; thread < Math.round(4 * share); thread += 1) {
      const turn = random() * 6.3;
      const out = Math.sqrt(random()) * clump[3] * 1.05;
      const top = [head[0] + Math.cos(turn) * out, head[1], head[2] + Math.sin(turn) * out];
      const long = Math.min(0.5 + random() * 2.2, roomBelow(top, middle));
      if (long > 0.3) {
        addHanging(pile, random, "threads", top, 0.8, long, blend([206, 130, 200], [130, 126, 110], random()));
      }
    }
  }
  // Broad dark leaves in the undergrowth round the foot.
  for (let leaf = 0; leaf < 16; leaf += 1) {
    const turn = random() * 6.3;
    addLeaf(pile, [middle[0] + Math.cos(turn) * 0.7, middle[1], middle[2] + Math.sin(turn) * 0.7], { kind: "broad", long: 0.8 + random() * 1.1, wide: 0.5 + random() * 0.34, turn, from: 0.2 + random() * 0.4, to: 1.0 + random() * 0.7, tint: [110, 150, 128], lowTint: [60, 80, 74] }, 2, 5);
  }
}

// Adds both trees.
export function addTrees(THREE, context, pile) {
  addTree(THREE, context, pile, [TREE_POTS[0].x, LEDGE_TOP + 0.55, TREE_POTS[0].z], LEFT_CROWN);
  addTree(THREE, context, pile, [TREE_POTS[1].x, LEDGE_TOP + 0.55, TREE_POTS[1].z], RIGHT_CROWN);
}

/* ------------------------------------------------------------------ */
/* The bowls                                                            */
/* ------------------------------------------------------------------ */

// How tall each bowl's plant is, how far it leans (radians) and which way.
const BOWL_HABITS = [{ tall: 1.04, lean: 0.12, toward: 2.6 }, { tall: 0.9, lean: 0.2, toward: 0.5 }];

// Adds the plant in each bowl: bronze leaves standing like a flame, over curling teal
// ferns, over a magenta foot.
export function addBowlPlants(context, pile) {
  const { random, quality } = context;
  const rows = countFor(quality, 9, 7, 5);
  for (let index = 0; index < BOWLS.length; index += 1) {
    const [x, z] = BOWLS[index];
    const habit = BOWL_HABITS[index];
    const ground = WATER_LEVEL + 0.5;
    // Bronze leaves, the tall ones in the middle.
    const storeys = [[3, 2.75, 0.72, 0.12, 0.1, 1.2], [5, 2.25, 1.0, 0.5, -0.12, 1.2], [5, 1.9, 0.95, 0.74, 0.28, 1.15], [5, 1.7, 0.62, 0.86, 1.25, 1.1]];
    for (const storey of storeys) {
      const start = random() * 6.3;
      for (let leaf = 0; leaf < storey[0]; leaf += 1) {
        const turn = start + ((leaf + (random() - 0.5) * 0.5) / storey[0]) * Math.PI * 2;
        let kind = "bronze";
        if (random() < 0.5) {
          kind = "bronzeFrilled";
        }
        const lean = habit.lean * Math.cos(turn - habit.toward);
        addLeaf(pile, [x + Math.cos(turn) * 0.1, ground + storey[5] * (0.96 + random() * 0.12), z + Math.sin(turn) * 0.1], {
          kind, long: storey[1] * habit.tall * (0.66 + random() * 0.5), wide: storey[2] * (0.85 + random() * 0.3), turn, from: storey[3] + lean + (random() - 0.5) * 0.24, to: storey[4] + lean * 1.6 + (random() - 0.5) * 0.9,
          cup: 0.36, wave: 0.12, tint: dimmed([255, 246, 232], 0.95 + random() * 0.3), lowTint: [130, 200, 128],
        }, countFor(quality, 6, 4, 4), rows);
      }
    }
    // The stalk, wrapped in green feathers.
    for (let feather = 0; feather < 16; feather += 1) {
      const turn = random() * 6.3;
      addLeaf(pile, [x + Math.cos(turn) * 0.08, ground + 0.5 + random() * 0.5, z + Math.sin(turn) * 0.08], { kind: "fern", long: 0.42 + random() * 0.3, wide: 0.15, turn, from: 0.1, to: 0.9 + random() * 0.6, tint: [170, 255, 120], lowTint: [90, 170, 90] }, 1, 3);
    }
    // Teal ferns that rise and curl over.
    const fronds = countFor(quality, 17, 15, 11);
    for (let frond = 0; frond < fronds; frond += 1) {
      const turn = (frond / fronds) * Math.PI * 2 + (random() - 0.5) * 0.4;
      const isTall = frond % 3 !== 0;
      let long = 1.3 + random() * 0.3;
      let to = 2.2 + random() * 0.6;
      if (isTall) {
        long = 1.75 + random() * 0.4;
        to = 1.2 + random() * 0.8;
      }
      addLeaf(pile, [x + Math.cos(turn) * 0.12, ground - 0.02, z + Math.sin(turn) * 0.12], { kind: "fern", long, wide: 0.46 + random() * 0.14, turn, from: 0.08 + random() * 0.24, to, cup: 0.24, tint: blend([210, 236, 255], [190, 255, 216], random()), lowTint: [110, 150, 150] }, 2, rows);
    }
    // The magenta foot, and litter on the soil.
    for (let spike = 0; spike < countFor(quality, 74, 50, 22); spike += 1) {
      const turn = random() * 6.3;
      const out = 0.15 + random() * 0.62;
      addLeaf(pile, [x + Math.cos(turn) * out, ground, z + Math.sin(turn) * out], { kind: "spike", long: 0.26 + random() * 0.42, wide: 0.07 + random() * 0.05, turn: turn + (random() - 0.5), from: random() * 0.5, to: 0.6 + random() * 0.8, tint: blend([214, 60, 206], [150, 44, 160], random()), lowTint: [80, 24, 86] }, 1, 2);
    }
    for (let patch = 0; patch < 7; patch += 1) {
      const turn = random() * 6.3;
      addPad(pile, [x + Math.cos(turn) * 0.75, ground + 0.02 + patch * 0.004, z + Math.sin(turn) * 0.75], 0.5, turn, [0, 0], 0, "litter", [255, 150, 150]);
    }
  }
}

/* ------------------------------------------------------------------ */
/* On the water                                                         */
/* ------------------------------------------------------------------ */

// Rafts of pads: its middle (`x`, `z`), how far it reaches, how many pads and flowers at
// high quality, how big they are, and the colours of the pads.
const FRESH = [[212, 214, 82], [168, 174, 66], [150, 116, 62]];
const FAR = [[178, 182, 84], [122, 130, 66], [116, 92, 62]];
const RAFTS = [
  { x: 10.1, z: -9.6, reachX: 3.4, reachZ: 2.6, pads: 250, flowers: 30, size: 0.33, colours: FRESH, flowerAt: [0.16, -0.24], tint: 0.2 },
  { x: -9.3, z: -17.6, reachX: 3.9, reachZ: 1.9, pads: 210, flowers: 26, size: 0.33, colours: FAR, flowerAt: [-0.3, -0.5], tint: 0.3 },
  { x: -1.9, z: -21.6, reachX: 1.7, reachZ: 0.75, pads: 60, flowers: 17, size: 0.26, colours: FAR, flowerAt: [0, 0], tint: 0.85 },
  { x: 8.6, z: -18.9, reachX: 3.2, reachZ: 1.2, pads: 120, flowers: 0, size: 0.32, colours: FRESH, flowerAt: [0, 0], tint: 0 },
  { x: -12.9, z: -10.4, reachX: 1.5, reachZ: 2.6, pads: 40, flowers: 0, size: 0.32, colours: [[96, 120, 74], [78, 96, 62], [110, 96, 60]], flowerAt: [0, 0], tint: 0 },
];

// Adds the rafts, a few single pads on stalks, and the dead leaves along the rim.
export function addWaterPlants(THREE, context, pile, tile) {
  const { random, quality } = context;
  const share = countFor(quality, 1, 0.75, 0.42);
  const detail = countFor(quality, 3, 2, 2);
  for (const raft of RAFTS) {
    const pads = Math.round(raft.pads * share);
    for (let pad = 0; pad < pads; pad += 1) {
      const turn = random() * Math.PI * 2;
      const rim = 0.72 + 0.56 * noiseAt(tile, turn * 22 + raft.x * 7, 30);
      const out = Math.pow(random(), 0.56) * rim;
      const x = raft.x + Math.cos(turn) * out * raft.reachX;
      const z = raft.z + Math.sin(turn) * out * raft.reachZ;
      const [fresh, green, brown] = raft.colours;
      let tint = blend(green, fresh, random());
      let kind = "padFresh";
      if (random() < 0.24 + 0.2 * out) {
        tint = blend(green, brown, random());
        kind = "padOld";
      }
      const isRaised = random() < 0.16;
      let up = WATER_LEVEL + 0.05 + random() * 0.045;
      let tip = 0.12;
      if (isRaised) {
        up += 0.08 + random() * 0.24;
        tip = 0.5;
      }
      addPad(pile, [x, up, z], raft.size * (0.5 + random() * 0.8), random() * 6.3, [(random() - 0.5) * tip, (random() - 0.5) * tip], 0.05 + random() * 0.1, kind, dimmed(tint, 0.76 + random() * 0.36));
    }
    for (let flower = 0; flower < Math.round(raft.flowers * Math.sqrt(share)); flower += 1) {
      const x = raft.x + (raft.flowerAt[0] + (random() + random() - 1) * 0.66) * raft.reachX * 0.74;
      const z = raft.z + (raft.flowerAt[1] + (random() + random() - 1) * 0.6) * raft.reachZ * 0.74;
      const top = [x + (random() - 0.5) * 0.12, WATER_LEVEL + 0.22 + random() * 0.75, z];
      addStalk(pile, [x, WATER_LEVEL, z], top, 0.018, [140, 52, 92]);
      addFlower(pile, random, top, 0.5 + random() * 0.24, blend(RED, PINK, Math.min(1, raft.tint + random() * 0.4)), detail);
    }
  }
  // Single pads, some up on stalks: near the seat, by the bowls and by the waterfall.
  for (const place of [[-6.9, -12.6, 0.34, 0.34], [-6.2, -13.1, 0.3, 0.05], [-7.8, -13.0, 0.3, 0.22], [-5.6, -14.6, 0.24, 0.03], [-1.7, -19.6, 0.24, 1.0], [-2.3, -19.8, 0.2, 0.74], [-1.2, -20.2, 0.22, 0.5], [6.2, -19.8, 0.26, 0.5], [6.8, -20, 0.22, 0.32], [-6.8, -19.6, 0.24, 0.3]]) {
    const top = [place[0], WATER_LEVEL + 0.05 + place[3], place[1]];
    if (place[3] > 0.1) {
      addStalk(pile, [place[0] + 0.1, WATER_LEVEL, place[1]], top, 0.012, [150, 156, 84]);
    }
    addPad(pile, top, place[2], random() * 6.3, [(random() - 0.5) * 0.24, 0.1], 0.14, "padFresh", [170, 200, 84]);
  }
  // Dead leaves drift against the rim, thick in some places and gone in others.
  for (const step of edgePlaces(THREE, countFor(quality, 210, 150, 90))) {
    const thick = noiseAt(tile, step.along * 6 + 77, 12);
    // Hardly any lie where the line goes out.
    const isInLane = Math.abs(step.x) < 4.4 && step.z > -7;
    if (thick < 0.47 || step.z < -23 || (isInLane && random() < 0.7)) {
      continue;
    }
    const out = 0.16 + random() * random() * 1.3;
    addPad(pile, [step.x - step.outX * out, WATER_LEVEL + 0.045 + random() * 0.01, step.z - step.outZ * out], 0.3 + (thick - 0.4) * 1.6, random() * 6.3, [0, 0], 0, "litter", dimmed([176, 190, 176], 0.6 + random() * 0.4));
  }
  // And round the bowls.
  for (const bowl of BOWLS) {
    for (let patch = 0; patch < 5; patch += 1) {
      const turn = 1.4 + random() * 3.2;
      addPad(pile, [bowl[0] + Math.cos(turn) * (BOWL_RADIUS + 0.2), WATER_LEVEL + 0.05, bowl[1] + Math.sin(turn) * (BOWL_RADIUS + 0.2)], 0.5, random() * 6.3, [0, 0], 0, "litter", [170, 160, 150]);
    }
  }
}

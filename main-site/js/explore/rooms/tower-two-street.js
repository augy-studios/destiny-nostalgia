// Explore: the way into the Bazaar in the Tower of Destiny 2: the inner yard with its red
// walls, wooden galleries and the green tree.
import { FOYER, FOYER_WAY, LANE, LEVELS, WAY } from "./tower-two-plan.js";
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, barrel, crate, crossRail, fern, flatRing, holed, ivy, look, lump, patch, plane, rack, roundWall, sail, signOn, slab, sofa, stairs, table } from "./tower-two-parts.js";
import { GREEN_LEAVES, tree } from "./tower-two-tree.js";
import { HUES, clothLine, longLantern, pans, pot } from "./tower-two-bazaar-parts.js";

const GROUND = LEVELS.bazaar;
const ROUND = Math.PI * 2;
const GALLERY = 0.5;
const UPPER = 4.3;

// A doorway with a white frame and a cut frieze over it, closed with a dark door.
function whiteDoor(w, on, [at, foot], half, high, open) {
  const white = HUES.kerb(open);
  patch(w, on, [at - half, at + half, foot, foot + high], look("container", [0.3, 0.25, 0.23], open * 0.7), 0.03);
  lump(w, on, [at - 0.03, at + 0.03, foot, foot + high], 0.03, 0.07, PAINTS.black(open));
  for (const side of [-1, 1]) {
    lump(w, on, [at + side * (half + 0.18) - 0.18, at + side * (half + 0.18) + 0.18, foot, foot + high + 0.7], 0, 0.22, white);
    lump(w, on, [at + side * (half + 0.18) - 0.26, at + side * (half + 0.18) + 0.26, foot + high - 0.24, foot + high], 0, 0.3, white);
  }
  lump(w, on, [at - half - 0.5, at + half + 0.5, foot + high + 0.6, foot + high + 0.78], 0, 0.3, white);
  patch(w, on, [at - half, at + half, foot + high, foot + high + 0.6], PAINTS.dark(open * 0.6), 0.05);
  w.quad(on(at - half, foot + high, 0.12), on(at + half, foot + high, 0.12), on(at + half, foot + high + 0.6, 0.12), on(at - half, foot + high + 0.6, 0.12), look("bazaarFretwork", [0.6, 0.42, 0.28], open), [[0, 0], [half * 2, 0], [half * 2, 0.5], [0, 0.5]]);
}

// A row of ochre wooden bays with round heads, shutters and lattices, over a white band.
function woodGallery(w, on, [from, to], open) {
  const count = Math.max(1, Math.round((to - from) / 2.5));
  const each = (to - from) / count;
  const wood = look("wood", [0.58, 0.34, 0.16], open);
  const lattice = look("lattice", [0.54, 0.31, 0.15], open);
  const [foot, spring] = [GALLERY + 0.1, GALLERY + 2.2];
  const half = each / 2 - 0.2;
  patch(w, on, [from, to, GALLERY, UPPER - 0.3], look("lime", [0.3, 0.17, 0.1], open * 0.6), 0.02);
  for (let index = 0; index <= count; index += 1) {
    lump(w, on, [from + each * index - 0.14, from + each * index + 0.14, GALLERY, UPPER - 0.3], 0, 0.34, wood);
  }
  for (let index = 0; index < count; index += 1) {
    const at = from + each * (index + 0.5);
    archBand(w, on, { at, spring }, half - 0.2, half, 0.24, wood, 0.2);
    archBand(w, on, { at, spring }, 0.16, half - 0.2, 0.1, lattice, 0.02);
    lump(w, on, [at - half, at + half, spring - 0.12, spring + 0.04], 0, 0.28, wood);
    lump(w, on, [at - half, at + half, foot, foot + 0.12], 0, 0.28, wood);
    patch(w, on, [at - half, at + half, foot, foot + 0.9], lattice, 0.14);
    for (const side of [-1, 1]) {
      lump(w, on, [at + side * half * 0.62 - half * 0.32, at + side * half * 0.62 + half * 0.32, foot + 0.3, spring - 0.14], 0.14, 0.2, wood);
      lump(w, on, [at + side * half * 0.62 - half * 0.2, at + side * half * 0.62 + half * 0.2, foot + 0.5, spring - 0.4], 0.2, 0.23, look("wood", [0.44, 0.24, 0.12], open));
    }
  }
  lump(w, on, [from - 0.1, to + 0.1, UPPER - 0.34, UPPER - 0.1], 0, 0.5, wood);
}

// The floor, walls and stairs of the inner yard.
export function buildFoyer(w) {
  const shine = [];
  const { left, right, back, front, top } = FOYER;
  const { east: edge, south: walk, first, landing, second, rail } = FOYER_WAY;
  const [treeX, treeZ] = FOYER.tree;
  const warm = look("paving", [0.62, 0.5, 0.38], 0.85);
  const ground = look("bazaarFlags", [0.5, 0.31, 0.2], 0.8);
  const red = HUES.red(0.85);
  const base = HUES.wall(0.8);
  const plaster = look("lime", [0.66, 0.5, 0.4], 0.85);
  const kerb = HUES.kerb(0.8);
  slab(w, left, edge, back, walk, GROUND, ground);
  slab(w, edge, right, back, front, 0, warm);
  slab(w, first[0], edge, walk, front, 0, warm);
  slab(w, left, first[1], walk, front, landing, warm);
  // Pale lines run through the floor and meet at the round tub of the tree.
  for (const [from, to] of [[[left, treeZ - 4], [treeX - 1.9, treeZ - 0.6]], [[treeX + 1.9, treeZ], [edge, treeZ]], [[treeX, back], [treeX, treeZ - 1.9]]]) {
    w.bar([from[0], GROUND + 0.005, from[1]], [to[0], GROUND + 0.005, to[1]], 0.3, 0.05, kerb);
  }
  // A low round tub, carved all round, with ferns under the tree.
  roundWall(w, [treeX, treeZ], [[2.3, GROUND], [2.3, GROUND + 0.05], [1.9, GROUND + 0.06]], 0, ROUND, [16, 26, 40][w.detail], kerb, { sharp: 0.9 });
  roundWall(w, [treeX, treeZ], [[1.7, GROUND + 0.05], [1.76, GROUND + 0.1], [1.62, GROUND + 0.16]], 0, ROUND, [16, 26, 40][w.detail], base, { sharp: 0.9 });
  roundWall(w, [treeX, treeZ], [[1.62, GROUND + 0.16], [1.68, GROUND + 0.52]], 0, ROUND, [16, 26, 40][w.detail], HUES.carved(0.8));
  roundWall(w, [treeX, treeZ], [[1.76, GROUND + 0.52], [1.76, GROUND + 0.64], [1.5, GROUND + 0.64], [1.5, GROUND + 0.5]], 0, ROUND, [16, 26, 40][w.detail], base, { sharp: 0.9 });
  flatRing(w, [treeX, GROUND + 0.52, treeZ], 0.02, 1.5, 0, ROUND, 20, look("lawn", [0.2, 0.22, 0.1], 0.8));
  for (let index = 0; index < 6; index += 1) {
    const turn = (index / 6) * ROUND;
    fern(w, [treeX + Math.cos(turn) * 1, GROUND + 0.52, treeZ + Math.sin(turn) * 1], 0.8, HUES.ivy(0.8), 330 + index);
  }
  tree(w, [treeX, GROUND + 0.45, treeZ], 8.2, 9, { colours: GREEN_LEAVES, thick: 0.34, wide: 4, share: 1.3, open: 1 });
  // The north: the red wall with white doorways, and the great mouth of the tunnel.
  const north = plane([left, 0, back], [1, 0]);
  const wide = right - left;
  const mouth = [LANE.turn - left, LANE.right - left];
  const mouthTop = GROUND + 3.9;
  holed(w, north, [0, wide, GROUND + 1, 0], [[...mouth, GROUND, 0]], red);
  holed(w, north, [0, wide, GROUND, GROUND + 1], [[...mouth, GROUND, GROUND + 1]], base, { deep: 0.02 });
  holed(w, north, [0, wide, 0, top], [[...mouth, 0, mouthTop]], plaster);
  // Its back, seen over the roof of the tunnel, is a plain wall of its own. Without it the
  // frames of the doors and windows would show through as thin scraps.
  holed(w, plane([left, 0, back - 0.12], [1, 0]), [0, wide, GROUND, top], [[...mouth, GROUND, mouthTop]], plaster);
  tunnelMouth(w, north, mouth, mouthTop);
  signOn(w, north, [mouth[0] - 2.9, mouth[0] - 1.1, GROUND + 0.5, GROUND + 3.2], 0.05, "bazaar", [0.5, 0.09, 0.07], 0.8);
  whiteDoor(w, north, [4, GROUND], 1.3, 2.4, 0.8);
  // The west and the south.
  const west = plane([left, 0, front], [0, -1]);
  const deep = front - back;
  patch(w, west, [0, deep, GROUND + 1, 0], red);
  patch(w, west, [0, deep, GROUND, GROUND + 1], base);
  patch(w, west, [0, deep, 0, top], plaster);
  const south = plane([right, 0, front], [-1, 0]);
  patch(w, south, [0, wide, -2, 4.2], red);
  patch(w, south, [0, wide, 4.2, top], plaster);
  lump(w, south, [0, right - first[0], 0, 0.4], 0, 0.1, base);
  // The east with the way in, and under the terrace a red wall with doors.
  const east = plane([right, 0, back], [0, 1]);
  const gap = [WAY.back - back, WAY.front - back];
  holed(w, east, [0, deep, 0, 4.2], [[...gap, 0, 4]], red);
  patch(w, east, [0, deep, 4.2, top], plaster);
  const under = plane([edge, 0, back], [0, 1]);
  patch(w, under, [0, walk - back, GROUND + 1, -0.4], red);
  patch(w, under, [0, walk - back, GROUND, GROUND + 1], base);
  lump(w, under, [0, walk - back, -0.5, 0.02], 0, 0.2, kerb);
  whiteDoor(w, under, [5, GROUND], 1.2, 2.1, 0.7);
  whiteDoor(w, under, [11.4, GROUND], 1.2, 2.1, 0.7);
  const side = plane([edge, 0, walk], [-1, 0]);
  patch(w, side, [0, edge - first[0], GROUND, 0], base);
  lump(w, side, [0, edge - first[0], -0.5, 0.02], 0, 0.2, kerb);
  patch(w, side, [edge - first[0], edge - rail, GROUND, landing], base);
  // Two flights of broad steps, with thick stone posts and rails beside them.
  const step = look("lime", [0.72, 0.6, 0.47], 0.9);
  stairs(w, [first[0], 0, (walk + front) / 2], [first[1], landing, (walk + front) / 2], front - walk, 8, step, base, GROUND);
  stairs(w, [(left + rail) / 2, landing, second[0]], [(left + rail) / 2, GROUND, second[1]], rail - left, 11, step, base, GROUND);
  const steel = look("steel", [0.36, 0.3, 0.27], 0.8);
  crossRail(w, [[edge, 0.02, back + 0.2], [edge, 0.02, walk], [first[0], 0.02, walk], [first[1], landing, walk], [rail, landing, walk]], steel, { each: 1.9 });
  crossRail(w, [[rail, landing, second[0]], [rail, GROUND, second[1]]], steel, { each: 1.9 });
  for (const [x, y, z] of [[rail, landing, walk], [rail, GROUND, second[1] - 0.4], [first[0], 0, walk]]) {
    w.box([x, y + 0.5, z], [1.1, 1, 1.1], base, "bottom");
    w.turned([x, y + 1, z], [0, 1, 0], [[0, 0.86], [0.12, 0.86], [0.4, 0.02]], 4, kerb);
  }
  // Galleries of wood on three sides over the red walls.
  lump(w, north, [0, wide, 0.02, GALLERY], 0, 0.6, kerb);
  lump(w, west, [0, deep, 0.02, GALLERY - 0.02], 0, 0.6, kerb);
  woodGallery(w, north, [0.6, mouth[0] - 0.8], 0.9);
  woodGallery(w, north, [mouth[1] + 0.6, wide - 6.4], 0.9);
  woodGallery(w, west, [8.4, deep - 0.6], 0.9);
  // Little tiles in diamonds on the wall over the landing and on the pillar.
  patch(w, west, [0, 8, 0.6, UPPER], HUES.steps(0.8), 0.05);
  const pillar = [edge + 0.5, walk - 0.4];
  const round = [10, 16, 24][w.detail];
  w.turned([pillar[0], 0, pillar[1]], [0, 1, 0], [[0, 0.62], [0.3, 0.62], [0.34, 0.5]], round, base);
  for (let index = 0; index < round; index += 1) {
    const [one, two] = [index, index + 1].map((part) => {
      const turn = (part / round) * ROUND;
      return [pillar[0] + Math.cos(turn) * 0.5, pillar[1] + Math.sin(turn) * 0.5, (part / round) * 3.22];
    });
    w.quad([one[0], 0.34, one[1]], [two[0], 0.34, two[1]], [two[0], UPPER, two[1]], [one[0], UPPER, one[1]], HUES.steps(0.9), [[one[2], 0], [two[2], 0], [two[2], UPPER], [one[2], UPPER]]);
  }
  // The upper floor on three sides, its rails, and ivy that hangs from the roof. Each
  // kerb stands a little over the floor, and none is as high as the one it meets.
  for (const [box, on, long, over] of [[[left, right, back, back + 1.8], north, wide, 0.34], [[left, left + 1.8, back, front], west, deep, 0.37], [[edge, right, back, front], null, 0, 0]]) {
    slab(w, box[0], box[1], box[2], box[3], UPPER + 0.3, PAINTS.shade(0.7));
    slab(w, box[0], box[1], box[2], box[3], UPPER - 0.08, look("lime", [0.6, 0.44, 0.32], 0.5));
    if (on !== null) {
      lump(w, on, [0, long, UPPER - 0.1, UPPER + over], 1.7, 1.9, kerb);
      crossRail(w, [on(0.2, UPPER + 0.3, 1.8), on(long - 0.2, UPPER + 0.3, 1.8)], steel);
    }
  }
  const lip = plane([edge, 0, back], [0, 1]);
  lump(w, lip, [0, deep, UPPER - 0.12, UPPER + 0.4], 0, 0.3, kerb);
  crossRail(w, [lip(0, UPPER + 0.3, 0.1), lip(deep, UPPER + 0.3, 0.1)], steel);
  for (const [on, long, seed] of [[north, wide, 1], [west, deep, 2], [south, wide, 3], [east, deep, 4]]) {
    lump(w, on, [0, long, top - 0.4, top], -0.4, 0.5, kerb);
    ivy(w, on(long, top, 0.54), on(0, top, 0.54), 1.6, [0, 0, 0], HUES.ivy(), 340 + seed, 1.4);
    crossRail(w, [on(0, top, 0), on(long, top, 0)], PAINTS.black(), { high: 0.9 });
  }
  for (const u of [3, 7.4, 15.8]) {
    archBand(w, north, { at: u, spring: UPPER + 1.6 }, 0.02, 0.7, 0.06, look("glass", [0.3, 0.42, 0.7]), 0.02);
    archBand(w, north, { at: u, spring: UPPER + 1.6 }, 0.7, 0.9, 0.14, kerb, 0.14);
  }
  shine.push(...foyerThings(w));
  return shine;
}

// The heavy frame round the tunnel's mouth, whose upper corners are cut off.
function tunnelMouth(w, on, [from, to], high) {
  const frame = look("lime", [0.62, 0.5, 0.36], 0.7);
  const cut = 1.2;
  const inner = [[from, GROUND], [from, high - cut], [from + cut, high], [to - cut, high], [to, high - cut], [to, GROUND]];
  for (const [low, far, size] of [[0, 0.35, 0.8], [0.12, 0.6, 0.26]]) {
    for (let index = 0; index < inner.length - 1; index += 1) {
      w.bar(on(...inner[index], far + low), on(...inner[index + 1], far + low), size, size, frame, { up: [0, 0, 1], hasEnds: true });
    }
  }
  for (const [one, two] of [[[from, high - cut], [from + cut, high]], [[to, high - cut], [to - cut, high]]]) {
    w.quad(on(...one, 0.02), on(...two, 0.02), on(one[0], high, 0.02), on(one[0], high, 0.02), frame);
  }
}

// What stands and hangs in the inner yard.
function foyerThings(w) {
  const shine = [];
  const { left, right, back, front } = FOYER;
  const { east: edge, south: walk, first, landing } = FOYER_WAY;
  // On the terrace: a patterned rug, a sofa, red cushions and a table, before a wall of
  // carved wood; pots of flowers along the red wall.
  w.box([-49, 0.015, 9.6], [4.4, 0.03, 4.8], look("rug", [0.62, 0.36, 0.12], 0.9), "bottom");
  sofa(w, [right - 1.1, 0, 9.6], [-1, 0], 2.8, look("cloth", [0.12, 0.12, 0.14], 0.8));
  table(w, [-48.6, 0.03, 9.6], [0.9, 0.44, 1.7], HUES.timber(0.8));
  for (let index = 0; index < 4; index += 1) {
    w.box([-50.6 + 0.04 * index, 0.13 + index * 0.18, 8.4], [1.2 - index * 0.08, 0.17, 1], look("cloth", [[0.62, 0.1, 0.07], [0.7, 0.24, 0.08]][index % 2], 0.9));
  }
  w.box([-49.4, 0.016, 4.4], [4, 0.03, 3], look("rug", [0.6, 0.1, 0.08], 0.7), "bottom");
  for (const [x, z, seed] of [[edge + 0.9, walk + 1.2, 1], [first[0] + 1.4, front - 0.9, 2], [right - 1, 12.6, 3], [right - 1, 20.8, 4]]) {
    pot(w, [x, 0, z], 0.56, 350 + seed, { open: 0.9 });
  }
  for (const z of [3.2, 6.4]) {
    const on = plane([edge + 0.8, 0, z + 2.6], [0, -1]);
    const wood = look("wood", [0.3, 0.12, 0.08], 0.8);
    lump(w, on, [0, 2.6, 2.9, 4.2], 0, 0.14, wood);
    for (const u of [0, 1.9]) {
      lump(w, on, [u, u + 0.7, 0, 2.9], 0, 0.14, wood);
      patch(w, on, [u + 0.12, u + 0.58, 1.3, 2.6], look("lattice", [0.44, 0.2, 0.12], 0.8), 0.16);
    }
    archBand(w, on, { at: 1.3, spring: 2.2 }, 0.3, 0.6, 0.1, look("lattice", [0.44, 0.2, 0.12], 0.8), 0.1);
  }
  // On the landing: shelves full of cloth, a dark mat, a counter.
  rack(w, [left + 0.6, landing, 21], [1, 0], [3.4, 2.5], 361, 0.6);
  rack(w, [left + 0.6, landing, 18.4], [1, 0], [1.6, 2.5], 362, 0.6);
  w.box([-65.6, landing + 0.012, 20.4], [1.9, 0.024, 1.3], PAINTS.grate(0.7), "bottom");
  crate(w, [-63, landing, 22.6], [1.8, 1, 0.9], look("steel", [0.14, 0.24, 0.2], 0.6), 0);
  for (let index = 0; index < 6; index += 1) {
    w.box([left + 1.6 + index * 0.9, landing + 2.9, front - 0.5], [0.7, 0.3 + 0.2 * chanceAt(index, 1, 371), 0.5], look("cloth", [[0.6, 0.12, 0.08], [0.62, 0.4, 0.16], [0.2, 0.26, 0.3]][index % 3], 0.6));
  }
  w.box([left + 3.9, landing + 2.68, front - 0.4], [6.4, 0.08, 0.8], PAINTS.black(0.6));
  // At the foot of the stairs a round red carpet, and rugs, pots and boxes along the walls.
  w.turned([-66.6, GROUND, 8.6], [0, 1, 0], [[0, 2.6], [0.014, 2.58], [0.015, 0.01]], [16, 26, 40][w.detail], look("cloth", [0.56, 0.07, 0.06], 0.8));
  w.box([-68.6, GROUND + 0.02, 4], [3, 0.03, 2.4], look("rug", [0.56, 0.1, 0.08], 0.7), "bottom");
  w.box([-55.6, GROUND + 0.02, 4], [3.4, 0.03, 2.2], look("rug", [0.6, 0.14, 0.09], 0.8), "bottom");
  for (let index = 0; index < 7; index += 1) {
    const [x, z] = [edge - 0.8 - 0.4 * (index % 2), 2.6 + index * 0.56];
    const size = 0.8 + 0.5 * chanceAt(index, 2, 371);
    w.turned([x, GROUND, z], [0, 1, 0], [[0, 0.14 * size], [0.2 * size, 0.27 * size], [0.36 * size, 0.2 * size], [0.42 * size, 0.24 * size], [0.43 * size, 0.01]], [7, 10, 14][w.detail], look("mosaic", [[0.24, 0.3, 0.32], [0.5, 0.2, 0.14], [0.56, 0.48, 0.4]][index % 3], 0.8));
  }
  crate(w, [edge - 1, GROUND, 14.8], [1.2, 0.8, 1.6], look("steel", [0.5, 0.12, 0.08], 0.7), 0.1);
  crate(w, [edge - 1, GROUND + 0.8, 14.7], [1, 0.6, 1.3], look("steel", [0.3, 0.34, 0.28], 0.7), 0);
  for (let index = 0; index < 6; index += 1) {
    const paint = look("cloth", [[0.56, 0.1, 0.08], [0.2, 0.22, 0.24], [0.6, 0.3, 0.12]][index % 3], 0.6);
    w.box([left + 0.8, GROUND + 0.2 + 0.24 * (index % 2), 3.4 + Math.floor(index / 2) * 1.3], [1, 0.22, 1.1], paint, "bottom");
  }
  // Two small houses' lamps on the ground, and long lanterns on hooks.
  for (const x of [LANE.turn - 1.4, LANE.right + 1.4]) {
    w.box([x, GROUND + 0.12, back + 0.9], [0.24, 0.2, 0.2], PAINTS.dark(0.5), "bottom");
    shine.push([x, GROUND + 0.28, back + 1.04, 1.4, 0.7, 1, 0.92, 0.8]);
  }
  for (const [x, y, z, colour] of [[LANE.turn - 1.2, -0.2, back + 1.2, [1, 0.26, 0.16]], [LANE.right + 1.1, -0.2, back + 1.2, [1, 0.26, 0.16]], [edge - 0.7, -0.7, 8, [1, 0.5, 0.4]], [-65, 0.4, 16.4, [1, 0.26, 0.16]]]) {
    shine.push(longLantern(w, [x, y, z], colour, [0.3, 1.1], 0.36));
  }
  pans(w, [edge - 0.24, -0.6, 4], [-1, 0], 4, 381, 0.8);
  pans(w, [left + 0.24, -0.2, 9.4], [1, 0], 5, 382, 0.8);
  // Washing from side to side below the upper floor, and one yellow sail over it all.
  for (const [from, to, seed] of [[[left + 1.9, 4, 14.6], [edge, 4, 15.6], 1], [[left + 1.9, 3.9, 4], [edge, 3.9, 6], 2], [[-66, 4, back + 1.9], [-64.6, 4, front], 3], [[edge + 0.4, 3.9, walk + 1], [first[0] - 3, 3.9, front - 0.4], 4]]) {
    clothLine(w, from, to, 0.4, 390 + seed, { long: 1.1, open: 0.9 });
  }
  sail(w, [[-60, 8.9, front], [-53, 9.3, 17.6], [-52, 8.8, 20], [-57.6, 8.7, front]], 0.4, HUES.orange());
  barrel(w, [-54, GROUND, 2.4], 0.34, 0.9, PAINTS.steel(0.7));
  return shine;
}

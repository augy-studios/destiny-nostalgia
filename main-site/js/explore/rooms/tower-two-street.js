// Explore: the ways round the Bazaar in the Tower of Destiny 2: the inner yard with the
// green tree and its tiled galleries, the lane from there to the square, and the room
// of New Monarchy with its cloth ceiling.
import { FOYER, LANE, LEVELS, MONARCHY, WAY } from "./tower-two-plan.js";
import { add, chanceAt } from "./spacewalk-welder.js";
import { PAINTS, barrel, crate, crossRail, fern, flatRing, holed, ivy, lantern, latticeDoor, lights, look, lump, patch, pipes, plane, rope, roundWall, sail, signOn, slab, sofa, stairs, table, vault, wallLamp } from "./tower-two-parts.js";
import { GREEN_LEAVES, bed, shrub, tree } from "./tower-two-tree.js";

const GROUND = LEVELS.bazaar;
const LOW = LEVELS.ikora;
const CLOTHS = [[0.5, 0.1, 0.1], [0.12, 0.11, 0.13], [0.5, 0.42, 0.32], [0.3, 0.07, 0.07], [0.2, 0.2, 0.25], [0.5, 0.2, 0.1]];

// The inner yard: a sunken floor with a tree, galleries in two storeys, and sails.
export function buildFoyer(w) {
  const shine = [];
  const { left, right, back, front, top } = FOYER;
  const cobble = look("paving", [0.4, 0.38, 0.4], 0.7);
  const wall = look("plaster", [0.5, 0.5, 0.53], 0.6);
  const pale = PAINTS.cast(0.8);
  slab(w, left, right, back, front, GROUND, cobble);
  const [treeX, treeZ] = FOYER.tree;
  // Pale lines run through the floor and meet at the round bed of the tree.
  for (const [from, to] of [[[left, treeZ], [treeX - 2, treeZ]], [[treeX + 2, treeZ], [-50.4, treeZ]], [[treeX, back], [treeX, treeZ - 2]], [[treeX, treeZ + 2], [treeX, 19]]]) {
    w.bar([from[0], GROUND + 0.01, from[1]], [to[0], GROUND + 0.01, to[1]], 0.4, 0.06, pale);
  }
  bed(w, [treeX, GROUND, treeZ], 1.5, 0.8, 0.62);
  tree(w, [treeX, GROUND + 0.5, treeZ], 7.2, 9, { colours: GREEN_LEAVES, thick: 0.3, wide: 3.8, share: 1.5, open: 0.9 });
  // The walls. The way in is in the east on the first storey, and that to the lane in
  // the north on the ground.
  const north = plane([left, 0, back], [1, 0]);
  const wide = right - left;
  holed(w, north, [0, wide, GROUND, top], [[LANE.turn - left, LANE.right - left, GROUND, GROUND + 3.2]], look("plaster", [0.24, 0.08, 0.09], 0.45), { deep: 0.6, side: PAINTS.shade(0.4) });
  const south = plane([right, 0, front], [-1, 0]);
  patch(w, south, [0, wide, GROUND, top], wall);
  const east = plane([right, 0, back], [0, 1]);
  const deep = front - back;
  holed(w, east, [0, deep, GROUND, top], [[WAY.back - back, WAY.front - back, 0, 4]], wall);
  const west = plane([left, 0, front], [0, -1]);
  patch(w, west, [0, deep, GROUND, 0], look("plaster", [0.24, 0.08, 0.09], 0.45));
  patch(w, west, [0, deep, 4.4, top], wall);
  // The first storey: a walk on the west, south and east sides, on thick columns, with
  // a tall band of tiles in diamonds on its walls.
  const tiles = look("diamonds", [0.4, 0.37, 0.33], 0.8);
  patch(w, west, [0, deep, 0, 4.4], tiles, 0.02);
  patch(w, south, [0, wide, 0.02, 4.4], tiles, 0.03);
  const walk = look("paving", [0.5, 0.5, 0.54], 0.7);
  slab(w, right - 4, right, back + 4, front, 0, walk);
  slab(w, left, right - 4, front - 4, front, 0, walk);
  slab(w, left, left + 3, back, front - 4, 0, walk);
  const under = PAINTS.shade(0.25);
  slab(w, right - 4, right, back + 4, front, -0.5, under);
  slab(w, left, right - 4, front - 4, front, -0.5, under);
  slab(w, left, left + 3, back, front - 4, -0.5, under);
  const edges = [[[right - 4, back + 4], [right - 4, front - 4]], [[right - 4, front - 4], [left + 3, front - 4]], [[left + 3, front - 4], [left + 3, back]]];
  for (const [from, to] of edges) {
    w.bar([from[0], -0.24, from[1]], [to[0], -0.24, to[1]], 0.44, 0.54, pale, { hasEnds: true });
    crossRail(w, [[from[0], 0.02, from[1]], [to[0], 0.02, to[1]]], PAINTS.black(0.8));
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const posts = Math.max(1, Math.round(long / 5.4));
    for (let index = 0; index <= posts; index += 1) {
      const share = index / posts;
      const [x, z] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
      w.box([x, (GROUND - 0.5) / 2, z], [0.62, -GROUND - 0.5, 0.62], pale, "top bottom");
      w.box([x, GROUND + 0.4, z], [0.86, 0.8, 0.86], PAINTS.redSteel(0.6), "bottom");
      w.box([x, 2.2, z], [0.34, 4.4, 0.34], PAINTS.steel(0.8), "top bottom");
    }
  }
  // The second storey: a narrower gallery all round under the open top.
  const upper = 4.4;
  for (const [from, to, reach] of [[[left, back], [left, front], 2.2], [[left, front], [right, front], 3], [[right, front], [right, back], 3], [[right, back], [left, back], 2]]) {
    const way = [Math.sign(to[0] - from[0]), Math.sign(to[1] - from[1])];
    const inwards = [-way[1] * -1, way[0] * -1];
    const place = (point, far, y) => {
      return [point[0] + inwards[0] * far, y, point[1] + inwards[1] * far];
    };
    w.quad(place(from, 0, upper), place(to, 0, upper), place(to, reach, upper), place(from, reach, upper), PAINTS.grate(0.8));
    w.quad(place(from, 0, upper - 0.34), place(to, 0, upper - 0.34), place(to, reach, upper - 0.34), place(from, reach, upper - 0.34), under);
    w.bar(place(from, reach, upper - 0.17), place(to, reach, upper - 0.17), 0.2, 0.36, PAINTS.steel(0.8), { hasEnds: true });
    crossRail(w, [place(from, reach, upper), place(to, reach, upper)], PAINTS.black(0.9));
    ivy(w, place(to, reach + 0.1, upper), place(from, reach + 0.1, upper), 2, [0, 0, 0], PAINTS.leaf(), Math.round(from[0] + to[1]), 1.6);
  }
  // Doors of carved wood, below and above.
  latticeDoor(w, west, [6.4, 0], 1.3, 3.4, { open: 0.7 });
  latticeDoor(w, west, [14, GROUND], 1.1, 2.7, { open: 0.5 });
  latticeDoor(w, south, [9, 0], 1.2, 3.2, { open: 0.7 });
  latticeDoor(w, south, [18.4, 0], 1.2, 3.2, { open: 0.7 });
  for (const u of [3, 8.4]) {
    latticeDoor(w, east, [u, 0], 1, 2.8, { open: 0.7 });
  }
  for (const u of [4, 12, 20]) {
    lump(w, south, [u - 1, u + 1, 5.6, 7.6], 0, 0.3, look("lattice", [0.4, 0.2, 0.12], 0.9));
    lump(w, north, [u - 1, u + 1, 5.6, 7.6], 0, 0.3, look("lattice", [0.4, 0.2, 0.12], 0.9));
  }
  // The sign that shows the way, with small lamps at its foot.
  signOn(w, north, [17.2, 19.4, GROUND + 0.4, GROUND + 4.8], 0.04, "bazaar", [0.2, 0.18, 0.17], 0.6);
  for (const x of [LANE.turn - 0.5, LANE.right + 0.5, -52.6]) {
    w.box([x, GROUND + 0.16, back + 0.3], [0.24, 0.24, 0.24], PAINTS.dark(0.5), "bottom");
    shine.push([x, GROUND + 0.36, back + 0.42, 1.8, 0.85, 1, 0.74, 0.7]);
  }
  // Broad steps go down from the walk in the east.
  stairs(w, [right - 2, 0, back + 4], [right - 2, GROUND, back + 4 - 3.9], 3.6, 16, PAINTS.pale(0.7), PAINTS.cast(0.6), GROUND);
  // Wooden partitions with carved panels stand on the walk in the west, with dark
  // seats before them and a red rug.
  for (const z of [6, 9.4, 12.8]) {
    const on = plane([left + 2.2, 0, z + 3], [0, -1]);
    lump(w, on, [0, 3, 0, 0.5], 0, 0.12, PAINTS.wood(0.6));
    lump(w, on, [0, 0.9, 0.5, 2.9], 0, 0.12, PAINTS.wood(0.6));
    lump(w, on, [2.1, 3, 0.5, 2.9], 0, 0.12, PAINTS.wood(0.6));
    lump(w, on, [0, 3, 2.9, 3.6], 0, 0.12, PAINTS.wood(0.6));
    patch(w, on, [0.9, 2.1, 0.5, 2.9], look("lattice", [0.36, 0.22, 0.13], 0.7), 0.06);
    patch(w, plane([left + 2.2, 0, z], [0, 1]), [0.9, 2.1, 0.5, 2.9], look("lattice", [0.36, 0.22, 0.13], 0.7), 0.06);
  }
  // A long table with an olive cloth and clay pots under the walk in the south.
  w.box([-62, GROUND + 0.42, front - 1.4], [3.6, 0.84, 1.1], look("cloth", [0.36, 0.3, 0.09], 0.5), "bottom");
  for (let index = 0; index < 4; index += 1) {
    w.turned([-59.4 + index * 0.62, GROUND, front - 1.3], [0, 1, 0], [[0, 0.16], [0.24, 0.27], [0.44, 0.14], [0.56, 0.17], [0.57, 0.01]], [8, 10, 12][w.detail], look("stone", [0.56, 0.36, 0.24], 0.5));
  }
  w.box([-60, GROUND + 0.012, front - 3.2], [6.4, 0.024, 2.6], look("rug", [0.34, 0.06, 0.08], 0.5), "bottom");
  // Pots, lanterns and a stall in the west under the walk.
  table(w, [left + 1.2, GROUND, 9], [1, 0.8, 3], PAINTS.wood(0.5));
  for (let index = 0; index < 7; index += 1) {
    w.turned([left + 1.2, GROUND + 0.8, 7.8 + index * 0.4], [0, 1, 0], [[0, 0.1], [0.12, 0.17], [0.22, 0.09], [0.26, 0.12], [0.27, 0.01]], 8, look("brass", [0.52, 0.34, 0.2], 0.5));
  }
  shine.push(lantern(w, [left + 1.6, -1, 7.6], [1, 0.5, 0.18]));
  shine.push(lantern(w, [left + 1.8, -1.1, 12], [1, 0.36, 0.16]));
  shine.push(lantern(w, [-64, -1.1, front - 2], [1, 0.4, 0.2]));
  shine.push(lantern(w, [-55, -1.1, front - 2], [1, 0.6, 0.24]));
  for (const [x, z, seed] of [[-66.6, 3, 3], [-52, 2.8, 4], [-52, 17.6, 5]]) {
    shrub(w, [x, GROUND, z], 2.2, seed + 120, { hasTub: true, open: 0.8 });
  }
  crate(w, [-49.4, GROUND, 17], [1.4, 0.7, 0.9], look("steel", [0.5, 0.16, 0.12], 0.5), 0);
  crate(w, [-47.6, GROUND, 17.2], [1.4, 0.7, 0.9], look("steel", [0.5, 0.16, 0.12], 0.5), 0.1);
  sofa(w, [right - 1.6, 0, 8.6], [-1, 0], 2.4, look("cloth", [0.24, 0.26, 0.42], 0.7));
  for (let index = 0; index < 5; index += 1) {
    fern(w, [right - 3.4, 0.1, 21 - index * 0.7], 0.8, PAINTS.leaf(0.8), 330 + index);
  }
  // Dark washing on lines under the upper gallery, and dusty sails over it all.
  for (const [from, to, seed] of [[[left + 2.2, 4, front - 3], [right - 3, 4, front - 3], 1], [[left + 2.3, 3.9, back + 2], [left + 2.3, 3.9, front - 3], 2], [[right - 3, 4, back + 3], [right - 3, 4, 13], 3]]) {
    rope(w, from, to, 0.24, PAINTS.black(), {
      thick: 0.02, things: 14,
      work(place, index, way) {
        if (chanceAt(index, seed, 14) < 0.3) {
          return;
        }
        const half = 0.2 + 0.24 * chanceAt(index, seed, 15);
        const long = 0.6 + 0.9 * chanceAt(index, seed, 16);
        w.quad(add(add(place, way, -half), [0, -long, 0]), add(add(place, way, half), [0, -long, 0]), add(place, way, half), add(place, way, -half), look("cloth", CLOTHS[(index + seed) % CLOTHS.length], 0.8));
      },
    });
  }
  const yellow = look("cloth", [0.52, 0.42, 0.22]);
  sail(w, [[left + 2, top + 0.4, 6], [right - 5, top + 1, 2], [right - 4, top - 0.6, 6], [left + 3, top - 0.8, 9.4]], 0.7, yellow);
  sail(w, [[left + 1, top + 0.4, 12], [right - 2, top + 0.6, 9], [right - 2, top - 0.4, 12.4], [left + 1, top - 0.2, 15]], 0.8, yellow);
  sail(w, [[left, top + 0.8, 15.6], [-57, top + 0.2, 15], [-57, top + 0.4, front], [left, top + 1.2, front]], 0.8, look("cloth", [0.5, 0.1, 0.09]));
  sail(w, [[-56, top + 0.2, 16], [right, top + 1, 15], [right, top + 1.2, front], [-56, top + 0.4, front]], 0.8, look("cloth", [0.5, 0.1, 0.09]));
  for (const [x, z] of [[-64, 8.4], [-52.6, 8], [-59, 17.6]]) {
    // Round plates on lines, as big as shields.
    w.bar([x, top, z], [x, 2.6, z], 0.03, 0.03, PAINTS.black());
    w.turned([x, 2.6, z - 0.06], [0, 0, 1], [[0, 0.02], [0.01, 0.5], [0.06, 0.47], [0.08, 0.28], [0.12, 0.02]], 16, look("steel", [0.46, 0.33, 0.22], 0.8));
  }
  // A cornice, and the outside of its walls over the roofs.
  for (const [from, to] of [[[left, back], [right, back]], [[right, back], [right, front]], [[right, front], [left, front]], [[left, front], [left, back]]]) {
    w.bar([from[0], top, from[1]], [to[0], top, to[1]], 1, 0.5, PAINTS.cast(), { hasEnds: true });
    crossRail(w, [[from[0], top + 0.25, from[1]], [to[0], top + 0.25, to[1]]], PAINTS.black(), { high: 0.9 });
  }
  return shine;
}

// The lane: a passage with a round brick ceiling from the yard, and an open part with
// awnings that leads into the square.
export function buildLane(w) {
  const shine = [];
  const { left, right, back, front, turn } = LANE;
  const brick = PAINTS.brick(0.3);
  const cobble = PAINTS.cobble(0.4);
  const half = (right - turn) / 2;
  // The vault, whose middle line runs to the north.
  const on = plane([(turn + right) / 2, 0, FOYER.back - 0.6], [0, -1]);
  const long = FOYER.back - 0.6 - front;
  vault(w, on, long, half, GROUND, GROUND + 1.9, brick, { floor: cobble, ribs: 4 });
  for (const side of [-1, 1]) {
    // A bench of stone along each wall, and lamps on it.
    w.bar(on(0, GROUND + 0.4, side * (half - 0.3)), on(long, GROUND + 0.4, side * (half - 0.3)), 0.6, 0.8, PAINTS.cast(0.3));
    for (const u of [2, 8, 14]) {
      shine.push([...on(u, GROUND + 0.95, side * (half - 0.5)), 1.4, 1, 0.92, 0.66, 0.5]);
    }
  }
  const colours = [[1, 0.86, 0.2], [1, 0.3, 0.16], [1, 0.72, 0.22]];
  for (let index = 0; index < 8; index += 1) {
    const at = on(1.6 + index * 2, GROUND + 3.5 - 0.2 * (index % 3), (index % 2) * 2.4 - 1.2);
    shine.push(lantern(w, at, colours[index % 3], { wide: 0.46, high: 0.8 }));
  }
  shine.push(...lights(w, on(0, GROUND + 3.9, -1), on(long, GROUND + 3.8, 1), 0.3, [1, 0.8, 0.5]));
  crate(w, on(5, GROUND, half - 1.1), [0.9, 0.9, 2], PAINTS.steel(0.3), 0);
  crate(w, on(11, GROUND, 1.1 - half), [0.9, 1.1, 1.4], PAINTS.wood(0.3), 0.1);
  barrel(w, on(13, GROUND, 1 - half), 0.36, 1, PAINTS.rail(0.3));
  // The open part.
  const open = look("court", [0.42, 0.42, 0.44], 0.8);
  slab(w, left, right, back, front, GROUND, open);
  const top = 7.4;
  const south = plane([left + 6, 0, front], [1, 0]);
  const paint = look("plaster", [0.6, 0.59, 0.62], 0.8);
  const flip = plane([right, 0, front], [-1, 0]);
  holed(w, flip, [0, right - left - 6, GROUND, top], [[0, right - turn, GROUND, GROUND + 3.6]], paint);
  const north = plane([left, 0, back], [1, 0]);
  holed(w, north, [0, right - left, GROUND, top], [[13, 18, GROUND, GROUND + 2.8]], PAINTS.ashlar(0.8), { deep: 0.6, side: PAINTS.shade(0.4) });
  patch(w, plane([right, 0, back], [0, 1]), [0, front - back, GROUND, top], paint);
  w.quad(north(13, GROUND, -3), north(18, GROUND, -3), north(18, GROUND + 2.8, -3), north(13, GROUND + 2.8, -3), PAINTS.shade(0.25));
  latticeDoor(w, north, [9.4, GROUND], 1.1, 2.8, { open: 0.7 });
  latticeDoor(w, north, [21.4, GROUND], 1.1, 2.8, { open: 0.7 });
  latticeDoor(w, flip, [9.4, GROUND], 1.1, 2.8, { open: 0.7 });
  for (const u of [3, 8, 13, 18, 22]) {
    lump(w, north, [u - 0.9, u + 0.9, 1.4, 3.4], 0, 0.5, look("lattice", [0.4, 0.22, 0.14]));
    lump(w, north, [u - 1.1, u + 1.1, 1.2, 1.4], 0, 0.7, PAINTS.wood());
  }
  lump(w, north, [0, right - left, 4.4, 5], 0, 0.06, look("diamonds", [0.4, 0.37, 0.33]));
  ivy(w, north(right - left, top, 0.1), north(0, top, 0.1), 3, [0, 0, 0], PAINTS.leaf(), 141, 1.4);
  pipes(w, [flip(6, GROUND + 4.4, 0.2), flip(right - left - 6, GROUND + 4.4, 0.2)], 2, 0.09, PAINTS.steel(0.8), [0, 1, 0]);
  signOn(w, flip, [12.6, 14, GROUND + 1.2, GROUND + 2.6], 0.03, "poster", [0.4, 0.36, 0.34], 0.8);
  // Stalls with striped awnings and fruit in boxes.
  for (const [u, colour] of [[2.6, [0.44, 0.1, 0.08]], [16, [0.1, 0.24, 0.2]]]) {
    const at = (one, two, three) => {
      return north(u + one, two, three);
    };
    w.quad(at(-2, GROUND + 2.7, 2.4), at(2, GROUND + 2.7, 2.4), at(2, GROUND + 3.4, 0.1), at(-2, GROUND + 3.4, 0.1), look("stripes", colour, 0.9));
    lump(w, at, [-1.7, 1.7, GROUND, GROUND + 0.8], 0.8, 1.8, PAINTS.wood(0.7));
    for (let box = 0; box < 5; box += 1) {
      const middle = at(-1.35 + box * 0.68, GROUND + 0.9, 1.3);
      w.box(middle, [0.6, 0.2, 0.8], PAINTS.wood(0.8), "bottom");
      for (let fruit = 0; fruit < [2, 5, 8][w.detail]; fruit += 1) {
        w.box([middle[0] + (chanceAt(fruit, box, 1) - 0.5) * 0.44, middle[1] + 0.13, middle[2] + (chanceAt(fruit, box, 2) - 0.5) * 0.6], [0.14, 0.12, 0.14], look("cloth", [[0.8, 0.3, 0.08], [0.7, 0.62, 0.1], [0.5, 0.08, 0.1], [0.24, 0.44, 0.12]][box % 4], 0.8), "bottom");
      }
    }
    shine.push(lantern(w, at(1.5, GROUND + 2.6, 2), [1, 0.7, 0.3]));
  }
  sail(w, [[left + 2, 5.4, back + 0.2], [left + 12, 6, back + 0.2], [left + 11, 4.6, front - 0.2], [left + 3, 5, front - 0.2]], 0.6, PAINTS.sail());
  shine.push(...lights(w, [left, 3.4, back + 0.4], [right, 3, front - 0.4], 0.8, [1, 0.84, 0.55]));
  shine.push(wallLamp(w, south, [8, GROUND + 3], [1, 0.7, 0.4], { long: 0.6, open: 0.8 }));
  // The roofs on both sides of the lane.
  slab(w, FOYER.left, turn - 0.2, front, FOYER.back, top, PAINTS.shade());
  slab(w, turn - 0.2, right + 9, front, FOYER.back, top - 1.4, PAINTS.shade());
  const over = plane([right + 9, 0, FOYER.back], [0, -1]);
  patch(w, over, [0, FOYER.back - front, GROUND, top - 1.4], PAINTS.concrete());
  crate(w, [-68, top, -5], [3, 1.6, 2.4], PAINTS.white(), 0);
  crate(w, [-64.6, top, -12], [2, 2, 2], PAINTS.steel(), 0.1);
  barrel(w, [-52, top - 1.4, -8], 1.1, 2.4, PAINTS.steel());
  return shine;
}

// New Monarchy's room: a warm wooden floor under billows of red cloth, carved doors, and
// a round table sunk into the middle.
export function buildMonarchy(w) {
  const shine = [];
  const { left, right, back, front, top } = MONARCHY;
  const open = 0.35;
  const brick = look("brick", [0.3, 0.2, 0.15], open);
  slab(w, left, right, back, front, LOW, look("wood", [0.44, 0.24, 0.15], open));
  slab(w, left, right, back, front, top, PAINTS.shade(0.2));
  const wide = right - left;
  patch(w, plane([left, 0, back], [1, 0]), [0, wide, LOW, top], brick);
  patch(w, plane([left, 0, front], [0, -1]), [0, front - back, LOW, top], brick);
  holed(w, plane([right, 0, back], [0, 1]), [0, front - back, LOW, top], [[4, 7.4, LOW, LOW + 3]], brick);
  // The south wall: four arched doors, one of them open to a balcony over the City.
  const south = plane([right, 0, front], [-1, 0]);
  const bays = 4;
  const bay = wide / bays;
  const wood = look("wood", [0.32, 0.14, 0.08], open);
  const doors = [];
  for (let index = 0; index < bays; index += 1) {
    doors.push([bay * (index + 0.5) - 1.5, bay * (index + 0.5) + 1.5, LOW, LOW + 4.1]);
  }
  holed(w, south, [0, wide, LOW, top], [doors[1]], wood, { deep: 0.5 });
  for (let index = 0; index < bays; index += 1) {
    latticeDoor(w, south, [bay * (index + 0.5), LOW], 1.5, 4.1, { open: 0.6, isOpen: index === 1 });
    lump(w, south, [bay * index, bay * index + 0.5, LOW, top], 0, 0.5, wood);
  }
  lump(w, south, [0, wide, top - 0.7, top - 0.3], 0, 0.6, wood);
  slab(w, left, right, front, front + 2.2, LOW - 0.02, PAINTS.grate());
  w.box([(left + right) / 2, LOW - 0.4, front + 1.1], [wide, 0.6, 2.2], PAINTS.concrete(), "top");
  crossRail(w, [[left, LOW, front + 2.1], [right, LOW, front + 2.1]], PAINTS.black());
  // Its outer walls.
  w.box([(left + right) / 2, top + 0.3, (back + front) / 2], [wide + 0.6, 0.6, front - back + 0.6], PAINTS.concrete(), "bottom");
  patch(w, plane([left - 0.05, 0, back], [0, 1]), [0, front - back, LOW - 4, top], PAINTS.concrete());
  // Billows of red cloth with a pattern, between dark beams.
  const cloth = look("cloth", [0.72, 0.24, 0.08], 0.5);
  for (let index = 0; index < 4; index += 1) {
    const x = left + (wide * index) / 4;
    for (const [from, to] of [[back + 0.1, (back + front) / 2], [(back + front) / 2, front - 0.2]]) {
      sail(w, [[x, top - 0.25, from], [x + wide / 4, top - 0.25, from], [x + wide / 4, top - 0.25, to], [x, top - 0.25, to]], 0.62, cloth);
    }
    w.box([x, top - 0.4, (back + front) / 2], [0.24, 0.34, front - back], wood);
  }
  // The sunken table with a round bench, a tea pot and candles.
  const middle = [(left + right) / 2, 0.4];
  const round = Math.PI * 2;
  const steps = [16, 24, 36][w.detail];
  roundWall(w, middle, [[2.5, LOW], [2.5, LOW + 0.36], [1.9, LOW + 0.36], [1.9, LOW + 0.1]], 0, round, steps, wood);
  flatRing(w, [middle[0], LOW + 0.1, middle[1]], 0.02, 1.9, 0, round, steps, look("rug", [0.5, 0.1, 0.08], open));
  roundWall(w, middle, [[0.5, LOW + 0.1], [0.5, LOW + 0.5], [1.1, LOW + 0.52], [1.1, LOW + 0.6], [0.02, LOW + 0.6]], 0, round, steps, look("mosaic", [0.36, 0.26, 0.2], open));
  w.turned([middle[0], LOW + 0.6, middle[1]], [0, 1, 0], [[0, 0.12], [0.12, 0.19], [0.24, 0.1], [0.3, 0.03]], 10, look("brass", [0.36, 0.46, 0.56], 0.5));
  for (let index = 0; index < 4; index += 1) {
    const turn = (index / 4) * round + 0.5;
    const at = [middle[0] + Math.cos(turn) * 0.7, LOW + 0.6, middle[1] + Math.sin(turn) * 0.7];
    w.box([at[0], at[1] + 0.11, at[2]], [0.06, 0.22, 0.06], look("stone", [0.7, 0.66, 0.56], 0.6), "bottom");
    shine.push([at[0], at[1] + 0.28, at[2], 1, 1, 0.62, 0.24, 0.8]);
  }
  // Rugs, chests, shelves and brass lanterns on chains.
  for (const [x, z, turn] of [[left + 4, 3, 0.1], [right - 4, 3.2, -0.1], [right - 3, -3, 0.2]]) {
    w.within([x, LOW + 0.02, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      w.box([0, 0, 0], [4.2, 0.02, 2.6], look("rug", [0.52, 0.1, 0.08], open), "bottom");
    });
  }
  for (const [x, z, paint, turn] of [[left + 0.9, -4.6, wood, 0], [left + 0.8, -2.8, PAINTS.blue(open), 0.1], [left + 3, back + 0.9, wood, 0], [right - 1, -6, PAINTS.rail(open), 0.1]]) {
    crate(w, [x, LOW, z], [1.2, 0.9, 1.5], paint, turn);
  }
  table(w, [left + 9, LOW, back + 0.9], [3, 0.8, 1], wood);
  const north = plane([left, 0, back], [1, 0]);
  latticeDoor(w, north, [13.4, LOW], 1.3, 3.4, { open });
  signOn(w, north, [6, 8.6, LOW + 1.3, LOW + 3.9], 0.04, "star", [0.6, 0.12, 0.12], open);
  for (let index = 0; index < 9; index += 1) {
    const at = [left + 2.4 + (index % 3) * 7.2 + (index % 2), top - 1.2 - (index % 2) * 0.5, back + 2.4 + Math.floor(index / 3) * 4.4];
    shine.push(lantern(w, at, [1, 0.6, 0.2], { wide: 0.32, high: 0.5, strength: 0.7 }));
  }
  for (const x of [left + 5, right - 5]) {
    w.box([x, (LOW + top) / 2, back + 4.4], [0.44, top - LOW, 0.44], wood, "top bottom");
  }
  return shine;
}

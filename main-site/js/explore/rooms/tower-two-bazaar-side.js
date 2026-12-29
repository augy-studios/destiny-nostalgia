// Explore: the green yard north of the Bazaar's street in the Tower of Destiny 2, whose
// steel door leads down to the Annex, and the seats under the ivy beside it.
import { LEVELS, SEATS, SIDE_YARD, BAZAAR, GATE } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, airBox, crate, girder, holed, ivy, look, lump, patch, pipes, plane, rack, sail, slab } from "./tower-two-parts.js";
import { HUES, longLantern, pot, seatTable } from "./tower-two-bazaar-parts.js";

const STREET = LEVELS.bazaar;
const TOP = 6.4;

// A wall that is green from top to bottom, between posts of timber.
function greenWall(w, on, long, seed, { high = TOP, open = 0.7, out = [0, 0, 0] } = {}) {
  patch(w, on, [0, long, STREET, high], look("lime", [0.42, 0.34, 0.28], open));
  patch(w, on, [0.1, long - 0.1, STREET + 0.44, high - 0.3], look("bazaarHedge", [0.18, 0.25, 0.11], open * 0.8), 0.12);
  lump(w, on, [0, long, STREET, STREET + 0.44], 0, 0.8, HUES.wall(open));
  const layers = [[high - 0.2, 0.2, 6.6], [high - 3.6, 0.36, 5.6], [STREET + 3, 0.5, 2.6]];
  layers.forEach(([level, far, drop], index) => {
    ivy(w, on(long, level, far), on(0, level, far), drop, out, HUES.ivy(open), seed + index * 7, 1.3);
  });
}

// The yard: ivy on both sides, a red sail over it, and the stained wall with the door.
export function buildSideYard(w) {
  const shine = [];
  const { left, right, back, door, doorTop } = SIDE_YARD;
  const front = BAZAAR.back;
  const open = 0.3;
  slab(w, left, right, back, front, STREET, look("bazaarFlags", [0.4, 0.31, 0.28], open));
  w.box([(left + right) / 2, STREET + 0.02, front], [right - left, 0.05, 0.3], HUES.kerb(), "bottom");
  const west = plane([left, 0, front], [0, -1]);
  const east = plane([right, 0, back], [0, 1]);
  const long = front - back;
  greenWall(w, west, long - 5, 801, { out: [1, 0, 0] });
  greenWall(w, (u, v, d = 0) => {
    return east(u + 5, v, d);
  }, SEATS.back - back - 5, 811, { out: [-1, 0, 0] });
  const stained = look("lime", [0.5, 0.44, 0.4], open);
  patch(w, west, [long - 5, long, STREET, TOP], stained);
  patch(w, east, [0, 5, STREET, TOP], stained);
  // Between the seats and the yard there are only posts, and wooden ones stand on the
  // other side as well.
  const timber = HUES.timber(0.8);
  for (const u of [0.3, 5.4, 10.8]) {
    lump(w, west, [u - 0.24, u + 0.24, STREET, TOP], 0, 0.95, timber);
  }
  for (const z of [SEATS.back - 0.1, SEATS.front - 0.3]) {
    w.box([right + 0.1, (STREET + TOP) / 2 - 1.6, z], [0.5, TOP - STREET - 3.2, 0.5], timber, "bottom");
  }
  for (const level of [1.4, 2.6]) {
    w.box([right + 0.1, level, (SEATS.back + SEATS.front) / 2], [0.3, 0.3, SEATS.front - SEATS.back], timber);
  }
  // The corner by the gatehouse.
  const corner = plane([GATE.right, 0, front], [1, 0]);
  patch(w, corner, [0, left - GATE.right, STREET, TOP], HUES.wall());
  ivy(w, corner(left - GATE.right, TOP, 0.2), corner(0, TOP, 0.2), 7, [0, 0, 1], HUES.ivy(), 821, 1.2);
  slab(w, GATE.right, left, back, front, TOP, PAINTS.shade());
  // The end wall with the door in its heavy frame.
  const end = plane([left, 0, back], [1, 0]);
  const wide = right - left;
  const [from, to] = [door[0] - left, door[1] - left];
  holed(w, end, [0, wide, STREET, TOP], [[from, to, STREET, doorTop]], stained, { deep: 0.28, side: PAINTS.steel(open) });
  const steel = look("steel", [0.4, 0.37, 0.36], open);
  lump(w, end, [from - 0.9, from, STREET, doorTop + 1], 0, 0.3, steel);
  lump(w, end, [to, to + 0.9, STREET, doorTop + 1], 0, 0.3, steel);
  lump(w, end, [from, to, doorTop, doorTop + 1], 0, 0.3, steel);
  lump(w, end, [from - 1, to + 1, doorTop + 1, doorTop + 1.16], 0, 0.44, PAINTS.dark(open));
  lump(w, end, [from - 1, to + 1, STREET, STREET + 0.05], 0, 1.4, HUES.kerb(open));
  for (const u of [from - 0.3, to + 0.3]) {
    // Two leaves of glass that have slid aside, white light behind them.
    lump(w, end, [u - 0.24, u + 0.24, STREET + 0.1, doorTop - 0.1], 0.3, 0.34, look("glass", [0.4, 0.46, 0.48], open));
    lump(w, end, [u - 0.03, u + 0.03, STREET + 0.2, doorTop - 0.2], 0.34, 0.37, look("lamp", [0.86, 0.94, 1], 0.8));
    shine.push([...end(u, STREET + 1.6, 0.6), 1.4, 0.84, 0.92, 1, 0.3]);
  }
  shine.push([...end(from - 1.4, STREET + 0.36, 0.5), 1.2, 0.4, 0.5, 1, 0.9]);
  // Pillars, pipes and a deck of fan boxes over it.
  for (const u of [0.4, 6.9, 9.2, wide - 0.3]) {
    lump(w, end, [u - 0.24, u + 0.24, STREET, 2.6], 0, 0.36, stained);
  }
  lump(w, end, [0, wide, 2.6, 3], 0, 1, look("steel", [0.36, 0.2, 0.16], open));
  for (const u of [3, 5.6, 8.2]) {
    lump(w, end, [u - 1.1, u + 1.1, 3.1, 4.4], 0, 0.9, PAINTS.dark(open));
    for (const side of [-0.52, 0.52]) {
      w.turned(end(u + side, 3.75, 0.9), [0, 0, 1], [[0, 0.44], [0.05, 0.42], [0.06, 0.32], [0.02, 0.28], [0.04, 0.02]], [9, 14, 20][w.detail], PAINTS.steel(open));
    }
  }
  pipes(w, [end(1.2, STREET, 0.3), end(1.2, 2.6, 0.3)], 2, 0.11, look("steel", [0.3, 0.17, 0.14], open), [0.3, 0, 0]);
  pipes(w, [end(wide, 2.2, 0.5), end(6, 2.2, 0.5)], 2, 0.07, PAINTS.dark(open), [0, 0.2, 0]);
  w.box([(left + right) / 2, 5.6, back + 1.4], [wide, 0.3, 2.8], look("lime", [0.46, 0.4, 0.38], open));
  // The kitchen on the right: a stove, red shelves, boxes, and plates full of holes.
  const red = look("steel", [0.52, 0.09, 0.07], open);
  crate(w, end(to + 2.3, STREET, 0.9), [1.5, 1, 1], PAINTS.dark(open), 0);
  for (let index = 0; index < 5; index += 1) {
    const at = end(to + 1.8 + index * 0.26, STREET + 1, 0.8);
    w.turned(at, [0, 1, 0], [[0, 0.1], [0.24, 0.1], [0.3, 0.05], [0.4, 0.05], [0.41, 0.01]], 8, look("brass", [0.6, 0.4, 0.22], open));
  }
  shine.push([...end(to + 2.3, STREET + 1.24, 1.2), 1.8, 1, 0.5, 0.14, 1]);
  crate(w, end(to + 1.2, STREET, 1.5), [0.9, 0.34, 0.7], red, 0.1);
  crate(w, end(to + 1.2, STREET + 0.34, 1.5), [0.9, 0.34, 0.7], red, 0);
  crate(w, end(to + 3.4, STREET, 0.8), [1.1, 0.7, 0.9], red, 0);
  crate(w, end(to + 3.4, STREET + 0.7, 0.8), [1.1, 0.7, 0.9], red, 0.04);
  w.box(end(to + 0.76, STREET + 0.6, 0.9), [0.9, 1.2, 0.06], look("container", [0.7, 0.7, 0.74], open), "bottom");
  w.quad(end(to + 3.4, STREET, 2.6), end(to + 4.6, STREET, 2.6), end(to + 4.6, STREET + 1.2, 1.4), end(to + 3.4, STREET + 1.2, 1.4), look("container", [0.6, 0.6, 0.66], open));
  rack(w, [right - 0.5, STREET, back + 3.2], [-1, 0], [2.4, 2.2], 831, open);
  crate(w, [left + 1.7, STREET, back + 6.4], [1.2, 0.9, 1.6], PAINTS.blue(open), 0.1);
  airBox(w, east, [3.4, 1]);
  // The dark red sail runs from the end wall to the houses at the street.
  sail(w, [[left + 1.6, 5.3, back + 2.8], [right - 1, 5, back + 2.8], [right - 0.6, 3.6, front - 2.4], [left + 5, 4.4, front - 3]], 0.7, look("cloth", [0.62, 0.03, 0.03]));
  sail(w, [[left + 0.3, 6.6, front - 5], [left + 4, 6.2, front - 7], [left + 6.6, 4.4, front + 0.4], [left + 1.4, 5.4, front + 0.8]], 0.5, look("cloth", [0.66, 0.04, 0.04]));
  for (const z of [back + 3, back + 8, front - 3]) {
    girder(w, [left, 6, z], [right, 6, z], 0.24, PAINTS.dark(open));
  }
  // The walls on their outer sides.
  patch(w, plane([right, 0, back - 0.3], [-1, 0]), [0, wide, doorTop + 1.6, TOP], PAINTS.concrete());
  return shine;
}

// Tables under green walls, with steel posts and a cut frieze towards the street.
export function buildSeats(w) {
  const shine = [];
  const { left, right, back, front } = SEATS;
  const open = 0.76;
  slab(w, left, right, back, front, STREET, HUES.pavement(open));
  const north = plane([left, 0, back], [1, 0]);
  // A little before the side of the block that stands there.
  const east = plane([right - 0.07, 0, back], [0, 1]);
  const wide = right - left;
  const deep = front - back;
  const paint = look("lime", [0.56, 0.44, 0.34], open);
  patch(w, north, [0, wide, STREET, TOP], paint);
  patch(w, east, [0, deep, STREET, TOP], paint);
  // Wooden laths over the seats, and ivy from the top.
  const wood = HUES.lath(open);
  for (const [on, long] of [[north, wide], [east, deep]]) {
    patch(w, on, [0.3, long - 0.3, STREET + 1.3, STREET + 3], wood, 0.08);
    patch(w, on, [0.3, long - 0.3, STREET + 1.3, STREET + 3], look("lime", [0.24, 0.15, 0.1], open), 0.03);
    for (const level of [STREET + 1.24, STREET + 3]) {
      lump(w, on, [0.2, long - 0.2, level, level + 0.1], 0, 0.16, HUES.timber(open));
    }
    lump(w, on, [0.2, long - 0.2, STREET, STREET + 0.46], 0, 0.6, HUES.wall(open));
  }
  ivy(w, north(wide, TOP, 0.24), north(0, TOP, 0.24), 6, [0, 0, 1], HUES.ivy(open), 841, 1.4);
  ivy(w, north(wide, 2.6, 0.4), north(0, 2.6, 0.4), 3.6, [0, 0, 1], HUES.ivy(open), 843, 1);
  ivy(w, east(deep, TOP, 0.24), east(0, TOP, 0.24), 6.2, [-1, 0, 0], HUES.ivy(open), 847, 1.4);
  // The arbour on the street.
  const level = 2.1;
  const rust = look("steel", [0.36, 0.22, 0.17]);
  for (const x of [left + 0.2, right - 0.3]) {
    girder(w, [x, STREET, front], [x, level + 0.6, front], 0.24, rust, [1, 0, 0]);
  }
  for (const y of [level, level + 0.6]) {
    w.box([(left + right) / 2, y, front], [wide, 0.1, 0.16], rust);
  }
  w.quad([left, level, front + 0.02], [right, level, front + 0.02], [right, level + 0.6, front + 0.02], [left, level + 0.6, front + 0.02], look("bazaarFretwork", [0.36, 0.22, 0.17]), [[0, 0], [wide, 0], [wide, 0.5], [0, 0.5]]);
  ivy(w, [right, level + 1, front + 0.2], [left, level + 1, front + 0.2], 2, [0, 0, 1], HUES.ivy(), 851, 1.2);
  for (let index = 0; index < 4; index += 1) {
    const x = left + 0.6 + index * 1.8;
    w.bar([x, level + 0.6, front], [x, level + 1.6, back], 0.1, 0.12, HUES.timber());
  }
  [[left + 1.7, front - 1.4, 0.1], [left + 4.6, front - 1.7, -0.1], [left + 2.6, front - 3.9, 0.3]].forEach(([x, z, turn], index) => {
    seatTable(w, [x, STREET, z], turn, 860 + index, open);
  });
  // The big pale lamp post at the corner with its square foot, and a pot of flowers.
  const post = [left - 0.5, STREET, front + 1.2];
  w.turned(post, [0, 1, 0], [[0, 0.5], [0.05, 0.5], [1.1, 0.36], [1.12, 0.24], [8.6, 0.2], [8.7, 0.02]], [8, 12, 18][w.detail], look("steel", [0.6, 0.6, 0.62]));
  w.turned(add(post, [0, 5, 0]), [0, 1, 0], [[0, 0.34], [0.1, 0.36], [0.2, 0.34]], [8, 12, 18][w.detail], PAINTS.dark());
  for (const [side, high] of [[-0.5, 4.8], [0.5, 4.4]]) {
    w.turned(add(post, [side, high, 0]), [0, 1, 0], [[0, 0.04], [0.02, 0.17], [0.7, 0.17], [0.74, 0.02]], 9, PAINTS.steel());
  }
  pot(w, [left + 1.6, STREET, front + 1.3], 0.66, 871);
  shine.push(longLantern(w, [right - 1.4, 1.4, front - 2], [1, 0.4, 0.2], [0.26, 0.6]));
  // A lamp with four arms hangs over the tables.
  w.bar([left + 3, 3.4, front - 2.4], [left + 3, 0.9, front - 2.4], 0.05, 0.05, PAINTS.steel(open));
  for (const turn of [0.3, 0.3 + Math.PI / 2]) {
    const way = [Math.cos(turn) * 0.9, 0, Math.sin(turn) * 0.9];
    w.bar(add([left + 3, 0.9, front - 2.4], way, -1), add([left + 3, 0.9, front - 2.4], way), 0.12, 0.03, PAINTS.steel(open), { hasEnds: true });
  }
  shine.push([left + 3, 0.8, front - 2.4, 0.9, 1, 0.5, 0.24, 0.5 + 0.1 * chanceAt(1, 2, 3)]);
  return shine;
}

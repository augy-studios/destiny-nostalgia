// Explore: the second yard behind the gatehouse in the Tower of Destiny 2, between a tall
// grey block with open storeys, a wall of dark red cloth, and the hall in the south under
// many printed orange cloths, whose arched doors open to the City.
import { LEVELS, MONARCHY, YARD } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, airBox, archBand, archWall, barrel, crate, crossRail, girder, holed, latticeDoor, look, lump, pane, patch, pipes, plane, rack, sail, sign, signOn, slab, stairs, table, wallLamp } from "./tower-two-parts.js";
import { shrub } from "./tower-two-tree.js";
import { HUES, clothLine, longLantern, pans, pot } from "./tower-two-bazaar-parts.js";
import { shutter } from "./tower-two-annex-parts.js";

const LOW = LEVELS.ikora;
const TOP = 14.6;

// The tall block in the north: shops below, a wide steel door with the sign of the sun, and
// five open storeys above behind steel posts.
export function buildYardBlock(w) {
  const shine = [];
  const { left, right, back } = YARD;
  const on = plane([left, 0, back], [1, 0]);
  const wide = right - left;
  const wall = look("lime", [0.5, 0.44, 0.4]);
  const steel = look("steel", [0.42, 0.4, 0.39]);
  const first = 0.4;
  // The ground floor.
  const [doorLeft, doorRight, doorTop] = [9.6, 14.2, LOW + 4.1];
  holed(w, on, [0, wide, LOW - 1, first], [[2, 5, LOW + 1.3, LOW + 2.9], [doorLeft, doorRight, LOW, doorTop]], wall, { deep: 0.7, side: steel });
  lump(w, on, [0, wide, first - 0.3, first + 0.2], 0, 1.7, wall);
  lump(w, on, [0, wide, first - 0.42, first - 0.3], 1.3, 1.5, look("lime", [0.7, 0.68, 0.7]));
  const door = (u, v, d = 0) => {
    return on(u, v, d - 0.7);
  };
  const leaf = look("steel", [0.33, 0.35, 0.37], 0.6);
  const middle = (doorLeft + doorRight) / 2;
  patch(w, door, [doorLeft, doorRight, LOW, doorTop], leaf);
  lump(w, door, [doorLeft, doorRight, LOW + 3.3, LOW + 3.42], 0, 0.16, PAINTS.steel());
  lump(w, door, [middle - 0.05, middle + 0.05, LOW, LOW + 3.3], 0, 0.06, PAINTS.black());
  lump(w, door, [middle - 0.8, middle + 0.8, LOW + 3.02, LOW + 3.14], 0, 0.1, look("lamp", [0.8, 0.94, 1], 0.5));
  signOn(w, door, [middle - 1.15, middle + 1.15, LOW + 0.5, LOW + 2.8], 0.02, "engraved", [0.33, 0.35, 0.37], 0.6);
  for (const u of [doorLeft - 0.3, doorRight + 0.3]) {
    lump(w, on, [u - 0.3, u + 0.3, LOW, doorTop + 0.4], 0, 0.3, wall);
    lump(w, on, [u - 0.04, u + 0.04, LOW + 0.3, doorTop], 0.3, 0.34, look("lamp", [0.36, 1, 0.9], 0.34));
  }
  shine.push([...on(doorLeft - 0.9, LOW + 0.36, 0.5), 1.5, 0.4, 0.6, 1, 0.9]);
  // A kitchen window with a sill and shutters behind steel posts in the west.
  shutter(w, (u, v, d = 0) => {
    return on(u, v, d - 0.66);
  }, [2, 5, LOW + 1.3, LOW + 2.9], look("container", [0.24, 0.24, 0.26], 0.3), { isBoxed: false });
  lump(w, on, [1.8, 5.2, LOW + 1.18, LOW + 1.3], 0, 0.5, PAINTS.steel());
  lump(w, on, [0.6, 6.6, LOW + 3.3, LOW + 4], 0, 0.24, look("container", [0.52, 0.5, 0.47]));
  for (const u of [0.6, 6.9]) {
    girder(w, on(u, LOW, 0.5), on(u, TOP, 0.5), 0.34, steel, [1, 0, 0]);
  }
  airBox(w, on, [8, LOW + 3.6], PAINTS.dark());
  lump(w, on, [7.4, 8.9, LOW + 2.7, LOW + 4.6], 0, 1, PAINTS.dark());
  w.pipe([on(7.7, LOW + 2.7, 0.4), on(7.7, LOW + 0.4, 0.4), on(7.2, LOW + 0.2, 0.4)], 0.1, PAINTS.redSteel(), [6, 9, 12][w.detail]);
  pipes(w, [on(8.9, LOW + 4.5, 0.3), on(wide, LOW + 4.5, 0.3)], 3, 0.07, PAINTS.dark(), [0, 0.2, 0]);
  w.pipe([on(8.8, LOW + 4.2, 0.7), on(14, LOW + 4.3, 0.7), on(15.4, LOW + 5, 0.7), on(15.4, first, 0.5)], 0.13, look("steel", [0.4, 0.2, 0.15]), [6, 9, 12][w.detail]);
  // The storeys: floors that stand out, dark rooms behind steel posts, slanted struts.
  const step = 2.86;
  const deep = 2.6;
  const inner = (u, v, d = 0) => {
    return on(u, v, d - deep);
  };
  patch(w, inner, [0, wide, first, TOP], look("lime", [0.36, 0.3, 0.28], 0.6));
  for (let index = 0; index < 5; index += 1) {
    const level = first + index * step;
    slab(w, left, right, back - deep, back + 0.4, level + 0.04, PAINTS.cast(0.7));
    lump(w, on, [0, wide, level - 0.24, level + 0.02], -0.3, 0.44, wall);
    lump(w, on, [0, wide, level - 0.3, level - 0.24], 0.3, 0.5, look("lime", [0.68, 0.68, 0.72]));
    w.quad(on(0, level - 0.25, 0.3), on(wide, level - 0.25, 0.3), on(wide, level - 0.25, -deep), on(0, level - 0.25, -deep), PAINTS.shade(0.4));
    if (index < 4 || w.detail > 0) {
      w.railing([on(0.2, level + 0.04, 0.36), on(wide - 0.2, level + 0.04, 0.36)], PAINTS.black(), { high: 0.9, step: 2.8, bars: 2 });
    }
    for (let bay = 0; bay < 4; bay += 1) {
      const u = 1.4 + bay * 5.4;
      if (chanceAt(bay, index, 701) < 0.4) {
        lump(w, on, [u, u + 3.6, level + 0.04, level + 2.5], -1.6, -1.4, look("container", [0.46, 0.43, 0.42], 0.7));
      } else {
        pane(w, inner, [u, u + 2.6, level + 0.6, level + 2.1], { hasSill: false });
      }
      if (chanceAt(bay, index, 702) > 0.6) {
        clothLine(w, on(u, level + 2.3, 0.3), on(u + 4, level + 2.3, 0.3), 0.1, bay + index * 5, { long: 0.9 });
      }
    }
  }
  for (const u of [0.3, 5.8, 11.2, 16.6, wide - 0.3]) {
    girder(w, on(u, first, 0.2), on(u, TOP, 0.2), 0.3, steel, [1, 0, 0]);
  }
  for (const [from, to, low] of [[5.8, 11.2, first], [11.2, 16.6, first + step * 2], [0.3, 5.8, first + step * 3]]) {
    w.bar(on(from, low, 0.24), on(to, low + step, 0.24), 0.14, 0.14, PAINTS.redSteel());
    w.bar(on(from, low + step, 0.24), on(to, low, 0.24), 0.14, 0.14, PAINTS.redSteel());
  }
  // Its roof, its ends and its back down to the great wall.
  slab(w, left - 0.4, right + 0.6, back - 9, back + 0.8, TOP, PAINTS.shade());
  lump(w, on, [-0.3, wide + 0.4, TOP - 0.3, TOP + 0.4], -0.3, 0.9, wall);
  patch(w, plane([left, 0, back - 9], [0, 1]), [0, 9, LEVELS.wall, TOP], wall);
  patch(w, plane([right, 0, back], [0, -1]), [0, 9, LEVELS.bazaar, TOP], wall);
  const north = plane([right, 0, back - 9], [-1, 0]);
  patch(w, north, [0, wide, LEVELS.wall, TOP], PAINTS.concrete());
  for (let index = 0; index < 8; index += 1) {
    pane(w, north, [1 + (index % 4) * 5.4, 3.4 + (index % 4) * 5.4, 1 + Math.floor(index / 4) * 5, 2.6 + Math.floor(index / 4) * 5]);
  }
  crate(w, [-133, TOP, -33], [3, 1.8, 2.6], PAINTS.white(), 0);
  w.truss([-145, TOP, -34], [-145, TOP + 9, -34], { wide: 0.9, high: 0.9, bay: 1.6, thick: 0.1, strut: 0.05, look: PAINTS.redSteel() });
  // Red crates and round tanks beside the door, and pale stone along the houses.
  for (const [u, far, paint, turn] of [[8.2, 1.4, look("steel", [0.5, 0.12, 0.08]), 0.1], [15.6, 1.1, PAINTS.dark(), 0]]) {
    crate(w, on(u, LOW, far), [1.4, 1, 1], paint, turn);
  }
  for (const [u, far] of [[9, 1.5], [9.2, 2], [9.7, 1.7]]) {
    w.turned(on(u, LOW + 0.24, far), [0, 0, 1], [[0, 0.2], [0.1, 0.24], [0.4, 0.24], [0.5, 0.16], [0.51, 0.01]], [7, 10, 14][w.detail], PAINTS.dark());
  }
  return shine;
}

// The ground of the yard, the cloth wall in the west, the houses behind that, and the
// walls that carry all of it.
export function buildYardFloor(w) {
  const { left, right, back, front } = YARD;
  slab(w, left, right, back, front, LOW, HUES.flags());
  // The pale way along the block begins narrow in the west.
  w.quad([left, LOW + 0.03, back + 1.4], [-141, LOW + 0.03, back + 2], [-141, LOW + 0.03, back], [left, LOW + 0.03, back], HUES.pavement());
  w.quad([-141, LOW + 0.03, back + 2], [-134, LOW + 0.03, back + 5.6], [-134, LOW + 0.03, back], [-141, LOW + 0.03, back], HUES.pavement());
  for (const [from, to] of [[[left, back + 1.4], [-141, back + 2]], [[-141, back + 2], [-134, back + 5.6]]]) {
    w.bar([from[0], LOW + 0.03, from[1]], [to[0], LOW + 0.03, to[1]], 0.2, 0.1, HUES.kerb());
  }
  for (const [x, z, wide, long, turn] of [[-144.6, -17.6, 5.4, 3.4, 0.16], [-143, -11.4, 7, 3.6, -0.06]]) {
    w.within([x, LOW + 0.02, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      w.box([0, 0, 0], [wide, 0.03, long], look("lime", [0.6, 0.09, 0.1]), "bottom");
      w.box([0, 0.012, 0], [wide - 0.3, 0.03, long - 0.3], look("rug", [0.58, 0.16, 0.19]), "bottom");
    });
  }
  for (const [x, z] of [[-139, -21], [-134.4, -14.6]]) {
    w.box([x, LOW + 0.012, z], [1.8, 0.02, 0.8], PAINTS.grate(), "bottom");
  }
  // The dark red cloth hangs in deep folds from a beam.
  const folds = [40, 76, 130][w.detail];
  const [from, to] = [back + 0.2, MONARCHY.front];
  const rows = [2, 1.2, -1.4, LOW + 0.1].map((y, row) => {
    return Array.from({ length: folds + 1 }, (empty, index) => {
      const z = from + ((to - from) * index) / folds;
      const deep = 0.36 * (0.3 + row * 0.24) * Math.sin(z * 5.3 + 1.6 * Math.sin(z * 0.9) + row * 0.24) + 0.34 * Math.sin(z * 0.8 + row);
      return [left + 0.8 + deep, y - 0.5 * Math.abs(Math.sin(z * 0.6)) * Number(row === 0), z];
    });
  });
  w.skin(rows, look("cloth", [0.5, 0.05, 0.045]), { sharp: 0.2 });
  w.bar([left + 0.5, 2.04, from], [left + 0.5, 2.04, to], 0.2, 0.24, HUES.timber());
  patch(w, plane([left, 0, to], [0, -1]), [0, to - from, LEVELS.wall, 1.7], PAINTS.concrete());
  // Old houses further west, half fallen, with an orange sail on one of them.
  const stone = look("lime", [0.52, 0.42, 0.36]);
  for (const [x, z, wide, long, high, seed] of [[-157, -25, 10, 12, 4.6, 1], [-158.6, -12, 12, 11, 3.2, 2], [-168, -20, 9, 20, 7.4, 3], [-157.4, -1, 11, 8, 2.4, 4]]) {
    w.box([x, (high + LEVELS.wall) / 2, z], [wide, high - LEVELS.wall, long], stone, "bottom");
    const east = plane([x + wide / 2, 0, z + long / 2], [0, -1]);
    for (let u = 1.2; u < long - 2; u += 2.9) {
      if (chanceAt(Math.round(u), seed, 711) > 0.3) {
        pane(w, east, [u, u + 1.3, high - 2, high - 0.7], { hasSill: false });
      }
    }
    lump(w, east, [0, long, high - 0.3, high + 0.1], 0, 0.3, HUES.kerb());
    shrub(w, [x + wide / 2 - 1, high, z + long * 0.3 * (seed % 2)], 1.8, 720 + seed);
  }
  w.box([-159, 6.2, -26], [5, 3.2, 6], PAINTS.concrete(), "bottom");
  sail(w, [[-153, 6.6, -28], [-153, 6.2, -21], [-159, 8.4, -21], [-159, 8.6, -28]], 0.4, HUES.orange());
  w.truss([-161, 7.8, -25], [-161, 14, -25], { wide: 0.8, high: 0.8, bay: 1.4, thick: 0.1, strut: 0.05, look: PAINTS.dark() });
  // What holds the yard up in the south, under the hall.
  const { left: hallLeft, right: hallRight, front: hallFront } = MONARCHY;
  patch(w, plane([left, 0, hallFront], [1, 0]), [0, hallRight - left, LEVELS.wall, LOW], PAINTS.concrete());
  slab(w, hallLeft, hallRight, hallFront, hallFront + 2.4, LOW - 0.02, PAINTS.grate());
  w.box([(hallLeft + hallRight) / 2, LOW - 0.4, hallFront + 1.2], [hallRight - hallLeft, 0.6, 2.4], PAINTS.concrete(), "top");
  crossRail(w, [[hallLeft, LOW, hallFront + 2.3], [hallRight, LOW, hallFront + 2.3]], PAINTS.black());
  return [];
}

// Printed cloths side by side along a beam, each with its own length.
function clothRow(w, from, to, seed, { each = 1.5, long = 2.3 } = {}) {
  const way = add(to, from, -1);
  const length = Math.hypot(way[0], way[1], way[2]);
  const count = Math.round(length / each);
  const steps = [2, 3, 5][w.detail];
  for (let index = 0; index < count; index += 1) {
    const drop = long * (0.62 + 0.5 * chanceAt(index, seed, 731));
    const aside = 0.05 + 0.12 * (index % 2);
    const rows = [];
    for (let row = 0; row <= steps; row += 1) {
      const down = row / steps;
      rows.push([0, 1, 2, 3].map((part) => {
        const share = (index - 0.1 + (part / 3) * 1.2) / count;
        const wave = 0.07 * Math.sin(part * 2.2 + index * 1.7 + down * 2);
        const place = add(from, way, Math.min(Math.max(share, 0), 1));
        return [place[0], place[1] + 0.12 * Math.abs(Math.sin(index * 1.9)) - down * drop, place[2] - aside - wave];
      }));
    }
    const shade = 0.76 + 0.34 * chanceAt(index, seed, 732);
    w.skin(rows, look("batik", [0.9 * shade, 0.29 * shade, 0.06 * shade]), { sharp: 0.2 });
  }
}

// The hall under the cloths: open to the yard in the north, timber posts, sacks and pots, a
// round table on a low stage, and tall doors with lattices in the south.
export function buildMonarchy(w) {
  const shine = [];
  const { left, right, back, front } = MONARCHY;
  const wide = right - left;
  const open = 0.62;
  const beamTop = 1;
  const timber = HUES.timber(open);
  slab(w, left, right, back, front, LOW, look("bazaarFlags", [0.3, 0.23, 0.2], open));
  // The south: arches of dark wood; the second from the east stands open.
  const south = plane([right, 0, front], [-1, 0]);
  // The same wall seen from the City.
  const outside = plane([right, 0, front + 0.3], [-1, 0]);
  const dark = look("lime", [0.3, 0.2, 0.15], open);
  const bays = 6;
  const bay = wide / bays;
  const [half, high] = [1.15, 3.5];
  for (let index = 0; index < bays; index += 1) {
    const at = bay * (index + 0.5);
    const cell = [bay * index, bay * (index + 1), LOW, beamTop];
    // Two faces with the thickness of a wall between them, and a real opening in each bay:
    // the daylight comes in through the lattices.
    const arch = { at, half, spring: LOW + high - half };
    archWall(w, south, cell, arch, dark, { deep: 0.3, side: timber });
    archWall(w, outside, cell, arch, HUES.wall(), { deep: 0 });
    latticeDoor(w, south, [at, LOW], half, high, { open, isOpen: index === 1 });
    shine.push([...south(at, arch.spring + 0.5, 0.3), 1.5, 1, 0.72, 0.42, 0.4]);
    archBand(w, outside, arch, half + 0.02, half + 0.34, -0.22, HUES.carved(), -0.2);
    lump(w, south, [bay * index - 0.18, bay * index + 0.18, LOW, beamTop], 0, 0.36, timber);
  }
  lump(w, outside, [0, wide, beamTop - 0.02, beamTop + 0.24], 0.42, -0.24, HUES.kerb());
  // The east: dark arches with shelves and sacks. The west is all shelves.
  const east = plane([right, 0, back], [0, 1]);
  const deep = front - back;
  patch(w, east, [0, deep, LOW, beamTop], look("lime", [0.46, 0.36, 0.27], open));
  for (const u of [3, 7.4, 11.6]) {
    archBand(w, east, { at: u, spring: LOW + 2.2 }, 1.2, 1.5, 0.16, HUES.clay(open), 0.16);
    patch(w, east, [u - 1.2, u + 1.2, LOW, LOW + 2.2], look("lime", [0.12, 0.13, 0.12], 0.3), 0.03);
    archBand(w, east, { at: u, spring: LOW + 2.2 }, 0.02, 1.2, 0.03, look("lime", [0.12, 0.13, 0.12], 0.3), 0.001);
  }
  patch(w, plane([left, 0, front], [0, -1]), [0, deep, LOW, beamTop], dark);
  rack(w, [left + 0.5, LOW, -4], [1, 0], [4, 2.8], 741, open);
  rack(w, [left + 0.5, LOW, 2.6], [1, 0], [4.4, 2.8], 742, open);
  rack(w, [right - 0.5, LOW, -0.6], [-1, 0], [1.8, 2.3], 743, open);
  // Posts with forked heads, and beams both ways.
  const columns = [left + 0.4, left + 5.2, left + 10.4, left + 15, right - 0.5];
  for (const x of columns) {
    w.box([x, beamTop - 0.14, (back + front) / 2], [0.2, 0.28, deep], timber);
    for (const z of [back + 0.3, -1]) {
      if (x === right - 0.5) {
        continue;
      }
      w.box([x, (LOW + beamTop) / 2, z], [0.4, beamTop - LOW, 0.4], timber, "top bottom");
      for (const side of [-1, 1]) {
        w.bar([x, beamTop - 1.3, z], [x + side * 1.1, beamTop - 0.2, z], 0.16, 0.18, timber);
      }
    }
  }
  for (const z of [back + 0.3, -4.6, -1, 2.6]) {
    w.box([(left + right) / 2, beamTop + 0.1, z], [wide, 0.22, 0.2], timber);
  }
  // The cloths: billows between the beams with gaps for the sky, and a row over the edge.
  for (let index = 0; index < 4; index += 1) {
    const [from, to] = [columns[index], columns[index + 1]];
    [[back + 0.2, -4.6], [-4.6, -1], [-1, 2.6], [2.6, front]].forEach(([near, far], row) => {
      const shade = 0.8 + 0.3 * chanceAt(index, row, 751);
      const slip = 0.5 * chanceAt(index, row, 752);
      sail(w, [[from + 0.1, beamTop + 0.2 + slip * 0.3, near + slip * 0.4], [to - slip, beamTop + 0.24, near + 0.1], [to - 0.1, beamTop + 0.2, far - slip * 0.5], [from + slip * 0.6, beamTop + 0.26, far - 0.1]], 0.42 + 0.3 * chanceAt(index, row, 753), look("batik", [0.92 * shade, 0.3 * shade, 0.06 * shade]), { steps: [3, 5, 7][w.detail] });
    });
  }
  const edge = back + 0.1;
  clothRow(w, [right - 0.4, 2.1, edge], [left + 6, 1.5, edge], 761);
  clothRow(w, [left + 7, 1.6, edge], [left - 2, 1.9, edge], 762, { long: 2.7 });
  w.bar([right - 0.4, 2.1, edge], [left - 2.6, 1.7, edge], 0.14, 0.14, timber);
  for (const x of [columns[1], columns[2], columns[3]]) {
    w.bar([x, beamTop, edge], [x, 1.95, edge], 0.16, 0.16, timber);
  }
  // Blue grey cloths show here and there between them.
  for (const x of [-144, -138.4, -133.4]) {
    const grey = [[x, 1.9, edge + 0.12], [x + 0.9, 1.9, edge + 0.12], [x + 0.8, 0.5, edge + 0.2], [x + 0.1, 0.3, edge + 0.2]];
    w.quad(...grey, look("squares", [0.3, 0.36, 0.42]));
  }
  // The stage with the round table, two steps high, with a rail round its back.
  const stage = [-142.6, 0.8];
  w.box([stage[0], LOW + 0.2, stage[1]], [7.4, 0.4, 6.4], HUES.timber(open), "bottom");
  stairs(w, [stage[0] + 4.7, LOW, stage[1]], [stage[0] + 3.7, LOW + 0.4, stage[1]], 3, 2, timber, timber, LOW);
  w.box([stage[0], LOW + 0.42, stage[1]], [6, 0.03, 5], look("rug", [0.6, 0.12, 0.08], open), "bottom");
  w.turned([stage[0], LOW + 0.4, stage[1]], [0, 1, 0], [[0, 0.6], [0.1, 0.3], [0.6, 0.24], [0.7, 1.5], [0.78, 1.5], [0.79, 0.02]], [12, 20, 30][w.detail], timber);
  w.turned([stage[0], LOW + 1.19, stage[1]], [0, 1, 0], [[0, 0.12], [0.12, 0.2], [0.26, 0.1], [0.32, 0.02]], 10, look("brass", [0.4, 0.44, 0.5], open));
  for (let index = 0; index < 6; index += 1) {
    const turn = (index / 6) * Math.PI * 2 + 0.3;
    const at = [stage[0] + Math.cos(turn) * 2.2, LOW + 0.42, stage[1] + Math.sin(turn) * 2.1];
    w.box(add(at, [0, 0.2, 0]), [0.62, 0.4, 0.62], look("cloth", [[0.6, 0.1, 0.08], [0.3, 0.1, 0.08], [0.66, 0.34, 0.1]][index % 3], open), "bottom");
  }
  crossRail(w, [[stage[0] - 3.6, LOW + 0.4, stage[1] - 3.1], [stage[0] + 3.6, LOW + 0.4, stage[1] - 3.1]], timber, { high: 0.9 });
  // A red carpet leads to the open door.
  w.box([right - bay * 1.5, LOW + 0.02, 0.6], [2.6, 0.03, 9.8], look("rug", [0.68, 0.14, 0.08], open), "bottom");
  // Sacks in heaps, stalls, vases, crates with fruit.
  const sack = look("cloth", [0.56, 0.44, 0.34], open);
  for (const [x, z, turn, layers] of [[-142.8, -8.4, 0.1, 4], [-140.6, -8.7, -0.1, 3], [-129.2, -6.2, 1.5, 4], [-129, -3.8, 1.6, 3]]) {
    for (let layer = 0; layer < layers; layer += 1) {
      const swing = turn + 0.2 * (chanceAt(layer, Math.round(-x), 771) - 0.5);
      w.within([x, LOW + 0.18 + layer * 0.33, z], [Math.cos(swing), 0, Math.sin(swing)], [0, 1, 0], [-Math.sin(swing), 0, Math.cos(swing)], () => {
        w.skin([-0.95, -0.8, 0, 0.8, 0.95].map((aside) => {
          const size = 1 - 0.7 * (Math.abs(aside) / 0.95) ** 6;
          return [[-0.42, -0.1], [-0.42, 0.1], [0, 0.2], [0.42, 0.1], [0.42, -0.1], [0, -0.18]].map(([side, up]) => {
            return [aside, up * size, side * size];
          });
        }), sack, { isRound: true, sharp: 0.1 });
      });
    }
  }
  for (const [x, z, seed] of [[-131.4, -7.4, 1], [-137, -7.8, 2], [-146, -8.6, 3], [-134.6, 5, 4]]) {
    w.turned([x, LOW, z], [0, 1, 0], [[0, 0.16], [0.1, 0.2], [0.4, 0.34], [0.62, 0.28], [0.76, 0.13], [0.9, 0.2], [0.91, 0.02]], [8, 12, 18][w.detail], look("mosaic", [0.62, 0.2, 0.14], open));
    if (seed > 1) {
      continue;
    }
    pot(w, [x + 0.8, LOW, z + 0.6], 0.34, 780, { open });
  }
  table(w, [-131.4, LOW, 2.4], [1.1, 0.8, 3.4], timber);
  for (let index = 0; index < 5; index += 1) {
    crate(w, [-131.4, LOW + 0.8, 1.1 + index * 0.66], [0.8, 0.26, 0.56], [look("steel", [0.5, 0.12, 0.08], open), PAINTS.wood(open)][index % 2], 0);
  }
  barrel(w, [-146, LOW, -6.4], 0.4, 1.1, PAINTS.steel(open));
  crate(w, [-145.6, LOW, 5], [1.6, 1, 1], PAINTS.wood(open), 0.1);
  for (let index = 0; index < 9; index += 1) {
    const at = [left + 2 + index * 2.1, beamTop - 0.6 - 0.5 * chanceAt(index, 1, 791), -6 + 10 * chanceAt(index, 2, 791)];
    shine.push(longLantern(w, at, [[1, 0.2, 0.14], [1, 0.6, 0.24], [1, 0.3, 0.2]][index % 3], [0.22, 0.6 + 0.3 * chanceAt(index, 3, 791)], 0.4));
  }
  pans(w, [right - 0.2, beamTop - 0.4, -1], [-1, 0], 4, 792, open);
  sign(w, [[left + 0.06, LOW + 1.2, 6 - 1.4], [left + 0.06, LOW + 1.2, 6 - 3], [left + 0.06, LOW + 4, 6 - 3], [left + 0.06, LOW + 4, 6 - 1.4]], "star", [0.6, 0.12, 0.12], open);
  shine.push(wallLamp(w, east, [5.2, LOW + 3], [1, 0.6, 0.3], { long: 0.5, open: 0.6 }));
  return shine;
}

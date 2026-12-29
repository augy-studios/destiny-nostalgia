// Explore: the west of the Bazaar in the Tower of Destiny 2: the gatehouse with its rings
// of blue star tiles at the end of the street, the dark room in it, and the lower houses
// between it and the City.
import { GARDEN, GATE, LEVELS, MONARCHY, YARD } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, airBox, archBand, archWall, crate, crossRail, fern, girder, ivy, lights, look, lump, patch, pipes, plane, sail, sign, slab, stairs, table } from "./tower-two-parts.js";
import { shrub } from "./tower-two-tree.js";
import { HUES, buttress, clothLine, flowers, gateArch, lupins, pans, spiralBush } from "./tower-two-bazaar-parts.js";

const STREET = LEVELS.bazaar;
const LOW = LEVELS.ikora;
export const GATE_ROOF = 8.2;
const SOUTH = -13.4;
const GATE_SOUTH = MONARCHY.back;
const NORTH = -27;
const SHAPE = { half: GATE.half, spring: GATE.spring };

// A long narrow flag on a pole over a roof, that blows to the side.
function pennant(w, [x, y, z], seed, colour = [0.24, 0.06, 0.1]) {
  w.bar([x, y - 1, z], [x, y + 1.6, z], 0.07, 0.07, PAINTS.black());
  const rows = [[], []];
  for (let index = 0; index <= 7; index += 1) {
    const share = index / 7;
    const wave = 0.26 * Math.sin(share * 7 + seed) * share;
    rows[0].push([x + 0.3 * share, y + 1.5 + wave, z + share * 3.4]);
    rows[1].push([x + 0.3 * share, y + 1.5 + wave - 0.5 * (1 - share * 0.8), z + share * 3.4]);
  }
  w.skin(rows, look("cloth", colour), { sharp: 0.2 });
}

// An arch window of brick with a dark lattice, on a plane.
export function brickWindow(w, on, at, half, foot, open = 1) {
  const spring = foot + half * 1.3;
  const brick = look("brick", [0.62, 0.44, 0.32], open);
  archBand(w, on, { at, spring }, half, half + 0.5, 0.14, brick, 0.14);
  for (const side of [-1, 1]) {
    lump(w, on, [Math.min(at + side * half, at + side * (half + 0.5)), Math.max(at + side * half, at + side * (half + 0.5)), foot - 0.3, spring], 0, 0.14, brick);
  }
  const wood = look("lattice", [0.24, 0.13, 0.09], open);
  patch(w, on, [at - half, at + half, foot, spring], wood, 0.05);
  for (let index = 0; index < 8; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const turn = Math.PI - (Math.PI * step) / 8;
      return [at + Math.cos(turn) * half, spring + Math.sin(turn) * half];
    });
    w.quad(on(one[0], spring, 0.05), on(two[0], spring, 0.05), on(...two, 0.05), on(...one, 0.05), wood);
  }
  lump(w, on, [at - half - 0.7, at + half + 0.7, foot - 0.5, foot - 0.3], 0, 0.34, HUES.kerb(open));
}

// The side of the gatehouse on the street, and the higher house with its arbour beside it.
export function buildGateEast(w) {
  const shine = [];
  const on = plane([GATE.right, 0, SOUTH], [0, -1]);
  const wide = SOUTH - NORTH;
  const at = SOUTH - GATE.middle;
  gateArch(w, on, [0, wide, STREET, GATE_ROOF], { ...SHAPE, at }, STREET, look("lime", [0.88, 0.76, 0.66]), { deep: GATE.thick });
  // Thick ivy over the upper edge with white flowers, and dark bushes on the roof.
  lump(w, on, [0, wide, GATE_ROOF - 0.5, GATE_ROOF], 0, 0.7, HUES.wall());
  ivy(w, on(wide, GATE_ROOF + 0.3, 0.74), on(0, GATE_ROOF + 0.3, 0.74), 3.3, [1, 0, 0], HUES.ivy(), 501, 1.6);
  ivy(w, on(wide, GATE_ROOF + 0.4, 0.5), on(0, GATE_ROOF + 0.4, 0.5), 2.2, [1, 0, 0], HUES.ivy(), 507, 1.2);
  for (let index = 0; index < [8, 14, 24][w.detail]; index += 1) {
    const u = wide * chanceAt(index, 5, 501);
    fern(w, on(u, GATE_ROOF + 0.1, 0.1 - chanceAt(index, 6, 501)), 1.2, HUES.ivy(), 520 + index);
  }
  flowers(w, on(wide / 2, GATE_ROOF + 0.3, 0.6), [0.9, wide - 1], 8, [0.72, 0.74, 0.64]);
  // Great leaning buttresses on both sides, the southern one in three folds.
  buttress(w, on, [0.1, 0.9, STREET, GATE_ROOF - 0.5], 2.1, 0.72, HUES.white());
  buttress(w, on, [1.1, 1.5, STREET, GATE_ROOF - 0.5], 1.7, 0.72, HUES.white());
  buttress(w, on, [wide - 0.9, wide - 0.1, STREET, GATE_ROOF - 0.5], 1.9, 0.72, HUES.white());
  // Bushes cut into spirals stand on both sides of the arch.
  for (const side of [-1, 1]) {
    spiralBush(w, on(at + side * 4.3, STREET, 1.5), 2.7, 30 + side);
  }
  airBox(w, on, [1.9, 4.9]);
  w.bar(on(1.9, 4.4, 0.1), on(1.9, STREET + 1.1, 0.5), 0.04, 0.04, PAINTS.black());
  for (const [from, to] of [[[2, 5.5], [6, 5.1]], [[6, 5.1], [11, 5.6]]]) {
    w.bar(on(...from, 0.2), on(...to, 0.2), 0.05, 0.05, PAINTS.black());
  }
  // The house between the arch and the City is higher: brick windows over an arbour of
  // steel with ivy and small lamps.
  const house = plane([GATE.right, 0, GATE_SOUTH], [0, -1]);
  const long = SOUTH - GATE_SOUTH;
  const high = GATE_ROOF + 0.6;
  patch(w, house, [0, long, STREET, high], look("lime", [0.56, 0.47, 0.4]));
  lump(w, house, [0, long, 3.1, 3.5], 0, 0.44, HUES.kerb());
  lump(w, house, [0, long, high - 0.5, high], 0, 0.44, HUES.kerb());
  for (const u of [1.4, 4]) {
    brickWindow(w, house, u, 0.7, 4.6);
    brickWindow(w, house, u, 0.8, STREET + 1.3, 0.6);
  }
  crossRail(w, [house(0, high, 0.3), house(long, high, 0.3)], PAINTS.black(), { high: 0.9 });
  ivy(w, house(long, high - 0.1, 0.5), house(0, high - 0.1, 0.5), 1.7, [1, 0, 0], HUES.ivy(), 511, 1.2);
  for (const u of [0.1, 2.7, long - 0.1]) {
    girder(w, house(u, 1.5, 0), house(u, 0.8, 3.4), 0.26, PAINTS.dark());
    w.bar(house(u, 2.6, 0), house(u, 0.95, 3), 0.06, 0.06, PAINTS.dark());
  }
  girder(w, house(0, 0.8, 3.4), house(long, 0.8, 3.4), 0.26, PAINTS.dark());
  for (const far of [0.9, 1.9, 2.8]) {
    w.bar(house(0, 1.6 - far * 0.21, far), house(long, 1.6 - far * 0.21, far), 0.08, 0.08, PAINTS.dark());
  }
  for (const far of [0.4, 2.2, 3.5]) {
    ivy(w, house(long, 1.6 - far * 0.21, far), house(0, 1.6 - far * 0.21, far), 1.7, [0, 0, 0], HUES.ivy(), 530 + Math.round(far * 4), 1.1);
  }
  shine.push(...lights(w, house(0.2, 0.6, 3.5), house(long, 0.6, 3.5), 0.24, [1, 0.94, 0.8], { size: 0.3, each: 0.8 }));
  shine.push(...lights(w, house(0.2, 1, 1.4), house(long, 0.8, 2), 0.3, [1, 0.94, 0.8], { size: 0.3, each: 0.9 }));
  crate(w, house(1.5, STREET, 1), [1, 0.9, 2.2], look("steel", [0.3, 0.36, 0.28]), 0);
  crate(w, house(3.8, STREET, 0.9), [1, 0.6, 1.4], PAINTS.wood(), 0.1);
  // Its roof, and flags over it.
  slab(w, GATE.left, GATE.right + 0.6, NORTH, SOUTH, GATE_ROOF - 0.02, PAINTS.shade());
  slab(w, GATE.left, GATE.right + 0.4, SOUTH, GATE_SOUTH, high - 0.02, PAINTS.shade());
  patch(w, plane([GATE.left, 0, GATE_SOUTH], [1, 0]), [0, GATE.right - GATE.left, STREET, high], look("lime", [0.56, 0.47, 0.4]));
  patch(w, plane([GATE.right, 0, SOUTH], [-1, 0]), [0, GATE.right - GATE.left, GATE_ROOF - 0.1, high], HUES.wall());
  patch(w, plane([GATE.right, 0, NORTH], [-1, 0]), [0, GATE.right - GATE.left, 1.42, GATE_ROOF], HUES.wall());
  for (const [z, seed] of [[-9.4, 1], [-12.6, 3], [-17.4, 5], [-24, 2]]) {
    let level = GATE_ROOF;
    if (z > SOUTH) {
      level = high;
    }
    pennant(w, [GATE.right - 0.6, level + 0.8, z], seed);
  }
  shrub(w, [-124, GATE_ROOF, -22], 2.4, 541);
  shrub(w, [-122.6, high, -10.4], 2.2, 542);
  return shine;
}

// The low houses along the garden, whose roof is a terrace over the City.
export function buildLowHouses(w) {
  const { front } = MONARCHY;
  const [left, right, back, roof] = [MONARCHY.right, GARDEN.left, GATE_SOUTH, 0.6];
  const paint = look("lime", [0.62, 0.42, 0.3]);
  const east = plane([right, 0, front], [0, -1]);
  const long = front - back;
  patch(w, east, [0, long, STREET - 2, roof], paint);
  lump(w, east, [0, long, roof - 0.5, roof + 0.16], 0, 0.36, HUES.clay());
  lump(w, east, [0, long, STREET - 1, STREET + 0.4], 0, 0.2, HUES.kerb());
  for (let index = 0; index < 5; index += 1) {
    brickWindow(w, east, 1.6 + index * 2.7, 0.72, STREET + 1.2);
  }
  patch(w, plane([left, 0, front], [1, 0]), [0, right - left, LEVELS.wall, roof], paint);
  slab(w, left, right, back, front, roof, look("paving", [0.6, 0.55, 0.48]));
  crossRail(w, [[right - 0.2, roof, back], [right - 0.2, roof, front - 0.2], [left + 0.2, roof, front - 0.2]], PAINTS.black());
  for (const [x, z, tall, seed] of [[right - 1, 3.4, 2, 1], [right - 1.2, -3, 2.6, 2], [left + 2, 4.6, 1.8, 3]]) {
    shrub(w, [x, roof, z], tall, seed + 560, { hasTub: true });
  }
  table(w, [-124, roof, 1.4], [2, 0.75, 1], PAINTS.wood());
  crate(w, [-125.8, roof, -5], [1.6, 0.9, 1], PAINTS.wood(), 0.2);
  return [];
}

// The dark room in the gatehouse: little tiles to the height of one's chest, copper pans
// and red strips of cloth from the beams, and a side room with teal light.
export function buildGateRoom(w) {
  const shine = [];
  const { left, right, back, front, thick, top, middle } = GATE;
  const open = 0.42;
  const [west, east] = [left + thick, right - thick];
  const wall = look("lime", [0.48, 0.38, 0.33], open);
  slab(w, left - 0.4, right + 0.4, back, front, STREET + 0.004, look("gatefloor", [0.3, 0.36, 0.36], 0.8));
  for (const x of [left - 0.4, right + 0.4]) {
    w.box([x, STREET - 0.02, middle], [0.7, 0.1, GATE.half * 2 + 0.4], HUES.clay(), "bottom");
  }
  const wide = front - back;
  const deep = east - west;
  const inner = [plane([west, 0, front], [0, -1]), plane([east, 0, back], [0, 1])];
  const dado = STREET + 2.2;
  inner.forEach((on, index) => {
    let at = front - middle;
    if (index === 1) {
      at = middle - back;
    }
    archWall(w, on, [0, wide, STREET, top], { ...SHAPE, at }, wall, { deep: 0 });
    archBand(w, on, { ...SHAPE, at }, GATE.half, GATE.half + 0.36, 0.12, HUES.clay(open), 0.12);
    archBand(w, on, { ...SHAPE, at }, GATE.half + 0.36, GATE.half + 0.64, 0.16, HUES.carved(open), 0.16);
    for (const [from, to] of [[0, at - GATE.half - 0.5], [at + GATE.half + 0.5, wide]]) {
      patch(w, on, [from, to, STREET, dado + 0.05], HUES.steps(open), 0.05);
      lump(w, on, [from, to, dado, dado + 0.16], 0, 0.2, HUES.clay(open));
      lump(w, on, [from, to, STREET, STREET + 0.2], 0, 0.14, HUES.clay(open));
    }
    for (const side of [-1, 1]) {
      const u = at + side * (GATE.half + 0.25);
      w.turned(on(u, STREET, 0.2), [0, 1, 0], [[0, 0.26], [0.3, 0.26], [0.34, 0.18], [2.3, 0.17], [2.4, 0.28], [2.6, 0.28]], [7, 10, 14][w.detail], HUES.clay(open));
      pans(w, on(at + side * 3.9, top - 0.3, 0.24), [on(0, 0, 1)[0] - on(0, 0, 0)[0], 0], 4, 7 + index + side, open);
    }
  });
  // The south wall is whole; the north one opens into the small side room.
  const south = plane([east, 0, front], [-1, 0]);
  patch(w, south, [0, deep, STREET, top], wall);
  patch(w, south, [0, deep, STREET, dado], HUES.steps(open), 0.05);
  lump(w, south, [0, deep, dado, dado + 0.16], 0, 0.2, HUES.clay(open));
  const north = plane([west, 0, back], [1, 0]);
  const side = { at: deep / 2, half: 1.7, spring: STREET + 2 };
  archWall(w, north, [0, deep, STREET, top], side, wall, { deep: 0.6, side: HUES.clay(open) });
  archBand(w, north, side, 1.7, 2.2, 0.18, HUES.carved(open), 0.18);
  for (const [from, to] of [[0, side.at - 1.7], [side.at + 1.7, deep]]) {
    patch(w, north, [from, to, STREET, dado - 0.2], HUES.steps(open), 0.05);
  }
  const far = back - 4.6;
  const teal = look("lime", [0.26, 0.34, 0.33], 0.12);
  slab(w, west, east, far, back, STREET, look("gatefloor", [0.3, 0.36, 0.36], 0.12));
  slab(w, west, east, far, back, 1.4, PAINTS.shade(0.1));
  patch(w, plane([west, 0, far], [1, 0]), [0, deep, STREET, 1.4], teal);
  patch(w, plane([west, 0, back], [0, -1]), [0, back - far, STREET, 1.4], teal);
  patch(w, plane([east, 0, far], [0, 1]), [0, back - far, STREET, 1.4], teal);
  patch(w, plane([west, 0, far], [1, 0]), [1, 3.4, STREET, STREET + 2.2], HUES.steps(0.14), 0.05);
  crossRail(w, [north(side.at - 1.7, STREET, -0.4), north(side.at + 1.7, STREET, -0.4)], PAINTS.black(0.3));
  crate(w, [-122.4, STREET, far + 1], [1.6, 1.2, 1.2], PAINTS.dark(0.2), 0.1);
  crate(w, [-125.8, STREET, far + 0.8], [1.2, 1.9, 1], PAINTS.wood(0.2), 0);
  shine.push([-122.6, STREET + 1.5, far + 1.4, 1.8, 0.5, 0.7, 1, 0.8]);
  // Beams, cloth strips, pots of brass, a red rug and a long low chest.
  slab(w, west, east, back, front, top, PAINTS.shade(0.16));
  for (let index = 0; index < 5; index += 1) {
    const z = back + 1.4 + (index * (wide - 2.8)) / 4;
    w.box([middleOf(west, east), top - 0.24, z], [deep, 0.34, 0.3], HUES.timber(0.3), "top");
    clothLine(w, [west + 0.3, top - 0.46, z], [east - 0.3, top - 0.46, z], 0.1, 60 + index, { each: 0.5, long: 1.2, open, tints: [[0.6, 0.06, 0.05], [0.44, 0.05, 0.05], [0.24, 0.05, 0.06]] });
  }
  shine.push(...lights(w, [west + 0.2, top - 0.5, middle - 1], [east - 0.2, top - 0.5, middle + 1.2], 0.2, [1, 0.74, 0.4], { size: 0.5 }));
  for (const [x, z, seed] of [[west + 0.7, front - 0.9, 1], [east - 0.7, back + 1, 2], [west + 0.8, back + 1.2, 3], [east - 0.8, front - 1, 4]]) {
    const size = 0.8 + 0.4 * chanceAt(seed, 1, 570);
    w.turned([x, STREET, z], [0, 1, 0], [[0, 0.24], [0.06, 0.28], [0.12, 0.12], [0.4, 0.44], [0.7, 0.36], [0.86, 0.14], [1.1, 0.2], [1.12, 0.02]].map(([y, radius]) => {
      return [y * size, radius * size];
    }), [9, 13, 20][w.detail], look("brass", [0.42, 0.33, 0.22], open));
  }
  crate(w, [-124.2, STREET, front - 0.8], [2.8, 0.7, 0.9], HUES.timber(open), 0);
  w.box([-123.6, STREET + 0.02, front - 2.4], [3, 0.03, 2], look("rug", [0.62, 0.1, 0.08], open), "bottom");
  w.box([-126, STREET + 0.02, back + 2.4], [1.8, 0.03, 2.4], look("rug", [0.62, 0.1, 0.08], open), "bottom");
  return shine;
}

// Halfway between two numbers.
function middleOf(one, two) {
  return (one + two) / 2;
}

// The side of the gatehouse on the second yard, with the broad worn steps, a planter with
// lupins on both sides of them, and the tower house with its balcony in the south.
export function buildGateWest(w) {
  const shine = [];
  const on = plane([GATE.left, 0, YARD.back], [0, 1]);
  const at = GATE.middle - YARD.back;
  gateArch(w, on, [0, SOUTH - YARD.back, LOW, GATE_ROOF], { ...SHAPE, at }, STREET, HUES.wall(), { deep: GATE.thick });
  lump(w, on, [0, SOUTH - YARD.back, GATE_ROOF - 0.5, GATE_ROOF], 0, 0.7, HUES.wall());
  ivy(w, on(SOUTH - YARD.back, GATE_ROOF + 0.3, 0.74), on(0, GATE_ROOF + 0.3, 0.74), 2.6, [-1, 0, 0], HUES.ivy(), 601, 1.6);
  ivy(w, on(SOUTH - YARD.back, GATE_ROOF + 0.4, 0.5), on(0, GATE_ROOF + 0.4, 0.5), 1.7, [-1, 0, 0], HUES.ivy(), 607, 1.2);
  for (let index = 0; index < [6, 12, 20][w.detail]; index += 1) {
    fern(w, on((SOUTH - YARD.back) * chanceAt(index, 5, 601), GATE_ROOF + 0.1, 0), 1.2, HUES.ivy(), 620 + index);
  }
  // The steps, with a slanted stone on both sides.
  const [back, front] = YARD.stairs;
  const stone = look("lime", [0.72, 0.56, 0.42]);
  stairs(w, [YARD.steps, LOW, GATE.middle], [GATE.left - 0.4, STREET, GATE.middle], front - back, 9, stone, PAINTS.cast(), LOW);
  for (const z of [back - 0.24, front + 0.24]) {
    w.bar([YARD.steps - 0.3, LOW + 0.1, z], [GATE.left, STREET + 0.12, z], 0.5, 0.36, stone, { hasEnds: true });
    w.quad([YARD.steps, LOW, z], [GATE.left, LOW, z], [GATE.left, STREET, z], [YARD.steps, LOW, z], PAINTS.cast());
  }
  // Planters with a pale edge fill the corners, thick with leaves, under walls of ivy.
  for (const [from, to, edge, seed] of [[YARD.back, back - 0.5, 1, 1], [front + 0.5, GATE_SOUTH - 2.6, -1, 2]]) {
    const middle = (from + to) / 2;
    const [near, far] = [YARD.steps - 1.4, GATE.left];
    let [one, two] = [from, to];
    if (edge > 0) {
      one = from + 1.6;
    } else {
      two = to - 1;
    }
    w.quad([near, LOW, to], [near, LOW, from], [near, LOW + 0.8, from], [near, LOW + 0.8, to], HUES.pavement());
    for (const z of [from, to]) {
      w.bar([near, LOW + 0.4, z], [far, LOW + 0.4, z], 0.3, 0.8, HUES.pavement(), { hasEnds: true });
    }
    w.bar([near, LOW + 0.84, from], [near, LOW + 0.84, to], 0.36, 0.1, HUES.kerb(), { hasEnds: true });
    slab(w, near, far, from, to, LOW + 0.72, look("lawn", [0.2, 0.24, 0.12]));
    for (let index = 0; index < [8, 14, 26][w.detail]; index += 1) {
      const place = [near + 0.4 + (far - near - 0.6) * chanceAt(index, seed, 631), LOW + 0.74, one + (two - one) * chanceAt(index, seed, 632)];
      fern(w, place, 0.9 + 0.7 * chanceAt(index, seed, 633), HUES.ivy(), 640 + index + seed * 40);
    }
    lupins(w, [near + 2, LOW + 0.8, middle], [3, to - from - 1.2], 630 + seed);
    ivy(w, [far - 0.3, STREET + 3, to], [far - 0.3, STREET + 3, from], 4, [-1, 0, 0], HUES.ivy(), 650 + seed, 1);

    for (const [aside, reach] of [[0, 1.6], [1.4, 1.2]]) {
      let place = from + aside;
      if (edge < 0) {
        place = SOUTH - reach - aside;
      }
      ivy(w, [far - 0.24, GATE_ROOF - 0.8, place + reach], [far - 0.24, GATE_ROOF - 0.8, place], 9 - aside * 2, [-1, 0, 0], HUES.ivy(), 660 + seed, 1);
    }
    // A lamp in the bed shines up at the wall, and a round eye in the edge of it.
    w.box([near + 0.7, LOW + 0.96, middle - edge * 1.4], [0.24, 0.3, 0.36], PAINTS.dark(), "bottom");
    shine.push([near + 0.78, LOW + 1.12, middle - edge * 1.4, 1.1, 1, 0.94, 0.8, 0.6]);
    w.turned([near, LOW + 0.46, middle], [-1, 0, 0], [[0, 0.11], [0.04, 0.1], [0.05, 0.01]], 10, PAINTS.steel());
  }
  // The tower house.
  const house = (u, v, d = 0) => {
    return on(SOUTH - YARD.back + u, v, d);
  };
  const long = GATE_SOUTH - SOUTH;
  const high = 12.4;
  const pale = HUES.white();
  patch(w, house, [0, long, LOW, high], pale);
  // Up to the roof of the house beside it that house has these two walls.
  for (const z of [SOUTH, GATE_SOUTH]) {
    patch(w, plane([GATE.left, 0, z], [1, 0]), [0, 5, GATE_ROOF + 0.6, high], pale);
  }
  patch(w, plane([GATE.left + 5, 0, GATE_SOUTH], [0, -1]), [0, long, 7, high], pale);
  slab(w, GATE.left - 0.4, GATE.left + 5.3, SOUTH - 0.3, GATE_SOUTH + 0.3, high, PAINTS.shade());
  lump(w, house, [0, long, high - 0.7, high], 0, 0.5, HUES.wall());
  ivy(w, house(long, high + 0.2, 0.5), house(0, high + 0.2, 0.5), 3, [-1, 0, 0], HUES.ivy(), 661, 1.3);
  brickWindow(w, house, 3.6, 0.8, 4.2);
  sail(w, [house(3, 5.4, 0.3), house(4.2, 5.4, 0.3), house(4.3, 3, 0.5), house(2.9, 3, 0.5)], 0.02, HUES.batik());
  lump(w, house, [0.2, 2, 4, 4.24], 0, 1.4, HUES.wall());
  buttress(w, house, [0.8, 1.4, 3, 4], 0.1, 1.1, HUES.wall());
  w.railing([house(0.25, 4.24, 0.1), house(0.25, 4.24, 1.3), house(1.95, 4.24, 1.3), house(1.95, 4.24, 0.1)], PAINTS.black(), { high: 0.9, step: 1.2 });
  patch(w, house, [0.6, 1.6, 4.24, 6.3], PAINTS.dark(0.5), 0.06);
  ivy(w, house(2.6, 3.8, 0.3), house(-0.6, 3.8, 0.3), 7.4, [-1, 0, 0], HUES.ivy(), 663, 1.6);
  // The long orange cloth with sunflowers hangs before the ivy.
  const flag = [house(0.3, -2.4, 0.9), house(1.7, -2.4, 0.9), house(1.7, 3.6, 0.7), house(0.3, 3.6, 0.7)];
  sign(w, flag, "sunflower", [0.9, 0.5, 0.14]);
  w.bar(add(flag[3], [0, 0.04, -0.2]), add(flag[2], [0, 0.04, 0.2]), 0.08, 0.08, HUES.timber(), { hasEnds: true });
  for (let index = 0; index < 5; index += 1) {
    const place = house(0.44 + index * 0.28, -2.4, 0.9);
    w.bar(place, add(place, [0, -0.6, 0]), 0.04, 0.03, look("cloth", [0.5, 0.08, 0.06]));
  }
  // A walkway leads from the roof terrace to the tower, on a thick leaning pillar that
  // stands on blue tiles.
  const walk = [GATE.left - 4, GATE.left];
  const [walkBack, walkFront, level] = [GATE_SOUTH - 2.4, GATE_SOUTH, 0.6];
  w.box([middleOf(...walk), level - 0.3, (walkBack + walkFront) / 2], [4, 0.6, walkFront - walkBack], HUES.kerb());
  const beam = plane([walk[0], 0, walkBack], [1, 0]);
  lump(w, (u, v, d = 0) => {
    return beam(4 - u, v, -d);
  }, [0, 4, level - 1.1, level - 0.6], 0, 0.44, HUES.wall());
  const strip = [[walk[1], level - 0.5, walkBack - 0.02], [walk[0], level - 0.5, walkBack - 0.02], [walk[0], level - 0.06, walkBack - 0.02], [walk[1], level - 0.06, walkBack - 0.02]];
  w.quad(...strip, HUES.carved(), [[0, 0], [4, 0], [4, 0.44], [0, 0.44]]);
  crossRail(w, [[walk[1], level, walkBack + 0.12], [walk[0] + 0.1, level, walkBack + 0.12], [walk[0] + 0.1, level, walkFront]], HUES.timber(), { high: 0.95, each: 0.9 });
  const pillar = [walk[0] + 0.7, walkBack + 0.8];
  w.skin([[LOW + 1, 0.72], [level - 0.6, 0.56]].map(([y, half], index) => {
    const lean = index * 0.24;
    return [[-half - 0.2 + lean, -half], [half - 0.2 + lean, -half], [half - 0.2 + lean, half], [-half - 0.2 + lean, half]].map(([x, z]) => {
      return [pillar[0] + x, y, pillar[1] + z];
    });
  }), HUES.white(), { isRound: true, sharp: 0.9 });
  const foot = [pillar[0] - 0.2, LOW, pillar[1]];
  w.box(add(foot, [0, 0.5, 0]), [1.7, 1, 1.7], HUES.wall(), "bottom");
  for (const [across, along] of [[[-1, 0], [0, 1]], [[1, 0], [0, -1]], [[0, -1], [-1, 0]], [[0, 1], [1, 0]]]) {
    const face = plane(add(add(foot, [across[0], 0, across[1]], 0.86), [along[0], 0, along[1]], -0.74), along);
    patch(w, face, [0, 1.48, LOW + 0.2, LOW + 0.82], HUES.stars(), 0.02);
  }
  shine.push(...lights(w, house(0, -0.6, 0.6), [walk[0] + 0.4, -0.7, walkBack + 0.2], 0.2, [1, 0.8, 0.5], { size: 0.4 }));
  pipes(w, [house(long - 0.5, 1, 0.14), house(long - 0.5, high - 1, 0.14)], 2, 0.07, PAINTS.dark(), [0, 0, 0.2]);
  return shine;
}

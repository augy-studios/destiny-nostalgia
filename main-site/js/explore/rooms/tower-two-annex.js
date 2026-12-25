// Explore: the Annex of the Tower of Destiny 2: the square hall behind the round arch
// with the door to Ada-1, the long stairs down, and the big hall with its lit platform
// over a pit, from where the ways lead on (tower-two-works.js).
import { ANNEX, ANNEX_PIT, ARCADE, ARCH, DESCENT, DRIFTER, LANDING, LEVELS, WORKS, annexTop } from "./tower-two-plan.js";
import { carvedArch, foldingGate, shutter, washing } from "./tower-two-works.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, archWall, barrel, ceilingLamp, crate, girder, holed, lantern, look, lump, patch, pipes, plane, rope, sail, sign, signOn, slab, stairs, table, wallLamp } from "./tower-two-parts.js";

const UP = LEVELS.bazaar;
const LOW = LEVELS.annex;
const OPEN = 0.05;
const BROWN = look("concrete", [0.47, 0.42, 0.38], 0.1);
const BLUE = look("concrete", [0.46, 0.43, 0.41], 0.06);

// A yellow railing of tubes, as they stand everywhere in the Annex.
function yellowRail(w, places) {
  w.railing(places, PAINTS.yellow(0.15), { high: 1.1, step: 1.8, bars: 1 });
}

// The square hall behind the arch: pale tiles round a low step, shops with shutters and
// folding gates, washing over it, and the padded door to Ada-1's room.
export function buildLanding(w) {
  const shine = [];
  const { left, right, back, top } = LANDING;
  // The slanted wall with the arch cuts off the corner towards the Bazaar.
  const normal = [-ARCH.way[1], -ARCH.way[0]];
  const edge = [ARCH.at[0] + normal[0] * 1.66, ARCH.at[1] + normal[1] * 1.66];
  const slope = (ARCH.to[1] - ARCH.from[1]) / (ARCH.to[0] - ARCH.from[0]);
  const front = (x) => {
    return Math.min(edge[1] + (x - edge[0]) * slope, LANDING.front);
  };
  const columns = [left, -133.4, -128.6, -127, -122.6, right];
  for (let index = 0; index < columns.length - 1; index += 1) {
    const [one, two] = [columns[index], columns[index + 1]];
    let [far, near] = [front(one), front(two)];
    if (one === -133.4) {
      far = DESCENT.back;
      near = DESCENT.back;
    }
    w.quad([one, UP, far], [two, UP, near], [two, UP, back], [one, UP, back], look("squares", [0.62, 0.52, 0.43], OPEN), [[one, far], [two, near], [two, back], [one, back]]);
    w.quad([one, top, front(one)], [two, top, front(two)], [two, top, back], [one, top, back], look("concrete", [0.3, 0.24, 0.24], OPEN));
  }
  const plaster = look("concrete", [0.62, 0.52, 0.47], OPEN);
  const post = look("stone", [0.62, 0.54, 0.5], OPEN);
  const gateSteel = look("steel", [0.62, 0.54, 0.52], OPEN);
  const north = plane([left, 0, back], [1, 0]);
  const wide = right - left;
  const west = plane([left, 0, front(left)], [0, -1]);
  const deep = front(left) - back;
  const sideDoor = front(left) + 28.4;
  const east = plane([right, 0, back], [0, 1]);
  const east2 = front(right) - back;
  // Two shops in the north, one in the east, each a dark room behind its gate.
  const shops = [[north, wide, [[1.4, 8.6], [10, 17.2]], 2.6], [east, east2, [[2.4, 8.6]], 0.7]];
  for (const [on, long, holes, depth] of shops) {
    holed(w, on, [0, long, UP, top], holes.map(([from, to]) => {
      return [from, to, UP, UP + 3];
    }), plaster, { deep: 0.3, side: post });
    for (const [from, to] of holes) {
      const inside = look("concrete", [0.2, 0.16, 0.17], 0.02);
      w.quad(on(from, UP, -depth), on(to, UP, -depth), on(to, UP + 3, -depth), on(from, UP + 3, -depth), inside);
      w.quad(on(from, UP, -0.3), on(to, UP, -0.3), on(to, UP, -depth), on(from, UP, -depth), look("deck", [0.2, 0.16, 0.16], 0.02));
      w.quad(on(from, UP + 3, -0.3), on(from, UP + 3, -depth), on(to, UP + 3, -depth), on(to, UP + 3, -0.3), inside);
      for (const u of [from, to]) {
        w.quad(on(u, UP, -0.3), on(u, UP, -depth), on(u, UP + 3, -depth), on(u, UP + 3, -0.3), inside);
        lump(w, on, [u - 0.24, u + 0.24, UP, UP + 3.2], 0, 0.2, post);
      }
      for (const v of [0.8, 1.6, 2.3]) {
        lump(w, on, [from + 0.3, to - 0.3, UP + v, UP + v + 0.06], -depth, -depth + 0.5, PAINTS.dark(0.04));
        for (let box = 0; box < 6; box += 1) {
          const u = from + 0.7 + (box * (to - from - 1.4)) / 5;
          const size = 0.14 + 0.16 * chanceAt(box, Math.round(v * 10), 95);
          lump(w, on, [u - size, u + size, UP + v + 0.06, UP + v + 0.06 + size * 1.6], -depth + 0.04, -depth + 0.36, [PAINTS.dark(0.04), PAINTS.wood(0.04), PAINTS.blue(0.04)][box % 3]);
        }
      }
      // Dark boards with an air grille over it.
      lump(w, on, [from, to, UP + 3.3, UP + 4.3], 0, 0.1, look("wood", [0.26, 0.17, 0.16], OPEN));
      for (let slat = 0; slat < 6; slat += 1) {
        lump(w, on, [from + 2.4, from + 4.2, UP + 3.44 + slat * 0.13, UP + 3.5 + slat * 0.13], 0.1, 0.18, gateSteel);
      }
    }
  }
  foldingGate(w, north, [1.7, 8.3, UP, UP + 3], gateSteel);
  foldingGate(w, north, [10.3, 12, UP, UP + 3], gateSteel);
  shutter(w, north, [12, 16.9, UP + 1.9, UP + 2.96], look("container", [0.7, 0.62, 0.58], OPEN));
  foldingGate(w, east, [2.7, 5, UP, UP + 3], gateSteel);
  shutter(w, east, [5, 8.3, UP + 1.2, UP + 2.96], look("container", [0.7, 0.62, 0.58], OPEN));
  // The way to Ada-1: a tall padded door in black steel between two lit panels, in brick.
  holed(w, west, [0, deep, UP, top], [[sideDoor, sideDoor + 3.2, UP, UP + 3.8]], plaster, { deep: 1.2, side: PAINTS.steel(0.1) });
  patch(w, west, [sideDoor - 2.6, sideDoor, UP, top], PAINTS.brick(OPEN), 0.03);
  patch(w, west, [sideDoor + 3.2, sideDoor + 5.4, UP, top], PAINTS.brick(OPEN), 0.03);
  lump(w, west, [sideDoor - 0.34, sideDoor, UP, UP + 4.5], 0, 0.5, PAINTS.black(OPEN));
  lump(w, west, [sideDoor + 3.2, sideDoor + 3.54, UP, UP + 4.5], 0, 0.5, PAINTS.black(OPEN));
  lump(w, west, [sideDoor - 0.34, sideDoor + 3.54, UP + 3.8, UP + 4.9], 0, 0.56, PAINTS.black(OPEN));
  const padded = look("quilt", [0.36, 0.36, 0.38], OPEN);
  lump(w, west, [sideDoor + 1.62, sideDoor + 3.16, UP + 0.05, UP + 3.76], -0.5, -0.3, padded);
  w.quad(west(sideDoor + 0.04, UP + 0.05, -0.3), west(sideDoor + 0.04, UP + 0.05, -1.7), west(sideDoor + 0.04, UP + 3.76, -1.7), west(sideDoor + 0.04, UP + 3.76, -0.3), padded, [[0, 0], [1.5, 0], [1.5, 3.7], [0, 3.7]]);
  for (const u of [sideDoor - 1.7, sideDoor + 3.9]) {
    lump(w, west, [u - 0.1, u + 1.2, UP + 0.1, UP + 4.7], 0, 0.34, PAINTS.dark(OPEN));
    lump(w, west, [u, u + 1.1, UP + 0.2, UP + 4.6], 0.34, 0.4, look("lamp", [1, 0.9, 0.82], 0.36));
    for (const side of [u + 0.16, u + 0.94]) {
      lump(w, west, [side - 0.015, side + 0.015, UP + 0.4, UP + 4.4], 0.4, 0.415, PAINTS.dark(0.5));
    }
    shine.push([...west(u + 0.55, UP + 2.4, 0.8), 5, 1, 0.84, 0.76, 0.34]);
  }
  shine.push(ceilingLamp(w, west(sideDoor + 1.6, UP + 3.78, -0.6), [0.3, 0.9], [0.86, 0.92, 1]));
  // The back of the slanted wall, over and beside the arch.
  const inner = plane([left, 0, front(left)], [1, slope]);
  const length = Math.hypot(right - left, front(right) - front(left));
  const middle = Math.hypot(edge[0] - left, edge[1] - front(left));
  const start = Math.hypot(DESCENT.right - left, front(DESCENT.right) - front(left));
  const flipped = (u, v, d = 0) => {
    return inner(u, v, -d);
  };
  // Over the stairs it goes on, and a post stands at its edge.
  patch(w, inner, [0, start, UP + 2.7, top], plaster);
  girder(w, inner(start, UP - 0.4), inner(start, top), 0.5, PAINTS.dark(0.2), [1, 0, 0]);
  archWall(w, flipped, [start, length, UP, top], { at: middle, half: ARCH.radius, spring: UP + 1.85, below: 0.55 }, plaster, { deep: 0 });
  // The low step in the middle: a dark edge, pale tiles, and a square of old patterns.
  const step = [-122.8, -30.4];
  for (const [index, [half, paint]] of [[3.5, look("stone", [0.3, 0.24, 0.24], OPEN)], [3.1, look("squares", [0.62, 0.53, 0.46], OPEN)], [2.4, look("stone", [0.3, 0.24, 0.24], OPEN)], [2.1, look("diamonds", [0.46, 0.38, 0.33], OPEN)]].entries()) {
    const high = 0.13 * (index + 1);
    w.box([step[0], UP + high - 0.065, step[1]], [half * 2, 0.13, half * 2], paint, "bottom");
  }
  // Steel over it: beams, a bent duct, pipes, a skylight with cold lamps in its frame.
  for (const x of [-134, -127.4, -118.4]) {
    girder(w, [x, top - 0.3, front(x)], [x, top - 0.3, back], 0.5, PAINTS.dark(OPEN));
  }
  signOn(w, north, [17.8, 19.6, UP + 1.5, UP + 3.3], 0.04, "number", [0.6, 0.52, 0.47], OPEN);
  pipes(w, [north(0.2, top - 0.5, 0.4), north(wide - 0.2, top - 0.5, 0.4)], 2, 0.13, PAINTS.steel(OPEN), [0, 1, 0]);
  pipes(w, [west(1, UP, 0.3), west(1, top, 0.3)], 2, 0.1, PAINTS.steel(OPEN), [0, 0, 1]);
  w.pipe([[right - 0.8, UP, -34.6], [right - 0.8, top - 1.2, -34.6], [right - 1.8, top - 0.7, -34.6], [-124, top - 0.7, -34.6]], 0.34, look("steel", [0.5, 0.42, 0.42], OPEN), [6, 9, 14][w.detail]);
  for (const x of [-124.4, -121.2]) {
    w.box([x, top - 0.04, -30.4], [2.8, 0.05, 4.4], look("lamp", [1, 0.8, 0.88], 0.34), "top");
    w.box([x, top - 0.12, -28.1], [2.8, 0.12, 0.16], look("lamp", [0.86, 0.9, 1], 1));
  }
  shine.push([-122.8, top - 0.6, -30.4, 9, 1, 0.66, 0.76, 0.3], [-122.8, top - 2.6, -30.4, 12, 0.9, 0.5, 0.58, 0.14]);
  washing(w, [left + 0.2, top - 0.6, -36], [right - 0.2, top - 0.8, -33.2], 0.5, 1, OPEN);
  washing(w, [left + 0.2, top - 0.7, -33.4], [right - 0.2, top - 0.6, -35.8], 0.6, 2, OPEN);
  washing(w, [left + 0.2, top - 0.6, -26], [-120, top - 0.7, -27.4], 0.5, 3, OPEN);
  washing(w, [-127.6, top - 0.6, -36.8], [-126.6, top - 0.7, -23.8], 0.6, 4, OPEN);
  // Boxes, a sack to sit on, and a rug.
  crate(w, [-117.2, UP, back + 1.1], [1.4, 0.9, 1.2], PAINTS.wood(OPEN), 0.2);
  crate(w, [-134.8, UP, -35.6], [1.4, 1, 1.4], PAINTS.dark(OPEN), 0);
  slab(w, -133.6, -131, -35.4, -33.4, UP + 0.02, look("rug", [0.12, 0.13, 0.2], OPEN));
  w.box([-132.2, UP + 0.16, -34.8], [1.1, 0.3, 0.8], look("cloth", [0.18, 0.2, 0.32], OPEN), "bottom");
  shine.push(lantern(w, [right - 0.7, UP + 3, -25.6], [1, 0.42, 0.24]));
  yellowRail(w, [[DESCENT.left, UP, DESCENT.back], [DESCENT.left, UP, front(DESCENT.left) - 3.4]]);
  yellowRail(w, [[DESCENT.right, UP, DESCENT.back], [DESCENT.right, UP, DESCENT.back - 2.6]]);
  shine.push(ceilingLamp(w, [-123.4, top - 0.1, -30], [2.4, 0.3], [1, 0.72, 0.46]));
  shine.push(ceilingLamp(w, [-131, top - 0.1, -25], [2.4, 0.3], [1, 0.72, 0.46]));
  shine.push([left + 0.4, UP + 2, -30, 6, 0.8, 0.76, 1, 0.5]);
  rope(w, [left + 0.2, top - 0.4, -34], [right - 1, top - 0.8, -31], 0.9, PAINTS.black(0.2), { thick: 0.04 });
  rope(w, [left + 0.2, top - 0.5, -26], [-122, top - 0.4, back + 0.2], 1.1, PAINTS.black(0.2), { thick: 0.04 });
  // The long stairs down, in a passage that slopes with them.
  const run = DESCENT.front - DESCENT.back;
  const rows = [];
  for (const share of [0, 1]) {
    const z = DESCENT.back + run * share;
    const y = UP + (LOW - UP) * share;
    rows.push([[DESCENT.left, y - 0.2, z], [DESCENT.left, y + 3.4, z], [DESCENT.left + 0.8, y + 4, z], [DESCENT.right - 0.8, y + 4, z], [DESCENT.right, y + 3.4, z], [DESCENT.right, y - 0.2, z]]);
  }
  w.skin(rows, look("concrete", [0.36, 0.28, 0.25], 0.08), { sharp: 0.9 });
  const across = (DESCENT.left + DESCENT.right) / 2;
  const rest = 2.2;
  const half = DESCENT.back + run / 2;
  const mid = (UP + LOW) / 2;
  const wideStep = DESCENT.right - DESCENT.left;
  stairs(w, [across, UP, DESCENT.back], [across, mid, half - rest / 2], wideStep, 34, PAINTS.grate(0.1));
  slab(w, DESCENT.left, DESCENT.right, half - rest / 2, half + rest / 2, mid, PAINTS.grate(0.1));
  stairs(w, [across, mid, half + rest / 2], [across, LOW, DESCENT.front], wideStep, 34, PAINTS.grate(0.1));
  for (const side of [DESCENT.left + 0.3, DESCENT.right - 0.3]) {
    w.pipe([[side, UP + 1, DESCENT.back], [side, mid + 1, half - rest / 2], [side, mid + 1, half + rest / 2], [side, LOW + 1, DESCENT.front]], 0.05, PAINTS.yellow(0.15), 6);
  }
  for (let index = 0; index < 5; index += 1) {
    const share = (index + 0.5) / 5;
    const z = DESCENT.back + run * share;
    const y = UP + (LOW - UP) * share + 3.86;
    w.box([across, y, z], [1.6, 0.1, 0.24], look("lamp", [1, 0.74, 0.5], 0.85));
    shine.push([across, y - 0.2, z, 2.2, 1, 0.74, 0.5, 0.5]);
  }
  // The end wall over the way out into the hall belongs to the hall itself.
  return shine;
}

// The hall: a deep square pit in dark blue concrete, a platform that reaches out over it
// in yellow light, metal stairs, and an arcade of brick in the north.
export function buildAnnexHall(w) {
  const shine = [];
  const { left, right, back, front } = ANNEX;
  const pit = ANNEX_PIT;
  const deep = LEVELS.annexPit;
  const wide = right - left;
  const long = front - back;
  const [high, low] = [annexTop(back), annexTop(front)];
  const deck = look("deck", [0.32, 0.3, 0.32], 0.05);
  // Floors round the pit, and the pit itself.
  slab(w, left, pit.left, back, front, LOW, deck);
  slab(w, pit.right, right, back, front, LOW, deck);
  slab(w, pit.left, pit.right, back, pit.back, LOW, look("concrete", [0.42, 0.32, 0.25], 0.05));
  slab(w, pit.left, pit.right, pit.back, front, deep, look("concrete", [0.26, 0.25, 0.27], 0.02));
  for (const on of [plane([pit.left, 0, front], [0, -1]), plane([pit.right, 0, pit.back], [0, 1])]) {
    patch(w, on, [0, front - pit.back, deep, LOW], BLUE);
    lump(w, on, [0, front - pit.back, LOW - 0.5, LOW], 0, 0.3, PAINTS.dark(0.1));
  }
  const pitNorth = plane([pit.left, 0, pit.back], [1, 0]);
  patch(w, pitNorth, [0, pit.right - pit.left, deep, LOW], BLUE);
  lump(w, pitNorth, [0, pit.right - pit.left, LOW - 0.7, LOW], 0, 0.4, PAINTS.dark(0.1));
  // The walls. In the south a long window looks out over the City.
  const south = plane([right, 0, front], [-1, 0]);
  holed(w, south, [0, wide, LOW, low], [[4, 15, LOW + 1.2, LOW + 5]], BLUE, { deep: 1, side: PAINTS.dark(0.6) });
  patch(w, south, [right - pit.right, right - pit.left, deep, LOW], BLUE);
  for (const u of [7.6, 11.4]) {
    lump(w, south, [u - 0.14, u + 0.14, LOW + 1.2, LOW + 5], -0.8, -0.5, PAINTS.black(0.6));
  }
  const west = plane([left, 0, front], [0, -1]);
  // The west wall has the carved arch to the arcade, the east wall a door to the works.
  const eaves = LOW + 6.2;
  const arch = { at: front - ARCADE.middle, spring: LOW + ARCADE.spring };
  archWall(w, west, [0, long, LOW, eaves], { ...arch, half: ARCADE.radius }, BLUE, { deep: left - ARCADE.right, side: PAINTS.brick(0.05) });
  w.quad(west(0, eaves), west(long, eaves), west(long, high), west(0, low), BLUE, [[0, eaves], [long, eaves], [long, high], [0, low]]);
  carvedArch(w, west, arch, 0.06);
  // Great doors of pads behind braces, with blue cases stacked before them.
  const doors = [1.2, 9.6];
  lump(w, west, [...doors, LOW, eaves - 0.4], 0, 0.24, look("quilt", [0.52, 0.44, 0.35], 0.06));
  const frames = 2;
  for (let index = 0; index <= frames; index += 1) {
    const u = doors[0] + ((doors[1] - doors[0]) * index) / frames;
    lump(w, west, [u - 0.2, u + 0.2, LOW, eaves], 0.2, 0.62, PAINTS.dark(0.06));
    if (index < frames) {
      const next = u + (doors[1] - doors[0]) / frames;
      const half = (LOW + eaves) / 2;
      w.bar(west(u, half, 0.4), west(next, eaves - 0.5, 0.4), 0.2, 0.2, PAINTS.dark(0.06));
      w.bar(west(next, half, 0.4), west(u, eaves - 0.5, 0.4), 0.2, 0.2, PAINTS.dark(0.06));
    }
  }
  for (const v of [LOW + 3, eaves - 0.5]) {
    lump(w, west, [doors[0], doors[1], v - 0.16, v + 0.16], 0.22, 0.56, PAINTS.dark(0.06));
  }
  for (const [u, v, paint] of [[2, 0, PAINTS.blue(0.1)], [4, 0, PAINTS.blue(0.1)], [2.2, 0.9, PAINTS.blue(0.1)], [4.2, 0.9, PAINTS.rail(0.1)], [6.4, 0, PAINTS.blue(0.1)], [8.2, 0, PAINTS.dark(0.1)]]) {
    const at = west(u + 0.8, LOW + v, 1.4);
    w.box([at[0], at[1] + 0.44, at[2]], [1.1, 0.86, 1.7], paint, "bottom");
    w.box([at[0] + 0.02, at[1] + 0.5, at[2]], [1.14, 0.12, 1.74], PAINTS.steel(0.1));
  }
  shine.push(lantern(w, west(arch.at + 3.7, LOW + 3.6, 0.6), [1, 0.36, 0.2]));
  const east = plane([right, 0, back], [0, 1]);
  const works = [WORKS.door[0] - back, WORKS.door[1] - back];
  holed(w, east, [0, long, LOW, eaves], [[...works, LOW, LOW + 3.6]], BLUE, { deep: WORKS.left - right, side: PAINTS.dark(0.05) });
  w.quad(east(0, eaves), east(long, eaves), east(long, low), east(0, high), BLUE, [[0, eaves], [long, eaves], [long, low], [0, high]]);
  for (const u of works) {
    lump(w, east, [u - 0.16, u + 0.16, LOW, LOW + 3.8], 0, 0.3, PAINTS.dark(0.05));
  }
  lump(w, east, [works[0] - 0.3, works[1] + 0.3, LOW + 3.6, LOW + 4.1], 0, 0.34, PAINTS.yellow(0.1));
  // The north wall: the way up in the west, the arcade in the middle.
  const north = plane([left, 0, back], [1, 0]);
  const arcade = [DRIFTER.left - left, DRIFTER.right - left];
  const up = [DESCENT.left - left, DESCENT.right - left];
  holed(w, north, [0, arcade[0], LOW, high], [[...up, LOW, LOW + 3.4]], BROWN);
  patch(w, north, [arcade[1], wide, LOW, high], BROWN);
  const bays = 4;
  const bay = (arcade[1] - arcade[0]) / bays;
  const spring = LOW + 3;
  const top = LOW + 5;
  const band = look("diamonds", [0.4, 0.3, 0.22], 0.1);
  for (let index = 0; index < bays; index += 1) {
    const at = arcade[0] + bay * (index + 0.5);
    archWall(w, north, [arcade[0] + bay * index, arcade[0] + bay * (index + 1), LOW, top], { at, half: 1.2, spring }, PAINTS.brick(0.1), { deep: 0.7, side: PAINTS.brick(0.05) });
    archBand(w, north, { at, spring }, 1.2, 1.56, 0.14, band, 0.2);
    archBand(w, north, { at, spring }, 1.56, 1.68, 0.2, PAINTS.cast(0.1), 0.24);
  }
  for (let index = 0; index <= bays; index += 1) {
    const at = arcade[0] + bay * index;
    w.turned(north(at, LOW, 0.44), [0, 1, 0], [[0, 0.32], [0.24, 0.32], [0.28, 0.2], [2.5, 0.18], [2.7, 0.3], [3, 0.36]], [8, 10, 14][w.detail], PAINTS.pale(0.1));
  }
  lump(w, north, [arcade[0] - 0.4, arcade[1] + 0.4, top, top + 0.3], 0, 0.5, PAINTS.cast(0.1));
  patch(w, north, [arcade[0], arcade[1], top, high], look("concrete", [0.5, 0.36, 0.26], 0.06), 0.02);
  // Tall steel ribs on the walls, and small windows with blue light behind bars.
  for (const [on, reach, count] of [[west, long, 5], [east, long, 5], [north, wide, 0]]) {
    for (let index = 0; index <= count && count > 0; index += 1) {
      const u = 0.5 + ((reach - 1) * index) / count;
      const place = on(u, 0, 0.35);
      girder(w, [place[0], LOW, place[2]], [place[0], annexTop(place[2]), place[2]], 0.6, PAINTS.dark(0.06), [1, 0, 0]);
    }
  }
  for (const [on, u, v] of [[west, 5, LOW + 4], [west, 11.4, LOW + 4.4], [east, 8, LOW + 5.4], [east, 13.6, LOW + 5.4]]) {
    lump(w, on, [u - 0.8, u + 0.8, v - 0.7, v + 0.7], 0, 0.1, PAINTS.black(0.06));
    for (let bar = 0; bar < 5; bar += 1) {
      const shift = -0.56 + bar * 0.28;
      w.quad(on(u + shift - 0.16, v - 0.56, 0.12), on(u + shift, v - 0.56, 0.12), on(u + shift + 0.16, v + 0.56, 0.12), on(u + shift, v + 0.56, 0.12), look("lamp", [0.5, 0.64, 1], 0.5));
    }
  }
  // The platform on its struts, with lit edges.
  const shelf = { left: -118.6, right: -110.6, back: pit.back - 0.2, front: 15.6 };
  const plate = [(shelf.left + shelf.right) / 2, LOW + 0.3, (pit.back + 1.4 + shelf.front) / 2];
  const size = [shelf.right - shelf.left, shelf.front - pit.back - 1.4];
  w.box([plate[0], LOW + 0.16, plate[2]], [size[0], 0.34, size[1]], PAINTS.steel(0.1));
  w.box([plate[0], LOW + 0.35, plate[2]], [size[0] - 0.5, 0.04, size[1] - 0.5], PAINTS.yellow(0.2), "bottom");
  w.box([plate[0], LOW + 0.385, plate[2]], [size[0] - 1.5, 0.03, size[1] - 1.5], PAINTS.grate(0.2), "bottom");
  w.box([plate[0], LOW + 0.41, plate[2]], [size[0] - 4.4, 0.03, size[1] - 4], look("hazard", [0.7, 0.56, 0.12], 0.2), "bottom");
  const glow = look("lamp", [1, 0.95, 0.74], 1);
  for (const [x, z, sizeX, sizeZ] of [[plate[0], shelf.front, size[0], 0.12], [plate[0], pit.back + 1.4, size[0], 0.12], [shelf.left, plate[2], 0.12, size[1]], [shelf.right, plate[2], 0.12, size[1]]]) {
    w.box([x, LOW + 0.14, z], [sizeX, 0.14, sizeZ], glow);
  }
  for (const [x, z] of [[shelf.left, shelf.front], [shelf.right, shelf.front], [shelf.left, plate[2]], [shelf.right, plate[2]], [plate[0], shelf.front]]) {
    shine.push([x, LOW + 0.2, z, 2.6, 1, 0.9, 0.6, 0.36]);
  }
  w.box([plate[0], LOW - 0.5, plate[2]], [3.6, 1, 3.4], PAINTS.dark(0.05), "top");
  w.box([plate[0], LOW + 0.1, pit.back + 0.7], [3, 0.24, 1.6], PAINTS.grate(0.1));
  for (const side of [-1.8, 1.8]) {
    w.bar([plate[0] + side, LOW - 0.6, plate[2] + 1], [plate[0] + side, LOW - 6.4, pit.back], 0.7, 1.1, PAINTS.dark(0.04), { hasEnds: true });
    w.bar([plate[0] + side, LOW - 0.4, plate[2] - 0.6], [plate[0] + side, LOW - 0.6, pit.back], 0.5, 0.7, PAINTS.dark(0.04));
  }
  // A maintenance cage hangs below it.
  for (const [x, z] of [[-117.4, 13.8], [-114.6, 13.8], [-117.4, 11.6], [-114.6, 11.6]]) {
    w.bar([x, LOW - 0.02, z], [x, LOW - 2.2, z], 0.07, 0.07, PAINTS.yellow(0.1));
  }
  w.box([-116, LOW - 2.2, 12.7], [3, 0.1, 2.4], PAINTS.yellow(0.1));
  // Rails round the pit, with a net where one is missing.
  yellowRail(w, [[pit.left, LOW, front - 0.4], [pit.left, LOW, pit.back - 0.1], [-116.4, LOW, pit.back - 0.1]]);
  yellowRail(w, [[-112.8, LOW, pit.back - 0.1], [-108.4, LOW, pit.back - 0.1]]);
  yellowRail(w, [[pit.right, LOW, 13], [pit.right, LOW, front - 0.4]]);
  sail(w, [[-108.4, LOW + 0.9, pit.back], [pit.right, LOW + 0.9, pit.back], [pit.right, LOW - 0.6, pit.back + 0.5], [-108.4, LOW - 0.7, pit.back + 0.4]], -0.4, look("net", [0.34, 0.3, 0.24], 0.1));
  // The metal stairs in the east, up to a deck along the wall.
  const upper = LOW + 3.4;
  const [stairX, stairWide] = [-101, 4];
  stairs(w, [stairX, upper, 9.4], [stairX, LOW, 15.6], stairWide, 14, PAINTS.grate(0.06), PAINTS.dark(0.06), LOW);
  slab(w, stairX - 2, right, back + 0.02, 9.4, upper, PAINTS.grate(0.06));
  w.box([(stairX - 2 + right) / 2, upper - 0.24, 5.2], [right - stairX + 2, 0.4, 8.3], PAINTS.dark(0.05), "top");
  for (const [x, z] of [[stairX - 1.8, 9.2], [stairX - 1.8, 1.4], [stairX + 1.9, 9.2]]) {
    w.box([x, (LOW + upper) / 2, z], [0.36, upper - LOW, 0.36], PAINTS.dark(0.05), "top bottom");
  }
  yellowRail(w, [[right - 0.2, upper, 9.3], [stairX + 2, upper, 9.3], [stairX + 2, LOW, 15.6]]);
  yellowRail(w, [[stairX - 2, upper, 1.2], [stairX - 2, upper, 9.3], [stairX - 2, LOW, 15.6]]);
  for (const step of [0.3, 0.68]) {
    const at = [stairX, LOW + (upper - LOW) * (1 - step) + 0.22, 9.4 + 6.2 * step];
    w.box(at, [1.6, 0.08, 0.1], glow);
    shine.push([...at, 1.8, 1, 0.94, 0.8, 0.6]);
  }
  // A door at the top, and under the deck lockers and barrels.
  lump(w, east, [2, 5, upper, upper + 2.8], 0, 0.2, PAINTS.steel(0.06));
  lump(w, east, [2.3, 4.7, upper + 0.1, upper + 2.5], 0.2, 0.24, look("hazard", [0.6, 0.46, 0.1], 0.06));
  shine.push(wallLamp(w, east, [3.5, upper + 3.2], [1, 0.8, 0.5], { long: 1.4 }));
  for (let index = 0; index < 5; index += 1) {
    barrel(w, [-96.4 - (index % 2) * 0.9, LOW, 3 + index * 1.1], 0.42, 1.1, [PAINTS.blue(0.06), PAINTS.rail(0.06)][index % 2]);
  }
  // The big yellow sign that hangs in the east.
  const board = [-103.6, LOW + 6.6, 12];
  w.box(board, [0.16, 1.5, 4.2], PAINTS.steel(0.06));
  for (const side of [-0.1, 0.1]) {
    const x = board[0] + side;
    w.quad([x, board[1] - 0.6, board[2] - 1.9], [x, board[1] - 0.6, board[2] + 1.9], [x, board[1] + 0.6, board[2] + 1.9], [x, board[1] + 0.6, board[2] - 1.9], look("hazard", [0.72, 0.58, 0.1], 0.5));
  }
  for (const z of [10.4, 13.6]) {
    w.bar([board[0], board[1] + 0.7, z], [board[0], annexTop(z), z], 0.06, 0.06, PAINTS.black(0.06));
  }
  // The ceiling: beams across and along, pipes, ducts, cables and lamps.
  w.quad([left, high, back], [right, high, back], [right, low, front], [left, low, front], look("concrete", [0.42, 0.38, 0.34], 0.06));
  for (let index = 0; index <= 6; index += 1) {
    const z = back + 1 + ((long - 2) * index) / 6;
    girder(w, [left, annexTop(z) - 0.5, z], [right, annexTop(z) - 0.5, z], 0.7, PAINTS.dark(0.04));
  }
  for (const x of [-129, -121, -113, -105, -99]) {
    girder(w, [x, high - 1.1, back], [x, low - 1.1, front], 0.5, PAINTS.dark(0.04));
  }
  pipes(w, [[left + 1.4, high - 1.6, back + 0.4], [left + 1.4, low - 1.6, front]], 3, 0.16, PAINTS.steel(0.05), [0, 0.46, 0]);
  pipes(w, [[left, high - 1.7, 4], [right, high - 1.7, 4]], 2, 0.26, PAINTS.steel(0.05), [0, 0, 0.7]);
  for (const [from, to, sag] of [[[-130, high - 1.3, 6], [-110, low - 1.2, 24], 1.4], [[-126, low - 1.2, 22], [-100, high - 1.4, 8], 1.8], [[-122, high - 1.3, 2], [-104, high - 1.4, 3], 1.2]]) {
    rope(w, from, to, sag, PAINTS.black(0.04), { thick: 0.06 });
  }
  for (const [x, z] of [[-127, 10], [-118, 18], [-107, 22], [-100, 18], [-127, 22]]) {
    const y = annexTop(z) - 2;
    w.turned([x, y, z], [0, 1, 0], [[0, 0.34], [0.1, 0.36], [0.5, 0.16], [0.56, 0.02]], 10, PAINTS.steel(0.1));
    w.bar([x, y + 0.5, z], [x, y + 1.7, z], 0.04, 0.04, PAINTS.black(0.05));
    w.box([x, y + 0.03, z], [0.36, 0.05, 0.36], look("lamp", [0.8, 0.86, 1], 0.9));
    shine.push([x, y - 0.1, z, 2.8, 0.72, 0.8, 1, 0.5]);
  }
  // An orange cloth in the corner, and things on the floor.
  sail(w, [[left + 0.4, high - 2.2, 14], [left + 6, high - 2, 13], [left + 6.4, high - 3.6, 21], [left + 0.4, high - 3.8, 22]], 0.8, look("cloth", [0.66, 0.2, 0.08], 0.2));
  const boxes = [[-126.4, 3, PAINTS.yellow(0.1)], [-133.4, 14.2, PAINTS.blue(0.1)], [-133.2, 16.4, PAINTS.wood(0.1)], [-126, 24, PAINTS.rail(0.1)], [-133.2, 25.6, PAINTS.blue(0.1)], [-97.2, 25, PAINTS.wood(0.1)], [-97, 27, PAINTS.blue(0.1)]];
  boxes.forEach(([x, z, paint], index) => {
    crate(w, [x, LOW, z], [1.5, 1, 1.2], paint, 0.2 * chanceAt(index, 3, 1));
    if (index % 2 === 0) {
      crate(w, [x + 0.1, LOW + 1, z], [1, 0.7, 0.9], PAINTS.steel(0.1), 0.4);
    }
  });
  // Work tables with screens in front of the arches.
  for (const [x, turn] of [[-121.6, 0.1], [-108.8, -0.1]]) {
    table(w, [x, LOW, 4.2], [2.4, 0.9, 0.9], PAINTS.steel(0.1), turn);
    w.box([x, LOW + 1.24, 4], [1, 0.62, 0.08], PAINTS.black(0.1));
    sign(w, [[x - 0.44, LOW + 0.98, 4.06], [x + 0.44, LOW + 0.98, 4.06], [x + 0.44, LOW + 1.5, 4.06], [x - 0.44, LOW + 1.5, 4.06]], "screen", [0.05, 0.06, 0.08]);
    shine.push([x, LOW + 1.3, 4.4, 1.6, 0.4, 0.8, 1, 0.4]);
  }
  return shine;
}

// Explore: the crew's lower floor in the west of the Hangar in the Tower of Destiny 2: bright
// plates, a blue ground sheet with the white parts of a small ship, two red hoists, a raised
// walk along the wall before the tall shaft that climbs to the Courtyard, the plate with 001,
// banners over a flight of stairs, and benches.
import { HANGAR, HANGAR_LOW } from "./tower-two-plan.js";
import { add, chanceAt, unitOf } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, look, lump, plane, signOn, slab, stairs, table } from "./tower-two-parts.js";
import { DARK, GREY, IN, TEAL, YELLOW, banner } from "./tower-two-hangar-parts.js";

const { left } = HANGAR;
const LOW = HANGAR_LOW;
const FLOOR = -LOW.deep;
// The raised walk along the west wall ends here; it is as high as the hall.
const WALK = 66.7;
// The opening of the shaft in the west wall, over the raised walk, and the steps to it.
export const SHAFT_DOOR = { back: 0.4, front: 10.2, top: 10.4 };
const STEPS = [5.4, 9.8];
const WHITE = look("plates", [0.68, 0.67, 0.73], IN);
const WALL = look("plates", [0.6, 0.59, 0.66], IN);
const RAIL = look("steel", [0.68, 0.13, 0.17], IN);
const PINK = look("steel", [0.72, 0.24, 0.28], 0.24);
const ORANGE = look("steel", [0.74, 0.27, 0.13], IN);
const NAVY = look("steel", [0.2, 0.25, 0.44], IN);

// The white body of a small ship: long and pointed, with a dark canopy, a fin at each side
// and a dark foot. `size` is half its length.
export function shipPart(w, [x, y, z], turn, size) {
  const shell = look("steel", [0.84, 0.84, 0.82], 0.26);
  const steps = [6, 9, 14][w.detail];
  w.within([x, y, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    w.turned([-size, 0, 0], [1, 0.06, 0], [[0, 0.02], [size * 0.2, size * 0.16], [size * 0.7, size * 0.3], [size * 1.4, size * 0.26], [size * 2, size * 0.04]], steps, shell);
    for (const side of [-1, 1]) {
      w.quad([-size * 0.1, size * 0.1, side * size * 0.16], [size * 0.8, size * 0.1, side * size * 0.2], [size * 1.2, size * 0.16, side * size * 0.8], [size * 0.9, size * 0.14, side * size * 0.8], shell);
    }
    w.box([-size * 0.24, size * 0.26, 0], [size * 0.6, size * 0.1, size * 0.22], DARK);
    w.box([size * 0.2, -size * 0.24, 0], [size * 0.7, size * 0.14, size * 0.26], DARK);
  });
}

// A curved white shell that lies on the ground, like a rib of a wing.
function shellPart(w, [x, z], turn, long) {
  const steps = [3, 5, 8][w.detail];
  const rows = [];
  for (let index = 0; index <= steps; index += 1) {
    const share = index / steps;
    const angle = turn + (share - 0.5) * 1.1;
    const [atX, atZ] = [x + Math.cos(turn) * long * share, z + Math.sin(turn) * long * share];
    const wide = 0.16 + 0.24 * Math.sin(share * Math.PI);
    const high = FLOOR + 0.1 + 0.16 * Math.sin(share * Math.PI);
    rows.push([[atX - Math.sin(angle) * wide, FLOOR + 0.06, atZ + Math.cos(angle) * wide], [atX, high, atZ], [atX + Math.sin(angle) * wide, FLOOR + 0.06, atZ - Math.cos(angle) * wide]]);
  }
  w.skin(rows, look("steel", [0.84, 0.84, 0.82], 0.26), { sharp: 0.8 });
}

// A red hoist on two feet with a slanted arm, a chain, and a ship's body that hangs from it.
// It looks along `side` in x.
function hoist(w, [x, z], side) {
  for (const foot of [-0.6, 0.6]) {
    w.bar([x - side * 0.5, FLOOR + 0.1, z + foot], [x + side * 1.4, FLOOR + 0.1, z + foot * 0.7], 0.14, 0.14, PINK, { hasEnds: true });
  }
  w.bar([x - side * 0.4, FLOOR + 0.1, z - 0.6], [x - side * 0.4, FLOOR + 0.1, z + 0.6], 0.14, 0.14, PINK);
  w.bar([x - side * 0.4, FLOOR, z], [x - side * 0.4, FLOOR + 2.2, z], 0.18, 0.18, PINK, { hasEnds: true });
  w.bar([x - side * 0.4, FLOOR + 2.1, z], [x + side * 1.3, FLOOR + 2.5, z], 0.14, 0.18, PINK, { hasEnds: true });
  w.bar([x - side * 0.4, FLOOR + 1.1, z], [x + side * 0.4, FLOOR + 2.2, z], 0.09, 0.09, DARK);
  w.bar([x + side * 1.2, FLOOR + 2.4, z], [x + side * 1.2, FLOOR + 1.3, z], 0.05, 0.05, DARK);
  shipPart(w, [x + side * 1.2, FLOOR + 1, z], 1.5 + side * 0.3, 1.15);
}

// Red and dark blocks of an engine that lie about.
function engineBlocks(w, places) {
  places.forEach(([x, z], index) => {
    const size = 0.36 + 0.3 * chanceAt(index, 1, 470);
    const way = unitOf([Math.cos(index * 1.9), 0, Math.sin(index * 1.9)]);
    w.box([x, FLOOR + size * 0.5 + 0.04, z], [size * 1.5, size, size], [PINK, DARK, PINK][index % 3], "bottom");
    w.turned([x, FLOOR + size * 0.6, z], way, [[0, 0.02], [0.02, size * 0.42], [size * 1.2, size * 0.42], [size * 1.22, 0.02]], [6, 8, 12][w.detail], [GREY, PINK][index % 2]);
  });
}

// A hose in rings on the ground.
function hoseRings(w, [x, z], radius) {
  const steps = [9, 16, 26][w.detail];
  const places = [];
  for (let index = 0; index <= steps * 2; index += 1) {
    const turn = (index / steps) * Math.PI * 2;
    const far = radius * (1 - (0.16 * index) / steps);
    places.push([x + Math.cos(turn) * far, FLOOR + 0.06 + index * 0.002, z + Math.sin(turn) * far * 0.8]);
  }
  w.pipe(places, 0.045, PAINTS.black(IN), [4, 5, 6][w.detail]);
}

// The bright floor with its painted lines, the sheet, and what lies on it.
function ground(w) {
  // A road of red and dark dashes between two dark tracks, and yellow edges.
  const line = FLOOR + 0.02;
  for (const z of [7.9, 9.6]) {
    slab(w, WALK, LOW.right - 1.7, z - 0.05, z + 0.05, line, look("steel", [0.2, 0.2, 0.24], IN));
  }
  slab(w, WALK, LOW.right - 1.7, 7.66, 7.74, line, YELLOW);
  const count = [8, 11, 14][w.detail];
  for (let index = 0; index < count; index += 1) {
    const x = WALK + 0.4 + (index * (LOW.right - 2.4 - WALK)) / count;
    slab(w, x, x + 0.42, 8.6, 8.9, line, [look("steel", [0.46, 0.09, 0.11], IN), look("steel", [0.3, 0.29, 0.31], IN)][index % 2]);
  }
  for (const x of [67.2, 73.9]) {
    slab(w, x, x + 0.1, 9.9, LOW.front - 0.4, line, YELLOW);
  }
  slab(w, 67.3, 73.9, 9.9, 10, line, YELLOW);
  // The blue sheet inside a pale rim.
  const box = [67.6, 74.6, 0.6, 7.2];
  slab(w, ...box, FLOOR + 0.03, look("cloth", [0.36, 0.4, 0.72], 0.2));
  const rim = look("steel", [0.72, 0.72, 0.78], IN);
  for (const [from, to, near, far] of [[box[0] - 0.12, box[1] + 0.12, box[2] - 0.12, box[2]], [box[0] - 0.12, box[1] + 0.12, box[3], box[3] + 0.12], [box[0] - 0.12, box[0], box[2], box[3]], [box[1], box[1] + 0.12, box[2], box[3]]]) {
    slab(w, from, to, near, far, FLOOR + 0.045, rim);
  }
  hoist(w, [69.2, 2], 1);
  hoist(w, [69.4, 5.2], 1);
  shellPart(w, [73, 4.4], 0.9, 1.9);
  shellPart(w, [72.4, 5.9], -0.2, 1.7);
  shellPart(w, [73.6, 1.7], 2.2, 1.6);
  engineBlocks(w, [[71.9, 3.4], [72.8, 3], [73.6, 3.7], [68.4, 3.7], [71.7, 6.5]]);
  hoseRings(w, [68.6, 6.6], 0.8);
  hoseRings(w, [76.2, 1], 0.6);
  // A teal case, a tall green bottle with an orange valve, and a yellow jack.
  crate(w, [68.6, FLOOR, -0.6], [1.7, 0.9, 1], TEAL, 0.1);
  barrel(w, [74.9, FLOOR, -0.4], 0.38, 1.5, look("steel", [0.26, 0.44, 0.38], IN));
  w.bar([74.9, FLOOR + 1.5, -0.4], [74.9, FLOOR + 2, -0.4], 0.1, 0.1, ORANGE);
  w.turned([74.9, FLOOR + 1.96, -0.4], [0, 0, 1], [[-0.05, 0.16], [0.05, 0.16]], [6, 8, 12][w.detail], ORANGE);
  w.box([73.4, FLOOR + 0.16, -0.8], [1.5, 0.14, 0.7], YELLOW);
  w.bar([72.7, FLOOR + 0.2, -0.8], [72.3, FLOOR + 1.3, -0.8], 0.07, 0.07, YELLOW);
}

// The raised walk: gratings on legs with a pale edge, steps down in its middle, red rails.
function walk(w) {
  const grate = PAINTS.grate(IN);
  slab(w, LOW.left, WALK, LOW.back, LOW.front, 0, look("tread", [0.34, 0.34, 0.38], IN));
  const edge = look("steel", [0.62, 0.62, 0.68], IN);
  const steps = STEPS;
  for (const [from, to] of [[LOW.back, steps[0]], [steps[1], LOW.front]]) {
    // Its top stands a hair over the walk, or the two would share a plane and flicker.
    w.box([WALK, -0.128, (from + to) / 2], [0.12, 0.28, to - from], edge);
    const count = Math.round((to - from) / 1.7);
    for (let index = 0; index <= count; index += 1) {
      const z = from + 0.1 + ((to - from - 0.2) * index) / count;
      w.box([WALK - 0.1, FLOOR / 2 - 0.1, z], [0.16, 0.8, 0.2], edge);
    }
  }
  stairs(w, [WALK, 0, (steps[0] + steps[1]) / 2], [WALK + 1.5, FLOOR, (steps[0] + steps[1]) / 2], steps[1] - steps[0], 5, grate, DARK, FLOOR);
  w.railing([[WALK - 0.1, 0, steps[0]], [WALK + 1.6, FLOOR, steps[0]]], RAIL, { high: 1, step: 1, bars: 2 });
  // Red and white along the edge, and a rail before the gutter of the shaft.
  slab(w, WALK - 0.32, WALK - 0.08, LOW.back + 0.2, LOW.front - 0.2, 0.02, look("barrier", [0.66, 0.12, 0.14], IN));
  w.railing([[LOW.left + 0.2, 0, SHAFT_DOOR.back + 0.1], [LOW.left + 0.2, 0, 4.2]], RAIL, { high: 1.05, step: 1.3, bars: 2 });
  w.railing([[WALK - 0.1, 0, steps[1]], [WALK - 0.1, 0, LOW.front - 0.1]], RAIL, { high: 1, step: 1.6, bars: 2 });
}

// The west wall over the walk: the tall opening of the shaft between a white pier with
// the number 001 in the south and a padded one in the north.
function westWall(w, shine) {
  // u runs from the south to the north, v from the hall's floor.
  const on = plane([LOW.left, 0, LOW.front], [0, -1]);
  const wide = LOW.front - LOW.back;
  const high = LOW.top - 0.1;
  const [south, north] = [LOW.front - SHAFT_DOOR.front, LOW.front - SHAFT_DOOR.back];
  // The white pier: a smooth plate below, 001 on teal, a padded plate, and bolts. It
  // stands out from the wall, and its side leads into the shaft.
  lump(w, on, [0, south, 0, high], 0, 1.2, WHITE);
  lump(w, on, [0.1, south - 0.1, 4.6, 9.7], 1.2, 1.32, look("quilt", [0.58, 0.58, 0.63], IN));
  lump(w, on, [0.06, south - 0.06, 3, 4.1], 1.2, 1.34, look("steel", [0.22, 0.42, 0.42], IN));
  signOn(w, on, [0.12, south - 0.12, 3.02, 4.08], 1.37, "safety", [0.7, 0.7, 0.74], 0.24);
  lump(w, on, [0.14, south - 0.14, 0.9, 2.7], 1.2, 1.28, look("plates", [0.7, 0.69, 0.75], IN));
  // The padded pier with a pale column at its end, and a lamp on it.
  lump(w, on, [north, wide - 0.9, 0, 7.6], 0, 0.5, WALL);
  lump(w, on, [north + 0.3, wide - 1.1, 1.2, 7.2], 0.5, 0.64, look("quilt", [0.56, 0.56, 0.62], IN));
  lump(w, on, [wide - 0.9, wide - 0.1, 0, high], 0, 0.8, WHITE);
  lump(w, on, [north, wide - 0.9, 7.6, high], 0, 0.3, look("steel", [0.36, 0.35, 0.38], IN));
  // A steel lintel over the opening, with a strip of light and stripes under it.
  lump(w, on, [south, north, SHAFT_DOOR.top, high], 0, 0.5, look("steel", [0.36, 0.37, 0.42], IN));
  lump(w, on, [south, north, SHAFT_DOOR.top + 0.1, SHAFT_DOOR.top + 0.5], 0.5, 0.58, look("barrier", [0.6, 0.1, 0.1], IN));
  shine.push([...on(south - 0.6, 5, 1.8), 2.4, 0.86, 0.9, 1, 0.3]);
}

// The north wall: padded plates with three banners under a balcony, a flight of stairs up
// to it, and benches with shelves at its foot.
function northWall(w, shine) {
  const north = plane([LOW.left, 0, LOW.back], [1, 0]);
  lump(w, north, [3, 8.6, 0, 7.4], 0, 0.16, look("quilt", [0.56, 0.56, 0.62], IN));
  for (const u of [4.4, 5.8, 7.2]) {
    banner(w, north, [u, 6.9], [1, 3], 0.26);
  }
  for (const u of [2.6, 8.7, 10.3]) {
    lump(w, north, [u, u + 0.6, FLOOR, LOW.top - 0.1], 0, 0.5, WHITE);
  }
  // The balcony with small green lamps under it, and loads on hooks.
  const grate = PAINTS.grate(IN);
  w.box([LOW.left + 5.4, 7.6, LOW.back + 1.1], [6.6, 0.16, 2.2], grate);
  w.railing([[LOW.left + 2.2, 7.7, LOW.back + 2.1], [LOW.left + 8.6, 7.7, LOW.back + 2.1]], GREY, { high: 1.05, step: 1.4, bars: 2 });
  for (const u of [3.4, 7.6]) {
    w.bar([LOW.left + u, 5.6, LOW.back + 0.2], [LOW.left + u, 7.5, LOW.back + 2], 0.12, 0.12, GREY);
    w.box([LOW.left + u + 0.5, 7.44, LOW.back + 1.6], [0.2, 0.1, 0.2], look("lamp", [0.5, 1, 0.7], 0.9));
    shine.push([LOW.left + u + 0.5, 7.3, LOW.back + 1.6, 1.6, 0.5, 1, 0.7, 0.6]);
  }
  w.box([LOW.left + 2.8, 6.9, LOW.back + 1.7], [0.8, 0.9, 0.8], DARK);
  // The stairs climb along the wall from the walk to a landing beside the pier.
  const rail = look("steel", [0.66, 0.66, 0.72], IN);
  const [from, to, z] = [LOW.left + 5.2, LOW.left + 9.2, LOW.back + 0.95];
  stairs(w, [to, 2.4, z], [from, FLOOR, z], 1.3, 8, grate, DARK, FLOOR);
  w.railing([[from, FLOOR, z + 0.66], [to, 2.4, z + 0.66], [left - 0.2, 2.4, z + 0.66]], rail, { high: 1, step: 1.2, bars: 2 });
  w.box([(to + left) / 2, 2.32, z], [left - to, 0.16, 1.4], grate);
  w.box([left - 0.8, (2.2 + FLOOR) / 2, z], [1.4, 2.2 - FLOOR, 1.1], look("plates", [0.5, 0.5, 0.56], IN), "bottom");
  crate(w, [left - 0.7, 2.4, z - 0.1], [0.8, 0.7, 0.7], NAVY, 0);
}

// The south wall: dark steps like seats, pale piers, and a bench with tools.
function southWall(w, shine) {
  const south = plane([left, FLOOR, LOW.front], [-1, 0]);
  for (let step = 0; step < 3; step += 1) {
    lump(w, south, [3.4, 7.6, 0, 1.5 - step * 0.5], 0, 0.5 + step * 0.5, PAINTS.dark(IN));
  }
  for (const u of [0.2, 7.8]) {
    lump(w, south, [u, u + 0.8, 0, LOW.top + 0.9], 0, 0.5, WHITE);
  }
  lump(w, south, [1.2, 7.6, 6.6, 10.4], 0, 0.16, look("quilt", [0.54, 0.54, 0.6], IN));
  signOn(w, south, [1.4, 2.8, 2, 3.4], 0.1, "vanguard", [0.6, 0.59, 0.66], IN);
  const bench = look("steel", [0.36, 0.34, 0.31], IN);
  table(w, [74, FLOOR, 11.3], [2.2, 0.95, 0.9], bench);
  for (let index = 0; index < 5; index += 1) {
    const high = 0.12 + 0.3 * chanceAt(index, 2, 471);
    w.box([73.2 + index * 0.4, FLOOR + 0.96 + high / 2, 11.3], [0.26, high, 0.3], [ORANGE, GREY, TEAL][index % 3], "bottom");
  }
  w.box([72.4, FLOOR + 0.6, 11.4], [0.8, 1.2, 0.8], look("steel", [0.58, 0.12, 0.13], IN), "bottom");
  lump(w, south, [0.6, 3, 4.2, 4.32], 0, 0.3, look("lamp", [1, 0.86, 0.7], 0.8));
  shine.push([...south(1.8, 3.9, 0.9), 3, 1, 0.84, 0.66, 0.4]);
}

// All of the lower floor. Its lamps go into `shine`.
export function lowerFloor(w, shine) {
  stairs(w, [LOW.right, 0, 4.6], [LOW.right - 1.6, FLOOR, 4.6], 4.4, 5, PAINTS.grate(IN), DARK, FLOOR);
  w.railing([[LOW.right + 0.15, 0, 2.3], [LOW.right + 0.15, 0, LOW.back - 0.2], [left + 0.4, 0, LOW.back - 0.2]], RAIL, { high: 1.05, step: 1.3, bars: 2 });
  w.railing([[LOW.right + 0.15, 0, 6.9], [LOW.right + 0.15, 0, LOW.front + 0.2], [left + 0.4, 0, LOW.front + 0.2]], YELLOW, { high: 1.05, step: 1.5, bars: 2 });
  for (const z of [2.4, 6.8]) {
    w.railing([[LOW.right, 0, z], [LOW.right - 1.7, FLOOR, z]], RAIL, { high: 1, step: 1, bars: 2 });
  }
  ground(w);
  walk(w);
  westWall(w, shine);
  northWall(w, shine);
  southWall(w, shine);
  // Lamps on the ceiling of the bay, between dark beams.
  const cold = [0.86, 0.9, 1];
  for (const x of [66.6, 70, 73.4]) {
    w.box([x, LOW.top - 0.16, 4.5], [0.24, 0.12, 9], look("lamp", cold, 0.6), "top");
    shine.push([x, LOW.top - 0.6, 4.5, 4, ...cold, 0.2]);
    w.box([x + 1.7, LOW.top - 0.4, 4.5], [0.5, 0.8, 14.8], DARK, "top");
  }
  // A turbine on a yellow pallet jack at the edge.
  w.turned([79.6, 0.85, 9.6], unitOf([1, 0, 0.3]), [[0, 0.1], [0.06, 0.52], [1.4, 0.56], [1.5, 0.66], [2, 0.66], [2.1, 0.3]], [8, 13, 20][w.detail], look("steel", [0.54, 0.54, 0.56], IN));
  w.box([80.6, 0.18, 9.9], [2.4, 0.16, 1], YELLOW);
  w.bar([79.3, 0.2, 9.5], add([79.3, 0.2, 9.5], [-0.4, 1.3, -0.1]), 0.08, 0.08, ORANGE);
}

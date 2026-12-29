// Explore: inside the barn at the Farm: the white ship on its red lifts with the
// carriage above it, the ground of grass, loose boards, dark mats and blue sheets,
// the mossy plank floor along the field side with its stairs, the lower gallery
// toward the lake, the grating across the front, and the framed panes at the back.
//
// Everything is in the barn's own frame (see the-farm-around-barn.js), and painted
// darker than outside, as little light comes in.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { BARN, CLOTH, DECK, HALL, PLANK, ROCK, RUST, SHEET, STEEL, lookOf } from "./the-farm-around-look.js";
import { addBody, addHose, addSheet, addTurned, addWalker, glowOf } from "./the-farm-around-parts.js";

const SHIP = { z: -1.6, belly: 2.5 };
const PLANKS = { fromX: -12.2, toX: 3.4, nearZ: 6.2, farZ: 15.2, top: DECK.first };
const GALLERY = { fromX: -12.2, toX: 6, nearZ: -5.9, top: 2.1 };
let dim = 0.72;

// A look as it is in here, with its colour dimmed.
function inside(surface, tile, colour, moss = 0, isTurned = false) {
  return lookOf(surface, tile, [colour[0] * dim, colour[1] * dim, colour[2] * dim], moss, isTurned);
}

/* ------------------------------------------------------------------ */
/* The ship                                                             */
/* ------------------------------------------------------------------ */

// The ship: a white hull with a cream belly, stub wings, two long engines, a dark
// cockpit and the two broad fins that stand in a V at its tail.
function addShip(THREE, made, level) {
  const white = inside(STEEL, 4, [1.5, 1.5, 1.46]);
  const cream = inside(STEEL, 4, [1.02, 0.84, 0.6]);
  const dark = inside(STEEL, 2, [0.16, 0.17, 0.19]);
  const y = SHIP.belly;
  const z = SHIP.z;
  // Sections from the tail to the nose: [x, half width, foot, waist, top].
  const shape = [[-8.6, 1.0, 0.7, 1.5, 2.3], [-7, 1.5, 0.3, 1.5, 2.8], [-2, 1.8, 0, 1.5, 3], [2.6, 1.7, 0.1, 1.4, 2.9], [5.6, 1.3, 0.35, 1.3, 2.3], [8, 0.62, 0.7, 1.2, 1.6], [9.2, 0.22, 0.95, 1.15, 1.3]];
  const rings = shape.map(function ringOf([x, half, foot, waist, top]) {
    return [[x, y + foot, z - half * 0.5], [x, y + waist, z - half], [x, y + top - 0.35, z - half * 0.66], [x, y + top, z - half * 0.26], [x, y + top, z + half * 0.26], [x, y + top - 0.35, z + half * 0.66], [x, y + waist, z + half], [x, y + foot, z + half * 0.5]];
  });
  addBody(THREE, made, rings, function paint(side) {
    if (side === 0 || side === 6 || side === 7) {
      return cream;
    }
    return white;
  });
  // The cockpit's glass and the panel lines behind it.
  const glass = [[3.4, 2.72, 0.5], [4.6, 2.98, 0.42], [6, 2.5, 0.34], [7, 1.98, 0.2]];
  addBody(THREE, made, glass.map(function ringOf([x, top, half]) {
    return [[x, y + top - 0.6, z - half * 1.6], [x, y + top, z - half], [x, y + top, z + half], [x, y + top - 0.6, z + half * 1.6]];
  }), function paint() {
    return dark;
  });
  for (const x of [-5.2, -2, 0.8]) {
    made.box(0.05, 0.03, 0.8, x, y + 3, z, dark);
  }
  if (level > 0) {
    for (let dash = 0; dash < 14; dash += 1) {
      for (const side of [-0.34, 0.34]) {
        made.box(0.26, 0.02, 0.05, -6.6 + dash * 0.46, y + 3 - Math.max(0, -5 - (-6.6 + dash * 0.46)) * 0.02, z + side, inside(STEEL, 1, [1.4, 0.2, 0.14]));
      }
    }
  }
  for (const side of [-1, 1]) {
    // Stub wings that droop, with a dark edge.
    const wing = [[-6.4, y + 1.7, z + side * 1.4], [3, y + 1.6, z + side * 1.6], [0.4, y + 1.05, z + side * 4.4], [-4.6, y + 1.05, z + side * 4.4]];
    if (side > 0) {
      wing.reverse();
    }
    wing.reverse();
    made.slab(wing, 0.34, white);
    made.beam([0.5, y + 0.9, z + side * 4.44], [-4.7, y + 0.9, z + side * 4.44], 0.36, dark, 0.2);
    // Engines: long white drums with a dark mouth and rings.
    const engine = [[0.55, 0], [0.72, 0.3], [0.78, 1.2], [0.74, 4], [0.86, 4.2], [0.86, 5.4], [0.6, 5.7], [0.3, 5.5]];
    made.moveTo(BARN.x - 5.4, made.standing + y + 0.95, BARN.z + z + side * 2.4, 0, 0, -Math.PI / 2);
    addTurned(THREE, made, engine, 9 + level * 4, 0, 0, white);
    made.round(0.7, 0.7, 0.1, 9 + level * 4, 0, 5.46, 0, dark);
    for (const height of [0.9, 2.4, 3.7]) {
      made.round(0.8, 0.8, 0.12, 9 + level * 4, 0, height, 0, dark);
    }
    made.round(0.5, 0.62, 0.4, 9 + level * 4, 0, -0.38, 0, dark);
    made.moveTo(BARN.x, made.standing, BARN.z);
    // The fins of the tail.
    const fin = [[-8.6, y + 2.2, z + side * 0.7], [-4.4, y + 2.4, z + side * 0.9], [-6.6, y + 5.1, z + side * 4.2], [-9.4, y + 5, z + side * 4.1]];
    if (side > 0) {
      fin.reverse();
    }
    made.slab(fin, 0.24, white);
    made.beam([-8.7, y + 2.2, z + side * 0.75], [-9.5, y + 5, z + side * 4.1], 0.2, dark);
    if (level > 0) {
      for (const share of [0.3, 0.55, 0.8]) {
        made.box(0.5, 0.12, 0.34, -7.4 - share * 0.8, y + 2.38 + share * 2.6, z + side * (0.8 + share * 3.3), inside(STEEL, 1, [1.2, 1.2, 1.16]), 0, 0);
      }
    }
  }
  // The dark mouth under its nose and the grilles beside it.
  made.slab([[8.05, y + 0.76, z + 0.34], [8.05, y + 0.76, z - 0.34], [6.1, y + 0.32, z - 0.55], [6.1, y + 0.32, z + 0.55]], 0.06, dark);
  // Red scissor lifts, with crates and tools round them.
  const red = inside(STEEL, 1.6, [0.94, 0.14, 0.1]);
  for (const x of [-6, 0, 5]) {
    made.box(2.3, 0.2, 1.5, x, 0.04, z, red);
    made.box(2.1, 0.16, 1.3, x, y - 0.12 + 0.12 * Math.abs(x - 0) / 3, z, red);
    for (const side of [-0.62, 0.62]) {
      for (const [low, high] of [[0.22, 1.24], [1.24, y - 0.1]]) {
        made.beam([x - 0.95, low, z + side], [x + 0.95, high, z + side], 0.12, red);
        made.beam([x + 0.95, low, z + side * 0.86], [x - 0.95, high, z + side * 0.86], 0.12, red);
      }
    }
  }
}

// The white carriage that runs over the ship on two dark girders, with two drums of
// cable, and hoses that hang from it.
function addCarriage(THREE, made, level) {
  const z = SHIP.z;
  const white = inside(STEEL, 3, [1.3, 1.3, 1.26]);
  const dark = inside(STEEL, 2, [0.09, 0.09, 0.1]);
  const rusty = inside(RUST, 3, [0.95, 0.66, 0.5]);
  for (const side of [-2.4, 2.4]) {
    made.beam([-12, 8.3, z + side], [11.6, 8.3, z + side], 0.24, rusty, 0.4);
  }
  for (const x of [-2.4, -0.4]) {
    made.beam([x, 7.9, z - 2.8], [x, 7.9, z + 2.8], 0.3, white);
  }
  made.box(1.7, 1, 1.6, -1.4, 7.1, z, white);
  made.box(1.2, 0.3, 1.1, -1.4, 8.1, z, dark);
  for (const side of [-1, 1]) {
    const drum = made.makeRound(0.55, 0.55, 0.4, 10 + level * 4);
    drum.rotateX(Math.PI / 2);
    drum.translate(-1.4, 7.5, z + side * 1.2);
    made.add(drum, dark);
    made.beam([-1.4 + side * 0.6, 7.1, z], [-1.4 + side * 0.6, 5.8, z], 0.085, dark);
  }
  made.beam([-2.4, 5.84, z], [-0.4, 5.84, z], 0.24, white);
  if (level > 0) {
    addHose(THREE, made, [[-2, 8.2, z + 2], [-3, 6.4, z + 3.4], [-3.4, 4.4, z + 5], [-2.6, 5.4, z + 6.6], [-1.8, 7, z + 7.6]], 0.17, 16, 5, dark);
    addHose(THREE, made, [[1, 8.2, z - 2], [2.6, 5.6, z - 3.6], [4, 3.4, z - 4.2], [5.6, 2.6, z - 4.6], [7, 0.4, z - 4.4], [8.4, 0.1, z - 2.6]], 0.2, 18, 5, dark);
    addHose(THREE, made, [[5, 8.4, z + 2.4], [6, 6, z + 4.4], [7.4, 5.2, z + 6], [8.6, 7, z + 7.6]], 0.15, 14, 5, dark);
  }
  // Two white steel posts beside it, and lamps under the ties.
  for (const [x, back] of [[7.5, 4.6], [-2.5, 4.9], [7.5, -6.6]]) {
    made.box(0.36, 9.2, 0.36, x, -0.4, back, white);
    made.box(0.2, 0.34, 0.12, x, 2.3, back + 0.24, glowOf([1.4, 1.5, 1.5]));
  }
  for (const [x, back] of [[-8, 3.8], [0, 3.8], [6, -6], [-6, -7]]) {
    made.box(1.5, 0.08, 0.12, x, 8.64, back, glowOf([1.4, 1.6, 1.7]));
  }
}

/* ------------------------------------------------------------------ */
/* Ground, floors and stairs                                            */
/* ------------------------------------------------------------------ */

// Loose boards, steel plates, mats and blue sheets on the bare ground.
function addGroundCover(THREE, made, farm, random, level, groundAt) {
  // Lays a flat piece at a place, turned, a hand high over the ground.
  function lay(pile, x, z, long, deep, turn, lift, thick, look) {
    pile.box(long, thick, deep, x, groundAt(x, z) + lift - thick, z, look, turn);
  }
  // Ply: grey green boards.
  const boards = [[9.6, 1.6, 3.4, 2.4, 0.06], [6.2, 2.6, 3, 2.2, -0.1], [3, 3.6, 3.6, 2.4, 0.14], [-0.6, 3.9, 3.2, 2, -0.05], [9.4, 4.3, 2.8, 2.2, 0.16], [-4.4, 4.2, 3, 2.2, 0.1], [-8.6, 3.6, 3.2, 2.4, -0.12], [9.8, -3.6, 3, 2.4, 0.08], [7.2, -6.2, 3.4, 2, -0.06]];
  boards.forEach(function board([x, z, long, deep, turn], number) {
    const light = 0.8 + random() * 0.4;
    lay(farm, x, z, long, deep, turn, 0.1 + (number % 4) * 0.035, 0.03, inside(PLANK, 3.4, [0.9 * light, 0.98 * light, 0.82 * light], 0.3));
  });
  // Bright steel plates with a pattern along the ship.
  for (let plate = 0; plate < 5; plate += 1) {
    lay(made, 7 - plate * 3.1, SHIP.z + 2.9, 2.9, 1.3, 0.02 * plate, 0.09, 0.03, inside(STEEL, 0.8, [0.9, 0.9, 0.88]));
  }
  for (const [x, z, long, deep, turn] of [[-10.4, 0.8, 3, 2.6, 0.1], [1.6, 5.4, 3, 1.4, 0.3], [-6.8, -5, 3, 1.4, 0]]) {
    lay(made, x, z, long, deep, turn, 0.07, 0.03, inside(STEEL, 1.2, [0.14, 0.15, 0.16]));
  }
  // Blue sheets under the ship, in creases, held by what stands on them.
  for (const [middleX, middleZ, long, deep] of [[4.4, SHIP.z, 7, 4.6], [-6, SHIP.z + 0.2, 7.4, 4.8], [10.4, -1, 2.6, 3.4]]) {
    addSheet(THREE, made, 7 + level * 5, 5 + level * 3, long, deep, inside(CLOTH, 2.8, [0.13, 0.24, 0.86]), function placeAt(across, down) {
      const x = middleX + (across - 0.5) * long;
      const z = middleZ + (down - 0.5) * deep;
      const crease = Math.max(0, fractalNoise(x * 0.7, z * 0.9, 14, 2) - 0.42) * 0.42;
      return [x + 0.1 * Math.sin(z * 3), groundAt(x, z) + 0.115 + crease, z + 0.12 * Math.sin(x * 2)];
    });
  }
}

// A floor of single mossy planks, some short, some missing.
function addPlankFloor(farm, random, level, { fromX, toX, nearZ, farZ, top, moss }) {
  const planks = Math.round((toX - fromX) * (1.1 + level * 1.1));
  const wide = (toX - fromX) / planks;
  for (let plank = 0; plank < planks; plank += 1) {
    if (random() > 0.025) {
      const light = 0.7 + random() * 0.55;
      const short = random() * random() * 0.8;
      farm.box(wide - 0.02, 0.09, farZ - nearZ - short, fromX + (plank + 0.5) * wide, top - 0.09 + random() * 0.03, (nearZ + farZ) / 2 + short / 2, inside(PLANK, 2.4, [0.72 * light, 0.74 * light, 0.52 * light], moss, true), (random() - 0.5) * 0.012);
    }
  }
}

// Open stairs of boards between two heights along x, with a rail.
function addStairs(farm, made, { fromX, toX, z, wide, low, high }) {
  const steps = Math.round((high - low) / 0.24);
  for (let step = 0; step < steps; step += 1) {
    const share = (step + 0.5) / steps;
    farm.box(Math.abs(toX - fromX) / steps + 0.06, 0.06, wide, fromX + (toX - fromX) * share, low + (high - low) * ((step + 1) / steps) - 0.06, z, inside(PLANK, 2, [0.86, 0.6, 0.42], 0.2, true));
  }
  for (const side of [-wide / 2 - 0.06, wide / 2 + 0.06]) {
    farm.beam([fromX, low - 0.05, z + side], [toX, high - 0.05, z + side], 0.1, inside(PLANK, 2, [0.7, 0.42, 0.28]), 0.3);
    made.beam([fromX, low + 0.95, z + side], [toX, high + 0.95, z + side], 0.085, inside(RUST, 2, [1, 0.62, 0.44]));
    for (const share of [0.04, 0.35, 0.66, 0.96]) {
      const x = fromX + (toX - fromX) * share;
      const y = low + (high - low) * share;
      made.beam([x, y, z + side], [x, y + 0.95, z + side], 0.085, inside(RUST, 2, [1, 0.62, 0.44]));
    }
  }
}

// A rusty railing through [x, z] places at a height.
function addRailing(made, places, height) {
  const look = inside(RUST, 2, [1.05, 0.66, 0.46]);
  places.forEach(function post(place, index) {
    made.beam([place[0], height, place[1]], [place[0], height + 1.05, place[1]], 0.1, look);
    if (index > 0) {
      const before = places[index - 1];
      for (const rail of [0.52, 1.03]) {
        made.beam([before[0], height + rail, before[1]], [place[0], height + rail, place[1]], 0.085, look);
      }
    }
  });
}

// The plank floor, both galleries, the grating across the front and all stairs.
function addFloors(farm, made, random, level) {
  const timber = inside(PLANK, 2.2, [0.8, 0.56, 0.4], 0.2);
  const rusty = inside(RUST, 3, [1, 0.62, 0.44]);
  addPlankFloor(farm, random, level, Object.assign({ moss: 1 }, PLANKS));
  for (let bay = 0; bay < 5; bay += 1) {
    const x = PLANKS.fromX + 0.4 + (bay / 4) * (PLANKS.toX - PLANKS.fromX - 0.8);
    farm.beam([x, PLANKS.top - 0.26, PLANKS.nearZ], [x, PLANKS.top - 0.26, PLANKS.farZ], 0.24, timber);
    made.box(0.24, PLANKS.top - 0.1, 0.24, x, -0.2, PLANKS.nearZ + 0.3, rusty);
    made.beam([x, PLANKS.top - 1.3, PLANKS.nearZ + 0.3], [x + 1, PLANKS.top - 0.3, PLANKS.nearZ + 0.3], 0.13, rusty);
  }
  farm.beam([PLANKS.fromX, PLANKS.top - 0.24, PLANKS.nearZ], [PLANKS.toX, PLANKS.top - 0.24, PLANKS.nearZ], 0.28, timber);
  addRailing(made, [[-12, 6.3], [-9.6, 6.3], [-7.2, 6.3], [-4.8, 6.3], [-2.4, 6.3], [0, 6.3], [3.2, 6.3]], PLANKS.top);
  // Up from the ground to the planks, and on to the grating.
  addStairs(farm, made, { fromX: 11.2, toX: 4, z: 7.5, wide: 1.5, low: 0, high: DECK.first });
  farm.box(1.2, 0.1, 2, 3.5, DECK.first - 0.1, 7.4, timber);
  addStairs(farm, made, { fromX: 4.6, toX: 9.6, z: 5.6, wide: 1.2, low: DECK.first, high: 6.9 });
  farm.box(1.4, 0.1, 1.5, 3.9, DECK.first - 0.102, 5.7, timber);
  // The grating: long slats that let light through.
  const slats = 6 + level * 5;
  for (let slat = 0; slat < slats; slat += 1) {
    made.box((2.3 / slats) * 0.62, 0.06, 14.6, 9.8 + ((slat + 0.5) / slats) * 2.3, 6.86, -0.9, inside(RUST, 2.4, [1.1, 0.66, 0.42]));
  }
  for (const z of [-8, -4.4, -0.8, 2.8, 6.2]) {
    made.beam([9.8, 6.72, z], [12.1, 6.72, z], 0.2, rusty);
  }
  made.beam([9.8, 6.76, -8.2], [9.8, 6.76, 6.4], 0.24, rusty);
  addRailing(made, [[9.8, -8.1], [9.8, -5.2], [9.8, -2.4], [9.8, 0.4], [9.8, 3.4], [9.8, 4.9]], 6.92);
  // The gallery toward the lake.
  const { fromX, toX, nearZ, top } = GALLERY;
  addPlankFloor(farm, random, level, { fromX, toX, nearZ: -HALL.halfWide + 0.2, farZ: nearZ, top, moss: 0.8 });
  farm.beam([fromX, top - 0.24, nearZ - 0.1], [toX, top - 0.24, nearZ - 0.1], 0.26, timber);
  for (let post = 0; post < 6; post += 1) {
    made.box(0.2, top - 0.1, 0.2, fromX + 0.3 + post * 3.5, -0.2, nearZ - 0.15, rusty);
  }
  addRailing(made, [[-12, nearZ - 0.08], [-8.8, nearZ - 0.08], [-5.6, nearZ - 0.08], [-2.4, nearZ - 0.08], [0.8, nearZ - 0.08], [4, nearZ - 0.08]], top);
  addStairs(farm, made, { fromX: 9.8, toX: 6, z: -7.2, wide: 1.3, low: 0, high: top });
}

// Benches, cabinets, shelves and machines round the walls and on the floors.
function addFurniture(THREE, made, farm, random, level) {
  const red = inside(RUST, 2, [1.3, 0.52, 0.34]);
  const white = inside(STEEL, 2, [1.2, 1.2, 1.14]);
  const grey = inside(STEEL, 2, [0.42, 0.46, 0.48]);
  const black = inside(STEEL, 2, [0.1, 0.1, 0.11]);
  // Under the planks: shelves against the outer wall, a bench, cabinets.
  for (const x of [-10.6, -7.4, -4.2, -1]) {
    farm.box(2.8, 2.3, 0.5, x, 0, 14.4, inside(PLANK, 2, [0.4, 0.22, 0.14]));
    for (const height of [0.4, 1, 1.6]) {
      made.box(2.5, 0.05, 0.1, x, height, 14.12, red);
      for (let thing = 0; thing < 2 + level * 3; thing += 1) {
        const light = 0.4 + random();
        made.box(0.16 + random() * 0.24, 0.16 + random() * 0.3, 0.2, x - 1.1 + random() * 2.2, height + 0.055, 14.1, inside(STEEL, 1, [0.6 * light, 0.5 * light, 0.42 * light]));
      }
    }
  }
  for (const [x, z, long, height, deep, look] of [[-11.4, 9.6, 1, 1.9, 2.2, red], [1.4, 9.8, 2.2, 0.92, 0.9, grey], [-3.4, 9.6, 3, 0.9, 1, inside(PLANK, 2, [0.7, 0.5, 0.36])]]) {
    made.box(long, height, deep, x, 0.02, z, look);
  }
  // On the planks: a workbench in red, a grille cage, dark plates, white boxes.
  made.box(1.1, 0.9, 2, -6, PLANKS.top + 0.01, 13.4, red);
  made.box(1.2, 0.06, 2.1, -6, PLANKS.top + 0.915, 13.4, white);
  made.box(0.4, 2.2, 3, 1.6, PLANKS.top + 0.01, 13.2, black);
  for (const [x, z] of [[-8.6, 9.6], [-6.5, 10.1], [-4.4, 9.5]]) {
    made.box(1.9, 0.05, 1.2, x, PLANKS.top + 0.035, z, black, 0.1);
  }
  for (const [x, height, long] of [[-10.8, 0.95, 1.6], [-9, 0.95, 1.5], [-0.8, 0.7, 1.5]]) {
    made.box(long, height, 0.8, x, PLANKS.top + 0.02, 7.2, inside(STEEL, 1.6, [0.74, 0.84, 0.76]));
  }
  if (level > 0) {
    addHose(THREE, made, [[-11, PLANKS.top + 0.1, 8.4], [-8.6, PLANKS.top + 0.1, 11.4], [-5, PLANKS.top + 0.1, 11.6], [-2, PLANKS.top + 0.1, 8.6], [1.6, PLANKS.top + 0.1, 9.4]], 0.15, 18, 5, white);
    addHose(THREE, made, [[-10, PLANKS.top + 0.13, 14], [-8.8, PLANKS.top + 0.13, 8.2], [-4, PLANKS.top + 0.13, 7.6], [-1.6, PLANKS.top + 0.13, 11]], 0.2, 16, 5, black);
  }
  // On the gallery: cabinets, a tank, drums.
  for (const [x, long, height, look] of [[-11, 1.6, 1.7, grey], [-8.4, 2.2, 0.9, red], [-4.6, 1.4, 2, white], [-1.8, 2, 0.8, grey], [2.6, 1.6, 1.4, red]]) {
    made.box(long, height, 0.7, x, GALLERY.top + 0.01, -7.9, look);
    made.box(long * 0.8, 0.05, 0.02, x, GALLERY.top + height * 0.7, -7.53, black);
  }
  // Two orange machines at the back, half taken apart.
  for (const [x, z, turn] of [[-10.6, 2.8, 1.2], [-10.9, -4.4, 1.9]]) {
    addWalker(THREE, made, level, BARN.x + x, made.standing + 0.1, BARN.z + z, turn, dim);
  }
  made.moveTo(BARN.x, made.standing, BARN.z);
  // A cart with a lamp and boxes under the ship's nose, and a red chest.
  made.box(1.7, 0.08, 0.9, 9.2, 0.9, 0.9, inside(PLANK, 2, [0.9, 0.6, 0.36]));
  for (const side of [-0.7, 0.7]) {
    made.box(0.09, 0.9, 0.8, 9.2 + side, 0, 0.9, red);
  }
  made.box(1.2, 0.5, 0.7, 9.2, 0.12, 0.9, inside(STEEL, 1.4, [0.9, 0.16, 0.12]));
  made.box(0.2, 0.4, 0.2, 8.9, 1, 0.9, glowOf([1.6, 1.6, 1.45]));
  for (let jar = 0; jar < 2 + level * 2; jar += 1) {
    made.round(0.1, 0.1, 0.26, 7, 9.3 + jar * 0.16, 0.985, 0.8 + (jar % 2) * 0.2, inside(RUST, 1, [1.2, 0.7, 0.4]));
  }
}

// The wall at the back: tall framed panes, some of them sheet, some empty, so that
// the trees show through.
function addBackWall(farm, made, random, level) {
  const x = -HALL.halfLong + 0.02;
  const frame = inside(RUST, 2.4, [0.9, 0.72, 0.6]);
  const columns = 8;
  const rows = 3;
  const wide = (HALL.halfWide * 2 - 0.4) / columns;
  const tall = 2.5;
  for (let column = 0; column <= columns; column += 1) {
    made.box(0.14, tall * rows + 0.3, 0.14, x, 0, -HALL.halfWide + 0.2 + column * wide, frame);
  }
  for (let row = 0; row <= rows; row += 1) {
    made.beam([x, 0.1 + row * tall, -HALL.halfWide], [x, 0.1 + row * tall, HALL.halfWide], 0.12, frame);
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const isOpen = (row > 0 && (column === 3 || column === 4 || column === 6)) || random() < 0.16;
      if (!isOpen) {
        const light = 0.6 + random() * 0.6;
        farm.box(0.05, tall - 0.1, wide - 0.1, x - 0.02, 0.15 + row * tall, -HALL.halfWide + 0.2 + (column + 0.5) * wide, inside(SHEET, 2.6, [0.94 * light, 0.72 * light, 0.62 * light], 0.3), 0, (random() - 0.5) * 0.02);
      } else if (level > 0) {
        made.box(0.085, tall, 0.085, x, 0.1 + row * tall, -HALL.halfWide + 0.2 + (column + 0.5) * wide, frame);
      }
    }
  }
  // Broken stones at its foot.
  for (let stone = 0; stone < 4 + level * 5; stone += 1) {
    made.box(0.4 + random() * 0.5, 0.2 + random() * 0.3, 0.4 + random() * 0.4, x + 0.6 + random() * 1.2, 0, -7 + random() * 14, inside(ROCK, 2, [0.8, 0.78, 0.7], 0.5), random() * 3);
  }
}

// Builds all of it.
export function addHangar(THREE, { farm, made, random, level, heightAt, ground }) {
  dim = 0.74;
  if (level === 0) {
    // Phones have no shadows, so the dark is all in the paint there.
    dim = 0.5;
  }
  function groundAt(x, z) {
    return heightAt(BARN.x + x, BARN.z + z) - ground;
  }
  farm.setFootShade(0.2);
  made.setFootShade(0.2);
  addGroundCover(THREE, made, farm, random, level, groundAt);
  addShip(THREE, made, level);
  addCarriage(THREE, made, level);
  addFloors(farm, made, random, level);
  addFurniture(THREE, made, farm, random, level);
  addBackWall(farm, made, random, level);
}

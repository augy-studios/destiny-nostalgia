// Explore: the plaza of the Tower of the first Destiny, as it was called on the map
// "Tower Watch": the paving with its curved steps, lawns and rail, the planters and
// banners, the kiosk of the Postmaster, the vaults, and the stalls at the edges.
import { KIOSK, LEVELS, MEDAL, PLANTERS, RAIL, STAIRWELL, STEPS, VAULTS, arcAt } from "./tower-one-plan.js";
import { PAINTS, blade, crate, fern, flatRing, floorOf, ivy, look, rack, roundWall, sign, signAt, signRound, slab, stairs, table, tube } from "./tower-one-parts.js";
import { buildPlazaClutter } from "./tower-one-clutter.js";
import { add, chanceAt } from "./spacewalk-welder.js";

const BOTTOM = STEPS.radius - (STEPS.count - 1) * STEPS.run + 0.06;
// The back edge of the paving is an arc as well.
const BACK = { z: 42, radius: 72 };
const GREEN = [0.21, 0.26, 0.125];
const LEAVES = look("leaf", [0.31, 0.37, 0.17]);
const IVY = look("leaf", [0.21, 0.25, 0.11]);

function railAt(x) {
  return arcAt(RAIL.z, RAIL.radius, x, 1);
}

// The paving of both levels, the steps between them, the lawns and the round plate.
export function buildGround(w) {
  const paving = PAINTS.paving();
  const stone = PAINTS.stone();
  const columns = [];
  for (let x = -46; x <= 42.1; x += 2) {
    columns.push(x);
  }
  columns.push(-STAIRWELL.side, STAIRWELL.side);
  columns.sort((one, two) => {
    return one - two;
  });
  const frontAt = (x) => {
    return Math.min(arcAt(STEPS.z, STEPS.radius, x, -1), railAt(x));
  };
  const backAt = (x) => {
    return arcAt(BACK.z, BACK.radius, x, -1);
  };
  for (let index = 0; index < columns.length - 1; index += 1) {
    const [one, two] = [columns[index], columns[index + 1]];
    if (one >= -STAIRWELL.side - 0.01 && two <= STAIRWELL.side + 0.01) {
      floorOf(w, [[one, STAIRWELL.front, frontAt(one)], [two, STAIRWELL.front, frontAt(two)]], LEVELS.upper, paving);
    } else {
      floorOf(w, [[one, backAt(one), frontAt(one)], [two, backAt(two), frontAt(two)]], LEVELS.upper, paving);
    }
  }

  // The curved steps: wide treads with a rounded lip over deep, dark risers.
  const half = Math.asin(STEPS.side / STEPS.radius);
  const sides = [20, 30, 44][w.detail];
  const tread = look("stone", [0.52, 0.5, 0.49]);
  const riser = look("stone", [0.25, 0.245, 0.255]);
  for (let step = 0; step < STEPS.count; step += 1) {
    const edge = STEPS.radius - step * STEPS.run;
    const high = (LEVELS.lower * step) / STEPS.count;
    const low = (LEVELS.lower * (step + 1)) / STEPS.count;
    let back = edge + STEPS.run + 0.06;
    if (step === 0) {
      back = edge;
    }
    roundWall(w, [0, STEPS.z], [[back, high], [edge - 0.02, high], [edge - 0.06, high - 0.03], [edge - 0.06, high - 0.08], [edge + 0.05, high - 0.1]], -Math.PI / 2 - half, -Math.PI / 2 + half, sides, tread, { sharp: 0.2 });
    roundWall(w, [0, STEPS.z], [[edge + 0.05, high - 0.1], [edge + 0.05, low]], -Math.PI / 2 - half, -Math.PI / 2 + half, sides, riser);
  }

  // The lower level, from the last step to the rail.
  const lower = [];
  for (let x = -28.6; x <= 28.61; x += 57.2 / 26) {
    lower.push([x, Math.min(arcAt(STEPS.z, BOTTOM, x, -1), railAt(x)), railAt(x)]);
  }
  floorOf(w, lower, LEVELS.lower, paving);
  signRound(w, [MEDAL.x, LEVELS.lower + 0.02, MEDAL.z], MEDAL.radius, "medal", [0.5, 0.475, 0.455]);

  // The lawns with their kerbs.
  for (const side of [-1, 1]) {
    const rows = [];
    for (let x = 8.6; x <= 25.01; x += 16.4 / 12) {
      rows.push([side * x, arcAt(STEPS.z, BOTTOM, x, -1) + 2.5 + Math.max(0, 11 - x) * 0.7, railAt(x) - 2]);
    }
    floorOf(w, rows, LEVELS.lower + 0.07, look("lawn", [0.22, 0.225, 0.105]));
    const outline = [...rows.map(([x, back]) => {
      return [x, LEVELS.lower + 0.06, back];
    }), ...rows.slice().reverse().map(([x, , front]) => {
      return [x, LEVELS.lower + 0.06, front];
    })];
    for (let index = 0; index < outline.length; index += 1) {
      w.bar(outline[index], outline[(index + 1) % outline.length], 0.26, 0.2, stone);
    }
    if (w.detail > 0) {
      // Tufts along the edges.
      for (let index = 0; index < 60 * w.detail; index += 1) {
        const row = rows[Math.floor(chanceAt(index, side, 3) * rows.length)];
        const x = row[0] + (chanceAt(index, side, 4) - 0.5) * 1.2;
        const z = row[1] + (row[2] - row[1]) * chanceAt(index, side, 5);
        const size = 0.12 + 0.12 * chanceAt(index, side, 6);
        w.quad([x - size, LEVELS.lower + 0.06, z], [x + size, LEVELS.lower + 0.06, z + 0.05], [x + size * 1.3, LEVELS.lower + 0.06 + size * 1.6, z + 0.06], [x - size * 1.3, LEVELS.lower + 0.06 + size * 1.6, z], look("leaf", GREEN));
      }
    }
  }
}

// The rail towards the City, with its bowed posts, and the kerb it stands on.
export function buildRail(w) {
  const steel = look("steel", [0.27, 0.28, 0.34]);
  const stone = PAINTS.dim();
  const posts = [34, 48, 60][w.detail];
  const places = [];
  for (let index = 0; index <= posts; index += 1) {
    const x = -RAIL.side + (2 * RAIL.side * index) / posts;
    places.push([x, railAt(x)]);
  }
  places.forEach(([x, z], index) => {
    const out = [x / RAIL.radius, 0, (z - RAIL.z) / RAIL.radius];
    let floor = LEVELS.lower;
    if (Math.abs(x) > 28.4) {
      floor = LEVELS.upper;
    }
    const foot = add([x, floor, z], out, -0.25);
    const knee = add([x, floor + 0.55, z], out, 0.02);
    const top = add([x, floor + 1.12, z], out, -0.24);
    w.bar(foot, knee, 0.07, 0.16, steel, { up: out });
    w.bar(knee, top, 0.06, 0.13, steel, { up: out });
    if (index === posts) {
      return;
    }
    const [nextX, nextZ] = places[index + 1];
    if (Math.abs(nextX) > 28.4 !== Math.abs(x) > 28.4) {
      return;
    }
    const nextOut = [nextX / RAIL.radius, 0, (nextZ - RAIL.z) / RAIL.radius];
    for (const [level, back, thick] of [[0.26, -0.12, 0.035], [0.55, 0.02, 0.035], [0.84, -0.1, 0.035], [1.12, -0.24, 0.09]]) {
      w.bar(add([x, floor + level, z], out, back), add([nextX, floor + level, nextZ], nextOut, back), thick, thick, steel);
    }
    w.bar(add([x, floor + 0.05, z], out, -0.1), add([nextX, floor + 0.05, nextZ], nextOut, -0.1), 0.7, 0.24, stone);
  });
}

// The old transport that is moored outside the rail: a stout brown hull, tail fins and
// a great fan in a ring that stands on edge.
export function buildTransport(w) {
  const hull = look("steel", [0.4, 0.31, 0.26]);
  const dark = look("steel", [0.22, 0.19, 0.2]);
  const rust = look("steel", [0.46, 0.27, 0.17]);
  const turn = 0.42;
  w.within([19.5, 0.5, 34.4], [Math.cos(turn), 0, -Math.sin(turn)], [0, 1, 0], [Math.sin(turn), 0, Math.cos(turn)], () => {
    const rows = [[-7.4, 0.5, 0.35, 0.5], [-6.6, 1.2, 0.8, 0.3], [-4, 1.8, 1.4, 0.2], [-0.5, 2, 1.6, 0.2], [2.6, 1.7, 1.3, 0.4], [5.6, 1, 0.8, 0.8], [7.8, 0.5, 0.36, 1.1]].map(([far, half, high, lift]) => {
      return [[far, lift - high, -half * 0.6], [far, lift - high * 0.2, -half], [far, lift + high * 0.6, -half * 0.8], [far, lift + high, -half * 0.3], [far, lift + high, half * 0.3], [far, lift + high * 0.6, half * 0.8], [far, lift - high * 0.2, half], [far, lift - high, half * 0.6]];
    });
    w.skin(rows, hull, { isRound: true, sharp: 0.85 });
    // Plates and pipes on its back, and the cockpit.
    w.box([-1.4, 1.9, 0], [3.4, 0.4, 1.3], rust, "bottom");
    w.box([1.6, 1.74, 0], [1.6, 0.36, 0.9], dark, "bottom");
    w.pipe([[-3.6, 1.6, 0.6], [-1, 2, 0.9], [2.4, 1.7, 0.7]], 0.12, dark, 6);
    w.skin([[-6.4, 0.36, 0.86], [-5.2, 0.62, 1.44], [-4, 0.5, 1.7]].map(([far, half, high]) => {
      return [[far, high - 0.4, -half], [far, high, 0], [far, high - 0.4, half]];
    }), look("glass", [0.2, 0.26, 0.34]), { sharp: 0.4 });
    for (const side of [-1, 1]) {
      w.skin([[0.8, 0.1, 1.7, 3.4], [-0.2, 0.5, 5.4, 1.6]].map(([front, level, far, long]) => {
        return [[front, level, side * far], [front - long, level, side * far], [front - long, level + 0.24, side * far], [front, level + 0.24, side * far]];
      }), rust, { isRound: true });
      w.bar([6.6, 1.2, side * 0.4], [8.4, 3.8, side * 1.3], 0.8, 0.12, hull, { hasEnds: true });
    }
    // The fan: a ring, its blades and its hub.
    const middle = [9.6, 1.3, 0];
    const sides = [16, 24, 32][w.detail];
    w.turned(add(middle, [-0.6, 0, 0]), [1, 0, 0], [[0, 2.05], [0, 2.5], [0.3, 2.62], [0.9, 2.62], [1.2, 2.5], [1.2, 2.05], [0, 2.05]], sides, rust, { sharp: 0.9 });
    w.turned(add(middle, [-0.5, 0, 0]), [1, 0, 0], [[0, 0.02], [0.1, 0.4], [0.9, 0.5], [1.2, 0.02]], 10, dark);
    for (let blades = 0; blades < 7; blades += 1) {
      const angle = (blades / 7) * Math.PI * 2;
      const way = [0, Math.cos(angle), Math.sin(angle)];
      w.bar(add(middle, way, 0.4), add(middle, way, 2.1), 0.5, 0.06, dark, { up: [0.6, -Math.sin(angle) * 0.8, Math.cos(angle) * 0.8] });
    }
    // The arm that holds it to the rail.
    w.bar([-2, -0.6, 1.4], [-3.4, -1.2, -5.4], 0.3, 0.3, dark);
  });
}

// The tubs with ferns and ivy, and the blades with the Vanguard's banners behind them.
export function buildPlanters(w) {
  const stone = PAINTS.dim();
  const tub = look("stone", [0.36, 0.36, 0.37]);
  const dark = look("leaf", [0.15, 0.185, 0.085]);
  PLANTERS.forEach(([x, z], place) => {
    const floor = LEVELS.lower;
    const toMiddle = Math.sign(-x);
    w.turned([x, floor, z], [0, 1, 0], [[0, 1.95], [0.28, 1.95], [0.36, 1.6], [1.7, 1.42], [2.1, 1.66], [2.6, 1.78], [2.75, 1.78], [2.75, 1.46], [2.5, 1.44], [2.5, 0.02]], 8, tub, { sharp: 0.8 });
    // Upright ribs on its corners.
    for (let side = 0; side < 8; side += 1) {
      const angle = (side / 8) * Math.PI * 2;
      const at = (radius, level) => {
        return [x + Math.cos(angle) * radius, floor + level, z + Math.sin(angle) * radius];
      };
      w.bar(at(1.66, 0.3), at(1.5, 1.75), 0.2, 0.16, stone, { up: [Math.cos(angle), 0, Math.sin(angle)] });
    }
    for (const [aside, before, high, size, seed] of [[0, 0, 2.6, 2.3, 1], [0.8, 0.3, 2.6, 1.7, 9], [-0.7, -0.5, 2.6, 1.7, 17], [-0.3, 0.9, 2.65, 1.5, 25], [0.4, -0.9, 2.65, 1.5, 33]]) {
      fern(w, [x + aside, floor + high, z + before], size, LEAVES, place + seed);
    }
    for (let side = 0; side < 8; side += 1) {
      const [one, two] = [side, side + 1].map((step) => {
        const angle = (step / 8) * Math.PI * 2;
        return [x + Math.cos(angle) * 1.8, floor + 2.8, z + Math.sin(angle) * 1.8];
      });
      const middle = ((side + 0.5) / 8) * Math.PI * 2;
      const way = [Math.cos(middle), 0, Math.sin(middle)];
      ivy(w, one, two, 1.7, way, dark, place * 8 + side + 40, 0.3);
      ivy(w, one, two, 1.9, [way[0] * 2.2, 0, way[2] * 2.2], IVY, place * 8 + side, 0.3);
    }
    // The low wall that ends the steps beside it.
    w.box([x + toMiddle * 1.7, -0.45, z - 1.3], [2.6, 1.9, 2.4], stone, "bottom");
    blade(w, [x + toMiddle * 1.7, 0.5, z - 1.3], [-x * 0.1, 1], 8.8);
  });
}

// The eight-sided kiosk with the Postmaster's and the Special Orders' counters.
export function buildKiosk(w) {
  const flares = [];
  const { x, z, radius } = KIOSK;
  const dark = look("steel", [0.24, 0.24, 0.27]);
  const roof = look("steel", [0.27, 0.29, 0.38]);
  const pale = look("stone", [0.74, 0.72, 0.7]);
  const inside = look("steel", [0.42, 0.2, 0.1], 0.1);
  const at = (step, far, y) => {
    const angle = ((step + 0.5) / 8) * Math.PI * 2;
    return [x + Math.cos(angle) * far, y, z + Math.sin(angle) * far];
  };
  // A round basin in the floor before it, half full of rain.
  flatRing(w, [x, 0.03, z], radius + 0.8, radius + 3, 0, Math.PI * 2, 32, look("water", [0.2, 0.22, 0.26]));
  roundWall(w, [x, z], [[radius + 3, 0.02], [radius + 3, 0.09], [radius + 3.4, 0.09], [radius + 3.4, 0.01]], 0, Math.PI * 2, 40, PAINTS.dim());
  roundWall(w, [x, z], [[radius + 0.86, 0.02], [radius + 0.86, 0.14], [radius - 0.4, 0.14]], 0, Math.PI * 2, 32, PAINTS.dim());
  for (let side = 0; side < 8; side += 1) {
    const isShut = side % 4 === 1;
    const wall = radius - 1.3;
    if (isShut) {
      // A shut side: grey plates between frames, with a sign drawn in thin lines.
      w.quad(at(side, wall, 0.14), at(side + 1, wall, 0.14), at(side + 1, wall, 2.8), at(side, wall, 2.8), dark);
      const angle = ((side + 1) / 8) * Math.PI * 2;
      const flat = wall * Math.cos(Math.PI / 8) + 0.04;
      signAt(w, [x + Math.cos(angle) * flat, 1.45, z + Math.sin(angle) * flat], [Math.cos(angle), Math.sin(angle)], 2.6, 2.1, "speaker", [0.42, 0.42, 0.45]);
      for (const share of [0.17, 0.83]) {
        const foot = at(side + share, wall * (1 - 0.055 * (1 - Math.abs(share - 0.5) * 2)) + 0.05, 0.14);
        w.bar(foot, add(foot, [0, 2.6, 0]), 0.16, 0.16, roof);
      }
    } else {
      // The counter, what lies on it, and the lit room behind.
      w.quad(at(side, wall + 0.2, 0.14), at(side + 1, wall + 0.2, 0.14), at(side + 1, wall + 0.34, 0.3), at(side, wall + 0.34, 0.3), dark);
      w.quad(at(side, wall + 0.34, 0.3), at(side + 1, wall + 0.34, 0.3), at(side + 1, wall + 0.38, 1.06), at(side, wall + 0.38, 1.06), pale);
      // A pale band over the opening.
      w.quad(at(side, wall + 0.34, 2.16), at(side + 1, wall + 0.34, 2.16), at(side + 1, wall + 0.42, 2.66), at(side, wall + 0.42, 2.66), pale);
      w.quad(at(side, wall + 0.34, 2.16), at(side + 1, wall + 0.34, 2.16), at(side + 1, wall - 0.2, 2.2), at(side, wall - 0.2, 2.2), dark);
      w.quad(at(side, wall + 0.34, 1.1), at(side + 1, wall + 0.34, 1.1), at(side + 1, wall - 0.5, 1.1), at(side, wall - 0.5, 1.1), PAINTS.grey());
      w.quad(at(side, wall - 0.5, 1.1), at(side + 1, wall - 0.5, 1.1), at(side + 1, wall - 0.5, 0.2), at(side, wall - 0.5, 0.2), inside);
      for (let thing = 0; thing < 4; thing += 1) {
        const share = 0.16 + thing * 0.22;
        const spot = add(at(side, wall - 0.1, 1.1), add(at(side + 1, wall - 0.1, 1.1), at(side, wall - 0.1, 1.1), -1), share);
        const colours = [[1, 0.62, 0.2], [0.25, 0.8, 1], [1, 0.5, 0.16]];
        const tint = colours[(thing + side) % 3];
        w.box(add(spot, [0, 0.15, 0]), [0.3, 0.3, 0.3], PAINTS.dark());
        w.box(add(spot, [0, 0.36, 0]), [0.24, 0.12, 0.24], look("lamp", tint, 0.42));
      }
      // A blue screen on the counter, and an orange one in the room.
      const share = 0.3 + 0.4 * (side % 2);
      const facingWay = [Math.cos(((side + 1) / 8) * Math.PI * 2), Math.sin(((side + 1) / 8) * Math.PI * 2)];
      signAt(w, at(side + share, wall + 0.02, 1.62), facingWay, 0.62, 0.5, "hologram", [0.1, 0.4, 0.6]);
      signAt(w, at(side + 1 - share, 2.62, 1.8), facingWay, 1, 0.8, "screen", [0.9, 0.5, 0.2]);
    }
    w.bar(at(side, wall + 0.1, 0.1), at(side, wall + 0.1, 2.9), 0.34, 0.34, dark);
    // Shelves full of parcels round the middle.
    w.quad(at(side, 2.5, 0.2), at(side + 1, 2.5, 0.2), at(side + 1, 2.5, 2.9), at(side, 2.5, 2.9), look("books", [0.6, 0.34, 0.16], 0.3));
    // The roof: two rows of plates that overlap, with a lamp under each edge.
    const lift = 0.14 * (side % 2);
    w.quad(at(side, radius + 1.1, 2.62 + lift), at(side + 1, radius + 1.1, 2.62 + lift), at(side + 1, 3.6, 3.8 + lift), at(side, 3.6, 3.8 + lift), roof);
    w.quad(at(side, radius + 1.1, 2.62 + lift), at(side + 1, radius + 1.1, 2.62 + lift), at(side + 1, radius + 1.1, 2.86 + lift), at(side, radius + 1.1, 2.86 + lift), dark);
    w.quad(at(side, radius + 1.05, 2.6 + lift), at(side + 1, radius + 1.05, 2.6 + lift), at(side + 1, 2.4, 2.9), at(side, 2.4, 2.9), look("steel", [0.3, 0.27, 0.26], 0.3));
    w.quad(at(side, 3.9, 3.7), at(side + 1, 3.9, 3.7), at(side + 1, 2.2, 4.5), at(side, 2.2, 4.5), roof);
    w.bar(at(side, radius + 1.12, 2.9 + lift), at(side, 3.4, 4.05), 0.2, 0.16, dark);
    if (side % 2 === 0) {
      const [one, two] = [at(side + 0.32, radius + 0.2, 2.6), at(side + 0.68, radius + 0.2, 2.6)];
      flares.push(tube(w, one, two, [1, 0.72, 0.42], 0.6, 0.1));
    }
  }
  w.turned([x, 4.3, z], [0, 1, 0], [[0, 2.3], [0.5, 2.3], [0.5, 1.9], [0.2, 1.86], [0.2, 0.02]], 16, dark);
  w.pipe([[x + 1, 4.6, z + 1], [x + 1, 6.4, z + 1]], 0.05, PAINTS.black());
  return flares;
}

// The tall six-sided terminals of the vaults: tall green windows in thick frames, and
// between them pale boards with the blue and white marks of the vaults.
export function buildVaults(w) {
  const body = look("stone", [0.72, 0.71, 0.7]);
  const dark = look("steel", [0.2, 0.2, 0.24]);
  const blue = look("cloth", [0.25, 0.2, 0.55]);
  const board = look("cloth", [0.6, 0.59, 0.66]);
  const glass = look("glass", [0.24, 0.34, 0.38]);
  const flares = [];
  for (const [x, z, turn] of VAULTS) {
    const at = (step, far, y) => {
      const angle = turn + ((step + 0.5) / 6) * Math.PI * 2;
      return [x + Math.cos(angle) * far, y, z + Math.sin(angle) * far];
    };
    w.turned([x, 0, z], [0, 1, 0], [[0, 2.2], [0.3, 2.2], [0.5, 1.96], [0.86, 1.86]], 6, dark, { sharp: 0.9 });
    w.turned([x, 0, z], [0, 1, 0], [[6.2, 1.8], [6.36, 2.14], [6.8, 2.22], [6.9, 2.1]], 6, body, { sharp: 0.9 });
    w.turned([x, 0, z], [0, 1, 0], [[6.9, 2.1], [6.96, 1.9], [7.2, 0.9], [7.2, 0.02]], 6, dark, { sharp: 0.9 });
    for (let side = 0; side < 6; side += 1) {
      const angle = turn + ((side + 1) / 6) * Math.PI * 2;
      const way = [Math.cos(angle), Math.sin(angle)];
      const wall = 1.76 * Math.cos(Math.PI / 6);
      const across = [-way[1], 0, way[0]];
      // A place on this side: how far aside, how high, and how far out of it.
      const on = (aside, high, out) => {
        return add([x + way[0] * (wall + out), high, z + way[1] * (wall + out)], across, -aside);
      };
      const face = (half, low, high, out) => {
        return [on(-half, low, out), on(half, low, out), on(half, high, out), on(-half, high, out)];
      };
      w.quad(at(side, 1.76, 0.5), at(side + 1, 1.76, 0.5), at(side + 1, 1.76, 6.3), at(side, 1.76, 6.3), dark);
      w.bar(at(side, 1.8, 0.4), at(side, 1.8, 6.3), 0.42, 0.26, body, { up: [way[0], 0, way[1]] });
      if (side % 2 === 0) {
        w.quad(...face(0.62, 0.9, 6.15, 0.05), blue);
        w.quad(...face(0.42, 2.9, 6.15, 0.08), board);
        for (let stripe = 0; stripe < 6; stripe += 1) {
          const low = 1.95 + stripe * 0.17;
          w.quad(...face(0.42, low, low + 0.045 + stripe * 0.012, 0.08), board);
        }
        sign(w, face(0.56, 0.96, 1.88, 0.08), "vault", [0.25, 0.2, 0.55]);
        for (const edge of [-0.56, 0.56]) {
          w.bar(on(edge, 0.9, 0.09), on(edge, 6.15, 0.09), 0.08, 0.08, dark, { up: [way[0], 0, way[1]] });
        }
      } else {
        // The window with its cut corners.
        const outline = [[-0.32, 2], [0.32, 2], [0.55, 2.28], [0.55, 5.62], [0.32, 5.9], [-0.32, 5.9], [-0.55, 5.62], [-0.55, 2.28]];
        const place = (index, out) => {
          return on(outline[index % 8][0], outline[index % 8][1], out);
        };
        const sheetOf = (list) => {
          return list.map((index) => {
            return [outline[index][0] * 0.8 + 0.35, outline[index][1]];
          });
        };
        for (const list of [[0, 1, 2, 7], [7, 2, 3, 6], [6, 3, 4, 5]]) {
          w.quad(...list.map((index) => {
            return place(index, 0.1);
          }), glass, sheetOf(list));
        }
        for (let index = 0; index < 8; index += 1) {
          w.bar(place(index, 0.12), place(index + 1, 0.12), 0.12, 0.16, body, { up: [way[0], 0, way[1]], hasEnds: true });
        }
        sign(w, face(0.3, 0.95, 1.35, 0.42), "screen", [0.9, 0.6, 0.2]);
        w.quad(...face(0.44, 0.5, 0.95, 0.42), dark);
        w.quad(on(-0.44, 0.95, 0.42), on(0.44, 0.95, 0.42), on(0.44, 1.7, 0.06), on(-0.44, 1.7, 0.06), dark);
        for (const edge of [-0.44, 0.44]) {
          w.quad(on(edge, 0.5, 0), on(edge, 0.5, 0.42), on(edge, 0.95, 0.42), on(edge, 1.7, 0.02), dark);
        }
        flares.push([...on(0, 1.15, 0.5), 0.9, 1, 0.6, 0.24, 0.12]);
      }
    }
  }
  return flares;
}

// The open stairs down to the Hall: their walls, the bridge over them and its sign.
export function buildStairwell(w) {
  const stone = PAINTS.dim();
  const inner = look("stone", [0.55, 0.51, 0.48], 0.55);
  const band = look("stone", [0.42, 0.1, 0.075], 0.5);
  const { side, front, back } = STAIRWELL;
  stairs(w, [0, 0, front], [0, LEVELS.crucible, back], side * 2, 26, look("paving", [0.56, 0.5, 0.48], 0.7));
  for (const edge of [-1, 1]) {
    w.quad([edge * side, LEVELS.crucible, back], [edge * side, LEVELS.crucible, front], [edge * side, 0, front], [edge * side, 0, back], inner);
    // The raised rim, and old red paint on the walls below.
    w.box([edge * (side + 0.26), 0.35, (front + back) / 2 - 0.2], [0.52, 0.7, front - back + 0.4], stone, "bottom");
    const wall = edge * (side - 0.03);
    const edgeOf = back + ((front - back) * 2.3) / -LEVELS.crucible;
    w.quad([wall, LEVELS.crucible, back], [wall, LEVELS.crucible + 2.3, edgeOf], [wall, LEVELS.crucible + 2.3, back], [wall, LEVELS.crucible + 2.3, back], band);
    w.railing([[edge * (side + 0.26), 0.7, front], [edge * (side + 0.26), 0.7, back + 3.6]], PAINTS.black(), { high: 0.5, step: 2.2, bars: 1 });
  }
  // The bridge.
  w.box([0, 0.1, back + 1.6], [side * 2, 0.5, 3.4], stone);
  w.railing([[-side, 0.35, back + 3.2], [side, 0.35, back + 3.2]], PAINTS.black(), { step: 1.1 });
  const flares = [];
  for (const edge of [-1, 1]) {
    flares.push(tube(w, [edge * 3, 0.4, back + 3.5], [edge * 3, 1.7, back + 3.5], [0.7, 0.85, 1], 0.75));
  }
  // Tall blue banners at the head of the stairs, each with a lamp at its foot.
  const blue = look("cloth", [0.24, 0.2, 0.52]);
  for (const edge of [-1, 1]) {
    const [near, far, z] = [edge * (side + 0.3), edge * (side + 1.7), front + 0.5];
    w.quad([near, 0.5, z], [far, 1.5, z + 0.2], [far, 8.6, z + 0.2], [near, 8.9, z], blue);
    // A slanted pole holds its lower corner, and a bar its top.
    w.bar([edge * (side + 0.4), 0.7, z - 2.6], [far, 1.5, z + 0.2], 0.08, 0.08, PAINTS.black());
    w.bar([edge * (side + 0.4), 0.7, z - 1.4], [near, 3.2, z], 0.08, 0.08, PAINTS.black());
    w.bar([near, 8.9, z], [far, 8.6, z + 0.2], 0.08, 0.08, PAINTS.black(), { hasEnds: true });
    for (const way of [-1, 1]) {
      const sheet = [[near + edge * 0.15, 2.4], [far - edge * 0.15, 2.4], [far - edge * 0.15, 3.7], [near + edge * 0.15, 3.7]].map(([x, y]) => {
        return [x, y, z + 0.1 + way * 0.12];
      });
      // Its picture is the right way round from both sides.
      let places = sheet;
      if (way * edge > 0) {
        places = [sheet[1], sheet[0], sheet[3], sheet[2]];
      }
      sign(w, places, "vanguard", [0.24, 0.2, 0.52]);
    }
    w.bar([near, 0, z], [near, 9.1, z], 0.09, 0.09, PAINTS.black());
    flares.push(tube(w, [near - edge * 0.2, 0.08, z + 0.7], [near - edge * 0.5, 0.08, z + 1.1], [1, 0.9, 0.75], 0.9));
  }
  // The blue arrow that shines over it.
  const places = [[-1.9, 1.7], [-0.6, 1.7], [-0.6, 2.7], [-1.9, 2.7]].map(([x, y]) => {
    return [x, y, back + 3.1];
  });
  w.quad(...places, look("lamp", [0.3, 0.68, 0.95], 0.4));
  flares.push([-1.25, 2.2, back + 3.2, 2.2, 0.3, 0.7, 1, 0.3]);
  tube(w, [-1.2, -0.3, back + 0.3], [1.2, -0.3, back + 0.3], [1, 0.8, 0.6], 0.8);
  return flares;
}

// The stalls at the edges: Bounties, the Gunsmith and the Cryptarch, with awnings over
// them, and the overgrown wall behind the paving.
export function buildStalls(w) {
  const flares = [];
  // Red leaves that the wind has left on the paving.
  for (let index = 0; index < 90 * (w.detail + 1); index += 1) {
    const [x, z] = [[-19.4, -13], [16.4, -14], [32, 5], [-25, -20], [30, -1]][index % 5];
    const angle = chanceAt(index, 1, 160) * Math.PI * 2;
    const far = 8.5 * Math.sqrt(chanceAt(index, 2, 160));
    const [middleX, middleZ] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
    if (Math.abs(middleX) < STAIRWELL.side + 0.8 && middleZ < STAIRWELL.front + 0.6) {
      continue;
    }
    const size = 0.05 + 0.06 * chanceAt(index, 3, 160);
    const turn = chanceAt(index, 4, 160) * 3;
    const [wayX, wayZ] = [Math.cos(turn) * size, Math.sin(turn) * size];
    w.quad([middleX - wayX, 0.03, middleZ - wayZ], [middleX + wayZ, 0.04, middleZ - wayX], [middleX + wayX, 0.06, middleZ + wayZ], [middleX - wayZ, 0.03, middleZ + wayX], look("cloth", [0.5, 0.14 + 0.14 * chanceAt(index, 5, 160), 0.08]));
  }
  const wall = PAINTS.stone();
  const canvas = PAINTS.orange();
  const wood = PAINTS.wood(0.8);
  // The wall in pieces, with hedges on top. It leaves open the ways to the Walk.
  for (const [from, to] of [[-38, -21.6], [21.6, 34]]) {
    const steps = Math.round((to - from) / 3);
    for (let index = 0; index < steps; index += 1) {
      const one = from + ((to - from) * index) / steps;
      const two = from + ((to - from) * (index + 1)) / steps;
      const [backOne, backTwo] = [arcAt(BACK.z, BACK.radius, one, -1), arcAt(BACK.z, BACK.radius, two, -1)];
      const high = 4.2 + 0.7 * (index % 2);
      w.quad([one, -0.1, backOne], [two, -0.1, backTwo], [two, high, backTwo], [one, high, backOne], wall);
      w.quad([one, high, backOne], [two, high, backTwo], [two, high, backTwo - 1.6], [one, high, backOne - 1.6], wall);
      w.quad([two, high, backTwo], [two, high - 0.9, backTwo], [two, high - 0.9, backTwo - 1.6], [two, high, backTwo - 1.6], wall);
      ivy(w, [one, high, backOne], [two, high, backTwo], 2.6, [0, 0, 1], IVY, index + 60);
      fern(w, [(one + two) / 2, high, backOne - 0.6], 1.2, LEAVES, index + 70, 4 + w.detail * 2);
    }
  }
  // Awnings between masts.
  function awning([x, y, z], wide, deep, cloth, drop = 0.8) {
    const rows = [];
    for (let step = 0; step <= 3; step += 1) {
      const line = [];
      for (let across = 0; across <= 5; across += 1) {
        const sag = Math.sin((across / 5) * Math.PI) * 0.3 + Math.sin((step / 3) * Math.PI) * 0.14;
        line.push([x + (across / 5 - 0.5) * wide, y - (drop * step) / 3 - sag, z + (deep * step) / 3]);
      }
      rows.push(line);
    }
    w.skin(rows, cloth);
    for (const side of [-0.5, 0.5]) {
      w.bar([x + side * wide, 0, z + deep], [x + side * wide, y - drop + 0.1, z + deep], 0.1, 0.1, PAINTS.black());
    }
  }
  awning([-20, 4, -28.4], 8, 5, canvas);
  awning([-28, 4.3, -24.8], 6, 4.4, canvas, 1);
  // The board with the bounties: a dark terminal with bright rows.
  w.box([-20, 1.1, -26.8], [4.6, 2.2, 0.7], PAINTS.dark());
  for (const shift of [-1.4, 0, 1.4]) {
    signAt(w, [-20 + shift, 1.5, -26.42], [0, 1], 1.1, 1, "screen", [0.9, 0.6, 0.2]);
  }
  flares.push([-20, 1.6, -26, 2, 1, 0.62, 0.3, 0.16]);
  crate(w, [-24.6, 0, -24.6], [1.4, 1.1, 1.1], PAINTS.grey(), 0.3);
  crate(w, [-25.8, 0, -23], [1, 0.8, 1], PAINTS.dark(), -0.4);

  // The Gunsmith: a long bench, racks of rifles on a boarded wall, a canvas and shields.
  const boards = look("wood", [0.3, 0.22, 0.18], 0.4);
  w.quad([24.4, 0, -22.4], [33.4, 0, -20.4], [33.4, 4.6, -20.4], [24.4, 4.6, -22.4], boards);
  w.quad([24.4, 0, -22.4], [23.8, 0, -18.6], [23.8, 4.6, -18.6], [24.4, 4.6, -22.4], boards);
  // The roof over it, on two thick posts.
  w.skin([[4.6, 0], [4.95, 0]].map(([level]) => {
    return [[23.9, level, -23], [34.6, level, -20.8], [34.2, level, -13.6], [22.6, level, -15.8]];
  }), PAINTS.dim(0.8), { isRound: true });
  w.quad([23.9, 4.6, -23], [34.6, 4.6, -20.8], [34.2, 4.6, -13.6], [22.6, 4.6, -15.8], look("wood", [0.2, 0.16, 0.15], 0.2));
  w.quad([23.9, 4.95, -23], [34.6, 4.95, -20.8], [34.2, 4.95, -13.6], [22.6, 4.95, -15.8], look("lawn", [0.3, 0.31, 0.15]));
  for (const [x, z] of [[23.2, -16.2], [33.4, -14.2]]) {
    w.box([x, 2.3, z], [0.6, 4.6, 0.6], PAINTS.dim(0.8), "top bottom");
  }
  ivy(w, [22.6, 4.9, -15.8], [34.2, 4.9, -13.6], 1.1, [0, 0, 1], IVY, 88, 0.6);
  // The great hanging cloth, and racks at both its sides.
  w.skin([4.4, 3, 1.4].map((level, row) => {
    return [0, 1, 2, 3, 4].map((step) => {
      return [27.7 + step * 0.55, level, -21.55 + step * 0.12 + 0.12 * (step % 2) + row * 0.05];
    });
  }), look("cloth", [0.5, 0.38, 0.24], 0.4));
  signAt(w, [28.8, 2.9, -21.05], [-0.22, 1], 1.5, 1.7, "ring", [0.5, 0.38, 0.24], 0.4);
  rack(w, [24.5, 0, -20.4], [1, 0.1], [2.6, 2.4], 11, 0.4);
  rack(w, [32.8, 0, -19.6], [-1, 0.4], [1.8, 2.8], 13, 0.4);
  slab(w, 25.6, 31.4, -18.8, -15.6, 0.02, look("rug", [0.42, 0.12, 0.09], 0.5));
  table(w, [28, 0, -17.6], [5, 1.02, 1], PAINTS.dark(0.8), 0.2);
  for (let index = 0; index < 30; index += 1) {
    // Rifles hang on both sides of the cloth, in five rows.
    let x = 25.1 + (index % 3) * 0.86;
    if (index % 6 > 2) {
      x = 30.6 + (index % 3) * 0.86;
    }
    const z = -22.1 + (x - 25) * 0.222;
    const y = 1.4 + 0.56 * Math.floor(index / 6);
    w.box([x, y, z], [0.7, 0.08, 0.07], PAINTS.grey(0.6));
    w.box([x - 0.24, y - 0.1, z], [0.12, 0.18, 0.06], PAINTS.wood(0.6));
    w.box([x + 0.02, y - 0.09, z], [0.07, 0.14, 0.05], PAINTS.black(0.6));
  }
  for (let index = 0; index < 5; index += 1) {
    w.box([26.2 + index * 0.9, 1.1, -17.7 + index * 0.18], [0.62, 0.1, 0.12], PAINTS.grey(0.8));
  }
  crate(w, [32, 0, -17.6], [1.4, 1.5, 1.2], wood, -0.2);
  crate(w, [31.6, 0, -15.8], [1, 0.9, 1], PAINTS.dark(), 0.5);
  for (const [x, z] of [[25.6, -18.4], [28.4, -17.8], [31.2, -17.2]]) {
    flares.push(tube(w, [x, 4.44, z], [x + 1.7, 4.44, z + 0.36], [1, 0.86, 0.66], 0.8));
  }

  // The Cryptarch: a red tent beside the right door, tables with engrams, paper lamps.
  const red = look("cloth", [0.2, 0.026, 0.03], 0.08);
  w.skin([[[31.4, 3.4, -5], [31.4, 3.1, -1], [31.4, 3.4, 2.6]], [[35, 4.5, -5], [35, 4.2, -1], [35, 4.5, 2.6]], [[38.4, 4.8, -5], [38.4, 4.5, -1], [38.4, 4.8, 2.6]]], red);
  w.quad([38, 0, -4.8], [38.2, 0, 2.6], [38.2, 4.6, 2.6], [38, 4.6, -4.8], red);
  w.quad([31.6, 0, -5], [38, 0, -5], [38, 4.6, -5], [31.6, 3.4, -5], red);
  for (const z of [-5, 2.6]) {
    w.bar([31.4, 0, z], [31.4, 3.5, z], 0.12, 0.12, PAINTS.wood());
  }
  table(w, [33, 0, 0.2], [1.3, 0.95, 3.4], look("wood", [0.42, 0.32, 0.24], 0.4), 0.1);
  w.box([33, 0.5, 0.2], [1.2, 0.9, 3.2], look("cloth", [0.38, 0.05, 0.05], 0.36), "bottom top");
  // Heavy curtains hang behind it, from the roof of the tent to its floor.
  for (const [from, to] of [[-4.7, -2.7], [1.3, 2.5]]) {
    w.skin([4.4, 2.2, 0.05].map((level, row) => {
      return [0, 1, 2, 3, 4, 5, 6].map((step) => {
        return [35.2 + 0.16 * (step % 2) + row * 0.06, level, from + ((to - from) * step) / 6 * (1 - 0.1 * (row % 2))];
      });
    }), look("cloth", [0.34, 0.045, 0.05], 0.12));
  }
  // The gold sign on the cloth of the counter, and on the hangings behind it.
  const gold = look("cloth", [0.85, 0.47, 0.14], 0.4);
  w.quad([32.36, 0.5, -0.34], [32.36, 0.08, 0.2], [32.36, 0.5, 0.74], [32.36, 0.92, 0.2], gold);
  for (const z of [-1.9, 0.9]) {
    w.quad([37.74, 3, z - 0.24], [37.74, 2.7, z], [37.74, 3, z + 0.24], [37.74, 3.3, z], gold);
  }
  for (let index = 0; index < 5; index += 1) {
    const tints = [[0.7, 0.3, 1], [0.3, 0.6, 1], [0.3, 0.9, 0.5]];
    const spot = [32.7 + 0.5 * (index % 2), 1.12, -1 + index * 0.6];
    w.turned(add(spot, [0, -0.16, 0]), [0, 1, 0], [[0, 0.04], [0.16, 0.17], [0.32, 0.04]], 6, look("lamp", tints[index % 3], 0.16));
  }
  crate(w, [36.4, 0, -3.4], [1.5, 1.1, 1.1], wood, 0.2);
  crate(w, [36.4, 1.1, -3.4], [1.1, 0.8, 0.9], wood, -0.1);
  w.quad([37.8, 0.2, -2.6], [37.9, 0.2, 1.6], [37.9, 2.6, 1.6], [37.8, 2.6, -2.6], look("books", [0.4, 0.3, 0.2], 0.4));
  slab(w, 31.8, 36.4, -4, 2, 0.02, look("rug", [0.3, 0.06, 0.055], 0.3));
  // Paint pots piled up beside the counter.
  for (const [x, z, level] of [[32.4, -2.4, 0], [32.9, -2.7, 0], [32.5, -3, 0], [33.4, -2.5, 0], [32.7, -2.7, 0.44], [33.2, -2.6, 0.44]]) {
    w.turned([x, level, z], [0, 1, 0], [[0, 0.02], [0, 0.22], [0.4, 0.22], [0.42, 0.02]], [8, 10, 12][w.detail], look("steel", [0.52, 0.42, 0.36], 0.6));
    w.turned([x, level + 0.12, z], [0, 1, 0], [[0, 0.225], [0.18, 0.225]], [8, 10, 12][w.detail], look("cloth", [0.6, 0.1, 0.08], 0.6));
  }
  // Blue boards with goods behind the counter, and crates with a pale sign on each.
  for (const level of [1.1, 1.9, 2.7]) {
    w.box([36.2, level, 0.9], [0.9, 0.08, 2.6], look("steel", [0.25, 0.36, 0.44], 0.2));
    for (let index = 0; index < 4; index += 1) {
      const z = -0.05 + index * 0.62;
      const size = 0.3 + 0.2 * chanceAt(index, Math.round(level * 10), 171);
      const goods = [wood, look("lamp", [1, 0.5, 0.1], 0.3), look("steel", [0.4, 0.13, 0.1], 0.2), PAINTS.dark(0.3)];
      w.box([36, level + 0.04 + size / 2, z], [0.5, size, 0.44], goods[(index + Math.round(level)) % 4], "bottom");
    }
  }
  for (const [x, y, z] of [[35.62, 0.55, -3.3], [35.82, 1.5, -3.4]]) {
    w.quad([x, y - 0.2, z], [x, y, z + 0.2], [x, y + 0.2, z], [x, y, z - 0.2], look("cloth", [0.75, 0.68, 0.6], 0.4));
  }
  for (const [x, z] of [[31.5, -2.4], [31.5, 1.2], [34, 3], [37, 3.4]]) {
    w.turned([x, 2.5, z], [0, 1, 0], [[0, 0.16], [0.08, 0.24], [0.5, 0.24], [0.58, 0.16]], 8, look("lamp", [1, 0.32, 0.18], 0.42));
    w.bar([x, 3.08, z], [x, 3.7, z], 0.02, 0.02, PAINTS.black());
    flares.push([x, 2.78, z, 1.2, 1, 0.36, 0.2, 0.2]);
  }
  flares.push(...buildPlazaClutter(w));
  return flares;
}

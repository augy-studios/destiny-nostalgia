// Explore: the right side of the plaza in the Tower of the first Destiny: the high
// face of the Hangar's building, tall panes of old glass between fins of concrete, the
// gate with its red drapes at the top of wide steps, and the Cryptarch's tent.
import { LEVELS, RIGHT_DOOR } from "./tower-one-plan.js";
import { PAINTS, crate, look, signAt, slab, stairs, table, tube } from "./tower-one-parts.js";
import { chanceAt } from "./spacewalk-welder.js";

// How high the face is, how far its foot and its top stand out, and how deep it is.
const FACE = { high: 23, foot: 0.4, top: 1.8, deep: 5 };
// The gate: half its width at the steps and at its head, and how high it is. The
// opening to the way down stands behind it.
const GATE = { low: 4.7, head: 3, high: 8.6, half: 3.4, top: 5.5 };
// Where the fins stand, from the City inwards. The gate is in the third bay.
const BAYS = [20, 16.2, 12.4, 1.6, -1.8, -5.4, -9, -12.8, -16.8, -20.8, -25];
const GATE_BAY = 2;

// A place on the line of the face, for a z.
function faceAt(line, z) {
  let [low, high] = [0, 1];
  for (let step = 0; step < 18; step += 1) {
    const middle = (low + high) / 2;
    if (line(middle)[1] > z) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return line(low)[0];
}

// The gate: a splayed recess with red drapes on both sides, a truss of lamps over it,
// and the wide steps.
function buildGate(w, flares) {
  const { x, z } = RIGHT_DOOR;
  const { low, head, high, half, top } = GATE;
  const steel = PAINTS.dark();
  const drape = look("cloth", [0.62, 0.1, 0.085], 0.7);
  const folds = [6, 10, 14][w.detail];
  for (const side of [-1, 1]) {
    // The drape goes from the outer edge back to the frame of the opening.
    w.skin([0, 0.5, 1].map((level) => {
      return Array.from({ length: folds + 1 }, (unused, step) => {
        const share = step / folds;
        const out = low + (head - low) * level;
        const aside = out + (half + 0.1 - out) * share + 0.08 * (step % 2) * (1 - level * 0.6);
        return [x - 1 + 2.1 * share, high * level, z + side * aside];
      });
    }), drape);
    // Its stone frame, and a pole with a slim red banner at the foot of the steps.
    w.bar([x - 1.1, -0.1, z + side * (low + 0.3)], [x - 1.1, high + 0.4, z + side * (head + 0.3)], 0.6, 0.7, PAINTS.stone(), { up: [1, 0, 0] });
    w.bar([x - 6.2, 0, z + side * 5.4], [x - 6.2, 5.8, z + side * 5.4], 0.14, 0.14, PAINTS.black(), { up: [1, 0, 0] });
    w.quad([x - 6.1, 0.8, z + side * 5.4], [x - 5.2, 0.8, z + side * 5.4], [x - 5.2, 5.6, z + side * 5.4], [x - 6.1, 5.6, z + side * 5.4], look("cloth", [0.6, 0.09, 0.08]));
  }
  // Over the opening it is dark, with the lamp of the way down.
  w.quad([x + 1.1, top, z - half - 0.2], [x + 1.1, top, z + half + 0.2], [x + 1.1, high, z + head], [x + 1.1, high, z - head], look("cloth", [0.5, 0.085, 0.075], 0.45));
  for (const side of [-1, 1]) {
    w.quad([x + 1.1, LEVELS.door, z + side * half], [x + 1.6, LEVELS.door, z + side * half], [x + 1.6, top, z + side * half], [x + 1.1, top, z + side * half], look("stone", [0.3, 0.2, 0.18], 0.4));
  }
  w.quad([x - 1, high, z - head], [x - 1, high, z + head], [x + 1.1, high, z + head], [x + 1.1, high, z - head], look("cloth", [0.4, 0.07, 0.06], 0.3));
  flares.push(tube(w, [x + 0.9, 5.3, z - 1.4], [x + 0.9, 5.3, z + 1.4], [1, 0.74, 0.5], 0.8, 0.14));
  // The round sign on the right drape.
  signAt(w, [x - 0.66, 3.9, z + 3.62], [-1, -0.34], 1.7, 1.7, "monarchy", [0.62, 0.1, 0.085], 0.7);

  // The truss: a fan of bars that hangs on two lines, with lamps along its edge.
  const tip = [x - 4.4, high + 0.1];
  const ribs = [5, 7, 9][w.detail];
  for (let index = 0; index < ribs; index += 1) {
    const share = index / (ribs - 1) - 0.5;
    w.bar([x - 0.9, high + 1.3, z + share * 5], [tip[0], tip[1], z + share * 8.4], 0.1, 0.14, steel);
    w.bar([x - 0.9, high + 0.5, z + share * 5], [tip[0], tip[1] - 0.1, z + share * 8.4], 0.07, 0.07, steel);
  }
  for (const [share, thick] of [[1, 0.18], [0.62, 0.1], [0.3, 0.1]]) {
    const [atX, atY, wide] = [x - 0.9 + (tip[0] - x + 0.9) * share, high + 1.3 + (tip[1] - high - 1.3) * share, 2.5 + 1.7 * share];
    w.bar([atX, atY, z - wide], [atX, atY, z + wide], thick, thick, steel, { hasEnds: true });
  }
  for (const side of [-1, 1]) {
    w.bar([x + 0.6, 14.4, z + side * 1.8], [tip[0] + 0.4, tip[1] + 0.1, z + side * 3.6], 0.06, 0.06, steel);
  }
  for (const share of [-0.8, -0.3, 0.3, 0.8]) {
    const at = [tip[0], tip[1] - 0.2, z + share * 4];
    w.box(at, [0.3, 0.16, 0.5], look("lamp", [1, 0.84, 0.62], 0.9), "top");
    flares.push([...at, 1.5, 1, 0.8, 0.56, 0.4]);
  }

  // The steps between two low walls, and the floor before the opening.
  stairs(w, [x - 6, 0, z], [x - 1, LEVELS.door, z], 8.8, 10, look("stone", [0.66, 0.62, 0.59]), PAINTS.stone());
  slab(w, x - 1, x + 1.2, z - low, z + low, LEVELS.door, PAINTS.paving(0.6));
  for (const side of [-1, 1]) {
    w.box([x - 3.6, 0.5, z + side * 4.72], [5.2, 1.7, 0.6], PAINTS.stone(), "bottom");
  }
}

// The long blue awnings with goods in their shade, between the gate and the back.
function buildAwnings(w) {
  const blue = look("cloth", [0.17, 0.21, 0.37]);
  const steel = PAINTS.dark();
  for (const [from, to, atX, turn] of [[-8.6, -13.4, 34.6, 0.3], [-13.8, -18, 33.2, 0.36]]) {
    const at = (share, out, high) => {
      const z = from + (to - from) * share;
      return [atX + out + (z - from) * turn, high, z];
    };
    w.skin([[-1.6, 2.1], [-1.5, 2.5], [0.4, 3], [2, 3.1]].map(([out, high]) => {
      return [0, 0.25, 0.5, 0.75, 1].map((share) => {
        return at(share, out, high - 0.12 * Math.sin(share * Math.PI));
      });
    }), blue);
    for (const share of [0.03, 0.5, 0.97]) {
      w.bar(at(share, -1.4, 0), at(share, -1.4, 2.4), 0.1, 0.1, steel, { up: [1, 0, 0] });
    }
    w.bar(at(0.05, -1, 0.9), at(0.95, -1, 0.9), 0.1, 0.8, steel, { hasEnds: true });
    for (let index = 0; index < 3; index += 1) {
      crate(w, at(0.2 + index * 0.3, 0.2, 0), [1.1, 0.7 + 0.5 * chanceAt(index, Math.round(-from), 190), 0.9], [PAINTS.dark(0.5), PAINTS.wood(0.5), look("steel", [0.22, 0.28, 0.42], 0.5)][index], 0.3);
    }
  }
}

// The Hangar's building as it looks from the plaza.
export function buildRightFront(w, line) {
  const flares = [];
  const stone = look("stone", [0.64, 0.61, 0.57]);
  const steel = look("steel", [0.27, 0.3, 0.4]);
  const pane = look("pane", [0.41, 0.48, 0.47]);
  const { high, foot, top, deep } = FACE;
  const places = BAYS.map((z) => {
    return [faceAt(line, z), z];
  });
  const on = (index, out, level) => {
    return [places[index][0] + out, level, places[index][1]];
  };
  const slant = (level) => {
    return foot + ((top - foot) * level) / high;
  };
  for (let index = 0; index < places.length - 1; index += 1) {
    if (index === GATE_BAY) {
      // Panes beside the gate and above it.
      const { z } = RIGHT_DOOR;
      const x = RIGHT_DOOR.x - 1;
      for (const [edge, side] of [[index, 1], [index + 1, -1]]) {
        w.quad(on(edge, 0.4, 0), [x, 0, z + side * GATE.low], [x, GATE.high, z + side * GATE.head], on(edge, slant(GATE.high), GATE.high), pane);
      }
      w.quad(on(index, slant(GATE.high), GATE.high), on(index + 1, slant(GATE.high), GATE.high), on(index + 1, top, high), on(index, top, high), pane);
      w.quad([x, GATE.high, z + GATE.head], [x, GATE.high, z - GATE.head], on(index + 1, slant(GATE.high), GATE.high), on(index, slant(GATE.high), GATE.high), stone);
    } else {
      w.quad(on(index, 0, -0.2), on(index + 1, 0, -0.2), on(index + 1, 0, 1), on(index, 0, 1), steel);
      w.quad(on(index, 0, 1), on(index + 1, 0, 1), on(index + 1, slant(1), 1), on(index, slant(1), 1), steel);
      w.quad(on(index, slant(1), 1), on(index + 1, slant(1), 1), on(index + 1, top, high), on(index, top, high), pane);
      // A ledge with a rail runs along it over the stalls.
      w.bar(on(index, -0.2, 3.4), on(index + 1, -0.2, 3.4), 0.9, 0.16, steel);
      w.bar(on(index, -0.5, 4.4), on(index + 1, -0.5, 4.4), 0.07, 0.07, steel);
    }
    // The thick edge at the top, its roof, and the back down to the flat roof.
    w.quad(on(index, top, high), on(index + 1, top, high), on(index + 1, 0.4, high + 0.8), on(index, 0.4, high + 0.8), stone);
    w.quad(on(index, 0.4, high + 0.8), on(index + 1, 0.4, high + 0.8), on(index + 1, 0.4, high + 2), on(index, 0.4, high + 2), stone);
    w.quad(on(index, 0.4, high + 2), on(index + 1, 0.4, high + 2), on(index + 1, deep, high + 2), on(index, deep, high + 2), PAINTS.dim());
    w.quad(on(index, deep, high + 2), on(index + 1, deep, high + 2), on(index + 1, deep, 13), on(index, deep, 13), PAINTS.dim());
  }
  for (const index of [0, places.length - 1]) {
    w.quad(on(index, 0, -0.2), on(index, deep, -0.2), on(index, deep, high + 2), on(index, 0.4, high + 2), stone);
  }
  // The fins between the panes, and two great ones that lean together over the gate.
  for (let index = 0; index < places.length; index += 1) {
    if (index === GATE_BAY || index === GATE_BAY + 1) {
      const lean = (index - GATE_BAY - 0.5) * 2.4;
      w.skin([[-0.2, 1.5, 0.75], [GATE.high, 0.9, 0.6], [high + 1.2, 0.3, 0.42]].map(([level, out, half]) => {
        const z = places[index][1] + (lean * Math.max(level, 0)) / high;
        const x = places[index][0] + slant(Math.max(level, 0));
        return [[x + 0.3, level, z + half], [x - out, level, z + half * 0.7], [x - out, level, z - half * 0.7], [x + 0.3, level, z - half]];
      }), stone);
    } else {
      w.bar(on(index, 0.05, 0.4), on(index, top - 0.35, high + 0.4), 0.36, 0.9, stone, { up: [0, 0, 1] });
    }
  }
  buildGate(w, flares);
  buildAwnings(w);

  // Where the building ends towards the City a tall pale blade bends over the edge.
  const blade = [[-3, 39.4, 22.4, 1.5], [4, 38.2, 22.6, 1.35], [10, 38, 23, 1.1], [16, 39, 23.8, 0.7], [21, 41, 25, 0.2]];
  w.skin(blade.map(([level, x, z, half]) => {
    return [[x - half, level, z + 0.3], [x, level, z - 0.35], [x + half * 1.6, level, z - 0.2], [x + half * 1.2, level, z + 0.6]];
  }), look("stone", [0.72, 0.7, 0.68]), { isRound: true });
  w.quad([34, -0.2, 20.2], [42, -0.2, 20.2], [41, -2.6, 24.6], [36, -2.6, 24.6], PAINTS.dim());
  return flares;
}

// The Cryptarch: a tent of red cloth that is dark inside, a counter with a gold sign,
// lanterns, barrels in a row, and red leaves blown together before it.
export function buildCryptarch(w) {
  const flares = [];
  const [front, back, left, right] = [31.6, 37.4, -7, 0.4];
  const middle = (left + right) / 2;
  const red = look("cloth", [0.44, 0.045, 0.048], 0.18);
  const dark = look("cloth", [0.24, 0.028, 0.034], 0.1);
  const black = look("cloth", [0.09, 0.02, 0.024], 0.04);
  const gold = look("cloth", [0.82, 0.46, 0.13], 0.34);
  const wood = PAINTS.wood(0.5);
  const parts = [5, 8, 12][w.detail];
  // One hanging cloth between two places, gathered in folds and shorter at one end.
  const drape = ([fromX, fromZ], [toX, toZ], high, [low, toLow], paint) => {
    const size = Math.max(Math.hypot(toX - fromX, toZ - fromZ), 0.01);
    const across = [-(toZ - fromZ) / size, (toX - fromX) / size];
    w.skin([0, 0.5, 1].map((down) => {
      return Array.from({ length: parts + 1 }, (unused, step) => {
        const share = step / parts;
        const out = 0.1 * (step % 2) * (0.5 + down);
        const end = low + (toLow - low) * share * share;
        return [fromX + (toX - fromX) * share + across[0] * out, high + (end - high) * down, fromZ + (toZ - fromZ) * share + across[1] * out];
      });
    }), paint);
  };
  // Drapes all round: the back, both sides, and swags at both ends of the front.
  drape([back, left], [back, right], 4.6, [0, 0], black);
  drape([front + 0.3, left], [back, left], 4.1, [0, 0], dark);
  drape([front + 0.3, right], [back, right], 4.1, [0, 0], dark);
  drape([front + 0.1, left + 0.1], [front + 0.4, left + 2.2], 3.7, [0.2, 2.9], red);
  drape([front + 0.1, right - 0.1], [front + 0.4, right - 1.5], 3.7, [0.6, 3], red);
  // Two narrow hangings behind the counter, each with a gold sign.
  for (const z of [middle - 1.7, middle + 1.7]) {
    drape([back - 1.6, z - 0.55], [back - 1.6, z + 0.55], 4.3, [0.3, 0.3], dark);
    w.quad([back - 1.74, 3, z - 0.3], [back - 1.74, 2.62, z], [back - 1.74, 3, z + 0.3], [back - 1.74, 3.38, z], gold);
  }
  // The roof, with a straight red edge over the front.
  w.skin([[front - 0.5, 3.8], [front + 2, 4.3], [back + 0.3, 4.7]].map(([x, high]) => {
    return [0, 1, 2, 3, 4].map((step) => {
      return [x, high - 0.16 * Math.sin((step / 4) * Math.PI), left - 0.3 + ((right - left + 0.6) * step) / 4];
    });
  }), look("cloth", [0.34, 0.04, 0.045], 0.3));
  w.quad([front - 0.5, 3.42, left - 0.3], [front - 0.5, 3.42, right + 0.3], [front - 0.5, 3.8, right + 0.3], [front - 0.5, 3.8, left - 0.3], red);
  for (const z of [left - 0.2, right + 0.2]) {
    w.bar([front - 0.4, 0, z], [front - 0.4, 3.8, z], 0.13, 0.13, wood, { up: [1, 0, 0] });
  }
  // The counter with a cloth and the great gold sign, engrams, and a side table.
  table(w, [33, 0, middle + 0.9], [1.3, 1, 3.2], look("wood", [0.5, 0.42, 0.34], 0.5), 0);
  w.quad([32.3, 0.12, middle - 0.4], [32.3, 0.12, middle + 2.2], [32.3, 0.98, middle + 2.2], [32.3, 0.98, middle - 0.4], red);
  const signZ = middle + 1.3;
  w.quad([32.26, 0.53, signZ - 0.42], [32.26, 0.11, signZ], [32.26, 0.53, signZ + 0.42], [32.26, 0.95, signZ], gold);
  for (let index = 0; index < 4; index += 1) {
    const tints = [[0.7, 0.3, 1], [0.3, 0.6, 1], [0.3, 0.9, 0.5]];
    w.turned([32.8 + 0.4 * (index % 2), 1, middle + index * 0.6], [0, 1, 0], [[0, 0.03], [0.13, 0.14], [0.26, 0.03]], 6, look("lamp", tints[index % 3], 0.14));
  }
  table(w, [33.4, 0, left + 1.6], [1.4, 0.8, 2.4], red, 0);
  crate(w, [33.4, 0.8, left + 1.3], [0.8, 0.5, 0.7], wood, 0.2);
  crate(w, [35.4, 0, left + 1.1], [1.4, 1, 1.1], wood, 0.1);
  crate(w, [35.4, 1, left + 1.1], [1.1, 0.7, 0.9], wood, -0.1);
  w.quad([32.98, 0.92, left + 1.36], [32.98, 1.08, left + 1.2], [32.98, 1.24, left + 1.36], [32.98, 1.08, left + 1.52], gold);
  slab(w, 31.8, 37, left + 0.2, right - 0.2, 0.02, look("rug", [0.24, 0.05, 0.05], 0.25));
  // Two amber screens beside the counter.
  for (const [high, z, size] of [[2.3, right - 0.9, 0.5], [2.1, right - 0.3, 0.62]]) {
    w.box([32, high, z], [0.06, size, size], look("lamp", [1, 0.56, 0.1], 0.36));
  }
  flares.push([31.9, 2.2, right - 0.6, 1.4, 1, 0.56, 0.14, 0.2]);
  // Red paper lanterns.
  for (const [x, z] of [[31, left + 0.1], [31.3, left - 1.1], [31, right - 0.1], [33.4, middle - 0.8]]) {
    w.turned([x, 2.6, z], [0, 1, 0], [[0, 0.12], [0.06, 0.2], [0.56, 0.2], [0.62, 0.12]], [6, 8, 10][w.detail], look("lamp", [1, 0.2, 0.12], 0.42));
    w.bar([x, 3.2, z], [x, 3.8, z], 0.02, 0.02, PAINTS.black());
    flares.push([x, 2.9, z, 1.5, 1, 0.26, 0.14, 0.24]);
  }
  // Pale barrels with red lids, in two rows and a third on top.
  for (let index = 0; index < 8; index += 1) {
    const [x, z, y] = [[32, 0.8, 0], [32, 1.38, 0], [32, 1.96, 0], [32.7, 0.8, 0], [32.7, 1.38, 0], [32.7, 1.96, 0], [32.7, 1.09, 0.72], [32.7, 1.67, 0.72]][index];
    const sides = [7, 10, 12][w.detail];
    w.turned([x, y, z], [0, 1, 0], [[0, 0.23], [0.32, 0.28], [0.62, 0.24]], sides, look("wood", [0.66, 0.55, 0.45], 0.7));
    w.turned([x, y, z], [0, 1, 0], [[0.62, 0.26], [0.7, 0.22], [0.72, 0.02]], sides, look("steel", [0.62, 0.08, 0.07], 0.7));
  }
  // The leaves lie thick here, all over each other.
  for (let index = 0; index < 90 * (w.detail + 1); index += 1) {
    const far = 4.2 * chanceAt(index, 11, 191) * chanceAt(index, 17, 191);
    const [x, z] = [32 - far, left + 1 + (right - left + 1) * chanceAt(index, 12, 191)];
    const size = 0.07 + 0.07 * chanceAt(index, 13, 191);
    const turn = chanceAt(index, 14, 191) * 3;
    const [wayX, wayZ] = [Math.cos(turn) * size, Math.sin(turn) * size];
    const lift = 0.025 + 0.03 * chanceAt(index, 15, 191);
    w.quad([x - wayX, lift, z - wayZ], [x + wayZ * 0.6, lift + 0.01, z - wayX * 0.6], [x + wayX, lift + 0.02, z + wayZ], [x - wayZ * 0.6, lift, z + wayX * 0.6], look("cloth", [0.62, 0.12 + 0.24 * chanceAt(index, 16, 191), 0.06]));
  }
  return flares;
}

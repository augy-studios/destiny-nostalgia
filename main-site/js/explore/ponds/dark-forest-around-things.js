// Explore: what people left behind in the Dark Forest (see dark-forest-around.js): the
// pylon on the ridge, the box wagon that hangs nose down in the wood, a hut on its side, a
// shed, crates, poles, and cars that the moss has taken. All old, bent and overgrown. The
// tank wagon is in dark-forest-around-tank.js.

import { CLEARING, PYLON, WAGON } from "./dark-forest-around-plan.js";
import { addSkin } from "./dark-forest-around-stone.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";

const IRON = 3;
const RUST_RED = [0.115, 0.048, 0.036];
const OLD_YELLOW = [0.145, 0.108, 0.050];
const GREY = [0.105, 0.125, 0.130];
const DARK = [0.040, 0.048, 0.050];

// A place to build at: turns and tips what is built round it. `pitch` lifts the +x end,
// `roll` tips it over its long side.
function makeFrame(place, turn, pitch, roll) {
  return function inWorld([pointX, pointY, pointZ]) {
    const rolledY = pointY * Math.cos(roll) - pointZ * Math.sin(roll);
    const rolledZ = pointY * Math.sin(roll) + pointZ * Math.cos(roll);
    const tippedX = pointX * Math.cos(pitch) - rolledY * Math.sin(pitch);
    const tippedY = pointX * Math.sin(pitch) + rolledY * Math.cos(pitch);
    return [place[0] + tippedX * Math.cos(turn) + rolledZ * Math.sin(turn), place[1] + tippedY, place[2] - tippedX * Math.sin(turn) + rolledZ * Math.cos(turn)];
  };
}

// A straight or slightly bent bar between two places, `sides` corners round.
export function addBar(basket, frame, from, to, thick, look, sides = 4) {
  const way = [0, 1, 2].map((side) => { return to[side] - from[side]; });
  const long = Math.hypot(way[0], way[1], way[2]);
  let one = [way[1], -way[0], 0];
  if (Math.hypot(way[0], way[1]) < long * 0.2) {
    one = [0, way[2], -way[1]];
  }
  const size = Math.hypot(one[0], one[1], one[2]);
  one = one.map((part) => { return part / size; });
  const two = [way[1] * one[2] - way[2] * one[1], way[2] * one[0] - way[0] * one[2], way[0] * one[1] - way[1] * one[0]].map((part) => { return part / long; });
  let steps = 1;
  let curve = 0;
  if (look.steps !== undefined) {
    steps = look.steps;
    curve = look.bend;
  }
  addSkin(basket, steps, sides, (row, column) => {
    const share = row / steps;
    const angle = (column / sides) * Math.PI * 2 + 0.785;
    const bend = curve * Math.sin(share * Math.PI);
    return frame([0, 1, 2].map((side) => { return from[side] + way[side] * share + one[side] * (Math.cos(angle) * thick + bend) + two[side] * Math.sin(angle) * thick; }));
  }, (row, column) => { return { mark: [look.kind, 255 * look.moss, 235, 0], paint: look.paint, uv: [column * thick * 2, row * long / steps] }; }, true);
}

// A box with worn round edges, dents and bent walls: `size` its half length, height and
// depth. `ribs`: how deep the folds in its long walls are.
function addWornBox(basket, frame, middle, size, look) {
  const rows = look.rows;
  const columns = 24;
  addSkin(basket, rows + 2, columns, (row, column) => {
    // The first and the last row close the ends.
    const inner = Math.max(0, Math.min(rows, row - 1)) / rows;
    let wide = 1;
    if (row === 0 || row === rows + 2) {
      wide = 0.02;
    }
    const angle = (column / columns) * Math.PI * 2 + Math.PI / 4;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const square = Math.pow(Math.pow(Math.abs(cosine), 12) + Math.pow(Math.abs(sine), 12), -1 / 12) * wide;
    const along = (inner * 2 - 1) * size[0];
    let depth = sine * square * size[2];
    let height = cosine * square * size[1];
    const fold = look.ribs * (((row % 2) * 2) - 1) * wide;
    if (Math.abs(sine) > Math.abs(cosine)) {
      depth += Math.sign(sine) * fold;
    } else {
      height += fold * 0.6;
    }
    const dent = fractalNoise(along * 0.55 + look.seed, height * 0.7 + depth * 0.6 + 20, 800 + look.seed, 2) - 0.5;
    depth *= 1 + dent * look.dents;
    height *= 1 + (fractalNoise(along * 0.5 + 9, depth * 0.6 + look.seed, 820 + look.seed, 2) - 0.5) * look.dents;
    return frame([middle[0] + along + (dent * look.dents), middle[1] + height, middle[2] + depth]);
  }, (row, column) => {
    const angle = (column / columns) * Math.PI * 2 + Math.PI / 4;
    let paint = look.paint;
    if (look.belly !== undefined && Math.cos(angle) < 0.2) {
      paint = look.belly;
    }
    if (look.doors !== undefined && look.doors.includes(row)) {
      paint = DARK;
    }
    return { mark: [IRON, 255 * look.moss, 225, 0], paint, uv: [column * (size[1] + size[2]) * 0.33, row * size[0] * 2 / rows] };
  }, true);
}

// The lattice mast on the ridge, bent over a little at the top.
function addPylon(basket, heightAt) {
  const frame = makeFrame([PYLON.x, heightAt(PYLON.x, PYLON.z) - 0.6, PYLON.z], 0.5, 0.045, 0.03);
  const look = { kind: IRON, moss: 0.1, paint: DARK };
  const levels = [[0, 3], [5, 2.35], [9.6, 1.8], [13.6, 1.35], [17.2, 0.98], [20.4, 0.72], [23.6, 0.5], [27.6, 0.06]];
  // The four legs at a height.
  function legs(level) {
    const [height, half] = level;
    return [[-half, height, -half], [half, height, -half], [half, height, half], [-half, height, half]];
  }
  for (let index = 1; index < levels.length; index += 1) {
    const low = legs(levels[index - 1]);
    const high = legs(levels[index]);
    for (let leg = 0; leg < 4; leg += 1) {
      const next = (leg + 1) % 4;
      addBar(basket, frame, low[leg], high[leg], 0.1, look);
      addBar(basket, frame, low[leg], high[next], 0.055, look);
      addBar(basket, frame, low[next], high[leg], 0.055, look);
      addBar(basket, frame, high[leg], high[next], 0.05, look);
    }
  }
  // Three pairs of arms, one of them broken off short.
  for (const [height, reach, back] of [[16.6, 5.4, 4.9], [20.2, 4.4, 2.1], [23.6, 3.6, 3.6]]) {
    for (const [side, long] of [[1, reach], [-1, back]]) {
      const tip = [side * long, height + 0.3, 0];
      for (const depth of [-0.6, 0.6]) {
        addBar(basket, frame, [side * 0.7, height, depth], tip, 0.055, look);
        addBar(basket, frame, [side * 0.6, height + 1.5, depth], tip, 0.045, look);
      }
      addBar(basket, frame, [side * long * 0.5, height + 0.15, 0.32], [side * long * 0.45, height + 0.95, -0.3], 0.04, look);
      addBar(basket, frame, tip, [tip[0], height - 1.1, 0], 0.05, look);
    }
  }
}

// The box wagon: a long box with folds in its walls, on its two sets of wheels.
function addWagon(basket, heightAt) {
  const ground = heightAt(WAGON.x, WAGON.z);
  const frame = makeFrame([WAGON.x, ground + 1.55, WAGON.z], 2.5, 0.3, 0.13);
  addWornBox(basket, frame, [0, 0.3, 0], [4.7, 1.3, 1.35], { rows: 22, ribs: 0.05, dents: 0.13, seed: 3, moss: 0.5, paint: OLD_YELLOW, belly: RUST_RED, doors: [11, 12] });
  const look = { kind: IRON, moss: 0.3, paint: DARK };
  for (const depth of [-0.85, 0.85]) {
    addBar(basket, frame, [-4.8, -1.12, depth], [4.8, -1.12, depth], 0.14, look);
  }
  for (const along of [-3.5, -2.3, 2.3, 3.5]) {
    addBar(basket, frame, [along, -1.45, -1.05], [along, -1.45, 1.05], 0.08, look, 6);
    for (const depth of [-0.95, 0.85]) {
      addBar(basket, frame, [along, -1.45, depth], [along, -1.45, depth + 0.12], 0.48, { kind: IRON, moss: 0.2, paint: RUST_RED }, 14);
      addBar(basket, frame, [along, -1.45, depth + 0.02], [along, -1.45, depth + 0.05], 0.44, look, 14);
    }
  }
  for (const along of [-4.9, 4.9]) {
    addBar(basket, frame, [along, -0.9, -0.6], [along + Math.sign(along) * 0.4, -0.9, -0.6], 0.13, look, 6);
    addBar(basket, frame, [along, -0.9, 0.6], [along + Math.sign(along) * 0.4, -0.9, 0.6], 0.13, look, 6);
  }
  return [[WAGON.x, WAGON.z, 3, ground + 3.1], [WAGON.x - 2.9, WAGON.z + 2.1, 2, ground + 2.2], [WAGON.x + 2.9, WAGON.z - 2.1, 2, ground + 4]];
}

// A car from its outline: how wide and high it is along its length.
const CAR_ROWS = [
  [-2.1, 0.5, 0.32], [-2.0, 0.78, 0.62], [-1.3, 0.84, 0.72], [-0.95, 0.82, 0.86], [-0.55, 0.72, 1.28], [0.2, 0.72, 1.36], [0.85, 0.72, 1.28], [1.25, 0.8, 0.92], [1.95, 0.8, 0.8], [2.1, 0.5, 0.36],
];

// Adds a car that has sunk into the ground.
function addCar(basket, place, turn, tip, seed, paint) {
  const frame = makeFrame(place, turn, tip, tip * 0.7);
  addSkin(basket, CAR_ROWS.length + 1, 18, (row, column) => {
    const index = Math.max(0, Math.min(CAR_ROWS.length - 1, row - 1));
    const [along, half, tall] = CAR_ROWS[index];
    let share = 1;
    if (row === 0 || row === CAR_ROWS.length + 1) {
      share = 0.05;
    }
    const angle = (column / 18) * Math.PI * 2;
    const square = Math.pow(Math.pow(Math.abs(Math.cos(angle)), 5) + Math.pow(Math.abs(Math.sin(angle)), 5), -0.2) * share;
    const height = tall * (0.5 + 0.5 * Math.cos(angle) * square);
    // The roof is narrower than the doors.
    const narrow = 1 - 0.22 * Math.max(0, height - 0.8);
    const dent = (fractalNoise(along + seed, angle + 7, 840 + seed, 2) - 0.5) * 0.2;
    return frame([along + dent, height - 0.24 + dent * 0.7, Math.sin(angle) * square * (half + dent) * narrow]);
  }, (row, column) => {
    const angle = (column / 18) * Math.PI * 2;
    let colour = paint;
    // Empty windows.
    if (row > 3 && row < 9 && Math.abs(Math.sin(angle)) > 0.75 && Math.cos(angle) > 0.12) {
      colour = [0.008, 0.012, 0.014];
    }
    return { mark: [IRON, 235, 225, 0], paint: colour, uv: [column * 0.3, row * 0.45] };
  }, true);
  const look = { kind: IRON, moss: 0.4, paint: DARK };
  for (const along of [-1.35, 1.35]) {
    for (const depth of [-0.86, 0.7]) {
      addBar(basket, frame, [along, 0.0, depth], [along, 0.0, depth + 0.18], 0.33, look, 12);
    }
  }
}

// Adds it all. Returns solids: rows of [x, z, reach, top].
export function addThings(basket, random, heightAt) {
  const solids = addWagon(basket, heightAt);
  addPylon(basket, heightAt);
  // A hut of folded sheet, thrown on its side under the edge of the clearing.
  const hutX = CLEARING.x - 5.4;
  const hutZ = CLEARING.z - 6;
  const hut = makeFrame([hutX, heightAt(hutX, hutZ) + 1.05, hutZ], 0.35, 0.16, 0.5);
  addWornBox(basket, hut, [0, 0, 0], [2.5, 1.2, 1.25], { rows: 20, ribs: 0.045, dents: 0.16, seed: 11, moss: 0.75, paint: RUST_RED, belly: GREY, doors: [8, 9, 10] });
  solids.push([hutX, hutZ, 2.2, heightAt(hutX, hutZ) + 2.2]);
  // The shed at the end of the clearing: posts, a sagging roof and half its walls.
  const shedX = CLEARING.x - 3.6;
  const shedZ = CLEARING.z + 8.4;
  const shed = makeFrame([shedX, heightAt(shedX, shedZ) - 0.2, shedZ], -0.7, 0.03, 0.02);
  const board = { kind: IRON, moss: 0.5, paint: [0.075, 0.082, 0.080] };
  for (const [postX, postZ, tall] of [[-1.7, -1.3, 2.5], [1.7, -1.3, 2.3], [1.7, 1.3, 2.6], [-1.7, 1.3, 2.8], [0, 1.3, 2.7]]) {
    addBar(basket, shed, [postX, 0, postZ], [postX + 0.06, tall, postZ], 0.085, board);
  }
  addWornBox(basket, shed, [0, 2.72, 0], [2.3, 0.07, 1.9], { rows: 16, ribs: 0.03, dents: 0.5, seed: 21, moss: 1, paint: RUST_RED });
  for (let plank = 0; plank < 15; plank += 1) {
    if (random() < 0.24) {
      continue;
    }
    const along = -1.6 + plank * 0.23;
    addBar(basket, shed, [along, 0, 1.34], [along + (random() - 0.5) * 0.1, 1.7 + random() * 0.9, 1.34], 0.1, board);
    if (plank < 9 && random() < 0.8) {
      addBar(basket, shed, [-1.74, 0, -1.2 + plank * 0.28], [-1.74, 1.4 + random() * 1.1, -1.2 + plank * 0.28], 0.1, board);
    }
  }
  solids.push([shedX, shedZ, 1.7, heightAt(shedX, shedZ) + 2.8]);
  // Crates, one with its lid off, and the kind of chests the pictures show by the path.
  for (const [boxX, boxZ, turn, size, seed] of [[CLEARING.x - 1.8, CLEARING.z - 3.9, 0.5, 0.6, 31], [CLEARING.x - 3.1, CLEARING.z + 0.4, 1.5, 0.5, 33], [CLEARING.x + 3.6, CLEARING.z + 5.4, 0.4, 0.55, 35], [CLEARING.x + 4.7, CLEARING.z + 6.3, 1.1, 0.6, 37], [CLEARING.x - 1.4, CLEARING.z - 7.2, 2.1, 0.5, 39]]) {
    const box = makeFrame([boxX, heightAt(boxX, boxZ) + size * 0.62, boxZ], turn, 0.12, 0.08);
    addWornBox(basket, box, [0, 0, 0], [size * 1.15, size * 0.78, size * 0.8], { rows: 8, ribs: 0.016, dents: 0.1, seed, moss: 0.7, paint: GREY });
    for (const along of [-size * 1.0, size * 1.0]) {
      addBar(basket, box, [along, size * 0.8, -size * 0.86], [along, size * 0.8, size * 0.86], 0.045, board);
      addBar(basket, box, [along, -size * 0.8, size * 0.84], [along, size * 0.8, size * 0.84], 0.045, board);
    }
  }
  // Poles along the path, leaning every which way.
  const steel = { kind: IRON, moss: 0.12, paint: [0.19, 0.225, 0.235], steps: 6, bend: 0.09 };
  for (const [poleX, poleZ, leanX, leanZ, tall] of [[CLEARING.x + 7.4, CLEARING.z - 6.4, 1.5, -0.5, 7.4], [CLEARING.x - 8, CLEARING.z + 1, -0.5, 0.4, 8.2], [CLEARING.x - 1, CLEARING.z - 7.6, 2.4, -0.6, 9], [8.6, 75, 1.5, 0.5, 7]]) {
    const stand = makeFrame([poleX, heightAt(poleX, poleZ) - 0.4, poleZ], 0, 0, 0);
    addBar(basket, stand, [0, 0, 0], [leanX, tall, leanZ], 0.075, steel, 7);
  }
  // The cars, in a loose row beside the path.
  for (const [carX, carZ, turn, tip, seed, paint] of [[7.6, 63.4, 0.9, 0.05, 41, RUST_RED], [5.4, 69.6, 1.9, -0.08, 43, GREY], [8.2, 82.4, 1.3, 0.1, 45, [0.045, 0.075, 0.080]], [22.4, 84.6, 0.3, -0.06, 47, RUST_RED]]) {
    addCar(basket, [carX, heightAt(carX, carZ) + 0.12, carZ], turn, tip, seed, paint);
    solids.push([carX, carZ, 1.5, heightAt(carX, carZ) + 1.25]);
  }
  return solids;
}

// Says whether a tree may stand at a place.
export function isClearOfThings(pointX, pointZ, solids) {
  for (const [thingX, thingZ, reach] of solids) {
    if (Math.hypot(pointX - thingX, pointZ - thingZ) < reach + 1.1) {
      return false;
    }
  }
  return true;
}

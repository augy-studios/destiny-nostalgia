// The insides of Reestablish Power's town, after the pictures of the nodes in them: the left building
// (2-2, 2-3), the ravine (09), the right building and the space under its floor (13, 4-1 to 4-4), and the
// three rooms on the roofs (05, 1-4, 12). The tunnel has no picture, so it's plain rock.
// Each one is a zone of its own, drawn only while somebody can see into it.

import { add, createShaper } from "./reestablish-power-scene-shapes.js";
import { createRandom } from "./reestablish-power-scene-paint.js";
import { BLACK, consoleRow, crate, lattice, loosePlate, lyingTank, monitor, ORANGE, railing, scatter, screenCabinet } from "./reestablish-power-scene-parts.js";
import { buildCliff, HATCH_HALF, HATCH_MIDDLE, noiseAt, ROOF, ROOF_ROOMS } from "./reestablish-power-scene-town.js";

// How high the floors inside the buildings are.
export const FLOOR = 0.06;
// The hole in the right building's floor: [left, right, near, far].
export const HOLE = [19.6, 24.6, 36, 41];

const WALL = [0.92, 0.9, 0.86];
const DIM = [0.55, 0.55, 0.56];
// The sand in the rooms on the roofs is redder than what blows into the halls (1-4, 12).
const RED_SAND = [0.9, 0.62, 0.52];

// An inside wall from [x, z] to [x, z], its front on the left hand, with gaps for doors:
// [from, to, height] in metres along it.
function wall(shaper, from, to, [low, high], { doors = [], tint = WALL, sand = 0.01 } = {}) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const right = [(to[0] - from[0]) / long, 0, (to[1] - from[1]) / long];
  shaper.within({ at: [from[0], 0, from[1]], right, up: [0, 1, 0], front: [-right[2], 0, right[0]] }, () => {
    let start = 0;
    for (const [left, end, top] of [...doors, [long, long, high]]) {
      shaper.use("inner", tint, sand);
      if (left - start > 0.02) {
        shaper.face([[start, low, 0], [left, low, 0], [left, high, 0], [start, high, 0]]);
        shaper.use("steel", [0.3, 0.29, 0.28], 0.08);
        shaper.box([(start + left) / 2, low + 0.12, 0.04], [left - start, 0.24, 0.1]);
        shaper.box([(start + left) / 2, high - 0.16, 0.12], [left - start, 0.3, 0.3], { bevel: 0.06 });
      }
      if (end > left) {
        shaper.use("inner", tint);
        shaper.face([[left, top, 0], [end, top, 0], [end, high, 0], [left, high, 0]]);
        shaper.use("steel", [0.42, 0.42, 0.42], 0.03);
        for (const x of [left - 0.12, end + 0.12]) {
          shaper.box([x, (low + top) / 2, 0.06], [0.3, top - low, 0.24], { bevel: 0.05 });
        }
      }
      start = end;
    }
  });
}

function flat(shaper, [left, right, near, far], y, { isCeiling = false, sandAt = null, step = 2 } = {}) {
  const columns = Math.max(1, Math.round((right - left) / step));
  const lines = Math.max(1, Math.round((far - near) / step));
  const rows = [];
  for (let row = 0; row <= lines; row += 1) {
    const z = far - (row / lines) * (far - near);
    rows.push(Array.from({ length: columns + 1 }, (unused, column) => { return [left + (column / columns) * (right - left), y, z]; }));
  }
  shaper.grid(rows, { isTurned: isCeiling, sandAt });
}

// A drift of blown-in sand: a soft heap.
function drift(shaper, at, [wide, deep, high], tint = [1, 1, 1]) {
  shaper.use("slab", tint);
  const rows = [];
  for (let row = 0; row <= 14; row += 1) {
    const z = 1 - row / 7;
    rows.push(Array.from({ length: 19 }, (unused, column) => {
      const x = column / 9 - 1;
      const far = Math.min(1, Math.hypot(x, z));
      const up = high * (Math.cos(far * Math.PI) * 0.5 + 0.5) * (0.75 + 0.5 * noiseAt(x * 2 + at[0], 1, z * 2));
      return [at[0] + x * wide, at[1] - 0.03 + up, at[2] + z * deep];
    }));
  }
  shaper.grid(rows, { sandAt: () => { return 1; } });
}

// A lamp strip on the ceiling or the wall.
function strip(shaper, from, to, colour) {
  shaper.use("steel", [0.3, 0.3, 0.31]);
  shaper.beam(add(from, [0, 0.05, 0]), add(to, [0, 0.05, 0]), 0.2, 0.09);
  shaper.use("glow", colour);
  shaper.beam(from, to, 0.09, 0.05);
}

// A row of dark racks with hoses running up from them (2-2, 4-2).
function racks(shaper, at, yaw, count) {
  shaper.within({ at, yaw }, () => {
    for (let index = 0; index < count; index += 1) {
      const x = index * 0.86;
      shaper.use("cells", [0.6, 0.62, 0.62]);
      shaper.box([x, 0.65, 0], [0.8, 1.3, 0.8], { cells: { front: "machine", left: "braced", right: "braced", top: "vent" }, bevel: 0.05 });
      shaper.use("steel", [0.9, 0.7, 0.3]);
      shaper.box([x, 1.05, 0.42], [0.5, 0.06, 0.05]);
      shaper.use("steel", [0.24, 0.24, 0.25]);
      for (const shift of [-0.2, 0.05, 0.25]) {
        shaper.tube([[x + shift, 1.3, 0], [x + shift - 0.1, 1.9, -0.1], [x + shift - 0.7, 2.4, -0.2], [x + shift - 1.3, 3.1, -0.3], [x + shift - 1.4, 4.4, -0.35]], 0.045, { sides: 5 });
      }
    }
  });
}

/* The left building (2-2, 2-3). */

function buildLeftHall(shaper) {
  const heights = [0, 4.6];
  wall(shaper, [-28.4, 4], [-16.75, 4], heights);
  wall(shaper, [-16.75, 4], [-16.75, 17.4], heights, { doors: [[2.4, 7.6, 3.7]] });
  wall(shaper, [-16.75, 17.4], [-17.75, 17.4], heights);
  wall(shaper, [-17.75, 17.4], [-17.75, 22.6], heights);
  wall(shaper, [-17.75, 22.6], [-16.75, 22.6], heights);
  wall(shaper, [-16.75, 22.6], [-16.75, 44], heights, { doors: [[10.4, 16.4, 3.7]] });
  wall(shaper, [-16.75, 44], [-28.4, 44], heights);
  wall(shaper, [-28.4, 44], [-28.4, 4], heights, { doors: [[30, 34, 3.3]] });
  shaper.use("floor", [0.8, 0.82, 0.8]);
  flat(shaper, [-28.4, -15.7, 4, 44], FLOOR, { sandAt: ([x, , z]) => { return 0.12 + 0.75 * Math.exp(-(((x + 18) / 6) ** 2 + ((z - 39) / 5) ** 2)) + 0.35 * noiseAt(x * 0.2, 4, z * 0.2); } });
  shaper.use("inner", DIM);
  flat(shaper, [-28.4, -16.7, 4, 44], 4.6, { isCeiling: true });
  shaper.use("steel", [0.22, 0.22, 0.23]);
  for (let z = 8; z < 44; z += 6) {
    shaper.box([-22.6, 4.45, z], [11.6, 0.3, 0.4], { bevel: 0.05 });
  }
  shaper.box([-27.4, 4.3, 24], [0.7, 0.45, 39], { bevel: 0.08 });
  shaper.use("cells", [0.6, 0.6, 0.62]);
  shaper.face([[-24.4, 4.27, 37], [-21.4, 4.27, 37], [-21.4, 4.27, 40], [-24.4, 4.27, 40]], { cell: "fan" });
  // The far end: old monitors under a panel of yellow-green foil.
  consoleRow(shaper, [-22.6, FLOOR, 43.1], 180, 6, { monitors: [1, 1, 0, 1, 1, 0] });
  shaper.use("cells", [1, 1, 1]);
  shaper.face([[-20.6, 1.6, 43.9], [-24.8, 1.6, 43.9], [-24.8, 4.1, 43.9], [-20.6, 4.1, 43.9]], { cell: "greenFoil" });
  shaper.use("steel", [0.8, 0.8, 0.4]);
  for (const x of [-20.5, -24.9]) {
    shaper.box([x, 2.85, 43.85], [0.12, 2.7, 0.14]);
  }
  // Lockers and a bench by the node beside the street's doorway.
  shaper.use("cells", [0.85, 0.9, 0.95]);
  for (const z of [42.6, 43.55]) {
    shaper.box([-17.2, 1, z], [0.7, 1.95, 0.9], { cells: { left: "lockers", back: "console", front: "console" } });
  }
  shaper.use("steel", [0.3, 0.32, 0.34]);
  shaper.box([-18.1, 0.75, 41.2], [0.55, 0.07, 1.5]);
  for (const [x, z] of [[-18.3, 40.6], [-17.9, 40.6], [-18.3, 41.8], [-17.9, 41.8]]) {
    shaper.beam([x, 0, z], [x, 0.75, z], 0.05);
  }
  drift(shaper, [-20.5, FLOOR, 41.6], [4.4, 2.6, 0.95]);
  shaper.use("plants");
  shaper.plant([-19.3, 0.6, 40.4], 1.2, 0, 0.6);
  shaper.plant([-19.9, 0.7, 40.9], 0.9, 0, 1.4);
  racks(shaper, [-27.7, FLOOR, 23], 90, 4);
  // What you see from the street through the doorway: more monitors under the same foil (10).
  consoleRow(shaper, [-27.5, FLOOR, 30.4], 90, 6, { monitors: [1, 0, 1, 1, 0, 1] });
  shaper.use("cells", [1.25, 1.3, 1.15]);
  shaper.face([[-28.25, 1.7, 33], [-28.25, 1.7, 28.4], [-28.25, 4.2, 28.4], [-28.25, 4.2, 33]], { cell: "greenFoil" });
  racks(shaper, [-21.6, FLOOR, 5], 0, 4);
  // The black panel with slanted corners beside the way into the tunnel (2-2).
  shaper.use("steel", [0.09, 0.09, 0.1]);
  shaper.box([-28, 2.3, 9.6], [1.4, 4.6, 0.36], { bevel: 0.05 });
  shaper.box([-27.3, 0.9, 9.6], [0.8, 1.8, 0.34], { bevel: 0.2 });
  shaper.use("glow", [0.5, 1.1, 1.25]);
  shaper.box([-28.3, 1.9, 9.84], [0.07, 3.4, 0.05]);
  strip(shaper, [-17.1, 3.95, 33.4], [-17.1, 3.95, 38.6], [1.7, 2.5, 3.6]);
  strip(shaper, [-17.1, 3.95, 6.8], [-17.1, 3.95, 11.2], [1.7, 2.5, 3.6]);
  crate(shaper, [-26.6, FLOOR, 41.6], { yaw: 12, foil: ["right", "back"] });
  shaper.use("cells", [0.42, 0.52, 0.72]);
  shaper.face([[-16.8, 0, 38.95], [-17.5, 0, 38.95], [-17.5, 3.6, 38.95], [-16.8, 3.6, 38.95]], { cell: "sheet" });
}

/* The tunnel and the ravine (09). */

function buildTunnel(shaper) {
  const rows = [];
  for (let row = 0; row <= 18; row += 1) {
    const x = -28.2 - (row / 18) * 15.4;
    rows.push(Array.from({ length: 23 }, (unused, step) => {
      const angle = (-0.12 + (step / 22) * 1.24) * Math.PI;
      const rough = 0.9 + noiseAt(x * 0.45, Math.cos(angle) * 2 + 5, Math.sin(angle) * 2) * 0.75 + Math.max(0, x + 30) * -0.02;
      const swell = 1 + Math.max(0, -39.5 - x) * 0.09;
      return [x, Math.max(-0.4, Math.sin(angle) * 3.1 * rough * swell - 0.1), 12 - Math.cos(angle) * 2.4 * rough * swell];
    }));
  }
  shaper.use("rock", [0.8, 0.74, 0.72], 0.02);
  shaper.grid(rows, { sandAt: ([, y]) => { return Math.max(0, 0.7 - y * 0.9); } });
  shaper.use("slab");
  const ground = [];
  for (let row = 0; row <= 20; row += 1) {
    ground.push(Array.from({ length: 31 }, (unused, column) => {
      const x = -44 + column * 0.53;
      const z = 16 - row * 0.4;
      return [x, 0.05 + 0.3 * Math.max(0, Math.abs(z - 12) - 1.5) * Math.min(1, Math.max(0, -30 - x)) * noiseAt(x * 0.6, 2, z * 0.6), z];
    }));
  }
  shaper.grid(ground, { sandAt: () => { return 0.95; } });
  const random = createRandom(23);
  scatter(shaper, random, [-42, -29, 10, 14], { stones: 26, plants: 0 }, () => { return 0.04; }, () => { return true; });
}

// How high the ravine's sand lies.
function ravineGround(x, z) {
  const bank = Math.max(0, z - 15.5) * 0.24 + Math.max(0, 4 - z) * 0.2 * Math.min(1, Math.max(0, x + 58) * 0.2);
  return bank + (noiseAt(x * 0.25, 6, z * 0.25) - 0.45) * 0.6 * Math.min(1, Math.abs(z - 11.5) * 0.3);
}

function buildRavine(shaper) {
  // Rock all round, cut open towards the tunnel.
  buildCliff(shaper, [[-44, 14.8, 17], [-46, 19, 24], [-52, 26, 34], [-66, 29, 48], [-80, 24, 54], [-85, 8, 56], [-83, -4, 56], [-88, -12, 50]], { seed: 60, step: 1.3, rough: 0.85, lean: 0.06, rowCount: 34 });
  buildCliff(shaper, [[-68, -34, 46], [-62, -20, 42], [-55, -11, 32], [-48.5, -1, 24], [-43.5, 8.8, 16]], { seed: 33, step: 1.4, rough: 0.8, lean: 0.06, rowCount: 28, tint: [0.62, 0.66, 0.72] });
  // The pale cliff in the sun behind the gap, at the top right of the picture.
  buildCliff(shaper, [[-104, -16, 64], [-92, -32, 66], [-70, -46, 60], [-52, -44, 50]], { seed: 71, step: 2.2, rough: 0.8, lean: 0.06, rowCount: 24, tint: [5, 8.4, 9.6] });
  shaper.use("slab");
  const rows = [];
  for (let row = 0; row <= 50; row += 1) {
    const z = 28 - row * 1.35;
    rows.push(Array.from({ length: 30 }, (unused, column) => {
      const x = -84 + column * 1.45;
      return [x, ravineGround(x, z), z];
    }));
  }
  shaper.grid(rows, { sandAt: () => { return 0.95; } });
  // The platform with its braced side and the wide steps of thin metal slats.
  const top = 1.75;
  shaper.use("slab", [0.8, 0.74, 0.66]);
  flat(shaper, [-84, -56.4, -12, 21], top, { sandAt: ([x, , z]) => { return 0.3 + 0.4 * noiseAt(x * 0.2, 8, z * 0.2); } });
  shaper.use("cells", [0.8, 0.7, 0.6]);
  for (const [from, to] of [[14.6, 21], [-6, 3.6]]) {
    const count = Math.round((to - from) / 2.1);
    for (let index = 0; index < count; index += 1) {
      const near = from + ((to - from) * index) / count;
      const far = from + ((to - from) * (index + 1)) / count;
      shaper.face([[-56.35, -0.3, far], [-56.35, -0.3, near], [-56.35, top, near], [-56.35, top, far]], { cell: "braced" });
    }
  }
  for (let step = 0; step < 9; step += 1) {
    const x = -56.2 + step * 0.42;
    const y = top - 0.08 - step * 0.19;
    shaper.use("steel", [0.42, 0.36, 0.32], 0.1);
    for (const shift of [-0.13, 0, 0.13]) {
      shaper.beam([x + shift, y, 3.7], [x + shift, y, 14.5], 0.12, 0.05);
    }
  }
  shaper.use("steel", [0.26, 0.23, 0.21], 0.05);
  for (const z of [3.7, 6.4, 9.1, 11.8, 14.5]) {
    shaper.beam([-56.4, top - 0.38, z], [-52.4, -0.33, z], 0.09, 0.26);
  }
  // Two huge tanks (09): the left one seen from the side on a lattice stand, a dark machine before it.
  shaper.within({ at: [-60.6, top, 16.2], yaw: 38 }, () => {
    lyingTank(shaper, [0, 1.3, 0], 1.9, 9, { tint: [1.15, 0.98, 0.78], hasStand: false });
    shaper.use("steel", [0.42, 0.37, 0.33], 0.05);
    for (const side of [-1.5, 1.5]) {
      shaper.beam([side, 0.15, 0], [side, 0.15, -9], 0.2);
      shaper.beam([side, 2.1, 0], [side, 2.1, -9], 0.24);
      for (let index = 0; index < 5; index += 1) {
        const z = -index * 1.8;
        shaper.beam([side, 0, z], [side, 2.1, z], 0.18);
        shaper.beam([side, 0.15, z], [side, 2.1, z - 1.8], 0.1);
        shaper.beam([side, 2.1, z], [side, 0.15, z - 1.8], 0.1);
      }
      shaper.beam([side, 0, -9], [side, 2.1, -9], 0.18);
    }
    shaper.use("cells", [0.7, 0.62, 0.55]);
    shaper.box([0, 0.95, 1.1], [3.4, 1.9, 1.6], { cells: { front: "machine", left: "braced", right: "machine", top: "vent" }, bevel: 0.08 });
    shaper.use("steel", BLACK, 0.05);
    shaper.tube([[1.2, 1.9, 1.3], [1.2, 2.5, 1.2], [1.2, 2.7, 0.6]], 0.16, { sides: 8 });
    shaper.tube([[-1.2, 1.9, 1.3], [-1.2, 2.5, 1.2], [-1.2, 2.7, 0.6]], 0.16, { sides: 8 });
  });
  // The right one end on, high up on a dark generator of its own.
  shaper.within({ at: [-64.5, top, -4.4], yaw: 48 }, () => {
    lyingTank(shaper, [0, 3.7, 0], 2.9, 9, { tint: [1, 0.84, 0.66] });
    shaper.use("steel", BLACK, 0.04);
    shaper.box([0, 2, -2], [5.8, 4, 6], { bevel: 0.25 });
    shaper.box([-3.5, 1.3, -0.6], [1.6, 2.6, 3], { bevel: 0.15 });
    shaper.box([3.4, 1.6, -0.8], [1.3, 3.2, 3], { bevel: 0.15 });
    shaper.use("steel", [0.34, 0.3, 0.27], 0.04);
    for (const x of [-2.9, -1, 1, 2.9]) {
      shaper.box([x, 2, 1.1], [0.24, 4, 0.36], { bevel: 0.05 });
    }
    shaper.box([0, 3.95, 1.1], [6, 0.26, 0.5], { bevel: 0.05 });
    shaper.use("cells", [0.75, 0.68, 0.62]);
    for (const x of [-1.95, 0, 1.95]) {
      shaper.face([[x - 0.92, 0.2, 1.02], [x + 0.92, 0.2, 1.02], [x + 0.92, 3.7, 1.02], [x - 0.92, 3.7, 1.02]], { cell: "machine" });
    }
    shaper.use("glow", [2.6, 0.9, 0.35]);
    for (const x of [-0.55, 0.45]) {
      shaper.box([x, 3.35, 1.1], [0.34, 0.12, 0.08]);
    }
  });
  // The little metal frame that the start node stands under.
  shaper.use("steel", [0.38, 0.33, 0.29], 0.06);
  for (const z of [8, 11]) {
    for (const x of [-58.9, -57.3]) {
      shaper.beam([x, top, z], [x, top + 2.6, z], 0.14);
    }
  }
  for (const z of [8, 11]) {
    shaper.beam([-58.9, top + 2.6, z], [-57.3, top + 2.6, z], 0.14);
  }
  for (const x of [-58.9, -57.3]) {
    shaper.beam([x, top + 2.6, 8], [x, top + 2.6, 11], 0.14);
  }
  shaper.box([-58.9, top + 0.55, 9.5], [0.5, 1.1, 0.8], { bevel: 0.06 });
  // The grating in the sand on the left.
  shaper.use("floor", [0.7, 0.62, 0.55]);
  shaper.box([-50.6, 0.5, 18.4], [3.8, 0.24, 3.4], { yaw: 8, roll: 4 });
  const random = createRandom(29);
  scatter(shaper, random, [-55, -44, 2, 22], { stones: 95, plants: 54 }, ravineGround, (x, z) => { return Math.hypot(x + 45.6, z - 14.6) > 3 && Math.abs(z - 11.4) > 1.2; });
}

/* The right building (13, 4-2, 4-3, 4-4) and the space under it (4-1). */

function buildRightHall(shaper) {
  const heights = [0, 4.6];
  const [left, right, near, far] = HOLE;
  wall(shaper, [16.75, 47], [16.75, 25.9], heights, { doors: [[13, 19, 3.7]] });
  wall(shaper, [16.75, 25.9], [28.6, 25.9], heights);
  wall(shaper, [28.6, 25.9], [28.6, 47], heights, { tint: [1.05, 0.98, 0.9] });
  wall(shaper, [28.6, 47], [16.75, 47], heights);
  shaper.use("floor", [0.8, 0.84, 0.8]);
  const dusty = { sandAt: ([x, , z]) => { return 0.08 + 0.4 * noiseAt(x * 0.2, 4, z * 0.2) + 0.5 * Math.exp(-(((x - 28) / 3) ** 2 + ((z - 29) / 5) ** 2)); } };
  flat(shaper, [15.7, left, 25.9, 47], FLOOR, dusty);
  flat(shaper, [right, 28.6, 25.9, 47], FLOOR, dusty);
  flat(shaper, [left, right, 25.9, near], FLOOR, dusty);
  flat(shaper, [left, right, far, 47], FLOOR, dusty);
  shaper.use("inner", DIM);
  flat(shaper, [16.7, 28.6, 25.9, 47], 4.6, { isCeiling: true });
  shaper.use("steel", [0.22, 0.22, 0.23]);
  for (let z = 28; z < 47; z += 4.6) {
    shaper.box([22.6, 4.45, z], [11.8, 0.3, 0.4], { bevel: 0.05 });
  }
  // The hole: a pale lit edge with rows of rivets, and white rails round it (13).
  shaper.use("steel", [1.1, 1.12, 1.02], 0.03);
  for (const [at, size] of [[[(left + right) / 2, 0.02, near - 0.14], [right - left + 0.6, 0.34, 0.3]], [[(left + right) / 2, 0.02, far + 0.14], [right - left + 0.6, 0.34, 0.3]], [[left - 0.14, 0.02, (near + far) / 2], [0.3, 0.34, far - near]], [[right + 0.14, 0.02, (near + far) / 2], [0.3, 0.34, far - near]]]) {
    shaper.box(at, size, { bevel: 0.04 });
  }
  const pale = [0.62, 0.64, 0.6];
  railing(shaper, [[left - 0.2, FLOOR, near + 1.7], [left - 0.2, FLOOR, far + 0.2], [left + 1.3, FLOOR, far + 0.2]], 1.1, pale);
  railing(shaper, [[right - 1.3, FLOOR, far + 0.2], [right + 0.2, FLOOR, far + 0.2], [right + 0.2, FLOOR, near - 0.2], [right - 1.5, FLOOR, near - 0.2]], 1.1, pale);
  // Crates and cabinets along the far wall.
  crate(shaper, [27.4, FLOOR, 41.4], { yaw: 0, foil: ["left", "back"] });
  crate(shaper, [27.3, FLOOR + 2, 41.4], { yaw: 5, size: 1.7, foil: ["left", "back"] });
  crate(shaper, [27.6, FLOOR, 39.2], { yaw: -7, size: 1.7, foil: ["left"] });
  crate(shaper, [20.6, FLOOR, 45.5], { yaw: 8, foil: ["back", "left"] });
  crate(shaper, [17.9, FLOOR, 45.3], { yaw: -5, foil: ["back"] });
  screenCabinet(shaper, [28, FLOOR, 33.4], -90);
  screenCabinet(shaper, [28, FLOOR, 35.2], -90);
  shaper.use("cells", [0.7, 0.72, 0.7]);
  for (const z of [36.8, 37.6]) {
    shaper.box([28.2, 1, z], [0.7, 1.95, 0.78], { cells: { left: "lockers" } });
  }
  // A little table under the node on the bare wall.
  shaper.use("steel", [0.2, 0.18, 0.17]);
  shaper.box([27.6, 0.92, 30.4], [0.7, 0.06, 1.3]);
  for (const [x, z] of [[27.35, 29.9], [27.9, 29.9], [27.35, 30.9], [27.9, 30.9]]) {
    shaper.beam([x, 0, z], [x, 0.92, z], 0.045);
  }
  consoleRow(shaper, [22.6, FLOOR, 26.7], 0, 5, { hasKeys: false, monitors: [0] });
  racks(shaper, [25.4, FLOOR, 46.2], 180, 4);
  loosePlate(shaper, [18.6, FLOOR, 43], 1.8, 20);
  strip(shaper, [17.1, 3.95, 28.4], [17.1, 3.95, 33.6], [1.7, 2.5, 3.6]);
  strip(shaper, [20.4, 4.25, 38.6], [23.8, 4.25, 38.6], [1.2, 2, 1.9]);
  drift(shaper, [27.4, FLOOR, 29], [2.6, 2.6, 0.55], [1, 1, 1]);
}

function buildCrawlspace(shaper) {
  const [left, right, near, far] = HOLE;
  const low = -5;
  const heights = [low, -0.2];
  const dark = [0.6, 0.66, 0.72];
  wall(shaper, [17.4, 48], [17.4, 28], heights, { tint: dark });
  wall(shaper, [17.4, 28], [28.4, 28], heights, { tint: dark });
  wall(shaper, [28.4, 28], [28.4, 48], heights, { tint: dark });
  wall(shaper, [28.4, 48], [17.4, 48], heights, { tint: dark });
  shaper.use("floor", [0.75, 0.75, 0.7]);
  flat(shaper, [17.4, 28.4, 28, 48], low, { sandAt: ([x, , z]) => { return 0.2 + 0.4 * noiseAt(x * 0.3, 3, z * 0.3); } });
  shaper.use("inner", DIM);
  flat(shaper, [17.4, left, 28, 48], -0.25, { isCeiling: true });
  flat(shaper, [right, 28.4, 28, 48], -0.25, { isCeiling: true });
  flat(shaper, [left, right, 28, near], -0.25, { isCeiling: true });
  flat(shaper, [left, right, far, 48], -0.25, { isCeiling: true });
  // Bent beams with round holes, fallen across the room.
  function holedBeam(from, to, high, roll) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const front = [(to[0] - from[0]) / long, (to[1] - from[1]) / long, (to[2] - from[2]) / long];
    shaper.within({ at: from, yaw: (Math.atan2(front[0], front[2]) * 180) / Math.PI, tilt: (-Math.asin(front[1]) * 180) / Math.PI, roll }, () => {
      shaper.use("steel", [0.42, 0.44, 0.46], 0.04);
      const count = Math.round(long / 1.3);
      for (let index = 0; index < count; index += 1) {
        const z = (index + 0.5) * (long / count);
        const sag = Math.sin((index / count) * Math.PI) * -0.25;
        // A plate with a round hole in it: a square ring round a circle.
        for (const side of [-0.05, 0.05]) {
          const ring = (far2, isSquare) => {
            return Array.from({ length: 24 }, (unused, step) => {
              const angle = (step / 24) * Math.PI * 2;
              let reach = far2;
              if (isSquare) {
                reach = 1 / Math.max(Math.abs(Math.cos(angle)) / (long / count / 2), Math.abs(Math.sin(angle)) / (high / 2));
              }
              return [side, sag + Math.sin(angle) * reach, z + Math.cos(angle) * reach];
            });
          };
          shaper.grid([ring(high * 0.29, false), ring(0, true)], { isRound: true, isTurned: side < 0 });
        }
        for (const y of [-high / 2, high / 2]) {
          shaper.box([0, y + sag, z], [0.34, 0.06, long / count + 0.05]);
        }
      }
    });
  }
  holedBeam([18, -0.7, 38.4], [28, -1.3, 44.8], 0.8, 8);
  holedBeam([27.6, -0.6, 36], [20.6, -2.2, 46.6], 0.7, -24);
  holedBeam([18.4, -1.1, 46], [28, -0.9, 46.4], 0.6, 4);
  shaper.use("steel", [0.36, 0.38, 0.4], 0.03);
  lattice(shaper, [19, -5, 44.6], [19, -0.3, 44.6], 0.3, 4, 0.09);
  lattice(shaper, [27.4, -5, 41.2], [27.4, -0.3, 41.2], 0.3, 4, 0.09);
  shaper.tube([[17.8, -1, 41], [20, -1.7, 42.4], [22, -1.6, 43.8], [23, -0.6, 45]], 0.1, { sides: 7 });
  // The black machine in front of the node, left of which the arrow box stands.
  shaper.use("steel", [0.16, 0.17, 0.19]);
  shaper.box([21.2, -3.5, 45.4], [2, 3, 1.7], { bevel: 0.12 });
  for (let index = 0; index < 5; index += 1) {
    shaper.box([20.5 + index * 0.35, -3.6, 44.5], [0.14, 2.4, 0.14], { bevel: 0.03 });
  }
  shaper.box([21.2, -1.85, 45.3], [1.6, 0.5, 1.3], { bevel: 0.15 });
  consoleRow(shaper, [18.6, low, 41], 90, 3, { hasKeys: false, monitors: [0, 1, 0] });
  crate(shaper, [27.2, low, 45.6], { yaw: -10, size: 1.8, foil: ["back", "left"] });
}

/* The rooms on the roofs. */

function roofShell(shaper, [left, right, near, far], height, tint) {
  const [low, high] = [ROOF, ROOF + height];
  const inset = 0.32;
  wall(shaper, [left + inset, far - inset], [left + inset, near + 0.1], [low, high], { tint });
  wall(shaper, [right - inset, near + 0.1], [right - inset, far - inset], [low, high], { tint });
  wall(shaper, [right - inset, far - inset], [left + inset, far - inset], [low, high], { tint });
  shaper.use("inner", [0.34, 0.37, 0.46]);
  flat(shaper, [left + inset, right - inset, near + 0.1, far - inset], high, { isCeiling: true });
  // A skirting along the back, over the edge of the roof behind it.
  shaper.use("inner", [0.5, 0.47, 0.44]);
  shaper.box([(left + right) / 2, low + 0.4, far - 0.5], [right - left - 0.6, 0.82, 0.12], { bevel: 0.03 });
  // Slanting covers with bolts between wall and ceiling (05).
  shaper.use("steel", [0.36, 0.35, 0.35]);
  for (const [x, roll] of [[left + inset + 0.25, -45], [right - inset - 0.25, 45]]) {
    shaper.box([x, high - 0.25, (near + far) / 2], [0.7, 0.07, far - near - 0.6], { roll });
  }
}

function buildSmallRoom(shaper) {
  const [left, right, near, far] = ROOF_ROOMS.small;
  roofShell(shaper, ROOF_ROOMS.small, 4.4, [0.95, 0.88, 0.8]);
  shaper.use("slab", [0.8, 0.78, 0.76]);
  flat(shaper, [left + 0.3, right - 0.3, near - 0.2, far - 0.3], ROOF + 0.03);
  // Only sloping metal consoles on both sides (05).
  for (const [x, yaw] of [[left + 1.15, 90], [right - 1.15, -90]]) {
    for (const [z, long] of [[58.2, 2.4], [60.8, 2.3], [63, 1.6]]) {
      shaper.within({ at: [x, ROOF, z], yaw }, () => {
        shaper.use("cells", [0.62, 0.66, 0.64]);
        shaper.box([0, 0.72, 0], [long, 1.44, 1.35], { cells: { front: "console", left: "console", right: "console" }, bevel: 0.05 });
        shaper.use("cells", [0.88, 0.86, 0.8]);
        shaper.face([[-long / 2, 1.44, 0.66], [long / 2, 1.44, 0.66], [long / 2, 2.15, -0.35], [-long / 2, 2.15, -0.35]], { cell: "console" });
        shaper.use("steel", [0.55, 0.53, 0.49]);
        for (const side of [-long / 2, long / 2]) {
          shaper.box([side, 1.75, 0.1], [0.07, 0.5, 1.2], { tilt: 33, bevel: 0.02 });
        }
        shaper.box([0, 1.75, -0.52], [long, 0.86, 0.32], { bevel: 0.03 });
      });
    }
  }
  // The pale panel behind the node.
  shaper.use("cells", [0.8, 0.78, 0.76]);
  shaper.box([-20.4, 8.9, 66.04], [1.7, 3.2, 0.12], { cells: { back: "console" } });
}

function buildTopRoom(shaper) {
  const [left, right, near, far] = ROOF_ROOMS.top;
  roofShell(shaper, ROOF_ROOMS.top, 4.1, [0.92, 0.84, 0.74]);
  shaper.use("slab", RED_SAND);
  flat(shaper, [left + 0.3, right - 0.3, near - 0.2, far - 0.3], ROOF + 0.03, { step: 1.2, sandAt: ([x, , z]) => { return 0.2 + 0.36 * noiseAt(x * 0.35, 5, z * 0.35) + 0.8 * Math.exp(-(((x + 21.6) / 3.6) ** 2 + ((z - 14.4) / 3.4) ** 2)); } });
  consoleRow(shaper, [right - 0.95, ROOF, 10.7], -90, 4, { monitors: [1, 1, 1, 0] });
  consoleRow(shaper, [left + 0.95, ROOF, 12.6], 90, 4, { monitors: [0, 1, 1, 0] });
  // The sand comes down on the left, as high as the desks there.
  drift(shaper, [-20.9, ROOF, 15], [2.5, 2.9, 1.7], RED_SAND);
  // The strip of sunlight across the floor, cut by the edge of the roof outside.
  shaper.use("slab", [4, 3.3, 2.3]);
  const back = [[-20.6, 9.7], [-21.7, 10.1], [-22, 9.6], [-25, 9.8], [-25.4, 10.4], [-26.3, 10.3], [-27.4, 9.6]];
  shaper.grid([back.map(([x]) => { return [x, ROOF + 0.05, near - 0.2]; }), back.map(([x, z]) => { return [x, ROOF + 0.05, z + 0.25]; })]);
}

function buildLab(shaper) {
  const [left, right, near, far] = ROOF_ROOMS.lab;
  roofShell(shaper, ROOF_ROOMS.lab, 4.3, [0.92, 0.84, 0.74]);
  shaper.use("slab", RED_SAND);
  flat(shaper, [left + 0.3, right - 0.3, near - 0.2, far - 0.3], ROOF + 0.03, { step: 1.2, sandAt: ([x, , z]) => { return 0.24 + 0.4 * noiseAt(x * 0.35, 8, z * 0.35) + 0.7 * Math.exp(-(((x - 25) / 4.4) ** 2 + ((z - 13.6) / 4) ** 2)); } });
  consoleRow(shaper, [right - 0.95, ROOF, 11.9], -90, 6, { monitors: [1, 1, 1, 0, 1, 1] });
  consoleRow(shaper, [left + 0.95, ROOF, 12.2], 90, 5, { monitors: [1, 0, 1, 1, 1] });
  drift(shaper, [26.4, ROOF, 15], [2.8, 2.6, 0.95], RED_SAND);
  monitor(shaper, [left + 1.7, ROOF + 0.02, 9.2], 140);
  shaper.use("steel", ORANGE);
  shaper.box([left + 0.45, 8.6, 8.4], [0.08, 0.5, 0.3]);
}

// The hut by the round tanks: only what shows through its doorway (3-2).
function buildHut(shaper) {
  const [left, right, near, far] = ROOF_ROOMS.hut;
  roofShell(shaper, [left + 1.9, right, near, far], 3.4, [0.6, 0.55, 0.5]);
  shaper.use("slab", [0.5, 0.45, 0.4]);
  flat(shaper, [left + 2, right - 0.3, near, far - 0.3], ROOF + 0.03, { sandAt: () => { return 0.4; } });
  shaper.use("cells", [0.6, 0.62, 0.62]);
  shaper.box([24.6, 8, 48.7], [1.2, 2, 0.8], { cells: { back: "lockers" } });
}

/* The shaft under the hatch, which only shows at the end (03). */

function buildShaftWalls(shaper) {
  const half = HATCH_HALF;
  const [near, far] = [HATCH_MIDDLE - half, HATCH_MIDDLE + half];
  const red = [0.5, 0.2, 0.16];
  for (const [from, to] of [[[-half, near], [half, near]], [[half, near], [half, far]], [[half, far], [-half, far]], [[-half, far], [-half, near]]]) {
    wall(shaper, from, to, [-2.4, 0], { tint: red });
    wall(shaper, from, to, [-12, -2.4], { tint: [0.3, 0.32, 0.33] });
    // Rows of pale slats under the painted band.
    shaper.use("steel", [0.95, 0.9, 0.8], 0.03);
    const along = [Math.sign(to[0] - from[0]), Math.sign(to[1] - from[1])];
    const inwards = [-along[1], along[0]];
    for (let index = 0; index < 5; index += 1) {
      const y = -2.75 - index * 0.36;
      shaper.beam([from[0] + inwards[0] * 0.2, y, from[1] + inwards[1] * 0.2], [to[0] + inwards[0] * 0.2, y, to[1] + inwards[1] * 0.2], 0.12, 0.09);
    }
    shaper.use("steel", [0.5, 0.47, 0.43], 0.03);
    shaper.beam([from[0] + inwards[0] * 0.35, -4.9, from[1] + inwards[1] * 0.35], [to[0] + inwards[0] * 0.35, -4.9, to[1] + inwards[1] * 0.35], 0.6, 0.5);
    shaper.beam([from[0] + inwards[0] * 0.7, -8.4, from[1] + inwards[1] * 0.7], [to[0] + inwards[0] * 0.7, -8.4, to[1] + inwards[1] * 0.7], 0.7, 0.5);
  }
  shaper.use("floor", [0.3, 0.3, 0.32]);
  flat(shaper, [-half, half, near, far], -12);
  shaper.use("steel", [0.2, 0.19, 0.19]);
  shaper.tube([[0, 0, near + 0.35], [0, -1.6, near + 0.4], [0, -2, near + 0.4]], 0.16, { sides: 10 });
}

const BUILDERS = { hall: buildLeftHall, tunnel: buildTunnel, ravine: buildRavine, right: buildRightHall, crawl: buildCrawlspace, small: buildSmallRoom, top: buildTopRoom, lab: buildLab, hut: buildHut };

// Builds one of the rooms. Returns a list of [paint, geometry].
export function buildRoom(THREE, name, detail) {
  const shaper = createShaper(THREE, detail);
  BUILDERS[name](shaper);
  return shaper.build();
}
export function buildShaft(THREE, detail) {
  const shaper = createShaper(THREE, detail);
  buildShaftWalls(shaper);
  return shaper.build();
}
export const ROOM_NAMES = Object.keys(BUILDERS);

// Explore: the way from the court of Flooded Inspection down to the hall of
// pillars, after a film of the real one: a purple tunnel left of the gate,
// ledges that go down in steps, a deep shaft with ribbed ledges and one red
// lamp, and at its foot a room of thick metal frames where mud has come in.
// The second half (buildCave) is the red gap, the cave of dripping stone and
// the dim room before the crack.
import {
  CAVE, CRACK, DIM, GAP, HALL, LEDGES, SHAFT, TUNNEL, VAULT, mudAt, noiseAt,
} from "./solve-the-riddle-flooded-plan.js";
import {
  BLACK, EAST, LAMP_WHITE, MOSS, NORTH, SOUTH, UP, WEST, WHOLE, carveMaze, dimmed, framePanel, growTooth, hollow, layBoulder, raiseWall,
} from "./solve-the-riddle-flooded-parts.js";
import { growReeds, hangMoss } from "./solve-the-riddle-plants.js";

const PURPLE = { kind: 1, tint: [1.5, 1.42, 2.05], grime: 0.2, metres: 4 };
const DEEP = { kind: 1, tint: [0.5, 0.47, 0.74], grime: 0.3, metres: 5 };
const FIELD = { kind: 1, tint: [0.62, 0.6, 0.95], grime: 0.25, metres: 5 };
const EARTH = { kind: 0, tint: [0.42, 0.33, 0.34], grime: 0.4, metres: 2.6 };
const TOOTH = { kind: 0, tint: [0.62, 0.54, 0.5], grime: 0.35, metres: 1.6 };
const ROCK = { kind: 0, tint: [0.36, 0.31, 0.29], grime: 0.6, metres: 3.4, isWrapped: true };

// Fine lines along a wall, one over the other, with a thicker bar here and
// there. `wall` is as in carveMaze().
function drawLines({ shapes, random, detail }, wall, long, high, look) {
  const spot = (across, rise, off) => {
    return [0, 1, 2].map((axis) => { return wall.from[axis] + wall.along[axis] * across + wall.up[axis] * rise + wall.out[axis] * off; });
  };
  let rise = 0.12;
  while (rise < high - 0.1) {
    let thick = 0.035 + random() * 0.03;
    if (random() < 0.18) {
      thick = 0.16 + random() * 0.14;
    }
    let across = 0;
    while (across < long - 0.05) {
      const wide = Math.min(long - across, (0.3 + random() ** 2 * 1) * long);
      if (random() < 0.86) {
        const off = 0.03 + random() * 0.05 + thick * 0.3;
        const shaded = dimmed(look, 0.7 + random() * 0.9);
        shapes.quad([spot(across, rise, off), spot(across + wide - 0.05, rise, off), spot(across + wide - 0.05, rise + thick, off), spot(across, rise + thick, off)], shaded);
        shapes.quad([spot(across, rise + thick, off), spot(across + wide - 0.05, rise + thick, off), spot(across + wide - 0.05, rise + thick, 0), spot(across, rise + thick, 0)], dimmed(shaded, 1.3));
      }
      across += wide;
    }
    rise += thick + (0.13 + random() * 0.17) / Math.max(detail.studs, 0.45);
  }
}

// A square white lamp in a flat frame, on a wall that looks along `out`.
function hangLamp({ shapes, lights }, [x, y, z], out, size, power = 11) {
  const wide = (axis) => { return Math.abs(out[axis]) * 0.06 + (1 - Math.abs(out[axis])) * size; };
  shapes.box([x, y - 0.06, z], [wide(0) + 0.14 * (1 - Math.abs(out[0])), size + 0.12, wide(2) + 0.14 * (1 - Math.abs(out[2]))], dimmed(PURPLE, 0.8));
  shapes.box([x + out[0] * 0.05, y, z + out[2] * 0.05], [wide(0), size, wide(2)], { ...LAMP_WHITE, glow: power });
  const along = [out[2], 0, -out[0]];
  const spot = (across, rise) => { return [x + out[0] * 0.13 + along[0] * across, y + size / 2 + rise, z + out[2] * 0.13 + along[2] * across]; };
  // Its glow on the wall, upwards and downwards.
  for (const up of [-1, 1]) {
    lights.add([spot(-1.1, 0), spot(1.1, 0), spot(1.1, up * 1.7), spot(-1.1, up * 1.7)], WHOLE, [0.12, 0.12, 0.18, 0.9]);
  }
}

// The tunnel from the hole beside the gate, and the ledges from its end.
function buildTunnel(room) {
  const { shapes, random } = room;
  const { left, right, from, to, floor, high } = TUNNEL;
  const roof = floor + high;
  const long = to - from;
  const middle = (left + right) / 2;
  const quad = (corners, look) => { shapes.quad(corners, look); };
  // Floor plates, the roof with ribs, and walls of fine lines.
  for (let z = from; z < to - 0.05; z += long / 4) {
    shapes.block([middle, floor - 0.6, z + long / 8], [right - left + 0.6, 0.6, long / 4 - 0.03], dimmed(DEEP, 0.8 + random() * 0.5), { cut: 0.03 });
    shapes.box([middle, roof - 0.35, z + 0.2], [right - left + 0.2, 0.36, 0.36], dimmed(PURPLE, 0.6));
  }
  quad([[left - 0.3, roof, from - 0.3], [right + 0.3, roof, from - 0.3], [right + 0.3, roof, to], [left - 0.3, roof, to]], dimmed(DEEP, 0.6));
  quad([[right, floor - 0.5, to], [right, floor - 0.5, from], [right, roof, from], [right, roof, to]], DEEP);
  drawLines(room, { from: [right, floor, from], along: SOUTH, up: UP, out: WEST }, long, high, PURPLE);
  // The left wall ends where the ledges set out.
  quad([[left, floor - 0.5, LEDGES.to], [left, floor - 0.5, to], [left, roof, to], [left, roof, LEDGES.to]], DEEP);
  drawLines(room, { from: [left, floor, to], along: NORTH, up: UP, out: EAST }, to - LEDGES.to, high, PURPLE);
  // The end wall, with its two square lamps one above the other.
  quad([[left, floor - 0.5, from], [right, floor - 0.5, from], [right, roof, from], [left, roof, from]], DEEP);
  for (let strip = 0; strip < 7; strip += 1) {
    shapes.box([left + 0.35 + strip * 0.53, floor, from + 0.07], [0.3, high, 0.14 + (strip % 2) * 0.1], dimmed(PURPLE, 0.6 + random() * 0.5));
  }
  hangLamp(room, [middle + 0.4, floor + 1.5, from + 0.27], SOUTH, 0.62);
  hangLamp(room, [middle + 0.4, floor + 3.3, from + 0.27], SOUTH, 0.62);
  // The jambs of the hole, a hand wider than the hole itself.
  shapes.block([right + 0.32, floor - 0.4, to - 0.35], [0.7, high + 0.6, 1], dimmed(DEEP, 0.9), { cut: 0.08 });

  // The ledges: each a step lower, laid with rows of scales.
  const wide = (LEDGES.right - LEDGES.left) / LEDGES.count;
  const deep = LEDGES.to - LEDGES.from;
  const middleZ = (LEDGES.from + LEDGES.to) / 2;
  for (let step = 0; step < LEDGES.count; step += 1) {
    const y = floor - step * LEDGES.drop;
    const x = LEDGES.right - (step + 0.5) * wide;
    shapes.block([x, y - 1.5, middleZ], [wide + 0.02, 1.5, deep], dimmed(DEEP, 0.8 + step * 0.12), { cut: 0.05 });
    shapes.box([x - wide / 2 + 0.1, y, middleZ], [0.14, 0.05, deep], PURPLE);
    for (let row = 0; row < 3; row += 1) {
      for (let along = 0; along < 7; along += 1) {
        shapes.quad([[x + wide * 0.32 - row * 0.42, y + 0.015, LEDGES.from + 0.5 + along * 0.4], [x + wide * 0.32 - row * 0.42, y + 0.015, LEDGES.from + 0.84 + along * 0.4], [x + wide * 0.32 - row * 0.42 - 0.34, y + 0.07, LEDGES.from + 0.8 + along * 0.4], [x + wide * 0.32 - row * 0.42 - 0.34, y + 0.07, LEDGES.from + 0.54 + along * 0.4]], dimmed(PURPLE, 0.6 + random() * 0.4));
      }
    }
  }
  const low = floor - 1.6;
  for (const [z, out] of [[LEDGES.from, SOUTH], [LEDGES.to, NORTH]]) {
    quad([[LEDGES.left, low, z], [LEDGES.right, low, z], [LEDGES.right, roof, z], [LEDGES.left, roof, z]], DEEP);
    let along = EAST;
    let start = LEDGES.left;
    if (out === NORTH) {
      along = WEST;
      start = LEDGES.right;
    }
    drawLines(room, { from: [start, low, z], along, up: UP, out }, LEDGES.right - LEDGES.left, roof - low, PURPLE);
  }
  quad([[LEDGES.left - 0.3, roof, LEDGES.from - 0.3], [LEDGES.right + 0.3, roof, LEDGES.from - 0.3], [LEDGES.right + 0.3, roof, LEDGES.to + 0.3], [LEDGES.left - 0.3, roof, LEDGES.to + 0.3]], dimmed(DEEP, 0.5));
}

// The shaft: ribbed ledges at both sides that you fall past, floor pieces with a
// pattern like a ladder, and a red lamp half way down.
function buildShaft(room) {
  const { shapes, lights, random, detail } = room;
  const { left, right, from, to } = SHAFT;
  const roof = TUNNEL.floor + TUNNEL.high;
  const foot = -0.8;
  const wall = (start, end, low, high, look = DEEP) => {
    shapes.quad([[start[0], low, start[1]], [end[0], low, end[1]], [end[0], high, end[1]], [start[0], high, start[1]]], look);
  };
  wall([left, to], [left, from], foot, roof);
  wall([left, from], [right, from], foot, roof);
  wall([right, to], [left, to], foot, roof);
  // The east wall is open for the ledges at its top and for the way on below.
  const ledge = TUNNEL.floor - LEDGES.count * LEDGES.drop;
  wall([right, from], [right, LEDGES.from], VAULT.high, roof);
  wall([right, LEDGES.from], [right, to], foot, ledge);
  wall([right, VAULT.to], [right, LEDGES.from], foot, VAULT.high);
  wall([right, LEDGES.to], [right, to], ledge, roof);
  shapes.quad([[left, roof, from], [right, roof, from], [right, roof, to], [left, roof, to]], dimmed(DEEP, 0.4));
  // Frames in stages, each set further in, with ribs under them.
  const stages = [[10.6, 1], [7.9, 1.35], [5.3, 1.05]];
  for (const [y, deep] of stages) {
    for (const [side, x] of [[1, left], [-1, right]]) {
      const middle = (from + to) / 2;
      const long = to - from - 0.5;
      shapes.block([x + (side * deep) / 2, y, middle], [deep, 0.42, long], dimmed(PURPLE, 0.8), { cut: 0.12 });
      shapes.block([x + (side * deep) / 2 - side * 0.12, y - 0.36, middle], [deep - 0.24, 0.36, long - 0.3], dimmed(PURPLE, 0.4), { cut: 0.1 });
      shapes.box([x + side * (deep - 0.1), y + 0.42, middle], [0.12, 0.07, long - 0.4], dimmed(PURPLE, 1.5));
      for (let z = from + 0.5; z < to - 0.4; z += 0.34 / Math.max(detail.studs, 0.5)) {
        shapes.box([x + side * 0.16, y - 2, z], [0.3, 1.64, 0.13], dimmed(PURPLE, 0.7 + random() * 0.5));
      }
      framePanel(room, { from: [x + side * 0.04, y + 0.6, middle - side * (long / 2 - 0.4)], along: [0, 0, side], up: UP, out: [side, 0, 0] }, long - 0.8, 1.7, { look: PURPLE, field: dimmed(FIELD, 0.7), thick: 0.24, hasLines: false });
    }
  }
  // Pieces of floor at both ends, with rungs across them.
  for (const [y, z, deep] of [[9.4, from + 1.2, 2.4], [6.3, to - 1.1, 2.2], [3.9, from + 0.8, 1.6]]) {
    shapes.block([(left + right) / 2, y - 0.4, z], [3.4, 0.4, deep], dimmed(PURPLE, 0.55), { cut: 0.08 });
    for (let rung = -5; rung <= 5; rung += 1) {
      shapes.box([(left + right) / 2 + rung * 0.27, y, z], [0.13, 0.05, deep - 0.4], dimmed(PURPLE, 0.9 + (rung % 2) * 0.35));
    }
  }
  const red = { kind: 4, tint: [1, 0.16, 0.1], glow: 9, grime: 0 };
  shapes.box([left + 0.5, 6.6, from + 0.3], [0.16, 0.16, 0.5], red);
  shapes.box([right - 0.5, 6.6, from + 0.3], [0.16, 0.16, 0.5], red);
  lights.add([[left + 0.2, 4.4, from + 0.12], [right - 0.2, 4.4, from + 0.12], [right - 0.6, 8.6, from + 0.12], [left + 0.6, 8.6, from + 0.12]], WHOLE, [0.24, 0.035, 0.03, 0.9]);
  hangLamp(room, [(left + right) / 2, 12.6, from + 0.1], SOUTH, 0.5, 8);
}

// The framed room at the shaft's foot, into which mud and rocks have come.
function buildVault(room) {
  const { shapes, random } = room;
  const { left, right, from, to, high } = VAULT;
  const long = right - left;
  const low = -0.5;
  for (const [z, along, out] of [[from, EAST, SOUTH], [to, WEST, NORTH]]) {
    const start = (long / 2) * -along[0] + (left + right) / 2;
    shapes.quad([[start, low, z], [start + along[0] * long, low, z], [start + along[0] * long, high, z], [start, high, z]], DEEP);
    for (const [across, rise, wide, tall] of [[0.1, 2.75, long * 0.55, 2.5], [long * 0.55 + 0.25, 2.75, long * 0.45 - 0.4, 2.5], [0.1, 0.1, long * 0.36, 2.5], [long * 0.36 + 0.25, 0.1, long * 0.64 - 0.4, 2.5]]) {
      framePanel(room, { from: [start + along[0] * across, rise, z + out[2] * 0.03], along, up: UP, out }, wide, tall, { look: PURPLE, field: FIELD, thick: 0.3 });
    }
  }
  shapes.quad([[left, high, from], [right, high, from], [right, high, to], [left, high, to]], dimmed(DEEP, 0.55));
  for (let x = left + 1; x < right; x += 2.1) {
    shapes.block([x, high - 0.4, (from + to) / 2], [0.7, 0.42, to - from], dimmed(PURPLE, 0.5), { cut: 0.12 });
  }
  // Its east end closes in to the red gap.
  const middle = (from + to) / 2;
  for (const side of [-1, 1]) {
    shapes.block([right - 0.1, low, middle + side * 2.45], [0.9, high - low, 1.9], dimmed(DEEP, 1.1), { cut: 0.16 });
    shapes.block([right - 0.42, low, middle + side * 1.62], [0.46, high - low - 0.8, 0.34], dimmed(PURPLE, 0.95), { cut: 0.1 });
  }
  shapes.block([right - 0.1, 4.2, middle], [0.9, high - 4.1, 4], DEEP, { cut: 0.12 });
  // Two square lamps on its end, seen from the shaft.
  hangLamp(room, [right - 0.58, 4.55, middle - 0.3], WEST, 0.46);
  hangLamp(room, [right - 0.7, 2.3, middle - 2.25], WEST, 0.46);
  const parts = 26;
  layMud(room, SHAFT.left, right + 0.1, SHAFT.from, SHAFT.to, parts, 16);
  for (const [x, z, size] of [[-19.4, 141.8, 1.1], [-20.4, 142.5, 0.8], [-23.6, 138.2, 1], [-18.9, 138, 0.8], [-22, 142.4, 0.6], [-29.8, 139, 0.9]]) {
    layBoulder(shapes, random, [x, 0.1, z], [size * 1.5, size * 0.9, size * 1.2], ROCK, 8);
  }
  for (const [x, z, tall] of [[-20.8, 142.2, 1.1], [-20, 142.6, 0.8], [-19.2, 142.4, 1.3], [-24.4, 137.8, 0.9]]) {
    growTooth(shapes, random, [x, 0.1, z], tall, 0.22, TOOTH);
  }
}

// The mud over a rectangle of ground.
function layMud({ shapes }, left, right, from, to, columns, rows, look = EARTH) {
  shapes.sheet(columns, rows, (u, v) => {
    const x = left + u * (right - left);
    const z = to - v * (to - from);
    return [x, mudAt(x, z), z];
  }, look, (u, v) => { return 0.75 + noiseAt(u * 14, v * 9) * 0.6; });
}

// The tunnel, the shaft and the framed room at its foot.
export function buildDescent(room) {
  const { cards, random, detail } = room;
  buildTunnel(room);
  buildShaft(room);
  buildVault(room);
  hangMoss(cards, random, { from: [TUNNEL.right - 0.4, 18.2, TUNNEL.to - 0.3], to: [TUNNEL.right - 1.6, 18.2, TUNNEL.to - 0.3], long: 1.2, share: 0.5, layers: detail.moss, tint: [2.2, 2.4, 2] });
  hangMoss(cards, random, { from: [SHAFT.right + 0.1, VAULT.high, VAULT.to], to: [SHAFT.right + 0.1, VAULT.high, VAULT.to - 2], long: 2.2, share: 0.6, layers: 2, tint: [0.75, 0.7, 0.42] });
}

/* The cave */

// The lamp post of the dim room: a thin mast with a small white light.
function raiseLampPost({ shapes, lights }, x, z) {
  const foot = mudAt(x, z);
  shapes.box([x, foot - 0.2, z], [0.34, 0.5, 0.34], dimmed(DEEP, 0.8));
  shapes.limb([[x, foot, z, 0.07], [x + 0.02, foot + 1.8, z, 0.05], [x, foot + 3.5, z, 0.045]], 6, dimmed(DEEP, 1.4));
  shapes.box([x, foot + 3.5, z], [0.24, 0.12, 0.24], dimmed(DEEP, 1.6));
  shapes.box([x, foot + 3.62, z], [0.17, 0.26, 0.17], { ...LAMP_WHITE, glow: 12 });
  for (const up of [-1, 1]) {
    lights.add([[x - 1.6, foot + 3.75, z + 0.02], [x + 1.6, foot + 3.75, z + 0.02], [x + 1.6, foot + 3.75 + up * 1.8, z + 0.02], [x - 1.6, foot + 3.75 + up * 1.8, z + 0.02]], WHOLE, [0.12, 0.13, 0.14, 0.9]);
  }
}

// The red gap, the cave and the dim room, with the mud that joins them.
export function buildCave(room) {
  const { shapes, cards, lights, random, detail } = room;
  const middle = (VAULT.from + VAULT.to) / 2;
  layMud(room, GAP.left, DIM.right, 135.4, DIM.to, 40, 18, { ...EARTH, tint: [0.46, 0.36, 0.3] });
  // The red gap: narrow, between two leaning frames.
  for (const side of [-1, 1]) {
    shapes.quad([[GAP.left, -0.6, middle + side * 1.7], [GAP.right, -0.6, middle + side * 1.5], [GAP.right, 4.4, middle + side * 1.1], [GAP.left, 4.4, middle + side * 1.3]], DEEP);
    let along = EAST;
    let start = GAP.left + 0.1;
    if (side > 0) {
      along = WEST;
      start = GAP.right - 0.1;
    }
    framePanel(room, { from: [start, 0.3, middle + side * 1.5], along, up: UP, out: [0, 0, -side] }, 3.3, 3.2, { look: PURPLE, field: FIELD, thick: 0.26 });
  }
  shapes.quad([[GAP.left, 4.3, middle - 2], [GAP.right, 4.3, middle - 2], [GAP.right, 4.3, middle + 2], [GAP.left, 4.3, middle + 2]], dimmed(DEEP, 0.4));
  const red = { kind: 4, tint: [1, 0.2, 0.13], glow: 8, grime: 0 };
  shapes.box([-16.6, 3.7, middle - 1.05], [0.6, 0.1, 0.1], red);
  shapes.box([-15.8, 0.75, middle + 1.32], [0.1, 0.5, 0.12], red);
  lights.add([[-17.5, 0, middle - 1.18], [-14.4, 0, middle - 1.18], [-14.6, 4.2, middle - 1.02], [-17.3, 4.2, middle - 1.02]], WHOLE, [0.2, 0.05, 0.055, 0.95]);
  // Its far end is a ragged hole.
  for (let number = 0; number < 11; number += 1) {
    const angle = (number / 10) * Math.PI;
    layBoulder(shapes, random, [CAVE.left + 0.1, Math.sin(angle) * 3.5 - 0.3, middle + Math.cos(angle) * 1.75], [0.9, 0.85, 1.15], dimmed(ROCK, 0.9), 7);
  }
  // The cave of dripping stone.
  hollow(shapes, [{ x: CAVE.left - 0.2, z: middle, half: 3, high: 4.6, y: 0 }, { x: -12, z: middle - 0.2, half: 3.6, high: 5.4, y: 0 }, { x: -9, z: middle - 0.4, half: 3.7, high: 5.8, y: 0 }, { x: DIM.left + 0.5, z: middle - 0.4, half: 3.6, high: 5.6, y: 0 }], { ...ROCK, tint: [0.42, 0.36, 0.3], metres: 4.4 }, { columns: 24, rows: 18, rough: 0.42, seed: 3 });
  // Behind the ragged hole the cave's wall closes round it.
  for (const side of [-1, 1]) {
    shapes.block([CAVE.left - 0.1, -0.6, middle + side * 2.9], [0.5, 6, 2.5], dimmed(ROCK, 0.8), { cut: 0.2 });
  }
  shapes.block([CAVE.left - 0.1, 3.5, middle], [0.5, 2.6, 4.6], dimmed(ROCK, 0.8), { cut: 0.2 });
  for (const [x, z, long, thick] of [[-12.6, 138.4, -1.9, 0.26], [-11.6, 141.4, -1.4, 0.24], [-10.4, 137.6, -2.1, 0.3], [-9.6, 139.8, -1.5, 0.27], [-8.2, 138, -1.8, 0.22], [-7.4, 141, -2.3, 0.3], [-10.9, 139.4, -1.1, 0.2], [-8.9, 141.9, -1.2, 0.2], [-12.2, 140, -0.9, 0.17], [-6.6, 138.8, -1.2, 0.18]]) {
    growTooth(shapes, random, [x, 5.35, z], long, thick, TOOTH);
  }
  for (const [x, z, high, thick] of [[-12.4, 137.4, 1.4, 0.26], [-11.8, 137, 0.9, 0.18], [-7.4, 142.2, 1.5, 0.28], [-8.3, 142.6, 1, 0.2], [-9.4, 142.4, 0.7, 0.16], [-6.8, 137, 0.8, 0.18]]) {
    growTooth(shapes, random, [x, 0.1, z], high, thick, TOOTH);
  }
  for (const [x, z, size] of [[-11.6, 141.8, 1.5], [-12.9, 142, 1], [-6.2, 137.2, 1.1], [-9, 137, 0.8], [3.2, 141.8, 1.7], [4.6, 139.8, 1.1], [-3.8, 142.4, 1.3], [2.6, 136.9, 0.9], [-2.6, 137.4, 0.7]]) {
    layBoulder(shapes, random, [x, mudAt(x, z) - 0.15, z], [size * 1.5, size * 0.75, size * 1.25], ROCK, 9);
  }
  // A warm lamp high in the wall of the cave, as from a window behind it.
  shapes.box([-8.6, 3.6, 143.05], [0.75, 0.5, 0.2], { ...LAMP_WHITE, tint: [1, 0.88, 0.62], glow: 6 });
  shapes.box([-8.6, 3.45, 143.15], [1.05, 0.8, 0.2], dimmed(DEEP, 0.9));

  // The dim room, blue-black, with walls of fine lines.
  const wall = { kind: 1, tint: [0.36, 0.45, 0.52], grime: 0.4, metres: 5 };
  const line = { kind: 1, tint: [0.8, 1, 1.12], grime: 0.1, metres: 2 };
  raiseWall(room, [DIM.right, DIM.to], [DIM.left, DIM.to], { foot: -0.6, top: DIM.high, lean: 0.8, look: wall, slabs: 4, studs: 26 });
  raiseWall(room, [DIM.right, DIM.from], [DIM.right, DIM.to], { foot: -0.6, top: DIM.high, lean: 0.8, look: wall, slabs: 3, studs: 20 });
  drawLines(room, { from: [DIM.right - 0.75, 0.6, DIM.from + 0.6], along: SOUTH, up: UP, out: WEST }, 6.4, 3, line);
  shapes.quad([[DIM.left, DIM.high, DIM.from - 1], [DIM.right, DIM.high, DIM.from - 1], [DIM.right, DIM.high, DIM.to], [DIM.left, DIM.high, DIM.to]], dimmed(wall, 0.5));
  // Its west side: rock over the cave's mouth.
  shapes.block([DIM.left - 0.4, 4.6, middle - 0.4], [1.2, DIM.high - 4.6, 8], dimmed(ROCK, 0.9), { cut: 0.2 });
  // The back of the hall's wall, with the crack between two black slabs.
  for (const side of [-1, 1]) {
    const inner = side * CRACK.half;
    const outer = side * 7.4;
    shapes.box([(inner + outer) / 2 + side * 0.5, -0.8, DIM.from - 0.1], [Math.abs(outer - inner) - 1, DIM.high + 0.9, 0.5], dimmed(wall, 0.7));
    const tall = CRACK.high - 0.4 - Number(side > 0) * 1.3;
    shapes.block([side * (CRACK.half + 0.86), -0.8, DIM.from + 0.05], [1.7, tall, 0.9], dimmed(BLACK, 1.4), { cut: 0.1, lean: [side * 0.08, -0.1] });
    carveMaze(room, { from: [side * (CRACK.half + 0.86) - 0.7, 0.5, DIM.from + 0.52], along: EAST, up: UP, out: SOUTH }, 1.4, 6.4, { cell: 0.36, look: null, line, share: Math.max(detail.studs, 0.4) });
    // The sides of the crack, all the way to the hall.
    shapes.quad([[inner, -0.8, DIM.from + 0.3], [inner, -0.8, HALL.to + 0.3], [inner, CRACK.high, HALL.to + 0.3], [inner, CRACK.high, DIM.from + 0.3]], dimmed(BLACK, 1.1));
  }
  shapes.box([0, CRACK.high - 1.2, DIM.from - 0.3], [2.4, 1.6, 1.2], dimmed(BLACK, 1));
  raiseLampPost(room, 2.9, 137.3);
  for (const [x, z, reach] of [[3.4, 138.6, 1.9], [-3.2, 138.4, 1.6], [1.8, 141.9, 2], [5.6, 141.6, 1.4], [-1.6, 141.2, 1.1]]) {
    layBoulder(shapes, random, [x, mudAt(x, z) - 0.12, z], [reach * 1.5, 0.42, reach * 1.1], { ...MOSS, tint: [0.62, 0.75, 0.56] }, 10);
  }
  growReeds(room.plants, random, [{ at: [4.2, 0.3, 137.6], reach: 0.9, count: 60, high: 0.7, tint: [0.2, 0.24, 0.1] }, { at: [-3.6, 0.3, 137.4], reach: 0.8, count: 50, high: 0.6, tint: [0.2, 0.24, 0.1] }], { share: detail.reeds, parts: detail.blades });
  hangMoss(cards, random, { from: [5.6, 7.6, DIM.from + 0.6], to: [3, 7.6, DIM.from + 0.6], long: 3, share: 0.8, layers: detail.moss, tint: [0.6, 0.72, 0.6] });
  hangMoss(cards, random, { from: [-12.8, 5, 137.2], to: [-10.8, 5, 137], long: 1.8, share: 0.6, layers: 2, tint: [0.85, 0.7, 0.35] });
}

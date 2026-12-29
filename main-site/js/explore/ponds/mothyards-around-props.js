// Explore: the loose things of the Mothyards (see mothyards-around.js): shipping
// containers, wrecked lorries with their open cabs, crates and heaps of rubble.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { KIND } from "./mothyards-around-look.js";

const DARK = { kind: KIND.metal, a: 0.7, tint: [0.24, 0.23, 0.24] };
const RUST = { kind: KIND.metal, a: 0.8, tint: [0.8, 0.62, 0.55] };
const STEEL = { kind: KIND.metal, a: 0.35, tint: [0.55, 0.56, 0.58] };
const TYRE = { kind: KIND.metal, a: 1, tint: [0.15, 0.15, 0.16] };
export const WHITE_SHEETS = [1.35, 1.34, 1.28];
export const RUST_TINT = [1.05, 0.62, 0.52];

// A shipping container with its frame, corner blocks and barred doors.
export function addContainer(yard, place, turns, tint, rusty = 0.62, long = 6.06) {
  yard.within(place, turns, function build() {
    const half = long / 2;
    yard.box([2.36, 2.46, long - 0.08], [0, 0.07, 0], { kind: KIND.corrugated, a: rusty, tint });
    const frame = { kind: KIND.metal, a: 0.6, tint: [tint[0] * 0.5, tint[1] * 0.5, tint[2] * 0.5] };
    for (const across of [-1.19, 1.19]) {
      for (const deep of [-half, half]) {
        yard.beam([across, 0, deep], [across, 2.6, deep], 0.17, frame);
      }
      yard.beam([across, 2.56, -half], [across, 2.56, half], 0.13, frame);
      yard.beam([across, 0.08, -half], [across, 0.08, half], 0.17, frame);
    }
    for (const level of [0.08, 2.56]) {
      yard.beam([-1.19, level, -half], [1.19, level, -half], 0.14, frame);
    }
    for (const door of [-0.58, 0.58]) {
      yard.box([1.06, 2.2, 0.06], [door, 0.2, -half - 0.02], { kind: KIND.metal, a: rusty, tint: [tint[0] * 0.75, tint[1] * 0.75, tint[2] * 0.75] });
      for (const bar of [-0.28, 0.28]) {
        yard.beam([door + bar, 0.2, -half - 0.09], [door + bar, 2.4, -half - 0.09], 0.05, STEEL);
      }
    }
  });
}

// A flat square crate of planks or sheet, with a lid.
export function addCrate(yard, place, turn, size, look) {
  yard.box([size, size * 0.72, size * 0.8], place, look, turn);
  yard.box([size * 1.06, size * 0.07, size * 0.86], [place[0], place[1] + size * 0.72, place[2]], DARK, turn);
}

// A wrecked lorry: a square cab whose windows are gone, with a grille, a chassis
// and wheels. `load`: { tint, rusty } of the ribbed box it carries, or null.
export function addTruck(yard, place, turn, load, isPoor = false, tilt = 0) {
  yard.within(place, [turn, tilt, tilt * 0.8], function build() {
    const cab = { kind: KIND.metal, a: 0.66, tint: [0.78, 0.7, 0.55] };
    const front = -3.7;
    const back = -1.75;
    yard.beam([-0.45, 0.9, front + 0.3], [-0.45, 0.9, 4.3], 0.16, DARK, 0.3);
    yard.beam([0.45, 0.9, front + 0.3], [0.45, 0.9, 4.3], 0.16, DARK, 0.3);
    // The lower half of the cab, a dark hollow over it, and the roof on posts.
    yard.box([2.42, 1.08, back - front], [0, 0.82, (front + back) / 2], cab);
    yard.box([2.2, 0.02, back - front - 0.16], [0, 1.92, (front + back) / 2], DARK);
    yard.box([2.42, 0.14, back - front + 0.1], [0, 2.92, (front + back) / 2], cab, 0, 0.02);
    for (const across of [-1.13, 1.13]) {
      yard.beam([across, 1.88, front + 0.08], [across * 0.97, 2.95, front + 0.24], 0.13, cab);
      yard.beam([across, 1.88, back - 0.1], [across, 2.95, back - 0.1], 0.2, cab);
      yard.box([0.05, 0.42, 0.24], [across * 1.16, 2.1, front + 0.2], DARK);
    }
    yard.face([[-1.1, 1.88, back - 0.08], [1.1, 1.88, back - 0.08], [1.1, 2.95, back - 0.08], [-1.1, 2.95, back - 0.08]], cab);
    yard.beam([0, 1.9, front + 0.08], [0, 2.93, front + 0.24], 0.06, cab);
    if (!isPoor) {
      // Seats, wheel, grille, lamps and bumper.
      yard.box([0.6, 0.62, 0.16], [-0.55, 1.92, back - 0.5], DARK, 0, 0.15);
      yard.box([0.6, 0.62, 0.16], [0.55, 1.92, back - 0.5], DARK, 0, 0.15);
      for (let slat = 0; slat < 7; slat += 1) {
        yard.box([1.36, 0.06, 0.06], [0, 0.98 + slat * 0.11, front - 0.04], DARK);
      }
      for (const across of [-0.93, 0.93]) {
        yard.pipe([across, 1.18, front - 0.07], [across, 1.18, front + 0.04], 0.17, 0.17, 8, STEEL, { startCap: true });
      }
    }
    yard.box([2.5, 0.3, 0.22], [0, 0.5, front - 0.08], RUST);
    let sides = 10;
    if (isPoor) {
      sides = 6;
    }
    for (const across of [-1.0, 1.0]) {
      for (const deep of [-2.75, 1.9, 3.2]) {
        yard.pipe([across - 0.18, 0.46, deep], [across + 0.18, 0.46, deep], 0.52, 0.52, sides, TYRE, { startCap: true, endCap: true });
        if (!isPoor) {
          yard.pipe([across - 0.2, 0.46, deep], [across + 0.2, 0.46, deep], 0.24, 0.24, 7, RUST, { startCap: true, endCap: true });
        }
      }
    }
    if (load !== null) {
      addContainer(yard, [0, 1.06, 1.55], [0, 0, 0], load.tint, load.rusty, 5.6);
    } else {
      yard.box([2.4, 0.14, 5.7], [0, 1.05, 1.5], RUST);
      yard.box([2.4, 0.6, 0.08], [0, 1.15, 4.3], RUST);
    }
  });
}

// A heap of broken concrete against a wall: a low rough mound with plates and
// bent bars sticking out of it.
export function addRubble(yard, random, place, turn, size, isPoor = false) {
  yard.within(place, [turn, 0, 0], function build() {
    let sides = 12;
    let rows = 4;
    let plates = 16;
    if (isPoor) {
      sides = 7;
      rows = 2;
      plates = 4;
    }
    const rings = [];
    for (let row = 0; row <= rows; row += 1) {
      const share = 1 - row / rows;
      const ring = [];
      for (let side = 0; side < sides; side += 1) {
        const angle = side / sides * Math.PI * 2;
        const rough = 0.7 + 0.6 * fractalNoise(Math.cos(angle) * 1.8 + place[0], Math.sin(angle) * 1.8 + row * 0.8, 88, 2);
        ring.push([Math.cos(angle) * size[0] * share * rough, size[1] * (1 - share * share) * (0.6 + 0.5 * rough) - 0.12 * Number(row === 0), Math.sin(angle) * size[2] * share * rough]);
      }
      rings.push(ring);
    }
    yard.loft(rings, { kind: KIND.ground, a: 0, b: 0.35, tint: [0.92, 0.92, 0.95] });
    for (let plate = 0; plate < plates; plate += 1) {
      const angle = random() * 6.28;
      const out = Math.sqrt(random()) * 0.95;
      const wide = 0.3 + random() * 1.1;
      yard.box([wide, 0.12 + random() * 0.2, wide * (0.5 + random() * 0.6)], [Math.cos(angle) * out * size[0], size[1] * (1 - out * out) * 0.8, Math.sin(angle) * out * size[2]], { kind: KIND.concrete, a: 0.7, tint: [0.76, 0.75, 0.75] }, random() * 6.28, (random() - 0.5) * 0.9, (random() - 0.5) * 0.9);
    }
    if (!isPoor) {
      for (let bar = 0; bar < 4; bar += 1) {
        const across = (random() - 0.5) * size[0];
        yard.beam([across, size[1] * 0.4, 0], [across + (random() - 0.5) * 1.6, size[1] * (0.9 + random() * 0.8), (random() - 0.5) * 2], 0.05, RUST);
      }
    }
  });
}

// Explore: what stands far off round the Gardens of Esila (see
// gardens-of-esila-around.js): the pointed Awoken gate behind the dome, and in the
// haze on the right the palace: a tall tower with thin needles and domes on its
// own shelf of rock, under mountains.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { KIND, addCrag, addTube, addTurned, joinRows } from "./gardens-of-esila-around-shapes.js";

const GATE = { x: -34, z: -262, foot: -30 };
const PALACE = { x: 330, z: 118, foot: -26 };

// `lit` is how pale it is: 1 is white in the haze.
function pale(lit, tone = 1) {
  return { kind: KIND.far, tone, moss: lit, open: 1 };
}

// Adds the gate: two tall blades that meet in a point.
export function addGate(heap, fine) {
  for (const side of [-1, 1]) {
    for (const inner of [0, 1]) {
      const path = [];
      const steps = Math.round(12 * fine);
      for (let step = 0; step <= steps; step += 1) {
        const share = step / steps;
        const out = side * (24 - inner * 6.4) * Math.pow(Math.max(0, 1 - Math.pow(share, 2.2)), 0.72);
        path.push([GATE.x + out, GATE.foot + (112 - inner * 14) * share, GATE.z + inner * 3, (4.4 - inner * 2) * (1.1 - 0.8 * share)]);
      }
      addTube(heap, path, { ...pale(0.6 + 0.3 * inner, 1.05), around: Math.round(7 * fine), squash: 0.6 });
    }
  }
}

// Adds the palace and what stands about it.
export function addPalace(heap, fine) {
  const { x, z, foot } = PALACE;
  const around = Math.round(22 * fine);
  // The great tower: a tall bell with ribs, and a dark eye near its top.
  addTurned(heap, [[34, 0], [30, 16], [23, 46], [18, 86], [15, 126], [12.4, 156], [8.4, 178], [4, 192], [0.4, 202]], { x, y: foot, z, around, ...pale(0.75), waves: [8, 0.05] });
  for (let rib = 0; rib < 6; rib += 1) {
    const way = (rib / 6) * 6.283 + 0.3;
    const path = [[52, 0, 5], [36, 30, 4.4], [25, 80, 3.4], [17, 140, 2.4], [9, 184, 1.4]].map((row) => {
      return [x + Math.cos(way) * row[0], foot + row[1], z - Math.sin(way) * row[0], row[2]];
    });
    addTube(heap, path, { ...pale(0.9), around: Math.max(4, Math.round(6 * fine)), squash: 1.5 });
  }
  const eyeWay = Math.atan2(z, -x);
  addTurned(heap, [[0, -5], [4.6, -3], [5.4, 0], [4.6, 3], [0, 5]], { x: x + Math.cos(eyeWay) * 9, y: foot + 166, z: z - Math.sin(eyeWay) * 9, around: 10, ...pale(0, 0.35) });
  // Needles and small domes to both sides.
  for (let number = 0; number < 15; number += 1) {
    const turn = (number * 0.618) % 1;
    const along = (turn - 0.5) * 230;
    const off = 34 + 70 * ((number * 0.377) % 1);
    const placeX = x - 0.34 * along - off * 0.8;
    const placeZ = z + 0.94 * along - off * 0.3;
    const tall = 30 + 62 * ((number * 0.731) % 1);
    addTurned(heap, [[3.2, 0], [2.4, tall * 0.3], [1.7, tall * 0.62], [2.1, tall * 0.68], [0.8, tall * 0.8], [0.1, tall]], { x: placeX, y: foot + 2, z: placeZ, around: 7, ...pale(0.9) });
    if (number % 2 === 0) {
      const wide = 6 + 7 * ((number * 0.47) % 1);
      addTurned(heap, [[wide, 0], [wide * 1.02, wide * 0.5], [wide * 0.8, wide * 0.95], [wide * 0.36, wide * 1.22], [0.2, wide * 1.6]], { x: placeX + 13, y: foot, z: placeZ + 9, around: 12, ...pale(0.7) });
    }
  }
  // A long low wall with bays.
  addTurned(heap, [[74, -6], [73, 12], [70, 13], [30, 18]], { x, y: foot, z, around: Math.round(30 * fine), ...pale(0.65), waves: [24, 0.02] });
}

// Adds the shelf the palace stands on, and the mountains behind it.
export function addMountains(heap, fine) {
  const { x, z, foot } = PALACE;
  addCrag(heap, { x: x + 10, z, top: foot + 2, foot: -70, rows: [[0, 150], [0.6, 128], [1, 104]], rough: 7, seed: 871, tone: 1.1, moss: 0.9, squash: 1.3, dome: 2, around: Math.round(26 * fine), up: Math.round(5 * fine) });
  const columns = Math.round(56 * fine);
  let former = null;
  for (let row = 0; row <= 5; row += 1) {
    const share = row / 5;
    const line = [];
    for (let column = 0; column <= columns; column += 1) {
      const turn = -0.62 + (column / columns) * 2.5;
      const reach = 470 + 90 * share + 60 * fractalNoise(turn * 4 + 9, 3, 873, 2);
      const ends = smoothStep(0, 0.16, column / columns) * smoothStep(1, 0.84, column / columns);
      const peak = 40 + 170 * Math.pow(fractalNoise(turn * 3.4 + 20, 7, 875, 4), 1.6) * Math.sin((column / columns) * 3.1416);
      const height = -60 + (60 + peak) * share * ends + 26 * (fractalNoise(turn * 17 + 5, share * 5 + 5, 877, 3) - 0.5) * Math.sin(share * 3.1416);
      line.push(heap.corner(Math.cos(turn) * reach, height, Math.sin(turn) * reach, [KIND.far, 0.62 + 0.4 * share, 0.12 + 0.3 * fractalNoise(turn * 26 + 4, share * 9 + 4, 879, 2), 1], column * 9, height));
    }
    if (former !== null) {
      joinRows(heap, line, former);
    }
    former = line;
  }
}

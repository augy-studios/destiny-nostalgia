// Explore: the caves of the Bay of Drowned Wishes (see drowned-wishes-around.js):
// the tunnel behind the door with the blue light, the round chamber it leads to,
// lit through a hole in its roof, and the cave one comes in by at the back.

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { DOOR, LAIR, MOUTH } from "./drowned-wishes-around-plan.js";
import { KIND, addLooseRock, addSplitStone, blocksAt, weave } from "./drowned-wishes-around-stone.js";

// The middle line of each cave's floor: [x, floor, z, half width, height].
// Their ends are wide, so nobody looks past them into the inside of the cliff.
const TUNNEL = [[84.2, DOOR.floor, -117.5, 6.6, 10.8], [86.4, DOOR.floor, -117.4, 4.6, 8], [89.5, 3.9, -117, 3.7, 6.8], [93, 4.2, -115.6, 3.6, 6.4], [98, 4.6, -115.8, 3.4, 6], [102, 4.9, -117.2, 4, 6.6], [109, 5, -118, 5.4, 7.8]];
const CAVE = [[11.5, 0.1, 67.2, 13, 17], [12.6, 0.2, 70.4, 9.8, 12.4], [13.6, 0.5, 75.5, 8.3, 9.8], [15, 0.8, 82, 7.4, 8.6], [21, 1.4, 92, 6, 7], [28, 1.8, 99, 4.6, 5.4], [34, 2, 103, 2, 2.6]];

// The place on a cave's middle line at a share of its length.
function lineAt(line, share) {
  const place = Math.min(0.9999, Math.max(0, share)) * (line.length - 1);
  const number = Math.floor(place);
  const along = place - number;
  return line[number].map((value, index) => {
    return value + (line[number + 1][index] - value) * along;
  });
}

// Adds one cave as a hose of rock seen from inside, with a flat floor.
// `lookOf(x, y, z, share)` gives how much light there is, up to 0.6: from there
// on the shader takes a corner for crystal.
function addHose(heap, line, sizes, isClosed, lookOf) {
  const { around, steps, seed } = sizes;
  const rows = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const here = lineAt(line, share);
    const before = lineAt(line, share - 0.04);
    const after = lineAt(line, share + 0.04);
    const length = Math.hypot(after[0] - before[0], after[2] - before[2]);
    const sideX = -(after[2] - before[2]) / length;
    const sideZ = (after[0] - before[0]) / length;
    const numbers = [];
    for (let turn = 0; turn <= around; turn += 1) {
      if (turn === around) {
        numbers.push(numbers[0]);
        continue;
      }
      const angle = (turn / around) * Math.PI * 2;
      const drum = Math.abs(((turn / around) * 2 + 0.5) % 2 - 1) * 15;
      const alongLine = share * 40;
      let bulge = blocksAt(alongLine, drum, 3.4, 4.2, seed) * 1.3 + (fractalNoise(alongLine * 0.6 + 9, drum * 0.6 + 9, seed + 1, 3) - 0.5) * 1.5;
      let up = Math.sin(angle);
      const across = Math.cos(angle);
      let tone = 0.8;
      let mossy = 0;
      if (up < 0) {
        // The floor: nearly flat, higher at the walls.
        up = 0.05 * Math.abs(across) - 0.02 + 0.025 * (bulge - 0.6);
        bulge *= Math.abs(across);
        tone = 1.05;
        mossy = 0;
      }
      const pointX = here[0] + sideX * across * (here[3] + bulge);
      const pointZ = here[2] + sideZ * across * (here[3] + bulge);
      const pointY = here[1] + up * (here[4] + bulge);
      const light = lookOf(pointX, pointY, pointZ, share);
      numbers.push(heap.corner(pointX, pointY, pointZ, [KIND.cave, tone * (0.8 + 0.3 * bulge), mossy, light]));
    }
    rows.push(numbers);
  }
  weave(heap, rows, false);
  if (isClosed) {
    // Its far end: a wall of rock.
    const last = rows[rows.length - 1];
    const end = line[line.length - 1];
    const back = heap.corner(end[0] + 1.6, end[1] + end[4] * 0.4, end[2] + 1.2, [KIND.cave, 0.8, 0, 0.1]);
    for (let turn = 1; turn < last.length; turn += 1) {
      heap.face(last[turn - 1], last[turn], back);
    }
  }
}

// How much of the daylight through the roof reaches a place, 0 to 1, and how
// much of the crystal's blue. Written into the corners after they are lit.
export function caveLightAt(pointX, pointY, pointZ) {
  if (pointZ > 0) {
    return [0, 0];
  }
  const offX = pointX - LAIR.holeX + 3.4 * (1 - Math.min(1, (pointY - LAIR.floor) / 20));
  const offZ = pointZ - LAIR.holeZ - 2 * (1 - Math.min(1, (pointY - LAIR.floor) / 20));
  const away = Math.hypot(offX, offZ);
  let shaft = 0.96 * Math.exp(-away * away / 85) + 0.34 * Math.exp(-away / 15);
  if (pointY > LAIR.top + 1) {
    shaft = 0.7 + 0.3 * smoothStep(LAIR.top, 40, pointY);
  }
  const throat = Math.hypot(pointX - 88, (pointZ + 116.6) * 0.8, (pointY - 7) * 0.6);
  const blue = Math.exp(-throat * throat / 95) + 0.32 * smoothStep(12, 20, pointY) * smoothStep(24, 20, pointY);
  return [Math.min(1, shaft * smoothStep(92, 106, pointX)), Math.min(1, blue)];
}

// The height of the chamber's floor.
export function lairFloorAt(pointX, pointZ) {
  const offX = pointX - LAIR.x;
  const offZ = pointZ - LAIR.z;
  const away = Math.hypot(offX, offZ);
  const rough = (fractalNoise(pointX * 0.2 + 5, pointZ * 0.2 + 60, 671, 3) - 0.5) * 1.1 * smoothStep(0, 9, Math.hypot(offX + 17, offZ));
  // The ledge at the back.
  const ledge = 2.3 * smoothStep(11.5, 12.6, offX - 0.25 * offZ + (fractalNoise(pointZ * 0.3 + 9, 3, 673, 2) - 0.5) * 3);
  return LAIR.floor + rough + ledge + 0.5 * smoothStep(15, 19, away);
}

// Adds the chamber: walls of blocks, a roof of blue crystal, the shaft up to the
// cliff's top, and the floor.
function addChamber(heap, quality) {
  const around = countFor(quality, 76, 52, 30);
  // [height, reach]
  const profile = [[3.6, 20.4], [6, 20], [8, 19.7], [10, 19.4], [12, 18.8], [14, 17.8], [15.6, 16], [16.8, 13.6], [17.8, 11.2], [18.8, 9], [20.4, 7.6], [24, 7.2], [28, 7.4], [32, 7.6], [36, 7.8], [39.5, 7.7], [41, 6.2]];
  const rows = [];
  profile.forEach((level, row) => {
    const toward = smoothStep(14, 18.8, level[0]);
    const middleX = LAIR.x + (LAIR.holeX - LAIR.x) * toward;
    const middleZ = LAIR.z + (LAIR.holeZ - LAIR.z) * toward;
    const numbers = [];
    for (let turn = 0; turn <= around; turn += 1) {
      if (turn === around) {
        numbers.push(numbers[0]);
        continue;
      }
      const angle = (turn / around) * Math.PI * 2;
      const drum = Math.abs(((turn / around) * 2) % 2 - 1) * 58;
      const calm = smoothStep(41, 36, level[0]);
      const byTunnel = 0.1 + 0.9 * smoothStep(0.32, 0.5, Math.hypot(Math.sin(angle), Math.min(0, Math.cos(angle)) + 1));
      const bulge = (blocksAt(drum, level[0], 5, 6, 677) - 0.5) * 3 * calm * byTunnel;
      const reach = level[1] + bulge * (1 - 0.6 * toward);
      const isRoof = level[0] > 14.5 && level[0] < 20.5;
      const drop = (blocksAt(drum + 200, row * 3, 4, 4, 679) - 0.4) * 2.4;
      let height = level[0];
      if (isRoof) {
        height -= drop;
      }
      // Blue crystal in the roof, and dark sparkling crystal down the south wall.
      let crystal = 0;
      const patch = fractalNoise(drum * 0.09 + 9, level[0] * 0.12 + 9, 683, 2);
      const isSouth = Math.sin(angle) > 0.45 && level[0] > 7;
      if ((isRoof && patch > 0.36) || (isSouth && level[0] < 15 && patch > 0.4)) {
        crystal = 1;
      }
      const pointX = middleX + Math.cos(angle) * reach;
      const pointZ = middleZ + Math.sin(angle) * reach;
      // The hole the tunnel comes in by is cut by the shader.
      const number = heap.corner(pointX, height, pointZ, [KIND.cave, 0.85 + 0.12 * bulge, 0.25 * (1 - crystal), 0.6 + 0.4 * crystal]);
      numbers.push(number);
    }
    rows.push(numbers);
  });
  weave(heap, rows, false);
  // The floor, ring by ring.
  const rings = countFor(quality, 20, 13, 8);
  const floor = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const numbers = [];
    for (let turn = 0; turn <= around; turn += 1) {
      if (turn === around) {
        numbers.push(numbers[0]);
        continue;
      }
      const angle = (turn / around) * Math.PI * 2;
      // It reaches a little way into the tunnel.
      const reach = 0.001 + (21 + 5 * smoothStep(-0.95, -0.985, Math.cos(angle))) * (ring / rings);
      const pointX = LAIR.x + Math.cos(angle) * reach;
      const pointZ = LAIR.z + Math.sin(angle) * reach;
      const grass = smoothStep(0.36, 0.55, fractalNoise(pointX * 0.16 + 3, pointZ * 0.16 + 90, 687, 2)) * smoothStep(19, 12, reach);
      numbers.push(heap.corner(pointX, lairFloorAt(pointX, pointZ), pointZ, [KIND.cave, 0.95, grass, 0.6]));
    }
    floor.push(numbers);
  }
  weave(heap, floor, false);
}

// Adds the tunnel behind the door, and the cave one comes in by, which closes in
// the dark.
export function addTunnels(heap, quality) {
  const steps = countFor(quality, 30, 20, 17);
  addHose(heap, TUNNEL, { around: countFor(quality, 30, 24, 20), steps, seed: 661 }, false, function tunnelOpen() {
    return 0.5;
  });
  addHose(heap, CAVE, { around: countFor(quality, 56, 38, 20), steps: Math.round(steps * 1.4), seed: 663 }, true, function caveOpen(pointX, pointY, pointZ, share) {
    return Math.min(0.58, 0.34 + 1.7 * Math.max(0, 0.3 - share));
  });
}

// Adds the chamber and the boulders in it.
export function addLair(heap, quality, random) {
  addChamber(heap, quality);
  // Boulders on the chamber's floor: a split one with the tree, a dark leaning
  // one in the middle, and loose ones round the walls.
  const detail = countFor(quality, 20, 13, 9);
  const floor = lairFloorAt(129, -124) - 0.3;
  const inside = { kind: KIND.cave, rough: 0.24, tone: 1.05, moss: 0.75, pinch: 0.5, detail };
  addSplitStone(heap, [[-3.4, -1], [-3.1, 1.6], [-1.2, 3.2], [0.6, 3], [2.6, 1.7], [3.6, -1]], 4.6, { ...inside, x: 130, y: floor, z: -125.4, turn: 0.4, seed: 691, splits: [[0.3, 0.3, 1.1]] });
  addSplitStone(heap, [[-3.6, -1], [-2.6, 1.6], [1.4, 4], [2.6, 3], [3.2, -1]], 3, { ...inside, x: 121, y: floor, z: -114.6, turn: -0.5, seed: 693, tone: 0.6, splits: [[1.2, 0.3, 0.7]] });
  addSplitStone(heap, [[-3.2, -1], [-3.4, 2.4], [-1, 4.4], [2, 4.1], [3.6, 1.6], [3.4, -1]], 6, { ...inside, x: 114, y: floor, z: -128.4, turn: 0.9, seed: 695, rough: 0.12 });
  for (let index = 0; index < 13; index += 1) {
    const angle = 0.4 + index * 0.43 + random() * 0.2;
    const reach = 15.6 + random() * 3;
    const pointX = LAIR.x + Math.cos(angle) * reach;
    const pointZ = LAIR.z + Math.sin(angle) * reach;
    if (pointX < 113 && Math.abs(pointZ + 118) < 6) {
      continue;
    }
    const size = 0.9 + random() * 2.2;
    addLooseRock(heap, random, [pointX, lairFloorAt(pointX, pointZ) + size * 0.15, pointZ], size, Math.ceil(detail * 0.5), { tone: 0.8, moss: 0.4, flat: 0.8, kind: KIND.cave });
  }
}

/* ------------------------------------------------------------------ */
/* What is under a place in there                                       */
/* ------------------------------------------------------------------ */

// The floor and the roof of the caves at a place, for one at `nearY`, or null
// where there is none. Fills in `answer` ({ height, ceiling }).
export function caveAt(pointX, pointZ, nearY, answer) {
  const fromHole = Math.hypot(pointX - LAIR.holeX, pointZ - LAIR.holeZ);
  const fromMiddle = Math.hypot(pointX - LAIR.x, pointZ - LAIR.z);
  if (fromHole < LAIR.holeRadius - 0.6) {
    answer.height = lairFloorAt(pointX, pointZ);
    answer.ceiling = undefined;
    return true;
  }
  if (fromMiddle < LAIR.radius - 0.4 && nearY < 24) {
    answer.height = lairFloorAt(pointX, pointZ);
    answer.ceiling = 14.4 + 2.6 * smoothStep(17, 10, fromMiddle);
    return true;
  }
  for (const line of [TUNNEL, CAVE]) {
    for (let index = 1; index < line.length; index += 1) {
      const from = line[index - 1];
      const to = line[index];
      const wayX = to[0] - from[0];
      const wayZ = to[2] - from[2];
      const along = Math.min(1, Math.max(0, ((pointX - from[0]) * wayX + (pointZ - from[2]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
      const aside = Math.hypot(pointX - from[0] - wayX * along, pointZ - from[2] - wayZ * along);
      const floor = from[1] + (to[1] - from[1]) * along;
      const tall = from[4] + (to[4] - from[4]) * along;
      const wide = from[3] + (to[3] - from[3]) * along;
      if (aside < wide && nearY < floor + tall + 2 && (line !== CAVE || pointZ > MOUTH.z - 1)) {
        answer.height = floor;
        answer.ceiling = floor + tall * (0.92 - 0.35 * (aside / wide) * (aside / wide));
        return true;
      }
    }
  }
  return false;
}

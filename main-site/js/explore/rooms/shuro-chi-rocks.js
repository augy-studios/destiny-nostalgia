// Explore: the rock the First Spire stands on (see shuro-chi.js), the cliffs
// round it, the great door at its foot, and what stands far away in the haze.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { FORECOURT, GATE, beforeGate } from "./shuro-chi-plan.js";
import { KIND, addBox, addCrag, addPanel, addPost, addRoundWall, addTube, addTurned, addTusk, joinRows } from "./shuro-chi-shapes.js";
import { RECTS, addBall } from "./shuro-chi-tower.js";

// The rocks: [x, z, reach at the top, height of the top, how much wider at the
// foot, moss, how pointed (0 is flat), squash, turn]. They all go down into the
// mist.
const ROCKS = [
  // What the tower stands on.
  [2, 3, 37, -5, 1.2, 0.2, 0, 1, 0],
  // The ground of the gorge before the great door.
  [-34, -68, 31, -14, 1.2, 0.85, 0, 0.52, 2.04],
  // The ledge one comes from.
  [-53, -77, 8.4, 12.6, 1.7, 0.9, 0.1, 1, 0], [-51, -46, 7, -1, 1.7, 0.9, 0.5, 1, 0],
  // The long cliff on the other side of the gorge.
  [-9.5, -56, 11, 22, 1.25, 0.65, 0.35, 1, 0], [-19, -81, 12.5, 26, 1.25, 0.7, 0.3, 1, 0], [-37, -110, 16, 23, 1.3, 0.8, 0.35, 1, 0], [7, -72, 17, 31, 1.25, 0.75, 0.3, 1, 0], [-8, -104, 20, 34, 1.25, 0.7, 0.3, 1, 0], [-37, -138, 18, 19, 1.4, 0.8, 0.4, 1, 0],
  // The high rock with trees behind the tower, and the cliff of the other drum.
  [1, -45.5, 6.5, 30, 1.6, 0.7, 0.4, 1, 0], [57, -51, 18, 41, 1.35, 0.7, 0.15, 1, 0], [46.5, -29, 8.5, 31.2, 1.9, 0.85, 0.12, 1, 0], [82, -72, 23, 29, 1.3, 0.8, 0.35, 1, 0], [35, -100, 26, 26, 1.3, 0.8, 0.35, 1, 0], [31, -66, 13, 35, 1.4, 0.8, 0.3, 1, 0],
  // Beside the door, and the shelf over it.
  [-23.4, -35, 3, 10.5, 1.3, 0.7, 0.4, 1, 0],   [-18, -37.2, 3.7, 12.4, 1.15, 0.7, 0.2, 1, 0], [-31.8, -35, 3.8, 16.4, 1.3, 0.6, 0.55, 1, 0], [-11, -41.6, 5, 7, 1.4, 0.6, 0.3, 1, 0],
  // The mossy rocks before the tower, down to the south-west.
  [-40, -35.4, 6, 13.6, 1.5, 0.98, 0.45, 1, 0], [-36, -27.5, 6, 12.4, 1.9, 0.98, 0.5, 1, 0], [-43, -18, 7.2, 12.6, 2.1, 0.98, 0.6, 1, 0], [-52, -28, 8.5, 4, 2.3, 0.98, 0.5, 1, 0], [-46, -4, 7, 13.4, 1.9, 0.8, 0.3, 1, 0], [-60, -10, 8, 1, 2.1, 0.95, 0.6, 1, 0], [-48, 12, 7, 15.4, 1.9, 0.75, 0.4, 1, 0], [-61, 14, 9, 5, 2, 0.9, 0.5, 1, 0], [-51, 29, 8, 11, 1.7, 0.75, 0.35, 1, 0], [-68, 32, 9, -4, 1.9, 0.9, 0.5, 1, 0],
  // Lower ones that lean on their feet.
  [-78, 6, 9, -26, 1.8, 0.9, 0.6, 1, 0], [-58, 52, 11, -18, 1.8, 0.9, 0.5, 1, 0], [-14, 72, 12, -30, 1.8, 0.9, 0.5, 1, 0], [38, 64, 11, -14, 1.9, 0.9, 0.5, 1, 0], [72, 28, 13, -22, 1.8, 0.9, 0.5, 1, 0], [94, -22, 12, -10, 1.8, 0.9, 0.5, 1, 0], [106, -86, 14, -4, 1.7, 0.9, 0.4, 1, 0], [62, -122, 13, -20, 1.8, 0.9, 0.5, 1, 0], [-64, -118, 13, -30, 1.8, 0.9, 0.5, 1, 0], [-72, -36, 10, -34, 1.8, 0.9, 0.6, 1, 0], [16, -132, 12, 6, 1.7, 0.85, 0.4, 1, 0],
  // South and east of it.
  [-36, 41, 7, 10, 1.9, 0.8, 0.4, 1, 0], [-21, 46.5, 6, 11.5, 1.9, 0.7, 0.5, 1, 0], [7, 49.5, 6.5, 12, 1.8, 0.7, 0.45, 1, 0], [-7, 53, 9, -2.4, 1.5, 0.95, 0.1, 1, 0], [24, 50, 8, 7, 1.8, 0.85, 0.4, 1, 0], [42, 39, 8, 13, 1.7, 0.7, 0.4, 1, 0], [51, 17, 8, 8, 1.8, 0.85, 0.4, 1, 0], [50, -5, 7, 13, 1.8, 0.7, 0.4, 1, 0], [70, -20, 14, 10, 1.6, 0.9, 0.35, 1, 0],
];
// Far away: [x, z, reach, top].
const FAR_ROCKS = [
  [-210, 330, 26, 34], [-262, 300, 20, 62], [-300, 350, 34, 44], [-170, 395, 18, 78], [-120, 430, 30, 30], [-360, 260, 30, 70], [-420, 120, 40, 36], [330, 210, 40, 58], [390, 120, 26, 90], [420, 30, 44, 50], [260, 320, 30, 40], [330, -240, 46, 72], [250, -330, 36, 100],
  [120, -420, 50, 66], [-60, -460, 34, 92], [-230, -390, 44, 54], [-380, -270, 40, 84], [-480, -90, 36, 60], [40, 460, 38, 56], [170, 420, 24, 86],
];

// A number from 0 to 1 that belongs to a cell.
function cellNumber(cell, seed) {
  const value = Math.sin(cell * 127.1 + seed * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// How far the rock stands out at a place on its way round, from 0 to 1: rounded
// upright pillars side by side with cracks between them. `about` counts pillars,
// `count` is how many there are, `share` the height. Every pillar has a height of
// its own, and over it the rock steps back.
function pillarAt(about, count, share, seed) {
  let best = 0;
  const cell = Math.floor(about);
  for (let next = -1; next <= 1; next += 1) {
    const own = (((cell + next) % count) + count) % count;
    const middle = cell + next + 0.5 + 0.5 * (cellNumber(own, seed) - 0.5);
    const away = Math.abs(about - middle) / (0.5 + 0.28 * cellNumber(own, seed + 3));
    if (away >= 1) {
      continue;
    }
    const top = 0.62 + 0.55 * cellNumber(own, seed + 7);
    const kept = 1 - 0.7 * smoothStep(top - 0.045, top + 0.015, share);
    best = Math.max(best, Math.sqrt(1 - away * away) * (0.5 + 0.5 * cellNumber(own, seed + 11)) * kept);
  }
  return best;
}

// A cliff of tall upright faces with soft edges and a round mossy top. `rock` is
// as for addCrag().
function addCliff(heap, rock) {
  const { around, up, seed } = rock;
  const tall = rock.top - rock.foot;
  const widest = rock.rows[1][1];
  // A few metres wide, and never narrower than what this many sides can show.
  const count = Math.max(3, Math.min(Math.floor(around / 3.2), Math.round((widest * 6.28) / 7.5)));
  const small = Math.max(4, Math.min(Math.floor(around / 2.4), count * 3));
  const capRows = Math.max(3, Math.round(up * 0.34));
  let former = null;
  for (let row = 0; row <= up + capRows; row += 1) {
    const share = Math.min(1, row / up);
    const inward = Math.max(0, row - up) / capRows;
    let number = 1;
    while (number < rock.rows.length - 1 && rock.rows[number][0] < share) {
      number += 1;
    }
    const low = rock.rows[number - 1];
    const high = rock.rows[number];
    const wide = low[1] + (high[1] - low[1]) * Math.max(0, Math.min(1, (share - low[0]) / (high[0] - low[0])));
    const numbers = [];
    for (let side = 0; side <= around; side += 1) {
      const angle = ((side % around) / around) * Math.PI * 2;
      const outline = 1 + 0.4 * (fractalNoise(Math.cos(angle) * 1.4 + 20, Math.sin(angle) * 1.4 + 20, seed, 2) - 0.5);
      const drift = 0.35 * (fractalNoise(Math.cos(angle) * 2 + 9, share * 5 + Math.sin(angle) * 2 + 9, seed + 2, 2) - 0.5);
      const stands = pillarAt((angle / 6.2832) * count + drift, count, share, seed) - 0.55;
      const fine = pillarAt((angle / 6.2832) * small + drift * 2, small, (share * 2.7 + seed * 0.13) % 1, seed + 29) - 0.5;
      const push = (stands * 2.1 + fine * 0.6) * rock.rough * Math.cos(inward * 1.5708);
      const reach = Math.max(0.02, (wide * outline + push) * Math.pow(Math.max(0, Math.cos(inward * 1.5708)), 0.8));
      const cosine = Math.cos(angle) * reach;
      const sine = Math.sin(angle) * reach * rock.squash;
      const pointX = rock.x + cosine * Math.cos(rock.turn) - sine * Math.sin(rock.turn);
      const pointZ = rock.z - cosine * Math.sin(rock.turn) - sine * Math.cos(rock.turn);
      const lumps = (fractalNoise(pointX * 0.22 + 80, pointZ * 0.22 + 80, seed + 5, 3) - 0.5) * rock.rough * 0.9;
      let pointY = rock.foot + tall * share + rock.dome * Math.sin(inward * 1.5708) + (lumps + stands * rock.rough * 0.5 * (1 - inward)) * smoothStep(0.6, 1, share);
      if (row === 0) {
        pointY = rock.foot;
      }
      numbers.push(heap.corner(pointX, pointY, pointZ, [KIND.rock, rock.tone * (0.96 + 0.08 * stands), rock.moss, 0.42 + 0.58 * smoothStep(-0.5, 0.15, stands + fine * 0.4)], angle, share));
    }
    if (former !== null) {
      joinRows(heap, former, numbers);
    }
    former = numbers;
  }
}

// Clears the cleft before the great door: what stands in front of it is pushed
// back behind the marble, so that no rock pokes through the door.
function clearCleft(heap) {
  const wayX = Math.cos(GATE.angle);
  const wayZ = -Math.sin(GATE.angle);
  for (let index = 0; index < heap.positions.length; index += 3) {
    const besideX = heap.positions[index] - GATE.x;
    const besideZ = heap.positions[index + 2] - GATE.z;
    const out = besideX * wayX + besideZ * wayZ;
    const aside = Math.abs(besideZ * wayX - besideX * wayZ);
    const up = heap.positions[index + 1] - GATE.foot;
    if (aside < 5.6 && out > -1.6 && out < 9 && up > 0.6 && up < 19) {
      heap.positions[index] -= wayX * (out + 1.6);
      heap.positions[index + 2] -= wayZ * (out + 1.6);
    }
  }
}

// Brings the ground of the gorge (the corners from `from` to `to`) up to the foot of
// the great door where it lies lower, so that the path doesn't stand on a step.
function raiseGround(heap, from, to) {
  for (let index = from; index < to; index += 3) {
    const { out, aside } = beforeGate(heap.positions[index], heap.positions[index + 2]);
    const under = GATE.foot - 0.42 - heap.positions[index + 1];
    if (under < 0 || under > 9 || out < -4) {
      continue;
    }
    const beyond = Math.max(0, Math.abs(aside) - FORECOURT.half - 14, out - FORECOURT.round - 26);
    heap.positions[index + 1] += 0.95 * under * (1 - smoothStep(0, 16, beyond));
  }
}

// Lowers the ground of the gorge to the foot of the great door, so that nothing blocks the way in. It
// rises again softly on both sides and further out. What else reaches into the way
// is cut a little lower than the ground, and no two rocks at the same height.
function levelWay(heap, starts) {
  let rock = 0;
  for (let index = 0; index < heap.positions.length; index += 3) {
    while (rock + 1 < starts.length && index >= starts[rock + 1]) {
      rock += 1;
    }
    // Not quite flat, so that its sides don't fold up into its top.
    let lower = 0.4 + 0.035 * (rock % 24);
    if (rock === 1) {
      lower = 0;
    }
    const { out, aside } = beforeGate(heap.positions[index], heap.positions[index + 2]);
    const up = heap.positions[index + 1] - (GATE.foot - 0.42 - lower);
    if (up < 0 || up > 7 || out < -4) {
      continue;
    }
    const beyond = Math.max(0, Math.abs(aside) - FORECOURT.half - 9, out - FORECOURT.round - 16);
    const kept = Math.min(1, beyond / 7);
    heap.positions[index + 1] -= 0.96 * up * (1 - kept * kept * (3 - 2 * kept));
  }
}

// Builds the rocks near the tower. `isKept(rock)` can leave the small ones out.
export function addRocks(heap, detail) {
  // Where the corners of each rock begin.
  const starts = [];
  ROCKS.forEach(([x, z, reach, top, wider, moss, peak, squash, turn], index) => {
    const size = Math.min(1.6, 0.55 + reach / 26);
    // What the tower stands on and the ground of the gorge stay flat.
    let build = addCliff;
    if (index < 2) {
      build = addCrag;
    }
    starts.push(heap.positions.length);
    build(heap, {
      x, z, top, foot: -86, seed: 11 + index * 7, tone: 0.92 + 0.16 * ((index * 37) % 10) / 10, moss, squash, turn,
      rows: [[0, reach * wider * 1.18], [0.4, reach * wider], [0.72, reach * (0.35 + 0.65 * wider)], [0.9, reach * (1.06 - 0.12 * peak)], [1, reach * (0.95 - 0.5 * peak)]],
      around: Math.round((10 + 34 * detail) * size), up: Math.round((6 + 15 * detail) * Math.min(1.25, (top + 90) / 90)), rough: Math.min(3.4, 1 + reach * 0.11), dome: Math.min(4.2 + 3 * peak, reach * (0.19 + 0.45 * peak)),
    });
  });
  clearCleft(heap);
  raiseGround(heap, starts[1], starts[2]);
  levelWay(heap, starts);
}

// Whether a place lies on the paved way to the great door, or up to `room` metres beside it.
export function isOnWay(x, z, room) {
  const { out, aside } = beforeGate(x, z);
  const isOnPath = out > -2 && out < FORECOURT.round + room && Math.abs(aside) < FORECOURT.half + FORECOURT.kerb + room;
  return isOnPath || Math.hypot(out - FORECOURT.round, aside) < FORECOURT.reach + 1 + room;
}

// What lies before the door: a smooth white path between dark kerbs, a round floor of
// marble where it ends, and a white tusk on each side of that.
export function addForecourt(heap, detail) {
  const wayX = Math.cos(GATE.angle);
  const wayZ = -Math.sin(GATE.angle);
  const { near, far, half, kerb, round, reach, gap } = FORECOURT;
  // A place `out` metres before the door and `aside` to the left of it.
  function at(out, aside) {
    return [GATE.x + wayX * out - wayZ * aside, GATE.z + wayZ * out + wayX * aside];
  }
  const steps = Math.round(6 + 12 * detail);
  // [how far from the middle of the path, height, kind, tone]: one side of it. A
  // place that comes twice is an edge between two kinds of stone.
  const outline = [
    [0, 0, KIND.cream, 1.12], [half, 0, KIND.cream, 1.12], [half, 0, KIND.dark, 0.8], [half + 0.02, 0.06, KIND.dark, 0.8], [half + 0.12, 0.07, KIND.dark, 0.8], [half + 0.12, 0.07, KIND.cream, 0.9], [half + 0.18, 0.07, KIND.cream, 0.9], [half + 0.18, 0.07, KIND.dark, 0.7],
    [half + kerb - 0.16, 0.07, KIND.dark, 0.7], [half + kerb - 0.16, 0.07, KIND.cream, 0.9], [half + kerb - 0.1, 0.07, KIND.cream, 0.9], [half + kerb - 0.1, 0.07, KIND.dark, 0.8], [half + kerb, 0.06, KIND.dark, 0.8], [half + kerb + 0.05, -1.2, KIND.dark, 0.6],
  ];
  for (const side of [-1, 1]) {
    const rows = outline.map(() => {
      return [];
    });
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      const out = near + (far - near) * share;
      // It is wider at the door, and bends a little.
      const more = 1.5 * Math.pow(1 - share, 3) + 0.5 * share * share;
      const bend = 0.9 * Math.sin(share * Math.PI);
      outline.forEach(([aside, height, kind, tone], index) => {
        let wide = more;
        if (index === 0) {
          wide = 0;
        }
        const [x, z] = at(out, side * (aside + wide) + bend);
        rows[index].push(heap.corner(x, GATE.foot - 0.1 + height, z, [kind, tone, 0, 1], out, aside));
      });
    }
    for (let index = 1; index < rows.length; index += 1) {
      if (outline[index][2] === outline[index - 1][2]) {
        joinRows(heap, rows[index - 1], rows[index]);
      }
    }
  }
  // Mossy blocks like steps lie to the right of it.
  [[6.6, -5.9, 1.9, 2.5], [9.4, -6.2, 1.9, 1.3], [4.2, -5.6, 1.5, 4.2]].forEach(([out, aside, wide, tall], index) => {
    const [x, z] = at(out, aside);
    addCrag(heap, { x, z, top: GATE.foot + tall, foot: GATE.foot - 1.2, seed: 620 + index * 5, tone: 1.05, moss: 1, squash: 0.8, turn: 0.6 + index, rows: [[0, wide * 1.2], [0.7, wide * 1.05], [1, wide * 0.8]], around: Math.round(9 + 12 * detail), up: Math.round(3 + 4 * detail), rough: 0.55, dome: 0.3 });
  });
  // A great mossy boulder right of the door, a smaller one before it, and low ones
  // in the dark on the left.
  [[8.6, -11.4, 5.6, 7.4], [14.6, -10.6, 3.6, 3.2], [9.6, 6.4, 1.5, 1], [12.4, 7.6, 1.9, 1.5]].forEach(([out, aside, wide, tall], index) => {
    const [x, z] = at(out, aside);
    addCliff(heap, { x, z, top: GATE.foot + tall * 0.62, foot: GATE.foot - 1.5, seed: 660 + index * 7, tone: 0.98, moss: 1, squash: 0.85, turn: 0.4 + index * 1.3, rows: [[0, wide * 1.12], [0.5, wide], [1, wide * 0.86]], around: Math.round(11 + 24 * detail), up: Math.round(4 + 6 * detail), rough: 0.12 * wide, dome: tall * 0.38 });
  });
  const [middleX, middleZ] = at(round, 0);
  const around = Math.round(16 + 30 * detail);
  const place = { x: middleX, y: GATE.foot, z: middleZ, moss: 0, open: 1, around };
  addTurned(heap, [[reach + 0.7, -1.2], [reach + 0.66, -0.2], [reach + 0.6, -0.16], [reach, -0.14]], Object.assign({ kind: KIND.cream, tone: 0.95 }, place));
  addTurned(heap, [[reach, -0.14], [reach - 0.1, -0.17], [reach * 0.5, -0.17], [0.02, -0.17]], Object.assign({ kind: KIND.pool, tone: 1 }, place));
  for (const side of [-1, 1]) {
    const [x, z] = at(round - 0.4, side * gap);
    // The blade points away from the path.
    const way = Math.atan2(-wayX * side, -wayZ * side);
    const tip = addTusk(heap, { x, y: GATE.foot - 0.2, z, way, tall: 6.2, detail });
    addTurned(heap, [[0.03, -0.1], [0.075, 0.05], [0.07, 0.42], [0.01, 0.55]], { x: tip[0], y: tip[1], z: tip[2], kind: KIND.red, tone: 1, moss: 0, open: 1, around: 6 });
  }
}

// Boulders on the ground before the door, and on the cliffs.
export function addBoulders(heap, random, heightAt, detail) {
  const middles = [[-32, -60, 9], [-42, -84, 11], [-28, -76, 9], [-54, -78, 6], [8, -72, 11], [31, -66, 8], [46, -29, 5], [-60, -10, 6], [-7, 53, 6], [70, -20, 9]];
  const count = Math.round(44 * detail);
  for (let index = 0; index < count; index += 1) {
    const [middleX, middleZ, spread] = middles[index % middles.length];
    const angle = random() * 6.28;
    const reach = Math.sqrt(random()) * spread;
    const x = middleX + Math.cos(angle) * reach;
    const z = middleZ + Math.sin(angle) * reach;
    const ground = heightAt(x, z);
    if (ground === null || ground < -20 || Math.hypot(x - GATE.x + 5, z - GATE.z + 5) < 8 || Math.hypot(x + 29, z + 58) < 8 || isOnWay(x, z, 3)) {
      continue;
    }
    const size = 0.6 + random() * random() * 3;
    addCrag(heap, {
      x, z, top: ground + size * 0.8, foot: ground - size * 0.7, seed: 200 + index, tone: 0.95 + random() * 0.2, moss: 0.5 + random() * 0.4, squash: 0.7 + random() * 0.3, turn: random() * 6,
      rows: [[0, size * 1.15], [0.6, size], [1, size * 0.62]], around: Math.round(8 + 6 * detail), up: 4, rough: size * 0.35, dome: size * 0.25,
    });
  }
}

// The great door: a tall round-topped door of pale carved stone in midnight-blue
// marble with golden lines, that runs up into the rock.
export function addGate(heap) {
  const wayX = Math.cos(GATE.angle);
  const wayZ = -Math.sin(GATE.angle);
  // A place in front of the rock: `aside` to the left as one sees it.
  function at(aside, out) {
    return [GATE.x + wayX * out - wayZ * aside, GATE.z + wayZ * out + wayX * aside];
  }
  const outline = [[-7.2, 0], [-6.9, 5], [-7.3, 9], [-5.6, 13.5], [-4.2, 18.4], [0, 23.5], [4.1, 18.8], [5.6, 14], [7, 9.4], [6.7, 4.6], [7.3, 0]];
  const rows = [[], [], []];
  outline.forEach(([aside, height]) => {
    [[0, 0.6], [0.55, 1.3], [1, -1.6]].forEach(([share, out], index) => {
      const [x, z] = at(aside * share, out + 0.3 * Math.sin(aside * 1.7 + height));
      let tall = height * share;
      if (index === 0) {
        tall = height * 0.5;
      }
      rows[index].push(heap.corner(x, GATE.foot - 0.3 + tall, z, [KIND.night, 1, 0, 0.9], 0, 0));
    });
  });
  joinRows(heap, rows[0], rows[1]);
  joinRows(heap, rows[1], rows[2]);
  const turn = Math.atan2(wayX, wayZ);
  // A block of the marble between two places beside the middle.
  function block(from, to, out, tall) {
    const [x, z] = at((from + to) / 2, out - 1.5);
    addBox(heap, { x, y: GATE.foot - 0.4, z, wide: to - from, tall: tall + 0.4, deep: 3, turn, kind: KIND.night, tone: 1, open: 1 });
  }
  // A golden line that runs up at `aside` and may end in an arch towards `end`.
  function line(aside, out, tall, end, thick) {
    const corners = [[aside, 0]];
    if (end === undefined) {
      corners.push([aside, tall]);
    } else {
      const radius = Math.abs(end - aside) / 2;
      for (let step = 0; step <= 8; step += 1) {
        const angle = (step / 8) * Math.PI;
        corners.push([(aside + end) / 2 + ((aside - end) / 2) * Math.cos(angle), tall - radius + radius * Math.sin(angle)]);
      }
      corners.push([end, 0]);
    }
    addTube(heap, corners.map(([beside, up]) => {
      const [x, z] = at(beside, out);
      return [x, GATE.foot + up, z, thick];
    }), { kind: KIND.gold, tone: 1.15, moss: 0, open: 1, around: 4 });
  }
  const height = 11.4;
  const half = 2.02;
  for (const side of [-1, 1]) {
    const ordered = function orderEnds(from, to) {
      return [Math.min(side * from, side * to), Math.max(side * from, side * to)];
    };
    block(...ordered(half + 0.12, 3.35), 2.5, 16.6);
    block(...ordered(3.35, 4.15), 2.22, 14.2);
    block(...ordered(4.15, 5.1), 1.95, 4.9);
    line(side * 2.42, 2.51, 16.6, undefined, 0.06);
    line(side * 3.2, 2.51, 16.6, undefined, 0.09);
    line(side * 3.95, 2.23, 14.2, undefined, 0.05);
    line(side * 4.22, 1.96, 4.75, side * 5.02, 0.05);
  }
  block(-half - 0.12, half + 0.12, 1.9, 17.5);
  // The door itself stands on a very wide circle, so that it is nearly flat.
  const radius = 60;
  const [middleX, middleZ] = at(0, 2.12 - radius);
  addPanel(heap, { x: middleX, z: middleZ, radius, angle: GATE.angle, half: half / radius, low: GATE.foot, height, stand: 0, rect: RECTS.gate, open: 1 });
  line(-half - 0.06, 2.3, height + 0.12, half + 0.06, 0.13);
  line(-half - 0.06, 2.5, height + 0.5, half + 0.06, 0.05);
  // The sill, and red lights in the dark beside it.
  const [sillX, sillZ] = at(0, 1.9);
  addBox(heap, { x: sillX, y: GATE.foot - 0.4, z: sillZ, wide: 8.6, tall: 0.46, deep: 2.6, turn, kind: KIND.cream, tone: 1.05, open: 1 });
  for (const [aside, out, up] of [[6.6, 4.6, 0], [7.4, 6.2, 0], [7, 5.4, 0.7], [8.6, 8.4, 0], [8.9, 9.6, 0.5]]) {
    const [x, z] = at(aside, out);
    addTurned(heap, [[0.09, 0], [0.05, 1.1]], { x, y: GATE.foot - 0.1 + up, z, kind: KIND.dark, tone: 1.4, moss: 0, open: 1, around: 5 });
    addBall(heap, [x, GATE.foot + 1.15 + up, z], 0.1, KIND.red, 1, 1, 6);
  }
}

// Another tower of the same city on the cliff north-east of this one, and in the haze a
// slim one, spikes of rock and the pale keep.
export function addFarThings(heap, detail) {
  addSisterDrum(heap, detail);
  FAR_ROCKS.forEach(([x, z, reach, top], index) => {
    addCrag(heap, {
      x, z, top, foot: -120, seed: 400 + index * 3, tone: 0.8, moss: 0.5, rows: [[0, reach * 1.7], [0.5, reach * 1.2], [0.8, reach * 0.8], [1, reach * 0.42]],
      around: Math.round(9 + 14 * detail), up: Math.round(4 + 8 * detail), rough: reach * 0.2, dome: reach * 0.3,
    });
  });
  // The slim blue tower far off to the south-west.
  addTurned(heap, [[7, -70], [5.4, 20], [6.6, 24], [5, 26], [3.4, 58], [4.4, 61], [2.6, 64], [0.9, 92], [0.05, 112]], { x: -330, y: 0, z: 96, kind: KIND.teal, tone: 1.3, moss: 0, open: 1, around: 12 });
  // The keep in the north, with a bridge that breaks off before it gets here.
  const keep = { x: 60, y: 0, z: -330, kind: KIND.plaster, tone: 1.15, moss: 0, open: 1, around: 24 };
  addTurned(heap, [[30, -90], [27, 30], [31, 33], [31, 36], [24, 37]], keep);
  addTurned(heap, [[19, 36], [18, 82], [21, 85], [20, 88], [13, 93], [3, 97], [0.6, 112]], keep);
  for (const [aside, tall] of [[-34, 58], [30, 66], [-14, 74]]) {
    addTurned(heap, [[8, -90], [7, tall], [8.6, tall + 2], [6, tall + 6], [0.4, tall + 22]], Object.assign({}, keep, { x: keep.x + aside, z: keep.z + 22 - Math.abs(aside) * 0.4, around: 12 }));
  }
  addBridge(heap, [60, -302], [64, -168]);
}

// A bridge on tall arches that ends in the air.
function addBridge(heap, from, to) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const wayX = (to[0] - from[0]) / long;
  const wayZ = (to[1] - from[1]) / long;
  const height = 27;
  const steps = Math.round(long / 3);
  const rows = [[], [], [], [], []];
  for (let step = 0; step <= steps; step += 1) {
    const out = (step / steps) * long;
    const deep = 0.9 + 8 * Math.pow(Math.abs(Math.cos((out / 32) * Math.PI)), 4);
    [[-3.4, -deep], [-3.4, 0], [0, 0.1], [3.4, 0], [3.4, -deep]].forEach(([aside, up], index) => {
      rows[index].push(heap.corner(from[0] + wayX * out - wayZ * aside, height + up, from[1] + wayZ * out + wayX * aside, [KIND.plaster, 1.1, 0, 1], out, up + deep));
    });
  }
  for (let index = 1; index < rows.length; index += 1) {
    joinRows(heap, rows[index - 1], rows[index]);
  }
  joinRows(heap, rows[4], rows[0]);
  for (let out = 16; out < long - 4; out += 32) {
    addTurned(heap, [[3.4, -140], [2.6, -6], [3.6, -1]], { x: from[0] + wayX * out, y: height, z: from[1] + wayZ * out, kind: KIND.plaster, tone: 1.05, moss: 0, open: 1, around: 10, squash: 0.6 });
  }
}

// The round tower on the cliff north-east of the Spire.
function addSisterDrum(heap, detail) {
  const place = { x: 57, z: -51 };
  const low = 43;
  const around = Math.round(24 + 40 * detail);
  const look = { x: place.x, y: low, z: place.z, moss: 0, open: 1, around };
  addTurned(heap, [[17, -5], [16.8, 0.6], [16.4, 0.8]], Object.assign({ kind: KIND.cream, tone: 0.95 }, look));
  addRoundWall(heap, { x: place.x, z: place.z, radius: 15, low, high: low + 22, around, kind: KIND.plaster, tone: 1, open: 1, doors: [], doorHalf: 0, doorHeight: 0 });
  for (let bay = 0; bay < 10; bay += 1) {
    const angle = (bay / 10) * Math.PI * 2;
    let rect = RECTS.window;
    if (bay % 2 === 1) {
      rect = RECTS.panel;
    }
    addPanel(heap, { x: place.x, z: place.z, radius: 15, angle, half: 0.22, low: low + 0.8, height: 17.5, stand: 0.25, rect, open: 1 });
    const beside = angle + Math.PI / 10;
    addPost(heap, { x: place.x + Math.cos(beside) * 15.1, y: low, z: place.z - Math.sin(beside) * 15.1, turn: beside, tall: 22, half: 0.45, tone: 1.2, open: 1, top: 2.6, isPlain: true });
  }
  addTurned(heap, [[15, 22], [16.2, 22.1], [16.3, 22.6], [16.1, 22.8]], Object.assign({ kind: KIND.cream, tone: 1 }, look));
  addTurned(heap, [[16.1, 22.8], [17.4, 26.4]], Object.assign({ kind: KIND.teal, tone: 1 }, look));
  addTurned(heap, [[17.4, 26.4], [17.8, 26.6], [17.6, 27.2], [16.4, 27.5]], Object.assign({ kind: KIND.cream, tone: 1 }, look));
  addTurned(heap, [[16.4, 27.5], [11, 29.8], [5, 31], [0.05, 31.6]], Object.assign({ kind: KIND.teal, tone: 0.95 }, look));
}

// Turns the top faces of the rocks into a map of heights: heightAt(x, z) gives
// the height of the rock at a place, or null.
export function makeHeightMap(heap) {
  const HALF = 176;
  // The middles of the rocks stand on whole metres, where their faces meet in one
  // point: the map looks a little beside them.
  const ASIDE = 0.37;
  const heights = new Float32Array(HALF * 2 * HALF * 2).fill(-1000);
  const { positions, indices } = heap;
  for (let index = 0; index < indices.length; index += 3) {
    const [first, second, third] = [indices[index] * 3, indices[index + 1] * 3, indices[index + 2] * 3];
    const [ax, ay, az] = [positions[first] + HALF + ASIDE, positions[first + 1], positions[first + 2] + HALF + ASIDE];
    const [bx, by, bz] = [positions[second] + HALF + ASIDE, positions[second + 1], positions[second + 2] + HALF + ASIDE];
    const [cx, cy, cz] = [positions[third] + HALF + ASIDE, positions[third + 1], positions[third + 2] + HALF + ASIDE];
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 0.0001) {
      continue;
    }
    for (let z = Math.max(0, Math.ceil(Math.min(az, bz, cz) - 0.01)); z <= Math.min(HALF * 2 - 1, Math.max(az, bz, cz) + 0.01); z += 1) {
      for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.01)); x <= Math.min(HALF * 2 - 1, Math.max(ax, bx, cx) + 0.01); x += 1) {
        const second2 = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
        const third2 = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
        if (second2 < -0.02 || third2 < -0.02 || second2 + third2 > 1.02) {
          continue;
        }
        const height = ay + (by - ay) * second2 + (cy - ay) * third2;
        const cell = z * HALF * 2 + x;
        heights[cell] = Math.max(heights[cell], height);
      }
    }
  }
  return function heightAt(x, z) {
    const column = Math.floor(x + HALF + ASIDE);
    const row = Math.floor(z + HALF + ASIDE);
    if (column < 0 || row < 0 || column >= HALF * 2 - 1 || row >= HALF * 2 - 1) {
      return null;
    }
    const cell = row * HALF * 2 + column;
    const corners = [heights[cell], heights[cell + 1], heights[cell + HALF * 2], heights[cell + HALF * 2 + 1]];
    if (Math.min(...corners) < -58) {
      return null;
    }
    const acrossX = x + HALF + ASIDE - column;
    const acrossZ = z + HALF + ASIDE - row;
    return (corners[0] * (1 - acrossX) + corners[1] * acrossX) * (1 - acrossZ) + (corners[2] * (1 - acrossX) + corners[3] * acrossX) * acrossZ;
  };
}

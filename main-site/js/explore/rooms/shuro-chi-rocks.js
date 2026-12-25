// Explore: the rock the First Spire stands on (see shuro-chi.js), the cliffs
// round it, the great door at its foot, and what stands far away in the haze.

import { FORECOURT, GATE, beforeGate } from "./shuro-chi-plan.js";
import { KIND, addBox, addCrag, addPanel, addPost, addRoundWall, addTube, addTurned, joinRows } from "./shuro-chi-shapes.js";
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
  [-23.4, -35, 3, 10.5, 1.3, 0.7, 0.4, 1, 0],   [-18, -37.2, 3.7, 12.4, 1.15, 0.7, 0.2, 1, 0], [-31.6, -35.6, 4.2, 16.4, 1.5, 0.6, 0.55, 1, 0], [-11, -41.6, 5, 7, 1.4, 0.6, 0.3, 1, 0],
  // The mossy rocks before the tower, down to the south-west.
  [-39, -36, 6.4, 13.6, 2.15, 0.98, 0.45, 1, 0], [-36, -27.5, 6, 12.4, 1.9, 0.98, 0.5, 1, 0], [-43, -18, 7.2, 12.6, 2.1, 0.98, 0.6, 1, 0], [-52, -28, 8.5, 4, 2.3, 0.98, 0.5, 1, 0], [-46, -4, 7, 13.4, 1.9, 0.8, 0.3, 1, 0], [-60, -10, 8, 1, 2.1, 0.95, 0.6, 1, 0], [-48, 12, 7, 15.4, 1.9, 0.75, 0.4, 1, 0], [-61, 14, 9, 5, 2, 0.9, 0.5, 1, 0], [-51, 29, 8, 11, 1.7, 0.75, 0.35, 1, 0], [-68, 32, 9, -4, 1.9, 0.9, 0.5, 1, 0],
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

// Lowers the ground of the gorge to the foot of the great door, so that nothing blocks the way in. It
// rises again softly on both sides and further out.
function levelWay(heap) {
  for (let index = 0; index < heap.positions.length; index += 3) {
    const { out, aside } = beforeGate(heap.positions[index], heap.positions[index + 2]);
    const up = heap.positions[index + 1] - (GATE.foot - 0.9);
    if (up < 0 || up > 7 || out < -4) {
      continue;
    }
    const beyond = Math.max(0, Math.abs(aside) - FORECOURT.half - 8, out - FORECOURT.far - 8);
    const kept = Math.min(1, beyond / 7);
    heap.positions[index + 1] -= up * (1 - kept * kept * (3 - 2 * kept));
  }
}

// Builds the rocks near the tower. `isKept(rock)` can leave the small ones out.
export function addRocks(heap, detail) {
  ROCKS.forEach(([x, z, reach, top, wider, moss, peak, squash, turn], index) => {
    const size = Math.min(1.6, 0.55 + reach / 26);
    addCrag(heap, {
      x, z, top, foot: -86, seed: 11 + index * 7, tone: 0.92 + 0.16 * ((index * 37) % 10) / 10, moss, squash, turn,
      rows: [[0, reach * wider * 1.18], [0.4, reach * wider], [0.72, reach * (0.35 + 0.65 * wider)], [0.9, reach * (1.06 - 0.12 * peak)], [1, reach * (0.95 - 0.5 * peak)]],
      around: Math.round((10 + 34 * detail) * size), up: Math.round((6 + 15 * detail) * Math.min(1.25, (top + 90) / 90)), rough: Math.min(3.4, 1 + reach * 0.11), dome: Math.min(4.2, reach * (0.19 + 0.14 * peak)),
    });
  });
  clearCleft(heap);
  levelWay(heap);
}

// Whether a place lies on the paved way to the great door, or up to `room` metres beside it.
export function isOnWay(x, z, room) {
  const { out, aside } = beforeGate(x, z);
  return out > -2 && out < FORECOURT.far + room && Math.abs(aside) < FORECOURT.half + room;
}

// The paved way in: two low steps of pale stone with a rim of the door's blue marble.
export function addForecourt(heap) {
  const wayX = Math.cos(GATE.angle);
  const wayZ = -Math.sin(GATE.angle);
  // One flat step: from `near` to `far` out from the rock, `half` wide on each side, its top at `top`.
  function layStep(near, far, half, top, kind, tone) {
    const middle = (near + far) / 2;
    addBox(heap, { x: GATE.x + wayX * middle, y: GATE.foot - 1.4, z: GATE.z + wayZ * middle, wide: half * 2, tall: top + 1.4, deep: far - near, turn: Math.atan2(wayX, wayZ), kind, tone, open: 0.9 });
  }
  const { near, far, half } = FORECOURT;
  layStep(near, far + 1.1, half + 1.1, -0.22, KIND.teal, 1.15);
  layStep(near, far, half, -0.06, KIND.cream, 0.82);
  // Slabs with thin gaps between them, laid in rows like bricks.
  const long = 2.55;
  for (let row = 0; near + 2 + row * long < far - 0.6; row += 1) {
    const from = near + 2 + row * long;
    const edges = [[-half + 0.25, -half / 3, half / 3, half - 0.25], [-half + 0.25, 0, half - 0.25]][row % 2];
    for (let slab = 1; slab < edges.length; slab += 1) {
      const middle = (edges[slab - 1] + edges[slab]) / 2;
      const out = from + long / 2;
      addBox(heap, {
        x: GATE.x + wayX * out - wayZ * middle, y: GATE.foot - 0.3, z: GATE.z + wayZ * out + wayX * middle,
        wide: edges[slab] - edges[slab - 1] - 0.09, tall: 0.3, deep: Math.min(long, far - 0.25 - from) - 0.09, turn: Math.atan2(wayX, wayZ), kind: KIND.plaster, tone: 0.86 + 0.12 * ((row * 3 + slab * 5) % 4) / 3, open: 0.95,
      });
    }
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

// The great door: a tall round-topped door of pale metal in shining blue marble
// that runs up into the rock.
export function addGate(heap) {
  const wayX = Math.cos(GATE.angle);
  const wayZ = -Math.sin(GATE.angle);
  // A place in front of the rock: `aside` to the right as one sees it.
  function at(aside, out) {
    return [GATE.x + wayX * out - wayZ * aside, GATE.z + wayZ * out + wayX * aside];
  }
  const outline = [[-7.2, 0], [-6.9, 5], [-7.3, 9], [-5.2, 13.5], [-2.6, 18.4], [0, 22.5], [2.4, 18.8], [5.4, 14], [7, 9.4], [6.7, 4.6], [7.3, 0]];
  const rows = [[], [], []];
  outline.forEach(([aside, height]) => {
    [[0, 0.6], [0.55, 1.7], [1, -1.6]].forEach(([share, out], index) => {
      const [x, z] = at(aside * share, out + 0.35 * Math.sin(aside * 1.7 + height));
      let tall = height * share;
      if (index === 0) {
        tall = height * 0.5;
      }
      rows[index].push(heap.corner(x, GATE.foot - 0.3 + tall, z, [KIND.teal, 1.7, 0, 0.9], aside, height));
    });
  });
  joinRows(heap, rows[0], rows[1]);
  joinRows(heap, rows[1], rows[2]);
  // The door itself stands on a very wide circle, so that it is nearly flat.
  const radius = 60;
  const [middleX, middleZ] = at(0, 2.3 - radius);
  addPanel(heap, { x: middleX, z: middleZ, radius, angle: GATE.angle, half: 2.35 / radius, low: GATE.foot, height: 14.4, stand: 0, rect: RECTS.gate, open: 1 });
  for (const [wide, out, thick, kind, tone] of [[2.55, 2.42, 0.2, KIND.cream, 0.95], [3.15, 2.2, 0.42, KIND.teal, 1.2], [3.75, 1.95, 0.16, KIND.cream, 0.9]]) {
    const corners = [];
    const [footX, footZ] = at(-wide, out);
    corners.push([footX, GATE.foot - 0.2, footZ, thick]);
    for (let step = 0; step <= 16; step += 1) {
      const turn = (step / 16) * Math.PI;
      const [x, z] = at(-Math.cos(turn) * wide, out);
      corners.push([x, GATE.foot + 12.05 + Math.sin(turn) * wide, z, thick]);
    }
    const [endX, endZ] = at(wide, out);
    corners.push([endX, GATE.foot - 0.2, endZ, thick]);
    addTube(heap, corners, { kind, tone, moss: 0, open: 1, around: 6 });
  }
  // Small red lights at its foot.
  for (const aside of [-3.9, -3.4, -2.9, 2.9, 3.4, 3.9]) {
    const [x, z] = at(aside, 3.1);
    addTurned(heap, [[0.09, 0], [0.06, 0.4]], { x, y: GATE.foot, z, kind: KIND.dark, tone: 1.4, moss: 0, open: 1, around: 6 });
    addBall(heap, [x, GATE.foot + 0.52, z], 0.12, KIND.red, 1, 1, 6);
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

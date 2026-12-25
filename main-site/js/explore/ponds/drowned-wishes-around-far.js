// Explore: what stands far out round the Bay of Drowned Wishes: the pointed
// rocks and long hills in the mist, and the white Awoken spire with its ring
// window and its broken arch (see drowned-wishes-around.js).

import { countFor } from "../../fishing/scene-parts.js";
import { SPIRE } from "./drowned-wishes-around-plan.js";
import { KIND, addSplitStone, weave } from "./drowned-wishes-around-stone.js";
import { FAR_HILL } from "./drowned-wishes-around-trees.js";

// The way the spire looks: at the bay.
const FRONT_X = -0.47;
const FRONT_Z = 0.883;
const SIZE = 1.3;

// A place at the spire: metres to the right as seen from the bay, up, and out
// toward the bay.
function atSpire(right, up, out) {
  const wide = right * SIZE;
  const deep = out * SIZE;
  return [SPIRE.x + wide * FRONT_Z + deep * FRONT_X, up * SIZE, SPIRE.z - wide * FRONT_X + deep * FRONT_Z];
}

// A rounded bar through points [right, up, out, half width, half depth], closed
// at both ends.
function addBar(heap, points, around, kind, tone) {
  const rows = [];
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const length = Math.max(0.0001, Math.hypot(after[0] - before[0], after[1] - before[1]));
    const wayX = (after[0] - before[0]) / length;
    const wayY = (after[1] - before[1]) / length;
    const numbers = [];
    for (let turn = 0; turn <= around; turn += 1) {
      if (turn === around) {
        numbers.push(numbers[0]);
        continue;
      }
      const angle = ((turn + 0.5) / around) * Math.PI * 2;
      const side = Math.sign(Math.cos(angle)) * Math.pow(Math.abs(Math.cos(angle)), 0.5) * point[3];
      const deep = Math.sign(Math.sin(angle)) * Math.pow(Math.abs(Math.sin(angle)), 0.5) * point[4];
      const place = atSpire(point[0] - wayY * side, point[1] + wayX * side, point[2] + deep);
      numbers.push(heap.corner(place[0], place[1], place[2], [kind, tone, 1, 1]));
    }
    rows.push(numbers);
  });
  weave(heap, rows, false);
  // The ends.
  for (const row of [rows[0], rows[rows.length - 1]]) {
    for (let turn = 1; turn < around - 1; turn += 1) {
      heap.face(row[0], row[turn], row[turn + 1]);
      heap.face(row[0], row[turn + 1], row[turn]);
    }
  }
}

// Half the width of a pointed arch at a share of its height, for one that is 1
// wide at the foot.
function archWidth(share) {
  return Math.pow(Math.max(0, 1 - Math.pow(share, 1.75)), 0.7);
}

// Adds a tall pointed arch out of one thick band. `sizes`: { right, out (where
// it stands), wide, high, band (half its width at the foot), deep, tone, steps }.
function addPointedArch(heap, sizes) {
  const points = [];
  for (let step = 0; step <= sizes.steps; step += 1) {
    const place = (step / sizes.steps) * 2 - 1;
    const share = Math.pow(1 - Math.abs(place), 0.82);
    const band = sizes.band * (1 - 0.35 * share);
    points.push([sizes.right + Math.sign(place) * archWidth(share) * sizes.wide, share * sizes.high - 4, sizes.out, band, sizes.deep * (1 - 0.3 * share)]);
  }
  addBar(heap, points, 8, KIND.spire, sizes.tone);
}

// Where the ring window hangs, and how wide its opening is.
const RING = { up: 27, hole: 8.5 };
const LEAF = { wide: 15.5, high: 66 };

// How far it is from the middle of the ring window to the rim of the inner leaf
// in a direction.
function leafReach(angle) {
  let inside = RING.hole;
  let outside = 60;
  for (let step = 0; step < 18; step += 1) {
    const middle = (inside + outside) / 2;
    const up = RING.up + Math.sin(angle) * middle;
    const isIn = up > -4 && up < LEAF.high && Math.abs(Math.cos(angle) * middle) < LEAF.wide * archWidth(Math.max(0, up) / LEAF.high);
    if (isIn) {
      inside = middle;
    } else {
      outside = middle;
    }
  }
  return inside;
}

// The inner leaf: a thick smooth shell, pointed at the top, with the round
// window through it.
function addInnerLeaf(heap, quality) {
  const around = countFor(quality, 64, 40, 24);
  // [share of the way from the hole to the rim, how far out, tone]
  const layers = [[0, 0, 1], [0.35, 3.4, 1.12], [0.8, 2.4, 1.16], [1, 0, 1], [0.6, -3, 0.8], [0, -1.6, 0.8], [0, 0, 1]];
  const rows = layers.map((layer) => {
    const numbers = [];
    for (let turn = 0; turn <= around; turn += 1) {
      if (turn === around) {
        numbers.push(numbers[0]);
        continue;
      }
      const angle = (turn / around) * Math.PI * 2;
      const reach = RING.hole + (leafReach(angle) - RING.hole) * layer[0];
      const place = atSpire(Math.cos(angle) * reach, RING.up + Math.sin(angle) * reach, layer[1] + 2);
      numbers.push(heap.corner(place[0], place[1], place[2], [KIND.spire, layer[2], 1, 1]));
    }
    return numbers;
  });
  weave(heap, rows, true);
  // The ring round the hole, and small lights strewn on the shell about it.
  const ringSteps = countFor(quality, 40, 26, 18);
  const ring = [];
  for (let step = 0; step <= ringSteps; step += 1) {
    const angle = (step / ringSteps) * Math.PI * 2;
    ring.push([Math.cos(angle) * RING.hole, RING.up + Math.sin(angle) * RING.hole, 3.4, 0.9, 1.4]);
  }
  addBar(heap, ring, 6, KIND.spire, 1.3);
  const lamps = countFor(quality, 66, 40, 18);
  for (let lamp = 0; lamp < lamps; lamp += 1) {
    const angle = lamp * 2.39996;
    const reach = RING.hole + 1.6 + 3.6 * ((lamp * 0.618) % 1);
    const across = Math.cos(angle) * reach;
    const up = RING.up + Math.sin(angle) * reach;
    addBar(heap, [[across - 0.32, up, 5, 0.42, 1], [across + 0.32, up, 5, 0.42, 1]], 4, KIND.glow, 0.34);
  }
  // Slits over the ring and one tall one under it.
  for (const slit of [-5, -2.5, 0, 2.5, 5]) {
    const foot = 45 - Math.abs(slit) * 0.5;
    addBar(heap, [[slit, foot, 4.6, 0.36, 0.9], [slit * 0.9, foot + 3, 4.4, 0.26, 0.9]], 4, KIND.glow, 0.4);
  }
  addBar(heap, [[0, 1, 4.6, 1, 1], [0, 13, 5, 1, 1]], 6, KIND.glow, 0.3);
}

// The spire: a tall pointed arch of one pale band, a second one close behind it
// to the left, and in the opening the inner leaf, held by thin branching
// struts. Between them one sees the sky.
function addSpire(heap, quality) {
  const steps = countFor(quality, 40, 28, 16);
  addPointedArch(heap, { right: 0, out: 0, wide: 24, high: 104, band: 3.7, deep: 6, tone: 1.2, steps });
  addPointedArch(heap, { right: -7, out: -9, wide: 24, high: 95, band: 3, deep: 6, tone: 0.86, steps });
  addPointedArch(heap, { right: -1, out: -4, wide: 19.5, high: 93, band: 0.7, deep: 3, tone: 0.95, steps });
  addInnerLeaf(heap, quality);
  const struts = [
    [[-13, 40], [-15.5, 50], [-13, 62], [-9, 78]], [[-15.5, 50], [-18, 58]], [[-7, 62], [-13, 62]], [[0, 69], [-2, 80], [0, 92]],
    [[13, 40], [15, 52], [11, 64], [8, 80]], [[15, 52], [18, 60]], [[7, 62], [11, 64]], [[-2, 80], [-9, 78]],
  ];
  for (const strut of struts) {
    addBar(heap, strut.map((point) => {
      return [point[0], point[1], -1, 0.42, 0.6];
    }), 4, KIND.spire, 1.1);
  }
}

// The broken arch on the spire's left: it climbs from the ground and ends in the
// air, on one stout pier, with a small round arch under it.
function addArch(heap, quality) {
  const steps = countFor(quality, 18, 12, 8);
  const points = [];
  const low = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const angle = Math.PI * (1 - 0.47 * share);
    points.push([-26 + Math.cos(angle) * 34, Math.sin(angle) * 34 - 4, 3, 2 + 3.6 * share, 5]);
    const half = Math.PI * (1 - share);
    low.push([-36 + Math.cos(half) * 10.5, Math.sin(half) * 19 - 4, 3, 1.5, 4]);
  }
  addBar(heap, points, 8, KIND.spire, 0.8);
  addBar(heap, low, 6, KIND.spire, 0.74);
  addBar(heap, [[-24, -4, 3, 2.4, 4.4], [-24, 28, 3, 3, 4.6]], 8, KIND.spire, 0.78);
  addBar(heap, [[-64, -1, 3, 2, 8], [-14, -1, 3, 2, 8]], 6, KIND.spire, 0.74);
}

// Far rocks and hills: x, z, turn, outline, depth, tone.
const FAR_ROCKS = [
  [FAR_HILL.x, FAR_HILL.z, 0.1, [[-46, -4], [-26, 5], [-10, 14], [2, 18.5], [12, 15], [30, 5], [44, -4]], 34, 0.9],
  [-196, -250, -0.5, [[-90, -4], [-52, 12], [-20, 21], [10, 17], [48, 9], [92, -4]], 50, 0.9],
  [-330, -120, -1.2, [[-120, -4], [-70, 14], [-20, 27], [36, 19], [80, 11], [130, -4]], 60, 0.9],
  [-40, -330, 0, [[-100, -4], [-44, 9], [0, 16], [40, 12], [110, -4]], 50, 0.9],
  [-300, 90, -1.8, [[-110, -4], [-50, 13], [0, 22], [56, 12], [110, -4]], 60, 0.9],
  [-150, -146, 0.7, [[-9, -2], [-1, 9.6], [3, 7], [11, -2]], 12, 1],
  [-176, -60, 1.9, [[-12, -2], [-2, 8], [13, -2]], 13, 1],
  [-140, -20, 0.3, [[-7, -2], [0, 7.4], [8, -2]], 8, 1],
  [-168, 34, 2.4, [[-11, -2], [2, 9], [6, 6], [13, -2]], 12, 1],
  [-60, -246, 1.2, [[-13, -2], [-3, 10], [14, -2]], 13, 1],
  [20, -232, 0.4, [[-10, -2], [0, 7.6], [11, -2]], 10, 1],
  [66, -258, 1, [[-9, -2], [-1, 11], [4, 9], [10, -2]], 11, 1],
];

// Adds all of it to a heap that throws no shadow.
export function addFar(heap, quality) {
  const detail = countFor(quality, 16, 9, 7);
  FAR_ROCKS.forEach((row, index) => {
    addSplitStone(heap, row[3], row[4], { x: row[0], y: -0.4, z: row[1], turn: row[2], detail, rough: row[4] * 0.05, seed: 701 + index * 2, tone: row[5], moss: 0.3, pinch: 0.5 });
  });
  addSpire(heap, quality);
  addArch(heap, quality);
}

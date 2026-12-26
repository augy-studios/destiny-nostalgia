// Explore: the hall of pillars of Flooded Inspection, after a film of the real
// one. You come in through the crack in the middle of its south wall; ten low
// steps at its north end lead up to the grove. Its left wall is only seen from
// afar there, so it goes on like the right one.
import {
  BED, CRACK, GROVE_AT, GROVE_FLOOR, HALL, HALL_PLATFORM, HALL_STEPS, LOW_WATER, PILLAR_HALF, PILLAR_ROWS, PILLAR_SIDE, noiseAt,
} from "./solve-the-riddle-flooded-plan.js";
import {
  BLACK, DARK, GREEN_REED, MUD, NORTH, PALE, RUSTY, SOUTH, UP, WHOLE, YELLOW_REED, carveMaze, dimmed, layStepsUp, raisePillar, raiseWall,
} from "./solve-the-riddle-flooded-parts.js";
import { growReeds, hangMoss, layDeadwood } from "./solve-the-riddle-plants.js";

const PLATE = { kind: 1, tint: [0.62, 0.7, 0.78], grime: 0.3, metres: 5.5 };
const WALL = { kind: 1, tint: [0.2, 0.25, 0.23], grime: 0.4, metres: 5.5 };
const WALL_LINE = { kind: 1, tint: [0.85, 1.02, 1], grime: 0.1, metres: 2 };

// The upright black walls beside the pillars: ledges at their foot, then large
// sunk panels full of right-angled lines, and a row of teeth over them.
function raisePanelled({ shapes, random, detail }, side) {
  const x = side * HALL.side;
  const from = HALL.from - 1;
  const long = HALL.to + 1 - from;
  shapes.quad([[x, BED, from], [x, BED, from + long], [x, 11.2, from + long], [x, 11.2, from]], WALL);
  const out = [-side, 0, 0];
  for (const [deep, high] of [[1.5, 0.42], [0.95, 0.85], [0.5, 1.3]]) {
    let z = from;
    while (z < from + long) {
      const wide = Math.min(from + long - z, 3 + random() * 4);
      shapes.box([x - (side * deep) / 2, BED, z + wide / 2], [deep, high - BED - random() * 0.03, wide - 0.05], dimmed(WALL, 0.9 + random() * 0.8));
      z += wide;
    }
  }
  // One tall panel and one row of low ones to each bay.
  const share = Math.max(detail.studs, 0.4);
  for (const z of [...PILLAR_ROWS, 84.5]) {
    const middle = z + 4.5;
    if (middle > HALL.to) {
      continue;
    }
    for (const [start, wide, low, high] of [[middle - 3.9, 3.7, 1.7, 5.4], [middle + 0.1, 3.8, 1.7, 2.6], [middle + 0.1, 3.8, 4.6, 2.5]]) {
      carveMaze({ shapes, random }, { from: [x - side * 0.03, low, start], along: SOUTH, up: UP, out }, wide, high, { cell: 0.36, look: dimmed(BLACK, 0.6), line: WALL_LINE, share });
    }
    shapes.box([x - side * 0.2, BED, z], [0.4, 12.2, 1.1], dimmed(WALL, 1.5));
    shapes.box([x - side * 0.42, 1.3, z], [0.12, 7.4, 0.34], dimmed(WALL, 2.4));
  }
  shapes.box([x - side * 0.25, 7.5, from + long / 2], [0.5, 0.5, long], dimmed(WALL, 1.6));
  for (let z = from + 0.4; z < from + long; z += 0.8 / Math.max(detail.studs, 0.5)) {
    shapes.box([x - side * 0.3, 8.05, z], [0.24, 0.36, 0.34], dimmed(WALL, 1.4 + random() * 1.6));
  }
}

// The dark flat platform on the right of the south end, with a thin raised edge
// along the aisle and three steps down at its north end.
function layPlatform({ shapes, random }) {
  const { left, from, to, top } = HALL_PLATFORM;
  let z = from;
  while (z < to) {
    const deep = Math.min(to - z, 2.4 + random() * 1.8);
    let x = left + 0.5;
    while (x < HALL.side - 0.05) {
      const wide = Math.min(HALL.side - x, 2.2 + random() * 2.6);
      shapes.block([x + wide / 2, BED, z + deep / 2], [wide - 0.03, top - BED - random() * 0.02, deep - 0.03], dimmed(PLATE, 0.62 + random() * 0.3), { cut: 0.03 });
      x += wide;
    }
    shapes.block([left + 0.22, BED, z + deep / 2], [0.44, top - BED + 0.07, deep - 0.04], dimmed(PLATE, 1 + random() * 0.3), { cut: 0.05 });
    shapes.box([left + 0.33, top + 0.07, z + deep / 2], [0.07, 0.03, deep - 0.3], dimmed(PLATE, 2));
    z += deep;
  }
  for (let step = 0; step < 3; step += 1) {
    let x = left + step * 0.2;
    while (x < HALL.side) {
      const wide = Math.min(HALL.side - x, 3 + random() * 3);
      shapes.block([x + wide / 2, BED, from - 0.24 - step * 0.46], [wide - 0.03, top - BED - 0.16 * (step + 1), 0.48], dimmed(PLATE, 0.8 + random() * 0.4), { cut: 0.04 });
      x += wide;
    }
  }
}

// The south wall, with the crack between two black slabs that you squeeze
// through, and the wall beside the steps at the other end.
function raiseEnds(room) {
  const { shapes, random, detail } = room;
  const south = HALL.to + 0.9;
  const look = dimmed(DARK, 0.6);
  raiseWall(room, [HALL.side, south], [CRACK.half + 1.6, south], { top: 11.2, lean: 0.5, look, slabs: 4, studs: 40 });
  raiseWall(room, [-CRACK.half - 1.6, south], [-HALL.side, south], { top: 11.2, lean: 0.5, look, slabs: 4, studs: 40 });
  shapes.block([0, CRACK.high, south - 0.2], [6, HALL.top - CRACK.high, 1.2], dimmed(DARK, 0.7));
  for (const side of [-1, 1]) {
    const x = side * (CRACK.half + 1.05);
    shapes.block([x, BED, HALL.to + 0.6], [2.1, CRACK.high - BED + 0.3, 1.9], dimmed(BLACK, 1.1), { cut: 0.1, lean: [side * 0.12, 0.16] });
    // Fine upright lines on their faces, and ledges where they were broken.
    carveMaze({ shapes, random }, { from: [x - 0.85, 0.7, HALL.to - 0.37], along: [1, 0, 0], up: UP, out: NORTH }, 1.7, 8.6, { cell: 0.4, look: null, line: dimmed(WALL_LINE, 0.8), share: Math.max(detail.studs, 0.4) });
    for (const [rise, wide] of [[2.4, 0.5], [5.9, 0.36]]) {
      shapes.block([side * (CRACK.half + 0.1), rise, HALL.to + 0.3], [0.24, wide, 1.1], dimmed(DARK, 1.2), { turn: random() * 0.1 });
    }
  }
  // Beside the steps the hall narrows between two stone cheeks.
  for (const side of [-1, 1]) {
    raiseWall(room, [side * 10.6 - 3.1, HALL.from - 0.6], [side * 10.6 + 3.1, HALL.from - 0.6], { top: 11, lean: 0.4, look: dimmed(DARK, 0.7), slabs: 2, studs: 24 });
    raisePillar(room, side * 7.05, 85.6, { foot: BED, shaft: 2.05, neck: 7, head: 8.6, top: 8.9 }, 1.3, { dirt: 0.5 });
    shapes.box([side * 7.05, BED, 86.4], [2.9, 1.55, 3.4], { ...PALE, tint: [0.34, 0.38, 0.36] });
  }
}

// The whole hall: pillars, slit, side walls, platform, ends and grass.
export function buildHall(room) {
  const { shapes, cards, lights, random, detail } = room;
  const middle = (HALL.from + HALL.to) / 2;
  const long = HALL.to - HALL.from;
  shapes.sheet(16, 26, (u, v) => {
    const x = (u - 0.5) * HALL.side * 2;
    const z = HALL.to + 1 - v * (long + 2);
    return [x, BED + 0.1 + noiseAt(x * 0.5, z * 0.5) * 0.35, z];
  }, MUD);
  for (const z of PILLAR_ROWS) {
    for (const side of [-1, 1]) {
      raisePillar(room, side * PILLAR_SIDE, z, { foot: BED, shaft: 1.95, neck: 7, head: 8.6, top: 8.9 }, PILLAR_HALF, { shade: 1.34, dirt: 0.55 });
    }
  }
  // Dark beams along the heads of the pillars, rusty underneath, then the deep
  // slabs on both sides of the slit.
  for (const side of [-1, 1]) {
    const wall = (inner, outer, low, high, look, start = HALL.from - 0.4, end = HALL.to + 0.6) => {
      shapes.block([(side * (inner + outer)) / 2, low, (start + end) / 2], [outer - inner, high - low, end - start], look, { cut: 0.06 });
    };
    wall(2.9, 6.4, 8.9, 9.5, dimmed(RUSTY, 0.55));
    wall(2.7, 3.15, 9.4, 10.9, dimmed(RUSTY, 0.8));
    wall(3.15, 6.6, 9.5, 11.2, dimmed(DARK, 0.7));
    wall(HALL.slit, HALL.slit + 0.55, HALL.slabFoot, HALL.top, dimmed(DARK, 1.15));
    wall(HALL.slit + 0.55, HALL.slit + 1.25, HALL.slabFoot + 0.7, HALL.top - 0.4, dimmed(DARK, 0.6));
    // Small teeth along the beam, and cuts all over the slabs.
    for (let z = HALL.from + 0.8; z < HALL.to; z += 0.62 / Math.max(detail.studs, 0.45)) {
      shapes.box([side * 2.82, 9.12, z], [0.2, 0.32, 0.26], dimmed(RUSTY, 0.45 + random() * 0.5));
    }
    const out = [-side, 0, 0];
    shapes.studs({ from: [side * HALL.slit, HALL.slabFoot + 0.1, HALL.from], along: SOUTH, up: UP, out }, long, 9, Math.round(150 * detail.studs), DARK, { depth: 0.12, most: 4 });
    shapes.studs({ from: [side * 2.7, 9.5, HALL.from], along: SOUTH, up: UP, out }, long, 1.4, Math.round(80 * detail.studs), dimmed(RUSTY, 0.9), { depth: 0.09, most: 2.2 });
    // The roof on both sides, with ribs, and the black walls.
    shapes.quad([[side * 3, 11.2, HALL.from - 1], [side * HALL.side, 10.8, HALL.from - 1], [side * HALL.side, 10.8, HALL.to + 1], [side * 3, 11.2, HALL.to + 1]], dimmed(DARK, 0.5));
    for (const z of [...PILLAR_ROWS, HALL.from + 1.6]) {
      shapes.block([side * 9.2, 9.2, z], [6.2, 1.4, 1.3], dimmed(DARK, 0.62));
    }
    raisePanelled(room, side);
  }
  layPlatform(room);
  raiseEnds(room);
  layStepsUp(room, { left: -HALL_STEPS.half, right: HALL_STEPS.half, start: HALL_STEPS.start, foot: LOW_WATER, count: HALL_STEPS.count, riser: HALL_STEPS.high, tread: HALL_STEPS.deep, look: { ...PALE, tint: [0.36, 0.42, 0.4], grime: 0.4 } });
  // A flat pale slab before the lowest step, a hand above the water.
  for (let x = -8; x < 7.9; x += 4) {
    shapes.block([x + 2, BED, HALL_STEPS.start + 1.5], [3.96, 0.15 - BED - random() * 0.02, 3], { ...PALE, tint: [0.5 + random() * 0.08, 0.56, 0.52], grime: 0.6 }, { cut: 0.04 });
  }
  // A worn grating lies in the topmost step.
  for (let x = -2.6; x < 2.6; x += 0.34) {
    shapes.box([x, GROVE_FLOOR + GROVE_AT[1] + 0.005, HALL.from - 0.35], [0.24, 0.025, 0.3], dimmed(BLACK, 1.6));
  }
  shapes.quad([[-HALL.slit - 1, 10.8, HALL.to + 0.25], [HALL.slit + 1, 10.8, HALL.to + 0.25], [HALL.slit + 1, HALL.top, HALL.to + 0.25], [-HALL.slit - 1, HALL.top, HALL.to + 0.25]], DARK);
  // The bright sky over the slit.
  lights.add([[-HALL.slit, HALL.top, HALL.to + 0.8], [HALL.slit, HALL.top, HALL.to + 0.8], [HALL.slit, HALL.top, HALL.from - 1], [-HALL.slit, HALL.top, HALL.from - 1]], WHOLE, [1.5, 1.62, 1.42, 0.02]);
  // Shafts of light on the water by the steps.
  for (const x of [-4.6, -1.4, 2, 5]) {
    lights.add([[x - 1.6, 0.2, 89.6], [x + 1.6, 0.2, 89.6], [x + 1, 12, 89.2], [x - 1, 12, 89.2]], WHOLE, [0.03, 0.033, 0.028, 0.9]);
  }

  // Yellow grass at the feet of the pillars that stand in the water.
  const tufts = [];
  for (const z of PILLAR_ROWS) {
    for (const side of [-1, 1]) {
      if (side > 0 && z > HALL_PLATFORM.from) {
        continue;
      }
      const x = side * PILLAR_SIDE;
      tufts.push({ at: [x - side * 1.75, BED + 0.55, z + 1.7], reach: 0.72, count: 130, high: 1.5, wide: 0.032, tint: YELLOW_REED });
      tufts.push({ at: [x - side * (0.3 + random() * 0.8), BED + 0.55, z + 2.3], reach: 0.8, count: 85, high: 1.3, wide: 0.032, tint: YELLOW_REED });
      tufts.push({ at: [x - side * 1.8, BED + 0.55, z - 1.4 - random()], reach: 0.6, count: 90, high: 1.3, tint: YELLOW_REED });
      tufts.push({ at: [x + side * 1.8, BED + 0.55, z + 2.4], reach: 1.3, count: 90, high: 1.35, tint: GREEN_REED });
    }
  }
  for (const [x, z] of [[-9.4, 90.4], [9.6, 91.2], [-3.4, 92.4], [2.8, 97.8], [-9.2, 107], [-9.6, 125], [-2.6, 126], [9.2, 98.6], [8.4, 108], [2.4, 115.2], [-8.8, 116]]) {
    tufts.push({ at: [x, BED + 0.55, z], reach: 1.2, count: 80, high: 1.4, tint: YELLOW_REED });
  }
  growReeds(room.plants, random, tufts, { share: detail.reeds, parts: detail.blades });
  // Moss from the ledges under the heads, and a little at some feet.
  PILLAR_ROWS.forEach((z, row) => {
    for (const side of [-1, 1]) {
      const x = side * PILLAR_SIDE;
      const isMossy = (row + Number(side > 0)) % 2 === 1;
      for (const [y, half, length, share] of [[7.24, PILLAR_HALF + 0.24, 1.7, 0.2 + Number(isMossy) * 0.42], [8.66, PILLAR_HALF + 0.5, 1.1, 0.25], [2.02, PILLAR_HALF + 0.27, 1.1, Number(isMossy) * 0.14]]) {
        const edges = [[[x - half, y, z + half], [x + half, y, z + half]], [[x - side * half, y, z + half], [x - side * half, y, z - half]], [[x + side * half, y, z + half], [x + side * half, y, z - half]], [[x - half, y, z - half], [x + half, y, z - half]]];
        for (const [from, to] of edges) {
          hangMoss(cards, random, { from, to, long: length, share, layers: detail.moss, tint: [0.42, 0.47, 0.3] });
        }
      }
    }
  });
  for (const side of [-1, 1]) {
    hangMoss(cards, random, { from: [side * 2.72, 9.4, HALL.from], to: [side * 2.72, 9.4, HALL.to], long: 1.6, share: 0.2, layers: 2, tint: [0.7, 0.8, 0.55] });
    hangMoss(cards, random, { from: [side * HALL.slit, 19, HALL.from], to: [side * HALL.slit, 19, HALL.to], long: 2.4, share: 0.3, layers: 2, tint: [1.1, 1.3, 0.9] });
  }
  layDeadwood(shapes, random, [[-3.4, 0, 114, 1, 2.4], [1.9, 0, 98.5, 2.6, 2], [-8, 0, 117, 0.4, 3]]);
  shapes.block([0, -3, middle], [HALL.side * 2 + 2, 1.6, long + 3], dimmed(DARK, 0.5));
}

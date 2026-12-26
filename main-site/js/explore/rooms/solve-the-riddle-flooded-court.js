// Explore: the court of Flooded Inspection: gold panels lit from their feet, a
// sloping gate with red tiles and, left of it, the hole that leads down. Its
// south side is open to the yard. Built in its own numbers and lifted by
// COURT_AT.
import { BED, COURT, LOW_WATER, SIDE, STEP_DEPTH, noiseAt } from "./solve-the-riddle-flooded-plan.js";
import {
  BLACK, DARK, EAST, LAMP_WHITE, MUD, PALE, SOUTH, UP, WEST, WHOLE, dimmed, layStepsUp, raiseWall, straight3,
} from "./solve-the-riddle-flooded-parts.js";
import { growReeds, hangMoss, layDeadwood } from "./solve-the-riddle-plants.js";

// Clay-brown scales that only shine near the lamps at their feet.
const WOVEN_GOLD = { kind: 3, tint: [0.42, 0.34, 0.24], grime: 0.4, metres: 3 };
const WOVEN_RUST = { kind: 3, tint: [0.2, 0.125, 0.075], grime: 0.6, metres: 3 };

// The west wall of the court: dark pillars built of many blocks, with plaited
// gold panels sunk between them that lamps light from below.
function raisePanelWall(room) {
  const { shapes, lights, random, detail } = room;
  const side = -1;
  const x = side * SIDE;
  const { floor, ceiling, to } = COURT;
  const place = (off, y, z) => { return [x - side * off, y, z]; };
  shapes.quad([place(0.2, BED, COURT.from), place(0.2, BED, to), place(0.2, ceiling + 1, to), place(0.2, ceiling + 1, COURT.from)], dimmed(DARK, 0.7));
  const pillars = [140.2, 144.4, 149.6, 155];
  for (const z of pillars) {
    let y = floor - 0.4;
    while (y < ceiling) {
      const tall = Math.min(ceiling - y, 0.6 + random() * 2.6);
      const deep = 1.5 + random() * 0.9;
      const wide = 1.35 + random() * 0.5;
      shapes.block(place(deep / 2 + 0.2, y, z + (random() - 0.5) * 0.18), [deep, tall - 0.04, wide], dimmed(DARK, 0.75 + random() * 0.6));
      if (random() < 0.65) {
        shapes.block(place(deep + 0.28, y + tall * 0.2, z + (random() - 0.5) * 0.7), [0.24, tall * (0.4 + random() * 0.8), 0.26 + random() * 0.24], dimmed(DARK, 1.2 + random() * 0.5));
      }
      y += tall;
    }
    shapes.block(place(1.4, floor, z), [2.8, 0.55, 2.2], dimmed(DARK, 0.9));
    shapes.block(place(1.3, 6.6, z), [2.6, 0.6, 2.1], dimmed(DARK, 1.1));
    shapes.studs({ from: place(2.45, 7.4, z - 0.6), along: SOUTH, up: UP, out: [-side, 0, 0] }, 1.2, 7, Math.round(34 * detail.studs), dimmed(DARK, 1.5), { least: 0.15, most: 0.8, depth: 0.12 });
  }
  for (let index = 1; index < pillars.length; index += 1) {
    const start = pillars[index - 1] + 0.75;
    const end = pillars[index] - 0.75;
    const middle = (start + end) / 2;
    shapes.quad([place(0.6, floor, start), place(0.6, floor, end), place(0.7, 7.1, end), place(0.7, 7.1, start)], WOVEN_GOLD);
    for (let row = 0; row < 13; row += 1) {
      const rise = floor + 0.3 + row * 0.42;
      for (let along = start + 0.05; along < end - 0.2; along += 0.62 / Math.max(detail.studs, 0.5)) {
        if (random() < 0.8) {
          shapes.quad([place(0.72, rise, along), place(0.72, rise, Math.min(along + 0.5, end)), place(0.64, rise + 0.16, Math.min(along + 0.46, end)), place(0.64, rise + 0.16, along + 0.04)], dimmed(WOVEN_GOLD, 1 + random() * 0.8));
        }
      }
    }
    shapes.block(place(0.8, 7.1, middle), [1.5, 1.1, end - start], dimmed(DARK, 0.8));
    shapes.block(place(0.6, 8.2, middle), [1.2, ceiling - 8.2, end - start], dimmed(DARK, 0.62));
    shapes.studs({ from: place(1.2, 8.4, start), along: SOUTH, up: UP, out: [-side, 0, 0] }, end - start, 6, Math.round(26 * detail.studs), DARK, { depth: 0.2, most: 2 });
    if (index > 1) {
      shapes.block(place(1.05, floor + 0.15, start + 0.35), [0.09, 0.62, 0.09], { kind: 4, tint: [1, 0.86, 0.6], glow: 12, grime: 0 });
      lights.add([place(0.78, floor, start), place(0.78, floor, end), place(0.84, floor + 3.4, end), place(0.84, floor + 3.4, start)], WHOLE, [0.3, 0.185, 0.085, 0.75]);
      lights.add([place(1.5, floor + 0.02, start - 0.2), place(1.5, floor + 0.02, start + 1.3), place(3.4, floor + 0.02, start + 1.1), place(3.4, floor + 0.02, start)], WHOLE, [0.16, 0.12, 0.07, 0.8]);
    }
  }
  // The large rusty field by the water, with two dark bars on it.
  shapes.quad([place(0.7, BED, 156.2), place(0.7, BED, to), place(1, 11, to), place(1, 11, 156.2)], WOVEN_RUST);
  for (const [y, z, wide, deep] of [[5.6, 158, 4, 1.9], [7.4, 158.4, 4.6, 1.6], [11, 163, 14, 2.4], [-0.6, 163, 14, 2.2]]) {
    shapes.block(place(deep / 2 + 0.3, y, z), [deep, 0.75, wide], dimmed(DARK, 0.75));
  }
  for (const z of [161.8, 166.4]) {
    shapes.block(place(1.1, BED, z), [1.5, 12, 0.6], dimmed(WOVEN_RUST, 0.6));
  }
  shapes.studs({ from: place(1, 0.8, 157), along: SOUTH, up: UP, out: [-side, 0, 0] }, 12, 9.4, Math.round(90 * detail.studs), dimmed(WOVEN_RUST, 0.8), { least: 0.3, most: 2, depth: 0.14 });
}

// The sloping gate that stands before the north wall, its door shut.
function raiseCourtGate(room) {
  const { shapes, random, detail } = room;
  const x = -9.2;
  const { floor } = COURT;
  const high = 13.4;
  const footHalf = 4.55;
  const topHalf = 2.95;
  const back = COURT.from + 0.6;
  const front = back + 2;
  const look = { kind: 0, tint: [0.7, 0.76, 0.68], grime: 0.08, metres: 3.4 };
  const plain = { ...PALE, tint: [0.5, 0.56, 0.5], grime: 0.4 };
  const doorHalf = 1.9;
  const doorHigh = 9.5;
  for (const side of [-1, 1]) {
    const foot = x + side * footHalf;
    const top = x + side * topHalf;
    const doorTop = foot + (top - foot) * (doorHigh / high);
    shapes.quad([[x + side * doorHalf, floor, front], [foot, floor, front], [doorTop, floor + doorHigh, front - 0.5], [x + side * doorHalf, floor + doorHigh, front - 0.5]], look);
    shapes.quad([[foot, floor, front], [foot, floor, back - 0.6], [top, floor + high, back - 0.6], [top, floor + high, front - 0.75]], look);
    shapes.quad([[x + side * doorHalf, floor, front], [x + side * doorHalf, floor, back], [x + side * doorHalf, floor + doorHigh, back], [x + side * doorHalf, floor + doorHigh, front - 0.5]], plain);
    // Its inside edge is a band of plain stone.
    shapes.quad([[x + side * doorHalf, floor, front + 0.04], [x + side * (doorHalf + 0.4), floor, front + 0.04], [x + side * (doorHalf + 0.32), floor + doorHigh, front - 0.46], [x + side * doorHalf, floor + doorHigh, front - 0.46]], dimmed(plain, 1.25));
    shapes.studs({ from: [Math.min(x + side * (doorHalf + 0.45), x + side * 3.6), floor + 1.7, front - 0.1], along: EAST, up: straight3(0, 1, -0.066), out: SOUTH }, 0.95, 8.4, Math.round(110 * detail.studs), dimmed(look, 1.2), { least: 0.12, most: 0.5, depth: 0.08 });
    // It is laid in long low courses: a dark joint over each, every fourth one
    // a row of small raised signs.
    for (let course = 0; course < 24; course += 1) {
      const rise = 1.75 + course * 0.45;
      const inner = Number(rise < doorHigh) * (doorHalf + 0.42);
      const outer = footHalf - (footHalf - topHalf) * (rise / high) - 0.04;
      let off = front - 0.5 * (rise / doorHigh);
      if (rise >= doorHigh) {
        off = front - 0.5 - 0.25 * ((rise - doorHigh) / (high - doorHigh));
      }
      shapes.box([x + (side * (inner + outer)) / 2, floor + rise, off - 0.02], [outer - inner, 0.05, 0.09], dimmed(look, 0.3));
      if (course % 4 === 1) {
        for (let across = inner + 0.12; across < outer - 0.2; across += 0.25 / Math.max(detail.studs, 0.6)) {
          shapes.box([x + side * (across + 0.09), floor + rise + 0.11, off], [0.15, 0.16 + random() * 0.13, 0.12], dimmed(look, 0.6 + random() * 0.9));
        }
      }
    }
    // Rusty tiles at its feet.
    for (let row = 0; row < 5; row += 1) {
      for (let column = 0; column < 7; column += 1) {
        shapes.block([x + side * (doorHalf + 0.56 + column * 0.28), floor + 0.14 + row * 0.27, front], [0.23, 0.2, 0.1 + random() * 0.05], { kind: 0, tint: [0.62 + random() * 0.3, 0.2, 0.11], grime: 0.2, metres: 1.5 });
      }
    }
  }
  const doorEdge = footHalf - (footHalf - topHalf) * (doorHigh / high);
  shapes.quad([[x - doorEdge, floor + doorHigh, front - 0.5], [x + doorEdge, floor + doorHigh, front - 0.5], [x + topHalf, floor + high, front - 0.75], [x - topHalf, floor + high, front - 0.75]], look);
  shapes.quad([[x - topHalf, floor + high, front - 0.75], [x + topHalf, floor + high, front - 0.75], [x + topHalf, floor + high, back - 0.6], [x - topHalf, floor + high, back - 0.6]], look);
  shapes.studs({ from: [x - 2.1, floor + doorHigh + 0.1, front - 0.56], along: EAST, up: straight3(0, 1, -0.066), out: SOUTH }, 4.2, 3.1, Math.round(120 * detail.studs), look, { least: 0.15, most: 0.6, depth: 0.08 });
  // Steps upside down over the door, then the door, with bars in it.
  for (let step = 0; step < 6; step += 1) {
    shapes.block([x, floor + doorHigh - 0.32 - step * 0.3, front - 0.75 - step * 0.2], [doorHalf * 2, 0.32, 0.5], dimmed(look, 0.7 - step * 0.05));
  }
  shapes.quad([[x - doorHalf, floor, back + 0.1], [x + doorHalf, floor, back + 0.1], [x + doorHalf, floor + doorHigh, back + 0.1], [x - doorHalf, floor + doorHigh, back + 0.1]], dimmed(BLACK, 1.4));
  for (const off of [-1.35, -0.8, -0.3, 0.3, 0.8, 1.35]) {
    shapes.block([x + off, floor + 1.6 + Math.abs(off) * 1.4, back + 0.25], [0.12, 4.6 - Math.abs(off) * 1.8, 0.14], dimmed(DARK, 1.3));
  }
  shapes.squareTower([x, floor + 3.6, back + 0.3], [[0.3, 0.06, 0], [0.62, 0.12, 0.5], [0.62, 0.12, 0.8], [0.3, 0.06, 1.3]], dimmed(DARK, 1.6));
}

// The east wall of the court and, further on, of the yard: a deep beam under
// a broad upper storey, moss hanging from it, and foot lamps that light the
// upright panels between its thin pillars. It takes part of itself from "from"
// to "to" along the room.
export function raiseUplitWall({ shapes, cards, lights, random, detail }, from, to) {
  const wall = { kind: 0, tint: [0.4, 0.5, 0.46], grime: 0.55, metres: 6 };
  const x = SIDE - 0.5;
  shapes.quad([[x, BED, to], [x, BED, from], [x, COURT.ceiling + 1, from], [x, COURT.ceiling + 1, to]], dimmed(wall, 0.8));
  const bay = 3.4;
  const count = Math.round((to - from) / bay);
  for (let index = 0; index < count; index += 1) {
    const z = from + ((index + 0.5) / count) * (to - from);
    const wide = (to - from) / count;
    shapes.block([x - 0.25, 0, z], [0.5, 7.2, wide - 0.9], dimmed(wall, 0.95 + random() * 0.25), { cut: 0.05 });
    shapes.box([x - 0.52, 0.2, z - wide / 2], [0.7, 7, 0.34], dimmed(wall, 0.55));
    shapes.box([x - 0.52, 0.5, z], [0.08, 6.4, 0.12], dimmed(wall, 0.45));
    for (const rise of [2.2, 4.9]) {
      shapes.box([x - 0.52, rise, z + 0.5], [0.06, 0.1, wide * 0.42], dimmed(wall, 0.4));
    }
    if (index % 2 === 0) {
      shapes.box([x - 1.1, 1.36, z], [0.09, 0.62, 0.09], { ...LAMP_WHITE, tint: [1, 0.96, 0.82], glow: 9 });
      shapes.block([x - 1.1, 1, z], [0.3, 0.36, 0.3], dimmed(DARK, 0.9));
      lights.add([[x - 0.62, 1.1, z + 1.5], [x - 0.62, 1.1, z - 1.5], [x - 0.62, 6.6, z - 1], [x - 0.62, 6.6, z + 1]], WHOLE, [0.24, 0.27, 0.22, 0.95]);
    }
    shapes.block([x - 0.75, 7.95, z], [1, 0.9, wide - 0.06], dimmed(wall, 0.72 + random() * 0.2));
  }
  const long = to - from;
  const middle = (from + to) / 2;
  shapes.block([x - 0.9, 7.1, middle], [1.8, 0.85, long], dimmed(wall, 0.62), { cut: 0.08 });
  shapes.block([x - 0.55, 8.85, middle], [1.4, 0.4, long], dimmed(wall, 0.95), { cut: 0.06 });
  shapes.block([x - 0.35, 9.25, middle], [0.7, COURT.ceiling - 9.2, long], dimmed(wall, 0.75));
  shapes.studs({ from: [x - 0.71, 9.6, to], along: [0, 0, -1], up: UP, out: WEST }, long, 4.6, Math.round(long * 1.6 * detail.studs), dimmed(wall, 0.85), { depth: 0.12, most: 3.4 });
  shapes.block([x - 0.8, BED, middle], [1.6, 1 - BED, long], dimmed(wall, 0.5), { cut: 0.08 });
  hangMoss(cards, random, { from: [x - 1.84, 7.2, from], to: [x - 1.84, 7.2, to], long: 1.9, share: 0.42, layers: detail.moss, tint: [0.62, 0.74, 0.5] });
}

// The whole court: floor, steps, walls, gate, ceiling and what grows there.
export function buildCourt(room) {
  const { shapes, cards, lights, random, detail } = room;
  const { floor, ceiling, from, to, platformTo } = COURT;
  shapes.sheet(18, 8, (u, v) => {
    const x = (u - 0.5) * SIDE * 2;
    const z = to + 0.1 - v * (to - platformTo + 1.6);
    // It rises to the yard's wet ground at its south end.
    return [x, BED + 0.15 + noiseAt(x * 0.6, z * 0.6 + 40) * 0.5 + Math.max(0, (z - to + 3) / 3) * 0.62, z];
  }, MUD);
  // The platform: large plates with dark joints, some a finger deeper.
  let z = platformTo - 4 * STEP_DEPTH + 0.62;
  while (z > from) {
    const deep = Math.min(z - from, 3 + random() * 2.6);
    let x = -SIDE;
    while (x < SIDE - 0.05) {
      const wide = Math.min(SIDE - x, 3.4 + random() * 4.2);
      shapes.block([x + wide / 2, BED, z - deep / 2], [wide - 0.05, floor - BED - random() * 0.04, deep - 0.05], { ...PALE, tint: [0.34 + random() * 0.1, 0.375 + random() * 0.08, 0.365], grime: 0.8, metres: 5 }, { cut: 0.03 });
      x += wide;
    }
    z -= deep;
  }
  layStepsUp(room, { left: -SIDE, right: SIDE, start: platformTo + 0.62, foot: LOW_WATER, count: 4, look: { ...DARK, tint: [0.75, 0.8, 0.7], grime: 0.4 } });
  // A row of carved scales lies before the lowest step.
  for (let x = -14; x < 7; x += 0.62) {
    if (random() < 0.86) {
      shapes.squareTower([x, -0.35, platformTo + 1.05 + (random() - 0.5) * 0.06], [[0.29, 0.2, 0], [0.29, 0.26, 0.3], [0.22, 0.12, 0.47]], { ...PALE, tint: [0.62, 0.64, 0.54], grime: 0.7 }, { turn: (random() - 0.5) * 0.12, cut: 0.1 });
    }
  }
  raisePanelWall(room);
  raiseUplitWall(room, from, to);
  raiseCourtGate(room);
  // The north wall: large plates, with a tall way out in its left corner.
  raiseWall(room, [-14.7, from], [SIDE, from], { foot: floor, top: ceiling + 1, lean: 0.3, look: { kind: 1, tint: [0.7, 0.78, 0.74], grime: 0.3, metres: 5.5 }, slabs: 7, studs: 90 });
  raiseWall(room, [-SIDE, from], [-14.7, from], { foot: 6.2, top: ceiling + 1, lean: 0.2, look: DARK, slabs: 1, studs: 8 });
  lights.add([[-18.4, floor, from - 0.6], [-14.6, floor, from - 0.6], [-14.6, 6.2, from - 0.6], [-18.4, 6.2, from - 0.6]], WHOLE, [0.24, 0.23, 0.36, 0.75]);
  // Leaning struts on the wall right of the gate, over a deep ledge.
  const strut = { kind: 1, tint: [0.9, 0.99, 0.94], grime: 0.3, metres: 4 };
  for (const [x, lean, high] of [[-3.2, 1.2, 10.4], [-0.6, -0.7, 8.6], [4.6, 1.5, 10.8], [7.4, -0.8, 9.4], [13.6, 1.2, 10.6]]) {
    shapes.block([x, floor, from + 0.75], [0.85, high, 0.8], dimmed(strut, 0.75 + random() * 0.3), { lean: [lean, -0.35], top: [0.7, 0.8] });
    shapes.block([x + lean * 0.3, floor + 1.7, from + 1], [1.7, 0.4, 0.9], dimmed(strut, 1.05));
    shapes.block([x, floor, from + 0.9], [1.5, 0.7, 1.1], dimmed(strut, 0.7));
  }
  shapes.block([6, floor + 9.6, from + 0.8], [24, 0.7, 1.5], dimmed(strut, 0.62));
  shapes.block([6, floor + 11.1, from + 0.55], [24, 0.35, 1], dimmed(strut, 0.8));
  for (let x = -5.4; x < 17.6; x += 0.7 / Math.max(detail.studs, 0.45)) {
    shapes.box([x, floor + 10.3, from + 1.2], [0.36, 0.4, 0.3], dimmed(strut, 0.6 + random() * 0.5));
  }
  // A slab that fell against the wall.
  shapes.block([-14, floor - 0.2, 140.6], [2.5, 4.6, 0.5], { kind: 3, tint: [0.42, 0.5, 0.46], grime: 0.4, metres: 2 }, { turn: 0.35, lean: [1.4, -1.1] });
  // Over the way into the yard the wall hangs down as a deep dark beam.
  raiseWall(room, [SIDE, to], [-SIDE, to], { foot: 11.4, top: ceiling + 1, lean: 0.3, look: dimmed(DARK, 0.9), slabs: 7, studs: 40 });
  shapes.block([0, 10.9, to], [SIDE * 2, 0.6, 1.5], dimmed(DARK, 1.1));

  // The ceiling: a maze of beams, and one deep bright box before the gate.
  shapes.quad([[-SIDE, ceiling + 1.04, from], [SIDE, ceiling + 1.04, from], [SIDE, ceiling + 1.04, to], [-SIDE, ceiling + 1.04, to]], { kind: 1, tint: [0.42, 0.44, 0.32], grime: 0, metres: 5 });
  const lampBox = { left: -6.8, right: -0.6, near: 147, end: 140.6 };
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      const x = -SIDE + 2.4 + column * 4.8;
      const at = from + 2.5 + row * 4.9;
      if (x > lampBox.left - 1.5 && x < lampBox.right + 1.5 && at > lampBox.end - 1 && at < lampBox.near + 1) {
        continue;
      }
      const gold = { kind: 1, tint: [0.62, 0.62, 0.42], grime: 0, metres: 5 };
      const beam = dimmed(DARK, 1.15);
      shapes.block([x - 2.2, ceiling, at], [0.5, 1, 4.9], beam);
      shapes.block([x, ceiling + 0.02, at - 2.3], [4.6, 0.95, 0.5], beam);
      shapes.box([x + 0.4, ceiling + 0.5, at + 0.2], [2.4 - random(), 0.5, 2.3 - random()], gold);
      if (random() < 0.7) {
        shapes.block([x + (random() - 0.5) * 2, ceiling + 0.15, at + (random() - 0.5) * 2], [0.35, 0.8, 2.6], beam);
        shapes.block([x + (random() - 0.5) * 2, ceiling + 0.2, at + (random() - 0.5) * 2], [2.4, 0.75, 0.35], beam);
      }
    }
  }
  for (let ring = 0; ring < 3; ring += 1) {
    const { left, right, near, end } = lampBox;
    const grown = ring * 0.32;
    const y = ceiling - 0.35 + ring * 0.4;
    const look = { kind: 0, tint: [0.8, 0.74, 0.56], grime: 0.15, metres: 3 };
    shapes.block([left + grown, y, (near + end) / 2], [0.5, 0.45, near - end], look);
    shapes.block([right - grown, y, (near + end) / 2], [0.5, 0.45, near - end], look);
    shapes.block([(left + right) / 2, y, near - grown], [right - left, 0.45, 0.5], look);
    shapes.block([(left + right) / 2, y, end + grown], [right - left, 0.45, 0.5], look);
  }
  shapes.quad([[lampBox.left, ceiling + 0.92, lampBox.near], [lampBox.right, ceiling + 0.92, lampBox.near], [lampBox.right, ceiling + 0.92, lampBox.end], [lampBox.left, ceiling + 0.92, lampBox.end]], { kind: 0, tint: [1.2, 1.05, 0.74], glow: 0.9, grime: 0, metres: 5 });
  shapes.block([-4, ceiling + 0.5, 143.6], [0.3, 0.16, 0.3], { ...LAMP_WHITE, glow: 12 });
  // The great beam overhead, stepped and lit orange.
  const orange = { kind: 1, tint: [1.5, 0.78, 0.4], grime: 0.4, metres: 4 };
  for (const [left, right, y, high] of [[-2.7, 4.1, 7.4, 1.4], [-3.2, 4.6, 8.8, 0.9], [-3.7, 5.1, 9.7, 0.7], [-4.2, 5.6, 10.4, 4.8]]) {
    shapes.block([(left + right) / 2, y, 159.4 + (10.4 - y) * 0.25], [right - left, high, 22 - (10.4 - y) * 0.5], dimmed(orange, 0.8 + random() * 0.4), { cut: 0.07 });
  }
  // Ridges along its underside, as it is seen from below.
  for (let x = -2.4; x < 4; x += 0.42 / Math.max(detail.studs, 0.6)) {
    let start = 149.2;
    while (start < 169.4) {
      const long = Math.min(169.6 - start, 1.6 + random() * 5);
      shapes.box([x, 7.27 - random() * 0.06, start + long / 2], [0.2, 0.24, long - 0.08], dimmed(orange, 0.8 + random() * 0.7));
      start += long;
    }
  }
  shapes.studs({ from: [-2.71, 7.5, 149.6], along: SOUTH, up: UP, out: WEST }, 20, 1.1, Math.round(70 * detail.studs), orange, { depth: 0.08, most: 3 });

  const tufts = [];
  for (const [x, at, reach, count, high] of [[-15.5, 160.5, 1.6, 190, 1.7], [-12, 161.6, 1.3, 110, 1.3], [-10.4, 164.4, 1.2, 70, 1.3], [2.6, 161.2, 1.5, 190, 2.1], [4.4, 163.4, 1.4, 170, 2.2], [0.4, 164.8, 0.9, 60, 1.1], [5.6, 160, 1.2, 130, 1.7], [15.4, 160.4, 1.8, 170, 1.7], [-14, 167.4, 2, 130, 1.5], [14.6, 167.4, 2, 170, 1.6], [-3, 168.4, 2, 90, 1.3], [-6.4, 159.6, 0.8, 30, 0.8]]) {
    tufts.push({ at: [x, BED + 0.6, at], reach, count, high: high + 0.35, wide: 0.055, tint: [0.17, 0.21, 0.085] });
  }
  growReeds(room.plants, random, tufts, { share: detail.reeds, parts: detail.blades });
  layDeadwood(shapes, random, [[-8, 0, 162.4, 0.3, 2.4], [6, 0, 164.6, 2.4, 2.6]]);
  for (const [start, end, length, share] of [[[-14.6, 9.6, 137.6], [-12.4, 9.6, 137.6], 3.8, 1], [[-18.6, 6.2, 137.2], [-14.7, 6.2, 137.2], 1.5, 0.55], [[-13.4, 4.2, 138.4], [-12.4, 4.2, 138.4], 2.6, 1], [[7.4, 10.4, 137.4], [12, 10.4, 137.4], 3, 0.6], [[-16.6, 11.2, 158], [-16.6, 11.2, 169], 2.4, 0.5]]) {
    hangMoss(cards, random, { from: start, to: end, long: length, share, layers: detail.moss, tint: [0.66, 0.74, 0.5] });
  }
  shapes.block([0, -3, (from + to) / 2], [SIDE * 2 + 3, 1.6, to - from + 3], dimmed(DARK, 0.5));
}

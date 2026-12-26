// Explore: the yard before the court of Flooded Inspection, after a film of the
// real one: a dark block with a diamond of thin lines, pale platforms, a black
// fluted pillar under a hole in the roof, a second gate far on the left, rust
// panels with a maze on them and a slab of slanting ribs. The film shows its
// parts one after the other; how they join is drawn closer together here. Built
// in the court's numbers and lifted by COURT_AT.
import {
  BED, BLACK_PILLAR, COURT, DIAMOND_BLOCK, LOW_WATER, PLATFORMS, SIDE, YARD, YARD_STEPS, yardAt,
} from "./solve-the-riddle-flooded-plan.js";
import { raiseUplitWall } from "./solve-the-riddle-flooded-court.js";
import {
  BLACK, EAST, LAMP_WHITE, MUD, NORTH, PALE, SOUTH, UP, WEST, WHOLE, YELLOW_REED, carveMaze, dimmed, layBoulder, raiseWall, straight3,
} from "./solve-the-riddle-flooded-parts.js";
import { growReeds, growTree, hangMoss, layDeadwood } from "./solve-the-riddle-plants.js";

const STONE = { kind: 1, tint: [0.74, 0.85, 0.8], grime: 0.35, metres: 6 };
const LINE = { kind: 1, tint: [1.9, 2.1, 2], grime: 0.1, metres: 2 };
const PLANK = { ...PALE, tint: [1.5, 1.68, 1.56], grime: 0.3, metres: 5 };
const RUST = { kind: 0, tint: [0.42, 0.24, 0.15], grime: 0.45, metres: 4 };

// A pale platform laid in planks along its length, some of them broken off.
function layPlanks({ shapes, random }, { left, right, from, to, top }, isWorn = true) {
  shapes.box([(left + right) / 2, BED, (from + to) / 2], [right - left - 0.3, top - 0.14 - BED, to - from - 0.3], dimmed(STONE, 0.45));
  const rows = Math.round((right - left) / 0.95);
  for (let row = 0; row < rows; row += 1) {
    const wide = (right - left) / rows;
    let z = from;
    if (isWorn) {
      z += random() * 0.7;
    }
    while (z < to - 0.05) {
      let long = Math.min(to - z, 3 + random() * 5);
      if (isWorn && to - z - long < 0.4) {
        long = Math.max(to - z - random() * 0.6, 0.3);
      }
      shapes.block([left + (row + 0.5) * wide, top - 0.2, z + long / 2], [wide - 0.025, 0.2 - random() * 0.018, long - 0.04], dimmed(PLANK, 0.84 + random() * 0.26), { cut: 0.02 });
      z += long;
    }
  }
}

// The dark block with the diamond: a frame of thin lines standing on its tip,
// with lines to its middle, fields of round studs at both sides, plates like
// fins round its corners and shelves half way up.
function raiseDiamond({ shapes, cards, random, detail }) {
  const { left, right, from, to } = DIAMOND_BLOCK;
  const { ceiling } = COURT;
  const middleX = (left + right) / 2;
  const middleZ = (from + to) / 2;
  const wide = right - left;
  shapes.block([middleX, BED, middleZ], [wide, ceiling - BED, to - from], dimmed(STONE, 0.6), { cut: 0.1 });
  // The lower third stands back under a sharp edge and is rusty brown.
  shapes.block([middleX, BED, to + 0.02], [wide - 0.6, 3.8 - BED, 0.16], { ...RUST, tint: [0.2, 0.17, 0.13] });
  shapes.block([middleX, 4.6, to + 0.32], [wide - 1.6, 8.4, 0.7], dimmed(STONE, 0.82), { cut: 0.12 });
  const front = to + 0.69;
  const spot = (across, rise) => { return [middleX + across, 8.7 + rise, front]; };
  const tips = [[0, -2.2], [2.2, 0], [0, 2.2], [-2.2, 0]];
  function line(start, end, thick) {
    const long = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const aside = [(-(end[1] - start[1]) / long) * thick, ((end[0] - start[0]) / long) * thick];
    const place = ([across, rise], share) => { const at = spot(across + aside[0] * share, rise + aside[1] * share); at[2] += 0.02; return at; };
    shapes.quad([place(start, -0.5), place(end, -0.5), place(end, 0.5), place(start, 0.5)], LINE);
  }
  tips.forEach((tip, index) => {
    line(tip, tips[(index + 1) % 4], 0.07);
    line(tip.map((part) => { return part * 0.9; }), tips[(index + 1) % 4].map((part) => { return part * 0.9; }), 0.025);
    line([0, 0], tip, 0.035);
  });
  // Studs like buttons, in rows.
  let gap = 0.36;
  if (detail.studs < 0.5) {
    gap = 0.44;
  }
  for (const side of [-1, 1]) {
    for (let across = 2.7; across < 4.3; across += gap) {
      for (let rise = -1.7; rise < 1.9; rise += gap) {
        shapes.squareTower([middleX + side * across, 8.7 + rise, front], [[0.12, 0.02, 0], [0.12, 0.09, 0.09], [0.12, 0.02, 0.2]], dimmed(STONE, 1.5), { cut: 0.05, hasTop: false });
      }
    }
  }
  // Plates round the corners, and shelves on the side to the way through.
  for (const [x, away] of [[left, -1], [right, 1]]) {
    for (let y = 5; y < 13; y += 0.52) {
      shapes.box([x + away * 0.1, y, to - 0.1], [1.5 + random() * 0.4, 0.16, 1.7 + random() * 0.3], dimmed(STONE, 0.75 + random() * 0.5));
    }
    shapes.block([x + away * 0.2, 4.7, to - 0.2], [1.1, 8.4, 1.2], dimmed(STONE, 0.5));
  }
  for (const [y, long] of [[4.4, 6], [5.5, 5], [6.4, 6.4], [10.4, 7.6]]) {
    shapes.block([right + 0.45, y, middleZ - 1.4], [0.95, 0.34, long], dimmed(STONE, 0.9), { cut: 0.05 });
  }
  const shaded = dimmed(STONE, 0.75);
  shapes.studs({ from: [right + 0.02, 0.4, to - 0.5], along: NORTH, up: UP, out: EAST }, to - from - 1, 3.6, Math.round(50 * detail.studs), shaded, { most: 2.4, depth: 0.1 });
  shapes.studs({ from: [left + 0.4, 0.4, from - 0.02], along: EAST, up: UP, out: NORTH }, wide - 0.8, 13, Math.round(90 * detail.studs), shaded, { most: 3, depth: 0.14 });
  carveMaze({ shapes, random }, { from: [left + 3, 4.4, from - 0.08], along: EAST, up: UP, out: NORTH }, 6, 5, { cell: 0.42, look: null, line: dimmed(LINE, 0.5), share: Math.max(detail.studs, 0.4) });
  hangMoss(cards, random, { from: [left + 0.4, 4.6, to + 0.74], to: [right - 0.4, 4.6, to + 0.74], long: 1.3, share: 0.2, layers: 2, tint: [0.6, 0.72, 0.5] });
}

// The black pillar on its foot of three steps.
function raiseBlackPillar({ shapes, random }) {
  const { x, z, half } = BLACK_PILLAR;
  const black = { kind: 0, tint: [0.2, 0.25, 0.255], grime: 0.08, metres: 6 };
  for (let step = 0; step < 3; step += 1) {
    const reach = half + 0.62 - step * 0.2;
    shapes.block([x, 0.55 + step * 0.26, z], [reach * 2, 0.3, reach * 2], dimmed(black, 1.3 - step * 0.1), { cut: 0.05 });
  }
  shapes.block([x, 1.2, z], [half * 2, 13.4, half * 2], black, { cut: 0.12 });
  for (let side = 0; side < 4; side += 1) {
    const turn = (side * Math.PI) / 2;
    for (let flute = 0; flute < 6; flute += 1) {
      const along = -half + 0.2 + (flute / 5) * (half * 2 - 0.4);
      shapes.box([x + Math.cos(turn) * along + Math.sin(turn) * (half + 0.03), 1.6, z - Math.sin(turn) * along + Math.cos(turn) * (half + 0.03)], [0.13, 11.4, 0.1], dimmed(black, 1.2 + random() * 0.4), turn);
    }
  }
  shapes.block([x, 12.8, z], [half * 2 + 0.7, 1.4, half * 2 + 0.7], dimmed(black, 1.5), { cut: 0.1 });
}

// Gate A, far on the left: dark leaning jambs with a pale woven field between
// them, lit by a deep lamp above.
function raiseFarGate({ shapes, lights, random, detail }) {
  shapes.standAt(-SIDE + 1, 195, Math.PI / 2);
  lights.standAt(-SIDE + 1, 195, Math.PI / 2);
  const woven = { kind: 3, tint: [1.2, 1.36, 1.2], grime: 0.25, metres: 2.4 };
  shapes.quad([[-1.5, 0.3, 0.5], [1.5, 0.3, 0.5], [1.15, 7.4, 0.3], [-1.15, 7.4, 0.3]], woven);
  for (let row = 0; row < 9; row += 1) {
    shapes.box([0, 0.5 + row * 0.8, 0.5], [2.5 - row * 0.07, 0.07, 0.1], dimmed(woven, 0.7));
  }
  for (const side of [-1, 1]) {
    shapes.block([side * 2.35, 0, 0.7], [1.7, 9.4, 1.8], dimmed(STONE, 0.75), { lean: [-side * 0.75, -0.3], top: [0.8, 0.8], cut: 0.08 });
    shapes.studs({ from: [side * 2.35 - 0.7, 0.8, 1.62], along: EAST, up: straight3(0, 1, -0.05), out: SOUTH }, 1.3, 7, Math.round(40 * detail.studs), STONE, { least: 0.2, most: 1, depth: 0.1 });
  }
  shapes.block([0, 7.4, 0.7], [4.6, 1.1, 1.9], dimmed(STONE, 0.8), { cut: 0.08 });
  // The lamp box over it.
  for (let ring = 0; ring < 3; ring += 1) {
    const half = 1.9 - ring * 0.35;
    const y = 11.6 + ring * 0.32;
    for (const side of [-1, 1]) {
      shapes.box([side * half, y, 2.6], [0.4, 0.36, half * 2 + 0.4], dimmed(PLANK, 0.7));
      shapes.box([0, y, 2.6 + side * half], [half * 2 - 0.4, 0.36, 0.4], dimmed(PLANK, 0.7));
    }
  }
  shapes.quad([[-1.6, 12.5, 4.2], [1.6, 12.5, 4.2], [1.6, 12.5, 1], [-1.6, 12.5, 1]], { ...LAMP_WHITE, tint: [1, 1, 0.86], glow: 2.4 });
  lights.add([[-1.7, 0.4, 0.75], [1.7, 0.4, 0.75], [1.3, 7.6, 0.6], [-1.3, 7.6, 0.6]], WHOLE, [0.1, 0.12, 0.1, 0.9]);
  shapes.standFree();
  lights.standFree();
}

// Rust panels with square mazes on them, a stack of ledges beside them with
// small candles, and an upright lamp at their foot.
function raiseMazePanels({ shapes, lights, random, detail }) {
  const x = -SIDE + 1.1;
  const share = Math.max(detail.studs, 0.45);
  for (const [z, wide] of [[186.6, 4.6], [181.6, 4.4]]) {
    shapes.box([x - 0.5, BED, z], [1, 7.4, wide], RUST);
    carveMaze({ shapes, random }, { from: [x + 0.01, 0.9, z + wide / 2 - 0.15], along: NORTH, up: UP, out: EAST }, wide - 0.3, 5, { cell: 0.42, bar: 0.15, depth: 0.09, look: dimmed(RUST, 0.55), line: dimmed(RUST, 1.7), share });
    shapes.block([x - 0.35, 6.3, z], [1.7, 0.55, wide + 0.3], dimmed(RUST, 0.8), { cut: 0.06 });
  }
  for (const [y, deep, wide] of [[0, 1.7, 2.3], [0.9, 1.3, 2.1], [1.9, 1.7, 2.2], [3.1, 1.2, 1.9], [4.4, 1.6, 2.1], [5.6, 1.1, 1.8]]) {
    shapes.block([x + deep / 2 - 0.4, y, 190.3], [deep, 0.75, wide], dimmed(RUST, 0.6 + random() * 0.5), { cut: 0.06 });
  }
  for (const [offX, offZ, high] of [[0.1, -0.5, 0.26], [0.35, -0.2, 0.18], [0.12, 0.15, 0.3], [0.4, 0.45, 0.2]]) {
    shapes.box([x + offX, 6.35, 190.3 + offZ], [0.09, high, 0.09], { ...PALE, tint: [1, 0.96, 0.84], grime: 0 });
    shapes.box([x + offX, 6.36 + high, 190.3 + offZ], [0.04, 0.09, 0.04], { ...LAMP_WHITE, tint: [1, 0.84, 0.5], glow: 12 });
  }
  shapes.box([x + 0.75, 0.2, 184.1], [0.09, 0.75, 0.09], { ...LAMP_WHITE, tint: [1, 0.92, 0.72], glow: 10 });
  lights.add([[x + 0.16, 0.2, 185.4], [x + 0.16, 0.2, 182.8], [x + 0.16, 4, 183.1], [x + 0.16, 4, 185.1]], WHOLE, [0.24, 0.17, 0.09, 0.9]);
}

// Slanting ribs over the ribbed slab, 0.36 m apart. `spot(along, rise, off)` gives a
// place on its face.
function layRibs(shapes, random, detail, rib, spot) {
  const slope = 0.42;
  const gap = 0.36 / Math.max(detail.studs, 0.6);
  const high = 9.4;
  function layRib(from, rise) {
    const thick = 0.17;
    const reach = Math.min(9.4 - from, (high - thick - rise) / slope);
    if (reach < 0.3) {
      return;
    }
    const end = from + reach;
    const top = rise + reach * slope;
    shapes.quad([spot(from, rise, 0.13), spot(end, top, 0.13), spot(end, top + thick, 0.13), spot(from, rise + thick, 0.13)], dimmed(rib, 1.1 + random() * 0.3));
    shapes.quad([spot(from, rise, 0), spot(end, top, 0), spot(end, top, 0.13), spot(from, rise, 0.13)], dimmed(rib, 0.35));
    shapes.quad([spot(from, rise + thick, 0.13), spot(end, top + thick, 0.13), spot(end, top + thick, 0), spot(from, rise + thick, 0)], dimmed(rib, 1.6));
  }
  // Those that set out from its foot, and those from its side.
  for (let from = 0.6; from < 9; from += gap / slope) {
    layRib(from, 0.03);
  }
  for (let rise = 0.03 + gap; rise < high - 0.4; rise += gap) {
    layRib(0.6, rise);
  }
}

// The corner you first come into: a reedy pool, a low stone platform, a back
// wall lit warm with a panel like a door, and the slab of slanting ribs.
function buildFirstCorner(room) {
  const { shapes, cards, lights, random, detail } = room;
  const south = YARD.to;
  const warm = { kind: 0, tint: [0.72, 0.7, 0.58], grime: 0.4, metres: 5 };
  shapes.quad([[SIDE, BED, south - 0.4], [7.4, BED, south - 0.4], [7.4, 9.6, south - 0.4], [SIDE, 9.6, south - 0.4]], warm);
  for (const [left, right, low, high] of [[11.9, 14.7, 0.5, 5.4], [12.3, 14.3, 0.8, 5]]) {
    shapes.box([(left + right) / 2, low, south - 0.5 - (left - 11.9) * 0.4], [right - left, high - low, 0.26], dimmed(warm, 0.8 + (left - 11.9) * 0.7));
  }
  for (const rise of [2, 3.4]) {
    shapes.box([13.3, rise, south - 0.8], [1.5, 0.05, 0.08], dimmed(warm, 0.5));
  }
  shapes.block([13.2, 9, south - 0.8], [11.6, 1.2, 1.6], dimmed(STONE, 0.7), { cut: 0.08 });
  // Over the beam the dark wall goes on up to the roof, and a pier stands where
  // the warm wall meets the leaning one.
  raiseWall(room, [SIDE, south - 0.35], [7, south - 0.35], { foot: 9.8, top: COURT.ceiling, lean: 0.3, look: dimmed(STONE, 0.65), slabs: 4, studs: 30 });
  shapes.block([7.3, BED, south - 0.95], [0.8, COURT.ceiling - BED, 1.5], dimmed(STONE, 0.75), { cut: 0.08 });
  lights.add([[17.6, 0.5, south - 0.86], [8.4, 0.5, south - 0.86], [9.6, 8.6, south - 0.86], [16.4, 8.6, south - 0.86]], WHOLE, [0.42, 0.4, 0.27, 0.95]);
  shapes.box([11, 1.2, south - 1.1], [0.1, 0.6, 0.1], { ...LAMP_WHITE, tint: [1, 0.96, 0.8], glow: 10 });
  shapes.block([11, 0.45, south - 1.1], [0.5, 0.75, 0.5], dimmed(STONE, 0.7));
  // The ribbed slab leans against the wall that closes this corner.
  const lean = 0.52;
  const rib = { kind: 1, tint: [0.86, 0.9, 0.78], grime: 0.4, metres: 4 };
  const spot = (along, rise, off) => { return [6.2 + Math.sin(lean) * -rise * 0.45 + off, BED + 0.8 + rise * Math.cos(lean), 194.2 + along]; };
  shapes.quad([spot(0.6, 0, 0), spot(9.4, 0, 0), spot(9.4, 9.4, 0), spot(0.6, 9.4, 0)], dimmed(rib, 0.5));
  shapes.quad([spot(0.6, 0, -0.7), spot(0.6, 0, 0), spot(0.6, 9.4, 0), spot(0.6, 9.4, -0.7)], dimmed(rib, 0.8));
  shapes.quad([spot(0.6, 0, -0.7), spot(9.4, 0, -0.7), spot(9.4, 9.4, -0.7), spot(0.6, 9.4, -0.7)], dimmed(rib, 0.6));
  shapes.quad([spot(0.6, 9.4, -0.7), spot(9.4, 9.4, -0.7), spot(9.4, 9.4, 0), spot(0.6, 9.4, 0)], dimmed(rib, 0.8));
  layRibs(shapes, random, detail, rib, (along, rise, off) => { return spot(along, rise, off); });
  // The same on the side that looks to the pillar.
  layRibs(shapes, random, detail, rib, (along, rise, off) => { return spot(10 - along, rise, -0.7 - off); });
  hangMoss(cards, random, { from: [8, 9.05, south - 1.64], to: [18.4, 9.05, south - 1.64], long: 1.5, share: 0.45, layers: detail.moss, tint: [0.75, 0.78, 0.5] });
}

// The roof: dark beams, and two square holes with the bright sky over them.
function layRoof({ shapes, lights, plants, cards, random, detail }) {
  const y = COURT.ceiling - 0.6;
  const holes = [[2, 8, 185.4, 191.6], [9.6, 14.4, 172.4, 176.6]];
  const columns = [-SIDE, 2, 8, 9.6, 14.4, SIDE];
  const rows = [YARD.from, 172.4, 176.6, 185.4, 191.6, YARD.to];
  for (let row = 1; row < rows.length; row += 1) {
    for (let column = 1; column < columns.length; column += 1) {
      const [left, right, from, to] = [columns[column - 1], columns[column], rows[row - 1], rows[row]];
      const isOpen = holes.some((hole) => { return hole[0] === left && hole[1] === right && hole[2] === from && hole[3] === to; });
      if (!isOpen) {
        shapes.quad([[left, y, from], [right, y, from], [right, y, to], [left, y, to]], dimmed(STONE, 0.55));
      }
    }
  }
  for (const [left, right, from, to] of holes) {
    const top = y + 1.5;
    for (const [startX, startZ, endX, endZ] of [[left, from, right, from], [right, from, right, to], [right, to, left, to], [left, to, left, from]]) {
      shapes.quad([[startX, y, startZ], [endX, y, endZ], [endX, top, endZ], [startX, top, startZ]], dimmed(PLANK, 0.75));
    }
    lights.add([[left, top, to], [right, top, to], [right, top, from], [left, top, from]], WHOLE, [1.25, 1.42, 1.3, 0.02]);
    hangMoss(cards, random, { from: [left, y, from + 0.05], to: [right, y, from + 0.05], long: 1.8, share: 0.7, layers: 2, tint: [0.8, 0.95, 0.6] });
    hangMoss(cards, random, { from: [left + 0.05, y, to], to: [left + 0.05, y, from], long: 1.5, share: 0.5, layers: 2, tint: [0.8, 0.95, 0.6] });
  }
  // A leafy tree leans in over the rim.
  growTree(plants, random, { trunk: [[2.3, y + 0.4, 186.2, 0.12], [2.9, y + 0.1, 186.8, 0.1], [3.4, y - 0.1, 187.3, 0.07]], crowns: [{ from: 2, way: [0.7, -0.1, 0.5], long: 1, thick: 0.05 }, { from: 1, way: [0.3, 0.3, 0.8], long: 0.9, thick: 0.05 }], depth: 3, bunch: detail.bunch, leafLong: 0.3, tint: [0.15, 0.2, 0.07] });
  for (const z of [174.6, 179.6, 183.6, 193.8, 198.4]) {
    shapes.box([0, y - 0.9, z], [SIDE * 2, 0.9, 0.9], dimmed(STONE, 0.7));
  }
  for (const x of [-15, 0.6, 16]) {
    shapes.box([x, y - 0.6, (YARD.from + YARD.to) / 2], [0.8, 0.6, YARD.to - YARD.from], dimmed(STONE, 0.6));
  }
}

// The whole yard, in the court's numbers.
export function buildYard(room) {
  const { shapes, cards, lights, random, detail } = room;
  const long = YARD.to - YARD.from;
  const columns = Math.round(56 * detail.land);
  shapes.sheet(columns, Math.round(50 * detail.land), (u, v) => {
    const x = (u - 0.5) * SIDE * 2;
    const z = YARD.to - v * (long + 0.1);
    return [x, yardAt(x, z), z];
  }, { ...MUD, tint: [0.24, 0.26, 0.24] });
  PLATFORMS.forEach((platform, index) => {
    if (index < 2) {
      layPlanks(room, platform);
    } else {
      layPlanks(room, platform, false);
    }
  });
  // Four low steps on the right of the pillar's platform.
  for (let step = 0; step < YARD_STEPS.count - 1; step += 1) {
    const { start, deep, high, from, to } = YARD_STEPS;
    shapes.block([start + (step + 0.5) * deep, BED, (from + to) / 2], [deep, 0.62 - (step + 1) * high - BED, to - from], dimmed(PLANK, 0.8 + step * 0.06), { cut: 0.04 });
  }
  raiseDiamond(room);
  raiseBlackPillar(room);
  raiseFarGate(room);
  raiseMazePanels(room);
  buildFirstCorner(room);
  layRoof(room);
  raiseUplitWall(room, YARD.from, 197);
  // The west and south walls round it all.
  raiseWall(room, [-SIDE, YARD.to], [-SIDE, YARD.from], { top: COURT.ceiling, lean: 0.7, look: dimmed(STONE, 0.55), slabs: 7, studs: 60 });
  raiseWall(room, [7.4, YARD.to - 0.3], [-SIDE, YARD.to - 0.3], { top: COURT.ceiling, lean: 0.8, look: dimmed(STONE, 0.6), slabs: 6, studs: 60 });
  shapes.quad([[SIDE - 0.2, BED, YARD.to], [SIDE - 0.2, BED, 196.8], [SIDE - 0.2, COURT.ceiling, 196.8], [SIDE - 0.2, COURT.ceiling, YARD.to]], dimmed(STONE, 0.6));
  // Tall dark fins on the south wall, as beside the pillar in the film.
  for (let x = -16; x < 4; x += 1.3) {
    shapes.box([x, BED, YARD.to - 1.2], [0.34, 13, 0.7 + random() * 0.5], dimmed(STONE, 0.5 + random() * 0.4));
  }
  // Light in the holes falls on the platforms.
  lights.add([[2.6, 0.7, 189.4], [7.6, 0.7, 189.4], [7.4, 13.6, 189], [2.8, 13.6, 189]], WHOLE, [0.05, 0.06, 0.055, 0.9]);

  // The red crooked tree right of the diamond, without many leaves.
  const red = [0.32, 0.12, 0.06];
  growTree(room.plants, random, {
    trunk: [[0.6, -0.1, 184.2, 0.24], [0.9, 0.7, 184.1, 0.2], [0.4, 1.5, 184, 0.17], [0.9, 2.3, 183.9, 0.14], [0.6, 3, 183.9, 0.1]],
    crowns: [{ from: 4, way: [-0.7, 0.7, 0.2], long: 1, thick: 0.07 }, { from: 4, way: [0.8, 0.6, 0.2], long: 1.1, thick: 0.07 }, { from: 3, way: [1, 0.35, -0.2], long: 1, thick: 0.06 }, { from: 2, way: [-1, 0.4, 0.3], long: 0.9, thick: 0.06 }],
    depth: 3, bunch: 1, leafLong: 0.16, tint: red,
  });
  const tufts = [];
  for (const [x, z, reach, count, high] of [[14, 197.2, 1.6, 150, 1.5], [10.4, 196.4, 1.4, 130, 1.4], [17, 195.2, 1, 90, 1.4], [0.4, 192.6, 1, 120, 1.2], [1, 186, 0.8, 80, 1.1], [-3, 183.4, 1.6, 130, 1], [-15.4, 178, 1.6, 130, 1.5], [-14.6, 198, 1.8, 150, 1.5], [6.6, 180, 0.9, 80, 1], [13.6, 179.4, 1.5, 110, 1.2], [6.4, 172, 0.7, 70, 1.1], [-7, 200.6, 1.8, 120, 1.4], [16.4, 169.6, 0.8, 60, 1]]) {
    tufts.push({ at: [x, LOW_WATER - 0.1, z], reach, count, high, wide: 0.05, tint: YELLOW_REED.map((part) => { return part * 0.8; }) });
  }
  growReeds(room.plants, random, tufts, { share: detail.reeds, parts: detail.blades });
  for (const [x, z, size] of [[-2.2, 184.6, 1.3], [7, 179, 0.9], [13.4, 182, 1.5], [-11, 185, 1.6], [-8, 197, 1.8], [12.6, 170.8, 1]]) {
    layBoulder(shapes, random, [x, -0.1, z], [size * 1.7, size * 0.34, size * 1.3], { kind: 2, tint: [0.8, 0.95, 0.7], grime: 0, metres: 2.3 }, 9);
  }
  layDeadwood(shapes, random, [[-4, 0.1, 194, 0.4, 2.8], [10, 0.1, 183.4, 2.2, 2.2]]);
  hangMoss(cards, random, { from: [-SIDE + 1.6, 9, 200], to: [-SIDE + 1.6, 9, 182], long: 2, share: 0.3, layers: 2, tint: [0.6, 0.72, 0.5] });
  shapes.block([0, -3, (YARD.from + YARD.to) / 2], [SIDE * 2 + 3, 1.6, long], dimmed(BLACK, 1.5));
}

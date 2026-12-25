// Explore: what hangs over the arena of Dominion. The great block in its two
// halves with the slit of light between them, the towers beside it, the ceiling
// of the pyramid, and the two high walls one comes in between.
import { BLOCK, UPPER } from "./upended-plan.js";
import { KINDS, chanceAt, rectangle } from "./upended-shape.js";

// The lines on the front were measured on a smaller block: this much larger.
const LINE_SCALE = 1.38;

// Half of the width of the block at this height.
function halfAt(y) {
  return BLOCK.half + (y - BLOCK.bottom) * BLOCK.spread;
}

function frontAt(y) {
  return BLOCK.front + (y - BLOCK.bottom) * BLOCK.lean;
}

// Turns a [west, east] of the east side into the same on side 1 or -1.
function onSide(side, near, far) {
  if (side > 0) {
    return [near, far];
  }
  return [-far, -near];
}

// A sunk field in the underside: frames that step up, one inside the other.
function addCoffer(builder, west, east, back, front, bottom, steps, wide, rise) {
  for (let index = 0; index < steps; index += 1) {
    const inset = index * wide;
    const low = bottom + index * rise;
    const top = low + rise + 0.4;
    const options = { bevel: 0, hasTop: false, hasUnderside: true, underShade: 0.85 - index * 0.16, footShade: 0.7, topShade: 0.35 };
    const last = index === steps - 1;
    builder.box(west + inset, east - inset, low, top, front - inset - wide, front - inset, KINDS.block, options);
    builder.box(west + inset, east - inset, low, top, back + inset, back + inset + wide, KINDS.block, options);
    builder.box(west + inset, west + inset + wide, low, top, back + inset, front - inset, KINDS.block, options);
    builder.box(east - inset - wide, east - inset, low, top, back + inset, front - inset, KINDS.block, options);
    if (last) {
      builder.face([[west, top, front], [east, top, front], [east, top, back], [west, top, back]], [0, -1, 0], KINDS.block, 0.2);
    }
  }
}

// The lid and the back of one half, which only show from far above or behind.
function closeHalf(builder, side) {
  const { bottom, top, gap, back } = BLOCK;
  builder.face([[side * gap, top, frontAt(top)], [side * halfAt(top), top, frontAt(top)], [side * halfAt(top), top, back], [side * gap, top, back]], [0, 1, 0], KINDS.plate, 0.7);
  builder.face([[side * gap, bottom + 3, back], [side * halfAt(bottom + 3), bottom + 3, back], [side * halfAt(top), top, back], [side * gap, top, back]], [0, 0, -1], KINDS.plate, 0.7);
}

// One half of the block, on side 1 or -1.
function addHalf(builder, side) {
  const { bottom, top, gap, back } = BLOCK;
  closeHalf(builder, side);
  const inner = gap + 4.4;
  const rows = [bottom + 3, 60, top];
  for (let row = 0; row < rows.length - 1; row += 1) {
    const low = rows[row];
    const high = rows[row + 1];
    // The front, painted with lines: u is the way out from the slit, v the height
    // over the underside, both in metres.
    const corners = [[inner, low], [halfAt(low), low], [halfAt(high), high], [inner, high]].map(([x, y]) => {
      return [side * x, y, frontAt(y), 1, (x - inner) / LINE_SCALE + 1, (y - bottom) / LINE_SCALE];
    });
    builder.quad(corners[0], corners[1], corners[2], corners[3], [0, 0, 1], KINDS.block);
    // The outer flank.
    builder.quad([side * halfAt(low), low, frontAt(low), 0.9, -1, 0], [side * halfAt(low), low, back, 0.8, -1, 0], [side * halfAt(high), high, back, 0.8, -1, 0], [side * halfAt(high), high, frontAt(high), 0.9, -1, 0], [side, 0, 0], KINDS.plate);
    // The strip beside the slit lies deeper, and the wall of the slit itself.
    const deep = 1.7;
    builder.quad([side * gap, low, frontAt(low) - deep, 0.8, -1, 0], [side * inner, low, frontAt(low) - deep, 0.4, -1, 0], [side * inner, high, frontAt(high) - deep, 0.4, -1, 0], [side * gap, high, frontAt(high) - deep, 0.8, -1, 0], [0, 0, 1], KINDS.plate);
    builder.quad([side * inner, low, frontAt(low) - deep, 0.4, -1, 0], [side * inner, low, frontAt(low), 0.9, -1, 0], [side * inner, high, frontAt(high), 0.9, -1, 0], [side * inner, high, frontAt(high) - deep, 0.4, -1, 0], [-side, 0, 0], KINDS.block);
    builder.quad([side * gap, low, frontAt(low) - deep, 1, -1, 0], [side * gap, low, -80, 1, -1, 0], [side * gap, high, -80, 1, -1, 0], [side * gap, high, frontAt(high) - deep, 1, -1, 0], [-side, 0, 0], KINDS.plate);
    builder.quad([side * gap, low, -80, 1, -1, 0], [side * 6.8, low, -80, 0.8, -1, 0], [side * 6.8, high, -80, 0.8, -1, 0], [side * gap, high, -80, 1, -1, 0], [0, 0, -1], KINDS.plate);
    builder.quad([side * 6.8, low, -80, 0.9, -1, 0], [side * 6.8, low, back, 0.9, -1, 0], [side * 6.8, high, back, 0.9, -1, 0], [side * 6.8, high, -80, 0.9, -1, 0], [-side, 0, 0], KINDS.plate);
    builder.quad([side * 6.8, low, back, 0.6, -1, 0], [side * halfAt(low), low, back, 0.6, -1, 0], [side * halfAt(high), high, back, 0.6, -1, 0], [side * 6.8, high, back, 0.6, -1, 0], [0, 0, -1], KINDS.plate);
  }
  // Housings that step in and out along the slit.
  const housings = [[27, 33, 0.2, 1.3], [33, 41, 0.9, 2.6], [41, 44.5, 0, 4.4], [47.5, 50, 0.2, 4.4], [50, 60, 1.1, 2.2], [60, 78, 0.4, 1.6], [82, 86, 0, 3.8], [92, 112, 0.6, 2]];
  for (const [low, high, from, to] of housings) {
    const [west, east] = onSide(side, gap + from, gap + to);
    builder.box(west, east, low, high, frontAt(low) - 2.4, frontAt(low) - 0.45, KINDS.plate, { bevel: 0.12, hasUnderside: true, footShade: 0.75 });
  }
  // The dark notch over the lower edge, and small lips along it.
  const [notchWest, notchEast] = onSide(side, inner + 1.4, halfAt(29) - 3.2);
  builder.box(notchWest, notchEast, bottom + 3, bottom + 4.7, frontAt(27) - 0.2, frontAt(27) + 0.35, KINDS.plate, { bevel: 0.1, hasUnderside: true, footShade: 0.3 });
  const [lipWest, lipEast] = onSide(side, inner + 5.2, halfAt(30) - 5.5);
  builder.box(lipWest, lipEast, bottom + 4.6, bottom + 6.1, frontAt(27) - 0.2, frontAt(27) + 0.22, KINDS.plate, { bevel: 0.1, footShade: 0.4 });
  // The underside, sloped off to the front and the flank.
  const [west, east] = onSide(side, gap, halfAt(bottom));
  const [upWest, upEast] = onSide(side, gap, halfAt(bottom + 3));
  const lower = rectangle(west, east, back, BLOCK.front - 2.2);
  const upper = rectangle(upWest, upEast, back, frontAt(bottom + 3));
  builder.solid(lower, upper, bottom, bottom + 3, KINDS.block, { hasTop: false, bevel: 0, footShade: 0.8, mark: -1 });
  // A touch inside the sloped sides: faces in the same place would flicker.
  const inside = 0.04;
  addCoffer(builder, west + inside, east - inside, back + inside, BLOCK.front - 2.2 - inside, bottom, 4, 1.7, 0.62);
  // Rails with short teeth, let into the underside.
  for (let index = 0; index < 19; index += 1) {
    const [toothWest, toothEast] = onSide(side, 7 + index * 0.95, 7.55 + index * 0.95);
    builder.box(toothWest, toothEast, bottom - 0.16, bottom + 0.1, BLOCK.front - 4.1, BLOCK.front - 3.5, KINDS.edge, { bevel: 0, hasUnderside: true, footShade: 1 });
  }
}

// The slabs of glowing rust-red stone that hang behind the slit, over the altar.
function addSlabs(builder) {
  const low = UPPER.height + 4.9;
  const edges = [-5.2, -1.9, 1.5, 5.2];
  for (let index = 0; index < 3; index += 1) {
    const drop = [0.5, 0.2, 0][index];
    builder.box(edges[index] + 0.06, edges[index + 1] - 0.06, low + drop, 130, -87.6, -85.2 + index * 0.12, KINDS.altar, { bevel: 0.1, hasUnderside: true, footShade: 0.9 });
    for (const x of [edges[index] + 0.32, edges[index + 1] - 0.32]) {
      builder.box(x - 0.11, x + 0.11, low + drop, 130, -85.3, -84.95 + index * 0.12, KINDS.altar, { bevel: 0.05, hasUnderside: true });
    }
  }
}

// Towers that hang beside the block, a step further back each.
function addTowers(builder, detail) {
  for (const side of [-1, 1]) {
    // [near, far, bottom, back, front, how much wider at the top]
    const towers = [[39, 48, 64, -96, -53, 20], [48, 58, 76, -108, -57, 16], [63, 94, 94, -124, -40, 22], [100, 160, 112, -170, -20, 30]];
    towers.forEach(([near, far, low, back, front, more], index) => {
      const [west, east] = onSide(side, near, far);
      const [upWest, upEast] = onSide(side, near + more * 0.7, far + more);
      builder.solid(rectangle(west, east, back, front), rectangle(upWest, upEast, back, front + 4), low, 160, KINDS.plate, { hasUnderside: true, bevel: 0, footShade: 0.9, underShade: 0.8 });
      const ribs = Math.round((east - west) / 1.8);
      for (let rib = 0; rib < ribs && index < 3; rib += 1) {
        const x = west + ((rib + 0.5) / ribs) * (east - west);
        const shift = side * more * 0.85;
        const deep = 0.7;
        builder.quad([x - 0.5, low + 1, front + deep, 0.9, -1, 0], [x + 0.5, low + 1, front + deep, 0.9, -1, 0], [x + shift + 0.5, 150, front + 4 + deep, 0.7, -1, 0], [x + shift - 0.5, 150, front + 4 + deep, 0.7, -1, 0], [0, 0, 1], KINDS.plate);
        builder.quad([x - side * 0.5, low + 1, front, 0.4, -1, 0], [x - side * 0.5, low + 1, front + deep, 0.9, -1, 0], [x + shift - side * 0.5, 150, front + 4 + deep, 0.7, -1, 0], [x + shift - side * 0.5, 150, front + 4, 0.4, -1, 0], [-side, 0, 0], KINDS.plate);
      }
      for (let piece = 0; piece < 5 * detail; piece += 1) {
        const wide = 1 + chanceAt(piece, index, 3) * 4;
        const x = west + wide + chanceAt(piece, index, 1) * (east - west - 2 * wide);
        const z = back + 4 + chanceAt(piece, index, 2) * (front - back - 8);
        builder.box(x - wide, x + wide, low - 0.4 - chanceAt(piece, index, 4) * 1.6, low + 0.2, z - wide * 1.6, z + wide * 1.6, KINDS.plate, { bevel: 0, hasTop: false, hasUnderside: true, footShade: 0.8, underShade: 0.9 });
      }
    });
  }
}

// The ceiling: long dark beams, one lower than the next, that run to the middle.
function addCeiling(builder, detail) {
  builder.face([[-420, 168, 330], [420, 168, 330], [420, 168, -460], [-420, 168, -460]], [0, -1, 0], KINDS.plate, 0.25);
  const count = 16 * detail;
  for (let index = 0; index < count; index += 1) {
    const x = (chanceAt(index, 11) - 0.5) * 560;
    const z = -400 + chanceAt(index, 12) * 660;
    const wide = 5 + chanceAt(index, 13) * 22;
    const long = 24 + chanceAt(index, 14) * 90;
    if (Math.abs(x) < 46 + wide && z + long > -110 && z - long < 330) {
      continue;
    }
    builder.box(x - wide, x + wide, 128 + chanceAt(index, 15) * 30, 169, z - long, z + long, KINDS.plate, { bevel: 0, hasUnderside: true, footShade: 0.6, underShade: 0.7 });
  }
}

// The walls of the way in: how far from the middle they stand at each height.
const WALL_LEVELS = [[-64, 27], [-6, 15.4], [6, 14.6], [22, 14], [26, 15.2], [64, 17.5], [168, 24]];

function wallAt(y) {
  let upper = 1;
  while (upper < WALL_LEVELS.length - 1 && WALL_LEVELS[upper][0] < y) {
    upper += 1;
  }
  const [low, near] = WALL_LEVELS[upper - 1];
  const [high, far] = WALL_LEVELS[upper];
  return near + ((far - near) * (y - low)) / (high - low);
}

// Raised plates, long ribs and upright fins all over both walls, but not on the
// band with the slots.
function addPlates(builder, count) {
  for (let index = 0; index < count; index += 1) {
    const side = 1 - 2 * (index % 2);
    const y = -40 + chanceAt(index, 121) * 150;
    if (y > 6 && y < 22) {
      continue;
    }
    const z = 134 + chanceAt(index, 122) * 188;
    let long = 1 + chanceAt(index, 123) * 7;
    let tall = 0.25 + chanceAt(index, 124) * 1.5;
    if (index % 7 === 0 && y > 22) {
      [long, tall] = [0.3 + tall * 0.3, 4 + long * 1.6];
    }
    const out = 0.12 + chanceAt(index, 125) ** 2 * 0.9;
    const near = Math.min(wallAt(y), wallAt(y + tall)) - out;
    const [west, east] = onSide(side, near, Math.max(wallAt(y), wallAt(y + tall)) + 1.2);
    builder.box(west, east, y, y + tall, z - long / 2, z + long / 2, KINDS.plate, { bevel: 0, hasUnderside: true, footShade: 0.9 });
  }
}

// The two walls of the way in, and the two arms that nearly meet between them.
function addWayIn(builder, detail) {
  addPlates(builder, 420 * detail);
  for (const side of [-1, 1]) {
    const levels = WALL_LEVELS;
    for (let index = 0; index < levels.length - 1; index += 1) {
      const [low, near] = levels[index];
      const [high, far] = levels[index + 1];
      builder.quad([side * near, low, 128, 0.7, 128, low], [side * near, low, 330, 0.7, 330, low], [side * far, high, 330, 0.9, 330, high], [side * far, high, 128, 0.9, 128, high], [-side, 0, 0], KINDS.wall);
      builder.quad([side * near, low, 128, 0.7, near, low], [side * (near + 90), low, 118, 0.6, near + 90, low], [side * (far + 90), high, 118, 0.6, far + 90, high], [side * far, high, 128, 0.8, far, high], [0, 0, -1], KINDS.plate);
      // Closed at the outside and at the back too, for whoever flies round it.
      builder.quad([side * (near + 90), low, 118, 0.6, 118, low], [side * (near + 90), low, 330, 0.6, 330, low], [side * (far + 90), high, 330, 0.8, 330, high], [side * (far + 90), high, 118, 0.8, 118, high], [side, 0, 0], KINDS.plate);
      builder.quad([side * near, low, 330, 0.7, near, low], [side * (near + 90), low, 330, 0.6, near + 90, low], [side * (far + 90), high, 330, 0.6, far + 90, high], [side * far, high, 330, 0.8, far, high], [0, 0, 1], KINDS.plate);
    }
    builder.face([[side * 24, 168, 128], [side * 24, 168, 330], [side * 114, 168, 330], [side * 114, 168, 118]], [0, 1, 0], KINDS.plate, 0.6);
    builder.face([[side * 27, -64, 128], [side * 27, -64, 330], [side * 117, -64, 330], [side * 117, -64, 118]], [0, -1, 0], KINDS.plate, 0.6);
    // Ledges that run along the wall.
    for (const [y, out, tall] of [[5.4, 0.7, 0.9], [23.4, 0.9, 1.6], [40, 0.6, 0.8], [66, 1.4, 2.4]]) {
      const near = 14.4 - out;
      const [west, east] = onSide(side, near, near + 6);
      builder.box(west, east, y, y + tall, 127.4, 330, KINDS.plate, { bevel: 0.15, hasUnderside: true, footShade: 0.7 });
    }
    // The arm: a thick wing, bent once, with a flat end.
    const arm = [[16.4, 187], [16.4, 163], [9, 166], [1.7, 166], [1.7, 172.6], [8.4, 173.6]].map(([x, z]) => {
      return [side * x, z];
    });
    const under = arm.map(([x, z], index) => {
      if (index > 1) {
        return [x, z + (index - 3.5) * 0.5];
      }
      return [x, z];
    });
    builder.solid(under, arm, 13.6, 17.4, KINDS.plate, { bevel: 0.2, topKind: KINDS.wall, hasUnderside: true, footShade: 0.6 });
  }
}

// `detail` is 1 for weak devices, 2 for most and 4 for strong ones.
export function buildBlock(builder, detail) {
  addHalf(builder, 1);
  addHalf(builder, -1);
  addSlabs(builder);
  addTowers(builder, detail);
  addCeiling(builder, detail);
  addWayIn(builder, detail);
}

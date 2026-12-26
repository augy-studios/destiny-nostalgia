// Explore: the pieces that the flooded rooms of Flooded Inspection are built
// from: their stones, pillars, walls, steps, gates and carved panels. Where they
// stand is in -flooded-plan.js, how they take light in -look.js.
import { BED, STEP_DEPTH, STEP_HEIGHT, noiseAt } from "./solve-the-riddle-flooded-plan.js";
import { createShapes, createSheets } from "./solve-the-riddle-shapes.js";

// How much of the reeds and studs each quality gets.
export const DETAILS = {
  high: { reeds: 1, blades: 4, studs: 1, bunch: 7, depth: 5, moss: 3, land: 1 },
  medium: { reeds: 0.55, blades: 3, studs: 0.7, bunch: 6, depth: 4, moss: 3, land: 0.75 },
  low: { reeds: 0.25, blades: 2, studs: 0.24, bunch: 5, depth: 4, moss: 2, land: 0.5 },
};

export const PALE = { kind: 0, tint: [1, 1, 0.98], grime: 0.55, metres: 4.4 };
export const DARK = { kind: 1, tint: [0.62, 0.66, 0.62], grime: 0.5, metres: 5.5 };
export const BLACK = { kind: 1, tint: [0.2, 0.21, 0.2], grime: 0.4, metres: 5.5 };
export const RUSTY = { kind: 1, tint: [0.75, 0.42, 0.27], grime: 0.7, metres: 5.5 };
export const MOSS = { kind: 2, tint: [1, 1, 1], grime: 0, metres: 2.3 };
export const MUD = { kind: 2, tint: [0.35, 0.38, 0.3], grime: 0, metres: 3 };
// The dark green-black foot of a pillar.
const FOOT = { kind: 1, tint: [0.42, 0.66, 0.62], grime: 0.5, metres: 3 };
export const YELLOW_REED = [0.36, 0.36, 0.165];
export const GREEN_REED = [0.2, 0.26, 0.075];
// Bright through its own light, so that it stands out in the dim rooms.
export const LAMP_WHITE = { kind: 4, tint: [0.9, 0.95, 1], glow: 9, grime: 0 };

export const NORTH = [0, 0, -1];
export const SOUTH = [0, 0, 1];
export const EAST = [1, 0, 0];
export const WEST = [-1, 0, 0];
export const UP = [0, 1, 0];
export const WHOLE = [[0, 0], [1, 0], [1, 1], [0, 1]];

// Everything one room is collected in.
export function openRoom(THREE, random, detail) {
  return { shapes: createShapes(THREE, random), plants: createShapes(THREE, random), cards: createSheets(THREE), lights: createSheets(THREE), random, detail };
}

// The same look, darker or brighter by `share`.
export function dimmed(look, share) {
  return { ...look, tint: look.tint.map((part) => { return part * share; }) };
}

/* Pillars */

// One heavy square pillar: a dark foot, a pale shaft with a groove up each side,
// and a head that widens in a hollow curve. `y` holds its heights.
export function raisePillar(room, x, z, y, half, { archHigh = 1.3, dirt = 1, hasBoots = true, shade = 1 } = {}) {
  const { shapes, random } = room;
  const { foot, shaft, neck, head, top } = y;
  const pale = dimmed(PALE, (0.86 + random() * 0.26) * shade);
  pale.grime = (0.1 + random() * 0.3) * dirt;
  shapes.squareTower([x, 0, z], [[half + 0.12, half + 0.12, foot], [half + 0.12, half + 0.12, shaft]], FOOT, { cut: 0.06 });
  // Upright ribs round the dark foot, up to the straight edge of the shaft.
  const ribs = 9;
  for (let side = 0; side < 4; side += 1) {
    const turn = (side * Math.PI) / 2;
    for (let rib = 0; rib < ribs; rib += 1) {
      const along = -half + 0.06 + (rib / (ribs - 1)) * (half * 2 - 0.12);
      const off = half + 0.13;
      shapes.box([x + Math.cos(turn) * along + Math.sin(turn) * off, foot, z - Math.sin(turn) * along + Math.cos(turn) * off], [0.17, shaft - foot, 0.13], dimmed(FOOT, 0.8 + random() * 0.55), turn);
    }
  }
  // Pale worn stones like boots at its corners.
  if (hasBoots) {
    for (const [sideX, sideZ] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      shapes.block([x + sideX * (half + 0.02), foot, z + sideZ * (half + 0.12)], [0.72, 1.3 + random() * 0.4, 0.62], { ...PALE, tint: [0.42, 0.47, 0.42], grime: 0.8 }, { top: [0.72, 0.7], cut: 0.08 });
    }
  }
  const skirt = Math.min(1.2, (neck - shaft) * 0.24);
  shapes.squareTower([x, 0, z], [[half + 0.24, half + 0.24, shaft], [half + 0.24, half + 0.24, shaft + 0.16], [half + 0.15, half + 0.15, shaft + 0.3], [half + 0.05, half + 0.05, shaft + skirt], [half, half, shaft + skirt + 0.06]], pale, { cut: 0.05, hasFoot: true });
  const low = shaft + skirt + 0.06;
  const high = neck - low;
  const wide = half * 2;
  const faces = [
    { from: [x - half, low, z + half], along: EAST, out: SOUTH }, { from: [x + half, low, z + half], along: NORTH, out: EAST },
    { from: [x + half, low, z - half], along: WEST, out: NORTH }, { from: [x - half, low, z - half], along: SOUTH, out: WEST },
  ];
  for (const { from, along, out } of faces) {
    const groove = { left: wide * 0.56, right: wide * 0.56 + 0.26, low: 0.12, high: high * 0.9 };
    shapes.groovedFace({ from, along, up: UP, out }, wide, high, groove, pale);
    // Short black slots lie across the groove, in pairs.
    for (const share of [0.38, 0.55]) {
      for (const [start, end] of [[groove.left - 0.42, groove.left - 0.02], [groove.right + 0.02, groove.right + 0.36]]) {
        const spot = (across, rise) => { return [from[0] + along[0] * across + out[0] * 0.012, from[1] + rise, from[2] + along[2] * across + out[2] * 0.012]; };
        const rise = high * share;
        shapes.quad([spot(start, rise), spot(end, rise), spot(end, rise + 0.075), spot(start, rise + 0.075)], { kind: 1, tint: [0.05, 0.05, 0.05], grime: 1, metres: 4 });
      }
    }
  }
  const drum = head - neck;
  shapes.squareTower([x, 0, z], [
    [half, half, neck], [half + 0.2, half + 0.2, neck + 0.05], [half + 0.2, half + 0.2, neck + 0.24], [half + 0.03, half + 0.03, neck + 0.36], [half + 0.03, half + 0.03, neck + drum * 0.52], [half + 0.1, half + 0.1, neck + drum * 0.72], [half + 0.24, half + 0.24, neck + drum * 0.88],
    [half + 0.46, half + 0.46, head], [half + 0.46, half + 0.46, top],
  ], pale, { cut: 0.05 });
  // Arched panels stand out from the head, three on each side.
  for (const { from, along, out } of faces) {
    for (let arch = 0; arch < 3; arch += 1) {
      const middle = wide * (0.18 + arch * 0.32);
      const radius = wide * 0.125;
      const base = neck + 0.38;
      const straight = Math.max(archHigh - radius, 0.2);
      const outline = [[-radius, 0], [radius, 0], [radius, straight], [radius * 0.72, straight + radius * 0.72], [0, straight + radius], [-radius * 0.72, straight + radius * 0.72], [-radius, straight]];
      const place = ([across, rise], off) => {
        return [from[0] + along[0] * (middle + across) + out[0] * off, base + rise, from[2] + along[2] * (middle + across) + out[2] * off];
      };
      const front = outline.map((point) => { return place(point, 0.13); });
      shapes.quad([front[0], front[1], front[2], front[6]], pale);
      shapes.quad([front[6], front[2], front[3], front[5]], pale);
      shapes.quad([front[5], front[3], front[4], front[4]], pale);
      outline.forEach((point, index) => {
        const next = outline[(index + 1) % outline.length];
        shapes.quad([place(point, 0), place(next, 0), place(next, 0.13), place(point, 0.13)], dimmed(pale, 0.6));
      });
    }
  }
}

/* Walls */

// A wall of dark slabs leaning inwards. `from` and `to` are its feet as [x, z],
// with the room on its left; `lean` is how far its top comes in.
export function raiseWall(room, from, to, { foot = BED, top = 16, lean = 1.6, look = DARK, slabs = 5, studs = 60 }) {
  const { shapes, random, detail } = room;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = [(to[0] - from[0]) / long, 0, (to[1] - from[1]) / long];
  const out = [-along[2], 0, along[0]];
  const high = top - foot;
  const slant = Math.hypot(high, lean);
  const up = [(out[0] * lean) / slant, high / slant, (out[2] * lean) / slant];
  const off = [out[0], -lean / slant, out[2]];
  const place = (across, rise, away) => {
    return [from[0] + along[0] * across + up[0] * rise + out[0] * away, foot + up[1] * rise, from[1] + along[2] * across + up[2] * rise + out[2] * away];
  };
  shapes.quad([place(0, 0, 0), place(long, 0, 0), place(long, slant, 0), place(0, slant, 0)], look);
  // Slabs of several depths, each with a row of cuts, up to an uneven height.
  let across = 0;
  while (across < long - 0.5) {
    const wide = Math.min(long - across, (long / slabs) * (0.45 + random() * 1.1));
    let rise = 0;
    while (rise < slant - 0.6) {
      const tall = Math.min(slant - rise, 1.2 + random() * 6.5);
      const away = random() ** 1.5 * 0.55;
      const shaded = dimmed(look, 0.72 + random() * 0.6);
      const gap = 0.05 + random() * 0.06;
      const corners = [place(across + gap, rise + gap, away), place(across + wide - gap, rise + gap, away), place(across + wide - gap, rise + tall - gap, away), place(across + gap, rise + tall - gap, away)];
      const behind = [place(across + gap, rise + gap, 0), place(across + wide - gap, rise + gap, 0), place(across + wide - gap, rise + tall - gap, 0), place(across + gap, rise + tall - gap, 0)];
      shapes.quad(corners, shaded);
      for (let side = 0; side < 4; side += 1) {
        const next = (side + 1) % 4;
        shapes.quad([behind[side], behind[next], corners[next], corners[side]], shaded);
      }
      rise += tall;
    }
    across += wide;
  }
  shapes.studs({ from: place(0, 1, 0.32), along, up, out: off }, long, slant - 1.5, Math.round(studs * detail.studs), dimmed(look, 1.15), { depth: 0.2, most: 3.4 });
}

// A plinth of long low blocks along the foot of a wall.
export function layKerb(room, from, to, { y, high, deep, look }) {
  const { shapes, random } = room;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const turn = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
  let along = 0;
  while (along < long) {
    const wide = Math.min(long - along, 1.6 + random() * 3.4);
    const share = (along + wide / 2) / long;
    shapes.block([from[0] + (to[0] - from[0]) * share, y, from[1] + (to[1] - from[1]) * share], [wide - 0.05, high * (0.88 + random() * 0.18), deep * (0.9 + random() * 0.2)], dimmed(look, 0.8 + random() * 0.45), { turn: turn + (random() - 0.5) * 0.012 });
    along += wide;
  }
}

// Broad steps going up to the north. Each is laid in pieces, some of them worn.
export function layStepsUp(room, { left, right, start, foot, count, look, riser = STEP_HEIGHT, tread = STEP_DEPTH }) {
  const { shapes, random } = room;
  for (let step = 0; step < count; step += 1) {
    let x = left;
    while (x < right - 0.01) {
      const wide = Math.min(right - x, 2.4 + random() * 3.6);
      const deep = tread * (count - step) + 0.3;
      const shade = 0.82 + random() * 0.36;
      const middle = start - step * tread - deep / 2;
      const high = foot + (step + 1) * riser - random() * 0.03;
      shapes.block([x + wide / 2, foot - 1.2, middle - 0.05], [wide - 0.03, high - foot + 1.1, deep], dimmed(look, shade * 0.36), { cut: 0.02 });
      shapes.block([x + wide / 2, high - 0.11, middle], [wide - 0.03, 0.11, deep], dimmed(look, shade), { cut: 0.05, turn: (random() - 0.5) * 0.004 });
      x += wide;
    }
  }
}

// A pair of leaning, studded slabs with a dark way between them, and purple
// light at their feet: the gates of the pyramid.
export function raiseGate(room, { x, z, foot, high, gap, wide, lean, isLit, facing = 1 }) {
  const { shapes, lights, random } = room;
  // `facing` is 1 for a gate that looks south and -1 for one that looks north.
  const out = [0, 0, facing];
  for (const side of [-1, 1]) {
    const inner = x + side * gap;
    const outer = x + side * (gap + wide);
    const edge = outer - side * lean;
    const front = z + 1.2 * facing;
    const look = { kind: 3, tint: [0.62, 0.64, 0.66], grime: 0.35, metres: 3.2 };
    shapes.quad([[inner, foot, front], [outer, foot, front], [edge, foot + high, front - 0.5 * facing], [inner, foot + high, front - 0.5 * facing]], look);
    shapes.quad([[outer, foot, front], [outer, foot, z - facing], [edge, foot + high, z - facing], [edge, foot + high, front - 0.5 * facing]], look);
    shapes.quad([[inner, foot, front], [inner, foot, z - 1.4 * facing], [inner, foot + high, z - 1.4 * facing], [inner, foot + high, front - 0.5 * facing]], dimmed(DARK, 0.8));
    shapes.quad([[inner, foot + high, front - 0.5 * facing], [edge, foot + high, front - 0.5 * facing], [edge, foot + high, z - facing], [inner, foot + high, z - facing]], look);
    // Rows of studs like small pyramids, and plates over them.
    const columns = 9;
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const across = inner + side * (0.12 + ((column + 0.5) / columns) * (wide - 0.35 - row * 0.03));
        shapes.squareTower([across, foot + 0.75 + row * 0.42, front - (0.02 + row * 0.017) * facing], [[0.16, 0.02, 0], [0.16, 0.12, 0.2], [0.16, 0.02, 0.38]], dimmed(look, 0.8 + random() * 0.7), { cut: 0.01 });
      }
    }
    shapes.studs({ from: [Math.min(inner, edge), foot + 2.6, front - 0.16 * facing], along: EAST, up: UP, out }, Math.abs(edge - inner), high - 3, Math.round(70 * room.detail.studs), look, { least: 0.3, most: 1.1, depth: 0.12 });
    if (isLit) {
      lights.add([[inner, foot + 0.05, front + 0.16 * facing], [outer, foot + 0.05, front + 0.16 * facing], [edge, foot + high * 0.75, front - 0.2 * facing], [inner, foot + high * 0.75, front - 0.2 * facing]], WHOLE, [0.26, 0.25, 0.42, 0.55]);
      shapes.block([(inner + outer) / 2, foot, front + 0.12 * facing], [wide * 0.86, 0.05, 0.09], { ...LAMP_WHITE, glow: 4.5 });
    }
  }
  shapes.block([x, foot + high - 2.2, z - 0.3 * facing], [gap * 2 + 0.3, 2.2, 1.7], dimmed(DARK, 0.7));
}

/* Small things */

// A way of its own length 1.
export function straight3(x, y, z) {
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}

// A blind arch standing out from a block, with a keyhole groove in it.
export function archPanel(shapes, [x, y, z], half, high) {
  const look = { ...PALE, tint: [0.8, 0.86, 0.8], grime: 0.16 };
  const straightHigh = high - half;
  const outline = [[-half, 0], [half, 0], [half, straightHigh]];
  for (let part = 1; part < 8; part += 1) {
    const angle = (part / 8) * Math.PI;
    outline.push([Math.cos(angle) * half, straightHigh + Math.sin(angle) * half]);
  }
  outline.push([-half, straightHigh]);
  for (const [share, off, tint] of [[1, 0.1, 1], [0.84, 0.17, 1.15]]) {
    const front = outline.map(([across, rise]) => { return [x + across * share, y + rise * share, z + off]; });
    for (let part = 1; part < front.length - 1; part += 1) {
      shapes.quad([front[0], front[part], front[part + 1], front[part + 1]], dimmed(look, tint));
    }
    front.forEach((place, index) => {
      const next = front[(index + 1) % front.length];
      shapes.quad([[place[0], place[1], z], [next[0], next[1], z], next, place], dimmed(look, 0.55));
    });
  }
  shapes.block([x, y, z + 0.17], [0.12, high * 0.52, 0.02], { kind: 1, tint: [0.12, 0.13, 0.12], grime: 1, metres: 4 });
}


/* Carved panels */

// A frame of raised bars round a field, and right-angled lines in it that run
// into each other like a maze. `wall` is { from, along, up, out }: its lower
// left corner, two ways on it and the way off it. `cell` is how far apart the
// lines are. The lines catch the light: `line` is their look.
export function carveMaze({ shapes, random }, wall, long, high, { cell = 0.34, bar = 0.055, depth = 0.05, look = BLACK, line, share = 1 }) {
  const spot = (across, rise, off) => {
    return [0, 1, 2].map((axis) => { return wall.from[axis] + wall.along[axis] * across + wall.up[axis] * rise + wall.out[axis] * off; });
  };
  function strip(left, low, right, top, off, wanted) {
    shapes.quad([spot(left, low, off), spot(right, low, off), spot(right, top, off), spot(left, top, off)], wanted);
  }
  if (look !== null) {
    strip(0, 0, long, high, 0.005, look);
  }
  // The frame, twice.
  for (const [inset, wide] of [[0, bar * 1.8], [cell * 0.55, bar]]) {
    const right = long - inset;
    const top = high - inset;
    strip(inset, inset, right, inset + wide, depth, line);
    strip(inset, top - wide, right, top, depth, line);
    strip(inset, inset, inset + wide, top, depth, line);
    strip(right - wide, inset, right, top, depth, line);
  }
  // Each line sets out from a crossing of the grid and turns now and then.
  const columns = Math.floor((long - cell * 1.8) / cell);
  const rows = Math.floor((high - cell * 1.8) / cell);
  const isTaken = new Set();
  const middleX = (long - columns * cell) / 2;
  const middleY = (high - rows * cell) / 2;
  const count = Math.round(columns * rows * 0.16 * share);
  for (let number = 0; number < count; number += 1) {
    let column = Math.floor(random() * (columns + 1));
    let row = Math.floor(random() * (rows + 1));
    let isAcross = random() < 0.55;
    let way = Math.sign(random() - 0.5);
    for (let leg = 0; leg < 4; leg += 1) {
      const startColumn = column;
      const startRow = row;
      const most = 1 + Math.floor(random() * 5);
      for (let step = 0; step < most; step += 1) {
        const nextColumn = column + Number(isAcross) * way;
        const nextRow = row + Number(!isAcross) * way;
        const key = nextColumn * 1000 + nextRow;
        if (nextColumn < 0 || nextRow < 0 || nextColumn > columns || nextRow > rows || isTaken.has(key)) {
          break;
        }
        isTaken.add(key);
        column = nextColumn;
        row = nextRow;
      }
      if (column === startColumn && row === startRow) {
        break;
      }
      const left = middleX + Math.min(column, startColumn) * cell - bar / 2;
      const low = middleY + Math.min(row, startRow) * cell - bar / 2;
      strip(left, low, middleX + Math.max(column, startColumn) * cell + bar / 2, middleY + Math.max(row, startRow) * cell + bar / 2, depth * (0.75 + leg * 0.08), dimmed(line, 0.7 + random() * 0.6));
      isAcross = !isAcross;
      way = Math.sign(random() - 0.5);
    }
  }
}

// A panel sunk into a thick metal frame with cut corners, as in the purple
// rooms: two rings of bars, one before the other, and a dark field.
export function framePanel({ shapes, random, detail }, wall, long, high, { look, field, thick = 0.34, hasLines = true }) {
  const spot = (across, rise, off) => {
    return [0, 1, 2].map((axis) => { return wall.from[axis] + wall.along[axis] * across + wall.up[axis] * rise + wall.out[axis] * off; });
  };
  function ring(inset, cut) {
    return [[inset + cut, inset], [long - inset - cut, inset], [long - inset, inset + cut], [long - inset, high - inset - cut], [long - inset - cut, high - inset], [inset + cut, high - inset], [inset, high - inset - cut], [inset, inset + cut]];
  }
  // Each ring is [inset, cut off the corner, off the wall], from the outside in.
  const rings = [[0, thick, 0], [0.04, thick, thick * 0.8], [thick * 0.5, thick, thick], [thick * 0.62, thick, thick * 0.5], [thick * 1.15, thick * 1.1, thick * 0.62], [thick * 1.3, thick * 1.1, 0.03]];
  for (let step = 1; step < rings.length; step += 1) {
    const [beforeInset, beforeCut, beforeOff] = rings[step - 1];
    const [inset, cut, off] = rings[step];
    const outer = ring(beforeInset, beforeCut);
    const inner = ring(inset, cut);
    const shaded = dimmed(look, [0.55, 1.15, 0.6, 1, 0.5][step - 1]);
    outer.forEach((point, side) => {
      const next = (side + 1) % 8;
      shapes.quad([spot(...point, beforeOff), spot(...outer[next], beforeOff), spot(...inner[next], off), spot(...inner[side], off)], shaded);
    });
  }
  const inner = ring(thick * 1.3, thick * 1.1).map((point) => { return spot(...point, 0.03); });
  shapes.quad([inner[7], inner[0], inner[1], inner[2]], field);
  shapes.quad([inner[7], inner[2], inner[3], inner[6]], field);
  shapes.quad([inner[6], inner[3], inner[4], inner[5]], field);
  if (hasLines) {
    const inset = thick * 2.6;
    carveMaze({ shapes, random }, { ...wall, from: spot(inset, inset, 0.04) }, long - inset * 2, high - inset * 2, { cell: 0.3, bar: 0.05, depth: 0.03, look: null, line: dimmed(look, 0.75), share: 0.5 * Math.max(detail.studs, 0.4) });
  }
}

/* Rough things */

// A lump of rock, `size` across, high and along; its foot is under `at`.
export function layBoulder(shapes, random, at, size, look, parts = 7) {
  const seed = random() * 90;
  shapes.sheet(parts, 4, (u, v) => {
    const angle = u * Math.PI * 2;
    const up = Math.min(Math.max(v, 0), 1) * Math.PI * 0.5;
    const rough = 0.7 + 0.6 * noiseAt(Math.cos(angle) * 1.6 + seed, Math.sin(angle) * 1.6 + v * 2.4);
    return [at[0] - Math.cos(angle) * Math.cos(up) * size[0] * 0.5 * rough, at[1] + Math.sin(up) * size[1] * rough, at[2] + Math.sin(angle) * Math.cos(up) * size[2] * 0.5 * rough];
  }, look);
}

// A pale tooth of dripping stone: `high` above 0 stands, below 0 hangs.
export function growTooth(shapes, random, [x, y, z], high, thick, look) {
  const line = [];
  for (let part = 0; part <= 5; part += 1) {
    const share = part / 5;
    line.push([x + (random() - 0.5) * 0.12 * (1 - share), y + high * share, z + (random() - 0.5) * 0.12 * (1 - share), Math.max(thick * (1 - share) ** 0.75 * (0.8 + random() * 0.4), 0.012)]);
  }
  shapes.limb(line, 7, look);
}

// A long hollow with a rough roof: `line` is its way, each a { x, z, half,
// high, y }. The ground is laid by the caller.
export function hollow(shapes, line, look, { columns = 12, rows = 14, rough = 0.5, seed = 0 } = {}) {
  shapes.sheet(columns, rows, (u, v) => {
    const at = Math.min(Math.max(v, 0), 1) * (line.length - 1);
    const before = line[Math.min(Math.floor(at), line.length - 2)];
    const after = line[Math.min(Math.floor(at), line.length - 2) + 1];
    const share = at - line.indexOf(before);
    const between = (name) => { return before[name] + (after[name] - before[name]) * share; };
    const long = Math.max(Math.hypot(after.x - before.x, after.z - before.z), 0.001);
    const side = [-(after.z - before.z) / long, (after.x - before.x) / long];
    const angle = Math.PI * u;
    const bump = 1 + (noiseAt(u * 5 + seed, at * 2.1) - 0.5) * rough + (noiseAt(u * 13 + seed, at * 6) - 0.5) * rough * 0.4;
    // Rather square than round.
    const across = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.6 * between("half") * bump;
    const rise = Math.max(Math.sin(angle), 0) ** 0.55 * between("high") * bump;
    return [between("x") + side[0] * across, between("y") - 0.5 + rise, between("z") + side[1] * across];
  }, look);
}

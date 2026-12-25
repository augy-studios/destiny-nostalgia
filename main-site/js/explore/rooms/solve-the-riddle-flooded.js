// Explore: the flooded rooms in front of the great hall, after screenshots:
// the hall of pillars under a slit of light, the grove with its crooked tree,
// and the court with its gold panels. Where each stands is in -flooded-plan.js,
// how they take light in -look.js, what grows in them in -plants.js.
//
// No picture shows the walls behind you, the far sides of the court and the
// grove, or how the rooms join: those go on like what stands beside them.
import {
  BED, COURT, GATE, GROVE, GROVE_FLOOR, HALL, HIGH_WATER, LANDING, LOW_WATER, PATH, PILLAR_HALF, PILLAR_ROWS, PASSAGE, PILLAR_SIDE, SIDE, STEP_DEPTH, STEP_HEIGHT, mossAt, noiseAt, passageAt,
} from "./solve-the-riddle-flooded-plan.js";
import { createRoomMaterials } from "./solve-the-riddle-look.js";
import { growReeds, growTree, hangMoss, layDeadwood, raiseStumps } from "./solve-the-riddle-plants.js";
import { createShapes, createSheets } from "./solve-the-riddle-shapes.js";

// How much of the reeds and studs each quality gets.
const DETAILS = {
  high: { reeds: 1, blades: 4, studs: 1, bunch: 7, depth: 5, moss: 3, land: 1 },
  medium: { reeds: 0.55, blades: 3, studs: 0.7, bunch: 6, depth: 4, moss: 3, land: 0.75 },
  low: { reeds: 0.25, blades: 2, studs: 0.24, bunch: 5, depth: 4, moss: 2, land: 0.5 },
};

const PALE = { kind: 0, tint: [1, 1, 0.98], grime: 0.55, metres: 4.4 };
const DARK = { kind: 1, tint: [0.62, 0.66, 0.62], grime: 0.5, metres: 5.5 };
const BLACK = { kind: 1, tint: [0.2, 0.21, 0.2], grime: 0.4, metres: 5.5 };
const RUSTY = { kind: 1, tint: [0.75, 0.42, 0.27], grime: 0.7, metres: 5.5 };
const MOSS = { kind: 2, tint: [1, 1, 1], grime: 0, metres: 2.3 };
const MUD = { kind: 2, tint: [0.35, 0.38, 0.3], grime: 0, metres: 3 };
const YELLOW_REED = [0.42, 0.4, 0.13];
const GREEN_REED = [0.2, 0.26, 0.075];
// Bright through its own light, so that it stands out in the dim rooms.
const LAMP_WHITE = { kind: 4, tint: [0.9, 0.95, 1], glow: 9, grime: 0 };

// What the hall and the grove both see between them: a beam that falls through
// the open roof, white at its top and thin at eye level, and wider mist round it.
const GROVE_BEAM = { middle: [-1.7, 20, 77], half: [2.6, 18, 6], lean: [0, 0], colour: [0.031, 0.0335, 0.028] };
const GROVE_MIST = { middle: [0, 14, 76], half: [9, 16, 8], lean: [0, 0], colour: [0.0112, 0.0128, 0.0102] };

const LIGHTS = {
  hall: {
    sky: [0.2, 0.255, 0.205], ground: [0.055, 0.082, 0.062], fog: [0.0155, 0.0245, 0.0185], density: 0.02, water: LOW_WATER, moss: 0,
    slit: { top: HALL.top, half: HALL.slit, foot: HALL.slabFoot, strength: 0.62, ends: [HALL.from - 6, HALL.to + 4], colour: [1, 1.05, 0.93] },
    lamps: [[0, 11, 80, 15, 0.62, 0.68, 0.56], [-16.5, 4, 134, 9, 0.34, 0.36, 0.6]],
    shafts: [
      { middle: [0, 9, 96], half: [2.4, 12, 30], lean: [0, 0], colour: [0.0022, 0.0026, 0.0021] },
      GROVE_BEAM,
      GROVE_MIST,
      { middle: [0, 0.2, 88.2], half: [8, 1.3, 3], lean: [0, 0], colour: [0.009, 0.0098, 0.0086] },
    ],
  },
  grove: {
    sky: [0.24, 0.29, 0.245], ground: [0.085, 0.11, 0.088], fog: [0.026, 0.036, 0.03], density: 0.021, water: HIGH_WATER, moss: 0.08,
    lamps: [[-9, 13, 78, 22, 0.95, 1.12, 0.84], [2, 8, 81, 15, 1.35, 1.45, 1.05], [15, 5, 55, 13, 0.7, 0.74, 1.15], [-15, 4, 61.6, 8, 0.6, 0.62, 1], [4.2, 4.5, 50, 9, 0.7, 0.72, 1.25]],
    shafts: [
      { middle: [-14, 9, 66], half: [2.8, 13, 6.5], lean: [-0.24, 0.1], colour: [0.0062, 0.0082, 0.0061] },
      { middle: [14.4, 4, 56], half: [7, 8, 10], lean: [0, 0], colour: [0.0088, 0.0092, 0.0135] },
      GROVE_BEAM,
      GROVE_MIST,
    ],
  },
  court: {
    sky: [0.37, 0.43, 0.35], ground: [0.16, 0.19, 0.15], fog: [0.031, 0.0385, 0.03], density: 0.018, water: LOW_WATER, moss: -0.17,
    lamps: [[-5.4, 12, 146, 19, 3.1, 2.8, 1.95], [-16.4, 2.2, 145.7, 5.5, 2, 1.3, 0.55], [-16.4, 2.2, 151, 5.5, 2, 1.3, 0.55], [-5, 5.4, 152, 9, 0.8, 0.5, 0.25], [-16.5, 5, 137, 8, 0.75, 0.75, 1.2]],
    shafts: [
      { middle: [-3.7, 8.5, 143.8], half: [3.6, 9, 3.6], lean: [0, 0], colour: [0.008, 0.0072, 0.0048] },
      { middle: [-16.5, 4, 138], half: [3, 4, 4], lean: [0, 0], colour: [0.008, 0.008, 0.013] },
    ],
  },
};

// The hanging block of the grove: how low it comes, and its outline from the
// left at the back round the front to the right, [x, z].
const MASS = { low: 8.9, outline: [[-13.4, 47], [-13.4, 60.4], [-5.4, 68], [10.3, 68], [17.2, 61.4], [17.2, 47]] };

const NORTH = [0, 0, -1];
const SOUTH = [0, 0, 1];
const EAST = [1, 0, 0];
const WEST = [-1, 0, 0];
const UP = [0, 1, 0];
const WHOLE = [[0, 0], [1, 0], [1, 1], [0, 1]];

// Everything one room is collected in.
function openRoom(THREE, random, detail) {
  return { shapes: createShapes(THREE, random), plants: createShapes(THREE, random), cards: createSheets(THREE), lights: createSheets(THREE), random, detail };
}

function dimmed(look, share) {
  return { ...look, tint: look.tint.map((part) => { return part * share; }) };
}

/* Pillars */

// One heavy square pillar: a dark foot, a pale shaft with a groove up each side,
// and a head that widens in a hollow curve. `y` holds its heights.
function raisePillar(room, x, z, y, half, { archHigh = 1.3, dirt = 1 } = {}) {
  const { shapes, random } = room;
  const { foot, shaft, neck, head, top } = y;
  const pale = dimmed(PALE, 0.86 + random() * 0.26);
  pale.grime = (0.35 + random() * 0.55) * dirt;
  shapes.squareTower([x, 0, z], [[half + 0.2, half + 0.2, foot], [half + 0.17, half + 0.17, shaft]], { kind: 3, tint: [0.2, 0.24, 0.17], grime: 0.9, metres: 3 }, { cut: 0.06 });
  // Upright ribs round the dark foot.
  for (let side = 0; side < 4; side += 1) {
    const turn = (side * Math.PI) / 2;
    for (let rib = 0; rib < 7; rib += 1) {
      const along = -half + 0.12 + (rib / 6) * (half * 2 - 0.24) + (random() - 0.5) * 0.1;
      const place = [x + Math.cos(turn) * along + Math.sin(turn) * (half + 0.2), foot, z - Math.sin(turn) * along + Math.cos(turn) * (half + 0.2)];
      shapes.block(place, [0.14 + random() * 0.16, (shaft - foot) * (0.86 + random() * 0.13), 0.12], dimmed(BLACK, 1.3), { turn });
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
function raiseWall(room, from, to, { foot = BED, top = 16, lean = 1.6, look = DARK, slabs = 5, studs = 60 }) {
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
function layKerb(room, from, to, { y, high, deep, look }) {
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
function layStepsUp(room, { left, right, start, foot, count, look }) {
  const { shapes, random } = room;
  for (let step = 0; step < count; step += 1) {
    let x = left;
    while (x < right - 0.01) {
      const wide = Math.min(right - x, 2.4 + random() * 3.6);
      const deep = STEP_DEPTH * (count - step) + 0.3;
      const shade = 0.82 + random() * 0.36;
      const middle = start - step * STEP_DEPTH - deep / 2;
      const high = foot + (step + 1) * STEP_HEIGHT - random() * 0.03;
      shapes.block([x + wide / 2, foot - 1.2, middle - 0.05], [wide - 0.03, high - foot + 1.1, deep], dimmed(look, shade * 0.36), { cut: 0.02 });
      shapes.block([x + wide / 2, high - 0.11, middle], [wide - 0.03, 0.11, deep], dimmed(look, shade), { cut: 0.05, turn: (random() - 0.5) * 0.004 });
      x += wide;
    }
  }
}

// A pair of leaning, studded slabs with a dark way between them, and purple
// light at their feet: the gates of the pyramid.
function raiseGate(room, { x, z, foot, high, gap, wide, lean, isLit, facing = 1 }) {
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

/* The hall of pillars */

function buildHall(room) {
  const { shapes, cards, lights, random, detail } = room;
  const middle = (HALL.from + HALL.to) / 2;
  const long = HALL.to - HALL.from;
  shapes.sheet(20, 26, (u, v) => {
    const x = (u - 0.5) * SIDE * 2;
    const z = HALL.to + 1 - v * (long + 2);
    return [x, BED + 0.1 + noiseAt(x * 0.5, z * 0.5) * 0.35, z];
  }, MUD);
  for (const z of PILLAR_ROWS) {
    for (const side of [-1, 1]) {
      raisePillar(room, side * PILLAR_SIDE, z, { foot: BED, shaft: 1.95, neck: 7, head: 8.6, top: 8.9 }, PILLAR_HALF);
      // Old offering stones and lumps of moss stand round their feet.
      shapes.block([side * (PILLAR_SIDE - 1.8) + (random() - 0.5) * 0.3, BED, z + 1.9], [0.5, 1.35 + random() * 0.35, 0.42], dimmed(PALE, 0.6), { turn: random(), top: [0.8, 0.8] });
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
      shapes.block([side * 2.82, 9.12, z], [0.2, 0.32, 0.26], dimmed(RUSTY, 0.45 + random() * 0.5));
    }
    const out = [-side, 0, 0];
    shapes.studs({ from: [side * HALL.slit, HALL.slabFoot + 0.1, HALL.from], along: SOUTH, up: UP, out }, long, 9, Math.round(150 * detail.studs), DARK, { depth: 0.12, most: 4 });
    shapes.studs({ from: [side * 2.7, 9.5, HALL.from], along: SOUTH, up: UP, out }, long, 1.4, Math.round(80 * detail.studs), dimmed(RUSTY, 0.9), { depth: 0.09, most: 2.2 });
    // The roof on both sides, with ribs, and the black walls far back.
    shapes.quad([[side * 3, 11.2, HALL.from - 1], [side * SIDE, 10.4, HALL.from - 1], [side * SIDE, 10.4, HALL.to + 1], [side * 3, 11.2, HALL.to + 1]], dimmed(DARK, 0.5));
    for (const z of [...PILLAR_ROWS, HALL.from + 1.6]) {
      shapes.block([side * 12.4, 9.2, z], [12.4, 1.4, 1.3], dimmed(DARK, 0.62));
    }
  }
  raiseWall(room, [-SIDE, HALL.to + 1], [-SIDE, HALL.from - 1], { top: 11, lean: 2.3, look: dimmed(DARK, 0.8), slabs: 9, studs: 130 });
  raiseWall(room, [SIDE, HALL.from - 1], [SIDE, HALL.to + 1], { top: 11, lean: 2.3, look: dimmed(DARK, 0.8), slabs: 9, studs: 130 });
  // Tall sunk doors in the right wall, full of thin lines that shine a little.
  for (const z of [91.5, 103, 114.7, 126.3]) {
    for (const side of [-1, 1]) {
      const x = side * (SIDE - 1.02);
      shapes.block([x, 0.2, z], [0.5, 6.4, 3], dimmed(BLACK, 1.2), { lean: [-side * 1.15, 0] });
      shapes.studs({ from: [x - side * 0.27, 0.5, z - 1.35], along: SOUTH, up: straight(-side * 0.18), out: [-side, 0, 0] }, 2.7, 5.6, Math.round(44 * detail.studs), dimmed(DARK, 2.1), { least: 0.12, most: 0.8, depth: 0.05 });
    }
  }
  // A dry stone path along the right wall, a broken one on the left.
  layKerb(room, [13.6, HALL.from + 2], [13.6, HALL.to], { y: BED, high: 1.32, deep: 6.2, look: { ...PALE, tint: [0.42, 0.45, 0.42] } });
  layKerb(room, [-16.6, HALL.from + 2], [-16.6, HALL.to], { y: BED, high: 1.16, deep: 2.8, look: dimmed(DARK, 1.2) });
  // The walls at both ends. To the north the slit's light goes on over the
  // steps; the south wall is a guess.
  for (const side of [-1, 1]) {
    raiseWall(room, [side * 13.3 - 5.7, HALL.from - 1], [side * 13.3 + 5.7, HALL.from - 1], { top: 11, lean: 0.4, look: dimmed(DARK, 0.9), slabs: 3, studs: 36 });
  }
  layStepsUp(room, { left: -7.6, right: 7.6, start: HALL.from + STEP_DEPTH * 4 - 0.6, foot: LOW_WATER, count: 4, look: { ...PALE, tint: [0.46, 0.5, 0.46], grime: 0.4 } });
  raiseWall(room, [SIDE, HALL.to + 0.9], [-13.9, HALL.to + 0.9], { top: 11.2, lean: 0.6, look: dimmed(DARK, 0.85), slabs: 7, studs: 90 });
  raiseWall(room, [-13.9, HALL.to + 0.9], [-SIDE, HALL.to + 0.9], { foot: 6.4, top: 11.2, lean: 0.3, look: dimmed(DARK, 0.85), slabs: 1, studs: 8 });
  shapes.quad([[-HALL.slit - 1, 10.8, HALL.to + 0.8], [HALL.slit + 1, 10.8, HALL.to + 0.8], [HALL.slit + 1, HALL.top, HALL.to + 0.8], [-HALL.slit - 1, HALL.top, HALL.to + 0.8]], DARK);
  // The bright sky over the slit.
  lights.add([[-HALL.slit, HALL.top, HALL.to + 0.8], [HALL.slit, HALL.top, HALL.to + 0.8], [HALL.slit, HALL.top, HALL.from - 1], [-HALL.slit, HALL.top, HALL.from - 1]], WHOLE, [1.5, 1.62, 1.42, 0.02]);
  // Shafts of light on the water by the steps.
  for (const x of [-4.6, -1.4, 2, 5]) {
    lights.add([[x - 1.6, 0.05, 86.6], [x + 1.6, 0.05, 86.6], [x + 1, 12, 86.2], [x - 1, 12, 86.2]], WHOLE, [0.03, 0.033, 0.028, 0.9]);
  }

  // Yellow grass at the feet of the pillars and by the steps.
  const tufts = [];
  for (const z of PILLAR_ROWS) {
    for (const side of [-1, 1]) {
      const x = side * PILLAR_SIDE;
      tufts.push({ at: [x - side * 1.75, BED + 0.55, z + 1.7], reach: 0.62, count: 170, high: 1.5, wide: 0.032, tint: YELLOW_REED });
      tufts.push({ at: [x - side * (0.3 + random() * 0.8), BED + 0.55, z + 2.1], reach: 0.6, count: 90, high: 1.25, wide: 0.032, tint: YELLOW_REED });
      tufts.push({ at: [x - side * 1.8, BED + 0.55, z - random()], reach: 0.45, count: 40, high: 1.2, tint: YELLOW_REED });
      tufts.push({ at: [x + side * 1.4, BED + 0.55, z + 2.2], reach: 1.2, count: 60, high: 1.25, tint: GREEN_REED });
    }
  }
  for (const [x, z] of [[-8.2, 88.4], [8.2, 88.2], [3.1, 87.4], [-3, 87.2], [-9.8, 106], [-10.6, 122], [-11.8, 101]]) {
    tufts.push({ at: [x, BED + 0.55, z], reach: 1.3, count: 100, high: 1.35, tint: YELLOW_REED });
  }
  growReeds(room.plants, random, tufts, { share: detail.reeds, parts: detail.blades });
  // Moss from every ledge: under the heads, at the feet and along the beams.
  for (const z of PILLAR_ROWS) {
    for (const side of [-1, 1]) {
      const x = side * PILLAR_SIDE;
      for (const [y, half, long] of [[7.24, PILLAR_HALF + 0.24, 1.7], [8.66, PILLAR_HALF + 0.5, 1.1], [2.1, PILLAR_HALF + 0.27, 1.7]]) {
        const edges = [[[x - half, y, z + half], [x + half, y, z + half]], [[x - side * half, y, z + half], [x - side * half, y, z - half]], [[x + side * half, y, z + half], [x + side * half, y, z - half]], [[x - half, y, z - half], [x + half, y, z - half]]];
        for (const [from, to] of edges) {
          hangMoss(cards, random, { from, to, long, share: 0.52, layers: detail.moss, tint: [0.36, 0.41, 0.3] });
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    hangMoss(cards, random, { from: [side * 2.72, 9.4, HALL.from], to: [side * 2.72, 9.4, HALL.to], long: 1.6, share: 0.2, layers: 2, tint: [0.7, 0.8, 0.55] });
    hangMoss(cards, random, { from: [side * HALL.slit, 19, HALL.from], to: [side * HALL.slit, 19, HALL.to], long: 2.4, share: 0.3, layers: 2, tint: [1.1, 1.3, 0.9] });
  }
  layDeadwood(shapes, random, [[-3.4, 0, 112, 1, 2.4], [1.9, 0, 100.5, 2.6, 2], [-9, 0, 118, 0.4, 3]]);
  shapes.block([0, -3, middle], [SIDE * 2 + 3, 1.6, long + 3], dimmed(DARK, 0.5));
}

function straight(lean) {
  const long = Math.hypot(1, lean);
  return [lean / long, 1 / long, 0];
}

/* The grove */

// The dry stone on the right: slabs in rows along its slanting edge, then a
// path along the wall.
function layLanding({ shapes, random }) {
  const { x: startX, z: startZ, wayX, wayZ, long } = LANDING;
  const turn = Math.atan2(-wayZ, wayX);
  const stone = () => { return { ...PALE, tint: [0.7 + random() * 0.2, 0.78 + random() * 0.2, 0.68], grime: 0.25 }; };
  let along = -5.6;
  while (along < long) {
    const wide = 1.5 + random() * 1.4;
    let across = random() * 0.12;
    while (across < 9) {
      const deep = 1.3 + random() * 1.5;
      const x = startX + wayX * (along + wide / 2) - wayZ * (across + deep / 2);
      const z = startZ + wayZ * (along + wide / 2) + wayX * (across + deep / 2);
      if (x < SIDE - 0.4 && z < GROVE.to + 0.6) {
        shapes.block([x, BED, z], [wide - 0.035, GROVE_FLOOR - BED - random() * 0.04, deep - 0.035], stone(), { cut: 0.05, turn });
      }
      across += deep;
    }
    along += wide;
  }
  let z = PATH.start + 1.4;
  while (z > GROVE.from + 1) {
    const deep = Math.min(z - GROVE.from, 1.8 + random() * 2);
    let x = PATH.from + (random() - 0.5) * 0.25;
    while (x < PATH.to - 0.1) {
      const wide = Math.min(PATH.to - x, 1.4 + random() * 1.4);
      shapes.block([x + wide / 2, BED, z - deep / 2], [wide - 0.04, GROVE_FLOOR - BED - random() * 0.05, deep - 0.04], stone(), { cut: 0.05 });
      x += wide;
    }
    z -= deep;
  }
}

// The great block that hangs over the grove. Seen from above it has slanting
// corners in front; large plates in several depths cover it.
function hangMass(room) {
  const { shapes, random, detail } = room;
  const low = MASS.low;
  const high = GROVE.ceiling;
  const outline = MASS.outline;
  outline.slice(1).forEach(([x, z], index) => {
    const [beforeX, beforeZ] = outline[index];
    const long = Math.hypot(x - beforeX, z - beforeZ);
    const along = [(x - beforeX) / long, 0, (z - beforeZ) / long];
    const out = [-along[2], 0, along[0]];
    const place = (across, rise, off) => { return [beforeX + along[0] * across + out[0] * off, rise, beforeZ + along[2] * across + out[2] * off]; };
    shapes.quad([place(0, low, 0), place(long, low, 0), place(long, high, 0), place(0, high, 0)], dimmed(DARK, 1.3));
    // Plates in two rows, with a deep joint between them, some with a frame.
    for (const [foot, top] of [[low + 0.12, low + 3.5], [low + 3.7, low + 7.4], [low + 7.7, high - 0.1]]) {
      let across = 0.05;
      while (across < long - 0.6) {
        const wide = Math.min(long - across - 0.05, 2.6 + random() * 3.8);
        const off = 0.1 + random() * 0.22;
        const look = { ...PALE, tint: [0.33, 0.37, 0.33].map((part) => { return part * (0.88 + random() * 0.24); }), grime: 0.04, metres: 7 };
        const corners = [[across, foot], [across + wide, foot], [across + wide, top], [across, top]];
        const front = corners.map(([right, rise]) => { return place(right, rise, off); });
        const behind = corners.map(([right, rise]) => { return place(right, rise, 0); });
        shapes.quad(front, look);
        for (let side = 0; side < 4; side += 1) {
          const next = (side + 1) % 4;
          shapes.quad([behind[side], behind[next], front[next], front[side]], dimmed(look, 0.7));
        }
        // Thin seams across a plate, and now and then a slanting one.
        for (let seam = 0; seam < 3; seam += 1) {
          const rise = foot + (0.12 + random() * 0.76) * (top - foot);
          const from = across + random() * wide * 0.5;
          const end = from + (across + wide - from) * (0.4 + random() * 0.6);
          const drop = Math.round(random() * 0.8) * (random() - 0.5) * 1.6;
          const till = Math.min(top - 0.06, Math.max(foot + 0.02, rise + drop));
          shapes.quad([place(from, rise, off + 0.012), place(end, till, off + 0.012), place(end, till + 0.05, off + 0.012), place(from, rise + 0.05, off + 0.012)], dimmed(BLACK, 0.4));
        }
        across += wide + 0.06;
      }
    }
    shapes.studs({ from: place(0, low + 0.2, 0.3), along, up: UP, out }, long, high - low - 0.6, Math.round(long * 1.4 * detail.studs), { ...PALE, tint: [0.33, 0.37, 0.33], grime: 0.04 }, { depth: 0.07, most: 3.4 });
  });
  // Its underside, and rows of small sunk fields a little behind the edge.
  const [first, second, third, fourth, fifth, sixth] = outline;
  shapes.quad([[first[0], low, first[1]], [second[0], low, second[1]], [fifth[0], low, fifth[1]], [sixth[0], low, sixth[1]]], dimmed(DARK, 0.6));
  shapes.quad([[second[0], low, second[1]], [third[0], low, third[1]], [fourth[0], low, fourth[1]], [fifth[0], low, fifth[1]]], dimmed(DARK, 0.6));
  for (let x = third[0] + 0.4; x < fourth[0] - 1; x += 1.7) {
    shapes.block([x + 0.7, low - 0.7, third[1] - 2.6], [1.45, 0.8, 0.5], dimmed(DARK, 0.7 + random() * 0.4));
    shapes.block([x + 0.7, low - 0.55, third[1] - 2.33], [1, 0.42, 0.06], dimmed(BLACK, 0.8));
  }
}

// Two tall blades of stone that hang before the block, with the light falling
// between them and small trees on their ledges, as seen from the hall.
function hangBlades(room) {
  const { shapes, cards, random, detail } = room;
  const high = GROVE.ceiling;
  const stone = { ...PALE, tint: [0.52, 0.57, 0.5], grime: 0.3, metres: 6 };
  for (const [left, right, low, near] of [[-7.2, -2.9, 11.7, 73.4], [-0.9, 5.4, 11.3, 72.2]]) {
    shapes.block([(left + right) / 2, low, near - 1.7], [right - left, high - low, 3.4], stone, { cut: 0.09, top: [0.96, 0.9] });
    shapes.studs({ from: [left + 0.15, low + 0.2, near - 0.02], along: EAST, up: straight3(0, 1, -0.017), out: SOUTH }, right - left - 0.4, high - low - 0.8, Math.round(36 * detail.studs), dimmed(stone, 0.8), { depth: 0.09, most: 1.8 });
  }
  const leaves = [0.26, 0.27, 0.085];
  for (const [x, y, z, long] of [[-3.4, 16.6, 73.9, 0.95], [-3.1, 14.2, 73.7, 0.7], [-0.4, 16.8, 72.8, 1], [4.6, 14, 72.6, 0.8]]) {
    shapes.block([x, y - 0.35, z - 0.3], [1.5, 0.35, 0.9], stone);
    growTree(room.plants, random, { trunk: [[x, y - 0.2, z, 0.07], [x + 0.1, y + 0.3, z + 0.05, 0.05]], crowns: [{ from: 1, way: [0.5, 1, 0.3], long, thick: 0.04 }, { from: 1, way: [-0.6, 0.8, 0.2], long: long * 0.8, thick: 0.035 }], depth: 2, bunch: detail.bunch, leafLong: 0.27, tint: leaves });
    hangMoss(cards, random, { from: [x - 0.75, y - 0.3, z + 0.17], to: [x + 0.75, y - 0.3, z + 0.17], long: 2.2, share: 0.8, layers: 2, tint: [1, 1.05, 0.6] });
  }
}

function buildGrove(room) {
  const { shapes, cards, lights, random, detail } = room;
  const long = GROVE.to - GROVE.from;
  const columns = Math.round(92 * detail.land);
  const rows = Math.round(88 * detail.land);
  shapes.sheet(columns, rows, (u, v) => {
    const x = (u - 0.5) * SIDE * 2;
    const z = GROVE.to + 0.4 - v * (long + 0.8);
    return [x, mossAt(x, z), z];
  }, MOSS, (u, v, place) => { return 0.45 + 0.65 * Math.min(1, Math.max(0, (place[1] - HIGH_WATER) * 2.2 + 0.2)); });
  // A sill towards the hall, and the stone landing on the right.
  layKerb(room, [-SIDE, GROVE.to + 1], [SIDE, GROVE.to + 1], { y: BED, high: GROVE_FLOOR - BED, deep: 1.6, look: { ...PALE, tint: [0.5, 0.54, 0.5] } });
  layLanding(room);
  hangMass(room);
  // Pillars that carry it, and the beams between them.
  const heights = { foot: BED, shaft: 1.9, neck: 5.2, head: 6.7, top: 7 };
  for (const [x, at, half] of [[-4.3, 65.3, 1.15], [7.5, 66.3, 1.25], [-10.4, 60, 1.15], [12.4, 60.6, 1.2], [-16.4, 53.4, 1.15], [16.4, 54, 1.2], [1.4, 56, 1.25]]) {
    raisePillar(room, x, at, heights, half, { archHigh: 0.85 });
    shapes.block([x, 7, at], [half * 2 + 0.5, 0.9, half * 2 + 0.5], dimmed(DARK, 0.8));
  }
  for (const [x, at, wide, deep, turn] of [[1.6, 65.6, 13.4, 1.8, 0], [-7.4, 62.6, 7, 1.7, 0.785], [11, 62.2, 11, 1.7, -0.785], [1, 55.6, 32, 1.8, 0], [-13.6, 56, 10, 1.6, 0.785], [14.6, 57, 8, 1.6, -0.785]]) {
    shapes.block([x, 7.75 + random() * 0.15, at], [wide, 1.15, deep], dimmed(RUSTY, 0.4), { turn });
  }
  // The block behind the tree: two arches and an overhanging slab.
  shapes.block([2.3, BED, 65.7], [3.5, 5.7, 2.6], { ...PALE, tint: [0.8, 0.86, 0.8], grime: 0.35 }, { cut: 0.08 });
  shapes.block([2.5, 4.7, 65.9], [4.7, 0.62, 3.4], { ...PALE, tint: [0.72, 0.76, 0.7], grime: 0.7 }, { cut: 0.1 });
  for (const x of [1.35, 3.25]) {
    archPanel(shapes, [x, 1.1, 67], 0.78, 2.5);
  }
  // A pillar on the landing, turned the way its edge goes, and more of them.
  const tall = { foot: BED, shaft: 1.22, neck: 8, head: 9.8, top: 10.3 };
  for (const [x, at, turn] of [[9, 76.6, 0.785], [16.4, 66.6, 0], [-14.6, 76.6, 0.785]]) {
    shapes.standAt(x, at, turn);
    raisePillar(room, 0, 0, tall, 1.4, { dirt: 0 });
    shapes.block([0, 10.3, 0], [3.9, GROVE.ceiling - 10.3, 3.9], dimmed(DARK, 0.8));
    shapes.standFree();
  }
  // Walls, with gates that let in purple light.
  raiseWall(room, [-SIDE, GROVE.to], [-SIDE, GROVE.from], { top: GROVE.ceiling, lean: 2.4, look: dimmed(DARK, 1.2), slabs: 7, studs: 110 });
  raiseWall(room, [SIDE, GROVE.from], [SIDE, GROVE.to], { top: GROVE.ceiling, lean: 2.4, look: dimmed(DARK, 1.1), slabs: 7, studs: 110 });
  raiseWall(room, [-SIDE, GROVE.from], [GATE.x - 3.2, GROVE.from], { top: GROVE.ceiling, lean: 1, look: DARK, slabs: 4, studs: 60 });
  raiseWall(room, [GATE.x + 3.2, GROVE.from], [SIDE, GROVE.from], { top: GROVE.ceiling, lean: 1, look: DARK, slabs: 4, studs: 60 });
  shapes.block([GATE.x, 8, GROVE.from], [7, 11, 1], dimmed(DARK, 0.8));
  // Over the hall's lower roof the wall goes on up to the roof of the grove.
  for (const [start, end] of [[SIDE, 2.4], [-2.4, -SIDE]]) {
    raiseWall(room, [start, GROVE.to + 0.9], [end, GROVE.to + 0.9], { foot: 10.2, top: GROVE.ceiling + 0.3, lean: 0.3, look: dimmed(DARK, 1.1), slabs: 4, studs: 40 });
  }
  hangBlades(room);
  raiseGate(room, { x: GATE.x, z: GATE.z, foot: GROVE_FLOOR - 0.3, high: 7.4, gap: 1.5, wide: 2.4, lean: 0.9, isLit: true });
  for (const x of [-13, 12.4]) {
    raiseGate(room, { x, z: 47.3, foot: HIGH_WATER, high: 6.4, gap: 0.6, wide: 1.7, lean: 0.5, isLit: true });
  }
  // On the left wall a pair of studded slabs glows from behind the pillars.
  shapes.standAt(-17.4, 61.6, Math.PI / 2);
  lights.standAt(-17.4, 61.6, Math.PI / 2);
  raiseGate(room, { x: 0, z: 0, foot: HIGH_WATER, high: 8.4, gap: 0.8, wide: 2.5, lean: 0.9, isLit: true });
  shapes.standFree();
  lights.standFree();
  layKerb(room, [GATE.x - 6, 50], [GATE.x + 6, 50], { y: BED, high: GROVE_FLOOR - BED - 0.05, deep: 3.4, look: { ...PALE, tint: [0.4, 0.43, 0.42] } });
  layKerb(room, [-SIDE + 0.6, 63.6], [-6.6, 63.6], { y: BED, high: 4, deep: 0.7, look: dimmed(DARK, 0.8) });
  // The way through the gate glows on into the great hall.
  lights.add([[GATE.x - 1.5, 1.2, 46.4], [GATE.x + 1.5, 1.2, 46.4], [GATE.x + 1.5, 7, 46.4], [GATE.x - 1.5, 7, 46.4]], WHOLE, [0.4, 0.38, 0.72, 0.7]);
  lights.add([[14.6, 1, 46.9], [18.4, 1, 46.9], [18.4, 9, 46.9], [14.6, 9, 46.9]], WHOLE, [0.42, 0.42, 0.62, 0.8]);
  // The roof, open over the steps and high on the left, where the light is from.
  for (const [left, right, near, end] of [[-10.4, SIDE, 46, 74], [-SIDE, -10.4, 46, 60], [-SIDE, -10.4, 72, 83], [7.6, SIDE, 74, 83], [-10.4, -7.6, 74, 83]]) {
    shapes.block([(left + right) / 2, GROVE.ceiling, (near + end) / 2], [right - left, 1.4, end - near], dimmed(DARK, 0.5));
  }
  lights.add([[-SIDE, 20.4, 72], [-10.4, 20.4, 72], [-10.4, 20.4, 60], [-SIDE, 20.4, 60]], WHOLE, [0.62, 0.72, 0.55, 0.02]);
  lights.add([[-7.6, 23.9, 83.4], [7.6, 23.9, 83.4], [7.6, 20.4, 74], [-7.6, 20.4, 74]], WHOLE, [1.35, 1.46, 1.25, 0.02]);
  // Small lights, red under the mass and white by the pillars.
  for (const [x, y, at] of [[-1.6, 8.8, 68.3], [-0.7, 8.8, 68.3], [9.7, 11.9, 68.6]]) {
    shapes.block([x, y, at], [0.07, 0.07, 0.07], { kind: 4, tint: [1, 0.16, 0.06], glow: 9, grime: 0 });
  }
  for (const [x, y, at] of [[-6.6, 7.6, 66.2], [10.2, 7, 64.4], [14.6, 5.2, 57]]) {
    shapes.block([x, y, at], [0.05, 0.24, 0.05], LAMP_WHITE);
  }

  // The tree on its mound.
  growTree(room.plants, random, {
    trunk: [[1.6, 1.8, 69.3, 0.4], [1.62, 2.3, 69.35, 0.31], [1.15, 2.7, 69.5, 0.27], [0.5, 2.95, 69.6, 0.24], [0.25, 3.4, 69.6, 0.2], [0.42, 3.95, 69.5, 0.16]],
    crowns: [
      { from: 5, way: [-0.8, 0.85, 0.15], long: 1.04, thick: 0.1 }, { from: 5, way: [0.1, 1, -0.3], long: 0.81, thick: 0.085 }, { from: 4, way: [1, 0.6, 0.1], long: 1.22, thick: 0.095 },
      { from: 4, way: [0.6, 0.6, 0.6], long: 0.89, thick: 0.075 }, { from: 3, way: [-0.9, 0.45, -0.2], long: 0.85, thick: 0.06 }, { from: 2, way: [-0.7, 0.45, 0.4], long: 0.52, thick: 0.05 },
    ],
    depth: detail.depth, bunch: detail.bunch, leafLong: 0.29, tint: [0.2, 0.235, 0.085],
  });
  // Thin young trees where the light falls, high on the sill and in the corner.
  growTree(room.plants, random, { trunk: [[-14.6, 1.4, 78, 0.12], [-14.4, 2.3, 77.9, 0.09], [-14.7, 3.2, 77.7, 0.07]], crowns: [{ from: 2, way: [0.4, 1, 0.1], long: 0.9, thick: 0.05 }, { from: 1, way: [-0.7, 0.7, 0.3], long: 0.8, thick: 0.04 }], depth: 3, bunch: detail.bunch, leafLong: 0.26, tint: [0.13, 0.17, 0.05] });

  const tufts = [
    { at: [7.9, 1, 73.2], reach: 0.95, count: 230, high: 2.1, wide: 0.06, tint: GREEN_REED }, { at: [6.6, 1, 74.6], reach: 0.75, count: 120, high: 1.7, wide: 0.055, tint: GREEN_REED }, { at: [9.6, 1, 71.4], reach: 0.9, count: 130, high: 1.9, wide: 0.055, tint: GREEN_REED },
    { at: [3.4, 0.8, 77.6], reach: 0.8, count: 34, high: 1.35, wide: 0.075, tint: GREEN_REED }, { at: [5.2, 0.8, 76.4], reach: 0.8, count: 34, high: 1.1, wide: 0.06, tint: GREEN_REED },
    { at: [2.2, 1.4, 70.3], reach: 1.3, count: 100, high: 0.8, tint: YELLOW_REED }, { at: [3, 1, 71], reach: 1.2, count: 70, high: 0.6, tint: GREEN_REED },
    { at: [-4.4, 0.9, 73], reach: 1.6, count: 110, high: 0.9, tint: YELLOW_REED }, { at: [-6.6, 0.9, 76.6], reach: 1.6, count: 120, high: 1, tint: YELLOW_REED },
    { at: [10, 0.9, 65.6], reach: 1.8, count: 120, high: 1.4, tint: GREEN_REED }, { at: [10, 0.9, 56], reach: 2, count: 130, high: 1.5, tint: GREEN_REED },
    { at: [-14.6, 0.9, 65.4], reach: 1.8, count: 150, high: 1.5, tint: YELLOW_REED }, { at: [-10, 0.9, 67.4], reach: 1.8, count: 130, high: 1.2, tint: YELLOW_REED },
    { at: [-9.6, 0.9, 54], reach: 2, count: 110, high: 1.3, tint: GREEN_REED }, { at: [0.2, 0.9, 59.6], reach: 2.2, count: 100, high: 1.2, tint: GREEN_REED },
    { at: [-13.4, 0.9, 79.4], reach: 2, count: 150, high: 1.2, tint: YELLOW_REED }, { at: [-5.8, 1.2, 82], reach: 1.2, count: 90, high: 1, tint: YELLOW_REED }, { at: [2.2, 1, 80.8], reach: 0.5, count: 26, high: 1, tint: YELLOW_REED },
    { at: [4.4, 1.1, 81.6], reach: 0.6, count: 90, high: 1.2, wide: 0.035, tint: YELLOW_REED }, { at: [17.6, 0.9, 58], reach: 1, count: 80, high: 1.3, tint: GREEN_REED },
  ];
  growReeds(room.plants, random, tufts, { share: detail.reeds, parts: detail.blades });
  raiseStumps(shapes, random, [[-3.7, 1.2, 72.4, 0.72], [-3.2, 1.2, 72, 0.45], [-2.2, 1.3, 71.9, 0.6], [-1.5, 1.3, 71.4, 0.72], [-5.4, 1, 73.4, 0.4], [-7.4, 1, 74.2, 0.6], [-6.8, 1, 74.9, 0.4], [-10.6, 1.2, 65.4, 0.7], [9, 1, 60.6, 0.6], [-8.2, 1, 55.2, 0.6]]);
  layDeadwood(shapes, random, [[-0.9, 1.3, 72, -0.12, 4.4], [0.2, 1.2, 72.3, 0.2, 2.2], [3, 1.6, 68.4, -0.4, 2], [-12, 1.2, 68.6, 0.2, 2.6], [8.6, 1, 63, 1.4, 2.2]]);
  for (const [from, to, length, share] of [
    [[-3.4, 14.4, 68.45], [1.2, 14.4, 68.45], 3.4, 0.6], [[-5, 8.95, 68.4], [0.6, 8.95, 68.4], 2.3, 0.6], [[7, 8.95, 68.4], [10, 8.95, 68.4], 2, 0.7], [[-12, 14, 62.4], [-6.4, 14, 67.6], 2.6, 0.5], [[11, 9, 67.6], [16.6, 9, 62.2], 2, 0.55],
    [[2.4, 5, 67.68], [4.8, 5, 67.68], 2.4, 1], [[4.86, 5, 67.6], [4.86, 5, 64.4], 2.4, 0.8], [[1.4, 5.3, 67.65], [2.8, 5.3, 67.65], 3.6, 1], [[0.2, 5, 67.68], [1.6, 5, 67.68], 1.2, 0.5],
    [[6, 6.95, 67.95], [9, 6.95, 67.95], 1.9, 0.8], [[-5.7, 6.95, 66.8], [-2.8, 6.95, 66.8], 1.2, 0.35], [[11, 6.95, 62.1], [13.9, 6.95, 62.1], 1.9, 0.8], [[14.9, 6.95, 55.6], [17.8, 6.95, 55.6], 1.5, 0.7], [[-11.8, 6.95, 61.5], [-9, 6.95, 61.5], 1.5, 0.6],
    [[6.8, 9.9, 76.6], [9, 9.9, 78.9], 2.4, 0.5], [[6.8, 9.9, 76.6], [9, 9.9, 74.4], 2.8, 0.9], [[14.8, 9.9, 68.4], [14.8, 9.9, 65], 2.6, 0.7], [[-14.6, 9.9, 79], [-12.4, 9.9, 76.6], 2.6, 0.7],
    [[-10.4, 18.9, 60], [-10.4, 18.9, 74], 2.4, 0.6], [[-7.6, 18.9, 74], [7.6, 18.9, 74], 2.6, 0.6], [[-17, 15, 63], [-17, 15, 72], 3, 0.6],
  ]) {
    hangMoss(cards, random, { from, to, long: length, share, layers: detail.moss, tint: [0.62, 0.7, 0.47] });
  }
  shapes.block([0, -3, (GROVE.from + GROVE.to) / 2], [SIDE * 2 + 3, 1.6, long + 2], dimmed(DARK, 0.5));
}

function straight3(x, y, z) {
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}

// A blind arch standing out from a block, with a keyhole groove in it.
function archPanel(shapes, [x, y, z], half, high) {
  const look = { ...PALE, tint: [0.8, 0.86, 0.8], grime: 0.6 };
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

/* The court */

const WOVEN_GOLD = { kind: 3, tint: [1.15, 0.76, 0.42], grime: 0.2, metres: 3 };
const WOVEN_RUST = { kind: 3, tint: [0.2, 0.125, 0.075], grime: 0.6, metres: 3 };

// The west and east walls of the court: dark pillars built of many blocks, with
// plaited gold panels sunk between them that lamps light from below. The east
// side is a guess: the same without its lamps.
function raisePanelWall(room, side, hasLamps) {
  const { shapes, lights, random, detail } = room;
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
    shapes.block(place(0.8, 7.1, middle), [1.5, 1.1, end - start], dimmed(DARK, 0.8));
    shapes.block(place(0.6, 8.2, middle), [1.2, ceiling - 8.2, end - start], dimmed(DARK, 0.62));
    shapes.studs({ from: place(1.2, 8.4, start), along: SOUTH, up: UP, out: [-side, 0, 0] }, end - start, 6, Math.round(26 * detail.studs), DARK, { depth: 0.2, most: 2 });
    if (hasLamps && index > 1) {
      shapes.block(place(1.05, floor + 0.15, start + 0.35), [0.09, 0.62, 0.09], { kind: 4, tint: [1, 0.86, 0.6], glow: 12, grime: 0 });
      lights.add([place(0.78, floor, start), place(0.78, floor, end), place(0.88, 6.2, end), place(0.88, 6.2, start)], WHOLE, [0.42, 0.25, 0.1, 0.95]);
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
  const x = -9.5;
  const { floor } = COURT;
  const high = 12.6;
  const back = COURT.from + 0.6;
  const front = back + 2;
  const look = { kind: 3, tint: [1.6, 1.6, 1.3], grime: 0.45, metres: 2.8 };
  const doorHalf = 1.25;
  const doorHigh = 8.9;
  for (const side of [-1, 1]) {
    const foot = x + side * 3.9;
    const top = x + side * 2.45;
    const doorTop = foot + (top - foot) * (doorHigh / high);
    shapes.quad([[x + side * doorHalf, floor, front], [foot, floor, front], [doorTop, floor + doorHigh, front - 0.5], [x + side * doorHalf, floor + doorHigh, front - 0.5]], look);
    shapes.quad([[foot, floor, front], [foot, floor, back - 0.6], [top, floor + high, back - 0.6], [top, floor + high, front - 0.75]], look);
    shapes.quad([[x + side * doorHalf, floor, front], [x + side * doorHalf, floor, back], [x + side * doorHalf, floor + doorHigh, back], [x + side * doorHalf, floor + doorHigh, front - 0.5]], dimmed(look, 0.6));
    shapes.studs({ from: [Math.min(x + side * doorHalf, x + side * 2.3), floor + 2, front - 0.1], along: EAST, up: straight3(0, 1, -0.066), out: SOUTH }, 1.05, 8.4, Math.round(90 * detail.studs), look, { least: 0.12, most: 0.5, depth: 0.08 });
    // Rusty tiles at its feet.
    for (let row = 0; row < 5; row += 1) {
      for (let column = 0; column < 7; column += 1) {
        shapes.block([x + side * (doorHalf + 0.2 + column * 0.29), floor + 0.12 + row * 0.27, front], [0.24, 0.22, 0.1 + random() * 0.05], { kind: 0, tint: [0.62 + random() * 0.3, 0.2, 0.11], grime: 0.2, metres: 1.5 });
      }
    }
  }
  const doorEdge = 3.9 - 1.45 * (doorHigh / high);
  shapes.quad([[x - doorEdge, floor + doorHigh, front - 0.5], [x + doorEdge, floor + doorHigh, front - 0.5], [x + 2.45, floor + high, front - 0.75], [x - 2.45, floor + high, front - 0.75]], look);
  shapes.quad([[x - 2.45, floor + high, front - 0.75], [x + 2.45, floor + high, front - 0.75], [x + 2.45, floor + high, back - 0.6], [x - 2.45, floor + high, back - 0.6]], look);
  shapes.studs({ from: [x - 2.1, floor + doorHigh + 0.1, front - 0.56], along: EAST, up: straight3(0, 1, -0.066), out: SOUTH }, 4.2, 3.1, Math.round(120 * detail.studs), look, { least: 0.15, most: 0.6, depth: 0.08 });
  // Steps upside down over the door, then the door, with bars in it.
  for (let step = 0; step < 6; step += 1) {
    shapes.block([x, floor + doorHigh - 0.32 - step * 0.3, front - 0.75 - step * 0.2], [doorHalf * 2, 0.32, 0.5], dimmed(look, 0.7 - step * 0.05));
  }
  shapes.quad([[x - doorHalf, floor, back + 0.1], [x + doorHalf, floor, back + 0.1], [x + doorHalf, floor + doorHigh, back + 0.1], [x - doorHalf, floor + doorHigh, back + 0.1]], dimmed(BLACK, 1.4));
  for (const off of [-0.62, -0.3, 0, 0.3, 0.62]) {
    shapes.block([x + off, floor, back + 0.25], [0.12, 3 + random() * 1.8, 0.14], dimmed(DARK, 1.3));
  }
}

function buildCourt(room) {
  const { shapes, cards, lights, random, detail } = room;
  const { floor, ceiling, from, to, platformTo } = COURT;
  shapes.sheet(18, 10, (u, v) => {
    const x = (u - 0.5) * SIDE * 2;
    const z = to + 0.5 - v * (to - platformTo + 2);
    return [x, BED + 0.15 + noiseAt(x * 0.6, z * 0.6 + 40) * 0.5, z];
  }, MUD);
  // The platform: large plates with dark joints, some a finger deeper.
  let z = platformTo - 4 * STEP_DEPTH + 0.62;
  while (z > from) {
    const deep = Math.min(z - from, 3 + random() * 2.6);
    let x = -SIDE;
    while (x < SIDE - 0.05) {
      const wide = Math.min(SIDE - x, 3.4 + random() * 4.2);
      shapes.block([x + wide / 2, BED, z - deep / 2], [wide - 0.05, floor - BED - random() * 0.04, deep - 0.05], { ...PALE, tint: [0.34 + random() * 0.1, 0.37 + random() * 0.08, 0.31], grime: 0.8, metres: 5 }, { cut: 0.03 });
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
  raisePanelWall(room, -1, true);
  raisePanelWall(room, 1, false);
  raiseCourtGate(room);
  // The north wall: large plates, with a tall way out in its left corner.
  raiseWall(room, [-14.7, from], [SIDE, from], { foot: floor, top: ceiling + 1, lean: 0.3, look: { ...PALE, tint: [0.4, 0.43, 0.36], grime: 0.12, metres: 7 }, slabs: 6, studs: 60 });
  raiseWall(room, [-SIDE, from], [-14.7, from], { foot: 8.2, top: ceiling + 1, lean: 0.2, look: DARK, slabs: 1, studs: 8 });
  lights.add([[-18.4, floor, from - 0.6], [-14.6, floor, from - 0.6], [-14.6, 8.2, from - 0.6], [-18.4, 8.2, from - 0.6]], WHOLE, [0.24, 0.23, 0.36, 0.75]);
  for (const x of [-3.4, 1.5, 6.4, 11.8]) {
    shapes.block([x, floor, from + 0.7], [0.7, 9.4, 0.8], dimmed(DARK, 1.1), { lean: [0, -0.3] });
    shapes.block([x + 0.7, floor + 6.4, from + 0.6], [2.6, 0.5, 0.7], dimmed(DARK, 1.3));
  }
  // A slab that fell against the wall.
  shapes.block([-14, floor - 0.2, 140.6], [2.5, 4.6, 0.5], { kind: 3, tint: [0.5, 0.52, 0.44], grime: 0.4, metres: 2 }, { turn: 0.35, lean: [1.4, -1.1] });
  // The south wall is a guess: the same dark slabs.
  raiseWall(room, [SIDE, to], [-SIDE, to], { top: ceiling + 1, lean: 1.2, look: dimmed(DARK, 0.9), slabs: 7, studs: 100 });

  // The ceiling: a maze of beams, and one deep bright box before the gate.
  shapes.quad([[-SIDE, ceiling + 1, from], [SIDE, ceiling + 1, from], [SIDE, ceiling + 1, to], [-SIDE, ceiling + 1, to]], { kind: 1, tint: [0.75, 0.62, 0.3], grime: 0, metres: 5 });
  const lampBox = { left: -6.8, right: -0.6, near: 147, end: 140.6 };
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      const x = -SIDE + 2.4 + column * 4.8;
      const at = from + 2.5 + row * 4.9;
      if (x > lampBox.left - 1.5 && x < lampBox.right + 1.5 && at > lampBox.end - 1 && at < lampBox.near + 1) {
        continue;
      }
      const gold = { kind: 1, tint: [0.95, 0.8, 0.38], grime: 0, metres: 5 };
      const beam = dimmed(DARK, 1.15);
      shapes.block([x - 2.2, ceiling, at], [0.5, 1, 4.9], beam);
      shapes.block([x, ceiling, at - 2.3], [4.6, 0.95, 0.5], beam);
      shapes.block([x + 0.4, ceiling + 0.5, at + 0.2], [2.4 - random(), 0.5, 2.3 - random()], gold);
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
  shapes.studs({ from: [-2.71, 7.5, 149.6], along: SOUTH, up: UP, out: WEST }, 20, 1.1, Math.round(70 * detail.studs), orange, { depth: 0.08, most: 3 });

  const tufts = [];
  for (const [x, at, reach, count, high] of [[-15.5, 160.5, 1.6, 190, 1.7], [-12, 161.6, 1.3, 110, 1.3], [-10.4, 164.4, 1.2, 70, 1.3], [2.6, 161.2, 1.5, 190, 2.1], [4.4, 163.4, 1.4, 170, 2.2], [0.4, 164.8, 0.9, 60, 1.1], [8, 160, 1.8, 150, 1.7], [13.6, 162, 2.2, 190, 1.7], [-14, 167.4, 2, 130, 1.5], [9.6, 167, 2.4, 170, 1.7], [-3, 168.4, 2, 90, 1.3], [-6.4, 159.6, 0.8, 30, 0.8]]) {
    tufts.push({ at: [x, BED + 0.6, at], reach, count, high: high + 0.35, wide: 0.055, tint: [0.13, 0.175, 0.07] });
  }
  growReeds(room.plants, random, tufts, { share: detail.reeds, parts: detail.blades });
  layDeadwood(shapes, random, [[-8, 0, 162.4, 0.3, 2.4], [6, 0, 164.6, 2.4, 2.6]]);
  for (const [start, end, length, share] of [[[-14.6, 9.6, 137.6], [-12.4, 9.6, 137.6], 3.8, 1], [[-17, 8.2, 137.2], [-14.7, 8.2, 137.2], 2, 0.6], [[-13.4, 4.2, 138.4], [-12.4, 4.2, 138.4], 2.6, 1], [[7.4, 10.4, 137.4], [12, 10.4, 137.4], 3, 0.6], [[-16.6, 11.2, 158], [-16.6, 11.2, 169], 2.4, 0.5], [[16.6, 11.2, 158], [16.6, 11.2, 169], 2.4, 0.6]]) {
    hangMoss(cards, random, { from: start, to: end, long: length, share, layers: detail.moss, tint: [0.75, 0.72, 0.45] });
  }
  shapes.block([0, -3, (from + to) / 2], [SIDE * 2 + 3, 1.6, to - from + 3], dimmed(DARK, 0.5));
}

/* The passage */

const PASSAGE_LIGHT = {
  sky: [0.05, 0.047, 0.1], ground: [0.014, 0.013, 0.026], fog: [0.011, 0.01, 0.024], density: 0.016, water: 0, moss: -1,
  lamps: [[4.2, 3, 44, 9, 0.5, 0.48, 0.9], [4.2, 3, 29.4, 7, 0.75, 0.72, 1.3]],
};

// The gate in the south wall of the great hall, and the dark passage from it up
// to the grove. No picture shows either: it is the gate of the grove once more.
export function buildPassage(THREE, { shared, random, quality }) {
  const room = openRoom(THREE, random, DETAILS[quality]);
  const { shapes, lights } = room;
  const { x: passageX, half, high, from, to } = PASSAGE;
  shapes.standAt(passageX, 0, 0);
  lights.standAt(passageX, 0, 0);
  raiseGate(room, { x: 0, z: 33.2, foot: 0, high: 8.4, gap: 1.35, wide: 2.6, lean: 1, isLit: true, facing: -1 });
  layKerb(room, [-2, 31.8], [2, 31.8], { y: 0, high: 0.12, deep: 1.4, look: { ...DARK, tint: [0.9, 0.9, 1.1] } });
  const parts = 9;
  for (let part = 0; part < parts; part += 1) {
    const start = from + ((to - from) * part) / parts;
    const end = from + ((to - from) * (part + 1)) / parts;
    const middle = (start + end) / 2;
    const y = passageAt(middle);
    shapes.block([0, y - 1.5, middle], [half * 2 + 2, 1.5, end - start], { ...PALE, tint: [0.4, 0.43, 0.42] }, { cut: 0.03 });
    shapes.block([0, y + high, middle], [half * 2 + 2, 1 + random() * 0.4, end - start], dimmed(DARK, 0.8));
    for (const side of [-1, 1]) {
      const deep = 1 + random() * 0.35;
      shapes.block([side * (half + deep / 2 - 0.1 + random() * 0.12), y - 0.2, middle], [deep, high + 0.4, end - start - 0.05], dimmed(DARK, 0.75 + random() * 0.5));
      shapes.studs({ from: [side * half, y + 0.5, start + 0.1], along: SOUTH, up: UP, out: [-side, 0, 0] }, end - start - 0.2, high - 1, Math.round(26 * room.detail.studs), DARK, { least: 0.2, most: 1.2, depth: 0.1 });
    }
  }
  // Mist stands in both its mouths, thick enough to hide what comes next.
  shapes.quad([[-half - 0.7, 0, from + 0.5], [half + 0.7, 0, from + 0.5], [half + 0.7, high + 0.9, from + 0.5], [-half - 0.7, high + 0.9, from + 0.5]], { kind: 4, tint: [0.026, 0.024, 0.06], glow: 0.5, grime: 0 });
  lights.add([[-half, 0.02, from + 0.3], [half, 0.02, from + 0.3], [half, high, from + 0.3], [-half, high, from + 0.3]], WHOLE, [0.17, 0.165, 0.32, 0.95]);
  // The great hall's own wall goes on behind its gate, so the dark way in stands
  // before it, with the light of the grove far down inside.
  const mouth = from - 0.98;
  shapes.quad([[1.4, 0.1, mouth], [-1.4, 0.1, mouth], [-1.4, high, mouth], [1.4, high, mouth]], { kind: 4, tint: [0.012, 0.011, 0.028], glow: 0.35, grime: 0 });
  lights.add([[1.1, 0.12, mouth - 0.02], [-1.1, 0.12, mouth - 0.02], [-0.8, 4.6, mouth - 0.02], [0.8, 4.6, mouth - 0.02]], WHOLE, [0.11, 0.107, 0.2, 0.95]);
  const made = createRoomMaterials(THREE, { shared, light: PASSAGE_LIGHT, quality });
  const group = new THREE.Group();
  for (const [geometry, material, order] of [[shapes.finish(), made.solid, 0], [lights.finish(), made.light, 4]]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "passage";
    mesh.renderOrder = order;
    group.add(mesh);
  }
  made.cards.dispose();
  return {
    group,
    dispose() {
      for (const mesh of group.children) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

/* All three */

const BUILDERS = { hall: buildHall, grove: buildGrove, court: buildCourt };

// The mist in the grove's gate, which stands in for the passage behind it.
function veilGate(THREE, random, material) {
  const shapes = createShapes(THREE, random);
  shapes.quad([[GATE.x - 3.2, 0, 45.9], [GATE.x + 3.2, 0, 45.9], [GATE.x + 3.2, 8.4, 45.9], [GATE.x - 3.2, 8.4, 45.9]], { kind: 4, tint: [0.026, 0.024, 0.06], glow: 0.5, grime: 0 });
  const mesh = new THREE.Mesh(shapes.finish(), material);
  mesh.name = "flooded veil";
  return mesh;
}

// Where the grove's solid material stands: each room makes three.
const SOLID_OF_GROVE = 3;

// Builds the three rooms. Returns { group, rooms, dispose() }; rooms holds the
// uniforms of each for the water.
export async function buildFlooded(THREE, { shared, random, quality, breathe }) {
  const group = new THREE.Group();
  const materials = [];
  const reeds = [];
  let isReedy = true;
  const rooms = {};
  for (const [name, build] of Object.entries(BUILDERS)) {
    const room = openRoom(THREE, random, DETAILS[quality]);
    build(room);
    await breathe();
    const made = createRoomMaterials(THREE, { shared, light: LIGHTS[name], quality });
    rooms[name] = made.uniforms;
    materials.push(made.solid, made.cards, made.light);
    const pieces = [[room.shapes.finish(), made.solid, 0], [room.plants.finish(), made.solid, 0], [room.cards.finish(), made.cards, 0], [room.lights.finish(), made.light, 4]];
    for (const [geometry, material, order] of pieces) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `flooded ${name}`;
      mesh.renderOrder = order;
      group.add(mesh);
      if (material === made.solid) {
        reeds.push(mesh);
      }
    }
    // Of the two solid ones only the second has plants.
    reeds.splice(reeds.length - 2, 1);
    await breathe();
  }
  const veil = veilGate(THREE, random, materials[SOLID_OF_GROVE]);
  group.add(veil);
  return {
    group,
    rooms,
    // On low the court is left out for an eye far north of it.
    showCourt(isShown) {
      for (const mesh of group.children) {
        if (mesh.name === "flooded court") {
          mesh.visible = isShown && (isReedy || !reeds.includes(mesh));
        }
      }
    },
    // Closes the grove's gate with mist while the passage behind it isn't drawn.
    showVeil(isShown) {
      veil.visible = isShown;
    },
    // Reeds and small trees are too fine to be seen from far outside.
    showReeds(isShown) {
      isReedy = isShown;
      for (const mesh of reeds) {
        mesh.visible = isShown;
      }
    },
    dispose() {
      for (const mesh of group.children) {
        mesh.geometry.dispose();
      }
      for (const material of materials) {
        material.dispose();
      }
    },
  };
}

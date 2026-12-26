// Explore: the white hall of the Morning Star: a low, wide, dark hall behind the
// mouth, with long counters under leaning walls, a white table in an oval pit whose
// pipe runs into a huge cylinder, and a raised white stage with a broad door. It is
// measured by itself, along its own -z (see HALL in the plan).
import { HALL, MOUTH } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { FRAME, GREY, lampLook } from "./spacewalk-hull.js";
import { FLOORS, buildCrate, buildDoorway } from "./spacewalk-parts.js";
import { GLOSS_BLACK, GLOSS_WHITE, buildWheelDoor, drawOut } from "./spacewalk-doors.js";

const PALE = { colour: [0.62, 0.66, 0.67], kind: KINDS.gloss, open: 1 };
const PANEL = { colour: [0.27, 0.33, 0.33], kind: KINDS.gloss, open: 1 };
const RIB = { colour: [0.42, 0.5, 0.5], kind: KINDS.gloss, open: 1 };
const FLOOR = { colour: [0.27, 0.31, 0.31], kind: KINDS.gloss, open: 1 };
const LIGHT_PLATE = { colour: [0.5, 0.53, 0.55], kind: KINDS.gloss, open: 1 };
const BLACK = { colour: [0.05, 0.055, 0.065], kind: KINDS.steel, open: 1 };
const PAINT = { colour: [0.9, 0.93, 0.93], kind: KINDS.steel, open: 1 };
const HOLES = { colour: [0.13, 0.135, 0.15], kind: KINDS.slots, open: 1 };
// How high the stage and the counters are, and how far the stage reaches into the hall.
const STAGE = { high: 0.8, long: 8.8 };
// The table's middle and the cylinder's two ends along the hall.
const TABLE = { from: -151, to: -158 };
const TANK = { from: -159.6, to: -173.4, radius: 2 };
const { left, right, floor, roof, front, back } = HALL;

// One long side: a counter on many small feet over a dark gap, a leaning wall that
// ends low, ribs that grow out of the counter, and black panels between them.
function buildSide(welder, sign, start) {
  const { detail } = welder;
  const at = (x, y, z) => {
    return [sign * x, floor + y, z];
  };
  const run = (outline, from, to, look, options) => {
    drawOut(welder, outline.map(([x, y]) => {
      return [sign * x, floor + y];
    }), from, to, look, options);
  };
  const stage = back + STAGE.long;
  run([[right - 1.2, 0], [right - 1.2, 0.6]], start, stage, BLACK);
  run([[right - 1.2, 0.56], [right - 2.5, 0.6], [right - 2.62, 0.68], [right - 2.56, 0.78], [right - 2.4, 0.8], [right - 0.2, 0.84]], start, stage, PALE, { sharp: 0.5 });
  for (let z = start - 1; z > stage; z -= [5, 2.4, 1.2][detail]) {
    welder.bar(at(right - 2.4, 0.6, z), at(right - 1.7, 0, z - 0.25), 0.09, 0.16, FRAME, { up: [0, 0, 1] });
  }
  // The wall leans in from the counter to its low top; black channels follow.
  run([[right - 0.2, 0.84], [right - 0.1, 1.3], [right - 1.5, 3.4]], start, back, PANEL);
  run([[right - 1.5, 3.4], [right - 1.9, 3.5], [right - 2.2, 4.6], [right - 3, roof - floor]], start, back, GLOSS_BLACK);
  const spine = [[right - 1.7, 0.8, 1.7], [right - 0.75, 1.36, 1], [right - 1.9, 3.3, 0.8], [right - 2.3, 3.54, 0.9]];
  const foot = [[right - 0.2, 0.8], [right - 0.1, 1.3], [right - 1.46, 3.34], [right - 1.9, 3.6]];
  for (let z = start - 4; z > back + 1; z -= 6.2) {
    welder.skin(spine.map(([x, y, wide], index) => {
      const [outX, outY] = foot[index];
      const half = wide / 2;
      return [at(outX, outY, z + half + 0.2), at(x + 0.1, y, z + half), at(x, y, z + half - 0.16), at(x, y, z - half + 0.16), at(x + 0.1, y, z - half), at(outX, outY, z - half - 0.2)];
    }), RIB, { sharp: 0.62 });
    // The black panel in the bay behind this rib.
    const low = [right - 0.32, 1.52];
    const high = [right - 1.44, 3.18];
    welder.quad(at(low[0], low[1], z - 1.2), at(low[0], low[1], z - 5), at(high[0], high[1], z - 5), at(high[0], high[1], z - 1.2), GLOSS_BLACK);
    if (detail > 0) {
      const x = right - 2.2;
      welder.pipe([at(x, 0.8, z - 2), at(x - 0.04, 1.5, z - 2.1), at(x - 0.04, 1.6, z - 2.3), at(x - 0.04, 1.6, z - 3.8), at(x - 0.04, 1.5, z - 4), at(x, 0.8, z - 4.1)], 0.035, FRAME, 5);
    }
  }
}

// Two rows of pale glass tubes in black hoops along the black ceiling, and the lamps.
function buildCeiling(welder, start) {
  const { detail } = welder;
  const edge = right - 3;
  const sides = [6, 10, 14][detail];
  welder.quad([-edge, roof, start], [edge, roof, start], [edge, roof, back], [-edge, roof, back], { colour: [0.07, 0.075, 0.085], kind: KINDS.hull, open: 1 }, [[-edge, 0], [edge, 0], [edge, start - back], [-edge, start - back]]);
  for (const sign of [-1, 1]) {
    welder.bar([sign * 1.7, roof - 0.1, start - 1], [sign * 1.7, roof - 0.1, TABLE.to], 0.16, 0.2, BLACK, { hasEnds: true });
    for (let z = start - 1.4; z > TABLE.to; z -= 1.9) {
      welder.turned([sign * 1.05, roof - 0.36, z], [0, 0, -1], [[0, 0.02], [0.02, 0.24], [1.5, 0.24], [1.52, 0.02]], sides, lampLook([0.42, 0.74, 0.84], 0.17));
      welder.turned([sign * 1.05, roof - 0.36, z - 1.54], [0, 0, -1], [[0, 0.02], [0, 0.3], [0.32, 0.3], [0.32, 0.02]], sides, BLACK);
    }
  }
  for (let z = start - 3; z > TABLE.to; z -= 7.6) {
    welder.box([0, roof - 0.72, z], [2.9, 0.06, 0.14], lampLook([0.66, 1, 0.94], 0.6));
  }
  // Big white slabs of light over the cylinder, in dark rounded hoods.
  for (const [z, wide] of [[-154, 5], [-160.4, 6], [-168, 7]]) {
    welder.box([0, roof - 0.34, z], [wide + 0.5, 0.36, 1.9], GREY);
    welder.box([0, roof - 0.56, z], [wide, 0.1, 1.4], lampLook([0.9, 0.94, 1], 0.62));
  }
}

// The white table: a thick rounded slab on two broad feet in an oval pit, with a fat
// pipe that bends up out of it and into the cylinder.
function buildTable(welder) {
  const { detail } = welder;
  const pieces = 4 + detail * 4;
  const { from, to } = TABLE;
  const oval = (half, out, y) => {
    const list = [];
    for (const [z, way] of [[from + out, 1], [to - out, -1]]) {
      for (let piece = 0; piece <= pieces; piece += 1) {
        const angle = (piece / pieces) * Math.PI;
        list.push([way * Math.cos(angle) * half, y, z + way * Math.sin(angle) * 1.1]);
      }
    }
    return list;
  };
  // The pit's rim, its dark side and its floor.
  welder.skin([oval(3.9, 0.5, floor + 0.01), oval(3.7, 0.36, floor + 0.2), oval(3.4, 0.16, floor + 0.2), oval(3.3, 0.1, floor + 0.05)], RIB, { isRound: true, sharp: 0.6 });
  welder.skin([oval(3.32, 0.12, floor + 0.05), oval(0.4, -2, floor + 0.022)], GLOSS_BLACK, { isRound: true });
  // The slab, about 6 metres long and 3.6 wide.
  const high = floor + 1.3;
  const slab = [[2, 0, -0.32], [2.3, 0.16, -0.2], [2.36, 0.2, -0.04], [2.24, 0.12, 0.02], [0.3, -2.4, 0.03]].map(([half, out, up]) => {
    return oval(half, out, high + up);
  });
  welder.skin(slab, GLOSS_WHITE, { isRound: true, sharp: 0.5 });
  fillFlat(welder, slab[0], GREY);
  for (const z of [from - 1, to + 1]) {
    for (const sign of [-1, 1]) {
      welder.bar([sign * 1.6, high - 0.3, z], [sign * 1.95, floor + 0.03, z], 0.5, 0.12, PALE, { up: [0, 0, 1] });
    }
  }
  welder.box([0, floor + 0.5, (from + to) / 2], [2.4, 0.9, 4.4], GREY);
  // The pipe: up out of the slab, round a bend and on into the cylinder.
  const sides = [12, 18, 28][detail];
  const rows = [];
  const bends = [5, 9, 14][detail];
  const turn = 0.95;
  const middleZ = to + 1.7;
  const top = floor + 2.1;
  const ringAt = (angle) => {
    const line = [];
    for (let side = 0; side < sides; side += 1) {
      const around = (side / sides) * Math.PI * 2;
      const far = turn + Math.sin(around) * 0.72;
      line.push([Math.cos(around) * 0.72, top + Math.sin(angle) * far - turn + 0.6, middleZ - turn + Math.cos(angle) * far]);
    }
    return line;
  };
  rows.push(ringAt(0).map(([x, , z]) => {
    return [x, high, z];
  }));
  for (let index = 0; index <= bends; index += 1) {
    rows.push(ringAt((index / bends) * Math.PI * 0.5));
  }
  rows.push(rows[rows.length - 1].map(([x, y]) => {
    return [x, y, TANK.from - 0.2];
  }));
  welder.skin(rows, GLOSS_WHITE, { isRound: true, sharp: 0.4 });
}

// Fills a flat round outline from its middle.
function fillFlat(welder, line, look) {
  const middle = [0, 1, 2].map((axis) => {
    return line.reduce((sum, place) => {
      return sum + place[axis] / line.length;
    }, 0);
  });
  welder.skin([line, line.map(() => {
    return middle;
  })], look, {
    isRound: true,
    sheetAt([x, , z]) {
      return [x, z];
    },
  });
}

// The cylinder: dark and full of holes, thick as a room is high, with collars, caps
// and pipes, on a dark cradle.
function buildTank(welder) {
  const { detail } = welder;
  const sides = [18, 30, 48][detail];
  const { from, to, radius } = TANK;
  const long = from - to;
  const height = floor + radius + 0.06;
  const steel = { colour: [0.16, 0.165, 0.185], kind: KINDS.gloss, open: 1 };
  welder.turned([0, height, from], [0, 0, -1], [[0.12, 0.6], [0, 0.8], [0, 1.5], [0.2, 1.8], [0.6, radius - 0.04]], sides, RIB);
  welder.turned([0, height, from - 0.6], [0, 0, -1], [[0, radius - 0.04], [4.4, radius]], sides, HOLES);
  welder.turned([0, height, from - 5], [0, 0, -1], [[0, radius], [0.06, radius + 0.1], [0.8, radius + 0.1], [0.86, radius - 0.3], [2.6, radius - 0.3], [2.66, radius + 0.06], [3.3, radius + 0.06], [3.36, radius]], sides, steel);
  welder.turned([0, height, from - 8.36], [0, 0, -1], [[0, radius], [long - 9.4, radius]], sides, HOLES);
  welder.turned([0, height, to + 1.04], [0, 0, -1], [[0, radius], [0.06, radius + 0.1], [0.7, radius + 0.1], [0.9, radius - 0.3], [1, 0.02]], sides, steel);
  // Round the slim middle lie pale pipes.
  for (let index = 0; index < 5 + detail * 4; index += 1) {
    const angle = (index / (5 + detail * 4)) * Math.PI * 2;
    const x = Math.cos(angle) * (radius - 0.16);
    const y = height + Math.sin(angle) * (radius - 0.16);
    welder.pipe([[x, y, from - 5.8], [x, y, from - 7.7]], 0.13, LIGHT_PLATE, 6 + detail);
  }
  for (const [angle, z] of [[0.7, from - 2.4], [0.98, from - 2.4], [2.3, from - 10.4], [2.55, from - 10.4]]) {
    const way = [Math.cos(angle), Math.sin(angle), 0];
    welder.turned([way[0] * (radius - 0.02), height + way[1] * (radius - 0.02), z], way, [[0, 0.24], [0.3, 0.24], [0.36, 0.2], [0.36, 0.02]], 8 + detail * 4, LIGHT_PLATE);
  }
  for (const z of [from - 1.6, from - 5.4, from - 9.6, to + 0.7]) {
    welder.box([0, floor + 0.36, z], [3.4, 0.7, 0.9], BLACK);
  }
  // The white walkway beside it, on dark feet.
  welder.box([3.1, floor + 0.86, (from + to) / 2 - 0.4], [1.3, 0.12, long + 1.2], GLOSS_WHITE);
  for (const x of [2.48, 3.72]) {
    welder.box([x, floor + 0.76, (from + to) / 2 - 0.4], [0.08, 0.2, long + 1.2], GREY);
  }
  for (let z = from - 0.4; z > to - 0.6; z -= [5, 3.4, 2.4][detail]) {
    welder.bar([3.6, floor + 0.8, z], [2.7, floor, z], 0.14, 0.16, FRAME, { up: [0, 0, 1] });
    welder.bar([2.6, floor + 0.8, z], [3.6, floor, z], 0.1, 0.12, FRAME, { up: [0, 0, 1] });
  }
}

// The raised white stage over the full width, with slotted steps, a rail, crates, and
// the broad low door under a pink lamp.
function buildStage(welder) {
  const high = floor + STAGE.high;
  const edge = back + STAGE.long;
  const wide = right - 0.3;
  welder.quad([-wide, high, edge], [wide, high, edge], [wide, high, back], [-wide, high, back], PALE, [[-wide, 0], [wide, 0], [wide, STAGE.long], [-wide, STAGE.long]]);
  welder.quad([-wide, floor, edge - 0.3], [wide, floor, edge - 0.3], [wide, high - 0.2, edge - 0.3], [-wide, high - 0.2, edge - 0.3], BLACK);
  welder.box([0, high - 0.1, edge], [wide * 2 - 5, 0.18, 0.4], PALE);
  for (let x = -11; x <= 11; x += [3, 1.8, 1.1][welder.detail]) {
    welder.bar([x, high - 0.18, edge - 0.02], [x, floor, edge - 0.26], 0.1, 0.16, FRAME);
  }
  for (const x of [-5.4, 5.4]) {
    // Three slotted steps.
    for (const step of [0, 1, 2]) {
      const top = high - 0.2 * (step + 1);
      const z = edge + 0.4 + step * 0.42;
      welder.quad([x - 1.5, top, z + 0.2], [x + 1.5, top, z + 0.2], [x + 1.5, top, z - 0.2], [x - 1.5, top, z - 0.2], { ...FLOORS.slots, colour: [0.3, 0.31, 0.34] });
      welder.box([x, top - 0.06, z + 0.2], [3, 0.08, 0.05], GREY);
    }
    welder.quad([x - 1.4, high + 0.014, edge - 0.4], [x + 1.4, high + 0.014, edge - 0.4], [x + 1.4, high + 0.014, edge - 2.6], [x - 1.4, high + 0.014, edge - 2.6], { ...FLOORS.slots, colour: [0.3, 0.3, 0.33] });
  }
  // Low screens along the edge.
  for (const [x, z] of [[-10, 0.7], [-1.8, 0.7], [1.8, 0.7], [9, 0.7]]) {
    welder.railing([[x - 1.1, high, edge - z], [x + 1.1, high, edge - z]], GREY, { high: 1.05 });
    welder.box([x, high + 0.62, edge - z], [1.9, 0.6, 0.05], PALE);
  }
  for (const [x, up, z, size] of [[3.4, 0, 5.6, 1.9], [3.4, 1, 5.6, 1.9], [5.2, 0, 5.4, 1.4], [-6.4, 0, 3.4, 1.9], [-7.8, 0, 5, 1.4]]) {
    buildCrate(welder, x, high + up * 0.85, back + z, size, 1.3);
  }
  // The end wall leans over the door, with dark shoulders beside it.
  const blue = { colour: [0.24, 0.245, 0.31], kind: KINDS.gloss, open: 1 };
  welder.quad([-right, floor + 4, back + 0.9], [right, floor + 4, back + 0.9], [right, roof, back + 1.6], [-right, roof, back + 1.6], blue);
  welder.quad([-right, floor + 4, back + 0.9], [right, floor + 4, back + 0.9], [right, floor + 3.7, back + 0.1], [-right, floor + 3.7, back + 0.1], GLOSS_BLACK);
  for (const sign of [-1, 1]) {
    welder.skin([[sign * 5.4, 0], [sign * 4.9, 1], [sign * 5.4, 2.9]].map(([x, y]) => {
      return [[x, high + y, back + 1.7], [x + sign * 0.3, high + y, back + 1.8], [x + sign * 9, high + y, back + 1.2 - y * 0.1]];
    }), blue, { sharp: 0.8 });
    welder.skin([[sign * 5.4, 0], [sign * 4.9, 1], [sign * 5.4, 2.9]].map(([x, y]) => {
      return [[x, high + y, back + 1.7], [x - sign * 0.2, high + y, back]];
    }), BLACK);
  }
  buildWheelDoor(welder, { floor: high + 0.02, z: back, half: 4, high: 2.5, gap: 2.4, wall: { colour: [0.2, 0.14, 0.14], kind: KINDS.gloss, open: 1 }, frame: { colour: [0.36, 0.26, 0.26], kind: KINDS.gloss, open: 1 }, box: [-right, right, floor, roof] });
  welder.box([0, high + 2.98, back + 0.44], [5.6, 0.08, 0.1], lampLook([1, 0.34, 0.42], 1));
  welder.box([0, high + 0.02, back + 1.5], [9, 0.05, 2], { colour: [0.36, 0.25, 0.25], kind: KINDS.vents, open: 1 }, "bottom");
}

// White marks and plates on the floor, and dark grids in it.
function buildMarks(welder) {
  const ground = floor + 0.014;
  const flat = (corners, look) => {
    const [one, two, three, four] = corners.map(([x, z]) => {
      return [x, ground, z];
    });
    welder.quad(one, two, three, four, look);
  };
  // A white badge between arrows.
  flat([[-0.9, -141.6], [0.9, -141.6], [0.7, -142.3], [-0.7, -142.3]], PAINT);
  for (const sign of [-1, 1]) {
    for (const far of [1.1, 1.5, 1.9]) {
      flat([[sign * far, -141.7], [sign * (far + 0.26), -141.7], [sign * (far + 0.46), -141.95], [sign * (far + 0.2), -141.95]], PAINT);
      flat([[sign * (far + 0.2), -141.95], [sign * (far + 0.46), -141.95], [sign * (far + 0.26), -142.2], [sign * far, -142.2]], PAINT);
    }
    // Pale plates with cut corners along the cylinder.
    for (const [out, wide] of [[5.2, 0.7], [6.9, 1.5], [9.2, 0.7]]) {
      for (const from of [-157, -165.4]) {
        flat([[sign * (out - wide / 2), from - 0.6], [sign * (out + wide / 2), from], [sign * (out + wide / 2), from - 6.8], [sign * (out - wide / 2), from - 7.4]], LIGHT_PLATE);
      }
    }
  }
  for (const [x, z, wide, long] of [[-6.6, -140, 3, 1.6], [6.6, -140, 3, 1.6], [-6, -145.4, 2.4, 1.4]]) {
    flat([[x - wide / 2, z + long / 2], [x + wide / 2, z + long / 2], [x + wide / 2, z - long / 2], [x - wide / 2, z - long / 2]], { colour: [0.09, 0.095, 0.1], kind: KINDS.vents, open: 1 });
  }
}

function buildHangar(welder) {
  const start = front - 0.1;
  const strip = start - 5;
  welder.quad([left, floor, strip], [right, floor, strip], [right, floor, back], [left, floor, back], FLOOR, [[left, 0], [right, 0], [right, strip - back], [left, strip - back]]);
  // The bright strip of floor at the mouth, with a white edge.
  const low = floor - 0.012;
  welder.quad([left, low, start], [right, low, start], [right, low, strip], [left, low, strip], { colour: [0.88, 0.93, 0.92], kind: KINDS.gloss, open: 1 });
  welder.box([0, floor + 0.02, strip], [right * 2 - 5.4, 0.06, 0.24], GLOSS_WHITE, "bottom");
  buildSide(welder, -1, start);
  buildSide(welder, 1, start);
  buildCeiling(welder, start);
  buildTable(welder);
  buildTank(welder);
  buildStage(welder);
  buildMarks(welder);
  buildDoorway(welder, { middle: [0, floor + MOUTH.high / 2], half: [MOUTH.half, MOUTH.high / 2], round: 0.9, z: start, deep: 1.2, frame: PALE, wall: PANEL, box: [left, right, floor, roof] });
  // White crates in low stacks, away from the middle, and a long low box.
  const crates = [
    [3.6, 0, -140.4, 2.6, 1.2], [3.6, 1, -140.4, 2.6, 1.2], [-6.8, 0, -142.4, 1.9, 1.3], [-6.8, 1, -142.4, 1.9, 1.3], [-5, 0, -143, 1.2, 1.1], [7.6, 0, -143.6, 2.2, 1.3], [7.6, 1, -143.6, 2.2, 1.3],
    [-9, 0, -155, 1.9, 1.3], [9.4, 0, -160.6, 1.9, 1.3], [9.4, 1, -160.6, 1.9, 1.3],
  ];
  for (const [x, up, z, wide, deep] of crates) {
    buildCrate(welder, x, floor + up * 0.85, z, wide, deep);
  }
  for (let index = 0; index < 4 + welder.detail * 2; index += 1) {
    const sign = (index % 2) * 2 - 1;
    welder.box([sign * (right - 1.5), floor + 1.02, -138 - index * 4.4], [0.7, 0.4, 1], PALE);
  }
}

// The hall at its place in the station, along +x behind the mouth in the flank.
export function buildWhiteHall(welder) {
  welder.within(HALL.at, [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    buildHangar(welder);
  });
}

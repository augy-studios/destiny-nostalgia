// Explore: the first two rooms of the Morning Star: the lilac corridor from the
// arena, with its slatted ramp between white benches, and the long orange hall whose
// glossy floor curves up into slopes on both sides.
import { ROOMS } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, lampLook } from "./spacewalk-hull.js";
import { BLACK, FLOORS, RED_LAMP, buildClutter, buildDoorway, buildLeaves, roundedPlaces } from "./spacewalk-parts.js";
import { GLOSS_BLACK, GLOSS_ORANGE, GLOSS_WHITE, closeEnd, drawOut } from "./spacewalk-doors.js";

const LILAC_WHITE = { colour: [0.5, 0.49, 0.56], kind: KINDS.gloss, open: 1 };
const DIM_LILAC = { colour: [0.13, 0.125, 0.16], kind: KINDS.gloss, open: 1 };
const YELLOW = { colour: [1, 0.56, 0.08], kind: KINDS.gloss, open: 1 };
const BURNT = { colour: [0.74, 0.3, 0.05], kind: KINDS.gloss, open: 1 };
const CEILING = { colour: [0.25, 0.21, 0.19], kind: KINDS.hull, open: 1 };
const RECESS = { colour: [0.26, 0.18, 0.16], kind: KINDS.gloss, open: 1 };
const RED_PANE = { colour: [0.25, 0.03, 0.04], kind: KINDS.boards, open: 1 };
// The side of the orange hall: [out from the middle, up from the floor].
const SLOPE = [[5.2, 0], [6, 0.08], [6.7, 0.42], [7.9, 2], [8.5, 2.06]];
const UPPER = [[8.5, 2.06], [8.7, 2.12], [9, 3.1], [9, 3.8]];
const HIGH = 3.8;
// Where the way out of it lies, and how high its landing is.
export const ORANGE_END = { x: 36, step: 0.6 };

// A white bench beside the ramp, from one place along the way to another: its ends
// are rounded, and dark red panes are let into its top.
function buildBench(welder, sign, from, to) {
  const { detail } = welder;
  const outline = [[1.2, 0.02], [1.2, 0.5], [1.34, 0.7], [1.6, 0.76], [2.5, 0.82], [2.76, 0.74], [2.86, 0.5], [2.9, 0.02]];
  const rows = [];
  const pieces = 2 + detail * 2;
  for (const [end, way] of [[from, -1], [to, 1]]) {
    const list = [];
    for (let piece = 0; piece <= pieces; piece += 1) {
      const angle = (piece / pieces) * Math.PI * 0.5;
      list.push(outline.map(([x, y]) => {
        const middle = 2.05;
        return [sign * (middle + (x - middle) * (0.3 + 0.7 * Math.sin(angle))), 0.02 + (y - 0.02) * (0.7 + 0.3 * Math.sin(angle)), end + way * (1 - Math.cos(angle)) * 0.8];
      }));
    }
    if (way > 0) {
      list.reverse();
    }
    rows.push(...list);
  }
  welder.skin(rows, GLOSS_WHITE, { sharp: 0.6 });
  for (const line of [rows[0], rows[rows.length - 1]]) {
    closeEnd(welder, line, [sign * 2.05, 0.02], line[0][2], GLOSS_WHITE);
  }
  for (let z = from - 1.4; z > to + 3.4; z -= 4.2) {
    const pane = (out, up, wide, long, look) => {
      const [low, high] = [2.05 - wide / 2, 2.05 + wide / 2];
      const height = (x) => {
        return 0.76 + ((x - 1.6) / 0.9) * 0.06 + up;
      };
      welder.quad([sign * low, height(low), z - out], [sign * high, height(high), z - out], [sign * high, height(high), z - out - long], [sign * low, height(low), z - out - long], look);
    };
    pane(0, 0.02, 0.86, 3, BLACK);
    pane(0.24, 0.045, 0.6, 2.5, RED_PANE);
    if (detail > 0) {
      welder.bar([sign * 2.4, 0.87, z - 0.1], [sign * 2.4, 0.87, z - 2.9], 0.03, 0.02, lampLook([1, 0.66, 0.6], 0.6));
    }
  }
}

// The corridor from the arena's upper door, measured along its own -z.
export function buildFirst(welder) {
  const [left, right, front, back, floor, roof] = ROOMS.first;
  const { detail } = welder;
  const half = (front - back) / 2;
  const long = right - left;
  const high = roof - floor;
  welder.within([left, floor, (front + back) / 2], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    welder.quad([-half, 0, 0], [half, 0, 0], [half, 0, -long], [-half, 0, -long], { colour: [0.16, 0.15, 0.2], kind: KINDS.gloss, open: 1 });
    // The ramp: dark bars, one behind the other, that climb to the door.
    const count = [26, 44, 62][detail];
    const from = -2.6;
    const to = -long + 3.4;
    for (let index = 0; index < count; index += 1) {
      const share = (index + 0.5) / count;
      welder.box([0, 0.1 + share * 0.34, from + (to - from) * share], [2.2, 0.06, ((from - to) / count) * 0.44], DARK);
    }
    welder.quad([-1.1, 0.03, from], [1.1, 0.03, from], [1.1, 0.03, to], [-1.1, 0.03, to], { colour: [0.86, 0.84, 0.94], kind: KINDS.gloss, open: 1 });
    welder.box([0, 0.24, -long + 1.6], [half * 2 - 0.1, 0.48, 3.2], LILAC_WHITE);
    for (const sign of [-1, 1]) {
      welder.bar([sign * 1.16, 0.12, from], [sign * 1.16, 0.46, to], 0.12, 0.2, GLOSS_WHITE, { hasEnds: true });
      buildBench(welder, sign, from - 0.3, to + 0.2);
      // A dark gap behind the bench, then walls that lean out and in again.
      drawOut(welder, [[sign * 3.42, 0], [sign * 3.42, 1.1]], 0, -long, DIM_LILAC);
      drawOut(welder, [[sign * 3.42, 1.1], [sign * 3.1, 1.16], [sign * 3.06, 1.34], [sign * 3.44, 2.4]], 0, -long, LILAC_WHITE);
      drawOut(welder, [[sign * 3.44, 2.4], [sign * 3.3, 2.7], [sign * 2.2, 3.6]], 0, -long, DIM_LILAC);
      drawOut(welder, [[sign * 2.2, 3.6], [sign * 1.5, high - 0.2], [sign * 1.4, high]], 0, -long, LILAC_WHITE);
      for (let z = -4.6; z > -long + 4; z -= 6) {
        welder.box([sign * 3.26, 1.9, z - 1.6], [0.2, 0.5, 3.4], BLACK);
        welder.pipe([[sign * 3.2, 0.9, z], [sign * 3.2, 0.9, z - 4.6]], 0.11, FRAME, 6 + detail);
      }
    }
    welder.quad([-1.4, high, 0], [1.4, high, 0], [1.4, high, -long], [-1.4, high, -long], DIM_LILAC);
    // One long milky pane in the ceiling, in pieces.
    for (let z = -1.4; z > -long + 4; z -= 5) {
      welder.box([0, high - 0.05, z - 2.1], [1.9, 0.06, 4.2], lampLook([0.8, 0.72, 1], 0.3));
    }
    // The white rounded frame before the end.
    const pieces = 3 + detail * 3;
    const middle = [0, 2.3];
    welder.skin([
      roundedPlaces(middle, [3.6, 2.4], 0.8, -long + 3.3, pieces), roundedPlaces(middle, [2.9, 1.86], 0.9, -long + 3.4, pieces),
      roundedPlaces(middle, [2.8, 1.8], 0.9, -long + 2.9, pieces), roundedPlaces(middle, [3.6, 2.4], 0.8, -long + 2.7, pieces),
    ], GLOSS_WHITE, { isRound: true, sharp: 0.7 });
    // The door behind you stays shut; the one ahead is small and open.
    const wall = { colour: [0.34, 0.32, 0.4], kind: KINDS.gloss, open: 1 };
    buildDoorway(welder, { middle: [0, 1.75], half: [1.7, 1.72], round: 0.7, z: 0, deep: 0.7, frame: GLOSS_WHITE, wall, box: [-half, half, 0, high] });
    buildLeaves(welder, [0, 0.05, 0], 1.8, 3.4, GREY);
    welder.quad([-2.1, 0, 0.3], [2.1, 0, 0.3], [2.1, 3.8, 0.3], [-2.1, 3.8, 0.3], BLACK);
    // It meets the door of the orange hall and is a little wider than that one.
    buildDoorway(welder, { middle: [0, 1.58], half: [1.25, 1.15], round: 0.44, z: -long + 0.35, deep: 0.5, frame: GLOSS_WHITE, wall, box: [-half, half, 0, high] });
  });
}

// A dark frame of thin tubes that leans on two feet, as the guards leave behind.
function buildGuardFrame(welder, [x, y, z], turn, sign) {
  const line = [[-1.3, 1], [-1.15, 1.62], [1.2, 1.62], [1.2, 0.75], [0.6, 0.12], [-1, 0.12], [-1.3, 1]];
  welder.within([x, y, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 0.96, 0.28], [-Math.sin(turn), -0.28, Math.cos(turn)], () => {
    for (let index = 0; index < line.length - 1; index += 1) {
      const [oneX, oneY] = line[index];
      const [twoX, twoY] = line[index + 1];
      welder.bar([sign * oneX, oneY, 0], [sign * twoX, twoY, 0], 0.1, 0.12, BLACK, { hasEnds: true });
    }
    for (const foot of [-0.8, 0.7]) {
      welder.bar([foot, 0.12, 0], [foot, 0, -0.6], 0.12, 0.1, DARK, { hasEnds: true });
    }
    welder.box([sign * 1.2, 1.2, 0.08], [0.05, 0.3, 0.03], lampLook([1, 0.6, 0.3], 0.6));
  });
}

// One side of the orange hall. Between the stretches lie doors, and there the slope
// ends in flat cheeks.
function buildSlopes(welder, middle, floor, sign, stretches) {
  const place = ([out, up]) => {
    return [middle + sign * out, floor + up];
  };
  for (const [from, to] of stretches) {
    drawOut(welder, SLOPE.map(place), from, to, YELLOW, { sharp: 0.5 });
    drawOut(welder, UPPER.map(place), from, to, RECESS);
    const cheek = [...SLOPE, ...UPPER, [9, 0]].map(place);
    for (const z of [from, to]) {
      closeEnd(welder, cheek, place([8.2, 1]), z, BURNT);
    }
    // The lamp line on top of the slope, and what stands in the recess over it.
    const long = from - to - 0.6;
    if (long > 3) {
      welder.box([middle + sign * 8.02, floor + 2.12, (from + to) / 2], [0.06, 0.07, long], lampLook([1, 0.74, 0.52], 1));
      welder.box([middle + sign * 8.02, floor + 2.09, (from + to) / 2], [0.2, 0.03, long + 0.2], DARK);
      welder.truss([middle + sign * 8.55, floor + 2.75, from - 0.4], [middle + sign * 8.55, floor + 2.75, to + 0.4], { wide: 0.3, high: 0.7, bay: [6, 3, 1.6][welder.detail], thick: 0.08, strut: 0.05, look: { colour: [0.5, 0.36, 0.32], kind: KINDS.steel, open: 1 }, sides: "left" });
      buildClutter(welder, long * 0.7, 71 + sign, (along) => {
        return [middle + sign * 8.8, floor + 2.6, from - 0.8 - along * (long - 1)];
      }, "x", [RECESS, BLACK]);
    }
  }
}

// The long orange hall.
export function buildOrange(welder) {
  const [left, right, front, back, floor] = ROOMS.orange;
  const { detail } = welder;
  const middle = (left + right) / 2;
  const [pitFrom, pitTo] = [299, 268];
  const landing = back + 3;
  const foot = back + 7.4;
  // The floor round the sunken grid.
  const plate = (fromX, toX, fromZ, toZ, look = GLOSS_ORANGE) => {
    welder.quad([fromX, floor, fromZ], [toX, floor, fromZ], [toX, floor, toZ], [fromX, floor, toZ], look, [[fromX, fromZ], [toX, fromZ], [toX, toZ], [fromX, toZ]]);
  };
  plate(middle - 5.2, middle - 1.2, front, back);
  plate(middle + 1.2, middle + 5.2, front, back);
  plate(middle - 1.2, middle + 1.2, front, pitFrom);
  plate(middle - 1.2, middle + 1.2, pitTo, back);
  welder.quad([middle - 1.2, floor - 0.4, pitFrom], [middle + 1.2, floor - 0.4, pitFrom], [middle + 1.2, floor - 0.4, pitTo], [middle - 1.2, floor - 0.4, pitTo], { colour: [0.44, 0.38, 0.36], kind: KINDS.slots, open: 1 }, [[0, 0], [0, 2.4], [31, 2.4], [31, 0]]);
  welder.quad([middle - 1.2, floor - 0.6, pitFrom], [middle + 1.2, floor - 0.6, pitFrom], [middle + 1.2, floor - 0.6, pitTo], [middle - 1.2, floor - 0.6, pitTo], BLACK);
  for (const sign of [-1, 1]) {
    const x = middle + sign * 1.2;
    welder.quad([x, floor, pitFrom], [x, floor, pitTo], [x, floor - 0.62, pitTo], [x, floor - 0.62, pitFrom], BLACK);
    welder.box([x - sign * 0.14, floor - 0.12, (pitFrom + pitTo) / 2], [0.24, 0.2, pitFrom - pitTo], { colour: [0.2, 0.17, 0.17], kind: KINDS.vents, open: 1 });
  }
  for (const z of [pitFrom, pitTo]) {
    welder.quad([middle - 1.2, floor, z], [middle + 1.2, floor, z], [middle + 1.2, floor - 0.62, z], [middle - 1.2, floor - 0.62, z], BLACK);
  }
  // Thin dark joints over the floor, which break its shine.
  for (let z = front - 4; z > foot; z -= 7.5) {
    for (const sign of [-1, 1]) {
      welder.box([middle + sign * 3.25, floor + 0.004, z], [3.8, 0.014, 0.035], BLACK, "bottom");
    }
  }
  // The slopes, with gaps for the way in, the small door to the tunnel and the wide
  // low opening into the dark hall.
  const doors = [[left, 300.5, 2, -1], [right, 299, 2, 1], [right, 271, 4.6, 1]];
  buildSlopes(welder, middle, floor, -1, [[front, 302.5], [298.5, back]]);
  buildSlopes(welder, middle, floor, 1, [[front, 301], [297, 275.6], [266.4, back]]);
  for (const [x, at, half, sign] of doors) {
    plate(Math.min(x, middle + sign * 5.2), Math.max(x, middle + sign * 5.2), at + half, at - half);
    welder.within([x, floor, at], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
      let opening = { middle: [0, 1.3], half: [1.3, 1.25], round: 0.42 };
      if (half > 4) {
        opening = { middle: [0, 1.3], half: [4, 1.28], round: 0.5 };
      }
      if (sign < 0) {
        // The ramp behind it ends at 0.48: the step stays under that, the frame over it.
        opening = { middle: [0, 1.59], half: [1.2, 1.09], round: 0.4 };
        welder.box([0, 0.23, -0.6], [3.4, 0.46, 1.2], BURNT);
      }
      // The far wall of the corridor before it ends right here.
      let z = 0;
      if (sign < 0) {
        z = -0.02;
      }
      buildDoorway(welder, { ...opening, z, deep: 0.8, frame: YELLOW, wall: BURNT, box: [-half, half, 0, HIGH] });
      welder.box([0, 3, -sign * -0.3], [half * 1.1, 0.12, 0.1], BLACK);
    });
  }
  // The ceiling: a low dark slab with darker channels beside it.
  drawOut(welder, [[middle - 9, floor + HIGH], [middle - 5.4, floor + HIGH], [middle - 4.8, floor + 3.1], [middle + 4.8, floor + 3.1], [middle + 5.4, floor + HIGH], [middle + 9, floor + HIGH]], front, back, CEILING);
  for (let z = front - 2.4; z > back + 1; z -= [9, 6, 4.4][detail]) {
    welder.box([middle, floor + 3.04, z], [9.4, 0.14, 0.4], DARK);
    for (const sign of [-1, 1]) {
      welder.box([middle + sign * 7.1, floor + 3.5, z], [3.6, 0.4, 0.3], DARK);
    }
  }
  for (const [x, z] of [[-2.6, 288], [2.8, 276]]) {
    welder.box([middle + x, floor + 3.06, z], [0.16, 0.05, 1.5], lampLook([1, 0.72, 0.5], 0.8));
  }
  // Tilted black blocks on the left, and the frames the guards left behind.
  for (const [x, z, turn] of [[-4.3, 290.6, 0.3], [-4.9, 287.4, 0.5], [-4.4, 272.6, -0.2]]) {
    welder.within([middle + x, floor + 1, z], [Math.cos(turn), 0.2, Math.sin(turn)], [-0.2 * Math.cos(turn), 1, -0.2 * Math.sin(turn)], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      welder.box([0, 0, 0], [0.8, 1.7, 1.5], GLOSS_BLACK);
      welder.box([0.42, 0.2, 0], [0.06, 0.9, 1], BLACK);
      welder.box([0, -0.9, 0], [1, 0.14, 1.7], DARK);
    });
  }
  buildGuardFrame(welder, [middle - 4.1, floor, 282], 0.2, 1);
  buildGuardFrame(welder, [middle + 4, floor, 281], -0.24, -1);
  buildGuardFrame(welder, [middle + 4.2, floor, 294], 0.3, -1);
  // The ramp of ten bars up to the landing before the end wall.
  const { step } = ORANGE_END;
  welder.quad([middle - 5.2, floor + step, landing], [middle + 5.2, floor + step, landing], [middle + 5.2, floor + step, back], [middle - 5.2, floor + step, back], GLOSS_ORANGE);
  welder.quad([middle - 5.2, floor, landing], [middle + 5.2, floor, landing], [middle + 5.2, floor + step, landing], [middle - 5.2, floor + step, landing], BURNT);
  for (let index = 0; index < 10; index += 1) {
    const share = (index + 0.5) / 10;
    welder.box([middle, floor + 0.08 + share * step, foot + (landing - foot) * share], [3.4, 0.09, 0.24], DARK);
  }
  for (const sign of [-1, 1]) {
    welder.bar([middle + sign * 1.76, floor + 0.05, foot], [middle + sign * 1.76, floor + step, landing], 0.12, 0.2, BLACK, { hasEnds: true });
  }
  // The end walls, both orange, with dark slots and a lamp on each side of the door.
  welder.quad([left, floor, front], [right, floor, front], [right, floor + HIGH, front], [left, floor + HIGH, front], BURNT, [[0, 0], [18, 0], [18, HIGH], [0, HIGH]]);
  buildDoorway(welder, { middle: [ORANGE_END.x, floor + step + 1.16], half: [1.25, 1.12], round: 0.4, z: back, deep: 0.8, frame: YELLOW, wall: GLOSS_ORANGE, box: [left, right, floor, floor + HIGH] });
  for (const sign of [-1, 1]) {
    welder.box([middle + sign * 2.4, floor + 1.9, back + 0.03], [0.14, 0.9, 0.05], BLACK);
    welder.box([middle + sign * 3.4, floor + 0.95, back + 0.03], [1, 0.12, 0.05], BLACK);
    welder.box([middle + sign * 4.3, floor + 2.44, back + 0.06], [1.5, 0.08, 0.1], lampLook([1, 0.8, 0.6], 0.8));
    for (const up of [0, 0.12, 0.24]) {
      welder.box([middle + sign * 6.4, floor + 2.3 + up, back + 1.2 + up], [1.1, 0.03, 0.05], lampLook([1, 0.5, 0.3], 0.8));
    }
  }
  buildNeck(welder, back, floor);
}

// The short neck between the orange hall and the cream corridor.
function buildNeck(welder, back, floor) {
  const [corridorLeft, right, front] = ROOMS.third;
  const { x, step } = ORANGE_END;
  const bay = (right - corridorLeft) / 12;
  // The corridor has a door in the same place: this one is a little wider.
  buildDoorway(welder, { middle: [x, floor + 1.75], half: [1.75, 1.77], round: 0.74, z: front, deep: 0.6, frame: LILAC_WHITE, wall: GREY, box: [right - bay * 5, right - bay * 2, floor, 2.9] });
  for (const side of [-1.86, 1.86]) {
    welder.quad([x + side, floor, back], [x + side, floor, front], [x + side, floor + 3.6, front], [x + side, floor + 3.6, back], RECESS);
  }
  welder.quad([x - 1.86, floor + 3.6, back], [x + 1.86, floor + 3.6, back], [x + 1.86, floor + 3.6, front], [x - 1.86, floor + 3.6, front], DARK);
  welder.quad([x - 1.86, floor + step, back], [x + 1.86, floor + step, back], [x + 1.86, floor + 0.03, front], [x - 1.86, floor + 0.03, front], FLOORS.mesh);
  // Under the net all is dark.
  welder.quad([x - 1.9, floor - 0.03, back + 0.1], [x + 1.9, floor - 0.03, back + 0.1], [x + 1.9, floor - 0.03, front - 0.3], [x - 1.9, floor - 0.03, front - 0.3], BLACK);
  welder.box([x, floor + 3.5, front + 1], [1.2, 0.08, 0.2], RED_LAMP);
}

// Explore: the cream corridor on the Morning Star that leads from the hall with the
// orange cylinder to the airlock: white panels that lean back, dark screens above
// them, an orange line on the floor, and the room where it turns.
import { ROOMS } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, lampLook } from "./spacewalk-hull.js";
import {
  BLACK, BOARD, FLOORS, ORANGE, PAINT, PALE, RED_LAMP, WARM, WHITE_LAMP, buildClutter, buildConsole, buildCrate, buildDoorway,
} from "./spacewalk-parts.js";

const CREAM = { colour: [0.74, 0.68, 0.64], kind: KINDS.hull, open: 1 };
const SCREEN = { colour: [0.012, 0.012, 0.016], kind: KINDS.steel, open: 1 };
// The side of the corridor, from the floor up: [out from the middle's far side, up].
const PROFILE = [[1, 0], [0.96, 0.34], [0.2, 1.5], [0.04, 1.78], [0.3, 3.1], [1.1, 4.1], [1.7, 4.5]];

// One bay of a side, `sign` tells which. `at` turns [out, up, along] into a place.
function buildBay(welder, at, from, to) {
  const { detail } = welder;
  const looks = [BLACK, PAINT, PALE, DARK, CREAM, CREAM];
  PROFILE.slice(0, -1).forEach(([out, up], index) => {
    const [nextOut, nextUp] = PROFILE[index + 1];
    welder.quad(at(out, up, from), at(out, up, to), at(nextOut, nextUp, to), at(nextOut, nextUp, from), looks[index], [[from, up], [to, up], [to, nextUp], [from, nextUp]]);
  });
  // The dark screens lean out over the white panels, with a line of light below.
  const middle = (from + to) / 2;
  const half = Math.abs(from - to) / 2 - 0.5;
  welder.quad(at(0.2, 1.9, middle + half), at(0.2, 1.9, middle - half), at(0.44, 2.96, middle - half), at(0.44, 2.96, middle + half), SCREEN);
  welder.quad(at(0.26, 2.1, middle + half * 0.5), at(0.26, 2.1, middle - half * 0.3), at(0.44, 2.7, middle - half * 0.3), at(0.44, 2.7, middle + half * 0.5), BOARD);
  welder.box(at(0.2, 1.82, middle), [0.12, 0.06, half * 1.9], lampLook([1, 0.9, 0.82], 0.7));
  // A white frame with round shoulders at the end of the bay.
  const rows = PROFILE.map(([out, up]) => {
    return [at(out - 0.1, up, to + 0.3), at(out + 0.22, up, to + 0.24), at(out + 0.22, up, to - 0.24), at(out - 0.1, up, to - 0.3)];
  });
  welder.skin(rows, PAINT, { sharp: 0.6 });
  if (detail > 0) {
    welder.box(at(0.5, 1, middle), [0.1, 0.16, 0.7], GREY);
    welder.box(at(0.44, 1.2, middle + 0.9), [0.1, 0.1, 0.3], lampLook([1, 0.45, 0.12], 0.9));
    welder.pipe([at(1.5, 4.1, from), at(1.5, 4.1, to)], 0.09, FRAME, 6);
  }
}

// The corridor along its own -z, from the wall at z = 0. `gap` is the stretch of its
// right side with the door to the orange room.
function buildLong(welder, half, long, gap) {
  const bays = Math.round(long / 3.3);
  const deep = long / bays;
  welder.quad([-half, 0, 0], [half, 0, 0], [half, 0, -long], [-half, 0, -long], CREAM, [[-half, 0], [half, 0], [half, long], [-half, long]]);
  welder.quad([-0.46, 0.02, 0], [0.46, 0.02, 0], [0.46, 0.02, -long], [-0.46, 0.02, -long], ORANGE, [[0, 0], [0.92, 0], [0.92, long], [0, long]]);
  for (const x of [-0.52, 0.52]) {
    welder.box([x, 0.02, -long / 2], [0.05, 0.03, long], BLACK, "bottom");
  }
  for (const sign of [-1, 1]) {
    const at = (out, up, along) => {
      return [sign * (half - out), up, along];
    };
    for (let bay = 0; bay < bays; bay += 1) {
      const from = -bay * deep;
      const to = from - deep;
      if (sign !== gap[0] || to >= gap[1] - 0.01 || from <= gap[2] + 0.01) {
        buildBay(welder, at, from, to);
      }
    }
  }
  const top = 4.5;
  welder.quad([-half + 1.7, top, 0], [half - 1.7, top, 0], [half - 1.7, top, -long], [-half + 1.7, top, -long], DARK);
  for (let z = -deep / 2; z > -long; z -= deep) {
    welder.box([0, top - 0.08, z], [1.7, 0.14, deep * 0.66], GREY);
    welder.box([0, top - 0.18, z], [1.3, 0.08, deep * 0.6], lampLook([1, 0.93, 0.86], 0.95));
  }
}

// The room at its end, where the way turns to the airlock.
function buildTurn(welder) {
  const [left, right, front, back, floor, roof] = ROOMS.cream;
  const { detail } = welder;
  const wide = right - left;
  const long = front - back;
  welder.quad([left, floor, front], [right, floor, front], [right, floor, back], [left, floor, back], CREAM, [[left, 0], [right, 0], [right, long], [left, long]]);
  // The orange line runs on to the middle and turns to the airlock.
  welder.box([3.2, floor + 0.02, 253], [5.6, 0.03, 0.92], ORANGE, "bottom");
  welder.box([0.4, floor + 0.02, 250], [0.92, 0.03, 6.9], ORANGE, "bottom");
  // A sunk step of slits with a pale rim, before the orange wall.
  welder.box([left + 1.9, floor + 0.03, 253], [2.3, 0.06, 8.6], BLACK, "bottom");
  welder.quad([left + 0.9, floor + 0.09, 257], [left + 2.9, floor + 0.09, 257], [left + 2.9, floor + 0.09, 249], [left + 0.9, floor + 0.09, 249], FLOORS.slots, [[0, 0], [0, 2], [8, 2], [8, 0]]);
  for (const x of [left + 0.76, left + 3.04]) {
    welder.box([x, floor + 0.08, 253], [0.22, 0.16, 8.7], PAINT, "bottom");
  }
  welder.quad([left, floor, front], [left, floor, back], [left, roof, back], [left, roof, front], ORANGE, [[0, 0], [long, 0], [long, roof - floor], [0, roof - floor]]);
  for (const z of [257, 253, 249]) {
    welder.box([left + 0.3, floor + 2.5, z], [0.6, 5, 0.7], PAINT);
    welder.box([left + 0.2, floor + 1.4, z - 2], [0.4, 1.6, 2.2], { ...ORANGE, open: 0.8 });
    welder.box([left + 0.42, floor + 1.5, z - 2], [0.06, 1, 1.4], BLACK);
    welder.box([left + 0.3, floor + 3.4, z - 2], [0.3, 0.1, 2], WHITE_LAMP);
  }
  // The front side: a white bench under a leaning panel with a dark screen.
  welder.quad([left, floor, front], [right, floor, front], [right, roof, front], [left, roof, front], CREAM);
  welder.box([1.2, floor + 0.5, front - 0.6], [8, 0.9, 1.1], PAINT);
  welder.box([1.2, floor + 0.2, front - 1.16], [7.6, 0.24, 0.1], BLACK);
  welder.quad([-2.6, floor + 1.4, front - 0.12], [5, floor + 1.4, front - 0.12], [5, floor + 3.2, front - 0.6], [-2.6, floor + 3.2, front - 0.6], SCREEN);
  welder.box([1.2, floor + 1.24, front - 0.24], [7.6, 0.08, 0.14], lampLook([1, 0.9, 0.82], 0.7));
  for (const x of [-3, 1.2, 5.4]) {
    welder.box([x, floor + 2.5, front - 0.3], [0.6, 5, 0.7], PAINT);
  }
  // Beside the way to the airlock.
  for (const [fromX, toX] of [[left, -3.3], [4.1, right + 0.1]]) {
    welder.quad([fromX, floor, back], [toX, floor, back], [toX, roof, back], [fromX, roof, back], WARM);
  }
  // The wall with the way in from the corridor.
  welder.within([right, 0, 253], [0, 0, -1], [0, 1, 0], [1, 0, 0], () => {
    buildDoorway(welder, { middle: [0, floor + 2], half: [2.3, 2], round: 0.8, z: 0.02, deep: 0.9, frame: PAINT, wall: CREAM, box: [253 - front, 253 - back, floor, roof] });
  });
  welder.quad([left, roof, front], [right, roof, front], [right, roof, back], [left, roof, back], DARK);
  // Over the low way into the airlock.
  welder.quad([-3.3, 2.1, back], [4.1, 2.1, back], [4.1, roof, back], [-3.3, roof, back], WARM);
  for (const x of [-3, 0.4, 3.8]) {
    welder.pipe([[x, roof - 0.26, front], [x, roof - 0.26, back]], 0.14, FRAME, 6 + detail * 2);
  }
  welder.box([0.4, roof - 0.12, 253], [wide * 0.4, 0.14, 5.4], GREY);
  welder.box([0.4, roof - 0.21, 253], [wide * 0.34, 0.06, 5], lampLook([1, 0.92, 0.84], 0.95));
  buildCrate(welder, 4.4, floor, 249.2, 1.6, 1.3);
  buildCrate(welder, 4.5, floor + 0.85, 249.2, 1.3, 1.1);
  welder.within([4.9, floor, 256.6], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    buildConsole(welder, [0, 0, 0], 1.6, 2);
  });
  buildClutter(welder, 12, 73, (along, up) => {
    return [-4 + along * 9, floor + 3.6 + up * 1, front - 0.2];
  }, "z", [GREY, BLACK, PALE]);
  welder.box([0.4, floor + 4.2, back + 0.2], [1.6, 0.12, 0.2], RED_LAMP);
}

// The side that has no panels: a wall with the door to the orange room.
function buildSideDoor(welder) {
  const [left, right, front, , floor] = ROOMS.third;
  const bay = (right - left) / 12;
  const from = right - bay * 5;
  const to = right - bay * 2;
  welder.within([36, 0, front], [-1, 0, 0], [0, 1, 0], [0, 0, -1], () => {
    buildDoorway(welder, { middle: [0, floor + 1.75], half: [1.7, 1.72], round: 0.7, z: 0.04, deep: 0.5, frame: PAINT, wall: CREAM, box: [36 - to, 36 - from, floor, floor + 4.5] });
    welder.box([0, floor + 3.9, 0.2], [2.4, 0.12, 0.2], WHITE_LAMP);
  });
  for (const x of [from, to]) {
    welder.skin([PROFILE.map(([out, up]) => {
      return [x, floor + up, front - out];
    }), PROFILE.map(([, up]) => {
      return [x, floor + up, front];
    })], PAINT, {
      sheetAt([, up, along]) {
        return [along, up];
      },
    });
  }
  welder.quad([from, floor + 4.5, front], [to, floor + 4.5, front], [to, floor + 4.5, front - 1.7], [from, floor + 4.5, front - 1.7], DARK);
}

export function buildCream(welder) {
  const [left, right, front, back, floor] = ROOMS.third;
  buildSideDoor(welder);
  // Towards -x, so the door from the orange room is on its right.
  welder.within([right, floor, (front + back) / 2], [0, 0, -1], [0, 1, 0], [1, 0, 0], () => {
    buildLong(welder, (front - back) / 2, right - left, [-1, 33 - right + 3.3, 33 - right - 3.3]);
  });
  buildTurn(welder);
}

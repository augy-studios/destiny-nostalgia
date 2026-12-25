// Explore: the way out of the arena on the Morning Star: a corridor between walls
// of slatted light, the long orange room with its shield frames, and at the end of
// the way inside the airlock that opens under the station. Between them lie the hall
// with the cylinder (spacewalk-inside.js) and the cream corridor (spacewalk-cream.js).
import { AIRLOCK, ROOMS } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, RUST, WHITE, deeper, lampLook } from "./spacewalk-hull.js";
import {
  BLACK, BOARD, HAZARD, LIGHT, ORANGE, PAINT, PALE, RED_LAMP, WARM, WHITE_LAMP, buildClutter, buildConsole, buildCrate, buildDoorway, buildLeaves, buildTank,
} from "./spacewalk-parts.js";

const SLATS = { colour: [0.86, 0.92, 1], kind: KINDS.slats, open: 0.55 };
const ROSY_SLATS = { colour: [1, 0.62, 0.5], kind: KINDS.slats, open: 0.5 };
const MESH = { colour: [0.24, 0.25, 0.27], kind: KINDS.mesh, open: 1 };
const GRID = { colour: [0.16, 0.17, 0.19], kind: KINDS.slots, open: 1 };
const HUMP = { colour: [0.72, 0.73, 0.76], kind: KINDS.hull, open: 1 };

// A corridor along -z from z = 0, its floor at y = 0. `gap` is a stretch of its
// left or right side that stays open for a door: [side, from, to].
function buildCorridor(welder, { half, high, long, slats, gap = null }) {
  const { detail } = welder;
  // Grids in the middle, dark plates under the rails.
  welder.quad([-half, 0, 0], [half, 0, 0], [half, 0, -long], [-half, 0, -long], BLACK);
  welder.quad([-half * 0.55, 0.03, 0], [half * 0.55, 0.03, 0], [half * 0.55, 0.03, -long], [-half * 0.55, 0.03, -long], MESH, [[0, 0], [half, 0], [half, long], [0, long]]);
  for (const sign of [-1, 1]) {
    welder.bar([sign * half * 0.55, 0.06, 0], [sign * half * 0.55, 0.06, -long], 0.12, 0.12, FRAME);
    // The side in bays, so that a door can take the place of some.
    const bays = Math.round(long / 3);
    const deep = long / bays;
    for (let bay = 0; bay < bays; bay += 1) {
      const from = -bay * deep;
      const to = from - deep;
      const middle = (from + to) / 2;
      if (gap !== null && gap[0] === sign && middle < gap[1] && middle > gap[2]) {
        continue;
      }
      const at = (x, y, z) => {
        return [sign * x, y, z];
      };
      // Lit slits behind the ribs, over a row of rounded humps.
      welder.quad(at(half, 1.1, from), at(half, 1.1, to), at(half - 0.3, high - 0.7, to), at(half - 0.3, high - 0.7, from), slats, [[0, 0], [deep, 0], [deep, high - 1.8], [0, high - 1.8]]);
      const rows = [];
      const pieces = [3, 5, 8][detail];
      for (let piece = 0; piece <= pieces; piece += 1) {
        const angle = (piece / pieces) * Math.PI;
        const reach = half - 0.34 - Math.sin(angle) * 0.5;
        const top = 0.55 + Math.sin(angle) * 0.6;
        const z = middle + Math.cos(angle) * deep * 0.46;
        rows.push([at(half, top, z), at(reach + 0.16, top, z), at(reach, top - 0.16, z), at(reach + 0.1, 0.12, z), at(half, 0.05, z)]);
      }
      welder.skin(rows, HUMP, { sharp: 0.5 });
      welder.bar(at(half - 0.1, 0, to), at(half - 0.42, high - 0.6, to), 0.34, 0.4, PALE, { up: [0, 0, 1] });
      welder.bar(at(half - 0.42, high - 0.6, to), at(half * 0.45, high - 0.08, to), 0.34, 0.3, PALE, { up: [0, 0, 1] });
      welder.box(at(half - 0.5, 1.5, to), [0.1, 0.6, 0.18], RED_LAMP);
      if (detail > 0) {
        welder.box(at(half - 0.2, 1.6, middle + 0.7), [0.24, 0.7, 0.9], GREY);
        welder.box(at(half - 0.36, 1.7, middle + 0.7), [0.06, 0.2, 0.5], lampLook([0.5, 0.86, 1], 0.7));
      }
    }
    // Rails on posts in front of the humps, and pipes under the ceiling.
    let stretches = [[0, -long]];
    if (gap !== null && gap[0] === sign) {
      stretches = [[0, gap[1] + 0.3], [gap[2] - 0.3, -long]].filter(([from, to]) => {
        return from - to > 1;
      });
    }
    for (const [from, to] of stretches) {
      welder.railing([[sign * (half - 1.1), 0, from], [sign * (half - 1.1), 0, to]], LIGHT, { high: 1 });
    }
    for (const [x, y, radius] of [[half - 0.7, high - 0.42, 0.14], [half - 1.05, high - 0.24, 0.09]]) {
      welder.pipe([[sign * x, y, 0], [sign * x, y, -long]], radius, FRAME, 5 + detail * 2);
    }
    welder.quad([sign * (half - 0.3), high - 0.7, 0], [sign * (half - 0.3), high - 0.7, -long], [sign * half * 0.5, high, -long], [sign * half * 0.5, high, 0], GREY);
  }
  welder.quad([-half * 0.5, high, 0], [half * 0.5, high, 0], [half * 0.5, high, -long], [-half * 0.5, high, -long], DARK);
  for (let z = -1.6; z > -long + 1; z -= 3) {
    welder.box([0, high - 0.1, z], [half * 0.7, 0.12, 0.7], GREY);
    welder.box([0, high - 0.19, z], [half * 0.6, 0.06, 0.4], WHITE_LAMP);
  }
}

// The end of a corridor: a wall with a round-cornered doorway and a lamp over it.
// `way` is +1 when the corridor lies on the side of the bigger z.
function buildCorridorEnd(welder, { half, high }, z, way, isOpen = true) {
  const box = [-half, half, 0, high];
  buildDoorway(welder, { middle: [0, 1.75], half: [1.7, 1.72], round: 0.7, z, deep: 0.7, frame: PALE, wall: GREY, box });
  welder.box([0, 3.8, z + way * 0.4], [2, 0.14, 0.2], WHITE_LAMP);
  welder.box([2.4, 1.7, z + way * 0.2], [0.5, 0.7, 0.2], BLACK);
  welder.box([2.4, 1.8, z + way * 0.32], [0.3, 0.1, 0.06], RED_LAMP);
  if (!isOpen) {
    buildLeaves(welder, [0, 0.05, z], 1.8, 3.4, GREY);
  }
}

// The long orange room.
function buildOrange(welder) {
  const [left, right, front, back, floor, roof] = ROOMS.orange;
  const { detail } = welder;
  const middle = (left + right) / 2;
  const long = front - back;
  // The sunk grid down the middle, with a rim and lamps in it, over a dark ground.
  const wide = 2.6;
  for (const [fromX, toX, fromZ, toZ] of [[left, middle - wide, front, back], [middle + wide, right, front, back], [middle - wide, middle + wide, front, front - 5], [middle - wide, middle + wide, back + 8, back]]) {
    welder.quad([fromX, floor, fromZ], [toX, floor, fromZ], [toX, floor, toZ], [fromX, floor, toZ], ORANGE, [[fromX, fromZ], [toX, fromZ], [toX, toZ], [fromX, toZ]]);
  }
  welder.quad([middle - wide, floor - 0.3, front - 5], [middle + wide, floor - 0.3, front - 5], [middle + wide, floor - 0.3, back + 8], [middle - wide, floor - 0.3, back + 8], BLACK);
  welder.quad([middle - wide, floor + 0.03, front - 5], [middle + wide, floor + 0.03, front - 5], [middle + wide, floor + 0.03, back + 8], [middle - wide, floor + 0.03, back + 8], GRID, [[0, 0], [2 * wide, 0], [2 * wide, long - 13], [0, long - 13]]);
  for (const sign of [-1, 1]) {
    welder.bar([middle + sign * wide, floor + 0.06, front - 5], [middle + sign * wide, floor + 0.06, back + 8], 0.3, 0.16, BLACK, { hasEnds: true });
    welder.box([middle + sign * (wide - 0.4), floor + 0.05, (front + back) / 2], [0.1, 0.06, long - 16], lampLook([1, 0.86, 0.74], 0.7));
  }
  for (const z of [front - 5, back + 8]) {
    welder.box([middle, floor + 0.06, z], [wide * 2 + 0.3, 0.16, 0.3], HAZARD);
  }
  // Leaning sides: orange below, pale above, with bent ribs.
  const profile = [[0, 0], [0.1, 0.9], [1.3, 1.3], [0.7, 4], [1.8, 5.3], [3.6, 6]];
  for (const [side, sign] of [[left, 1], [right, -1]]) {
    const at = (x, y, z) => {
      return [side + sign * x, floor + y, z];
    };
    const stretches = [];
    if (sign === 1) {
      // The door from the first corridor, and a low dark opening further on.
      stretches.push([297.6, 283.4], [274.6, back]);
    } else {
      // The door to the hall with the cylinder.
      stretches.push([front, 273.4], [266.6, back]);
    }
    for (const [from, to] of stretches) {
      welder.skin([from, to].map((z) => {
        return profile.map(([x, y]) => {
          return at(x, y, z);
        });
      }), PALE, {
        sharp: 0.85,
        lookAt(row, column) {
          if (column < 2) {
            return ORANGE;
          }
          if (column === 2) {
            return { colour: [0.6, 0.57, 0.56], kind: KINDS.hull, open: 1 };
          }
          return PALE;
        },
      });
      for (let z = from - 1.4; z > to + 0.6; z -= [6, 4, 4][detail]) {
        for (let index = 2; index < profile.length - 1; index += 1) {
          const [oneX, oneY] = profile[index];
          const [twoX, twoY] = profile[index + 1];
          welder.bar(at(oneX + 0.16, oneY, z), at(twoX + 0.16, twoY, z), 0.5, 0.5, PAINT, { up: [0, 0, 1], hasEnds: true });
        }
        welder.box(at(1.1, 2.6, z - 2), [0.2, 1.1, 1.8], BLACK);
        welder.box(at(1.24, 2.7, z - 2), [0.06, 0.12, 1.2], lampLook([1, 0.8, 0.6], 0.8));
      }
    }
  }
  // The low opening on the left: a dark store under a thick orange lintel.
  welder.box([left + 1.2, floor + 4.4, 279], [2.6, 3.4, 9], ORANGE);
  welder.box([left + 1.2, floor + 2.66, 279], [2.5, 0.12, 8], RED_LAMP);
  welder.quad([left - 5, floor + 0.01, 283.4], [left, floor + 0.01, 283.4], [left, floor + 0.01, 274.6], [left - 5, floor + 0.01, 274.6], GRID);
  welder.quad([left - 5, floor + 2.7, 283.4], [left, floor + 2.7, 283.4], [left, floor + 2.7, 274.6], [left - 5, floor + 2.7, 274.6], DARK);
  welder.quad([left - 5, floor, 283.4], [left - 5, floor, 274.6], [left - 5, floor + 2.7, 274.6], [left - 5, floor + 2.7, 283.4], ROSY_SLATS, [[0, 0], [8.8, 0], [8.8, 2.7], [0, 2.7]]);
  for (const z of [283.4, 274.6]) {
    welder.quad([left - 5, floor, z], [left + 0.1, floor, z], [left + 0.1, floor + 2.8, z], [left - 5, floor + 2.8, z], GREY);
  }
  for (const [x, z] of [[left - 3.4, 281.6], [left - 3.4, 278.8], [left - 3, 276.2]]) {
    buildCrate(welder, x, floor, z, 2, 1.5);
  }
  // The wall round the first door, and a closed bay beside it.
  for (const [from, to] of [[front, 303.4]]) {
    welder.quad([left, floor, from], [left, floor, to], [left, roof + 1.6, to], [left, roof + 1.6, from], PALE);
  }
  welder.box([left + 0.9, floor + 4.9, 300.5], [2, 1.4, 5.8], PALE);
  // Fat white pipes with lamps between them along the right side.
  for (const [x, y, radius] of [[1.9, 0.7, 0.44], [1.7, 1.75, 0.34]]) {
    for (const [from, to] of [[front - 3, 274], [266, back + 2]]) {
      welder.pipe([[right - x + 0.8, floor + y, from], [right - x, floor + y, from - 0.9], [right - x, floor + y, to + 0.9], [right - x + 0.8, floor + y, to]], radius, PAINT, 8 + detail * 4);
      for (let z = from - 3; z > to + 1; z -= 6) {
        welder.box([right - x + 0.5, floor + y, z], [1.4, radius * 2 + 0.2, 0.5], BLACK);
      }
    }
  }
  welder.box([right - 1.75, floor + 1.24, 287.6], [0.12, 0.1, 23], WHITE_LAMP);
  // The way to the hall with the cylinder, through the wall on the right.
  welder.within([right - 0.6, 0, 270], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    buildDoorway(welder, { middle: [0, floor + 1.9], half: [2.2, 1.86], round: 0.8, z: 0, deep: 1.5, frame: ORANGE, wall: PALE, box: [-3.4, 3.4, floor, roof + 0.3] });
    welder.box([0, floor + 4.3, 0.5], [3, 0.14, 0.2], WHITE_LAMP);
    welder.quad([-3.4, roof - 0.02, -0.6], [3.4, roof - 0.02, -0.6], [3.4, roof - 0.02, 4], [-3.4, roof - 0.02, 4], GREY);
    for (const x of [-3.4, 3.4]) {
      welder.quad([x, floor, 0], [x, floor, 3.4], [x, roof, 3.4], [x, roof, 0], PALE);
    }
  });
  // The ceiling: a dark vault with cross girders and two rows of lamps.
  welder.quad([left + 3.6, roof, front], [right - 3.6, roof, front], [right - 3.6, roof, back], [left + 3.6, roof, back], DARK);
  for (let z = front - 3; z > back + 1; z -= [9, 6, 6][detail]) {
    welder.truss([left + 2.4, roof - 0.5, z], [right - 2.4, roof - 0.5, z], { wide: 0.7, high: 0.8, bay: [4, 2.2, 1.5][detail], thick: 0.14, strut: 0.09, look: LIGHT });
    for (const x of [middle - 3, middle + 3]) {
      welder.box([x, roof - 0.5, z - 3], [1.1, 0.2, 2.6], GREY);
      welder.box([x, roof - 0.63, z - 3], [0.8, 0.08, 2.3], WHITE_LAMP);
    }
  }
  for (const x of [middle - 1, middle + 0.2, middle + 0.9]) {
    welder.pipe([[x, roof - 0.3, front], [x, roof - 0.3, back]], 0.2, FRAME, 6 + detail * 2);
  }
  // The frames of the shields: thin dark tubes with cut corners, with feet.
  for (const [x, z, turn] of [[middle - 4.6, 292, 0.25], [middle + 4, 287.6, -0.2], [middle - 4.2, 271, 0], [middle + 4.4, 268, 0.3]]) {
    welder.within([x, floor, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      const line = [[-1.7, 0.2], [-1.7, 2.2], [-1.1, 2.9], [1.1, 2.9], [1.7, 2.2], [1.7, 0.2], [-1.7, 0.2]];
      for (let index = 0; index < line.length - 1; index += 1) {
        welder.bar([...line[index], 0], [...line[index + 1], 0], 0.09, 0.12, BLACK, { hasEnds: true });
      }
      welder.bar([-0.9, 0.2, 0.04], [-0.9, 2.86, 0.04], 0.05, 0.06, lampLook([1, 0.7, 0.44], 0.5));
      welder.bar([0.9, 0.2, 0.04], [0.9, 2.86, 0.04], 0.05, 0.06, lampLook([1, 0.7, 0.44], 0.5));
      for (const foot of [-1.5, 1.5]) {
        welder.box([foot, 0.1, 0], [0.5, 0.2, 1.4], LIGHT);
      }
    });
  }
  // Left behind: crates, a console, a tank on its side.
  for (const [x, up, z] of [[left + 3.4, 0, 290], [left + 3.4, 1, 290], [left + 3.6, 0, 265], [right - 4, 0, 278.6], [right - 4, 1, 278.6], [right - 4, 0, 262.6]]) {
    buildCrate(welder, x, floor + up * 0.85, z, 2, 1.5);
  }
  welder.within([right - 4.4, floor, 297], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    buildConsole(welder, [0, 0, 0], 2.4, 2.6);
  });
  buildTank(welder, [left + 3.6, floor + 0.9, 270], [0, 0, 1], 0.8, 3);
  // The front end, and the back with its steps and the orange door.
  welder.quad([left, floor, front], [right, floor, front], [right, roof + 1, front], [left, roof + 1, front], GREY);
  buildClutter(welder, 26, 71, (along, up) => {
    return [left + 1 + along * (right - left - 2), floor + 0.4 + up * 5, front - 0.2];
  }, "z", [GREY, BLACK, ORANGE]);
  const door = 33;
  buildDoorway(welder, { middle: [door, floor + 1.75], half: [1.7, 1.72], round: 0.7, z: back, deep: 1.4, frame: ORANGE, wall: PALE, box: [left, right, floor, roof + 0.02] });
  welder.box([door, floor + 4.2, back + 0.5], [4.6, 0.7, 0.8], ORANGE);
  welder.box([door, floor + 3.8, back + 0.76], [2.6, 0.14, 0.2], WHITE_LAMP);
  for (const x of [door - 3.6, door + 5, door + 8.6]) {
    welder.box([x, floor + 2.2, back + 0.3], [2.2, 3.4, 0.7], ORANGE);
    welder.box([x, floor + 2.5, back + 0.68], [1.4, 1.6, 0.1], BLACK);
    welder.quad([x - 0.6, floor + 1.8, back + 0.75], [x + 0.6, floor + 1.8, back + 0.75], [x + 0.6, floor + 3.2, back + 0.75], [x - 0.6, floor + 3.2, back + 0.75], BOARD);
  }
}

// The corridors with the rooms between them.
export function buildCorridors(welder) {
  const [firstLeft, firstRight, firstFront, firstBack, floor, firstRoof] = ROOMS.first;
  const first = { half: (firstFront - firstBack) / 2, high: firstRoof - floor, long: firstRight - firstLeft, slats: SLATS };
  // From the arena's upper door to +x.
  welder.within([firstLeft, floor, (firstFront + firstBack) / 2], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    buildCorridor(welder, first);
    buildCorridorEnd(welder, first, 0, -1, false);
    buildCorridorEnd(welder, first, -first.long, 1);
  });
  buildOrange(welder);
  const [, right, front] = ROOMS.third;
  const roof = 2.9;
  // Three bays of the corridor's side are left out for this door.
  const bay = (right - ROOMS.third[0]) / 12;
  const door = 33;
  buildDoorway(welder, { middle: [door, floor + 1.75], half: [1.7, 1.72], round: 0.7, z: front, deep: 0.6, frame: PALE, wall: GREY, box: [right - bay * 5, right - bay * 2, floor, roof] });
  for (const [from, to] of [[ROOMS.orange[0], right - bay * 5], [right - bay * 2, ROOMS.orange[1]]]) {
    welder.quad([from, floor, front], [to, floor, front], [to, roof, front], [from, roof, front], PALE);
  }
  // The short neck between the orange room and the second corridor.
  for (const x of [door - 2, door + 2]) {
    welder.quad([x, floor, 258.4], [x, floor, front], [x, floor + 3.5, front], [x, floor + 3.5, 258.4], WARM);
  }
  welder.quad([door - 2, floor + 3.5, 258.4], [door + 2, floor + 3.5, 258.4], [door + 2, floor + 3.5, front], [door - 2, floor + 3.5, front], DARK);
  welder.quad([door - 2, floor + 0.02, 258.4], [door + 2, floor + 0.02, 258.4], [door + 2, floor + 0.02, front], [door - 2, floor + 0.02, front], MESH);
}

// The airlock: two chambers of red-brown walls behind pale doorways, open at its
// end.
export function buildAirlock(welder) {
  const { left, right, floor, roof, front, back } = AIRLOCK;
  const { detail } = welder;
  const middle = (left + right) / 2;
  const grid = { colour: [0.24, 0.16, 0.14], kind: KINDS.slots, open: 0.8 };
  welder.quad([left, floor - 0.06, back], [right, floor - 0.06, back], [right, floor - 0.06, front], [left, floor - 0.06, front], deeper(WARM, 0.6));
  welder.quad([middle - 1.8, floor, back], [middle + 1.8, floor, back], [middle + 1.8, floor, front], [middle - 1.8, floor, front], grid, [[0, 0], [3.6, 0], [3.6, 20.6], [0, 20.6]]);
  // The walls lean in, with a pale skirt full of holes along the floor.
  for (const [side, sign] of [[left, 1], [right, -1]]) {
    const at = (x, y, z) => {
      return [side + sign * x, y, z];
    };
    welder.skin([back, front].map((z) => {
      return [at(0.1, floor, z), at(0.02, floor + 1.4, z), at(0.35, roof - 1.2, z), at(1.3, roof - 0.1, z), [middle, roof, z]];
    }), WARM, { sharp: 0.7 });
    welder.quad(at(1.6, floor + 0.02, back), at(1.6, floor + 0.02, front), at(0.5, floor + 0.7, front), at(0.5, floor + 0.7, back), { ...PALE, kind: KINDS.vents }, [[0, 0], [20.6, 0], [20.6, 1.3], [0, 1.3]]);
    for (let z = back - 1.6; z > front + 0.8; z -= 2.6) {
      welder.bar(at(0.24, floor + 0.6, z), at(0.62, roof - 1, z), 0.34, 0.5, PALE, { up: [0, 0, 1] });
      welder.bar(at(0.62, roof - 1, z), at(1.7, roof - 0.16, z), 0.34, 0.4, PALE, { up: [0, 0, 1], hasEnds: true });
      welder.box(at(0.24, floor + 1.7, z - 1.3), [0.5, 1.2, 1.4], deeper(WARM, 0.8));
      welder.box(at(0.52, floor + 2, z - 1), [0.06, 0.1, 0.5], lampLook([1, 0.42, 0.14], 0.8));
      welder.box(at(0.52, floor + 1.5, z - 1.6), [0.06, 0.24, 0.12], lampLook([1, 0.24, 0.1], 0.7));
      if (detail > 0) {
        // Upright grips beside each rib.
        welder.pipe([at(0.4, floor + 1, z + 0.4), at(0.8, floor + 1.1, z + 0.4), at(0.8, floor + 2.3, z + 0.4), at(0.5, floor + 2.4, z + 0.4)], 0.04, PAINT, 6);
      }
    }
    welder.pipe([at(0.7, roof - 1.3, back), at(0.7, roof - 1.3, front)], 0.12, GREY, 8);
    welder.pipe([at(0.95, roof - 0.98, back), at(0.95, roof - 0.98, front)], 0.07, RUST, 6);
  }
  for (const z of [243.4, 239, 231.6, 228.4]) {
    welder.box([middle, roof - 0.14, z], [1.4, 0.16, 1.8], GREY);
    welder.box([middle, roof - 0.25, z], [1, 0.08, 1.5], lampLook([1, 0.88, 0.8], 0.8));
  }
  // Three doorways: from the cream room, between the chambers, and out.
  const wall = deeper(WARM, 0.85);
  const box = [left, right, floor, roof];
  for (const [z, frame] of [[back - 0.2, PALE], [236, PALE], [front + 0.4, PALE]]) {
    buildDoorway(welder, { middle: [middle, floor + 2.2], half: [2.1, 2.16], round: 1.1, z, deep: 1, frame, wall, box });
    welder.box([middle, floor + 4.75, z + 0.3], [1.8, 0.14, 0.2], RED_LAMP);
  }
  // The inner door, half open: two leaves of pale panes with a bar across, and in
  // the middle a round lock that comes apart with them.
  for (const sign of [-1, 1]) {
    const x = middle + sign * 1.72;
    welder.box([x, floor + 2.2, 236], [0.9, 4.1, 0.16], deeper(WARM, 0.7));
    for (const y of [floor + 1.05, floor + 3.35]) {
      welder.box([x + sign * 0.1, y, 236], [0.56, 1.5, 0.24], GREY);
      welder.box([x + sign * 0.1, y, 236], [0.4, 1.24, 0.28], BLACK);
    }
    welder.box([x, floor + 2.2, 236], [0.92, 0.4, 0.32], PAINT);
    const half = [];
    for (let index = 0; index <= 6 + detail * 4; index += 1) {
      const angle = (index / (6 + detail * 4)) * Math.PI;
      half.push([x - sign * 0.45 + sign * Math.sin(angle) * 0.74, floor + 2.2 + Math.cos(angle) * 0.74]);
    }
    const flat = [half, half.map(() => {
      return [x - sign * 0.45, floor + 2.2];
    })];
    for (const z of [235.8, 236.2]) {
      welder.skin(flat.map((line) => {
        return line.map(([placeX, placeY]) => {
          return [placeX, placeY, z];
        });
      }), GREY, {
        sheetAt([placeX, placeY]) {
          return [placeX, placeY];
        },
      });
    }
    welder.skin([235.8, 236.2].map((z) => {
      return half.map(([placeX, placeY]) => {
        return [placeX, placeY, z];
      });
    }), PALE);
    welder.box([x, floor + 3.9, 236.14], [0.3, 0.1, 0.1], lampLook([1, 0.5, 0.12], 0.9));
  }
  // The leaves of the outer door, folded back against the walls.
  for (const sign of [-1, 1]) {
    welder.box([middle + sign * 3.1, floor + 2.2, front + 2.4], [0.2, 3.6, 2.6], PALE);
    welder.turned([middle + sign * 3, floor + 2.3, front + 2.4], [-sign, 0, 0], [[0, 0.8], [0.12, 0.76], [0.14, 0.5], [0.05, 0.05]], 8 + detail * 6, GREY);
  }
}

// The airlock and the cream room from outside: a white block with rounded edges, a
// rim round the way out, lamps.
export function buildShell(welder) {
  const { left, right, floor, roof, front, back } = AIRLOCK;
  const { detail } = welder;
  const middle = (left + right) / 2;
  const shell = [[front - 0.3, 0.6], [front + 0.4, 0], [back, 0]].map(([z, less]) => {
    return [[left - 1.6 + less, floor - 0.7 + less], [right + 1.4 - less, floor - 0.7 + less], [right + 1.6 - less, roof + 1.4 - less], [right - 0.4 - less, roof + 3 - less], [left + 0.4 + less, roof + 3 - less], [left - 1.6 + less, roof + 1.4 - less]].map(([x, y]) => {
      return [x, y, z];
    });
  });
  welder.skin(shell, WHITE, { isRound: true, sharp: 0.8 });
  buildDoorway(welder, { middle: [middle, floor + 2.2], half: [2.2, 2.2], round: 1.1, z: front - 0.32, deep: 0.5, frame: RUST, wall: WHITE, box: [left - 1, right + 1, floor - 0.1, roof + 2.2] });
  welder.box([middle, roof + 1.6, front - 0.7], [3, 0.3, 0.3], WHITE_LAMP);
  for (const x of [left - 0.4, right + 0.3]) {
    welder.box([x, floor + 2.2, front - 0.6], [0.7, 1.6, 0.4], GREY);
    welder.box([x, floor + 2.6, front - 0.82], [0.4, 0.14, 0.06], RED_LAMP);
  }
  const [roomLeft, , roomFront, , , roomRoof] = ROOMS.cream;
  const outer = [roomFront + 1.4, roomFront + 0.4, back + 0.02, back - 1].map((z, index) => {
    let less = 0;
    if (index === 0 || index === 3) {
      less = 0.8;
    }
    return [[6.6, roomRoof + 2.4 - less], [roomLeft + 0.8 + less, roomRoof + 2.4 - less], [roomLeft - 0.8 + less, roomRoof + 0.8 - less], [roomLeft - 0.8 + less, floor - 0.9 + less], [6.6, floor - 0.9 + less]].map(([x, y]) => {
      return [x, y, z];
    });
  });
  // It has no side towards the hull, where the corridor comes in.
  welder.skin(outer, WHITE, { sharp: 0.8 });
  welder.quad(outer[0][3], outer[0][4], outer[0][0], outer[0][1], WHITE);
  welder.quad(outer[0][3], outer[0][1], outer[0][2], outer[0][3], WHITE);
  for (let z = 257; z > 228; z -= 5.8) {
    let x = left - 1.7;
    if (z > back) {
      x = roomLeft - 0.9;
    }
    welder.box([x, floor + 2.2, z], [0.5, 1.8, 2.6], GREY);
    welder.box([x - 0.26, floor + 2.6, z], [0.06, 0.2, 1.6], lampLook([0.34, 1, 0.84], 0.8));
    welder.pipe([[x, floor + 4, z + 2], [x - 0.1, floor + 4.4, z], [x, floor + 4, z - 2.6]], 0.16, FRAME, 6 + detail);
  }
}

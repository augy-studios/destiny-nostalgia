// Explore: inside the Morning Star: the dark hall with the orange cylinder beside
// leaning windows, before one goes out; and after the white hall (spacewalk-hangar.js)
// the small airlock, the round white room, the violet corridor and the hall with the
// great window.
import { CYLINDER, HALL, REACTOR, ROUND } from "./spacewalk-plan.js";
import { KINDS, chanceAt } from "./spacewalk-welder.js";
import { DARK, FRAME, GLASS, GREY, RUST, lampLook } from "./spacewalk-hull.js";
import { buildHangar } from "./spacewalk-hangar.js";
import {
  BLACK, BOARD, FLOORS, HAZARD, LIGHT, NET, ORANGE, PAINT, PALE, RED_LAMP, WHITE_LAMP, buildCable, buildClutter, buildConsole, buildCrate, buildDoorway, buildLadder, buildLeaves, buildStairs, buildTank,
} from "./spacewalk-parts.js";

const STEEL = { colour: [0.56, 0.58, 0.64], kind: KINDS.steel, open: 1 };
const WALL = { colour: [0.3, 0.31, 0.35], kind: KINDS.hull, open: 1 };
const DIM = { colour: [0.2, 0.205, 0.235], kind: KINDS.hull, open: 1 };

// The dark hall: plates and grids underfoot, a wall of tall leaning windows with
// the orange cylinder lying before it, and pale benches on the other side.
function buildDarkHall(welder) {
  const { left, right, front, back, floor, roof, doors } = CYLINDER;
  const { detail } = welder;
  const sides = [16, 28, 44][detail];
  const long = front - back;
  welder.quad([left, floor, front], [right, floor, front], [right, floor, back], [left, floor, back], { colour: [0.15, 0.155, 0.17], kind: KINDS.tiles, open: 1 }, [[0, 0], [34, 0], [34, long], [0, long]]);
  for (const [fromX, toX] of [[left + 5, left + 7.4], [58.6, 60.4]]) {
    welder.quad([fromX, floor + 0.03, front - 2], [toX, floor + 0.03, front - 2], [toX, floor + 0.03, back + 2], [fromX, floor + 0.03, back + 2], { colour: [0.3, 0.31, 0.33], kind: KINDS.slots, open: 1 }, [[0, 0], [2, 0], [2, long - 4], [0, long - 4]]);
    for (const x of [fromX, toX]) {
      welder.bar([x, floor + 0.05, front - 2], [x, floor + 0.05, back + 2], 0.14, 0.12, LIGHT, { hasEnds: true });
    }
  }
  // The windows: dark panes between posts that lean in, over a sill.
  const foot = right - 0.6;
  const head = right - 5.4;
  welder.quad([foot + 0.4, floor, front], [foot + 0.4, floor, back], [foot + 0.4, floor + 1.4, back], [foot + 0.4, floor + 1.4, front], GREY);
  welder.quad([foot + 0.2, floor + 1.4, front], [foot + 0.2, floor + 1.4, back], [head + 0.2, roof, back], [head + 0.2, roof, front], GLASS);
  for (let z = front - 1; z > back; z -= 4.5) {
    welder.bar([foot, floor + 0.6, z], [head, roof, z], 0.5, 0.9, STEEL, { up: [0, 0, 1], hasEnds: true });
    welder.box([foot - 0.2, floor + 0.7, z], [1.2, 1.5, 1.1], PALE);
    for (const share of [0.4, 0.72]) {
      const x = foot + (head - foot) * share + 0.02;
      welder.bar([x, floor + 1.4 + (roof - floor - 1.4) * share, z], [x, floor + 1.4 + (roof - floor - 1.4) * share, z - 4.5], 0.2, 0.24, FRAME);
    }
    // Far lamps of the shaft behind the glass.
    for (let index = 0; index < 3; index += 1) {
      const share = 0.16 + index * 0.27;
      welder.box([foot + (head - foot) * share + 0.06, floor + 1.4 + (roof - floor - 1.4) * share, z - 1 - chanceAt(index, z, 7) * 2.6], [0.1, 0.12, 0.5], lampLook([0.5, 0.8, 1], 0.4));
    }
  }
  // The cylinder in three parts, on cradles, with dark vented belts between them.
  const x = 65.4;
  const y = floor + 3.7;
  const radius = 3;
  const plates = { colour: [0.86, 0.5, 0.1], kind: KINDS.hull, open: 1 };
  for (const [from, length, look] of [[-256.6, 13.4, plates], [-273, 9.4, { colour: [0.1, 0.13, 0.12], kind: KINDS.hull, open: 1 }], [-285.4, 12, plates]]) {
    welder.turned([x, y, from], [0, 0, -1], [[0, 0.1], [-0.3, 1.1], [-0.3, 1.3], [0, 1.4], [0, 2.3], [0.2, 2.7]], sides, LIGHT);
    welder.turned([x, y, from], [0, 0, -1], [[0.2, 2.7], [0.7, radius], [length * 0.46, radius], [length * 0.47, radius - 0.08], [length * 0.49, radius - 0.08], [length * 0.5, radius], [length - 0.6, radius], [length - 0.1, 2.7]], sides, look);
    welder.turned([x, y, from - length], [0, 0, 1], [[0, 0.1], [0, 2.3], [0.1, 2.7]], sides, LIGHT);
    // A ring of bolts and a lock with spokes on its end.
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      const way = [Math.cos(angle), Math.sin(angle)];
      welder.box([x + way[0] * 1.9, y + way[1] * 1.9, from + 0.08], [0.24, 0.24, 0.16], BLACK);
      if (index % 2 === 0) {
        welder.bar([x + way[0] * 0.3, y + way[1] * 0.3, from + 0.4], [x + way[0] * 1.1, y + way[1] * 1.1, from + 0.4], 0.14, 0.16, ORANGE);
      }
    }
    for (const share of [0.2, 0.8]) {
      const z = from - length * share;
      welder.skin([z + 0.7, z - 0.7].map((edge) => {
        return [[x - 3.1, floor, edge], [x - 2.9, floor + 2, edge], [x - 2, floor + 1.4, edge], [x, floor + 0.85, edge], [x + 2, floor + 1.4, edge], [x + 2.9, floor + 2, edge], [x + 3.1, floor, edge]];
      }), GREY, { sharp: 0.9 });
      for (const edge of [z + 0.7, z - 0.7]) {
        for (const sign of [-1, 1]) {
          welder.quad([x, floor, edge], [x + sign * 3.1, floor, edge], [x + sign * 2.9, floor + 2, edge], [x, floor + 0.85, edge], GREY);
        }
      }
      welder.turned([x, y, z + 0.5], [0, 0, -1], [[0, radius + 0.02], [0, radius + 0.16], [1, radius + 0.16], [1, radius + 0.02]], sides, BLACK);
    }
  }
  for (const from of [-270, -282.4]) {
    welder.turned([x, y, from], [0, 0, -1], [[0, 2.2], [3, 2.2]], sides, { colour: [0.1, 0.1, 0.12], kind: KINDS.ribs, open: 1 });
    for (const angle of [0.7, 2.4, 4, 5.4]) {
      welder.pipe([[x + Math.cos(angle) * 2.5, y + Math.sin(angle) * 2.5, from + 0.2], [x + Math.cos(angle) * 2.7, y + Math.sin(angle) * 2.7, from - 1.5], [x + Math.cos(angle) * 2.5, y + Math.sin(angle) * 2.5, from - 3.2]], 0.16, RUST, 6 + detail);
    }
  }
  // The other side: leaning panels between bent ribs, a pale bench with a rim.
  const profile = [[0, 0], [0.1, 1.3], [0.2, 2], [1.8, 7], [3, 9.4], [6, 11]];
  const isAtDoor = (z) => {
    return doors.some((door) => {
      return Math.abs(z - door) < 3.8;
    });
  };
  for (const [from, to] of [[front, doors[0] + 3], [doors[0] - 3, doors[1] + 3], [doors[1] - 3, back]]) {
    welder.skin([from, to].map((z) => {
      return profile.map(([out, up]) => {
        return [left + out, floor + up, z];
      });
    }), DIM, { sharp: 0.8 });
    welder.skin([from, to].map((z) => {
      return [[left + 0.1, floor + 0.7, z], [left + 2.3, floor + 0.72, z], [left + 2.5, floor + 0.9, z], [left + 2.4, floor + 1.1, z], [left + 0.1, floor + 1.14, z]];
    }), PALE, { sharp: 0.6 });
  }
  // The two doors: from the orange room, and on into the cream corridor.
  doors.forEach((door, index) => {
    welder.within([left + 0.7, floor, door], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
      buildDoorway(welder, { middle: [0, 2], half: [2.2, 1.96], round: 0.9, z: 0, deep: 1.6, frame: [ORANGE, PAINT][index], wall: WALL, box: [-3, 3, 0, 7] });
      welder.box([0, 4.6, -0.9], [2.4, 0.14, 0.3], WHITE_LAMP);
      for (const x of [-3, 3]) {
        welder.quad([x, 0, 0.6], [x, 0, -2.4], [x, 7, -2.4], [x, 7, 0.6], GREY);
      }
      welder.quad([-3, 7, 0.6], [3, 7, 0.6], [3, 7, -1.2], [-3, 7, -1.2], DIM);
    });
    welder.skin([door + 3, door - 3].map((z) => {
      return profile.slice(3).map(([out, up]) => {
        return [left + out, floor + up, z];
      });
    }), DIM, { sharp: 0.8 });
  });
  for (let z = front - 3; z > back + 1; z -= 6) {
    if (isAtDoor(z) || isAtDoor(z - 3)) {
      continue;
    }
    for (let index = 2; index < profile.length - 1; index += 1) {
      const [oneOut, oneUp] = profile[index];
      const [twoOut, twoUp] = profile[index + 1];
      welder.bar([left + oneOut + 0.3, floor + oneUp - 0.9 * Number(index === 2), z], [left + twoOut + 0.3, floor + twoUp, z], 0.6, 0.7, PALE, { up: [0, 0, 1], hasEnds: true });
    }
    welder.box([left + 1.2, floor + 2.6, z - 3], [0.3, 1.4, 2.4], BLACK);
    welder.quad([left + 1.4, floor + 2, z - 1.9], [left + 1.4, floor + 2, z - 4.1], [left + 1.4, floor + 3.2, z - 4.1], [left + 1.4, floor + 3.2, z - 1.9], BOARD);
    welder.box([left + 2, floor + 0.35, z], [0.5, 0.7, 0.4], FRAME);
    welder.box([left + 2.4, floor + 0.5, z - 3], [0.06, 0.1, 3], lampLook([0.5, 1, 0.86], 0.7));
  }
  // Pillars, crates, consoles in pairs, and cables over the floor.
  for (const z of [-262, -276, -290]) {
    welder.box([53, floor + 5.5, z], [1.3, 11, 1.3], DIM);
    welder.box([53, floor + 0.5, z], [1.9, 1, 1.9], PALE);
    welder.box([53, floor + 3.4, z], [1.42, 0.3, 1.42], RED_LAMP);
    welder.box([53, floor + 8, z], [1.8, 0.7, 1.8], PALE);
  }
  for (const [boxX, up, z] of [[51.6, 0, -258], [51.6, 1, -258], [49.4, 0, -258.6], [43.6, 0, -268], [55.4, 0, -283], [55.4, 1, -283], [55.6, 0, -285.4], [44, 0, -296], [44, 1, -296], [56, 0, -299]]) {
    buildCrate(welder, boxX, floor + up * 0.85, z, 1.9, 1.4);
  }
  buildConsole(welder, [48.6, floor, -271], 2.2, 2.6);
  buildConsole(welder, [48.6, floor, -286], 2.2, 2.6);
  for (let index = 0; index < 5; index += 1) {
    const z = -260 - index * 8.6;
    welder.pipe([[62, floor + 0.1, z], [59, floor + 0.08, z - 1], [56, floor + 0.08, z + 0.6], [53.6, floor + 0.1, z - 1.6]], 0.08, BLACK, 5 + detail);
  }
  // Overhead: girders, a duct, square lamps.
  welder.quad([left + 5.8, roof, front], [head + 0.4, roof, front], [head + 0.4, roof, back], [left + 5.8, roof, back], DIM);
  for (let z = front - 4; z > back; z -= [13, 8, 8][detail]) {
    welder.truss([left + 3, roof - 0.9, z], [head, roof - 0.9, z], { wide: 0.9, high: 1.2, bay: [5, 3, 1.9][detail], thick: 0.18, strut: 0.11, look: STEEL });
    for (const lampX of [47, 58]) {
      welder.box([lampX, roof - 1.6, z - 3.6], [2.4, 0.3, 2.4], GREY);
      welder.box([lampX, roof - 1.78, z - 3.6], [2, 0.08, 2], WHITE_LAMP);
    }
  }
  for (const [ductX, size] of [[52, 0.7], [42.6, 0.4], [41.6, 0.25]]) {
    welder.pipe([[ductX, roof - 1.1, front], [ductX, roof - 1.1, back]], size, GREY, 8 + detail * 4);
  }
  // Both ends are shut; one has a door that stays closed.
  for (const z of [front - 0.05, back]) {
    welder.quad([left, floor, z], [right, floor, z], [right, roof, z], [left, roof, z], WALL);
  }
  welder.box([60, floor + 2.6, back + 0.3], [6.4, 5.2, 0.7], PALE);
  buildLeaves(welder, [60, floor + 0.1, back + 0.7], 2.3, 4.4, GREY);
  welder.box([60, floor + 5.5, back + 0.6], [3.2, 0.16, 0.3], lampLook([1, 0.68, 0.36], 0.9));
  for (const x of [47, 53, 67]) {
    welder.box([x, floor + 5, front - 0.4], [1.4, 10, 0.8], PALE);
  }
  welder.box([57, floor + 5.4, front - 0.4], [4, 0.2, 0.3], WHITE_LAMP);
  buildClutter(welder, 30, 53, (along, up) => {
    return [54 + along * 14, floor + 1 + up * 8, back + 0.2];
  }, "z", [GREY, BLACK, WALL]);
  buildClutter(welder, 30, 54, (along, up) => {
    return [left + 4 + along * 20, floor + 1 + up * 8, front - 0.2];
  }, "z", [GREY, BLACK, WALL]);
}

export function buildCylinder(welder) {
  welder.moved(CYLINDER.shift, () => {
    buildDarkHall(welder);
  });
}

// The small airlock behind the white hall: rounded frames, an orange square on the
// floor, and the door with the round lock, open on the white room.
function buildSmallLock(welder) {
  const { detail } = welder;
  const from = -HALL.back + HALL.at[0];
  const to = ROUND.middle[0] - ROUND.radius + 0.4;
  const { floor } = ROUND;
  const long = to - from;
  welder.within([from, floor, HALL.at[2]], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    const lilac = { colour: [0.42, 0.42, 0.5], kind: KINDS.hull, open: 1 };
    welder.quad([-3.4, 0, 0], [3.4, 0, 0], [3.4, 0, -long], [-3.4, 0, -long], lilac);
    welder.quad([-1.5, 0.02, -1.4], [1.5, 0.02, -1.4], [1.5, 0.02, -long + 1.2], [-1.5, 0.02, -long + 1.2], lampLook([1, 0.42, 0.06], 0.6));
    welder.quad([-3.4, 4.4, 0], [3.4, 4.4, 0], [3.4, 4.4, -long], [-3.4, 4.4, -long], DARK);
    for (const sign of [-1, 1]) {
      welder.skin([0, -long].map((along) => {
        return [[sign * 2.4, 0, along], [sign * 3, 0.8, along], [sign * 3.2, 2, along], [sign * 3, 3.4, along], [sign * 2, 4.4, along]];
      }), lilac, { sharp: 0.7 });
      for (const along of [-0.5, -long / 2, -long + 0.5]) {
        welder.skin([-0.28, 0.28].map((edge) => {
          return [[sign * 2.2, 0, along + edge], [sign * 2.8, 0.8, along + edge], [sign * 3, 2, along + edge], [sign * 2.8, 3.4, along + edge], [sign * 1.8, 4.3, along + edge]];
        }), PAINT, { sharp: 0.6 });
        welder.bar([sign * 2.9, 1, along + 0.3 * sign], [sign * 2.9, 3, along + 0.3 * sign], 0.05, 0.05, lampLook([0.8, 0.84, 1], 1));
      }
    }
    // The far wall: two leaves drawn aside, each with half of the lock.
    buildDoorway(welder, { middle: [0, 1.85], half: [2.1, 1.84], round: 0.6, z: -long, deep: 0.6, frame: GREY, wall: { ...GREY, colour: [0.36, 0.35, 0.35] }, box: [-3.4, 3.4, 0, 4.4] });
    for (const sign of [-1, 1]) {
      welder.box([sign * 1.9, 1.85, -long], [0.6, 3.6, 0.2], GREY);
      welder.turned([sign * 2.7, 1.9, -long + 0.36], [0, 0, 1], [[0, 1.1], [0.08, 1.06], [0.1, 0.8], [0.04, 0.76], [0.06, 0.3], [0.12, 0.02]], 10 + detail * 8, { colour: [0.5, 0.5, 0.5], kind: KINDS.hull, open: 1 });
      welder.box([sign * 2.9, 3.5, -long + 0.4], [0.5, 0.14, 0.1], lampLook([1, 0.5, 0.1], 0.9));
    }
    welder.box([0, 4.26, -long / 2], [1.8, 0.16, long * 0.5], GREY);
    welder.box([0, 4.16, -long / 2], [1.4, 0.08, long * 0.46], WHITE_LAMP);
  });
}

// The round white room: smooth curved walls, a bench all round, two columns with
// red strips and panes of milky glass between them.
function buildRoundRoom(welder) {
  const { detail } = welder;
  const [x, z] = ROUND.middle;
  const { radius, floor, roof } = ROUND;
  const sides = [24, 40, 64][detail];
  const white = { colour: [0.72, 0.69, 0.68], kind: KINDS.hull, open: 1 };
  const place = (angle, far, y) => {
    return [x + Math.cos(angle) * far, y, z + Math.sin(angle) * far];
  };
  // Two ways lead out: back to the airlock (-x) and on to the violet corridor (-z).
  const gaps = [Math.PI, Math.PI * 1.5];
  const isOpen = (angle) => {
    return gaps.some((gap) => {
      return Math.abs(Math.atan2(Math.sin(angle - gap), Math.cos(angle - gap))) < 0.39;
    });
  };
  const rings = [[radius, floor + 3.7], [radius - 0.1, floor + 4], [radius - 0.9, roof - 0.5], [radius - 2, roof]];
  const low = [[radius - 0.3, floor], [radius - 0.05, floor + 0.7], [radius, floor + 1.6], [radius, floor + 3.7]];
  for (let index = 0; index < sides; index += 1) {
    const from = (index / sides) * Math.PI * 2;
    const to = ((index + 1) / sides) * Math.PI * 2;
    const sheet = (angle, y) => {
      return [angle * radius, y];
    };
    let rows = [...low, ...rings.slice(1)];
    if (isOpen((from + to) / 2)) {
      rows = rings;
    } else {
      // The bench.
      welder.quad(place(from, radius - 1.9, floor + 0.86), place(to, radius - 1.9, floor + 0.86), place(to, radius - 0.1, floor + 0.9), place(from, radius - 0.1, floor + 0.9), PAINT);
      welder.quad(place(from, radius - 1.9, floor + 0.62), place(to, radius - 1.9, floor + 0.62), place(to, radius - 1.9, floor + 0.86), place(from, radius - 1.9, floor + 0.86), PAINT);
      welder.quad(place(from, radius - 1.3, floor), place(to, radius - 1.3, floor), place(to, radius - 1.9, floor + 0.62), place(from, radius - 1.9, floor + 0.62), BLACK);
    }
    for (let row = 0; row < rows.length - 1; row += 1) {
      welder.quad(place(from, ...rows[row]), place(to, ...rows[row]), place(to, ...rows[row + 1]), place(from, ...rows[row + 1]), white, [sheet(from, rows[row][1]), sheet(to, rows[row][1]), sheet(to, rows[row + 1][1]), sheet(from, rows[row + 1][1])]);
    }
  }
  welder.turned([x, floor, z], [0, 1, 0], [[0, 0.02], [0, radius + 0.1]], sides, white, {
    sheetAt([placeX, , placeZ]) {
      return [placeX, placeZ];
    },
  });
  welder.turned([x, roof, z], [0, 1, 0], [[0, 0.02], [0, radius - 1.9]], sides, GREY);
  for (const angle of [0.3, 1.3, 2.3, 3.9, 5.6]) {
    welder.box(place(angle, 3, roof - 0.16), [1.6, 0.14, 1.6], WHITE_LAMP);
  }
  // Columns before the far wall, with their red strips.
  for (const angle of [-0.3, 0.3]) {
    const at = place(angle, radius - 1, 0);
    welder.box([at[0], (floor + roof) / 2, at[2]], [0.9, roof - floor, 1.1], { colour: [0.36, 0.35, 0.36], kind: KINDS.hull, open: 1 });
    welder.box([at[0] - 0.48, floor + 2.8, at[2]], [0.08, 3.4, 0.4], { colour: [0.62, 0.14, 0.1], kind: KINDS.boards, open: 1 });
    welder.box([at[0] - 0.4, floor + 4.8, at[2]], [0.3, 0.3, 1.3], PAINT);
  }
  welder.box([x + radius - 1.1, floor + 2.7, z], [0.1, 3, 2.6], lampLook([0.8, 0.84, 0.84], 0.4));
  welder.box([x + radius - 1.2, floor + 1.1, z], [0.4, 0.2, 2.8], PAINT);
}

// The violet corridor from there to the last hall.
function buildViolet(welder) {
  const { detail } = welder;
  const [x] = ROUND.middle;
  const from = ROUND.middle[1] - ROUND.radius + 0.7;
  const to = REACTOR.front;
  const long = from - to;
  welder.within([x, ROUND.floor, from], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    buildDoorway(welder, { middle: [0, 1.9], half: [1.7, 1.88], round: 0.8, z: -0.2, deep: 0.9, frame: BLACK, wall: DARK, box: [-2.6, 2.6, 0, 4.4] });
    welder.quad([-2.6, 0, 0], [2.6, 0, 0], [2.6, 0, -long], [-2.6, 0, -long], PALE, [[0, 0], [5.2, 0], [5.2, long], [0, long]]);
    welder.quad([-2.6, 4.4, 0], [2.6, 4.4, 0], [2.6, 4.4, -long], [-2.6, 4.4, -long], GREY);
    for (const sign of [-1, 1]) {
      welder.skin([0, -long].map((z) => {
        return [[sign * 1.9, 0, z], [sign * 2.2, 0.9, z], [sign * 2.6, 1, z]];
      }), GREY, { sharp: 0.8 });
      welder.quad([sign * 2.6, 1, 0], [sign * 2.6, 1, -long], [sign * 2.4, 4.4, -long], [sign * 2.4, 4.4, 0], GREY);
      for (let z = -1.6; z > -long + 1; z -= 2.6) {
        welder.box([sign * 2.5, 2.4, z - 1.2], [0.16, 1.7, 2], BLACK);
        for (let slit = 0; slit < 3 + detail * 3; slit += 1) {
          welder.box([sign * 2.4, 1.7 + (slit * 1.4) / (3 + detail * 3), z - 1.2], [0.06, 0.07, 1.7], lampLook([0.6, 0.46, 1], 0.45));
        }
        welder.box([sign * 2.44, 2.4, z], [0.3, 3.6, 0.36], PALE);
      }
    }
    for (let z = -2; z > -long; z -= 4) {
      welder.box([0, 4.3, z], [1.2, 0.14, 1.6], lampLook([0.78, 0.6, 1], 0.7));
    }
  });
}

// The white hall itself, along +x behind the mouth in the flank.
export function buildWhiteHall(welder) {
  welder.within(HALL.at, [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    buildHangar(welder);
  });
}

// What lies between the white hall and the last one.
export function buildRoundRooms(welder) {
  buildSmallLock(welder);
  buildRoundRoom(welder);
  buildViolet(welder);
}

// The great window in the flank of the hull: leaning posts, and only space behind.
function buildGreatWindow(welder) {
  const { right, front, back, floor, roof } = REACTOR;
  const from = -318;
  const to = -354;
  const low = floor + 2.4;
  const high = roof - 3;
  const plate = (one, two, down, up) => {
    welder.quad([right, down, one], [right, down, two], [right, up, two], [right, up, one], WALL, [[one, down], [two, down], [two, up], [one, up]]);
  };
  plate(front, from, floor, roof);
  plate(to, back, floor, roof);
  plate(from, to, floor, low);
  plate(from, to, high, roof);
  // The reveal through the thickness of the hull.
  for (const y of [low, high]) {
    welder.quad([right, y, from], [right, y, to], [right + 5, y, to], [right + 5, y, from], GREY);
  }
  for (const z of [from, to]) {
    welder.quad([right, low, z], [right + 5, low, z], [right + 5, high, z], [right, high, z], GREY);
  }
  for (let z = from; z >= to - 0.1; z -= 6) {
    welder.bar([right + 1.4, low - 0.4, z], [right - 1.6, high + 0.6, z], 0.6, 1, PALE, { up: [0, 0, 1], hasEnds: true });
    welder.box([right - 0.2, low - 0.3, z], [2.2, 1.6, 1.4], PALE);
    welder.box([right - 1.32, low - 0.3, z], [0.06, 0.12, 0.8], lampLook([0.7, 0.8, 1], 0.9));
  }
  for (const share of [0.34, 0.7]) {
    const x = right + 1.4 - 3 * share;
    const y = low + (high - low) * share;
    welder.bar([x, y, from], [x, y, to], 0.3, 0.34, STEEL, { hasEnds: true });
  }
  // The skin of the hull round the window, outside.
  for (const [down, up] of [[-2, low], [high, 29]]) {
    welder.quad([right + 4, down, from + 1], [right + 4, down, to - 1], [right + 4, up, to - 1], [right + 4, up, from + 1], PALE, [[0, down], [38, down], [38, up], [0, up]]);
  }
  welder.bar([right - 0.6, low + 0.1, from], [right - 0.6, low + 0.1, to], 1.8, 0.3, PAINT, { hasEnds: true });
}

// The hall behind it all, over whose floor the station is held on its way: a
// raised landing, the great cylinder overhead, a stage at the far end.
export function buildReactor(welder) {
  const { left, right, front, back, floor, roof } = REACTOR;
  const { detail } = welder;
  const sides = [16, 28, 44][detail];
  const wide = right - left;
  const long = front - back;
  welder.quad([left, floor, front], [right, floor, front], [right, floor, back], [left, floor, back], { colour: [0.46, 0.47, 0.51], kind: KINDS.tiles, open: 1 }, [[0, 0], [wide, 0], [wide, long], [0, long]]);
  // Zones of orange paint, with a rim.
  for (const [fromX, toX, fromZ, toZ] of [[56, 74, -314, -326], [18, 36, -314, -326], [58, 76, -345, -358], [18, 34, -345, -358]]) {
    welder.quad([fromX, floor + 0.02, fromZ], [toX, floor + 0.02, fromZ], [toX, floor + 0.02, toZ], [fromX, floor + 0.02, toZ], ORANGE, [[0, 0], [toX - fromX, 0], [toX - fromX, 12], [0, 12]]);
    for (const x of [fromX, toX]) {
      welder.bar([x, floor + 0.04, fromZ], [x, floor + 0.04, toZ], 0.2, 0.1, PAINT);
    }
    for (const z of [fromZ, toZ]) {
      welder.bar([fromX, floor + 0.04, z], [toX, floor + 0.04, z], 0.2, 0.1, PAINT);
    }
  }
  // The sunk oval grid in the middle, with lamps round it.
  const oval = [];
  for (let index = 0; index < sides; index += 1) {
    const angle = (index / sides) * Math.PI * 2;
    oval.push([47 + Math.cos(angle) * 10.4, floor + 0.05, -336 + Math.sin(angle) * 6.6]);
  }
  welder.skin([oval, oval.map(() => {
    return [47, floor + 0.05, -336];
  })], { colour: [0.26, 0.27, 0.3], kind: KINDS.slots, open: 1 }, {
    isRound: true,
    sheetAt([x, , z]) {
      return [x, z];
    },
  });
  oval.forEach((place, index) => {
    const next = oval[(index + 1) % sides];
    welder.bar([place[0], floor + 0.1, place[2]], [next[0], floor + 0.1, next[2]], 0.5, 0.2, BLACK);
    if (index % 2 === 0) {
      welder.box([place[0], floor + 0.24, place[2]], [0.3, 0.12, 0.3], WHITE_LAMP);
    }
  });
  // The other walls: tall ribs, panels, lamps, ducts.
  welder.quad([left, floor, front], [left, floor, back], [left, roof, back], [left, roof, front], DIM);
  welder.quad([left, floor, back], [right, floor, back], [right, roof, back], [left, roof, back], DIM);
  buildGreatWindow(welder);
  for (let z = front - 6; z > back; z -= 8) {
    welder.box([left + 0.6, floor + 11, z], [1.4, 22, 1.6], WALL);
    welder.box([left + 1.4, floor + 4, z], [0.3, 0.3, 1], RED_LAMP);
    welder.box([left + 0.5, floor + 3, z - 4], [1, 5, 4.4], GREY);
    welder.quad([left + 1.04, floor + 1.4, z - 2.6], [left + 1.04, floor + 1.4, z - 5.4], [left + 1.04, floor + 4.6, z - 5.4], [left + 1.04, floor + 4.6, z - 2.6], BOARD);
    welder.box([left + 0.5, floor + 10, z - 4], [0.8, 3.4, 5], { colour: [0.1, 0.1, 0.12], kind: KINDS.ribs, open: 1 });
  }
  for (let x = left + 6; x < right - 2; x += 11) {
    if (Math.abs(x - 47) > 7) {
      for (const [z, sign] of [[back, 1], [front, -1]]) {
        welder.box([x, floor + 11, z + sign * 0.6], [1.6, 22, 1.4], WALL);
        welder.box([x, floor + 5, z + sign * 1.36], [0.8, 0.3, 0.2], RED_LAMP);
        welder.box([x + 5, floor + 7, z + sign * 0.4], [6, 4, 0.8], GREY);
        welder.box([x + 5, floor + 9.4, z + sign * 0.7], [4.4, 0.24, 0.5], WHITE_LAMP);
      }
    }
  }
  // The front wall with the way in, high above the floor, and its landing.
  const { landing: high, door } = REACTOR;
  buildDoorway(welder, { middle: [door, high + 1.9], half: [1.9, 1.88], round: 1, z: front, deep: 1.2, frame: PALE, wall: DIM, box: [left, right, floor, roof] });
  welder.box([door, high + 4.6, front - 0.7], [3, 0.2, 0.4], WHITE_LAMP);
  welder.box([56.5, high - 0.3, front - 4.5], [33, 0.5, 9], { colour: [0.42, 0.43, 0.47], kind: KINDS.tiles, open: 1 });
  welder.box([56.5, high - 0.4, front - 9], [33.2, 0.5, 0.3], HAZARD);
  for (const [fromX, toX] of [[40, 44.4], [49.6, 73]]) {
    welder.railing([[fromX, high, front - 8.9], [toX, high, front - 8.9]], LIGHT);
  }
  for (const x of [40, 73]) {
    welder.railing([[x, high, front - 0.6], [x, high, front - 8.9]], LIGHT);
    welder.box([x, (floor + high) / 2, front - 8], [1.2, high - floor, 1.2], GREY);
    welder.box([(x + 56.5) / 2, (floor + high) / 2, front - 8], [1.2, high - floor, 1.2], GREY);
  }
  buildStairs(welder, [47, high, front - 9], [47, floor, front - 18], 5, FLOORS.slots);
  for (const x of [44.4, 49.6]) {
    welder.pipe([[x, high + 1, front - 9], [x, floor + 1, front - 18]], 0.05, LIGHT, 6);
    welder.bar([x, floor, front - 18], [x, floor + 1, front - 18], 0.08, 0.08, LIGHT);
  }
  // The stage at the far end, with a lit orange niche and a square door.
  welder.box([47, floor + 0.7, back + 5], [22, 1.4, 10], { colour: [0.4, 0.41, 0.45], kind: KINDS.tiles, open: 1 });
  welder.box([47, floor + 1.3, back + 10.02], [22.2, 0.3, 0.2], HAZARD);
  for (const x of [38.6, 55.4]) {
    buildStairs(welder, [x, floor + 1.4, back + 10], [x, floor, back + 13], 3.4, FLOORS.slots);
  }
  welder.box([47, floor + 6, back + 1.2], [13, 9.2, 2], ORANGE);
  welder.box([47, floor + 5.2, back + 2.24], [8.4, 7.2, 0.2], lampLook([1, 0.6, 0.2], 0.6));
  welder.box([47, floor + 4.4, back + 2.4], [6, 6, 0.4], BLACK);
  buildLeaves(welder, [47, floor + 1.4, back + 2.7], 2.4, 5, GREY, WHITE_LAMP);
  for (const x of [42, 52]) {
    welder.box([x, floor + 5.4, back + 2.6], [1.2, 8, 1.2], PALE);
  }
  // The great cylinder that hangs overhead, grey and orange, on slanting struts.
  welder.turned([22, roof - 7.4, -341], [1, 0, 0], [[0, 0.1], [0, 2], [0.6, 3.4], [1.6, 4.2], [12, 4.2]], sides, GREY);
  welder.turned([34, roof - 7.4, -341], [1, 0, 0], [[0, 4.2], [0, 4.6], [1, 4.6], [1, 4.3], [22, 4.3], [22, 4.6], [23, 4.6], [23, 4.2]], sides, ORANGE);
  welder.turned([57, roof - 7.4, -341], [1, 0, 0], [[0, 4.2], [11, 4.2], [12, 3.4], [12.8, 1.4], [12.8, 0.1]], sides, GREY);
  for (const x of [28, 40, 53, 64]) {
    welder.turned([x, roof - 7.4, -341], [1, 0, 0], [[0, 4.3], [0, 4.9], [0.9, 4.9], [0.9, 4.3]], sides, BLACK);
    for (const sign of [-1, 1]) {
      welder.bar([x + 0.4, roof - 5, -341 + sign * 4], [x + 0.4, roof + 0.2, -341 + sign * 9.4], 0.7, 0.9, DARK);
      welder.bar([x + 0.4, roof - 9, -341 + sign * 4.4], [x + 3, floor + 14, -341 + sign * 15], 0.36, 0.5, DARK, { hasEnds: true });
    }
  }
  for (const y of [-4.9, -2.6]) {
    welder.pipe([[24, roof - 7.4 + y, -341 + 3.8], [68, roof - 7.4 + y, -341 + 3.8]], 0.3, RUST, 6 + detail * 3);
  }
  // Catwalks across the hall, lamps in the roof, girders between them.
  for (const [z, look] of [[-326, LIGHT], [-352, LIGHT]]) {
    welder.truss([left + 1, floor + 13, z], [right - 1, floor + 13, z], { wide: 1.8, high: 1.6, bay: [8, 4, 2.6][detail], thick: 0.2, strut: 0.12, look });
    welder.quad([left + 1, floor + 13.9, z + 0.9], [right - 1, floor + 13.9, z + 0.9], [right - 1, floor + 13.9, z - 0.9], [left + 1, floor + 13.9, z - 0.9], NET, [[0, 0], [64, 0], [64, 1.8], [0, 1.8]]);
    welder.railing([[left + 1, floor + 13.9, z + 0.9], [right - 1, floor + 13.9, z + 0.9]], LIGHT, { step: 3.4 });
  }
  welder.quad([left, roof, front], [right, roof, front], [right, roof, back], [left, roof, back], DIM);
  for (let x = left + 7; x < right; x += [22, 11, 11][detail]) {
    welder.truss([x, roof - 1, front], [x, roof - 1, back], { wide: 1, high: 1.6, bay: [9, 5, 3][detail], thick: 0.22, strut: 0.13, look: STEEL });
    for (const z of [front - 9, back + 9]) {
      welder.box([x + 5, roof - 0.6, z], [4, 0.5, 5], GREY);
      welder.box([x + 5, roof - 0.9, z], [3.4, 0.1, 4.4], WHITE_LAMP);
    }
  }
  // Consoles in pairs that look at the middle, with their cables.
  const pairs = [[34, -330, 0.9], [34, -342, 0.7], [60, -330, -0.9], [60, -342, -0.7]];
  for (const [x, z, turn] of pairs) {
    welder.within([x, floor, z], [Math.cos(turn), 0, -Math.sin(turn)], [0, 1, 0], [Math.sin(turn), 0, Math.cos(turn)], () => {
      buildConsole(welder, [-1.5, 0, 0], 2.2, 3);
      buildConsole(welder, [1.5, 0, 0], 2.2, 3);
    });
    welder.pipe([[x, floor + 0.1, z - 1], [x + Math.sign(47 - x) * -3, floor + 0.08, z - 3], [x + Math.sign(47 - x) * -7, floor + 0.08, z - 2], [x + Math.sign(47 - x) * -10, floor + 0.1, z - 5]], 0.12, BLACK, 5 + detail);
  }
  // Pillars with pale collars, and what stands about.
  for (const [x, z] of [[30, -322], [64, -322], [30, -350], [64, -350]]) {
    welder.turned([x, floor, z], [0, 1, 0], [[0, 1.8], [0.8, 1.8], [1, 1.1], [3, 1.1], [3.1, 1.5], [4.4, 1.5], [4.5, 1.1], [22, 1.1]], [8, 12, 20][detail], WALL);
    welder.turned([x, floor + 3.3, z], [0, 1, 0], [[0, 1.54], [0.8, 1.54]], [8, 12, 20][detail], PALE);
    welder.box([x, floor + 6, z + 1.12], [0.3, 2.4, 0.1], RED_LAMP);
  }
  for (const [x, up, z] of [[70, 0, -314], [70, 1, -314], [72.4, 0, -315], [20, 0, -330], [20, 1, -330], [20, 0, -332.4], [72, 0, -356], [69.6, 0, -356.6], [24, 0, -357]]) {
    buildCrate(welder, x, floor + up * 0.85, z, 2.1, 1.6);
  }
  welder.turned([58, floor, -318], [0, 1, 0], [[0, 0.8], [0.2, 0.9], [2.2, 0.9], [2.5, 0.6], [2.8, 0.1]], [10, 16, 24][detail], { colour: [0.72, 0.12, 0.08], kind: KINDS.hull, open: 1 });
  buildTank(welder, [24, floor + 1.2, -318], [1, 0, 0], 1.1, 6);
  buildLadder(welder, [left + 1.8, floor, -326], 14, [1, 0, 0]);
  buildCable(welder, [30, floor + 20, -322], [40, roof - 9, -337], 2.4, 0.14);
  buildCable(welder, [64, floor + 20, -350], [54, roof - 9, -345], 2.4, 0.14);
  buildClutter(welder, 60, 97, (along, up) => {
    return [left + 3 + along * 60, floor + 1 + up * 19, back + 0.3];
  }, "z", [GREY, BLACK, WALL]);
  // Tall panels with ribs on the front wall, over the landing.
  for (const x of [42, 52, 57.6, 63]) {
    welder.box([x, high + 3, front - 0.6], [3.6, 5.4, 0.5], GREY);
    welder.box([x, high + 3.4, front - 0.9], [2.4, 3.2, 0.2], { colour: [0.1, 0.1, 0.12], kind: KINDS.ribs, open: 1 });
    welder.box([x, high + 0.9, front - 0.9], [2.4, 0.5, 0.14], ORANGE);
  }
  // Boxes, pipes and hoses on that wall.
  buildClutter(welder, 50, 41, (along, up) => {
    return [left + 3 + along * 44, high + 1 + up * 12, front - 0.3];
  }, "z", [GREY, BLACK, PALE]);
  for (const [y, wide] of [[high + 7, 0.34], [high + 8, 0.2], [high + 11.4, 0.5]]) {
    welder.pipe([[left + 2, y, front - 1.7], [right - 3, y, front - 1.7]], wide, GREY, 6 + detail * 3);
  }
}


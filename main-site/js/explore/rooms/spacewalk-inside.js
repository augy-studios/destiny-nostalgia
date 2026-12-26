// Explore: the dark hall of the Morning Star: a low wide tunnel leads into it from the
// orange hall's small door, and before its slanted windows lies one big yellow-orange
// cylinder. A wide low opening looks back into the orange hall.
import { HOLD } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, lampLook } from "./spacewalk-hull.js";
import { BLACK, FLOORS, WHITE_LAMP, buildDoorway, roundedPlaces } from "./spacewalk-parts.js";
import { GLOSS_BLACK, GLOSS_WHITE, closeEnd, drawOut } from "./spacewalk-doors.js";

const TEALY = { colour: [0.62, 0.72, 0.72], kind: KINDS.gloss, open: 1 };
const WALL = { colour: [0.27, 0.31, 0.31], kind: KINDS.gloss, open: 1 };
const GROUND = { colour: [0.27, 0.29, 0.31], kind: KINDS.gloss, open: 1 };
const YELLOW = { colour: [0.98, 0.55, 0.07], kind: KINDS.gloss, open: 1 };
const { left, right, front, back, floor, roof, tunnel, windows } = HOLD;
const HIGH = roof - floor;
// The tunnel's side: a smooth floor that curves up into a slanted wall, and a black
// one over it: [out, up].
const CURVE = [[2.2, 0.05], [3, 0.14], [3.6, 0.46], [4.5, 1.75], [4.7, 1.78]];
const LOW = 3.1;

// The way along the tunnel, and the one across it to the right.
const AHEAD = [-Math.sin(tunnel.yaw), -Math.cos(tunnel.yaw)];
const ACROSS = [Math.cos(tunnel.yaw), -Math.sin(tunnel.yaw)];

// How far along the tunnel a line `out` from its middle starts: where it meets the
// orange hall's wall or the front one.
function startAt(out) {
  const [x, z] = tunnel.at;
  const atSide = (left - x - ACROSS[0] * out) / AHEAD[0];
  const atFront = (front - z - ACROSS[1] * out) / AHEAD[1];
  return -Math.max(atSide, atFront);
}

// The tunnel, along its own -z from tunnel.at.
function buildTunnel(welder) {
  const { detail } = welder;
  const { long, half } = tunnel;
  welder.within([tunnel.at[0], floor, tunnel.at[1]], [ACROSS[0], 0, ACROSS[1]], [0, 1, 0], [-AHEAD[0], 0, -AHEAD[1]], () => {
    const run = (outline, look, sharp = 0.5) => {
      welder.skin([outline.map(([x, y]) => {
        return [x, y, startAt(x)];
      }), outline.map(([x, y]) => {
        return [x, y, -long];
      })], look, {
        sharp,
        sheetAt([x, y, z]) {
          return [x + y * Math.sign(x), z];
        },
      });
    };
    run([[-2.2, 0.05], [tunnel.bend, 0.05], [2.2, 0.05]], TEALY);
    run([[-half, LOW], [tunnel.bend, LOW], [half, LOW]], DARK);
    for (const sign of [-1, 1]) {
      const place = ([x, y]) => {
        return [sign * x, y];
      };
      run(CURVE.map(place), TEALY);
      run([[half, 1.78], [half, LOW]].map(place), GLOSS_BLACK);
      // The hall's wall beside and below the curve, where the tunnel ends.
      closeEnd(welder, [...CURVE, [half, 0]].map(place), place([4, 0.3]), -long, WALL);
    }
    // Black girders under the ceiling, with a few small lamps.
    for (let z = -0.6; z > -long + 0.8; z -= [4, 2.6, 2][detail]) {
      welder.truss([-3.4, LOW - 0.24, z], [half - 0.1, LOW - 0.24, z], { wide: 0.3, high: 0.4, bay: [4, 1.6, 1][detail], thick: 0.07, strut: 0.05, look: FRAME });
    }
    for (const sign of [-1, 1]) {
      welder.pipe([[sign * 1.3, LOW - 0.12, 1], [sign * 1.3, LOW - 0.12, -long]], 0.09, DARK, 6 + detail);
    }
    // Three small lamps in a row before the frame, and a long one on the left.
    for (const x of [-2.4, 0, 2.4]) {
      welder.box([x, LOW - 0.52, -long + 2.7], [0.3, 0.08, 0.14], WHITE_LAMP);
    }
    welder.box([-3.6, LOW - 0.34, -4.4], [0.1, 0.08, 2.2], lampLook([0.6, 1, 0.92], 0.8));
    // One rounded frame, whose foot lies under the floor.
    const pieces = 3 + detail * 3;
    const middle = [0, 1.36];
    welder.skin([
      roundedPlaces(middle, [5, 1.9], 0.7, -long + 1.9, pieces), roundedPlaces(middle, [4, 1.46], 0.6, -long + 1.8, pieces),
      roundedPlaces(middle, [3.9, 1.42], 0.6, -long + 1.2, pieces), roundedPlaces(middle, [5, 1.9], 0.7, -long + 1.1, pieces),
    ], { colour: [0.4, 0.47, 0.47], kind: KINDS.gloss, open: 1 }, { isRound: true, sharp: 0.7 });
    // The wall across the hall's corner in which the tunnel ends.
    const [toLeft, toRight] = tunnel.wall;
    for (const [from, to, low] of [[toLeft, -half, 0], [half, toRight, 0], [-half, half, LOW]]) {
      welder.quad([from, low, -long], [to, low, -long], [to, HIGH, -long], [from, HIGH, -long], WALL, [[from, low], [to, low], [to, HIGH], [from, HIGH]]);
    }
    welder.box([0, LOW + 0.5, -long - 0.16], [7.4, 0.14, 0.2], lampLook([0.7, 1, 0.95], 0.75));
    welder.box([0, LOW + 0.7, -long - 0.1], [8.4, 0.24, 0.24], DARK);
  });
}

// The cylinder: one smooth body with a round end, seams, two dark grilles and pairs
// of caps, and a thinner dull part behind it.
function buildBody(welder) {
  const { detail } = welder;
  const sides = [20, 32, 52][detail];
  const { at, along, long, radius } = HOLD.body;
  const height = floor + radius + 0.16;
  // Along its own x; its +z looks to the way in.
  welder.within([at[0], height, at[1]], [along[0], 0, along[1]], [0, 1, 0], [-along[1], 0, along[0]], () => {
    const start = -long / 2;
    welder.turned([start, 0, 0], [1, 0, 0], [[0, 0.02], [0.03, 0.8], [0.18, radius - 0.56], [0.46, radius - 0.24], [0.9, radius - 0.05], [1.4, radius], [long * 0.5, radius], [long - 0.5, radius], [long - 0.12, radius - 0.12], [long, radius - 0.42], [long, 0.8]], sides, YELLOW, { sharp: 0.4 });
    welder.turned([start + long, 0, 0], [1, 0, 0], [[0, 1.5], [1.4, 1.5], [1.5, 1.3], [2.8, 1.3]], sides, { colour: [0.4, 0.24, 0.07], kind: KINDS.gloss, open: 1 });
    for (const far of [1.5, 4.7, 8.8, 12.4]) {
      welder.turned([start + far, 0, 0], [1, 0, 0], [[0, radius + 0.008], [0.05, radius + 0.008]], sides, BLACK);
    }
    // A patch that lies on the body: where along it, and between which angles.
    const patch = (from, to, low, high, out, look) => {
      // With fewer pieces its straight stretches would sink into the round body.
      const pieces = 8 + detail * 2;
      const rows = [];
      for (let piece = 0; piece <= pieces; piece += 1) {
        const angle = low + ((high - low) * piece) / pieces;
        rows.push([from, to].map((x) => {
          return [start + x, Math.sin(angle) * (radius + out), Math.cos(angle) * (radius + out)];
        }));
      }
      welder.skin(rows, look, { sharp: 0.4 });
    };
    for (const far of [2.7, 11.4]) {
      patch(far - 0.1, far + 1.6, -0.62, 0.72, 0.02, BLACK);
      patch(far, far + 1.5, -0.56, 0.66, 0.035, { colour: [0.36, 0.24, 0.12], kind: KINDS.slots, open: 1 });
    }
    for (const [far, angle] of [[2.9, 0.86], [3.5, 0.86], [6.1, 0.5], [6.6, 0.5], [9.6, 0.2], [10.1, 0.2]]) {
      const way = [0, Math.sin(angle), Math.cos(angle)];
      welder.turned([start + far, way[1] * (radius - 0.03), way[2] * (radius - 0.03)], way, [[0, 0.2], [0.09, 0.19], [0.11, 0.12], [0.07, 0.1], [0.07, 0.02]], 8 + detail * 4, GLOSS_BLACK);
    }
    for (const far of [3.6, 10.8]) {
      welder.box([start + far, -radius + 0.1, 0], [1, 0.52, radius * 1.6], DARK);
    }
  });
}

// The slanted windows behind it, with a dull light behind their panes, and the wall
// beside them.
function buildWindows(welder) {
  const { detail } = welder;
  const [from, to] = windows;
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  welder.within([from[0], floor, from[1]], [along[0], 0, along[1]], [0, 1, 0], [-along[1], 0, along[0]], () => {
    const bays = 7;
    const wide = long / bays;
    welder.quad([0, 0, 0.3], [long, 0, 0.3], [long, 1.7, 0.1], [0, 1.7, 0.1], WALL);
    // The windows lean into the hall: a cheek closes each end.
    for (const x of [0, long]) {
      for (const [low, outLow, high, outHigh] of [[0, 0.3, 1.7, 0.1], [1.7, 0, 5.4, 1.2], [5.4, 1.3, HIGH, 1.5]]) {
        welder.quad([x, low, -0.1], [x, low, outLow], [x, high, outHigh], [x, high, -0.1], WALL);
      }
    }
    welder.quad([0, 5.38, 1.18], [long, 5.38, 1.18], [long, HIGH, 1.5], [0, HIGH, 1.5], WALL);
    for (let bay = 0; bay < bays; bay += 1) {
      const middle = (bay + 0.5) * wide;
      welder.quad([bay * wide, 1.7, 0], [(bay + 1) * wide, 1.7, 0], [(bay + 1) * wide, 5.4, 1.2], [bay * wide, 5.4, 1.2], lampLook([0.5, 0.56, 0.66], 0.2 + 0.05 * ((bay * 3) % 4)));
      // Dark girders outside, seen against the light.
      welder.bar([middle - wide * 0.4, 1.8, 0.09], [middle + wide * 0.3, 5.3, 1.24], 0.16, 0.06, BLACK);
      if (detail > 0) {
        welder.bar([middle + wide * 0.4, 2, 0.16], [middle - wide * 0.1, 5.2, 1.24], 0.08, 0.05, BLACK);
      }
      welder.bar([bay * wide, 1.4, 0.2], [bay * wide + 0.5, 5.6, 1.6], 0.42, 0.4, DARK, { hasEnds: true });
    }
    welder.bar([0, 1.7, 0.2], [long, 1.7, 0.2], 0.3, 0.24, GREY);
    welder.bar([0, 3.6, 0.72], [long, 3.6, 0.72], 0.1, 0.12, DARK);
    welder.truss([0, 6, 1.9], [long, 6, 1.9], { wide: 0.7, high: 0.8, bay: [5, 3, 1.8][detail], thick: 0.12, strut: 0.07, look: DARK });
  });
}

// A big smooth block with one long slope. `turn` is how it stands.
function buildBlock(welder, [x, z], turn, long, look) {
  const outline = [[-1.7, 0.02], [-1.5, 0.7], [-0.9, 1.28], [-0.5, 1.36], [0.9, 1.36], [1.2, 1.2], [1.35, 0.02]];
  welder.within([x, floor, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    drawOut(welder, outline, long / 2, -long / 2, look, { sharp: 0.7 });
    for (const end of [long / 2, -long / 2]) {
      closeEnd(welder, outline, [0, 0.4], end, look);
    }
    welder.box([0.2, 1.38, 0], [0.5, 0.05, long * 0.6], BLACK);
  });
}

export function buildHold(welder) {
  const { detail } = welder;
  const [corner, end] = windows;
  buildTunnel(welder);
  welder.quad([left, floor, front], [right, floor, front], [right, floor, back], [left, floor, back], GROUND, [[left, front], [right, front], [right, back], [left, back]]);
  // The sills of the three doors towards the orange hall and the cream corridor.
  for (const [from, to] of [[301.1, 296.9], [275.8, 266.2], [256.4, 249.6]]) {
    welder.quad([left - 0.5, floor - 0.012, from], [left + 0.3, floor - 0.012, from], [left + 0.3, floor - 0.012, to], [left - 0.5, floor - 0.012, to], GROUND);
  }
  // Slotted strips let into the floor.
  for (const [fromX, toX, fromZ, toZ] of [[47.6, 50, 278, 250], [55, 60.6, 262, 259.6]]) {
    welder.quad([fromX, floor + 0.03, fromZ], [toX, floor + 0.03, fromZ], [toX, floor + 0.03, toZ], [fromX, floor + 0.03, toZ], { ...FLOORS.slots, colour: [0.2, 0.22, 0.23] }, [[fromX, fromZ], [toX, fromZ], [toX, toZ], [fromX, toZ]]);
  }
  // The walls: on the left with the wide opening and the door to the cream corridor.
  // It goes on a little behind the slanting wall, so that no crack stays in the corner.
  const wallEnd = tunnel.wallAt + 0.5;
  welder.within([left + 0.2, floor, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    buildDoorway(welder, { middle: [271, 1.3], half: [4, 1.28], round: 0.5, z: 0, deep: 0.36, frame: TEALY, wall: WALL, box: [259, wallEnd, 0, HIGH] });
    buildDoorway(welder, { middle: [253, 1.75], half: [1.8, 1.72], round: 0.7, z: 0, deep: 0.36, frame: TEALY, wall: WALL, box: [back, 259, 0, HIGH] });
    // The broad lamp in its hood over the opening.
    welder.box([271, 3.24, -0.3], [7.6, 0.24, 0.12], lampLook([0.76, 1, 0.96], 0.85));
    welder.box([271, 3.5, -0.4], [8.6, 0.2, 0.7], DARK);
    welder.box([253, 3.9, -0.2], [1.6, 0.1, 0.14], lampLook([1, 0.8, 0.6], 0.7));
  });
  for (const [one, two] of [[[tunnel.frontAt, front], [right, front]], [[right, front], end], [corner, [corner[0], back]], [[corner[0], back], [left, back]]]) {
    welder.quad([one[0], floor, one[1]], [two[0], floor, two[1]], [two[0], roof, two[1]], [one[0], roof, one[1]], WALL);
  }
  // What the tunnel leaves open beside the small door it starts from, and the edges
  // between that and the wall of the orange hall.
  for (const [one, two] of [[[left, front], [left, 300.7]], [[left, 297.3], [left, 293.6]], [[left, front], [51, front]], [[left - 0.5, 300.8], [left + 0.02, 300.8]], [[left - 0.5, 297.2], [left + 0.02, 297.2]]]) {
    welder.quad([one[0], floor, one[1]], [two[0], floor, two[1]], [two[0], floor + 3.9, two[1]], [one[0], floor + 3.9, one[1]], WALL);
  }
  // Slanted plates along the plain walls, with dark seams between them.
  for (let z = back + 2; z < corner[1] - 2; z += 4.6) {
    welder.quad([corner[0] - 0.9, floor, z], [corner[0] - 0.9, floor, z + 4.2], [corner[0] - 0.1, floor + 3.2, z + 4.2], [corner[0] - 0.1, floor + 3.2, z], TEALY);
  }
  buildBody(welder);
  buildWindows(welder);
  // The black ceiling with its girders, and three small lamps.
  welder.quad([left, roof, front], [right, roof, front], [right, roof, back], [left, roof, back], DARK);
  for (let z = 292; z > back + 2; z -= [15, 9, 6][detail]) {
    welder.truss([left + 0.3, roof - 0.6, z], [right - 0.4, roof - 0.6, z], { wide: 0.6, high: 0.8, bay: [6, 3, 2][detail], thick: 0.12, strut: 0.07, look: DARK });
  }
  for (const [x, z] of [[63, 285], [57, 266], [72, 292]]) {
    welder.box([x, roof - 1.1, z], [0.7, 0.12, 0.26], lampLook([0.86, 0.95, 1], 0.9));
    welder.box([x, roof - 1, z], [0.9, 0.12, 0.4], DARK);
  }
  // Large smooth sloped blocks, and a dark cable drum between them.
  buildBlock(welder, [51.6, 278.6], 0.5, 4.4, GLOSS_WHITE);
  buildBlock(welder, [66.4, 291], -0.6, 5, TEALY);
  buildBlock(welder, [55, 251.4], 1.4, 4, TEALY);
  buildBlock(welder, [47.4, 263.4], 0, 4.4, TEALY);
  // A low dark kerb and cables before the cylinder.
  welder.pipe([[60, floor + 0.09, 281], [64, floor + 0.09, 283.4], [70, floor + 0.09, 286], [75, floor + 0.09, 287]], 0.09, BLACK, 6 + detail);
  welder.pipe([[60, floor + 0.09, 280.4], [63, floor + 0.09, 283.9], [71, floor + 0.09, 285.4], [75, floor + 0.09, 286.2]], 0.05, GREY, 5 + detail);
}

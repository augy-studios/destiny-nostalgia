// Explore: the way outside along the Morning Star: the airlock, the grids under
// teal lamps, the round maintenance deck, the long beam, the rusty girders, the
// deck with the white crate and the gate of eight-sided frames.
import { AIRLOCK, DECKS, GATE, GIRDERS, GIRDER_ROOT, GIRDER_WIDE } from "./spacewalk-plan.js";
import { KINDS, add, chanceAt } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, RIBS, RUST, WHITE, deeper, dishMast, lampLook, wallAt } from "./spacewalk-hull.js";

const GREEN = { colour: [0.27, 0.31, 0.31], kind: KINDS.steel, open: 1 };
const LIGHT = { colour: [0.5, 0.52, 0.55], kind: KINDS.steel, open: 1 };
const FLOORS = {
  slots: { colour: [0.44, 0.47, 0.48], kind: KINDS.slots, open: 1 },
  mesh: { colour: [0.3, 0.32, 0.33], kind: KINDS.mesh, open: 1 },
  vents: { colour: [0.62, 0.62, 0.66], kind: KINDS.vents, open: 1 },
  tiles: { colour: [0.2, 0.2, 0.23], kind: KINDS.tiles, open: 1 },
};
const HAZARD = { colour: [0.6, 0.46, 0.06], kind: KINDS.mark, open: 1 };
const TEAL_LAMP = lampLook([0.52, 1, 0.88], 1);
const WARM = { colour: [0.25, 0.175, 0.165], kind: KINDS.hull, open: 1 };
const PALE = { colour: [0.76, 0.7, 0.68], kind: KINDS.hull, open: 1 };

// A floor of grids with a rim and beams under it.
function buildDeck(welder, { box, look }) {
  const [left, right, front, back, height] = box;
  const { detail } = welder;
  const floor = FLOORS[look];
  let rim = GREEN;
  if (look === "tiles" || look === "vents") {
    rim = LIGHT;
  }
  welder.quad([left, height, front], [right, height, front], [right, height, back], [left, height, back], floor, [[left, -front], [right, -front], [right, -back], [left, -back]]);
  const low = height - 0.16;
  welder.bar([left, low, front], [left, low, back], 0.22, 0.42, rim, { hasEnds: true });
  welder.bar([right, low, front], [right, low, back], 0.22, 0.42, rim, { hasEnds: true });
  welder.bar([left, low, front], [right, low, front], 0.22, 0.42, rim, { hasEnds: true });
  welder.bar([left, low, back], [right, low, back], 0.22, 0.42, rim, { hasEnds: true });
  const step = [4, 2.6, 2][detail];
  for (let z = front - step; z > back + 0.5; z -= step) {
    welder.bar([left, height - 0.2, z], [right, height - 0.2, z], 0.12, 0.3, DARK);
  }
  if (right - left > 5) {
    for (let x = left + 2.4; x < right - 1; x += 2.4) {
      welder.bar([x, height - 0.24, front], [x, height - 0.24, back], 0.12, 0.3, DARK);
    }
  }
}

// An upright girder with nets and rings in it, as they hang under the hull.
function buildMast(welder, x, z, top, bottom, { wide = 1.5, look = GREEN, hasNet = true } = {}) {
  const { detail } = welder;
  welder.truss([x, top, z], [x, bottom, z], { wide, high: wide, bay: [3, 2, 1.5][detail], thick: 0.16, strut: 0.09, look, up: [0, 0, 1] });
  if (hasNet) {
    const net = { colour: [0.2, 0.24, 0.24], kind: KINDS.mesh, open: 1 };
    const half = wide / 2 - 0.12;
    const high = top - bottom;
    for (const [from, to] of [[0.1, 0.42], [0.55, 0.9]]) {
      const low = top - high * to;
      const up = top - high * from;
      const sheet = [[0, 0], [wide, 0], [wide, up - low], [0, up - low]];
      welder.quad([x - half, low, z - half], [x - half, low, z + half], [x - half, up, z + half], [x - half, up, z - half], net, sheet);
      welder.quad([x + half, low, z - half], [x + half, low, z + half], [x + half, up, z + half], [x + half, up, z - half], net, sheet);
      welder.box([x, up, z], [wide + 0.2, 0.2, wide + 0.2], look);
      welder.box([x, low, z], [wide + 0.2, 0.2, wide + 0.2], look);
    }
  }
}

// A strip of square lamps that hangs under the roof.
function buildLampStrip(welder, x, y, z, count) {
  welder.box([x, y + 0.1, z], [1.9, 0.24, count * 1.15 + 0.4], DARK);
  for (let index = 0; index < count; index += 1) {
    welder.box([x, y - 0.06, z + (index - (count - 1) / 2) * 1.15], [1.5, 0.14, 0.95], TEAL_LAMP);
  }
}

function buildAirlock(welder) {
  const { left, right, floor, roof, front, back } = AIRLOCK;
  const { detail } = welder;
  const middle = (left + right) / 2;
  const floorPaint = { colour: [0.2, 0.12, 0.1], kind: KINDS.slots, open: 0.8 };
  welder.quad([left, floor - 0.12, back], [right, floor - 0.12, back], [right, floor - 0.12, front], [left, floor - 0.12, front], deeper(WARM, 0.5));
  welder.quad([middle - 1.7, floor, back], [middle + 1.7, floor, back], [middle + 1.7, floor, front], [middle - 1.7, floor, front], floorPaint);
  // The walls lean in, with a pale skirt along the floor.
  for (const [side, sign] of [[left, 1], [right, -1]]) {
    welder.quad([side, floor, back], [side, floor, front], [side + sign * 1.5, floor + 0.02, front], [side + sign * 1.5, floor + 0.02, back], PALE);
    const rows = [back, back - 4.4, back - 8.8, front].map((z) => {
      return [[side + sign * 0.1, floor, z], [side, floor + 1.4, z], [side + sign * 0.35, roof - 1.2, z], [side + sign * 1.3, roof - 0.1, z], [middle, roof, z]];
    });
    welder.skin(rows, WARM, { sharp: 0.5 });
    // Ribs, boxes and pipes on the walls.
    for (const z of [front + 2, front + 6.4, front + 10.8]) {
      welder.bar([side + sign * 0.12, floor, z], [side + sign * 0.5, roof - 1, z], 0.3, 0.5, PALE, { up: [0, 0, 1] });
      welder.box([side + sign * 0.2, floor + 1.6, z - 1.8], [0.5, 1.1, 1.5], deeper(WARM, 0.8));
      welder.box([side + sign * 0.46, floor + 1.9, z - 1.5], [0.06, 0.1, 0.5], lampLook([1, 0.36, 0.12], 0.6));
      welder.box([side + sign * 0.46, floor + 1.5, z - 2.1], [0.06, 0.24, 0.12], lampLook([1, 0.22, 0.1], 0.5));
    }
    welder.pipe([[side + sign * 0.6, roof - 1.3, back], [side + sign * 0.6, roof - 1.3, front]], 0.12, GREY, 8);
    welder.pipe([[side + sign * 0.8, roof - 1, back], [side + sign * 0.8, roof - 1, front]], 0.07, RUST, 6);
  }
  welder.box([middle, roof - 0.12, front + 6], [0.7, 0.14, 6], lampLook([1, 0.72, 0.6], 0.6));
  // The outer door stands open: a thick pale frame with round corners, twice.
  const corners = (half, low, high, z) => {
    const round = 1.1;
    const list = [];
    for (const [x, y, from] of [[half - round, high - round, 0], [round - half, high - round, 1], [round - half, low + round, 2], [half - round, low + round, 3]]) {
      for (let piece = 0; piece <= 3 + detail * 2; piece += 1) {
        const angle = ((from + piece / (3 + detail * 2)) * Math.PI) / 2;
        list.push([middle + x + Math.cos(angle) * round, y + Math.sin(angle) * round, z]);
      }
    }
    return list;
  };
  const low = floor + 0.05;
  for (const [z, look] of [[front + 3.4, PALE], [front, PALE], [back - 0.4, WARM]]) {
    welder.skin([corners(2.35, low, 3, z + 0.5), corners(2.05, low, 2.75, z + 0.45), corners(2.05, low, 2.75, z - 0.45), corners(2.35, low, 3, z - 0.5)], look, { isRound: true, sharp: 0.7 });
  }
  // The walls round the outer door, from the frame to the corners of the room.
  for (const z of [front + 0.02, front + 3.4, back - 0.4]) {
    const inner = corners(2.3, low, 2.95, z);
    const outer = inner.map(([x, y]) => {
      const wayX = x - middle;
      const wayY = y - 1;
      const reach = Math.min((right - left) / 2 / Math.max(Math.abs(wayX), 0.001), 2.62 / Math.max(Math.abs(wayY), 0.001));
      return [middle + wayX * reach, 1 + wayY * reach, z];
    });
    welder.skin([inner, outer], deeper(WARM, 0.75), { isRound: true, sharp: 0.99 });
  }
  // The inner door, shut, with a dark window and the wheel under it.
  welder.box([middle, 0.6, back - 0.3], [4.6, 4.8, 0.2], deeper(WARM, 0.7));
  welder.box([middle, 1.7, back - 0.44], [2.6, 1.1, 0.1], { colour: [0.02, 0.02, 0.025], kind: KINDS.steel, open: 1 });
  welder.turned([middle, -0.1, back - 0.4], [0, 0, -1], [[0, 0.7], [0.12, 0.7], [0.14, 0.5], [0.05, 0.45], [0.05, 0.01]], [10, 16, 24][detail], PALE);
  // Outside: a white shell round it, its edges rounded.
  const shell = [front - 0.5, front + 0.4, back + 2].map((z, index) => {
    let more = 0.4;
    if (index === 0) {
      more = 0;
    }
    return [
      [left - 0.4 - more, floor - 0.4], [left - 0.9 - more, floor + 0.4], [left - 0.9 - more, roof - 0.9], [left + 0.2 - more, roof + 0.4 + more],
      [right + more, roof + 0.4 + more], [right + 0.9 + more, roof - 0.9], [right + 0.9 + more, floor + 0.4], [right + 0.2 + more, floor - 0.4 - more],
    ].map(([x, y]) => {
      return [x, y, z];
    });
  });
  welder.skin(shell, WHITE, { isRound: true, sharp: 0.9 });
  const edge = shell[0];
  const inside = edge.map(([x, y, z]) => {
    return [middle + (x - middle) * 0.86, 1 + (y - 1) * 0.86, z + 0.3];
  });
  welder.skin([edge, inside], GREY, { isRound: true });
  welder.box([middle + 2.9, 3.4, front - 0.7], [0.5, 0.2, 0.3], lampLook([1, 0.2, 0.12], 0.8));
}

// Everything under the ribbed roof before the maintenance deck.
function buildCorridor(welder) {
  const { detail } = welder;
  // Ribs of the roof, right across the way.
  for (let z = 42; z > -34; z -= [6, 3, 2][detail]) {
    welder.bar([5.8, 8.35, z], [-9.4, 9.12, z], 0.24, 0.42, FRAME);
  }
  buildLampStrip(welder, 2.2, 7.4, 34, 3);
  buildLampStrip(welder, 2.4, 7.4, 12, 4);
  for (const [x, z] of [[2.2, 34], [2.4, 12]]) {
    welder.bar([x, 8.6, z - 1.4], [x, 7.5, z - 1.4], 0.12, 0.12, FRAME);
    welder.bar([x, 8.6, z + 1.4], [x, 7.5, z + 1.4], 0.12, 0.12, FRAME);
  }
  // A thick duct along the wall, and a light mast on the open side.
  welder.turned([5, -3.8, 40], [0, 0, -1], [[0, 0.1], [0, 1], [35, 1], [35, 0.1]], [8, 14, 20][detail], GREY);
  for (let z = 38; z > 6; z -= 4) {
    welder.turned([5, -3.8, z], [0, 0, -1], [[0, 1.08], [0.3, 1.08]], [8, 14, 20][detail], DARK);
  }
  buildMast(welder, -7.4, 31, 9, -8);
  buildMast(welder, -8, 17.4, 9, -13);
  buildMast(welder, -5.6, 8.6, 9, -7, { wide: 1.1, hasNet: false });
  // The pillar under the last grid, thick and round.
  welder.turned([0, -2.6, 11], [0, -1, 0], [[0, 2.2], [0.5, 2.5], [5, 2.5], [5.4, 2.1], [8, 1.5], [8.2, 0.1]], [10, 18, 26][detail], GREEN);
  welder.turned([0, -4.2, 11], [0, -1, 0], [[0, 2.62], [0.5, 2.62]], [10, 18, 26][detail], HAZARD);
  // Beams across from the wall to the masts, which carry the grids.
  for (const [z, y] of [[42, -2.4], [35, -2.4], [26.5, -1.6], [21.6, -1.6], [14, -2.8], [8, -2.8]]) {
    welder.truss([6.2, y - 0.4, z], [-7.6, y - 0.4, z], { wide: 0.5, high: 0.7, bay: 1.4, thick: 0.13, strut: 0.08, look: GREEN, sides: "left right" });
  }
  // A long lattice beam at the height of the eyes on the open side, as a rail.
  welder.truss([-8.2, 2.4, 40], [-8.2, 2.4, 4], { wide: 0.8, high: 1, bay: [4, 2.4, 1.6][detail], thick: 0.14, strut: 0.09, look: GREEN });
  welder.railing([[-3.4, -1.8, 44], [-3.4, -1.8, 33]], GREEN);
  welder.railing([[-2.6, -1, 28.5], [-2.6, -1, 20]], GREEN);
  welder.railing([[-3.6, -2.2, 15.5], [-3.6, -2.2, 10]], GREEN);
  // Cables that hang from the roof.
  for (let index = 0; index < [4, 10, 18][detail]; index += 1) {
    const x = -8.5 + chanceAt(index, 1, 2) * 3.4;
    const z = 40 - chanceAt(index, 2, 2) * 70;
    const long = 3 + chanceAt(index, 3, 2) * 9;
    welder.pipe([[x, 9, z], [x, 9 - long, z]], 0.035, DARK, 4);
    welder.turned([x, 9 - long, z], [0, -1, 0], [[0, 0.05], [0.1, 0.16], [0.7, 0.16], [0.8, 0.02]], 7, GREY);
  }
  // Doors, vents and warnings on the wall.
  for (const z of [37, 24.6, 16, 5]) {
    welder.box([5.86, 1.2, z], [0.3, 3.4, 2.2], GREY);
    welder.box([5.68, 1.2, z], [0.14, 2.7, 1.5], DARK);
    welder.box([5.58, 3.4, z], [0.2, 0.16, 1.2], lampLook([0.8, 1, 0.94], 0.8));
  }
}

// The maintenance deck: grids on a rounded white body, a wall with a hatch
// behind it, lamps in eight-sided frames above, and a bundle of masts.
function buildMaintenance(welder) {
  const { detail } = welder;
  const [left, right, front, back, height] = DECKS[3].box;
  const middleZ = (front + back) / 2;
  // The body under the deck, round at its lower edges.
  const profile = [
    [6.4, -0.5], [left - right + 6, -0.5], [left - right + 5.2, -1.2], [left - right + 5.6, -6.2], [left - right + 6.6, -8.4], [left - right + 9, -9.8], [2, -10.6], [6.4, -10],
  ].map(([x, y]) => {
    return [x, height + y];
  });
  const rows = [[front - 0.4, 0.94], [front - 1.4, 1], [middleZ + 6, 1.02], [middleZ - 6, 1.02], [back + 1.4, 1], [back + 0.4, 0.94]].map(([z, share]) => {
    return profile.map(([x, y]) => {
      return [6 + (x - 6) * share, height - 5 + (y - height + 5) * share, z];
    });
  });
  welder.skin(rows, WHITE, { isRound: true, sharp: 0.55 });
  for (const row of [rows[0], rows[rows.length - 1]]) {
    welder.skin([row, row.map(([x, y, z]) => {
      return [6 + (x - 6) * 0.04, height - 5 + (y - height + 5) * 0.04, z];
    })], WHITE, {
      isRound: true,
      sheetAt([x, y]) {
        return [x, y];
      },
    });
  }
  const face = left - right + 4.62;
  // Dark slits in a row, long vents along the bottom, and little girders that
  // jut out and end in the air.
  for (let z = front - 3; z > back + 2; z -= 2.6) {
    welder.box([face + 0.1, height - 3, z], [0.7, 0.34, 1.4], DARK);
  }
  for (let z = front - 5.5; z > back + 3; z -= 8.6) {
    welder.turned([face + 1.7, height - 8.9, z + 3.6], [0, 0, -1], [[0, 0.5], [7.4, 0.5]], 8, DARK);
  }
  for (const [z, y, long] of [[-4, -4.4, 7], [-21, -4.8, 8.5], [-31, -4.2, 6]]) {
    welder.truss([face + 1, height + y, z], [face - long, height + y - 0.9, z + 1.6], { wide: 1.3, high: 0.9, bay: 1.3, thick: 0.14, strut: 0.08, look: DARK });
  }
  // Slanting stays under the rim of the deck.
  for (let z = front - 1.5; z > back; z -= 4) {
    welder.bar([left + 0.1, height - 0.3, z], [face + 0.2, height - 2.2, z], 0.18, 0.18, GREEN);
  }
  // The wall behind the deck: a tall panel with its hatch, dark posts beside it.
  const wall = 6;
  welder.box([wall - 0.2, height + 5.8, middleZ], [0.7, 11.8, 9.4], LIGHT, "right");
  for (const side of [-1, 1]) {
    welder.box([wall - 0.7, height + 5.8, middleZ + side * 5.4], [1.5, 11.8, 1.5], DARK);
    for (const y of [3.4, 7.2]) {
      welder.box([wall - 1.48, height + y, middleZ + side * 5.4], [0.05, 0.16, 1.5], HAZARD);
    }
  }
  for (const y of [3.4, 7.2]) {
    welder.truss([wall - 0.95, height + y, middleZ - 4.7], [wall - 0.95, height + y, middleZ + 4.7], { wide: 0.6, high: 0.5, bay: 0.7, thick: 0.1, strut: 0.06, look: LIGHT });
  }
  for (const z of [-2.3, 0.2, 2.6]) {
    welder.box([wall - 0.56, height + 8.2, middleZ + z], [0.08, 3.4, 0.05], DARK);
    welder.box([wall - 0.56, height + 5.2, middleZ + z], [0.08, 3, 0.05], DARK);
  }
  const sides = [12, 20, 32][detail];
  welder.box([wall - 0.6, height + 1.5, middleZ], [0.2, 2.1, 5], GREY);
  welder.turned([wall - 0.66, height + 1.5, middleZ], [-1, 0, 0], [[0, 1.1], [0.14, 1.06], [0.16, 0.78], [0.05, 0.74], [0.05, 0.4], [0.2, 0.36], [0.22, 0.01]], sides, LIGHT, { sheetAt: sideways });
  buildNumber(welder, wall - 0.58, height + 0.62, middleZ + 1.2);
  // White panels with nets left and right of it.
  for (const [z, long] of [[-3.4, 9], [-29.6, 8]]) {
    welder.box([wall - 0.05, height + 5.5, z], [0.5, 7, long], WHITE, "right");
    welder.box([wall - 0.34, height + 7.6, z], [0.1, 2, long - 1.4], { colour: [0.12, 0.13, 0.15], kind: KINDS.ribs, open: 1 });
    welder.bar([wall - 0.4, height + 5.2, z - long / 2], [wall - 0.4, height + 5.2, z + long / 2], 0.3, 0.34, WHITE);
    welder.bar([wall - 0.4, height + 4.5, z - long / 2], [wall - 0.4, height + 4.5, z + long / 2], 0.3, 0.34, WHITE);
  }
  // Tanks, cable drums and racks that stand along the wall.
  buildTank(welder, [2.6, height + 1.1, -5.2], [0, 0, -1], 1, 3.4);
  welder.turned([3.4, height + 1.25, -24], [-1, 0, 0], [[0, 0.1], [0, 1.2], [0.24, 1.25], [0.3, 0.84], [1, 0.84], [1.06, 1.25], [1.3, 1.2], [1.34, 0.5], [1.6, 0.4], [1.7, 0.05]], sides, GREY);
  for (const z of [-9.6, -27]) {
    for (let index = 0; index < 3; index += 1) {
      welder.turned([4.6, height, z + index * 0.78], [0, 1, 0], [[0, 0.3], [0.1, 0.34], [2.2, 0.34], [2.5, 0.2], [2.7, 0.08]], [6, 10, 14][detail], LIGHT);
    }
    welder.box([4.8, height + 1.1, z + 0.8], [0.2, 2.4, 2.8], DARK);
  }
  for (const [x, z, wide] of [[-12, -30, 1.6], [-13, 0, 1.2], [-3, -31.6, 2]]) {
    welder.box([x, height + 0.55, z], [wide, 1.1, 1.1], WHITE);
    welder.box([x, height + 0.55, z], [wide * 0.3, 1.16, 1.16], GREY);
  }
  // The bundle of masts, a little to the open side, and thick pipes on the floor.
  for (const [x, z] of [[-6.6, -14.8], [-4.4, -16.8]]) {
    buildMast(welder, x, z, 9, -26, { wide: 1.7 });
  }
  welder.turned([-5.5, 9, -13.6], [0, -1, 0], [[0, 0.46], [11.8, 0.46]], sides, GREEN);
  welder.turned([-7.6, 9, -16.6], [0, -1, 0], [[0, 0.3], [11.8, 0.3]], sides, GREEN);
  welder.pipe([[-14.4, height + 0.3, -8], [-9, height + 0.3, -11], [-5.4, height + 0.3, -13]], 0.24, GREEN, 8);
  welder.pipe([[-14.4, height + 0.3, -26], [-8, height + 0.3, -20], [-5, height + 0.3, -17]], 0.2, GREEN, 8);
  // Frames with eight sides under the roof, each with its lamp.
  for (const [x, z] of [[-9.5, -4], [-1, -4.4], [-9.5, -15.4], [-1, -15.4], [-9.5, -27.6], [-1, -27.6]]) {
    buildLampFrame(welder, x, 6.5, z, x < -5 || z === -15.4);
  }
  for (const x of [-14.2, -5.2, 3.6]) {
    welder.truss([x, 7.4, 3], [x, 7.4, -35], { wide: 0.7, high: 1.6, bay: [6, 3.2, 2.2][detail], thick: 0.2, strut: 0.12, look: GREEN });
  }
  // The roof goes on above the open side of the deck.
  welder.skin([[4, 9.5], [-36, 9.5]].map(([z, y]) => {
    return [[-9.4, y - 0.4, z], [-15.6, y - 0.2, z], [-16.4, y + 0.6, z], [-15.8, y + 1.7, z], [-10.4, y + 3.2, z]];
  }), { ...RIBS, open: 0.8 }, { sharp: 0.8 });
  for (const z of [4, -36]) {
    welder.quad([-9.4, 9.1, z], [-15.6, 9.3, z], [-15.8, 11.2, z], [-10.4, 12.7, z], GREY);
  }
  welder.railing([[left + 0.2, height, front - 0.2], [left + 0.2, height, -12]], GREEN);
  welder.railing([[left + 0.2, height, -19], [left + 0.2, height, back + 0.2], [-7, height, back + 0.2]], GREEN);
  welder.railing([[4, height, front - 0.2], [-1, height, front - 0.2]], GREEN);
  // A crane hook on its cable, before the wall.
  welder.pipe([[-12.4, 9, -20], [-12.4, 1.6, -20]], 0.05, DARK, 5);
  welder.box([-12.4, 1.4, -20], [0.5, 0.6, 0.4], HAZARD);
  welder.pipe([[-12.4, 1.1, -20], [-12.4, 0.6, -20], [-12.1, 0.4, -20], [-11.9, 0.7, -20]], 0.06, FRAME, 6);
}

// A flat round thing that looks along x: its plates run up and across.
function sideways([, y, z]) {
  return [z, y];
}

// "68", as it stands on the wall, from little bars.
function buildNumber(welder, x, y, z) {
  const ink = { colour: [0.02, 0.022, 0.03], kind: KINDS.steel, open: 1 };
  const glyphs = [["top", "left", "lowLeft", "lowRight", "middle", "bottom"], ["top", "left", "right", "lowLeft", "lowRight", "middle", "bottom"]];
  const strokes = {
    top: [0, 0.6, 0.34, 0.09], middle: [0, 0.3, 0.34, 0.09], bottom: [0, 0, 0.34, 0.09],
    left: [0.15, 0.45, 0.09, 0.36], right: [-0.15, 0.45, 0.09, 0.36], lowLeft: [0.15, 0.15, 0.09, 0.36], lowRight: [-0.15, 0.15, 0.09, 0.36],
  };
  glyphs.forEach((names, index) => {
    for (const name of names) {
      const [aside, up, wide, high] = strokes[name];
      // One looks along +x at this wall, so the next figure stands at a bigger z.
      welder.box([x - 0.02, y + up, z - 0.7 + index * 0.56 - aside], [0.03, high, wide], ink);
    }
  });
}

function buildTank(welder, middle, along, radius, long) {
  const { detail } = welder;
  const sides = [10, 16, 26][detail];
  const from = add(middle, along, -long / 2);
  welder.turned(from, along, [[0, 0.02], [0.02, radius * 0.5], [0.16, radius * 0.86], [0.42, radius], [long - 0.42, radius], [long - 0.16, radius * 0.86], [long, radius * 0.5], [long, 0.02]], sides, LIGHT);
  for (const share of [0.24, 0.76]) {
    welder.turned(add(from, along, long * share - 0.12), along, [[0, radius + 0.05], [0.24, radius + 0.05]], sides, FRAME);
    const at = add(from, along, long * share);
    welder.box([at[0], at[1] - radius, at[2]], [radius * 1.3, 0.34, 0.34], FRAME);
  }
}

function buildLampFrame(welder, x, y, z, isLit) {
  const places = [];
  for (let index = 0; index < 8; index += 1) {
    const angle = ((index + 0.5) / 8) * Math.PI * 2;
    places.push([x + Math.cos(angle) * 2.3, y, z + Math.sin(angle) * 2.3]);
  }
  places.forEach((place, index) => {
    welder.bar(place, places[(index + 1) % 8], 0.2, 0.36, GREEN, { hasEnds: true });
    if (index % 2 === 0) {
      welder.bar(place, [x + (place[0] - x) * 1.9, y + 0.9, z + (place[2] - z) * 1.9], 0.18, 0.26, GREEN);
    }
  });
  welder.box([x, y + 0.24, z], [2.5, 0.2, 1.9], DARK);
  if (isLit) {
    welder.box([x, y + 0.1, z], [2.1, 0.14, 1.5], TEAL_LAMP);
  }
}

// The long beam, the landing at its end and the rusty girders after it.
function buildBeams(welder) {
  const { detail } = welder;
  const [left, right, front, back, height] = DECKS[4].box;
  const middle = (left + right) / 2;
  welder.truss([middle, height - 0.75, front], [middle, height - 0.75, back], { wide: right - left, high: 1.1, bay: [4, 2.6, 1.9][detail], thick: 0.18, strut: 0.12, look: GREEN, sides: "left right bottom" });
  // A second beam under it, bare and rusty.
  welder.truss([middle + 5, height - 5.4, -30], [middle + 1.4, height - 3.6, -68], { wide: 1.2, high: 1.2, bay: [4, 2.6, 1.9][detail], thick: 0.16, strut: 0.1, look: RUST });
  for (const [x, z, bottom] of [[-8.6, -39, -15], [-1.4, -50.6, -14], [-9.4, -59, -17]]) {
    buildMast(welder, x, z, 6.6, bottom, { wide: 1.4, hasNet: z !== -50.6 });
  }
  for (const z of [-38, -50, -61]) {
    welder.truss([wallAt(z, height - 1.2) + 1, height - 1.4, z], [-9.6, height - 1.4, z], { wide: 0.8, high: 0.9, bay: 1.5, thick: 0.15, strut: 0.09, look: DARK });
  }
  // The landing: a round body with a warning band under it, and machines.
  welder.turned([-2.6, -4.4, -66.6], [0, -1, 0], [[0, 3.4], [0.9, 3.7], [1.6, 3.7], [2.6, 3.1], [4.2, 2.8], [4.8, 2], [5, 0.1]], [12, 20, 32][detail], GREEN);
  welder.turned([-2.6, -5.5, -66.6], [0, -1, 0], [[0, 3.76], [0.5, 3.76]], [12, 20, 32][detail], HAZARD);
  buildTank(welder, [2.2, -2.9, -66.4], [0, 0, 1], 1, 4.4);
  welder.box([-8.2, -3.4, -69], [1.4, 1.2, 1], WHITE);
  buildLampStrip(welder, 1.4, 2.6, -60, 2);
  welder.truss([7, 3.1, -60], [0, 3.1, -60], { wide: 0.7, high: 0.6, bay: 1.2, thick: 0.13, strut: 0.08, look: GREEN });
  welder.railing([[-9.3, -4, -63.4], [-9.3, -4, -69.8]], GREEN);

  for (const [index, girder] of GIRDERS.entries()) {
    const { z, reach, isDark } = girder;
    let look = RUST;
    if (isDark) {
      look = DARK;
    }
    const top = girder.height;
    const root = GIRDER_ROOT;
    const tip = root - reach;
    const wide = GIRDER_WIDE;
    // It gets thinner to its tip: bars on the edges, plates on top, struts.
    const high = (share) => {
      return 1.7 - share * 1.15;
    };
    // Two broad planks with cross pieces, open between them.
    for (let far = 0.4; far < reach; far += [4, 2.6, 2][detail]) {
      welder.box([root - far, top - 0.1, z], [0.5, 0.12, wide], look);
    }
    for (const side of [-1, 1]) {
      const edge = z + (side * wide) / 2;
      welder.bar([root, top - 0.1, edge - side * 0.18], [tip, top - 0.1, edge - side * 0.18], 0.52, 0.22, look, { hasEnds: true });
      welder.bar([root, top - high(0), edge], [tip, top - high(1), edge], 0.2, 0.26, look, { hasEnds: true });
      const bays = Math.round(reach / [4, 2.6, 2][detail]);
      for (let bay = 0; bay <= bays; bay += 1) {
        const share = bay / bays;
        const x = root - reach * share;
        welder.bar([x, top - 0.12, edge], [x, top - high(share), edge], 0.15, 0.15, look, { up: [1, 0, 0] });
        if (bay < bays) {
          welder.bar([x, top - 0.12, edge], [root - (reach * (bay + 1)) / bays, top - high((bay + 1) / bays), edge], 0.12, 0.12, look, { up: [0, 0, 1] });
        }
      }
    }
    // The thick shoe that holds it on the hull.
    welder.skin([[root - 2.4, 1.2, 1], [root - 1.4, 1.7, 1.5], [root + 1, 2.6, 2.4], [root + 3, 3, 2.8]].map(([x, half, deep]) => {
      return [[x, top + 0.24, z - half], [x, top + 0.24, z + half], [x, top - deep, z + half * 0.9], [x, top - deep, z - half * 0.9]];
    }), look, { isRound: true, sharp: 0.9 });
    if (index % 2 === 1) {
      dishMast(welder, [tip + 1.6, top - 0.9, z], [-1, 0.06, 0.2], 3.4);
    }
  }
}

// The two decks of dark tiles: the white one, and the hidden one with its crate.
function buildLastDecks(welder) {
  const { detail } = welder;
  const [left, right, , back, height] = DECKS[6].box;
  // A white tongue of hull beside the deck, with rows of slits and red lamps.
  welder.skin([-96, -99, -111, -113].map((z, index) => {
    const share = [0.4, 1, 1, 0.5][index];
    return [[7.4, 1.4, z], [7.4 - 1.6 * share, 1, z], [7.4 - 2.4 * share, -0.4, z], [7.4 - 2.4 * share, -3.6, z], [7.6, -4.6, z]];
  }), WHITE, { sharp: 0.7 });
  for (let row = 0; row < 3; row += 1) {
    for (let index = 0; index < 9; index += 1) {
      welder.box([4.98, -0.9 - row * 0.62, -100.6 - index * 1.1], [0.08, 0.16, 0.72], DARK);
    }
  }
  welder.box([5, 0.6, -105.4], [0.2, 0.14, 5], lampLook([1, 0.12, 0.08], 0.7));
  for (const z of [-102.6, -109.4]) {
    welder.bar([left + 0.4, height - 0.4, z], [7, height - 3.2, z], 0.24, 0.24, FRAME);
  }
  welder.railing([[left + 0.2, height, -101.2], [left + 0.2, height, -103.4]], LIGHT);
  welder.box([left + 1, height + 0.45, back + 1], [1.3, 0.9, 0.9], WHITE);
  // The hidden deck lies lower, on a pillar, under a great pipe.
  const [hiddenLeft, hiddenRight, hiddenFront, hiddenBack, low] = DECKS[7].box;
  const x = (hiddenLeft + hiddenRight) / 2;
  const z = (hiddenFront + hiddenBack) / 2;
  const sides = [10, 16, 26][detail];
  welder.turned([x, low - 0.3, z], [0, -1, 0], [[0, 1.4], [0.6, 1.1], [5, 0.9], [5.4, 1.6], [6, 1.6], [6.6, 0.1]], sides, GREY);
  welder.turned([hiddenLeft - 1, low + 4.8, hiddenBack - 1], [1, 0, 0.1], [[0, 0.1], [0, 1.2], [9, 1.2], [9, 0.1]], sides, FRAME);
  welder.bar([x, low, hiddenBack + 0.6], [x, low + 4.4, hiddenBack - 0.6], 0.6, 0.6, LIGHT);
  welder.truss([hiddenRight, low - 0.5, z + 2], [6, low + 0.6, z], { wide: 1, high: 0.9, bay: 1.7, thick: 0.15, strut: 0.09, look: DARK });
  // The crate.
  welder.box([x, low + 0.5, z - 1.4], [2, 0.9, 1.2], WHITE);
  welder.box([x, low + 0.98, z - 1.4], [2.1, 0.14, 1.3], LIGHT);
  welder.box([x, low + 0.62, z - 0.78], [0.5, 0.2, 0.06], lampLook([0.6, 0.86, 1], 0.8));
  for (const side of [-0.8, 0.8]) {
    welder.box([x + side, low + 0.5, z - 1.4], [0.16, 0.98, 1.28], GREY);
  }
}

// Frames with eight sides, one after the other, before the hangar.
function buildGate(welder) {
  const { detail } = welder;
  const [middleX, middleY] = GATE.middle;
  const { radius, front, back } = GATE;
  const steel = { colour: [0.56, 0.58, 0.64], kind: KINDS.steel, open: 1 };
  const cornersAt = (z, reach) => {
    const list = [];
    for (let index = 0; index < 8; index += 1) {
      const angle = ((index + 0.5) / 8) * Math.PI * 2;
      list.push([middleX + Math.cos(angle) * reach, middleY + Math.sin(angle) * reach, z]);
    }
    return list;
  };
  const frames = [front - 1.5, front - 7, front - 12.5, front - 18];
  frames.forEach((z, order) => {
    const places = cornersAt(z, radius);
    const outer = cornersAt(z, radius + 0.55);
    places.forEach((place, index) => {
      const next = (index + 1) % 8;
      welder.bar(place, places[next], 0.62, 0.44, steel, { up: [0, 0, 1], hasEnds: true });
      welder.bar(outer[index], outer[next], 0.12, 0.7, FRAME, { up: [0, 0, 1] });
      // Long stays from one frame to the next.
      if (order < frames.length - 1) {
        const far = cornersAt(frames[order + 1], radius);
        welder.bar(place, far[index], 0.2, 0.24, steel);
        if (index % 2 === order % 2) {
          welder.bar(place, far[next], 0.13, 0.13, steel);
        }
      }
      // Arms out into the dark, to the hull and to the open side.
      if (order === 1 && index % 2 === 0) {
        const [x, y] = [place[0] - middleX, place[1] - middleY];
        welder.bar(place, [middleX + x * 2.7, middleY + y * 2.2, z + 1.5], 0.34, 0.5, steel, { hasEnds: true });
      }
    });
    welder.box([middleX, middleY + radius - 0.3, z], [1.4, 0.12, 0.3], lampLook([0.72, 0.86, 1], 0.9));
  });
  const floor = middleY - 2.5;
  welder.quad([-1.6, floor, front], [1.6, floor, front], [1.6, floor, back], [-1.6, floor, back], { ...FLOORS.slots, colour: [0.6, 0.62, 0.66] }, [[-1.6, 0], [1.6, 0], [1.6, front - back], [-1.6, front - back]]);
  for (const x of [-1.6, 1.6]) {
    welder.bar([x, floor - 0.12, front], [x, floor - 0.12, back], 0.18, 0.34, steel, { hasEnds: true });
  }
  for (let z = front - 1; z > back; z -= [4, 2.4, 1.6][detail]) {
    welder.bar([-1.6, floor - 0.2, z], [1.6, floor - 0.2, z], 0.1, 0.24, FRAME);
  }
  // Tanks and pipes beside it, half lost in the dark.
  buildTank(welder, [5.6, -3.4, -119], [0, 0, 1], 1.3, 6);
  welder.pipe([[4.8, 2.4, front], [4.8, 2.4, -120], [3.6, 3.4, -124], [3.6, 3.4, back]], 0.3, FRAME, 10);
  welder.pipe([[-4.6, -2.6, -114], [-4.6, -2.6, back]], 0.26, FRAME, 10);
}

export function buildStart(welder) {
  buildAirlock(welder);
  for (const deck of DECKS.slice(0, 3)) {
    buildDeck(welder, deck);
  }
}

export function buildRoute(welder) {
  buildCorridor(welder);
}

export function buildMiddle(welder) {
  buildDeck(welder, DECKS[3]);
  buildMaintenance(welder);
}

export function buildReach(welder) {
  buildDeck(welder, DECKS[4]);
  buildDeck(welder, DECKS[5]);
  buildBeams(welder);
}

export function buildEnd(welder) {
  buildDeck(welder, DECKS[6]);
  buildDeck(welder, DECKS[7]);
  buildLastDecks(welder);
  buildGate(welder);
}

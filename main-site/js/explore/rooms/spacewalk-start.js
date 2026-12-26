// Explore: right outside the airlock of the Morning Star. The porch, the deck with
// the white dome under its table, the slot in the wall with a tank in it, the masts
// on the open side, the ribbed roof with its lamp, and the bright catwalk.
import { DECKS, underAt } from "./spacewalk-plan.js";
import { KINDS, chanceAt } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, RUST, WHITE, lampLook } from "./spacewalk-hull.js";
import {
  BLACK, FLOORS, GREEN, LIGHT, PAINT, RED_LAMP, TEAL_LAMP, buildBeam, buildCable, buildClutter, buildCrate, buildDeck, buildLadder, buildMast,
} from "./spacewalk-parts.js";

const STRIPE = { colour: [0.3, 0.18, 0.16], kind: KINDS.steel, open: 1 };
const YELLOW = { colour: [0.78, 0.52, 0.1], kind: KINDS.steel, open: 1 };

// The lamp under the roof: square bright cells in a dark frame, as wide as a room.
export function buildRoofLamp(welder, x, y, z, across, along) {
  welder.box([x, y + 0.2, z], [across * 1.9 + 0.7, 0.3, along * 1.7 + 0.7], DARK);
  for (let column = 0; column < across; column += 1) {
    for (let row = 0; row < along; row += 1) {
      welder.box([x + (column - (across - 1) / 2) * 1.9, y, z + (row - (along - 1) / 2) * 1.7], [1.7, 0.2, 1.5], TEAL_LAMP, "top");
    }
  }
}

// Beams, girders and pipes under the roof along a stretch of it, and cables that
// hang from it with hooks and little lamps.
export function buildRoofWork(welder, front, back) {
  const { detail } = welder;
  for (let z = front - 1; z > back; z -= [8, 3.6, 2.4][detail]) {
    welder.bar([5.8, underAt(z, 5.8) - 0.3, z], [-9.4, underAt(z, -9.4) - 0.3, z], 0.24, 0.42, FRAME);
  }
  welder.truss([-8.6, 8, front], [-8.6, 8, back], { wide: 0.9, high: 1.3, bay: [7, 3.2, 2][detail], thick: 0.18, strut: 0.1, look: GREEN });
  for (const [x, y, radius] of [[4.9, 7.7, 0.26], [4.3, 8, 0.16], [5.4, 6.9, 0.12]]) {
    welder.pipe([[x, y, front], [x, y, back]], radius, FRAME, 5 + detail * 2);
    for (let z = front - 4; z > back; z -= [12, 8, 6][detail]) {
      welder.box([x + 0.2, y, z], [radius * 2 + 0.5, radius * 2 + 0.14, 0.24], DARK);
    }
  }
  for (let index = 0; index < [1, 4, 8][detail]; index += 1) {
    const x = -9.5 + chanceAt(index, front, 2) * 5;
    const z = front - chanceAt(index, front, 3) * (front - back);
    const long = 3 + chanceAt(index, front, 4) * 4;
    welder.pipe([[x, 9, z], [x, 9 - long, z]], 0.035, DARK, 4);
    welder.turned([x, 9 - long, z], [0, -1, 0], [[0, 0.05], [0.1, 0.16], [0.7, 0.16], [0.8, 0.02]], 7, GREY);
    if (index % 2 === 0) {
      buildCable(welder, [x, 8.6, z], [x + 5, 8.2, z - 6], 0.9);
    }
  }
}

// The great smooth plates of the wall under the roof, each with its own shade, and
// the dark ledges between them.
export function buildWallWork(welder, front, back, seed) {
  const { detail } = welder;
  for (const [low, high, out] of [[-14, -9.4, 0.5], [1.6, 2.5, 0.75], [6, 6.5, 0.4]]) {
    welder.box([6.1 - out / 2, (low + high) / 2, (front + back) / 2], [out, high - low, front - back], WHITE, "right");
  }
  welder.box([5.7, 1.4, (front + back) / 2], [0.7, 0.3, front - back], DARK, "right");
  buildClutter(welder, (front - back) * 0.3, seed, (along, up) => {
    return [5.95, -8.6 + up * 14, front - along * (front - back)];
  }, "x");
  for (let z = front - 4; z > back + 2; z -= 9.4) {
    welder.box([5.94, 4.2, z], [0.16, 2.2, 0.9], DARK, "right");
    welder.box([5.9, -4.6, z - 3], [0.24, 1.2, 1.9], GREY, "right");
    if (detail > 0) {
      welder.pipe([[5.9, -8.8, z - 5], [5.7, -8.4, z - 5], [5.7, 1, z - 5], [5.9, 1.3, z - 5]], 0.09, FRAME, 5 + detail);
      // Little numbers and signs in dark paint.
      welder.box([5.95, 0.2, z - 6.4], [0.12, 0.5, 0.1], DARK, "right");
      welder.box([5.95, 0.2, z - 6.8], [0.12, 0.5, 0.3], DARK, "right");
    }
  }
}

// Upright fuel cells that hang in a cluster from a dark frame.
function buildCluster(welder, x, y, z, count) {
  const { detail } = welder;
  const sides = [7, 12, 18][detail];
  welder.box([x, y + 0.6, z], [count * 2 + 0.8, 1.2, 4.4], DARK);
  for (let index = 0; index < count; index += 1) {
    for (const deep of [-1.05, 1.05]) {
      const at = [x + (index - (count - 1) / 2) * 2, y, z + deep];
      welder.turned(at, [0, -1, 0], [[0, 0.8], [0.3, 0.92], [2.4, 0.92], [2.7, 0.7], [3, 0.7], [3.1, 0.3], [3.7, 0.22], [3.72, 0.02]], sides, { colour: [0.13, 0.14, 0.15], kind: KINDS.steel, open: 1 });
      welder.turned([at[0], y - 1.2, at[2]], [0, -1, 0], [[0, 0.96], [0.16, 0.96]], sides, FRAME);
    }
  }
  if (detail > 0) {
    welder.pipe([[x - count, y - 2.2, z + 2.2], [x + count, y - 2.4, z + 2.2]], 0.08, FRAME, 6);
    welder.railing([[x - count, y + 1.2, z + 2.1], [x + count, y + 1.2, z + 2.1]], DARK);
  }
}

// The white dome, the table of girders over it, and what stands on the deck.
function buildDome(welder) {
  const { detail } = welder;
  const [left, right, front, back, floor] = DECKS.dome.box;
  const sides = [16, 28, 48][detail];
  // The floor has cut corners on its open side.
  const rim = [[right, front], [-7, front], [left, front - 8], [left, back + 8], [-7, back], [right, back]];
  const middle = [-4, (front + back) / 2];
  const sheetAt = ([x, , z]) => {
    return [x, z];
  };
  welder.skin([rim.map(([x, z]) => {
    return [x, floor, z];
  }), rim.map(() => {
    return [middle[0], floor, middle[1]];
  })], FLOORS.plates, { isRound: true, sheetAt });
  // Its body gets narrower below.
  welder.skin([[0, 1], [0.5, 1.02], [0.9, 1], [3.6, 0.8], [5.4, 0.5], [5.5, 0.02]].map(([down, share]) => {
    return rim.map(([x, z]) => {
      return [right + (x - right) * share, floor - down, middle[1] + (z - middle[1]) * share];
    });
  }), GREY, { isRound: true, sharp: 0.7 });
  // A broad pale band of paint across it, vents, and lines.
  welder.box([-4, floor + 0.01, 198.4], [18.4, 0.05, 1.9], PAINT, "bottom");
  for (const [x, z, wide, long] of [[2.6, 186, 3, 15], [-11.6, 187, 2.2, 13]]) {
    welder.box([x, floor + 0.03, z], [wide + 0.4, 0.06, long + 0.4], GREEN, "bottom");
    welder.quad([x - wide / 2, floor + 0.08, z + long / 2], [x + wide / 2, floor + 0.08, z + long / 2], [x + wide / 2, floor + 0.08, z - long / 2], [x - wide / 2, floor + 0.08, z - long / 2], FLOORS.slots, [[0, 0], [0, wide], [long, wide], [long, 0]]);
  }
  const [tableLeft, tableRight, tableFront, tableBack, top] = DECKS.table.box;
  const domeZ = (tableFront + tableBack) / 2;
  const height = top - floor - 0.7;
  const dome = [[0, 6], [0.3, 6.2], [0.5, 5.7]];
  for (let step = 1; step <= 5 + detail; step += 1) {
    const angle = (step / (5 + detail)) * Math.PI * 0.5;
    dome.push([0.5 + Math.sin(angle) * (height - 0.5), Math.max(5.7 * Math.cos(angle), 0.02)]);
  }
  welder.turned([middle[0], floor, domeZ], [0, 1, 0], dome, sides, LIGHT);
  for (let index = 0; index < 8; index += 1) {
    const angle = ((index + 0.5) / 8) * Math.PI * 2;
    welder.box([middle[0] + Math.cos(angle) * 6.1, floor + 0.3, domeZ + Math.sin(angle) * 6.1], [0.5, 0.6, 0.5], DARK);
  }
  // The table: a slab on slanting legs, with girders round it.
  welder.box([(tableLeft + tableRight) / 2, top - 0.16, domeZ], [tableRight - tableLeft, 0.32, tableFront - tableBack], FLOORS.plates);
  for (const x of [tableLeft + 0.2, tableRight - 0.2]) {
    welder.truss([x, top - 0.7, tableFront], [x, top - 0.7, tableBack], { wide: 0.3, high: 0.8, bay: [4, 2.4, 1.6][detail], thick: 0.14, strut: 0.09, look: GREEN, sides: "left" });
    for (const z of [tableFront - 0.3, tableBack + 0.3]) {
      welder.bar([x, floor, z], [x, top - 0.3, z], 0.36, 0.36, GREEN);
      welder.bar([x, floor + 1.6, z], [x, top - 0.9, z + Math.sign(domeZ - z) * 3], 0.18, 0.18, GREEN);
      welder.box([x, floor + 0.12, z], [0.8, 0.24, 0.8], GREEN);
    }
  }
  welder.railing([[left + 0.3, floor, front - 8.4], [left + 0.3, floor, back + 8.4], [-7.2, floor, back + 0.4]], GREEN);
  welder.railing([[-7.2, floor, front - 0.4], [left + 0.3, floor, front - 8.4]], GREEN);
  buildCrate(welder, -12.6, floor, 195, 1.8, 1.3);
  buildCrate(welder, -12.4, floor + 0.85, 195, 1.4, 1.1);
  welder.turned([3.8, floor, 173], [0, 1, 0], [[0, 0.7], [0.2, 0.8], [2.2, 0.8], [2.5, 0.5], [2.6, 0.05]], 8 + detail * 6, GREEN);
  buildLadder(welder, [5.2, floor, 200], 6, [-1, 0, 0], GREEN);
}

// The dark slot in the wall, with a white tank in a cradle of bent pipe.
function buildSlot(welder) {
  const { detail } = welder;
  const sides = [10, 18, 28][detail];
  welder.box([5.85, -2.4, 207], [0.5, 3.6, 13], BLACK, "right");
  for (const y of [-4.3, -0.5]) {
    welder.box([5.5, y, 207], [1.4, 0.3, 13.4], LIGHT);
  }
  for (const z of [201.6, 206, 210.4]) {
    welder.bar([5.7, -4.2, z], [4, -4.6, z], 0.24, 0.3, GREEN, { hasEnds: true });
  }
  welder.turned([4, -2.9, 210.4], [0, 0, -1], [[0, 0.02], [0.1, 0.8], [0.6, 1.24], [1.5, 1.3]], sides, WHITE);
  welder.turned([4, -2.9, 208.9], [0, 0, -1], [[0, 1.3], [5, 1.3], [5.1, 1.24], [5.2, 1.3], [6.4, 1.3]], sides, WHITE);
  welder.turned([4, -2.9, 202.5], [0, 0, -1], [[0, 1.3], [0.8, 1.24], [1.2, 0.9], [1.4, 0.02]], sides, { colour: [0.62, 0.12, 0.1], kind: KINDS.steel, open: 1 });
  for (const z of [208.4, 203.4]) {
    welder.turned([4, -2.9, z], [0, 0, -1], [[0, 1.34], [0.3, 1.34]], sides, DARK);
  }
  // The cradle.
  welder.pipe([[5.4, -3.6, 211], [3, -3.7, 211], [2.4, -3.7, 210], [2.4, -3.7, 201.8], [3, -3.7, 200.8], [5.4, -3.6, 200.8]], 0.18, PAINT, 6 + detail * 3);
  for (const z of [208.4, 203.4]) {
    welder.pipe([[2.4, -3.7, z], [3, -4.3, z], [5.4, -4.3, z]], 0.12, PAINT, 6 + detail);
  }
  welder.box([2.3, -3.7, 206], [0.24, 0.24, 0.5], RED_LAMP);
}

// The porch, the deck with the dome, the masts and clusters on the open side.
export function buildStart(welder) {
  const { detail } = welder;
  const [left, right, front, back, floor] = DECKS.porch.box;
  buildDeck(welder, DECKS.porch);
  // Plates with yellow lines before the door, and a dark mat in the middle.
  welder.box([0.4, floor + 0.02, 219], [4.4, 0.06, 13], FLOORS.plates, "bottom");
  for (const x of [-1.6, 2.4]) {
    welder.box([x, floor + 0.06, 219], [0.07, 0.03, 12], YELLOW, "bottom");
  }
  welder.box([0.4, floor + 0.06, 213.4], [4, 0.03, 0.07], YELLOW, "bottom");
  for (const x of [left + 0.1, right - 0.1]) {
    welder.railing([[x, floor, front - 1], [x, floor, front - 6]], GREEN);
  }
  for (const x of [left + 1, right - 1]) {
    welder.truss([x, floor - 1, front], [x, floor - 1, back], { wide: 0.6, high: 1.1, bay: [5, 3, 2][detail], thick: 0.16, strut: 0.1, look: GREEN });
  }
  welder.box([left - 0.1, floor - 0.1, back + 0.4], [0.3, 0.24, 0.4], RED_LAMP);
  buildRoofWork(welder, 226, 180);
  buildRoofLamp(welder, 1.4, 8, 196, 2, 3);
  buildRoofLamp(welder, -5.4, 7.9, 182, 2, 2);
  buildWallWork(welder, 226, 180, 11);
  buildSlot(welder);
  buildDome(welder);
  // Masts and clusters of fuel cells, left of everything.
  buildMast(welder, -18.4, 200, 9.6, -22, { wide: 1.9, hasNet: false });
  buildMast(welder, -20.6, 189, 9.6, -26, { wide: 1.6 });
  welder.box([-16, 9.9, 196], [13, 0.9, 24], DARK);
  buildCluster(welder, -16.4, 8.4, 206.4, 3);
  buildCluster(welder, -17, 8.4, 194.4, 2);
  buildCluster(welder, -15.4, 8.4, 183.4, 3);
  welder.pipe([[-18.4, -4, 201], [-19.6, -5, 197], [-20.6, -4, 190]], 0.16, FRAME, 6 + detail);
  // Long beams that cross the way at the height of the eyes.
  welder.truss([14, -1.6, 170], [-26, -0.6, 168], { wide: 0.9, high: 0.9, bay: [5, 2.8, 1.8][detail], thick: 0.16, strut: 0.1, look: GREEN, sides: "left right" });
  welder.quad([14, -1.1, 169.4], [14, -1.1, 170.6], [-26, -0.1, 168.6], [-26, -0.1, 167.4], LIGHT);
  welder.truss([6, 4.6, 184], [-21, 4.6, 184], { wide: 0.7, high: 0.9, bay: [5, 2.8, 1.8][detail], thick: 0.15, strut: 0.09, look: GREEN, sides: "left right" });
  welder.box([-26.2, -0.6, 168], [0.4, 0.4, 0.4], RED_LAMP);
}

// The bright catwalk from the deck with the dome to the gallery, with its towers.
export function buildCatwalk(welder) {
  const { detail } = welder;
  const [left, right, front, back, floor] = DECKS.catwalk.box;
  buildDeck(welder, DECKS.step);
  welder.railing([[-6.4, DECKS.step.box[4], 168.4], [-6.4, DECKS.step.box[4], 163.6]], LIGHT);
  welder.quad([left, floor, front], [right, floor, front], [right, floor, back], [left, floor, back], { ...FLOORS.slots, colour: [0.74, 0.8, 0.8] }, [[left, 0], [right, 0], [right, front - back], [left, front - back]]);
  for (const x of [left, right]) {
    welder.bar([x, floor - 0.12, front], [x, floor - 0.12, back], 0.16, 0.34, PAINT, { hasEnds: true });
  }
  for (let z = front - 0.6; z >= back; z -= [6, 3.4, 2][detail]) {
    welder.bar([left, floor - 0.3, z], [right, floor - 0.3, z], 0.14, 0.26, LIGHT);
  }
  welder.truss([(left + right) / 2, floor - 1.1, front], [(left + right) / 2, floor - 1.1, back], { wide: 1.6, high: 1.2, bay: [5, 3, 2][detail], thick: 0.15, strut: 0.09, look: LIGHT });
  welder.box([right + 0.1, floor - 0.1, back + 0.4], [0.3, 0.24, 0.4], RED_LAMP);
  // The tower on its left: pale posts with a ladder, and a cabin with green light.
  buildMast(welder, -6, 155, underAt(155, -6) + 1, -26, { wide: 2.4, look: LIGHT, hasNet: false });
  buildLadder(welder, [-6, -10, 153.8], 9, [0, 0, 1], LIGHT);
  welder.box([-6, -0.9, 155], [4.4, 0.24, 4.2], FLOORS.slots);
  welder.box([-6.2, 0.4, 154.6], [3.2, 2, 2.6], DARK);
  welder.box([-6.2, 0.5, 156.02], [2.5, 1.1, 0.2], lampLook([0.5, 1, 0.78], 1));
  welder.box([-4.52, 0.5, 154.6], [0.2, 1, 1.8], lampLook([0.5, 1, 0.78], 0.7));
  welder.railing([[-8.1, -0.8, 157], [-3.9, -0.8, 157], [-3.9, -0.8, 153]], LIGHT, { high: 0.9 });
  welder.box([-6, -5.2, 155], [3, 0.2, 3], FLOORS.slots);
  buildMast(welder, -10.6, 141, underAt(141, -10.6) + 0.6, -20, { wide: 1.6 });
  // The belly over it is smooth, but for a broad brown stripe that runs across it,
  // up to the right, a few seams and round lids.
  const pieces = 6 + detail * 5;
  for (let piece = 0; piece < pieces; piece += 1) {
    const place = (share, aside) => {
      const x = -12 + share * 40;
      const z = 151 - share * 46 + aside;
      return [x, underAt(z, x) - 0.05, z];
    };
    const from = piece / pieces;
    const to = (piece + 1) / pieces;
    welder.quad(place(from, 0.9), place(to, 0.9), place(to, -0.9), place(from, -0.9), STRIPE);
  }
  for (const [x, z, radius] of [[-4, 126, 0.7], [3, 146, 0.5], [7, 130, 0.9]]) {
    welder.turned([x, underAt(z, x) + 0.02, z], [0.26, -0.96, 0], [[0, radius], [0.08, radius - 0.04], [0.1, radius * 0.8], [0.02, radius * 0.78], [0.02, 0.02]], 10 + detail * 8, GREY);
  }
  // A slim beam that leads off to the left.
  buildBeam(welder, [-6.4, -1.4, 135], [-24, -1.4, 137], 1.6, { look: GREEN });
  welder.pipe([[-9.8, -6, 145], [-6, -8, 141], [-3, -7.4, 138]], 0.12, RUST, 6 + detail);
}

// A round walkway of nets about a drum, on brackets, with its rail.
export function buildRingWalk(welder, [x, z], radius, height, inner, look, { hasRail = true, from = 0, share = 1 } = {}) {
  const { detail } = welder;
  const sides = [12, 22, 36][detail];
  const place = (index, far, y) => {
    const angle = (from + (index / sides) * share) * Math.PI * 2;
    return [x + Math.cos(angle) * far, y, z + Math.sin(angle) * far];
  };
  const net = { colour: look.colour, kind: KINDS.mesh, open: 1 };
  for (let index = 0; index < sides; index += 1) {
    const corners = [place(index, inner, height), place(index, radius, height), place(index + 1, radius, height), place(index + 1, inner, height)];
    welder.quad(...corners, net, corners.map(([cornerX, , cornerZ]) => {
      return [cornerX, cornerZ];
    }));
    welder.bar(place(index, radius, height - 0.14), place(index + 1, radius, height - 0.14), 0.12, 0.34, look);
    if (hasRail) {
      welder.bar(place(index, radius - 0.06, height + 1.05), place(index + 1, radius - 0.06, height + 1.05), 0.05, 0.05, look);
      welder.bar(place(index, radius - 0.06, height + 0.55), place(index + 1, radius - 0.06, height + 0.55), 0.04, 0.04, look);
    }
    if (index % 2 === 0) {
      welder.bar(place(index, inner, height - 0.2), place(index, radius, height - 0.2), 0.12, 0.24, look);
      welder.bar(place(index, inner, height - 1.6), place(index, radius - 0.4, height - 0.3), 0.09, 0.09, look);
      if (hasRail) {
        welder.bar(place(index, radius - 0.06, height), place(index, radius - 0.06, height + 1.05), 0.06, 0.06, look);
      }
    }
  }
}

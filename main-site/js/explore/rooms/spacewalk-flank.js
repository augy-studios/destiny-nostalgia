// Explore: round the corner of the Morning Star and along its white flank, high over
// Europa: two ledges, the teal frame at the corner, platforms of rosy net under a
// long white lamp, a drum with its round net, slim beams, plates with round black
// holes, the rusty gate, and the rosy decks before the wide mouth of the white hall.
import { DECKS, DISCS, MOUTH, hullOutlineAt } from "./spacewalk-plan.js";
import { KINDS, chanceAt } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, RUST, lampLook, wallAt } from "./spacewalk-hull.js";
import {
  BLACK, GREEN, PALE, RED_LAMP, buildBeam, buildCable, buildMast, buildTank, roundedPlaces,
} from "./spacewalk-parts.js";

const OXIDE = { colour: [0.31, 0.115, 0.105], kind: KINDS.steel, open: 1 };
const ROSE = { colour: [0.44, 0.35, 0.37], kind: KINDS.steel, open: 1 };
const ROSY_NET = { colour: [0.6, 0.52, 0.55], kind: KINDS.mesh, open: 1 };
const BROWN = { colour: [0.24, 0.15, 0.12], kind: KINDS.steel, open: 1 };
const PLATES = { colour: [0.72, 0.71, 0.76], kind: KINDS.hull, open: 1 };
// Where the flat of the flank is.
const WALL = 3.1;

// A long lamp in the corner under the hull that leans out over the way, between two
// dark rails. It follows the corner of the outline.
function buildGroove(welder, from, to, colour) {
  const { detail } = welder;
  const at = (z, out, down) => {
    const [x, y] = hullOutlineAt(z)[5];
    return [x - out, y - down, z];
  };
  const pieces = Math.max(1, Math.round((from - to) / 7));
  for (let piece = 0; piece < pieces; piece += 1) {
    const one = from + ((to - from) * piece) / pieces;
    const two = from + ((to - from) * (piece + 1)) / pieces;
    welder.bar(at(one, 0.6, 0.1), at(two, 0.6, 0.1), 1.5, 0.5, BLACK, { hasEnds: true });
    for (const [out, down] of [[0.3, 0.52], [1.36, 0.24]]) {
      welder.bar(at(one, out, down), at(two, out, down), 0.16, 0.2, FRAME, { hasEnds: true });
    }
    welder.bar(at(one - 0.4, 0.84, 0.42), at(two + 0.4, 0.84, 0.42), 0.26, 0.14, lampLook(colour, 1), { hasEnds: true });
  }
  for (let z = from - 0.6; z > to; z -= [8, 4, 2][detail]) {
    welder.bar(at(z, 0.2, 0.44), at(z, 1.5, 0.3), 0.1, 0.24, DARK);
  }
}

// A seam or two, a lid and a few slits: all there is on the smooth wall.
function buildSpareMarks(welder, from, to, low, seed) {
  if (welder.detail === 0) {
    return;
  }
  for (let index = 0; index < Math.round((from - to) / 11); index += 1) {
    const z = from - chanceAt(index, seed, 1) * (from - to);
    const y = low + chanceAt(index, seed, 2) * 4;
    const x = wallAt(z, y);
    welder.box([x - 0.02, y, z], [0.1, 0.4, 0.4], GREY);
    for (let slit = 0; slit < 3; slit += 1) {
      welder.box([x - 0.02, y - 1 - slit * 0.2, z - 1.4], [0.08, 0.07, 1], DARK);
    }
  }
}

// A platform of rosy net on brackets against the wall, with ribbed rims, a rail of
// wires and a red lamp at each free corner.
function buildNetDeck(welder, { box }) {
  const { detail } = welder;
  const [left, right, front, back, height] = box;
  welder.quad([left, height, front], [right, height, front], [right, height, back], [left, height, back], ROSY_NET, [[left, 0], [right, 0], [right, front - back], [left, front - back]]);
  for (const x of [left, right - 0.3]) {
    welder.bar([x, height - 0.06, front], [x, height - 0.06, back], 0.44, 0.32, ROSE, { hasEnds: true });
  }
  for (const z of [front, (front + back) / 2, back]) {
    welder.bar([left, height - 0.05, z], [right, height - 0.05, z], 0.44, 0.3, ROSE, { hasEnds: true });
    welder.bar([left + 0.2, height - 0.3, z], [WALL + 0.4, height - 3.4, z], 0.22, 0.26, ROSE);
  }
  for (let z = front - 1; z > back; z -= [4, 2, 1.4][detail]) {
    welder.bar([left, height - 0.34, z], [right, height - 0.34, z], 0.1, 0.36, FRAME);
  }
  welder.truss([left + 0.5, height - 1, front], [left + 0.5, height - 1, back], { wide: 0.6, high: 1, bay: [5, 2.6, 1.7][detail], thick: 0.14, strut: 0.09, look: ROSE });
  for (const z of [front + 0.1, back - 0.1]) {
    welder.box([left - 0.1, height - 0.05, z], [0.34, 0.24, 0.34], RED_LAMP);
  }
}

// The frame in the wall at the corner: a smooth thick rim, and in it teal plates with
// dark grooves along them and a brown stripe. The wall bends inwards there, so every
// part is laid on it, a little further out than the skin of the hull.
function buildFrame(welder) {
  const { detail } = welder;
  const pieces = 3 + detail * 3;
  const teal = { colour: [0.55, 0.64, 0.62], kind: KINDS.gloss, open: 1 };
  const plates = { colour: [0.42, 0.52, 0.5], kind: KINDS.gloss, open: 1 };
  const middle = [-181, 2.1];
  const onWall = (z, y, out) => {
    return [wallAt(z, y) - out, y, z];
  };
  welder.skin([[8.7, 5.2, 2.7, -0.4], [8.6, 5.1, 2.6, 1.2], [8.2, 4.7, 2.3, 1.6], [7.4, 3.9, 1.8, 1.6], [7, 3.5, 1.5, 1.3], [6.8, 3.3, 1.4, 0.3]].map(([wide, high, round, out]) => {
    return roundedPlaces(middle, [wide, high], round, 0, pieces).map(([z, y]) => {
      return onWall(z, y, out);
    });
  }), teal, { isRound: true, sharp: 0.6 });
  // What fills it, in strips from one end to the other.
  const strip = (low, top, out, look) => {
    const steps = 4 + detail * 4;
    const rows = [low, top].map((y) => {
      const line = [];
      for (let step = 0; step <= steps; step += 1) {
        line.push(onWall(middle[0] + 7.2 - (14.4 * step) / steps, middle[1] + y, out));
      }
      return line;
    });
    welder.skin(rows, look, { sharp: 0.6 });
  };
  strip(-3.6, 0.2, 0.55, plates);
  strip(0.2, 3.6, 0.55, plates);
  strip(-0.5, 0.5, 0.62, BROWN);
  for (const y of [-2.4, -1.4, 1.5, 2.5]) {
    strip(y, y + 0.14, 0.6, BLACK);
  }
}

// The two ledges round the corner, the teal frame in the wall there, and what is
// about them.
export function buildCorner(welder) {
  const { detail } = welder;
  for (const { box: [left, right, front, back, height] } of [DECKS.ledgeOne, DECKS.ledgeTwo]) {
    const z = (front + back) / 2;
    buildBeam(welder, [right + 9, height, z], [left, height, z], front - back, { look: { colour: [0.56, 0.68, 0.66], kind: KINDS.steel, open: 1 }, high: 0.8, isRounded: true });
    welder.box([left + 6, height + 0.06, z], [0.4, 0.2, 0.4], RED_LAMP);
  }
  buildFrame(welder);
  buildMast(welder, -11, -174, 16, -26, { wide: 1.6 });
  buildBeam(welder, [6, 10.4, -184], [-17, 11, -186], 1.4, { look: GREEN });
  // Drums with ribs far below, and cables.
  const sides = [10, 18, 30][detail];
  welder.turned([2, -6, -190], [0, -1, 0], [[0, 0.2], [0.4, 2.4], [1, 2.8], [6, 2.8], [6.4, 2.4], [7, 0.2]], sides, { colour: [0.36, 0.42, 0.42], kind: KINDS.ribs, open: 1 });
  buildCable(welder, [-11, 6, -174], [-16, 10.6, -186], 1.8, 0.06);
  buildCable(welder, [-11, 2, -174], [-3, 0.4, -194], 2.2, 0.06);
}

// The first half of the flank: the lamp, the nets, and the drum with its round net.
export function buildFlankStart(welder) {
  const { detail } = welder;
  const sides = [14, 26, 44][detail];
  buildGroove(welder, -191, -229, [0.95, 0.95, 1]);
  buildSpareMarks(welder, -196, -232, 3, 41);
  buildNetDeck(welder, DECKS.flankOne);
  buildNetDeck(welder, DECKS.flankTwo);
  // Thin wires with hooks from the lower deck out to a mast.
  buildMast(welder, -13, -204, 14, -24, { wide: 1.3, hasNet: false });
  for (const [z, y] of [[-196, 0.2], [-201, 0.2], [-206, 0.2]]) {
    buildCable(welder, [-3.6, y, z], [-13, -4, -204], 0.7, 0.03);
  }
  // The great drum that lies across, with its collar of bolts, held by struts from
  // the wall; at its end a round net, below it an eight-sided floor.
  const [x, z] = DISCS[3].at;
  const height = DISCS[3].height;
  const y = height + 5.6;
  const skin = { colour: [0.42, 0.42, 0.45], kind: KINDS.hull, open: 1 };
  welder.turned([WALL + 0.6, y, z], [-1, 0, 0], [[0, 2.4], [2.4, 2.4], [2.6, 3], [3.4, 3], [3.6, 2.7], [12, 2.7], [12.2, 3.1], [13, 3.1], [13.2, 2.6], [15.8, 2.4], [16.6, 1.5], [16.7, 0.1]], sides, skin);
  for (const far of [4.6, 5.3, 6, 6.7]) {
    welder.turned([WALL + 0.6 - far, y, z], [-1, 0, 0], [[0, 2.74], [0.06, 2.92], [0.34, 2.92], [0.4, 2.74]], sides, RUST);
  }
  for (let index = 0; index < [8, 16, 28][detail]; index += 1) {
    const angle = (index / [8, 16, 28][detail]) * Math.PI * 2;
    welder.box([WALL - 11.9, y + Math.cos(angle) * 3.1, z + Math.sin(angle) * 3.1], [0.34, 0.22, 0.22], GREY);
  }
  const netX = WALL - 15.4;
  const ring = (radius) => {
    const list = [];
    for (let index = 0; index < sides; index += 1) {
      const angle = (index / sides) * Math.PI * 2;
      list.push([netX, y + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
    }
    return list;
  };
  const grey = { colour: [0.34, 0.33, 0.35], kind: KINDS.mesh, open: 1 };
  welder.skin([ring(4.8), ring(2.5)], grey, {
    isRound: true,
    sharp: 0.99,
    sheetAt([, up, along]) {
      return [up, along];
    },
  });
  ring(4.8).forEach((place, index, list) => {
    welder.bar(place, list[(index + 1) % list.length], 0.2, 0.3, FRAME);
  });
  const floor = [];
  for (let index = 0; index < 8; index += 1) {
    const angle = ((index + 0.5) / 8) * Math.PI * 2;
    floor.push([x + Math.cos(angle) * DISCS[3].radius * 1.06, height, z + Math.sin(angle) * DISCS[3].radius * 1.06]);
  }
  welder.skin([floor, floor.map(() => {
    return [x, height, z];
  })], grey, {
    isRound: true,
    sheetAt([placeX, , placeZ]) {
      return [placeX, placeZ];
    },
  });
  floor.forEach((place, index) => {
    const next = floor[(index + 1) % 8];
    welder.bar([place[0], height - 0.1, place[2]], [next[0], height - 0.1, next[2]], 0.3, 0.4, ROSE);
    welder.bar([place[0], height - 0.14, place[2]], [x, height - 0.14, z], 0.14, 0.34, FRAME);
    if (index % 2 === 0) {
      welder.bar(place, [place[0] * 0.8 + x * 0.2, y - 2.2, place[2] * 0.7 + z * 0.3], 0.16, 0.16, FRAME);
    }
  });
  for (const [far, up, aside] of [[-8, 9, 6], [-8, 9, -7], [-3, 8, 8]]) {
    welder.pipe([[WALL + far, y + 1.8, z + Math.sign(aside) * 1.8], [WALL + 0.4, y + up, z + aside]], 0.36, GREY, 6 + detail * 3);
  }
  welder.box([x - 5.4, height + 0.1, z], [0.34, 0.24, 0.34], RED_LAMP);
}

// Slim beams that stick out of the wall, and the plate with the round black holes.
export function buildBeams(welder) {
  const { detail } = welder;
  const sides = [12, 22, 36][detail];
  const violet = { colour: [0.44, 0.42, 0.5], kind: KINDS.steel, open: 1 };
  for (const { box: [left, right, front, back, height] } of [DECKS.beamOne, DECKS.beamTwo, DECKS.beamThree]) {
    const z = (front + back) / 2;
    buildBeam(welder, [right + 0.6, height, z], [left, height, z], front - back, { look: violet, high: 1.1 });
    welder.box([right, height - 0.6, z], [0.9, 2.2, 3], GREY);
    welder.bar([right, height - 5, z], [left + 7, height - 1, z], 0.24, 0.3, violet);
  }
  // Round black holes of many sizes in the hull that leans out over the way.
  for (const [z, share, radius] of [[-234.6, 0.34, 1.2], [-237.8, 0.72, 1.7], [-241.2, 0.3, 1.5], [-244, 0.74, 1.1], [-247.4, 0.4, 1.9], [-251.6, 0.76, 1.6], [-253.6, 0.28, 1.1], [-257.4, 0.62, 1.7]]) {
    const outline = hullOutlineAt(z);
    const [x, y] = outline[5];
    const [outX, outY] = outline[6];
    const long = Math.hypot(outX - x, outY - y);
    const down = [(y - outY) / long, 0, 0];
    down[1] = (outX - x) / long;
    const place = [x + (outX - x) * share, y + (outY - y) * share, z];
    welder.turned(place, down, [[-0.1, radius + 0.24], [0.12, radius + 0.2], [0.14, radius], [0.03, radius - 0.02], [0.03, 0.02]], sides, BLACK);
    welder.turned(place, down, [[-0.1, radius + 0.34], [0.07, radius + 0.32], [0.09, radius + 0.22]], sides, GREY);
  }
  buildSpareMarks(welder, -236, -258, 5, 47);
  // Below them drums hang from the hull with their pistons, seen against Europa.
  for (const [z, x] of [[-237, -1], [-244, 1], [-251, -2]]) {
    welder.turned([x, -6, z], [0, -1, 0], [[0, 0.1], [0, 1.3], [0.4, 1.5], [3.6, 1.5], [4, 1.3], [4.2, 0.6], [7, 0.4], [7.1, 0.1]], [8, 14, 22][detail], DARK);
    welder.box([x + 2, -5.4, z], [5, 1.2, 1.4], GREY);
  }
  buildTank(welder, [-2.4, -10.6, -243], [0, 0, 1], 1.2, 7);
}

// The rusty gate, the rosy decks and the mouth of the hall.
export function buildRosy(welder) {
  const { detail } = welder;
  const [left, right, front, back, height] = DECKS.gate.box;
  buildNetDeck(welder, DECKS.gate);
  // Frames of double box girders, one behind the other, with girders that cross
  // between them, all dark rust, and two great metal dishes that hang in them.
  for (const [z, reach] of [[front, 0], [back, 0.8]]) {
    const foot = height - 2.6;
    const top = height + 5.4;
    const corners = [[right + 0.6, foot], [left - reach, foot], [left - reach, top], [right + 0.6, top + 1]];
    for (const aside of [-0.5, 0.5]) {
      for (let index = 0; index < 3; index += 1) {
        welder.bar([...corners[index], z + aside], [...corners[index + 1], z + aside], 0.34, 0.6, OXIDE, { hasEnds: true });
      }
    }
    for (let x = left; x < right; x += [3, 2, 1.4][detail]) {
      welder.box([x, top + ((x - left) / (right - left)) * 0.9, z], [0.24, 0.4, 1], OXIDE);
      welder.box([x, foot, z], [0.24, 0.4, 1], OXIDE);
    }
    welder.box([left - reach - 0.3, top, z], [0.34, 0.3, 0.34], RED_LAMP);
  }
  for (const [from, to] of [
    [[left - 0.4, height + 5.2, front], [right, height - 2, front - 0.4]], [[left - 0.4, height - 2.2, front - 1], [right, height + 5.6, front - 1.2]],
    [[left - 4, height + 6.6, front + 1.6], [right, height + 2.4, front - 2.4]], [[left - 5.4, height - 1.6, front - 2], [right, height - 0.8, front - 3]],
  ]) {
    welder.truss(from, to, { wide: 0.8, high: 1, bay: [4, 2.4, 1.7][detail], thick: 0.26, strut: 0.15, look: OXIDE });
  }
  welder.box([left - 4, height + 6.6, front + 1.6], [0.4, 0.3, 0.4], RED_LAMP);
  welder.box([left - 5.4, height - 1.6, front - 2], [0.4, 0.3, 0.4], RED_LAMP);
  const sides = [12, 22, 34][detail];
  for (const [x, z] of [[left + 1.6, front - 1], [left + 5.2, front - 2.8]]) {
    welder.pipe([[x, height + 6.4, z], [x, height + 4.6, z]], 0.14, DARK, 6);
    welder.turned([x, height + 4.7, z], [0, -1, 0], [[0, 0.3], [0.3, 0.7], [0.5, 1.4], [0.72, 1.6], [0.78, 1.54], [0.6, 1.2], [0.5, 0.05]], sides, { colour: [0.42, 0.34, 0.34], kind: KINDS.steel, open: 1 });
  }
  // A mast with dishes beyond the gate.
  welder.truss([-13, height + 7, -270], [2, height + 10, -276], { wide: 1, high: 1, bay: [4, 2.6, 1.8][detail], thick: 0.14, strut: 0.09, look: DARK });
  for (const [x, z] of [[-12.4, -269.4], [-10.6, -270], [-8.8, -271]]) {
    welder.turned([x, height + 8, z], [-0.3, 0.9, -0.3], [[0, 0.1], [0.2, 0.3], [0.5, 0.8], [0.54, 0.76], [0.4, 0.04]], 8 + detail * 5, GREY);
  }
  // Two broad decks of rosy plates with rows of slots, stepped like stairs.
  const rosy = { colour: [0.46, 0.35, 0.38], kind: KINDS.gloss, open: 1 };
  for (const { box } of [DECKS.pink, DECKS.last]) {
    const [deckLeft, deckRight, deckFront, deckBack, top] = box;
    const long = deckFront - deckBack;
    const outline = [[deckRight + 0.6, top], [deckLeft + 1.2, top], [deckLeft + 0.3, top - 0.5], [deckLeft, top - 1.4], [deckLeft + 0.6, top - 2.6], [deckRight + 0.6, top - 3.4]];
    const rows = [deckFront, deckBack].map((z) => {
      return outline.map(([x, y]) => {
        return [x, y, z];
      });
    });
    welder.skin(rows, rosy, { sharp: 0.85 });
    for (const row of rows) {
      welder.skin([row, row.map(([, , z]) => {
        return [deckRight, top - 1.6, z];
      })], rosy, {
        sheetAt([x, y]) {
          return [x, y];
        },
      });
    }
    // The slots are in fields between seams.
    const fields = 2;
    for (let field = 0; field < fields; field += 1) {
      const from = deckFront - 0.8 - (field * long) / fields;
      const to = from - long / fields + 1.2;
      for (const [fromX, toX] of [[deckLeft + 1.7, deckLeft + 4.7], [deckLeft + 5.6, deckRight - 0.6]]) {
        const wide = toX - fromX;
        welder.quad([fromX, top + 0.03, from], [toX, top + 0.03, from], [toX, top + 0.03, to], [fromX, top + 0.03, to], { ...rosy, kind: KINDS.slots }, [[0, 0], [wide, 0], [wide, from - to], [0, from - to]]);
      }
      welder.box([(deckLeft + deckRight) / 2, top + 0.03, to - 0.6], [deckRight - deckLeft - 1.4, 0.06, 0.12], DARK);
    }
    welder.bar([deckLeft + 0.3, top - 0.7, deckFront], [deckLeft + 0.3, top - 0.7, deckBack], 0.3, 0.2, DARK, { hasEnds: true });
    welder.box([deckLeft - 0.1, top - 0.8, deckBack + 0.4], [0.34, 0.24, 0.4], RED_LAMP);
    for (const z of [deckFront - 1.6, deckBack + 1.6]) {
      welder.truss([deckRight, top - 3.6, z], [deckLeft + 1, top - 2.9, z], { wide: 0.8, high: 0.9, bay: [3, 2, 1.5][detail], thick: 0.16, strut: 0.1, look: ROSE });
    }
  }
  buildGroove(welder, -260, -277, [1, 0.2, 0.26]);
  buildSpareMarks(welder, -262, -277, 8, 53);
  buildSpareMarks(welder, -294, -306, 6, 61);
  buildGroove(welder, -293, -306, [1, 0.2, 0.26]);
  // The mouth: a deep white frame with rounded corners, black seams, and lamps.
  const pieces = 3 + detail * 3;
  const middle = [0, MOUTH.high / 2 + 8];
  welder.within([MOUTH.x, 0, -285], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    const wide = MOUTH.half;
    const tall = MOUTH.high / 2;
    welder.skin([
      roundedPlaces(middle, [wide + 1.9, tall + 2.2], 1.8, -0.6, pieces), roundedPlaces(middle, [wide + 1.8, tall + 2.1], 1.7, 0.5, pieces), roundedPlaces(middle, [wide + 0.3, tall + 0.3], 1.1, 0.7, pieces),
      roundedPlaces(middle, [wide, tall], 0.9, 0.4, pieces), roundedPlaces(middle, [wide, tall], 0.9, -0.17, pieces),
    ], PLATES, { isRound: true, sharp: 0.7 });
    for (const x of [-wide - 1, wide + 1]) {
      welder.box([x, middle[1], 0.62], [0.5, tall * 1.5, 0.14], BLACK);
      welder.box([x, middle[1], 0.72], [0.16, tall * 1.2, 0.1], lampLook([0.7, 1, 0.94], 0.9));
    }
    welder.box([0, middle[1] + tall + 1.1, 0.7], [wide * 1.5, 0.3, 0.16], RED_LAMP);
    for (const x of [-4, -1.4, 1.4, 4]) {
      welder.box([x, middle[1] + tall + 1.6, 0.6], [1.6, 0.14, 0.14], BLACK);
    }
  });
  // Beyond the mouth the flank goes on: a last beam, a tank and pipes.
  buildBeam(welder, [WALL, 9, -299], [-15, 9.6, -300], 1.5, { look: ROSE });
  welder.pipe([[WALL - 0.7, 0.6, -292], [WALL - 0.7, 0.6, -330]], 0.4, PALE, 6 + detail * 3);
  welder.pipe([[WALL - 1, -0.6, -292], [WALL - 1, -0.6, -330]], 0.24, RUST, 6 + detail * 2);
}

// Explore: the parts of the Morning Star that stand in many places: decks of
// grids, upright masts, lamps, tanks, crates, consoles, doors, ladders, stairs,
// cables and brackets.
import { KINDS, acrossOf, add, chanceAt, lengthOf, unitOf } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, WHITE, lampLook } from "./spacewalk-hull.js";

export const GREEN = { colour: [0.27, 0.31, 0.31], kind: KINDS.steel, open: 1 };
export const LIGHT = { colour: [0.5, 0.52, 0.55], kind: KINDS.steel, open: 1 };
export const HAZARD = { colour: [0.6, 0.46, 0.06], kind: KINDS.mark, open: 1 };
export const TEAL_LAMP = lampLook([0.52, 1, 0.88], 1);
export const RED_LAMP = lampLook([1, 0.1, 0.06], 0.8);
export const WHITE_LAMP = lampLook([0.9, 0.96, 1], 0.9);
export const WARM = { colour: [0.25, 0.175, 0.165], kind: KINDS.hull, open: 1 };
export const ORANGE = { colour: [0.84, 0.44, 0.09], kind: KINDS.hull, open: 1 };
export const PALE = { colour: [0.76, 0.72, 0.71], kind: KINDS.hull, open: 1 };
export const BLACK = { colour: [0.05, 0.055, 0.065], kind: KINDS.steel, open: 1 };
export const PAINT = { colour: [0.9, 0.93, 0.93], kind: KINDS.steel, open: 1 };
export const NET = { colour: [0.2, 0.24, 0.24], kind: KINDS.mesh, open: 1 };
export const BOARD = { colour: [0.05, 0.05, 0.065], kind: KINDS.screen, open: 1 };
export const FLOORS = {
  slots: { colour: [0.44, 0.47, 0.48], kind: KINDS.slots, open: 1 },
  mesh: { colour: [0.3, 0.32, 0.33], kind: KINDS.mesh, open: 1 },
  vents: { colour: [0.62, 0.62, 0.66], kind: KINDS.vents, open: 1 },
  tiles: { colour: [0.2, 0.2, 0.23], kind: KINDS.tiles, open: 1 },
  plates: { colour: [0.3, 0.34, 0.34], kind: KINDS.hull, open: 1 },
};

// A floor of grids with a rim and beams under it.
export function buildDeck(welder, { box, look }) {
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

// A slim beam that one can walk on, from `from` to `to` at the height of its top: a
// row of slits over girders, with a red lamp at its far end.
export function buildBeam(welder, from, to, wide, { look = LIGHT, high = 1, isRounded = false } = {}) {
  const { detail } = welder;
  const way = unitOf(add(to, from, -1));
  const [side] = acrossOf(way);
  const long = lengthOf(add(to, from, -1));
  const at = (far, aside, down) => {
    return add(add(add(from, way, far), side, aside * wide * 0.5), [0, 1, 0], -down);
  };
  welder.quad(at(0, -1, 0), at(0, 1, 0), at(long, 1, 0), at(long, -1, 0), { ...FLOORS.slots, colour: look.colour }, [[0, 0], [0, wide], [long, wide], [long, 0]]);
  welder.truss(at(0, 0, high * 0.5 + 0.1), at(long, 0, high * 0.5 + 0.1), { wide: wide - 0.1, high, bay: [5, 2.6, 1.8][detail], thick: 0.17, strut: 0.1, look, sides: "left right" });
  for (const sign of [-1, 1]) {
    welder.bar(at(0, sign, 0.12), at(long, sign, 0.12), 0.14, 0.3, look, { hasEnds: true });
  }
  welder.bar(at(long, -1, 0.3), at(long, 1, 0.3), 0.16, 0.66, look, { hasEnds: true });
  if (isRounded) {
    // Its end is a flat half round, as the ledges at the corner have.
    const rim = [];
    const pieces = 4 + detail * 3;
    for (let piece = 0; piece <= pieces; piece += 1) {
      const angle = (piece / pieces) * Math.PI;
      rim.push(at(long + Math.sin(angle) * wide * 0.6, -Math.cos(angle), 0.02));
    }
    welder.skin([rim, rim.map(() => {
      return at(long, 0, 0.02);
    })], look);
  }
  welder.box(at(long - 0.3, 0.2, 0.36), [0.34, 0.24, 0.34], RED_LAMP);
}

// An upright girder with nets and rings in it, as they hang under the hull.
export function buildMast(welder, x, z, top, bottom, { wide = 1.5, look = GREEN, hasNet = true } = {}) {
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

export function buildTank(welder, middle, along, radius, long) {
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

// A flat round thing that looks along x: its plates run up and across.
export function sideways([, y, z]) {
  return [z, y];
}

// A white crate with a lid, corners and a dark latch.
export function buildCrate(welder, x, y, z, wide, deep) {
  welder.box([x, y + 0.36, z], [wide, 0.66, deep], PALE, "bottom");
  welder.box([x, y + 0.74, z], [wide + 0.05, 0.2, deep + 0.05], PAINT);
  welder.box([x, y + 0.62, z], [wide + 0.015, 0.03, deep + 0.015], BLACK);
  welder.box([x, y + 0.05, z], [wide + 0.02, 0.1, deep + 0.02], GREY);
  for (const share of [-0.32, 0.32]) {
    welder.box([x + wide * share, y + 0.58, z], [0.16, 0.2, deep + 0.1], BLACK);
  }
}

// Which places a frame with round corners has, once round, seen along z.
export function roundedPlaces([x, y], [halfWide, halfHigh], round, z, pieces) {
  const list = [];
  for (const [index, [signX, signY]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) {
    for (let piece = 0; piece <= pieces; piece += 1) {
      const angle = ((index + piece / pieces) * Math.PI) / 2;
      list.push([x + signX * (halfWide - round) + Math.cos(angle) * round, y + signY * (halfHigh - round) + Math.sin(angle) * round, z]);
    }
  }
  return list;
}

// A doorway with round corners in a wall across z: a thick frame, and the wall
// round it up to a box [left, right, floor, roof].
export function buildDoorway(welder, { middle, half, round = 0.9, z, deep = 0.7, frame, wall, box }) {
  const pieces = 3 + welder.detail * 2;
  const [x, y] = middle;
  const wide = [half[0] + 0.3, half[1] + 0.3];
  welder.skin([
    roundedPlaces(middle, wide, round + 0.3, z + deep / 2, pieces), roundedPlaces(middle, half, round, z + deep / 2 - 0.06, pieces),
    roundedPlaces(middle, half, round, z - deep / 2 + 0.06, pieces), roundedPlaces(middle, wide, round + 0.3, z - deep / 2, pieces),
  ], frame, { isRound: true, sharp: 0.7 });
  // The wall right beside the opening follows its round corners, the rest is flat.
  const left = Math.max(box[0], x - half[0] - 1.1);
  const right = Math.min(box[1], x + half[0] + 1.1);
  for (const [from, to] of [[box[0], left], [right, box[1]]]) {
    if (to - from > 0.01) {
      welder.quad([from, box[2], z], [to, box[2], z], [to, box[3], z], [from, box[3], z], wall, [[from, box[2]], [to, box[2]], [to, box[3]], [from, box[3]]]);
    }
  }
  // It reaches as far up and down as to the sides; above and below that it is flat.
  const share = (right - x) / (half[0] + 0.2);
  const floor = Math.max(box[2], y - (half[1] + 0.2) * share);
  const roof = Math.min(box[3], y + (half[1] + 0.2) * share);
  for (const [from, to] of [[box[2], floor], [roof, box[3]]]) {
    if (to - from > 0.01) {
      welder.quad([left, from, z], [right, from, z], [right, to, z], [left, to, z], wall, [[left, from], [right, from], [right, to], [left, to]]);
    }
  }
  const inner = roundedPlaces(middle, [half[0] + 0.2, half[1] + 0.2], round + 0.2, z, pieces);
  const outer = inner.map(([placeX, placeY]) => {
    const wayX = placeX - x;
    const wayY = placeY - y;
    let reach = 1000;
    if (wayX > 0.0001) {
      reach = Math.min(reach, (right - x) / wayX);
    } else if (wayX < -0.0001) {
      reach = Math.min(reach, (left - x) / wayX);
    }
    if (wayY > 0.0001) {
      reach = Math.min(reach, (roof - y) / wayY);
    } else if (wayY < -0.0001) {
      reach = Math.min(reach, (floor - y) / wayY);
    }
    return [x + wayX * reach, y + wayY * reach, z];
  });
  // The four corners of the wall are filled by where two sides meet.
  welder.skin([inner, outer], wall, { isRound: true, sharp: 0.99, sheetAt: upright });
  for (const [cornerX, cornerY] of [[left, floor], [left, roof], [right, floor], [right, roof]]) {
    const near = outer.map((place) => {
      return { place, far: Math.hypot(place[0] - cornerX, place[1] - cornerY) };
    }).sort((one, two) => {
      return one.far - two.far;
    });
    const onSide = near.find(({ place }) => {
      return Math.abs(place[0] - cornerX) < 0.001;
    });
    const onFlat = near.find(({ place }) => {
      return Math.abs(place[1] - cornerY) < 0.001;
    });
    if (onSide !== undefined && onFlat !== undefined) {
      welder.quad([cornerX, cornerY, z], onSide.place, [x + (onSide.place[0] - x) * 0.96, y + (onSide.place[1] - y) * 0.96, z], onFlat.place, wall);
    }
  }
}

// A flat thing that looks along z: its plates run up and across.
export function upright([x, y]) {
  return [x, y];
}

// Two leaves of a shut door, with a lamp over it. `half` is its half width.
export function buildLeaves(welder, [x, y, z], half, high, look, lamp = RED_LAMP) {
  for (const sign of [-1, 1]) {
    welder.box([x + (sign * half) / 2, y + high / 2, z], [half - 0.05, high, 0.18], look);
    welder.box([x + (sign * half) / 2, y + high * 0.32, z], [half * 0.7, high * 0.3, 0.26], BLACK);
    welder.box([x + (sign * half) / 2, y + high * 0.7, z], [half * 0.56, high * 0.22, 0.25], GREY);
  }
  welder.box([x, y + high + 0.16, z], [half * 1.5, 0.12, 0.3], lamp);
}

// A ladder from a foot up; `out` is the way its rungs look.
export function buildLadder(welder, foot, high, out, look = FRAME) {
  const [side] = acrossOf([0, 1, 0], out);
  for (const sign of [-0.26, 0.26]) {
    const from = add(foot, side, sign);
    welder.bar(from, add(from, [0, high, 0]), 0.06, 0.09, look);
  }
  for (let height = 0.3; height < high; height += [1.2, 0.6, 0.32][welder.detail]) {
    const at = add(foot, [0, height, 0]);
    welder.bar(add(at, side, -0.26), add(at, side, 0.26), 0.045, 0.045, look);
  }
}

// Stairs between two places on the floor, `wide` across.
export function buildStairs(welder, from, to, wide, look) {
  const way = add(to, from, -1);
  const flat = unitOf([way[0], 0, way[2]]);
  const [side] = acrossOf(flat);
  const steps = Math.max(2, Math.round(Math.abs(way[1]) / [0.7, 0.4, 0.25][welder.detail]));
  for (let step = 0; step < steps; step += 1) {
    const at = add(from, way, (step + 0.5) / steps);
    const deep = (Math.hypot(way[0], way[2]) / steps) * 0.92;
    const height = from[1] + (way[1] * (step + 1)) / steps;
    const middle = [at[0], height - 0.06, at[2]];
    welder.bar(add(middle, flat, -deep / 2), add(middle, flat, deep / 2), wide, 0.12, look, { hasEnds: true });
  }
  for (const sign of [-0.5, 0.5]) {
    welder.bar(add(add(from, side, sign * wide), [0, -0.1, 0]), add(add(to, side, sign * wide), [0, -0.1, 0]), 0.1, 0.34, look);
  }
}

// A cable that sags between two places.
export function buildCable(welder, from, to, sag, radius = 0.04, look = DARK) {
  const pieces = [3, 6, 10][welder.detail];
  const places = [];
  for (let piece = 0; piece <= pieces; piece += 1) {
    const share = piece / pieces;
    const at = add(from, add(to, from, -1), share);
    places.push([at[0], at[1] - sag * 4 * share * (1 - share), at[2]]);
  }
  welder.pipe(places, radius, look, 4 + welder.detail);
}

// A console: a black desk with a tall board of lines above it, which looks along +z.
export function buildConsole(welder, [x, y, z], wide = 2.2, high = 2.6) {
  welder.box([x, y + 0.45, z], [wide * 1.3, 0.9, 1.2], BLACK);
  welder.box([x, y + 0.98, z + 0.16], [wide * 1.1, 0.16, 0.9], GREY);
  welder.box([x, y + 1.06 + high / 2, z - 0.22], [wide, high, 0.4], BLACK);
  welder.quad([x - wide * 0.45, y + 1.2, z + 0.03], [x + wide * 0.45, y + 1.2, z + 0.03], [x + wide * 0.45, y + 0.9 + high, z + 0.03], [x - wide * 0.45, y + 0.9 + high, z + 0.03], BOARD);
  if (welder.detail > 0) {
    welder.box([x, y + 1.1, z + 0.4], [wide * 0.4, 0.06, 0.24], FRAME);
    welder.box([x - wide * 0.56, y + 0.6, z + 0.62], [0.1, 0.1, 0.04], RED_LAMP);
  }
}

// Boxes, hatches and grips strewn over a wall. `at` gives the place on it for two
// numbers from 0 to 1, and `out` the way it looks: "x" or "z".
export function buildClutter(welder, count, seed, at, out, looks = [GREY, DARK, WHITE]) {
  for (let index = 0; index < Math.round(count * [0.3, 0.65, 1][welder.detail]); index += 1) {
    const place = at(chanceAt(index, seed, 1), chanceAt(index, seed, 2));
    const wide = 0.3 + chanceAt(index, seed, 3) * 1.1;
    const high = 0.25 + chanceAt(index, seed, 4) * 0.8;
    const deep = 0.2 + chanceAt(index, seed, 5) * 0.34;
    const look = looks[index % looks.length];
    if (out === "x") {
      welder.box(place, [deep, high, wide], look);
    } else {
      welder.box(place, [wide, high, deep], look);
    }
  }
}

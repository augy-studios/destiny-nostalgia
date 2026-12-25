// Explore: the Ares Spire as it really is, from every side and from top to
// foot. The game only shows its front from the street; here you can fly up to
// it, stand on its top deck and follow it down into the basin.
//
// All four sides are the same, as far as the pictures show them, so one side
// is built facing +z and turned round four times. Heights are above the
// street; the shaft goes on below it to the basin's floor.
import { add } from "../../play/reestablish-power-scene-shapes.js";

// Where it stands, and where its foot is lost in the sand.
// Pictures 01, 04 and 05 put it here if they were taken with the usual wide view.
export const SPIRE_AT = [0, 0, -325];
// The middle of the round field beside its foot (03).
export const FIELD_AT = [152, 0, -335];
export const SPIRE_FOOT = -178;
export const DECK_HEIGHT = 242;
// How far each arm reaches from the middle.
export const ARM_REACH = 105;

const CONCRETE = [1, 0.95, 0.84];
const WORN = [0.86, 0.8, 0.69];
const SHADED = [0.76, 0.69, 0.58];
const YELLOW = [1.55, 1.24, 0.74];
const STEEL = [0.26, 0.235, 0.21];
const BLACK_STEEL = [0.13, 0.115, 0.11];
const GRATING = [0.18, 0.165, 0.15];
const MESH_GREY = [0.62, 0.55, 0.46];
const LATTICE_YELLOW = [1.55, 1.2, 0.68];

const DECK_PALE = [0.52, 0.485, 0.42];
const RUSTED_WALL = [0.6, 0.31, 0.17];
// The square deck round the upper one lies this high.
const LOWER_DECK = DECK_HEIGHT - 5;

// A block between two levels, each [left, right, back, front]. `isOpen` leaves
// out the faces against the wall behind it, and its ends.
function wedge(shaper, low, foot, high, top, isOpen = false) {
  const [left, right, back, front] = foot;
  const [topLeft, topRight, topBack, topFront] = top;
  shaper.face([[left, low, front], [right, low, front], [topRight, high, topFront], [topLeft, high, topFront]]);
  shaper.face([[right, low, front], [right, low, back], [topRight, high, topBack], [topRight, high, topFront]]);
  shaper.face([[left, low, back], [left, low, front], [topLeft, high, topFront], [topLeft, high, topBack]]);
  if (isOpen) {
    return;
  }
  shaper.face([[right, low, back], [left, low, back], [topLeft, high, topBack], [topRight, high, topBack]]);
  shaper.face([[topLeft, high, topFront], [topRight, high, topFront], [topRight, high, topBack], [topLeft, high, topBack]]);
  shaper.face([[left, low, back], [right, low, back], [right, low, front], [left, low, front]]);
}

// The wall of one side between two levels: as wide as it stands far out.
function wall(shaper, low, foot, high, top) {
  shaper.face([[-foot, low, foot], [foot, low, foot], [top, high, top], [-top, high, top]]);
}

// How long one bay of a lattice is: longer on small machines.
function bayFor(shaper, bay) {
  if (shaper.detail >= 1) {
    return bay;
  }
  if (shaper.detail >= 0.4) {
    return bay * 1.35;
  }
  return bay * 2.6;
}

// A flat ladder of steel from `from` to `to`: two rails `apart` from each
// other (a vector) and bars that go up and down between them.
function zigzag(shaper, from, to, apart, bay, thick) {
  const long = Math.hypot(...add(to, from, -1));
  const count = Math.max(2, Math.round(long / bayFor(shaper, bay)));
  const along = add(to, from, -1);
  for (let index = 0; index < count; index += 1) {
    const one = add(from, along, index / count);
    const two = add(from, along, (index + 1) / count);
    if (index % 2 === 0) {
      shaper.beam(one, add(two, apart), thick);
    } else {
      shaper.beam(add(one, apart), two, thick);
    }
  }
}

// A lattice girder with four rails: `wide` across x, `high` up.
function girder(shaper, from, to, wide, high, bay, thick) {
  const half = wide / 2;
  for (const side of [-half, half]) {
    for (const up of [0, high]) {
      shaper.beam(add(from, [side, up, 0]), add(to, [side, up, 0]), thick);
    }
    zigzag(shaper, add(from, [side, 0, 0]), add(to, [side, 0, 0]), [0, high, 0], bay, thick * 0.7);
  }
  if (shaper.detail >= 0.4) {
    zigzag(shaper, add(from, [-half, 0, 0]), add(to, [-half, 0, 0]), [wide, 0, 0], bay * 1.6, thick * 0.6);
  }
}

// A mast up a corner of the shaft: two open sides of it are to be seen.
function mast(shaper, from, to, wide, bay) {
  for (const [x, z] of [[0, 0], [wide, 0], [0, -wide], [wide, -wide]]) {
    shaper.beam(add(from, [x, 0, z]), add(to, [x, 0, z]), 0.55);
  }
  zigzag(shaper, from, to, [wide, 0, 0], bay, 0.36);
  zigzag(shaper, add(from, [wide, 0, 0]), add(to, [wide, 0, 0]), [0, 0, -wide], bay, 0.36);
}

// A row of posts with two rails along a line.
function rails(shaper, from, to, high, gap) {
  const count = Math.max(2, Math.round(Math.hypot(...add(to, from, -1)) / bayFor(shaper, gap)));
  for (let index = 0; index <= count; index += 1) {
    const at = add(from, add(to, from, -1), index / count);
    shaper.beam(at, add(at, [0, high, 0]), 0.22);
  }
  for (const share of [0.5, 1]) {
    shaper.beam(add(from, [0, high * share, 0]), add(to, [0, high * share, 0]), 0.18);
  }
}

// One of the big folded kites on the corners, with a sharp edge outwards.
function kite(shaper, at, size, high) {
  shaper.use("spire", [0.74, 0.67, 0.56]);
  const top = add(at, [0, high * 0.42, 0]);
  const foot = add(at, [0, -high * 0.58, 0]);
  const round = [[size, 0, 0], [0, 0, size], [-size, 0, 0], [0, 0, -size]].map((way) => {
    return add(add(at, way), [0, high * 0.1, 0]);
  });
  round.forEach((one, index) => {
    const next = round[(index + 1) % 4];
    shaper.face([next, one, top, top]);
    shaper.face([one, next, foot, foot]);
  });
  shaper.use("spire", STEEL);
  round.forEach((one) => {
    shaper.beam(one, top, 0.34);
    shaper.beam(one, foot, 0.34);
  });
}

// The dark ribbed pod that hangs under a wing or a cable, a rhombus from the
// front, with white lamps and loops of cable below.
function pod(shaper, at, size) {
  shaper.within({ at, roll: 45 }, () => {
    shaper.use("spire", BLACK_STEEL);
    shaper.box([0, 0, 0], [size, size, size * 0.62]);
    shaper.use("spire", STEEL);
    const count = Math.round(4 + 5 * shaper.detail);
    for (let index = 0; index <= count; index += 1) {
      const across = -size / 2 + (size * index) / count;
      shaper.box([across, 0, 0], [size * 0.028, size * 1.04, size * 0.67]);
    }
  });
  const low = add(at, [0, -size * 0.78, 0]);
  shaper.use("spire", STEEL);
  shaper.box(add(low, [0, size * 0.12, 0]), [size * 0.42, size * 0.22, size * 0.4]);
  for (const side of [-1, 1]) {
    shaper.use("glow", [2.1, 2, 1.8]);
    shaper.beam(add(low, [side * size * 0.13, 0, size * 0.1]), add(low, [side * size * 0.17, -size * 0.36, size * 0.16]), size * 0.085);
    if (shaper.detail >= 0.4) {
      shaper.use("spire", BLACK_STEEL);
      shaper.tube([add(low, [side * size * 0.3, size * 0.2, 0]), add(low, [side * size * 0.55, -size * 0.1, 0]), add(low, [side * size * 0.52, -size * 0.55, size * 0.06]), add(low, [side * size * 0.25, -size * 0.62, size * 0.12]), add(low, [side * size * 0.17, -size * 0.36, size * 0.16])], size * 0.016, { sides: 5 });
    }
  }
}

// From the basin's floor to the wings: plain concrete, with the wide dark
// grille under the platform (02, 04).
function buildFoot(shaper) {
  shaper.use("spire", CONCRETE);
  wall(shaper, SPIRE_FOOT - 6, 45, 14, 35);
  // The raised plate down the middle and the thick corners, with joints.
  const levels = [SPIRE_FOOT - 6, -142, -110, -76, -44, -17];
  for (let index = 0; index < levels.length - 1; index += 1) {
    const [low, high] = [levels[index] + 0.35, levels[index + 1] - 0.35];
    const outAt = (y) => { return 45 - ((y - SPIRE_FOOT + 6) / (20 - SPIRE_FOOT)) * 10; };
    let tint = CONCRETE;
    if (index % 2 === 0) {
      tint = [0.93, 0.87, 0.76];
    }
    shaper.use("spire", tint);
    wedge(shaper, low, [-23 + index, 23 - index, outAt(low) - 1, outAt(low) + 1.6], high, [-22.3 + index, 22.3 - index, outAt(high) - 1, outAt(high) + 1.5]);
    for (const side of [-1, 1]) {
      const edges = [side * (outAt(low) - 5.4), side * (outAt(low) + 0.8)].sort((first, second) => { return first - second; });
      const topEdges = [side * (outAt(high) - 5.2), side * (outAt(high) + 0.8)].sort((first, second) => { return first - second; });
      shaper.use("spire", WORN);
      wedge(shaper, low, [...edges, outAt(low) - 1, outAt(low) + 0.8], high, [...topEdges, outAt(high) - 1, outAt(high) + 0.8]);
      // A bar across the groove at each joint, with its brace.
      shaper.use("spire", SHADED);
      shaper.beam([side * (22 - index), high, outAt(high) + 0.9], [side * (outAt(high) - 4), high, outAt(high) + 0.9], 0.8);
      shaper.beam([side * (22 - index), high - 9, outAt(high) + 1], [side * (outAt(high) - 5), high, outAt(high) + 0.9], 0.5);
    }
  }
  for (const side of [-1, 1]) {
    shaper.use("spire", STEEL);
    mast(shaper, [side * 32 - 1.4, -74, 40.6], [side * 30 - 1.4, 14, 37], 2.8, 5);
  }
  // The grille: two banks of slats in a dark frame, rust below each.
  shaper.use("spire", BLACK_STEEL);
  wedge(shaper, -15, [-26, 26, 34, 37.4], 12.6, [-25.4, 25.4, 34, 36.4]);
  shaper.use("spire", WORN);
  shaper.box([0, -0.6, 37], [51, 3, 1.6]);
  const slats = Math.round(4 + shaper.detail * 5);
  for (const [low, high] of [[1.6, 11.6], [-13.8, -3]]) {
    for (let index = 0; index < slats; index += 1) {
      const y = low + ((high - low) * (index + 0.5)) / slats;
      shaper.use("spire", SHADED);
      shaper.box([0, y, 37.4 - y * 0.03], [50, ((high - low) / slats) * 0.42, 0.9], { tilt: 24 });
    }
    for (const x of [-25.4, 0, 25.4]) {
      shaper.use("spire", STEEL);
      shaper.box([x, (low + high) / 2, 37.6], [0.9, high - low + 1, 1]);
    }
  }
}

// The platform with the wing, and the recess above it with its door (04).
function buildWings(shaper) {
  shaper.use("spire", SHADED);
  shaper.box([0, 15.4, 32], [76, 2.6, 13]);
  shaper.use("spire", STEEL);
  rails(shaper, [-37, 16.7, 38], [37, 16.7, 38], 2.4, 4.5);
  for (const x of [-34, -27, -21, 21, 27, 34]) {
    shaper.box([x, 18.4, 36], [1.5, 3.8, 1.5]);
  }
  for (let x = -33; x <= 33; x += 11) {
    shaper.beam([x, 14, 38], [x, 8.6, 35.8], 0.9);
  }
  // The wing: two girders, a long thin blade over them, and the pod.
  for (const side of [-7, 7]) {
    girder(shaper, [side, 15.4, 36], [side, 16.6, 61], 1.8, 2.6, 4.2, 0.5);
    shaper.beam([side, 4, 36.4], [side, 15.6, 50], 1.1);
  }
  shaper.beam([-8, 17, 60.6], [8, 17, 60.6], 1.4);
  shaper.beam([-8, 17, 49], [8, 17, 49], 1);
  shaper.use("spire", MESH_GREY);
  shaper.box([0, 20.4, 55], [25, 0.6, 38]);
  shaper.use("spire", STEEL);
  for (const z of [38, 46, 55, 64, 73]) {
    shaper.beam([-12.2, 19.9, z], [12.2, 19.9, z], 0.5);
  }
  for (const [x, z] of [[-5, 45], [5, 45], [0, 52]]) {
    shaper.box([x, 22.2, z], [1.7, 3.4, 1.7]);
  }
  pod(shaper, [0, 9.4, 54], 12.5);
  // The recess: a darker core, yellow pillars, lattice, and the block with the door.
  shaper.use("spire", SHADED);
  wall(shaper, 14, 26, 50, 24.5);
  shaper.use("spire", WORN);
  wedge(shaper, 16, [-12, 12, 24, 33.6], 52, [-11.4, 11.4, 23, 31.6], true);
  shaper.use("spire", BLACK_STEEL);
  shaper.box([0, 33, 33.2], [7.4, 25, 1.4]);
  shaper.use("spire", STEEL);
  for (const side of [-1, 1]) {
    shaper.beam([side * 4.4, 18, 34.4], [side * 4.4, 48.4, 33], 0.8);
    shaper.beam([side * 4.4, 30, 34], [side * 11, 46, 33.2], 0.6);
    shaper.beam([side * 11.6, 18, 34.2], [side * 11.6, 48.4, 32.6], 0.7);
  }
  shaper.beam([-24, 48.4, 33.4], [24, 48.4, 33.4], 1.1);
  for (const side of [-1, 1]) {
    shaper.use("spire", YELLOW);
    wedge(shaper, 18, [side * 18.5 - 4.4, side * 18.5 + 4.4, 24, 26.8], 44, [side * 18 - 4, side * 18 + 4, 23.4, 26], true);
    shaper.use("spire", STEEL);
    mast(shaper, [side * 22.6 - 1.2, 17, 29], [side * 22.2 - 1.2, 48, 29], 2.4, 4.4);
    mast(shaper, [side * 14.6 - 1.2, 17, 29], [side * 14.6 - 1.2, 48, 29], 2.4, 4.4);
  }
}

// The lower shaft: leaning slabs and the buttress with its long slot (01, 04).
function buildLowerShaft(shaper) {
  shaper.use("spire", SHADED);
  wall(shaper, 50, 25, 108, 20);
  const levels = [50, 66, 87, 107];
  for (let index = 0; index < 3; index += 1) {
    const [low, high] = [levels[index] + 0.25, levels[index + 1] - 0.25];
    const at = (y) => { return (y - 50) / 58; };
    const outAt = (y) => { return 28 - at(y) * 5; };
    for (const side of [-1, 1]) {
      const edgesAt = (y) => { return [side * (9.5 - at(y) * 2.5), side * (25 - at(y) * 5)].sort((first, second) => { return first - second; }); };
      shaper.use("spire", [1 - ((index + side + 1) % 2) * 0.1, 0.95 - ((index + side + 1) % 2) * 0.1, 0.84 - ((index + side + 1) % 2) * 0.1]);
      wedge(shaper, low, [...edgesAt(low), 20, outAt(low)], high, [...edgesAt(high), 18, outAt(high)]);
    }
  }
  const frontAt = (y) => { return 35 - ((y - 50) / 58) * 9.4; };
  // Below the slot the buttress is whole, beside it there are two halves.
  shaper.use("spire", CONCRETE);
  wedge(shaper, 50, [-11.2, 11.2, 20, frontAt(50)], 63, [-10.4, 10.4, 20, frontAt(63)]);
  for (const side of [-1, 1]) {
    for (const [low, high, tint] of [[63.3, 84, CONCRETE], [84.3, 109, [0.94, 0.89, 0.78]]]) {
      const edgesAt = (y) => { return [side * 2.5, side * (11.2 - ((y - 50) / 58) * 3.5)].sort((first, second) => { return first - second; }); };
      shaper.use("spire", tint);
      wedge(shaper, low, [...edgesAt(low), 18, frontAt(low)], high, [...edgesAt(high), 18, frontAt(high)]);
    }
  }
  shaper.use("spire", BLACK_STEEL);
  shaper.face([[-2.5, 63, frontAt(63) - 3], [2.5, 63, frontAt(63) - 3], [2.5, 109, frontAt(109) - 3], [-2.5, 109, frontAt(109) - 3]]);
  shaper.use("spire", STEEL);
  for (const side of [-1, 1]) {
    shaper.beam([side * 1.9, 63, frontAt(63) - 1], [side * 1.9, 109, frontAt(109) - 1], 0.4);
  }
  zigzag(shaper, [-1.9, 63, frontAt(63) - 1], [-1.9, 109, frontAt(109) - 1], [3.8, 0, 0], 4, 0.3);
  // A lattice beam ties the kites to the shaft.
  for (const side of [-1, 1]) {
    shaper.beam([side * 11, 72, 28.6], [side * 27, 72, 28.6], 0.7);
    shaper.beam([side * 11, 67, 28.8], [side * 27, 67, 28.8], 0.7);
    zigzag(shaper, [side * 11, 67, 28.8], [side * 27, 67, 28.8], [0, 5, 0], 3.4, 0.35);
  }
}

// The ledge over it, the narrow neck and the dark hopper that hangs in front
// of it (04, 02).
function buildNeck(shaper) {
  shaper.use("spire", SHADED);
  shaper.box([0, 110, 23], [57, 2.2, 13]);
  shaper.use("spire", STEEL);
  rails(shaper, [-28, 111, 29], [28, 111, 29], 2.6, 3.8);
  for (const side of [-1, 1]) {
    shaper.box([side * 21, 113.4, 28.4], [9, 2, 2.6]);
  }
  // Two short outriggers under it.
  for (const [y, reach] of [[106.4, 38.5], [100, 35.5]]) {
    for (const side of [-6, 6]) {
      girder(shaper, [side, y, 23], [side, y + 0.6, reach], 1.4, 1.6, 3, 0.36);
      shaper.beam([side, y - 5, 25.4], [side, y, reach - 3], 0.6);
    }
    shaper.box([0, y + 1, reach], [17, 2.6, 1.3], { tilt: -20 });
  }
  shaper.use("spire", SHADED);
  wall(shaper, 109, 19.5, 150, 19.5);
  for (const side of [-1, 1]) {
    for (const [low, high, tint, out] of [[111, 118, WORN, 21.6], [118.2, 126.4, YELLOW, 21.8], [126.6, 137, CONCRETE, 21.6]]) {
      shaper.use("spire", tint);
      shaper.box([side * 12.4, (low + high) / 2, out - 1], [10.8, high - low, 2]);
    }
    shaper.use("spire", STEEL);
    mast(shaper, [side * 21 - 1.4, 112, 25], [side * 21 - 1.4, 148, 25], 2.8, 4.6);
  }
  // The hopper: wide on top, folded down to a narrow foot.
  const rim = [[-25, 148.6, 22], [-25, 148.6, 33.5], [25, 148.6, 33.5], [25, 148.6, 22]];
  const low = [[-5, 124, 21], [-5, 124, 25.4], [5, 124, 25.4], [5, 124, 21]];
  shaper.use("spire", [0.5, 0.42, 0.35]);
  for (let index = 0; index < 3; index += 1) {
    shaper.face([low[index], low[index + 1], rim[index + 1], rim[index]]);
  }
  shaper.face([low[3], low[2], low[1], low[0]]);
  shaper.use("spire", MESH_GREY);
  shaper.box([0, 149.2, 28], [51, 1.4, 12.4]);
  shaper.use("spire", STEEL);
  for (let index = 0; index < 3; index += 1) {
    shaper.beam(rim[index], rim[index + 1], 0.9);
    shaper.beam(low[index], rim[index], 0.6);
  }
  shaper.beam(low[2], [0, 148, 33.6], 0.5);
  shaper.beam(low[1], [0, 148, 33.6], 0.5);
  rails(shaper, [-25, 149.6, 33.6], [25, 149.6, 33.6], 2.2, 5);
  // The lift's mast down its middle, with ribs.
  shaper.use("spire", BLACK_STEEL);
  mast(shaper, [-1.8, 111, 32], [-1.8, 158, 35], 3.6, 3.6);
  for (let y = 126; y < 144; y += 3.2) {
    shaper.box([0, y, 34.4], [7.4, 1.5, 1.2], { tilt: -14 });
  }
  shaper.box([0, 158, 35], [6, 2, 4.4]);
}

// The upper shaft: ribbed slabs beside the strip of warm light, braces, and
// the two brackets the stay cables go to (01, 04).
function buildUpperShaft(shaper, isFront) {
  shaper.use("spire", SHADED);
  wall(shaper, 149, 21, 218, 21);
  for (const side of [-1, 1]) {
    const levels = [150, 167, 186, 205];
    for (let index = 0; index < 3; index += 1) {
      const lighter = 1 - ((index + side + 1) % 2) * 0.09;
      shaper.use("spire", [0.97 * lighter, 0.9 * lighter, 0.8 * lighter]);
      shaper.box([side * 13.4, (levels[index] + levels[index + 1]) / 2, 22.4], [16.4, levels[index + 1] - levels[index] - 0.4, 3]);
    }
    shaper.use("spire", STEEL);
    for (const x of [5.6, 10.6, 15.8, 20.9]) {
      shaper.beam([side * x, 150, 24.4], [side * x, 207, 24.4], 0.72);
    }
    shaper.beam([side * 20, 151, 25], [side * 6.4, 171, 25], 0.8);
    mast(shaper, [side * 23.6 - 1.4, 150, 26.6], [side * 23.6 - 1.4, 212, 26.6], 2.8, 4.8);
  }
  // The strip itself, in the sun, with dark guides at its sides.
  shaper.use("spire", [1.95, 1.42, 0.62]);
  shaper.box([0, 177, 22.4], [8.6, 56, 2.4]);
  shaper.use("spire", BLACK_STEEL);
  for (const side of [-1, 1]) {
    shaper.box([side * 4.9, 194, 24.2], [0.9, 22, 2.4]);
  }
  shaper.use("spire", STEEL);
  for (const [y, reach, wide] of [[200, 46.5, 24], [189.5, 42, 20]]) {
    for (const side of [-wide / 2, wide / 2]) {
      girder(shaper, [side, y, 24], [side, y + 0.8, reach], 1.6, 2, 3.6, 0.45);
      shaper.beam([side, y - 8.4, 24.6], [side, y, reach - 7], 0.8);
    }
    shaper.beam([-wide / 2, y + 1, reach - 7], [wide / 2, y + 1, reach - 7], 0.7);
    zigzag(shaper, [-wide / 2, y + 1, reach - 7], [wide / 2, y + 1, reach - 7], [0, 0, 7], 4.4, 0.4);
    shaper.box([0, y + 1.6, reach], [wide + 5, 0.9, 1.6]);
    for (let index = 0; index < 3; index += 1) {
      shaper.box([0, y - 0.6 + index * 1.5, reach + 0.6], [wide + 4, 0.7, 1.1], { tilt: -28 });
    }
  }
  shaper.beam([-22, 206.6, 25.6], [22, 206.6, 25.6], 1.3);
  if (isFront) {
    // The lift carriage under the arm that comes towards the town.
    shaper.use("spire", BLACK_STEEL);
    shaper.within({ at: [0, 214, 36], yaw: 45 }, () => {
      shaper.box([0, 0, 0], [17, 1, 17]);
    });
    pod(shaper, [0, 203, 36], 12.4);
    for (const side of [-1, 1]) {
      shaper.beam([side * 1.6, 213, 36], [side * 1.6, 236, 38], 0.32);
      shaper.box([side * 6.6, 193, 27], [1.2, 14, 1.6]);
    }
  }
}

// What carries the top deck: a cage of grey mesh that leans out, and the
// concrete rim (02, 04).
function buildHead(shaper) {
  shaper.use("spire", MESH_GREY);
  wall(shaper, 213, 22, 224, 30.4);
  wall(shaper, 224, 30.4, 236, 30.4);
  shaper.use("spire", STEEL);
  for (const y of [224, 230.2, 236]) {
    shaper.beam([-30.6, y, 30.7], [30.6, y, 30.7], 0.75);
  }
  for (const x of [-30.6, -15.4, 0, 15.4, 30.6]) {
    shaper.beam([x, 224, 30.7], [x, 236, 30.7], 0.7);
    shaper.beam([x * 0.72, 213, 22.4], [x, 224, 30.8], 0.7);
  }
  for (const side of [-1, 1]) {
    shaper.beam([side * 15.4, 224, 30.8], [side * 30.6, 236, 30.8], 0.5);
    shaper.beam([0, 236, 30.8], [side * 15.4, 224, 30.8], 0.5);
  }
  shaper.use("spire", [0.95, 0.86, 0.72]);
  shaper.box([0, 235.4, 28.6], [58, 1.4, 5.4]);
}

// The strokes of the numbers on the arms' signs: [x, y, wide, high] in shares.
const STROKES = {
  top: [0, 1, 1, 0.2], middle: [0, 0, 1, 0.2], foot: [0, -1, 1, 0.2],
  leftUp: [-0.42, 0.5, 0.2, 1.1], leftLow: [-0.42, -0.5, 0.2, 1.1], rightUp: [0.42, 0.5, 0.2, 1.1], rightLow: [0.42, -0.5, 0.2, 1.1],
};
const NUMBERS = [
  ["top", "foot", "leftUp", "leftLow", "rightUp", "rightLow"],
  ["rightUp", "rightLow"],
  ["top", "middle", "foot", "rightUp", "leftLow"],
  ["top", "middle", "foot", "rightUp", "rightLow"],
  ["middle", "leftUp", "rightUp", "rightLow"],
];

// The sign with an arm's number on both sides of its walkway (13).
function buildSign(shaper, number) {
  for (const side of [-1, 1]) {
    shaper.within({ at: [side * 4.7, DECK_HEIGHT + 3.4, 66], yaw: side * 90 }, () => {
      shaper.use("spire", BLACK_STEEL);
      shaper.box([0, 0, 0], [6.2, 3.6, 0.3]);
      shaper.use("spire", LATTICE_YELLOW);
      [0, number].forEach((digit, index) => {
        for (const name of NUMBERS[digit]) {
          const [x, y, wide, high] = STROKES[name];
          shaper.box([-1 + index * 1.9 + x * 1.2, y * 1.05, 0.2], [wide * 1.2, high * 1.05, 0.1]);
        }
      });
    });
  }
}

// One arm with its girders, walkways, stairs and stays, along +z (13, 04).
function buildArm(shaper) {
  const deck = DECK_HEIGHT;
  // Two solid beams carry its inner half, with a curved bracket under them.
  shaper.use("spire", STEEL);
  for (const side of [-1, 1]) {
    shaper.box([side * 4.6, deck - 3.2, 52], [1.3, 4, 50]);
    shaper.beam([side * 4.4, 222, 31], [side * 4.4, deck - 5.4, 56], 1.6);
    shaper.beam([side * 4.4, 229, 31], [side * 4.4, 227.6, 43], 0.8);
    shaper.beam([side * 4.4, 227.6, 43], [side * 4.4, deck - 5, 44], 0.8);
  }
  shaper.use("spire", BLACK_STEEL);
  shaper.box([0, deck - 4.4, 52], [8, 0.7, 50]);
  shaper.use("spire", GRATING);
  shaper.box([0, deck - 1.4, 65], [9.6, 0.3, 68]);
  // The long lower lattice out to the tip, and the upper one over the inner part.
  shaper.use("spire", LATTICE_YELLOW);
  girder(shaper, [0, deck - 5.6, 63], [0, deck - 5.6, ARM_REACH - 2], 8.4, 4, 3.4, 0.62);
  girder(shaper, [0, deck + 1.2, 33], [0, deck + 1.2, 83], 8, 4.6, 3.8, 0.62);
  shaper.use("spire", GRATING);
  shaper.box([0, deck + 6.2, 57.5], [8.8, 0.34, 51]);
  // Panels along the upper walkway stand in for its gratings.
  for (let z = 34; z < 82; z += 4) {
    shaper.box([0, deck + 6.5, z + 1.6], [7.6, 0.18, 3.2]);
  }
  // The stairs up from the deck, with their cheeks.
  shaper.use("spire", STEEL);
  const steps = Math.round(5 + 9 * shaper.detail);
  for (let index = 0; index < steps; index += 1) {
    const share = (index + 0.5) / steps;
    shaper.box([0, deck + share * 6.2, 22 + share * 9.6], [4.6, 0.16, 0.5]);
  }
  for (const side of [-1, 1]) {
    shaper.beam([side * 2.5, deck, 21.6], [side * 2.5, deck + 6.3, 32.8], 0.34, 0.8);
    shaper.box([side * 4.4, deck + 3, 32.6], [0.7, 6.4, 0.7]);
    // Dark cabinets on both sides of the walkways.
    shaper.use("spire", BLACK_STEEL);
    for (const z of [58, 74]) {
      shaper.box([side * 5.6, deck + 2.6, z], [1.8, 6.4, 3]);
    }
  }
  // The tip: a frame that stands up and hangs down, like a hook.
  for (const side of [-1, 1]) {
    shaper.beam([side * 5, deck - 13, ARM_REACH], [side * 5, deck + 2.6, ARM_REACH], 1.5);
    shaper.beam([side * 5, deck + 2.4, ARM_REACH], [side * 5, deck + 6.6, ARM_REACH - 7], 0.9);
    shaper.beam([side * 5, deck + 6.6, ARM_REACH - 7], [side * 5, deck - 1.6, ARM_REACH - 7], 0.8);
  }
  shaper.box([0, deck - 2.4, ARM_REACH], [11.4, 6, 1.1]);
  shaper.box([0, deck - 1, ARM_REACH - 4], [10.4, 0.5, 8]);
  // The stays: two cables from near the tip to the upper bracket.
  shaper.use("spire", BLACK_STEEL);
  for (const side of [-1, 1]) {
    shaper.beam([side * 1.3, deck - 5, ARM_REACH - 8], [side * 1.3, 201.4, 46.4], 0.3);
  }
  // Lamps along the walkway.
  shaper.use("glow", [2, 0.55, 0.25]);
  for (const z of [44, 66, ARM_REACH - 1]) {
    for (const side of [-1, 1]) {
      shaper.box([side * 5.1, deck - 1, z], [0.24, 0.24, 0.24]);
    }
  }
}

// What stands on the lower deck round the upper one: brown walls with vents,
// mesh landings with rails, and a generator on every side (13).
function buildDeckSides(shaper) {
  for (let side = 0; side < 4; side += 1) {
    // The slanting sides, 45 degrees off the arms.
    shaper.within({ at: [0, LOWER_DECK, 0], yaw: 45 + side * 90 }, () => {
      const front = 28.4;
      shaper.use("spire", RUSTED_WALL);
      shaper.box([-3.4, 2.6, front], [6.4, 5, 0.5]);
      shaper.use("spire", BLACK_STEEL);
      for (const y of [1.5, 3.7]) {
        for (let index = 0; index < 5; index += 1) {
          shaper.box([-5.8 + index * 1.2, y, front + 0.34], [0.9, 1.7, 0.3], { tilt: -18 });
        }
      }
      // A mesh landing beside it, on legs, with a rail.
      shaper.use("spire", MESH_GREY);
      shaper.box([4.6, 2.5, front + 3.2], [8.6, 0.16, 6.4]);
      shaper.use("spire", STEEL);
      for (const x of [0.4, 8.8]) {
        shaper.beam([x, 2.5, front], [x, 2.5, front + 6.4], 0.3);
        shaper.beam([x, 0, front + 6.2], [x, 2.5, front + 6.2], 0.3);
      }
      for (const z of [front + 0.2, front + 3.2, front + 6.4]) {
        shaper.beam([0.4, 2.5, z], [8.8, 2.5, z], 0.24);
      }
      rails(shaper, [0.4, 2.6, front + 6.3], [8.8, 2.6, front + 6.3], 1.2, 2);
      for (let step = 0; step < 5; step += 1) {
        shaper.box([0.7 + step * 0.1, 3 + step * 0.45, front + 1.6 - step * 0.45], [1.6, 0.12, 0.4]);
      }
    });
    shaper.within({ at: [0, LOWER_DECK, 0], yaw: side * 90 }, () => {
      buildDeckEngine(shaper, [21, 0, 28]);
      // A stairway cut into the edge of the upper deck.
      shaper.use("spire", STEEL);
      for (let step = 0; step < 9; step += 1) {
        shaper.box([-11.5, 0.4 + step * 0.5, 29.4 - step * 0.5], [5, 0.14, 0.5]);
      }
      shaper.beam([-9, 0.2, 29.6], [-9, 5, 25], 0.24, 0.6);
      shaper.beam([-14, 0.2, 29.6], [-14, 5, 25], 0.24, 0.6);
    });
  }
}

// One of the brown machines lying on the lower deck (13, on the right).
function buildDeckEngine(shaper, at) {
  shaper.within({ at, yaw: 90 }, () => {
    shaper.use("spire", BLACK_STEEL);
    shaper.box([0, 0.25, 0], [3.2, 0.5, 6]);
    shaper.use("spire", RUSTED_WALL);
    shaper.within({ at: [0, 1.25, -2.4], tilt: 90 }, () => {
      shaper.turned([0, 0, 0], [[0.02, 0], [0.9, 0.05], [1.15, 0.3], [1.15, 1.5], [1.24, 1.6], [1.24, 2], [1.15, 2.1], [1.15, 4.4], [0.9, 4.7], [0.02, 4.75]], 18);
    });
    shaper.use("spire", STEEL);
    for (const x of [-1.4, 1.4]) {
      shaper.beam([x, 0.5, -2.8], [x, 2.2, -2], 0.18);
      shaper.beam([x, 2.2, -2], [x, 2.2, 2], 0.18);
      shaper.beam([x, 2.2, 2], [x, 0.5, 2.8], 0.18);
    }
    for (const z of [-2.7, 2.7]) {
      shaper.box([0, 1.1, z], [2.6, 1.6, 0.4]);
    }
  });
}

// The top deck: eight-sided concrete, the square hatch across it and what
// stands on it (13).
function buildDeck(shaper) {
  const deck = DECK_HEIGHT;
  // The lower deck is square and a storey further down.
  shaper.use("spire", DECK_PALE);
  shaper.box([0, LOWER_DECK - 0.6, 0], [61.5, 1.2, 61.5]);
  shaper.use("spire", STEEL);
  for (const side of [-1, 1]) {
    shaper.beam([-30.8, LOWER_DECK + 0.1, side * 30.8], [30.8, LOWER_DECK + 0.1, side * 30.8], 0.6);
    shaper.beam([side * 30.8, LOWER_DECK + 0.1, -30.8], [side * 30.8, LOWER_DECK + 0.1, 30.8], 0.6);
    for (const across of [-15, 15]) {
      shaper.beam([across, LOWER_DECK + 0.02, side * 24], [across, LOWER_DECK + 0.02, side * 30.6], 0.3, 0.1);
    }
  }
  const [reach, corner] = [25, 10];
  shaper.use("spire", DECK_PALE);
  // A middle cross and four slanting corners make the eight sides.
  shaper.box([0, deck - 1.5, 0], [reach * 2, 3, (reach - corner) * 2]);
  for (const side of [-1, 1]) {
    const [near, far] = [reach - corner, reach];
    shaper.box([0, deck - 1.5, side * (near + corner / 2)], [near * 2, 3, corner]);
    for (const across of [-1, 1]) {
      const three = [[across * near, deck, side * near], [across * far, deck, side * near], [across * near, deck, side * far]];
      if (across * side > 0) {
        three.reverse();
      }
      shaper.face([three[0], three[1], three[2], three[2]]);
      const outer = [[across * far, side * near], [across * near, side * far]];
      if (across * side < 0) {
        outer.reverse();
      }
      const [[fromX, fromZ], [toX, toZ]] = outer;
      shaper.face([[toX, LOWER_DECK, toZ], [fromX, LOWER_DECK, fromZ], [fromX, deck, fromZ], [toX, deck, toZ]]);
    }
  }
  // Steel edging and the seams between the slabs.
  shaper.use("spire", STEEL);
  const edge = [[25, -15], [25, 15], [15, 25], [-15, 25], [-25, 15], [-25, -15], [-15, -25], [15, -25]];
  edge.forEach(([x, z], index) => {
    const [nextX, nextZ] = edge[(index + 1) % 8];
    shaper.beam([x, deck + 0.1, z], [nextX, deck + 0.1, nextZ], 0.9, 0.5);
    shaper.beam([x * 0.36, deck + 0.02, z * 0.36], [x, deck + 0.02, z], 0.26, 0.1);
  });
  buildDeckSides(shaper);
  shaper.within({ at: [0, deck, 0], yaw: 45, scale: 0.8 }, () => {
    shaper.use("spire", STEEL);
    shaper.box([0, 0.1, 0], [24, 0.4, 24]);
    shaper.use("spire", BLACK_STEEL);
    shaper.box([0, 0.24, 0], [21.4, 0.4, 21.4]);
    shaper.use("spire", BLACK_STEEL);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        shaper.box([x * 4.6, 0.46, z * 4.6], [8.6, 0.24, 8.6], { yaw: 0 });
        shaper.use("spire", LATTICE_YELLOW);
        shaper.box([x * 4.6, 0.5, z * 9.25], [7.6, 0.22, 0.36]);
        shaper.box([x * 9.25, 0.5, z * 4.6], [0.36, 0.22, 7.6]);
        shaper.use("spire", BLACK_STEEL);
      }
    }
    shaper.use("spire", STEEL);
    for (const [wide, long] of [[1.1, 19], [19, 1.1]]) {
      shaper.box([0, 0.6, 0], [wide, 0.24, long]);
    }
    // At the middle of each edge a box, and a yellow cable to a tall cabinet.
    for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const at = (far, across = 0) => { return [x * far + z * across, 0, z * far - x * across]; };
      shaper.use("spire", STEEL);
      shaper.box(add(at(14.4), [0, 0.6, 0]), [2, 1.2, 2]);
      shaper.use("spire", LATTICE_YELLOW);
      shaper.box(add(at(13), [0, 0.5, 0]), [2.3, 0.5, 2.3], { yaw: 45 });
      shaper.use("spire", [1.02, 0.86, 0.56]);
      shaper.tube([add(at(15), [0, 0.5, 0]), add(at(18, 1.4), [0, 0.24, 0]), add(at(22, 1.9), [0, 0.24, 0]), add(at(26, 0.4), [0, 0.24, 0]), add(at(27.4), [0, 1.4, 0])], 0.36, { sides: 7 });
      shaper.use("spire", BLACK_STEEL);
      shaper.box(add(at(28.4), [0, 2.4, 0]), [3, 4.8, 3]);
      shaper.use("spire", STEEL);
      shaper.box(add(at(28.4), [0, 5, 0]), [2.3, 0.6, 2.3]);
      for (const across of [-1.5, 1.5]) {
        shaper.box(add(at(27, across), [0, 2.4, 0]), [0.5, 4.6, 0.5]);
        shaper.box(add(at(29.8, across), [0, 2.4, 0]), [0.5, 4.6, 0.5]);
      }
      for (const y of [0.9, 1.9, 2.9, 3.9]) {
        shaper.box(add(at(26.9), [0, y, 0]), [2.2 - 2 * Math.abs(x), 0.3, 0.2 + 2 * Math.abs(x)]);
      }
    }
  });
}

// Masts on the rim of the round field, pieces of fence between them, and low
// pale ruins half under the sand (02 at its lower right, 13).
function buildFieldThings(shaper) {
  const count = 7;
  for (let index = 0; index < count; index += 1) {
    shaper.within({ at: [FIELD_AT[0], SPIRE_FOOT + 1, FIELD_AT[2]], yaw: (index * 360) / count + 14 }, () => {
      shaper.use("spire", STEEL);
      mast(shaper, [-1.2, 0, 97], [-1.2, 19, 97], 2.4, 3.4);
      shaper.box([0, 19.6, 95.8], [4.4, 1.2, 4.4]);
      if (index % 3 === 0) {
        return;
      }
      for (let part = 0; part < 6; part += 1) {
        const [from, to] = [part, part + 1].map((step) => {
          const angle = (step / 6) * 0.76;
          return [Math.sin(angle) * 97, 0, Math.cos(angle) * 97];
        });
        shaper.beam(from, add(from, [0, 6.5, 0]), 0.5);
        shaper.beam(add(from, [0, 6.5, 0]), add(to, [0, 6.5, 0]), 0.4);
        shaper.beam(add(from, [0, 3.4, 0]), add(to, [0, 3.4, 0]), 0.3);
      }
    });
  }
  for (const [x, z, yaw, size] of [[262, -205, 12, 1], [292, -227, 18, 0.8], [286, -181, 12, 0.7], [-250, -325, -20, 1], [-282, -301, -24, 0.8], [196, -509, 40, 0.9]]) {
    shaper.within({ at: [x, SPIRE_FOOT + 3, z], yaw, scale: size }, () => {
      shaper.use("spire", WORN);
      shaper.box([0, 0, 0], [24, 5, 14]);
      shaper.box([-4, 3, 1], [11, 6, 8]);
      shaper.box([15, 0, -9], [8, 7, 9]);
      shaper.box([2, -1, 13], [17, 4, 7]);
    });
  }
}

// Builds the whole Spire. Pauses with rest() between its parts.
export async function buildSpire(shaper, rest) {
  for (let side = 0; side < 4; side += 1) {
    shaper.within({ at: SPIRE_AT, yaw: side * 90 }, () => {
      buildFoot(shaper);
      buildWings(shaper);
      buildLowerShaft(shaper);
      buildNeck(shaper);
      buildUpperShaft(shaper, side === 0);
      buildHead(shaper);
      buildArm(shaper);
      buildSign(shaper, side + 1);
      // The yellow pillar up this corner, its outer masts and its two kites.
      for (const [low, foot, high, top] of [[16, 33, 50, 29], [50, 28.6, 108, 25.4], [112, 24.6, 150, 24.6], [150, 24.4, 214, 24.4]]) {
        shaper.use("spire", YELLOW);
        wedge(shaper, low, [foot - 2.6, foot + 1, foot - 2.6, foot + 1], high, [top - 2.6, top + 1, top - 2.6, top + 1]);
      }
      shaper.use("spire", STEEL);
      mast(shaper, [28.6, 72, 31.4], [28.6, 109, 31.4], 2.8, 5);
      kite(shaper, [25.8, 62, 25.8], 8.4, 28);
      kite(shaper, [23.6, 217, 23.6], 8.6, 30);
      kite(shaper, [26.6, 139, 26.6], 7.4, 27);
    });
    await rest();
  }
  shaper.within({ at: SPIRE_AT }, () => { buildDeck(shaper); });
  buildFieldThings(shaper);
}

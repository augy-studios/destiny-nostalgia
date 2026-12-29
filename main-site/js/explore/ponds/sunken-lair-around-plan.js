// Explore: where everything in the Sunken Lair stands (see sunken-lair-around.js),
// in metres: x to the right, y up, z towards the bank one arrives on. The lake
// lies at y -0.2. Distances were read off the real pictures from one spot on the
// bank, so that the view from there fits them.

export const LAKE_LEVEL = -0.2;

// The middle that the cave's outline is measured round.
export const MIDDLE = { x: -6, z: -90 };

// The foot of the cave's wall, going round from the wall behind the bank by the
// right: [x, z, how high the wall goes before it bends into the roof].
const WALL = [
  [-6, 17, 23], [8, 15.5, 22], [19, 8, 21], [28, -4, 19], [35, -18, 17], [42, -36, 16], [48, -55, 20], [53, -76, 32], [56, -96, 42],
  [62, -114, 46], [74, -136, 48], [78, -160, 48], [66, -182, 48], [38, -195, 48], [5, -201, 47], [-25, -201, 46], [-52, -198, 46],
  [-76, -188, 44], [-90, -166, 36], [-94, -140, 25], [-90, -114, 22], [-70, -96, 22], [-50, -84, 22], [-41, -66, 22], [-39, -44, 23], [-44, -22, 23],
  [-48, 0, 23], [-41, 13, 23], [-24, 18, 23],
];

// The edge of the great hole in the roof, the same way round: [x, z, how high its
// lower lip is, how high the ground outside is above it].
const RIM = [
  [-4, -34, 36.5, 53], [2, -34, 34, 51], [7, -33.6, 28.5, 48], [13, -33.8, 25.5, 46], [18, -34, 23, 45], [23, -35.4, 21, 45], [30, -43, 24, 48], [35, -55, 34, 53], [39, -72, 45, 58],
  [44, -96, 53, 64], [58, -120, 57, 68], [66, -142, 59, 70], [64, -166, 59, 70], [50, -181, 59, 69], [22, -190, 58, 67], [-10, -193, 57, 66],
  [-42, -190, 56, 65], [-62, -178, 55, 66], [-67, -160, 48, 64], [-56, -138, 37, 60], [-41, -120, 28, 57], [-34, -99, 27, 55], [-31, -78, 28, 54],
  [-28, -61, 29, 52], [-20, -45, 30, 51], [-12.6, -37.5, 32.5, 51],
];

const FULL_TURN = Math.PI * 2;

// 0 up to `from`, 1 from `to` on, and soft between them.
export function smooth(from, to, value) {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

// The value `share` of the way from one to another.
export function mix(from, to, share) {
  return from + (to - from) * share;
}

/* ------------------------------------------------------------------ */
/* Noise                                                                */
/* ------------------------------------------------------------------ */

// A number from 0 to 1 that is always the same for the same three whole numbers.
function chanceAt(first, second, third) {
  let mixed = Math.imul(first, 374761393) + Math.imul(second, 668265263) + Math.imul(third, 2147483629);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967295;
}

// Smooth noise in space, 0 to 1, about one hill to a metre.
export function noise(x, y, z) {
  const left = Math.floor(x);
  const low = Math.floor(y);
  const far = Math.floor(z);
  const shareX = (x - left) * (x - left) * (3 - 2 * (x - left));
  const shareY = (y - low) * (y - low) * (3 - 2 * (y - low));
  const shareZ = (z - far) * (z - far) * (3 - 2 * (z - far));
  let total = 0;
  for (let step = 0; step < 8; step += 1) {
    const right = step & 1;
    const up = (step >> 1) & 1;
    const near = step >> 2;
    const weight = Math.abs(1 - right - shareX) * Math.abs(1 - up - shareY) * Math.abs(1 - near - shareZ);
    total += weight * chanceAt(left + right, low + up, far + near);
  }
  return total;
}

// Noise with sharp creases, 0 in the crease and 1 on the bulges.
export function creased(x, y, z) {
  return Math.abs(noise(x, y, z) * 2 - 1);
}

/* ------------------------------------------------------------------ */
/* The outline                                                          */
/* ------------------------------------------------------------------ */

// The rows of a list by their way round the middle, in rising order.
function sortRound(rows) {
  const list = rows.map((row) => {
    let turn = Math.atan2(row[0] - MIDDLE.x, row[1] - MIDDLE.z);
    if (turn < 0) {
      turn += FULL_TURN;
    }
    return [turn, Math.hypot(row[0] - MIDDLE.x, row[1] - MIDDLE.z)].concat(row.slice(2));
  });
  list.sort((one, two) => {
    return one[0] - two[0];
  });
  return list;
}

const WALL_ROUND = sortRound(WALL);
const RIM_ROUND = sortRound(RIM);

// What such a list says at a turn: a smooth line through its rows.
function roundAt(list, turn) {
  const place = ((turn % FULL_TURN) + FULL_TURN) % FULL_TURN;
  let next = list.findIndex((row) => {
    return row[0] > place;
  });
  if (next < 0) {
    next = 0;
  }
  const count = list.length;
  const rows = [next - 2, next - 1, next, next + 1].map((index) => {
    return list[(index + count) % count];
  });
  const gap = (rows[2][0] - rows[1][0] + FULL_TURN) % FULL_TURN;
  const share = ((place - rows[1][0] + FULL_TURN) % FULL_TURN) / gap;
  return rows[1].slice(1).map((value, field) => {
    const before = rows[0][field + 1];
    const after = rows[2][field + 1];
    const last = rows[3][field + 1];
    const slopeIn = (after - before) * 0.4;
    const slopeOut = (last - value) * 0.4;
    const square = share * share;
    const cube = square * share;
    return (2 * cube - 3 * square + 1) * value + (cube - 2 * square + share) * slopeIn + (3 * square - 2 * cube) * after + (cube - square) * slopeOut;
  });
}

// The wall at a turn: { radius, bend (how high it goes before the roof) }.
export function wallAt(turn) {
  const [radius, bend] = roundAt(WALL_ROUND, turn);
  return { radius, bend };
}

// The hole's edge at a turn: { radius, low (its lip), high (the ground outside) }.
export function rimAt(turn) {
  const [radius, low, high] = roundAt(RIM_ROUND, turn);
  return { radius, low, high };
}

// Which way a place is from the middle, and how far.
export function turnOf(x, z) {
  return Math.atan2(x - MIDDLE.x, z - MIDDLE.z);
}

// How far inside the wall's foot a place is; below 0 it is in the rock.
export function insideBy(x, z) {
  return wallAt(turnOf(x, z)).radius - Math.hypot(x - MIDDLE.x, z - MIDDLE.z);
}

/* ------------------------------------------------------------------ */
/* The arrival bank                                                     */
/* ------------------------------------------------------------------ */

// The lip of the bank over the water: [x, z].
const LIP = [[-64, -2], [-54, -6], [-44, -10], [-34, -13], [-24, -17.5], [-16, -19], [-9, -16], [-3, -11.5], [4, -9.5], [11, -10], [17, -13], [24, -19], [34, -26], [44, -30]];

// Where the edge of the bank is at x.
export function lipAt(x) {
  let index = 1;
  while (index < LIP.length - 1 && LIP[index][0] < x) {
    index += 1;
  }
  const share = smooth(LIP[index - 1][0], LIP[index][0], x);
  const wander = (noise(x * 0.31, 3, 9) - 0.5) * 3 + (noise(x * 0.9, 8, 2) - 0.5) * 1.3;
  return mix(LIP[index - 1][1], LIP[index][1], share) + wander;
}

// The pad of the ring cannon on the bank, and how high the bank is there.
export const BANK_PAD = { x: -15, z: -8.5, y: 4.02, radius: 7 };
export const BANK_HUT = { x: -36, z: 1.5, y: 4.3 };

// How high the bank is at a place behind its lip.
export function bankAt(x, z) {
  const back = z - lipAt(x);
  let height = 3.5 + 0.9 * smooth(4, 26, back) + 0.5 * smooth(-12, -34, x);
  height += (noise(x * 0.16, 1, z * 0.16) - 0.5) * 0.9 + (noise(x * 0.55, 2, z * 0.55) - 0.5) * 0.34;
  // Heaped up at the foot of the wall.
  height += 1.5 * smooth(6, 0.5, insideBy(x, z));
  // Level under the pad and the hut.
  const toPad = Math.hypot(x - BANK_PAD.x, z - BANK_PAD.z);
  height = mix(BANK_PAD.y - 0.14, height, smooth(BANK_PAD.radius - 0.4, BANK_PAD.radius + 3.2, toPad));
  const toHut = Math.hypot(x - BANK_HUT.x, z - BANK_HUT.z);
  height = mix(BANK_HUT.y, height, smooth(8, 11.5, toHut));
  // The path to the way in is trodden flat.
  const path = Math.hypot((x - 8) * 0.9, Math.max(0, 9 - z) * 0.8);
  height = mix(4.5, height, smooth(1.8, 4.5, path));
  return height - 0.75 * smooth(2.4, 0, back);
}

/* ------------------------------------------------------------------ */
/* Everything else                                                      */
/* ------------------------------------------------------------------ */

// The balloon: the middle of its cloth in the cave, how far the cloth reaches and where
// its collar ends, both as it was drawn, and how many times larger it hangs there.
export const BALL = { x: -6.8, y: 64.6, z: -117.4, wide: 16.4, tall: 15.4, foot: 46.3, size: 1.7 };

// The shelves of rock: middle, reach across and back, top, foot, how far they are
// undercut (0 to 1) and how they are turned.
export const SHELVES = {
  camp: { x: -54, z: -115, wide: 41, deep: 17, top: 5.7, foot: -5, undercut: 0.16 },
  ledge: { x: -60, z: -168, wide: 27, deep: 18, top: 17, foot: -5, undercut: 0.05 },
  high: { x: 2, z: -196, wide: 17, deep: 8, top: 23.2, foot: 3, undercut: 0.6 },
  mossy: { x: 43, z: -167, wide: 35, deep: 23, top: 15.4, foot: -5, undercut: 0.2 },
};
export const ISLAND = { x: -9, z: -148, wide: 19, deep: 13, top: 3.2 };
export const HUT_DECK = { x: -17, z: -154, y: 9.2, radius: 10 };
export const ROUND_DECK = { x: -6, z: -132, y: 4.4, radius: 10.5 };
export const LOW_DECK = { x: 8, z: -149, y: 6.9, radius: 6.5 };
export const DOCK = { x: 20.5, z: -73.5, y: 1.15, wide: 18.5, deep: 12 };
// The cannon pads are all the same piece: where each stands, and its radius.
export const PAD_RADIUS = 7.5;
export const CAMP_PAD = { x: -18, z: -106, y: 6.2 };
export const LEDGE_PAD = { x: -34, z: -155, y: 15.1 };
export const HIGH_PAD = { x: -7, z: -179.5, y: 24.55 };
export const MOSSY_PAD = { x: 36, z: -150.5, y: 16 };
export const DOCK_PAD = { x: 24, z: -81, y: 1.55 };
// The huts one can walk through: { x, z, y, radius, high, arches (turns, 0 to the bank),
// deep (how far these stand out), foot (how far their legs go down) }.
export const WALK_HUTS = {
  bank: { x: -36, z: 1.5, y: 4.3, radius: 6.4, high: 8.2, arches: [1.35, 2.9], deep: 1.9 },
  camp: { x: -38, z: -121, y: 8.4, radius: 7.5, high: 10, arches: [0.55, 2.4, -1.5], deep: 1, foot: 2.6 },
  ledge: { x: -52, z: -160, y: 17.4, radius: 7.3, high: 9.6, arches: [-1.45, 1.75], deep: 1 },
  high: { x: 4, z: -192, y: 25.6, radius: 6.4, high: 10, arches: [-0.35, 1.6], deep: 0.9 },
  island: { x: -17.6, z: -155.4, y: 9.2, radius: 7, high: 9.6, arches: [0.9, -1.2, 2.9], deep: 1 },
  mossy: { x: 52, z: -171, y: 15.6, radius: 7, high: 9, arches: [-0.9, 1.2], deep: 1 },
};
// The great closed dome at the near end of the mossy shelf.
export const GREAT_DOME = { x: 24, z: -160, radius: 6.5, high: 8.6 };
// The pool on the mossy shelf, its fall from the wall and its spill into the lake.
export const POOL = { x: 28, z: -178, wide: 13, deep: 8.4, level: 15.5 };
export const HIGH_FALL = { x: 31, z: -187.5, top: 40, wide: 3.4 };
export const LOW_FALL = { x: 13.5, z: -156.5, top: 15.2, wide: 3.2 };
// The way in: a passage behind the bank to a small cave of blue crystal.
export const PASSAGE = [[8, 6.3, 14.6], [8.2, 6.5, 17], [9.5, 6.9, 23], [7, 7.3, 30], [5.2, 7.95, 40.6]];
export const GROTTO = { x: 5, y: 9, z: 47, radius: 10 };
// The column of sunlit rock beside the dock.
export const COLUMN = { x: 35, z: -124, wide: 9.5 };
// The cliff with the bright vines right behind the dock.
export const CLIFF = { x: 36, y: 11, z: -49.5, wide: 27, tall: 47, deep: 22 };
// The great boulder at the right end of the bank.
export const BOULDER = { x: 31, y: 4, z: -30, wide: 25, tall: 27, deep: 26 };

/* ------------------------------------------------------------------ */
/* The tops of the shelves                                              */
/* ------------------------------------------------------------------ */

// How far a place is out of the level ground that was dug for the great hut of the big
// camp: 0 under it, 1 where the earth is as it was.
export function outOfHutAt(shelf, x, z) {
  if (shelf !== SHELVES.camp) {
    return 1;
  }
  return smooth(8.9, 11, Math.hypot(x - WALK_HUTS.camp.x, z - WALK_HUTS.camp.z));
}

// How much higher (or lower) the earth on a shelf lies than its plain top: the mound
// behind the big camp, and the slope down to the pad of the ledge camp.
export function shelfRiseAt(shelf, x, z) {
  if (shelf === SHELVES.camp) {
    const back = smooth(-109.5, -117, z) * smooth(-77, -62, x) * smooth(-15, -27, x);
    const top = 2.7 + 1.1 * (noise(x * 0.13, 5, z * 0.13) - 0.5);
    const mound = back * top + 1.5 * smooth(-121, -127, z) * smooth(-77, -62, x) * smooth(-19, -32, x) * noise(x * 0.2, 8, z * 0.2);
    // Under the hut it is level, a hand below the plates of its floor.
    return mix(WALK_HUTS.camp.y - 0.2 - shelf.top, mound, outOfHutAt(shelf, x, z));
  }
  if (shelf === SHELVES.ledge) {
    return -2.6 * smooth(-46, -41.4, x);
  }
  return 0;
}

// Whether a place is under a hut, a pad or a dome, so that no stone and no grass
// stands there. `room` is how far to stay away from them.
export function isBuiltOn(x, z, room = 0.6) {
  for (const hut of Object.values(WALK_HUTS)) {
    if (Math.hypot(x - hut.x, z - hut.z) < hut.radius + room + 1) {
      return true;
    }
  }
  for (const pad of [BANK_PAD, CAMP_PAD, LEDGE_PAD, HIGH_PAD, MOSSY_PAD, DOCK_PAD]) {
    if (Math.hypot(x - pad.x, z - pad.z) < PAD_RADIUS + room) {
      return true;
    }
  }
  return Math.hypot(x - GREAT_DOME.x, z - GREAT_DOME.z) < GREAT_DOME.radius + room;
}

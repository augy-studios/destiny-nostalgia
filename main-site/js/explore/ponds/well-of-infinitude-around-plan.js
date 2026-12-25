// Explore: where everything in the Well of Infinitude stands (see
// well-of-infinitude-around.js), in metres: x to the right, y up, z towards the
// hall behind the platform. The milk lies at y -0.2, the Vex floor at y 0.

import { creased, mix, noise, smooth } from "./sunken-lair-around-plan.js";

export { creased, mix, noise, smooth };

export const LAKE_LEVEL = -0.2;
const FULL_TURN = Math.PI * 2;

// The middle that the cavern's outline is measured round.
export const MIDDLE = { x: 0, z: -28 };

// The foot of the cavern's wall: [x, z, how high the wall goes before it bends into
// the roof].
const WALL = [
  [0, 88, 27], [16, 87, 27], [30, 80, 28], [40, 66, 30], [45, 48, 32], [53, 30, 36], [66, 10, 41], [78, -16, 45], [86, -46, 48], [86, -78, 50],
  [74, -108, 50], [50, -130, 50], [18, -142, 50], [-16, -142, 50], [-50, -128, 50], [-76, -104, 50], [-88, -74, 49], [-86, -42, 47], [-76, -14, 44],
  [-63, 10, 40], [-52, 30, 36], [-44, 48, 32], [-40, 66, 30], [-28, 80, 28], [-14, 87, 27],
];
// The top of the roof over the lake.
export const ROOF_TOP = 88;

const WALL_ROUND = WALL.map((row) => {
  let turn = Math.atan2(row[0] - MIDDLE.x, row[1] - MIDDLE.z);
  if (turn < 0) {
    turn += FULL_TURN;
  }
  return [turn, Math.hypot(row[0] - MIDDLE.x, row[1] - MIDDLE.z), row[2]];
}).sort((one, two) => {
  return one[0] - two[0];
});

// The wall at a turn round the middle: { radius, bend (how high it goes before the
// roof) }, on a smooth line through its rows.
export function wallAt(turn) {
  const place = ((turn % FULL_TURN) + FULL_TURN) % FULL_TURN;
  let next = WALL_ROUND.findIndex((row) => {
    return row[0] > place;
  });
  if (next < 0) {
    next = 0;
  }
  const count = WALL_ROUND.length;
  const rows = [next - 2, next - 1, next, next + 1].map((index) => {
    return WALL_ROUND[(index + count) % count];
  });
  const gap = (rows[2][0] - rows[1][0] + FULL_TURN) % FULL_TURN;
  const share = ((place - rows[1][0] + FULL_TURN) % FULL_TURN) / gap;
  const square = share * share;
  const cube = square * share;
  const valueOf = (field) => {
    const slopeIn = (rows[2][field] - rows[0][field]) * 0.4;
    const slopeOut = (rows[3][field] - rows[1][field]) * 0.4;
    return (2 * cube - 3 * square + 1) * rows[1][field] + (cube - 2 * square + share) * slopeIn + (3 * square - 2 * cube) * rows[2][field] + (cube - square) * slopeOut;
  };
  return { radius: valueOf(1), bend: valueOf(2) };
}

// Which way a place is from the middle.
export function turnOf(x, z) {
  return Math.atan2(x - MIDDLE.x, z - MIDDLE.z);
}

// How far inside the wall's foot a place is; below 0 it is in the rock.
export function insideBy(x, z) {
  return wallAt(turnOf(x, z)).radius - Math.hypot(x - MIDDLE.x, z - MIDDLE.z);
}

// How high the roof is, `share` of the way from the wall (0) to the middle (1).
export function roofAt(bend, share) {
  return mix(bend, ROOF_TOP, 1 - Math.pow(1 - share, 2.1));
}

/* ------------------------------------------------------------------ */
/* The way out                                                          */
/* ------------------------------------------------------------------ */

// The passage through the ice behind the hall: [x, height of its floor, z, radius].
export const PASSAGE = [
  [3, 0.35, 80, 8.4], [3, 0.5, 89, 7.6], [2, 1.0, 97, 6.4], [-2, 1.9, 107, 8.6], [-5, 2.8, 118, 13.5], [-3, 3.8, 130, 11.5], [2, 4.6, 140, 7.6], [4, 5.2, 149, 7.2], [4.4, 5.4, 154, 7.8],
];
// Where the canyon outside begins and ends, how wide it is and where its floor lies.
export const CANYON = { x: 5, from: 150, to: 206, half: 9, floor: 5.4 };

// The passage at a z: { x, floor, radius }.
export function passageAt(z) {
  let index = 1;
  while (index < PASSAGE.length - 1 && PASSAGE[index][2] < z) {
    index += 1;
  }
  const share = smooth(PASSAGE[index - 1][2], PASSAGE[index][2], z);
  const [one, two] = [PASSAGE[index - 1], PASSAGE[index]];
  return { x: mix(one[0], two[0], share), floor: mix(one[1], two[1], share), radius: mix(one[3], two[3], share) };
}

// How far inside the passage's air a place is, in metres; below 0 it is outside it.
export function inPassageBy(x, y, z) {
  const ends = Math.min(z - PASSAGE[0][2], PASSAGE[PASSAGE.length - 1][2] - z);
  const own = passageAt(z);
  const round = own.radius - Math.hypot(x - own.x, (y - own.floor - own.radius * 0.45) * 1.15);
  return Math.min(ends, round);
}

/* ------------------------------------------------------------------ */
/* The hill outside                                                     */
/* ------------------------------------------------------------------ */

// How high the ice stands over the cavern at a place, or in the mist round it.
export function hillAt(x, z) {
  const wall = wallAt(turnOf(x, z));
  const reach = Math.hypot(x - MIDDLE.x, z - MIDDLE.z);
  const share = reach / wall.radius;
  const ridge = creased(x * 0.018 + 3, 1.7, z * 0.018 + 5);
  const small = creased(x * 0.052 + 9, 4.1, z * 0.052);
  let height = 0;
  if (share < 1) {
    height = mix(ROOF_TOP + 20, wall.bend + 26, smooth(0.1, 1.05, share));
  } else {
    const down = Math.min(1, (reach - wall.radius) / 165);
    height = mix(wall.bend + 26, -62, Math.pow(down, 0.8));
  }
  height += (0.5 - ridge) * 24 + (0.5 - small) * 9 + (noise(x * 0.13, 2, z * 0.13) - 0.5) * 4;
  // Behind the hall it stands high over the passage, and ends in a cliff there.
  const aside = Math.abs(x - CANYON.x);
  const over = smooth(48, 26, aside) * smooth(84, 104, z);
  height = mix(height, Math.max(height, 27 + (0.5 - small) * 8), over * smooth(188, 150, z));
  // The canyon runs out from it, between two walls that sink away.
  const along = smooth(CANYON.from - 1, CANYON.from + 2.5, z);
  if (along > 0) {
    const wallHigh = mix(25, 3, smooth(CANYON.from + 6, CANYON.to + 6, z)) + (0.5 - small) * 9;
    const beside = smooth(40, 20, aside) * smooth(CANYON.to + 26, CANYON.to - 6, z);
    height = mix(height, Math.max(height, wallHigh), beside * along);
    const floor = mix(CANYON.floor - 0.3 + (noise(x * 0.4, 6, z * 0.4) - 0.5) * 0.7, -40, smooth(CANYON.to - 3, CANYON.to + 34, z));
    height = mix(height, floor, smooth(CANYON.half + 5.5, CANYON.half - 1, aside + (noise(z * 0.17, 3, 8) - 0.5) * 5) * along);
  }
  return height;
}

/* ------------------------------------------------------------------ */
/* The Vex floor and what stands on it                                  */
/* ------------------------------------------------------------------ */

// Where the floor ends at the milk, as in Fishing: it steps back in the middle.
export const EDGE = { left: -9.6, middle: -5.2, right: -10.2, from: -5, to: 5.7 };
// The parts of the floor: [least x, most x, least z, most z].
export const FLOORS = {
  left: [-44, EDGE.from, EDGE.left, 32],
  middle: [EDGE.from, EDGE.to, EDGE.middle, 32],
  right: [EDGE.to, 27, EDGE.right, 32],
  hall: [-28, 25, 32, 79],
};
// The gateway in the tall wall.
export const GATE = { x: 0, wide: 5.4, from: 31, to: 38 };

// The prow: a pyramid of plates that stands on its corner. `corner` is its foot
// nearest to the platform.
export const PROW = { x: 0.6, z: -74, half: 28.5, top: 47 };
// The bent pipe beside it, from the arms down into the milk.
export const PIPE = [[19, 62, -92], [22, 48, -84], [27, 35, -76], [31.5, 24, -68.5], [32.5, 14, -64], [29, 6, -62.5], [25.5, 0, -63], [23, -7.5, -63.6]];

// Explore: where everything stands in the flooded rooms of Flooded Inspection
// and in the swamp outside. Only numbers and sums, no 3D.
//
// The game's scene begins at the great hall. These rooms lie in front of it,
// all in one area, as a film of the real way shows them. From south (+z) to
// north (-z):
//   the yard     a diamond on a dark block, a black pillar, pale platforms
//   the court    four steps, gold panels and a sloping gate
//   the descent  a purple tunnel left of the gate, ledges and a deep shaft
//   the cave     a red gap, a cave of dripping stone and a dim room
//   the hall     two rows of heavy pillars under a long slit of light, entered
//                through a crack in its south wall
//   the grove    moss, reeds, a crooked tree and three pairs of gates, ten steps up
//   the passage  behind a waterfall: a flooded tunnel, a dark chamber and a
//                straight corridor into the great hall
// The real way is longer: the yard, the cave and the tunnel are drawn closer
// together here.
//
// The court and the yard are built round their own middle and then lifted, and
// so is the grove: their numbers here are those before that. `..._AT` says how
// far each is moved, [x, y, z].

// The space inside the walls.
export const SIDE = 19;
export const COURT = { from: 136, to: 170, platformFrom: 137, platformTo: 157, floor: 1.3, ceiling: 15 };
export const YARD = { from: 170, to: 204, floor: 0.06, ceiling: 13.6 };
export const COURT_AT = [0, 12, 16];
export const HALL = { from: 84, to: 134, side: 12.4, slabFoot: 10.3, top: 20, slit: 2 };
export const GROVE = { from: 46, to: 82, ceiling: 19 };
export const GROVE_AT = [0, 0.7, 0];
// The steps of the court, and the ten lower ones up to the grove.
export const STEP_HEIGHT = 0.325;
export const STEP_DEPTH = 0.62;
export const HALL_STEPS = { count: 10, high: 0.2, deep: 0.4, start: 87.9, half: 5.6 };
// How high the water stands. The grove's lies higher.
export const LOW_WATER = 0;
export const HIGH_WATER = 1;
export const GROVE_FLOOR = 1.3;
export const BED = -1;
// The pillars of the hall: the middle of each pair, and how far off the aisle.
export const PILLAR_ROWS = [129.5, 120.5, 111.5, 102.5, 93.5];
export const PILLAR_GAP = 9;
export const PILLAR_SIDE = 4.45;
export const PILLAR_HALF = 1.24;
// The dark flat stone on the right of the hall's south end, with three steps
// down to the water at its north end.
export const HALL_PLATFORM = { left: 3.05, from: 116.6, to: 134.9, top: 0.5 };
// The crack in the hall's south wall.
export const CRACK = { half: 0.8, high: 10 };
// The grove's dark terraces in the north, with a channel between them that ends
// at the waterfall, and the gates that stand on them.
export const TERRACE = { from: 46, to: 57, top: 3 };
export const CHANNEL = { left: 4.5, right: 8.5 };
export const FALL = { x: 6.5, z: 47.5, half: 1.5, top: 5.2 };
export const GATES = [-14, 0, 14];
// The stone landing on the grove's right: its edge runs slantwise from the
// steps to the wall, then on along it. [x, z] of a place on the edge, and the
// way it goes.
export const LANDING = { x: 5.6, z: 77.6, wayX: 0.67, wayZ: -0.742, long: 11.6 };
export const PATH = { from: 13.4, to: 16.4, start: 69.4, end: TERRACE.to };
// Mounds of moss in the grove: [x, z, radius across, radius along, height].
export const MOUNDS = [
  [3.2, 69.4, 3.3, 2.3, 1], [5.9, 73.2, 2.5, 1.6, 0.62], [8.6, 72.2, 2, 1.7, 0.72], [-1.2, 73.6, 2, 1.1, 0.34], [2.4, 71.4, 2.2, 1.4, 0.55], [9, 68, 1.9, 1.5, 0.5],
  [-12.2, 66, 4, 3.4, 0.7], [-14.4, 77.4, 3, 2.4, 0.6], [-8.6, 75.6, 2.4, 1.4, 0.34], [-2.6, 80.4, 1.7, 0.9, 0.3],
];

// The descent. The tunnel starts at the hole left of the court's gate; the
// ledges lead from its end to the shaft, whose foot opens into the cave.
export const TUNNEL = { left: -18.5, right: -14.6, from: 144.6, to: 152.4, floor: 13.3, high: 5 };
export const LEDGES = { left: -26, right: -18.5, from: 144.6, to: 148.4, count: 4, drop: 0.4 };
export const SHAFT = { left: -32.4, right: -26, from: 137.4, to: 148.6 };
export const VAULT = { left: -26, right: -17.6, from: 137, to: 143.2, high: 5.4 };
export const GAP = { left: -17.6, right: -14 };
export const CAVE = { left: -14, right: -5.4, from: 135.8, to: 143.6 };
export const DIM = { left: -5.4, right: 7, from: 135.7, to: 143.6, high: 9 };

// The passage: the tunnel behind the waterfall, the chamber it falls into, the
// corridor, and its deep door in the great hall's south wall.
export const PIPE = { left: 2.8, right: 10, from: 38.6, to: 46, water: HIGH_WATER + GROVE_AT[1], top: 4.7 };
export const CHAMBER = { left: -7, right: 2.8, from: 38.6, to: 46, water: -0.06, top: 7.4 };
export const CORRIDOR = { half: 2, from: 33, to: 38.6, high: 7 };
export const DOOR = { front: 30.5, low: 1.25, wide: 1.85, bend: 3.2, narrow: 0.75, top: 7, outer: 3.6, high: 9.2 };

// The pyramid, of which the rooms are a small part, and the swamp round it.
export const SWAMP_WATER = -8;
export const PYRAMID = { x: 0, z: 72, half: 167, foot: -14, height: 410, leanX: -139, leanZ: 0 };
export const VIEWPOINT = { x: 120, z: 560, height: 3.2 };
// The smaller one that leans against it.
export const SMALL_PYRAMID = { x: 104, z: 236, half: 100, foot: -14, height: 134, leanX: -4, leanZ: 0 };

// 0 up to `from`, 1 past `to`, and an even bend between them.
function smooth(from, to, value) {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

// Smooth noise from 0 to 1 at a place, the same for everybody.
export function noiseAt(x, z) {
  const left = Math.floor(x);
  const near = Math.floor(z);
  const across = smooth(0, 1, x - left);
  const along = smooth(0, 1, z - near);
  function corner(stepX, stepZ) {
    const wave = Math.sin((left + stepX) * 127.1 + (near + stepZ) * 311.7) * 43758.5453;
    return wave - Math.floor(wave);
  }
  const first = corner(0, 0) * (1 - across) + corner(1, 0) * across;
  const second = corner(0, 1) * (1 - across) + corner(1, 1) * across;
  return first * (1 - along) + second * along;
}

// The height of a mound of moss over the grove's water, or below it.
export function mossAt(x, z) {
  let height = -0.7;
  for (const [middleX, middleZ, wide, long, high] of MOUNDS) {
    const away = Math.hypot((x - middleX) / wide, (z - middleZ) / long) + (noiseAt(x * 0.9, z * 0.9) - 0.5) * 0.34;
    if (away < 1.5) {
      height = Math.max(height, high * (1 - away * away) * 1.05 + (noiseAt(x * 1.9 + 7, z * 1.9) - 0.5) * 0.24 + (noiseAt(x * 5.3 + 2, z * 5.3) - 0.5) * 0.13);
    }
  }
  return HIGH_WATER + height;
}

// Whether a place in the grove is on the dry stone of the landing or its path.
export function isOnLanding(x, z) {
  const along = (x - LANDING.x) * LANDING.wayX + (z - LANDING.z) * LANDING.wayZ;
  const across = -(x - LANDING.x) * LANDING.wayZ + (z - LANDING.z) * LANDING.wayX;
  if (z < PATH.start) {
    return z > PATH.end && x > PATH.from && x < PATH.to;
  }
  return across > 0 && along < LANDING.long;
}

// Whether a place in the grove is on one of the two dark terraces.
export function isOnTerrace(x, z) {
  return z < TERRACE.to && (x < CHANNEL.left || x > CHANNEL.right);
}

// Steps going up towards the north from `start`: how high they are at z.
export function stepAt(z, start, foot, count, high = STEP_HEIGHT, deep = STEP_DEPTH) {
  const passed = Math.floor((start - z) / deep) + 1;
  return foot + Math.max(0, Math.min(count, passed)) * high;
}

// How far a place is out over the pyramid's side at this height: below 0 it is
// inside.
export function outsidePyramid(x, y, z, pyramid = PYRAMID) {
  const up = (y - pyramid.foot) / pyramid.height;
  const half = pyramid.half * (1 - up);
  const aside = Math.max(Math.abs(x - pyramid.x - pyramid.leanX * up), Math.abs(z - pyramid.z - pyramid.leanZ * up)) - half;
  // Below its foot it goes no further.
  return Math.max(aside, pyramid.foot - y);
}

// The swamp's land: shelves of rock with moss on top, some low and some high,
// and deep green water between them.
export function swampAt(x, z) {
  const toPyramid = Math.max(Math.abs(x - PYRAMID.x), Math.abs(z - PYRAMID.z)) - PYRAMID.half;
  const bend = noiseAt(x * 0.017 + 3, z * 0.017 + 9);
  const shelf = noiseAt(x * 0.0085 + 40, z * 0.0105 + 12) * 0.62 + bend * 0.38;
  const ragged = (noiseAt(x * 0.075, z * 0.075) - 0.5) * 0.09 + (noiseAt(x * 0.21, z * 0.21) - 0.5) * 0.035;
  const place = shelf + ragged;
  let height = SWAMP_WATER - 4;
  // Far off, where the land is made of large pieces, its cliffs are slopes, so
  // that the shores keep smooth outlines.
  const soft = smooth(90, 330, Math.hypot(x - VIEWPOINT.x, z - VIEWPOINT.z)) * 0.07;
  height += smooth(0.5 - soft, 0.535 + soft, place) * 6.4;
  height += smooth(0.6 - soft, 0.625 + soft, place) * 5;
  height += smooth(0.7 - soft, 0.72 + soft, place) * 5.5;
  height += (noiseAt(x * 0.05 + 5, z * 0.05) - 0.5) * 1.6 + (noiseAt(x * 0.16, z * 0.16) - 0.5) * 0.7;
  // Land to stand on at the place the swamp is looked at from.
  const aside = x - VIEWPOINT.x;
  const ahead = VIEWPOINT.z - z;
  const toView = Math.hypot(aside * 0.36, ahead + 2);
  const stand = 1 - smooth(15, 23, toView + (noiseAt(x * 0.12, z * 0.12) - 0.5) * 4);
  height += (VIEWPOINT.height + (noiseAt(x * 0.16, z * 0.16) - 0.5) * 1.5 + (noiseAt(x * 0.7, z * 0.7) - 0.5) * 0.25 - height) * stand;
  // Open water in front of it, and round the pyramid's foot.
  const lane = 1 - smooth(18, 46, Math.abs(x - VIEWPOINT.x + 24 + (VIEWPOINT.z - z) * 0.12));
  if (z < VIEWPOINT.z - 30 && z > VIEWPOINT.z - 230) {
    height -= lane * 12 * smooth(30, 70, VIEWPOINT.z - z);
  }
  const toSmall = Math.max(Math.abs(x - SMALL_PYRAMID.x), Math.abs(z - SMALL_PYRAMID.z)) - SMALL_PYRAMID.half;
  height -= (1 - smooth(26, 62, Math.min(toPyramid, toSmall) + (bend - 0.5) * 30)) * 16;
  // The shelves of the picture: a broad low one in the middle, and a high one
  // on the right, overgrown, close by.
  const wander = (noiseAt(x * 0.055, z * 0.055) - 0.5) * 26 + (noiseAt(x * 0.19, z * 0.19) - 0.5) * 8;
  const middle = smooth(0, 3.5, Math.min(aside + 72, 18 - aside, ahead - 74, 150 - ahead) + wander);
  height = Math.max(height, SWAMP_WATER + middle * (8.4 + bend * 3.4 + (noiseAt(x * 0.1, z * 0.1) - 0.5) * 1.4) - 3 * (1 - middle));
  const right = smooth(0, 4, Math.min(aside - 2, 120 - aside, ahead - 32 + aside * 0.12, 92 - ahead) + wander * 0.4);
  return Math.max(height, SWAMP_WATER + right * (12.4 + bend * 2 + (noiseAt(x * 0.13, z * 0.13) - 0.5) * 1.6) - 3 * (1 - right));
}

// How uneven the mud of the cave lies: highest in the middle of the way, and
// down through the crack to the hall's water.
export function mudAt(x, z) {
  const lumps = (noiseAt(x * 0.6 + 11, z * 0.6) - 0.5) * 0.5 + (noiseAt(x * 1.9, z * 1.9 + 5) - 0.5) * 0.16;
  const down = smooth(137.6, 133.6, z);
  return (0.42 + lumps * (1 - down)) * (1 - down) - 0.35 * down;
}

// The flat platforms and foots of the yard and the court's south, in their own
// numbers: { left, right, from, to, top }.
export const PLATFORMS = [
  { left: 7.6, right: 11.8, from: 160, to: 178, top: 0.62 },
  { left: 1.4, right: 12.6, from: 185.6, to: 193.6, top: 0.62 },
  { left: 9, right: 18.4, from: 199, to: 203.4, top: 0.5 },
];
// The dark block with the diamond on it.
export const DIAMOND_BLOCK = { left: -13.4, right: -1.2, from: 169, to: 181 };
// The black pillar on its foot of three steps, and the steps beside it.
export const BLACK_PILLAR = { x: 5, z: 189, half: 1.05 };
export const YARD_STEPS = { from: 185.6, to: 193.6, start: 12.6, count: 4, high: 0.155, deep: 0.5 };

// The floor of the court and the yard at a place, in their own numbers.
function courtFloorAt(x, z) {
  let land = BED;
  if (z < COURT.platformTo + STEP_DEPTH) {
    land = Math.max(BED, stepAt(z, COURT.platformTo + STEP_DEPTH, LOW_WATER, 4));
  } else if (z > YARD.from) {
    land = yardAt(x, z);
  }
  for (const { left, right, from, to, top } of PLATFORMS) {
    if (x > left && x < right && z > from && z < to) {
      land = top;
    }
  }
  const beside = x - YARD_STEPS.start;
  if (z > YARD_STEPS.from && z < YARD_STEPS.to && beside >= 0 && beside < YARD_STEPS.deep * YARD_STEPS.count) {
    land = Math.max(land, 0.62 - Math.floor(beside / YARD_STEPS.deep + 1) * YARD_STEPS.high);
  }
  return land;
}

// The yard's wet ground: hardly over the water, in places just under it.
export function yardAt(x, z) {
  const pool = smooth(0.75, 0.3, Math.hypot((x - 13) / 9, (z - 197) / 5)) * 0.5;
  return YARD.floor + (noiseAt(x * 0.28 + 3, z * 0.28) - 0.52) * 0.34 + (noiseAt(x * 1.1, z * 1.1) - 0.5) * 0.07 - pool;
}

// What is under a place of the flooded rooms: { height, isWater }, or null
// where there are none. The same object is used every time.
const found = { height: 0, isWater: false };
export function floodedFloorAt(x, z) {
  let land = BED;
  let water = LOW_WATER;
  if (z >= COURT.from + COURT_AT[2] && z < YARD.to + COURT_AT[2] && Math.abs(x) < SIDE) {
    land = courtFloorAt(x, z - COURT_AT[2]) + COURT_AT[1];
    water = LOW_WATER + COURT_AT[1];
  } else if (z >= TUNNEL.from && z < COURT.from + COURT_AT[2] && x > TUNNEL.left && x < TUNNEL.right) {
    land = TUNNEL.floor;
  } else if (z >= LEDGES.from && z < LEDGES.to && x > LEDGES.left && x <= LEDGES.right) {
    land = ledgeAt(x);
  } else if (z > HALL.to + 0.6 && z < SHAFT.to && x > SHAFT.left && x < DIM.right) {
    land = mudAt(x, z);
    water = BED;
  } else if (Math.abs(x) < SIDE && z > HALL.from - 0.1 && z <= HALL.to + 0.6) {
    land = hallFloorAt(x, z);
  } else if (Math.abs(x) < SIDE && z > GROVE.from && z <= HALL.from - 0.1) {
    water = HIGH_WATER + GROVE_AT[1];
    land = groveFloorAt(x, z) + GROVE_AT[1];
  } else if (z > PIPE.from && z <= PIPE.to && x > CHAMBER.left && x < PIPE.right) {
    water = PIPE.water;
    if (x < PIPE.left) {
      water = CHAMBER.water;
      land = chamberAt(x, z);
    }
  } else if (Math.abs(x) < CORRIDOR.half && z > DOOR.front && z <= CORRIDOR.to) {
    land = 0;
    water = BED;
  } else {
    return null;
  }
  found.isWater = land < water + 0.04;
  found.height = Math.max(land, water);
  return found;
}

// The ledges from the tunnel to the shaft go down towards the west.
export function ledgeAt(x) {
  const wide = (LEDGES.right - LEDGES.left) / LEDGES.count;
  return TUNNEL.floor - Math.floor((LEDGES.right - x) / wide) * LEDGES.drop;
}

// The floor of the pillar hall: steps, slab, platform, mud at the crack, or its bed.
function hallFloorAt(x, z) {
  const { start, half, count, high, deep } = HALL_STEPS;
  if (Math.abs(x) < half && z < start) {
    return stepAt(z, start, LOW_WATER, count, high, deep);
  }
  if (Math.abs(x) < 8 && z >= start && z < start + 3) {
    return 0.15;
  }
  if (x > HALL_PLATFORM.left && x < HALL.side && z > HALL_PLATFORM.from) {
    return HALL_PLATFORM.top;
  }
  if (Math.abs(x) < CRACK.half + 0.4 && z > HALL.to - 1.4) {
    return mudAt(x, z);
  }
  return BED;
}

// The floor of the grove, before it is lifted.
function groveFloorAt(x, z) {
  if (isOnTerrace(x, z)) {
    return TERRACE.top;
  }
  if (z < TERRACE.to) {
    return BED;
  }
  if (isOnLanding(x, z) || z > GROVE.to) {
    return GROVE_FLOOR;
  }
  return mossAt(x, z);
}

// Moss in the chamber: shallow cushions with black water between them.
export function chamberAt(x, z) {
  const broad = noiseAt(x * 0.55 + 21, z * 0.55 + 4);
  return CHAMBER.water - 0.24 + smooth(0.3, 0.64, broad) * 0.35 + (noiseAt(x * 2.1, z * 2.1) - 0.5) * 0.1 - smooth(2.4, 0.6, Math.hypot(x, (z - 40.4) * 0.7)) * 0.2;
}

// Which of the flooded rooms a place is in, or null. A place high over a room
// is not in it.
export function roomAt(x, y, z) {
  if (y < -2) {
    return null;
  }
  if (z > COURT.from + COURT_AT[2] && z < YARD.to + COURT_AT[2] + 1 && Math.abs(x) < SIDE) {
    if (y < COURT_AT[1] - 2 || y > COURT_AT[1] + COURT.ceiling + 2) {
      return null;
    }
    if (z > YARD.from + COURT_AT[2]) {
      return "yard";
    }
    return "court";
  }
  if (z > HALL.to + 0.9 && z <= COURT.from + COURT_AT[2]) {
    if (x > SHAFT.left && x < TUNNEL.right && y < 19 && (x < VAULT.right || y > 9)) {
      return "descent";
    }
    if (x > SHAFT.left && x < DIM.right && y < 10) {
      return "cave";
    }
    return null;
  }
  if (Math.abs(x) < SIDE && z > GROVE.from && z <= HALL.to + 0.9 && y < 24.4) {
    if (z > HALL.from - 0.6) {
      return "hall";
    }
    return "grove";
  }
  if (isInPassage(x, y, z)) {
    return "passage";
  }
  return null;
}

// Whether a place is in the flooded rooms or in the passage to them.
export function isInFlooded(x, y, z) {
  return roomAt(x, y, z) !== null;
}

// Whether a place is in the tunnel, the chamber or the corridor.
export function isInPassage(x, y, z) {
  if (z > CORRIDOR.to) {
    return z <= PIPE.to && x > CHAMBER.left && x < PIPE.right && y > -1.5 && y < CHAMBER.top + 1;
  }
  return z >= CORRIDOR.from && Math.abs(x) < CORRIDOR.half + 0.2 && y > -1.5 && y < CORRIDOR.high + 1;
}

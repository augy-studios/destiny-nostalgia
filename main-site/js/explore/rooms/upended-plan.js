// Explore: the measures of Dominion, and how high the stone is under any place.
// Pure sums, so the tests can read them too. Lengths are in metres. x is 0 along
// the dark red path, z falls on the way in, and height 0 is the low platform
// where one arrives.
//
// From the top down: a huge dark block hangs in the pyramid, split in two by a
// shaft of light. Under it floats an upper platform, a long stair below that the
// arena, and far under the arena hangs the Upended itself over the worm Xita.

// The three floors of the arena: [west, east, back, front] and their heights.
export const LOW = { west: -25, east: 25, back: 8, front: 48, height: -1.5 };
export const LANDING = { west: -12, east: 12, back: 17, front: 42, height: 0 };
export const MIDDLE = { west: -27, east: 27, back: -8, front: 22, height: 2 };
export const BACK = { west: -24, east: 24, back: -34, front: -8, height: 4 };

export const PATH_HALF = 0.75;
// Stairs along the path, from the lower front edge to the upper back one.
export const FRONT_STAIRS = { half: 9, front: 24.6, back: 19.8, from: 0, to: 2, count: 7 };
export const MIDDLE_STAIRS = { half: 4.6, front: -3.4, back: -8, from: 2, to: 4, count: 8 };
export const LONG_STAIRS = { half: 4.7, front: -30, back: -54, from: 4, to: 17, count: 44 };

// The raised part of the middle floor on the east side, three steps up.
export const EAST_RISE = { west: 8.4, back: -4, front: 19, height: 2.48 };

// The upper platform, its sunk amber floor and what stands at its back.
export const UPPER = { half: 26, front: -54, back: -96, height: 17, tip: -8 };
export const AMBER = { half: 11, front: -60, back: -79, height: 16.8 };
export const ALTAR = { half: 5.6, front: -82, back: -85.4, height: 18.7 };

// The block that hangs over it. `gap` is half of the slit between its two parts.
export const BLOCK = { bottom: 24, top: 150, gap: 4, half: 28, front: -51, back: -100, spread: 0.24, lean: 0.03 };

// The Upended: a block that is wider at the top, one corner turned to the arena
// and split open from top to bottom. `half` is half of a side.
export const GIANT = { z: 4, top: -46, bottom: -178, topHalf: 47, bottomHalf: 34, slit: 3.2, shaft: 8 };
export const CLOUDS = -214;
export const SUN = [0.585, 0.1, -0.805];

// Straight up a flight of stairs: 0 before it, 1 past it.
function shareUp(stairs, z) {
  return Math.min(1, Math.max(0, (stairs.front - z) / (stairs.front - stairs.back)));
}

function isOver(floor, x, z) {
  return x > floor.west && x < floor.east && z > floor.back && z < floor.front;
}

// Half of the side of the Upended at this height.
export function giantHalfAt(y) {
  const share = (y - GIANT.bottom) / (GIANT.top - GIANT.bottom);
  return GIANT.bottomHalf + (GIANT.topHalf - GIANT.bottomHalf) * share;
}

// Whether a place lies over the top of the Upended, and not over its slits.
function isOverGiant(x, z) {
  const near = z - GIANT.z;
  const isInSide = Math.abs(x) + Math.abs(near) < GIANT.topHalf * Math.SQRT2;
  return isInSide && Math.abs(x) > GIANT.slit * 0.8 && Math.hypot(x, near) > GIANT.shaft;
}

// The height of the highest floor under a place, or null beside all of them.
// Stairs count as slopes. `y` is the height of whoever asks: from under the arena
// only the Upended is below.
export function stoneHeightAt(x, z, y = 1000) {
  if (y > UPPER.height - 2 && Math.abs(x) < UPPER.half && z < UPPER.front && z > UPPER.back) {
    if (Math.abs(x) < ALTAR.half && z < ALTAR.front && z > ALTAR.back) {
      return ALTAR.height;
    }
    return UPPER.height;
  }
  if (y > LOW.height - 2) {
    if (Math.abs(x) < LONG_STAIRS.half && z <= LONG_STAIRS.front && z >= LONG_STAIRS.back) {
      return LONG_STAIRS.from + (LONG_STAIRS.to - LONG_STAIRS.from) * shareUp(LONG_STAIRS, z);
    }
    if (isOver(BACK, x, z)) {
      return BACK.height;
    }
    if (isOver(MIDDLE, x, z)) {
      if (Math.abs(x) < MIDDLE_STAIRS.half && z < MIDDLE_STAIRS.front) {
        return MIDDLE.height + (BACK.height - MIDDLE.height) * shareUp(MIDDLE_STAIRS, z);
      }
      if (x > EAST_RISE.west && z > EAST_RISE.back && z < EAST_RISE.front) {
        return Math.min(EAST_RISE.height, MIDDLE.height + (x - EAST_RISE.west) * 0.36);
      }
      if (z < FRONT_STAIRS.back || Math.abs(x) > FRONT_STAIRS.half) {
        return MIDDLE.height;
      }
    }
    if (Math.abs(x) < FRONT_STAIRS.half && z < FRONT_STAIRS.front && z > FRONT_STAIRS.back - 0.1) {
      return MIDDLE.height * shareUp(FRONT_STAIRS, z);
    }
    if (isOver(LANDING, x, z)) {
      return LANDING.height;
    }
    if (isOver(LOW, x, z)) {
      return LOW.height;
    }
  }
  if (y > GIANT.top - 2 && isOverGiant(x, z)) {
    return GIANT.top;
  }
  return null;
}

// Explore: the measures of the Galaxy Pools, and how high the stone is under any
// place. Pure sums, so the tests can read them too. Lengths are in metres, the
// middle of the pool is 0, 0, and the floor of the channels is height 0.
//
// The platform is a star that looks the same after every quarter turn. Eight
// sunk channels run out from the middle, one every 45 degrees. The four straight
// ones, along x and z, have the stairs; the four diagonal ones end below a blade.
// "Out" is the way along a channel, "aside" the way across it.

export const CHANNEL_HALF = 2.25;
export const ARM_END = 44;
export const STEP_RISE = 0.235;

// The lowest flight, sunk in its channel, from the deck down to the floor.
export const LOWER_STAIRS = { from: 14.92, run: 0.5, count: 15 };
export const DECK_HEIGHT = STEP_RISE * LOWER_STAIRS.count;
// The middle flight runs all round the dais as eight-sided rings.
export const RING_STAIRS = { from: 12.4, run: 0.42, count: 6, half: 4.5, spread: 0.48 };
export const TERRACE_HEIGHT = DECK_HEIGHT + STEP_RISE * RING_STAIRS.count;
export const UPPER_STAIRS = { from: 8.6, run: 0.42, count: 9 };
export const LANDING_HEIGHT = TERRACE_HEIGHT + STEP_RISE * UPPER_STAIRS.count;
export const DAIS_HEIGHT = LANDING_HEIGHT + 0.3;
export const DAIS_EDGE = 9.3;
// The corners of the dais are cut: out and aside together are never more.
export const DAIS_CORNER = 14.3;
export const WATER_HEIGHT = LANDING_HEIGHT - 0.24;
export const PLATE_HEIGHT = DECK_HEIGHT + 0.3;

// The pool is a square with its corners cut in steps: [out, aside] of each.
export const POOL_STEPS = [[5.5, 2.4], [4.5, 3.5]];
export const POOL_REACH = 5.5;

// The four blades: how far their flat faces stand from the middle, on the
// diagonals, and their shape.
export const BLADE = { away: 7.05, height: 9, footHalf: 1.42, tipHalf: 0.44, thick: 1.5 };

// The lamps of one side of a channel: how far out they are, and those beside the
// upper stairs as [out, height].
export const ARM_LAMPS = [27.5, 34.2, 40.9];
export const LAMP_HEIGHT = DECK_HEIGHT - 0.1;
export const STAIR_LAMPS = [[8.9, DAIS_HEIGHT + 0.2], [12.5, TERRACE_HEIGHT + 0.35]];

// The outer edge of an arm, as [out, aside] from the notch between two arms to
// the broken end.
export const ARM_EDGE = [[21.4, 7.2], [23.4, 6.9], [24.2, 5.9], [31, 5.6], [36.5, 5.05], [43.1, 4.65]];
// The notch itself, on the line halfway between two channels.
export const NOTCH_OUT = 19.6;

// The beam of light high over the pool, and how one gets home: through the
// beam, or through the middle of the pool.
export const BEAM = { bottom: 42, top: 460, radius: 3.5 };
export const POOL_MIDDLE = 1.5;

// tan(22.5 degrees): the line halfway between two channels.
const HALFWAY = Math.tan(Math.PI / 8);

// Whether a place is over the pool.
export function isInPool(x, z) {
  const out = Math.max(Math.abs(x), Math.abs(z));
  const aside = Math.min(Math.abs(x), Math.abs(z));
  return POOL_STEPS.some(([far, wide]) => {
    return out < far && aside < wide;
  });
}

// How far out along the nearest channel a place is, and how far aside of its
// middle: { out, aside, isStraight }.
export function channelPlace(x, z) {
  const out = Math.max(Math.abs(x), Math.abs(z));
  const aside = Math.min(Math.abs(x), Math.abs(z));
  if (aside <= out * HALFWAY) {
    return { out, aside, isStraight: true };
  }
  return { out: (out + aside) * Math.SQRT1_2, aside: (out - aside) * Math.SQRT1_2, isStraight: false };
}

// How far aside an arm's outer edge is, this far out.
export function armEdgeAt(out) {
  if (out <= ARM_EDGE[0][0]) {
    return Infinity;
  }
  for (let index = 1; index < ARM_EDGE.length; index += 1) {
    const [far, wide] = ARM_EDGE[index];
    if (out <= far) {
      const [near, before] = ARM_EDGE[index - 1];
      return before + ((wide - before) * (out - near)) / (far - near);
    }
  }
  return ARM_EDGE[ARM_EDGE.length - 1][1];
}

// The height of the stone, or null beside it. Stairs count as slopes, so that
// an orb glides over them.
export function stoneHeightAt(x, z) {
  const out = Math.max(Math.abs(x), Math.abs(z));
  const aside = Math.min(Math.abs(x), Math.abs(z));
  const isOnAxis = aside < CHANNEL_HALF;
  if (isOnAxis && out < UPPER_STAIRS.from) {
    return LANDING_HEIGHT;
  }
  if (!isOnAxis && out < DAIS_EDGE && out + aside < DAIS_CORNER) {
    return DAIS_HEIGHT;
  }
  // Which of the eight-sided rings this is on.
  const { from, run, count, half, spread } = RING_STAIRS;
  const ring = Math.max(out, (out + aside - half + from * spread) / (1 + spread));
  if (ring < from) {
    if (isOnAxis) {
      return LANDING_HEIGHT - ((out - UPPER_STAIRS.from) / UPPER_STAIRS.run) * STEP_RISE;
    }
    const down = Math.max((out - DAIS_EDGE) / 2.9, (out + aside - DAIS_CORNER) / 5);
    return Math.max(TERRACE_HEIGHT, DAIS_HEIGHT - Math.min(1, down) * (DAIS_HEIGHT - TERRACE_HEIGHT));
  }
  if (ring < from + run * count) {
    return TERRACE_HEIGHT - ((ring - from) / run) * STEP_RISE;
  }
  const place = channelPlace(x, z);
  if (place.out > ARM_END) {
    return null;
  }
  if (place.aside < CHANNEL_HALF) {
    if (place.isStraight) {
      return Math.max(0, DECK_HEIGHT - ((place.out - LOWER_STAIRS.from) / LOWER_STAIRS.run) * STEP_RISE);
    }
    return 0;
  }
  if (place.aside > armEdgeAt(place.out)) {
    return null;
  }
  return DECK_HEIGHT;
}

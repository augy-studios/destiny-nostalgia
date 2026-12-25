// Explore: the platform of the Galaxy Pools, one quarter of it. The other three
// are the same, turned. The measures are in galaxy-pools-plan.js, the way stone is
// cut in galaxy-pools-shape.js.
import {
  ARM_EDGE, ARM_END, BLADE, CHANNEL_HALF, DAIS_CORNER, DAIS_EDGE, DAIS_HEIGHT, DECK_HEIGHT, LANDING_HEIGHT, LOWER_STAIRS, NOTCH_OUT, PLATE_HEIGHT, POOL_REACH,
  POOL_STEPS, RING_STAIRS, STEP_RISE, TERRACE_HEIGHT, UPPER_STAIRS,
} from "./galaxy-pools-plan.js";
import { chanceAt, createMason } from "./galaxy-pools-shape.js";

const EIGHTH = Math.PI / 4;

// Turns [out, aside] of the channel at `angle` into [x, z]. Angle 0 is the one
// along z, where one arrives.
function placeOn(angle, out, aside) {
  return [out * Math.sin(angle) + aside * Math.cos(angle), out * Math.cos(angle) - aside * Math.sin(angle)];
}

// The corners of the eight-sided ring this far out, over one quarter: from one
// end of the straight side at z to the same end of the one at x.
function ringLine(out) {
  const half = RING_STAIRS.half + (out - RING_STAIRS.from) * RING_STAIRS.spread;
  return [[-half, out], [half, out], [out, half]];
}

// The deck between the channel at `angle` and the next one, with its two arms
// and the jagged notch between them.
function addWedge(mason, angle) {
  const side = [[13.4, CHANNEL_HALF], [ARM_END - 0.9, CHANNEL_HALF], [ARM_END, CHANNEL_HALF + 0.8], [ARM_END - 0.7, CHANNEL_HALF + 1.5]];
  for (let index = ARM_EDGE.length - 1; index >= 0; index -= 1) {
    side.push(ARM_EDGE[index]);
  }
  const first = side.map(([out, aside]) => {
    return placeOn(angle, out, aside);
  });
  const second = side.map(([out, aside]) => {
    return placeOn(angle + EIGHTH, out, -aside);
  }).reverse();
  const outline = [...first, placeOn(angle + EIGHTH / 2, NOTCH_OUT, 0), ...second];
  mason.block(outline, -3.4, DECK_HEIGHT, { wear: 0.1, bevel: 0.16, rough: 1, footShade: 0.3, hew: 0.16 });
  // The raised plate before the notch, broken in two along its middle.
  const middle = angle + EIGHTH / 2;
  for (const sign of [-1, 1]) {
    const half = [[16.5, 0.05], [16.2, 2.3], [17.6, 3.7], [19.2, 2.5], [18.9, 0.05]].map(([out, aside]) => {
      return placeOn(middle, out, aside * sign);
    });
    mason.block(half, DECK_HEIGHT - 0.1, PLATE_HEIGHT + sign * 0.03, { wear: 0.05, bevel: 0.07, footShade: 0.12, lean: [0.004 * sign, 0.006] });
  }
}

// The paved floor of a channel, broken off at its outer end.
function addFloor(mason, angle) {
  const outline = [[13, -2.6], [44.4, -2.6], [45.2, -1.1], [44.1, 0.4], [44.9, 1.5], [43.6, 2.6], [13, 2.6]].map(([out, aside]) => {
    return placeOn(angle, out, aside);
  });
  mason.block(outline, -1.7, 0, { wear: 0.08, bevel: 0.1, rough: 2, topShade: 0.62, footShade: 0.15, hasUnderside: true });
}

// The three kinds of stairs of the straight channel at angle 0, and the rings
// that carry on round the corner.
function addStairs(mason) {
  for (let index = 0; index < UPPER_STAIRS.count; index += 1) {
    const inside = UPPER_STAIRS.from + (index - 1) * UPPER_STAIRS.run;
    const outside = inside + UPPER_STAIRS.run;
    mason.step([[-CHANNEL_HALF, inside], [CHANNEL_HALF, inside]], [[-CHANNEL_HALF, outside], [CHANNEL_HALF, outside]], LANDING_HEIGHT - index * STEP_RISE, STEP_RISE);
  }
  for (let index = 0; index < RING_STAIRS.count; index += 1) {
    const inside = RING_STAIRS.from + (index - 1) * RING_STAIRS.run;
    mason.step(ringLine(inside), ringLine(inside + RING_STAIRS.run), TERRACE_HEIGHT - index * STEP_RISE, STEP_RISE);
  }
  for (let index = 0; index < LOWER_STAIRS.count; index += 1) {
    const inside = LOWER_STAIRS.from + (index - 1) * LOWER_STAIRS.run;
    const outside = inside + LOWER_STAIRS.run;
    mason.step([[-CHANNEL_HALF - 0.1, inside], [CHANNEL_HALF + 0.1, inside]], [[-CHANNEL_HALF - 0.1, outside], [CHANNEL_HALF + 0.1, outside]], DECK_HEIGHT - index * STEP_RISE, STEP_RISE);
  }
  // The terrace the rings end at. Most of it lies under the dais.
  const inner = ringLine(RING_STAIRS.from - RING_STAIRS.run + 0.02);
  const middle = ringLine(8.4);
  for (let index = 0; index < 2; index += 1) {
    const corners = [middle[index], middle[index + 1], inner[index + 1], inner[index]].map(([x, z]) => {
      return [x, TERRACE_HEIGHT, z, 0.5];
    });
    mason.quad(corners[0], corners[1], corners[2], corners[3], [0, 1, 0], 0);
  }
}

// The landing at the head of the stairs, and the corner of the dais between two
// of them, with its foot of tilted plates.
function addDais(mason) {
  mason.block([[-CHANNEL_HALF, POOL_REACH], [CHANNEL_HALF, POOL_REACH], [CHANNEL_HALF, UPPER_STAIRS.from - 0.3], [-CHANNEL_HALF, UPPER_STAIRS.from - 0.3]], LANDING_HEIGHT - 1.2, LANDING_HEIGHT, { wear: 0.03, bevel: 0.05, footShade: 0.5 });
  const cut = DAIS_CORNER - DAIS_EDGE;
  const outline = [[CHANNEL_HALF, DAIS_EDGE], [cut, DAIS_EDGE], [DAIS_EDGE, cut], [DAIS_EDGE, CHANNEL_HALF], [POOL_REACH, CHANNEL_HALF]];
  // Along the pool: the steps of its corner, there and back.
  const pool = [];
  for (const [out, aside] of POOL_STEPS) {
    pool.push([out, aside]);
  }
  outline.push(pool[0], [pool[1][0], pool[0][1]], pool[1], [pool[1][1], pool[1][1]], [pool[1][1], pool[1][0]], [pool[0][1], pool[1][0]], [pool[0][1], pool[0][0]], [CHANNEL_HALF, POOL_REACH]);
  mason.block(outline, DAIS_HEIGHT - 1.1, DAIS_HEIGHT, { wear: 0.07, bevel: 0.13, footShade: 0.45, hew: 0.03 });
  // A second, lower course that the blade stands on.
  mason.block([[4.35, 7.7], [7.7, 4.35], [8.7, 5.2], [5.2, 8.7]], DAIS_HEIGHT - 0.1, DAIS_HEIGHT + 0.16, { wear: 0.05, bevel: 0.08, footShade: 0.3 });
  // The slope from the dais to the terrace, drawn out to a prow on the diagonal.
  const upper = [[2.3, DAIS_EDGE - 0.05], [cut, DAIS_EDGE - 0.05], [DAIS_CORNER / 2, DAIS_CORNER / 2], [DAIS_EDGE - 0.05, cut], [DAIS_EDGE - 0.05, 2.3]].map(([x, z]) => {
    return [x, DAIS_HEIGHT - 0.55, z];
  });
  const lower = [[2.32, 12.25], [4.7, 12.0], [9.5, 9.5], [12.0, 4.7], [12.25, 2.32]].map(([x, z]) => {
    return [x, TERRACE_HEIGHT - 0.1, z];
  });
  mason.skirt(upper, lower, { wear: 0.16, upperShade: 0.75, lowerShade: 0.35 });
  // The cheeks beside the stairs.
  for (const isTurned of [false, true]) {
    const cheek = [[2.27, LANDING_HEIGHT - 0.4, 8.2], [2.27, DAIS_HEIGHT - 0.5, DAIS_EDGE], [2.3, TERRACE_HEIGHT - 0.1, 12.25], [2.27, TERRACE_HEIGHT - 0.1, 8.2]].map(([x, y, z]) => {
      if (isTurned) {
        return [z, y, x, 0.6];
      }
      return [x, y, z, 0.6];
    });
    let toward = [-1, 0, 0];
    if (isTurned) {
      toward = [0, 0, -1];
    }
    mason.quad(cheek[0], cheek[1], cheek[2], cheek[3], toward, 1);
  }
  addProw(mason);
}

// The dark pointed plates under each blade, thrown up like broken ice.
function addProw(mason) {
  // Places along the diagonal: [out, aside, height].
  const plates = [
    [[8.9, -1.9, 6.9], [11.2, -2.6, 6.0], [14.9, 0.1, 6.5], [11.9, 0.5, 6.35], [9.4, 0.3, 7.1]],
    [[9.1, 0.4, 7.0], [11.7, 0.6, 6.2], [14.1, 0.4, 5.9], [11.4, 2.9, 5.9], [9.0, 2.1, 6.8]],
    [[9.8, -4.6, 6.0], [12.6, -4.9, 5.3], [14.0, -2.4, 5.35], [10.9, -2.3, 6.35]],
    [[9.8, 4.6, 5.95], [10.9, 2.4, 6.3], [13.8, 2.3, 5.2], [12.4, 5.0, 5.35]],
  ];
  for (const plate of plates) {
    mason.plate(plate.map(([out, aside, height]) => {
      const [x, z] = placeOn(EIGHTH, out, aside);
      return [x, height, z];
    }), 0.55, { rough: 1, shade: 0.62 });
  }
  // What they lie on, down to the deck and into the head of the diagonal channel.
  mason.block([[11.5, -2.7], [14.35, -2.3], [14.35, 2.3], [11.5, 2.7]].map(([out, aside]) => {
    return placeOn(EIGHTH, out, aside);
  }), -0.5, TERRACE_HEIGHT - 0.35, { wear: 0.12, bevel: 0.2, footShade: 0.2, hew: 0.18, topShade: 0.6 });
}

// One of the four blades: flat and upright toward the pool, with a ridge down
// its back. Straight for a third, then it leans in to a tip that is cut off.
function addBlade(mason, rows) {
  const foot = DAIS_HEIGHT + 0.12;
  const rings = [];
  for (let row = 0; row <= rows; row += 1) {
    const up = row / rows;
    const lean = Math.max(0, (up - 0.3) / 0.7);
    const half = BLADE.footHalf + (BLADE.tipHalf - BLADE.footHalf) * lean ** 1.12;
    const deep = BLADE.thick * (1 - 0.62 * lean);
    // The cut of the tip slopes.
    const ring = [[0, -half], [0, half], [deep * 0.45, half * 0.96], [deep, half * 0.12], [deep * 0.5, -half * 0.97]].map(([back, aside], corner) => {
      const chip = (chanceAt(row, corner, 3) - 0.5) * 0.09;
      let rise = 0;
      if (row === rows) {
        rise = (aside / half) * 0.28 - back * 0.25;
      }
      const [x, z] = placeOn(EIGHTH, BLADE.away + back + chip * 0.4, aside + chip);
      return [x, foot + up * BLADE.height + rise, z, 0.55 + 0.45 * Math.min(1, up * 4)];
    });
    rings.push(ring);
  }
  const outX = Math.SQRT1_2;
  for (let row = 0; row < rows; row += 1) {
    for (let corner = 0; corner < 5; corner += 1) {
      const next = (corner + 1) % 5;
      let rough = 1;
      if (corner === 0) {
        rough = 0;
      }
      const from = rings[row][corner];
      const to = rings[row][next];
      const toward = [(from[0] + to[0]) / 2 - placeOn(EIGHTH, BLADE.away + 0.5, 0)[0], 0, (from[2] + to[2]) / 2 - placeOn(EIGHTH, BLADE.away + 0.5, 0)[1]];
      if (corner === 0) {
        toward[0] = -outX;
        toward[2] = -outX;
      }
      mason.quad(from, to, rings[row + 1][next], rings[row + 1][corner], toward, rough);
    }
  }
  const tip = rings[rows];
  for (let corner = 1; corner < 4; corner += 1) {
    mason.triangle(tip[0], tip[corner], tip[corner + 1], [0, 1, 0], 1);
  }
}

// A few pebbles that lie about on the dais and the decks.
function addPebbles(mason, count) {
  for (let index = 0; index < count; index += 1) {
    const angle = chanceAt(index, 1, 5) * Math.PI * 0.5;
    const out = 6.2 + chanceAt(index, 2, 5) * 2.6;
    const x = Math.sin(angle) * out;
    const z = Math.cos(angle) * out;
    if (Math.min(x, z) < CHANNEL_HALF + 0.2 || Math.max(x, z) < POOL_REACH + 0.3 || x + z > DAIS_CORNER - 0.6) {
      continue;
    }
    const size = 0.06 + chanceAt(index, 3, 5) * 0.14;
    const corners = [];
    for (let corner = 0; corner < 5; corner += 1) {
      const turn = (corner / 5) * Math.PI * 2;
      const reach = size * (0.7 + 0.6 * chanceAt(index, corner, 8));
      corners.push([x + Math.cos(turn) * reach, DAIS_HEIGHT + size * 0.9, z + Math.sin(turn) * reach]);
    }
    mason.plate(corners, size, { rough: 3, shade: 0.6 });
  }
}

// The heap of black broken rock under the star, falling away on all sides and
// closing to a ragged point far below.
function addBase(mason, count) {
  for (let index = 0; index < count; index += 1) {
    const angle = ((index * 0.618) % 1) * Math.PI * 0.5;
    const out = 8 + 54 * Math.sqrt((index + 0.5) / count);
    const size = 5 + chanceAt(index, 4, 2) * 6.5 + out * 0.05;
    const long = size * (0.7 + chanceAt(index, 5, 2) * 0.7);
    const turn = angle + (chanceAt(index, 6, 2) - 0.5) * 1.1;
    const top = -2.1 - Math.max(0, out - 24) * 0.24 - chanceAt(index, 7, 2) * 3.4;
    const deep = 2.6 + chanceAt(index, 8, 2) * 5 + Math.max(0, 40 - out) * 0.35;
    const middleX = Math.sin(angle) * out;
    const middleZ = Math.cos(angle) * out;
    const corners = [[-1, -1], [1, -0.8], [0.9, 1], [-0.75, 1.05]].map(([across, along], corner) => {
      const reach = 0.5 + (chanceAt(index, corner, 12) - 0.5) * 0.22;
      const sideways = across * size * reach;
      const outward = along * long * reach;
      return [middleX + sideways * Math.cos(turn) + outward * Math.sin(turn), middleZ - sideways * Math.sin(turn) + outward * Math.cos(turn)];
    });
    const lean = [(chanceAt(index, 9, 2) - 0.5) * 0.22 - Math.sin(angle) * 0.1, (chanceAt(index, 10, 2) - 0.5) * 0.22 - Math.cos(angle) * 0.1];
    mason.block(corners, top - deep, top, { wear: 0.3, bevel: 0.4, lean, rough: 3, topRough: 3, footShade: 0.25, hew: 0.5, hasUnderside: true });
  }
  // The root of the rock.
  for (let index = 0; index < Math.round(count * 0.45); index += 1) {
    const share = (index + 0.5) / Math.round(count * 0.45);
    const angle = ((index * 0.618 + 0.3) % 1) * Math.PI * 0.5;
    const out = 25 * (1 - share) + 2;
    const size = 11 - share * 5;
    const top = -7 - share * 20;
    const middleX = Math.sin(angle) * out;
    const middleZ = Math.cos(angle) * out;
    const corners = [[-1, -1], [1, -0.7], [0.8, 1], [-0.9, 0.8]].map(([across, along], corner) => {
      const reach = size * (0.42 + 0.2 * chanceAt(index, corner, 21));
      return [middleX + across * reach, middleZ + along * reach];
    });
    mason.block(corners, top - 9 - chanceAt(index, 2, 23) * 9, top, { wear: 0.4, bevel: 0.5, rough: 3, topRough: 3, footShade: 0.15, hew: 0.7, hasUnderside: true });
  }
}

const EDGE_PIECE = { high: 0.8, medium: 1.15, low: 1.9 };
const ROCKS = { high: 34, medium: 28, low: 18 };

// One quarter of the platform as a geometry with position, normal and look
// (galaxy-pools-shape.js): the straight channel along z and the diagonal one
// between z and x.
export function makeQuarter(THREE, quality) {
  const mason = createMason(EDGE_PIECE[quality]);
  addWedge(mason, 0);
  addWedge(mason, EIGHTH);
  addFloor(mason, 0);
  addFloor(mason, EIGHTH);
  addStairs(mason);
  addDais(mason);
  addBlade(mason, 9);
  if (quality !== "low") {
    addPebbles(mason, 40);
  }
  addBase(mason, ROCKS[quality]);
  return mason.finish(THREE);
}
